'use strict';
const {adjust}=require('./v6-option-adjustment-ledger.cjs');
function payoff(p,s){
 let net=(p.realizedGross??0)-(p.fees??0);
 for(const x of Object.values(p.positions??{})){
 const m=s.marks?.[x.symbol];
 if(!Number.isFinite(m)||m<0)throw Error('Missing scenario mark '+x.symbol);
 net+=x.quantity*(m-x.average);
 }
 return net;
}
function compare(p,fills,time,scenarios){
 if(!Array.isArray(scenarios)||scenarios.length<2||scenarios.some((s,i)=>!Number.isFinite(s.spot)||s.spot<0||(i&&s.spot<=scenarios[i-1].spot)))throw Error('Invalid scenario grid');
 const next=adjust(p,fills,time);
 const rows=scenarios.map(s=>{const before=payoff(p,s),after=payoff(next,s);return {spot:s.spot,before,after,difference:after-before};});
 const roots=key=>{const out=[];for(let i=0;i<rows.length;i++){const a=rows[i];if(a[key]===0)out.push(a.spot);if(i){const b=rows[i-1];if(a[key]*b[key]<0)out.push(b.spot+(a.spot-b.spot)*(-b[key])/(a[key]-b[key]));}}return out;};
 return {rows,breakEvenEstimates:{before:roots('before'),after:roots('after')},sampledWorst:{before:Math.min(...rows.map(x=>x.before)),after:Math.min(...rows.map(x=>x.after))},riskVerified:false,entryAuthorized:false,researchOnly:true};
}
module.exports={compare};
