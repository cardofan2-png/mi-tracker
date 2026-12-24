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
const corte = e => { console.error('✘ ' + fallas.concat(['se cortó: ' + (e && e.message || e).toString().split('\n')[0]]).join('\n✘ ')); process.exit(1); };
process.on('uncaughtException', corte); process.on('unhandledRejection', corte);
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const IA = { modo: 'ok', pedidos: [] };
const RESP = '```json\n' + JSON.stringify({ recetas: [
  { n: 'Pollo salteado con tomate', min: 20, ing: [['pechuga de pollo', 150], ['tomate', 120], ['arroz cocido', 100]], pasos: ['Corta el pollo.', 'Saltéalo con el tomate.', 'Sirve con arroz.'], kcal: 480, p: 45, c: 40, g: 14, fib: 3 },
  { n: 'Receta rota', ing: [['x', 10]], kcal: 400, p: 'mucha', c: 10, g: 10, fib: 1 },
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
      if (IA.modo === 'foto') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: IA.foto }], stop_reason: 'end_turn', cupo: { ...cupo, fotos: { usados: IA.fu || 0, max: 2 } } }) });
      if (IA.modo === 'limitefoto') return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { message: 'LIMIT_FOTO' }, cupo: { ...cupo, fotos: { usados: 2, max: 2 } } }) });
      if (IA.modo === 'limite') return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { message: 'LIMIT' }, cupo }) });
      if (IA.modo === 'alergia') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ recetas: [
        { n: 'Arroz con camarones', ing: [['camarón', 120], ['arroz', 100]], pasos: ['a'], kcal: 450, p: 30, c: 50, g: 12, fib: 2 }, { n: 'Arroz con tomate', ing: [['arroz', 120], ['tomate', 100]], pasos: ['a'], kcal: 300, p: 6, c: 60, g: 4, fib: 3 }] }) }], stop_reason: 'end_turn', cupo }) });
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
  ['banana', 'banano', true], ['plátano', 'plátano verde (crudo)', true], ['choclo', 'maíz dulce en grano', true], ['limones', 'limón', true], ['peanut', 'mantequilla de maní', false], ['milk', 'leche de coco (lata)', false], ['milk', 'leche descremada', true],
  ['pollo', 'pechuga de pavo (cruda)', false], ['gallina', 'pechuga de pavo (cruda)', false], ['pechuga', 'pechuga de pollo (cruda)', true], ['papa', 'batata/camote (crudo)', false], ['potato', 'batata/camote (crudo)', false],
  ['camote', 'papa (cruda)', false], ['camote', 'batata/camote (crudo)', true], ['frijol', 'habichuela/judía verde', false], ['bean', 'habichuela/judía verde', false], ['habichuela', 'habichuela/judía verde', true],
  ['pimienta', 'pimentón', false], ['pimiento', 'pimentón', true], ['crema', 'queso crema light', false], ['queso crema', 'queso crema light', true], ['arroz', 'galletas de arroz', false], ['rice', 'galletas de arroz', false],
  ['maíz', 'tortilla de maíz', false], ['corn', 'tortilla de maíz', false], ['medio kilo de carne molida', 'carne molida de res 90/10 (cruda)', true], ['una libra de papa', 'papa (cruda)', true], ['una docena de huevos', 'huevo', true], ['un manojo de cilantro', 'cilantro', true]];
const r1 = await ev(p, C => C.map(([u, g, e]) => { const L = REC.r.flatMap(r => r.in).find(i => i[0] === g); S.despensa = []; dAdd(u); return [u, g, e, !!L && dHas(L, S.despensa.map(dT))]; }), casos);
r1.forEach(([u, g, e, v]) => ok(v === e, `1) «${u}» ${e ? 'debe' : 'NO debe'} casar con «${g}»`));
// básicos y lo de ≤5 g no son faltantes
const r1b = await ev(p, () => dMain(RECI.D01).map(g => g[0]));
ok(!r1b.some(n => /sal y especias|aceite/.test(n)) && r1b.includes('huevo'), '1) básicos cuentan como faltantes: ' + r1b);

