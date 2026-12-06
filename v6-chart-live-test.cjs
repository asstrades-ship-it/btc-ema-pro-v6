'use strict';
const E=require('./engine'),D=require('./v6-chart-delivery.cjs'),R=require('./v6-chart-renderer.cjs');
(async()=>{
 const end=Math.floor((Date.now()/1000-5)/300)*300,data={};
 for(const tf of Object.keys(R.steps))data[tf]=await E.candles('BTCUSD',tf);
 const S=require('./stage1.cjs');const levels=[];
 for(const tf of ['3m','2h','4h','6h','1d'])data[tf]=await E.candles('BTCUSD',tf);
 for(const [tf,rows] of Object.entries(data)){const step=tf==='1m'?60:E.frames[tf];const closed=rows.filter(x=>x.time+step<=end);const series=S.series(closed);for(const [line,a] of Object.entries(series)){const value=a.at(-1);if(Number.isFinite(value))levels.push({tf,line,value});}}
 const chart=D.capture(data,{market:'BTCUSD',time:end,maLevels:levels});
 const image=D.png(chart);
 const f=new FormData();f.append('chat_id',process.env.TELEGRAM_CHAT_ID);f.append('photo',new Blob([image],{type:'image/png'}),'v6-test.png');f.append('caption','TEST — NOT A TRADE SIGNAL | BTCUSD | Five timeframe real candle chart | '+new Date(end*1000).toISOString());
 const r=await fetch('https://api.telegram.org/bot'+process.env.TELEGRAM_BOT_TOKEN+'/sendPhoto',{method:'POST',body:f,signal:AbortSignal.timeout(20000)});
 const j=await r.json();if(!r.ok||!j.ok)throw Error('Telegram test failed HTTP '+r.status);
 console.log('Real BTCUSD five timeframe Telegram photo accepted');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
