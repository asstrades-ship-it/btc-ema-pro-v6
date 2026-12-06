'use strict';
const assert=require('node:assert/strict');
const R=require('./v6-chart-renderer.cjs'),D=require('./v6-chart-delivery.cjs');
(async()=>{
const end=1800000000, data={};
for(const [tf,step] of Object.entries(R.steps)){const t=Math.floor(end/step)*step;data[tf]=Array.from({length:500},(_,i)=>({time:t-(500-i)*step,open:44000+i,high:44003+i,low:43998+i,close:44001+i,volume:100}));}
const chart=D.capture(data,{market:'BTCUSD',time:end,maLevels:[]});
assert.equal(chart.frames.length,5);
for(const f of chart.frames){assert.equal(f.rows.length,50);assert.equal(Object.keys(f.series).length,14);assert.ok(Object.values(f.series).every(a=>a.every(Number.isFinite)));}
assert.throws(()=>R.frame(data['5m'].slice(0,-1),'5m',end));
const png=D.png(chart);assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
const calls=[];const mock=async(url)=>{calls.push(url.split('/').at(-1));return {ok:true,json:async()=>({ok:true})};};
await D.send({id:'BTCUSD:COMBINED:'+end,chart,title:'Test',body:'Test'},'Test',mock);
await D.send({id:'BTCUSD:WMA15:'+end,chart},'Test',mock);
assert.deepEqual(calls,['sendPhoto','sendMessage','sendMessage','sendMessage','sendMessage']);
const retry={id:'BTCUSD:COMBINED:'+end,chart,title:'Retry test',body:'Test'};
let count=0;const attempts=[];
const flaky=async(url)=>{attempts.push(url.split('/').at(-1));count++;return {ok:count!==3,status:503,json:async()=>({ok:count!==3})};};
await assert.rejects(D.send(retry,'Test',flaky));
assert.equal(retry.chartProgress.photo,true);
assert.equal(retry.chartProgress.part0,true);
await D.send(retry,'Test',flaky);
assert.deepEqual(attempts,['sendPhoto','sendMessage','sendMessage','sendMessage','sendMessage']);
assert.equal(retry.chartProgress.text,true);
await D.send(retry,'Test',flaky);
assert.equal(attempts.length,5);
console.log('Five timeframe PNG and mocked delivery PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