// 1c) Cantidades, dictado sin comas y emojis (dAdd)
const cant = [['1 lechuga', ['lechuga']], ['3 limones', ['limones']], ['500 gr de pollo', ['pollo']], ['200 gramos de queso', ['queso']], ['2 lb de carne', ['carne']], ['1/2 libra', []], ['2 latas de atún', ['atún']],
  ['3 galletas', ['galletas']], ['2 litros de leche', ['leche']], ['medio kilo de carne molida', ['carne molida']], ['una libra de papa', ['papa']], ['2 dientes de ajo', ['ajo']], ['unos tomates', ['tomates']], ['🍗, 🥚', []],
  ['pollo arroz tomate cebolla', ['pollo', 'arroz', 'tomate', 'cebolla']], ['cebolla larga tomate pechuga de pollo arroz blanco', ['cebolla larga', 'tomate', 'pechuga de pollo', 'arroz blanco']],
  ['salsa de tomate', ['salsa de tomate']], ['carne molida', ['carne molida']], ['2 tomates 1 cebolla', ['tomates', 'cebolla']], ['🍗 pollo', ['🍗 pollo']],
  ['una libra de papa y 3 zanahorias', ['papa', 'zanahorias']], ['2 lechugas y 3 tomates', ['lechugas', 'tomates']], ['3x pollo', ['pollo']], ['2 x huevos', ['huevos']], ['a', []], ['pollo, x', ['pollo']],
  ['una docena de huevos', ['huevos']], ['un manojo de cilantro', ['cilantro']], ['un puñado de espinaca', ['espinaca']], ['2 cucharadas de mantequilla de maní', ['mantequilla de maní']],
  ['zanahoria apio', ['zanahoria', 'apio']], ['queso crema', ['queso crema']], ['carne molida apio', ['carne molida', 'apio']], ['salsa inglesa pollo', ['salsa inglesa', 'pollo']], ['medio kilo de carne molida', ['carne molida']]];
const r1c = await ev(p, C => C.map(([x]) => { S.despensa = []; dAdd(x); return S.despensa; }), cant);
cant.forEach(([x, e], i) => ok(JSON.stringify(r1c[i]) === JSON.stringify(e), `1c) «${x}» → ${JSON.stringify(r1c[i])}, se esperaba ${JSON.stringify(e)}`));
// 1d) Ideas rápidas con nombre corto: casan con el original y no chocan entre sí
const r1d = await ev(p, () => ['es', 'en', 'pt'].map(l => { S.lang = l; const o = dSug().map(([c, L]) => { const g = REC.r.flatMap(r => r.in).find(i => dLb(i[0]) === L); return [c, L, !!g && dHas(g, [dT(c)])]; }); S.lang = 'es'; return o; }));
r1d.forEach((L, i) => L.forEach(([c, l, v]) => ok(v, `1d) (${['es', 'en', 'pt'][i]}) «${c}» no casa con «${l}»`)));
ok(r1d[0].some(x => x[0] === 'yogur griego') && r1d[0].some(x => x[0] === 'queso mozzarella') && r1d[0].some(x => x[0] === 'avena') && r1d[1].some(x => x[0] === 'Greek yogurt') && r1d[1].some(x => x[0] === 'mozzarella'), '1d) faltan nombres cortos: ' + JSON.stringify(r1d.map(L => L.map(x => x[0]))));
ok(new Set(r1d[0].map(x => x[0])).size === 20, '1d) dos ideas quedaron con el mismo nombre');
// 1e) Números de la IA y respuestas raras
const r1e = await ev(p, () => {
  const a = dIAok({ n: 'x', ing: [['a', 5000], ['b', '80 g']], kcal: '450 kcal', p: '30 g', c: 40, g: 15, fib: 5, min: 999 }), b = dIAok({ n: 'x', ing: [['a', 1]], kcal: 400, p: 250, c: 1, g: 1, fib: 1 }),
    c = dIAok({ n: 'x', ing: [['a', 1]], kcal: 30, p: 20, c: 30, g: 10, fib: 2 }), d = dIAok({ n: 'x', ing: [['a', 1]], kcal: 300, p: 10, c: 10, g: 10, fib: 80 });
  const R = { n: 'Uno', ing: [['a', 10]], kcal: 300, p: 20, c: 30, g: 10, fib: 2 }, J = JSON.stringify(R);
  return [a && [a.k, a.p, a.min, a.ing.map(i => i[1]).join()], b, c && c.k, d, dParse('Aquí tienes: [' + J + ',' + J.replace('Uno', 'Dos') + ']').length, dParse('{"recetas":[' + J + ',' + J.replace('Uno', 'Dos') + ',{"n":"Tres","ing":[["a"').map(x => x.n),
    dParse('Uno: ' + J + ' y otra: ' + J.replace('Uno', 'Dos')).length, dParse('```json\n{"recetas":[' + J + ']}\n```').length]; });
