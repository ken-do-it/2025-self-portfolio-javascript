/// <reference lib="webworker" />
const worker = globalThis as unknown as ServiceWorkerGlobalScope;
declare const BUILD_ID: string;
declare const SHELL_ASSETS: string[];
const CACHE = 'hiken-shell-' + BUILD_ID;
declare const MAP_ASSETS:string[];
const assets = SHELL_ASSETS;
worker.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets)).then(() => worker.skipWaiting()));
});
worker.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hiken-shell-') && k !== CACHE).map(k => caches.delete(k)))).then(() => worker.clients.claim()));
});
worker.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if(event.request.method==='GET' && url.origin===worker.location.origin && MAP_ASSETS.includes(url.pathname)){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      const hit=await cache.match(url.pathname);
      if(hit)return hit;
      const res=await fetch(event.request);
      if(res.ok && !res.redirected && /javascript/i.test(res.headers.get('Content-Type')||''))await cache.put(url.pathname,res.clone()).catch(()=>undefined);
      return res;
    })());
    return;
  }
  if(event.request.mode==='navigate' && url.origin===worker.location.origin && /^\/events\/[a-f0-9]{16}$/.test(url.pathname)){
    event.respondWith(fetch(event.request).catch(async()=>await (await caches.open(CACHE)).match('/')||new Response('Offline',{status:503})));
    return;
  }
  if (event.request.method !== 'GET' || url.origin !== worker.location.origin || !assets.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(url.pathname) || new Response('Offline', { status: 503 });
  }));
});
