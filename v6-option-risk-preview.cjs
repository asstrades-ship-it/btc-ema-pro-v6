'use strict';
const {evaluate}=require('./v6-option-payoff.cjs');
function risk(legs,{costs=0}={}){
 if(!Array.isArray(legs)||!legs.length||!Number.isFinite(costs)||costs<0)throw Error('Invalid risk inputs');
 const expiries=[...new Set(legs.filter(l=>l.type!=='perpetual').map(l=>l.expiry))];
 const premium=legs.filter(l=>l.type!=='perpetual').reduce((s,l)=>s+(l.side==='sell'?1:-1)*l.quantity*l.entryPrice,0);
 const base={premium,costs,researchOnly:true,autoOrders:false};
 if(expiries.length>1)return {...base,status:'MULTI_EXPIRY_SCENARIO_REQUIRED'};
 const time=expiries[0]??0;
 const pnl=spot=>evaluate(legs,{time,spot,futuresMark:spot,settlements:{[time]:spot},costs}).net;
 const knots=[0,...new Set(legs.filter(l=>l.type!=='perpetual').map(l=>l.strike))].sort((a,b)=>a-b);
 const values=knots.map(pnl);
 const slope=legs.filter(l=>l.type!=='put').reduce((s,l)=>s+(l.side==='buy'?1:-1)*l.quantity,0);
 const roots=[],flat=[];
 for(let i=0;i<knots.length-1;i++){const a=values[i],b=values[i+1];if(a===0&&b===0)flat.push([knots[i],knots[i+1]]);else if(a*b<0)roots.push(knots[i]-a*(knots[i+1]-knots[i])/(b-a));}
 for(let i=0;i<knots.length;i++)if(values[i]===0)roots.push(knots[i]);
 const last=knots.at(-1),v=values.at(-1);if(slope!==0&&-v/slope>0)roots.push(last-v/slope);if(slope===0&&v===0)flat.push([last,null]);
 const high=Math.max(1,last,...legs.filter(l=>l.type==='perpetual').map(l=>l.entryPrice),...roots)*1.3;
 const spots=[...new Set([...knots,...roots,...Array.from({length:81},(_,i)=>high*i/80)])].sort((a,b)=>a-b);
 return {...base,status:'READY',expiry:expiries[0]??null,maxProfit:slope>0?null:Math.max(...values),maxLoss:slope<0?null:Math.max(0,-Math.min(...values)),profitUnbounded:slope>0,lossUnbounded:slope<0,breakevens:[...new Set(roots)].sort((a,b)=>a-b),flatBreakevenRanges:flat,points:spots.map(spot=>({spot,pnl:pnl(spot)})),assumption:'Common settlement spot and futures mark; fixed costs only; excludes funding and liquidation'};
}
module.exports={risk};
