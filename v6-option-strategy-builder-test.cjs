const assert=require('node:assert/strict'),B=require('./v6-option-strategy-builder.cjs'),P=require('./v6-option-payoff.cjs');
const f={lots:10,contractSize:.001,entryPrice:100},o={lots:10,contractSize:.001,entryPrice:5,strike:100,expiry:200};
const s=B.build('PROTECTIVE_PUT',[f,o]);
assert.equal(s.legs[0].quantity,.01);
assert.ok(Math.abs(P.evaluate(s.legs,{time:200,spot:80,futuresMark:80,settlements:{200:80}}).net+.05)<1e-10);
assert.equal(B.build('CUSTOM',[{...f,type:'perpetual',side:'sell'},{...o,type:'call',side:'buy'}]).legs.length,2);
assert.equal(B.build('CALL_BUTTERFLY',[o,o,o]).legs[1].lots,20);
assert.throws(()=>B.build('FUTURES_LONG',[{...f,contractSize:0}]));
console.log('Futures and options template tests PASS');
