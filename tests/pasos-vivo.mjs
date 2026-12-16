// Prueba: «Pasos en vivo» suma el sensor sobre los pasos de Salud sin contar doble, sin nube y sin pedir permiso al abrir.
// Uso: node tests/pasos-vivo.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const APP = 'http://localhost/'; // no file://: ahí Chromium a veces pierde localStorage al recargar
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const servir = p => p.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const STUB = a => {
  const H = window.H = { steps: 1000, patch: 0, L: {}, V: {}, hay: true, niega: null, ini: 0, parar: 0, act: false, ...a };
  const r = v => new Promise(s => setTimeout(() => s(v), 20));
  const G = ['steps', 'calories'];
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: G }), checkAuthorization: () => r({ readAuthorized: G }), saveSample: () => r({}), readSamples: () => r({ samples: [] }), queryWorkouts: () => r({ workouts: [] }),
    queryAggregated: o => r({ samples: o.dataType === 'steps' && H.steps != null ? [{ value: H.steps }] : [] }) };
  const en = D => (e, f) => { (D[e] = D[e] || []).push(f); return Promise.resolve({ remove() {} }); };
  const MokiPasos = { addListener: en(H.V), disponible: () => r({ hay: H.hay }), parar: () => { H.parar++; H.act = false; return r({}); },
    iniciar: o => { H.ini++; H.pide = !!(o && o.pide); return H.niega ? new Promise((_, j) => setTimeout(() => j(Object.assign(new Error('x'), { code: H.niega })), 20)) : r({}).then(() => { H.act = true; }); } };
  H.paso = n => (H.V.paso || []).forEach(f => f({ pasos: n }));
  const pl = { Health, MokiPasos, App: { addListener: en(H.L), getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: () => Promise.resolve({}), update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }) } };
  if (!a.web) window.Capacitor = { isNativePlatform: () => true, getPlatform: () => a.plat || 'ios', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
  window.fetch = (u, o) => { if (!/firestore/.test(u)) return Promise.reject(new Error('off')); if (o && o.method === 'PATCH') H.patch++; return Promise.resolve(new Response('{}', { status: o && o.method === 'PATCH' ? 200 : 404 })); };
  if (localStorage.getItem('mt-ini')) return;
  localStorage.setItem('mt-ini', 1); localStorage.setItem('mt-hk', '1'); if (a.vivo) localStorage.setItem('mt-vivo', a.vivo);
  localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.c', uid: 'u', tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e8 }));
  localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), uid: 'u', onb: true, lang: a.lang || 'es', units: 'met', name: 'M', legal: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], hc: a.sinSalud ? null : { on: true }, tr: { stage: 'none' } }));
};
const paginas = [];
async function nueva(a = {}) {
  const cx = await b.newContext({ viewport: { width: a.ancho || 390, height: 844 }, timezoneId: 'America/Bogota' }), p = await cx.newPage();
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); paginas.push(p);
  await p.clock.install({ time: new Date('2026-12-15T10:00:00-05:00') }); await p.addInitScript(STUB, a);
  await servir(p); await p.goto(APP); await p.clock.runFor(2500); return p;
}
const num = p => p.evaluate(() => +document.querySelector('.vvn').textContent.replace(/\D/g, ''));
const H = (p, o) => p.evaluate(o => Object.assign(H, o) && { ini: H.ini, parar: H.parar, patch: H.patch, act: H.act, pide: H.pide }, o || {});
const paso = (p, n) => p.evaluate(n => H.paso(n), n);
const ev = (p, e) => p.evaluate(e => H.L[e].forEach(f => f({})), e);
const boton = p => p.$('[data-act=vivo]');
const toca = async p => { await p.evaluate(() => document.querySelector('[data-act=vivo]').click()); await p.clock.runFor(300); };
const guardado = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const es = async (p, n, m) => { const v = await num(p); ok(v === n, m + ': ' + v + ' (esperado ' + n + ')'); };

