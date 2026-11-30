// Elevate · avisos de los sábados (Web Push + VAPID) en un Cloudflare Worker, sin dependencias.
// La criptografía (RFC 8291 + VAPID) es la misma del Worker de Cuba, que ya tiene pruebas.
//
// Lo que necesita el Worker (Settings):
//   Secret   VAPID_JWK   la clave privada que muestra /claves la primera vez
//   KV       SUBS        un espacio KV donde se guardan las suscripciones (máx. 20)
//   Cron     0 13 * * SAT  sábados 13:00 UTC = 10:00 en Buenos Aires
//   Cron     0 18 * * MON-FRI  15:00 en Buenos Aires (solo a quien eligió «también entre semana»)
//
// Rutas:
//   GET  /          estado
//   GET  /claves    genera la clave nueva para copiar (solo mientras no esté cargada)
//   POST /progreso  sincroniza el progreso entre dispositivos (clave personal)
//   GET  /publica   clave pública VAPID (la usa la app para suscribirse)
//   POST /sub       { sub, proxima, hechas }  guarda o actualiza la suscripción de un dispositivo
//   POST /baja      { endpoint }              la borra
//   POST /prueba    { endpoint }              manda un aviso de prueba a ese dispositivo (1 por minuto)

const enc = new TextEncoder();
const SUB_DEFAULT = 'https://tomgarro.github.io/elevate/';
const APP = 'https://tomgarro.github.io/elevate/';
const ORIGENES = ['https://tomgarro.github.io'];
const MAX_SUBS = 20;

const b64u = (buf) => {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (s) => {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4)), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const concat = (...xs) => {
  const out = new Uint8Array(xs.reduce((n, x) => n + x.length, 0)); let o = 0;
  for (const x of xs) { out.set(x, o); o += x.length; }
  return out;
};

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

/** RFC 8291 (aes128gcm): cifra `payload` para una suscripción. `test` permite fijar sal y clave efímera (vectores del RFC). */
async function cifrar(sub, payload, test) {
  const uaPublic = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  if (uaPublic.length !== 65 || auth.length !== 16) throw new Error('suscripción inválida');
  const as = test && test.asKeys ? test.asKeys : await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, ecdh, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = test && test.salt ? test.salt : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const data = typeof payload === 'string' ? enc.encode(payload) : payload;
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(data, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);   // 4096
  return concat(salt, rs, new Uint8Array([65]), asPublic, ct);
}

/** Clave pública VAPID (65 bytes, sin comprimir) a partir de la privada en JWK. */
const publicaDe = (jwk) => b64u(concat(new Uint8Array([4]), unb64u(jwk.x), unb64u(jwk.y)));

/** Cabecera Authorization de VAPID (RFC 8292) para el origen del servidor de push. */
async function vapid(jwk, endpoint, sub, ahora) {
  const aud = new URL(endpoint).origin, exp = Math.floor((ahora || Date.now()) / 1000) + 12 * 3600;
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp, sub: sub || SUB_DEFAULT })));
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: jwk.d, x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + publicaDe(jwk);
}

const okEndpoint = (e) => { try { const u = new URL(e); return u.protocol === 'https:' && e.length < 1000; } catch (x) { return false; } };

async function enviarA(env, s, msg) {
  const jwk = JSON.parse(env.VAPID_JWK);
  const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.url || APP + '?m=sig', tag: 'elevate' });
  try {
    const r = await fetch(s.endpoint, { method: 'POST', body: await cifrar(s, payload), headers: {
      Authorization: await vapid(jwk, s.endpoint, env.VAPID_SUB), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      TTL: '43200', Urgency: 'normal' } });
    return r.status;
  } catch (e) { return 0; }
}

/** Texto del aviso del sábado según cómo viene cada uno. Nunca reta. */
function mensaje(d) {
  if (!d.proxima) return { title: 'Sábado de cofre ☕', body: 'Vaciaste todas las misiones. El Laboratorio te espera con XP… bueno, sin XP, pero con 11.000 juegos.' };
  const frases = ['5 minutos y XP doble.', 'Una sola misión ya cuenta para la racha.', 'Café, una consulta y listo.'];
  return { title: 'Sábado de cofre ☕', body: 'Te espera «' + d.proxima + '». ' + frases[(d.hechas || 0) % frases.length] };
}

/** Aviso de entre semana (pausa de pucho): una pregunta del día que se responde con SQL en 5 minutos. Nunca reta. */
const PREGUNTAS = ['¿Cuál es la película más larga de la cartelera?', '¿Qué país ganó más años de vida desde 1955?', '¿En qué mes se estrenan más películas?', '¿Qué director tiene la mejor nota promedio?',
  '¿Cuántos juegos gratis hay en el cofre?', '¿Qué distribuidora recaudó más en el mundo?', '¿Qué año salieron más juegos en Steam?', '¿Dónde quedó Uruguay en la historia del mundo?',
  '¿Qué región del mundo vive más años?', '¿Cuál es la película más rentable de todas?', '¿Qué desarrollador tiene más juegos en Steam?', '¿Cuántos países tienen más de 100 millones de habitantes?'];