ok(JSON.stringify(r1e) === JSON.stringify([[450, 30, 0, '0,80'], null, 290, null, 2, ['Uno', 'Dos'], 2, 1]), '1e) números o respuestas raras de la IA: ' + JSON.stringify(r1e));
// 1h) Alergias y dieta por regla: la excepción de una regla no tapa otra (candados de los auditores)
const nox = [[['nuts'], ['mantequilla de maní', 'peanut butter', 'leche de almendras', 'almond milk', 'harina de almendras', 'pasta de amendoim', 'crema de cacahuate', 'almond butter', 'mantequilla de almendras', 'maní', 'amendoim', 'castanha de caju'], 'nuts'],
  [['lact'], ['leche de almendras', 'almond milk', 'almond butter', 'mantequilla de almendras', 'mantequilla de maní', 'leite de coco', 'oat milk'], ''], [['lact'], ['leche', 'queso crema', 'butter', 'leite'], 'lact'],
  [['gluten'], ['avena', 'leite de aveia', 'oat milk', 'harina de trigo', 'pan', 'leche de avena'], 'gluten'], [['gluten'], ['harina de almendras', 'harina de maíz', 'pasta de tomate', 'arroz'], ''],
  [['sea', 'lact'], ['leche de coco con camarones', 'camarão'], 'sea'], [['pork', 'lact'], ['leche de almendras y tocino'], 'pork'],
  [['veg'], ['cordero', 'lamb', 'meat', 'carne', 'camarão', 'bacalao', 'bacalhau', 'anchoas', 'trucha', 'trout', 'cordeiro', 'jamón', 'pescado'], 'veg'], [['veg'], ['carne de soya', 'carne de soja', 'tofu', 'huevo'], ''],
  [['vegan'], ['carne de soya', 'leche de almendras', 'tofu'], ''], [['vegan'], ['huevo', 'miel', 'leche', 'cordero'], 'vegan'],
  [['sugar'], ['azúcar', 'sugar', 'açúcar', 'panela', 'miel', 'honey', 'mel', 'jarabe de arce', 'maple syrup'], 'sugar'], [['sugar'], ['cacao sin azúcar', 'sugar-free gelatin', 'coco ralado sem açúcar', 'gelatina sin azúcar añadida', 'melón'], ''],
  // ronda final: «repollo» no es pollo; postres y bebidas azucaradas; falsos positivos de lácteos, carne, azúcar y nuez moscada
  [['veg'], ['repollo', 'repollo morado', 'zapato', 'goat cheese', 'huevos de codorniz', 'meatless burger', "lamb's lettuce", 'lamb lettuce', 'carne de soya', 'tortuga'], ''], [['veg'], ['pollo', 'pato', 'lomo de cerdo', 'atún', 'pavo'], 'veg'],
  [['vegan'], ['huevos de codorniz', 'goat cheese'], 'vegan'], [['vegan'], ['repollo', 'meatless burger'], ''],
  [['sugar'], ['mermelada', 'jam', 'jelly', 'leche condensada', 'condensed milk', 'leite condensado', 'arequipe', 'dulce de leche', 'doce de leite', 'cajeta', 'chocolate', 'chocolate amargo 70%', 'nutella', 'helado', 'ice cream', 'sorvete', 'refresco', 'gaseosa', 'soda', 'bocadillo de guayaba', 'goiabada'], 'sugar'],
  [['sugar'], ['mermelada sin azúcar', 'chocolate sin azúcar', 'melón', 'stevia', 'endulzante', 'sugar snap peas', 'cacao', 'sugar-free jam', 'bicarbonato de soda'], ''],
  [['lact'], ['butternut squash', 'calabaza butternut'], ''], [['lact'], ['buttermilk', 'butter'], 'lact'],
  [['nuts'], ['nuez moscada', 'nutmeg', 'noz-moscada'], ''], [['nuts'], ['nuez', 'nueces'], 'nuts'],
  // 18-dic, escaneo: alimentos comunes que se le pasaban al filtro
  [['gluten'], ['espaguetis', 'lasaña', 'tostadas', 'panko', 'sémola', 'ñoquis', 'granola', 'cerveza', 'salsa de soya', 'panes', 'pães'], 'gluten'], [['gluten'], ['tostadas de maíz', 'papa', 'panela'], ''],
  [['lact'], ['mozzarella', 'parmesano', 'ricotta', 'requeijão', 'cuajada', 'kumis', 'feta', 'cheddar', 'helado', 'arequipe'], 'lact'], [['lact'], ['té helado', 'manteca de cerdo', 'manteca de cacao', 'manteca vegetal', 'café helado'], ''], [['lact'], ['brie', 'burrata', 'flan'], 'lact'], [['gluten'], ['semolina', 'pizza', 'croissant', 'toast'], 'gluten'], [['gluten'], ['almendras tostadas', 'toasted almonds', 'ginger beer', 'semillas de girasol tostadas'], ''], [['sea'], ['camarões', 'crayfish'], 'sea'], [['vegan'], ['claras', 'merengue', 'egg'], 'vegan'], [['vegan'], ['eggplant', 'mayonesa vegana'], ''],
  [['nuts'], ['frutos secos', 'nuts', 'mixed nuts', 'caju', 'turrón', 'mazapán'], 'nuts'], [['nuts'], ['coco', 'coconut', 'frutas secas'], ''], [['sea'], ['jaiba', 'surimi', 'seafood', 'frutos do mar'], 'sea'],
  [['pork'], ['salchichas', 'salami', 'pepperoni', 'morcilla', 'calabresa', 'pernil', 'chuletas', 'manteca de cerdo', 'mortadela'], 'pork'], [['pork'], ['salchicha de pollo', 'salchichas de pollo', 'chuletas de res', 'chicken sausage', 'pernil de pavo', 'mortadelas de pavo', 'chuleta de res', 'mantequilla'], ''],
  [['veg'], ['mortadela', 'pechuga', 'bistec', 'steak', 'costillas', 'alitas', 'picanha'], 'veg'], [['vegan'], ['mayonesa', 'mozzarella'], 'vegan'],
  [['sugar'], ['coca cola', 'dulces', 'agave', 'brigadeiro'], 'sugar'], [['sugar'], ['coca cola zero', 'sprite zero', 'diet coke', 'batata doce', 'ají dulce', 'pimiento dulce'], '']];
