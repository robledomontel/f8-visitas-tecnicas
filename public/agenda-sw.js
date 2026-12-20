// Keep the existing root-scope registration and push subscription.
const STATIC_FILES = {}; const STARTUP_FILES = [];
const STATIC_CACHE = 'f8-public-interface-v1';
const origin = self.location.origin;

function keyFor(path, {digest}) {
  return origin + path + '?f8-revision=' + digest;
}

function validStatic(response, destination) {
  if (response.status !== 200 || response.redirected || response.url && new URL(response.url).origin !== origin) return false;
  if (/\b(?:private|no-store)\b/i.test(response.headers.get('cache-control') || '')) return false;
  const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (destination === 'script') return /^(?:text|application)\/(?:java|ecma)script$/.test(mime);
  if (destination === 'style') return mime === 'text/css';
  return /^image\/(?:svg\+xml|png|jpeg|webp)$/.test(mime);
}

async function serveStatic(request, path, file) {
  const key = keyFor(path, file);
  let cache;
  try {
    cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(key);
    if (cached) return cached;
  } catch {}
  const response = await fetch(new Request(request, {
    credentials: 'omit',
    // Revalidate unversioned logo URLs after a new deployment.
    cache: path.startsWith('/assets/') ? 'default' : 'no-cache',
  }));
  if (cache && validStatic(response, file.destination)) {
    try { await cache.put(key, response.clone()); } catch {}
  }
  return response;
}

self.addEventListener('install', event => event.waitUntil((async () => {
  // Best effort: a full cache or temporary network loss must not break push.
  await Promise.allSettled(STARTUP_FILES.map(path =>
    serveStatic(origin + path, path, STATIC_FILES[path])));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  if (Object.keys(STATIC_FILES).length) {
    try {
      const cache = await caches.open(STATIC_CACHE);
      const retained = new Set(Object.entries(STATIC_FILES).map(([path, file]) => keyFor(path, file)));
      await Promise.all((await cache.keys()).filter(request => !retained.has(request.url)).map(request => cache.delete(request)));
    } catch {}
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode === 'navigate' ||
      request.headers.has('authorization') || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== origin || url.search || !Object.hasOwn(STATIC_FILES, url.pathname)) return;
  const file = STATIC_FILES[url.pathname];
  if (request.destination !== file.destination) return;
  event.respondWith(serveStatic(request, url.pathname, file));
});
self.addEventListener('push', event => {
  let value={};
  try{value=event.data?.json() || {};}catch{}
  event.waitUntil(self.registration.showNotification(value.title || 'Agenda F8',{
    body:value.body || 'Você tem um compromisso na agenda. Abra o F8 para consultar.',
    icon:'/f8-atalho-192-v5.png',badge:'/f8-atalho-192-v5.png',
    tag:value.tag || 'f8-agenda',data:{url:'/?agenda=hoje'},
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async()=>{
    const url=new URL('/?agenda=hoje',self.location.origin).href;
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of windows){if(new URL(client.url).origin===self.location.origin){await client.navigate(url);return client.focus();}}
    return self.clients.openWindow(url);
  })());
});
