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
  m26: "SELECT j.nombre, j.precio FROM juegos j JOIN generos g ON g.appid = j.appid WHERE g.genero = 'RPG' AND j.precio < 15",
  m27: 'SELECT DISTINCT genero FROM generos ORDER BY genero ASC', m28: 'SELECT COUNT(DISTINCT desarrollador) AS creadores FROM juegos',
  m29: "SELECT editor, COUNT(*) AS n FROM juegos WHERE editor IN ('Capcom', 'SEGA', 'Ubisoft') GROUP BY editor ORDER BY editor",
  m30: 'SELECT nombre, precio FROM juegos WHERE precio >= 5 AND precio <= 6 ORDER BY positivas DESC LIMIT 8',
  m31: 'SELECT COUNT(*) AS sin_dato FROM juegos WHERE horas_promedio IS NULL', m32: 'SELECT ROUND(SUM(horas_promedio) / COUNT(*), 1) FROM juegos',
  m33: "SELECT nombre, horas_promedio FROM juegos WHERE (editor = 'Ubisoft' OR editor = 'SEGA') AND anio >= 2015 AND anio <= 2018 AND horas_promedio IS NOT NULL ORDER BY horas_promedio DESC LIMIT 5",
  m34: 'SELECT nombre, LENGTH(nombre) AS letras FROM juegos ORDER BY letras DESC LIMIT 5',
  m35: "SELECT nombre || ' (' || anio || ')' AS ficha FROM juegos ORDER BY appid ASC LIMIT 5",
  m36: 'SELECT SUBSTR(lanzamiento, 6, 2) AS m, COUNT(*) AS n FROM juegos GROUP BY m ORDER BY n DESC LIMIT 3',
  m37: 'SELECT UPPER(SUBSTR(nombre, 1, 1)) AS inicial, COUNT(*) AS n FROM juegos GROUP BY inicial ORDER BY n DESC LIMIT 5',
  m38: "SELECT anio, COUNT(*) AS n FROM juegos WHERE SUBSTR(lanzamiento, 6, 2) = '12' GROUP BY anio HAVING n >= 10 ORDER BY anio",
  m39: "SELECT j.nombre FROM juegos j JOIN etiquetas e ON j.appid = e.appid WHERE e.etiqueta = 'Zombies' ORDER BY j.positivas DESC LIMIT 5",
  m40: "SELECT COUNT(DISTINCT j.appid) AS n FROM juegos j JOIN generos g ON g.appid = j.appid JOIN etiquetas e ON e.appid = j.appid WHERE e.etiqueta = 'Indie' AND g.genero = 'RPG'",
  m41: "SELECT COUNT(*) FROM juegos WHERE appid NOT IN (SELECT appid FROM etiquetas WHERE etiqueta = 'Indie')",
  m42: 'SELECT e.etiqueta, COUNT(*) AS n FROM juegos j JOIN etiquetas e ON e.appid = j.appid WHERE j.precio = 0 GROUP BY e.etiqueta HAVING n >= 50 ORDER BY n DESC LIMIT 5',
  m43: 'SELECT ROUND(AVG(c), 1) FROM (SELECT anio, COUNT(*) AS c FROM juegos GROUP BY anio)',
  m44: 'WITH t AS (SELECT anio, COUNT(*) AS n FROM juegos GROUP BY anio) SELECT anio, n FROM t WHERE n > (SELECT AVG(n) FROM t) ORDER BY anio',
  m45: 'SELECT genero, ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM generos), 1) AS pct FROM generos GROUP BY genero ORDER BY COUNT(*) DESC LIMIT 5',
  m46: 'SELECT desarrollador, ROUND(AVG(positivas * 100.0 / (positivas + negativas)), 1) AS pct FROM juegos GROUP BY desarrollador HAVING COUNT(*) >= 10 AND AVG(positivas * 100.0 / (positivas + negativas)) > (SELECT AVG(positivas * 100.0 / (positivas + negativas)) FROM juegos) ORDER BY pct DESC LIMIT 5',
  m47: 'SELECT anio, nombre, positivas FROM (SELECT anio, nombre, positivas, ROW_NUMBER() OVER (PARTITION BY anio ORDER BY positivas DESC) AS rn FROM juegos WHERE anio BETWEEN 2014 AND 2018) WHERE rn = 1 ORDER BY anio',
  m48: 'SELECT anio, COUNT(*) AS n, SUM(COUNT(*)) OVER (ORDER BY anio ROWS UNBOUNDED PRECEDING) AS acum FROM juegos WHERE anio >= 2015 GROUP BY anio ORDER BY anio',
  m49: 'SELECT anio, COUNT(*) AS n, COUNT(*) - LAG(COUNT(*), 1) OVER (ORDER BY anio) AS dif FROM juegos WHERE anio BETWEEN 2012 AND 2018 GROUP BY anio ORDER BY anio',
  m50: 'SELECT anio, nombre, ROW_NUMBER() OVER (PARTITION BY anio ORDER BY positivas DESC) AS puesto FROM juegos LIMIT 20',
  m51: 'SELECT * FROM peliculas LIMIT 10',
  m52: "SELECT titulo, anio FROM peliculas WHERE genero = 'Horror' AND anio < 1990",
  m53: 'SELECT titulo, imdb FROM peliculas WHERE votos_imdb > 99999 ORDER BY imdb DESC LIMIT 3',
  m54: 'SELECT titulo, duracion_min FROM peliculas WHERE duracion_min >= 181 ORDER BY duracion_min DESC',
  m55: "SELECT titulo, anio FROM peliculas WHERE titulo LIKE 'star wars%'",
  m56: 'SELECT genero, COUNT(*) FROM peliculas WHERE genero IS NOT NULL GROUP BY genero ORDER BY COUNT(*) DESC LIMIT 5',
  m57: 'SELECT titulo, recaudacion_mundial - presupuesto AS g FROM peliculas ORDER BY g DESC LIMIT 10',
  m58: 'SELECT genero, ROUND(AVG(imdb), 2) FROM peliculas WHERE genero IS NOT NULL GROUP BY genero HAVING COUNT(*) > 99 ORDER BY 2 DESC',
  m59: 'SELECT distribuidora, SUM(recaudacion_mundial) AS t FROM peliculas WHERE distribuidora IS NOT NULL GROUP BY distribuidora ORDER BY t DESC LIMIT 5',
  m60: "SELECT CASE WHEN imdb >= 8 THEN 'joya' WHEN imdb >= 6.5 THEN 'buena' ELSE 'floja' END AS c, COUNT(*) AS n FROM peliculas WHERE imdb IS NOT NULL GROUP BY c ORDER BY c",
  m61: 'SELECT director, ROUND(AVG(imdb), 2) AS n FROM peliculas WHERE director IS NOT NULL GROUP BY director HAVING COUNT(*) >= 5 ORDER BY n DESC LIMIT 5',
  m62: 'SELECT COUNT(*) - COUNT(duracion_min) FROM peliculas',
  m63: 'SELECT SUBSTR(estreno, 6, 2) AS m, COUNT(*) AS n FROM peliculas GROUP BY m ORDER BY m',
  m64: 'SELECT (anio / 10) * 10 AS d, COUNT(*) AS n FROM peliculas WHERE anio <= 2019 GROUP BY d ORDER BY d',
  m65: 'SELECT anio, titulo, imdb FROM (SELECT anio, titulo, imdb, ROW_NUMBER() OVER (PARTITION BY anio ORDER BY imdb DESC, votos_imdb DESC) AS r FROM peliculas WHERE anio BETWEEN 2005 AND 2009 AND imdb IS NOT NULL) WHERE r = 1 ORDER BY anio',
  m66: 'SELECT titulo, imdb FROM peliculas WHERE director = \'Christopher Nolan\'',
  m67: 'SELECT * FROM paises LIMIT 10',
  m68: 'SELECT pais, ingreso FROM paises ORDER BY ingreso DESC LIMIT 5',
  m69: "SELECT anio, poblacion, esperanza_vida FROM historia WHERE pais = 'Argentina' ORDER BY anio ASC",
  m70: 'SELECT region, COUNT(*) FROM paises GROUP BY region ORDER BY COUNT(*) DESC',
  m71: 'SELECT region, ROUND(AVG(esperanza_vida), 1) AS v FROM paises GROUP BY region ORDER BY v DESC',
  m72: 'SELECT pais, poblacion FROM paises WHERE poblacion >= 100000001 ORDER BY poblacion DESC',
  m73: "SELECT historia.pais FROM historia JOIN paises ON historia.pais = paises.pais WHERE anio = 1955 AND region = 'south_asia'",
  m74: 'SELECT a.pais, ROUND(b.esperanza_vida - a.esperanza_vida, 1) AS g FROM historia a JOIN historia b ON b.pais = a.pais WHERE a.anio = 1955 AND b.anio = 2005 ORDER BY g DESC LIMIT 5',
  m75: "SELECT p.pais FROM paises p LEFT JOIN historia h ON p.pais = h.pais WHERE p.region = 'america' AND h.anio IS NULL",
  m76: 'SELECT pais, region, ingreso FROM (SELECT pais, region, ingreso, ROW_NUMBER() OVER (PARTITION BY region ORDER BY ingreso DESC) AS n FROM paises) WHERE n = 1',
  m77: 'SELECT p.region, ROUND(AVG(b.esperanza_vida - a.esperanza_vida), 1) AS g FROM historia a JOIN historia b ON b.pais = a.pais JOIN paises p ON a.pais = p.pais WHERE a.anio = 1955 AND b.anio = 2005 GROUP BY p.region ORDER BY g DESC'
};
const MAL = {
  m02: 'SELECT nombre FROM juegos LIMIT 10', m04: 'SELECT nombre FROM juegos WHERE precio < 1', m08: "SELECT nombre FROM juegos WHERE nombre = 'zombie'",
  m09: 'SELECT nombre, positivas FROM juegos ORDER BY positivas LIMIT 10', m11: 'SELECT nombre, positivas FROM juegos ORDER BY positivas DESC LIMIT 10',
  m14: 'SELECT nombre, positivas * 100 / (positivas + negativas) AS pct FROM juegos ORDER BY positivas DESC LIMIT 10',
  m15: 'SELECT nombre, precio, ROUND(positivas * 100.0 / (positivas + negativas), 1) AS pct FROM juegos WHERE precio < 5 ORDER BY pct DESC LIMIT 10',
  m27: 'SELECT genero FROM generos ORDER BY genero', m31: 'SELECT COUNT(*) FROM juegos WHERE horas_promedio = NULL', m32: 'SELECT ROUND(AVG(horas_promedio), 1) FROM juegos',
  m36: 'SELECT SUBSTR(lanzamiento, 1, 4) AS mes, COUNT(*) AS juegos FROM juegos GROUP BY mes ORDER BY juegos DESC LIMIT 3',
  m41: "SELECT COUNT(*) FROM juegos j JOIN etiquetas e ON e.appid = j.appid WHERE e.etiqueta <> 'Indie'",
  m43: 'SELECT ROUND(AVG(n), 1) FROM (SELECT COUNT(*) AS n FROM juegos GROUP BY editor)',
  m47: 'SELECT anio, nombre, positivas FROM juegos WHERE anio BETWEEN 2014 AND 2018 ORDER BY positivas DESC LIMIT 5',
  m53: 'SELECT titulo, imdb FROM peliculas WHERE votos_imdb >= 100000 ORDER BY imdb LIMIT 3',
  m56: 'SELECT genero, COUNT(*) AS n FROM peliculas GROUP BY genero ORDER BY n DESC LIMIT 5',
  m58: 'SELECT genero, ROUND(AVG(imdb), 2) AS nota FROM peliculas GROUP BY genero HAVING COUNT(*) >= 100 ORDER BY nota DESC',
  m62: 'SELECT COUNT(*) FROM peliculas WHERE duracion_min = NULL',
  m64: 'SELECT anio / 10 AS decada, COUNT(*) AS peliculas FROM peliculas WHERE anio < 2020 GROUP BY decada ORDER BY decada',
  m65: 'SELECT anio, titulo, imdb FROM peliculas WHERE anio BETWEEN 2005 AND 2009 ORDER BY imdb DESC LIMIT 5',
  m75: "SELECT p.pais FROM paises p JOIN historia h ON h.pais = p.pais WHERE p.region = 'america'",
  m77: 'SELECT p.region, ROUND(AVG(a.esperanza_vida), 1) AS ganancia FROM historia a JOIN paises p ON p.pais = a.pais GROUP BY p.region ORDER BY ganancia DESC',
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

/* ── Árbol de habilidades ── */
{
  const { RAMAS, Arbol } = require(R('src', 'arbol.js'));
  const ids = new Set(Arbol.nodos().map(n => n.id)); let ok = true;
  Arbol.nodos().forEach(n => {
    n.req.forEach(r => { if (!ids.has(r)) { ok = false; console.log('req inexistente', n.id, r); } });
    if (!n.cursos.length || n.cursos.some(c => !/^https:\/\//.test(c.url))) { ok = false; console.log('cursos mal', n.id); }
    if (n.modo === 'guia' && !(n.xp > 0)) { ok = false; console.log('sin xp', n.id); }
    if (n.modo === 'jugable' && !n.niveles.every(v => ctx.N.some(x => x.n === v))) { ok = false; console.log('nivel inexistente', n.id); }
  });
  if (ids.size !== Arbol.nodos().length) { ok = false; console.log('ids repetidos'); }
  // niveles jugables cubren 1-12 una sola vez
  const cub = [].concat(...Arbol.nodos().filter(n => n.modo === 'jugable').map(n => n.niveles)).sort((a, b) => a - b).join();
  if (cub !== '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17') { ok = false; console.log('niveles sql mal cubiertos', cub); }
  // estados
  const st = { hechas: {} };
  const e = id => Arbol.estado(Arbol.porId(id), st, ctx.M);
  if (e('sql-base') !== 'abierto' || e('sql-resumir') !== 'bloqueado' || e('bq-base') !== 'bloqueado' || e('py-base') !== 'abierto') { ok = false; console.log('estados iniciales'); }
  ctx.M.filter(m => m.nivel <= 5).forEach(m => st.hechas[m.id] = { xp: 1 });
  if (e('sql-base') !== 'hecho' || e('sql-resumir') !== 'hecho' || e('sql-unir') !== 'abierto' || e('bq-base') !== 'abierto') { ok = false; console.log('estados tras niveles 1-5'); }
  st.hechas['n:py-base'] = { xp: 60 };
  if (e('py-base') !== 'hecho' || e('api-base') !== 'abierto' || e('ia-api') !== 'bloqueado') { ok = false; console.log('estados guía'); }
  if (Motor.logrosNuevos({ hechas: {}, logros: {}, semanas: [] }, ctx.M, new Date(), 1).indexOf('raiz') < 0) { ok = false; console.log('logro raiz'); }
  if (Motor.logrosNuevos({ hechas: { 'n:py-base': { xp: 60, fecha: 1 } }, logros: {}, semanas: [] }, ctx.M, new Date(), 0).indexOf('primero') >= 0) { ok = false; console.log('nodo cuenta como misión'); }
  console.log(ok ? 'árbol OK (' + ids.size + ' nodos)' : 'ÁRBOL FALLA'); if (!ok) process.exitCode = 1;
}
