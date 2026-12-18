// Prueba: los pasos que manda la app del reloj (Wear OS) se ven en el teléfono sin sumarse a los de Salud, sin tocar el plan ni la nube, y se borran con los demás datos.
// Uso: node tests/pasos-reloj.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const APP = 'http://localhost/';
const leer = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), HTML = leer('www/index.html');
const servir = p => p.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const HOY = '2026-12-15', TS = Date.parse(HOY + 'T09:59:00-05:00');
const STUB = a => {
  const H = window.H = { steps: 7724, G: ['steps', 'calories'], patch: [], L: {}, V: {}, W: {}, upd: [], pide: 0, borra: 0, reloj: {}, ...a };
  const r = v => new Promise(s => setTimeout(() => s(v), 20));
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: H.G }), checkAuthorization: () => r({ readAuthorized: H.G }), saveSample: () => r({}), readSamples: () => r({ samples: [] }), queryWorkouts: () => r({ workouts: [] }),
    queryAggregated: o => r({ samples: o.dataType === 'steps' && H.steps != null && H.G.includes('steps') ? [{ value: H.steps }] : [] }) };
  const en = D => (e, f) => { (D[e] = D[e] || []).push(f); return Promise.resolve({ remove() {} }); };
  const MokiPasos = { addListener: en(H.V), disponible: () => r({ hay: true }), parar: () => r({}), iniciar: () => r({}) };
  const MokiWidgets = { addListener: en(H.W), update: o => { H.upd.push(JSON.parse(o.data)); return Promise.resolve(); }, takeWater: () => Promise.resolve({ items: '[]' }) };
  if (!a.viejo) MokiWidgets.pasosReloj = o => { if (o.borrar) { H.borra++; H.no = !!o.no; sessionStorage.setItem('no', o.no ? 1 : 0); H.reloj = {}; sessionStorage.setItem('borra', 1); } if (o.pedir) H.pide++; return r(H.reloj); };
  const pl = { Health, MokiPasos, App: { addListener: en(H.L), getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets };
  if (!a.web) window.Capacitor = { isNativePlatform: () => true, getPlatform: () => a.plat || 'android', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
  window.fetch = (u, o) => { if (!/firestore/.test(u)) return Promise.reject(new Error('off')); if (o && o.method === 'PATCH') H.patch.push(String(o.body)); return Promise.resolve(new Response('{}', { status: o && o.method === 'PATCH' ? 200 : 404 })); };
  if (localStorage.getItem('mt-ini') || sessionStorage.getItem('borra')) return;
  localStorage.setItem('mt-ini', 1); localStorage.setItem('mt-hk', '1'); if (a.ls) for (const k in a.ls) localStorage.setItem(k, a.ls[k]);
  if (!a.sinCuenta) localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.c', uid: 'u', tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e8 }));
  localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), uid: a.sinCuenta ? '' : 'u', onb: true, lang: a.lang || 'es', units: 'met', name: 'M', legal: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], hc: a.sinSalud ? null : { on: true }, tr: { stage: 'none' } }));
};
const paginas = [];
async function nueva(a = {}) {
  const cx = await b.newContext({ viewport: { width: a.ancho || 390, height: 844 }, timezoneId: 'America/Bogota' }), p = await cx.newPage();
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); paginas.push(p);
  await p.clock.install({ time: new Date(HOY + 'T10:00:00-05:00') }); await p.addInitScript(STUB, a);
  await servir(p); await p.goto(APP); await p.clock.runFor(2500); return p;
}
const num = p => p.evaluate(() => +document.querySelector('.vvn').textContent.replace(/\D/g, ''));
const tarj = p => p.evaluate(() => document.querySelector('.vvn').closest('.tile').innerText);
const H = (p, o) => p.evaluate(o => { Object.assign(H, o); return { pide: H.pide, borra: H.borra, upd: H.upd, patch: H.patch }; }, o || {});
const reloj = async (p, n, ts = TS, d = HOY) => { await p.evaluate(x => (H.W.pasos || []).forEach(f => f(x)), { d, n, ts }); await p.clock.runFor(50); };
const ev = (p, e) => p.evaluate(e => H.L[e].forEach(f => f({})), e);
const toca = async (p, a) => { await p.evaluate(a => { let x = document.querySelector('[data-act=' + a + ']'); if (!x) { x = document.createElement('button'); x.dataset.act = a; document.body.appendChild(x); } x.click(); }, a); await p.clock.runFor(1500); };
const ls = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const es = async (p, n, m) => { const v = await num(p); ok(v === n, m + ': ' + v + ' (esperado ' + n + ')'); };

