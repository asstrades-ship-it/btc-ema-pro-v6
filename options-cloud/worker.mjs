const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function authorized(request,env){
 if(typeof env.OPTIONS_ACCESS_TOKEN!=='string'||env.OPTIONS_ACCESS_TOKEN.length<32)return false;
 const h=request.headers.get('Authorization')||'';
 if(!h.startsWith('Bearer ')||h.length>4096)return false;
 const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const [a,b]=await Promise.all([hash(h.slice(7)),hash(env.OPTIONS_ACCESS_TOKEN)]);
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(!await authorized(request,env))return json({status:'UNAUTHORIZED'},401);
 if(request.method!=='GET')return json({status:'METHOD_NOT_ALLOWED'},405);
 try{
 if(url.pathname==='/health'){
 await env.DB.prepare('SELECT 1 AS ok').first();
 return json({status:'READY',database:'CONNECTED',researchOnly:true,autoOrders:false});
 }
 if(url.pathname==='/api/strategies'){
 const r=await env.DB.prepare('SELECT id,name,payload,updated_at FROM strategies ORDER BY updated_at DESC LIMIT 50').all();
 return json({strategies:r.results.map(x=>({...x,payload:JSON.parse(x.payload)})),researchOnly:true,autoOrders:false});
 }
 if(url.pathname==='/api/paper'){
 const r=await env.DB.prepare('SELECT id,strategy_id,status,payload,revision,updated_at FROM paper_sessions ORDER BY updated_at DESC LIMIT 50').all();
 return json({sessions:r.results.map(x=>({...x,payload:JSON.parse(x.payload)})),researchOnly:true,autoOrders:false});
 }
 return json({status:'NOT_FOUND'},404);
 }catch{return json({status:'WAIT_DATA',researchOnly:true,autoOrders:false},503);}
}};
