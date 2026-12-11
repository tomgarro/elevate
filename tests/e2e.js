// Prueba en Chromium real: carga, misión 1, error amable, jefe de £5, laboratorio, código de progreso, offline.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), SHOTS = process.env.SHOTS || '/tmp';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(RAIZ, p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
let fallas = 0; const ok = (c, m) => { if (!c) { fallas++; console.log('✗', m); } else console.log('✓', m); };
(async () => {
  await new Promise((r) => srv.listen(8765, r));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }), pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await ctx.route(/steamstatic|steampowered/, (r) => r.abort());   // sin internet a Steam: la tarjeta tiene que aguantar
  const t0 = Date.now(); await pg.goto('http://localhost:8765/'); await pg.waitForSelector('#cargando', { state: 'detached', timeout: 20000 });
  console.log('  carga en', Date.now() - t0, 'ms');
  ok(await pg.locator('.mi').count() === await pg.evaluate(() => MISIONES.length), 'todas las misiones en el mapa (' + await pg.locator('.mi').count() + ')');
  await pg.screenshot({ path: SHOTS + '/1-mapa.png' });
  await pg.click('#btnSeguir');
  await pg.click('#btnRun'); ok(/Falta completar/.test(await pg.textContent('#fb1')), 'la misión 1 NO viene resuelta');
  await pg.evaluate((q) => { edM.usar('libre'); edM.libre.set(q); edM.libre.foco(); }, 'SELECT * FROM juegos LIMIT 10'); await pg.click('#btnRun');
  await pg.waitForSelector('#ganaste .premio'); ok(/\+10 XP/.test(await pg.textContent('#ganaste')), 'misión 1: +10 XP');
  ok(await pg.isVisible('#res1 table') && await pg.isVisible('#v-mision') && await pg.evaluate(() => actual.id === 'm01'), 'al ganar NO avanza: te queda el resultado a la vista');
  ok(/Primer botín/.test(await pg.textContent('#ganaste')), 'logro primer botín');
  await pg.screenshot({ path: SHOTS + '/2-premio.png' });
  await pg.click('[data-sig]');
  ok(/Solo lo que importa/.test(await pg.textContent('#enunciado')), 'pasa a la misión 2');
  await pg.click('#btnRun'); ok(/Falta|___/.test(await pg.textContent('#fb1')), 'avisa del ___ sin ejecutar');
  await pg.evaluate((q) => { edM.usar('libre'); edM.libre.set(q); edM.libre.foco(); }, 'SELECT nombre, precios FROM juegos LIMIT 10'); await pg.click('#btnRun');
  ok(/No existe la columna «precios»/.test(await pg.textContent('#fb1')), 'error amable');
  await pg.evaluate((q) => { edM.usar('libre'); edM.libre.set(q); edM.libre.foco(); }, 'SELECT nombre FROM juegos LIMIT 10'); await pg.click('#btnRun');
  ok(/precio/.test(await pg.textContent('#fb1')), 'dice qué columna falta');
  await pg.evaluate((q) => { edM.usar('libre'); edM.libre.set(q); edM.libre.foco(); }, 'SELECT nombre, precio\nFROM juegos\nLIMIT 10'); await pg.keyboard.press('Control+Enter');
  await pg.waitForSelector('#ganaste .premio'); ok(true, 'Ctrl+Enter resuelve la misión 2');
  await pg.screenshot({ path: SHOTS + '/3-premio2.png' });
  
  // jefe de £5 (nivel 4) directo: el nivel se habilita al hacer una de nivel 3; marcamos progreso real resolviendo las previas
  const res = { m03: 'SELECT COUNT(*) FROM juegos', m04: 'SELECT nombre FROM juegos WHERE precio = 0', m09: 'SELECT nombre, positivas FROM juegos ORDER BY positivas DESC LIMIT 10',
    m15: 'SELECT nombre, precio, ROUND(positivas * 100.0 / (positivas + negativas), 1) AS pct\nFROM juegos\nWHERE precio < 5 AND positivas + negativas >= 1000\nORDER BY pct DESC\nLIMIT 10' };
  for (const id of Object.keys(res)) {
    await pg.click('#volver'); await pg.click('[data-m="' + id + '"]'); await pg.evaluate((q) => { edM.usar('libre'); edM.libre.set(q); edM.libre.foco(); }, res[id]); await pg.click('#btnRun');
    await pg.waitForSelector('#ganaste .premio', { timeout: 5000 }).catch(() => {}); ok(await pg.isVisible('#ganaste .premio'), 'resuelve ' + id);
    if (id === 'm15') { await pg.waitForTimeout(700); await pg.screenshot({ path: SHOTS + '/4-jefe.png' }); ok(/Cazador de joyas/.test(await pg.textContent('#ganaste')), 'logro del jefe'); ok(await pg.locator('.loot a').count() === 3, 'tres cartas de botín aunque no carguen las imágenes'); }
    
  }
  await pg.screenshot({ path: SHOTS + '/5-tabla.png', fullPage: false });
  // laboratorio + huevo
  await pg.click('nav [data-v="lab"]'); await pg.fill('#ed2 textarea', "SELECT name FROM sqlite_master WHERE type = 'table'"); await pg.click('#btnRun2');
  ok(/cofre_secreto/.test(await pg.textContent('#res2')), 'sqlite_master muestra la tabla oculta');
  await pg.fill('#ed2 textarea', 'SELECT * FROM cofre_secreto'); await pg.click('#btnRun2'); await pg.waitForSelector('#capa.on');
  ok(/Arqueólogo/.test(await pg.textContent('#premio')), 'huevo se activa'); await pg.click('[data-cerrar]');
  await pg.fill('#ed2 textarea', 'DROP TABLE juegos'); await pg.click('#btnRun2'); await pg.click('#btnReset');
  await pg.fill('#ed2 textarea', 'SELECT COUNT(*) FROM juegos'); await pg.click('#btnRun2'); ok(/11\.353/.test(await pg.textContent('#res2')), 'reiniciar base después de un DROP');
  await pg.screenshot({ path: SHOTS + '/6-lab.png' });
  // logros + progreso
  await pg.click('nav [data-v="logros"]'); await pg.screenshot({ path: SHOTS + '/7-logros.png' });
  const xp = await pg.evaluate(() => JSON.parse(localStorage.getItem('elevate.sql.v1')).xp); ok(xp > 0, 'XP guardado: ' + xp);
  await pg.click('#btnAjustes'); const codigo = await pg.inputValue('#codigoSalida'); ok(codigo.length > 50, 'código de progreso');
  await pg.waitForFunction(() => /falta conectar/.test(document.querySelector('#avisoEstado').textContent), null, { timeout: 3000 }).catch(() => {});
  ok(await pg.evaluate(() => /^https:\/\/elevate-push\./.test(PUSH_URL)) && !/falta conectar/.test(await pg.textContent('#avisoEstado')), 'avisos: la app apunta al Worker de Cloudflare');
  await pg.screenshot({ path: SHOTS + '/8-ajustes.png' });
  // otro dispositivo: pega el código
  const ctx2 = await b.newContext(), p2 = await ctx2.newPage(); await p2.goto('http://localhost:8765/'); await p2.waitForSelector('#cargando', { state: 'detached', timeout: 20000 });
  await p2.click('#btnAjustes'); await p2.fill('#codigoEntrada', codigo); await p2.click('#btnPegar');
  const xp2 = await p2.evaluate(() => JSON.parse(localStorage.getItem('elevate.sql.v1')).xp); ok(xp2 === xp, 'el otro dispositivo queda con el mismo XP (' + xp2 + ')');
  // offline: service worker
  await pg.goto('http://localhost:8765/'); await pg.waitForSelector('#cargando', { state: 'detached' });
  await pg.evaluate(() => navigator.serviceWorker.ready); await pg.waitForTimeout(800);
  await ctx.setOffline(true); await pg.reload(); await pg.waitForSelector('#cargando', { state: 'detached', timeout: 20000 });
  ok(await pg.locator('.mi.hecha').count() >= 6, 'abre sin internet con el progreso');
  await ctx.setOffline(false);
  // celular
  const m = await b.newContext({ ...require('playwright').devices['Pixel 7'] }), pm = await m.newPage();
  await pm.goto('http://localhost:8765/'); await pm.waitForSelector('#cargando', { state: 'detached', timeout: 20000 });
  await pm.screenshot({ path: SHOTS + '/9-celu-mapa.png' });
  await pm.click('#btnSeguir'); await pm.screenshot({ path: SHOTS + '/10-celu-mision.png' });
  ok(await pm.isVisible('#chips1'), 'chips de SQL en el celu');
  await pm.evaluate((q) => { edM.usar('libre'); edM.libre.set(q); edM.libre.foco(); }, 'SELECT * FROM juegos '); await pm.click('#chips1 button:text-is("LIMIT")'); await pm.keyboard.type('10');
  ok(/LIMIT 10/.test(await pm.inputValue('#ed1 textarea')), 'chip inserta LIMIT');
  await pm.click('#btnRun'); await pm.waitForSelector('#ganaste .premio'); await pm.screenshot({ path: SHOTS + '/11-celu-premio.png' });
  // huecos: texto fijo no editable, campos editables que vuelven a ser campo si se vacían
  await pg.click('nav [data-v="mapa"]'); await pg.evaluate(() => { delete st.libre.m02; delete st.campos.m02; }); await pg.click('[data-m="m02"]'); await pg.waitForTimeout(150);
  ok(await pg.locator('#plant .campo').count() === 2, 'm02: dos campos editables');
  ok(await pg.evaluate(() => document.activeElement === document.querySelector('#plant .campo')), 'al abrir, el primer campo tiene el foco');
  await pg.keyboard.type('nombre'); await pg.keyboard.press('Backspace'); for (let i = 0; i < 5; i++) await pg.keyboard.press('Backspace');
  ok(await pg.evaluate(() => document.querySelector('#plant .campo').textContent === ''), 'borrar todo deja el campo vacío (sigue siendo campo)');
  ok(await pg.evaluate(() => getComputedStyle(document.querySelector('#plant .campo'), '::before').content.includes('___')), 'el campo vacío muestra su marca ___');
  await pg.keyboard.press('Backspace'); await pg.keyboard.press('Backspace');
  ok((await pg.evaluate(() => edM.pl.get())).startsWith('SELECT ___, ___\nFROM juegos'), 'el texto fijo no se puede borrar');
  await pg.keyboard.type('nombre'); await pg.keyboard.press('Tab'); await pg.keyboard.type('precio');
  ok(await pg.evaluate(() => edM.pl.get()) === 'SELECT nombre, precio\nFROM juegos\nLIMIT 10', 'se completa con Tab, sin borrar nada');
  ok(await pg.evaluate(() => !!document.querySelector('#plant .k') && !!document.querySelector('#plant .col')), 'colores de sintaxis');
  await pg.evaluate(() => { edM.pl.cargar(actual.base); }); await pg.click('#btnRun'); ok(await pg.locator('#plant .campo.falta').count() === 2, 'ejecutar con campos vacíos los marca');
  ok(await pg.evaluate(() => !document.querySelector('details.aprende').open), '«Lo que necesitás saber» arranca cerrado');
  // lección con ejemplo ejecutable y lectura paso a paso
  const lect = await pg.evaluate(() => MISIONES.filter((m) => m.sol).map((m) => [m.id, leerConsulta(m.sol).length]));
  ok(lect.every((x) => x[1] >= 2), 'cada solución se explica en pasos: ' + lect.filter((x) => x[1] < 2).map((x) => x[0]));
  const g19 = await pg.evaluate(() => leerConsulta(MISIONES.find((m) => m.id === 'm19').sol).join(' | '));
  ok(/pila/.test(g19) && /Tiró las pilas/.test(g19), 'm19 explica GROUP BY y HAVING: ' + g19.slice(0, 80));
  await pg.click('nav [data-v="mapa"]'); await pg.evaluate(() => abrirMision('m17')); await pg.click('details.aprende summary'); await pg.click('[data-ej]');
  ok(await pg.locator('.ej table').count() === 2, 'el ejemplo de la lección muestra antes y después con datos reales');
  // repaso del día
  await pg.click('nav [data-v="mapa"]'); await pg.evaluate(() => { st.repasoDia = ''; pintarMapa(); });
  ok(await pg.locator('#repaso [data-repaso]').count() === 1, 'aparece el repaso del día');
  const idR = await pg.getAttribute('#repaso [data-repaso]', 'data-repaso'); await pg.click('#repaso [data-repaso]');
  ok(await pg.evaluate(() => edM.modo === 'libre' && /Repaso/.test(document.querySelector('#enunciado .etq').textContent)), 'el repaso abre sin andamios');
  const xpN = await pg.evaluate(() => st.xp);
  await pg.evaluate((q) => { edM.libre.set(q); edM.libre.foco(); }, await pg.evaluate(() => actual.sol)); await pg.click('#btnRun'); await pg.waitForSelector('#ganaste .premio');
  ok(await pg.evaluate(() => st.xp) === xpN + 5, 'el repaso da +5 XP ' + idR);
  await pg.click('#ganaste [data-mapa]'); await pg.evaluate((i) => abrirMision(i, true), idR);
  await pg.evaluate((q) => { edM.libre.set(q); edM.libre.foco(); }, await pg.evaluate(() => actual.sol)); await pg.click('#btnRun'); await pg.waitForSelector('#ganaste .premio');
  ok(await pg.evaluate(() => st.xp) === xpN + 5, 'el repaso da XP una sola vez por día');
  // sincronización PC ↔ celu con un Worker simulado (usa la misma función `unir` del Worker real)
  const { unir } = await import(path.join(RAIZ, 'push-worker', 'elevate-push.mjs')); let nube = null;
  const falso = async (r) => { const b = JSON.parse(r.request().postData()); if (b.p) nube = unir(b.p, nube); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, p: nube }) }); };
  await ctx.route('http://sync.test/progreso', falso);
  const ctxS = await b.newContext({ viewport: { width: 390, height: 800 } }); await ctxS.route(/steamstatic|steampowered/, (r) => r.abort()); await ctxS.route('http://sync.test/progreso', falso);
  const pgS = await ctxS.newPage(); await pgS.goto('http://localhost:8765/'); await pgS.waitForSelector('#cargando', { state: 'detached', timeout: 20000 });
  await pg.evaluate(() => { PUSH_URL = 'http://sync.test'; }); await pgS.evaluate(() => { PUSH_URL = 'http://sync.test'; });
  await pg.click('nav [data-v="logros"]'); await pg.click('#btnAjustes'); await pg.click('#btnSyncOn'); await pg.waitForFunction(() => st.syncUlt);
  const claveS = await pg.inputValue('#syncKey'); ok(/^[A-Za-z0-9]{20}$/.test(claveS), 'la PC genera la clave de sincronización');
  await pgS.click('#btnAjustes'); await pgS.click('#syncOff details summary'); await pgS.fill('#syncIn', claveS); await pgS.click('#btnSyncPegar'); await pgS.waitForFunction(() => st.syncUlt);
  const xpPC = await pg.evaluate(() => st.xp), xpCel = await pgS.evaluate(() => st.xp);
  ok(xpCel === xpPC && xpPC > 0, 'el celu trae el mismo XP que la PC (' + xpCel + ')');
  await pgS.click('#nav [data-v="mapa"]'); await pgS.click('.mi:not(.hecha):not(:disabled)'); const idm = await pgS.evaluate(() => actual.id);
  await pgS.evaluate((q) => { edM.usar('libre'); edM.libre.set(q); edM.libre.foco(); }, await pgS.evaluate(() => actual.sol)); await pgS.click('#btnRun'); await pgS.waitForSelector('#ganaste .premio'); await pgS.waitForTimeout(400);
  await pg.evaluate(() => sincronizar(true)); await pg.waitForTimeout(400);
  ok(await pg.evaluate((i) => !!st.hechas[i], idm), 'lo que hace el celu aparece en la PC: ' + idm);
  // olvidar un módulo en la PC, que se refleje en el celu, y restaurar desde el punto
  await pg.click('#btnAjustes'); await pg.waitForSelector('#olvidoSel');
  const xpAntes = await pg.evaluate(() => st.xp), hechasN1 = await pg.evaluate(() => MISIONES.filter((m) => m.nivel === 1 && st.hechas[m.id]).length);
  ok(hechasN1 >= 2, 'hay cosas hechas en el nivel 1 (' + hechasN1 + ')');
  await pg.selectOption('#olvidoSel', 'nivel:1'); await pg.click('#btnOlvidar');
  ok(/Seguro/.test(await pg.textContent('#olvidoEstado')) && await pg.evaluate(() => MISIONES.filter((m) => m.nivel === 1).every((m) => st.hechas[m.id] || true)), 'pide confirmar antes de olvidar');
  ok(await pg.evaluate(() => (st.puntos || []).length === 0), 'todavía no olvidó ni guardó nada');
  await pg.click('#btnOlvidar'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => MISIONES.filter((m) => m.nivel === 1).every((m) => !st.hechas[m.id]) && st.puntos.length === 1), 'olvidó el nivel 1 y guardó un punto de restauración');
  const xpDespues = await pg.evaluate(() => st.xp); ok(xpDespues < xpAntes, 'olvidar resta XP (' + xpAntes + ' → ' + xpDespues + ')');
  await pg.evaluate(() => sincronizar(true)); await pgS.evaluate(() => sincronizar(true)); await pgS.waitForTimeout(400);
  ok(await pgS.evaluate(() => MISIONES.filter((m) => m.nivel === 1).every((m) => !st.hechas[m.id])), 'el celu también lo olvidó (no resucita)');
  ok(await pgS.evaluate((x) => st.xp === x, xpDespues), 'el celu queda con el mismo XP');
  ok(await pgS.evaluate(() => (st.puntos || []).length === 1), 'el punto de restauración llegó al celu');
  await pgS.click('#btnAjustes'); await pgS.waitForSelector('[data-punto]'); await pgS.click('[data-punto]'); await pgS.waitForTimeout(300);
  ok(await pgS.evaluate((n) => MISIONES.filter((m) => m.nivel === 1 && st.hechas[m.id]).length === n, hechasN1), 'restaurar desde el celu recupera lo olvidado');
  await pgS.evaluate(() => sincronizar(true)); await pg.evaluate(() => sincronizar(true)); await pg.waitForTimeout(400);
  ok(await pg.evaluate((x) => st.xp === x, xpAntes), 'la PC recupera el XP de antes (' + xpAntes + ')');
  await pg.click('#nav [data-v="mapa"]');
  ok(await pg.locator('.serie').count() === 3, 'el mapa separa Steam, Cine y Mundo');
  ok(await pg.locator('[data-m="m51"]').isEnabled() && await pg.locator('[data-m="m56"]').isDisabled() && await pg.locator('[data-m="m67"]').isDisabled(), 'Cine abre tras el nivel 3; Taquilla y Mundo siguen cerrados');
  await pg.click('[data-m="m51"]');
  ok(/peliculas/.test(await pg.textContent('#esquema')) && !/generos/.test(await pg.textContent('#esquema')), 'el panel muestra solo las tablas del tema');
  await pg.evaluate(() => { edM.usar('libre'); edM.libre.set('SELECT * FROM peliculas LIMIT 10'); edM.libre.foco(); }); await pg.click('#btnRun');
  await pg.waitForSelector('#ganaste .premio', { timeout: 5000 }).catch(() => {}); ok(await pg.isVisible('#ganaste .premio') && /\+20 XP/.test(await pg.textContent("#ganaste")), "resuelve la primera de Cine (+20 XP)");
  await pg.click('#volver');
  await pg.click('#btnAjustes'); await pg.check('#avisoSem'); ok(await pg.evaluate(() => st.avisoSem === true), 'la casilla de avisos entre semana se guarda');
  await pg.screenshot({ path: SHOTS + '/7-ajustes.png', fullPage: true }); await pg.uncheck('#avisoSem');
  await pg.click('#nav [data-v="mapa"]'); await pg.screenshot({ path: SHOTS + '/8-mapa.png', fullPage: true });
  await pg.click('#nav [data-v="arbol"]'); await pg.waitForSelector('#arbol .nodo');
  ok(await pg.locator('#arbol .nodo').count() === 21, 'el árbol muestra los 21 nodos');
  ok(await pg.locator('#arbol .nodo.bloqueado .cursos').count() === 0, 'nodos bloqueados no muestran cursos');
  const xpArb = await pg.evaluate(() => st.xp); await pg.click('[data-nodo="py-base"]');
  ok(await pg.evaluate((x) => st.xp === x + 60 && !!st.hechas['n:py-base'], xpArb), 'marcar un nodo guía suma 60 XP');
  ok(await pg.locator('#arbol .nodo.hecho').count() >= 1 && await pg.locator('[data-nodo="api-base"]').count() === 1, 'al marcar py-base se abre api-base');
  await pg.click('nav [data-v="logros"]'); ok(/Primera raíz/.test(await pg.textContent('#logros')), 'logro Primera raíz');
  ok(/misiones/.test(await pg.textContent('#stats')) && !/5[1-9]\/50/.test(await pg.textContent('#stats')), 'el nodo no cuenta como misión');
  await pg.click('#nav [data-v="arbol"]'); await pg.screenshot({ path: SHOTS + '/6-arbol.png', fullPage: true });
  errs.splice(0, errs.length, ...errs.filter((e) => !/ERR_FAILED|net::|Failed to load resource/.test(e)));
  ok(errs.length === 0, 'sin errores de JS ' + JSON.stringify(errs.filter(e=>!/ERR_FAILED|net::/.test(e))));
  await b.close(); srv.close();
  console.log(fallas ? fallas + ' fallas' : 'todo OK'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
