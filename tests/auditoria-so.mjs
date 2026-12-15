// Candados de la auditoría por sistemas (15-dic-2026): coma decimal, sueño y agua de Salud, sesión, pestañas, errores ajenos y teclado.
// Uso: node tests/auditoria-so.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const BASE = { onb: true, lang: 'es', units: 'met', name: 'M', legal: true, catLvl: 5, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'using', med: 'Ozempic', mg: '1', freq: 7 } };
const STUB = plat => {
  const H = window.H = { d: {}, guardado: [], L: {} }, r = v => new Promise(s => setTimeout(() => s(v), 10));
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: ['steps'] }), checkAuthorization: () => r({ readAuthorized: ['steps', 'calories'] }), saveSample: x => { H.guardado.push(x); return r({}); },
    readSamples: o => r({ samples: H.d[o.dataType] || [] }), queryWorkouts: () => r({ workouts: [] }), queryAggregated: () => r({ samples: [] }) };
  const lis = (e, f) => { (H.L[e] = H.L[e] || []).push(f); return Promise.resolve({ remove() {} }); };
  const pl = { Health, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }), exitApp: () => { H.salio = 1; } }, MokiWidgets: { addListener: () => Promise.resolve({}), update: () => Promise.resolve(), takeWater: () => { const i = H.agua || []; H.agua = []; return Promise.resolve({ items: JSON.stringify(i) }); } } };
  if (plat) window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
};
// Nube compartida por equipos y por cuenta
const nube = {}, ver = {}; let demora = 0, cae = false, choques = 0; // ver: updateTime de cada documento, como Firestore
const conNube = ctx => ctx.route('**/firestore.googleapis.com/**', async r => { const uid = r.request().url().match(/users\/(\w+)/)[1];
  if (cae) return r.abort(); if (r.request().method() === 'PATCH') { const c = new URL(r.request().url()).searchParams.get('currentDocument.updateTime'); if (c && c !== 'v' + (ver[uid] || 0)) { choques++; return r.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"status":"FAILED_PRECONDITION"}}' }); } ver[uid] = (ver[uid] || 0) + 1; nube[uid] = JSON.parse(JSON.parse(r.request().postData()).fields.state.stringValue); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ updateTime: 'v' + ver[uid] }) }); }
  const foto = nube[uid] && JSON.stringify(nube[uid]), v = 'v' + (ver[uid] || 0); if (demora) await new Promise(s => setTimeout(s, demora));
  return foto ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ updateTime: v, fields: { state: { stringValue: foto } } }) }) : r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }); });
