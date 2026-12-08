self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()??{};}catch{}
 const body=typeof data.body==='string'?data.body.slice(0,500):'Open Options Dashboard to review paper positions.';
 event.waitUntil(self.registration.showNotification('SRI MATSYA V6 OPTIONS',{body,tag:typeof data.id==='string'?data.id.slice(0,150):'options-review',data:{url:'/options/'}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const url=new URL('/options/',self.location.origin).href;const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const client of windows){if(client.url===url){await client.focus();return;}}await self.clients.openWindow(url);})());
});