// 1j) Cada ingrediente de la IA se revisa aparte: unidos, «walnut» + «free range eggs» se leía «nut free» y la nuez pasaba
const r1j = await ev(p, () => [['nuts', 'walnut', 'free range eggs'], ['nuts', 'peanut', 'free range chicken'], ['gluten', 'semillas de trigo tostadas', 'yogur'], ['pork', 'chicken', 'sausage'], ['gluten', 'coco', 'tostadas'], ['lact', 'café', 'helado de vainilla'], ['pork', 'chicken sausage', 'arroz'], ['gluten', 'semillas de girasol tostadas', 'yogur']].map(([d, ...L]) => { S.diet = [d]; const o = !!dIAok({ n: 'Plato', ing: L.map(x => [x, 80]), kcal: 250, p: 5, c: 40, g: 8, fib: 3 }); S.diet = ['none']; return o; }));
ok(r1j.join() === 'false,false,false,false,false,false,true,true', '1j) receta de la IA con un alimento prohibido: ' + r1j);
// 1k) El recetario también: ni miel o panela con diabetes; y quedan recetas
const r1k = await ev(p, () => { const ve = re => { const L = REC.r.filter(dOk); return [L.length, L.filter(r => r.in.some(i => re.test(nrm(i[0])))).map(r => r.n)]; }; S.diet = ['sugar']; const c = ve(/\bmiel\b|panela/); S.diet = ['none']; return c; });
ok(r1k[0] > 80 && !r1k[1].length, '1k) recetario y restricciones: ' + JSON.stringify(r1k));
const r1h = await ev(p, N => N.map(([d, L, e]) => { S.diet = d; const o = L.map(x => [x, dNo(x).join()]).filter(([, v]) => v !== e); S.diet = ['none']; return o; }), nox);
r1h.forEach((o, i) => o.forEach(([x, v]) => ok(false, `1h) dieta ${nox[i][0]}: «${x}» → «${v}», se esperaba «${nox[i][2]}»`)));
// la IA no recibe ni devuelve frutos secos aunque vengan como «mantequilla de maní» o «almond milk»
const r1i = await ev(p, () => { S.diet = ['nuts']; const R = { n: 'Batido', ing: [['almond milk', 200], ['banano', 100]], kcal: 250, p: 5, c: 40, g: 8, fib: 3 }, x = [dIAok(R), dIAok({ ...R, ing: [['mantequilla de maní', 30], ['pan', 60]] }), !!dIAok({ ...R, ing: [['banano', 100], ['leche', 200]] })];
  S.diet = ['sugar']; x.push(dIAok({ ...R, ing: [['banano', 100], ['miel', 20]] }), !!dIAok({ ...R, ing: [['banano', 100], ['cacao sin azúcar', 10]] })); S.diet = ['none']; return x; });
ok(JSON.stringify(r1i) === '[null,null,true,null,true]', '1i) recetas de la IA con frutos secos o azúcar: ' + JSON.stringify(r1i));

