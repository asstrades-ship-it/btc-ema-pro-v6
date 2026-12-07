'use strict';
function monitor(p,{spot,quoteTime,marks,now}){
 const valid=(price,time)=>Number.isFinite(price)&&price>=0&&Number.isFinite(time)&&time<=now&&now-time<=30;
 if(!Number.isFinite(now)||!valid(spot,quoteTime)||spot<=0)return {status:'WAIT_DATA',events:[]};
 const state=JSON.parse(JSON.stringify(p.paperMovement??{referenceSpot:spot,series:{},history:[]}));
 const events=[];
 function check(key,price,reference,time){
 if(!(reference>0)||!valid(price,time))return;
 const old=state.series[key];if(old&&time<=old.time)return;
 const percent=100*(price/reference-1),previous=old?.reference===reference?old.percent:0;
 for(const threshold of [2,3,4,5])for(const sign of [1,-1])if(sign*percent>=threshold-1e-9&&sign*previous<threshold-1e-9)events.push({key,threshold:sign*threshold,percent,time,action:'REVIEW',autoOrders:false});
 state.series[key]={reference,percent,time};
 }
 check('MARKET',spot,state.referenceSpot,quoteTime);
 for(const l of p.legs){if(l.type==='perpetual')continue;const q=marks?.[l.symbol];if(q)check(l.symbol,q.mark,l.entryPrice,q.time);}
 state.history=[...state.history,...events].slice(-100);
 return {status:'READY',state,events,researchOnly:true,autoOrders:false};
}
module.exports={monitor};
