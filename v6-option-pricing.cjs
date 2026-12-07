'use strict';
function priceLeg(leg,quote,{now,maxAge=30,action='ENTRY',mode='AUTO',manualPrice}={}){
 if(!['perpetual','call','put'].includes(leg.type)||!['buy','sell'].includes(leg.side)||!['ENTRY','EXIT'].includes(action)||!['AUTO','MANUAL'].includes(mode))throw Error('Invalid pricing request');
 const side=action==='ENTRY'?leg.side:leg.side==='buy'?'sell':'buy';
 if(mode==='MANUAL'){
 if(!Number.isFinite(manualPrice)||manualPrice<0||(leg.type==='perpetual'&&manualPrice===0))throw Error('Invalid manual price');
 return {price:manualPrice,mode,side,action,hypothetical:true,filled:false};
 }
 if(!quote||!leg.symbol||quote.symbol!==leg.symbol||!Number.isFinite(now)||!Number.isFinite(maxAge)||maxAge<=0||!Number.isFinite(quote.time)||quote.time>now||now-quote.time>maxAge)return {status:'WAIT_DATA',filled:false};
 const {bid,ask}=quote;
 if(!Number.isFinite(bid)||!Number.isFinite(ask)||bid<=0||ask<bid)return {status:'WAIT_DATA',filled:false};
 return {status:'READY',price:side==='buy'?ask:bid,mode,side,action,quoteTime:quote.time,filled:false};
}
module.exports={priceLeg};