// 1f) sano() recorta textos largos de la despensa
const r1f = await ev(p, () => sano({ despensa: ['a'.repeat(90), 3, '', 'pollo'] }).despensa.map(x => x.length));
ok(JSON.stringify(r1f) === '[40,5]', '1f) sano: ' + r1f);
// 1g) Un solo ingrediente del usuario no basta, salvo que no falte nada; sin el ingrediente principal, más abajo
const r1g = await ev(p, () => { S.despensa = ['huevo']; const a = dRes('*'); S.despensa = ['pollo', 'tomate', 'arroz', 'cebolla', 'huevo', 'papa', 'queso']; const b = dRes('*'); S.despensa = []; return [a.every(x => !x.f), b.every(x => !x.f || x.u >= 2), b.every((x, i) => !i || b[i - 1].f < x.f || b[i - 1].mm <= x.mm)]; });
ok(r1g.every(Boolean), '1g) conteo de ingredientes distintos u orden por ingrediente principal: ' + r1g);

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

// 4b) Ideas con nombre corto: se activan y desactivan bien, también con el nombre largo guardado antes, y no chocan con sus parecidas
await ev(p, () => { S.despensa = ['yogur griego natural sin grasa', 'cebolla larga']; save(); });
const pr = async s => p.getAttribute(`[data-dsug="${s}"]`, 'aria-pressed');
ok(await pr('yogur griego') === 'true' && await pr('cebolla larga') === 'true' && await pr('cebolla') === 'false', '4b) estado de las ideas con nombre largo guardado');
await p.click('[data-dsug="yogur griego"]'); await p.waitForTimeout(80);
ok(JSON.stringify((await estado(p)).despensa) === '["cebolla larga"]' && await pr('yogur griego') === 'false', '4b) no quita el nombre largo de antes');
await p.click('[data-dsug="yogur griego"]'); await p.click('[data-dsug="cebolla"]'); await p.waitForTimeout(80);
ok(JSON.stringify((await estado(p)).despensa) === '["cebolla larga","yogur griego","cebolla"]' && await pr('cebolla larga') === 'true', '4b) agregar ideas: ' + JSON.stringify((await estado(p)).despensa));
await ev(p, () => { S.despensa = ['pollo', 'tomates', 'arroz', 'huevo', 'cebolla']; save(); });

