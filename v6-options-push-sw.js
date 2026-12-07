'use strict';
self.addEventListener('push',event=>{
 let d={};try{d=event.data?.json()||{};}catch{}
 event.waitUntil(self.registration.showNotification('Sri Matsya V6 Options | Paper',{body:String(d.body||'Review paper strategy').slice(0,1000),tag:'v6-options-'+Date.now()}));
});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(clients.openWindow(new URL('v6-options-push.html',self.registration.scope).href));});
