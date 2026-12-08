export async function enablePush(publicKey){
 if(!window.isSecureContext||!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))throw Error('HTTPS and Web Push support required');
 const permission=await Notification.requestPermission();
 if(permission!=='granted')throw Error('Notification permission not granted');
 const registration=await navigator.serviceWorker.register('/options-sw.js',{scope:'/options/'});
 const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(publicKey.length/4)*4,'=')),c=>c.charCodeAt(0));
 if(key.length!==65||key[0]!==4)throw Error('Invalid VAPID public key');
 const existing=await registration.pushManager.getSubscription();
 if(existing){const previous=new Uint8Array(existing.options.applicationServerKey??new ArrayBuffer(0));if(previous.length!==key.length||previous.some((v,i)=>v!==key[i]))throw Error('Remove old push subscription before changing VAPID key');return existing.toJSON();}
 return (await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})).toJSON();
}
export async function disablePush(){const registration=await navigator.serviceWorker.getRegistration('/options/');const subscription=await registration?.pushManager.getSubscription();return subscription?subscription.unsubscribe():true;}
