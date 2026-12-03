const CACHE='forum-v2';
const SHELL=["./", "index.html", "library.html", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png", "icons/icon-512.png", "icons/maskable-512.png", "images/cf49fb8411.jpg", "assets/fonts/melange-grotesk-500.woff2", "assets/fonts/melange-grotesk-350.woff2", "assets/fonts/melange-grotesk-400.woff2", "assets/fonts/melange-grotesk-600.woff2", "assets/fonts/aime-700.woff2", "assets/fonts/aime-400.woff2", "assets/fonts/aime-300.woff2", "assets/fonts/aime-800.woff2"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url); if(u.origin!==location.origin) return;
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))));return}
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));return res})));
});
