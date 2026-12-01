'use strict';
const E=require('./engine'), S=require('./stage1.cjs'), C=require('./stage3.cjs'), Z=require('./stage2.cjs'), L=require('./v7-levels.cjs');
const M=require('./v7-stage4/master35'), H=require('./v7-stage4/session1543'), D=require('./v7-stage4/donchian61'), B=require('./v7-stage4/breakout61'), R=require('./v7-stage4/rejection61'), Q=require('./v7-stage4/compression61');
function scan(data,now=Math.floor(Date.now()/1000)){
 const end=Math.floor((now-5)/300)*300, cutoff=end-300, base=C.scan(data,now), errors={...base.errors}, indicators={}, zones=[], events=[], ma=[];
 const add=(label,low,high,asOf)=>{if([low,high,asOf].every(Number.isFinite)&&low>0&&high>=low&&asOf<=cutoff)zones.push({label,low,high,asOf});};
 for(const [tf,step] of Object.entries(E.frames)){try{const a=(data[tf]||[]).filter(r=>r.time+step<=end).sort((x,y)=>x.time-y.time);if(a.length<220||a.at(-1).time+step!==Math.floor(end/step)*step||a.some((r,i)=>!['open','high','low','close','volume'].every(k=>Number.isFinite(r[k]))||r.volume<0||r.low<=0||r.high<Math.max(r.open,r.close)||r.low>Math.min(r.open,r.close)||(i&&r.time-a[i-1].time!==step)))throw Error('Invalid or stale candles');const f=M.features(a),r=f.at(-1),regime=H.regime(a,step),donchian=D.zone(a,step,cutoff);const prior=a.filter(x=>x.time+step<=cutoff),s=S.scan(prior,tf,cutoff+5);for(const [name,price] of Object.entries(s.levels))if(price>0&&Number.isFinite(price))ma.push({tf,name,price,asOf:s.time});indicators[tf]={time:r.time+step,regime,donchian,atr:r.atr,relativeVolume:r.rvol,compression:Q.zone(r,{thresholdATR:1,moderateATR:2})};if(donchian)for(const k of ['high','mid','low'])add('DONCHIAN-'+tf+'-'+k,donchian[k],donchian[k],donchian.asOf);}catch(e){errors[tf]=e.message;}}
 const a=data['5m'].filter(r=>r.time+300<=end), f=M.features(a), day=Math.floor(cutoff/86400)*86400, ctx=L.context(data['1d'],a,cutoff-1), sessions=H.sessions(a,cutoff).slice(-6);
 for(const [n,o] of Object.entries(ctx.orb))for(const k of ['H','L','M'])add('ORB'+n+'-'+k,o[k],o[k],day+Number(n)*60);
 for(const s of sessions)for(const k of ['high','mid','low'])add('HLM-'+s.time+'-'+k,s[k],s[k],s.end);
 for(const k of ['D','W','M','Y']){const p=base.levels.filter(x=>x.tf==='CPR-'+k),bc=p.find(x=>x.name==='BC'),tc=p.find(x=>x.name==='TC');if(bc&&tc)add('CPR-'+k,Math.min(bc.price,tc.price),Math.max(bc.price,tc.price),bc.asOf);}
 for(const z of zones){events.push(...B.detect(f,300,z,end),...R.detect(f,300,[z],end));}
 const combined=Z.zones([...ma,...base.levels,...zones.filter(z=>z.low===z.high).map(z=>({tf:z.label.split('-')[0],name:z.label,price:z.low,asOf:z.asOf}))],base.price,base.price*.001).filter(z=>z.frames.length>=2);
 return {time:end,price:base.price,complete:!Object.keys(errors).length,errors,indicators,orb:ctx.orb,sessions,sessionVWAP:ctx.sessionVWAP,zones,events:events.map(e=>({...e,informational:true})),maCount:ma.length,cprCount:base.cprCount,combined};
}
module.exports={scan};
