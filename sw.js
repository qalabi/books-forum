const CACHE='forum-v42';
const SHELL=["./", "index.html", "forum.html", "chat.css?v=5", "chat.js?v=6", "auth.js?v=9", "library.html", "design/theme-c-paper.css?v=2", "manifest.webmanifest", "brand/icon-192.png", "brand/apple-touch-icon.png", "brand/icon-512.png", "brand/icon-maskable-512.png", "brand/favicon.ico", "brand/mark.svg", "brand/fonts/plex-ar-400.woff2", "brand/fonts/plex-ar-700.woff2", "brand/fonts/plex-lat-400.woff2", "images/cf49fb8411.jpg", "assets/fonts/melange-grotesk-500.woff2", "assets/fonts/melange-grotesk-350.woff2", "assets/fonts/melange-grotesk-400.woff2", "assets/fonts/melange-grotesk-600.woff2", "assets/fonts/aime-700.woff2", "assets/fonts/aime-400.woff2", "assets/fonts/aime-300.woff2", "assets/fonts/aime-800.woff2"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET') return;
  const u=new URL(r.url); if(u.origin!==location.origin) return;
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(m=>m||caches.match('index.html'))));return}
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));return res})));
});
