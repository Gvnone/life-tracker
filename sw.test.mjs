// Checks public/sw.js without a browser: a kept file, a piece of one, and one it doesn't have.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const kept = { 'http://x/': 'page', 'http://x/a.wav': '0123456789' }, on = {};
const world = {
  Response, Request, URL,
  self: { location: { origin: 'http://x' }, addEventListener: (name, f) => (on[name] = f) },
  fetch: async r => new Response(`net ${r.url}`),
  caches: { open: async () => ({ match: async r => (r.url.split('?')[0] in kept ? new Response(kept[r.url.split('?')[0]]) : undefined) }) },
};
vm.runInNewContext(readFileSync(new URL('public/sw.js', import.meta.url), 'utf8'), world);
const ask = async (url, init) => {
  let reply;
  on.fetch({ request: new Request(url, init), respondWith: r => (reply = r) });
  const r = await reply;
  return r && [r.status, await r.text(), r.headers.get('content-range')];
};
const range = r => ({ headers: { range: r } });
assert.deepEqual(await ask('http://x/?from=home'), [200, 'page', null]);
assert.deepEqual(await ask('http://x/a.wav', range('bytes=0-1')), [206, '01', 'bytes 0-1/10']);
assert.deepEqual(await ask('http://x/a.wav', range('bytes=4-')), [206, '456789', 'bytes 4-9/10']);
assert.deepEqual(await ask('http://x/a.wav', range('bytes=8-99')), [206, '89', 'bytes 8-9/10']);
assert.deepEqual(await ask('http://x/new.js'), [200, 'net http://x/new.js', null]);
assert.equal(await ask('http://other/a.wav'), undefined);
assert.equal(await ask('http://x/', { method: 'POST' }), undefined);
console.log('sw: all checks pass');
