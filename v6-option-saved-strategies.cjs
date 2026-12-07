'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {evaluate}=require('./v6-option-payoff.cjs');
function store(file){
 function read(){try{const d=JSON.parse(fs.readFileSync(file,'utf8'));if(!Array.isArray(d)||d.length>50)throw Error('Invalid saved strategies');return d;}catch(e){if(e.code==='ENOENT')return [];throw e;}}
 function write(rows){fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.'+crypto.randomUUID()+'.tmp';try{fs.writeFileSync(temp,JSON.stringify(rows,null,2),{flag:'wx',mode:0o600});fs.renameSync(temp,file);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}}
 function nameOf(name){if(typeof name!=='string'||!name.trim()||name.length>100)throw Error('Invalid name');return name.trim();}
 return {
 list:read,
 save({name,preview,capital}){name=nameOf(name);if(!Number.isFinite(capital)||capital<=0||preview?.status!=='PREVIEW_READY'||preview.researchOnly!==true||preview.autoOrders!==false||!Array.isArray(preview.legs)||!preview.legs.length||preview.legs.length>20)throw Error('Invalid preview or capital');
 const legs=JSON.parse(JSON.stringify(preview.legs)),now=Date.now()/1000;if(legs.some(l=>l.type!=='perpetual'&&l.expiry<=now))throw Error('Expired contract');
 evaluate(legs,{time:now,spot:0,futuresMark:0,marks:Object.fromEntries(legs.map(l=>[l.id,l.entryPrice]))});
 const rows=read();if(rows.length>=50)throw Error('50 strategy limit');
 const row={id:crypto.randomUUID(),name,capital,legs,createdAt:now,status:'SAVED_PREVIEW',researchOnly:true,autoOrders:false};rows.push(row);write(rows);return row;},
 rename(id,name){const rows=read(),row=rows.find(x=>x.id===id);if(!row)throw Error('Not found');row.name=nameOf(name);write(rows);return row;},
 remove(id){const rows=read(),row=rows.find(x=>x.id===id);if(!row||row.status!=='SAVED_PREVIEW')throw Error('Only saved previews may be deleted');write(rows.filter(x=>x.id!==id));return {id,removed:true};}
 };
}
module.exports={store};
