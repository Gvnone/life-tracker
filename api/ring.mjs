// A timer of remind.mjs went off: rings that phone if something is still open today. Only Vercel can call this one.
import { createPrivateKey, sign } from 'node:crypto';
import { handleCallback } from '@vercel/queue';
import { Schedules } from '@vercel/schedules';

const encode = v => Buffer.from(JSON.stringify(v)).toString('base64url');

// An empty push (RFC 8030), signed with the key the phone made for itself (RFC 8292). The phone knows the words.
function push({ endpoint, key: { x, y, d } }) {
  const claim = { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43_200, sub: 'https://life.duulga.dev' };
  const token = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode(claim)}`;
  const signature = sign('sha256', token, { key: createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x, y, d }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  const open = Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]);
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${token}.${signature.toString('base64url')}, k=${open.toString('base64url')}`,
      TTL: '5400', // a phone that is off for longer than this, or until midnight, is left alone
      Urgency: 'high',
    },
  });
}

export async function ring({ name, namespace, scheduledAt, payload }) {
  const { zone, days } = payload, today = new Date(scheduledAt).toLocaleDateString('sv', { timeZone: zone }); // Swedes write 2026-12-29
  let over = !days.some(d => d > today); // two weeks without opening the app
  if (days.includes(today)) {
    const { status, ok } = await push(payload);
    if (status === 429 || status >= 500) throw new Error(`push ${status}`); // the queue tries again
    if (!ok) over = true; // the app is gone from that phone, or its reminder is off
    if (!ok && status !== 404 && status !== 410) console.warn(`push ${status} at ${new URL(payload.endpoint).host}`);
  }
  if (over) await Schedules.delete({ name, namespace }).catch(e => { if (e.code !== 'not_found') throw e; });
}
export const POST = handleCallback(ring);
