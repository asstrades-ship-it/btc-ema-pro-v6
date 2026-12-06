'use strict';
function sessionORB(rows,end,start=Math.floor(end/14400)*14400){
 const session=1+Math.floor((start%86400)/14400);
 const ranges={};
 for(const minutes of [5,15,60,240]){
 const finish=start+minutes*60;
 if(end<finish){ranges[minutes]={status:'PENDING',finish};continue;}
 const a=rows.filter(x=>x.time>=start&&x.time<finish&&x.time+300<=end).sort((x,y)=>x.time-y.time);
 if(a.length!==minutes/5||a.some((x,i)=>x.time!==start+i*300||!Number.isFinite(x.high)||!Number.isFinite(x.low)||x.high<x.low||x.low<=0)){ranges[minutes]={status:'DATA UNAVAILABLE',finish};continue;}
 const H=Math.max(...a.map(x=>x.high)),L=Math.min(...a.map(x=>x.low));ranges[minutes]={status:'READY',H,L,M:(H+L)/2,finish};
 }
 return {session,start,end:start+14400,ranges};
}
function sessions(rows,end){const start=Math.floor(end/14400)*14400;return {current:sessionORB(rows,end,start),previous:sessionORB(rows,end,start-14400)};}
module.exports={sessionORB,sessions};
