// Composición corporal desde Health Connect (báscula con Zepp y otras). Uso: node tests/composicion.mjs  (FOTOS=carpeta guarda capturas)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); }, F = process.env.FOTOS;
const b = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9' }, ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
const NUEVOS = ['leanBodyMass', 'bodyWaterMass', 'boneMass', 'basalCalories'], Z = 'com.huami.watch.hmwatchmanager', W = 'com.sec.android.app.shealth';
const m = (d, h, value, sourceId = Z) => ({ startDate: `${d}T${h}:00-05:00`, value, sourceId });
const DAT = { weight: [m('2026-12-18', '07:00', 84.7), m('2026-12-25', '14:36', 86.2)], bodyFat: [m('2026-12-18', '07:00', 31.1), m('2026-12-25', '09:00', 28, W), m('2026-12-25', '14:36', 31.6)],
  leanBodyMass: [m('2026-12-18', '07:00', 58.4), m('2026-12-25', '14:36', 58.96)], bodyWaterMass: [m('2026-12-25', '14:36', 42.2)], boneMass: [m('2026-12-25', '14:36', 3.1)],
  basalCalories: [m('2026-12-24', '00:00', 1900, W), m('2026-12-25', '14:36', 1741.4), m('2026-12-25', '23:00', 1900, W)] };
async function abre({ plat = 'android', dat = DAT, perm = ['steps', 'weight', 'bodyFat', ...NUEVOS], g = perm, body = [], lang = 'es', tema = 'light', vp = { width: 390, height: 844 } } = {}) {
  const c = await b.newContext({ viewport: vp, locale: 'es-CO', timezoneId: 'America/Bogota', deviceScaleFactor: 2 }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => { if (!/stub$/.test(e.message)) p.errs.push(e.message); });
  await c.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  await p.clock.install({ time: new Date('2026-12-25T14:40:00-05:00') });
  await p.addInitScript(({ plat, dat, perm, g, body, lang, tema }) => {
    const H = window.H = { dat, perm, ped: [], leidos: [] }, r = v => Promise.resolve(v);
    const Health = { isAvailable: () => r({ available: true }), requestAuthorization: o => { H.ped.push(o.read); if (H.da) H.perm = H.perm.concat(H.da); return r({ readAuthorized: H.perm }); }, checkAuthorization: () => r({ readAuthorized: H.perm }), saveSample: () => r({}),
      readSamples: o => { H.leidos.push(o.dataType); return H.perm.includes(o.dataType) ? r({ samples: (H.dat[o.dataType] || []).slice().reverse() }) : Promise.reject(new Error('sin permiso')); }, queryWorkouts: () => r({ workouts: [] }), queryAggregated: () => r({ samples: [] }), openHealthConnectSettings: () => { H.aj = 1; return r({}); } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: n => n === 'Health' ? Health : n === 'App' ? { addListener: () => r({ remove() {} }), getLaunchUrl: () => r({ url: '' }) } : new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
    if (localStorage.getItem('ini')) return; localStorage.setItem('ini', 1); localStorage.setItem('mt-hk', '1'); localStorage.setItem('mt-hcg', JSON.stringify(g));
    localStorage.setItem('mt-state', JSON.stringify({ _t: 1, onb: true, legal: true, catLvl: 9, lang, theme: tema, units: 'met', name: 'Ana', hc: { on: true }, prof: { h: 170, age: 45, sex: 'M', act: 1.375, goal: 'lose', rate: .5, target: 79 }, tr: { stage: 'none' }, weights: [{ d: '2026-08-28', kg: 86.9 }], body }));
  }, { plat, dat, perm, g, body, lang, tema });
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev); await p.waitForTimeout(300); p.ev = c => p.evaluate(c => window.__ev(c), c);
  p.lee = async () => { await p.ev('hcBusy?0:hcSync()'); await p.waitForTimeout(100); }; p.body = () => p.ev('JSON.stringify(S.body.map(function(x){var o=Object.assign({},x);delete o._m;delete o.by;delete o.t;return o;}))').then(JSON.parse);
  p.prog = async () => { await p.ev("tab='progreso';render();0"); await p.waitForTimeout(100); return p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => /Composición corporal|Body composition|Composição corporal/.test(x.textContent)); return h ? h.nextElementSibling.innerText : ''; }); };
  p.foto = async n => { if (!F) return; await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find(x => /omposi/.test(x.textContent)); h && h.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(150); await p.screenshot({ path: `${F}/${n}.png` }); };
  p.fin = async () => { ok(!p.errs.length, 'Excepciones: ' + p.errs); await c.close(); }; return p; }