function mensajeSemana(d, cuando) {
  const dia = Math.floor(((cuando || new Date()).getTime() - 3 * 36e5) / 864e5), q = PREGUNTAS[((dia % PREGUNTAS.length) + PREGUNTAS.length) % PREGUNTAS.length];
  return { title: 'Pausa de pucho', body: q + ' Una consulta de SQL y listo.' + (d && d.proxima ? ' Te espera «' + d.proxima + '».' : '') };
}
/** Día de la semana en Buenos Aires (0 = domingo). */
const diaAR = (cuando) => new Date(cuando.getTime() - 3 * 36e5).getUTCDay();

const clave = async (endpoint) => 'sub:' + b64u(await crypto.subtle.digest('SHA-256', enc.encode(endpoint))).slice(0, 32);
const permitido = (o) => ORIGENES.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || '');
function json(o, st, req) {
  const h = { 'content-type': 'application/json' }, o2 = req && req.headers.get('origin');
  if (permitido(o2)) h['access-control-allow-origin'] = o2;
  return new Response(JSON.stringify(o), { status: st || 200, headers: h });
}

async function claves() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const j = await crypto.subtle.exportKey('jwk', k.privateKey);
  const jwk = JSON.stringify({ kty: 'EC', crv: 'P-256', d: j.d, x: j.x, y: j.y });
  return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Elevate · clave</title>' +
    '<style>body{font:16px system-ui;max-width:640px;margin:24px auto;padding:0 16px}textarea{width:100%;height:90px;font:13px monospace}</style>' +
    '<h1>🌱 Clave de Elevate</h1><p>Copiala en <b>Settings → Variables and Secrets → Add</b>, tipo <b>Secret</b>, nombre <b>VAPID_JWK</b>. ' +
    'No la mandes por chat ni la guardes en otro lado. Si recargás, sale otra: usá una sola.</p>' +
    '<h2>VAPID_JWK</h2><textarea readonly onclick="this.select()">' + jwk + '</textarea>',
  { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' } });
}

