// Candados de la auditoría del 15-dic-2026: pasos en iPhone y fallos de registro. Salud, nube y reloj simulados.
// Uso: node tests/auditoria-15dic.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const STUB = () => {
  const H = window.H = { steps: 1000, perm: ['steps', 'calories'], aggErr: false, raw: [], net: 'ok', cloud: null, patch: 0, L: {} };
  const r = v => new Promise(s => setTimeout(() => s(v), 20));
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: H.perm = ['steps', 'calories'] }), checkAuthorization: () => r({ readAuthorized: H.perm }), saveSample: () => r({}),
    readSamples: o => r({ samples: o.dataType === 'steps' ? H.raw : [] }), queryWorkouts: () => r({ workouts: [] }),
    queryAggregated: o => H.aggErr ? Promise.reject(new Error('Protected health data is inaccessible')) : r({ samples: o.dataType === 'steps' && H.steps != null ? [{ value: H.steps }] : [] }) };
  const lis = (e, f) => { (H.L[e] = H.L[e] || []).push(f); return Promise.resolve({ remove() {} }); };
  const pl = { Health, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: () => Promise.resolve({}), update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
  window.fetch = (u, o) => { if (!/firestore/.test(u)) return Promise.reject(new Error('off')); if (H.net === 'hang') return new Promise(() => {});
    if (o && o.method === 'PATCH') { H.patch++; H.cloud = JSON.parse(JSON.parse(o.body).fields.state.stringValue); return Promise.resolve(new Response('{}')); }
    return Promise.resolve(H.cloud ? new Response(JSON.stringify({ fields: { state: { stringValue: JSON.stringify(H.cloud) } } })) : new Response('{}', { status: 404 })); };
};
const paginas = [];
async function nueva({ auth = false, st = {}, steps = 1000, perm } = {}) {
  const cx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota' }), p = await cx.newPage();
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); paginas.push(p);
  await p.clock.install({ time: new Date('2026-12-15T10:00:00-05:00') }); await p.addInitScript(STUB);
  await p.addInitScript(a => { H.steps = a.steps; if (a.perm) H.perm = a.perm; if (localStorage.getItem('mt-ini')) return; localStorage.setItem('mt-ini', 1); localStorage.setItem('mt-hk', '1');
    if (a.auth) localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.c', uid: 'u', tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e8 }));
    localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), uid: a.auth ? 'u' : undefined, onb: true, lang: 'es', units: 'met', name: 'M', legal: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], hc: { on: true }, tr: { stage: 'none' }, ...a.st })); }, { auth, st, steps, perm });
  await p.goto(APP); await p.clock.runFor(2500); return p;
}
const pasos = p => p.evaluate(() => { const t = [...document.querySelectorAll('.tm')].find(x => x.textContent === 'pasos'); return t ? +t.previousElementSibling.textContent.replace(/\D/g, '') : null; });
const set = (p, o) => p.evaluate(o => Object.assign(H, o), o);
const vuelve = async (p, ms) => { await p.evaluate(() => H.L.resume.forEach(f => f())); await p.clock.runFor(ms); };
const estado = p => p.evaluate(() => JSON.parse(localStorage.getItem('mt-state')));
const texto = p => p.evaluate(() => document.body.innerText);

