// Comida escrita que se calculaba mal (noche del 17-dic-2026): horas con minutos, dictado sin comas, medidas sumadas,
// «100 calorie», pulgadas, vasos de agua, «às 12», platos nuevos. Cada caso falló antes del arreglo, salvo los marcados como guardia.
// Uso: node tests/noche-comida.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
// Las funciones de la app viven en un cierre: la copia de prueba abre una rendija para llamarlas
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota' })).newPage(), errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
await p.addInitScript(s => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); localStorage.setItem('mt-state', JSON.stringify(s)); },
  { _t: Date.now(), onb: true, lang: 'es', units: 'met', name: 'M', legal: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'none' } });
await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev && document.querySelector('[data-tab]'));
const ev = c => p.evaluate(c => window.__ev(c), c), est = t => ev(`localEstimate(${JSON.stringify(t)})`);
const K = async (L, casos, m) => { await ev(`S.lang='${L}'`); for (const [t, k] of casos) { const r = await est(t); ok(r && Math.abs(r.kcal - k) <= 2, `${m} (${L}) «${t}»: ${r && r.kcal} kcal, esperado ${k}`); } };

// 1) Arreglos
await K('es', [['huevos ocho y media tres arepas', 624], ['huevos 8 y media 3 arepas', 624], ['huevos 1 y cuarto arepa', 256], ['queso a las 2 arepas', 458], ['a las 8 y 15 comí pan', 80], ['a las 8 y 15 2 huevos', 143], ['8 y 30 arroz', 195], ['a las 8 y 15 huevos', 72],
  ['1 taza y cuarto de arroz', 390], ['1 taza y un cuarto de arroz', 390], ['1 taza y 1/2 de arroz', 468], ['1 y 1/2 tazas de arroz', 468], ['1 taza y 2 cdas de arroz', 348], ['taza y media de arroz', 468], ['libra y media de carne', 1703], ['1 vaso de leche de 1 litro', 146],
  ['1 yogur bajo en grasa 200 g', 122], ['1 yogur alto en proteína 200 g', 122], ['1 pollo 200 g limón', 330], ['1 arepa 1 vaso de agua', 184], ['una arepa un vaso de agua', 184], ['1 scoop de proteína 1 vaso de agua', 120],
  ['1 coca cola 400', 168], ['1 hamburguesa 1/4 libra', 434], ['dos hamburguesas de 1/4 libra', 869], ['dos huevos una arepa', 327], ['comí dos huevos', 143], ['tres huevos dos tostadas un jugo de naranja', 482], ['dos arepas de 100 g', 460],
  ['2 chorritos de leche', 24], ['pizza de 10 pulgadas', 1162], ['2 tajadas de pizza de 14 pulgadas', 585], ['perro caliente', 242], ['sándwich de jamón y queso', 352], ['sándwich de jamón, queso y tomate', 352], ['sándwich de 2 huevos', 352], ['sándwich de jamón y café', 354],
  ['malteada de fresa', 357], ['lasaña', 370], ['una tajada de lasaña', 370], ['lasaña de carne y queso', 370], ['arepa de huevo', 256], ['2 arepas de huevo', 511], ['un vaso de leche al uno por ciento', 146]], 'Arreglo');
await K('en', [['100 calorie cookies', 100], ['two 100 calorie cookies', 200], ['2 100-calorie cookies', 200], ['one hundred fifty calorie yogurt', 150], ['a 1,000 calorie burger', 1000], ['two ten inch pizzas', 2325], ['half a 12 inch pizza', 837], ['6 inch tortilla', 150],
  ['two twelve oz beers', 293], ['2 12 oz beers', 293], ['half a 12 oz beer', 73], ['latte with milk chocolate', 336], ['hot dog', 242], ['2 hot dogs and 1 coke', 631], ['ham and cheese sandwich', 352], ['chicken sandwich', 352], ['ice cream sandwich', 166], ['peanut butter and jelly sandwich', 404],
  ['milkshake', 357], ['strawberry milkshake', 357], ['beef lasagna', 370], ['cheese pizza', 293], ['two eggs one toast', 223], ['1 toast 1 glass of water', 80], ['1 cup and a quarter of rice', 390], ['1 yogurt low fat 200 g', 122], ['1/4 lb burger', 434]], 'Arreglo');
await K('pt', [['comi as duas bananas', 214], ['almocei às 12 arroz', 195], ['almocei as 12 arroz', 195], ['às 8 e 15 comi pão', 80], ['às 12h30 arroz com frango', 443], ['jantei às 8 ovos', 72], ['2 col de sopa de aveia', 109], ['2 col de sopa de azeite', 248], ['aveia 2 col de sopa', 109], ['2 col de chá de açúcar', 39],
  ['4 colheres de sopa de arroz 2 de feijão', 108], ['dois ovos um pão', 223], ['2 pães', 159], ['1 xícara e um quarto de arroz', 390], ['1 pão 1 copo de água', 80], ['cachorro-quente', 242], ['sanduíche de presunto e queijo', 352], ['milk shake de morango', 357], ['lasanha', 370]], 'Arreglo');
