'use strict';
const {evaluate}=require('./v6-option-payoff.cjs');
function timeline(legs,scenarios){
 if(!Array.isArray(legs)||!legs.length||legs.length>20||!Array.isArray(scenarios)||!scenarios.length||scenarios.length>100)throw Error('Invalid timeline');
 const expiries=[...new Set(legs.filter(l=>l.type!=='perpetual').map(l=>l.expiry))].sort((a,b)=>a-b);
 const settlements=Object.create(null);let previous=-Infinity,previousCosts=0;
 const rows=scenarios.map(s=>{
 if(!Number.isFinite(s.time)||s.time<=previous)throw Error('Scenario times must increase');
 for(const [key,value] of Object.entries(s.settlements??{})){
 const expiry=Number(key);if(!expiries.includes(expiry)||expiry>s.time||!Number.isFinite(value)||value<0)throw Error('Invalid settlement');
 if(Object.hasOwn(settlements,key)&&settlements[key]!==value)throw Error('Settlement cannot change');
 settlements[key]=value;
 }
 const costs=s.costs??previousCosts;if(!Number.isFinite(costs)||costs<previousCosts)throw Error('Costs must be cumulative');
 const result=evaluate(legs,{time:s.time,spot:s.spot,futuresMark:s.futuresMark,settlements,marks:s.marks??{},costs});
 previous=s.time;previousCosts=costs;
 return {time:s.time,spot:s.spot,...result,settlements:{...settlements},remainingExpiries:expiries.filter(e=>e>s.time)};
 });
 return {status:'SCENARIO_READY',expiries,rows,researchOnly:true,autoOrders:false,assumption:'User supplied hypothetical settlement and active option marks; no forecast or actual fill'};
}
module.exports={timeline};
