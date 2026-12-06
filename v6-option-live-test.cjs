'use strict';
const O=require('./v6-option-intelligence.cjs');
async function main(){
 for(const asset of ['BTC','ETH']){
 const r=await fetch('https://api.india.delta.exchange/v2/tickers?contract_types=call_options,put_options&underlying_asset_symbols='+asset,{signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error(asset+' HTTP '+r.status);
 const j=await r.json();if(!j.success||!Array.isArray(j.result))throw Error('Invalid chain');
 const groups=new Map();
 for(const x of j.result){const m=/^([CP])-(BTC|ETH)-(\d+(?:\.\d+)?)-(\d{6})$/.exec(x.symbol||'');if(!m||m[2]!==asset)continue;const k=m[4],end=Date.UTC(2000+Number(k.slice(4)),Number(k.slice(2,4))-1,Number(k.slice(0,2)),12);if(end<=Date.now())continue;const g=groups.get(k)||{end,sides:new Set()};g.sides.add(m[1]);groups.set(k,g);}
 const expiry=[...groups].filter(([k,g])=>g.sides.size===2).sort((a,b)=>a[1].end-b[1].end)[0]?.[0];
 if(!expiry)throw Error(asset+' no eligible expiry');
 const s=await O.snapshot(asset,expiry);
 console.log(JSON.stringify({asset,expiry,legs:s.legs.length,pcr:s.pcr,volumePCR:s.volumePCR,futuresOI:s.futuresOI,spot:s.spot,atm:s.atm,maxPain:s.maxPain,researchOnly:true}));
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
