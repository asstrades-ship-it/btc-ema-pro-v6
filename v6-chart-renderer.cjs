'use strict';
const S=require('./stage1.cjs');
const steps={'1m':60,'5m':300,'15m':900,'30m':1800,'1h':3600};
const colors={WMA12:'#000000',WMA144:'#00FFFF',EMA21:'#00ff00',EMA50:'#008000',EMA200:'#ff00ff',VWAP:'#6a6aff'};
function frame(rows,tf,end){
 const step=steps[tf];if(!step)throw Error('Unsupported timeframe');
 const r=rows.filter(x=>x.time+step<=end);
 if(r.length<249||r.some((x,i)=>!['time','open','high','low','close','volume'].every(k=>Number.isFinite(x[k]))||(i&&x.time-r[i-1].time!==step))||r.at(-1).time+step!==Math.floor(end/step)*step)throw Error('Missing or stale '+tf+' candles');
 const s=S.series(r);let day=-1,pv=0,v=0;
 s.VWAP=r.map(x=>{const d=Math.floor(x.time/86400);if(d!==day){day=d;pv=v=0;}pv+=(x.high+x.low+x.close)/3*x.volume;v+=x.volume;return v>0?pv/v:null;});
 return {rows:r.slice(-50),series:Object.fromEntries(Object.entries(s).map(([k,a])=>[k,a.slice(-50)]))};
}
function svg(frames,market,end,levels=[]){
 const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const out=['<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="'+(120+frames.length*440)+'" viewBox="0 0 1800 '+(120+frames.length*440)+'"><rect width="100%" height="100%" fill="white"/>'];
 const label=(x,y,t,c='#111827',size=18)=>out.push('<text x="'+x+'" y="'+y+'" fill="'+c+'" font-family="sans-serif" font-size="'+size+'">'+esc(t)+'</text>');
 label(20,30,'ENTRY: WAIT | '+market+' | Indicator events only', '#111827',26);
 label(1100,30,"S/R reference: "+(frames.find(f=>f.tf==="5m")||frames[0]).rows.at(-1).close.toFixed(2),"#111827",22);
 label(20,58,new Date(end*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})+' IST | Completed candles');
 const patterns={'CPR-D':'none','CPR-W':'12 6','CPR-M':'2 6','CPR-Y':'14 5 2 5','ORB':'8 3','4H':'4 3'};
 const legend=[['CPR-D','#9F00FF'],['CPR-W','#9F00FF'],['CPR-M','#9F00FF'],['CPR-Y','#9F00FF'],['ORB','#b45309'],['4H','#475569']];
 legend.forEach(([k,c],i)=>{const xx=20+i*220;out.push('<line x1="'+xx+'" x2="'+(xx+45)+'" y1="91" y2="91" stroke="'+c+'" stroke-width="3" stroke-dasharray="'+patterns[k]+'"/>');label(xx+52,97,k,c,18);});
 frames.forEach(({tf,rows,series},i)=>{
 const top=120+i*440, vals=[...rows.flatMap(r=>[r.high,r.low]),...Object.values(series).flat().filter(Number.isFinite)];
 const lo=Math.min(...vals),hi=Math.max(...vals),pad=(hi-lo||1)*.06;
 const y=v=>top+35+340*(hi+pad-v)/(hi-lo+2*pad),x=j=>30+j*18;
 label(20,top+24,tf+' | Close '+rows.at(-1).close.toFixed(2),'#111827',22);
 for(let j=0;j<5;j++){const p=lo+(hi-lo)*j/4;out.push('<path d="M20 '+y(p)+' H930" stroke="#e5e7eb"/>');label(940,y(p)+5,p.toFixed(2),"#555",16);}
 // Current snapshot levels, not historical indicator trajectories.
 for(const l of levels){if(!patterns[l.tf]||!Number.isFinite(l.value)||l.value<lo-pad||l.value>hi+pad)continue;
 const c=/^#[0-9a-f]{6}$/i.test(l.color||'')?l.color:l.tf==='ORB'?'#b45309':'#475569';
 out.push('<line x1="20" x2="930" y1="'+y(l.value)+'" y2="'+y(l.value)+'" stroke="'+c+'" stroke-width="'+(l.tf==='CPR-Y'?3:1.8)+'" stroke-dasharray="'+patterns[l.tf]+'" opacity="0.7"/>');}
 rows.forEach((r,j)=>{const c=r.close>=r.open?'#0000ff':'#ff0000';out.push('<path d="M'+x(j)+' '+y(r.high)+' V'+y(r.low)+'" stroke="'+c+'"/><rect x="'+(x(j)-5)+'" y="'+Math.min(y(r.open),y(r.close))+'" width="10" height="'+Math.max(1,Math.abs(y(r.open)-y(r.close)))+'" fill="'+c+'"/>');});
 for(const [k,a] of Object.entries(series)){const c=colors[k.split('_')[0]]||'#555';for(let j=1;j<a.length;j++){if(!Number.isFinite(a[j-1])||!Number.isFinite(a[j]))continue;out.push('<line x1="'+x(j-1)+'" y1="'+y(a[j-1])+'" x2="'+x(j)+'" y2="'+y(a[j])+'" stroke="'+c+'" stroke-width="3"/>');}}
 const p=(frames.find(f=>f.tf==="5m")||frames[0]).rows.at(-1).close;for(const [side,arr] of [['R',levels.filter(l=>l.value>p).sort((a,b)=>a.value-b.value)],['S',levels.filter(l=>l.value<p).sort((a,b)=>b.value-a.value)]])arr.slice(0,5).forEach((l,j)=>{const c=side==='R'?'#dc2626':'#15803d';if(!patterns[l.tf]&&l.value>=lo-pad&&l.value<=hi+pad)out.push('<path d="M20 '+y(l.value)+' H930" stroke="'+c+'" stroke-dasharray="5 4"/>');label(1050,top+40+(side==='R'?j:j+5)*32,side+(j+1)+' '+l.tf+' '+l.line.replace('_',' ')+' '+l.value.toFixed(2),c,20);});
 Object.entries(series).forEach(([k,a],j)=>{const v=a.at(-1);if(!Number.isFinite(v))return;const c=colors[k.split('_')[0]]||'#555';const yy=top+35+j*25;out.push('<rect x="1480" y="'+(yy-15)+'" width="14" height="14" fill="'+c+'"/>');label(1502,yy,k.replace('_',' ')+' '+v.toFixed(2),'#111827',18);});
 for(const j of [0,10,20,30,40,49])label(Math.max(5,x(j)-20),top+410,new Date((rows[j].time+steps[tf])*1000).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}),'#555',16);label(1050,top+410,'IST candle close','#555',16);
 });return out.join('')+'</svg>';
}
module.exports={frame,svg,steps};
