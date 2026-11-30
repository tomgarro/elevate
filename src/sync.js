/* Unión de progreso entre dispositivos (v2). Lógica pura: la misma está copiada en push-worker/elevate-push.mjs (unir) y un test las compara.
   - Lo hecho se suma entre dispositivos, salvo lo «olvidado»: cada olvido deja una marca con su hora (borrados[clave]) y mata
     las entradas hechas ANTES de esa hora; si lo volvés a hacer (o lo restaurás), la entrada nueva gana.
   - XP = suma de lo hecho + 50 del secreto + 5 por repaso + xpBase (XP heredado de versiones viejas). Así olvidar resta XP de verdad.
   - Puntos de restauración: copias de lo hecho antes de cada olvido (los últimos 8, de todos los dispositivos). */
var Sync = (function () {
  function max2(a, b) { return Math.max(a | 0, b | 0); }
  function suma(h) { return Object.keys(h).reduce(function (t, k) { return t + ((h[k] && h[k].xp) | 0); }, 0); }
  function unir(a, b) {
    a = a || {}; b = b || {};
    var hs = {}, bor = {}, lg = {}, i;
    [b, a].forEach(function (x) {
      Object.keys(x.hechas || {}).forEach(function (k) { var e = x.hechas[k]; if (!hs[k] || (e.fecha || 0) >= (hs[k].fecha || 0)) hs[k] = e; });
      Object.keys(x.borrados || {}).forEach(function (k) { bor[k] = Math.max(bor[k] || 0, x.borrados[k] || 0); });
      Object.keys(x.logros || {}).forEach(function (k) { if (!lg[k]) lg[k] = x.logros[k]; });
    });
    Object.keys(hs).forEach(function (k) { if (bor[k] && (hs[k].fecha || 0) <= bor[k]) delete hs[k]; });
    var sem = (a.semanas || []).slice(); (b.semanas || []).forEach(function (s) { if (sem.indexOf(s) < 0) sem.push(s); }); sem.sort();
    var pts = {}, pl = []; (a.puntos || []).concat(b.puntos || []).forEach(function (p) { if (p && p.ts && !pts[p.ts]) { pts[p.ts] = 1; pl.push(p); } });
    pl.sort(function (x, y) { return y.ts - x.ts; });
    var o = { v: 2, hechas: hs, borrados: bor, logros: lg, semanas: sem.slice(-520), puntos: pl.slice(0, 8), errores: max2(a.errores, b.errores), lab: max2(a.lab, b.lab), repasos: max2(a.repasos, b.repasos) };
    var nuevo = (a.v >= 2) || (b.v >= 2), calc = suma(hs) + (lg.arqueo ? 50 : 0);
    if (nuevo) { o.xpBase = Math.max(a.v >= 2 ? a.xpBase | 0 : 0, b.v >= 2 ? b.xpBase | 0 : 0); o.xp = calc + 5 * o.repasos + o.xpBase; }
    else { o.xpBase = 0; o.xp = Math.max(calc, a.xp | 0, b.xp | 0); }
    return o;
  }
  /** Estado para mandar/unir a partir del estado local `st`. */
  function estado(st) {
    return { v: 2, xp: st.xp, hechas: st.hechas, borrados: st.borrados || {}, logros: st.logros, semanas: st.semanas, puntos: st.puntos || [], errores: st.errores || 0, lab: st.lab || 0, repasos: st.repasos || 0, xpBase: st.xpBase | 0 };
  }
  /** Primera vez en v2: el XP de más que no sale de las misiones queda como base para no perderlo. */
  function migrar(st) {
    if (st.xpBase !== undefined) return;
    var calc = suma(st.hechas) + (st.logros.arqueo ? 50 : 0) + 5 * (st.repasos | 0);
    st.xpBase = Math.max(0, (st.xp | 0) - calc);
  }
  function aplicar(st, m) {
    st.hechas = m.hechas; st.borrados = m.borrados; st.logros = m.logros; st.semanas = m.semanas; st.puntos = m.puntos;
    st.errores = m.errores; st.lab = m.lab; st.repasos = m.repasos; st.xpBase = m.xpBase; st.xp = m.xp;
  }
  return { unir: unir, estado: estado, migrar: migrar, aplicar: aplicar, suma: suma };
})();
if (typeof module !== 'undefined') module.exports = Sync;
