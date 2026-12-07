const assert=require('node:assert/strict'),{advise}=require('./v6-option-advisor.cjs');
const p={id:'s1',capital:100},l={maxLossPercent:10,reviewLossPercent:5,maxMarginPercent:80},d={time:100,net:0,riskVerified:true,marginPercent:30,hedgeGap:false,liquidationRisk:false,marketMovePercent:0,indicatorsComplete:true};
const run=x=>advise(p,{...d,...x},l,100).status;
assert.equal(run({}),'HOLD');assert.equal(run({net:-5}),'ADJUST');assert.equal(run({net:-10,riskVerified:false}),'EXIT');assert.equal(run({riskVerified:false}),'WAIT');assert.equal(run({marketMovePercent:3}),'ADJUST');assert.equal(run({liquidationRisk:true}),'EXIT');assert.equal(run({time:-300}),'WAIT');
console.log('Advisor risk gates and priority PASS');
