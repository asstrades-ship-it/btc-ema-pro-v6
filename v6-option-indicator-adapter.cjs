'use strict';
const fs=require('node:fs'),path=require('node:path');
function read(asset,now,{file=path.join(process.env.V6_OPTIONS_STAGE8_DIR||__dirname,'stage8-state.json')}={}){
 const signals={},missing=[];
 try{
 if(!['BTC','ETH','XAUT'].includes(asset)||!Number.isFinite(now))throw Error('Invalid input');
 const state=JSON.parse(fs.readFileSync(file,'utf8')),symbol=asset+'USD';
 const fresh=s=>s&&Number.isFinite(s.time)&&s.time<=now&&now-s.time<900&&s.time===Math.floor(now/900)*900;
 const w=state.wma15?.[symbol],m=state.mtfLive?.[symbol];
 if(fresh(w)&&!w.gap&&['LONG','SHORT','NEUTRAL'].includes(w.trend))signals.WMA12={status:{LONG:'BULLISH',SHORT:'BEARISH',NEUTRAL:'NEUTRAL'}[w.trend],time:w.time,tf:'15m'};
 else missing.push('WMA12 15m unavailable or stale');
 if(fresh(m)&&['BULLISH','BEARISH','NEUTRAL','SIDEWAYS','CHANGING'].includes(m.status))signals.MTF={status:m.status,time:m.time};
 else missing.push('MTF trend unavailable or stale');
 }catch{missing.push('Existing V6 state unavailable');}
 try{
 if(!['BTC','ETH','XAUT'].includes(asset)||!Number.isFinite(now))throw Error('Invalid input');
 const snap=JSON.parse(fs.readFileSync(path.join(path.dirname(file),'stage8-'+asset+'USD.json'),'utf8'));
 const t=snap.result?.time,price=snap.result?.price;
 if(snap.market!==asset+'USD'||snap.tf!=='5m'||snap.result?.complete!==true||!Number.isFinite(t)||t>now||now-t>=300||!Number.isFinite(price)||snap.rows?.at(-1)?.time+300!==t)throw Error('Stale snapshot');
 const side=(lo,hi)=>price>hi?'BULLISH':price<lo?'BEARISH':'NEUTRAL';
 const add=(key,values)=>{if(values.length&&values.every(Number.isFinite))signals[key]={status:side(Math.min(...values),Math.max(...values)),time:t,tf:'5m'};else missing.push(key+' unavailable');};
 const last=k=>snap.series?.[k]?.length===snap.rows.length?snap.series[k].at(-1):null;
 add('EMA',[last('EMA21_close'),last('EMA50_close'),last('EMA200_close')]);
 add('VWAP',[last('VWAP')]);
 for(const period of ['D','W','M','Y'])add('CPR-'+period,['BC','TC'].map(k=>snap.lines?.find(l=>l.name==='CPR-'+period+' '+k)?.value));
 for(const period of [5,15,60,240]){
 const key='ORB'+period;
 const [lo,hi,mid]=['L','H','M'].map(k=>snap.lines?.find(l=>l.key===key&&l.name===key+'-'+k)?.value);
 if([lo,hi,mid].every(Number.isFinite)&&hi>=lo&&mid>=lo&&mid<=hi){add(key,[lo,hi]);Object.assign(signals[key],{low:lo,high:hi,mid});}
 else missing.push(key+' range unavailable');
 }
 }catch{missing.push('EMA / VWAP / CPR / ORB snapshot unavailable or stale');}
 return {signals,missing,source:'Local Stage 8 state file',researchOnly:true,indicatorsComplete:false,autoOrders:false};
}
module.exports={read};
