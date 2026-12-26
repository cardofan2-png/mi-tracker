// Prueba: Hoy por día, registro histórico, comida de días anteriores, «Muévete hoy», peso dudoso, ritmo real, revisión de 14 días y menú ajustado.
// Uso: CHROME=/ruta/chrome node tests/hoy-historial.mjs   (FOTOS=carpeta guarda capturas)
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';

const W = f => new URL('../www/' + f, import.meta.url), MIME = { html: 'text/html; charset=utf-8', json: 'application/json', webp: 'image/webp', js: 'text/javascript' };
const HTML = readFileSync(W('index.html'), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); }, F = process.env.FOTOS;
const dia = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const com = (n, h, name, k, p = 30) => ({ d: dia(n), t: h, n: name, k, p, c: 20, f: 10, fi: 3 });
const BASE = x => ({ _t: Date.now() - 1e3, onb: true, onbDay: dia(60), legal: true, lang: 'es', units: 'met', name: 'Ana', catLvl: 5, theme: 'light', prof: { h: 178, age: 48, sex: 'M', act: 1.375, goal: 'lose', rate: 0.5, target: 78 }, weights: [{ d: dia(40), kg: 86 }, { d: dia(27), kg: 84.6 }, { d: dia(20), kg: 84.8 }, { d: dia(12), kg: 84.5 }, { d: dia(5), kg: 84.7 }, { d: dia(1), kg: 84.6 }], tr: { stage: 'none' },
  meals: [com(0, '08:10', 'Huevos con arepa', 420), com(1, '08:00', 'Avena con fruta', 500), com(1, '13:00', 'Pollo con arroz', 800, 60), com(1, '19:00', 'Ensalada con atún', 500, 40), com(2, '13:00', 'Hamburguesa', 1500), com(2, '20:00', 'Pizza', 1500), com(3, '13:00', 'Sopa', 400)], water: { [dia(1)]: 2000 }, ...x });
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
async function abre(st, o = {}) {
  const ctx = await b.newContext({ viewport: { width: o.w || 390, height: 844 }, reducedMotion: 'reduce' });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('ini')) { sessionStorage.setItem('ini', 1); localStorage.setItem('mt-state', s); } }, JSON.stringify(st));
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.route('http://localhost/**', r => { const f = new URL(r.request().url()).pathname.slice(1); if (!f) return r.fulfill({ contentType: MIME.html, body: HTML }); return existsSync(W(f)) ? r.fulfill({ contentType: MIME[f.split('.').pop()] || 'application/octet-stream', body: readFileSync(W(f)) }) : r.fulfill({ status: 404, body: '' }); });
  await p.goto('http://localhost/'); await p.waitForSelector('.hres', { timeout: 15000 });
  p.ev = c => p.evaluate(c => window.__ev(c), c); p.clic = async (s, t = 150) => { await p.click(!s.startsWith('.sheet') && await p.$('.sheet') ? '.sheet ' + s : s, { timeout: 5000 }); await p.waitForTimeout(t); }; p.tx = () => p.evaluate(() => document.body.innerText);
  p.foto = async n => { const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(x <= 0, n + ': la pantalla se desborda ' + x + ' px'); if (F) { await p.waitForTimeout(350); await p.screenshot({ path: F + '/' + (o.w || 390) + (o.k || '') + '-' + n + '.png', fullPage: !!o.full && !(await p.$('.sheet')) }); } };
  p.fin = async m => { ok(!p.errs.length, m + ': errores en la página: ' + p.errs.join(' | ')); await ctx.close(); };
  return p;
}

