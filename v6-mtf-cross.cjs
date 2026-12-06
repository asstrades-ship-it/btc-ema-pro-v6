'use strict';
const S=require('./stage1.cjs');
const steps={'1m':60,'3m':180,'5m':300,'15m':900,'30m':1800,'1h':3600,'2h':7200,'4h':14400,'6h':21600,'1d':86400};
function scan(data,end,market,previousEnd=end-300){
 const events=[],levels=[],unavailable=[];
 for(const [tf,step] of Object.entries(steps)){
 const rows=(data[tf]||[]).filter(r=>r.time+step<=end).sort((a,b)=>a.time-b.time);
 if(rows.length<201||rows.at(-1).time+step!==Math.floor(end/step)*step||rows.some((r,i)=>!['time','high','low','close','volume'].every(k=>Number.isFinite(r[k]))||r.volume<0||(i&&r.time-rows[i-1].time!==step))){unavailable.push(tf);continue;}
 const a=S.series(rows);let day=-1,pv=0,v=0,complete=false;
 a.VWAP=rows.map(r=>{const d=Math.floor(r.time/86400);if(d!==day){day=d;pv=0;v=0;complete=r.time===d*86400;}pv+=(r.high+r.low+r.close)/3*r.volume;v+=r.volume;return complete&&v>0?pv/v:null;});
 const last=rows.length-1;
 for(const [line,values] of Object.entries(a))if(Number.isFinite(values[last]))levels.push({tf,line,value:values[last]});
 for(let i=1;i<rows.length;i++){
 const time=rows[i].time+step;if(time<=previousEnd)continue;
 const add=(type,line,d)=>{if(d)events.push({id:[market,tf,type,line,d,time].join(':'),tf,type,line,side:d>0?'ABOVE':'BELOW',time,informational:true});};
 for(const [line,v] of Object.entries(a))if(line!=='VWAP'||Math.floor(rows[i].time/86400)===Math.floor(rows[i-1].time/86400))add('PRICE_CROSS',line,S.cross(rows[i-1].close,v[i-1],rows[i].close,v[i]));
 for(const [x,y] of [['EMA21','EMA50'],['EMA21','EMA200'],['EMA50','EMA200'],['WMA12','WMA144'],['WMA12','EMA21'],['WMA12','EMA50'],['WMA12','EMA200']]){const u=a[x+'_close'],v=a[y+'_close'];add('MA_CROSS',x+'/'+y,S.cross(u[i-1],v[i-1],u[i],v[i]));}
 }
 }
 return {events,levels,unavailable,entryAuthorized:false};
}
module.exports={scan,steps};
