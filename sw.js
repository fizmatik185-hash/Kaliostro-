const VERSION="484f82dcf101e03a"
const FILES=["apple-touch-icon.png","art/archive.webp","art/court.webp","art/dawn.webp","art/endings.webp","art/faces.webp","art/goods.webp","art/hall.webp","art/king.webp","art/map.webp","art/palace.webp","art/people.webp","art/queen.webp","art/sprites.webp","art/stories.webp","assets/alegreya-cyrillic-500-normal-D2S2tlmZ.woff2","assets/alegreya-cyrillic-700-normal-C7vDkwaT.woff2","assets/alegreya-latin-500-normal-BUskTZZP.woff2","assets/alegreya-latin-700-normal-C-Z_-r8Y.woff2","assets/cormorant-garamond-cyrillic-700-normal-Bx7MFdJa.woff2","assets/cormorant-garamond-latin-700-normal-ahiv-Iu0.woff2","assets/index-8ylQDxXJ.css","assets/index-wGqBF7O-.js","assets/manrope-cyrillic-ext-wght-normal-5wSNVURq.woff2","assets/manrope-cyrillic-wght-normal-CxyjsQmI.woff2","assets/manrope-extra-wght-normal-3zZWPSWo.woff2","assets/manrope-greek-wght-normal-v5EedjdI.woff2","assets/manrope-latin-ext-wght-normal-pZew50i2.woff2","assets/manrope-latin-wght-normal-DJf-PKTH.woff2","assets/manrope-vietnamese-wght-normal-DbIfQeFN.woff2","index.html","land/capital-0.webp","land/capital-1.webp","land/capital-2.webp","land/capital-3.webp","land/coast.webp","land/east.webp","land/north.webp","manifest.webmanifest","sound/bell.mp3","sound/click.mp3","sound/coins.mp3","sound/court.mp3","sound/crown.mp3","sound/embers.mp3","sound/hammer.mp3","sound/paper.mp3","sun-192.png","sun-512.png","sun.svg"]
// VERSION and FILES are injected by offline.mjs after the production build.
const base=self.registration.scope
const prefix='kaliostro:'+new URL(base).pathname+':'
const name=prefix+VERSION
const urls=FILES.map(file=>new URL(file,base).href)
const allowed=new Set(urls)
const documentURL=new URL('index.html',base).href
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
   const cache=await caches.open(name)
   // A failed installation never takes control from a working edition.
   const queue=urls.slice()
   const take=async()=>{
     while(queue.length){
       const url=queue.shift()
       const response=await fetch(url,{cache:'reload',credentials:'same-origin'})
       if(!response.ok||response.redirected)throw new Error('Asset unavailable · '+url)
       await cache.put(url,response)
     }
   }
   await Promise.all(Array.from({length:4},take))
 })())
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
   const old=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==name)
   await Promise.all(old.map(k=>caches.delete(k)))
   await self.clients.claim()
 })())
})
async function serve(request,url){
 const cache=await caches.open(name)
 const cached=await cache.match(url)
 if(!cached)return fetch(request)
 const range=request.headers.get('range')
 if(!range||!url.endsWith('.mp3'))return cached
 const match=/^bytes=(\d*)-(\d*)$/.exec(range)
 if(!match)return fetch(request)
 const blob=await cached.blob()
 const size=blob.size
 const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))
 const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1
 if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
 return new Response(blob.slice(start,end+1,blob.type),{status:206,headers:{
   'Content-Type':blob.type||'audio/mpeg','Content-Length':String(end+1-start),
   'Content-Range':'bytes '+start+'-'+end+'/'+size,'Accept-Ranges':'bytes'
 }})
}
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||!request.url.startsWith(base))return
 const url=new URL(request.url)
 const target=request.mode==='navigate'&&(url.origin+url.pathname===base||url.origin+url.pathname===documentURL)?documentURL:url.href
 if(!allowed.has(target))return
 event.respondWith(serve(request,target))
})