// Pasos 1: con la app abierta se actualizan en un minuto, sin escribir en la nube cada minuto
let p = await nueva({ auth: true }); ok(await pasos(p) === 1000, 'P1 no muestra los pasos al abrir: ' + await pasos(p));
await p.clock.runFor(20e3); const n0 = await p.evaluate(() => H.patch);
await set(p, { steps: 2500 }); await p.clock.runFor(65e3); ok(await pasos(p) === 2500, 'P1 con la app abierta los pasos no se actualizan en un minuto: ' + await pasos(p));
for (let i = 1; i <= 5; i++) { await set(p, { steps: 2500 + i * 100 }); await p.clock.runFor(60e3); }
ok(await pasos(p) === 3000 && await p.evaluate(() => H.patch) - n0 <= 1, 'P1 la lectura de cada minuto falla o escribe en la nube: ' + await pasos(p) + ', ' + (await p.evaluate(() => H.patch) - n0));
// Pasos 2: volver a la app con la nube colgada
await set(p, { net: 'hang', steps: 5000 }); await vuelve(p, 6000); ok(await pasos(p) === 5000, 'P2 con la nube colgada los pasos quedan viejos al volver: ' + await pasos(p));
// Pasos 3: iOS solo manda appStateChange
await set(p, { steps: 5200 }); await p.evaluate(() => H.L.appStateChange.forEach(f => f({ isActive: true }))); await p.clock.runFor(4000); ok(await pasos(p) === 5200, 'P3 sin refresco al reactivarse la app: ' + await pasos(p));
// Pasos 4: otro equipo desconecta Salud → este iPhone sigue
p = await nueva({ auth: true }); await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('mt-state')); c._t = Date.now() + 5000; c.hc = { on: false }; H.cloud = c; H.steps = 6000; });
await p.clock.runFor(20e3); await vuelve(p, 3000); for (let i = 0; i < 10 && await pasos(p) !== 6000; i++) { await new Promise(r => setTimeout(r, 100)); await p.clock.runFor(500); } ok(await pasos(p) === 6000, 'P4 otro equipo apaga los pasos de este iPhone: ' + await pasos(p));
// Pasos 5: error de HealthKit → se recupera solo al minuto, y no suma iPhone + Watch
p = await nueva(); await set(p, { aggErr: true, steps: 4000, raw: [{ value: 3000 }, { value: 3200 }] }); await vuelve(p, 2000); ok(await pasos(p) === 1000, 'P5 suma iPhone + Watch si falla la lectura: ' + await pasos(p));
await set(p, { aggErr: false }); await p.clock.runFor(65e3); ok(await pasos(p) === 4000, 'P5 tras un error de Salud no se recupera: ' + await pasos(p));
// Pasos 6: permiso retirado durante el día / nunca pedido
await set(p, { steps: null }); await p.clock.runFor(65e3); ok(/revisa el permiso de Pasos/.test(await texto(p)), 'P6 permiso retirado: no avisa');
p = await nueva({ steps: null, perm: ['calories'] }); ok(await p.$('[data-act=hcpasos]'), 'P6 sin permiso de pasos no hay botón en iPhone');
await set(p, { steps: 777 }); await p.evaluate(() => document.querySelector('[data-act=hcpasos]').click()); await p.clock.runFor(2000); ok(await pasos(p) === 777, 'P6 «Permitir pasos» no trae los pasos');
// Pasos 7: el refresco no borra lo que se escribe en el chat
await p.evaluate(() => document.querySelector('.mokib').click()); await p.clock.runFor(500); const q = await p.$('#q');
if (q && await q.isEnabled()) { await q.click(); await q.fill('hola moki'); await set(p, { steps: 900 }); await p.clock.runFor(605e3); ok(await p.inputValue('#q') === 'hola moki', 'P7 el refresco borra lo escrito en el chat'); }

