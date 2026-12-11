// Rama n8n: cada misión se resuelve con su solución, errores típicos no pasan, los ejemplos corren y el enunciado no regala la respuesta.
const path = require('path');
const { FL, FLUJOS, NIVELES_F } = require(path.join(__dirname, '..', 'src', 'flujos.js'));
let f = 0; const ok = (c, m) => { if (!c) { f++; console.log('✗', m); } else console.log('✓', m); };
const MAL = { f03: ['mail'], f04: ['email', 'Nombre', 'mensaje'], f06: ['nombre'], f08: ['mensaje', 'mensaje'], f10: ['respuesta', 'queja'], f11: ['email', 'nombre'] };
const ALUMNO = { f03: ['$json.email'], f04: ['{{ $json.email }}', 'nombre', ' mensaje '] };
FLUJOS.forEach((m) => {
  ok(m.dif && NIVELES_F.some((n) => n.n === m.nivel), m.id + ': nivel y dificultad');
  if (m.ejemplo) { const r = FL.correr(m.ejemplo.flujo); ok(r.items.length > 0 && r.avisos.length === 0, m.id + ': el ejemplo corre (' + r.items.length + ' items)'); }
  if (m.tipo === 'elegir') { ok(m.opciones[m.ok] && m.porque.length === m.opciones.length, m.id + ': opciones'); }
  if (m.tipo === 'completar') {
    ok(FL.huecos(m.flujo) === m.sol.length, m.id + ': huecos = respuestas');
    ok(FL.corregir(m, m.sol).ok, m.id + ': la solución pasa');
    if (ALUMNO[m.id]) ok(FL.corregir(m, ALUMNO[m.id]).ok, m.id + ': la de alumno pasa');
    if (MAL[m.id]) { const c = FL.corregir(m, MAL[m.id]); ok(!c.ok && c.msg, m.id + ': error típico no pasa → ' + c.msg); }
    ok(!FL.corregir(m, m.sol.map(() => '')).ok, m.id + ': vacío no pasa');
    ok(!FL.corregir(m, m.sol.map(() => 'email)')).ok, m.id + ': expresión rota no pasa');
    const h = m.historia.replace(/<[^>]+>/g, ''); ok(!m.sol.some((s) => h.indexOf('$json.' + s) >= 0), m.id + ': el enunciado no regala la expresión');
  }
  if (m.tipo === 'ordenar') {
    ok(FL.corregirOrden(m, m.sol).ok, m.id + ': la solución pasa');
    ok(!FL.corregirOrden(m, m.sol.slice().reverse()).ok, m.id + ': al revés no pasa');
    ok(!FL.corregirOrden(m, m.sol.slice(0, -1)).ok, m.id + ': incompleto no pasa');
    ok(FL.corregirOrden(m, m.sol.slice(1).concat(m.sol[0])).bucle, m.id + ': disparador al final se detecta');
  }
});
const c = FL.corregir(FLUJOS.find((m) => m.id === 'f03'), ['Email']); ok(/mayúsculas/.test(c.msg), 'avisa de mayúsculas: ' + c.msg);
const e = FL.corregir(FLUJOS.find((m) => m.id === 'f06'), ['nombre']); ok(/Claude no recibió/.test(e.msg), 'Claude sin mensaje: ' + e.msg);
const o = FL.corregirOrden(FLUJOS.find((m) => m.id === 'f12'), ['form', 'c', 'f', 'd']); ok(/sobra/.test(o.msg), 'pieza que sobra: ' + o.msg);
console.log(f ? f + ' fallas' : 'todo OK'); process.exit(f ? 1 : 0);
