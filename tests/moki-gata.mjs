// Moki por género y ánimo: gata para usuarias, gato para usuarios; cansado sin comida, con sed sin agua, feliz con el día cumplido.
// Uso: node tests/moki-gata.mjs   (FOTOS=carpeta guarda capturas)
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const W = new URL('../www/', import.meta.url).pathname, F = process.env.FOTOS;
const srv = http.createServer((q, r) => { const f = path.join(W, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(f.endsWith('index.html') ? String(d).replace('function li(){', () => 'window.__ev=function(c){return eval(c);};function li(){') : d || ''); }); }).listen(0);
await new Promise(k => srv.on('listening', k)); const URLA = `http://localhost:${srv.address().port}/index.html`;
const fallas = []; let n = 0; const ok = (c, m) => { n++; if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errores = [];
const CASOS = { // [hora, comidas de hoy, agua, comidas de ayer, onbDay de hoy]
  zz: { h: 15, com: 0, agua: 2500, ayer: 1 }, sed: { h: 15, com: 1, agua: 0, ayer: 1 }, feliz: { h: 15, com: 1, agua: 3500, ayer: 1 },
  normal: { h: 8, com: 0, agua: 1200, ayer: 1 }, abandono: { h: 7, com: 0, agua: 0, ayer: 0 }, primerDia: { h: 7, com: 0, agua: 0, ayer: 0, hoy: 1 }, pasado: { h: 15, com: 1, agua: 3500, ayer: 1, kcal: 4000 }, dormido: { h: 15, com: 1, agua: 3500, ayer: 1, sue: 300 }, sedSueno: { h: 15, com: 1, agua: 0, ayer: 1, sue: 300 } };
const ESPERA = { zz: 'zz', sed: 'sed', feliz: 'feliz', normal: 'body', abandono: 'zz', primerDia: 'body', pasado: 'body', dormido: 'zz', sedSueno: 'sed' };
async function abre(sex, lang, c, tema) {
  const cx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), pg = await cx.newPage();
  pg.on('pageerror', e => errores.push(e.message));
  await pg.clock.install({ time: new Date(2026, 11, 23, c.h, 0) });
  await pg.addInitScript(({ sex, lang, c, tema }) => {
    Object.defineProperty(navigator, 'webdriver', { get: () => true }); if (localStorage.getItem('mt-state')) return;
    const f = k => { const d = new Date(); d.setDate(d.getDate() - k); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const meals = []; if (c.com) for (const t of ['08:00', '12:30', '14:50']) meals.push({ d: f(0), t, n: 'Pollo', k: (c.kcal || 1200) / 3, p: 40, c: 20, f: 10 });
    if (c.ayer) for (const k of [1, 2, 3, 4]) meals.push({ d: f(k), t: '12:00', n: 'Pollo', k: 900, p: 60, c: 40, f: 20 });
    localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), onb: true, onbDay: c.hoy ? f(0) : '2026-10-01', lang, theme: tema || 'light', units: 'met', name: 'Mar', prof: { h: 165, age: 40, sex, act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-10-01', kg: 75 }, { d: c.ayer ? f(1) : '2026-12-01', kg: 72.3 }], meals, water: { [f(0)]: c.agua }, tr: { stage: 'none' }, sleep: c.sue ? [{ d: f(0), min: c.sue, a: '01:00', b: '06:00', q: 3 }] : [] }));
  }, { sex, lang, c, tema });
  await pg.goto(URLA); await pg.clock.runFor(1500); await pg.waitForSelector('.moki .mimg img');
  return pg;
}
const cual = pg => pg.evaluate(() => { const MOCHI = __ev('MOCHI'), s = document.querySelector('.moki .mimg img').src; return Object.keys(MOCHI).filter(k => MOCHI[k] === s).join(); });
for (const sex of ['F', 'M']) for (const k of Object.keys(CASOS)) {
  const pg = await abre(sex, 'es', CASOS[k]), v = await cual(pg), q = ESPERA[k] + (sex === 'F' ? 'F' : '');
  ok(v === q, `${sex} ${k}: se esperaba ${q} y salió ${v}`);
  ok(await pg.evaluate(() => { const i = document.querySelector('.moki .mimg img'); return i.naturalWidth === 440; }), `${sex} ${k}: la imagen no carga`);
  ok(await pg.evaluate(f => document.querySelector('.mokib img').src === __ev('MOCHI')[f ? 'faceF' : 'face'], sex === 'F'), `${sex} ${k}: la burbuja no usa la cara correcta`);
  // El widget y los relojes reciben exactamente el Moki que se ve en Hoy
  ok(await pg.evaluate(async () => { const a = await __ev('wgImg')(null), i = document.querySelector('.moki .mimg img'), c = document.createElement('canvas'); c.width = c.height = 240; c.getContext('2d').drawImage(i, 0, 0, 240, 240); return a === c.toDataURL('image/png'); }), `${sex} ${k}: el widget muestra otro Moki`);
  if (F && 'zz sed feliz normal'.includes(k)) await pg.waitForTimeout(700), await pg.screenshot({ path: `${F}/${sex}-${k}.png` });
  await pg.context().close();
}
// Textos en femenino y en masculino, en los tres idiomas; la frase firma no cambia
const TX = { es: ['la alivias', 'lo alivias', 'recargarla', 'recargarlo'], en: ['she feels better', 'he feels better', 'recharge her', 'recharge him'], pt: ['A Moki está com sede', 'O Moki está com sede', 'recarregá-la', 'recarregá-lo'] };
for (const lang of ['es', 'en', 'pt']) for (const sex of ['F', 'M']) for (const [k, i] of [['sed', 0], ['zz', 2]]) {
  const pg = await abre(sex, lang, CASOS[k], 'dark'), t = await pg.evaluate(() => document.querySelector('.moki .mk-t').textContent), q = TX[lang][i + (sex === 'F' ? 0 : 1)], no = TX[lang][i + (sex === 'F' ? 1 : 0)];
  ok(new RegExp('(^|[^a-z])' + q).test(t) && !new RegExp('(^|[^a-z])' + no).test(t), `${lang} ${sex} ${k}: «${t}»`);
  if (k === 'sed') {
    const f = await pg.evaluate(() => __ev('firma()')); ok(/Moki mejora contigo|Moki gets better with you|O Moki melhora com você/.test(f), `${lang} ${sex}: cambió la frase firma`);
    // Widgets y relojes reciben la misma imagen
    const w = await pg.evaluate(async () => { const wgImg = __ev('wgImg'), S = __ev('S'), a = await wgImg(null), s = await wgImg('sed'), p = S.prof.sex; S.prof.sex = p === 'F' ? 'M' : 'F'; const o = await wgImg('sed'); S.prof.sex = p; return [a.length, s.length, s !== o && await wgImg('ok') !== a]; });
    ok(w[0] > 5000 && w[1] > 5000 && w[2], `${lang} ${sex}: imágenes de los widgets ${w}`);
    ok(await pg.evaluate(() => /una gata/.test(__ev('sys()')) === __ev('isFem()')), `${lang} ${sex}: la IA no sabe si es gata`);
    if (F) await pg.waitForTimeout(700), await pg.screenshot({ path: `${F}/${lang}-${sex}-oscuro.png` });
  }
  await pg.context().close();
}
{ const pg = await abre('F', 'en', CASOS.sed), g = (l, t) => pg.evaluate(([l, t]) => { __ev('S').lang = l; return __ev('T')(t); }, [l, t]);
  for (const [l, t, q] of [['es', 'Moki se salió del rango: volvamos a él poco a poco.', 'volvamos a él'], ['en', '¡Moki mantiene su peso contigo!', 'keeping her weight'], ['pt', '¡Moki tiene energía de sobra!', 'A Moki está cheia'], ['pt', 'Tu asistente con IA', 'Sua assistente'], ['pt', 'Moki cambia contigo: cada kilo que bajes lo verás en él.', 'nela']]) { const v = await g(l, t); ok(v.includes(q), `${l}: «${v}» debía decir «${q}»`); }
  ok(await pg.evaluate(() => __ev('gata')('São Moki, não MokiFit')) === 'São Moki, não MokiFit', 'gata() cambia palabras con tilde'); await pg.context().close(); }
for (const f of ['mochi_sed_f', 'mochi_zz_f', 'mochi_sed', 'mochi_zz']) ok(fs.existsSync(new URL(`../android/app/src/main/res/drawable/${f}.png`, import.meta.url)), 'falta ' + f);
ok(!errores.length, 'errores de JavaScript: ' + [...new Set(errores)].join(' | '));
await b.close(); srv.close();
if (fallas.length) { console.error('✗ moki-gata:\n- ' + fallas.join('\n- ')); process.exit(1); }
console.log(`✔ moki-gata: ${n} comprobaciones`);
