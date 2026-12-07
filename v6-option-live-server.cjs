'use strict';
const http=require('node:http');
const {prepare}=require('./v6-option-builder-integration.cjs');
const {risk}=require('./v6-option-risk-preview.cjs');
const {netPayoff}=require('./v6-option-net-payoff.cjs');
async function netPreview(result){try{const asset=result.legs[0].symbol.match(/BTC|ETH|XAUT/)[0];const m=await market(asset);const f=m.futures,now=Date.now()/1000;if(m.status!=='READY'||!f||!Number.isFinite(f.time)||f.time>now||now-f.time>30)throw Error('Fresh futures reference required');return netPayoff(result.legs,{entrySpot:f.mark});}catch(e){return {status:'WAIT_DATA',reason:e.message};}}
const fs=require('node:fs');
const path=require('node:path');
const {loadMarket}=require('./v6-option-market-feed.cjs');
const assets=['BTC','ETH','XAUT'],cache=new Map(),history=new Map(),pending=new Map();
async function market(asset){
 const now=Date.now()/1000,old=cache.get(asset);
 if(old&&now-old.time<5)return old.data;
 if(pending.has(asset))return pending.get(asset);
 const job=(async()=>{const h=(history.get(asset)||[]).filter(q=>q.time>=now-370);
 const data=await loadMarket(asset,{history:h});
 if(data.status==='READY'){const seen=new Set(h.map(q=>q.symbol+':'+q.time));for(const q of data.quotes){const k=q.symbol+':'+q.time;if(!seen.has(k)){h.push(q);seen.add(k);}}}
 history.set(asset,h.slice(-200000));cache.set(asset,{time:Date.now()/1000,data});return data;})();
 pending.set(asset,job);try{return await job;}finally{pending.delete(asset);}
}
function createServer(){return http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 try{const u=new URL(req.url,'http://localhost');if(u.pathname==='/api/prepare'&&req.method==='POST'){
 if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host){res.writeHead(403);return res.end();}
 let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>65536){res.writeHead(413);return res.end();}}
 try{const d=JSON.parse(body);if(!Array.isArray(d.selections)||d.selections.length<1||d.selections.length>20)throw Error('Preview supports 1–20 legs per request');const result=await prepare({name:'CUSTOM',selections:d.selections});res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({...result,risk:result.status==='PREVIEW_READY'?risk(result.legs):null,netRisk:result.status==='PREVIEW_READY'?await netPreview(result):null}));}catch(e){res.writeHead(400,{'Content-Type':'application/json'});return res.end(JSON.stringify({status:'WAIT_DATA',reason:String(e.message),researchOnly:true,autoOrders:false}));}
 }
 if(req.method!=='GET'){res.writeHead(405);return res.end();}
 if(u.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'v6-options-dashboard.html')));}
 if(u.pathname==='/api/market'){const asset=u.searchParams.get('asset');if(!assets.includes(asset)){res.writeHead(400);return res.end('Invalid market');}res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(await market(asset)));}
 res.writeHead(404);res.end('Not found');
 }catch(e){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'WAIT_DATA',researchOnly:true,autoOrders:false}));}
 });}
if(require.main===module)createServer().listen(8767,'127.0.0.1',()=>console.log('Options research server http://127.0.0.1:8767'));
module.exports={createServer};
