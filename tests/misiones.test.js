// Corre cada misión contra la base real: la solución pasa, una solución «de alumno» pasa, y errores típicos no pasan.
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = (...p) => path.join(__dirname, '..', ...p);
const initSqlJs = require(R('vendor', 'sql-wasm.js'));
const Motor = require(R('src', 'motor.js'));
const ctx = {}; vm.runInNewContext(fs.readFileSync(R('src', 'misiones.js'), 'utf8') + ';this.M=MISIONES;this.N=NIVELES', ctx);
const MISIONES = ctx.M;

// Lo que escribiría alguien siguiendo las pistas (distinto de `sol` a propósito).
const ALUMNO = {
  m01: 'SELECT * FROM juegos LIMIT 10', m02: 'select precio, nombre from juegos limit 10', m03: 'SELECT COUNT(*) AS total FROM juegos',
  m04: 'SELECT nombre, precio FROM juegos WHERE precio = 0', m05: "SELECT nombre FROM juegos WHERE desarrollador = 'Valve'",
  m06: 'SELECT nombre, precio FROM juegos WHERE precio < 1 AND precio > 0', m07: 'SELECT nombre FROM juegos WHERE linux = 1 AND anio = 2018',
  m08: "SELECT nombre FROM juegos WHERE nombre LIKE '%Zombie%'", m09: 'SELECT nombre, positivas FROM juegos ORDER BY positivas DESC LIMIT 10',
  m10: 'SELECT nombre, lanzamiento FROM juegos ORDER BY lanzamiento ASC LIMIT 3',
  m11: 'SELECT nombre, positivas FROM juegos WHERE precio = 0 ORDER BY positivas DESC LIMIT 10', m12: "SELECT nombre FROM juegos WHERE nombre LIKE '%pixel%'",
  m13: 'SELECT nombre, positivas + negativas AS total FROM juegos ORDER BY total DESC LIMIT 10',
  m14: 'SELECT nombre, positivas * 100.0 / (positivas + negativas) AS pct FROM juegos ORDER BY positivas DESC LIMIT 10',
  m15: 'SELECT nombre, precio, ROUND(positivas * 100.0 / (positivas + negativas), 1) AS pct FROM juegos WHERE precio < 5 AND positivas + negativas >= 1000 ORDER BY pct DESC LIMIT 10',
  m16: 'SELECT ROUND(AVG(precio), 2) FROM juegos', m17: 'SELECT anio, COUNT(*) FROM juegos GROUP BY anio ORDER BY anio',
  m18: 'SELECT desarrollador, COUNT(*) AS cantidad FROM juegos GROUP BY desarrollador ORDER BY cantidad DESC LIMIT 3',
  m19: 'SELECT anio, COUNT(*) AS juegos FROM juegos GROUP BY anio HAVING COUNT(*) > 1000 ORDER BY anio',
  m20: 'SELECT genero FROM generos WHERE appid = 620',
  m21: "SELECT j.nombre FROM juegos j JOIN generos g ON g.appid = j.appid WHERE g.genero = 'RPG' AND j.precio = 0",
  m22: 'SELECT genero, COUNT(*) AS juegos FROM generos GROUP BY genero ORDER BY juegos DESC',
  m23: 'SELECT g.genero, ROUND(AVG(j.positivas * 100.0 / (j.positivas + j.negativas)), 1) AS pct FROM generos g JOIN juegos j ON j.appid = g.appid GROUP BY g.genero HAVING COUNT(*) >= 100 ORDER BY pct DESC',
  m24: "SELECT CASE WHEN precio = 0 THEN 'gratis' WHEN precio < 10 THEN 'barato' ELSE 'caro' END AS tipo, COUNT(*) AS juegos FROM juegos GROUP BY tipo ORDER BY tipo",
  m25: 'SELECT COUNT(*) FROM juegos WHERE precio > (SELECT AVG(precio) FROM juegos)',
  m26: "SELECT j.nombre, j.precio FROM juegos j JOIN generos g ON g.appid = j.appid WHERE g.genero = 'RPG' AND j.precio < 15"
};
const MAL = {
  m02: 'SELECT nombre FROM juegos LIMIT 10', m04: 'SELECT nombre FROM juegos WHERE precio < 1', m08: "SELECT nombre FROM juegos WHERE nombre = 'zombie'",
  m09: 'SELECT nombre, positivas FROM juegos ORDER BY positivas LIMIT 10', m11: 'SELECT nombre, positivas FROM juegos ORDER BY positivas DESC LIMIT 10',
  m14: 'SELECT nombre, positivas * 100 / (positivas + negativas) AS pct FROM juegos ORDER BY positivas DESC LIMIT 10',
  m15: 'SELECT nombre, precio, ROUND(positivas * 100.0 / (positivas + negativas), 1) AS pct FROM juegos WHERE precio < 5 ORDER BY pct DESC LIMIT 10',
  m17: 'SELECT anio, COUNT(*) FROM juegos GROUP BY anio HAVING COUNT(*) > 10', m23: 'SELECT g.genero, ROUND(AVG(j.positivas * 100.0 / (j.positivas + j.negativas)), 1) AS pct FROM generos g JOIN juegos j ON j.appid = g.appid GROUP BY g.genero ORDER BY pct DESC'
};

