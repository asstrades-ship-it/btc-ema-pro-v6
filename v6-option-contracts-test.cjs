const assert=require('node:assert/strict'),{resolve}=require('./v6-option-contracts.cjs');
(async()=>{const p={symbol:'BTCUSD',contract_type:'perpetual_futures',contract_value:'0.001',contract_unit_currency:'BTC',state:'live',trading_status:'operational',notional_type:'vanilla'},t={symbol:'BTCUSD',timestamp:1800000000000000,quotes:{best_bid:'99',best_ask:'101'},mark_price:'100'};
const f=async url=>({ok:true,json:async()=>({success:true,result:url.includes('/products/')?p:t})});
const a=await resolve({symbol:'BTCUSD',lots:10,side:'buy'},f,()=>1800000001);
assert.equal(a.quantity,.01);assert.equal(a.entryPrice,101);
const b=await resolve({symbol:'BTCUSD',lots:10,side:'sell',mode:'MANUAL',manualPrice:95},f,()=>1800000001);
assert.equal(b.entryPrice,95);assert.equal(b.pricing.hypothetical,true);
assert.equal((await resolve({symbol:'BTCUSD',lots:10,side:'buy'},f,()=>1800000100)).pricing.status,'WAIT_DATA');
console.log('Contract metadata and pricing adapter PASS');
})().catch(e=>{console.error(e);process.exitCode=1});

(async()=>{
 for(const [symbol,contract_type] of [['XAUTUSD','perpetual_futures'],['C-XAUT-4000-311226','call_options'],['P-XAUT-4000-311226','put_options']]){
 const p={symbol,contract_type,contract_value:'0.01',contract_unit_currency:'XAUT',state:'live',trading_status:'operational',notional_type:'vanilla',settlement_time:'2026-12-31T16:00:00Z',strike_price:'4000'};
 const t={symbol,timestamp:1796688000000000,quotes:{best_bid:'99',best_ask:'101'},mark_price:'100'};
 const f=async url=>({ok:true,json:async()=>({success:true,result:url.includes('/products/')?p:t})});
 const a=await resolve({symbol,lots:2,side:'buy'},f,()=>1796688001);
 assert.equal(a.quantity,.02);assert.equal(a.entryPrice,101);
 const b=await resolve({symbol,lots:2,side:'sell',mode:'MANUAL',manualPrice:95},f,()=>1796688001);
 assert.equal(b.entryPrice,95);
 }
 console.log('XAUT futures and options fixture tests PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
