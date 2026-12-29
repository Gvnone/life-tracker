// Sets or clears one phone's evening reminder: a daily timer at Vercel that carries all it needs, so there is no database.
// It knows when to ring and on which days something is still open, never the habits themselves.
import { createHash } from 'node:crypto';
import { Schedules } from '@vercel/schedules';

const namespace = 'reminders';
// shortcut: the free plan runs 5,000 timers a month for all projects together, about 160 phones a day; with more, keep them in a database and check it every hour.
const MOST = 150;
// Only the push services of the browsers, or this server could be made to call any address.
const SERVICE = /^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/[\x21-\x7e]{1,1500}$/;
const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d), isKey = k => /^[\w-]{43}$/.test(k);
const isZone = zone => {
  try {
    return typeof zone === 'string' && !!new Intl.DateTimeFormat('en', { timeZone: zone });
  } catch {
    return false;
  }
};

export async function POST(request) {
  const { endpoint, key, hour, zone, days } = (await request.json().catch(() => null)) ?? {};
  if (typeof endpoint !== 'string' || !SERVICE.test(endpoint) || !Array.isArray(days) || days.length > 31 || !days.every(isDay)) return new Response('Bad request', { status: 400 });
  // The address of a phone at its push service is a secret between the two, so whoever knows it may change its timer.
  const timer = { name: createHash('sha256').update(endpoint).digest('hex'), namespace };
  if (!days.length) {
    await Schedules.delete(timer).catch(unlessGone);
    return new Response(null, { status: 204 });
  }
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !isZone(zone) || ![key?.x, key?.y, key?.d].every(isKey)) return new Response('Bad request', { status: 400 });
  const { x, y, d } = key;
  Object.assign(timer, { expression: { type: 'cron', cron: `0 ${hour} * * *` }, timezone: zone, payload: { endpoint, key: { x, y, d }, zone, days } });
  try {
    await Schedules.update(timer);
  } catch (e) {
    unlessGone(e);
    if ((await count()) >= MOST) return new Response('Full', { status: 503 });
    await Schedules.create({ ...timer, target: { topic: 'reminders' } });
  }
  return new Response(null, { status: 204 });
}

const unlessGone = e => {
  if (e.code !== 'not_found') throw e;
};
async function count() {
  let n = 0, cursor;
  do {
    const page = await Schedules.list({ namespace, limit: 100, cursor });
    n += page.data.length;
    cursor = page.cursor ?? undefined;
  } while (cursor);
  return n;
}