(async () => {
  const SQL = await initSqlJs({ wasmBinary: fs.readFileSync(R('vendor', 'sql-wasm.wasm')) });
  const db = new SQL.Database(fs.readFileSync(R('data', 'botin.db')));
  const q = (s) => db.exec(s).slice(-1)[0] || null;
  let fallas = 0;
  const ok = (c, msg) => { if (!c) { fallas++; console.log('✗', msg); } };
  const ids = new Set();
  for (const m of MISIONES) {
    ok(!ids.has(m.id), 'id repetido ' + m.id); ids.add(m.id);
    ok(ALUMNO[m.id], 'falta solución de alumno para ' + m.id);
    const e = m.libre ? null : q(m.sol);
    if (!m.libre) { ok(e && e.values.length, m.id + ': la solución no devuelve filas'); ok(Motor.corregir(m, q(m.sol), e).ok, m.id + ': la solución no se aprueba a sí misma'); }
    const a = Motor.corregir(m, q(ALUMNO[m.id]), e); ok(a.ok, m.id + ': alumno rechazado: ' + a.msg);
    if (MAL[m.id]) { const b = Motor.corregir(m, q(MAL[m.id]), e); ok(!b.ok, m.id + ': aprobó una respuesta mal'); console.log('  ' + m.id + ' mal →', b.msg); }
    // la consulta base con ___ debe fallar con un error entendible (o estar ya completa)
    // (la app no deja ejecutar mientras quede un ___; igual, si SQLite falla, el error tiene que estar traducido)
    if (/___/.test(m.base)) { try { q(m.base); } catch (err) { ok(!/^SQLite dice/.test(Motor.errorAmable(err.message)), m.id + ': error sin traducir: ' + err.message); } }
    // el enunciado y «lo que necesitás saber» no pueden regalar la respuesta (4 palabras seguidas de la solución)
    { const tx = (m.aprende + ' ' + m.historia).replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').toLowerCase(), tk = (m.sol || '').toLowerCase().split(/\s+/);
      for (let i = 0; i + 3 < tk.length; i++) { const w = tk.slice(i, i + 4).join(' '); if (tx.includes(w)) { ok(false, m.id + ': el enunciado regala la respuesta: «' + w + '»'); break; } } }
    // la lección: el ejemplo corre y devuelve algo
    if (m.ejemplo) { try { ok(q(m.ejemplo.sql) && (!m.ejemplo.antes || q(m.ejemplo.antes)), m.id + ': el ejemplo de la lección no devuelve filas'); } catch (err) { ok(false, m.id + ': el ejemplo de la lección falla: ' + err.message); } }
    // la consulta base nunca debe venir ya aprobada
    try { ok(!Motor.corregir(m, q(m.base), e).ok || m.libre, m.id + ': la base ya viene resuelta'); } catch (err) {}
    // pista final = respuesta (cuando la pista tiene la consulta completa)
    const pf = m.pistas[m.pistas.length - 1];
    if (/^SELECT /.test(pf) && !/\(___\)/.test(m.base)) ok(Motor.corregir(m, q(pf), e).ok, m.id + ': la última pista no resuelve');
  }
  ok(Motor.corregir({}, q('SELECT 1 WHERE 0'), { columns: ['x'], values: [[1]] }).ok === false, 'vacío no pasa');
  // racha semanal
  const d = new Date(2026, 10, 28); // sábado 28/11/2026
  ok(Motor.racha([Motor.semana(d), Motor.semana(new Date(2026, 10, 21)), Motor.semana(new Date(2026, 10, 14))], d) === 3, 'racha 3');
  ok(Motor.racha([Motor.semana(new Date(2026, 10, 21))], d) === 1, 'semana actual sin misión no corta');
  ok(Motor.racha([Motor.semana(new Date(2026, 10, 7))], d) === 0, 'racha cortada');
  ok(Motor.semana(new Date(2026, 11, 31)) === '2026-W53', 'semana ISO fin de año: ' + Motor.semana(new Date(2026, 11, 31)));
  ok(Motor.nivelDe(0) === 1 && Motor.nivelDe(25) === 2 && Motor.nivelDe(100) === 3, 'niveles');
  const total = MISIONES.reduce((s, m) => s + Motor.xpMision(m), 0);
  console.log(MISIONES.length + ' misiones · ' + total + ' XP sin sábados → nivel ' + Motor.nivelDe(total) + ' · con sábados ' + Motor.nivelDe(total * 2));
  console.log(fallas ? fallas + ' fallas' : 'todo OK'); process.exit(fallas ? 1 : 0);
})();
