'use strict';
const assert=require('node:assert/strict');
const STEP=900, DAY=86400;
async function candles(symbol,start,end){
 const map=new Map();
 for(let s=start;s<end;s+=STEP*500){
 const e=Math.min(end,s+STEP*500);
 const u=new URL('https://api.india.delta.exchange/v2/history/candles');
 for(const [k,v] of Object.entries({symbol,resolution:'15m',start:s,end:e}))u.searchParams.set(k,v);
 const r=await fetch(u,{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const j=await r.json();if(!j.success||!Array.isArray(j.result))throw Error('Invalid response');
 for(const x of j.result)if(x.time>=start&&x.time<end)map.set(x.time,x);
 }
 return [...map.values()].sort((a,b)=>a.time-b.time);
}
function run(rows,start,end,qty,mode){
 const warm=400;
 assert.equal(rows.length,(end-start)/STEP+warm);
 rows.forEach((x,i)=>{assert.equal(x.time,start-warm*STEP+i*STEP);assert(Number.isFinite(x.close)&&x.close>0)});
 const w=(i,n)=>rows.slice(i-n+1,i+1).reduce((s,x,k)=>s+x.close*(k+1),0)/(n*(n+1)/2);
 const ema=n=>{let a=[],v=0;for(let i=0;i<rows.length;i++){const p=rows[i].close;if(i<n)v+=p/n;else v+=(p-v)*2/(n+1);a.push(i>=n-1?v:null)}return a};
 const e50=ema(50),e200=ema(200),e21=ema(21);
 const weeks=Array.from({length:5},()=>({trades:0,wins:0,gross:0,fees:0,net:0}));
 const daily={};
 const day=t=>new Date((t+19800)*1000).toISOString().slice(0,10);
 const bucket=t=>daily[day(t)]??=( {long:0,short:0,closed:0,net:0,wins:0,losses:0,breakeven:0,profit:0,loss:0} );
 let pos=null,equity=0,peak=0,drawdown=0,blocked=0;
 for(let i=warm;i<rows.length;i++){
 const p=rows[i].close,t=rows[i].time+STEP,prev=rows[i-1].close;
 const line=mode==='EMA'?e21[i]:w(i,12), prior=mode==='EMA'?e21[i-1]:w(i-1,12);
 const side=p>line&&prev<=prior?1:p<line&&prev>=prior?-1:0;
 if(!side||pos?.side===side)continue;
 if(pos){const gross=(p-pos.price)*pos.side*qty*85,fees=(p+pos.price)*qty*.0005*1.18*85,net=gross-fees,b=weeks[Math.min(4,Math.floor((t-start-1)/(7*DAY)))];bucket(t).closed++;bucket(t).net+=net;const d=bucket(t);if(net>0){d.wins++;d.profit+=net;}else if(net<0){d.losses++;d.loss-=net;}else d.breakeven++;b.trades++;b.wins+=net>0?1:0;b.gross+=gross;b.fees+=fees;b.net+=net;equity+=net;peak=Math.max(peak,equity);drawdown=Math.max(drawdown,peak-equity);pos=null;}
 const m=w(i,144),fast=w(i,12);
 const wt=Math.sign(fast-m);
 const et=e21[i]>e50[i]&&e50[i]>e200[i]?1:e21[i]<e50[i]&&e50[i]<e200[i]?-1:0;
 const trend=mode==='WMA'?wt:et;
 if(mode==='PURE'||trend===side){bucket(t)[side===1?'long':'short']++;pos={side,price:p,time:t,ema21:e21[i]};}else blocked++;
 }
 const total=weeks.reduce((a,b)=>{for(const k of Object.keys(a))a[k]+=b[k];return a},{trades:0,wins:0,gross:0,fees:0,net:0});
 return {weeks,total,daily,drawdown,blocked,openPosition:pos};
}
(async()=>{const end=1796640300,start=end-30*DAY;for(const [symbol,qty] of [['BTCUSD',.01],['ETHUSD',.3]]){const rows=await candles(symbol,start-400*STEP,end);console.log(JSON.stringify({symbol,PURE:run(rows,start,end,qty,'PURE'),WMA:run(rows,start,end,qty,'WMA'),EMA:run(rows,start,end,qty,'EMA')}));}})().catch(e=>{console.error(e);process.exitCode=1});
