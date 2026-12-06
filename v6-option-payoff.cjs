'use strict';
const finite=Number.isFinite;
function evaluate(legs,{time,spot,futuresMark,settlements={},marks={},costs=0}){
 if(!Array.isArray(legs)||!legs.length||!finite(time)||!finite(spot)||spot<0||!finite(costs)||costs<0)throw Error('Invalid scenario');
 const ids=new Set();
 const rows=legs.map(l=>{
 if(!l.id||ids.has(l.id)||!['call','put','perpetual'].includes(l.type)||!['buy','sell'].includes(l.side)||!finite(l.quantity)||l.quantity<=0||!finite(l.entryPrice)||l.entryPrice<0)throw Error('Invalid leg');
 ids.add(l.id);
 const future=l.type==='perpetual';
 if(!future&&(!finite(l.expiry)||!finite(l.strike)||l.strike<=0))throw Error('Invalid option');
 const settled=!future&&time>=l.expiry;
 let value;
 if(future)value=futuresMark;
 else if(settled){const s=settlements[l.expiry];if(!finite(s)||s<0)throw Error('Missing expiry settlement '+l.expiry);value=Math.max(0,l.type==='call'?s-l.strike:l.strike-s);}
 else value=marks[l.id];
 if(!finite(value)||value<0)throw Error('Missing valid mark '+l.id);
 return {id:l.id,type:l.type,side:l.side,expiry:future?null:l.expiry,quantity:l.quantity,value,settled,pnl:(l.side==='buy'?1:-1)*l.quantity*(value-l.entryPrice)};
 });
 const realized=rows.filter(r=>r.settled).reduce((s,r)=>s+r.pnl,0),unrealized=rows.filter(r=>!r.settled).reduce((s,r)=>s+r.pnl,0);
 const active=rows.filter(r=>!r.settled);
 const exposure=active.filter(r=>r.type==='perpetual').reduce((s,r)=>s+(r.side==='buy'?1:-1)*r.quantity,0);
 const protection=active.filter(r=>r.side==='buy'&&r.type===(exposure>0?'put':'call')).reduce((s,r)=>s+r.quantity,0);
 return {rows,realized,unrealized,costs,net:realized+unrealized-costs,remainingFuturesExposure:exposure,hedgeQuantityWarning:Math.abs(exposure)>protection,researchOnly:true,entryAuthorized:false};
}
module.exports={evaluate};