// 2) Guardias: lo que ya estaba bien y un arreglo de más rompería
await K('es', [['Café negro sin azúcar 250 g', 3], ['café negro sin azúcar', 2], ['a las 8 y 2 huevos', 143], ['1 pan y 15 almendras', 184], ['a las 8 y 10 almendras', 69], ['huevos 1 y media arepa', 348], ['queso a las 8 arepas', 274], ['arroz 1 taza y 2 cdas de aceite', 560], ['1 taza de café y 2 cdas de azúcar', 110], ['1 vaso con 2 cdas de avena', 109],
  ['arroz 100 y 1/2 aguacate', 210], ['1 vaso de leche de 500 ml', 305], ['1 yogur proteína 20 g', 92], ['1 arepa carbohidratos 30 g', 184], ['1 pollo 10 g de ajo', 248], ['1 vaso de agua con azúcar', 19], ['1 vino 2019', 128], ['1 pollo 200', 248], ['1/4 libra de hamburguesa', 288], ['jugo de dos naranjas', 108], ['un pan 7 granos', 80],
  ['pan sándwich', 80], ['jamón y queso', 119], ['arepa con huevo', 256], ['150 g de arepa de huevo', 345], ['un chorrito de leche', 12], ['sándwich de jamón y dos huevos', 495]], 'Guardia');
await K('en', [['latte with milk', 101], ['latte with whole milk', 101], ['chocolate milk', 146], ['12 oz beer', 146], ['2 eggs 4 oz ham', 308], ['1 egg and a quarter cup of rice', 150], ['100 calories cookies', 100], ['2 slices of sandwich bread', 159], ['0 calorie soda', 0]], 'Guardia');
await K('pt', [['as 2 bananas', 214], ['às 8 comi 2 ovos', 143], ['1 colher de sopa de azeite', 124], ['às 10 e 2 ovos', 143]], 'Guardia');
// 3) Lo que no está en la tabla se avisa (antes «dos huevos una mazamorra» callaba la mazamorra) y una variedad no es otro alimento
await ev("S.lang='es'");
for (const [t, f] of [['dos huevos una mazamorra', 'mazamorra'], ['una arepa una mazamorra', 'mazamorra'], ['un café un chocolate', 'chocolate']]) { const r = await est(t); ok(r && r.ia && r.falta.join() === f, `«${t}» no avisa: ${JSON.stringify(r && r.falta)}`); }
for (const t of ['hot dog', '2 hot dogs y 1 coca', '1 hamburguesa dos carnes', 'una pizza dos ingredientes', 'un pan siete cereales', 'un café dos veces al día']) { const r = await est(t); ok(r && !r.falta.length, `«${t}» avisa de más: ${JSON.stringify(r && r.falta)}`); }
ok(await est('2 col de sopa') === null, '«2 col de sopa» sin alimento inventa un número');
// 4) Nombres: con tildes, comas y sin las marcas internas
for (const [t, n] of [['sándwich de jamón, queso y tomate', 'Sándwich de jamón, queso y tomate'], ['ham & cheese sandwich', 'Ham & cheese sandwich'], ['sándwich con 2 huevos y queso', 'Sándwich con 2 huevos y queso'], ['dos huevos una arepa', 'Huevos|Arepa'], ['comi as duas maçãs', 'Maçãs'], ['dos huevos en un pan', 'Huevos|Pan'], ['1 pollo 200 g limón', 'Pollo'], ['two 100 calorie cookies', 'Cookies'], ['lasaña con carne', 'Lasaña con carne'], ['2 hot dogs', 'Hot dogs']]) { const r = await est(t), x = r && r.it.map(i => i.n).join('|'); ok(x === n, `Nombre de «${t}»: ${x}`); ok(r && r.nombre === t, `El diario cambia el texto de «${t}»`); }
// 5) De punta a punta: se guarda en el diario con su nombre original
await ev("S.meals=[];modal='meal';render()"); await p.evaluate(() => { document.getElementById('f-n').value = 'Dos huevos una arepa'; document.querySelector('[data-act=meal]').click(); });
await p.waitForFunction(() => window.__ev('S.meals.length'), null, { timeout: 5000 }).catch(() => {});
const m = await ev('S.meals[0]'); ok(m && m.k === 327 && m.n === 'Dos huevos una arepa', 'Diario: ' + JSON.stringify(m));
ok(!errs.length, 'Excepciones: ' + errs);
await b.close();
if (fallas.length) { console.error('✘ Comida de la noche: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Comida de la noche: horas, dictado sin comas, medidas sumadas, tamaños, agua, bebidas en ml y platos nuevos (es/en/pt).');
