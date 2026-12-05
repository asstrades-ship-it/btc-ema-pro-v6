'use strict';
const {context}=require('./wma15-context.cjs');
const config={BTCUSD:{lots:10,size:.001},ETHUSD:{lots:30,size:.01}};
const fmt=x=>Number(x.toFixed(2));
const ist=t=>new Date(t*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',hour12:false})+' IST';
function integrate(db,market,candles,r,now=Math.floor(Date.now()/1000)){
 const cfg=config[market]; if(!cfg)return;
 const end=Math.floor(Math.min(now,r?.time??now)/900)*900;
 const a=candles.filter(x=>x.time+900<=end).sort((x,y)=>x.time-y.time).slice(-13);
 if(a.length!==13||a[12].time+900!==end||a.some((x,i)=>!Number.isFinite(x.close)||x.close<=0||x.time%900!==0||(i&&x.time-a[i-1].time!==900)))return;
 const wma=rows=>rows.reduce((s,x,i)=>s+x.close*(i+1),0)/78;
 const p=a[12].close,w=wma(a.slice(1)),oldW=wma(a.slice(0,12)),prev=a[11].close;
 const side=p>w?'LONG':p<w?'SHORT':'NEUTRAL';
 db.wma15 ||= {}; const old=db.wma15[market]; if(old&&old.time>=end)return;
 const state={time:end,trend:side,position:old?.position||null};
 // A missed interval is not silently replayed as a live trade.
 if(old&&old.time+900!==end){state.gap=true;state.position=old.position;db.wma15[market]=state;return;}
 db.wma15[market]=state;
 const cross=side==='LONG'&&prev<=oldW||side==='SHORT'&&prev>=oldW;
 if(!old||!cross||state.position?.side===side)return;
 const lines=[ist(end),'Completed close: '+p,'WMA12 CLOSE: '+fmt(w)];
 if(state.position){const pos=state.position,points=(p-pos.price)*(pos.side==='LONG'?1:-1),qty=cfg.lots*cfg.size,gross=points*qty*85,fees=(p+pos.price)*qty*.0005*1.18*85;lines.push('EXIT '+pos.side+' | Entry '+ist(pos.time)+' @ '+pos.price,'Gross INR '+fmt(gross)+' | Estimated fees+GST '+fmt(fees)+' | Net INR '+fmt(gross-fees));}
 state.position={side,price:p,time:end};lines.push('ENTRY '+side+' | '+cfg.lots+' lots','Exit: opposite 15m crossover','Warnings only:');
 try{lines.push(...context(r?.data||{},r?.levels||[],end,p,side));}catch(e){lines.push('Additional analysis unavailable');}
 const id=market+':WMA15:'+end;if(!db.outbox.some(j=>j.id===id))db.outbox.push({id,title:'⚡ V6 WMA12 PURE 15M | '+market+' | '+(side==='LONG'?'BUY / LONG':'SELL / SHORT'),body:lines.join('\n'),telegram:false,mobile:false});
}
module.exports={integrate};
