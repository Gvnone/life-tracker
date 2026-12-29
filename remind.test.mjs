// Checks the server of the web version's evening reminder (api/) with a stand-in for Vercel's timers and for the push services.
import assert from 'node:assert/strict';
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';

Object.assign(process.env, { NODE_ENV: 'development', VERCEL_REGION: 'iad1', VERCEL_SCHEDULE_DEV_API_VERSION: '1', VERCEL_SCHEDULE_BASE_URL: 'http://timers', VERCEL_SCHEDULE_TOKEN: 'test' });
const timers = new Map(), pushes = [];
let answer = 201;
globalThis.fetch = async (url, { method, body, headers }) => {
  const { pathname, host } = new URL(url), name = pathname.split('/')[3];
  if (host !== 'timers') return pushes.push({ url: String(url), headers, body }), new Response(null, { status: answer });
  const sent = body && JSON.parse(body), no = code => Response.json({ error: { code, message: code } }, { status: code === 'not_found' ? 404 : 409 });
  if (method === 'POST') return timers.set(sent.name, sent), Response.json(sent, { status: 201 });
  if (method === 'GET') return Response.json({ data: [...timers.values()], cursor: null });
  if (!timers.has(name)) return no('not_found');
  if (method === 'DELETE') return timers.delete(name), new Response(null, { status: 204 });
  return timers.set(name, { ...timers.get(name), ...sent }), Response.json(timers.get(name));
};
const { POST } = await import('./api/remind.mjs'), { ring } = await import('./api/ring.mjs');

const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' }), { x, y, d } = pair.privateKey.export({ format: 'jwk' });
const phone = { endpoint: 'https://web.push.apple.com/abc', key: { x, y, d }, hour: 20, zone: 'Asia/Ulaanbaatar', days: ['2026-12-29', '2026-12-31'] };
const tell = async (more, base = phone) => (await POST(new Request('http://x/', { method: 'POST', body: JSON.stringify({ ...base, ...more }) }))).status;

// One timer for each phone: made, changed, and gone once nothing is left to remind of.
assert.equal(await tell(), 204);
assert.equal(await tell({ hour: 21 }), 204);
assert.equal(timers.size, 1);
const [timer] = timers.values();
assert.deepEqual([timer.expression, timer.timezone, timer.target.topic], [{ type: 'cron', cron: '0 21 * * *' }, 'Asia/Ulaanbaatar', 'reminders']);
assert.deepEqual(timer.payload, { endpoint: phone.endpoint, key: { x, y, d }, zone: phone.zone, days: phone.days });
assert.equal(await tell({ days: [] }), 204);
assert.equal(await tell({ days: [] }), 204);
assert.equal(timers.size, 0);

// Nothing else gets in, above all no other address to call.
const wrong = ['http://web.push.apple.com/a', 'https://evil.com/', 'https://evil.com/push.apple.com/a', 'https://push.apple.com.evil.com/a', 'https://a@evil.com/fcm.googleapis.com/', 'https://evilpush.apple.com.x/', 'https://notpush.apple.com/a', 5, undefined];
for (const endpoint of wrong) assert.equal(await tell({ endpoint }), 400, String(endpoint));
for (const more of [{ hour: 24 }, { hour: '20 * * *' }, { zone: 'Moon/Base' }, { zone: undefined }, { days: ['tomorrow'] }, { days: Array(32).fill('2026-12-29') }, { days: 'x' }, { key: { x, y } }, { key: null }]) assert.equal(await tell(more), 400, JSON.stringify(more));
assert.equal((await POST(new Request('http://x/', { method: 'POST', body: '{' }))).status, 400);
for (const endpoint of ['https://fcm.googleapis.com/fcm/send/a:b_c-d', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://wns2-am3p.notify.windows.com/w/?token=a%2fb']) assert.equal(await tell({ endpoint, days: [] }), 204);
for (let i = 0; i < 150; i++) timers.set(`other${i}`, {});
assert.equal(await tell(), 503);
timers.clear();

// It rings only on a day with something open, by the phone's own calendar, with a signature the push service can check.
await tell();
const message = scheduledAt => ({ ...timers.values().next().value, scheduledAt });
await ring(message('2026-12-28T17:00:00Z')); // already the 29th in Ulaanbaatar
await ring(message('2026-12-30T12:00:00Z')); // the 30th
assert.equal(pushes.length, 1);
const { url, headers, body } = pushes[0], [, head, claim, signature, open] = /^vapid t=(.+)\.(.+)\.(.+), k=(.+)$/.exec(headers.Authorization);
const key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: Buffer.from(open, 'base64url').subarray(1, 33).toString('base64url'), y: Buffer.from(open, 'base64url').subarray(33).toString('base64url') }, format: 'jwk' });
assert(verify('sha256', Buffer.from(`${head}.${claim}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')) && key.equals(pair.publicKey));
const said = JSON.parse(Buffer.from(claim, 'base64url')), left = said.exp - Date.now() / 1000;
assert.deepEqual([url, body, said.aud, left > 0 && left < 86_400], [phone.endpoint, undefined, 'https://web.push.apple.com', true]);

// A busy push service is asked again later; a phone that is gone, or that didn't open the app for two weeks, loses its timer.
answer = 503;
await assert.rejects(ring(message('2026-12-29T12:00:00Z')));
assert.equal(timers.size, 1);
answer = 410;
await ring(message('2026-12-29T12:00:00Z'));
assert.equal(timers.size, 0);
answer = 201;
await tell();
await ring(message('2026-12-31T12:00:00Z'));
assert.deepEqual([pushes.length, timers.size], [4, 0]);
console.log('remind: all checks pass');
