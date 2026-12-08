// Payload-free Web Push: browser displays the service worker's generic review notification.
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const enc=s=>b64(new TextEncoder().encode(s));
export async function sendPush(subscription,env,fetcher=fetch){
 try{
 const endpoint=new URL(subscription.endpoint);
 if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.port||!['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(endpoint.hostname))return 'INVALID_ENDPOINT';
 const jwk=JSON.parse(env.OPTIONS_VAPID_PRIVATE_JWK);
 const publicKey=env.OPTIONS_VAPID_PUBLIC_KEY;
 if(jwk.kty!=='EC'||jwk.crv!=='P-256'||!jwk.d||!publicKey)return 'INVALID_CONFIG';
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
 const raw=new Uint8Array(65);raw[0]=4;raw.set(decode(jwk.x),1);raw.set(decode(jwk.y),33);
 if(b64(raw)!==publicKey)return 'INVALID_CONFIG';
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const sub=env.OPTIONS_VAPID_SUBJECT;if(!/^(mailto:|https:\/\/)/.test(sub??''))return 'INVALID_CONFIG';
 const jwt=enc(JSON.stringify({typ:'JWT',alg:'ES256'}))+'.'+enc(JSON.stringify({aud:endpoint.origin,exp:Math.floor(Date.now()/1000)+3600,sub}));
 const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(jwt));
 const r=await fetcher(endpoint.href,{method:'POST',redirect:'error',headers:{TTL:'60',Authorization:'vapid t='+jwt+'.'+b64(signature)+', k='+publicKey,'Content-Length':'0'},signal:AbortSignal.timeout(10000)});
 return r.ok?'DELIVERED':[404,410].includes(r.status)?'EXPIRED':r.status===429||r.status>=500?'RETRY':'FAILED';
 }catch{return 'RETRY';}
}