{ // 1) Hoy, días anteriores e historial
  const p = await abre(BASE(), { full: 1 });
  ok((await p.$$('.hd')).length === 7 && await p.getAttribute('.hd.on', 'data-dia') === dia(0), '1) la tira no trae 7 días con hoy marcado');
  ok(await p.textContent('.hres .hk') === '420' && (await p.$$('.hm')).length === 1, '1) Hoy no suma las comidas de hoy'); await p.foto('hoy');
  ok(await p.ev(`[1,2,3,4].map(function(n){return estD(addDays(today(),-n));}).join('')`) === 'main', '1) estados de los días: ' + await p.ev(`[1,2,3,4].map(function(n){return estD(addDays(today(),-n));}).join('')`));
  await p.clic(`.hd[data-dia="${dia(1)}"]`); ok(/Ayer/.test(await p.textContent('h1')) && await p.textContent('.hres .hk') === await p.ev('kf(1800)') && (await p.$$('.hm')).length === 3 && !(await p.$('.hmv')), '1) ayer no muestra sus comidas'); await p.foto('ayer');
  await p.clic(`.hc [data-water="250"]`); ok(await p.ev(`S.water['${dia(1)}']`) === 2250 && !(await p.ev('S.water[today()]')), '1) el agua de ayer no se guardó en ayer');
  // comida de ayer con el ＋ de la barra
  await p.clic('.navadd'); ok(await p.inputValue('#f-md') === dia(1) && await p.textContent('#f-mg2') === 'Guardar en ayer' && await p.inputValue('#f-mt') === '16:00', '1) el ＋ en ayer no abre la comida de ayer'); await p.foto('agregar');
  await p.clic('[data-cy="2"]'); await p.fill('#f-n', 'Yogur'); await p.click('details.man summary'); await p.fill('#f-k', '120'); await p.clic('[data-act="meal"]');
  let y = await p.ev(`S.meals.filter(function(m){return m.n==='Yogur';})`); ok(y.length === 1 && y[0].d === dia(1) && y[0].t === '19:00' && (await p.$$('.hm')).length === 4, '1) la comida de ayer quedó mal: ' + JSON.stringify(y));
  // por texto (tabla propia), con fecha escrita a mano, y Repetir
  await p.clic('.hc [data-m="meal"]'); await p.fill('#f-md', dia(4)); await p.fill('#f-n', '2 huevos'); await p.clic('[data-act="meal"]', 400); y = await p.ev(`S.meals.filter(function(m){return m.d==='${dia(4)}';})`); ok(y.length === 1 && y[0].k > 100, '1) con otra fecha no se guardó en ese día: ' + JSON.stringify(y));
  await p.clic('.navadd'); await p.clic('.arp button'); ok(await p.ev(`comiD('${dia(1)}').length`) === 5 && await p.ev(`new Set(S.meals.map(function(m){return m._id;})).size===S.meals.length`), '1) «Repetir» no copió la comida a ayer');
  // corregir el día de una comida y volver a la misma pantalla
  await p.clic('.hm >> nth=0'); await p.fill('#sc-d', dia(2)); await p.ev("document.getElementById('toast').remove();0"); await p.clic('[data-act="msave"]'); ok(await p.ev(`comiD('${dia(1)}').length`) === 4 && await p.ev(`comiD('${dia(2)}').length`) === 3 && !(await p.$('.sheet')), '1) no movió la comida de día');
  await p.clic('.hic:has-text("Ir a hoy")'); await p.clic('.navadd'); ok(/Qué quieres registrar/.test(await p.tx()), '1) el ＋ de hoy ya no abre el menú'); await p.clic('[data-m="meal"]'); ok(await p.inputValue('#f-md') === dia(0) && await p.textContent('#f-mg2') === 'Agregar', '1) el día anterior se quedó pegado'); await p.clic('.mx');
  ok(await p.ev('tmp.cd==null&&comD()===today()'), '1) la fecha no se suelta al cerrar');
  await p.clic('[data-m="histo"]'); ok(await p.$('.cal .hoy') && (await p.$$('.hl')).length >= 3, '1) historial sin calendario o lista'); await p.foto('historial'); await p.clic('[data-hm="-1"]'); ok(await p.isEnabled('[data-hm="1"]'), '1) no vuelve al mes siguiente'); await p.clic('[data-hm="1"]'); ok(!(await p.isEnabled('[data-hm="1"]')), '1) deja pasar a un mes futuro');
  await p.clic(`.hl[data-dia="${dia(2)}"]`).catch(async () => { await p.clic('[data-hm="-1"]'); await p.clic(`.hl[data-dia="${dia(2)}"]`); }); ok(!(await p.$('.sheet')) && await p.ev('hDia') === dia(2), '1) tocar un día no lo abre'); await p.clic('nav [data-tab="inicio"]'); ok(await p.ev('hDia') === null, '1) «Hoy» no vuelve a hoy');
  await p.clic('[data-m="deficit"]'); await p.foto('deficit'); ok(/1.\d{3}|\d{3}/.test(await p.textContent('.sheet .hp1')) && (await p.$$('.dfb')).length === 7, '1) déficit sin 7 días'); await p.clic('.mx');
  await p.fin('1'); }

