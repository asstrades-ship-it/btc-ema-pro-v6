'use strict';
const P=require('./v6-option-portfolio-manager.cjs');
const {monitor}=require('./v6-option-movement-alerts.cjs');
const {advise}=require('./v6-option-advisor.cjs');
function dashboard(db,inputs,now){
 const rows=[];
 for(const p of Object.values(db.strategies??{})){
 const d=inputs[p.id]??{};
 const fresh=Number.isFinite(d.time)&&d.time<=now&&now-d.time<=30;
 const valuation=fresh?P.value(p,d.marks??{}):{status:'WAIT_DATA'};
 const running=p.status==='RUNNING';
 const advice=running?advise(p,{...d,net:valuation.net},d.limits??{},now):{status:'WAIT',reasons:['Strategy not running']};
 const movement=running&&valuation.status==='READY'?monitor(p,{spot:d.spot,net:valuation.net,time:now,quoteTime:d.time}):{events:[]};
 rows.push({id:p.id,name:p.name,capital:p.capital,status:p.status,positions:p.positions,valuation,advice,events:movement.events});
 }
 return {rows,net:rows.every(r=>r.valuation.status==='READY')?rows.reduce((s,r)=>s+r.valuation.net,0):null,researchOnly:true,autoOrders:false};
}
module.exports={dashboard};
