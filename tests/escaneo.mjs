// Candados del escaneo diario de bugs: cada caso falló de verdad antes de su arreglo. Se agregan aquí los de cada día.
// Uso: node tests/escaneo.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
// Las funciones de la app viven en un cierre: la copia de prueba abre una rendija para llamarlas
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
async function abrir(st = {}) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota' })).newPage();
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  await p.addInitScript(s => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); if (!localStorage.getItem('mt-state')) localStorage.setItem('mt-state', JSON.stringify(s)); },
    { _t: Date.now(), onb: true, lang: 'es', units: 'met', name: 'M', legal: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'none' }, ...st });
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev && document.querySelector('nav,.nav,[data-tab]')); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c);

/* ---------- 15-dic-2026 ---------- */
let p = await abrir();
// 1) Comida escrita: [texto, kcal mín., kcal máx.]
const casos = [['Café negro sin azúcar 250 g', 2, 3], ['200 cc de leche', 120, 124], ['250 mililitros de leche', 150, 155], ['12 fl oz of beer', 140, 152], ['8 fl. oz of milk', 135, 148], ['pollo 200', 325, 335], ['arroz 100', 128, 132],
  ['dois ovos', 141, 145], ['duas bananas', 210, 218], ['ocho huevos', 570, 575], ['una docena de huevos', 850, 862], ['a dozen eggs', 850, 862], ['un litro de leche', 605, 615], ['medio kilo de carne', 1245, 1255], ['meio quilo de frango', 820, 830], ['una libra de arroz', 585, 595], ['1 kilogramo de papa', 865, 875],
  ['1.200 g de papa', 1040, 1048], ['1,200 g of potato', 1040, 1048], ['1,250 kg de papa', 1085, 1090], ['1,5 l de leche', 910, 920], ['2 huevos 1 arepa', 325, 329], ['2 huevos; 1 arepa', 325, 329], ['jugo de 2 naranjas', 85, 220], ['leche 2 vasos', 290, 296], ['pollo 2 porciones', 490, 500],
  ['1 slice of pizza', 280, 300], ['2 tajadas de pizza', 570, 600], ['una lata de atún', 135, 145], ['1 taza de avena', 300, 320], ['1 taza de almendras', 800, 840], ['2 tajadas de pan', 155, 162], ['2 huevos de 60 g', 170, 174], ['1 arepa de 100 g', 228, 232], ['2 vasos de 200 ml de leche', 240, 248],
  ['3 egg whites', 48, 54], ['cheeseburger', 480, 600], ['hambúrguer', 480, 600], ['2 tablespoons of peanut butter', 155, 195], ['1 colher de chá de açúcar', 18, 20], ['1 colher de chá de azeite', 42, 46], ['papas fritas 100 g', 310, 314], ['leche condensada 30 g', 95, 98], ['leche en polvo 30 g', 145, 151], ['leite em pó 30 g', 145, 151],
  ['carrot cake', 400, 430], ['cheesecake', 300, 340], ['apple pie', 280, 310], ['green beans 100 g', 30, 32], ['butternut squash 100 g', 44, 46], ['un té', 0, 4], ['10 almendras', 65, 75], ['2 arepas y 1 huevo', 435, 442], ['café con leche', 98, 104], ['½ taza de arroz', 150, 160],
  ['proteína en polvo 1 scoop', 118, 122], ['pollo 1 pechuga', 245, 250], ['hamburguesa 150 g de carne', 375, 385], ['leche 1 vaso de leche', 145, 148], ['30 huevos', 2140, 2150], ['31 empanadas', 7800, 7820], ['10 papas fritas', 245, 255], ['hambúrguer de frango', 240, 255],
  ['nine grain bread', 78, 82], ['pan de 7 granos', 78, 82], ['1 docena de huevos', 850, 862], ['media docena de huevos', 425, 432], ['2 dozen eggs', 1710, 1720], ['1 slice of cheesecake', 300, 340]];
const got = await ev(p, `(${JSON.stringify(casos)}).map(function(c){var r=localEstimate(c[0]);return r&&r.kcal;})`);
casos.forEach((c, i) => ok(got[i] >= c[1] && got[i] <= c[2], `Texto «${c[0]}»: ${got[i]} kcal, esperado ${c[1]}–${c[2]}`));
// 2) La fecha de la meta sale del déficit real (piso de 1.200 kcal o tope del 25 %), no del ritmo elegido
const pl = await ev(p, `(function(){var d=function(o,w){var P=plan(o,w),t=Math.round((new Date(P.eta+'T12:00')-new Date(today()+'T12:00'))/864e5);return [t,P.tdee-P.kcal];};
  return [d({sex:'F',age:60,h:155,act:1.2,goal:'lose',rate:1,target:50},60),d({sex:'F',age:35,h:168,act:1.55,goal:'lose',rate:.25,target:65},72),d({sex:'F',age:80,h:145,act:1.2,goal:'lose',rate:.5,target:42},45)];})()`);
const cola = r => (1 + Math.log(r / .05)) / r * 7; // días del último kilo: el déficit se reduce hasta 0 en la meta
ok(Math.abs(pl[0][0] - 9 * 7700 / pl[0][1] - cola(pl[0][1] / 1100)) < 8, 'Meta: fecha inalcanzable con el plan, ' + pl[0]); ok(pl[1][0] === Math.round(6 / .25 * 7 + cola(.25)), 'Meta: cambió la fecha de un ritmo que sí se cumple: ' + pl[1]); ok(pl[2][0] > 0 && pl[2][0] < 1000, 'Meta: sin déficit la fecha no es un número: ' + pl[2]);
// 3) Nube: con los mismos pasos, los dos equipos eligen al mismo dueño (si no, se suben sin parar)
const em = await ev(p, `(function(){var m=function(by){var s=JSON.parse(JSON.stringify(S));s.hc={on:true,day:{date:today(),steps:4000,by:by}};return s;};return [syFusion(m('a'),m('b')).hc.day.by,syFusion(m('b'),m('a')).hc.day.by];})()`);
ok(em[0] === em[1], 'Nube: empate de pasos, cada equipo se elige a sí mismo: ' + em);
// 4) Código de barras
const barra = (n, x = {}) => p.evaluate(([n, x]) => { const f = window.fetch; window.fetch = () => Promise.resolve(new Response(JSON.stringify({ product: { product_name: 'P', nutriments: n, ...x } })));
  return window.__ev(`modal='meal';render();offLookup('1').then(function(){var m=S.meals.pop();return m&&[m.k,m.p,m.c,m.f,m.n];})`).finally(() => { window.fetch = f; }); }, [n, x]);
const igual = async (n, x, esp, m) => { const r = await barra(n, x); ok(JSON.stringify(r) === JSON.stringify(esp), `Barras, ${m}: ${JSON.stringify(r)}`); };
await igual({ 'energy-kcal_serving': 140, proteins_100g: 7, carbohydrates_100g: 66, fat_100g: 20 }, { serving_size: '30 g' }, [140, 2, 20, 6, 'P (30 g)'], 'macros en 0 sin serving_quantity');
await igual({ 'energy-kcal_100g': 2250, proteins_100g: 7 }, {}, [538, 7, 0, 0, 'P (100 g)'], 'kJ digitados como kcal');
await igual({ 'energy-kcal_100g': 500, 'energy-kcal_serving': 0, fat_100g: 30 }, { serving_size: '40 g', serving_quantity: 40 }, [200, 0, 0, 12, 'P (40 g)'], 'porción en 0');
await igual({ 'energy-kcal_100g': 42, carbohydrates_100g: 10.6 }, { serving_size: '1 lata (355 ml)' }, [149, 0, 38, 0, 'P (1 lata (355 ml))'], 'porción conocida');
await igual({ 'energy-kcal_100g': 0, 'energy-kcal_serving': 0 }, { serving_size: '330 ml' }, [0, 0, 0, 0, 'P (330 ml)'], 'agua o zero');
await igual({ 'energy-kcal_100g': 42 }, { serving_size: '1 bottle (1,000 ml)' }, [420, 0, 0, 0, 'P (1 bottle (1,000 ml))'], 'porción con coma de miles');
await igual({ 'energy-kcal_100g': 500 }, { serving_size: '5 galletas con 12g de azúcar (40 g)' }, [200, 0, 0, 0, 'P (5 galletas con 12g de azúcar (40 g))'], 'porción entre paréntesis');
await igual({ 'energy-kcal_100g': 400 }, { serving_size: '12.5 g' }, [50, 0, 0, 0, 'P (12.5 g)'], 'porción decimal');
await igual({ 'energy-kcal_100g': 2250, 'energy-kcal_serving': 675 }, { serving_size: '30 g' }, [161, 0, 0, 0, 'P (30 g)'], 'kJ en la porción');
// Escáner: la constante de bebidas con alcohol no puede chocar con otra (con vino o cerveza se caía todo el análisis)
const vino = await ev(p, `(function(){try{return ['Vino tinto','Cerveza','Margarita'].map(function(n){return scFood({n:n,g:150,kcal:n==='Margarita'?168:n==='Cerveza'?43:85,p:.1,c:2.6,f:0,fi:0}).kcal;});}catch(e){return String(e);}})()`);
ok(Array.isArray(vino) && vino[0] === 85 && vino[1] === 43, 'Escáner: falla con bebidas alcohólicas: ' + vino);
// 5) Números de la IA con punto o espacio de miles
const nv = await ev(p, `['1.250 kcal','1 200 kcal','450-550 kcal','12.5 g','1,250',' 350 kcal','95.125 kcal','1.100-1.300 kcal'].map(nval)`); ok(JSON.stringify(nv) === '[1250,1200,500,12.5,1250,350,95.125,1200]', 'IA: miles mal leídos: ' + nv);
// 6) Un solo macro con nombre no reemplaza la estimación. A mano: macros sin calorías, calorías sin nombre, y la porción ×2 también escala azúcar y sodio
await ev(p, `S.meals=[];modal='meal';render()`);
const man = async (o) => { await ev(p, `modal='meal';render()`); await p.evaluate(o => { const d = document.querySelector('details.man'); if (d) d.open = true; for (const k in o) document.getElementById('f-' + k).value = o[k]; document.querySelector('[data-act=meal]').click(); }, o); await p.waitForTimeout(100); return ev(p, `S.meals[S.meals.length-1]`); };
let m = await man({ n: 'Pollo casero', p: '40', f: '5' }); ok(m && m.k === 205 && m.p === 40 && m.f === 5, 'A mano: pierde los macros sin calorías: ' + JSON.stringify(m));
m = await man({ k: '500', p: '30' }); ok(m && m.k === 500 && m.p === 30 && m.n === 'Comida', 'A mano: sin nombre no guarda ni avisa: ' + JSON.stringify(m));
m = await man({ n: 'Hamburguesa', p: '30' }); ok(m && m.k > 500, 'A mano: un solo macro pisa la estimación: ' + JSON.stringify(m));
await ev(p, `S.meals=[{_id:'z',d:today(),t:'12:00',n:'X',k:400,p:10,c:50,f:10,fi:2,az:20,na:800}];tmp.mid='z';tmp.mi=0;modal='medit';render()`);
m = await p.evaluate(() => { const x = document.querySelector('[data-mx="2"]'); if (!x) return null; x.click(); document.querySelector('[data-act=msave]').click(); return window.__ev('S.meals[0]'); });
ok(m && m.k === 800 && m.az === 40 && m.na === 1600, 'Porción ×2: azúcar y sodio quedan viejos: ' + JSON.stringify(m));
ok(!p.errs.length, 'Excepciones: ' + p.errs);
// 7) Inglés y portugués: bienvenida, revisión de la foto, consejos de sueño y saludo sin nombre
const ES = /\b(perder|ganar|tu|tus|con esta comida|límite diario de|según|superas|semanas|días|sano|estudio con dieta|Fuentes|Muévete|Ocultar|Agregar|Aporte|Hoy|faltan|Puedo|más|sugerida)\b/;
for (const lang of ['en', 'pt']) {
  p = await abrir({ lang, name: '' });
  const t = await ev(p, `(function(){var o=[],n=function(h){var d=document.createElement('div');d.innerHTML=h;trDom(d);o.push(d.innerText||d.textContent);};
    [['lose',80,78],['lose',80,50],['lose',100,64],['lose',100,88],['lose',80,85],['lose',50,48],['gain',60,58],['gain',75,80],['gain',60,75],['gain',60,68],['gain',50,54]].forEach(function(x){['none','using'].forEach(function(st){tmp={name:'',h:168,age:35,sex:'F',act:1.2,stage:st,med:st==='none'?'':'Mounjaro',goal:x[0],w:x[1],target:x[2]};n(goalCheck());n(goalLive(x[2]));n(actPlan());});});
    tmp={tips:1};n(vProg());n(vIA());S.meals=[{d:today(),k:1000,p:20,c:150,f:30,fi:3,az:5,na:300}];pend={n:'X',k:900,p:60,c:80,f:40,fi:25,az:40,na:1900};[.5,2].forEach(function(q){pendQ=q;n(review());});return o;})()`);
  const mal = [...new Set(t.join('\n').split('\n').filter(x => lang === 'en' ? ES.test(x) : /\b(tu|tus|según|superas|semanas para|días|sano|Fuentes|Muévete|Agregar|Aporte|Hoy|faltan|Puedo|estudio|más)\b/.test(x)))];
  ok(!mal.length, `Sin traducir en ${lang}: ` + mal.slice(0, 6).join(' | ').slice(0, 600)); ok(!p.errs.length, `Excepciones ${lang}: ` + p.errs);
}
/* ---------- 16-dic-2026 ---------- */
p = await abrir();
const kc16 = async (L, casos) => { await ev(p, `S.lang='${L}'`); for (const [t, a, z] of casos) { const k = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(k >= a && k <= z, `${L} «${t}»: ${k} kcal, esperado ${a}–${z}`); } };
await kc16('es', [
  ['Café negro sin azúcar 250 g', 2, 5],
  // horas y calorías escritas
  ['a las 8 comí 2 huevos', 130, 160], ['12:30 arroz', 180, 260], ['hace 2 horas comí arroz', 180, 260], ['8 am 2 huevos', 130, 160], ['a las 7 y media, 2 huevos', 130, 160], ['galletas 120 kcal', 118, 122], ['2 galletas 120 kcal', 118, 122], ['2 galletas de 60 kcal', 118, 122], ['hamburguesa 1.200 kcal', 1198, 1202],
  // cantidades en palabras
  ['1 taza y media de arroz', 440, 500], ['tres cuartos de taza de arroz', 220, 250], ['once huevos', 750, 830], ['un par de huevos', 130, 160], ['cien gramos de pollo', 155, 175], ['2 y media arepas', 400, 700], ['arepa y media taza de arroz', 300, 480],
  // compuestos, negación, plurales
  ['6 nuggets', 250, 320], ['avena cocida 200 g', 130, 155], ['dulce de leche 2 cucharadas', 75, 100], ['1 botella de vino', 600, 680], ['2 botellas de cerveza', 280, 320], ['coke zero 350 ml', 0, 0], ['pepsi max', 0, 0],
  ['no comí arroz, solo pollo', 240, 260], ['2 cafés con leche', 190, 215], ['las 3 arepas', 500, 800]]);
