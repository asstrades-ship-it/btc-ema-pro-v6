'use strict';
function model(snapshots,asOf,settings={}){
 const valid=snapshots.filter(s=>Number.isFinite(s.time)&&s.time<=asOf&&s.researchOnly===true);
 const groups=new Map();
 for(const s of valid){const key=s.asset+':'+s.expiry;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);}
 const panels=[],levels=[];
 for(const [key,raw] of groups){
 const rows=raw.sort((a,b)=>a.time-b.time);
 const last=rows.at(-1);
 const stale=asOf-last.time>(settings.maxAgeSeconds??900);
 panels.push({key,asset:last.asset,expiry:last.expiry,stale,points:rows.map(s=>({time:s.time,pcr:s.pcr,volumePCR:s.volumePCR,atmPCR:s.atmPCR,futuresOI:s.futuresOI,callOI:s.callOI,putOI:s.putOI,spot:s.spot,atmStraddle:s.atmStraddle,maxPain:s.maxPain}))});
 if(stale)continue;
 for(const [side,items] of [['CALL_OI',last.resistance],['PUT_OI',last.support]])for(const l of items||[])if(Number.isFinite(l.strike))levels.push({key,side,value:l.strike,oi:l.oi,asOf:last.time,warningOnly:true});
 if(Number.isFinite(last.maxPain))levels.push({key,side:'MAX_PAIN',value:last.maxPain,asOf:last.time,warningOnly:true});
 }
 return {asOf,panels,levels,entryAuthorized:false,researchOnly:true};
}
module.exports={model};
