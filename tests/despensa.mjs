// «¿Qué tienes en tu cocina?» (Plan › Menú): ingredientes a la mano → recetas del recetario y recetas de Moki (IA simulada).
// Verifica emparejamiento (pollo↔pechuga de pollo, tomates↔tomate, «sin azúcar», «leche de coco», «caldo de pollo»), alergias,
// la tarjeta en el Menú, los chips guardados en S.despensa, la respuesta de la IA (con una receta inválida y otra con kcal
// incoherentes), «Lo comí», el paywall, el contraste y que quepa en 320 px con letra grande.
// Uso: node tests/despensa.mjs   (CAPTURA=carpeta para guardar imágenes)
import { chromium, devices } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
import { LETRA_GRANDE } from './letra.mjs';
const WWW = new URL('../www/', import.meta.url);
const HTML = readFileSync(new URL('index.html', WWW), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const MS_AI = HTML.match(/var MS_AI='([^']+)'/)[1];
const ev = (p, f, x) => p.evaluate(([f, x]) => window.__ev('(' + f + ')')(x), [f.toString(), x]);
const DEMO = { ...JSON.parse(readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8')), iaOk2: Date.now() };
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const IA = { modo: 'ok', pedidos: [] };
const RESP = '```json\n' + JSON.stringify({ recetas: [
  { n: 'Pollo salteado con tomate', min: 20, ing: [['pechuga de pollo', 150], ['tomate', 120], ['arroz cocido', 100]], pasos: ['Corta el pollo.', 'Saltéalo con el tomate.', 'Sirve con arroz.'], kcal: 480, p: 45, c: 40, g: 14, fib: 3 },
  { n: 'Receta rota', ing: [['x', 10]], kcal: 5000, p: 10, c: 10, g: 10, fib: 1 },
  { n: 'Arroz con <b>pollo</b>', min: 25, ing: [['arroz', 120], ['pollo', 100], ['', 50]], pasos: ['Cocina todo junto.'], kcal: 900, p: 20, c: 30, g: 10, fib: 2 }] }) + '\n```';
async function abrir(extra = {}, ancho, grande) {
  const ctx = await b.newContext({ ...devices['iPhone 15'], deviceScaleFactor: 1, ...(ancho ? { viewport: { width: ancho, height: 760 } } : { viewport: { width: 390, height: 844 } }) });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
  if (grande) await ctx.addInitScript(LETRA_GRANDE, 1.6);
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (/identitytoolkit\.googleapis\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ localId: 'anon1', idToken: 't1', refreshToken: 'r1', expiresIn: '3600' }) });
    if (/securetoken\.googleapis\.com/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ user_id: 'anon1', id_token: 't2', refresh_token: 'r2', expires_in: '3600' }) });
    if (u.startsWith(MS_AI)) {
      const cupo = { premium: false, usados: 1, max: 5, fotos: { usados: 0, max: 1 } };
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ cupo, disponible: true }) });
      IA.pedidos.push(JSON.parse(r.request().postData()));
      if (IA.modo === 'limite') return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { message: 'LIMIT' }, cupo }) });
      if (IA.modo === 'basura') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: 'Hoy no tengo ideas.' }], stop_reason: 'end_turn', cupo }) });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: RESP }], stop_reason: 'end_turn', cupo }) });
    }
    if (u === 'http://localhost/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML });
    const f = u.startsWith('http://localhost/') && new URL(u.slice(17).split('?')[0], WWW);
    if (f && existsSync(f)) return r.fulfill({ body: readFileSync(f), contentType: /\.json$/.test(u) ? 'application/json' : /\.webp$/.test(u) ? 'image/webp' : undefined });
    return r.abort();
  });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto('http://localhost/'); await p.evaluate(s => { localStorage.clear(); localStorage.setItem('mt-state', s); }, JSON.stringify({ ...DEMO, ...extra }));
  await p.reload(); await p.waitForTimeout(600);
  await ev(p, () => { goTab('menu'); render(); }); await p.waitForFunction(() => document.querySelector('.mdsp')); return p;
}
// full: la ventana se estira al alto de la hoja para que la captura la muestre entera
const foto = async (p, n, full) => { if (!process.env.CAPTURA) return; const v = p.viewportSize();
  if (full) await p.setViewportSize({ width: v.width, height: Math.min(6000, await p.evaluate(() => { const s = document.querySelector('.sheet'); return s ? s.scrollHeight + 120 : document.body.scrollHeight; })) });
  await p.waitForTimeout(700); await p.screenshot({ path: process.env.CAPTURA + '/' + n + '.png' }); if (full) await p.setViewportSize(v); };
