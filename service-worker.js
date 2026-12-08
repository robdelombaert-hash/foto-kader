const CACHE_NAME = 'foto-kader-v5';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL.map(url => new Request(url,{cache:'reload'}))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('foto-kader-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // A refresh preflight must really reach the network. On failure the editor
  // keeps the current photo instead of pretending an offline copy is new.
  if(event.request.cache === 'no-store'){
    event.respondWith(fetch(event.request));
    return;
  }

  if(event.request.mode === 'navigate'){
    event.respondWith((async()=>{
      const cache = await caches.open(CACHE_NAME);
      try{
        const response = await fetch(new Request(event.request,{cache:'no-cache'}));
        if(!response.ok) throw new Error('App niet beschikbaar');
        url.searchParams.delete('_refresh');
        event.waitUntil(Promise.all([
          cache.put(url.href,response.clone()),
          cache.put('./index.html',response.clone())
        ]));
        return response;
      }catch(error){
        if(url.searchParams.has('_refresh')) throw error;
        return await cache.match(event.request) || await cache.match('./index.html') || Response.error();
      }
    })());
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request).then(response => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        return response;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        throw new Error('Offline en niet in cache');
      });
    })
  );
});

