'use strict';
const E=require('./engine'),D=require('./v6-chart-delivery.cjs'),R=require('./v6-chart-renderer.cjs');
(async()=>{
 const end=Math.floor((Date.now()/1000-5)/300)*300,data={};
 for(const tf of Object.keys(R.steps))data[tf]=await E.candles('BTCUSD',tf);
 const S=require('./stage1.cjs');const levels=[];
 for(const tf of ['3m','2h','4h','6h','1d'])data[tf]=tf==='1d'?await require('./stage31-history.cjs').dailyHistory('BTCUSD',Math.floor(Date.now()/1000)):await E.candles('BTCUSD',tf);
 for(const [tf,rows] of Object.entries(data)){const step=tf==='1m'?60:E.frames[tf];const closed=rows.filter(x=>x.time+step<=end);const series=S.series(closed);for(const [line,a] of Object.entries(series)){const value=a.at(-1);if(Number.isFinite(value))levels.push({tf,line,value});}}
 const chart=D.capture(data,{market:'BTCUSD',time:end,maLevels:levels});
 const original=D.png(chart), optimized=D.photo(chart);
 console.log('Chart bytes: PNG='+original.length+' optimized='+optimized.bytes.length+' format='+optimized.type);
 if(optimized.bytes.length>original.length)throw Error('Optimization increased size');
 const id='BTCUSD:COMBINED:'+end;
 const price=chart.frames.find(f=>f.tf==='5m').rows.at(-1).close;
 const fmt=l=>l.tf+' '+l.line+' '+l.value.toFixed(2);
 const up=chart.levels.filter(l=>l.value>price).sort((a,b)=>a.value-b.value).slice(0,5);
 const dn=chart.levels.filter(l=>l.value<price).sort((a,b)=>b.value-a.value).slice(0,5);
 const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const M=require('./mtf-live.cjs');
 const events=M.collect(data,end,end-900);
 const body=['Historical completed candle crossover test (last 15 minutes)',...events.map(e=>e.tf+' '+e.line+' '+e.side+' | '+e.level.toFixed(2)+' | '+new Date(e.time*1000).toISOString())].join('\n');
 console.log('Actual crossover events: '+events.length);
 const job={id,chart,chartMode:'both',title:'TEST — NOT A TRADE SIGNAL',body:events.length?body:body+'\nNo crossover in test window'};
 const detail=['TEST — NOT A TRADE SIGNAL','BTCUSD | 5m completed close: '+price,new Date(end*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata'})+' IST','Resistance',...up.map(fmt),'Support',...dn.map(fmt)].map(esc).join('\n');
 await D.send(job,detail);
 if(!job.chartProgress?.photo||!job.chartProgress?.text)throw Error('Both messages not confirmed');
 console.log('Real chart and separate text accepted');

})().catch(e=>{console.error(e.message);process.exitCode=1;});
