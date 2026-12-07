const assert=require('node:assert/strict'),B=require('./v6-option-builder-integration.cjs');
(async()=>{
 const resolve=async s=>({...s,type:s.symbol==='BTCUSD'?'perpetual':'put',quantity:s.lots*.001,entryPrice:s.manualPrice??100,strike:100,expiry:200});
 const selections=[{symbol:'BTCUSD',lots:10,side:'buy'},{symbol:'P-BTC-100-071226',lots:10,side:'buy',mode:'MANUAL',manualPrice:5}];
 const b=await B.prepare({name:'PROTECTIVE_PUT',selections},resolve);
 assert.equal(b.status,'PREVIEW_READY');assert.equal(b.legs[1].entryPrice,5);
 assert.equal(b.entryAuthorized,false);
 assert.ok(Math.abs(B.preview(b,{time:200,spot:80,futuresMark:80,settlements:{200:80}}).net+.05)<1e-10);
 await assert.rejects(()=>B.prepare({name:'BULL_CALL',selections},resolve));
 console.log('Chain selection and futures strategy integration PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