async function todas(env) {
  const out = []; let cursor;
  do {
    const l = await env.SUBS.list({ prefix: 'sub:', cursor });
    for (const k of l.keys) { const v = await env.SUBS.get(k.name, 'json'); if (v) out.push([k.name, v]); }
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
  return out;
}


/** Une dos estados de progreso (v2). Misma lógica que src/sync.js (un test las compara).
 *  Lo hecho se suma salvo lo «olvidado» (borrados[clave] = hora del olvido: mata lo hecho antes); XP = suma de lo hecho + secreto + repasos + base;
 *  puntos de restauración: los últimos 8 de todos los dispositivos. */
function unir(a, b) {
  a = a || {}; b = b || {};
  const hs = {}, bor = {}, lg = {};
  for (const x of [b, a]) {
    for (const [k, e] of Object.entries(x.hechas || {})) if (!hs[k] || (e.fecha || 0) >= (hs[k].fecha || 0)) hs[k] = e;
    for (const [k, t] of Object.entries(x.borrados || {})) bor[k] = Math.max(bor[k] || 0, t || 0);
    for (const [k, t] of Object.entries(x.logros || {})) if (!lg[k]) lg[k] = t;
  }
  for (const k of Object.keys(hs)) if (bor[k] && (hs[k].fecha || 0) <= bor[k]) delete hs[k];
  const sem = [...new Set([...(a.semanas || []), ...(b.semanas || [])])].sort();
  const vistos = new Set(), pl = [];
  for (const p of [...(a.puntos || []), ...(b.puntos || [])]) if (p && p.ts && !vistos.has(p.ts)) { vistos.add(p.ts); pl.push(p); }
  pl.sort((x, y) => y.ts - x.ts);
  const o = { v: 2, hechas: hs, borrados: bor, logros: lg, semanas: sem.slice(-520), puntos: pl.slice(0, 8),
    errores: Math.max(a.errores | 0, b.errores | 0), lab: Math.max(a.lab | 0, b.lab | 0), repasos: Math.max(a.repasos | 0, b.repasos | 0) };
  const calc = Object.values(hs).reduce((t, h) => t + ((h && h.xp) | 0), 0) + (lg.arqueo ? 50 : 0);
  if (a.v >= 2 || b.v >= 2) { o.xpBase = Math.max(a.v >= 2 ? a.xpBase | 0 : 0, b.v >= 2 ? b.xpBase | 0 : 0); o.xp = calc + 5 * o.repasos + o.xpBase; }
  else { o.xpBase = 0; o.xp = Math.max(calc, a.xp | 0, b.xp | 0); }
  return o;
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), listo = !!(env.VAPID_JWK && env.SUBS);
    if (req.method === 'OPTIONS') {
      const o = req.headers.get('origin');
      return new Response(null, { headers: permitido(o) ? { 'access-control-allow-origin': o, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST' } : {} });
    }
    if (req.method === 'GET' && u.pathname === '/') return json({ ok: true, elevate: 'push', configurado: listo, kv: !!env.SUBS, clave: !!env.VAPID_JWK }, 200, req);
    if (req.method === 'GET' && u.pathname === '/claves') return env.VAPID_JWK ? json({ ok: false, error: 'Ya hay clave cargada. Para cambiarla, borrá VAPID_JWK del Worker.' }, 409, req) : claves();
    if (req.method === 'GET' && u.pathname === '/publica') return env.VAPID_JWK ? json({ ok: true, publica: publicaDe(JSON.parse(env.VAPID_JWK)) }, 200, req) : json({ ok: false, error: 'Falta VAPID_JWK' }, 503, req);
    if (req.method !== 'POST') return json({ ok: false, error: 'ruta' }, 404, req);
    if (!listo) return json({ ok: false, error: 'Faltan la clave o el KV del Worker' }, 503, req);
    let b; try { b = await req.json(); } catch (e) { return json({ ok: false, error: 'json' }, 400, req); }
    if (u.pathname === '/sub') {
      const s = b && b.sub;
      if (!s || !okEndpoint(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth || String(s.keys.p256dh).length > 120 || String(s.keys.auth).length > 40) return json({ ok: false, error: 'suscripcion' }, 400, req);
      const k = await clave(s.endpoint), previa = await env.SUBS.get(k);
      if (!previa && (await env.SUBS.list({ prefix: 'sub:', limit: MAX_SUBS })).keys.length >= MAX_SUBS) return json({ ok: false, error: 'lleno' }, 429, req);
      const ant = previa ? JSON.parse(previa) : {};
      await env.SUBS.put(k, JSON.stringify({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, proxima: String(b.proxima || '').slice(0, 80), hechas: Math.max(0, Math.min(999, b.hechas | 0)), dias: b.dias === 'sem' ? 'sem' : 'sab', prueba: ant.prueba || 0 }));
      return json({ ok: true }, 200, req);
    }
    if (u.pathname === '/progreso') {   // sincroniza el progreso entre dispositivos con una clave personal
      const k = String(b && b.k || '');
      if (!/^[A-Za-z0-9]{16,64}$/.test(k)) return json({ ok: false, error: 'clave' }, 400, req);
      const id = 'prog:' + (await clave(k)).slice(4), previo = await env.SUBS.get(id, 'json');
      let m = previo || null;
      if (b.p) {
        if (JSON.stringify(b.p).length > 120000) return json({ ok: false, error: 'grande' }, 413, req);
        m = unir(b.p, previo);
        await env.SUBS.put(id, JSON.stringify(m));
      }
      return json({ ok: true, p: m }, 200, req);
    }
    if (u.pathname === '/baja') { if (b && b.endpoint) await env.SUBS.delete(await clave(String(b.endpoint))); return json({ ok: true }, 200, req); }
    if (u.pathname === '/prueba') {
      const k = await clave(String(b && b.endpoint || '')), d = await env.SUBS.get(k, 'json');
      if (!d) return json({ ok: false, error: 'no_suscripto' }, 404, req);
      if (Date.now() - (d.prueba || 0) < 60000) return json({ ok: false, error: 'espera' }, 429, req);
      d.prueba = Date.now(); await env.SUBS.put(k, JSON.stringify(d));
      const m = d.dias === 'sem' ? mensajeSemana(d) : mensaje(d), st = await enviarA(env, d, { title: '🔔 Prueba · ' + m.title, body: m.body });
      return json({ ok: st >= 200 && st < 300, status: st }, 200, req);
    }
    return json({ ok: false, error: 'ruta' }, 404, req);
  },

  /** Cron: sábados 10:00 (todos) y lunes a viernes 15:00 (solo quien lo eligió, dias = «sem»). Borra los que ya no existen (404/410). */
  async scheduled(ev, env, ctx) {
    if (!env.VAPID_JWK || !env.SUBS) return;
    const cuando = new Date(ev && ev.scheduledTime || Date.now()), dow = diaAR(cuando), semana = dow >= 1 && dow <= 5;
    if (dow === 0) return;
    for (const [k, d] of await todas(env)) {
      if (semana && d.dias !== 'sem') continue;
      const st = await enviarA(env, d, semana ? mensajeSemana(d, cuando) : mensaje(d));
      if (st === 404 || st === 410) await env.SUBS.delete(k);
    }
  }
};

export { cifrar, vapid, publicaDe, mensaje, mensajeSemana, unir };