{ // 2) La meta vigente de cada día no cambia al cambiar el plan
  const p = await abre(BASE({ dm: [{ d: dia(3), k: 1500, p: 100, w: 2, g: 2000 }] }));
  ok(await p.ev(`metaDe('${dia(2)}').k`) === 1500 && await p.ev(`metaDe('${dia(9)}').k`) === 1500 && await p.ev('metaDe(today()).k===plan().kcal'), '2) meta vigente');
  await p.ev('save();0'); ok(await p.ev('S.dm.length===2&&S.dm[1].k===plan().kcal'), '2) no se anota la meta de hoy'); const n = await p.ev('S.dm[1]._m'); await p.ev('save();0'); ok(await p.ev('S.dm[1]._m') === n, '2) la meta sin cambios se vuelve a marcar (subiría en bucle)');
  // nube: equipo con versión anterior, sin las listas nuevas
  const r = await p.ev(`(function(){S.act=[{d:today(),t:'10:00',a:'bici',m:20,k:90,x:6.8}];save();var a=JSON.parse(JSON.stringify(S)),b=JSON.parse(JSON.stringify(S));delete b.act;delete b.dm;delete b._kt;b._t=a._t+5000;var m=syFusion(a,b),q=syFusion(m,a);return [m.act.length,m.dm.length,syCan(q)===syCan(m)];})()`); ok(r[0] === 1 && r[1] === 2 && r[2], '2) la nube de una versión anterior borra o repite datos: ' + r);
  ok(await p.ev(`(function(){var x=sano({act:'x',dm:[{d:'2026-01-01',k:'a'}],rev:{d:'no'},pesoOk:5});return x.act.length+x.dm.length===0&&x.rev===null&&Array.isArray(x.pesoOk);})()`), '2) datos dañados'); await p.fin('2');
  // primera vez con esta versión: cambiar la meta no toca los días pasados
  const q = await abre(BASE()), k = await q.ev(`metaDe('${dia(1)}').k`); await q.ev("S.prof.goal='gain';save();0"); ok(await q.ev(`metaDe('${dia(1)}').k`) === k && await q.ev('plan().kcal') !== k, '2) cambiar el objetivo cambió la meta de ayer');
  ok(await q.ev(`sano({act:[{d:'2026-01-01',a:'x"onerror=1',m:5},{d:'2026-01-01',a:'constructor',m:5}]}).act.map(function(x){return actTx(x);}).join()`) === 'Actividad · 5 min', '2) actividad dañada');
  await q.clic('.navadd'); await q.clic('[data-m="meal"]'); await q.ev("tmp.cd=addDays(today(),-1);0"); ok(await q.ev(`comD()`) === dia(1), '2) no respeta el día del formulario');
  await q.fill('#f-md', dia(-1)); await q.fill('#f-n', '2 huevos'); await q.evaluate(() => { const f = document.getElementById('f-md'); f.value = '2999-01-01'; }); const n0 = await q.ev('S.meals.length'); await q.clic('[data-act="meal"]'); ok(await q.ev('S.meals.length') === n0 || await q.inputValue('#f-md').catch(() => '') !== '2999-01-01', '2) acepta una fecha futura'); await q.fin('2b'); }