const dia = (l, d) => l.find(x => x.d === d) || {};
{ // 1) El pesaje llega completo y de una sola app
  const p = await abre(); await p.lee(); const l = await p.body(), h = dia(l, '2026-12-25');
  ok(h.fat === 31.6 && h.lean === 59 && h.wat === 49 && h.bone === 3.1 && h.bmr === 1741 && h.src === 'hc', '1) lectura de hoy: ' + JSON.stringify(h));
  ok(l.length === 2 && !dia(l, '2026-12-24').d, '1) el metabolismo que otra app estima a diario no debe crear una lectura: ' + JSON.stringify(l));
  const t = await p.prog(); for (const x of ['Masa magra (sin grasa)', '59 kg', 'Agua corporal', '49 %', 'Masa ósea', '3,1 kg', 'Metabolismo basal', 'kcal', '+0,6 kg']) ok(t.includes(x), `1) la tarjeta no muestra «${x}»: ${t}`);
  ok(!t.includes('Permitir estos datos'), '1) pide un permiso que ya tiene'); const a = await p.ev('JSON.stringify(S.body)'); await p.lee(); await p.lee(); ok(a === await p.ev('JSON.stringify(S.body)'), '1) releer lo mismo cambia el registro (subiría a la nube sin fin)');
  await p.foto('completa'); await p.fin(); }
{ // 2) Lo escrito a mano o leído de una captura no se pisa, y un pesaje nuevo no esconde el músculo ni la visceral de antes
  const p = await abre({ body: [{ d: '2026-12-18', fat: 30, mus: 55, visc: 14 }] }); await p.lee(); const l = await p.body(), c = dia(l, '2026-12-18');
  ok(c.fat === 30 && c.mus === 55 && c.lean == null && !c.src, '2) Health Connect pisó lo escrito a mano: ' + JSON.stringify(c)); const t = await p.prog();
  ok(/Masa muscular · 18 de dic/.test(t) && /Grasa visceral · 18 de dic/.test(t), '2) se escondió un dato anterior o sin su fecha: ' + t);
  await p.ev("tmp.body={d:'2026-12-25',fat:33};modal='bodyrev';render();0"); ok(!await p.$('#bd-lean') && !await p.$('#bd-bmr'), '2) la revisión pide a mano datos que solo da la báscula');
  await p.click('[data-act=bodysave]'); await p.waitForTimeout(100); await p.lee(); const n = dia(await p.body(), '2026-12-25'); ok(n.fat === 33 && !n.src && n.lean === 59, '2) lo corregido a mano se perdió: ' + JSON.stringify(n)); await p.fin(); }
{ // 3) Quien ya estaba conectado ve el botón; al permitir, llegan los datos. Si lo niega, va a los ajustes
  const p = await abre({ perm: ['steps', 'weight', 'bodyFat'] }); await p.lee(); ok(dia(await p.body(), '2026-12-25').fat === 31.6, '3) sin los permisos nuevos se perdió la grasa'); ok((await p.prog()).includes('Permitir estos datos'), '3) falta el botón del permiso'); await p.foto('permiso');
  await p.click('[data-act=hccue]'); await p.waitForTimeout(150); ok(await p.evaluate(() => H.aj === 1), '3) si lo niega no abre los ajustes de Health Connect');
  await p.evaluate(n => { H.da = n; }, NUEVOS); await p.click('[data-act=hccue]'); await p.waitForTimeout(200); const t = await p.prog(); ok(t.includes('Masa ósea') && !t.includes('Permitir estos datos'), '3) tras permitir no llegaron los datos: ' + t); ok(await p.evaluate(n => n.every(x => H.ped[0].includes(x)), NUEVOS), '3) no pidió los permisos nuevos'); await p.fin(); }
{ // 4) iPhone: solo la grasa que ya leía, sin pedir tipos que su complemento rechaza
  const p = await abre({ plat: 'ios', perm: ['steps', 'weight', 'bodyFat'] }); await p.lee(); const t = await p.prog(); ok(!await p.evaluate(n => H.leidos.some(x => n.includes(x)), NUEVOS) && !(await p.ev('HC_READ.join()')).includes('boneMass'), '4) en iPhone pide datos que Apple Salud no tiene'); ok(t.includes('31,6 %') && !t.includes('Permitir'), '4) iPhone: ' + t); await p.fin(); }
{ // 5) Valores imposibles, y dos equipos de la misma cuenta
  const p = await abre({ dat: { weight: [m('2026-12-25', '14:36', 40)], bodyFat: [m('2026-12-25', '14:36', 0)], bodyWaterMass: [m('2026-12-25', '14:36', 42)], boneMass: [m('2026-12-25', '14:36', 3)] }, body: [{ d: '2026-12-25', src: 'hc', by: 'otro', t: Date.parse('2026-12-25T14:36:00-05:00'), bone: 2.9 }] }); await p.lee(); const h = dia(await p.body(), '2026-12-25');
  ok(h.fat == null && h.wat == null, '5) guardó un valor imposible: ' + JSON.stringify(h)); ok(h.bone === 2.9, '5) cambió lo que leyó otro equipo'); await p.fin(); }
{ // 5b) Repesaje el mismo día, viaje, corrección hecha en una versión anterior y captura en otro equipo
  const p = await abre({ g: ['steps'] }); await p.lee(); await p.ev("S.body.forEach(function(x){if(x.d==='2026-12-25')x.fat=33;});0"); await p.lee(); ok(dia(await p.body(), '2026-12-25').fat === 33, '5b) releer pisó una corrección');
  const f = JSON.parse(await p.ev("(function(){var h=JSON.parse(JSON.stringify(S.body.filter(function(x){return x.d==='2026-12-25';})[0]));h._m=50;var m={d:h.d,mus:55,fat:30,_m:40},A={_t:9,body:[h]},B={_t:8,body:[m]};return JSON.stringify([syFusion(A,B).body[0],syFusion(B,A).body[0]]);})()"));
  for (const x of f) ok(x.mus === 55 && x.lean === 59 && x.fat === 30 && !x.src && x._m > 50, '5b) al unir dos equipos se perdió el pesaje o la captura: ' + JSON.stringify(x));
  await p.evaluate(x => { H.dat.bodyFat.push(x); }, m('2026-12-25', '14:39', 30.1)); await p.lee(); ok(dia(await p.body(), '2026-12-25').fat === 30.1, '5b) ignoró un repesaje'); 
  await p.ev("S.body.forEach(function(x){if(x.d==='2026-12-18')x.d='2026-12-17';});0"); await p.lee(); ok(!dia(await p.body(), '2026-12-18').d, '5b) la misma medición quedó en dos días'); await p.fin(); }
for (const [lang, tema, vp] of [['en', 'dark', { width: 320, height: 640 }], ['pt', 'light', { width: 320, height: 640 }], ['es', 'dark', { width: 390, height: 844 }]]) { const p = await abre({ lang, tema, vp, perm: ['steps', 'weight', 'bodyFat'], g: ['steps'], body: [{ d: '2026-12-10', src: 'hc', fat: 31, lean: 58, wat: 49, bone: 3, bmr: 1720, mus: 55 }] }); await p.lee(); const t = await p.prog();
  if (lang !== 'es') ok(!/Masa magra \(sin|Permitir estos|Tu báscula/.test(t), '6) texto sin traducir en ' + lang + ': ' + t); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '6) se sale de la pantalla a 320 px'); await p.foto(lang + '-' + tema); await p.fin(); }
await b.close(); if (fallas.length) { console.error('✘ Composición corporal:\n' + fallas.join('\n')); process.exit(1); } console.log('✔ Composición corporal desde Health Connect');