// Segunda vuelta: lo que un auditor rompió en el primer arreglo
await kc16('es', [['almuerzo a las doce: arroz con pollo', 400, 480], ['hace quince minutos comí pan', 70, 90], ['once pan con queso', 160, 180], ['a las 8 2 huevos', 130, 160], ['a las 12 arroz con pollo', 400, 480], ['arroz a las 3 p. m.', 180, 260], ['hace media hora comí arroz', 180, 260],
  ['ciento cincuenta gramos de arroz', 190, 200], ['doscientos cincuenta gramos de pollo', 405, 420], ['veinticinco gramos de queso', 70, 80], ['almorcé a las doce y treinta arroz con pollo', 400, 480], ['a las siete y veinte un pan', 70, 90], ['a las ocho treinta comí dos huevos', 70, 160], ['ocho y treinta de la mañana dos huevos', 130, 160], ['cien de arroz y dos huevos', 260, 285], ['hace veinticinco minutos comí pan', 70, 90], ['2 vasos de leche de 120 kcal', 239, 241], ['arroz cien y dos huevos', 200, 345], ['setecientos cincuenta ml de leche', 430, 480], ['treinta y cinco gramos de queso', 100, 130], ['250 ml de leche de 150 kcal', 149, 151], ['30 g de queso de 100 calorías', 99, 101], ['3 arepas 200 kcal c/u', 599, 601], ['2 huevos de menos de 200 kcal', 199, 201],
  ['arroz 100 y medio aguacate', 190, 230], ['1 botella de vino de 375 ml', 310, 330], ['helado de arequipe', 200, 320], ['1 cuarto de taza de arroz', 70, 85], ['1 par de huevos', 130, 160], ['no me comí el arroz, solo pollo', 240, 260]]);
await kc16('en', [['twenty-five grams of cheese', 70, 90], ['one hundred and fifty grams of rice', 190, 200], ['half a bottle of wine', 310, 330], ['2 eggs 70 calories each', 139, 141], ['15 potato chips', 140, 180], ['twelve thirty rice and chicken', 400, 480], ['eleven am rice', 180, 260], ['at twelve thirty rice and chicken', 400, 480], ['quarter of a bottle of wine', 150, 170], ['twenty minutes ago bread', 70, 90], ['3 slices of pizza 300 calories each', 899, 901], ['one and a quarter cups of rice', 370, 410]]);
await kc16('pt', [['duzentos e cinquenta gramas de frango', 405, 420], ['200 ml de leite de 120 kcal', 119, 121], ['às oito e trinta dois ovos', 130, 160], ['meio-dia e quinze frango', 230, 260], ['duzentas e cinquenta gramas de frango', 405, 420], ['2 fatias de pão de 60 kcal', 119, 121]]);
ok(await ev(p, "scFood({n:'Root beer',kcal:170,p:0,c:10.6,f:0,fi:0}).kcal") < 60, 'Root beer en kJ');
await kc16('en', [['a quarter cup of almonds', 190, 220], ['half a dozen eggs', 400, 450], ['no bread, 2 eggs', 130, 160], ['rice once', 180, 260], ['6 chicken nuggets', 250, 320], ['cottage cheese 100 g', 90, 105], ['potato chips 1 oz', 140, 165], ['two hundred grams of chicken', 320, 340]]);
await kc16('pt', [['duzentos gramas de frango', 320, 340], ['queijo no pão', 60, 500], ['não comi arroz, só frango', 240, 260], ['doce de leite 100 g', 305, 325], ['as 2 bananas', 180, 240], ['às 8 comi 2 ovos', 130, 160]]);
ok(/pao/.test(await ev(p, "sinNeg(nrm('queijo no pão'))")), 'pt «no pão» tomado como negación'); await ev(p, "S.lang='es'");
// Escáner: las kcal del alcohol no son kJ, y una gaseosa zero no recibe azúcar
ok(await ev(p, "scFood({n:'Margarita',kcal:200,p:0,c:12,f:0,fi:0}).kcal") === 200, 'Margarita dividida entre 4,184');
ok(await ev(p, "scFood({n:'Coke Zero',kcal:0,p:0,c:0,f:0,fi:0}).kcal") === 0, 'Coke Zero con azúcar');
ok(await ev(p, "mealFrom({kcal:-300,proteina_g:-5},'x').k") === 0 || await ev(p, "mealFrom({kcal:-300},'x').k") >= 0, 'IA con kcal negativas');
// Nube: un pedido que nunca contesta (bajar, subir, renovar la sesión) se da por perdido. El fetch falso ignora signal, como CapacitorHttp en los teléfonos
for (const [q, exp, llama] of [['bajar', 36e5, 'fbPull()'], ['subir', 36e5, 'fbPush()'], ['renovar', -1, 'fbPull()']]) ok(await p.evaluate(([exp, llama]) => {
  const st = window.setTimeout, f = window.fetch; window.setTimeout = (g, t) => st(g, t === 60000 ? 10 : t); window.fetch = () => new Promise(() => {});
  return window.__ev(`AU={uid:'u',tok:'t',ref:'r',exp:Date.now()+(${exp})},S.uid='u',syLeida='u',fbPullP=null,Promise.race([${llama}.then(function(){return 1;},function(){return 1;}),new Promise(function(r){setTimeout(function(){r(0);},1500);})])`)
    .then(x => { window.setTimeout = st; window.fetch = f; const r = x && window.__ev('fbPullP===null'); window.__ev('AU=null'); return r; }); }, [exp, llama]), 'La nube queda colgada al ' + q);
// Respuesta que se corta a la mitad del cuerpo: aquí sí hace falta abort
ok(await p.evaluate(() => { const st = window.setTimeout, f = window.fetch; window.setTimeout = (g, t) => st(g, t === 60000 ? 50 : t);
  window.fetch = (u, o) => Promise.resolve({ ok: true, status: 200, json: () => new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('abort')))) });
  return window.__ev("AU={uid:'u',tok:'t',ref:'r',exp:Date.now()+36e5},fbPullP=null,Promise.race([fbPull().then(function(){return 1;},function(){return 1;}),new Promise(function(r){setTimeout(function(){r(0);},1500);})])").then(x => { window.setTimeout = st; window.fetch = f; window.__ev('AU=null'); return x === 1; }); }), 'La nube queda colgada si la respuesta se corta');
// Código de barras: porción en 0 sin gramos usa los 100 g; energía negativa no se guarda
const bar = n => p.evaluate(n => { const f = window.fetch; window.fetch = () => Promise.resolve({ json: () => Promise.resolve({ product: { product_name: 'x', nutriments: n } }) }); if (!document.getElementById('ai-msg')) document.body.insertAdjacentHTML('beforeend', '<i id="ai-msg"></i>'); window.__ev('S.meals=[]'); return window.__ev("offLookup('1')").then(() => { window.fetch = f; return window.__ev('S.meals.length?S.meals[0].k:null'); }); }, n);
ok(await bar({ 'energy-kcal_100g': 50, 'energy-kcal_serving': 0 }) === 50, 'Barras: porción en 0 guarda 0 kcal'); ok(await bar({ 'energy-kcal_100g': -50 }) === null, 'Barras: energía negativa');
// 1-ene: sin red, el código de barras y la foto lo dicen en el idioma de la app (antes «No encontré ese código» y «Failed to fetch»)
for (const l of ['es', 'en', 'pt']) ok(await p.evaluate(l => { const f = window.fetch; window.fetch = () => Promise.reject(new TypeError('Failed to fetch')); document.getElementById('ai-msg') || document.body.insertAdjacentHTML('beforeend', '<i id="ai-msg"></i>');
  return window.__ev(`S.lang='${l}',offLookup('1')`).then(() => { const a = document.getElementById('ai-msg').textContent; window.fetch = () => Promise.resolve({ json: () => Promise.resolve({ status: 0 }) }); return window.__ev("offLookup('1')").then(() => { const c = document.getElementById('ai-msg').textContent; window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
    window.__ev("shrink=function(){return Promise.resolve('a,b');},aiTok=function(){return Promise.resolve('t');},scInicio(new Blob(['x']))"); return new Promise(r => setTimeout(r, 300)).then(() => { const m = window.__ev('SC.msg'); window.fetch = f; window.__ev("S.lang='es',modal=null,SC=null,render()"); return /conexi[óo]n|connection|conexão/.test(a) && a !== c && !/Failed/.test(m) && m.length > 9 && (l === 'es' || !/^No pude/.test(m + a)); }); }); }); }, l), l + ': sin red, mensaje equivocado en barras o foto');
// Decimales por idioma y nombre del medicamento traducido
ok(await ev(p, "(S.units='imp',S.lang='es',fR(.5))") === '1,1' && await ev(p, "(S.lang='en',fR(.5))") === '1.1' && /1,5<\/b><span[^>]*>\/ 2,8 L/.test(await ev(p, "(S.lang='es',goalsGrid({prot:1,kcal:1,carb:1,fat:1,fib:1,water:2.8},{p:0,k:0,c:0,f:0,fi:0,w:1.5}))")), 'Ritmo: separador decimal');
ok(/tirzepatide/.test(await ev(p, "(S.lang='en',S.tr={stage:'using',med:'Mounjaro',freq:7},levelTile())")), 'Nivel: medicamento en español en inglés'); await ev(p, "(S.units='met',S.lang='es')");
// Auditoría de la unión: hora al empezar sin «a las», total tras coma y dos kcal seguidas
await kc16('es', [['siete y media arroz con huevo', 200, 330], ['ocho y cuarto: pan', 70, 90], ['7 y media arroz', 180, 260], ['siete y veinte arroz', 180, 260], ['ocho y treinta y cinco pan', 70, 90], ['hoy siete y media arroz', 180, 260], ['siete y media 2 huevos', 130, 160], ['cinco y media arepas', 1005, 1020], ['huevos con arepa siete y media', 250, 262], ['huevos con arepa diez y cinco', 250, 262], ['arroz con pollo una y media', 435, 450], ['arroz con pollo dos y media', 435, 450], ['tres arepas una y media', 545, 560], ['huevos ocho y veinte arepa', 250, 262], ['huevos a las cinco y veinte y tres arepas', 618, 630], ['arroz siete y treinta pan', 268, 282], ['treinta y cinco almendras', 180, 270], ['empanadas 3 y media', 875, 890], ['arepas 2 y media, huevos 3', 665, 685], ['dos huevos y diez almendras', 190, 230], ['arroz con pollo siete y media', 435, 450], ['pan con queso ocho y cuarto', 165, 175], ['café ocho y media pan', 78, 86], ['café 5 y media arepas', 1005, 1025], ['huevos a las diez y dos arepas', 435, 445], ['comí pan a las diez y tres huevos', 290, 298], ['arroz a las diez y una arepa', 375, 383], ['huevos a las siete y veinte arepa con queso', 340, 350], ['café una y media arepas', 270, 285], ['café 2 y media arepas', 455, 470], ['pollo 200 g 1 y media arepa', 600, 612], ['café a las 8 con leche', 2, 160],
  ['2 y media arepas', 400, 700], ['dos y media tazas de arroz', 700, 850], ['una y media arepa', 250, 420], ['tres y media tazas de leche', 480, 560], ['a las diez y dos huevos', 130, 160], ['a las diez y un huevo', 65, 80], ['a las ocho y cinco pan', 70, 90], ['a las diez y cinco tres arepas', 545, 560], ['a las ocho y media pan', 70, 90], ['huevos 140 kcal arepa 180 kcal', 319, 321], ['treinta y cinco gramos de queso', 100, 130], ['pollo con arroz, 500 kcal', 430, 505]]);