{ // 3) Muévete hoy
  const p = await abre(BASE()); await p.clic('.hmv [data-ej="elige"]'); ok((await p.$$('.acg button')).length === 6, '3) faltan actividades'); await p.foto('elige');
  await p.clic('[data-ej="cfg:cinta"]'); for (let i = 0; i < 12; i++) await p.clic('[data-ej="v:0.4"]', 20); ok(await p.ev('CFA.v') === 7.8 && await p.ev('metAct()') === 6.8, '3) velocidad de la caminadora sin tope'); await p.foto('cinta'); await p.clic('.mx');
  await p.clic('.hmv [data-ej^="cfg"]'); await p.clic('[data-ej="go"]'); await p.ev('ENT.t0-=20*6e4;entG();0'); await p.waitForTimeout(1200); ok(/^20:0/.test(await p.textContent('#ent-t')) && await p.textContent('#ent-k') !== '0', '3) el cronómetro no avanza'); await p.foto('entreno');
  await p.reload(); await p.waitForSelector('#ent-h'); ok(/^20:/.test(await p.textContent('#ent-h')), '3) al reabrir la app se pierde la actividad en curso'); await p.clic('[data-ej="vuelve"]'); await p.clic('[data-ej="pau"]'); const t1 = await p.textContent('#ent-t'); await p.waitForTimeout(1300); ok(await p.textContent('#ent-t') === t1, '3) en pausa sigue contando'); await p.clic('[data-ej="pau"]');
  await p.clic('[data-ej="fin"]'); const a = await p.ev('S.act'); ok(a.length === 1 && a[0].m === 20 && a[0].k === await p.ev('Math.round(3.8*curW()*a0/60)'.replace('a0', '20')) && await p.ev('minSem()') === 20 && await p.ev('plan().kcal===metaHoy().k'), '3) sesión: ' + JSON.stringify(a)); await p.foto('resumen'); await p.clic('.sheet .btn');
  await p.clic('.hmv [data-ej="elige"]'); await p.clic('[data-ej="mano"]'); await p.clic('[data-ej="ma:fuerza"]'); await p.clic('[data-ej="mg"]'); ok(await p.ev('minSem()') === 20 && await p.ev('fuerzaD()') === 1 && await p.ev('minD(today())') === 50, '3) la fuerza sumó minutos moderados'); ok(/Actividad guardada/.test(await p.tx()), '3) no avisa que guardó');
  await p.clic('.hfb[data-ej^="lista"]'); await p.foto('lista'); await p.clic('[data-del="act"] >> nth=0'); await p.click('[data-act="delok"]', { delay: 0 }).catch(() => {}); await p.waitForTimeout(500); if (await p.$('[data-act="delok"]')) await p.clic('[data-act="delok"]', 300); ok(await p.ev('S.act.length') === 1, '3) no borra la actividad'); await p.clic('.mx');
  await p.ev("ENT={a:'bici',x:6.8,l:'',d:today(),t:'01:00',t0:Date.now()-9*36e5,ac:0,p:false};entG();render();0"); await p.clic('[data-ej="vuelve"]'); await p.clic('[data-ej="fin"]'); ok(await p.ev('S.act.length') === 1 && /Anotar actividad/.test(await p.tx()), '3) una actividad olvidada guardó 6 horas'); await p.fin('3'); }

