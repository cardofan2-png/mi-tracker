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
  const lineas = modo === 'cafe' ? [
    '{"plato":"Sándwich de jamón y queso con café negro"}',
    '{"n":"Pan integral tajado","g":60,"kcal":250,"p":10,"c":43,"f":4,"fi":6,"conf":0.9,"box":[0.5,0.5,0.3,0.3]}',
    '{"n":"Jamón de cerdo en lonchas","g":50,"kcal":145,"p":21,"c":1.5,"f":6,"fi":0,"conf":0.8,"box":[0.1,0.3,0.3,0.3]}',
    '{"n":"Queso blanco en lonchas","g":35,"kcal":300,"p":22,"c":3,"f":23,"fi":0,"conf":0.8,"box":[0.6,0.2,0.3,0.3]}',
    '{"n":"Café negro sin azúcar","g":220,"kcal":1,"p":0.1,"c":0,"f":0,"fi":0,"conf":0.9,"box":[0.1,0.7,0.2,0.2]}',
    '{"fin":true,"nota":""}'] : [
    '{"plato":"Bandeja de prueba"}',
    '{"n":"Arroz blanco","g":150,"kcal":130,"p":2.7,"c":28,"f":0.3,"fi":0.4,"conf":0.95,"box":[0.05,0.1,0.4,0.35]}',
    '{"n":"Fríjoles rojos","g":120,"kcal":127,"p":8.7,"c":22.8,"f":0.5,"fi":7.4,"conf":0.9,"box":[0.5,0.1,0.4,0.35]}',
    '{"n":"Huevo frito","g":50,"kcal":60,"p":13,"c":1,"f":15,"fi":0,"conf":0.5,"box":[0.3,0.55,0.3,0.3]}',
    '{"fin":true,"nota":""}'];
  window.CapacitorWebFetch = (url, o) => {
    if (String(url).indexOf(MS) !== 0 || !o || o.method !== 'POST') return fetch(url, o);
    window.__pedidos.push(JSON.parse(o.body));
    if (modo === 'limite') return Promise.resolve(new Response(JSON.stringify({ error: { message: 'LIMIT_FOTO' }, cupo: { premium: false, fotos: { usados: 1, max: 1 } } }), { status: 429, headers: { 'content-type': 'application/json' } }));
    if (window.__cae) return Promise.reject(new Error('sin red'));
    // Corregir: la IA simulada re-estima mal a propósito lo que marca como igual ("ig"); la app debe conservar lo anterior
    if (modo === 'cafe' && window.__pedidos.length > 1) lineas.splice(0, lineas.length, ...(window.__resp2 || [lineas[0], ...[lineas[1], lineas[3], lineas[4]].map(l => l.replace('"conf"', '"ig":true,"conf"')), lineas[5]]));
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

// 5) Caso real de Ricardo (15-dic): «Café negro sin azúcar» salía con 851 kcal (las del azúcar) y el jamón con las del cerdo
pg = await abrir('cafe');
await pg.waitForFunction(() => document.querySelector('[data-act=scgo]'), null, { timeout: 8000 }).catch(() => {});
const kcal = async s => parseInt(await pg.textContent(s));
ok(await kcal('#sc-f3') === 2, '5) el café sin azúcar no da ~2 kcal: ' + await pg.textContent('#sc-f3'));
ok(await kcal('#sc-f1') === 73, '5) el jamón de cerdo no usa los valores del jamón: ' + await pg.textContent('#sc-f1'));
ok(await kcal('#sc-k') === 330, '5) total esperado 330 kcal, salió ' + await pg.textContent('#sc-k'));
await pg.fill('.sc-g[data-i="3"]', '440');
ok(await kcal('#sc-k') === 332, '5) duplicar el café no puede sumar más de 2 kcal: ' + await pg.textContent('#sc-k'));
for (const [i, g] of [[0, 120], [1, 100], [2, 70]]) { // cada porción al doble → su línea y el total al doble
  const a = await kcal('#sc-f' + i), t0 = await kcal('#sc-k'); await pg.fill('.sc-g[data-i="' + i + '"]', String(g));
  ok(Math.abs(await kcal('#sc-f' + i) - 2 * a) <= 1 && Math.abs(await kcal('#sc-k') - t0 - a) <= 1, '5) la porción ' + i + ' no recalculó línea y total'); }
await pg.fill('.sc-g[data-i="0"]', '0');
ok(await kcal('#sc-f0') === 0, '5) con 0 g el alimento debe dar 0 kcal');

// 6) Nombres que confundían a la tabla propia: [nombre, kcal/100 g de la IA, p, c, f, kcal esperadas]
const corta = (a, b) => { const i = HTML.indexOf(a); return HTML.slice(i, HTML.indexOf(b, i)); };
const { scFood, localEstimate } = new Function(corta('var FOODS=[', 'var toast=null') + corta('var ALCOH=', 'function scTot') + ';return{scFood,localEstimate}')();
const malos = (L => L.map(([n, k, p, c, f, e]) => [n, scFood({ n, g: 100, kcal: k, p, c, f, fi: 0 }).kcal, e]).filter(x => Math.abs(x[1] - x[2]) > 1))([
  ['Té verde sin azúcar', 1, 0, .2, 0, 1], ['Café preto sem açúcar', 1, .1, 0, 0, 1], ['Black coffee no sugar', 1, .1, 0, 0, 1], ['Coca-Cola Zero', 0, 0, 0, 0, 0], ['Coca-Cola sin azúcar', 0, 0, 0, 0, 0],
  ['Repollo', 25, 1.3, 5.8, .1, 25], ['Espinaca', 23, 2.9, 3.6, .4, 23], ['Papas fritas', 312, 3.4, 41, 15, 312], ['Leche de almendras', 15, .6, .6, 1.1, 15], ['Helado de fresa', 192, 3.2, 28, 8, 192],
  ['Sopa de pollo', 40, 3, 4, 1.3, 40], ['Ron', 231, 0, 0, 0, 231], ['Arroz blanco', 0, 0, 0, 0, 130], ['Agua', 0, 0, 0, 0, 0], ['Pavo', 10, 24, 1, 1, 109],
  ['Eritritol', 0, 0, 100, 0, 0], ['Vino dulce', 160, .1, 14, 0, 160], ['Piña colada', 174, .4, 23, 2, 174], ['Ron', 967, 0, 0, 0, 231], ['Café sin azúcar', 387, 0, 100, 0, 2], ['Café mocha', 90, 3, 12, 3, 90], ['Torta de café sin azúcar', 350, 6, 45, 16, 350], ['Helado de café sin azúcar', 180, 4, 20, 9, 180], ['Mousse de cola zero', 150, 4, 15, 8, 150], ['Café en polvo sin azúcar', 350, 12, 75, 0, 350], ['Quinoa', 502, 4.4, 21, 1.9, 120], ['Soda sugar-free', 0, 0, 0, 0, 0], ['Cocacola zero', 0, 0, 0, 0, 0]]);
ok(!malos.length, '6) valores mal corregidos por la tabla: ' + JSON.stringify(malos));
const escritos = (L => L.map(([t, a, b]) => [t, (localEstimate(t) || {}).kcal, a, b]).filter(x => !(x[1] >= x[2] && x[1] <= x[3])))([
  ['una taza de café sin azúcar', 0, 5], ['café sin leche ni azúcar', 0, 5], ['coffee without sugar', 0, 5], ['café sem açúcar', 0, 5], ['coca cola zero', 0, 0], ['café con azúcar', 20, 30],
  ['vino tinto', 110, 140], ['hamburguesa sin queso, papas', 650, 720], ['2 huevos y 1 arepa', 320, 335], ['200 g de arroz', 260, 260], ['0,5 l de leche', 300, 310], ['1,5 tazas de arroz', 460, 475], ['1/2 taza de arroz', 150, 160], ['½ taza de arroz', 150, 160], ['1 1/2 tazas de arroz', 460, 475],
  ['pan 100% integral', 75, 85], ['yogur griego 0% grasa', 85, 150], ['leche 0 lactosa', 140, 150], ['10 almendras', 60, 80], ['una porción de almendras', 170, 180], ['5 fresas', 15, 25], ['fresas', 45, 50], ['8 oz de pollo', 365, 380],
  ['1 litro de leche', 605, 615], ['copos de avena', 150, 160], ['café con leche', 95, 105], ['café con leche y 2 huevos', 240, 250], ['cocacola zero', 0, 0], ['sugar-free soda', 0, 0], ['gaseosa sin calorías', 0, 0], ['coca cola', 140, 150],
  ['a glass of almond milk', 30, 45], ['ensalada de pollo', 240, 255], ['ensalada', 15, 25], ['descafeinado', 0, 5], ['café sin leche y azúcar', 0, 5], ['chocolate sin azúcar ni leche y café', 0, 5], ['macarrão', 270, 300], ['jamón de cerdo', 25, 35], ['2 tajadas de pan', 155, 165]]);
ok(!escritos.length, '6) comida escrita mal calculada: ' + JSON.stringify(escritos));
ok(!pg.__err.length, '5) errores: ' + pg.__err.join(' | '));
if (process.env.CAPTURA) await pg.evaluate(() => document.querySelector('#sc-l').scrollIntoView()); if (process.env.CAPTURA) await pg.screenshot({ path: process.env.CAPTURA });

// 7) Porciones: escribir mientras la IA sigue analizando, tope de 3000 g, «Corregir» y editar la comida guardada
pg = await abrir('cafe');
await pg.waitForSelector('.sc-g[data-i="0"]', { timeout: 5000 });
await pg.focus('.sc-g[data-i="0"]'); await pg.evaluate(() => document.activeElement.select());
for (const c of '120') { await pg.keyboard.type(c); await pg.waitForTimeout(450); }
await pg.waitForFunction(() => document.querySelector('[data-act=scgo]'), null, { timeout: 8000 }).catch(() => {});
ok(await pg.inputValue('.sc-g[data-i="0"]') === '120' && parseInt(await pg.textContent('#sc-f0')) === 300, '7) se pierden dígitos al escribir durante el análisis: ' + await pg.inputValue('.sc-g[data-i="0"]') + ' g, ' + await pg.textContent('#sc-f0'));
await pg.fill('.sc-g[data-i="2"]', '5000');
ok(await pg.inputValue('.sc-g[data-i="2"]') === '3000', '7) el campo muestra más gramos de los que calcula');
await pg.fill('.sc-g[data-i="2"]', '35'); await pg.click('[data-act=scdel][data-i="1"]');
await pg.fill('#sc-h', 'el queso es mozzarella'); await pg.click('#scfx button');
await pg.waitForTimeout(600);
await pg.waitForFunction(() => document.querySelector('[data-act=scgo]'), null, { timeout: 8000 }).catch(() => {});
const ped = await pg.evaluate(() => JSON.stringify(window.__pedidos[1]));
ok(/Pan integral tajado 120 g, 250 kcal/.test(ped) && /Quitó[^.]*Jamón/.test(ped) && /ig.{1,4}:true/.test(ped) && /el queso es mozzarella/.test(ped) && await pg.inputValue('.sc-g[data-i="0"]') === '120', '7) «Corregir» pierde los gramos editados o no avisa lo quitado');
// 8) Corregir con datos exactos: mandan sobre la tabla y la IA; lo que no se menciona no cambia aunque la IA lo re-estime
await pg.evaluate(() => { window.__resp2 = ['{"plato":"Desayuno"}', '{"n":"Pan integral tajado","ig":true,"g":999,"kcal":400,"p":1,"c":90,"f":4,"fi":1,"conf":0.9,"box":[0.5,0.5,0.3,0.3]}',
  '{"n":"Queso blanco en lonchas","g":40,"kcal":200,"p":0,"c":0,"f":0,"fi":0,"conf":0.9,"box":[0.6,0.2,0.3,0.3]}', '{"n":"Café negro sin azúcar","g":250,"kcal":0,"p":0,"c":0,"f":0,"fi":0,"conf":0.9,"box":[0.1,0.7,0.2,0.2]}', '{"fin":true,"nota":""}']; });
await pg.fill('#sc-h', 'el queso son 40 g y 80 kcal, el café 250 g y 0 kcal'); await pg.click('#scfx button'); await pg.waitForTimeout(600);
await pg.waitForFunction(() => document.querySelector('[data-act=scgo]'), null, { timeout: 8000 }).catch(() => {});
const filas = await pg.evaluate(() => [...document.querySelectorAll('[id^=sc-f]')].filter(e => /^sc-f\d/.test(e.id)).map((e, i) => parseInt(e.textContent) + '/' + document.querySelector('.sc-g[data-i="' + i + '"]').value));
ok(filas.join(' ') === '300/120 80/40 0/250', '8) «Corregir» con datos exactos no los respeta: ' + filas.join(' '));
// 9) «Todo es la mitad menos el café»: cambia lo que la IA no marcó como igual, aunque el usuario lo hubiera editado; dos alimentos con el mismo nombre no se confunden
await pg.evaluate(() => { window.__resp2 = ['{"plato":"Desayuno"}', '{"n":"Pan integral tajado","g":60,"kcal":250,"p":10,"c":43,"f":4,"fi":6}', '{"n":"Queso blanco en lonchas","g":20,"kcal":200,"p":0,"c":0,"f":0,"fi":0}', '{"n":"Café negro sin azúcar","ig":true,"g":1,"kcal":99,"p":0,"c":0,"f":0,"fi":0}', '{"fin":true,"nota":""}']; });
const corrige = async t => { await pg.fill('#sc-h', t); await pg.click('#scfx button'); await pg.waitForTimeout(500); await pg.waitForFunction(() => document.querySelector('#sc-h'), null, { timeout: 8000 }).catch(() => {}); };
const lista = () => pg.evaluate(() => [...document.querySelectorAll('.sc-g')].map(e => parseInt(document.querySelector('#sc-f' + e.dataset.i).textContent) + '/' + e.value).join(' '));
await corrige('todo es la mitad menos el café'); ok(await lista() === '150/60 40/20 0/250', '9) «todo es la mitad menos el café»: ' + await lista());
await pg.evaluate(() => { window.__resp2 = window.__resp2.slice(0, 2); }); await corrige('el queso es fresco'); ok(await lista() === '150/60 40/20 0/250', '9) una respuesta cortada borra alimentos: ' + await lista());
await pg.evaluate(() => { window.__cae = 1; }); await corrige('el pan es blanco'); ok(await lista() === '150/60 40/20 0/250', '9) si «Corregir» falla por red se pierde la lista: ' + await lista());
await pg.click('[data-act=scgo]'); await pg.waitForTimeout(200); await pg.click('[data-act=pendadd]'); await pg.waitForTimeout(300);
const ult = () => pg.evaluate(() => JSON.parse(localStorage.getItem('mt-state')).meals.slice(-1)[0]);
const m0 = await ult(); await pg.evaluate(() => document.querySelector('[data-m="meals"],[data-m="meal"]').click()); await pg.waitForTimeout(200);
if (!await pg.$('[data-mi]')) { await pg.click('[data-m="meals"]'); await pg.waitForTimeout(200); }
await pg.evaluate(() => [...document.querySelectorAll('[data-mi]')].sort((a, b) => b.dataset.mi - a.dataset.mi)[0].click()); await pg.waitForTimeout(200);
await pg.click('[data-mx="2"]'); await pg.click('[data-act=msave]'); await pg.waitForTimeout(200);
const m1 = await ult(); ok(m1.k === 2 * m0.k && m1.it[0].g === 2 * m0.it[0].g, '7) editar la comida guardada no escala kcal y gramos: ' + JSON.stringify([m0, m1]));
ok(!pg.__err.length, '7) errores: ' + pg.__err.join(' | '));

await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Escáner en vivo: alimentos uno por uno con cajas, tabla propia, gramos editables, revisión y cupo agotado.');