await kc16('en', [['eggs at seven twenty toast', 145, 157], ['eggs with toast seven twenty five', 145, 157], ['breakfast seven twenty five eggs with toast', 145, 157], ['twelve twenty chicken and rice', 435, 450], ['one twenty three eggs', 210, 220], ['at seven forty five eggs and toast', 145, 157], ['one fifty grams of rice', 190, 200], ['two fifty grams of chicken', 405, 420], ['one twenty five grams of rice', 158, 168], ['seven thirty pm 2 eggs', 140, 146], ['one hundred twenty five grams of rice', 158, 168], ['at seven twenty I had eggs', 68, 76], ['rice at seven twenty five', 190, 200], ['eggs at seven thirty toast', 145, 157]]);
await kc16('pt', [['à uma e quinze arroz com frango', 435, 450], ['à uma e trinta arroz', 190, 200], ['arroz com frango à uma e meia', 435, 450], ['três bananas à uma e meia', 315, 325], ['ovos às dez três bananas', 385, 400], ['comi às dez uma maçã', 88, 100], ['pão com ovo dez e cinco', 147, 155], ['oito e meia pão', 70, 90], ['bananas 2 e meia', 260, 275], ['pão com ovo sete e meia', 147, 155], ['sete e meia arroz', 180, 260], ['pão às dez e dois ovos', 220, 226], ['ovos às dez e duas bananas', 282, 288], ['café da manhã sete e meia pão com ovo', 148, 158], ['duas e meia xícaras de arroz', 700, 850]]);
for (const t of ['pollo con arroz, 500 kcal', 'no tenía hambre, comí 1 pan']) { const r = await ev(p, `(S.lang='es',localEstimate(${JSON.stringify(t)}))`); ok(r && !r.ia && !(r.falta || []).length, `«${t}» gasta IA o avisa de más: ${JSON.stringify(r && r.falta)}`); }
ok(!p.errs.length, 'Errores 16-dic: ' + p.errs.join(' | ')); await p.context().close();
// Día de 25 horas (Nueva York, 1-nov-2026): la lectura de pasos llega hasta la medianoche
{
  const c = await b.newContext({ timezoneId: 'America/New_York' }), q = await c.newPage(); await q.clock.install({ time: new Date('2026-11-01T17:00:00Z') });
  await q.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort()); await q.goto('http://localhost/');
  const src = HTML.match(/endDate:iso\((new Date\([^;]{5,80}?\))\),bucket:'day',aggregation:'sum'/)[1];
  ok(/d0=dayStart\(\),d1=new Date\(d0\.getFullYear\(\),d0\.getMonth\(\),d0\.getDate\(\)\+1\)/.test(HTML), 'hcSync: el día no termina a medianoche');
  ok(await q.evaluate(x => window.__ev(`(function(){var d0=dayStart();return (${x}-d0)/36e5;})()`), src) === 25, 'Día de 25 h: se pierden los pasos de las 23:00'); await c.close();
}
// Pantallas a 320 px: calorías en un renglón, accesos dentro de su tarjeta, ✕ de 44 px, horas de sueño legibles, decimales por idioma
{
  const hoy = new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
  p = await abrir({ lang: 'en', meals: [{ d: hoy, t: '08:00', n: 'x', k: 1445, p: 1, c: 1, f: 1, fi: 1 }], sleep: [{ d: hoy, min: 468, a: '22:00', b: '05:48' }], weights: [{ d: '2026-10-01', kg: 72 }, { d: hoy, kg: 70.8, src: 'hc' }], hc: { fat: 32.6 } });
  await p.setViewportSize({ width: 320, height: 568 }); await ev(p, "IOS=true,IOSR=null,tab='inicio',render()"); await p.waitForTimeout(300);
  const m = await p.evaluate(() => { const q = document.querySelector('.qk'), R = q.getBoundingClientRect(); return { alto: [...document.querySelectorAll('.tiles .tb')].filter(e => /1,445/.test(e.textContent)).map(e => e.getBoundingClientRect().height), fuera: [...q.querySelectorAll('.qb')].some(e => { const r = e.getBoundingClientRect(); return r.right > R.right + 1 || r.left < R.left - 1; }) }; });
  ok(m.alto.length && m.alto.every(h => h < 50), '320 px: las calorías se parten: ' + JSON.stringify(m)); ok(!m.fuera, '320 px: accesos rápidos cortados');
  const sl = await ev(p, 'sleepChart()'); ok(/fill:var\(--tx\)[^>]*>7\.8</.test(sl), 'Sueño: número invisible en oscuro o con coma en inglés');
  await ev(p, "tab='progreso',render()"); await p.waitForTimeout(300);
  const x = await p.evaluate(() => { const b = document.querySelector('[data-del=weights]').getBoundingClientRect(); return { w: b.width, h: b.height, t: document.body.innerText }; });
  ok(x.w >= 44 && x.h >= 44, '✕ de borrar peso: ' + x.w + '×' + x.h); ok(/32\.6%/.test(x.t), 'Grasa corporal con coma en inglés'); ok(!/báscula/.test(x.t), 'Historial de peso en español');
  ok(!p.errs.length, 'Errores pantallas 16-dic: ' + p.errs.join(' | ')); await p.context().close();
}
// Cambio de horario: la próxima dosis conserva la hora elegida (antes 23:30 pasaba a las 00:30 del día siguiente, y 00:30 a las 23:30 del día anterior)
for (const [tz, d, t, freq, ahora, esp] of [
  ['America/New_York', '2027-03-10', '08:00', 7, '2027-03-11T15:00:00Z', '2027-3-17 8:0'], ['America/New_York', '2027-03-10', '23:30', 7, '2027-03-11T15:00:00Z', '2027-3-17 23:30'],
  ['America/New_York', '2026-10-28', '00:30', 7, '2026-10-29T15:00:00Z', '2026-11-4 0:30'], ['Europe/Madrid', '2027-03-25', '08:00', 14, '2027-03-26T15:00:00Z', '2027-4-8 8:0'],
  ['America/New_York', '2027-03-13', '20:00', 1, '2027-03-14T02:00:00Z', '2027-3-14 20:0'], ['America/Bogota', '2027-01-31', '08:00', 30, '2027-02-01T15:00:00Z', '2027-3-2 8:0']]) {
  const c = await b.newContext({ timezoneId: tz }), q = await c.newPage(); await q.clock.install({ time: new Date(ahora) });
  await q.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  await q.addInitScript(s => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); localStorage.setItem('mt-state', JSON.stringify(s)); // y el aviso que se programa en el teléfono
    const pl = { LocalNotifications: { checkPermissions: () => Promise.resolve({ display: 'granted' }), requestPermissions: () => Promise.resolve({ display: 'granted' }), getPending: () => Promise.resolve({ notifications: [] }), cancel: () => Promise.resolve(), createChannel: () => Promise.resolve(), schedule: o => { window.PROG = o.notifications; return Promise.resolve(); }, addListener: () => Promise.resolve({ remove() {} }) } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) }; },
    { _t: 1, onb: true, lang: 'es', units: 'met', name: 'M', legal: true, notif: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'using', med: 'Wegovy', mg: '1', freq }, doses: [{ d, t, med: 'Wegovy', mg: '1', site: 'Abdomen izq' }] });
  await q.goto('http://localhost/'); await q.waitForFunction(() => window.__ev); await q.evaluate(() => window.__ev('scheduleReminders()')); await q.clock.runFor(3000);
  const [vista, aviso] = await q.evaluate(() => { const f = x => x && (x = new Date(x), x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate() + ' ' + x.getHours() + ':' + x.getMinutes()); return [f(window.__ev('nextDoseAt()')), f(((window.PROG || []).find(n => n.id === 1) || { schedule: {} }).schedule.at)]; });
  const dom = await q.evaluate(() => { const x = s => document.body.innerText.replace(/\s+/g, ' ').match(s) || [], ms = m => ((+(m[1] || 0) * 24 + +m[2]) * 60 + +(m[3] || 0)) * 6e4, f = (t, u) => { const d = new Date(Math.round(t / u) * u); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + ' ' + d.getHours() + ':' + d.getMinutes(); };
    window.__ev("modal=null;tab='inicio';render()"); const i = x(/Próxima dosis (?:(\d+)d )?(\d+)h(?: (\d+)m)?/i), falta = window.__ev('nextDoseAt()') - Date.now();
    window.__ev("tab='plan';planSub='trat';render()"); const c = x(/(\d+)d (\d+)h (\d+)m (\d+)s/), h = x(/· (\d\d):(\d\d) · Sitio/);
    return { cuenta: f(Date.now() + ms(c) + (+c[4] + 1) * 1e3, 6e4), hora: +h[1] + ':' + +h[2], tarjeta: falta - ms(i) >= 0 && falta - ms(i) < (i[3] ? 6e4 : 36e5) }; });
  ok(dom.cuenta === esp && esp.endsWith(' ' + dom.hora) && dom.tarjeta, `Próxima dosis en pantalla (${tz}, ${d} ${t}): ${JSON.stringify(dom)}; esperado ${esp}`);
  ok(vista === esp && aviso === esp, `Próxima dosis (${tz}, ${d} ${t}, cada ${freq} días): pantalla ${vista}, aviso ${aviso}; esperado ${esp}`); await c.close();
}
/* ---------- 17-dic-2026 ---------- */
for (const [lang, casos] of Object.entries({
  es: [['Café negro sin azúcar 250 g', 3], ['1 gaseosa de 1.5 litros', 630], ['1 coca cola 600 ml', 252], ['1 arepa 120 g', 276], ['2 cervezas 330 ml', 284], ['1 yogur 20 g de proteína', 92], ['3 cdas de lentejas', 49], ['1 cdta. de aceite', 44],
    ['1/4 de libra de carne', 284], ['1/2 de kilo de pollo', 825], ['1/2 libra de carne', 568], ['ensalada de frutas', 120], ['5 huevos de codorniz', 71], ['1 vaso de vino', 128], ['1 vaso de leche', 146], ['pan con mantequilla', 180],
    ['1 scoop de proteína 300 ml de agua', 120], ['1 taza de avena 250 ml de agua fría', 311], ['1 arepa 1 litro de agua', 184], ['arepa 500 ml de agua', 184], ['1 hamburguesa 1 agua 500 ml', 559], ['1 hamburguesa 1 agua de 600 ml', 559], ['1 huevo 1 g de sal', 72], ['1 pollo 10 g de ajo y 1 arepa', 432],
    ['avena 60 g canela', 233], ['arroz 100 g pollo 150 g limón', 378], ['arroz 100 g pollo 150 g agua 500 ml', 378], ['avena 40 g leche 200 ml canela', 278], ['whey 60 g agua 300 ml', 240], ['arroz 80 g agua 500 ml', 104], ['pollo 250 g ajo y limón', 413], ['cerveza 500 ml limón', 215], ['200 ml de agua 2 huevos', 143],
    ['1 yogur proteína 20 g', 92], ['1 yogur P 20 g C 10 g', 92], ['1 arepa carbohidratos 30 g', 184], ['atún en agua 80 g', 93], ['1 vaso de coca cola de 2 litros', 101], ['1 vaso de leche 300 ml', 183]],
  en: [['1 cup of buttermilk', 96], ['butter chicken 300 g', 561], ['1 tbsp of butter', 100], ['coffee cake', 238], ['1/4 of a pound of beef', 284], ['1 scoop whey 8 oz water', 120], ['1 burger 16 oz water', 559], ['1 yogurt protein 20 g', 92], ['tuna in water 100 g', 116], ['chicken 8 oz garlic', 374], ['rice 100 g chicken 150 g lemon', 378], ['100 g garlic bread', 265], ['1 coke 20 oz', 238], ['2 glasses of red wine', 255]],
  pt: [['3 pães de queijo', 436], ['iogurte grego 170 g', 165], ['1 scoop de whey 300 ml de água', 120], ['1 pão 500 ml de água', 80], ['1 iogurte proteína 20 g', 92], ['frango 200 g limão', 330], ['arroz 100 g frango 150 g limão', 378], ['1 garrafa de refrigerante de 2 litros', 840], ['2 col. de sopa de aveia', 109]] })) {
  p = await abrir({ lang }); for (const [t, k] of casos) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 1, `«${t}» (${lang}): ${r} kcal; esperado ${k}`); }
  for (const t of { es: ['2 cafés con leche, 1 arepa', 'Cafés con leche'], en: ['1 coffee with milk, 1 egg', 'Coffee with milk'], pt: ['1 café com leite, 1 ovo', 'Café com leite'] }[lang].slice(1)) { const n = await ev(p, `localEstimate(${JSON.stringify({ es: '2 cafés con leche, 1 arepa', en: '1 coffee with milk, 1 egg', pt: '1 café com leite, 1 ovo' }[lang])}).it[0].n`); ok(n === t, `Nombre cambiado (${lang}): ${n}`); }
  await p.context().close();
}
p = await abrir({ suppLog: {}, supp: 'Magnesio,Hierro,Zinc,Calcio,Omega 3,Fibra,Vitamina D,Vitamina C,Potasio'.split(',').map((n, i) => ({ n, t: '0' + (i + 1) + ':30', _id: 's' + i })),
  sym: [{ d: new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10), t: '08:00', s: ['Náuseas'], i: 7, note: 'Empezó después del almuerzo y no pude retener agua durante varias horas seguidas; a la noche tuve fiebre de 39 y dolor que pasa a la espalda ULTIMA' }],
  meas: [{ d: '2026-11-17', cin: 90, cad: 105 }, { d: '2026-12-15', cin: 88 }] });
for (const n of ['Negroni', 'Espresso martini', 'Daiquirí de fresa', 'Long Island']) ok(await ev(p, `scFood({n:${JSON.stringify(n)},kcal:180,p:0,c:12,f:0,fi:0}).kcal`) === 180, 'Cóctel dividido entre 4: ' + n);
{ // PDF: nada se corta ni se sale del margen derecho (ancho real de Helvetica/Arial)
  const pdf = await ev(p, 'reportPDF()'), tx = [...pdf.matchAll(/BT \/(F\d) ([\d.]+) Tf .*? rg ([\d.]+) [\d.]+ Td \((.*)\) Tj ET/g)].map(m => [m[4].replace(/\\(.)/g, '$1'), +m[2], +m[3], m[1]]);
  ok(/ULTIMA/.test(pdf) && /Potasio/.test(pdf), 'PDF: falta texto');
  const largos = await p.evaluate(t => { const c = document.createElement('canvas').getContext('2d'); return t.filter(x => { c.font = (x[3] === 'F2' ? 'bold ' : '') + x[1] + 'px Helvetica, Arial, "Liberation Sans"'; return x[2] + c.measureText(x[0]).width > 595 - 20; }).map(x => x[0]); }, tx);
  ok(!largos.length, 'PDF: renglón cortado: ' + largos.join(' / ')); ok(/\(105 cm \(17 de nov\)\)|105 cm \\\(/.test(pdf) && !/\(-0 cm\)/.test(pdf), 'PDF: una medición parcial oculta las demás medidas');
  const mc = await ev(p, 'measCard()'); ok(/105 cm/.test(mc) && /88 cm/.test(mc), 'Progreso: una medición parcial oculta las demás');
}
{ // Peso estable: ni con +3 kg ni con la meta de mantener
  const est = (kg, goal) => ev(p, `(function(){var w=S.weights,g=S.prof.goal;S.prof.goal='${goal}';S.weights=${JSON.stringify(kg)}.map(function(k,i,a){return {d:addDays(today(),-(a.length-1-i)*7),kg:k};});var r=ritmoCard().replace(/<[^>]+>/g,'');S.weights=w;S.prof.goal=g;return /En \\d+ días tu peso casi no cambió/.test(r);})()`);
  ok(await est([75, 76, 77, 78], 'lose') === false, '«Peso estable» tras subir 3 kg'); ok(await est([75, 75, 75.1, 75], 'lose') === true, 'Estancamiento real sin aviso'); ok(await est([75, 75, 75.1, 75], 'keep') === false, '«Peso estable» con meta de mantener');
}
// Código de barras: «Editar comida» usa los gramos del producto
await p.evaluate(() => { window.fetch = () => Promise.resolve(new Response(JSON.stringify({ product: { product_name: 'Pepsi', serving_size: '33 cl', serving_quantity: 330, nutriments: { 'energy-kcal_100g': 42, carbohydrates_100g: 10.6 } } }))); });
await ev(p, "S.meals=[];modal='meal';render();offLookup('1').then(function(){})"); await p.waitForTimeout(200);
{ const r = await ev(p, '(function(){var m=S.meals[0],x=scDe(m);return [m.k,x.items.length,x.items[0].g];})()'); ok(r.join() === '139,1,330', 'Código de barras → editar: ' + r); }
// Editar comida: gramos vacíos no borran el alimento; ×2 también duplica el sodio si la comida tiene 0 kcal
const editar = async m => { await ev(p, `S.meals=[${JSON.stringify(m)}];S.meals[0].d=today();SC=null;tmp.mid='z';modal='medit';render()`); await p.waitForTimeout(50); };
await editar({ _id: 'z', t: '09:00', n: 'Arroz 200 g', k: 260, p: 5, c: 56, f: 1, fi: 1 }); await p.fill('.sc-g', ''); await p.click('[data-act=msave]');
ok(await ev(p, 'S.meals[0].k') === 260 && await p.locator('#toast').count() === 1 && await ev(p, 'modal') === 'medit', 'Gramos vacíos: se guardó 0 kcal o no avisó');
await editar({ _id: 'z', t: '09:00', n: 'Arroz 200 g', k: 260, p: 5, c: 56, f: 1, fi: 1 }); await p.fill('#sc-d', '0026-12-19'); await p.click('[data-act=msave]'); ok(await ev(p, 'S.meals[0].d===today()'), 'Año 0026 al editar: la comida se fue a ' + await ev(p, 'S.meals[0].d'));
await editar({ _id: 'z', t: '09:00', n: 'Arroz 200 g', k: 260, p: 5, c: 56, f: 1, fi: 1 }); await ev(p, "SC.d='202512-02-09';0"); await p.click('[data-act=msave]'); ok(await ev(p, 'S.meals[0].d===today()'), 'Año 202512 al editar: la comida se fue a ' + await ev(p, 'S.meals[0].d'));
await editar({ _id: 'z', t: '09:00', n: 'Gaseosa zero', k: 0, p: 0, c: 0, f: 0, fi: 0, na: 40 }); await p.click('[data-mx="2"]'); await p.click('[data-act=msave]'); ok(await ev(p, 'S.meals[0].na') === 80, '×2 con 0 kcal: sodio ' + await ev(p, 'S.meals[0].na'));
// La lista de comidas abre la que se tocó aunque la sincronización la haya movido
await ev(p, "S.meals=[{_id:'a',d:today(),t:'13:00',n:'Almuerzo',k:500,p:1,c:1,f:1,fi:1}];SC=null;modal='meals';render();S.meals.unshift({_id:'b',d:today(),t:'08:00',n:'Desayuno',k:300,p:1,c:1,f:1,fi:1});0");
await p.click('.sheet [data-mi]'); ok(await ev(p, 'S.meals[miIdx()].n') === 'Almuerzo', 'La lista abrió otra comida: ' + await ev(p, 'S.meals[miIdx()].n'));
// Lo que se escribe a Moki no se borra al guardar en segundo plano ni al redibujar
await ev(p, "SC=null;modal=null;S.iaOk2=S.iaOk2||1;busy=false;if(!llm)llm=function(){return new Promise(function(){});};tab='ia';render()"); await p.fill('#q', 'hola "Moki"'); await ev(p, 'persist()'); ok(await p.evaluate(() => document.activeElement.id) === 'q', 'Chat: se pierde el foco');
await p.evaluate(() => document.activeElement.blur()); await ev(p, 'render()'); ok(await p.inputValue('#q') === 'hola "Moki"', 'Chat: se borra lo escrito');
await p.focus('#q'); await p.keyboard.press('Enter'); await p.waitForTimeout(100); ok(await p.inputValue('#q') === '', 'Chat: el mensaje enviado sigue en el campo');
// El agua que llega de Salud o del widget recalcula los avisos de sed (antes seguían con la meta cumplida)
await ev(p, "window.AV=0;scheduleReminders=function(){window.AV++;};window.AG=3.5;hcOn=hkAqui=function(){return true;};hcNo=function(){return false;};Health=new Proxy({},{get:function(_,k){return function(o){return Promise.resolve({samples:o&&/water/i.test(o.dataType||'')?[{value:window.AG,startDate:new Date().toISOString(),sourceId:'otra'}]:[]});};}});S.water={};S.waterX={};hcBusy=false;tab='inicio';render();hcSync();0");
await p.waitForTimeout(400); ok(await ev(p, 'S.water[today()]') === 3500 && await p.evaluate(() => window.AV) === 1, 'Avisos de agua tras leer Salud: ' + await p.evaluate(() => window.AV));
await ev(p, 'hcSync();0'); await p.waitForTimeout(400); ok(await p.evaluate(() => window.AV) === 1, 'Avisos recalculados sin agua nueva');
await ev(p, "modal='meals';render();WG={takeWater:function(){return Promise.resolve({items:JSON.stringify([{d:today(),ml:250}])});},update:function(){return Promise.resolve();}};wgWater();0"); await p.waitForTimeout(200); ok(await p.evaluate(() => window.AV) === 2, 'Avisos de agua tras sumar en el widget con una ventana abierta'); await ev(p, 'WG=null;0');
ok(!p.errs.length, 'Errores 17-dic: ' + p.errs.join(' | ')); await p.context().close();
/* ---------- 18-dic-2026 ---------- */
for (const [lang, casos] of Object.entries({
  es: [['arroz 150, pollo 120, aceite 10', 481], ['mantequilla 10', 72], ['queso 20', 60], ['arroz 25', 33], ['queso 2', 180], ['huevos 2', 143], ['galletas 5', 240], ['la mitad de una arepa', 92], ['tres cuartos de arepa', 138], ['un cuarto de aguacate', 40], ['1 taza y cuarto de arroz', 390],
    ['pasta de maní 15 g', 88], ['pasta 200 g', 316], ['avena 250 ml', 200], ['avena 40 g', 156], ['galletas 500 kJ', 120], ['galletas 1.200 kj', 287], ['arroz chino', 435], ['ensalada rusa', 215], ['palitos de queso 8', 720], ['cubos de azúcar 5', 97], ['aceite de oliva 10', 88], ['Café negro sin azúcar 250 g', 3]],
  en: [['quarter of an avocado', 40], ['three quarters of an apple', 70], ['orange chicken', 421], ['2 rice cakes', 70], ['french toast', 298], ['sweet tea', 119], ['bubble tea', 280], ['grilled cheese', 398], ['orange', 71], ['rice 100', 130], ['2 x egg', 143], ['rice balls 6', 1170], ['cheese sticks 6', 540], ['2 slices of french toast', 298], ['oat flour 100 ml', 389]],
  pt: [['metade de um pão', 40], ['1 colher de pasta de amendoim', 82], ['x-salada', 565], ['2 x-salada', 1131], ['x egg', 565], ['2 x frango', 495], ['pastéis de queijo 5', 1232], ['salmão 100 g', 208], ['salada', 20]] })) {
  p = await abrir({ lang }); for (const [t, k] of casos) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `«${t}» (${lang}): ${r} kcal; esperado ${k}`); }
  await p.context().close();
}
p = await abrir({ lang: 'es', prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'keep', rate: .5, target: 62 }, weights: [{ d: '2026-10-01', kg: 65 }] });
// Porción en texto del código de barras
{ const L = [['40 g (8 galletas de 5 g)', 40], ['1 oz (28 g)', 28], ['2 galletas (30 g)', 30], ['33 cl', 330], ['0,5 L', 500], ['250 gramos', 250], ['12,5 g', 12.5], ['1 porción', 0], ['', 0]], r = await ev(p, `${JSON.stringify(L.map(x => x[0]))}.map(offG)`);
  ok(r.join() === L.map(x => x[1]).join(), 'Porción del código de barras: ' + r); }
