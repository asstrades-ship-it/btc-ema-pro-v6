'use strict';
const assert=require('node:assert/strict'),{sessions,sessionORB}=require('./v6-session-orb.cjs');
const start=1800000000-1800000000%14400;
const rows=Array.from({length:96},(_,i)=>({time:start-14400+i*300,high:100+i,low:50-i/10}));
for(const n of [5,15,60,240]){
 const end=start+n*60;
 const q=sessionORB(rows,end,start).ranges[n];
 assert.equal(q.status,'READY');assert.equal(q.H,100+48+n/5-1);assert.equal(q.L,50-(48+n/5-1)/10);assert.equal(q.M,(q.H+q.L)/2);
 assert.equal(sessionORB(rows,end-1,start).ranges[n].status,'PENDING');
}
assert.equal(sessions(rows,start+14400).previous.ranges[240].status,'READY');
assert.equal(sessions(rows,start+14400).current.ranges[5].status,'PENDING');
assert.equal(sessionORB(rows.filter(x=>x.time!==start),start+900,start).ranges[15].status,'DATA UNAVAILABLE');
for(let i=0;i<6;i++)assert.equal(sessionORB([],Math.floor(start/86400)*86400+i*14400).session,i+1);
console.log('Six session ORB tests PASS');
