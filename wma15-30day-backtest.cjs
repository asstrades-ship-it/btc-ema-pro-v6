'use strict';
const assert=require('node:assert/strict');
const STEP=900, DAY=86400;
async function candles(symbol,start,end){
 const map=new Map();
 for(let s=start;s<end;s+=STEP*500){
 const e=Math.min(end,s+STEP*500);
 const u=new URL('https://api.india.delta.exchange/v2/history/candles');
 for(const [k,v] of Object.entries({symbol,resolution:'15m',start:s,end:e}))u.searchParams.set(k,v);
 const r=await fetch(u,{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const j=await r.json();if(!j.success||!Array.isArray(j.result))throw Error('Invalid response');
 for(const x of j.result)if(x.time>=start&&x.time<end)map.set(x.time,x);
 }
 return [...map.values()].sort((a,b)=>a.time-b.time);
}
function run(rows,start,end,qty){
 const expected=(end-start)/STEP+12;
 assert.equal(rows.length,expected,'Incomplete history');
 rows.forEach((x,i)=>{assert.equal(x.time,start-12*STEP+i*STEP);assert(Number.isFinite(x.close)&&x.close>0)});
 const w=i=>rows.slice(i-11,i+1).reduce((s,x,k)=>s+x.close*(k+1),0)/78;
 const weeks=Array.from({length:5},(_,i)=>({start:new Date((start+i*7*DAY)*1000).toISOString(),trades:0,wins:0,gross:0,fees:0,net:0}));
 let pos=null,equity=0,peak=0,drawdown=0,maxLoss=0;const trades=[];
 for(let i=12;i<rows.length;i++){
 const p=rows[i].close,t=rows[i].time+STEP,prev=rows[i-1].close;
 const side=p>w(i)&&prev<=w(i-1)?1:p<w(i)&&prev>=w(i-1)?-1:0;
 if(!side||pos?.side===side)continue;
 if(pos){
 const gross=(p-pos.price)*pos.side*qty*85,fees=(p+pos.price)*qty*.0005*1.18*85,net=gross-fees;
 const b=weeks[Math.min(4,Math.floor((t-start-1)/(7*DAY)))];
 b.trades++;b.wins+=net>0?1:0;b.gross+=gross;b.fees+=fees;b.net+=net;
 equity+=net;peak=Math.max(peak,equity);drawdown=Math.max(drawdown,peak-equity);maxLoss=Math.max(maxLoss,-net);
 trades.push({entry:pos,exit:t,price:p,gross,fees,net});
 }
 pos={side,price:p,time:t};
 }
 const total=weeks.reduce((a,b)=>{for(const k of ['trades','wins','gross','fees','net'])a[k]+=b[k];return a},{trades:0,wins:0,gross:0,fees:0,net:0});
 return {weeks,total,winRate:total.trades?100*total.wins/total.trades:null,realizedDrawdown:drawdown,maxLoss,openPosition:pos,trades};
}
async function main(){
 const end=Math.floor((Date.now()/1000-5)/STEP)*STEP,start=end-30*DAY;
 const result={start,end,assumptions:{usdInr:85,feeRate:.0005,gst:.18,slippage:0,fill:'signal candle close; theoretical',week:'rolling 7-day blocks by exit',initial:'flat',openTrades:'excluded from realized P&L'},markets:{}};
 for(const [symbol,qty] of [['BTCUSD',.01],['ETHUSD',.3]])result.markets[symbol]=run(await candles(symbol,start-12*STEP,end),start,end,qty);
 console.log(JSON.stringify(result,null,2));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={run};
