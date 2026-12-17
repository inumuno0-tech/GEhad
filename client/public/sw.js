self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(url.origin!==location.origin||url.pathname.startsWith('/api'))return
 event.respondWith((async()=>{
 const cache=await caches.open('zaijian-v1')
 try{const r=await fetch(event.request);if(r.ok)await cache.put(event.request,r.clone());return r}
 catch{return await cache.match(event.request)||new Response('請連上網路後重試')}
 })())
})
