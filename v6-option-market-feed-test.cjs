'use strict';
const assert=require('node:assert/strict');
const {loadMarket}=require('./v6-option-market-feed.cjs');
(async()=>{
const now=1800000000;
for(const asset of ['BTC','ETH','XAUT']){
 const symbol='C-'+asset+'-4000-311226';
 const q={symbol,timestamp:now*1e6,mark_price:'25',quotes:{best_bid:'24',best_ask:'26'},oi:'10',volume:'5'};
 const f={symbol:asset+'USD',timestamp:now*1e6,mark_price:'4000'};
 const fetcher=async url=>({ok:true,json:async()=>({success:true,result:url.includes('?')?[q]:f})});
 const r=await loadMarket(asset,{fetcher,clock:()=>now,history:[{symbol,time:now-300,mark:20,oi:8}]});
 assert.equal(r.status,'READY');assert.equal(r.futures.mark,4000);assert.equal(r.quotes[0].bid,24);assert.equal(r.groups[asset+':311226'][0].priceChange5m,5);assert.equal(r.autoOrders,false);
 assert.equal((await loadMarket(asset,{fetcher,clock:()=>now+31})).status,'WAIT_DATA');
 assert.equal((await loadMarket(asset,{fetcher:async()=>{throw Error('offline')},clock:()=>now})).status,'WAIT_DATA');
}
await assert.rejects(()=>loadMarket('INVALID'));
console.log('BTC ETH XAUT market feed fixture tests PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
