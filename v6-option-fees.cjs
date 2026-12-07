'use strict';
function fee(leg,{spot,price,liquidity='TAKER',settlement=false,premiumCap=0.035,gstRate=0.18}={}){
 const rate=settlement||liquidity==='TAKER'?leg.takerRate:leg.makerRate;
 if(!['MAKER','TAKER'].includes(liquidity)||!['call','put','perpetual'].includes(leg.type)||![spot,price,rate,premiumCap,gstRate,leg.quantity].every(Number.isFinite)||spot<=0||price<0||rate<0||premiumCap<0||premiumCap>1||gstRate<0||leg.quantity<=0)throw Error('WAIT_DATA: invalid fee inputs');
 const notional=spot*leg.quantity,raw=notional*rate;
 const brokerage=leg.type==='perpetual'?raw:Math.min(raw,price*leg.quantity*premiumCap);
 const gst=brokerage*gstRate;
 return {notional,rate,brokerage,gst,total:brokerage+gst,estimated:true};
}
function roundTrip(leg,{entrySpot,exitSpot,exitPrice,entryLiquidity='TAKER',exitLiquidity='TAKER',settlement=false,premiumCap=0.035,gstRate=0.18}={}){
 if(!['buy','sell'].includes(leg.side))throw Error('Invalid side');
 const entry=fee(leg,{spot:entrySpot,price:leg.entryPrice,liquidity:entryLiquidity,premiumCap,gstRate});
 const exit=fee(leg,{spot:exitSpot,price:exitPrice,liquidity:exitLiquidity,settlement,premiumCap,gstRate});
 const gross=(leg.side==='buy'?1:-1)*leg.quantity*(exitPrice-leg.entryPrice),total=entry.total+exit.total;
 return {entry,exit,gross,total,net:gross-total,estimated:true,researchOnly:true,autoOrders:false};
}
module.exports={fee,roundTrip};
