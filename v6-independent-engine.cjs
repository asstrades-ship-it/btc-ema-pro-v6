'use strict';
const steps={'5m':300,'15m':900,'30m':1800,'1h':3600};
function scan(db,{market,tf='15m',rows,end,enabled={WMA:true,EMA:true}}){
 const step=steps[tf],qty={BTCUSD:.01,ETHUSD:.3}[market];
 if(!step||!qty||!Number.isInteger(end)||end%step)throw Error('Invalid market/timeframe/end');
 const a=rows.filter(x=>x.time+step<=end).sort((a,b)=>a.time-b.time).slice(-400);
 if(a.length!==400||a[399].time+step!==end||a.some((x,i)=>!Number.isFinite(x.close)||x.close<=0||x.time!==end-(400-i)*step))return {status:'WAIT_DATA',events:[]};
 const w=(i,n)=>a.slice(i-n+1,i+1).reduce((s,x,k)=>s+x.close*(k+1),0)/(n*(n+1)/2);
 const ema=n=>{let v=0;return a.map((x,i)=>{if(i<n)v+=x.close/n;else v+=(x.close-v)*2/(n+1);return v;});};
 const e=ema(21),f=ema(50),g=ema(200),i=399,p=a[i].close,prev=a[i-1].close;
 const wt=Math.sign(w(i,12)-w(i,144)),et=e[i]>f[i]&&f[i]>g[i]?1:e[i]<f[i]&&f[i]<g[i]?-1:0;
 db.independentStrategies??={};const events=[];
 for(const mode of ['WMA','EMA']){
 const key=[market,tf,mode].join(':'),old=db.independentStrategies[key];
 if(old&&old.time>=end)continue;
 const trend=mode==='WMA'?wt:et,line=mode==='WMA'?w(i,12):e[i],prior=mode==='WMA'?w(i-1,12):e[i-1];
 const side=p>line&&prev<=prior?1:p<line&&prev>=prior?-1:0;
 const state={time:end,trend,position:old?.position??null,net:old?.net??0,trades:old?.trades??0,enabled:!!enabled[mode]};
 db.independentStrategies[key]=state;
 if(!old)continue;
 if(old.time+step!==end||old.gap){state.gap=!!state.position;continue;}
 const emit=(type,details)=>events.push({id:key+':'+end+':'+type,market,tf,mode,type,time:end,...details,researchOnly:true});
 if(old.trend!==trend)emit('TREND',{trend});
 if(!side||state.position?.side===side)continue;
 if(state.position){const pos=state.position,gross=(p-pos.price)*pos.side*qty*85,fees=(p+pos.price)*qty*.0005*1.18*85,net=gross-fees;state.net+=net;state.trades++;state.position=null;emit('EXIT',{side:pos.side,price:p,net,fees});}
 if(enabled[mode]&&trend===side){state.position={side,price:p,time:end};emit('ENTRY',{side,price:p});}
 }
 return {status:'RESEARCH_ONLY',events};
}
module.exports={scan};
