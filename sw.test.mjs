// Checks public/sw.js without a browser: a kept file, a piece of one, one it doesn't have, and the evening reminder.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const kept = { 'http://x/': 'page', 'http://x/a.wav': '0123456789' }, on = {}, shown = [];
let plan;
const world = {
  Response, Request, URL,
  self: { location: { origin: 'http://x' }, addEventListener: (name, f) => (on[name] = f), registration: { showNotification: async (title, { body, tag }) => shown.push([title, body, tag]) } },
  fetch: async r => new Response(`net ${r.url}`),
  caches: { open: async name => ({ match: async r => name === 'reminders' ? plan && Response.json(plan) : (r.url.split('?')[0] in kept ? new Response(kept[r.url.split('?')[0]]) : undefined) }) },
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

// A reminder shows today's words, or says that nothing is left; it is never silent, also when the words are gone.
const ring = async () => {
  let shows;
  on.push({ waitUntil: p => (shows = p) });
  await shows;
  return shown.pop();
};
const day = new Date().toLocaleDateString('sv'), done = { title: 'Nothing left', body: 'Done.' };
assert.deepEqual(await ring(), ['Life tracker', 'Time for your habits.', day]);
plan = { days: { [day]: { title: '2 to go', body: 'Gym, Read.' } }, done };
assert.deepEqual(await ring(), ['2 to go', 'Gym, Read.', day]);
plan = { days: { '2020-01-01': { title: 'old', body: 'old' } }, done };
assert.deepEqual(await ring(), ['Nothing left', 'Done.', day]);
console.log('sw: all checks pass');