async function equipo({ plat = '', st = BASE, uid, locale = 'es-CO', ctx, init } = {}) {
  ctx = ctx || await b.newContext({ viewport: { width: 390, height: 844 }, locale, timezoneId: 'America/Bogota' }); await conNube(ctx);
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await p.addInitScript(STUB, plat); if (init) await p.addInitScript(init);
  await p.addInitScript(a => { if (localStorage.getItem('ini')) return; localStorage.setItem('ini', 1); localStorage.setItem('mt-hk', '1'); if (a.uid) localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.c', uid: a.uid, tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e8 })); if (a.st) localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now() - 1000, uid: a.uid, hc: { on: !!a.plat }, ...a.st })); }, { uid, st, plat });
  await p.goto(APP); await p.waitForTimeout(700); return p;
}
const E = p => p.evaluate(() => JSON.parse(localStorage.getItem('mt-state')));
const toca = (p, ds) => p.evaluate(ds => { const x = document.createElement('button'); Object.assign(x.dataset, ds); document.body.appendChild(x); x.click(); }, ds).then(() => p.waitForTimeout(120));
const comida = async (p, n) => { await toca(p, { m: 'meal' }); await p.evaluate(n => { document.querySelector('#f-n').value = n; document.querySelector('#f-k').value = '100'; document.querySelector('[data-act=meal]').click(); }, n); };
const hoy = await (await b.newContext({ timezoneId: 'America/Bogota' })).newPage().then(p => p.evaluate(() => { const f = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return [f(new Date()), f(new Date(Date.now() - 864e5))]; }));
const nombres = s => (s.meals || []).map(m => m.n).sort().join(',');

// 1) Coma decimal con el teléfono en inglés: 2,5 mg no puede guardarse como 25
for (const locale of ['en-US', 'es-419', 'es-ES']) { const p = await equipo({ locale }); await toca(p, { m: 'tr' }); await p.click('#f-mg'); await p.evaluate(() => document.querySelector('#f-mg').select()); await p.keyboard.type('2,5'); await p.click('[data-act=tr]'); await p.waitForTimeout(100);
  const s = await E(p); ok(s.tr.mg === '2.5', '1) ' + locale + ': la dosis «2,5» quedó en ' + s.tr.mg);
  await toca(p, { m: 'meas' }); const c = await p.$('[id^=ms-]'); await c.click(); await p.keyboard.type('80,5'); await p.click('[data-act=meas]'); const q = (await E(p)).meas[0]; ok(Object.values(q).includes(80.5), '1) ' + locale + ': la medida «80,5» quedó ' + JSON.stringify(q)); await p.close(); }

// 2) Sueño por fases del Apple Watch, con otra app registrando la misma noche: 22:30–06:30 es una sola noche de 8 h
{ const fase = (a, z, st, id) => ({ startDate: a, endDate: z, sleepState: st, value: (new Date(z) - new Date(a)) / 6e4, sourceId: id }), t = (d, h) => d + 'T' + h + ':00-05:00';
  const S = []; for (const id of ['watch', 'otra']) S.push(fase(t(hoy[1], '22:30'), t(hoy[1], '23:45'), 'light', id), fase(t(hoy[1], '23:45'), t(hoy[0], '03:00'), 'deep', id), fase(t(hoy[0], '03:00'), t(hoy[0], '03:10'), 'awake', id), fase(t(hoy[0], '03:10'), t(hoy[0], '06:30'), 'rem', id));
  const p = await equipo({ plat: 'ios', init: `H.d.sleep=${JSON.stringify(S)}` }); await p.waitForTimeout(600); const z = (await E(p)).sleep; ok(z.length === 1 && z[0].min === 470 && z[0].bed === '22:30' && z[0].wake === '06:30' && z[0].d === hoy[0], '2) sueño mal agrupado: ' + JSON.stringify(z)); }

// 2b) Noche cortada, siesta y relevo de fuentes
{ const t = (d, h) => new Date(d + 'T' + h + ':00-05:00').toISOString(), f = (a, z, id) => ({ startDate: a, endDate: z, value: (new Date(z) - new Date(a)) / 6e4, sourceId: id });
  for (const [n, S, min, bed, wake] of [['cortada', [f(t(hoy[1], '22:00'), t(hoy[0], '01:00'), 'w'), f(t(hoy[0], '05:00'), t(hoy[0], '07:00'), 'w')], 300, '22:00', '07:00'], ['relevo', [f(t(hoy[1], '22:00'), t(hoy[0], '02:00'), 'w'), f(t(hoy[0], '02:00'), t(hoy[0], '06:00'), 'tel')], 480, '22:00', '06:00'],
    ['siesta', [f(t(hoy[1], '18:00'), t(hoy[1], '19:00'), 'w'), f(t(hoy[1], '21:30'), t(hoy[0], '05:30'), 'w')], 480, '21:30', '05:30'], ['antes de medianoche', [f(t(hoy[1], '21:30'), t(hoy[1], '23:30'), 'w'), f(t(hoy[1], '23:50'), t(hoy[0], '05:50'), 'w')], 480, '21:30', '05:50']]) {
    const p = await equipo({ plat: 'ios', init: `H.d.sleep=${JSON.stringify(S)}` }); await p.waitForTimeout(500); const z = (await E(p)).sleep.find(x => x.d === hoy[0]); ok(z && z.min === min && z.bed === bed && z.wake === wake, '2b) ' + n + ': ' + JSON.stringify(z)); await p.close(); } }
// 2c) Miles en calorías
{ const p = await equipo(); for (const v of ['1.250', '1,250', '1250']) { await toca(p, { m: 'meal' }); await p.evaluate(v => { document.querySelector('#f-n').value = 'x'; document.querySelector('#f-k').value = v; document.querySelector('[data-act=meal]').click(); }, v); ok((await E(p)).meals.slice(-1)[0].k === 1250, '2c) «' + v + '» kcal quedó en ' + (await E(p)).meals.slice(-1)[0].k); } }

// 3) Agua: la propia que vuelve por Salud (u otro equipo por iCloud) no suma; la de otra app sí; el vaso de ayer va a ayer
{ const p = await equipo({ plat: 'ios', st: { ...BASE, water: { [hoy[0]]: 250 }, waterX: { [hoy[0]]: 0 } }, init: `H.d.dietaryWater=[{value:.25,sourceId:'com.ricardo.mitracker'},{value:.5,sourceId:'com.otra.app'}]; H.agua=[{d:'${hoy[1]}',ml:500}]` }); await p.waitForTimeout(700);
  const w = (await E(p)).water; ok(w[hoy[0]] === 750 && w[hoy[1]] === 500, '3) agua duplicada o en otro día: ' + JSON.stringify(w)); ok((await p.evaluate(() => H.guardado)).every(x => x.startDate < x.endDate), '3) el agua se guarda sin duración: Android 8–13 la rechaza');
  // 3b) llega agua del reloj mientras escribe: no se borra lo escrito
  await toca(p, { m: 'meal' }); await p.evaluate(() => { document.querySelector('details.man').open = true; }); await p.fill('#f-n', 'arepa con'); await p.evaluate(d => { H.agua = [{ d, ml: 250 }]; H.L.appStateChange.forEach(f => f({ isActive: true })); }, hoy[0]); await p.waitForTimeout(300);
  ok(await p.inputValue('#f-n') === 'arepa con' && (await E(p)).water[hoy[0]] === 1000, '3b) el agua del reloj borra lo que se está escribiendo o no entra'); }

// 4) Peso escrito a mano no lo pisa Salud el mismo día; el peso importado es el más reciente
{ const p = await equipo({ plat: 'android', st: { ...BASE, weights: [{ d: hoy[0], kg: 70.5 }] }, init: `H.d.weight=[{value:72,startDate:new Date().toISOString()}]` }); await p.waitForTimeout(600); ok((await E(p)).weights[0].kg === 70.5, '4) Salud pisó el peso manual'); }

// 5) Nube: dos equipos guardan sin verse, ajustes distintos, editar mientras sincroniza, salir con una bajada en curso y teléfono nuevo
{ nube.u1 = { ...BASE, _t: 5, uid: 'u1' }; const A = await equipo({ uid: 'u1' }), W = await equipo({ uid: 'u1' });
  await comida(W, 'DeWeb'); await W.waitForTimeout(2200); await W.close(); await comida(A, 'DeTel'); await toca(A, { water: '250' }); await A.waitForTimeout(2200); ok(nombres(nube.u1) === 'DeTel,DeWeb', '5) la nube perdió una comida: ' + nombres(nube.u1));
  const C = await equipo({ uid: 'u1' }); await toca(A, { m: 'inv' }); await A.fill('#f-n', '4'); await A.click('[data-act=inv]'); await toca(C, { water: '250' }); await A.waitForTimeout(2500); await C.waitForTimeout(800); ok(nube.u1.inv.n === 4, '5) el inventario de un equipo lo pisó el otro: ' + nube.u1.inv.n);
  const i = (await E(A)).meals.findIndex(m => m.n === 'DeWeb'); await toca(A, { mi: String(i) }); await A.evaluate(() => { const c = JSON.parse(localStorage.getItem('mt-state')); c.meals.unshift({ d: c.meals[0].d, t: '00:01', n: 'Nueva', k: 1, _id: 'zz', _m: Date.now() }); c._t = Date.now() + 5; window.dispatchEvent(new StorageEvent('storage', { key: 'mt-state', newValue: JSON.stringify(c) })); }); await A.click('[data-act=mdel]'); await A.waitForTimeout(150); ok(nombres(await E(A)) === 'DeTel,Nueva', '5) borró otra comida al sincronizar con la ventana abierta: ' + nombres(await E(A)));
  const N = await equipo({ uid: 'u2', st: null }); nube.u2 = { ...BASE, uid: 'u2', _t: 9, meals: [{ d: hoy[0], t: '08:00', n: 'Buena', k: 1, _id: 'q', _m: 1 }] }; await N.close(); cae = true; const T = await equipo({ uid: 'u2', st: null }); cae = false;
  await T.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await T.waitForTimeout(800); ok(nube.u2.onb && nombres(nube.u2) === 'Buena', '5) un teléfono nuevo sin terminar la bienvenida borró la nube'); }

// 5a) Dos equipos guardan en el mismo instante (los dos leyeron la misma versión): la nube termina con lo de ambos
{ nube.u5 = { ...BASE, uid: 'u5', _t: 5 }; const X = await equipo({ uid: 'u5' }), Y = await equipo({ uid: 'u5' }); await X.waitForTimeout(800); choques = 0; demora = 700; await Promise.all([comida(X, 'DeX'), comida(Y, 'DeY')]); await X.waitForTimeout(6500); demora = 0;
  ok(choques > 0 && nombres(nube.u5) === 'DeX,DeY', '5a) guardado simultáneo: ' + choques + ' choques, nube ' + nombres(nube.u5)); }

// 5b) Equipo atrasado con agua de Salud: no pisa la de la nube. Cambiar de cuenta con una bajada en curso no mezcla. Salir sin nube avisa.
{ nube.u3 = { ...BASE, uid: 'u3', _t: Date.now() - 5e3, water: { [hoy[0]]: 1750 }, waterT: { [hoy[0]]: Date.now() - 5e3 } }; demora = 900; const p = await equipo({ plat: 'ios', uid: 'u3', st: { ...BASE, _t: 1 }, init: `H.d.dietaryWater=[{value:.5,sourceId:'com.otra'}]` }); await p.waitForTimeout(3500); demora = 0;
  ok((await E(p)).water[hoy[0]] === 1750 && nube.u3.water[hoy[0]] === 1750, '5b) el agua de Salud pisó la de la nube: ' + (await E(p)).water[hoy[0]] + '/' + nube.u3.water[hoy[0]]);
  await comida(p, 'Pend'); cae = true; await toca(p, { act: 'logout' }); await p.waitForTimeout(1200); ok(await p.evaluate(() => !!localStorage.getItem('mt-auth')), '5b) sale sin avisar que faltó subir'); cae = false; await toca(p, { act: 'logout' }); await p.waitForTimeout(1200); ok(!(await p.evaluate(() => localStorage.getItem('mt-auth'))) && nombres(nube.u3) === 'Pend', '5b) al salir no se subió lo pendiente: ' + nombres(nube.u3)); }

// 5c) Volver a la app sin nube: el agua de Salud espera y no pisa lo que otro equipo subió
{ nube.u4 = { ...BASE, uid: 'u4', _t: Date.now() - 9e3 }; const p = await equipo({ plat: 'ios', uid: 'u4', st: { ...BASE, _t: 1 } }); await p.waitForTimeout(900); cae = true; nube.u4.water = { [hoy[0]]: 1750 }; nube.u4.waterT = { [hoy[0]]: Date.now() }; nube.u4._t = Date.now();
  await p.evaluate(() => { H.d.dietaryWater = [{ value: .5, sourceId: 'com.otra' }]; H.L.resume.forEach(f => f()); }); await p.waitForTimeout(1500); cae = false; await p.evaluate(() => H.L.resume.forEach(f => f())); await p.waitForTimeout(2500);
  ok((await E(p)).water[hoy[0]] >= 1750 && nube.u4.water[hoy[0]] >= 1750, '5c) al volver sin red se perdió agua: ' + JSON.stringify([(await E(p)).water, nube.u4.water])); }

// 6) Dos pestañas: no se pisan
{ const ctx = await b.newContext({ locale: 'es-CO', timezoneId: 'America/Bogota' }); await ctx.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ path: new URL('../www/index.html', import.meta.url).pathname, contentType: 'text/html; charset=utf-8' }) : r.fulfill({ status: 404, body: '' }));
  const ini = async () => { const p = await ctx.newPage(); await p.addInitScript(STUB, ''); await p.addInitScript(s => { if (!localStorage.getItem('mt-state')) localStorage.setItem('mt-state', JSON.stringify({ ...s, _t: Date.now() })); }, BASE); await p.goto('http://localhost/'); await p.waitForTimeout(600); return p; };
  const x = await ini(), y = await ini(); await comida(x, 'A'); await x.waitForTimeout(300); await comida(y, 'B'); await y.waitForTimeout(300); ok(nombres(await E(y)) === 'A,B', '6) dos pestañas se pisan: ' + nombres(await E(y))); }

// 7) Un error ajeno no quita la app; Enter abre las tarjetas; Atrás en la bienvenida no cierra la app
{ const p = await equipo(); await p.evaluate(() => { setTimeout(() => { throw new Error('extension'); }, 0); }); await p.waitForTimeout(100); ok(!/no pudo iniciar/.test(await p.evaluate(() => document.body.innerText)), '7) un error ajeno reemplaza la app'); p.errs = [];
  await p.evaluate(() => document.querySelector('div[role=button][data-m]')?.focus()); await p.keyboard.press('Enter'); await p.waitForTimeout(150); ok(await p.$('.sheet'), '7) Enter no abre la tarjeta con foco');
  const q = await equipo({ plat: 'android', st: null }); await q.evaluate(() => [...document.querySelectorAll('button')].find(x => /Comenzar/.test(x.textContent)).click()); await q.waitForTimeout(400); await q.evaluate(() => H.L.backButton.forEach(f => f())); ok(!(await q.evaluate(() => H.salio)), '7) Atrás en la bienvenida cierra la app'); }

await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Auditoría por sistemas: coma decimal, sueño, agua, peso, nube, pestañas, errores ajenos y teclado.');
