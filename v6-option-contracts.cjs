'use strict';
const {priceLeg}=require('./v6-option-pricing.cjs');
const num=x=>x==null||x===''?NaN:Number(x);
async function get(path,fetcher){const r=await fetcher('https://api.india.delta.exchange/v2/'+path,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!j.success||!j.result)throw Error('WAIT_DATA');return j.result;}
async function resolve({symbol,lots,side,mode='AUTO',manualPrice},fetcher=fetch,clock=()=>Date.now()/1000){
 if(!/^(BTCUSD|ETHUSD|XAUTUSD|[CP]-(BTC|ETH|XAUT)-[0-9.]+-[0-9]{6})$/.test(symbol)||!Number.isSafeInteger(lots)||lots<=0)throw Error('Invalid contract selection');
 const [p,t]=await Promise.all([get('products/'+encodeURIComponent(symbol),fetcher),get('tickers/'+encodeURIComponent(symbol),fetcher)]);
 const type={perpetual_futures:'perpetual',call_options:'call',put_options:'put'}[p.contract_type],size=num(p.contract_value),now=clock(),asset=symbol.includes('BTC')?'BTC':symbol.includes('XAUT')?'XAUT':'ETH';
 if(!type||p.symbol!==symbol||t.symbol!==symbol||p.state!=='live'||p.trading_status!=='operational'||p.notional_type!=='vanilla'||p.contract_unit_currency!==asset||!(size>0)||!Number.isFinite(size))throw Error('Unsupported contract');
 const expiry=Date.parse(p.settlement_time)/1000,strike=num(p.strike_price);
 if(type!=='perpetual'&&(!(expiry>now)||!(strike>0)))throw Error('Invalid expiry or strike');
 const leg={symbol,type,side,lots,contractSize:size,quantity:lots*size,...(type==='perpetual'?{}:{expiry,strike})};
 const raw=num(t.timestamp),time=raw>1e14?raw/1e6:raw>1e11?raw/1e3:raw;
 const pricing=priceLeg(leg,{symbol,time,bid:num(t.quotes?.best_bid),ask:num(t.quotes?.best_ask)},{now,mode,manualPrice});
 return {...leg,pricing,entryPrice:pricing.price,cmp:num(t.mark_price),makerRate:num(p.maker_commission_rate),takerRate:num(p.taker_commission_rate),researchOnly:true,autoOrders:false};
}
module.exports={resolve};
