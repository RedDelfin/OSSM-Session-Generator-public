/* ossm-session-generator Offline-Speicher (Etappe B). Seiten: erst Netz (neuer Stand), ohne Netz aus dem Speicher. */
const C='ossm-session-generator-v3';
const PAGES=['/','/index.html','/test.html','/manifest.webmanifest','/icon.svg','/toys.js','/toys.json'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(PAGES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
  e.respondWith(fetch(r,{cache:'no-store'}).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(u.pathname==='/'||u.pathname==='/index.html'?caches.match('/index.html'):
      new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><p style="font:18px sans-serif;padding:20px">Keine Verbindung. Bitte Internet prüfen und neu laden.</p>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}})))));
});
