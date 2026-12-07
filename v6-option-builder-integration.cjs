'use strict';
const {resolve}=require('./v6-option-contracts.cjs');
const {templates}=require('./v6-option-strategy-builder.cjs');
const {evaluate}=require('./v6-option-payoff.cjs');
async function prepare({name='CUSTOM',selections},resolver=resolve){
 if(!Array.isArray(selections)||!selections.length||selections.length>100)throw Error('Invalid selections');
 const template=name==='CUSTOM'?null:templates[name];
 if(name!=='CUSTOM'&&(!template||template.length!==selections.length))throw Error('Invalid template');
 const legs=await Promise.all(selections.map(async(s,i)=>{
 const rule=template?.[i],side=rule?.[1]??s.side;
 if(!['buy','sell'].includes(side)||!Number.isSafeInteger(s.lots)||s.lots<=0)throw Error('Invalid selection');
 const l=await resolver({...s,side,lots:s.lots*(rule?.[2]??1)});
 if(rule&&l.type!==rule[0])throw Error('Wrong contract type');
 return {...l,id:'leg-'+i};
 }));
 const assets=new Set(legs.map(l=>{const m=/^(BTC|ETH|XAUT)USD$|^[CP]-(BTC|ETH|XAUT)-[0-9.]+-[0-9]{6}$/.exec(l.symbol);if(!m)throw Error('Unsupported underlying');return m[1]||m[2];}));
 if(assets.size!==1)throw Error('Mixed underlying not supported');
 const ready=legs.every(l=>Number.isFinite(l.entryPrice)&&l.entryPrice>=0);
 return {name,legs,status:ready?'PREVIEW_READY':'WAIT_DATA',researchOnly:true,autoOrders:false,riskVerified:false,entryAuthorized:false};
}
function preview(builder,scenario){if(builder.status!=='PREVIEW_READY')throw Error('WAIT_DATA');return evaluate(builder.legs,scenario);}
module.exports={prepare,preview};