{ // 4) Peso dudoso, ritmo real y revisión de 14 días
  const st = BASE(); st.weights.splice(3, 0, { d: dia(15), kg: 82 }, { d: dia(2), kg: 84.6 }); let p = await abre(st, { full: 1 }); await p.clic('nav [data-tab="progreso"]'); await p.foto('progreso');
  ok(/¿Este peso es correcto\?/.test(await p.tx()) === await p.ev('pesoDudas().length>0'), '4) tarjeta de peso'); await p.fin('4');
  st.weights = BASE().weights.concat({ d: dia(15), kg: 81.4 }); p = await abre(st, { full: 1 }); await p.clic('nav [data-tab="progreso"]'); await p.foto('progreso2');
  ok(await p.ev(`pesoDudas().map(function(x){return x.d;}).join()`) === dia(15), '4) no reconoce el peso dudoso'); ok(await p.ev('pausaF()') && /fecha en revisión/.test(await p.tx()), '4) la fecha de la meta sigue aunque el peso no baja');
  await p.clic('[data-act="pffecha"]'); await p.fill('#pf-d', dia(5)); await p.clic('[data-act="pfgo"]'); ok(/ya tiene un peso/.test(await p.tx()), '4) no avisa que ese día ya tiene peso'); await p.clic('.sheet [data-act="pffecha"]'); await p.fill('#pf-d', dia(90)); await p.clic('[data-act="pfgo"]'); ok(/punto de inicio/.test(await p.tx()), '4) no avisa que cambia el inicio'); await p.foto('inicio'); await p.clic('[data-act="pfno"]'); ok(await p.ev('S.weights.length') === 6 && await p.ev('startW()') === 86 && !(await p.$('.pdu')), '4) conservar el inicio');
  await p.clic('[data-act="rev"]'); ok(await p.ev('S.rev.d===today()') && /día 1 de 14/.test(await p.tx()), '4) la revisión no empieza');
  // revisión terminada con datos: come 1.900 y el peso no se mueve → gasto real 1.900
  await p.ev(`(function(){S.rev={d:addDays(today(),-14)};S.weights=[{d:addDays(today(),-40),kg:86}];for(var i=0;i<6;i++)S.weights.push({d:addDays(today(),-14+i*2.6|0),kg:84.6});S.weights=[S.weights[0]].concat([14,11,8,5,3,1].map(function(n){return {d:addDays(today(),-n),kg:84.6};}));S.meals=[];for(i=1;i<15;i++)S.meals.push({d:addDays(today(),-i),t:'12:00',n:'Día',k:1900,p:100});save();return 0;})()`);
  const R = await p.ev('revEst()'), P0 = await p.ev('plan().tdee'); ok(R.ok && R.D === 14 && R.v === Math.round(Math.max(P0 * .85, 1900)), '4) gasto real: ' + JSON.stringify([R.v, P0, R.D, R.W])); await p.foto('revision'); await p.clic('[data-act="revsi"]'); ok(Math.abs(await p.ev('plan().tdee') - R.v) <= 1 && await p.ev("plan().src==='real'"), '4) el gasto aceptado no se usa');
  await p.clic('nav [data-tab="perfil"]'); ok(/en uso/.test(await p.textContent('.gas.on')) && /peso real/.test(await p.textContent('.gas.on')), '4) Perfil no dice cuál gasto se usa'); await p.foto('perfil'); await p.clic('.gasx'); ok(await p.ev('plan().tdee') === P0, '4) no se puede dejar de usar');
  await p.ev("modal='weight';tmp.mw=80;render();0"); await p.waitForTimeout(500); await p.clic('[data-act="weight"]'); ok(/¿Es correcto\?/.test(await p.tx()), '4) un salto de peso se guarda sin preguntar'); await p.clic('[data-act="pqsi"]'); ok(await p.ev('curW()') === 80 && !(await p.ev('pesoDudas().length')), '4) no guardó el peso confirmado'); await p.fin('4b');
  // el ajuste no baja del piso ni se acumula, no aplica en bajo peso, y un plan nuevo no se juzga con pesos viejos
  const M = { h: 160, age: 55, sex: 'F', act: 1.2, goal: 'lose', rate: .5, target: 55 }, q = await abre(BASE({ prof: M, weights: [{ d: dia(1), kg: 60 }], rev: { d: dia(1), f: .8 } }));
  ok(await q.ev('plan().kcal') >= 1200, '4) la revisión rompe el piso de 1.200: ' + await q.ev('plan().kcal')); await q.ev(`(function(){S.meals=[];S.weights=[];for(var i=1;i<15;i++){S.meals.push({d:addDays(today(),-i),t:'12:00',n:'x',k:1000,p:50});if(i%2)S.weights.push({d:addDays(today(),-i),kg:60});}S.rev={d:addDays(today(),-14),p:.85};return 0;})()`); const e = await q.ev('revEst()'); ok(e.v >= .85 * e.P.tact - 1, '4) dos revisiones se acumulan: ' + e.v);
  await q.ev('S.weights=[{d:today(),kg:45}];S.rev={d:today(),f:.8};0'); ok(await q.ev("plan().src!=='real'&&plan().stop==='bajo'"), '4) el ajuste bajó a alguien en bajo peso'); await q.fin('4c');
  const n = await abre(BASE({ onbDay: dia(0) })); ok(!(await n.ev('pausaF()')), '4) pausa la fecha el primer día de un plan nuevo'); await n.ev(`S.onbDay=addDays(today(),-60);S.weights=[[27,88],[20,84.7],[14,84.6],[7,84.6],[1,84.6]].map(function(x){return {d:addDays(today(),-x[0]),kg:x[1]};});0`); ok(await n.ev('pausaF()'), '4) no ve una meseta de 20 días'); await n.fin('4d'); }

