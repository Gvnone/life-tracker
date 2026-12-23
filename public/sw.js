// Keeps the whole web version on the phone, so it opens without internet. offline.mjs fills in the first line after a build.
const BUILD = '', FILES = [];
const NAME = 'life-tracker-', CACHE = NAME + BUILD;

self.addEventListener('install', e => {
  self.skipWaiting(); // the open page runs on as it is; the next start is the new version
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith(NAME) && k !== CACHE).map(k => caches.delete(k)))));
});
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && e.request.url.startsWith(self.location.origin + '/')) e.respondWith(answer(e.request));
});

async function answer(request) {
  const kept = await (await caches.open(CACHE)).match(request, { ignoreSearch: true });
  if (!kept) return fetch(request);
  // Safari asks for a sound in pieces and refuses to play it when it gets the whole file instead.
  const part = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!part) return kept;
  const all = await kept.arrayBuffer(), from = Number(part[1]), to = Math.min(part[2] ? Number(part[2]) : Infinity, all.byteLength - 1);
  return new Response(all.slice(from, to + 1), {
    status: 206,
    headers: { 'Content-Type': kept.headers.get('Content-Type') ?? '', 'Content-Range': `bytes ${from}-${to}/${all.byteLength}` },
  });
}
