'use strict';
const paper=require('./v6-option-paper.cjs');
function start(saved,{time,entryCosts,usedMargin=null}){
 if(saved?.status!=='SAVED_PREVIEW'||saved.researchOnly!==true||saved.autoOrders!==false)throw Error('Saved preview required');
 if(!Number.isFinite(entryCosts)||entryCosts<0)throw Error('Explicit estimated entry charges required');
 validateMargin(usedMargin);
 if(usedMargin!==null&&usedMargin+entryCosts>saved.capital)throw Error('Insufficient paper capital');
 const p=paper.start({}, {id:saved.id,capital:saved.capital,legs:saved.legs,time,entryCosts});
 return {...p,usedMargin,marginSource:usedMargin===null?'WAIT_DATA':'USER_ESTIMATE',hypotheticalEntry:true};
}
function validateMargin(m){if(m!==null&&(!Number.isFinite(m)||m<0))throw Error('Invalid margin estimate');}
function positionView(l){return {id:l.id,symbol:l.symbol,side:l.side,lots:l.lots,quantity:l.quantity,entryPrice:l.entryPrice,expiry:l.expiry??null};}
function snapshot(p){
 const ledger=p.adjustmentLedger,closed=p.status==='CLOSED'&&p.legs.length===0;
 const v=p.valuation,charges=(v?.costs??p.entryCosts)+(ledger?.fees??0);
 const realized=(v?.realized??0)+(ledger?.realizedGross??0),unrealized=closed?0:v?.unrealized??null;
 const net=unrealized===null?null:realized+unrealized-charges,equity=net===null?null:p.capital+net;
 const available=equity===null||p.usedMargin===null?null:equity-p.usedMargin;
 return {movement:p.paperMovement??null,originalPositions:(p.originalLegs??p.legs).map(positionView),currentPositions:p.legs.filter(l=>!v?.rows?.some(r=>r.id===l.id&&r.settled)).map(positionView),adjustmentHistory:(ledger?.history??[]).slice(-100),historyCount:ledger?.history?.length??0,id:p.id,status:p.status,capital:p.capital,realizedGross:v||ledger||closed?realized:null,unrealizedGross:unrealized,charges,net,equity,usedMargin:p.usedMargin,available,marginSource:p.marginSource,returnPercent:net===null?null:100*net/p.capital,researchOnly:true,autoOrders:false};
}
function mark(p,scenario,{usedMargin=null}={}){
 if(p.status!=='RUNNING')throw Error('Paper strategy not running');
 validateMargin(usedMargin);
 if(!Number.isFinite(scenario.costs)||scenario.costs<0)throw Error('Explicit cumulative additional charges required');
 if(p.valuation&&scenario.costs+p.entryCosts<p.valuation.costs)throw Error('Cumulative charges cannot decrease');
 const next=JSON.parse(JSON.stringify(p));
 const settlements={...(next.settlements??{})};
 for(const [key,value] of Object.entries(scenario.settlements??{})){if(!next.legs.some(l=>l.type!=='perpetual'&&l.expiry===Number(key))||Number(key)>scenario.time||!Number.isFinite(value)||value<0)throw Error('Invalid settlement');if(Object.hasOwn(settlements,key)&&settlements[key]!==value)throw Error('Settlement cannot change');settlements[key]=value;}
 paper.mark(next,{...scenario,settlements});next.settlements=settlements;next.usedMargin=next.status==='CLOSED'?0:usedMargin;next.marginSource=next.status==='CLOSED'?'NO_OPEN_POSITIONS':usedMargin===null?'WAIT_DATA':'USER_ESTIMATE';return next;
}
module.exports={start,mark,snapshot,pause:paper.pause,resume:paper.resume};