// 1: al abrir no se pide nada; el botón activa y los pasos suben al instante sin redibujar ni tocar la nube
let p = await nueva(); ok(await boton(p), '1 no aparece el botón'); ok((await H(p)).ini === 0, '1 pide permiso al abrir'); await es(p, 1000, '1 pasos de Salud');
await toca(p); ok(!(await boton(p)) && (await H(p)).act, '1 el botón no activa el sensor'); await p.clock.runFor(30e3);
const st0 = await guardado(p, 'mt-state'), hp0 = await guardado(p, 'mt-hcp'), n0 = (await H(p)).patch;
await p.evaluate(() => { document.querySelector('.vvn').marca = 1; });
const aro = () => p.evaluate(() => { const c = document.querySelector('.vvn').closest('.tile').querySelectorAll('circle')[1]; return 1 - c.getAttribute('stroke-dashoffset') / c.getAttribute('stroke-dasharray'); });
for (let i = 1; i <= 50; i++) await paso(p, i);
await es(p, 1050, '1 el sensor no sube el número'); ok(Math.abs(await aro() - 1050 / 8000) < .001, '1 el anillo no acompaña: ' + await aro());
ok(await p.evaluate(() => document.querySelector('.vvn').marca === 1), '1 hizo render() completo');
await p.clock.runFor(15e3); ok(await guardado(p, 'mt-state') === st0 && await guardado(p, 'mt-hcp') === hp0 && (await H(p)).patch === n0, '1 escribió en mt-state, mt-hcp o la nube');
// 2: Salud trae los mismos pasos después → no se suman dos veces
await H(p, { steps: 1040 }); await p.clock.runFor(61e3); await es(p, 1050, '2 baja o cuenta doble con Salud atrasada');
await H(p, { steps: 1050 }); await p.clock.runFor(61e3); await es(p, 1050, '2 doble conteo'); await paso(p, 60); await es(p, 1060, '2 sigue sumando');
// 3: Salud trae más (reloj) → rebase y solo se suma desde ahí
await H(p, { steps: 3000 }); await p.clock.runFor(61e3); await es(p, 3000, '3 rebase'); await paso(p, 65); await es(p, 3005, '3 delta tras el rebase');
// 4: pausa y vuelta: para, no baja, y el sensor que reinicia en 0 no resta ni repite
await ev(p, 'pause'); await p.clock.runFor(100); ok(!(await H(p)).act, '4 no para al pausar'); await paso(p, 500); await es(p, 3005, '4 suma en pausa');
await ev(p, 'resume'); await p.clock.runFor(5000); ok((await H(p)).act, '4 no arranca al volver'); await es(p, 3005, '4 baja al volver'); await paso(p, 5); await es(p, 3010, '4 suma al volver');
// 4b: la sincronización completa no lleva pasos del sensor a la cuenta, y al reabrir la app el número no baja
await p.clock.runFor(11 * 6e4); ok(JSON.parse(await guardado(p, 'mt-state')).hc.day.steps === 3000 && JSON.parse(await guardado(p, 'mt-hcp')).steps === 3000, '4b los pasos del sensor llegaron a la cuenta');
await ev(p, 'pause'); await p.clock.runFor(100); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('mt-hcp')); sessionStorage.setItem('s', s.steps); }); await p.addInitScript(() => { const s = sessionStorage.getItem('s'); if (s) H.steps = +s; }); await p.reload(); await H(p, { steps: 3000 }); await p.clock.runFor(2500); await es(p, 3010, '4b al reabrir baja el número'); ok((await H(p)).act && !(await boton(p)) && !(await H(p)).pide, '4b al reabrir no arranca solo o puede abrir la ventana de permiso'); await p.evaluate(() => sessionStorage.removeItem('s'));
// 4c: Salud corrige el día hacia abajo → manda Salud
{ const q = await nueva({}); await toca(q); ok((await H(q)).pide, '4c el botón no pide el permiso'); await H(q, { steps: 16000 }); await q.clock.runFor(61e3); await es(q, 16000, '4c sube'); await H(q, { steps: 8000 }); await q.evaluate(() => document.querySelector('[data-act=hcsync]').click()); await q.clock.runFor(2000); await es(q, 8000, '4c Salud corrigió y el número quedó arriba'); }
// 5: medianoche con la app abierta
await paso(p, 20); await es(p, 3030, '5 antes de medianoche'); await H(p, { steps: null }); await p.clock.setSystemTime(new Date('2026-12-16T00:00:05-05:00'));
await paso(p, 21); await es(p, 0, '5 medianoche no reinicia'); await paso(p, 33); await es(p, 12, '5 primeros pasos del día'); await p.clock.runFor(20e3); await es(p, 12, '5 tras redibujar');
await H(p, { steps: 12 }); await p.clock.runFor(61e3); await es(p, 12, '5 doble conteo en el día nuevo');
// 5b: medianoche en pausa
await ev(p, 'pause'); await p.clock.setSystemTime(new Date('2026-12-17T07:00:00-05:00')); await H(p, { steps: 40 }); await ev(p, 'resume'); await p.clock.runFor(6000); await es(p, 40, '5b arrastra pasos de ayer'); await paso(p, 3); await es(p, 43, '5b suma en el día nuevo');
// 6: permiso negado → mensaje claro, sigue como hoy y no insiste
p = await nueva({ niega: 'PERMISO', ancho: 320 }); await toca(p); ok(/Sin permiso de movimiento/.test(await p.evaluate(() => document.body.innerText)), '6 sin mensaje'); ok(await guardado(p, 'mt-vivo') === null && await boton(p), '6 quedó activado sin permiso');
ok(await p.evaluate(() => { const t = document.querySelector('.vvn').closest('.tile'); return t.scrollWidth <= t.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), '6 la tarjeta se desborda en 320 px');
if (process.env.CAPTURA) await (await p.$('.tile:has(.vvn)')).screenshot({ path: process.env.CAPTURA });
await H(p, { steps: 1200 }); await p.clock.runFor(125e3); await es(p, 1200, '6 Salud deja de actualizar'); ok((await H(p)).ini === 1, '6 insiste en pedir permiso');
await H(p, { niega: null }); await toca(p); await paso(p, 4); await es(p, 1204, '6 tras dar el permiso no arranca');
// 6b: la ventana de permiso de Android pausa la app: al cerrarse queda andando una sola vez
p = await nueva({ plat: 'android' }); await p.evaluate(() => { document.querySelector('[data-act=vivo]').click(); H.L.pause.forEach(f => f()); }); await p.clock.runFor(200); await ev(p, 'resume'); await p.clock.runFor(5000); ok((await H(p)).act, '6b no arranca tras la ventana de permiso'); await paso(p, 7); await es(p, 1007, '6b suma');
// 7: desconectar Salud para el sensor y olvida la marca
await p.evaluate(() => { const x = document.createElement('button'); x.dataset.act = 'hcoff'; document.body.appendChild(x); x.click(); }); await p.clock.runFor(300); ok(!(await H(p)).act && await guardado(p, 'mt-vivo') === null, '7 sigue leyendo tras desconectar Salud');
// 8: sin sensor, sin Salud o en la web no aparece nada
for (const a of [{ hay: false }, { sinSalud: true }, { web: true }]) { p = await nueva(a); ok(!(await boton(p)) && (await H(p)).ini === 0, '8 aparece con ' + JSON.stringify(a)); }
// 9: idiomas
for (const [l, t] of [['en', 'Live steps'], ['pt', 'Passos ao vivo']]) { p = await nueva({ lang: l }); const x = await boton(p); ok(x && await x.textContent() === t, '9 sin traducir en ' + l); }
for (const x of paginas) ok(!x.errs.length, 'errores de página: ' + x.errs.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Pasos en vivo: sin doble conteo, rebase, medianoche, permiso negado, pausa/vuelta y sin escribir en la nube.');