// Mantener: sin fecha prometida; los avisos van en la unidad de la persona
await ev(p, "goTab('perfil');render()"); ok(!/llegarías a/.test(await p.innerText('body')), 'Mantener: Perfil promete una fecha'); ok(!/Meta \d/.test(await ev(p, 'weightChart()')), 'Mantener: la gráfica pone una fecha de meta');
await ev(p, "S.units='imp';S.lang='en';0"); { const t = await ev(p, 'T(keepCard())'); ok(/4\.4 lb/.test(t) && /3\.3 lb/.test(t) && !/\d kg/.test(t) && !/\{0\}/.test(t), 'Mantener en libras: ' + t.replace(/<[^>]+>/g, ' ').slice(0, 300)); }
await ev(p, "S.units='met';S.lang='es';0");
// Ganar: subir de peso es avance (verde)
{ const h = await ev(p, "(function(){S.prof.goal='gain';S.prof.target=70;S.weights=[{d:'2026-10-01',kg:58},{d:'2026-11-01',kg:60}];var x=vProg();S.prof.goal='lose';S.prof.target=50;var y=vProg();return [/var\\(--ok\\);font-weight:700;white-space:nowrap\">\\+2/.test(x),/var\\(--bad\\);font-weight:700;white-space:nowrap\">\\+2/.test(y)];})()"); ok(h.join() === 'true,true', 'Historial de peso, color del avance: ' + h); }
// Pasarse de proteína o de ayuno no es malo: el anillo conserva su color. La insignia no tapa «Ayuno 16:8» y Moki no tapa el final de la pantalla
ok(!/--bad/.test(await ev(p, "ring(130,93,112,12,'#d9468f','')")), 'Anillo rojo al pasar la meta de proteína');
for (const [w, lang] of [[320, 'es'], [360, 'pt'], [390, 'es'], [390, 'en']]) {
  await p.setViewportSize({ width: w, height: 844 }); await ev(p, `S.lang='${lang}';S.fast={st:Date.now()-17*36e5,h:16};modal=null;goTab('inicio');render()`); await p.waitForTimeout(120);
  const r = await p.evaluate(() => { const t = document.querySelector('.tile.tok[data-tab=ayuno]'), a = getComputedStyle(t, '::after'), n = document.createRange(); n.selectNodeContents(t.querySelector('.tlh')); const x = Math.max(...[...n.getClientRects()].map(q => q.right)), b = t.getBoundingClientRect(); return [x, b.right - parseFloat(a.right) - a.width.replace('px', '') - (a.boxSizing === 'border-box' ? 0 : 20)]; });
  ok(r[0] <= r[1] + 1, `«Meta ✓» tapa el título de Ayuno a ${w} px (${lang}): ${r}`);
  await ev(p, "goTab('perfil');render()"); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(80);
  const m = await p.evaluate(() => { const w = [...document.querySelector('.wrap').children].filter(x => x.offsetHeight).pop().getBoundingClientRect(), k = document.querySelector('.mokib').getBoundingClientRect(); return [w.bottom, k.top]; }); ok(m[0] <= m[1], `Moki tapa el final de Perfil a ${w} px: ${m}`);
}
ok(!p.errs.length, 'Errores 18-dic: ' + p.errs.join(' | ')); await p.context().close();

/* ---------- 19-dic-2026 ---------- */
p = await abrir();
for (const [lang, L] of Object.entries({
  es: [['Café negro sin azúcar 250 g', 2, 4], ['1 helado de fresa', 150, 260], ['1 porción de torta de café', 200, 350], ['mermelada de fresa 1 cucharada', 30, 60], ['1 batido de fresa', 150, 350], ['1 taza de caldo de res', 5, 40],
    ['100 g de arroz crudo', 350, 370], ['50 g de lentejas secas', 165, 185], ['80 g de pasta cruda', 270, 300], ['2 tortillas de maíz', 100, 130], ['3 tacos de carne', 450, 700], ['tortilla de 3 huevos', 200, 330], ['1 burrito de pollo', 350, 600],
    ['medio pollo asado', 600, 900], ['1/4 de pollo a la brasa', 300, 500], ['1 pollo entero', 1200, 1700], ['1 ala de pollo', 60, 100], ['2 cucharadas de crema de leche', 55, 80], ['galletas de soda 4', 50, 110], ['1 paquete de maní', 150, 200],
    ['tajadas de plátano maduro', 200, 300], ['1 plátano maduro asado', 170, 200], ['10 papas criollas', 180, 300], ['1 taza de queso rallado', 320, 460], ['1 taza de pollo desmechado', 200, 250],
    // lo que no debe cambiar
    ['arroz 100', 125, 135], ['pollo 200', 325, 335], ['media pechuga de pollo', 120, 128], ['medio kilo de pollo', 800, 850], ['1 tortilla', 145, 155], ['sopa de pollo', 80, 90], ['fresas 100 g', 31, 33], ['jugo de naranja', 100, 115], ['torta de zanahoria', 400, 430], ['1 galleta', 45, 50],
    ['20 almendras de un paquete', 130, 150], ['4 galletas del paquete', 185, 200], ['1 muslo de pollo entero', 240, 300], ['arroz con pollo completo', 430, 460], ['1 tortilla de 3 huevos', 200, 230], ['medio pollo 400 g', 640, 970], ['1 paquete de galletas de soda', 100, 150], ['paquete de 4 galletas de soda', 90, 200], ['1 paquetico de maní', 150, 200], ['1 taza de queso crema', 700, 850], ['pasta seca 1 taza', 350, 420], ['ala de pollo', 60, 100]],
  en: [['strawberry ice cream', 150, 260], ['beef broth 1 cup', 5, 40], ['chicken broth 1 cup', 5, 40], ['100 g raw rice', 350, 370], ['half chicken', 600, 900], ['whole chicken', 1200, 1700], ['1 bag of peanuts', 150, 200], ['2 corn tortillas', 100, 130], ['half chicken sandwich', 120, 250], ['half chicken quesadilla', 120, 350], ['half chicken noodle soup', 40, 50], ['10 almonds from a bag', 60, 75], ['chicken soup', 80, 90]],
  pt: [['sorvete de morango', 150, 260], ['bolo de laranja', 200, 350], ['meio frango assado', 600, 900], ['80 g de macarrão cru', 270, 300], ['asa de frango 4', 250, 350], ['creme de leite 2 colheres', 55, 80]] })) {
  const r = await ev(p, `S.lang='${lang}';${JSON.stringify(L.map(x => x[0]))}.map(function(x){var r=localEstimate(x);return r&&r.kcal;})`);
  L.forEach((x, i) => ok(r[i] != null && r[i] >= x[1] && r[i] <= x[2], `«${x[0]}»: ${r[i]} kcal (esperado ${x[1]}–${x[2]})`));
}
await ev(p, "S.lang='es';0");
// Despensa: el aguacate no es agua; se pide cuando falta
ok((await ev(p, "['aguacate','agua','agua tibia'].map(function(x){return DBAS.test(x);})")).join() === 'false,true,true', 'Despensa: «aguacate» cuenta como básico');
// Ayuno: el reloj grande avanza con la pantalla abierta, y al volver a la app Hoy se redibuja
await ev(p, "S.fastPlan={h:0,eat:'12:00'};S.fast={st:Date.now()-60*6e4-3e4,h:16};goTab('ayuno');render()"); ok(!/Te recordamos/.test(await p.innerText('body')), 'Ayuno sin plan promete avisos');
await ev(p, 'S.fast.st-=20*6e4;0'); await p.waitForTimeout(1300); { const t = (await p.innerText('.fhero')).replace(/\s+/g, ' '); ok(/1:20/.test(t) && /14 h (?:39|40)/.test(t), 'Ayuno: reloj congelado: ' + t); }
await ev(p, "S.fast.st=Date.now()-30*36e5;render()"); ok(/(lun|mar|mié|jue|vie|sáb|dom)/.test(await p.innerText('.fmeta')), 'Ayuno de más de un día sin decir qué día');
for (const [t, si] of [['inicio', true], ['perfil', false]]) { await ev(p, `goTab('${t}');render();minV='xx';document.querySelector('.wrap').id='viejo';document.dispatchEvent(new Event('visibilitychange'))`); ok(!!await p.$('#viejo') !== si, 'Volver a la app en ' + t + ': redibujó=' + !si); }
await ev(p, "modal='meal';render();minV='xx';document.querySelector('.sheet').id='viejo';document.dispatchEvent(new Event('visibilitychange'))"); ok(!!await p.$('#viejo'), 'Volver a la app borra el formulario abierto'); await ev(p, 'modal=null;render()');
// Error del servidor de IA: frase clara, el código solo en el detalle
{ const e = await ev(p, "(function(){var f=window.fetch,a=AU;AU={uid:'u',tok:'x',ref:'r',exp:Date.now()+9e9};S.iaOk2=1;window.fetch=function(){return Promise.resolve(new Response(JSON.stringify({error:{message:'UPSTREAM'}}),{status:503}));};return aiCall([{role:'user',content:'x'}],10).then(function(){return {};},function(e){return e;}).then(function(e){window.fetch=f;AU=a;return e;});})()"); ok(/No pude conectar con Moki/.test(e.message) && e.det === 'UPSTREAM', 'Error de IA en crudo: ' + JSON.stringify(e)); }
await ev(p, "S.fast=null;modal='fast';render()"); { const z = await p.evaluate(() => [...document.querySelectorAll('.act .mu')].map(x => parseFloat(getComputedStyle(x).fontSize))); ok(z.length && z.every(x => x <= 14), 'Ventana de ayuno: textos secundarios gigantes ' + z); }
ok(!p.errs.length, 'Errores 19-dic: ' + p.errs.join(' | ')); await p.context().close();
/* ---------- 20-dic-2026 ---------- */
// Platos que se contaban como su ingrediente suelto (ensalada césar = lechuga, piña colada = piña, pandeyuca = pan francés…)
for (const [lang, casos] of Object.entries({
  es: [['ensalada césar', 300], ['un plato de sopa de verduras', 105], ['una sopa de pasta', 135], ['una piña colada', 245], ['pan de yuca', 190], ['dos panes de yuca', 379], ['ensaladas cesar 3', 900], ['sopita de fideos', 135], ['sopa verduras', 105], ['una piña', 75], ['ensalada de frutas', 120], ['pastel de queso', 321], ['Café negro sin azúcar 250 g', 3]],
  en: [['caesar salad', 300], ['vegetable soup', 105], ['ceasar salad', 300], ['pinacolada', 245]],
  pt: [['salada caesar', 300], ['um pastel de queijo', 246], ['salada', 20]] })) {
  p = await abrir({ lang }); for (const [t, k] of casos) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `20-dic: «${t}» (${lang}): ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 20-dic: ' + p.errs.join(' | ')); await p.context().close();
}
/* ---------- 21-dic-2026 ---------- */
// Postres en plural: «2 pasteles de zanahoria» daba 49 kcal (zanahoria suelta) y «pasteles de queso» 90 (queso suelto)
for (const [lang, casos] of Object.entries({
  es: [['pastel de queso', 321], ['pasteles de queso', 321], ['2 pasteles de queso', 642], ['2 tortas de queso', 642], ['tartas de queso', 321], ['2 pasteles de zanahoria', 830], ['tortas de zanahoria', 415], ['2 ponqués de zanahoria', 830], ['2 tartas de manzana', 593], ['2 pies de manzana', 593], ['2 cheesecakes', 642], ['queso', 90], ['zanahoria', 25], ['manzana', 94]],
  en: [['2 cheesecakes', 642], ['2 carrot cakes', 830], ['2 apple pies', 593]],
  pt: [['2 bolos de cenoura', 830], ['2 tortas de maçã', 593], ['bolo de cenoura', 415]] })) {
  p = await abrir({ lang }); for (const [t, k] of casos) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `21-dic: «${t}» (${lang}): ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 21-dic: ' + p.errs.join(' | ')); await p.context().close();
}
// Escaneo 21-dic: eggnog contado como huevo (343), «1 y 1/2 arepa» = media arepa (92), quart/gallon/pint/stick como porción genérica, muslo con valores de pechuga
p = await abrir({ lang: 'es' });
for (const [t, k] of [['1 cup of eggnog', 211], ['1 taza de eggnog', 211], ['2 eggs', 143], ['1 y 1/2 arepa', 276], ['2 y 1/2 huevos', 179], ['1 y ½ pan', 119], ['1 1/2 arepa', 276], ['1 y 1/2 taza de arroz', 468],
  ['1 quart of milk', 577], ['1/2 gallon of milk', 1155], ['1 pint of beer', 203], ['1 stick of butter', 810], ['1 muslo de pollo', 255], ['uma coxa de frango', 255], ['2 chicken thighs', 510], ['1 pechuga de pollo', 248], ['1 cup egg nog', 211], ['a pint of beer', 203], ['half gallon of milk', 1155], ['1/2 stick of butter', 409]]) {
  const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `escaneo 21-dic: «${t}»: ${r} kcal; esperado ${k}`);
}
for (const t of ['as 12 e 1/2 almocei arroz', 'a 1 e 1/2 comi pão', '2 sticks de zanahoria', '1 stick of string cheese', '1 pint of strawberries']) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(r < 200, `escaneo 21-dic: «${t}» no debe inflarse: ${r} kcal`); }
ok(!/\by\b/i.test(await ev(p, `(localEstimate('1 y ½ pan')||{}).name||''`)), 'escaneo 21-dic: «1 y ½ pan» no debe guardar «Y0»');
ok(!p.errs.length, 'Errores escaneo 21-dic: ' + p.errs.join(' | ')); await p.context().close();
/* ---------- 22-dic-2026 ---------- */
// Paquetes de cerveza (142 = una sola), «1 pizza de 8 porciones» (293 = una tajada), panes por pieza (80 = una tajada de pan), «mil» como 1000
for (const [lang, casos] of Object.entries({
  es: [['1 six pack de cerveza', 851], ['una canasta de cerveza', 4257], ['comí canasta de cerveza', 4257], ['1 pizza de 8 porciones', 2341], ['2 pizzas de 8 porciones', 4682], ['un pan francés', 150], ['1 pan de hamburguesa', 140], ['1 pan de queso', 145], ['mil gramos de papa', 870], ['mil quinientos gramos de arroz', 1950],
    ['2 cervezas', 284], ['2 tajadas de pizza de 8 porciones', 585], ['media pizza de 8 porciones', 1170], ['una pizza', 293], ['1 pan', 80], ['1 pan hamburguesa', 638], ['café negro sin azúcar 250 g', 3], ['dos mil gramos de arroz', 2600], ['garrafa de cerveja 1 litro', 430], ['tomé de la canasta de cerveza 2 cervezas', 284], ['um pãozinho', 150], ['arroz 1000 200 g pollo', 1630], ['1 pizza de 8 porciones 3 tajadas', 293]],
  en: [['a six-pack of beer', 851], ['a case of beer', 3406], ['one thousand ml of milk', 610], ['2 hamburger buns', 279], ['in case of beer', 142]],
  pt: [['um engradado de cerveja', 6192], ['uma garrafa de cerveja', 258], ['um litrão de cerveja', 430], ['um pão francês', 150], ['2 pãezinhos', 300]] })) {
  p = await abrir({ lang }); for (const [t, k] of casos) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `escaneo 22-dic: «${t}» (${lang}): ${r} kcal; esperado ${k}`); }
