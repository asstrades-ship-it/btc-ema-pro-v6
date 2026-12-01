'use strict';
const fs=require('node:fs'), A=require('./stage51.cjs');
function advance(old,r,c){
 if(!r.complete||!c||c.time+300!==r.time||c.close!==r.price||!Number.isFinite(c.low)||!Number.isFinite(c.high))return {state:old,status:'INVALID_DATA'};
 if(old&&r.time<=old.lastTime)return {state:old,status:'DUPLICATE'};
 let p=old?.pending??null;const state={lastTime:r.time,pending:null};const out=(status,reason)=>({state,status,reason,entryAuthorized:false,researchOnly:true});
 const d=r.side==='LONG'?1:r.side==='SHORT'?-1:0;
 const checks=r.checks;const safe=Object.entries(checks).every(([k,v])=>['trigger','volume','obstacleClear'].includes(k)||v===true);
 if(p){if(r.time-old.lastTime!==300)return out('CANCELLED','DATA_GAP');if(r.time>p.expires)return out('CANCELLED','EXPIRED');if(!safe||r.side!==p.side)return out('CANCELLED','FILTER_OR_TREND_REVERSAL');if(d*(r.price-p.anchor)<0)return out('CANCELLED','FAILED_BREAKOUT_PROXY');if(checks.volume===true&&checks.obstacleClear===true&&d*(r.price-p.obstacle)>=0&&r.plan?.targets?.length===3)return {...out('RECONFIRMED'),candidate:{side:r.side,entry:r.price,plan:r.plan,id:r.market+':'+r.time+':RECONFIRMED'}};if(r.time===p.expires)return out('CANCELLED','EXPIRED');state.pending=p;return out('PENDING');}
 if(safe&&d&&checks.trigger===true&&(checks.volume===false||checks.obstacleClear===false)&&Number.isFinite(r.plan?.nearestObstacle)){state.pending={side:r.side,anchor:r.price,obstacle:r.plan.nearestObstacle,created:r.time,expires:r.time+1800};return out('PENDING','VOLUME_OR_OBSTACLE');}
 return out(r.signal==='WAIT'?'WAIT':'FRESH_CANDIDATE');
}
function persist(file,r,c){if(!['BTCUSD','ETHUSD'].includes(r.market))throw Error('Invalid market');const fd=fs.openSync(file+'.lock','wx');try{const db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{version:1,markets:{}};if(db.version!==1||!db.markets||typeof db.markets!=='object'||Array.isArray(db.markets))throw Error('Invalid state');const old=db.markets[r.market]??null;if(old&&(!Number.isSafeInteger(old.lastTime)||!('pending' in old)||old.pending&&(!['LONG','SHORT'].includes(old.pending.side)||!['anchor','obstacle','created','expires'].every(k=>Number.isFinite(old.pending[k])))))throw Error('Invalid pending state');const next=advance(old,r,c);if(next.state!==old){db.markets[r.market]=next.state;fs.writeFileSync(file+'.tmp',JSON.stringify(db));fs.renameSync(file+'.tmp',file);}return next;}finally{fs.closeSync(fd);fs.unlinkSync(file+'.lock');}}
module.exports={advance,persist,scan:A.scan};
