').toUpperCase(),side:m.side,close:x[1],level:x[2],time:a[2]}:null;});if(parsed.every(Boolean)&&parsed.every(x=>x.close===parsed[0].close&&x.time===parsed[0].time)){body=[parsed[0].time,'Completed close: '+parsed[0].close,'','NEW CROSSOVERS: '+parsed.length,...parsed.map(x=>(x.side==='LONG'?'🔵 ':'🔴 ')+x.name+' '+(x.side==='LONG'?'ABOVE':'BELOW')+' '+x.level),'','ENTRY: WAIT — indicator events only'].join('\n');}}
 if(j.context){body+='\n\n'+j.context;}
 return '<b>'+mark(title)+esc(title)+'</b>\n'+body.slice(0,3400).split('\n').map(x=>esc(/^[🔵🔴🟠]/u.test(x)?x:mark(x)+x)).join('\n');
}

function mtfAlertContext(r){const a=(r.maLevels||[]).filter(x=>Number.isFinite(x.value)&&/^(WMA12|WMA144|EMA21|EMA50|EMA200|VWAP)(_|$)/.test(x.line));const fmt=x=>x.tf+' '+x.line+' '+Number(x.value.toFixed(4));const up=a.filter(x=>x.value>r.price).sort((a,b)=>a.value-b.value).slice(0,5),dn=a.filter(x=>x.value<r.price).sort((a,b)=>b.value-a.value).slice(0,5);return ['🔴 MTF RESISTANCE',...up.map(fmt),...(up.length?[]:['Unavailable']),'🔵 MTF SUPPORT',...dn.map(fmt),...(dn.length?[]:['Unavailable']),'Levels relative to completed close; conditional, not targets.'].join('\n');}