const estado = p => p.evaluate(() => JSON.parse(localStorage.getItem('mt-state')));

// 1) Emparejamiento por palabras completas, sin falsos positivos
let p = await abrir();
const casos = [['pollo', 'pechuga de pollo (cruda)', true], ['pollo', 'muslo de pollo sin piel (crudo)', true], ['pollo', 'caldo de verduras/pollo (preparado)', false], ['tomates', 'tomate', true],
  ['azúcar', 'cacao en polvo sin azúcar', false], ['azucar', 'coco rallado sin azúcar', false], ['leche', 'leche de coco (lata)', false], ['leche', 'leche descremada', true], ['leche', 'leche de almendras sin azúcar', false],
  ['leche de coco', 'leche de coco (lata)', true], ['chicken', 'pechuga de pollo (cruda)', true], ['frango', 'pechuga de pollo (cruda)', true], ['patata', 'papa (cruda)', true], ['huevos', 'huevo', true], ['egg', 'clara de huevo', true],
  ['cebollín', 'cebolla larga/cebollín', true], ['cebolla de verdeo', 'cebolla larga/cebollín', true], ['arepa', 'harina de maíz precocida (arepa)', true], ['maíz', 'harina de maíz precocida (arepa)', false],
  ['palta', 'aguacate', true], ['abacate', 'aguacate', true], ['fríjoles', 'frijol negro (cocido)', true], ['feijão', 'frijol rojo (cocido)', true], ['agua', 'atún en agua (escurrido)', false], ['maní', 'mantequilla de maní', false],
  ['banana', 'banano', true], ['plátano', 'plátano verde (crudo)', true], ['choclo', 'maíz dulce en grano', true], ['limones', 'limón', true], ['peanut', 'mantequilla de maní', false], ['milk', 'leche de coco (lata)', false], ['milk', 'leche descremada', true]];
const r1 = await ev(p, C => C.map(([u, g, e]) => { const L = REC.r.flatMap(r => r.in).find(i => i[0] === g); return [u, g, e, !!L && dHas(L, [dT(u)])]; }), casos);
r1.forEach(([u, g, e, v]) => ok(v === e, `1) «${u}» ${e ? 'debe' : 'NO debe'} casar con «${g}»`));
// básicos y lo de ≤5 g no son faltantes
const r1b = await ev(p, () => dMain(RECI.D01).map(g => g[0]));
ok(!r1b.some(n => /sal y especias|aceite/.test(n)) && r1b.includes('huevo'), '1) básicos cuentan como faltantes: ' + r1b);

// 2) Alergias del perfil: sin mariscos ni maní aunque el usuario los tenga
const malo = /camaron|\bmani\b|langost|marisco/;
// con exactamente los ingredientes de cada receta con camarón o maní: sin alergias sale primero; con alergias, nunca
const r2 = await ev(p, ([re, d]) => { const out = { 0: [], 1: [] }; REC.r.filter(r => r.in.some(g => new RegExp(re).test(nrm(g[0])))).forEach(r => { S.despensa = dMain(r).map(g => g[0]);
  [[], d].forEach((x, i) => { S.diet = x; out[i].push(...dRes(r.id.charAt(0)).map(y => y.r.in.map(g => nrm(g[0])).join('|'))); }); }); return out; }, ['camaron|\\bmani\\b', ['sea', 'nuts']]);
ok(r2[0].some(t => /camaron|\bmani\b/.test(t)), '2) sin alergias no aparece ninguna receta con camarón o maní (la prueba no prueba nada): ' + r2[0].length);
ok(r2[1].length && !r2[1].some(t => malo.test(t)), '2) con alergia a mariscos y maní salen recetas con camarón o maní');
await ev(p, () => { S.diet = ['none']; S.despensa = []; save(); });

