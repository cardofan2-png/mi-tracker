// Comida escrita que mezcla alimentos de la tabla y otros que no están («200 g de pollo y 1 porción de mazamorra»):
// pregunta a la IA si se puede; si no, guarda lo reconocido y avisa qué NO contó. Y cantidades que no lo son («pizza 4 quesos»).
// Uso: node tests/medianos-texto.mjs   (requiere playwright con chromium; la IA está simulada)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const MS_AI = HTML.match(/var MS_AI='([^']+)'/)[1];
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let modo = 'ok', n = 0; const errs = [];
async function abrir(lang, st = {}) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota' })).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  await p.route(MS_AI + '**', r => {
    const cupo = { premium: modo.startsWith('premium'), usados: 1, max: 5, fotos: { usados: 0, max: 1 } }, j = (status, o) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify({ cupo, ...o }) });
    if (r.request().method() !== 'POST') return j(200, { disponible: true });
    n++;
    if (modo === 'sinred' || modo === 'premium-sinred') return r.abort('failed');
    if (modo === 'sincupo') return j(429, { error: { message: 'LIMIT' } });
    j(200, { content: [{ type: 'text', text: '{"nombre":"Plato IA","kcal":777,"proteina_g":60,"carbohidratos_g":50,"grasas_g":9,"fibra_g":2}' }], stop_reason: 'end_turn' });
  });
  await p.addInitScript(s => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); localStorage.setItem('mt-state', JSON.stringify(s)); localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.co', uid: 'u', tok: 't', ref: 'r', exp: Date.now() + 36e5 })); },
    { _t: Date.now(), onb: true, lang, units: 'met', name: 'M', legal: true, iaOk2: 1, uid: 'u', prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'none' }, ...st });
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev && document.querySelector('[data-tab]')); await p.waitForTimeout(400); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c);
// Escribe en «Agregar comida» y devuelve la comida guardada, las consultas a la IA y el aviso
async function escribe(p, t) {
  await ev(p, `S.meals=[];toast=null;modal='meal';render()`); const n0 = n;
  await p.evaluate(t => { document.getElementById('f-n').value = t; document.querySelector('[data-act=meal]').click(); }, t);
  await p.waitForFunction(() => window.__ev('S.meals.length'), null, { timeout: 5000 }).catch(() => {});
  return { ...(await ev(p, 'S.meals[0]')), ia: n - n0, aviso: await p.evaluate(() => document.querySelector('#toast')?.innerText || '') };
}
const K = async (p, casos) => { for (const [t, a, z] of casos) { const k = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(k >= a && k <= z, `«${t}»: ${k} kcal, esperado ${a}–${z}`); } };

// 1) Con un alimento desconocido aparte: una sola consulta a la IA. Sin él (relleno, condimentos, adjetivos, marcas, verduras): ninguna
const MIX = { es: ['200 g de pollo y 1 porción de mazamorra', '200 g de pollo 1 porción de mazamorra', 'arepa con hogao'], en: ['200 g of chicken and a bowl of grits', 'chicken with quinoa'], pt: ['200 g de frango e 1 porção de farofa', '2 ovos com tapioca'] };
const NO = { es: ['almuerzo: 200 g de pollo asado, con hielo y sin sal', 'hoy comí con mi mamá 2 huevos y un poco de arroz', 'yogur alpina y café con canela', 'pollo, bien cocido y frito', 'pan con mantequilla y cebolla', '2 huevos de 60 g', 'pizza 4 quesos', '1 coca cola 350 ml y agua'],
  en: ['lunch: grilled chicken with ice, no salt', 'bread & butter', 'tea with lemon', '2 scrambled eggs with salt and pepper', 'four cheese pizza'], pt: ['almoço: frango grelhado com limão, sem sal', 'um pouco de arroz e água com gelo', 'pizza quatro queijos'] };