// 5) Resultados del recetario: dos bloques, chips de tienes/falta, macros del plan; abrir receta y volver
await p.click('[data-dty="*"]'); await p.waitForTimeout(100);
const r5 = await p.evaluate(() => ({ n: document.querySelectorAll('.dres .mopen').length, txt: document.querySelector('.sheet').innerText, mac: [...document.querySelectorAll('.dres .rmac')].map(m => m.children.length), dg: document.querySelectorAll('.dres .dg').length, y: document.querySelectorAll('.dres .dg.y').length }));
ok(r5.n >= 1 && r5.n <= 6, '5) número de recetas: ' + r5.n);
ok(/Puedes hacerla ya|Te faltan 1 o 2/i.test(r5.txt) && /Tienes \d de \d · Te faltan?: |¡Tienes todo!/.test(r5.txt), '5) faltan bloques o el texto de faltantes');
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
ok(!q.kind && !q.system && /SOLO estos ingredientes: pollo, tomates, arroz/.test(msg) && /"recetas"/.test(msg) && /\d+ kcal y unos \d+ g de proteína cada una/.test(msg), '6) pedido a la IA: ' + JSON.stringify(q).slice(0, 300));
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
await p.click('.sheet .mx'); await p.waitForTimeout(150); ok(await ev(p, () => modal) === 'despensa', '6) al cerrar el aviso de límite no vuelve a la despensa');
// aviso de privacidad de la IA: al aceptarlo vuelve a la despensa y repite la petición
IA.modo = 'ok'; await ev(p, () => { S.iaOk2 = 0; tmp.dIA = null; render(); }); const nq = IA.pedidos.length;
await p.click('[data-act=dspia]'); await p.waitForTimeout(200); ok(await ev(p, () => modal) === 'iaok', '6) sin permiso no pide el aviso');
await p.click('[data-act=iaok]'); await p.waitForSelector('.dia'); ok(await ev(p, () => modal) === 'despensa' && IA.pedidos.length === nq + 1, '6) tras aceptar el aviso no vuelve ni repite la petición');
// el aviso de IA va antes de las recetas; cambiar los ingredientes borra las recetas de Moki
ok(await p.evaluate(() => { const n = document.querySelector('.dnota'), d = document.querySelector('.dia'); return !!n && !!(n.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING); }), '7) el aviso de IA no está arriba de las recetas');
await p.click('[data-dq="0"]'); await p.waitForTimeout(100); ok(!await p.$('.dia') && await ev(p, () => tmp.dIA) === null, '13) quitar un ingrediente no borra las recetas de Moki');
// alergias: lo que choca no se manda y la receta que lo trae se descarta; diabetes sin azúcar
await ev(p, () => { S.diet = ['sea', 'sugar']; S.despensa = ['camarón', 'arroz', 'tomate']; tmp.dIA = null; save(); });
IA.modo = 'alergia'; await p.click('[data-act=dspia]'); await p.waitForSelector('.dia');
const qa = IA.pedidos.at(-1).messages[0].content, ta = await p.innerText('.sheet');
ok(!/camar/i.test(qa.split('También')[0]) && /SOLO estos ingredientes: arroz, tomate\./.test(qa), '2) se manda a la IA un ingrediente de sus alergias: ' + qa.slice(0, 90));
ok(/No incluimos camarón por tus alergias o tu dieta/.test(ta), '2) no avisa qué se dejó por fuera');
ok(await p.$$eval('.dia', x => x.length) === 1 && !/Arroz con camarones/.test(ta), '2) se muestra una receta de la IA con camarón');
ok(!/pizca de azúcar/.test(qa) && /No uses azúcar/.test(qa), '2) con diabetes se ofrece azúcar a la IA');
await ev(p, () => { S.diet = ['nuts']; S.despensa = ['mantequilla de maní', 'almond milk', 'banano', 'avena']; tmp.dIA = null; save(); });
await p.click('[data-act=dspia]'); await p.waitForSelector('.dia');
const qn = IA.pedidos.at(-1).messages[0].content.split('También')[0];
ok(/SOLO estos ingredientes: banano, avena\./.test(qn) && /No incluimos mantequilla de maní y almond milk por/.test(await p.innerText('.sheet')), '2) frutos secos disfrazados llegan a la IA, o el aviso no une con «y»: ' + qn);
const r2y = await ev(p, () => { const o = []; S.lang = 'en'; o.push(dLista(['honey', 'peanut butter'])); S.lang = 'pt'; o.push(dLista(['mel', 'amendoim', 'nozes'])); S.lang = 'es'; o.push(dLista(['miel'])); return o; });
ok(JSON.stringify(r2y) === '["honey and peanut butter","mel, amendoim e nozes","miel"]', '4) el aviso no une con «and»/«e»: ' + JSON.stringify(r2y));
// plural de faltantes
await ev(p, () => { S.diet = ['none']; S.despensa = ['pollo', 'tomate', 'arroz', 'cebolla', 'huevo']; tmp.dIA = null; tmp.dty = '*'; save(); });
const tf = await ev(p, () => { const r = RECI.D01, M = dMain(r), c = n => dCard({ r, M, h: M.slice(n), f: n, u: 2, mm: 0 }); const o = [c(1), c(2)]; S.lang = 'en'; o.push(c(2)); S.lang = 'pt'; o.push(c(2), c(1)); S.lang = 'es'; return o; });
ok(/Te falta: /.test(tf[0]) && /Te faltan: /.test(tf[1]) && /Missing: /.test(tf[2]) && /Faltam: /.test(tf[3]) && /Falta: /.test(tf[4]), '8) singular/plural de faltantes');
IA.modo = 'limite';
ok(!p.errs.length, 'errores de la página: ' + p.errs);

