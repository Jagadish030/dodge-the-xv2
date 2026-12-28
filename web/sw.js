/* Dodge the X offline cache.
   Pages, code and styles: network first (so updates show up straight away), cached copy when offline.
   Big files that never change (tracking models, wasm, fonts, libraries): cache first, so the second
   launch is instant and does not download ~25 MB again. Bump VERSION when vendor files change. */
const VERSION='dx-v3.0.0',CORE='core-'+VERSION,BIG='big-'+VERSION;
const CORE_FILES=['./','index.html','tv.html','phone.html','shared.js','track.js','scene3d.js','ui.css','config.js','manifest.webmanifest','fonts/fonts.css','fonts/lilita-one.woff2','fonts/nunito.woff2','fonts/teko-600.woff2','vendor/peerjs.min.js','vendor/qrcode.min.js','vendor/three.module.min.js','icons/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CORE).then(c=>c.addAll(CORE_FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CORE&&k!==BIG).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
  const big=/\/vendor\/|\/fonts\/|\/icons\//.test(u.pathname);
  if(big){e.respondWith(caches.open(BIG).then(async c=>{const hit=await c.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok&&res.status===200)c.put(r,res.clone());return res}));return}
  e.respondWith(fetch(r).then(res=>{if(res.ok&&res.status===200){const cp=res.clone();caches.open(CORE).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))))});