// Registro 1: medianoche con la app abierta
p = await nueva({ st: { water: { '2026-12-15': 500 }, hc: null } }); ok(/0,5 \/ [\d,]+ L/.test(await texto(p)), 'R1 no muestra el agua de hoy');
await p.clock.setSystemTime(new Date('2026-12-16T00:00:30-05:00')); await p.clock.runFor(20e3); ok(/\b0 \/ [\d,]+ L/.test(await texto(p)), 'R1 pasada la medianoche sigue mostrando el día anterior');
// Registro 2: no se borra el único peso ni se aceptan fechas futuras o valores negativos
p = await nueva({ st: { sleep: [{ d: '2026-12-14', bed: '02:00', wake: '06:00', min: 240, h: [] }] } });
await p.evaluate(() => { const x = document.createElement('button'); x.dataset.del = 'weights'; x.dataset.i = '0'; document.querySelector('#app,body').appendChild(x); x.click(); }); ok((await estado(p)).weights.length === 1, 'R2 deja borrar el único peso');
const abre = async m => { await p.evaluate(m => { const x = document.createElement('button'); x.dataset.m = m; document.body.appendChild(x); x.click(); }, m); await p.clock.runFor(300); };
await abre('weight'); await p.fill('#f-d', '2027-03-01'); await p.evaluate(() => document.querySelector('[data-act=weight]').click()); ok((await estado(p)).weights.length === 1, 'R2 acepta un peso con fecha futura');
await p.fill('#f-d', '2026-12-15'); await p.evaluate(() => document.querySelector('[data-act=weight]').click()); ok((await estado(p)).weights.length === 2, 'R2 no deja guardar el peso tras corregir la fecha');
await abre('meal'); await p.evaluate(() => { document.querySelector('details.man').open = true; }); await p.fill('#f-n', 'x'); await p.fill('#f-k', '300'); await p.fill('#f-p', '-20'); await p.evaluate(() => document.querySelector('[data-act=meal]').click());
ok(((await estado(p)).meals.slice(-1)[0] || {}).p === 0, 'R2 guarda proteína negativa');
// Registro 2b: «Deshacer» quita solo lo recién agregado aunque después se registre otra cosa
await abre('meal'); await p.evaluate(() => { const i = document.querySelector('#qm,#f-n'); i.value = '2 huevos'; document.querySelector('#f-k').value = ''; document.querySelector('[data-act=meal]').click(); }); await p.clock.runFor(300);
const n1 = (await estado(p)).meals.length; await abre('meal'); await p.evaluate(() => { document.querySelector('#f-n').value = 'manual'; document.querySelector('#f-k').value = '111'; document.querySelector('[data-act=meal]').click(); }); await p.clock.runFor(200);
if (await p.$('[data-act=undo]')) { await p.evaluate(() => document.querySelector('[data-act=undo]').click()); const M = (await estado(p)).meals.map(x => x.n); ok(M.includes('manual') && M.length === n1 && !M.includes('2 huevos'), 'R2b Deshacer borró otra comida: ' + M); } else ok(false, 'R2b no aparece Deshacer');
// Registro 3: cambiar la fecha del sueño a una noche que ya existe la carga, no la pisa
await abre('sleep'); await p.fill('#s-d', '2026-12-14'); await p.clock.runFor(200); ok(await p.inputValue('#s-bed') === '02:00' && await p.inputValue('#s-d') === '2026-12-14', 'R3 el sueño de otra fecha no se carga');
await p.evaluate(() => document.querySelector('[data-act=sleepsave]').click()); ok((await estado(p)).sleep.find(x => x.d === '2026-12-14').min === 240, 'R3 se sobrescribió la noche guardada');
// Registro 4: datos dañados no tumban la app ni se llevan el resto
p = await nueva({ st: { meals: 'x', sym: [{ d: '2026-12-15' }, null], bowel: [{ d: '2026-12-15' }], meas: [null], fastLog: [null], supp: ['x'], water: 'x', fast: { h: 'x' }, fastPlan: { h: 'x' } } });
for (const t of ['inicio', 'plan', 'tratamiento', 'ayuno', 'menu', 'progreso', 'perfil']) { await p.evaluate(t => { const x = document.createElement('button'); x.dataset.tab = t; document.body.appendChild(x); x.click(); }, t); await p.clock.runFor(200); }
ok(!p.errs.length && (await estado(p)).weights.length === 1, 'R4 datos dañados: ' + p.errs.join(' | '));
// Menú: las alergias del perfil mandan aunque se cambien los filtros, y sin postre apto no se ofrece ninguno
const REC = JSON.parse(readFileSync(new URL('../www/recetas.json', import.meta.url), 'utf8')), html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const cut = (a, z) => { const i = html.indexOf(a); return html.slice(i, html.indexOf(z, i)); };
const deja = diet => { const f = new Function('S', cut('function nrm(t)', '\n') + cut('var DNO=', 'function mHash') + ';return mOk')({ diet }); return REC.r.filter(x => f(x, { b: 'any', d: 'all', e: 0 }, '')); };
const lleva = (L, re) => L.filter(x => x.in.some(i => re.test(i[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()))).map(x => x.n);
ok(deja([]).length === REC.r.length, 'M1 sin restricciones se ocultan recetas');
for (const [d, re] of [['sea', /camaron|langost|marisco/], ['nuts', /\bmani\b|almendra|nueces|cacahuate/], ['pork', /cerdo|tocin|chorizo/]]) { const L = deja([d]); ok(L.length > 100 && !lleva(L, re).length, 'M1 la restricción ' + d + ' deja pasar: ' + lleva(L, re)); }
ok(deja(['vegan']).length > 0 && deja(['vegan']).every(x => x.et.includes('vegano')), 'M1 vegana deja pasar recetas no veganas');
ok(deja(['gluten', 'lact']).every(x => x.et.includes('sin gluten') && (x.et.includes('sin lácteos') || x.et.includes('vegano'))), 'M1 gluten + lactosa no se combinan');
for (const diet of [['vegan'], ['gluten', 'lact'], ['nuts'], ['sea']]) { p = await nueva({ st: { diet, menuPref: { b: 'any', d: 'all', e: 0 } } }); await p.evaluate(j => { window.fetch = () => Promise.resolve(new Response(j)); const x = document.createElement('button'); x.dataset.tab = 'menu'; document.body.appendChild(x); x.click(); }, JSON.stringify(REC)); await p.clock.runFor(500); await new Promise(r => setTimeout(r, 300)); ok(await p.$('.mcard'), 'M2 el menú no abre con ' + diet); }
for (const x of paginas) ok(!x.errs.length, 'errores de página: ' + x.errs.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Auditoría 15-dic: pasos en iPhone, medianoche, fechas, negativos, sueño y datos dañados.');
