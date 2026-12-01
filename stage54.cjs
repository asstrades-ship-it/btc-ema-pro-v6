'use strict';
const fs=require('node:fs');const keys=['WMA12','WMA144','EMA21','EMA50','EMA200','VWAP','AVWAP','CPR-D','CPR-W','CPR-M','CPR-Y','ORB5','ORB15','ORB60','ORB240','HLM','Donchian','Supertrend','RSI','DMI','Volume','CHOP','Profile','Swing'];
function defaults(){return {version:1,indicators:Object.fromEntries(keys.map((k,i)=>[k,{enabled:true,chart:i<18||i===20||i===22,alert:i<18}])),lines:{}};}
function validate(c){if(c?.version!==1||!c.lines||!keys.every(k=>['enabled','chart','alert'].every(x=>typeof c.indicators?.[k]?.[x]==='boolean')))throw Error('Invalid config');for(const k of ['WMA12','WMA144','EMA50','EMA200','VWAP','RSI','DMI','Volume','CHOP','Supertrend'])if(!c.indicators[k].enabled)throw Error('Mandatory filter cannot be disabled: '+k);return c;}
function save(file,name,c){validate(c);if(!/^[\w -]{1,80}$/.test(name))throw Error('Invalid name');const db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};Object.defineProperty(db,name,{value:c,enumerable:true,configurable:true,writable:true});fs.writeFileSync(file+'.tmp',JSON.stringify(db,null,2));fs.renameSync(file+'.tmp',file);}
function load(file,name){const db=JSON.parse(fs.readFileSync(file,'utf8'));if(!Object.hasOwn(db,name))throw Error('Strategy not found');return validate(db[name]);}
module.exports={defaults,validate,save,load};
