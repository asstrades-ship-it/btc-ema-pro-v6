import assert from 'node:assert/strict';
import {priceLeg} from './pricing.mjs';
import {templates} from './strategy-builder.mjs';
import {prepare} from './builder-integration.mjs';
import {compareChains} from './chain-history.mjs';
const now=1000,symbol='C-BTC-60000-091226',leg={symbol,type:'call',side:'buy'},quote={symbol,time:990,bid:10,ask:12};
assert.equal(priceLeg(leg,quote,{now}).price,12);
assert.equal(priceLeg({...leg,side:'sell'},quote,{now}).price,10);
assert.equal(priceLeg(leg,{...quote,time:900},{now}).status,'WAIT_DATA');
assert.equal(priceLeg(leg,quote,{mode:'MANUAL',manualPrice:11}).hypothetical,true);
assert.equal(Object.keys(templates).length,20);
for(const [name,rules] of Object.entries(templates)){
 const selections=rules.map(([type])=>({symbol:type==='perpetual'?'BTCUSD':(type==='call'?'C':'P')+'-BTC-60000-091226',lots:1}));
 const result=await prepare({name,selections},async s=>({...s,type:s.symbol==='BTCUSD'?'perpetual':s.symbol.startsWith('C-')?'call':'put',entryPrice:10}));
 assert.equal(result.status,'PREVIEW_READY');assert.equal(result.autoOrders,false);assert.equal(result.entryAuthorized,false);
}
const h=compareChains([{symbol,time:990,mark:12,oi:8}],[{symbol,time:690,mark:10,oi:5}],now);
assert.equal(h.groups['BTC:091226'][0].priceChange5m,2);
assert.equal(h.groups['BTC:091226'][0].oiChange5m,3);
console.log('Cloud smoke tests passed');