ok(!p.errs.length, 'Errores escaneo 22-dic: ' + p.errs.join(' | ')); await p.context().close();
}
/* ---------- 23-dic-2026 (turno) ---------- */
// «comí las 2 y 1/2 arepas» contaba media arepa (92): la guardia de hora tomaba el artículo «las» como «a las». Con «y media» ya daba 460
{ p = await abrir({ lang: 'es' });
  for (const [t, k] of [['comí las 2 y 1/2 arepas', 460], ['las 2 y 1/2 arepas', 460], ['comí las 1 y 1/2 arepas', 276], ['me comí las 3 y 1/2 empanadas', 882], ['las 2 y media arepas', 460], ['las 2 y 1/2 tazas de arroz', 780]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `23-dic: «${t}»: ${r} kcal; esperado ${k}`); }
  // «las 12 y 1/2» sin alimento detrás sigue siendo la hora: no son 12,5 porciones
  // y no se infla una hora sin «a»: N mayor que 3, «vino» (verbo), artículo que no concuerda («las huevos») o «tipo / a eso de las» (auditoría, ronda 1)
  for (const [t, k] of [['las 12 y 1/2 arroz con pollo', 345], ['desayuno las 7 y 1/2 huevos', 36], ['las 12 y 1/2 vino', 64], ['tipo las 2 y 1/2 arepas', 92], ['a eso de las 7 y 1/2 vino el domicilio con 2 empanadas', 568], ['las 7 y 1/2 papa me dio arepa', 249]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `23-dic: «${t}»: ${r} kcal; esperado ${k} (igual que antes: es la hora)`); }
  for (const t of ['las 12 y 1/2 almorcé arroz', 'a las 12 y 1/2 almorcé arroz']) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(r > 0 && r < 300, `23-dic: «${t}»: ${r} kcal (es la hora, no una cantidad)`); }
  ok(!p.errs.length, 'Errores 23-dic: ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 23-dic-2026 (turno de las 5) ---------- */
// La hora con fracción en número dejaba media porción: «desayuné a las 7 y 1/2 dos huevos» = 36 kcal (horaNum quitaba «a las 7 y» y quedaba «1/2»). Con «y media» en letras ya daba 143
{ p = await abrir({ lang: 'es' });
  for (const [t, k] of [['desayuné a las 7 y 1/2 dos huevos', 143], ['a las 12 y 1/2 almorcé arroz', 195], ['a las 7 y 1/4 comí 2 huevos', 143], ['desayuné a las 8 y ½ una arepa', 184], ['a la 1 y 1/2 almorcé arroz', 195],
    ['às 12 e 1/2 almocei arroz', 195], ['as 7 e ¼ comi 2 ovos', 143], ['at 7 and 1/2 i ate two eggs', 143], ['a las 7 y 1 / 2 comí 2 huevos', 143]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `23-dic (5): «${t}»: ${r} kcal; esperado ${k}`); }
  // con una unidad detrás, la fracción puede ser de la medida: no se toca (igual que antes)
  for (const [t, k] of [['a las 2 y 1/2 tazas de arroz', 156], ['a la 1 y 1/2 kg de papa', 435], ['as 7 e 1/2 pedaço de pão', 40], ['a las 7 y 1/2 rebanada de pan', 40], ['a las 7 y 1/2 plato de arroz', 98]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `23-dic (5): «${t}»: ${r} kcal; esperado ${k} (igual que antes)`); }
  ok(!p.errs.length, 'Errores 23-dic (5): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 23-dic-2026 (turno de la 1 p. m.) ---------- */
// «las 7 y media» sin «a» al comienzo se contaba como 7,5 porciones: «las 7 y media desayuné huevos» = 536 kcal, «las 12 y media almuerzo pollo» = 3.094. Ahora es la hora, como «7 y media» sin artículo; «las 2 y media arepas» sigue siendo cantidad
{ p = await abrir({ lang: 'es' });
  for (const [t, k] of [['las 7 y media desayuné huevos', 72], ['las 12 y media almuerzo pollo', 248], ['a eso de las 7 y media desayuné huevos', 72], ['la 7 y media comí 2 huevos', 143], ['hoy las 8 y cuarto desayuné 2 huevos', 143],
    ['las 2 y media arepas', 460], ['comí las 2 y media arepas', 460], ['las dos y media tazas de arroz', 780], ['las 2 y media kg de papa', 2175], ['2 y media kg de papa', 2175]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `23-dic (13): «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 23-dic (13): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 23-dic-2026 (escaneo de las 6:23 p. m.) ---------- */
// Ponche de huevo/rompope/gemada contaban 1 huevo (72); «café con poca leche» sumaba un vaso de leche (149); «500grs», «1 ltr», «300 mls» no eran unidad
{ p = await abrir({ lang: 'es' });
  for (const [t, k] of [['ponche de huevo', 224], ['rompope', 224], ['gemada', 224], ['café con un poco de leche', 15], ['café con poca leche', 15], ['café com pouco leite', 15],
    ['arroz 500grs', 650], ['500grs de arroz', 650], ['pollo 250grms', 413], ['leche 1 ltr', 610], ['2 ltrs coca cola', 840], ['café negro sin azúcar 250 g', 3], ['café con leche', 101], ['huevo', 72], ['ponche de frutas', null]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(k == null ? r !== 224 : Math.abs(r - k) <= 2, `escaneo 23-dic: «${t}»: ${r} kcal; esperado ${k}`); }
  // Ayuno 16:8 (12:00–20:00): la cena de las 20:00 caía justo fuera de la ventana y desaparecía de «Horarios de hoy», de los avisos y de Moki
  await ev(p, `S.fastPlan={h:16,eat:'12:00'}`);
  ok(await ev(p, `JSON.stringify(mealSched())`) === JSON.stringify([[13, 0, 'almuerzo'], [16, 30, 'merienda'], [19, 30, 'cena']]), 'escaneo 23-dic: 16:8 sin cena: ' + await ev(p, `JSON.stringify(mealSched())`));
  await ev(p, `S.fastPlan={h:18,eat:'12:00'}`); ok(await ev(p, `JSON.stringify(mealSched())`) === JSON.stringify([[13, 0, 'almuerzo'], [16, 30, 'merienda']]), 'escaneo 23-dic: 18:6 (12–18) sin cambio');
  await ev(p, `S.fastPlan=null`); ok(await ev(p, `mealSched().length`) === 4, 'escaneo 23-dic: sin ayuno, 4 comidas');
  // Nivel de actividad en femenino (Perfil decía «Mujer · … · Sedentario»)
  ok(await ev(p, `actN('Sedentario')+'|'+actN('Muy activo')`) === 'Sedentaria|Muy activa', 'escaneo 23-dic: actividad en femenino (es)');
  await ev(p, `S.lang='pt'`); ok(await ev(p, `actN('Sedentario')+'|'+actN('Muy activo')`) === 'Sedentária|Muito ativa', 'escaneo 23-dic: actividad en femenino (pt)');
  await ev(p, `S.lang='en'`); ok(await ev(p, `actN('Sedentario')`) === 'Sedentary', 'escaneo 23-dic: en inglés no cambia');
  await ev(p, `S.lang='es';S.prof.sex='M'`); ok(await ev(p, `actN('Sedentario')`) === 'Sedentario', 'escaneo 23-dic: hombre sin cambio');
  ok(!p.errs.length, 'Errores escaneo 23-dic: ' + p.errs.join(' | ')); await p.context().close(); }
// Hoy abierta sin tocar nada: a las 10:00 Moki debe cambiar de ánimo (antes seguía «¡Buen día!» y el widget recibía otro Moki)
{ const cx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota' }); const q = await cx.newPage(); q.errs = []; q.on('pageerror', e => q.errs.push(e.message));
  await q.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  await q.clock.install({ time: new Date('2026-12-23T09:50:00-05:00') });
  await q.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); if (!localStorage.getItem('mt-state')) localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), onb: true, onbDay: '2026-10-01', lang: 'es', units: 'met', name: 'Ana', legal: true, catLvl: 9, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'none' }, meals: [{ d: '2026-12-22', t: '13:00', n: 'Arroz', k: 300 }], water: { '2026-12-22': 1000 } })); });
  await q.goto('http://localhost/'); await q.waitForFunction(() => window.__ev); await q.clock.runFor(1500);
  const pinta = () => q.evaluate(() => window.__ev("Object.keys(MOCHI).filter(k=>MOCHI[k]===(document.querySelector('.moki .mimg img')||{}).src).join()"));
  const a = await pinta(); await q.clock.runFor(25 * 60 * 1000); const z = await pinta(), m = await q.evaluate(() => window.__ev('hoyMoki().mood'));
  ok(m && z !== a && /zz|sed/.test(z), `escaneo 23-dic: a las 10:15 Hoy debe mostrar el ánimo nuevo (${m}); se ve «${a}» → «${z}»`);
  ok(!q.errs.length, 'Errores escaneo 23-dic (ánimo): ' + q.errs.join(' | ')); await cx.close(); }
/* ---------- 24-dic-2026 (turno de las 5) ---------- */
// «2 y media lb de carne» perdía las libras (375 kcal en vez de 2.838) y «2 y media oz de queso» las onzas (90 en vez de 213): horaIni no tenía lb ni oz en su lista de unidades (sí libras y onzas)
{ p = await abrir({ lang: 'es' });
  for (const [t, k] of [['2 y media lb de carne', 2838], ['las 2 y media lb de carne', 2838], ['2 y media oz de queso', 213], ['2 y media lbs de carne', 2838], ['2 e meia lb de carne', 2838], ['las 7 y media desayuné huevos', 72], ['las siete y veinte lb de carne', 375], ['siete y veinte oz de queso', 90], ['las diez y veinte lb de pollo', 248]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `24-dic (5): «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 24-dic (5): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 25-dic-2026 (turno de la 1 a. m.) ---------- */
// Código de barras: los valores por 100 g salían de la porción ya redondeada (porción de 1 ml de una bebida de 46 kcal/100 ml → 0 kcal/100 g; al editar a 250 ml daba 0),
// y no se guardaban azúcar ni sodio aunque Open Food Facts los trae (Coca-Cola de 355 ml con 0 g de azúcar). Al editar los gramos, azúcar y sodio siguen a las kcal sin redondear, o a los gramos si no hay kcal
{ p = await abrir({ lang: 'es' });
  const bc = (n, x) => p.evaluate(([n, x]) => { const f = window.fetch; window.fetch = () => Promise.resolve(new Response(JSON.stringify({ product: { product_name: 'P', nutriments: n, ...x } })));
    return window.__ev(`S.meals=[];modal='meal';render();offLookup('1').then(function(){var m=S.meals.pop();if(m)m.v=m.it[0].v,m.g=m.it[0].g,m.u=m.it[0].u;return m;})`).finally(() => { window.fetch = f; }); }, [n, x]);
  const edita = async (m, g) => { await ev(p, `S.meals=[Object.assign(${JSON.stringify(m)},{_id:'z'})];modal='meals';render()`); await p.click('[data-mi]'); await p.waitForTimeout(80);
    await p.fill('.sc-g', String(g)); await p.dispatchEvent('.sc-g', 'input'); await p.waitForTimeout(80); await p.click('[data-act=msave]'); await p.waitForTimeout(80); return ev(p, `S.meals[0]`); };
  const D1 = [{ 'energy-kcal_serving': 0.46, 'energy-kcal_100g': 46, carbohydrates_serving: 0.115, carbohydrates_100g: 11.5, sugars_serving: 0.115, sugars_100g: 11.5, sodium_100g: 0.01 }, { serving_size: '1 ml', serving_quantity: 1 }];
  let m = await bc(...D1);
  ok(m && Math.abs(m.v[0] - 46) < 0.5 && Math.abs(m.v[2] - 11.5) < 0.1 && m.az === 0.115 && m.na === 0.1, '25-dic: porción de 1 ml: ' + JSON.stringify(m));
  let e = await edita(m, 250); ok(e && e.k === 115 && e.c === 29 && e.az === 28.75 && e.na === 25, '25-dic: 1 ml editado a 250 ml: ' + JSON.stringify(e));
  // 25-dic (turno de las 5): editar en dos pasos (1 → 2 → 250 ml) ya no pierde el azúcar: msave redondeaba az/na a entero (0,23 g → 0)
  e = await edita(m, 2); ok(e && e.az === 0.23 && e.na === 0.2, '25-dic (5): 1 → 2 ml conserva azúcar y sodio: ' + JSON.stringify(e));
  e = await edita(e, 250); ok(e && e.k === 115 && e.az === 28.75 && e.na === 25, '25-dic (5): 1 → 2 → 250 ml, azúcar 28,75 g y sodio 25 mg: ' + JSON.stringify(e));
  m = await bc({ 'energy-kcal_serving': 149, 'energy-kcal_100g': 42, carbohydrates_serving: 38.7, sugars_serving: 38.7, sugars_100g: 10.9, sodium_serving: 0.035, sodium_100g: 0.01 }, { serving_size: '355 ml', serving_quantity: 355 });
  ok(m && m.k === 149 && m.az === 38.7 && m.na === 35, '25-dic: Coca-Cola 355 ml, azúcar 38,7 g y sodio 35 mg: ' + JSON.stringify(m));
  e = await edita(m, 710); ok(e && e.k === 298 && e.az === 77.4 && e.na === 70, '25-dic: Coca-Cola editada a 710 ml: ' + JSON.stringify(e));
  m = await bc({ 'energy-kcal_serving': 0, 'energy-kcal_100g': 0, sugars_100g: 0, sodium_100g: 0.012 }, { serving_size: '330 ml', serving_quantity: 330 });
  e = await edita(m, 660); ok(m && m.na === 39.6 && e && e.k === 0 && e.na === 79.2, '25-dic: gaseosa cero 330 → 660 ml, sodio 39,6 → 79,2: ' + JSON.stringify([m && m.na, e]));
  m = await bc({ 'energy-kcal_100g': 42, sugars_100g: 10.6, salt_100g: 0 }, {});
  ok(m && m.k === 42 && m.az === 10.6 && m.na === null && m.g === 100, '25-dic: solo por 100 g, sin sodio queda null: ' + JSON.stringify(m));
  m = await bc({ 'energy-kcal_serving': 140, proteins_serving: 2 }, { serving_size: '1 paquete' });
  ok(m && m.u === 1 && m.v[0] === 140 && m.v[1] === 2 && m.az === null, '25-dic: porción sin gramos sigue por porción: ' + JSON.stringify(m));
  m = await bc({ 'energy-kcal_serving': 140, proteins_100g: 7, sugars_100g: '', sodium_100g: -0.2 }, { serving_size: '30 g' });
  ok(m && m.p === 2 && Math.abs(m.v[1] - 7) < 0.01 && m.az === null && m.na === null, '25-dic: proteína solo por 100 g; azúcar vacío y sodio negativo quedan null: ' + JSON.stringify(m));
  ok(!p.errs.length, 'Errores 25-dic: ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 25-dic-2026 (turno de la 1 p. m.) ---------- */
// «un huevo y medio», «una arepa y media», «um ovo e meio», «an egg and a half» perdían la media (72 kcal = 1 huevo): la regla de «y media» solo miraba el número o la unidad justo antes
{ for (const [lang, L] of [['es', [['un huevo y medio', 107], ['1 huevo y medio', 107], ['una arepa y media', 276], ['dos huevos y medio', 179], ['dos arepas y media', 460], ['comí un huevo y medio y una arepa', 291], ['un huevo y medio 2 huevos', 250], ['una arepa y media 1 arepa', 460], ['un huevo y medio 2 arepas', 475], ['un huevo y medio 100 kcal', 100], ['una arepa y media 300 kcal', 300],
      ['un huevo y media arepa', 164], ['una arepa y media hora', 184], ['un vaso y medio de leche', 220], ['una pizza y media', 439], ['desayuné un huevo a las siete y media', 72]]],
    ['pt', [['um ovo e meio', 107], ['uma banana e meia', 160], ['as 7 ovos e meio', 501], ['um ovo e meio 2 ovos', 250]]], ['en', [['an egg and a half', 107], ['one egg and a half', 107], ['two eggs and a half', 179], ['an egg and a half 2 eggs', 250]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `25-dic (13) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    ok(!p.errs.length, 'Errores 25-dic (13): ' + p.errs.join(' | ')); await p.context().close(); } }
/* ---------- 25-dic-2026 (turno de las 4 p. m.) ---------- */
// En inglés el plato va al final: «3 sugar cookies» contaba azúcar (58), «chicken pizza 2 slices» pollo (99), «cheese cake slice» queso (90)
{ p = await abrir({ lang: 'en' });
  for (const [t, k] of [['3 sugar cookies', 144], ['3 oatmeal cookies', 144], ['peanut butter cookies', 48], ['chicken pizza 2 slices', 585], ['2 slices chicken pizza', 585], ['chicken pizza', 293], ['ham pizza', 293], ['bbq chicken pizza', 293],
    ['cheese cake slice', 321], ['1 slice of cheese cake', 321], ['sugar', 19], ['chicken', 248], ['peanut butter', 188], ['oatmeal', 156], ['cheese', 90], ['chicken and pizza', 540], ['pepperoni pizza', 293], ['cheesecake', 321],
    ['peanut butter cookie milkshake', 357], ['sugar cookie milkshake', 357], ['butter cookies milk shake', 357], ['oatmeal cookie milkshake', 357], ['butter cookies and a milkshake', 405], ['1 pack of sugar cookies', 192], ['a bag of butter cookies', 192], ['chicken spinach pizza', 293], ['2 slices chicken spinach pizza', 585], ['chicken ham pizza', 293]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `25-dic (16): «${t}»: ${r} kcal; esperado ${k}`); }
  await ev(p, `S.lang='es'`); for (const [t, k] of [['pizza de pollo', 293], ['torta de queso', 321], ['queso', 90], ['galletas saltinas', 102], ['1 paquete de galletas', 192]]) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `25-dic (16) es: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 25-dic (16): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 25-dic-2026 (escaneo de las 6:23 p. m.) ---------- */
// La fila de galletas con sabor (turno de las 4) se comía la bebida o el helado que venía después («sugar cookie latte» = 1 galleta, 48 kcal; «grande sugar cookie latte 16 oz» = 454 g de galleta, 2.177)
// y una taza de galletas pesaba 240 g (1.152 kcal). Ahora la bebida de café con sabor a galleta cuenta como latte, el helado como helado y la taza de galletas son 100 g
{ p = await abrir({ lang: 'en' });
  for (const [t, k] of [['sugar cookie latte', 101], ['grande sugar cookie latte 16 oz', 191], ['butter cookie cold brew 16 oz', 191], ['peanut butter cookie mocha', 101], ['sugar cookie ice cream', 207], ['peanut butter cookie ice cream', 207],
    ['1 cup of oatmeal cookies', 480], ['a cup of sugar cookies', 480], ['3 sugar cookies', 144], ['peanut butter cookie milkshake', 357], ['1 pack of sugar cookies', 192], ['butter cookies and a milkshake', 405], ['2 tbsp butter cookies', 134],
    ['3 sugar cookies and a latte', 245], ['latte', 101], ['strawberry ice cream', 207], ['peanut butter cookie ice cream sandwich', 214], ['sugar cookie coffee cake', 48], ['sugar', 19], ['butter', 100]]) {
    const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `25-dic (escaneo): «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 25-dic (escaneo): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 26-dic-2026 (turno de la 1 a. m.) ---------- */
// «una copa y media de vino», «un plato y medio de arroz», «a can and a half of beer» contaban MEDIA medida (64, 98 y 142 kcal): la regla de «y media» solo conocía taza, vaso, cuchara, libra, kilo, litro, porción y tajada
{ for (const [lang, L] of [['es', [['una copa y media de vino', 191], ['dos copas y media de vino', 319], ['una lata y media de cerveza', 226], ['lata y media de cerveza', 226], ['un plato y medio de arroz', 293], ['dos platos y medio de arroz con pollo', 735], ['un plato y medio de pollo', 371], ['una rebanada y media de pan', 119], ['una onza y media de queso', 128],
      ['una botella y media de vino', 956], ['2 kg y medio de papa', 2175], ['un paquete y medio de galletas', 288], ['1.5 paquetes de galletas', 288], ['una rebanada y media de pizza', 439], ['a las 7 y media un plato y medio de arroz', 293], ['un plato y medio de arroz y una lata y media de cerveza', 518],
      ['una taza y media de arroz', 468], ['tajada y media de pizza', 439], ['una copa de vino', 128], ['un paquete de galletas', 192], ['pan 2 rebanadas y medio aguacate', 239], ['20 g y medio aguacate', 80], ['un plato y medio de arroz 400 g', 520], ['una botella y media de cerveza 750 ml', 323], ['a las 8 rebanada y media de pizza', 439], ['a las 7 y media rebanada y media de pizza', 439], ['a eso de las 8 un plato y medio de arroz', 293], ['almuerzo 12: plato y medio de arroz', 293], ['huevos 2 plato y medio de arroz', 436], ['galletas paquete y medio', 288], ['galletas 2 paquetes', 384], ['20 almendras de un paquete', 139], ['leche 2 l y medio', 1525], ['a las 8:15 rebanada y media de pizza', 439], ['cena 20:15 rebanada y media de pizza', 439], ['a las 7 y 1/2 rebanada y media de pizza', 439], ['tipo 8 plato y medio de arroz', 293], ['cené 8 plato y medio de arroz', 293], ['tipo 3 plato y medio de arroz', 293], ['tipo 8 onza y media de queso', 128], ['arroz 8 plato y medio', 293], ['6 onza y media de pollo', 304], ['8.30 plato y medio de arroz', 293], ['sobre las 9 me tomé una copa y media de vino', 191], ['cena 2 porción y media de pan', 199], ['2 arepas 2 porción y media de galletas', 488], ['un plato y medio 400 g de arroz', 520], ['comí 2 taza y media de arroz', 780], ['almorcé a la una rebanada y media de pizza', 439], ['galletas 6 paquete', 288], ['rebanada y media de pizza 200 g', 532], ['un plato y medio de arroz 150 g de pollo', 540], ['una lata y media de cerveza de 330 ml', 213], ['una lata de atún y media arepa', 231]]],
    ['pt', [['uma lata e meia de cerveja', 226], ['um prato e meio de arroz', 293], ['uma taça e meia de vinho', 191], ['por volta das 8 prato e meio de arroz', 293], ['lá pelas 8 taça e meia de vinho', 191], ['lá pelas 4 porção e meia de feijão', 286], ['uma fatia e meia de pão', 119], ['um copo e meio de leite', 220]]], ['en', [['a can and a half of beer', 226], ['a plate and a half of rice', 293], ['2 cans and a half of beer', 376], ['a cup and a half of rice', 468], ['a slice and a half of pizza', 439], ['at 8:15 slice and a half of pizza', 439], ['by 8 glass and a half of wine', 191], ['4 slice and a half of bread', 358], ['around 9 i had a glass and a half of wine', 191], ['quarter past 7 plate and a half of rice', 293], ['glass and a half of wine', 191], ['cookies 6 pack', 288]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `26-dic ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    ok(!p.errs.length, 'Errores 26-dic: ' + p.errs.join(' | ')); await p.context().close(); } }
/* ---------- 26-dic-2026 (turno de la 1 p. m.) ---------- */
// «sobre las 9 tomé una copa de vino» contaba 9 copas (1.148 kcal): solo se reconocía la hora con «a las / às / at». «Sobre las 2 arepas», «cerca de las 3 tazas» y «about 9 almonds» siguen siendo cantidades
{ for (const [lang, L] of [['es', [['sobre las 9 tomé una copa de vino', 128], ['a eso de las 9 comí 2 huevos', 143], ['tipo 9 me tomé una copa de vino', 128], ['después de las 9 cené 2 huevos', 143], ['entre las 8 y las 9 tomé una copa de vino', 128], ['entre 8 y 9 tomé una copa de vino', 128], ['sobre las 9 y media cené 2 huevos', 143], ['sobre las 7 y 1/2 dos huevos', 143], ['vino sobre las 9', 128], ['alrededor de las 9 arroz con pollo', 443],
      ['a eso de las 7 desayuné 2 huevos y una arepa, y sobre las 10 una manzana', 421], ['2 huevos a eso de las 8 y pan a eso de las 9', 223], ['como a las 9 dos tajadas de pan', 159], ['queso sobre las 2 arepas', 458], ['sobre las 9:30 lentejas con arroz', 369], ['como a las 8:30 galletas maría', 48], ['después de las 2 coca colas', 294], ['después de las 2 sándwiches tomé un café', 706], ['galletas tipo 10 me comí', 480], ['galletas integrales tipo 8 me comí', 384], ['como a las 9 y 45 empanadas', 252], ['como a las 9 y cinco café con leche', 101], ['a eso de las 9 y veinticinco empanadas', 252], ['sobre las 9 y quince empanadas', 252], ['casi a las 9 45 café con leche', 101], ['casi a las 9 y 10 arroz con pollo', 443], ['sobre las 9 y cuarenta y cinco 2 huevos', 143], ['después de las 2 arepas tomé un café', 370], ['cerca de las 2 y media tazas de arroz', 780], ['cerca de 2 tazas de arroz', 624], ['a las 9 una copa de vino', 128]]],
    ['pt', [['depois das 9 tomei uma taça de vinho', 128], ['umas 9 comi 2 ovos', 143], ['lá pelas 9 e meia duas fatias de pão', 159], ['umas 9 amêndoas', 63]]],
    ['en', [['around 9 i had a glass of wine', 128], ['by 9 2 eggs', 143], ['between 8 and 9 i had a glass of wine', 128], ['around 9 30 i had a glass of wine', 128], ['at half past 8 i ate two slices of toast', 159], ['ten past 9 i had one banana', 107], ['about 8 330 ml beers', 1135], ['about 7 12 oz beers', 1024], ['about 7 12-oz beers', 1024], ['around 9 i had a 12-oz beer', 146], ['pizza slices about 7 i ate', 2048], ['cookies about 4 i ate', 192], ['about 9 almonds', 63], ['about 3 cups of rice', 936], ['about two 12 oz beers', 293], ['around 2 eggs', 143]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `26-dic (13) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    ok(!p.errs.length, 'Errores 26-dic (13): ' + p.errs.join(' | ')); await p.context().close(); } }
/* ---------- 26-dic-2026 (turno de las 4 p. m.) ---------- */
// «pedí dos cervezas» contaba una (142): el número en letras solo valía al principio. Y «about 8 1/2 oz» no es una hora
{ for (const [lang, L] of [['es', [['pedí dos cervezas', 284], ['solo dos huevos', 143], ['sobre las 9 pedí dos cervezas', 284], ['un poco antes de las 9 me comí dos huevos', 143], ['hacia las 9 cené solo dos huevos', 143], ['me comí uno de los dos huevos', 72], ['tipo ocho café con leche', 101], ['nos comimos entre los dos papas fritas', 374], ['anoche sobre las 9 pedí dos vasos de leche de 250 ml', 305], ['una rica pizza cuatro quesos', 293], ['jugo de dos naranjas', 108], ['entre los dos comimos una pizza', 293]]],
    ['pt', [['lá pelas 8 comi só dois ovos', 143], ['por volta das 8 já tinha comido dois ovos', 143], ['comi uma das duas maçãs', 94], ['comi um dos dois ovos', 72], ['depois das nove batatas fritas', 374], ['lá pelas 9 pedi duas cervejas de 350 ml', 301]]],
    ['en', [['i only had two eggs', 143], ['i ate one of the two cookies', 48], ['around nine pizza', 293], ['breakfast around eight eggs and toast', 151], ['meal two chicken and rice', 443], ['just after 9 i had two beers', 284], ['i had about 8 1/2 oz of chicken', 398], ['about 7 1/2 cups of milk', 1098]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `26-dic (16) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    ok(!p.errs.length, 'Errores 26-dic (16): ' + p.errs.join(' | ')); await p.context().close(); } }
// «pedí 3 cervezas y tomé una» sumaba las tres (426): cuenta lo que se comió. Y la hora al final («two eggs and toast around 12») tampoco multiplica
{ for (const [lang, L] of [['es', [['pedí tres cervezas y tomé una', 142], ['pedí 3 cervezas y tomé una', 142], ['compré dos empanadas y me comí una y luego la otra', 504], ['compré dos empanadas y me comí una y mi hijo la otra', 252], ['llevé 2 sándwiches y comí uno a las 10 y otro a las 4', 704], ['me comí dos arepas y sobró una', 368], ['llevé dos bananos, me comí uno antes del gimnasio y uno después', 214], ['pedí dos pizzas, una de pollo y una de queso', 585], ['hice 2 huevos al desayuno y comí un huevo en la cena', 215], ['pedí tres cervezas, una para mí y dos para mis amigos', 142], ['pedí una hamburguesa para mí y una para mi hijo', 559], ['después del café una copa y media de vino', 193], ['pedí dos hamburguesas y me comí una hamburguesa', 559], ['pedí dos hamburguesas y le di una a mi hijo', 559], ['llevé 2 sándwiches, comí uno a las 10 y el otro a las 4', 704], ['pedí 3 cervezas, tomé una y después dos más', 426], ['pedí tres hamburguesas y mi esposo se comió una', 1118], ['pedí 2 cervezas de 330 ml y tomé una', 142], ['pedí dos huevos y comí uno más tarde', 72], ['pedí tres empanadas y sobró una', 504], ['a las 9 pedí tres cervezas y tomé una', 142], ['pedí tres arepas con queso y me comí una', 274], ['pedí cuatro arepas pero solo me comí dos', 368], ['pedí tres cervezas y tomé una y media', 213], ['compré seis empanadas y me comí la mitad', 756], ['de las seis galletas me comí dos', 96], ['no comí dos huevos, comí uno', 72], ['pedí dos copas y media de vino y tomé una', 128], ['pedí 2 empanadas de carne y comí una a las 9', 252],
      ['pedí tres cervezas y tomé una copa de vino', 553], ['comí dos arepas y comí una más', 368], ['comí dos huevos y tomé un café', 145], ['comí tres galletas y tomé un vaso de leche', 290], ['una arepa tipo 9', 184], ['galletas tipo 10', 480]]],
    ['pt', [['pedi 4 pães e comi só dois', 159], ['dos seis biscoitos comi dois', 96], ['um ovo umas 9', 72]]],
    ['en', [['i cooked three eggs but only ate one', 72], ['of the six cookies i ate two', 96], ['ordered 4 slices of pizza and ate half', 585], ['i packed two sandwiches and ate one at 10 and the other at 4', 704], ['i ordered three beers, drank one and then two more', 426], ['i had two eggs and drank a beer', 285], ['we had two eggs and toast around 12', 223], ['i had a glass of wine around 9', 128], ['almonds about 12', 83]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `26-dic (17) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    ok(!p.errs.length, 'Errores 26-dic (17): ' + p.errs.join(' | ')); await p.context().close(); } }
/* ---------- 26-dic-2026 (escaneo de las 6:23 p. m.) ---------- */
// «café con leche deslactosada» sumaba un café y un vaso de leche (149): el «de» de «leche de almendras» no tenía fin de palabra. «Pedí una pizza y comí 3 tajadas» contaba una. Las tiras de pollo pesaban como una pechuga y la club soda como una gaseosa
{ for (const [lang, L] of [['es', [['café con leche deslactosada', 101], ['un café con leche descremada', 101], ['café con leche de almendras', 38], ['pedí una pizza y comí 3 tajadas', 878], ['pedí una pizza y me comí dos tajadas', 585], ['pedí una pizza y comí 3 tajadas a las 8', 878], ['pedí dos pizzas y me comí dos porciones de pizza', 585], ['comí una pizza y comí 2 tajadas de pan', 452], ['comí 2 tajadas de pizza y comí 3 tajadas de pizza', 1463], ['almorcé 2 porciones de pizza y comí 1 porción de pizza', 878], ['chicken tenders a la plancha', 248], ['deditos de pollo a la parrilla', 248], ['4 deditos de pollo', 542], ['150 g de tiras de pollo a la plancha', 248], ['200 g de tiras de pollo', 330], ['ensalada con tiras de pollo', 268], ['cené pizza y comí una porción pequeña de ensalada', 313], ['comí media pizza y comí 2 tajadas', 837], ['almorcé pizza y comí 2 porciones de torta', 293], ['pedí una pizza y una coca cola y comí 2 tajadas de la pizza', 732], ['pedí una pizza y una coca cola y comí 2 tajadas', 732], ['desayuné pizza. almorcé arroz con pollo y comí 2 porciones', 735]]],
    ['pt', [['café com leite desnatado', 101], ['pedi uma pizza e comi duas fatias', 585], ['pedi pizza e comi 3 fatias', 878]]],
    ['en', [['ordered a large pizza and had 2 slices', 585], ['ate 2 slices of pizza and had 3 slices of pizza', 1463], ['we ordered two pizzas and i only ate two slices', 585], ['5 chicken tenders', 678], ['3 chicken strips', 407], ['chicken breast', 248], ['6 oz grilled chicken strips', 281], ['100 g chicken strips grilled', 165], ['100 g chicken tenderloin', 165], ['12 oz club soda', 0], ['soda', 147]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `26-dic (escaneo) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    // código de barras: la porción en onzas o cc no se leía y se guardaban 100 g; si también trae gramos o ml, mandan esos
    if (lang === 'es') for (const [t, g] of [['8 fl oz', 236.6], ['1 vaso (200 cc)', 200], ['2 oz', 56.7], ['1 oz (28 g)', 28], ['8 fl oz (240 ml)', 240], ['33 cl', 330], ['1/2 oz', 0], ['1 galleta', 0]]) { const r = await ev(p, `offG(${JSON.stringify(t)})`); ok(Math.abs(r - g) < .1, `26-dic (escaneo): porción «${t}»: ${r}; esperado ${g}`); }
    ok(!p.errs.length, 'Errores 26-dic (escaneo): ' + p.errs.join(' | ')); await p.context().close(); } }
/* ---------- 27-dic-2026 (turno de las 5 a. m.) ---------- */
// «no café da manhã dois ovos» contaba una taza de café (2 kcal) y perdía los huevos; el café que sí se toma sigue contando
{ p = await abrir({ lang: 'pt' });
  for (const [t, k] of [['no café da manhã dois ovos', 143], ['No café da manhã comi dois ovos', 143], ['hoje no café da manhã comi uma banana', 107], ['no meu café da manhã dois ovos', 143], ['pro café da manhã dois ovos', 143], ['às 8 no café da manhã dois ovos', 143], ['no café da manhã às 8 dois ovos', 143], ['café da manhã: dois ovos', 143], ['café da manhã - 2 ovos e pão', 223], ['no café da manhã 200 g de iogurte', 122], ['no café da manhã um pão francês com manteiga', 250],
    ['no pequeno-almoço dois ovos', 143], ['no café da tarde dois ovos', 143], ['no café dois ovos', 143], ['hoje no café comi dois ovos', 143], ['comi dois ovos no café da manhã', 143], ['arroz no café da manhã 200 g', 260],
    ['no café da manhã um café e dois ovos', 145], ['no café da manhã café com leite e pão', 180], ['no café com leite', 101], ['no café preto sem açúcar', 2], ['um café e dois pães', 161], ['tomei café da manhã e depois um café', 2],
    ['café da manhã. Três fatias de pão', 239], ['café da manhã — dois ovos', 143], ['no café da manhã das 8 dois ovos', 143], ['no café das 10 comi um pão', 80], ['no café-da-manhã dois ovos', 143], ['no café: dois ovos', 143], ['no meu café dois ovos', 143], ['comi no café dois ovos', 143], ['comi café com leite de café da manhã', 101],
    ['arroz no café da manhã 200 g feijão no almoço 100 g', 387], ['frango no café da manhã 150 g arroz no almoço 200 g', 508], ['2 xícaras de café da manhã', 5], ['tomei um café da tarde', 2], ['no café gelado', 2], ['bolo de café da manhã', 280], ['no café um pingo de leite', 2],
    ['no café das 8h30 dois ovos', 143], ['no café da manhã das 8:30 dois ovos', 143], ['no café das 7:15 comi 2 ovos', 143], ['no café das oito dois ovos', 143], ['café da manhã ☕ dois ovos', 143], ['café da manhã (dois ovos)', 143], ['no café da manhã ½ mamão', 32], ['pão no café da manhã 2 frango no almoço 150 g', 407], ['arroz no café da manhã 2 ovos', 338], ['sorvete de café da manhã', 207], ['no café. Dois ovos', 143], ['no café 200 ml de suco de laranja', 90], ['no café 200 ml', 2], ['no café cappuccino', 2]]) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `27-dic pt: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(await ev(p, "localEstimate('no café da manhã dois ovos').it.map(x=>x.n).join()") === 'Ovos', '27-dic pt: el nombre guardado no es «Ovos»');
  // en español e inglés «no café con leche» niega: no se cuenta la leche
  for (const [t, k] of [['no café con leche y pan', 80], ['no café con leche hoy', 0], ['no café, dos huevos', 143], ['no café té con leche', 149]]) { const r = await ev(p, `(S.lang='es',localEstimate(${JSON.stringify(t)})||{kcal:0}).kcal`); ok(Math.abs(r - k) <= 2, `27-dic es: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 27-dic: ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 27-dic-2026 (turno de las 4 p. m.) ---------- */
// «mini pastel de queijo» sigue pesando 30 g sin lookbehind (los iPhone con iOS 15.5 a 16.3 no lo entienden y la app no abría)
{ p = await abrir({ lang: 'pt' });
  for (const [t, k] of [['mini pastel de queijo', 90], ['comi 2 mini pastéis de queijo', 180], ['pastel de queijo', 246], ['2 pastéis de queijo', 493]]) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `27-dic pastel: «${t}»: ${r} kcal; esperado ${k}`); }
  await p.context().close(); }
// «en el desayuno media manzana» contaba una entera: la mitad solo valía si la frase empezaba por ella
for (const [lang, L] of [
  ['es', [['en el desayuno media manzana', 47], ['al desayuno comí media arepa', 92], ['solo comí media arepa', 92], ['en el almuerzo comí medio plato de arroz', 98], ['en el almuerzo medio sándwich de pollo', 176], ['una media arepa', 92], ['en la tarde medio pan de queso', 73],
    ['media manzana', 47], ['arroz con medio aguacate', 275], ['hoy tomé un vaso y medio de leche', 220], ['a media mañana una manzana', 94], ['al medio día comí arroz', 195], ['mi medio hermano comió arroz', 195], ['carne término medio', 375], ['media hora después comí una arepa', 184], ['cené media pizza', 837], ['en el almuerzo media libra de carne', 568], ['comí a las 8 y media una arepa', 184], ['como de media un huevo al día', 72], ['en medio una arepa', 184], ['una porción media papas fritas', 374], ['mi almuerzo de hoy medio plato de arroz', 98]]],
  ['pt', [['no almoço comi meio prato de arroz', 98], ['só comi meia maçã', 47], ['no almoço meia maçã', 47], ['no lanche meio mamão', 32], ['hoje comi meia maçã', 47], ['ao meio dia comi arroz', 195], ['hoje às 8 e meia uma maçã', 94], ['prato médio arroz com feijão', 386], ['um copo médio suco de laranja', 108], ['em média uma banana por dia', 107], ['comi um médio hambúrguer', 559]]],
  ['en', [['i only had half a sandwich', 176], ['for lunch i only ate half the burger', 279], ['only half a banana', 53], ['this morning half a banana', 53], ['this evening half a sandwich', 176], ['half an apple', 47], ['toast and half an avocado', 160], ['one and one half cups of rice', 312], ['my plate was half rice half beans', 195]]]]) {
  p = await abrir({ lang });
  for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `27-dic (4 p. m.) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 27-dic (4 p. m.): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 27-dic-2026 (escaneo de las 6:23 p. m.) ---------- */
// Sin fila propia ganaba el ingrediente con su porción de 150 g por pieza: «6 albóndigas de carne» eran 2.250 kcal; «un scoop de creatina», 120 kcal y 24 g de proteína; «2 peanut butter cups», dos tazas de crema de maní
{ for (const [lang, L] of [['es', [['6 albóndigas de carne', 432], ['200 g de albóndigas', 480], ['10 almendras', 69], ['8 piezas de sushi de salmón', 360], ['un rollo de sushi', 360], ['1 rollo de sushi de 8 piezas', 360], ['2 rollos de sushi de 8 piezas', 720], ['sushi 4 piezas', 180], ['sopa de albóndigas', 180], ['una bandeja de sushi de salmón', 360], ['una caja de 20 gyozas', 880], ['6 gyozas del paquete', 264], ['un plato de seis albóndigas de carne', 432], ['2 cajas de 10 gyozas de cerdo', 880], ['2 bandejas de sushi de salmón de 8 piezas', 720], ['2 cajas de sushi de atún de 12 piezas', 1080], ['un plato de 6 albóndigas', 432], ['5 albóndigas en un plato', 360], ['bandeja de sushi de 12 piezas', 540], ['sushi de salmón, 2 piezas de pollo', 855], ['10 gyozas de cerdo', 440], ['10 raviolis de carne', 440], ['un scoop de creatina', 0], ['un scoop de whey y un scoop de creatina', 120], ['un scoop de pre entreno', 0], ['pre entreno 2 huevos', 143], ['un scoop de colágeno', 35], ['un scoop de proteína', 120], ['vinagre de manzana', 3], ['una manzana', 94], ['arroz de coliflor', 30], ['2 quesadillas de queso', 696]]],
    ['pt', [['5 almôndegas de carne', 360], ['10 sushis de salmão', 450], ['1 scoop de creatina', 0], ['arroz de couve-flor', 30], ['um prato de ravioli de carne', 400], ['uma porção de seis gyozas de porco', 264]]],
    ['en', [['5 beef meatballs', 360], ['10 almonds', 69], ['salmon sushi 8 pieces', 360], ['1 cup of sushi rice', 312], ['2 salmon sushi rolls', 720], ['1 sushi roll 8 pieces', 360], ['a plate of beef meatballs', 288], ['meatball pizza', 293], ['a box of 6 nigiri', 270], ['a plate of beef meatballs in a tomato sauce', 288], ['an 8-piece tuna sushi roll', 360], ['8 piece sushi roll', 360], ['chicken and cheese quesadilla', 348], ['6 chicken dumplings', 264], ['2 peanut butter cups', 216], ["reese's peanut butter cups", 216], ['pre workout banana', 107], ['greek salad', 210], ['greek yogurt', 146], ['taco salad', 423]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `27-dic (escaneo) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    if (lang === 'es') { const r = await ev(p, `offG('0,5 kg')`); ok(r === 500, '27-dic (escaneo): porción «0,5 kg»: ' + r); }
    ok(!p.errs.length, 'Errores 27-dic (escaneo): ' + p.errs.join(' | ')); await p.context().close(); } }
/* ---------- 28-dic-2026 (turno de la 1 a. m.) ---------- */
// «batido de proteína y creatina» guardaba 0 kcal (el batido no estaba en la tabla) y «300 ml de batido de whey», 1.200 (se pesaba como polvo)
for (const [lang, L] of [
  ['es', [['batido de proteína y creatina', 120], ['batido de proteína', 120], ['300 ml de batido de whey', 120], ['batido de proteína de 30 g y creatina', 120], ['2 batidos de proteína', 240], ['batido de proteína con 5 g de creatina', 120], ['batido de proteína con leche y creatina', 266], ['batido de proteína con 2 scoops de whey', 240], ['batido de proteína (1 scoop de whey, 1 banano)', 227], ['batido de whey con un scoop de creatina', 120], ['proteína y creatina', null], ['un scoop de creatina', 0], ['creatina y magnesio', 0], ['batido de proteína (2 scoops)', 240], ['batido de proteína (2 scoops) con leche', 386], ['batido de proteína, 2 scoops', 240], ['batido de proteína 300 ml (30 g)', 120], ['batido de whey con un scoop de helado', 240], ['desayuno batido de proteína. almuerzo 200 g de pollo', 330], ['batido de proteína en leche', 266], ['batido de proteína en un vaso de leche', 266], ['batido de whey en 300 ml de leche', 303], ['batido de proteína de 30 g en 300 ml de leche', 303], ['batido de proteína disuelto en un vaso de leche', 266], ['batido de proteína en leche con 2 scoops de whey', 386]]],
  ['en', [['protein shake with creatine', 120], ['2 protein shakes', 240], ['whey protein shake', 120], ['protein shake 30g protein', 120], ['protein shake: 2 scoops, 2 cups milk', 533], ['2 scoops protein shake', 240], ['protein shake in 1 cup of milk', 266], ['protein shake no milk', 120], ['strawberry smoothie with protein powder', 330]]],
  ['pt', [['shake de proteína com creatina', 120], ['300 ml de shake de whey', 120], ['shake de whey (2 scoops)', 240], ['shake de proteína num copo de leite', 266], ['vitamina de banana com creatina', 210]]]]) {
  p = await abrir({ lang });
  for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{kcal:null}).kcal`); ok(k === null ? r === null : r !== null && Math.abs(r - k) <= 2, `28-dic (1 a. m.) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 28-dic (1 a. m.): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 28-dic-2026 (escaneo de las 6:23 p. m.) ---------- */
// «2 scoops of ice cream» eran proteína en polvo (48 g), «papas margarita», papa cocida, «café mocha», café negro, y el helado de «pan con helado» desaparecía sin aviso
{ for (const [lang, L] of [['es', [['papas margarita 30 g', 161], ['papas cocidas', 131], ['café mocha', 288], ['frappé de café', 300], ['café irlandés', 211], ['tinto de verano', 125], ['un tinto', 2], ['té helado', 2], ['café helado', 2], ['ensalada de frutas con helado', 327], ['2 bolas de helado', 273], ['maní salado 50 g', 284], ['ensalada', 20], ['huevos rancheros', 400], ['torta de jamón', 480], ['bocadillo de jamón serrano', 384], ['café negro sin azúcar 250 g', 3]]],
    ['pt', [['batata chips 40 g', 214], ['salada', 20], ['arroz e salada', 215], ['um sorvete', 137], ['2 colheres de leite moça', 17], ['saladinha', 20], ['café preto sem açúcar 250 g', 3]]],
    ['en', [['2 scoops of chocolate ice cream', 273], ['2 scoops of whey', 240], ['ice cream sandwich', 166], ['iced mocha latte', 288], ['mocha', 288], ['mocha protein powder', 120], ['mocha greek yogurt', 146], ['ice cream, 1 scoop of whey', 327], ['ice cream, 2 scoops of vanilla', 273], ['apple pie with ice cream 2 scoops', 569], ['green tea frappuccino', 300], ['green salad', 20], ['pizza rolls 6', 218], ['eggs benedict', 700], ['black coffee no sugar 250 g', 3]]]]) {
    p = await abrir({ lang });
    for (const [t, k] of L) { const r = await ev(p, `(localEstimate(${JSON.stringify(t)})||{}).kcal`); ok(Math.abs(r - k) <= 2, `28-dic (escaneo) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
    if (lang === 'en') { const r = await ev(p, `localEstimate('ice cream, 3 scoops').proteina_g`); ok(r < 12, '28-dic (escaneo): proteína de 3 bolas de helado: ' + r); }
    ok(!p.errs.length, 'Errores 28-dic (escaneo): ' + p.errs.join(' | ')); await p.context().close(); } }
/* ---------- 29-dic-2026 (turno de las 4 p. m.) ---------- */
// «en la cena de las 8 dos huevos» y «half past ten i had an apple» multiplicaban la comida por la hora (572 y 936 kcal); «la cena de las 2 arepas» sí son dos
for (const [lang, L] of [
  ['es', [['en la cena de las 8 dos huevos', 143], ['dos huevos en la cena de las 8 y una arepa', 327], ['en la cena de las 8 comí 2 huevos', 143], ['cena de las 8: dos huevos', 143], ['en la cena de las ocho dos huevos', 143], ['en la cena de las 8:30 dos huevos', 143], ['en la cena de las 8 y media dos huevos', 143], ['en la cena de las 8 pm dos huevos', 143], ['en la cena de las 8 de la noche dos huevos', 143], ['en la merienda de las 4 un banano', 107], ['en la cena de las 8 pollo con arroz', 443], ['cena de las 8 lentejas con arroz', 369], ['en la cena de las 8 200 g de pollo', 330], ['cena de las 8 medio aguacate', 80], ['cena de las 2 arepas', 368], ['la comida de las 3 empanadas', 756], ['en la cena de las 10 almendras', 69], ['la cena de las 2 tajadas de pizza', 585], ['la cena de las 2 tazas de arroz', 624], ['la cena de las 5 mini empanadas', 560], ['la cena de las 3 pequeñas empanadas', 756], ['el almuerzo de las 2 presas de pollo', 495], ['cena de las 8.30 dos huevos', 143], ['cena de las 8pm dos huevos', 143], ['en la cena de las 8 pollo con papas fritas', 622], ['en la cena de las 8 comimos hamburguesas', 559], ['en las onces de las 4 un pan', 80], ['en la cena de las 8 sopa de verduras', 105], ['cena de las 8 fríjoles con arroz', 'fríjoles con arroz'], ['en la cena de las 8 unos huevos revueltos', 72], ['en la cena de las 8 cené huevos con arepa', 256], ['en la cena de las 8 pedimos hamburguesas', 559], ['en la cena de las 8 pan y huevos', 151], ['en la cena de las 8: huevos con pan', 151], ['la cena de las 2 1/2 tazas de arroz', 780], ['la cena de las 3 y media arepas', 644], ['la cena de las 2 últimas arepas', 368], ['la cena de la 1/2 taza de arroz', 156], ['el desayuno de la 1/2 arepa', 92], ['la cena de las 2 tazas y media de arroz', 780], ['la cena de las 3 cucharadas y media de arroz', 64], ['la cena de las 2 súper hamburguesas', 1118], ['cena de las 8 — dos huevos', 143]]],
  ['pt', [['no jantar das 8 dois ovos', 143], ['dois ovos no jantar das 8', 143], ['no lanche das 4 uma banana', 107], ['no almoço das 12 arroz e feijão', 386], ['no jantar das 8h dois ovos', 143], ['no jantar das 8h30 dois ovos', 143], ['no jantar das 8 e meia dois ovos', 143], ['jantar das oito: dois ovos', 143], ['no jantar das 8 da noite dois ovos', 143], ['no jantar das 8 meia maçã', 47], ['dois ovos no jantar das 8 e um pão', 223], ['no jantar das 8 lentilhas com arroz', 369], ['o jantar das 2 fatias de pizza', 585], ['ceia das 11 arroz com frango', 443], ['almoço da 1 dois ovos', 143], ['no jantar das 8 uns ovos', 72], ['no jantar das 8 jantei ovos', 72], ['o jantar das 3 deliciosas pizzas', 878], ['o jantar da 1/2 pizza', 837], ['o lanche da 1/2 banana', 53], ['o jantar das 2 xícaras e meia de arroz', 780], ['no café da manhã das 8 dois ovos', 143]]],
  ['en', [['half past ten i had an apple', 94], ['at half past ten i had an apple', 94], ['quarter past ten i had an apple', 94], ['twenty past 8 i had an apple', 94], ['two eggs at half past ten and an apple', 237], ['half past 8 two eggs', 143], ['twenty five past 8 two eggs', 143], ['at twenty-five past six two eggs', 143], ['five past ten i had an apple', 94], ['25 past 7 i had an apple', 94], ['quarter to ten i had an apple', 94], ['dinner at half past eight: two eggs', 143], ['lunch at half past one half a pizza', 837], ['half past ten — two eggs', 143], ['once a 2 egg omelette', 143]]]]) {
  p = await abrir({ lang });
  for (const [t, q] of L) { const kc = x => ev(p, `(localEstimate(${JSON.stringify(x)})||{}).kcal`), r = await kc(t), k = typeof q === 'string' ? await kc(q) : q; ok(Math.abs(r - k) <= 2, `29-dic (4 p. m.) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 29-dic (4 p. m.): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 30-dic-2026 (turno de la 1 a. m.) ---------- */
// «a las 8.30 dos huevos» eran 30 huevos (2.145 kcal); «cena de las 8 papas fritas con carne», ocho porciones (3.370); y «7 am: dos huevos» perdía el «dos»
for (const [lang, L] of [
  ['es', [['a las 8.30 dos huevos', 143], ['a las 8,30 dos huevos', 143], ['cené a las 8.30 pollo con arroz', 443], ['pollo a las 8.30', 248], ['cena de las 8:30: dos huevos', 143], ['desayuno de las 7 am: dos huevos', 143], ['cené a las 8: dos huevos', 143], ['cena de las 8 y media: dos huevos', 143], ['cena de las 8 papas fritas con carne', 'papas fritas con carne'], ['en la cena de las 8 huevos revueltos', 72], ['desayuno de las 9 tostadas con mantequilla', 'tostadas con mantequilla'], ['cena de las 8.30 huevos con pan', 151], ['almuerzo de las 12 hamburguesas', 559], ['cena de las 2 arepas', 368], ['en la cena de las 10 almendras', 69], ['cena de las 8 nuggets', 379], ['cena de las 8 mini empanadas', 896], ['cena de las 6 tajadas de pizza', 1756], ['a las 8.30 lentejas con arroz', 'lentejas con arroz'], ['a las 8,30 galletas con leche', 'galletas con leche'], ['a las 8.30 lomo de cerdo', 'lomo de cerdo'], ['cena: 8.30 dos huevos', 143], ['8.30 dos huevos', 143], ['huevos en el desayuno: 3', 215], ['pasta en la cena: 2 platos', 569], ['pollo para el almuerzo: 200 g', 330], ['huevos 8 am: 3', 215], ['huevos a las 8: 3 revueltos', 215], ['pollo a las 2: 300 g a la plancha', 495], ['arepas 8 am: 2 con queso', 458], ['de desayuno: dos huevos', 143], ['desayuno: dos huevos y almuerzo: dos arepas', 511], ['arepas a las 7:30: 2', 368], ['3 para el desayuno: huevos', 215], ['200 g a las 8 am: pollo', 330], ['ayuno hasta las 12.30 tres huevos', 215], ['cena: 1.20 kg de pollo', '1.20 kg de pollo'], ['cena de las 20.30h dos huevos', 143], ['cena de las 8.30pm dos huevos', 143], ['a las 20.30h: dos huevos', 143], ['7 am - dos huevos', 143], ['desayuno 7 am: dos huevos', 143], ['desayuno 8.30: dos huevos', 143], ['cené 8.30 dos huevos', 143], ['entre las 8.30 y las 9.30 dos huevos', 143], ['a las 8 de la noche: dos huevos', 143], ['desayuno: dos huevos', 143], ['cena de las 8,30 papas fritas', 374], ['cena de las 5 arepas', 920], ['cena de las 6 arepas', 184], ['la cena de las 6 arepas que me comí', 1104], ['el desayuno de las 6 claras de huevo', 103], ['la cena de las 6 cervezas', 851], ['la cena de las 6 tortillas de maíz', 340], ['la cena de las 6 empanaditas', '6 empanaditas'], ['cena de las 8 huevos de codorniz', 114], ['2,50 tazas de arroz', 780], ['cena 1.50 tazas de arroz', 468]]],
  ['pt', [['às 8.30 dois ovos', 143], ['jantar das 8h: dois ovos', 143], ['jantar das 8h30: dois ovos', 143], ['no jantar das 8 ovos mexidos', 72], ['no jantar das 8 batatas fritas', 374], ['jantar das 2 pizzas', 585], ['às 8.30 leite com pão', 'leite com pão'], ['jantar das 20.30h dois ovos', 143], ['jantar 20.30 dois ovos', 143], ['jantar: dois ovos', 143], ['ovos no jantar - 3', 215], ['ovos às 8h: 3 com pão', 'ovos: 3 com pão'], ['arroz do jantar: 1 xícara', 312], ['jantar das 6 salsichas', 900], ['comi as 2.50 xícaras de arroz', 780]]],
  ['en', [['dinner at 8.30 two eggs', 143], ['at 8.30 i had an apple', 94], ['breakfast at 7 am: two eggs', 143], ['dinner at 8: two eggs', 143], ['at 8:30 pm - two eggs', 143], ['at 8.30 grilled chicken', 'grilled chicken'], ['at 8.30pm: two eggs', 143], ['breakfast 7.30: two eggs', 143], ['at 8 in the morning: two eggs', 143], ['breakfast: two eggs', 143], ['pasta for dinner: 2 cups', 758], ['eggs at 8 am: 3 with toast', 294], ['i had for dinner: two eggs', 143], ['chicken for lunch - 200 g', 330], ['lunch: 1.50 cups of rice', 468]]]]) {
  p = await abrir({ lang });
  for (const [t, q] of L) { const kc = x => ev(p, `(localEstimate(${JSON.stringify(x)})||{}).kcal`), r = await kc(t), k = typeof q === 'string' ? await kc(q) : q; ok(Math.abs(r - k) <= 2, `30-dic (1 a. m.) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 30-dic (1 a. m.): ' + p.errs.join(' | ')); await p.context().close(); }
/* ---------- 30-dic-2026 (turno de las 5 a. m.) ---------- */
// «cena 8.30 pizza» eran ocho pizzas y media (2.429 kcal): la hora con punto y sin «a las» tampoco es cantidad
for (const [lang, L] of [
  ['es', [['cena 8.30 pizza', 293], ['cena 8.30 arroz con pollo', 443], ['desayuno 7.30 café con leche', 'café con leche'], ['almuerzo 1.30 arroz con pollo', 443], ['desayuno 8,30 arepa con queso', 'arepa con queso'], ['8.30 lentejas', 'lentejas'], ['hoy 8.30 dos huevos', 143], ['cena, 8.30 dos huevos', 143], ['desayuno 7.30 huevos, almuerzo 12.30 arroz con pollo, cena 8.30 pizza', 807], ['cena 2.50 arepas', 460], ['cena 1.50 pizza', 439], ['almuerzo 2.5 arepas', 460], ['cena 7.50 onzas de pollo', '7.50 onzas de pollo'], ['5.5 galletas', 264], ['1.250 g de pollo', 2063], ['me comí 3 en el desayuno: huevos', 215], ['comí 200 g en el almuerzo: pollo', 330], ['me comí 2 a las 8: arepas', 368], ['medio en el desayuno: aguacate', 80], ['un café y las 1.50 empanadas', 380], ['comí a las 8.30 dos huevos', 143], ['comí a la 1.30 arroz con pollo', 443], ['1.50 - 2 tazas de arroz', 468], ['1.30 kilogramos de carne', 3250], ['1.30 kg de pollo', 2145], ['2.30 latas de cerveza', 346], ['huevos - desayuno: 3', 215], ['cena 8.30 vaso de leche', 'un vaso de leche'], ['hoy 8:30 desayuno: dos huevos', 143]]],
  ['pt', [['jantar 8.30 pizza', 293], ['almoço 12.30 arroz com frango', 443], ['café da manhã 7.30: dois ovos', 143], ['hoje 8.30 dois ovos', 143], ['jantar 1.50 pizza', 439], ['tomei 2 no jantar: cervejas', 284], ['1,30 quilos de carne', 3250], ['comi as 2.50 bananas', 267], ['comi às 8.30 dois ovos', 143], ['tomei às 7.30 café com leite', 'café com leite']]],
  ['en', [['dinner 6.30 chicken and rice', 443], ['breakfast - 8.30am two eggs', 143], ['lunch 12.15 burger', 559], ['today 8.30 two eggs', 143], ['dinner 1.50 pizza', 439], ['i had 3 for breakfast: eggs', 215], ['1.30 pounds of chicken', 974]]]]) {
  p = await abrir({ lang });
  for (const [t, q] of L) { const kc = x => ev(p, `(localEstimate(${JSON.stringify(x)})||{}).kcal`), r = await kc(t), k = typeof q === 'string' ? await kc(q) : q; ok(Math.abs(r - k) <= 2, `30-dic (5 a. m.) ${lang}: «${t}»: ${r} kcal; esperado ${k}`); }
  ok(!p.errs.length, 'Errores 30-dic (5 a. m.): ' + p.errs.join(' | ')); await p.context().close(); }
await b.close();
if (fallas.length) { console.error('✘ Escaneo: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Escaneo diario: comida escrita, fecha de la meta, código de barras, porciones, empate de la nube y traducciones.');
