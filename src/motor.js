/* Elevate · rama SQL · motor puro (sin DOM): corrección de misiones, XP, niveles, rachas y logros. Se prueba con node (tests/). */
var Motor = (function () {
  function igual(a, b) {
    if (a === null || b === null) return a === b;
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 0.051 + Math.abs(b) * 1e-9;
    return String(a) === String(b);
  }
  function col(r, j) { return r.values.map(function (f) { return f[j]; }); }
  function ordenar(xs) { return xs.slice().sort(function (a, b) { var x = a === null ? '' : typeof a === 'number' ? a.toFixed(1) : String(a), y = b === null ? '' : typeof b === 'number' ? b.toFixed(1) : String(b); return x < y ? -1 : x > y ? 1 : 0; }); }
  function mismas(xs, ys) { if (xs.length !== ys.length) return false; for (var i = 0; i < xs.length; i++) if (!igual(xs[i], ys[i])) return false; return true; }

  /** Compara el resultado del usuario `u` con el esperado `e` ({columns, values}). Devuelve {ok, msg}. */
  function corregir(m, u, e) {
    if (m.libre) return u && u.values.length ? { ok: true } : { ok: false, msg: 'Tu consulta no devolvió filas. Aflojá algún filtro y probá de nuevo.' };
    if (!u) return { ok: false, msg: 'La consulta no devolvió ninguna fila. La misión espera ' + e.values.length + '.' };
    if (u.values.length !== e.values.length) return { ok: false, msg: 'Devolviste ' + n(u.values.length) + (u.values.length === 1 ? ' fila' : ' filas') + ' y la misión espera ' + n(e.values.length) + '. ' + (u.values.length > e.values.length ? '¿Falta un filtro o un LIMIT?' : '¿Algún filtro quedó demasiado estricto?') };
    var usadas = {}, faltan = [], desorden = false;
    for (var j = 0; j < e.columns.length; j++) {
      var ej = col(e, j), ejs = ordenar(ej), hall = -1;
      for (var k = 0; k < u.columns.length && hall < 0; k++) {
        if (usadas[k]) continue;
        if (mismas(ordenar(col(u, k)), ejs)) hall = k;
      }
      if (hall < 0) { faltan.push(e.columns[j]); continue; }
      usadas[hall] = true;
      var clave = m.clave === undefined ? true : m.clave === j;
      if (m.orden && clave && !mismas(col(u, hall), ej)) desorden = true;
    }
    if (faltan.length) return { ok: false, msg: 'Las filas son ' + n(e.values.length) + ', bien. Pero no encuentro ' + (faltan.length === 1 ? 'la columna' : 'las columnas') + ' con ' + faltan.map(function (c) { return '«' + c + '»'; }).join(', ') + ', o sus valores no coinciden.' };
    if (desorden) return { ok: false, msg: 'Están los datos correctos, pero en otro orden. Revisá el ORDER BY (¿DESC?).' };
    return { ok: true };
  }
  function n(x) { return Number(x).toLocaleString('es-AR'); }

  /** Traduce los errores de SQLite a algo humano. */
  function errorAmable(msg) {
    var s = String(msg || ''), m, x;
    if ((m = s.match(/no such column: (.+)/))) return 'No existe la columna «' + m[1] + '». Mirá la lista de columnas (o si es texto, ponelo entre comillas simples).';
    if ((m = s.match(/no such table: (.+)/))) return 'No existe la tabla «' + m[1] + '». Las tablas son juegos, generos y etiquetas.';
    if ((m = s.match(/near "(.+?)": syntax error/))) return 'Algo no cierra cerca de «' + m[1] + '». ¿Falta una coma, una comilla o sobra una palabra? (Si quedó un ___ , reemplazalo.)';
    if (/incomplete input/.test(s)) return 'La consulta quedó cortada: ¿falta cerrar un paréntesis o una comilla?';
    if (/misuse of aggregate/.test(s)) return 'Usaste COUNT/AVG donde no va. Para filtrar por un conteo, usá HAVING después del GROUP BY.';
    if (/ambiguous column name: (.+)/.test(s)) return 'La columna está en las dos tablas: aclarala con el apodo, por ejemplo j.appid o g.appid.';
    if ((x = s.match(/no such function: (.+)/))) return 'No existe la función «' + x[1] + '». Revisá cómo se escribe (por ejemplo LENGTH, SUBSTR, COALESCE).';
    return 'SQLite dice: ' + s;
  }

  /* ── Progreso ── */
  function nivelDe(xp) { return Math.floor(Math.sqrt(xp / 25)) + 1; }
  function xpParaNivel(nv) { return 25 * (nv - 1) * (nv - 1); }
  var TITULOS = ['Novato del cofre', 'Buscador', 'Cazador de ofertas', 'Curador', 'Analista', 'Arquitecto de consultas', 'Oráculo del cofre', 'Leyenda'];
  function titulo(nv) { return TITULOS[Math.min(nv, TITULOS.length) - 1]; }
  function xpMision(m) { return (10 + 5 * ((m.dif || m.nivel) - 1)) * (m.jefe ? 2 : 1); }

  /** Semana ISO como «2026-W48». */
  function semana(d) {
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dia = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dia);
    var ini = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - ini) / 864e5 + 1) / 7)).padStart(2, '0');
  }
  /** Semanas seguidas con al menos una misión. La semana actual sin misión todavía no corta la racha. */
  function racha(semanas, hoy) {
    var set = {}; (semanas || []).forEach(function (s) { set[s] = 1; });
    var d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()), r = 0;
    if (!set[semana(d)]) d.setDate(d.getDate() - 7);
    while (set[semana(d)]) { r++; d.setDate(d.getDate() - 7); }
    return r;
  }

  var LOGROS = [
    { id: 'primero', ico: 'key', nombre: 'Primer botín', desc: 'Completaste tu primera misión.' },
    { id: 'sabado', ico: 'cup', nombre: 'Sábado de cofre', desc: 'Una misión un sábado a la mañana.' },
    { id: 'limpio', ico: 'target', nombre: 'Sin ayuda', desc: '5 misiones sin pistas ni solución.' },
    { id: 'tropiezos', ico: 'bricks', nombre: 'Errar es parte', desc: '10 errores de SQL. Así se aprende.' },
    { id: 'jefe1', ico: 'gem', nombre: 'Cazador de joyas', desc: 'Venciste al jefe de las £5.' },
    { id: 'joins', ico: 'compass', nombre: 'Cartógrafo', desc: 'Terminaste «Unir mapas».' },
    { id: 'racha3', ico: 'flame', nombre: 'Tres semanas', desc: 'Racha de 3 semanas.' },
    { id: 'lab', ico: 'flask', nombre: 'Curioso', desc: '25 consultas en el Laboratorio.' },
    { id: 'nivel5', ico: 'star', nombre: 'Analista', desc: 'Llegaste al nivel 5.' },
    { id: 'todo', ico: 'crown', nombre: 'Dueño del cofre', desc: 'Todas las misiones.' },
    { id: 'repaso', ico: 'flame', nombre: 'Memoria de elefante', desc: '5 repasos del día hechos.' },
    { id: 'ventanas', ico: 'compass', nombre: 'Mirar por la ventana', desc: 'Terminaste el nivel de funciones ventana.' },
    { id: 'raiz', ico: 'compass', nombre: 'Primera raíz', desc: 'Completaste un nodo del árbol.' },
    { id: 'bosque', ico: 'crown', nombre: 'Bosque', desc: '6 nodos del árbol completos.' },
    { id: 'flujo1', ico: 'target', nombre: 'Primer flujo', desc: 'Tu primera misión de n8n.' },
    { id: 'automata', ico: 'gem', nombre: 'Automatizador', desc: 'Terminaste la rama de n8n.' },
    { id: 'arqueo', ico: 'urn', nombre: '???', desc: 'Secreto.', oculto: true }
  ];
  /** Logros nuevos según el estado. `ahora` es la fecha local. */
  function logrosNuevos(st, misiones, ahora, nodos) {
    var h = st.hechas || {}, ids = Object.keys(h).filter(function (k) { return k.indexOf('n:') !== 0; }), ya = st.logros || {}, out = [];
    function chk(id, c) { if (!ya[id] && c) out.push(id); }
    chk('primero', ids.length >= 1);
    chk('sabado', ids.some(function (i) { var d = new Date(h[i].fecha); return d.getDay() === 6 && d.getHours() < 13; }));
    chk('limpio', ids.filter(function (i) { return !h[i].pistas && !h[i].sol; }).length >= 5);
    chk('tropiezos', (st.errores || 0) >= 10);
    chk('jefe1', !!h.m15);
    chk('joins', misiones.filter(function (m) { return m.nivel === 6; }).every(function (m) { return h[m.id]; }));
    chk('racha3', racha(st.semanas, ahora) >= 3);
    chk('lab', (st.lab || 0) >= 25);
    chk('nivel5', nivelDe(st.xp || 0) >= 5);
    chk('repaso', (st.repasos || 0) >= 5);
    chk('ventanas', misiones.filter(function (x) { return x.nivel === 12; }).every(function (x) { return h[x.id]; }));
    chk('raiz', (nodos || 0) >= 1);
    chk('bosque', (nodos || 0) >= 6);
    var fl = ids.filter(function (i) { return /^f\d+$/.test(i); }).length;
    chk('flujo1', fl >= 1);
    chk('automata', typeof FLUJOS !== 'undefined' && fl >= FLUJOS.length);
    chk('todo', misiones.every(function (m) { return h[m.id]; }));
    return out;
  }

  return { corregir: corregir, errorAmable: errorAmable, nivelDe: nivelDe, xpParaNivel: xpParaNivel, titulo: titulo, xpMision: xpMision, semana: semana, racha: racha, LOGROS: LOGROS, logrosNuevos: logrosNuevos };
})();
if (typeof module !== 'undefined') module.exports = Motor;
