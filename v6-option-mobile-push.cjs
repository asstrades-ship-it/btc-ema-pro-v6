'use strict';
async function deliver(message,{env=process.env,client}={}){
 const {V6_OPTIONS_VAPID_PUBLIC_KEY:pub,V6_OPTIONS_VAPID_PRIVATE_KEY:priv,V6_OPTIONS_WEB_PUSH_SUBSCRIPTION:raw}=env;
 if(!pub||!priv||!raw)return {status:'DISABLED'};
 try{const subscription=JSON.parse(raw);if(!subscription.endpoint?.startsWith('https://')||!subscription.keys?.p256dh||!subscription.keys?.auth)return {status:'INVALID_CONFIG'};
 const webpush=client??require('web-push');
 await webpush.sendNotification(subscription,JSON.stringify({title:'Sri Matsya V6 Options | Paper',body:String(message).slice(0,1000)}),{TTL:120,timeout:10000,vapidDetails:{subject:'https://asstrades-ship-it.github.io/btc-ema-pro-v6/',publicKey:pub,privateKey:priv}});
 return {status:'DELIVERED'};
 }catch(e){return {status:[404,410].includes(e.statusCode)?'SUBSCRIPTION_EXPIRED':'RETRY'};}
}
module.exports={deliver};
