// Rasteriza la marca (brand/*.svg) a los PNG de la app. Uso:  node tools/make_icons.js   (necesita playwright)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), svg = (n) => fs.readFileSync(path.join(R, 'brand', n), 'utf8');
const FONDO = '#0a0a0b', TINTA = '#f5f5f3';
function pagina(tam, { redondeo, escala, chico, fondo = FONDO, tinta = TINTA, borde = false }) {
  const logo = svg(chico ? 'logo-small.svg' : 'logo.svg').replace('<svg ', `<svg width="${Math.round(tam * escala)}" height="${Math.round(tam * escala)}" style="color:${tinta}" `);
  return `<body style="margin:0;background:transparent"><div style="width:${tam}px;height:${tam}px;display:grid;place-items:center;background:${fondo};border-radius:${Math.round(tam * redondeo)}px;${borde ? 'box-shadow:inset 0 0 0 ' + Math.max(1, Math.round(tam / 128)) + 'px #2a2c2f;' : ''}">${logo}</div>`;
}
const SALIDAS = [
  ['icons/icon-512.png', 512, { redondeo: .225, escala: .86, borde: true }], ['icons/icon-192.png', 192, { redondeo: .225, escala: .86, borde: true }],
  ['icons/maskable-512.png', 512, { redondeo: 0, escala: .72 }], ['icons/apple-touch-180.png', 180, { redondeo: 0, escala: .80 }],
  ['icons/favicon-32.png', 32, { redondeo: .22, escala: .92, chico: true }], ['icons/favicon-16.png', 16, { redondeo: .22, escala: .96, chico: true }],
  ['icons/badge-96.png', 96, { redondeo: 0, escala: .9, chico: true, fondo: 'transparent', tinta: '#fff' }],
];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ deviceScaleFactor: 1 });
  for (const [f, t, o] of SALIDAS) { await p.setViewportSize({ width: t, height: t }); await p.setContent(pagina(t, o)); await p.screenshot({ path: path.join(R, f), omitBackground: true }); }
  await b.close(); console.log('íconos listos');
})();
