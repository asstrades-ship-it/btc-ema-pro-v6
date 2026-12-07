'use strict';
const {evaluate}=require('./v6-option-payoff.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
function start(db,{id,capital,legs,time,entryCosts=0}){
 if(!id||!Number.isFinite(capital)||capital<=0||!Number.isFinite(time)||!Number.isFinite(entryCosts)||entryCosts<0||entryCosts>=capital||!Array.isArray(legs)||!legs.length)throw Error('Invalid portfolio');
 db.portfolios??={};
 if(Object.hasOwn(db.portfolios,id)||['__proto__','constructor','prototype'].includes(id))throw Error('Duplicate or invalid id');
 if(legs.some(l=>l.type!=='perpetual'&&l.expiry<=time))throw Error('Expired entry');
 evaluate(legs,{time,spot:0,futuresMark:0,marks:Object.fromEntries(legs.map(l=>[l.id,l.entryPrice]))});
 return db.portfolios[id]={id,capital,legs:clone(legs),time,lastTime:time,status:'RUNNING',entryCosts,researchOnly:true,autoOrders:false};
}
function mark(p,scenario){
 if(p.status==='CLOSED')throw Error('Closed portfolio');
 if(!Number.isFinite(scenario.time)||scenario.time<p.lastTime)throw Error('Stale valuation');
 const v=evaluate(p.legs,{...scenario,costs:p.entryCosts+(scenario.costs??0)});
 p.lastTime=scenario.time;p.valuation=v;p.equity=p.capital+v.net;
 if(v.rows.every(r=>r.settled))p.status='CLOSED';
 return v;
}
function pause(p){if(p.status!=='RUNNING')throw Error('Not running');p.status='PAUSED';}
function resume(p){if(p.status!=='PAUSED')throw Error('Not paused');p.status='RUNNING';}
module.exports={start,mark,pause,resume};
