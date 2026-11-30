// @ts-nocheck
// Wodia · manda las notificaciones al móvil (Web Push). Solo la llama la base de datos (avisos_enviar) con su token.
// Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID) solo con WebCrypto: funciona en Deno (Supabase) y en Node.
const te = new TextEncoder();
function b64u(buf) { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const r = atob(s), o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
function cat(...a) { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; }
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
function pubJwk(raw) { return { kty: 'EC', crv: 'P-256', x: b64u(raw.slice(1, 33)), y: b64u(raw.slice(33, 65)), ext: true }; }
// Cifra el mensaje para una suscripción. opts.salt y opts.asKeys solo para probar con los ejemplos del estándar.
async function encrypt(plaintext, p256dh, authSecret, opts = {}) {
  const ua = unb64u(p256dh), auth = unb64u(authSecret);
  const as = opts.asKeys || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('jwk', pubJwk(ua), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, cat(te.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = opts.salt || crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const data = typeof plaintext === 'string' ? te.encode(plaintext) : plaintext;
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(data, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
// Firma VAPID (JWT ES256) para el servicio de notificaciones del navegador
async function vapidHeader(endpoint, vapid) {
  const aud = new URL(endpoint).origin;
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: vapid.subject })));
  const key = await crypto.subtle.importKey('jwk', vapid.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(head + '.' + body)));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + vapid.publicKey;
}
async function sendPush(sub, payload, vapid, ttl = 3600) {
  const body = await encrypt(JSON.stringify(payload), sub.p256dh, sub.auth);
  return fetch(sub.endpoint, { method: 'POST', body, headers: {
    'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'high',
    Authorization: await vapidHeader(sub.endpoint, vapid) } });
}

const TOKEN = Deno.env.get('PUSH_TOKEN') || '';
Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('método no permitido', { status: 405 });
  if (!TOKEN || req.headers.get('x-wodia') !== TOKEN) return new Response('no autorizado', { status: 401 });
  let j;
  try { j = await req.json(); } catch (_) { return new Response('json', { status: 400 }); }
  const vapid = { subject: Deno.env.get('VAPID_SUBJECT') || 'https://porti-11.github.io/entrenos-crossfit/', publicKey: Deno.env.get('VAPID_PUBLIC') || '', privateJwk: JSON.parse(Deno.env.get('VAPID_PRIVATE_JWK') || '{}') };
  const subs = Array.isArray(j.subs) ? j.subs.slice(0, 20) : [];
  const payload = { title: String(j.title || 'Wodia').slice(0, 120), body: String(j.body || '').slice(0, 300), url: String(j.url || './'), tag: String(j.tag || 'wodia') };
  const gone = [], errs = []; let ok = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      const r = await sendPush(s, payload, vapid);
      if (r.status === 404 || r.status === 410) gone.push(s.endpoint);
      else if (r.ok) ok++;
      else errs.push(r.status + ' ' + (await r.text()).slice(0, 120));
    } catch (e) { errs.push(String(e).slice(0, 120)); }
  }));
  return Response.json({ ok, gone, errs });
});
