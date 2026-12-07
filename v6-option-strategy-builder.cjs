'use strict';
const templates={
 BULL_CALL:[['call','buy'],['call','sell']],
 BEAR_CALL:[['call','sell'],['call','buy']],
 BULL_PUT:[['put','buy'],['put','sell']],
 BEAR_PUT:[['put','sell'],['put','buy']],
 IRON_CONDOR:[['put','buy'],['put','sell'],['call','sell'],['call','buy']],
 CALL_BUTTERFLY:[['call','buy'],['call','sell',2],['call','buy']],
 LONG_STRADDLE:[['call','buy'],['put','buy']],
 SHORT_STRADDLE:[['call','sell'],['put','sell']],
 LONG_STRANGLE:[['put','buy'],['call','buy']],
 SHORT_STRANGLE:[['put','sell'],['call','sell']],
 CALL_CALENDAR:[['call','sell'],['call','buy']],
 PUT_CALENDAR:[['put','sell'],['put','buy']],
 CALL_DIAGONAL:[['call','sell'],['call','buy']],
 PUT_DIAGONAL:[['put','sell'],['put','buy']],
 PROTECTIVE_PUT:[['perpetual','buy'],['put','buy']],
 PROTECTIVE_CALL:[['perpetual','sell'],['call','buy']],
 LONG_COLLAR:[['perpetual','buy'],['put','buy'],['call','sell']],
 SHORT_COLLAR:[['perpetual','sell'],['call','buy'],['put','sell']],
 FUTURES_LONG:[['perpetual','buy']],FUTURES_SHORT:[['perpetual','sell']]
};
function build(name,inputs){
 const t=name==='CUSTOM'?inputs.map(x=>[x.type,x.side]):templates[name];
 if(!t||!Array.isArray(inputs)||!inputs.length||inputs.length!==t.length)throw Error('Invalid template inputs');
 const legs=t.map(([type,side,m=1],i)=>{
 const x=inputs[i];
 if(!['call','put','perpetual'].includes(type)||!['buy','sell'].includes(side)||!Number.isSafeInteger(x.lots)||x.lots<=0||!Number.isFinite(x.contractSize)||x.contractSize<=0||!Number.isFinite(x.entryPrice)||x.entryPrice<0)throw Error('Invalid leg');
 if(type!=='perpetual'&&(!Number.isFinite(x.strike)||x.strike<=0||!Number.isFinite(x.expiry)))throw Error('Invalid option');
 return {id:'leg-'+i,type,side,lots:x.lots*m,contractSize:x.contractSize,quantity:x.lots*m*x.contractSize,entryPrice:x.entryPrice,...(type==='perpetual'?{}:{strike:x.strike,expiry:x.expiry})};
 });
 return {name,legs,researchOnly:true,autoOrders:false,riskVerified:false};
}
module.exports={templates,build};