{ // 5) Menú: lo ya comido no se sugiere otra vez y las porciones llegan a la meta
  const p = await abre(BASE(), { full: 1 }); await p.ev("planSub='menu';goTab('plan');render();0"); await p.waitForSelector('.mcard'); ok(/Ya comiste/.test(await p.textContent('.mya')), '5) no marca el desayuno hecho'); const D = await p.ev('(function(){var D=mPlanD(today());return {t:D.k+D.tk,K:D.P.kcal,f:D.f};})()'); ok(Math.abs(D.t - D.K) < 2 || D.f === .7 || D.f === 1.5, '5) el menú no completa la meta: ' + JSON.stringify(D)); await p.ev("S.meals.unshift({_id:'zz',d:today(),t:'10:30',n:'Almuerzo con pollo',k:500,p:30});0"); ok(await p.ev("mHecha(MTY[1]).n") === 'Almuerzo con pollo' && await p.ev("mHecha(MTY[0]).n") !== 'Almuerzo con pollo', '5) una comida cuenta dos veces'); await p.ev('S.meals.shift();0'); await p.foto('menu');
  await p.clic('.mcard .mopen >> nth=0', 300); await p.foto('receta'); const k = await p.ev('Math.round(mPl(RECI[tmp.rid])[0])'); await p.clic('[data-act="recomi"]'); ok(await p.ev('S.meals[S.meals.length-1].k') === k, '5) «Lo comí» guarda otra porción'); await p.fin('5'); }

// 6) Tema oscuro, inglés, portugués, 320 px y escritorio: sin textos en español ni desbordes
for (const [lang, w, theme] of [['en', 320, 'dark'], ['pt', 360, 'light'], ['es', 1280, 'dark'], ['es', 412, 'dark']]) {
  const st = BASE({ lang, theme }), k = lang + theme; st.weights.push({ d: dia(15), kg: 81.4 }); const p = await abre(st, { w, k, full: 1 }), ES = /[¿¡]|\b(Hoy|Ayer|Comidas|Agregar|Actividad|Muévete|Llevas|Meta|Registro|Peso|kcal promedio|días|semana|Empezar|Guardar|Elegir|gasto|ritmo|Agua|Comiste|Más)\b/;
  const mira = async n => { await p.foto(n); if (lang === 'en') { const t = await p.evaluate(() => { const d = document.body.cloneNode(true); d.querySelectorAll('.notr,.langbar,script').forEach(e => e.remove()); return d.innerText; }); const m = t.match(ES); ok(!m, `6) ${n} en inglés quedó con español: ` + (m && t.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\n/g, '/'))); } };
  await mira('hoy'); await p.clic(`.hd[data-dia="${dia(1)}"]`); await mira('ayer'); await p.clic('.navadd'); await mira('agregar'); await p.clic('.mx'); await p.clic('[data-m="histo"]'); await mira('historial'); await p.clic('.mx'); await p.clic('nav [data-tab="inicio"]');
  await p.clic('[data-ej="elige"] >> nth=0'); await mira('elige'); await p.clic('[data-ej="cfg:trotar"]'); await mira('trotar'); await p.clic('[data-ej="go"]', 1200); await mira('entreno'); await p.ev('ENT.t0-=12*6e4;0'); await p.clic('[data-ej="fin"]'); await mira('resumen'); await p.clic('.sheet .btn'); await p.clic('[data-m="deficit"]'); await mira('deficit'); await p.clic('.mx');
  await p.clic('nav [data-tab="progreso"]'); await mira('progreso'); await p.clic('[data-act="pffecha"]'); await mira('fecha'); await p.clic('.mx'); await p.clic('nav [data-tab="perfil"]'); await mira('perfil'); await p.ev("planSub='menu';goTab('plan');render();0"); await p.waitForSelector('.mcard'); await mira('menu'); await p.fin('6 ' + k); }

await b.close();
if (fallas.length) { console.error('FALLAS:\n- ' + fallas.join('\n- ')); process.exit(1); }
console.log('hoy-historial: OK');