const AV = { es: /No conté: mazamorra\. Guardé solo 330 kcal/, en: /Not counted: grits\. I saved only 330 kcal/, pt: /Não contei: farofa\. Salvei só 330 kcal/ }, NOM = { es: '(sin contar: mazamorra)', en: '(not counted: grits)', pt: '(sem contar: farofa)' };
for (const L of ['es', 'en', 'pt']) {
  modo = 'ok'; let p = await abrir(L), r;
  for (const t of MIX[L]) { r = await escribe(p, t); ok(r.ia === 1 && r.k === 777, `${L} «${t}»: ${r.ia} consultas, ${r.k} kcal (esperado 1 y 777)`); }
  for (const t of NO[L]) { r = await escribe(p, t); ok(r.ia === 0 && r.k > 0 && r.k !== 777, `${L} «${t}»: ${r.ia} consultas, ${r.k} kcal (esperado 0 consultas)`); }
  // 2) Sin cupo, sin red o Premium sin red: guarda lo reconocido y dice qué no contó, en el aviso y en el nombre
  for (modo of ['sincupo', 'sinred', 'premium-sinred']) { r = await escribe(p, MIX[L][0]); ok(r.k === 330 && AV[L].test(r.aviso) && r.n.endsWith(NOM[L]), `${L} ${modo}: ${JSON.stringify(r)}`); }
  await p.context().close();
  // 3) Sin permiso de IA: ninguna consulta y el mismo aviso
  modo = 'ok'; p = await abrir(L, { iaOk2: 0 }); r = await escribe(p, MIX[L][0]);
  ok(r.ia === 0 && r.k === 330 && AV[L].test(r.aviso), `${L} sin permiso: ${JSON.stringify(r)}`);
  if (process.env.CAPTURA && L === 'es') await p.screenshot({ path: process.env.CAPTURA });
  if (L === 'es') { r = await escribe(p, 'pan con mantequilla y cebolla'); ok(/No conté: cebolla/.test(r.aviso), 'La verdura que no se suma no se avisa: ' + r.aviso);
    r = await escribe(p, 'arroz y puré de maíz <b>'); ok(/No conté: puré de maíz/.test(r.aviso), 'El aviso pierde las tildes: ' + r.aviso);
    r = await escribe(p, '200 g de pollo'); ok(!/No conté/.test(r.aviso) && r.n === '200 g de pollo', 'Aviso de más en una comida completa: ' + JSON.stringify(r));
    // Número pegado a una palabra desconocida (antes: excepción y no guardaba, o la omitía sin avisar)
    for (const [x, q] of [['pollo y hummus2cdas', /No conté: hummus/], ['arroz y mazamorra200g', /No conté: mazamorra/], ['arroz con abc_def', /No conté: abc_def/], ['pan con nutella2', /No conté: nutella/]]) { r = await escribe(p, x); ok(r.k > 0 && q.test(r.aviso), `«${x}»: ${JSON.stringify(r)}`); }
    r = await escribe(p, 'arroz y mazamorra, hogao, changua, masato, champus, bofe'); ok(/…\. Guardé/.test(r.aviso), 'Aviso sin límite: ' + r.aviso);
    const ia = await p.evaluate(L => L.map(x => [x, window.__ev(`localEstimate(${JSON.stringify(x)})`)]).filter(x => !x[1] || x[1].ia).map(x => x[0]), ['pollo con mi esposo', 'chicken with my husband and kids', 'frango com arroz e meu marido', 'arroz con pollo y nada más', 'pollo, arroz, etc', 'pollo con arroz, repetí', 'huevos con picante', 'papas con ketchup', 'eggs with hot sauce', 'arepa con ají']);
    ok(!ia.length, 'Gastaría IA sin ser comida: ' + ia.join(' | '));
    // 4) Números que son variedad, y cantidades después del alimento
    await K(p, [['pizza 4 quesos', 285, 300], ['1 pizza 4 quesos', 285, 300], ['2 pizzas 4 quesos', 580, 590], ['pizza con 4 quesos', 285, 300], ['pizza cuatro estaciones', 285, 300], ['four cheese pizza', 285, 300], ['pizza quatro queijos', 285, 300], ['4 pizzas', 1165, 1175], ['pizza 4 porciones', 1165, 1175], ['pizza y 4 quesos', 645, 660],
      ['café 1 taza pan 1 tajada', 80, 84], ['café una taza pan una tajada', 80, 84], ['coffee 1 cup bread 1 slice', 80, 84], ['café 1 xícara pão 1 fatia', 80, 84], ['pollo 200 g arroz 100 g', 455, 465], ['leche 1 vaso de leche', 145, 148], ['rice with chicken', 440, 446], ['coffee with a splash of milk', 10, 20], ['café con un chorrito de leche', 10, 20], ['latte with whole milk', 98, 104], ['pizza con queso', 285, 300], ['burger with cheese', 640, 655]]); }
  await p.context().close();
}
await b.close();
ok(!errs.length, 'Excepciones: ' + errs);
if (fallas.length) { console.error('✘ Comida escrita mixta: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Comida escrita mixta: la IA completa lo que la tabla no conoce, sin gastar en relleno; sin IA avisa qué no contó; variedades y cantidades al final (es/en/pt).');
