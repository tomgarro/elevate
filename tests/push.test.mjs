// Prueba el Worker con un KV en memoria y un servidor de push falso que DESCIFRA el aviso como lo haría el celular.
import W, { publicaDe } from '../push-worker/elevate-push.mjs';
const sub = crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder();
const b64u = (b) => Buffer.from(b).toString('base64url'), unb = (s) => new Uint8Array(Buffer.from(s, 'base64url'));
let fallas = 0; const ok = (c, m) => { if (!c) { fallas++; console.log('✗', m); } else console.log('✓', m); };

class KV { constructor() { this.m = new Map(); } async get(k, t) { const v = this.m.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; } async put(k, v) { this.m.set(k, v); } async delete(k) { this.m.delete(k); }
  async list({ prefix, limit }) { const keys = [...this.m.keys()].filter((k) => k.startsWith(prefix)).slice(0, limit || 1000).map((name) => ({ name })); return { keys, list_complete: true }; } }

// clave VAPID del Worker
const vk = await sub.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']); const j = await sub.exportKey('jwk', vk.privateKey);
const env = { VAPID_JWK: JSON.stringify({ kty: 'EC', crv: 'P-256', d: j.d, x: j.x, y: j.y }), SUBS: new KV() };
// «celular»: par ECDH + auth
const ua = await sub.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const uaPub = new Uint8Array(await sub.exportKey('raw', ua.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
const endpoint = 'https://fcm.googleapis.com/fcm/send/abc123';
const S = { endpoint, keys: { p256dh: b64u(uaPub), auth: b64u(auth) } };

async function hkdf(salt, ikm, info, len) { const k = await sub.importKey('raw', ikm, 'HKDF', false, ['deriveBits']); return new Uint8Array(await sub.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8)); }
const cat = (...xs) => { const o = new Uint8Array(xs.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of xs) { o.set(x, i); i += x.length; } return o; };
async function descifrar(body) {
  const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await sub.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await sub.deriveBits({ name: 'ECDH', public: asKey }, ua.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const pt = new Uint8Array(await sub.decrypt({ name: 'AES-GCM', iv: nonce }, await sub.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), ct));
  return JSON.parse(dec.decode(pt.slice(0, pt.lastIndexOf(2))));
}
async function verificaVapid(h) {
  const m = h.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/); if (!m) return false;
  const pub = await sub.importKey('raw', unb(m[4]), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return sub.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unb(m[3]), enc.encode(m[1] + '.' + m[2]));
}
let recibidos = [], respuesta = 201;
globalThis.fetch = async (url, o) => { recibidos.push({ url, body: new Uint8Array(o.body), h: o.headers }); return new Response(null, { status: respuesta }); };
const ORIGEN = 'https://tomgarro.github.io';
const req = (p, b, m) => new Request('https://elevate-push.x.workers.dev' + p, { method: m || 'POST', headers: { origin: ORIGEN, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });

let r = await W.fetch(req('/', null, 'GET'), env); ok((await r.json()).configurado === true, 'estado configurado');
r = await W.fetch(req('/publica', null, 'GET'), env); ok((await r.json()).publica === publicaDe(JSON.parse(env.VAPID_JWK)), '/publica');
ok(r.headers.get('access-control-allow-origin') === ORIGEN, 'CORS para github.io');
r = await W.fetch(req('/claves', null, 'GET'), env); ok(r.status === 409, '/claves bloqueado con clave cargada');
r = await W.fetch(req('/sub', { sub: S, proxima: 'Gratis es mejor', hechas: 3 }), env); ok((await r.json()).ok, '/sub guarda');
ok(env.SUBS.m.size === 1, 'una suscripción en KV');
r = await W.fetch(req('/sub', { sub: S, proxima: 'Los de la casa', hechas: 4 }), env); ok(env.SUBS.m.size === 1, 'actualizar no duplica');
r = await W.fetch(req('/sub', { sub: { endpoint: 'http://malo', keys: S.keys } }), env); ok(r.status === 400, 'rechaza endpoint no https');
r = await W.fetch(req('/prueba', { endpoint }), env); const pj = await r.json(); ok(pj.ok && recibidos.length === 1, '/prueba envía');
const msg = await descifrar(recibidos[0].body); ok(/Los de la casa/.test(msg.body) && /Prueba/.test(msg.title), 'el celular descifra: ' + msg.title + ' | ' + msg.body);
ok(await verificaVapid(recibidos[0].h.Authorization), 'firma VAPID válida');
r = await W.fetch(req('/prueba', { endpoint }), env); ok(r.status === 429, 'prueba limitada a 1 por minuto');
recibidos = [];
const SAB = { scheduledTime: Date.parse('2026-11-28T13:00:00Z') }, LUN = { scheduledTime: Date.parse('2026-11-30T18:00:00Z') }, DOM = { scheduledTime: Date.parse('2026-11-29T18:00:00Z') };
await W.scheduled(DOM, env, {}); ok(recibidos.length === 0, 'domingo no manda nada');
await W.scheduled(LUN, env, {}); ok(recibidos.length === 0, 'entre semana NO manda a quien eligió solo sábados');
await W.fetch(req('/sub', { sub: S, proxima: 'Los de la casa', hechas: 4, dias: 'sem' }), env);
await W.scheduled(LUN, env, {}); ok(recibidos.length === 1, 'entre semana manda a quien lo eligió');
const m3 = await descifrar(recibidos[0].body); ok(m3.title === 'Pausa de pucho' && /\?/.test(m3.body) && /Los de la casa/.test(m3.body), 'pregunta del día: ' + m3.body);
recibidos = []; await W.scheduled(SAB, env, {}); ok(recibidos.length === 1, 'el sábado manda a todos');
recibidos = []; await W.fetch(req('/sub', { sub: S, proxima: 'Los de la casa', hechas: 4 }), env);
await W.scheduled(SAB, env, {}); ok(recibidos.length === 1, 'cron del sábado envía');
const m2 = await descifrar(recibidos[0].body); ok(m2.title === 'Sábado de cofre ☕' && m2.url.endsWith('?m=sig'), 'aviso del sábado: ' + m2.body);
respuesta = 410; await W.scheduled(SAB, env, {}); ok(env.SUBS.m.size === 0, '410 borra la suscripción');
respuesta = 201;
for (let i = 0; i < 20; i++) env.SUBS.m.set('sub:x' + i, '{}');
r = await W.fetch(req('/sub', { sub: S }), env); ok(r.status === 429, 'tope de 20 dispositivos');
env.SUBS.m.clear(); await W.fetch(req('/sub', { sub: S }), env);
r = await W.fetch(req('/baja', { endpoint }), env); ok(env.SUBS.m.size === 0, '/baja borra');
r = await W.fetch(new Request('https://x/publica', { headers: { origin: 'https://malo.com' } }), env); ok(!r.headers.get('access-control-allow-origin'), 'sin CORS para otros sitios');
// sincronización de progreso
const K = 'AbCdEfGhJkLmNpQr2345';
const pc = { v: 1, xp: 30, hechas: { m01: { xp: 10 }, m02: { xp: 20 } }, logros: { primero: 1 }, semanas: ['2026-W48'] };
const cel = { v: 1, xp: 15, hechas: { m03: { xp: 15 } }, logros: {}, semanas: ['2026-W47'], lab: 3 };
r = await (await W.fetch(req('/progreso', { k: K, p: pc }), env)).json(); ok(r.ok && r.p.xp === 30, 'progreso: la PC guarda');
r = await (await W.fetch(req('/progreso', { k: K, p: cel }), env)).json(); ok(r.p.xp === 45 && Object.keys(r.p.hechas).length === 3 && r.p.semanas.length === 2 && r.p.lab === 3, 'progreso: el celu se une sin perder nada');
r = await (await W.fetch(req('/progreso', { k: K }), env)).json(); ok(r.p && r.p.xp === 45, 'progreso: leer sin mandar');
r = await W.fetch(req('/progreso', { k: 'corta' }), env); ok(r.status === 400, 'progreso: clave corta rechazada');
r = await (await W.fetch(req('/progreso', { k: 'ZzZzZzZzZzZzZzZz9999' }), env)).json(); ok(r.ok && r.p === null, 'progreso: otra clave está vacía');
console.log(fallas ? fallas + ' fallas' : 'todo OK'); process.exit(fallas ? 1 : 0);
