'use strict';
const {adjust}=require('./v6-option-adjustment-ledger.cjs');
function apply(p,legs,{time,fees,requestId}){
 if(p.status!=='RUNNING'||!Number.isFinite(time)||time<p.lastTime||!Number.isFinite(fees)||fees<0||typeof requestId!=='string'||!requestId||!Array.isArray(legs)||!legs.length||legs.length>20)throw Error('Invalid adjustment');
 const original=p.originalLegs??p.legs;
 const asset=original[0].symbol.match(/BTC|ETH|XAUT/)[0];
 const all=[...p.legs,...legs];
 if(all.some(l=>!l.symbol.includes(asset)||(l.type!=='perpetual'&&l.expiry<=time)))throw Error('Mixed underlying or settlement required');
 const metadata=new Map();for(const l of all){if(!Number.isFinite(l.contractSize)||l.contractSize<=0)throw Error('Invalid contract size');const old=metadata.get(l.symbol);if(old&&(old.contractSize!==l.contractSize||old.type!==l.type||old.expiry!==l.expiry||old.strike!==l.strike))throw Error('Contract metadata mismatch');metadata.set(l.symbol,l);}
 const fill=(l,id,fee)=>({id,symbol:l.symbol,side:l.side,quantity:l.quantity,price:l.entryPrice,fee});
 let ledger=p.adjustmentLedger??adjust({},p.legs.map((l,i)=>fill(l,'original:'+i,0)),p.time);
 ledger=adjust(ledger,legs.map((l,i)=>fill(l,'adjust:'+requestId+':'+i,i===0?fees:0)),time);
 const active=Object.values(ledger.positions).map(x=>{const l=metadata.get(x.symbol);return {...l,id:x.symbol,side:x.quantity>0?'buy':'sell',quantity:Math.abs(x.quantity),lots:Math.abs(x.quantity)/l.contractSize,entryPrice:x.average};});
 return {...p,originalLegs:JSON.parse(JSON.stringify(original)),legs:active,adjustmentLedger:ledger,lastTime:time,valuation:null,equity:null,usedMargin:active.length?null:0,marginSource:active.length?'WAIT_DATA':'NO_OPEN_POSITIONS',status:active.length?'RUNNING':'CLOSED',researchOnly:true,autoOrders:false};
}
module.exports={apply};
