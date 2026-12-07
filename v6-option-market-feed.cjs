'use strict';
const {compareChains}=require('./v6-option-chain-history.cjs');
const BASE='https://api.india.delta.exchange/v2/';
const number=v=>v==null||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const seconds=v=>{const n=number(v);return n===null?null:n>1e14?n/1e6:n>1e11?n/1e3:n;};
async function read(path,fetcher){const r=await fetcher(BASE+path,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(j.success!==true||!j.result)throw Error('Invalid response');return j.result;}
async function loadMarket(asset,{fetcher=fetch,clock=()=>Date.now()/1000,history=[]}={}){
 if(!['BTC','ETH','XAUT'].includes(asset))throw Error('Unsupported market');
 try{
 const [chain,future]=await Promise.all([read('tickers?contract_types=call_options%2Cput_options&underlying_asset_symbols='+asset,fetcher),read('tickers/'+asset+'USD',fetcher)]);
 if(!Array.isArray(chain))throw Error('Invalid chain');
 const now=clock(),fresh=t=>Number.isFinite(t)&&t<=now&&now-t<=30;
 const pattern=new RegExp('^[CP]-'+asset+'-[0-9.]+-[0-9]{6}$');
 const quotes=chain.filter(x=>pattern.test(x.symbol)).map(x=>({symbol:x.symbol,time:seconds(x.timestamp),mark:number(x.mark_price),bid:number(x.quotes?.best_bid),ask:number(x.quotes?.best_ask),oi:number(x.oi),volume:number(x.volume)})).filter(x=>fresh(x.time)&&x.mark!==null&&x.mark>=0);
 const futures=future.symbol===asset+'USD'&&fresh(seconds(future.timestamp))&&number(future.mark_price)>0?{symbol:future.symbol,mark:number(future.mark_price),time:seconds(future.timestamp)}:null;
 return {asset,status:quotes.length&&futures?'READY':'WAIT_DATA',futures,quotes,...compareChains(quotes,history,now),researchOnly:true,autoOrders:false};
 }catch(e){return {asset,status:'WAIT_DATA',reason:String(e.message),futures:null,quotes:[],groups:{},researchOnly:true,autoOrders:false};}
}
module.exports={loadMarket};
