'use strict';
function applyFill(position,fill){
 const {symbol,side,quantity,price,fee=0}=fill;
 if(typeof symbol!=='string'||!symbol||!['buy','sell'].includes(side)||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(price)||price<0||!Number.isFinite(fee)||fee<0)throw Error('Invalid fill');
 if(position&&(position.symbol!==symbol||!Number.isFinite(position.quantity)||position.quantity===0||!Number.isFinite(position.average)||position.average<0))throw Error('Invalid position');
 const q=position?.quantity??0,a=position?.average??0,d=quantity*(side==='buy'?1:-1),next=q+d;
 const same=q===0||Math.sign(q)===Math.sign(d);
 const closed=same?0:Math.min(Math.abs(q),quantity);
 const realized=closed*(price-a)*Math.sign(q);
 const average=next===0?null:same?(Math.abs(q)*a+quantity*price)/Math.abs(next):Math.sign(next)===Math.sign(q)?a:price;
 return {symbol,quantity:next,average,closedQuantity:closed,realizedGross:realized,realizedNet:realized-fee,fee,researchOnly:true};
}
module.exports={applyFill};
