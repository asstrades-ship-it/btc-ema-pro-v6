'use strict';
function compareChains(current,history,now){
 if(!Array.isArray(current)||!Array.isArray(history)||!Number.isFinite(now))throw Error('Invalid chain history');
 const old=new Map();
 for(const x of history){if(!x.symbol||!Number.isFinite(x.time)||x.time>now-300||x.time<now-360)continue;if(!old.has(x.symbol)||old.get(x.symbol).time<x.time)old.set(x.symbol,x);}
 const groups={};
 for(const x of current){
 if(!/^[CP]-(BTC|ETH|XAUT)-[0-9.]+-[0-9]{6}$/.test(x.symbol)||!Number.isFinite(x.time)||x.time>now||now-x.time>30)continue;
 const [,asset,strike,expiry]=x.symbol.split('-'),key=asset+':'+expiry,p=old.get(x.symbol);
 const valid=v=>Number.isFinite(v)&&v>=0;
 const change=(a,b)=>valid(a)&&valid(b)?a-b:null;
 (groups[key]??=[]).push({...x,asset,strike:Number(strike),expiry,previousPrice:p&&valid(p.mark)?p.mark:null,priceChange5m:p?change(x.mark,p.mark):null,oiChange5m:p?change(x.oi,p.oi):null,previousTime:p?.time??null,historyStatus:p&&valid(p.mark)?'READY':'WAIT_DATA'});
 }
 return {groups,researchOnly:true,autoOrders:false};
}
module.exports={compareChains};
