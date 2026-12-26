// Editar comida: la misma tarjeta del escáner, alimento por alimento. Uso: node tests/editar-comida.mjs (CAPTURA=carpeta para guardar imágenes)
import { chromium, devices } from 'playwright';
import { readFileSync } from 'node:fs';
// Las funciones de la app viven en un cierre: la copia de prueba abre una rendija para llamarlas
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const ev = (p, f, x) => p.evaluate(([f, x]) => window.__ev('(' + f + ')')(x), [f.toString(), x]);
const DEMO = JSON.parse(readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8'));
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
async function abrir(extra = {}, dev = 'iPhone 15', ancho) {
  const ctx = await b.newContext({ ...devices[dev], ...(ancho ? { viewport: { width: ancho, height: 720 } } : {}) });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
  await ctx.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto('http://localhost/'); await p.evaluate(s => { localStorage.clear(); localStorage.setItem('mt-state', s); }, JSON.stringify({ ...DEMO, ...extra }));
  await p.reload(); await p.waitForTimeout(600); return p;
}
const pon = async (p, m) => { await ev(p, m => { S.meals = [{ _id: 'z', d: today(), t: '09:47', ...m }]; modal = 'meals'; render(); }, m); await p.click('.sheet [data-mi]'); await p.waitForTimeout(80); };
const comida = p => ev(p, () => S.meals[0]);
const guarda = async p => { await p.click('[data-act=msave]'); await p.waitForTimeout(80); return comida(p); };
const kc = p => p.evaluate(() => parseInt(document.querySelector('#sc-k').textContent));
const filas = p => p.evaluate(() => [...document.querySelectorAll('.scr')].map((e, i) => document.querySelector('#sc-b' + i).textContent + '|' + e.querySelector('.sc-g').value + '|' + parseInt(document.querySelector('#sc-f' + i).textContent)));
const foto = async (p, n) => { if (process.env.CAPTURA) await p.screenshot({ path: process.env.CAPTURA + '/' + n + '.png' }); };

// 1) Caso de Ricardo: comida vieja, solo con nombre y total → alimentos separados que suman lo mismo
let p = await abrir(), m;
const W = { n: 'Wafle de buñuelos 150 g, 2 huevos', k: 517, p: 25, c: 46, f: 28, fi: 1 };
await pon(p, W); await foto(p, '1-lista');
let f = await filas(p);
ok(f.length === 2 && /^Wafle de buñuelos\|150\|/.test(f[0]) && /^Huevos\|100\|/.test(f[1]) && await kc(p) === 517, '1) no separa los alimentos: ' + JSON.stringify(f));
ok(await p.inputValue('#sc-n') === W.n && await p.getAttribute('[data-mx="1"]', 'aria-pressed') === 'true', '1) nombre completo o ×1 sin marcar');
m = await guarda(p); ok(['k', 'p', 'c', 'f', 'fi'].every(k => m[k] === W[k]) && m.n === W.n && m.t === '09:47', '1) guardar sin cambios altera la comida: ' + JSON.stringify(m));
// 2) Gramos de uno solo: cambia ese y el total; el otro no
await p.click('.sheet [data-mi]'); const a = await filas(p);
await p.fill('.sc-g[data-i="0"]', '75'); f = await filas(p);
ok(f[1] === a[1] && Math.abs(+f[0].split('|')[2] * 2 - +a[0].split('|')[2]) <= 1, '2) cambiar un alimento toca al otro: ' + JSON.stringify([a, f]));
ok(/75 g/.test(await p.inputValue('#sc-n')), '2) el nombre conserva los gramos viejos');
// 3) Abrir un alimento y corregir nombre y valores
await p.click('[data-act=scopen][data-i="1"]'); await foto(p, '2-abierto');
await p.fill('[data-k=n]', 'Huevos fritos'); await p.fill('[data-k=kcal]', '180'); await p.fill('[data-k=f]', '14,5');
f = await filas(p); ok(/^Huevos fritos\|100\|180$/.test(f[1]), '3) no aplica los valores del alimento: ' + f[1]);
const t3 = await kc(p); m = await guarda(p);
ok(m.k === t3 && m.it.length === 2 && m.it[1].n === 'Huevos fritos' && m.it[1].v[0] === 180 && m.it[1].v[3] === 14.5, '3) no se guardó: ' + JSON.stringify(m));
await p.click('.sheet [data-mi]'); ok((await filas(p)).join() === f.join() && await kc(p) === t3, '3) al reabrir cambia: ' + await filas(p));
// 4) Porción: sobre la cantidad original
await p.click('[data-mx="2"]'); await p.click('[data-mx="0.5"]'); await p.click('[data-mx="2"]');
ok(Math.abs(await kc(p) - 2 * t3) <= 1, '4) ×2, ×½, ×2 no es ×2'); await p.click('[data-mx="1"]'); ok(await kc(p) === t3, '4) ×1 no vuelve');
await p.click('[data-mx="2"]'); await p.fill('.sc-g[data-i="1"]', '120'); await p.click('[data-mx="1"]'); ok(/\|120\|/.test((await filas(p))[1]), '4) ×1 reduce lo corregido después de ×2'); await p.click('.mx'); await ev(p, () => { modal = 'meals'; render(); }); await p.click('.sheet [data-mi]');
// 5) Agregar, quitar y cerrar sin guardar
await p.fill('#sc-a', '1 arepa'); await p.click('#scadd button'); await p.waitForTimeout(80);
ok((await filas(p)).length === 3 && /^Arepa\|/.test((await filas(p))[2]) && await kc(p) > t3, '5) no agrega el alimento: ' + await filas(p));
await p.fill('#sc-a', 'zzqwk'); await p.click('#scadd button'); await p.waitForTimeout(80);
ok(await p.$('.sce [data-k=kcal]') && /No reconocí ese alimento/.test(await p.innerText('.sheet')), '5) un alimento desconocido no pide sus valores');
await p.fill('.sce [data-k=kcal]', '90'); await p.click('[data-act=scdel][data-i="0"]'); ok((await filas(p)).length === 3, '5) no quita');
await p.click('.mx'); m = await comida(p); ok(m.k === t3 && m.it.length === 2, '5) cerrar sin guardar cambió la comida');
await ev(p, () => { modal = 'meals'; render(); }); await p.click('.sheet [data-mi]'); ok((await filas(p)).length === 2, '5) reabrir muestra lo descartado');
for (let i = 0; i < 2; i++) await p.click('[data-act=scdel][data-i="0"]');
ok(!await p.$('[data-act=msave]') && await kc(p) === 0, '5) deja guardar una comida sin alimentos');
// 6) Escaneada con una versión anterior (it sin valores), porción y azúcar/sodio
await pon(p, { n: 'Bandeja', k: 600, p: 30, c: 70, f: 20, fi: 8, az: 10, na: 900, it: [{ n: 'Arroz blanco', g: 150 }, { n: 'Salsa rara', g: 50 }, { n: 'Huevo frito', g: 50 }] });
ok((await filas(p)).length === 3 && await kc(p) === 600, '6) escaneo viejo: ' + await filas(p));
await p.click('[data-mx="0.5"]'); m = await guarda(p); ok(m.k === 300 && m.az === 5 && m.na === 450 && m.n === 'Bandeja' && m.it[0].g === 75, '6) porción ×½: ' + JSON.stringify(m));
// 7) Un solo alimento sin gramos conocidos: se mide en porciones; nombres con ×N y «sin contar»
await pon(p, { n: 'Almuerzo de la abuela', k: 700, p: 40, c: 60, f: 30, fi: 5 }); f = await filas(p);
ok(f.join() === 'Almuerzo de la abuela|1|700' && await p.$('.sce'), '7) comida única: ' + f); await foto(p, '3-unica');
await p.fill('.sc-g', '1,5'); ok(await kc(p) === 1050, '7) 1,5 porciones: ' + await kc(p)); m = await guarda(p); ok(m.k === 1050 && m.n === 'Almuerzo de la abuela', '7) ' + JSON.stringify(m));
await p.click('.sheet [data-mi]'); ok((await filas(p)).join() === 'Almuerzo de la abuela|1,5|1050', '7) reabrir porciones: ' + await filas(p));
await pon(p, { n: '2 huevos y 1 arepa (×2)', k: 600, p: 30, c: 60, f: 24, fi: 4 }); f = await filas(p); ok(f.length === 2 && /\|200\|/.test(f[0]) && await kc(p) === 600, '7) «(×2)»: ' + f);
for (const x of [{ n: '', k: 0 }, { n: '2 huevos y 1 arepa', k: 0 }, { n: 'a', k: 100, it: [] }, { n: 'a', k: 100, it: [{ n: 'Arroz', g: 0 }] }, { n: 'a', k: 100, it: [null, 3, { g: 'x' }] }, { n: '<img src=x onerror=alert(1)> 2 huevos, 1 arepa', k: 300, p: 9 }]) { await ev(p, x => { x = sano({ meals: [{ ...x, d: today() }] }).meals[0]; SC = null; tmp.mid = 'q'; x._id = 'q'; S.meals = [x]; modal = 'medit'; render(); }, x); ok(await kc(p) === x.k && !/NaN|undefined/.test(await p.innerText('.sheet')), '7) dato raro: ' + JSON.stringify(x) + await p.innerText('.sheet')); }
// 8) Lo guardado por texto y por IA trae alimentos; una lista incompleta no se usa
const s8 = await ev(p, () => ({ t: mealFrom(localEstimate('200 g de arroz con 2 huevos y café sin azúcar'), 'x'), i: mealFrom({ nombre: 'W', kcal: 500, alimentos: [{ nombre: 'Wafle', g: 150, kcal: 350, proteina_g: 12, carbohidratos_g: 45, grasas_g: 18, fibra_g: 1 }, { nombre: 'Huevos', g: 100, kcal: 150 }] }, 'x'), z: mealFrom({ nombre: 'W', kcal: 500, alimentos: [{ nombre: 'Wafle' }] }, 'x') }));
ok(s8.t.it.map(x => x.n + x.g).join() === 'Arroz200,Huevos100,Café' + s8.t.it[2].g && s8.i.k === 500 && s8.i.it.length === 2 && s8.i.it[0].v[0] === 233.33 && !s8.z.it && s8.z.k === 500, '8) ' + JSON.stringify(s8));
// 9) La nube: la lista se suelta a los 14 días, y eso no cuenta como cambio (si no, se sube todo cada minuto)
const s9 = await ev(p, () => { const v = [{ n: 'A', g: 1, v: [1, 2, 3, 4, 5] }], m = { _id: 'q', _m: 5, d: '2020-01-01', t: '08:00', n: 'A', k: 1, it: v }, x = sano({ meals: [JSON.parse(JSON.stringify(m)), { d: today(), it: v }, { d: '2020-01-01', it: [{ n: 'A', g: 1 }] }] });
  const s = JSON.parse(JSON.stringify(S)); s.meals = [m]; s.waterT = {}; syMarca(s, null, Date.now()); const c = sano(JSON.parse(JSON.stringify(s))); syMarca(c, null, Date.now()); return [x.meals[0].it, x.meals[1].it[0].v.length, x.meals[2].it.length, syCan(syFusion(s, c)) === syCan(c)]; });
ok(s9[0] == null && s9[1] === 5 && s9[2] === 1 && s9[3], '9) ' + JSON.stringify(s9));
// 11) Abrir y guardar sin tocar conserva todo, en muchas combinaciones
const s11 = await ev(p, () => { const A = ['queso', '1 banano', 'papa', '2 huevos', '1 arepa', '100 g de arroz', 'pollo 120 g', 'aguacate', 'zzqwk'], mal = []; let n = 0;
  A.forEach(a => A.forEach(b => A.forEach(c => { const r = localEstimate([a, b, c].join(', ')); if (!r) return; const m = mealFrom(r, 'x'); [m, { ...m, it: undefined }, { ...m, k: m.k + 37, f: m.f + 3 }].forEach(m => { n++; SC = scDe(m); const t = scTot(); if (['k', 'p', 'c', 'f', 'fi'].some(k => t[k] !== m[k])) mal.push([m.n, m, t]); }); }))); SC = null; return [n, mal.length, mal[0]]; });
ok(s11[0] > 2000 && !s11[1], '11) guardar sin tocar cambia valores: ' + JSON.stringify(s11));
// 12) Nombres de la persona con números no se tocan; las listas con cantidades sí
for (const [n, esp] of [['Combo 1: papas y gaseosa', 0], ['Pizza 4 quesos', 0], ['Mis 2 huevos y arepa ricos', 0], ['2 huevos y 1 arepa (sin contar: salsa rara)', 0], ['2 huevos y 1 arepa', 1], ['arroz 200 g, 2 huevos', 1]]) {
  await pon(p, { n, k: 400, p: 20, c: 40, f: 15, fi: 2 }); await p.click('[data-mx="2"]'); ok((await p.inputValue('#sc-n') !== n) === !!esp, '12) nombre «' + n + '» → ' + await p.inputValue('#sc-n')); await p.click('.mx'); }
const noms = await ev(p, () => ['desayuné 2 huevos con arepa', 'I had 2 eggs', 'half a cup of rice', 'jugo de 2 naranjas', 'comí una hamburguesa'].map(t => localEstimate(t).it.map(x => x.n).join('|')));
ok(noms.join() === 'Huevos|Arepa,Eggs,Rice,Jugo de naranjas,Hamburguesa', '12) nombres de alimentos: ' + noms);
// 13) Sin IA, lo conocido entra y lo desconocido queda para llenar; azúcar y sodio no crecen por lo agregado
await pon(p, { n: 'Cena', k: 400, p: 20, c: 40, f: 15, fi: 2, az: 10, na: 900 }); await p.fill('#sc-a', '2 huevos y zzqwk'); await p.click('#scadd button'); f = await filas(p);
ok(f.length === 3 && /^Huevos\|100\|143/.test(f[1]) && /^Zzqwk\|1\|0/.test(f[2]) && await p.$('.sce .alert'), '13) mezcla: ' + f); m = await guarda(p); ok(m.k === 543 && m.az === 10 && m.na === 900, '13) ' + JSON.stringify(m));
// 14) Con la IA lenta: se sigue escribiendo, no se pierde el foco ni se puede guardar a medias
await ev(p, () => { S.iaOk2 = 1; llm = { json: () => new Promise(r => { window.__ia = r; }) }; }); await pon(p, W); await p.fill('#sc-a', 'zzqwk'); await p.click('#scadd button');
ok(await p.isDisabled('[data-act=msave]') && await p.isDisabled('#scadd button'), '14) deja guardar mientras calcula');
await p.click('[data-act=scopen][data-i="0"]'); await p.fill('[data-k=n]', ''); await p.focus('[data-k=n]'); await p.keyboard.type('Waf'); await p.evaluate(() => window.__ia({ nombre: 'Z', kcal: 200, alimentos: [{ nombre: 'Caldo', g: 250, kcal: 200, proteina_g: 10 }] })); await p.waitForTimeout(80); await p.keyboard.type('le');
f = await filas(p); ok(/^Wafle\|/.test(f[0]) && f[2] === 'Caldo|250|200' && !await p.isDisabled('[data-act=msave]'), '14) la respuesta interrumpe lo escrito: ' + f);
// 16) Teclado: tras «Agregar» el foco no cae en ×½; si la IA falla mientras se escribe en otro alimento, nada se mueve; sin cambios, el sodio no baja
await pon(p, W); await p.fill('#sc-a', '1 arepa'); await p.focus('#sc-add'); await p.keyboard.press('Enter'); await p.waitForTimeout(80); ok(await p.evaluate(() => document.activeElement.id) === 'sc-add', '16) el foco salta tras Agregar'); const k16 = await kc(p); await p.keyboard.press('Enter'); ok(await kc(p) === k16, '16) otro Enter cambia la porción');
await ev(p, () => { llm = { json: () => new Promise((_, n) => { window.__no = n; }) }; }); await p.fill('#sc-a', 'zzqwk'); await p.click('#sc-add'); await p.click('[data-act=scopen][data-i="0"]'); await p.fill('[data-k=n]', ''); await p.focus('[data-k=n]'); await p.keyboard.type('Waf');
const y0 = await p.evaluate(() => document.querySelector('.sheet').scrollTop); await p.evaluate(() => window.__no({})); await p.waitForTimeout(80); await p.keyboard.type('le'); f = await filas(p);
ok(/^Wafle\|/.test(f[0]) && /^zzqwk\|1\|0/.test(f[3]) && await p.evaluate(() => document.querySelector('.sheet').scrollTop) === y0 && !await p.isDisabled('[data-act=msave]'), '16) la IA caída interrumpe: ' + f);
await p.focus('.sc-g[data-i="0"]'); await p.evaluate(() => document.querySelector('[data-mx="2"]').click()); ok(/\|300\|/.test((await filas(p))[0]), '16) ×2 con el foco en los gramos muestra el valor viejo');
await p.focus('.sc-g[data-i="0"]'); await p.evaluate(() => document.querySelector('[data-act=scdel][data-i="0"]').click()); ok(/^Huevos\|200\|/.test((await filas(p))[0]), '16) al quitar, otro alimento muestra gramos ajenos: ' + await filas(p));
await pon(p, { n: 'x', it: undefined, ...await ev(p, () => mealFrom(localEstimate('queso y 1 banano'), 'x')), na: 900 }); for (let i = 0; i < 3; i++) { m = await guarda(p); await p.click('.sheet [data-mi]'); } ok(m.na === 900, '16) el sodio baja solo: ' + m.na);
// 15) Borrada en otro equipo: avisa y no revive
await ev(p, () => { S.meals = []; }); await p.click('[data-act=msave]'); ok(await ev(p, () => S.meals.length === 0 && /otro equipo/.test(document.body.innerText)), '15) no avisa que la comida ya no existe');
ok(!p.errs.length, 'errores: ' + p.errs);
// 10) Idiomas, oscuro y pantallas angostas
for (const [lang, w, th] of [['en', 320, 'dark'], ['pt', 360, 'light'], ['es', 320, 'light'], ['es', 412, 'dark']]) {
  p = await abrir({ lang, theme: th }, 'iPhone 15', w); await pon(p, W); await p.click('[data-act=scopen][data-i="0"]');
  const o = await p.evaluate(() => { const s = document.querySelector('.sheet'); return { x: s.scrollWidth - s.clientWidth, chicos: [...s.querySelectorAll('.scr button,.scr input,#scadd button')].filter(e => e.getBoundingClientRect().height < 43.5).length, t: s.innerText }; });
  ok(o.x <= 0 && !o.chicos, '10) ' + lang + ' ' + w + ': se sale o botones pequeños ' + JSON.stringify([o.x, o.chicos]));
  if (lang !== 'es') ok(!/Editar comida|Otro \(|Separé|Guardar|Calorías/.test(o.t) && !/Otro \(/.test(await p.getAttribute('#sc-a', 'placeholder')), '10) sin traducir en ' + lang + ': ' + o.t);
  if (lang !== 'es') { await pon(p, { n: 'Ensalada, Agua', k: 50 }); ok(await p.inputValue('#sc-n') === 'Ensalada, Agua', '10) traduce el nombre de la persona'); }
  await foto(p, '4-' + lang + w + th); ok(!p.errs.length, '10) errores: ' + p.errs);
}
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Editar comida: cada alimento por separado, nombre, gramos, valores, porción, agregar, quitar y comidas antiguas.');
