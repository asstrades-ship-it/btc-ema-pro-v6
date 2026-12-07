const assert=require('node:assert/strict'),{compareChains}=require('./v6-option-chain-history.cjs');
const a={symbol:'C-BTC-60000-071226',time:1000,mark:120,oi:50},b={...a,symbol:'C-BTC-60000-081226'};
const r=compareChains([a,b],[{...a,time:700,mark:100,oi:40},{...a,time:900,mark:119}],1000);
assert.equal(r.groups['BTC:071226'][0].priceChange5m,20);
assert.equal(r.groups['BTC:071226'][0].oiChange5m,10);
assert.equal(r.groups['BTC:081226'][0].historyStatus,'WAIT_DATA');
console.log('Multi-expiry five-minute history PASS');