IA.modo = 'ok';
// 14) Foto de la nevera: permiso, pedido a la IA, suma sin repetir, dudosos, texto a medio escribir, respuesta cortada, límite y cancelar
{ const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=', 'base64');
  const v = await abrir({ despensa: ['tomate'], iaOk2: 0, diet: ['nuts'] }), sube = id => v.setInputFiles('#' + id, { name: 'nevera.jpg', mimeType: 'image/jpeg', buffer: JPG });
  IA.modo = 'foto'; IA.foto = '```json\n{"ing":[{"n":"Tomates","c":0.98},{"n":"Huevos","c":0.95},{"n":"mantequilla de maní","c":0.9},{"n":"<img src=x onerror=alert(1)>","c":0.9},{"n":"Queso (campesino)","c":0.8},{"n":"🥚","c":0.9},{"n":"suero <b>costeño</b>","c":0.4}]}\n```';
  const n14 = IA.pedidos.length; ok(await v.isVisible('.mdsp [data-act=dspcam]'), '14) la tarjeta del Menú no ofrece la foto');
  await v.click('.mdsp .btn[data-m=despensa]'); await v.fill('#dsp-in', 'lente'); await sube('dsp-cam'); await v.waitForTimeout(250);
  ok(await ev(v, () => modal) === 'iaok' && IA.pedidos.length === n14, '14) manda la foto sin permiso de IA');
  await ev(v, () => { tmp.iaQ = ['vieja']; }); await v.click('.sheet .mx'); await v.waitForTimeout(150); ok(await ev(v, () => modal + '|' + (tmp.iaF || tmp.iaQ)) === 'despensa|null', '14) al decir que no, la foto queda pendiente: ' + await ev(v, () => modal + '|' + tmp.iaF));
  ok(await v.inputValue('#dsp-in') === 'lente', '14) decir que no al aviso borra lo escrito');
  await sube('dsp-cam'); await v.waitForTimeout(150); await v.click('[data-act=iaok]'); await v.waitForFunction(() => /Agregué/.test(document.querySelector('#dsp-msg')?.textContent || ''), null, { timeout: 8000 });
  const q = IA.pedidos.at(-1); ok(IA.pedidos.length === n14 + 1 && q.kind === 'despensa' && q.messages[0].content[0].type === 'image' && /nevera/.test(q.messages[0].content[1].text), '14) pedido de la foto: ' + JSON.stringify(q).slice(0, 200));
  const L = (await estado(v)).despensa; ok(L[0] === 'tomate' && L.includes('huevos') && L.includes('queso campesino') && !L.includes('tomates') && !L.some(x => /[<>🥚]/u.test(x)) && L.length === 4, '14) lista tras la foto: ' + JSON.stringify(L));
  ok(/Agregué 3 alimentos/.test(await v.innerText('#dsp-msg')) && !await v.$('.sheet img[src=x]') && !await v.$('.sheet .chips b'), '14) aviso o HTML sin escapar');
  await foto(v, '8-foto-nevera', true);
  ok(await v.$$eval('[data-ddud]', x => x.length) === 1, '14) no pregunta por lo dudoso'); await v.fill('#dsp-in', 'qui'); await v.click('[data-ddud]'); await v.waitForTimeout(100); ok(await v.inputValue('#dsp-in') === 'qui', '14) confirmar lo dudoso borra lo escrito'); ok((await estado(v)).despensa.length === 5 && !await v.$('[data-ddud]'), '14) confirmar lo dudoso no lo agrega');
  // lo que se está escribiendo no se borra; respuesta cortada a la mitad
  IA.foto = '{"ing":[{"n":"brócoli","c":0.9},{"n":"zanah'; await v.fill('#dsp-in', 'arro'); await sube('dsp-gal'); await v.waitForFunction(() => /Agregué 1 alimento de/.test(document.querySelector('#dsp-msg')?.textContent || ''));
  ok(await v.inputValue('#dsp-in') === 'arro' && (await estado(v)).despensa.includes('brócoli'), '14) se borra lo escrito o falla con respuesta cortada');
  // cerrar mientras analiza: se guarda y no reabre nada
  IA.foto = '{"ing":[{"n":"pepino","c":0.9}]}'; await sube('dsp-gal'); await ev(v, () => { modal = null; render(); }); await v.waitForFunction(() => JSON.parse(localStorage.getItem('mt-state')).despensa.includes('pepino'), null, { timeout: 5000 }); ok(await ev(v, () => modal) === null, '14) reabre la ventana sola');
  await ev(v, () => { modal = 'despensa'; render(); });
  IA.foto = '{"ing":[{"c":0.9,"n":"pan"},{"n":"cuajada","c":"0.2"},{"n":"pepino","c":0.3}]}'; await sube('dsp-gal'); await v.waitForFunction(() => /Agregué 1/.test(document.querySelector('#dsp-msg')?.textContent || '')); ok((await estado(v)).despensa.includes('pan') && !(await estado(v)).despensa.includes('cuajada') && await v.$$eval('[data-ddud]', x => x.map(y => y.innerText).join()) === 'cuajada +', '14) orden de campos, confianza en texto o dudoso ya en la lista');
  await ev(v, () => { S.despensa = Array.from({ length: 40 }, (_, i) => 'cosa' + String.fromCharCode(97 + i % 26, 97 + (i / 26 | 0))); render(); }); await v.click('[data-ddud]'); ok(/máximo de 40/.test(await v.innerText('#dsp-msg')) && await v.$('[data-ddud]'), '14) con 40 ingredientes, lo dudoso desaparece sin aviso'); await ev(v, () => { S.despensa = ['tomate']; render(); });
  IA.foto = '{"ing":[]}'; await sube('dsp-gal'); await v.waitForFunction(() => /No reconocí/.test(document.querySelector('#dsp-msg')?.textContent || ''));
  await v.setInputFiles('#dsp-gal', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no es foto') }); await v.waitForFunction(() => /No pude abrir/.test(document.querySelector('#dsp-msg')?.textContent || '')); ok(!await v.$('.dfot [disabled]'), '14) tras un error los botones quedan bloqueados');
  // 14b) SVG con <foreignObject>: toDataURL lanza dentro de onload y antes la foto quedaba «pensando» para siempre (sin aceptar otra). Ahora avisa y no la envía
  const n14b = IA.pedidos.length; await v.evaluate(() => { const m = document.querySelector('#dsp-msg'); if (m) m.textContent = ''; });
  await v.setInputFiles('#dsp-gal', { name: 'fo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><foreignObject width="40" height="40"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject></svg>') });
  await v.waitForFunction(() => /No pude abrir/.test(document.querySelector('#dsp-msg')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
  ok(/No pude abrir/.test(await v.evaluate(() => document.querySelector('#dsp-msg')?.textContent || '')) && !await v.$('.dfot [disabled]') && IA.pedidos.length === n14b, '14b) un SVG que no se puede convertir dejó la foto de la despensa colgada');
  IA.modo = 'limitefoto'; const n15 = IA.pedidos.length; await sube('dsp-gal'); await v.waitForFunction(() => /Ya usaste tus fotos/.test(document.querySelector('#dsp-msg')?.textContent || '')); await sube('dsp-gal'); await v.waitForTimeout(200); ok(IA.pedidos.length === n15 + 1, '14) sin cupo de fotos vuelve a llamar al servidor');
  await ev(v, () => { diaV = 'ayer'; }); await sube('dsp-gal'); await v.waitForTimeout(300); ok(IA.pedidos.length === n15 + 2, '14) al día siguiente, con la ventana abierta, sigue diciendo que no hay cupo');
  IA.modo = 'foto'; IA.foto = '{"ing":[{"n":"<b>","c":0.3}]}'; await ev(v, () => { AIQ = null; }); await sube('dsp-gal'); await v.waitForFunction(() => /No reconocí/.test(document.querySelector('#dsp-msg')?.textContent || ''), null, { timeout: 5000 });
  await v.fill('#dsp-in', 'lech'); await ev(v, () => { S.despensa = ['pollo', 'tomate', 'arroz', 'cebolla', 'huevo', 'lechuga', 'aguacate']; tmp.dty = '*'; render(); }); await v.click('.sheet [data-m=receta]'); await v.click('.sheet .mx'); await v.waitForTimeout(150); ok(await v.inputValue('#dsp-in') === 'lech', '14) abrir una receta borra lo escrito');
  await v.click('.sheet .mx'); await v.waitForTimeout(100); await v.click('.mdsp [data-act=dspcam]'); await v.waitForTimeout(150); ok(await v.inputValue('#dsp-in') === '', '14) reaparece texto viejo al abrir con la foto');
  ok(!v.errs.length, '14) errores: ' + v.errs); await v.context().close(); IA.modo = 'ok';
  const g = await abrir({}, 320, true); await g.click('.mdsp .btn[data-m=despensa]'); await g.waitForSelector('.dfot'); ok(await g.evaluate(() => { const s = document.querySelector('.sheet'); return s.scrollWidth <= s.clientWidth + 1 && [...document.querySelectorAll('.dfot .btn')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.offsetHeight >= 40); }), '14) los botones de foto no caben a 320 px'); await foto(g, '9-foto-320', true); await g.context().close(); }
// 7) Inglés y portugués: textos traducidos y el usuario puede escribir en su idioma
for (const lang of ['en', 'pt']) {
  const q7 = await abrir({ lang, despensa: [lang === 'en' ? 'chicken' : 'frango', lang === 'en' ? 'eggs' : 'ovos', 'tomato'] });
  await q7.click('.mdsp .btn:not(.sec)'); await q7.waitForSelector('#dsp-in');
  const t7 = await q7.innerText('.sheet');
  ok(lang === 'en' ? /What I have on hand/.test(t7) && /We assume you have salt/.test(t7) : /O que tenho em mãos/.test(t7) && /Consideramos que você tem sal/.test(t7), '7) sin traducir (' + lang + ')');
  ok(!/Lo que tengo a la mano|Ideas rápidas|Del recetario|Puedes hacerla ya|Te faltan 1 o 2/i.test(t7), '7) quedan textos en español (' + lang + ')');
  await q7.click('[data-dty="*"]'); await q7.waitForTimeout(100); // todas las comidas: de 16 a 19 h la app elige merienda y no hay con estos ingredientes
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
  const lay = await q8.evaluate(() => [getComputedStyle(document.querySelector('.dres .mopen')).flexDirection, [...document.querySelectorAll('.sheet .rmac small')].filter(e => e.getClientRects().length > 1).length]);
  ok(lay[0] === (w === 320 ? 'column' : 'row') && !lay[1], `6) a ${w}px: imagen ${lay[0]}, «kcal» partido ${lay[1]} veces`);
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
