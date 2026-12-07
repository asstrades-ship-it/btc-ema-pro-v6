'use strict';
const fs=require('node:fs'),path=require('node:path');
function read(asset,now,{file=path.join(__dirname,'stage8-state.json')}={}){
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
 return {signals,missing,source:'Local Stage 8 state file',researchOnly:true,indicatorsComplete:false,autoOrders:false};
}
module.exports={read};
