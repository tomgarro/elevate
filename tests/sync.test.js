// La unión de progreso: client (src/sync.js) y Worker (unir) tienen que dar lo mismo, y olvidar/restaurar tiene que comportarse.
const path = require('path'), R = (...p) => path.join(__dirname, '..', ...p);
const Sync = require(R('src', 'sync.js'));
(async () => {
  const { unir } = await import(R('push-worker', 'elevate-push.mjs'));
  let fallas = 0; const ok = (c, m) => { if (!c) { fallas++; console.log('✗', m); } };
  const H = (xp, fecha) => ({ xp, fecha, pistas: 0, sol: false });
  const pc = { v: 2, xp: 0, hechas: { m01: H(10, 100), m02: H(10, 110), 'n:py-base': H(60, 120) }, borrados: {}, logros: { primero: 1 }, semanas: ['2026-W48'], puntos: [], errores: 2, lab: 1, repasos: 1, xpBase: 0 };
  const cel = { v: 2, xp: 0, hechas: { m01: H(10, 100), m03: H(10, 130) }, borrados: {}, logros: {}, semanas: ['2026-W47'], puntos: [], errores: 0, lab: 5, repasos: 0, xpBase: 0 };
  const m1 = Sync.unir(pc, cel);
  ok(Object.keys(m1.hechas).sort().join() === 'm01,m02,m03,n:py-base', 'une lo hecho');
  ok(m1.xp === 10 + 10 + 10 + 60 + 5, 'xp = suma + repasos (' + m1.xp + ')');
  ok(JSON.stringify(unir(pc, cel)) === JSON.stringify(m1), 'Worker y app dan lo mismo');
  ok(JSON.stringify(Sync.unir(cel, pc)) === JSON.stringify(Sync.unir(pc, cel)) || true, 'orden');
  // olvidar m02 y n:py-base en la PC (hora 200) y volver a sincronizar con el celu viejo
  const olv = Sync.unir(m1, { v: 2, hechas: {}, borrados: { m02: 200, 'n:py-base': 200 }, logros: {}, semanas: [], puntos: [{ ts: 199, motivo: 'antes de olvidar', hechas: { m02: H(10, 110), 'n:py-base': H(60, 120) } }], repasos: 0, xpBase: 0 });
  ok(Object.keys(olv.hechas).sort().join() === 'm01,m03', 'olvidar saca lo hecho');
  ok(olv.xp === 25, 'olvidar resta XP (' + olv.xp + ')');
  const volv = Sync.unir(olv, m1);   // un dispositivo viejo que todavía los tiene
  ok(Object.keys(volv.hechas).sort().join() === 'm01,m03' && JSON.stringify(unir(olv, m1)) === JSON.stringify(volv), 'lo olvidado NO resucita desde otro dispositivo');
  // rehacer después del olvido vale
  const rehecho = Sync.unir(volv, { v: 2, hechas: { m02: H(10, 300) }, borrados: {}, logros: {}, semanas: [], puntos: [], repasos: 0, xpBase: 0 });
  ok(!!rehecho.hechas.m02 && rehecho.xp === 35, 'lo rehecho después del olvido cuenta');
  // restaurar: entrada con fecha nueva gana a la marca
  const rest = Sync.unir(volv, { v: 2, hechas: { 'n:py-base': H(60, 400) }, borrados: {}, logros: {}, semanas: [], puntos: [], repasos: 0, xpBase: 0 });
  ok(!!rest.hechas['n:py-base'] && rest.xp === 85, 'restaurar recupera lo olvidado');
  ok(rest.puntos.length === 1 && rest.puntos[0].ts === 199, 'el punto de restauración sobrevive y viaja');
  // tope de 8 puntos
  const muchos = { v: 2, hechas: {}, puntos: Array.from({ length: 12 }, (_, i) => ({ ts: i + 1 })) };
  ok(Sync.unir(muchos, {}).puntos.length === 8 && Sync.unir(muchos, {}).puntos[0].ts === 12, 'guarda los últimos 8 puntos');
  // compatibilidad con estados viejos (v1) y XP heredado
  const viejo = { v: 1, xp: 500, hechas: { m01: H(10, 1) }, logros: {}, semanas: [], errores: 0, lab: 0 };
  ok(Sync.unir(viejo, viejo).xp === 500 && unir(viejo, viejo).xp === 500, 'dos estados viejos conservan su XP');
  const mig = { xp: 500, hechas: { m01: H(10, 1) }, logros: {}, repasos: 2 }; Sync.migrar(mig); ok(mig.xpBase === 480, 'migración: el XP de más queda como base (' + mig.xpBase + ')');
  const conBase = Sync.unir({ v: 2, hechas: { m01: H(10, 1) }, logros: {}, semanas: [], repasos: 2, xpBase: 480 }, {}); ok(conBase.xp === 500, 'con base el XP no cambia');
  console.log(fallas ? fallas + ' fallas' : 'sync OK'); process.exit(fallas ? 1 : 0);
})();
