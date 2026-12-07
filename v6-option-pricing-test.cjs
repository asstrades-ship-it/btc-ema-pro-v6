const assert=require('node:assert/strict'),{priceLeg}=require('./v6-option-pricing.cjs');
for(const type of ['perpetual','call','put']){
 const leg={type,side:'buy',symbol:'TEST'},q={symbol:'TEST',time:100,bid:99,ask:101};
 assert.equal(priceLeg(leg,q,{now:110}).price,101);
 assert.equal(priceLeg(leg,q,{now:110,action:'EXIT'}).price,99);
 assert.equal(priceLeg({...leg,side:'sell'},q,{now:110}).price,99);
 assert.equal(priceLeg({...leg,side:'sell'},q,{now:110,action:'EXIT'}).price,101);
 assert.equal(priceLeg(leg,null,{mode:'MANUAL',manualPrice:95}).price,95);
 assert.equal(priceLeg(leg,q,{now:140}).status,'WAIT_DATA');
 assert.equal(priceLeg(leg,{...q,symbol:'OTHER'},{now:110}).status,'WAIT_DATA');
 assert.throws(()=>priceLeg(leg,q,{mode:'MANUAL',manualPrice:-1}));
}
console.log('Futures and options AUTO/MANUAL pricing PASS');
