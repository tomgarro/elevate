// Rama n8n en Chromium real: elegir, armar y configurar flujos, premio con paso a paso, árbol con cursos, olvidar, celu y tablet sin scroll lateral.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), SHOTS = process.env.SHOTS || '/tmp';
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(RAIZ, p), (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(b); }); });
let fallas = 0; const ok = (c, m) => { if (!c) { fallas++; console.log('✗', m); } else console.log('✓', m); };
async function abrir(b, opts) {
  const ctx = await b.newContext(opts), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) errs.push(m.text()); });
  await ctx.route(/steamstatic|steampowered|workers\.dev/, (r) => r.abort());
  await pg.goto('http://localhost:8766/'); await pg.waitForSelector('#cargando', { state: 'detached', timeout: 20000 }); return { pg, errs };
}
(async () => {
  await new Promise((r) => srv.listen(8766, r));
  const b = await chromium.launch();
  const { pg, errs } = await abrir(b, { viewport: { width: 1280, height: 860 } });
  await pg.click('#ramas [data-rama="n8n"]');
  ok(await pg.locator('[data-f]').count() === 12 && /n8n/.test(await pg.textContent('#heroRama')), 'mapa de n8n: 12 misiones');
  ok(await pg.locator('[data-f="f05"]').isDisabled(), 'nivel 2 cerrado al empezar');
  await pg.screenshot({ path: SHOTS + '/n1-mapa.png' });
  await pg.click('#btnSeguir'); ok(/primera ficha/i.test(await pg.textContent('#fEnun')), 'Empezar abre f01');
  await pg.click('#fEnun summary'); await pg.click('[data-fej]'); ok(await pg.locator('#fEnun .fn .cuenta').count() === 2, 'el ejemplo se ejecuta y muestra items por nodo');
  await pg.click('#fEnun [data-paso="0"]'); ok(/Lucía/.test(await pg.textContent('#fEnun .fdatos')), 'tocar un nodo muestra sus datos');
  await pg.screenshot({ path: SHOTS + '/n2-leccion.png' });
  await pg.click('[data-op="0"]'); ok(/dispare/.test(await pg.textContent('#fb3')), 'opción mal: explica por qué sin dar la respuesta');
  await pg.click('[data-op="1"]'); await pg.waitForSelector('#fGan .premio'); ok(/\+15 XP/.test(await pg.textContent('#fGan')) && /Primer flujo/.test(await pg.textContent('#fGan')), 'f01 gana +15 XP y logro Primer flujo');
  await pg.click('[data-fsig]'); ok(/lunes/.test(await pg.textContent('#fEnun')), 'pasa a f02');
  await pg.click('[data-poner="t"]'); await pg.click('[data-poner="h"]'); await pg.click('[data-poner="s"]'); await pg.click('#btnFRun');
  ok(/disparador/.test(await pg.textContent('#fb3')), 'orden mal: avisa del disparador');
  await pg.waitForTimeout(100); ok(await pg.evaluate(() => st.vBucle === 1), 'huevo: disparador al final');
  await pg.click('#btnFBase'); for (const k of ['s', 'h', 't']) await pg.click('[data-poner="' + k + '"]');
  await pg.screenshot({ path: SHOTS + '/n3-ordenar.png' });
  await pg.click('#btnFRun'); await pg.waitForSelector('#fGan .premio'); ok(/31/.test(await pg.textContent('#fRes')), 'f02: el flujo corre y Telegram usa la máxima');
  await pg.click('[data-fsig]'); await pg.click('#btnFRun'); ok(/Falta completar/.test(await pg.textContent('#fb3')), 'f03 no viene resuelta');
  ok(/nombre.*email.*mensaje/.test(await pg.textContent('#fx .llega')), 'f03 muestra lo que le llega al nodo');
  await pg.fill('#fx input', 'Email'); await pg.click('#btnFRun'); ok(/mayúsculas/.test(await pg.textContent('#fb3')), 'f03: avisa de mayúsculas');
  await pg.fill('#fx input', ''); await pg.click('#fx [data-campo="email"]'); ok(await pg.inputValue('#fx input') === 'email', 'tocar un campo lo completa');
  await pg.keyboard.press('Enter'); await pg.waitForSelector('#fGan .premio'); ok(/paso a paso/.test(await pg.textContent('#fGan')) && /Mandó 3 mails/.test(await pg.textContent('#fGan')), 'f03 gana con el paso a paso');
  await pg.screenshot({ path: SHOTS + '/n4-premio.png', fullPage: true });
  await pg.click('[data-fsig]'); await pg.click('#btnFSol'); await pg.click('#btnFRun'); await pg.waitForSelector('#fGan .premio');
  ok(/\+15 XP/.test(await pg.textContent('#fGan')), 'f04 jefe con solución: mitad de 30');
  ok(await pg.evaluate(() => nivelFOk(102)), 'nivel 2 abierto');
  // resolver el resto con la UI (solución a mano) para cerrar el primer nodo
  for (const id of ['f05', 'f06', 'f07', 'f08']) {
    await pg.evaluate((i) => abrirFlujo(i), id);
    const m = await pg.evaluate(() => ({ t: actF.tipo, sol: actF.sol, ok: actF.ok }));
    if (m.t === 'elegir') await pg.click('[data-op="' + m.ok + '"]');
    else if (m.t === 'ordenar') { for (const k of m.sol) await pg.click('[data-poner="' + k + '"]'); await pg.click('#btnFRun'); }
    else { const ins = pg.locator('#fx input'); for (let i = 0; i < m.sol.length; i++) await ins.nth(i).fill(m.sol[i]); await pg.click('#btnFRun'); }
    await pg.waitForSelector('#fGan .premio', { timeout: 4000 }).catch(() => {}); ok(await pg.isVisible('#fGan .premio'), 'resuelve ' + id);
    if (id === 'f08') { ok(/Level one/.test(await pg.textContent('#fGan')), 'al cerrar el nodo aparecen los cursos gratis'); await pg.screenshot({ path: SHOTS + '/n5-nodo.png', fullPage: true }); }
  }
  await pg.evaluate(() => abrirFlujo('f08')); await pg.click('#btnFBase');
  const ins = pg.locator('#fx input'); await ins.nth(0).fill('mensaje'); await ins.nth(1).fill('mensaje'); await pg.click('#btnFRun');
  ok(/le llegan respuesta/.test(await pg.textContent('#fb3')) && await pg.evaluate(() => document.querySelector('#fRes .fn.sel').textContent.includes('Avisar')), 'f08 mal: explica y marca el nodo que falla');
  await pg.screenshot({ path: SHOTS + '/n6-error.png', fullPage: true });
  await pg.click('nav [data-v="arbol"]'); ok(/Level one/.test(await pg.textContent('#arbol')) && await pg.locator('#arbol [data-irrama="n8n"]').count() === 1, 'árbol: n8n-base hecho con cursos y n8n-datos abierto');
  await pg.screenshot({ path: SHOTS + '/n7-arbol.png', fullPage: true });
  await pg.click('#arbol [data-irrama="n8n"]'); ok(await pg.isVisible('[data-f="f09"]'), '«Ir a las misiones» abre la rama n8n');
  await pg.click('#ramas [data-rama="sql"]'); ok(await pg.locator('[data-m]').count() === 77 && /Steam/.test(await pg.textContent('#heroRama')), 'volver a SQL');
  ok(/0 de 77|Tu cofre/.test(await pg.textContent('.hero')), 'n8n no cuenta como misión de SQL');
  // olvidar la rama n8n
  const xp = await pg.evaluate(() => st.xp);
  await pg.click('#btnAjustes'); await pg.selectOption('#olvidoSel', 'rama:n8n'); await pg.click('#btnOlvidar'); await pg.click('#btnOlvidar'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => FLUJOS.every((m) => !st.hechas[m.id])) && await pg.evaluate(() => st.xp) < xp, 'olvidar la rama n8n borra sus misiones y su XP');
  await pg.click('[data-punto]'); ok(await pg.evaluate(() => FLUJOS.filter((m) => st.hechas[m.id]).length === 8), 'y se recupera desde el punto');
  ok(errs.length === 0, 'sin errores de JS ' + JSON.stringify(errs));
  // tablet 1280×800 y celu: sin scroll lateral
  for (const [nom, opts] of [['tablet', { viewport: { width: 1280, height: 800 } }], ['celu', devices['Pixel 7']], ['iphone', devices['iPhone 13']]]) {
    const t = await abrir(b, opts); await t.pg.click('#ramas [data-rama="n8n"]'); await t.pg.screenshot({ path: SHOTS + '/n8-' + nom + '-mapa.png' });
    for (const id of ['f03', 'f12', 'f05']) {
      await t.pg.evaluate((i) => abrirFlujo(i), id); await t.pg.waitForTimeout(100);
      ok(await t.pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), nom + ' ' + id + ': sin scroll lateral');
      await t.pg.screenshot({ path: SHOTS + '/n8-' + nom + '-' + id + '.png', fullPage: true });
    }
    await t.pg.evaluate(() => abrirFlujo('f03')); await t.pg.click('#fx [data-campo="email"]'); await t.pg.click('#btnFRun'); await t.pg.waitForSelector('#fGan .premio');
    ok(await t.pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), nom + ' premio sin scroll lateral');
    await t.pg.screenshot({ path: SHOTS + '/n9-' + nom + '-premio.png', fullPage: true });
    ok(t.errs.length === 0, nom + ' sin errores de JS ' + JSON.stringify(t.errs));
  }
  await b.close(); srv.close();
  console.log(fallas ? fallas + ' fallas' : 'todo OK'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