// 3) La tarjeta en Plan › Menú
const tile = await p.innerText('.mdsp');
ok(/¿Qué tienes en tu cocina\?/.test(tile) && /Ver qué puedo preparar/.test(tile), '3) tarjeta sin título o botón: ' + tile);
await foto(p, '1-tarjeta-menu');

// 4) Modal: agregar escrito, chips quitables, sugerencias con aria-pressed, «Vaciar», y se guarda
await p.click('.mdsp .btn:not(.sec)'); await p.waitForSelector('#dsp-in');
ok(/Damos por hecho sal, aceite y especias/.test(await p.innerText('.sheet')), '4) falta la nota de básicos');
await p.fill('#dsp-in', 'pollo, 2 tomates y arroz; 1/2 cebolla'); await p.press('#dsp-in', 'Enter'); await p.waitForTimeout(100);
let st = await estado(p);
ok(JSON.stringify(st.despensa) === '["pollo","tomates","arroz","cebolla"]', '4) no separa ni guarda los ingredientes: ' + JSON.stringify(st.despensa));
ok(await p.$$eval('[data-dq]', x => x.length) === 4, '4) no muestra los chips');
const sug = await p.$$eval('[data-dsug]', x => x.map(e => e.dataset.dsug));
ok(sug.length === 20 && !sug.some(s => /sal|aceite|endulzante|canela|vinagre|^ajo$/.test(s)), '4) sugerencias: ' + sug);
ok(await p.getAttribute('[data-dsug="tomate"]', 'aria-pressed') === 'true', '4) «tomates» guardado no marca la idea «tomate»');
const s0 = sug.find(s => !['tomate', 'cebolla'].includes(s));
await p.click(`[data-dsug="${s0}"]`); await p.waitForTimeout(80);
ok(await p.getAttribute(`[data-dsug="${s0}"]`, 'aria-pressed') === 'true' && (await estado(p)).despensa.includes(s0), '4) la sugerencia no se agrega');
await p.click(`[data-dsug="${s0}"]`); await p.waitForTimeout(80);
ok(await p.getAttribute(`[data-dsug="${s0}"]`, 'aria-pressed') === 'false' && !(await estado(p)).despensa.includes(s0), '4) la sugerencia no se quita');
await p.click('[data-dq="3"]'); await p.waitForTimeout(80);
ok(JSON.stringify((await estado(p)).despensa) === '["pollo","tomates","arroz"]', '4) × no quita');
await p.click('[data-dsug="huevo"]'); await p.click('[data-dsug="cebolla"]'); await p.waitForTimeout(80);
await p.reload(); await p.waitForTimeout(500); await ev(p, () => { goTab('menu'); render(); }); await p.waitForSelector('.dsum');
ok(/5 ingredientes guardados/.test(await p.innerText('.mdsp')), '4) la tarjeta no resume lo guardado: ' + await p.innerText('.mdsp'));
await p.click('.dsum .btn'); await p.waitForSelector('#dsp-in');
ok(await p.$$eval('[data-dq]', x => x.length) === 5, '4) tras recargar no están los chips');

// 5) Resultados del recetario: dos bloques, chips de tienes/falta, macros del plan; abrir receta y volver
await p.click('[data-dty="*"]'); await p.waitForTimeout(100);
const r5 = await p.evaluate(() => ({ n: document.querySelectorAll('.dres .mopen').length, txt: document.querySelector('.sheet').innerText, mac: [...document.querySelectorAll('.dres .rmac')].map(m => m.children.length), dg: document.querySelectorAll('.dres .dg').length, y: document.querySelectorAll('.dres .dg.y').length }));
ok(r5.n >= 1 && r5.n <= 6, '5) número de recetas: ' + r5.n);
ok(/Puedes hacerla ya|Te faltan 1 o 2/i.test(r5.txt) && /Tienes \d de \d · Te falta: |¡Tienes todo!/.test(r5.txt), '5) faltan bloques o el texto de faltantes');
ok(r5.mac.every(n => n === 5) && r5.dg > r5.y && r5.y > 0, '5) macros o chips: ' + JSON.stringify(r5));
const r5b = await ev(p, () => { const R = dRes('*'); return R.every((x, i) => x.f <= 2 && x.h.length && (!i || R[i - 1].f <= x.f)) && R.every(x => dOk(x.r)); });
ok(r5b, '5) orden o filtro de resultados');
await foto(p, '2-modal-recetario', true);
const rid = await p.getAttribute('.dres .mopen', 'data-rid');
await p.click('.dres .mopen'); await p.waitForSelector('.rcomi');
ok(await ev(p, () => modal) === 'receta' && await ev(p, () => tmp.rid) === rid, '5) no abre la receta');
await p.click('.mx'); await p.waitForTimeout(100);
ok(await ev(p, () => modal) === 'despensa', '5) cerrar la receta no vuelve a «Lo que tengo a la mano»');

