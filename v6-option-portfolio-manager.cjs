'use strict';
const {adjust}=require('./v6-option-adjustment-ledger.cjs');
function create(db,{id,name,capital,referencePrice}){
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||['__proto__','constructor','prototype'].includes(id)||typeof name!=='string'||!name.trim()||!Number.isFinite(capital)||capital<=0||!Number.isFinite(referencePrice)||referencePrice<=0)throw Error('Invalid strategy');
 db.strategies??={};
 if(Object.hasOwn(db.strategies,id)||Object.keys(db.strategies).length>=50)throw Error('Duplicate or strategy limit');
 return db.strategies[id]={id,name,capital,referencePrice,status:'SAVED',positions:{},history:[],researchOnly:true,autoOrders:false};
}
function apply(db,id,fills,time){
 const p=db.strategies?.[id];if(!p||!['SAVED','RUNNING'].includes(p.status))throw Error('Strategy unavailable');
 const next=adjust(p,fills,time);next.status='RUNNING';return db.strategies[id]=next;
}
function value(p,marks){
 let unrealized=0;
 for(const x of Object.values(p.positions)){const m=marks[x.symbol];if(!Number.isFinite(m)||m<0)return {status:'WAIT_DATA'};unrealized+=x.quantity*(m-x.average);}
 const net=(p.realizedGross??0)-(p.fees??0)+unrealized;
 return {status:'READY',net,unrealized,equity:p.capital+net,returnPercent:100*net/p.capital};
}
function total(db,marks){
 const rows=Object.values(db.strategies??{}).map(p=>({id:p.id,...value(p,marks)}));
 return {rows,net:rows.every(x=>x.status==='READY')?rows.reduce((s,x)=>s+x.net,0):null,researchOnly:true};
}
module.exports={create,apply,value,total};
