importScripts('./precache.js')
const {version,assets,html}=self.ROWFORM
const scope=self.registration.scope
const prefix='rowform:'+scope+':'
const cacheName=prefix+version
const url=path=>new URL(path,scope).href
const shell=url('index.html')
const files=new Map(Object.entries(assets).map(([path,hash])=>[url(path),hash]))
const total=files.size
let progress=0
let pending
async function notify(data){
 const pages=await self.clients.matchAll({includeUncontrolled:true,type:'window'})
 for(const page of pages)if(page.url.startsWith(scope))page.postMessage({app:'rowform',...data})
}
async function verified(response,hash){
 if(!response?.ok||response.redirected||response.status!==200)return false
 const bytes=await response.clone().arrayBuffer()
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===hash
}
async function populate(){
 const store=await caches.open(cacheName)
 const previous=(await caches.keys()).find(k=>k.startsWith(prefix)&&k!==cacheName)
 const entries=[...files]
 progress=0
 await notify({state:'busy',progress,total})
 // Bound the number of large model / WASM downloads held in memory on iOS.
 async function fill(){
  while(entries.length){
   const [href,hash]=entries.shift()
   if(!await store.match(href)){
    let response=previous?await caches.match(href,{cacheName:previous}):null
    if(!await verified(response,hash)){
     response=await fetch(href,{cache:'no-cache',credentials:'same-origin'})
     if(!await verified(response,hash))throw Error(href)
    }
    await store.put(href,response)
   }
   if(++progress%5===0)await notify({state:'busy',progress,total})
  }
 }
 await Promise.all([fill(),fill()])
 // Never persist the signed-in site's HTML, login redirects or toolbar.
 await store.put(shell,new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8'}}))
}
function prepare(){
 if(!pending)pending=populate().catch(async err=>{
  await notify({state:'error'})
  throw err
 }).finally(()=>{pending=null})
 return pending
}
self.addEventListener('install',event=>event.waitUntil(prepare()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
 await notify({state:'ready'})
})()))
self.addEventListener('message',event=>{
 if(event.data!=='rowform:check')return
 event.waitUntil((async()=>{
  const keys=new Set((await (await caches.open(cacheName)).keys()).map(req=>req.url))
  if(!keys.has(shell)||[...files.keys()].some(k=>!keys.has(k)))await prepare()
  event.source?.postMessage({app:'rowform',state:'ready'})
 })())
})
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||req.headers.has('range'))return
 const target=new URL(req.url)
 const clean=target.origin+target.pathname
 const home=req.mode==='navigate'&&(clean===scope||clean===shell)&&!target.search
 if(!home&&!files.has(req.url))return
 event.respondWith((async()=>{
  const cached=await caches.match(home?shell:req.url,{cacheName})
  // Navigation stays with the host online, including redirects and errors.
  // Heavy immutable assets can be read locally. Revalidate small UI files
  // so a new online shell never picks up stale modules from a previous build.
  if(cached&&!home&&!/\.(?:js|css|webmanifest)$/.test(req.url))return cached
  try{return await fetch(req)}catch(err){
   if(cached)return cached
   throw err
  }
 })())
})