// 6) IA simulada: receta inválida descartada, kcal incoherentes corregidas, HTML escapado, «Lo comí»
await p.click('[data-act=dspia]'); await p.waitForSelector('.dia');
const q = IA.pedidos.at(-1), msg = q.messages[0].content;
ok(!q.kind && !q.system && /SOLO estos ingredientes: pollo, tomates, arroz/.test(msg) && /"recetas"/.test(msg) && /\d+ kcal cada una/.test(msg), '6) pedido a la IA: ' + JSON.stringify(q).slice(0, 300));
const r6 = await p.evaluate(() => ({ n: document.querySelectorAll('.dia').length, t: document.querySelector('.sheet').innerText, b: !!document.querySelector('.dia summary b'), est: document.querySelectorAll('.dia .pill').length, g: [...document.querySelectorAll('.dia .rg')].map(x => x.textContent) }));
ok(r6.n === 2 && !/Receta rota/.test(r6.t) && /Arroz con <b>pollo<\/b>/.test(r6.t) && !r6.b, '6) recetas de la IA mal filtradas o sin escapar: ' + r6.n);
ok(r6.est === 2 && /Estimado por IA/.test(r6.t) && r6.g.includes('150 g') && /Valores aproximados calculados por IA/.test(r6.t), '6) rótulo, gramos o pie de IA');
const L6 = await ev(p, () => tmp.dIA.L.map(x => [x.k, x.ing.length]));
ok(L6[0][0] === 480 && L6[1][0] === 290 && L6[1][1] === 2, '6) kcal incoherentes o ingrediente vacío: ' + JSON.stringify(L6));
await p.click('.dia:nth-of-type(2) summary').catch(() => {}); await ev(p, () => document.querySelectorAll('.dia')[1].open = true);
await foto(p, '3-ia-simulada', true);
const n0 = (await estado(p)).meals.length;
await p.click('[data-act=dspcomi][data-i="1"]'); await p.waitForTimeout(150);
const m6 = (await estado(p)).meals.at(-1);
ok((await estado(p)).meals.length === n0 + 1 && m6.n === 'Arroz con <b>pollo</b>' && m6.k === 290 && m6.p === 20 && m6.c === 30 && m6.f === 10 && m6.fi === 2 && m6.d === await ev(p, () => today()), '6) «Lo comí» no registra bien: ' + JSON.stringify(m6));
// la respuesta se conserva al volver a abrir
await ev(p, () => { modal = 'despensa'; render(); }); ok(await p.$$eval('.dia', x => x.length) === 2, '6) se pierde la respuesta de la IA al re-renderizar');
// respuesta sin JSON → error amable; cupo agotado → paywall
IA.modo = 'basura'; await p.click('[data-act=dspia]'); await p.waitForSelector('.sheet .alert');
ok(/Moki no pudo armar recetas/.test(await p.innerText('.sheet .alert')), '6) sin JSON no hay mensaje');
IA.modo = 'limite'; await p.click('[data-act=dspia]'); await p.waitForTimeout(400);
ok(await ev(p, () => modal) === 'premium', '6) sin cupo no abre el aviso de límite');
ok(!p.errs.length, 'errores de la página: ' + p.errs);