// 1: caso real. Salud 7.724 y reloj 7.856 → 7.856, sin tocar mt-state, la nube, los pasos de Salud ni el plan
let p = await nueva(); await es(p, 7724, '1 pasos de Salud'); await p.clock.runFor(20e3);
const st0 = await ls(p, 'mt-state'), hp0 = await ls(p, 'mt-hcp'), n0 = (await H(p)).patch.length, u0 = (await H(p)).upd.length;
await reloj(p, 7856); await es(p, 7856, '1 no muestra los del reloj');
ok(/Reloj · hace 1 min/.test(await tarj(p)), '1 sin la hora del reloj: ' + await tarj(p));
await p.clock.runFor(5 * 6e4); await es(p, 7856, '1 no se mantiene'); let h = await H(p);
ok(await ls(p, 'mt-state') === st0 && await ls(p, 'mt-hcp') === hp0 && !/7856|mt-pr/.test(h.patch.slice(n0).join('')), '1 escribió en mt-state, mt-hcp o la nube');
ok(h.upd.length === u0, '1 le reenvió datos al reloj al recibir pasos (bucle): ' + (h.upd.length - u0));
// 1b: la sincronización completa tampoco los sube; el plan queda igual; el reloj recibe lo que muestra el teléfono
const kcal0 = h.upd.at(-1).kcalGoal; await toca(p, 'hcsync'); await p.clock.runFor(20e3); h = await H(p);
ok(JSON.parse(await ls(p, 'mt-state')).hc.day.steps === 7724 && !/7856/.test(await ls(p, 'mt-state') + h.patch.join('')), '1b los pasos del reloj llegaron a la cuenta');
ok(h.upd.at(-1).steps === 7856 && h.upd.at(-1).t.pasos === 'pasos', '1b /mokifit sin los pasos: ' + JSON.stringify(h.upd.at(-1))); ok(h.upd.at(-1).kcalGoal === kcal0 && kcal0 > 1000, '1b cambió el plan');
const u1 = h.upd.length; await p.clock.runFor(5 * 6e4); ok((await H(p)).upd.length === u1, '1b reenvía cada minuto sin cambios');
// 2: ts viejo o igual no pisa; datos inválidos se ignoran; uno nuevo sí
await reloj(p, 9000, TS - 1); await reloj(p, 9001, TS); await es(p, 7856, '2 un dato viejo pisó al nuevo');
for (const [n, d] of [[-5, HOY], [200001, HOY], [9002, '15/12/2026'], ['x', HOY]]) await reloj(p, n, TS + 10, d); await es(p, 7856, '2 aceptó un dato inválido');
await reloj(p, 7900, TS + 60e3); await es(p, 7900, '2 no aceptó el nuevo');
// 3: Salud mayor → gana Salud, nunca la suma; y el reloj se entera
await H(p, { steps: 8100 }); await p.clock.runFor(62e3); await es(p, 8100, '3 no gana Salud'); ok(/Leído (justo ahora|hace 1 min)/.test(await tarj(p)), '3 sin la hora de la lectura: ' + await tarj(p)); ok((await H(p)).upd.at(-1).steps === 8100, '3 el reloj no recibe el número nuevo de Salud');
// 4: se pide al abrir, cada minuto, al volver y con ↻
h = (await H(p)).pide; ok(h >= 2, '4 no pide al abrir y cada minuto'); await ev(p, 'resume'); ok((await H(p)).pide === h + 1, '4 no pide al volver'); await toca(p, 'hcsync'); ok((await H(p)).pide === h + 2, '4 no pide con ↻');
// 5: pasos en vivo: el reloj rebasa la base, no se suma encima
p = await nueva(); await toca(p, 'vivo'); const paso = n => p.evaluate(n => H.V.paso.forEach(f => f({ pasos: n })), n);
await paso(50); await es(p, 7774, '5 en vivo'); await reloj(p, 7856); await es(p, 7856, '5 doble conteo'); await paso(60); await es(p, 7866, '5 no sigue desde el reloj');
await reloj(p, 7866, TS + 1); await es(p, 7866, '5 contó dos veces los mismos pasos'); await reloj(p, 7860, TS + 2); ok(await num(p) <= 7866, '5 sube con un dato menor');
// 6: lo último guardado se ve al abrir; lo de ayer no cuenta; tras medianoche tampoco
p = await nueva({ reloj: { d: HOY, n: 7856, ts: TS } }); await es(p, 7856, '6 no recoge el último dato al abrir');
await H(p, { steps: null }); await p.clock.setSystemTime(new Date('2026-12-16T00:00:10-05:00')); await p.clock.runFor(62e3); await toca(p, 'hcsync'); await es(p, 0, '6 arrastra los pasos tras medianoche');
p = await nueva({ reloj: { d: '2026-12-14', n: 12000, ts: TS } }); await es(p, 7724, '6 cuenta los de ayer');
// 7: sin permiso de pasos, o sin conectar Salud, se ven los del reloj y se dice de dónde salen
for (const [a, n] of [[{ G: ['calories'], steps: null }, 'sin permiso'], [{ sinSalud: true }, 'sin Salud'], [{ sinSalud: true, ancho: 320 }, '320 px']]) {
  p = await nueva(a); await es(p, 0, '7 ' + n); await reloj(p, 7856); await es(p, 7856, '7 no se ven ' + n); const t = await tarj(p); ok(/Reloj/.test(t) && !/Permitir pasos/.test(t), '7 letrero ' + n + ': ' + t);
  ok(await p.evaluate(() => { const t = document.querySelector('.vvn').closest('.tile'); return t.scrollWidth <= t.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), '7 se desborda ' + n);
  if (process.env.CAPTURA) await (await p.$('.tile:has(.vvn)')).screenshot({ path: process.env.CAPTURA + n.replace(/\W/g, '') + '.png' });
}
for (const [l, t] of [['en', 'Watch · 1 min ago'], ['pt', 'Relógio · há 1 min']]) { p = await nueva({ sinSalud: true, lang: l }); await reloj(p, 10); ok((await tarj(p)).includes(t), '7 sin traducir en ' + l); }
// 8: desconectar Salud los borra, aquí y en Android; si en el reloj siguen activos, el próximo dato entra (es otro permiso)
p = await nueva({ reloj: { d: HOY, n: 7856, ts: TS } }); await toca(p, 'hcoff'); h = await H(p); ok(await ls(p, 'mt-pr') === '{}' && h.borra === 1, '8 desconectar no los borra'); await es(p, 0, '8 siguen a la vista'); await reloj(p, 8000, TS + 1); await es(p, 8000, '8 el reloj sigue activo y no se ve su dato nuevo'); ok(/Reloj/.test(await tarj(p)), '8 sin letrero');
// 8b: borrar los datos del teléfono también, y no se vuelven a leer hasta tocar «Conectar»
p = await nueva({ sinCuenta: true, sinSalud: true }); await reloj(p, 7856); ok(/7856/.test(await ls(p, 'mt-pr')), '8b no se guardó'); await toca(p, 'delacc'); await p.waitForLoadState(); await p.clock.runFor(1500); await reloj(p, 9000, TS + 9); ok(await ls(p, 'mt-pr') === '{"no":1}' && await p.evaluate(() => sessionStorage.getItem('borra')) === '1', '8b borrar los datos no los borra');
// 8c: si entra otra cuenta, los pasos quedan guardados con su dueño
p = await nueva({ ls: { 'mt-pr': JSON.stringify({ date: HOY, steps: 7856, ts: TS }) } }); await es(p, 7856, '8c'); await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('mt-auth')); a.uid = 'otro'; localStorage.setItem('mt-auth', JSON.stringify(a)); }); await p.reload(); await p.clock.runFor(2500); await reloj(p, 9000, TS + 9); ok(await ls(p, 'mt-pr') === '{"no":1}' && (await H(p)).pide === 0 && /7856/.test(await ls(p, 'mt-pr@u') || ''), '8c la otra cuenta ve los pasos del dueño');
ok(await (async () => { const q = await nueva({ sinCuenta: true, sinSalud: true }); await reloj(q, 7856); await toca(q, 'delacc'); await q.waitForLoadState(); await q.clock.runFor(1500); return q.evaluate(() => sessionStorage.getItem('no')); })() === '1', '8d al borrar todo, Android seguiría guardando los pasos');
// 8e: al actualizar en un teléfono con dos cuentas, la que no es dueña de la Salud no ve los pasos del reloj; quien nunca conectó Salud en su propio teléfono sí
p = await nueva({ sinSalud: true, reloj: { d: HOY, n: 7856, ts: TS }, ls: { 'mt-hcno': '1', 'mt-state@duena': '{}' } }); await es(p, 0, '8e la otra cuenta ve los pasos de la dueña');
p = await nueva({ sinSalud: true, reloj: { d: HOY, n: 7856, ts: TS }, ls: { 'mt-hcno': '1' } }); await es(p, 7856, '8e se ocultaron a su propia dueña');
// 8f: el reloj estaba adelantado y se corrigió: el dato nuevo entra aunque su hora sea menor
p = await nueva({ steps: 0 }); await reloj(p, 100, TS + 6 * 36e5); await reloj(p, 150, TS + 2); await es(p, 150, '8f quedó congelado por la hora futura');
// 9: sin el método nativo (versión anterior), en iPhone y en la web no hay errores ni se pide
for (const a of [{ viejo: true }, { plat: 'ios' }, { web: true }]) { p = await nueva(a); await p.clock.runFor(62e3); ok((await H(p)).pide === 0, '9 pide con ' + JSON.stringify(a)); if (!a.web) await es(p, 7724, '9 ' + JSON.stringify(a)); }
// 10: lado Android: el manifiesto entrega /pasos y el dato no se borra como un vaso
ok(/DATA_CHANGED" \/>\s*<data [^>]*android:path="\/pasos"/.test(leer('android/app/src/main/AndroidManifest.xml')), '10 el manifiesto no recibe /pasos');
ok(leer('android/app/src/main/java/com/ricardo/mitracker/RelojPuente.java').includes('if ("/pasos".equals(it.getUri().getPath())) pasos(c, it); else vaso(c, it);'), '10 /pasos se trata como vaso');
for (const x of paginas) ok(!x.errs.length, 'errores de página: ' + x.errs.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Pasos del reloj: gana el mayor, sin doble conteo, sin nube ni bucles, y se borran al desconectar, eliminar o cambiar de cuenta.');
