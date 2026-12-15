// Prueba del escáner de comida en vivo: el servidor responde por partes (una línea por alimento) y la app los va
// mostrando sobre la foto, permite corregir gramos y pasa a la revisión. Firebase y el servidor simulados.
// Uso: node tests/escaner.mjs   (requiere playwright con chromium)
import { chromium, devices } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const MS_AI = HTML.match(/var MS_AI='([^']+)'/)[1];
const DEMO = JSON.parse(readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8'));
DEMO.iaOk2 = true;
const FOTO = new URL('../www/platos/A01.webp', import.meta.url).pathname;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

// El servidor del escáner, simulado dentro de la página: responde por partes con pausas (como Sonnet en vivo)
const SERVIDOR = ([MS, modo]) => {
  window.__pedidos = [];
  const lineas = [
    '{"plato":"Bandeja de prueba"}',
    '{"n":"Arroz blanco","g":150,"kcal":130,"p":2.7,"c":28,"f":0.3,"fi":0.4,"conf":0.95,"box":[0.05,0.1,0.4,0.35]}',
    '{"n":"Fríjoles rojos","g":120,"kcal":127,"p":8.7,"c":22.8,"f":0.5,"fi":7.4,"conf":0.9,"box":[0.5,0.1,0.4,0.35]}',
    '{"n":"Huevo frito","g":50,"kcal":60,"p":13,"c":1,"f":15,"fi":0,"conf":0.5,"box":[0.3,0.55,0.3,0.3]}',
    '{"fin":true,"nota":""}'];
  window.CapacitorWebFetch = (url, o) => {
    if (String(url).indexOf(MS) !== 0 || !o || o.method !== 'POST') return fetch(url, o);
    window.__pedidos.push(JSON.parse(o.body));
    if (modo === 'limite') return Promise.resolve(new Response(JSON.stringify({ error: { message: 'LIMIT_FOTO' }, cupo: { premium: false, fotos: { usados: 1, max: 1 } } }), { status: 429, headers: { 'content-type': 'application/json' } }));
    const enc = new TextEncoder();
    const cuerpo = new ReadableStream({ async start(c) {
      for (const l of lineas) { await new Promise(r => setTimeout(r, 400)); c.enqueue(enc.encode(l.slice(0, 20))); c.enqueue(enc.encode(l.slice(20) + '\n')); }
      c.close(); } });
    return Promise.resolve(new Response(cuerpo, { status: 200, headers: { 'content-type': 'application/x-ndjson', 'x-cupo': '{"premium":false,"fotos":{"usados":1,"max":2}}' } }));
  };
};

async function abrir(modo) {
  const ctx = await b.newContext({ ...devices['iPhone 15'] });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
  await ctx.addInitScript(SERVIDOR, [MS_AI, modo]);
  await ctx.route('**/identitytoolkit.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ localId: 'anon1', idToken: 't1', refreshToken: 'r1', expiresIn: '3600' }) }));
  await ctx.route('**/securetoken.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ user_id: 'anon1', id_token: 't2', refresh_token: 'r2', expires_in: '3600' }) }));
  await ctx.route(MS_AI + '**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ cupo: { premium: false, usados: 0, max: 5, fotos: { usados: 0, max: 2 } }, disponible: true }) }));
  const pg = await ctx.newPage(); pg.__err = []; pg.on('pageerror', e => pg.__err.push(e.message));
  await pg.goto(APP);
  await pg.evaluate(s => { localStorage.clear(); localStorage.setItem('mt-state', s); }, JSON.stringify(DEMO));
  await pg.reload(); await pg.waitForTimeout(700);
  await pg.evaluate(() => document.querySelector('[data-m="meal"]').click()); await pg.waitForTimeout(300);
  await pg.setInputFiles('#ai-file', FOTO);
  return pg;
}
const txt = pg => pg.evaluate(() => document.body.innerText);

// 1) En vivo: los alimentos aparecen uno por uno con su caja sobre la foto
let pg = await abrir('ok');
await pg.waitForSelector('.scf.vivo', { timeout: 5000 }).catch(() => {});
ok(await pg.$('.scf.vivo .scl'), '1) no se ve la línea de escaneo mientras analiza');
await pg.waitForFunction(() => document.querySelectorAll('.sct').length === 1, null, { timeout: 5000 }).catch(() => {});
const parcial = await pg.evaluate(() => ({ cajas: document.querySelectorAll('.sct').length, vivo: !!document.querySelector('.scf.vivo') }));
ok(parcial.cajas === 1 && parcial.vivo, '1) no se vio un alimento mientras seguía el análisis (en vivo): ' + JSON.stringify(parcial));
await pg.waitForFunction(() => document.querySelector('[data-act=scgo]'), null, { timeout: 8000 }).catch(() => {});
let t = await txt(pg);
ok(/Bandeja de prueba/.test(t) && /Arroz blanco/.test(t) && /Fríjoles rojos/.test(t) && /Huevo frito/.test(t), '1) faltan alimentos o el nombre del plato');
ok(await pg.evaluate(() => document.querySelectorAll('.sct').length) === 3, '1) no hay una etiqueta por alimento');
const lay = await pg.evaluate(() => {
  const f = document.querySelector('.scf').getBoundingClientRect();
  const r = [...document.querySelectorAll('.sct')].map(e => e.getBoundingClientRect());
  let choques = 0;
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++)
    if (r[i].left < r[j].right && r[j].left < r[i].right && r[i].top < r[j].bottom && r[j].top < r[i].bottom) choques++;
  const fuera = r.filter(b => b.left < f.left - 1 || b.right > f.right + 1 || b.top < f.top - 1 || b.bottom > f.bottom + 1).length;
  const ocultas = [...document.querySelectorAll('.sct,.scd')].filter(e => getComputedStyle(e).visibility !== 'visible').length;
  return { choques, fuera, ocultas, flechas: document.querySelectorAll('.scv path').length, cajas: document.querySelectorAll('.scb').length };
});
ok(lay.choques === 0 && lay.fuera === 0 && lay.ocultas === 0 && lay.flechas === 3 && lay.cajas === 0, '1) etiquetas encimadas, fuera de la foto, ocultas o sin flecha: ' + JSON.stringify(lay));
const req = await pg.evaluate(() => window.__pedidos[0]);
ok(req && req.stream === true && req.messages[0].content[0].type === 'image', '1) no se pidió el análisis en vivo con la foto');
// Huevo frito: la tabla propia (USDA 143 kcal/100 g) corrige los 60 kcal de la IA
ok(/(\d+) kcal/.test(t), '1) no hay total');
const total0 = +(await pg.textContent('#sc-k')).replace(/\D/g, '');
ok(total0 === Math.round(195 + 152.4 + 71.5), '1) total esperado 419 kcal (con la tabla propia en el huevo), salió ' + total0);
ok(/revisa/.test(t), '1) el alimento con poca confianza no pide revisión');

// 2) Corregir gramos recalcula el total
await pg.fill('.sc-g[data-i="0"]', '300');
const total1 = +(await pg.textContent('#sc-k')).replace(/\D/g, '');
ok(total1 === total0 + 195, '2) al cambiar los gramos del arroz el total no cambió bien: ' + total1);
const fila1 = await pg.textContent('#sc-f0');
ok(/^390 kcal · P 8 g/.test(fila1), '2) al cambiar los gramos, la línea del alimento no se recalculó: ' + fila1);

// 3) Quitar un alimento y continuar a la revisión con el total correcto
await pg.click('[data-act=scdel][data-i="2"]');
ok(!/Huevo frito/.test(await pg.textContent('#sc-l')), '3) no se quitó el alimento');
await pg.click('[data-act=scgo]'); await pg.waitForTimeout(300);
t = await txt(pg);
ok(/Bandeja de prueba/.test(t) && /Agregar al día/.test(t), '3) no pasó a la revisión');
await pg.click('[data-act=pendadd]'); await pg.waitForTimeout(300);
const comida = await pg.evaluate(() => { const S = JSON.parse(localStorage.getItem('mt-state')); return S.meals[S.meals.length - 1]; });
ok(comida && comida.k === 390 + 152 && comida.it && comida.it.length === 2, '3) la comida guardada no coincide: ' + JSON.stringify(comida));
ok(!pg.__err.length, 'errores: ' + pg.__err.join(' | '));

// 4) Cupo de fotos agotado: aviso claro, sin pantalla rota
pg = await abrir('limite');
await pg.waitForTimeout(1500);
t = await txt(pg);
ok(/foto/i.test(t) && !(await pg.$('.scf.vivo')), '4) con el cupo agotado no se avisó o quedó escaneando');
ok(!pg.__err.length, '4) errores: ' + pg.__err.join(' | '));

await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Escáner en vivo: alimentos uno por uno con cajas, tabla propia, gramos editables, revisión y cupo agotado.');