IA.modo = 'ok';
// 7) Inglés y portugués: textos traducidos y el usuario puede escribir en su idioma
for (const lang of ['en', 'pt']) {
  const q7 = await abrir({ lang, despensa: [lang === 'en' ? 'chicken' : 'frango', lang === 'en' ? 'eggs' : 'ovos', 'tomato'] });
  await q7.click('.mdsp .btn:not(.sec)'); await q7.waitForSelector('#dsp-in');
  const t7 = await q7.innerText('.sheet');
  ok(lang === 'en' ? /What I have on hand/.test(t7) && /We assume you have salt/.test(t7) : /O que tenho em mãos/.test(t7) && /Consideramos que você tem sal/.test(t7), '7) sin traducir (' + lang + ')');
  ok(!/Lo que tengo a la mano|Ideas rápidas|Del recetario|Puedes hacerla ya|Te faltan 1 o 2/i.test(t7), '7) quedan textos en español (' + lang + ')');
  ok(await q7.$$eval('.dres .mopen', x => x.length) > 0, '7) no encuentra recetas con ingredientes en ' + lang);
  ok(!q7.errs.length, '7) errores ' + lang + ': ' + q7.errs); await q7.context().close();
}

// 8) 320 px con letra grande y escritorio: nada se sale de la pantalla
for (const [w, g] of [[320, true], [1280, false]]) {
  const q8 = await abrir({ despensa: ['pollo', 'tomate', 'arroz', 'cebolla', 'huevo'], diet: ['none'] }, w, g);
  const anch = async () => q8.evaluate(() => { const W = document.documentElement.clientWidth; return [document.documentElement.scrollWidth <= W, [...document.querySelectorAll('.mdsp *, .sheet *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5)]; });
  let a = await anch(); ok(a[0] && !a[1].length, `8) la tarjeta se sale a ${w}px: ` + a[1]);
  await q8.click('.mdsp .btn:not(.sec)'); await q8.waitForSelector('.dres');
  a = await anch(); ok(a[0] && !a[1].length, `8) el modal se sale a ${w}px: ` + a[1]);
  if (w === 320) await foto(q8, '4-320-letra-grande', true);
  ok(!q8.errs.length, '8) errores: ' + q8.errs); await q8.context().close();
}

// 9) Contraste del modal (oscuro y claro), con la misma regla de tests/contraste.mjs
for (const theme of ['dark', 'light']) {
  const q9 = await abrir({ theme, despensa: ['pollo', 'tomate', 'arroz', 'cebolla', 'huevo'] });
  await q9.click('.mdsp .btn:not(.sec)'); await q9.waitForSelector('.dres'); await q9.click('[data-act=dspia]'); await q9.waitForSelector('.dia');
  const malas = await q9.evaluate(() => { const P = c => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
    const L = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
    const bg = el => { for (; el; el = el.parentElement) { const s = getComputedStyle(el); if (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) return null; const c = P(s.backgroundColor); if ((c[3] ?? 1) > .85 && s.backgroundColor !== 'rgba(0, 0, 0, 0)') return c; } return null; };
    const r = []; document.querySelectorAll('.mdsp *, .sheet *').forEach(e => { const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' '); if (!t) return; const s = getComputedStyle(e); if (s.visibility === 'hidden' || !e.getClientRects().length) return;
      const B = bg(e); if (!B) return; const C = P(s.color); const a = C[3] ?? 1; const F = [0, 1, 2].map(i => C[i] * a + B[i] * (1 - a)); const l1 = L(F), l2 = L(B); const k = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
      const big = parseFloat(s.fontSize) >= 18.66 || (parseFloat(s.fontSize) >= 14 && +s.fontWeight >= 700); if (k < (big ? 3 : 4.5)) r.push(k.toFixed(2) + ' ' + t.slice(0, 30) + ' [' + e.className + ']'); }); return [...new Set(r)]; });
  ok(!malas.length, `9) contraste insuficiente (${theme}): ` + malas.join(' | '));
  await q9.context().close();
}
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Despensa: emparejamiento sin falsos positivos, alergias, tarjeta, chips guardados, recetas del recetario y de Moki, «Lo comí», idiomas, 320 px y contraste.');
