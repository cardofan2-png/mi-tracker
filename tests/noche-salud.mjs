// Candados de la noche del 17-dic-2026: meta por cuenta con varios equipos, cambio de horario, agua de otras apps, sueño, plan sin déficit, medicamento e IMC.
// Uso: node tests/noche-salud.mjs   (requiere playwright con chromium; HTML=ruta prueba otra versión)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
const abre = s => s.replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const ACT = abre(readFileSync(process.env.HTML || new URL('../www/index.html', import.meta.url), 'utf8'));
let PUB = null; try { PUB = abre(execSync('git show 0b3e42e:www/index.html', { cwd: new URL('..', import.meta.url), maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }).toString()); } catch { console.warn('⚠ sin el historial de git: no se prueba contra la versión publicada'); }
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9' } /* ningún pedido sale a la nube real */, ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
const BASE = { onb: true, lang: 'es', units: 'met', name: 'Ana', legal: true, catLvl: 9, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'none' } };
// Health se comporta como el complemento: en Android corta por las muestras más viejas y los «días» agregados son tramos de 24 h
const STUB = plat => {
  const H = window.H = { ent: [], reqW: [], falla: 0, d: {}, req: [], L: {}, perm: ['steps', 'calories', 'weight', 'dietaryWater'] }, r = v => new Promise(s => setTimeout(() => s(v), 5)), T = x => +new Date(x);
  const en = o => (H.d[o.dataType] || []).filter(x => T(x.startDate) >= T(o.startDate) && T(x.startDate) < T(o.endDate)).sort((x, y) => T(x.startDate) - T(y.startDate));
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: H.perm }), checkAuthorization: () => r({ readAuthorized: H.perm }), saveSample: () => r({}),
    readSamples: async o => { H.req.push(o); const s = en(o).slice(0, o.limit || 100); if (H.lento && o.dataType === 'dietaryWater') await new Promise(x => { H.sigue = x; }); return { samples: o.ascending ? s : s.reverse() }; }, queryWorkouts: o => { H.reqW.push(o.startDate); return H.falla === 1 || H.falla === 2 && Date.now() - T(o.startDate) > 2 * 864e5 ? Promise.reject(new Error('sin respuesta')) : r({ workouts: H.ent.filter(x => T(x.startDate) >= T(o.startDate) && T(x.startDate) < T(o.endDate)) }); },
    queryAggregated: o => { H.req.push(o); const out = []; for (let t = T(o.startDate); t < T(o.endDate); t += 864e5) { const z = Math.min(t + 864e5, T(o.endDate)), v = en({ ...o, startDate: t, endDate: z }).reduce((a, x) => a + x.value, 0); if (v) out.push({ startDate: new Date(t).toISOString(), endDate: new Date(z).toISOString(), value: v }); } return r({ samples: out }); } };
  const lis = (e, f) => { (H.L[e] = H.L[e] || []).push(f); return Promise.resolve({ remove() {} }); };
  const pl = { Health, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: lis, update: () => r({}), pasosReloj: () => r({}), takeWater: () => { const i = H.cola; H.cola = []; return r({ items: JSON.stringify(i) }); } } }; H.cola = JSON.parse(sessionStorage.getItem('cola') || '[]'); sessionStorage.removeItem('cola');
  if (plat) window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
};
const nube = {}, ver = {}, ctl = { subidas: 0, cae: false, tarda: 0 }, cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
async function equipo({ plat = 'android', st = BASE, uid, html = ACT, ahora = '2026-12-16T15:00:00-05:00', tz = 'America/Bogota', con = true, d = {}, extra = {} } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-CO', timezoneId: tz });
  await ctx.route('**/*', async r => { const q = r.request(), u = new URL(q.url()), J = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(o) });
    if (u.href === 'http://localhost/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (/identitytoolkit/.test(u.host)) { await new Promise(x => setTimeout(x, 300)); return J(/signIn/.test(u.pathname) ? { email: 'a@b.c', localId: ctl.uid, idToken: 'x.e30.x', refreshToken: 'r', expiresIn: '3600' } : {}); } if (!/firestore/.test(u.host) || ctl.cae) return r.abort(); if (ctl.tarda) await new Promise(x => setTimeout(x, ctl.tarda)); const id = u.pathname.match(/users\/(\w+)/)[1];
    if (q.method() === 'DELETE') { if (ctl.cuelga) return; delete nube[id]; ctl.borrada = id; await new Promise(x => setTimeout(x, 2500)); return J({}); }
    if (q.method() === 'PATCH') { const c = u.searchParams.get('currentDocument.updateTime'); if (c && c !== 'v' + (ver[id] || 0)) return J({ error: { status: 'FAILED_PRECONDITION' } }, 400); ver[id] = (ver[id] || 0) + 1; ctl.subidas++; nube[id] = JSON.parse(JSON.parse(q.postData()).fields.state.stringValue); return J({ updateTime: 'v' + ver[id] }); }
    return nube[id] ? J({ updateTime: 'v' + (ver[id] || 0), fields: { state: { stringValue: JSON.stringify(nube[id]) } } }) : J({}, 404); });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => { if (!/stub$/.test(e.message)) p.errs.push(e.message); }); await p.clock.install({ time: new Date(ahora) });
  await p.addInitScript(STUB, plat); await p.addInitScript(d => { Object.assign(H.d, d); }, d);
  await p.addInitScript(a => { if (localStorage.getItem('ini')) return; localStorage.setItem('ini', 1); if (a.con) { localStorage.setItem('mt-hk', '1'); localStorage.setItem('mt-hcg', '["steps","calories"]'); } for (const k in a.extra) localStorage.setItem(k, a.extra[k]);
    if (a.uid) localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.c', uid: a.uid, tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e10 })); localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now() - 1000, uid: a.uid, hc: { on: a.con }, ...a.st })); }, { uid, st, con: con && !!plat, extra });
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev); await p.waitForTimeout(400); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c);
const lee = async p => { await ev(p, 'hcBusy?0:hcSync()'); await p.waitForTimeout(60); }, baja = async p => { await ev(p, 'fbPull()'); await p.waitForTimeout(60); };
const toca = (p, ds) => p.evaluate(ds => { const x = document.createElement('button'); Object.assign(x.dataset, ds); document.body.appendChild(x); x.click(); x.remove(); }, ds).then(() => p.waitForTimeout(80));
const cierra = async (...P) => { for (const p of P) { ok(!p.errs.length, 'Excepciones: ' + p.errs); await p.context().close(); } };
// Quietos 10 ciclos: ninguna subida (con sube apagado no hay pendientes ajenos a la prueba)
const quietos = async (m, ...P) => { for (let i = 0; i < 3; i++) for (const p of P) await baja(p); const s = ctl.subidas; for (let i = 0; i < 10; i++) for (const p of P) await baja(p); ok(ctl.subidas === s, `${m}: ${ctl.subidas - s} subidas en 10 ciclos quietos`); };
const dia = (a, n) => { const d = new Date(a + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }, HOY = '2026-12-16', AYER = dia(HOY, -1);
const semana = (v, n = 7) => Array.from({ length: n }, (_, i) => ({ startDate: dia(HOY, -1 - i) + 'T17:00:00Z', value: v }));
const agua = (d, h, l, id = 'com.otra.app') => ({ startDate: new Date(`${d}T${h}:00-05:00`).toISOString(), value: l, sourceId: id });

/* 0) Abrir en frío: primero la nube, después Salud. Antes la lectura dejaba el estado viejo como el más nuevo y deshacía lo cambiado en otro equipo */
{ const uid = 'u_frio', A = await equipo({ uid, d: { calories: semana(300) } }); await lee(A); await baja(A); const vieja = await ev(A, 'plan().kcal');
  const B = await equipo({ uid, ahora: HOY + 'T15:10:00-05:00' /* cada paso, 10 min después del anterior: el orden no depende de lo que tarde la máquina */, d: { calories: semana(900) } }); await baja(B); await lee(B); await toca(B, { theme: 'light' }); await ev(B, "S.menuPref={x:1};save();0"); await baja(B); await baja(B); /* la primera puede unirse a una bajada en curso */ const meta = await ev(B, 'plan().kcal'), avg = await ev(B, 'S.hc.avgActive');
  ok(meta > vieja && nube[uid].theme === 'light', '0) preparación: lo cambiado en el otro equipo no llegó a la nube');
  await A.evaluate(() => { const s = JSON.parse(localStorage.getItem('mt-state')); s.hc.last = 1; localStorage.setItem('mt-state', JSON.stringify(s)); }); await A.addInitScript(a => Object.assign(H.d, a), { weight: [{ startDate: AYER + 'T12:00:00Z', value: 70.4 }], steps: [{ startDate: HOY + 'T13:00:00Z', value: 4321 }], calories: [...semana(300), { startDate: HOY + 'T13:00:00Z', value: 450 }] }); await A.clock.setSystemTime(new Date(HOY + 'T15:20:00-05:00'));
  const s0 = ctl.subidas; ctl.tarda = 300; await A.reload(); await A.waitForFunction(() => window.__ev && window.__ev('S.hc.last>1&&!hcBusy&&!fbPullP')); await A.waitForTimeout(3500); ctl.tarda = 0;
  ok(await ev(A, 'S.theme') === 'light' && await A.evaluate(() => document.getElementById('dk').media) === 'not all', '0) abrir el teléfono en frío deshace la apariencia elegida en otro equipo');
  ok(await ev(A, 'JSON.stringify(S.menuPref)') === '{"x":1}' && nube[uid].theme === 'light', '0) abrir en frío deshace las preferencias del menú, aquí o en la nube');
  ok(avg > 800 && await ev(A, 'S.hc.avgActive') === avg && nube[uid].hc.avgActive === avg, `0) abrir en frío un equipo con un promedio viejo baja la meta: actividad ${avg} → ${await ev(A, 'S.hc.avgActive')}`);
  ok(await ev(A, 'S.hc.day.steps') === 4321 && await ev(A, 'S.hc.day.active') === 450, '0) abrir en frío: la nube pisa lo recién leído de Salud');
  ok(nube[uid].weights.some(w => w.kg === 70.4) && ctl.subidas > s0, '0) lo leído de Salud al abrir no sube si la app se cierra antes de un minuto');
  await quietos('0)', A, B);
  // Nube lenta (más de los 4 s que se espera): Salud se lee, pero ese estado no pasa por el más nuevo
  await B.clock.setSystemTime(new Date(HOY + 'T15:30:00-05:00')); await toca(B, { theme: 'auto' }); await A.clock.setSystemTime(new Date(HOY + 'T15:40:00-05:00')); await baja(B); const vA = `(()=>{const s=JSON.parse(localStorage.getItem('mt-state'));s.hc.last=1;localStorage.setItem('mt-state',JSON.stringify(s));})()`; await A.evaluate(vA); await A.addInitScript(a => { H.d.weight = a; }, [{ startDate: AYER + 'T12:00:00Z', value: 70.2 }]);
  ctl.tarda = 6000; await A.evaluate(() => localStorage.removeItem('mt-hcp')); await A.reload(); ok(await A.waitForFunction(() => window.__ev && window.__ev('hcPL().steps===4321&&!hcBusy&&!!fbPullP&&S.hc.last===1'), null, { timeout: 3500 }).catch(() => 0), '0) los pasos esperan a la nube'); await A.waitForFunction(() => window.__ev && window.__ev('S.hc.last>1&&!hcBusy')); ok(await ev(A, '!!fbPullP'), '0) preparación: la nube contestó antes que Salud'); await A.waitForFunction(() => window.__ev('!fbPullP')); ctl.tarda = 0; await baja(A);
  ok(await ev(A, 'S.theme') === 'auto' && nube[uid].theme === 'auto', '0) con la nube lenta, abrir el teléfono deshace la apariencia elegida en otro equipo'); ok(nube[uid].weights.some(w => w.kg === 70.2) && nube[uid].hc.avgActive === avg, '0) con la nube lenta se pierde el peso leído o baja la meta'); await quietos('0) lenta', A, B);
  // Sin red (o nube caída) Salud se lee igual
  ctl.cae = true; await A.evaluate(vA); await A.reload(); await A.waitForTimeout(1500); ok(await ev(A, 'S.hc.last>1'), '0) sin red, al abrir no se lee Salud'); ctl.cae = false; await cierra(A, B);
  const C = await equipo({ d: { calories: semana(900) } }); ok(await ev(C, 'S.hc.last>1'), '0) sin cuenta, al abrir no se lee Salud'); await cierra(C); }
// Eliminar la cuenta mientras termina una lectura de Salud: los datos no vuelven a la nube
{ const uid = ctl.uid = 'u_borra', A = await equipo({ uid }); await lee(A); await baja(A); await A.waitForTimeout(2000); ok(nube[uid], '0b) preparación: la cuenta no subió');
  await A.evaluate(() => { const i = document.createElement('input'); i.id = 'del-p'; i.value = 'x'; const m = document.createElement('p'); m.id = 'del-msg'; document.documentElement.append(i, m); window.__ev('sube();0'); });
  ctl.cuelga = 1; await toca(A, { act: 'delacc' }); await A.waitForTimeout(1000); ok(await ev(A, 'syNo'), '0b) preparación: el borrado no empezó'); await A.clock.fastForward(61000); await A.waitForTimeout(300); ok(!(await ev(A, 'syNo')) && await ev(A, '!!AU'), '0b) un borrado que no contesta deja la cuenta sin sincronizar'); ctl.cuelga = 0;
  await ev(A, 'sube();0'); await toca(A, { act: 'delacc' }); await A.waitForTimeout(1000); await ev(A, 'hcSync();0'); await A.waitForTimeout(4500);
  ok(ctl.borrada === uid && !nube[uid], '0b) los datos de una cuenta eliminada vuelven a la nube'); ok(!(await ev(A, 'AU')) , '0b) la cuenta no se eliminó'); await cierra(A); }

/* 1 y 2) La meta es de la cuenta */
for (const [n, html] of [['nueva', ACT], ['publicada', PUB]]) { if (!html) continue;
  const uid = 'u_meta' + n, A = await equipo({ uid, d: { calories: semana(900) } }); await lee(A); await baja(A); const meta = await ev(A, 'plan().kcal'); ok(await ev(A, 'plan().hc'), 'preparación: el teléfono no usa su reloj');
  const B = await equipo({ uid, html }); await baja(B); await lee(B); await baja(B); await baja(A);
  if (html === ACT) ok(await ev(A, 'plan().kcal') === meta && await ev(B, 'plan().kcal') === meta, `1) una tableta sin datos baja la meta: ${meta} → ${await ev(A, 'plan().kcal')}`);
  await lee(A); await baja(A); await baja(B); ok(await ev(A, 'plan().kcal') === meta && await ev(B, 'plan().kcal') === meta, `1) ${n}: tras leer, los dos no muestran la misma meta`);
  await quietos('1) ' + n, A, B);
  await toca(B, { act: 'hcoff' }); await baja(B); await baja(A); if (html === PUB) await lee(A); ok(await ev(A, 'plan().kcal') === meta, `2) ${n}: «Desconectar» en la tableta baja la meta del teléfono: ${await ev(A, 'plan().kcal')}`); ok(!(await ev(B, 'hcOn()')), '2) la tableta sigue leyendo Salud');
  await baja(A); await baja(B); ok(await ev(B, 'plan().kcal') === meta, `2) ${n}: la tableta muestra otra meta`); await quietos('2) ' + n, A, B);
  // El que mide se desconecta, o deja de usar el reloj: la meta sí baja
  await toca(A, { act: 'hcoff' }); await baja(A); await baja(B); ok(!(await ev(A, 'plan().hc')) && !(await ev(B, 'plan().hc')), `2) ${n}: se desconectó el que mide y el plan sigue con su dato viejo`); await cierra(A, B); }
{ const p = await equipo({ d: { calories: semana(900) } }); await lee(p); await ev(p, 'H.d.calories=[];0'); await lee(p); ok(!(await ev(p, 'plan().hc')), '1) quien deja el reloj conserva la meta alta'); await cierra(p);
  const st = x => ({ ...BASE, hc: { on: true, avgActive: 900, avgBy: 'otro', avgD: dia(HOY, x) } }), q = await equipo({ st: st(-9) }), z = await equipo({ st: st(-3) }); await lee(q); await lee(z); ok(!(await ev(q, 'plan().hc')), '1) un teléfono que ya no existe deja la meta alta para siempre'); ok(await ev(z, 'plan().hc'), '1) tres días sin abrir el teléfono bajan la meta'); await cierra(q, z);
  { const y = await equipo({ plat: '', st: st(-9) }); ok(!(await ev(y, 'plan().hc')), '1) sin conexión a Salud, la medida de un equipo que ya no está deja la meta alta'); await cierra(y); }
{ const y = await equipo({ plat: '' }); for (const kg of [55, 52.8]) { await ev(y, `S.weights=[{d:today(),kg:${kg}}];S.prof.target=48;S.prof.goal='lose';tab='perfil';render();0`); const e = await ev(y, 'fmtY(plan().eta)'); ok(!(await y.innerText('body')).includes(e) && !/fecha estimada/.test(await ev(y, 'ctx()')), `6b) meta bajo el peso mínimo sano con fecha (${kg} kg)`); }
  await ev(y, `S.prof.target=60;S.weights=[{d:today(),kg:63}];render();0`); ok((await y.innerText('body')).includes(await ev(y, 'fmtY(plan().eta)')), '6b) se perdió la fecha de una meta sana'); await cierra(y); }
  const v = await equipo({ st: { ...BASE, hc: { on: true, avgActive: 900 } }, d: { calories: semana(500) } }); await lee(v); ok(await ev(v, 'S.hc.avgActive') === 500, '1) al actualizar, un solo equipo no corrige su promedio'); await cierra(v); }

/* 3) Cambio de horario */
for (const [ahora, t7, t14, n] of [['2026-11-04T17:00:00Z', '2026-10-28', '2026-10-21', 'noviembre'], ['2027-03-17T17:00:00Z', '2027-03-10', '2027-03-03', 'marzo']]) {
  const act = []; for (let i = 1; i <= 7; i++) for (const h of ['12:00', '23:30']) act.push({ startDate: dia(ahora.slice(0, 10), -i) + 'T' + h, value: 400 }); // hora local de Nueva York
  const p = await equipo({ ahora, tz: 'America/New_York' }); await ev(p, `H.d.calories=${JSON.stringify(act)};H.req=[];0`); await lee(p); await ev(p, 'hcImport()'); await p.waitForTimeout(300);
  const loc = await ev(p, "H.req.filter(function(o){return o.bucket;}).map(function(o){var d=new Date(o.startDate);return o.dataType+' '+dstr(d)+' '+d.getHours();})");
  ok(loc.includes('calories ' + t7 + ' 0'), `3) ${n}: las calorías activas no empiezan a medianoche: ` + loc.filter(x => /^cal/.test(x))); ok(loc.includes('steps ' + t14 + ' 0'), `3) ${n}: los pasos no empiezan a medianoche: ` + loc.filter(x => /^steps/.test(x)));
  ok(await ev(p, 'S.hc.avgActive') === 800, `3) ${n}: promedio de 800 kcal/día quedó en ` + await ev(p, 'S.hc.avgActive')); await cierra(p); }

/* 4) Agua de otras apps */
const W = (p, d = HOY) => ev(p, `S.water['${d}']||0`), vaso = (p, ml = 250) => toca(p, { water: String(ml) });
{ // a) primero un vaso aquí y luego la primera lectura
  const p = await equipo(); await ev(p, 'S.water={};S.waterX={};0'); await vaso(p); await ev(p, `H.d.dietaryWater=${JSON.stringify([agua(HOY, '09:00', .5)])};0`); await lee(p); ok(await W(p) === 750, '4a) se pierde el agua de otra app si ya había un vaso: ' + await W(p)); await lee(p); ok(await W(p) === 750, '4a) duplicada: ' + await W(p));
  await vaso(p, -250); await lee(p); ok(await W(p) === 500, '4a) deshace el «−»: ' + await W(p)); await cierra(p);
  // agua que no se sabe si ya se contó (versión anterior): se omite, no se duplica
  const q = await equipo({ st: { ...BASE, water: { [HOY]: 1000 } }, d: { dietaryWater: [agua(HOY, '09:00', 1)] } }); await vaso(q); await lee(q); ok(await W(q) === 1250, '4a) duplica el agua que contó otra versión: ' + await W(q)); await cierra(q); }
{ // b) lo registrado después de la última lectura entra a su día, una vez, y sin deshacer el «−»
  const p = await equipo({ ahora: AYER + 'T18:00:00-05:00', d: { dietaryWater: [agua(AYER, '09:00', .5), agua(AYER, '22:00', .25), agua(HOY, '07:00', .3), agua(dia(AYER, -1), '10:00', 2)] } }); await lee(p); ok(await W(p, AYER) === 500, 'preparación 4b: ' + await W(p, AYER));
  await vaso(p, -250); await p.clock.setFixedTime(new Date(HOY + 'T08:00:00-05:00')); await lee(p); await lee(p); ok(await W(p, AYER) === 500 && await W(p) === 300, '4b) el agua de anoche no entra a ayer: ' + [await W(p, AYER), await W(p)]);
  ok(await W(p, dia(AYER, -1)) === 0, '4b) trae historia de antes de conectar'); await cierra(p); }
{ // c) la lectura cruza la medianoche
  const p = await equipo({ ahora: AYER + 'T23:59:50-05:00' }); await lee(p); await ev(p, `H.d.dietaryWater=${JSON.stringify([agua(AYER, '20:00', .5)])};H.lento=1;void hcSync()`); await p.waitForTimeout(80); await p.clock.setFixedTime(new Date(HOY + 'T00:00:05-05:00')); await ev(p, 'H.lento=0;H.sigue();0'); await p.waitForTimeout(150);
  ok(await W(p, AYER) === 500 && await W(p) === 0, '4c) el agua de ayer entra hoy: ' + [await W(p, AYER), await W(p)]); await lee(p); ok(await W(p, AYER) === 500 && await W(p) === 0, '4c) duplicada: ' + [await W(p, AYER), await W(p)]); await cierra(p); }
{ // d) varios días sin red: entra cada uno
  const uid = 'u_red', p = await equipo({ uid, ahora: AYER + 'T18:00:00-05:00' }); await baja(p); ctl.cae = true; await ev(p, `syUnida=null;H.d.dietaryWater=${JSON.stringify([agua(AYER, '09:00', .5), agua(HOY, '07:00', .3)])};0`); await lee(p); await p.clock.setFixedTime(new Date(HOY + 'T08:00:00-05:00')); await lee(p); ok(await W(p, AYER) === 0, '4d) no esperó a la nube');
  ctl.cae = false; await baja(p); ok(await W(p, AYER) === 500 && await W(p) === 300, '4d) sin red se pierde un día: ' + [await W(p, AYER), await W(p)]); await cierra(p); }
{ // e) viaje: las tomas de la noche cambian de día y no se cuentan otra vez en días pasados
  const d = { dietaryWater: [agua(dia(HOY, -3), '09:00', .5), agua(dia(HOY, -2), '20:00', 1), agua(AYER, '10:00', .25)] }, w = { [dia(HOY, -2)]: 1000, [dia(HOY, -3)]: 500, [AYER]: 250 }, g = { 'mt-agz': JSON.stringify({ z: 'America/Bogota', d: '2026-12-01' }) };
  const p = await equipo({ tz: 'Europe/Madrid', st: { ...BASE, water: w, waterX: { ...w } }, d, extra: g }); await lee(p); ok(await W(p, AYER) === 250, '4e) al viajar se duplica agua de otro día: ' + await W(p, AYER)); await cierra(p); }
for (const [n, html] of [['nueva', ACT], ['publicada', PUB]]) { if (!html) continue; // f) dos equipos con la misma agua de otra app y vasos propios
  const uid = 'u_agua' + n, d = { dietaryWater: [agua(HOY, '09:00', .5)] }, A = await equipo({ uid, st: { ...BASE, hc: { on: true, last: Date.now() * 2 } } }), B = await equipo({ uid, html, st: { ...BASE, hc: { on: true, last: Date.now() * 2 } } }); await baja(A); await baja(B);
  await vaso(A); await baja(A); await baja(B); for (const p of [A, B]) await ev(p, `H.d=${JSON.stringify(d)};0`); await lee(A); await lee(B); await baja(A); await baja(B); await baja(A); ok(await W(A) === 750 && await W(B) === 750, `4f) ${n}: ` + [await W(A), await W(B)]);
  await vaso(B, -250); await baja(B); await baja(A); await lee(A); await baja(A); await baja(B); ok(await W(A) === 500 && await W(B) === 500, `4f) ${n}: el «−» del otro equipo se deshace: ` + [await W(A), await W(B)]);
  // sin red los dos: gana el cambio más nuevo, nunca la suma doble
  ctl.cae = true; for (const p of [A, B]) await ev(p, `H.d=${JSON.stringify({ dietaryWater: [agua(HOY, '09:00', .5), agua(HOY, '14:00', .4)] })};0`); await vaso(A); await lee(B); await lee(A); ctl.cae = false; for (let i = 0; i < 2 || i < 10 && await W(A) !== await W(B); i++) { await baja(B); await baja(A); } // con el equipo cargado, una subida tarda más que la espera fija
  ok(await W(A) === await W(B) && await W(A) <= 1150, `4f) ${n}: sin red se duplica: ` + [await W(A), await W(B)]);
  await quietos('4f) ' + n, A, B); await cierra(A, B); }
{ // g) unión con un equipo cuya versión no dice si contó Salud: no se suma otra vez
  const p = await equipo({ st: BASE }), w = { [HOY]: 500 }, m = await ev(p, `(function(){var t={'${HOY}':200},v={'${HOY}':100},x={_t:1,water:{'${HOY}':250},waterT:v,waterX:{'${HOY}':0}},y={_t:2,water:${JSON.stringify(w)},waterT:t},z={_t:1,water:{'${HOY}':0},waterT:v,waterX:{'${HOY}':500}};return [syFusion(x,y).waterX,syFusion(y,x).waterX,syFusion(z,y).waterX,syFusion(y,z).waterX].map(function(q){return q['${HOY}'];});})()`);
  ok(m[0] == null && m[1] == null && m[2] === 500 && m[3] === 500, '4g) cuentas de Salud al unir: ' + JSON.stringify(m)); await cierra(p); }

/* 5) Sueño */
{ const st = { ...BASE, sleep: [{ d: dia(HOY, -2), bed: '01:00', wake: '06:00', min: 300, q: 2, h: ['caf'] }, { d: AYER, bed: '02:00', wake: '06:00', min: 240, h: [] }] }, p = await equipo({ plat: '', st });
  ok(!(await ev(p, 'lastSleep()')) && !/Anoche/.test(await ev(p, 'sleepTile()')), '5) «Anoche» muestra la noche anterior'); ok(!(await ev(p, 'shortSleep()')), '5) Moki regaña hoy por la noche de ayer');
  await toca(p, { m: 'sleep' }); await p.fill('#s-bed', '23:15'); await p.fill('#s-aw', '20'); await p.click('[data-sh=pant]'); await p.fill('#s-d', dia(HOY, -2)); await p.waitForTimeout(100);
  ok(await p.inputValue('#s-bed') === '23:15' && await p.inputValue('#s-aw') === '20', '5) al elegir una fecha registrada se pierde lo escrito: ' + await p.inputValue('#s-bed')); ok(await p.inputValue('#s-wake') === '06:00' && await ev(p, 'tmp.sq') === 2, '5) lo que no tocó no sale del registro'); ok(/ya tenía registro/.test(await p.innerText('.sheet')), '5) no avisa que esa noche ya existe');
  await p.fill('#s-d', AYER); await p.waitForTimeout(100); ok(await p.inputValue('#s-bed') === '23:15' && await ev(p, 'tmp.sh.join()') === 'pant', '5) se pierde al cambiar dos veces de fecha'); await toca(p, { act: 'sleepsave' }); const s = await ev(p, 'S.sleep'); ok(s.length === 2 && s.some(x => x.d === AYER && x.bed === '23:15' && x.min === 385 && x.aw === 20), '5) guardado: ' + JSON.stringify(s));
  await ev(p, `S.sleep.push({d:today(),bed:'23:00',wake:'06:00',min:420,h:[]});0`); ok(/Anoche/.test(await ev(p, 'sleepTile()')), '5) no muestra la noche de hoy'); await cierra(p); }

/* 6) Sin déficit al llegar a la meta o con bajo peso */
{ const p = await equipo({ plat: '', st: { ...BASE, weights: [{ d: HOY, kg: 50 }] } }), P = (w, x = {}) => ev(p, `plan(${JSON.stringify({ ...BASE.prof, ...x })},${w})`);
  for (const [w, x, stop] of [[50, {}, 'bajo'], [60, {}, 'meta'], [58, {}, 'meta'], [52, { target: 48 }, 'bajo'], [60.1, {}, ''], [72, {}, '']]) { const r = await P(w, x); ok(stop ? r.kcal === r.tdee && r.stop === stop : r.kcal < r.tdee && !r.stop, `6) ${w} kg, meta ${x.target || 60}: ${r.kcal} de ${r.tdee} kcal`); }
  ok((await P(50, { goal: 'gain' })).kcal > (await P(50)).tdee && (await P(50, { goal: 'keep' })).kcal === (await P(50)).tdee, '6) cambió a quien gana o mantiene');
  const malo = /llegarías|hacia el|Ritmo objetivo|perder|por semana|bajes|reach|Target pace|lose \d|chegaria|perder/; for (const L of ['es', 'en', 'pt']) { await ev(p, `S.lang='${L}';0`); const t = await ev(p, "(function(){var d=document.createElement('div');d.innerHTML=vPerfil()+progHero(plan(),startW(),curW())+planSummary({name:'A',sex:'F',age:35,h:168,act:1.375,target:60,rate:.5,goal:'lose',w:50,stage:'none'});trDom(d);return d.textContent;})()");
    ok(!malo.test(t), `6) ${L}: promete bajar: ` + (t.match(new RegExp('.{40}(' + malo.source + ').{40}')) || [])[0]); ok({ es: /no busca bajar más/, en: /doesn’t aim to lose more/, pt: /não busca emagrecer mais/ }[L].test(t), `6) ${L}: no explica por qué no hay déficit`); if (L !== 'es') ok(!/Sin déficit|Gastas unas|tu plan/.test(t), `6) sin traducir en ${L}`); }
  await cierra(p); }

/* 6b) Último kilo: las calorías suben poco a poco hasta la meta, con ritmo y fecha coherentes */
{ const p = await equipo({ plat: '', st: { ...BASE, weights: [{ d: '2026-12-01', kg: 60.9 }, { d: '2026-12-09', kg: 60.7 }, { d: HOY, kg: 60.5 }] } }), F = BASE.prof, h2 = 18.5 * 1.68 ** 2;
  for (const [n, x, hc] of [['mujer', {}], ['mujer con Salud', {}, 900], ['hombre', { sex: 'M', h: 178, age: 40, act: 1.55, target: 75 }], ['hombre con Salud', { sex: 'M', h: 178, age: 40, act: 1.55, target: 75 }, 900], ['piso de 1.200', { age: 60, h: 155, act: 1.2, rate: 1 }], ['ritmo suave', { rate: .25 }], ['meta en IMC 18,55', { target: 52.4 }], ['meta bajo IMC 18,5', { target: 48 }]]) {
    const pr = { ...F, ...x }, fin = Math.max(pr.target, h2 * (pr.h / 168) ** 2), t = await ev(p, `(function(){S.hc={on:${!!hc},avgActive:${hc || 0},avgD:today()};var o=[];for(var i=${Math.round(fin * 10) + 25};i>=${Math.round(fin * 10) - 10};i--){var P=plan(${JSON.stringify(pr)},i/10,1);P.w=i/10;P.dias=Math.round((new Date(P.eta)-new Date(today()))/864e5);o.push(P);}return o;})()`);
    t.forEach((P, i) => { const q = t[i - 1], piso = Math.min(P.tdee, Math.max(pr.sex === 'F' ? 1200 : 1500, Math.round(P.tdee * .75 - 1))), en = `6b) ${n}, ${P.w} kg: `; ok(!!P.hc === !!hc, en + 'preparación de Salud'); ok(P.kcal >= piso && P.kcal <= P.tdee, en + `${P.kcal} kcal fuera de ${piso}–${P.tdee}`);
      ok(P.stop ? !P.sube && P.kcal === P.tdee : !!P.sube === P.w - fin < .9999, en + `«sube» ${P.sube} con stop ${P.stop}`); ok(P.stop || P.dias > 0 && P.dias < 400 && P.rate >= .05, en + `fecha ${P.eta}, ritmo ${P.rate}`);
      if (!q) return; ok(Math.abs(P.kcal - q.kcal) <= 60, en + `salta de ${q.kcal} a ${P.kcal} kcal`); if (P.sube) ok(P.kcal >= q.kcal && P.rate <= q.rate, en + `baja de ${q.kcal} a ${P.kcal} kcal o sube el ritmo`); if (!P.stop) ok(P.dias <= q.dias && q.dias - P.dias <= 15, en + `la fecha salta de ${q.dias} a ${P.dias} días`); });
    const lejos = t.filter(P => !P.sube && !P.stop).pop(), mitad = await ev(p, `plan(${JSON.stringify(pr)},${fin + .5},1)`); ok(lejos.kcal < lejos.tdee && Math.abs((mitad.tdee - mitad.kcal) / (lejos.tdee - lejos.kcal) - .5) < .06, `6b) ${n}: a medio kilo el déficit no es la mitad`); }
  // quien sigue el plan día a día ve casi la misma fecha hasta llegar, y llega cerca de ese día
  const f = await ev(p, `(function(){S.hc={};var pr=${JSON.stringify(F)},w=63,d=0,o=[];while(d<400){var P=plan(pr,w,1);if(P.stop||w-60<.03)break;o.push(d+Math.round((new Date(P.eta)-new Date(today()))/864e5));w-=Math.max(.05/7,(P.tdee-P.kcal)/7700);d++;}return {min:Math.min.apply(0,o),max:Math.max.apply(0,o),d:d};})()`); ok(f.max - f.min <= 5 && Math.abs(f.d - f.max) <= 8, '6b) la fecha se corre al seguir el plan: ' + JSON.stringify(f));
  ok(await ev(p, "plan({sex:'M',age:30,h:180,act:1.55,goal:'gain',rate:.5,target:75},74.5,1).kcal") === await ev(p, "plan({sex:'M',age:30,h:180,act:1.55,goal:'gain',rate:.5,target:75},74.5,1).tdee") + 500, '6b) cambió a quien gana peso');
  // empieza a menos de 1 kg: Perfil, Progreso, bienvenida y Moki dicen lo mismo, en los tres idiomas y en libras
  for (const L of ['es', 'en', 'pt']) { const r = await ev(p, `(function(){S.lang='${L}';var P=plan(),x=function(h){var d=document.createElement('div');d.innerHTML=h;trDom(d);return d.textContent;};return {k:kf(P.kcal),r:fR(P.rate)+' '+uW(),y:fmtY(P.eta),c:fmt(P.eta),eta:P.eta,kn:P.kcal,rn:Math.round(P.rate*100)/100,pf:x(vPerfil()),pg:x(progHero(P,startW(),curW())),on:x(planSummary({name:'A',sex:'F',age:35,h:168,act:1.375,target:60,rate:.5,goal:'lose',w:60.5,stage:'none'})),ctx:ctx(),pl:ritmoE()};})()`), T = { es: /menos de 1 kg de tu meta: tus calorías suben/, en: /less than 1 kg from your goal: your calories rise/, pt: /menos de 1 kg da sua meta: suas calorias sobem/ }[L];
    ok(T.test(r.pf) && T.test(r.on), `6b) ${L}: no explica por qué suben las calorías`); ok(r.rn < .3 && r.pf.includes(r.r) && r.on.includes(r.r) && r.ctx.includes(`ritmo ${r.rn} kg/sem`), `6b) ${L}: ritmos distintos (${r.r})`); ok(r.pf.includes(r.y) && r.on.includes(r.y) && r.pg.includes(r.c) && r.ctx.includes(r.eta), `6b) ${L}: fechas distintas (${r.y})`);
    ok(r.pf.includes(r.k) && r.ctx.includes(`Plan diario: ${r.kn} kcal`) && /suben poco a poco/.test(r.ctx), `6b) ${L}: calorías distintas`); ok(!r.pl, '6b) llama estancamiento a ir despacio en el último kilo'); if (L !== 'es') ok(!/Estás a menos/.test(r.pf + r.on), `6b) sin traducir en ${L}`); }
  ok(/2,2 lb de tu meta/.test(await ev(p, "S.lang='es',S.units='imp',typeof planSube==='function'&&planSube(plan())")), '6b) en libras no dice 2,2 lb'); ok(/peso mínimo sano/.test(await ev(p, `typeof planSube==='function'&&planSube(plan({...S.prof,target:48},52.5))`)), '6b) meta en bajo peso: no explica dónde se detiene');
  await cierra(p); }

/* 6c) Ganar peso: al llegar a la meta o pasarla, sin superávit ni fecha de llegada */
{ const G = { ...BASE.prof, goal: 'gain', rate: .5, target: 60 }, p = await equipo({ plat: '', st: { ...BASE, prof: G, weights: [{ d: HOY, kg: 61 }] } }), P = w => ev(p, `plan(${JSON.stringify(G)},${w},1)`);
  for (const w of [60, 61, 70]) { const r = await P(w); ok(r.kcal === r.tdee && !!r.stop, `6c) gana, ${w} kg con meta 60: ${r.kcal} de ${r.tdee} kcal`); }
  for (const [w, u, t] of [[59.98, 'met', 60], [131.9 / 2.20462, 'imp', 132 / 2.20462]]) { const r = await ev(p, `S.units='${u}';plan(${JSON.stringify({ ...G, target: t })},${w},1)`); ok(r.kcal === r.tdee && r.stop === 'sobre', `6c) gana, ${w} kg (${u}) a una décima (o dos centésimas) de la meta sigue con superávit (${r.kcal} de ${r.tdee})`); } await ev(p, "S.units='met';0");
  for (const w of [55, 59.9]) { const r = await P(w); ok(r.kcal === r.tdee + 500 && !r.stop, `6c) gana, ${w} kg con meta 60: perdió el superávit (${r.kcal} de ${r.tdee})`); }
  const malo = /llegarías|hacia el|por debajo|déficit|you’d reach|below|deficit|chegaria|abaixo/;
  for (const L of ['es', 'en', 'pt']) { const t = await ev(p, `(function(){S.lang='${L}';var d=document.createElement('div');d.innerHTML=vPerfil()+progHero(plan(),startW(),curW());trDom(d);return d.textContent;})()`);
    ok(!malo.test(t), `6c) ${L}: Perfil dice que llegaría o habla de déficit: ` + (t.match(new RegExp('.{40}(' + malo.source + ').{40}')) || [])[0]); ok({ es: /sin superávit/, en: /no surplus/, pt: /sem superávit/ }[L].test(t), `6c) ${L}: no explica por qué no hay superávit`); }
  ok(!/prioriza superávit/.test(await ev(p, 'sys()')) && /sin superávit/.test(await ev(p, 'sys()')), '6c) a Moki le pide superávit aunque ya llegó a la meta');
  await ev(p, `S.weights=[{d:'${dia(HOY, -18)}',kg:61},{d:'${dia(HOY, -9)}',kg:61.1},{d:'${HOY}',kg:61}];0`); ok(!(await ev(p, 'ritmoE()')), '6c) ya en la meta de ganar, dice que el peso está estancado');
  ok(/ritmo 0 \(sin superávit: ya está en su meta o por encima\)/.test(await ev(p, 'ctx()')), '6c) a Moki le dice que está por debajo de la meta: ' + (await ev(p, 'ctx()')).split('\n')[0]);
  await cierra(p); }

/* 7) Más de 1.000 pesos en 180 días */
{ const N = 1300, t0 = Date.parse(HOY + 'T12:00:00-05:00'), weight = Array.from({ length: N }, (_, i) => ({ startDate: new Date(t0 - i * 178 * 864e5 / N).toISOString(), value: i ? 80 : 69.4 })), p = await equipo({ d: { weight } }); await lee(p); ok(await ev(p, 'curW()') === 69.4, '7) con 1.300 pesos se pierde el de hoy: ' + await ev(p, 'curW()'));
  await ev(p, 'hcImport()'); await p.waitForTimeout(300); ok(await ev(p, 'S.hc.imp.w') === 69.4, '7) al conectar trae un peso viejo: ' + await ev(p, 'S.hc.imp.w')); await cierra(p); }

/* 8) Cambio de medicamento */
{ const dosis = [{ d: dia(HOY, -7), t: '15:00', med: 'Ozempic', mg: '1', site: '' }, { d: HOY, t: '15:00', med: 'Mounjaro', mg: '2.5', site: '' }], p = await equipo({ plat: '', st: { ...BASE, tr: { stage: 'using', med: 'Mounjaro', mg: '2.5', freq: 7 }, doses: dosis } }), nv = m => ev(p, `(S.tr.med='${m}',Math.round(level(new Date('${HOY}T15:00:00'))*100)/100)`);
  ok(await nv('Mounjaro') === 2.5, '8) suma la dosis del medicamento anterior: ' + await nv('Mounjaro')); ok(await nv('Ozempic') === .5, '8) Ozempic: ' + await nv('Ozempic')); ok(await nv('Wegovy') === .5, '8) mismo principio activo: ' + await nv('Wegovy'));
  await ev(p, 'delete S.doses[0].med;0'); ok(await nv('Ozempic') === .5, '8) no cuenta las dosis antiguas sin medicamento'); ok(/Registra aplicaciones/.test(await ev(p, "(S.doses=S.doses.slice(1),S.tr.med='Ozempic',levelTile())")), '8) curva vacía sin explicación');
  await ev(p, `S.doses=${JSON.stringify(dosis)};0`); const pdf = await ev(p, 'reportPDF()'); ok(/Ozempic 1 mg/.test(pdf) && /Mounjaro 2,5 mg/.test(pdf), '8) el informe no dice de qué medicamento era cada dosis'); await cierra(p); }
/* 8b) 31-dic: el informe y el historial del tratamiento no ocultan registros sin decirlo */
for (const [lang, inf, ver] of [['es', 'Se muestran los \xfaltimos {n} registros de {t}.', 'Ver anteriores (15)'], ['en', 'Showing the latest {n} of {t} entries.', 'See earlier (15)'], ['pt', 'Mostrando os \xfaltimos {n} registros de {t}.', 'Ver anteriores (15)']]) {
  const p = await equipo({ plat: '', st: BASE }), di = n => `addDays(today(),-${n})`, frase = (n, t) => inf.replace('{n}', n).replace('{t}', t);
  const pone = (d, w, s) => ev(p, `S.lang='${lang}';S.tr={stage:'using',med:'Ozempic',mg:.5,freq:7};S.doses=[];S.weights=[];S.sym=[];for(var i=${d};i>0;i--)S.doses.push({_id:'d'+i,d:addDays(today(),-i*8),t:'08:00',site:'Abdomen izq',med:'Ozempic',mg:.5});for(i=${w};i>0;i--)S.weights.push({_id:'w'+i,d:addDays(today(),-i),kg:80});for(i=${s};i>0;i--)S.sym.push({_id:'s'+i,d:addDays(today(),-i),t:'09:00',s:['Náusea'],i:3,note:''});modal=null;goTab('tratamiento');render();0`);
  await pone(12, 10, 8); let pdf = await ev(p, 'reportPDF()'); ok(!pdf.includes(inf.slice(0, 16)) && !await p.$('[data-act=trmas]'), `8b ${lang}: avisa aunque se ve todo`);
  await pone(32, 11, 13); await ev(p, `S.sym.unshift({_id:'v',d:${di(120)},t:'09:00',s:['Náusea'],i:3,note:''});0`); pdf = await ev(p, 'reportPDF()'); await ev(p, 'S.sym.shift();0'); { const f = await ev(p, `[fmtY(${di(8)}),fmtY(${di(256)})].map(pdfTxt)`); ok(pdf.includes(f[0]) && !pdf.includes(f[1]), `8b ${lang}: el informe no trae las dosis más recientes`); } ok([[12, 32], [10, 11], [8, 13]].every(([n, t]) => pdf.includes(frase(n, t))), `8b ${lang}: el informe recorta la lista sin decirlo`);
  const filas = () => p.locator('[data-del=doses],[data-del=sym]').count(), n0 = await filas(), b = p.locator('[data-act=trmas]'), hay = await b.count(); ok(n0 === 30 && hay && (await b.innerText()) === ver, `8b ${lang}: el historial oculta registros sin decirlo (${n0})`);
  if (hay) { await b.click(); ok(await filas() === 45 && !await b.count(), `8b ${lang}: no muestra los anteriores`); ok(await p.evaluate(() => [...document.querySelectorAll('.dl [data-del]')].indexOf(document.activeElement)) === 30, `8b ${lang}: el foco no queda en la primera fila nueva`); if (lang === 'es') { await ev(p, `S.doses[0].d=${di(500)};render();0`); const u = p.locator('.dl').last(), y = await ev(p, `${di(500)}.slice(0,4)`); ok((await u.innerText()).includes(y), '8b una dosis de hace más de un año no dice el año'); await u.locator('[data-del]').click(); await p.waitForTimeout(450); await p.click('[data-act=delok]'); ok(await ev(p, 'S.doses.length') === 31, '8b no deja borrar una dosis antigua'); } }
  await cierra(p); }

/* 9) IMC: número y categoría coinciden */
{ const h2 = 1.68 * 1.68, p = await equipo({ plat: '' }); for (const [v, n, c] of [[24.96, '24,9', 'Normal'], [25, '25,0', 'Sobrepeso'], [18.46, '18,4', 'Bajo peso'], [29.97, '29,9', 'Sobrepeso'], [23.27, '23,3', 'Normal']]) { const t = await ev(p, `bmiBar(${v},22)`); ok(t.includes('>' + n + '<') && t.includes(c.toUpperCase()), `9) IMC ${v}: ` + t.match(/28px">([\d.,]+)/)[1]); }
  await ev(p, `S.weights=[{d:today(),kg:${24.96 * h2}}];0`); const t = await ev(p, 'progTiles(plan())'); ok(/24,9/.test(t) && !/25,0/.test(t), '9) Progreso muestra 25,0 Normal'); ok(await ev(p, 'wHealth(70.5,168).over===0&&wHealth(70.6,168).over>0'), '9) IMC 24,98: «Normal» y a la vez «por encima del peso sano»');
  await ev(p, `S.weights=[{d:today(),kg:50}];S.prof.target=48;tab='inicio';modal=null;render();0`); ok(!/% del camino/.test(await p.innerText('body')), '6) bajo peso: Hoy sigue animando a bajar');
 await cierra(p); }

/* 10) Volver de otra app con la dosis a medio llenar: Salud no redibuja encima (antes volvían la fecha, la hora y el sitio sugeridos, y así se guardaba) */
for (const [n, plat, prep] of [['iPad sin Salud conectada ahí', 'ios', "localStorage.removeItem('mt-hk');H.perm=[];0"], ['iPad, Salud no contesta bien', 'ios', "localStorage.removeItem('mt-hk');Health.checkAuthorization=function(){return Promise.reject(new Error('x'));};0"], ['Android, permiso dado al volver', 'android', "localStorage.setItem('mt-hcg','[]');hcErr='x';H.perm=['steps','weight'];0"]]) {
  const p = await equipo({ plat, st: { ...BASE, hc: { on: true }, tr: { stage: 'using', med: 'Wegovy', mg: '1', freq: 7 } }, d: { weight: [{ startDate: HOY + 'T12:00:00Z', value: 70.1 }] } });
  await p.waitForFunction(() => window.__ev('!hcBusy')); await ev(p, prep); await ev(p, "window.nAut=0;var ca=Health.checkAuthorization;Health.checkAuthorization=function(o){nAut++;return ca(o);};modal='dose';render();0");
  await p.fill('#f-d', AYER); await p.fill('#f-t', '21:30'); await p.click('[data-site="Muslo der"]'); await p.evaluate(() => document.activeElement.blur());
  await p.evaluate(() => H.L.resume.forEach(f => f())); await p.waitForTimeout(500); await p.waitForFunction(() => window.__ev('!hcBusy'));
  ok(await ev(p, 'nAut>0'), `10) ${n}: preparación: no se consultó Salud`); if (plat === 'android') ok(await ev(p, "S.weights.some(function(w){return w.kg===70.1;})"), `10) ${n}: no leyó Salud`);
  ok(await p.inputValue('#f-d') === AYER && await p.inputValue('#f-t') === '21:30', `10) ${n}: el formulario volvió a ${await p.inputValue('#f-d')} ${await p.inputValue('#f-t')}`);
  await p.click('[data-act="dose"]'); await p.waitForTimeout(100); const z = await ev(p, 'S.doses[0]'); ok(z && z.d === AYER && z.t === '21:30' && z.site === 'Muslo der', `10) ${n}: se guardó otra dosis: ${JSON.stringify(z)}`);
  if (plat === 'ios') ok(/Conectar Apple Salud aquí/.test(await ev(p, "(modal=null,tab='inicio',render(),document.body.textContent)")), `10) ${n}: Hoy ya no ofrece conectar`); await cierra(p); }

// «Permitir pasos» en Android: la dosis se abre mientras Salud termina de leer
{ const p = await equipo({ st: { ...BASE, tr: { stage: 'using', med: 'Wegovy', mg: '1', freq: 7 } }, d: { steps: [{ startDate: HOY + 'T13:00:00Z', value: 4321 }] } }); await p.waitForFunction(() => window.__ev('!hcBusy')); await p.evaluate(() => { H.lento = 1; H.sigue = 0; }); await toca(p, { act: 'hcpasos' }); await p.waitForFunction(() => H.sigue);
  await ev(p, "modal='dose';render();0"); await p.fill('#f-d', AYER); await p.fill('#f-t', '21:30'); await p.click('[data-site="Muslo der"]'); await p.evaluate(() => { H.lento = 0; H.sigue(); }); await p.waitForFunction(() => window.__ev('!hcBusy')); await p.waitForTimeout(200);
  await p.click('[data-act="dose"]'); await p.waitForTimeout(100); const z = await ev(p, 'S.doses[0]'); ok(z && z.d === AYER && z.t === '21:30' && z.site === 'Muslo der', `10) «Permitir pasos»: se guardó otra dosis: ${JSON.stringify(z)}`); ok(/4[.,]?321/.test(await ev(p, "(modal=null,tab='inicio',render(),document.body.textContent)")), '10) «Permitir pasos»: Hoy no muestra los pasos'); await cierra(p); }

/* 11) Agua que llega a un teléfono atrasado: primero la nube, luego se suma. Antes ganaba «300» o «500» y se perdía la de otro equipo */
for (const [n, html] of [['nueva', ACT], ['publicada', PUB]]) { if (!html) continue;
  // a) Android vuelve con el permiso recién dado tras un error de Salud, o toca «Conectar»; el iPad anotó 250 ml. La nube tarda un poco: si no, la bajada del widget lo taparía
  for (const [m, va] of [['permiso recién dado', A => A.evaluate(() => H.L.resume.forEach(f => f()))], ['«Conectar»', A => toca(A, { act: 'hc' })]]) {
    const uid = 'u_perm' + n + m.length, A = await equipo({ uid }), B = await equipo({ uid, plat: 'ios', html, con: false }); await baja(A); await baja(B); await ev(A, "localStorage.setItem('mt-hcg','[]');hcErr='x';0"); await vaso(B); await baja(B); await baja(B); ok(nube[uid].water[HOY] === 250, '11a) preparación: ' + JSON.stringify(nube[uid].water));
    await A.evaluate(() => { const f = fetch; window.fetch = (...a) => new Promise(r => setTimeout(r, 400)).then(() => f(...a)); }); await ev(A, `H.d.dietaryWater=${JSON.stringify([agua(HOY, '09:00', .3)])};0`); await va(A); await A.waitForTimeout(3000); await A.waitForFunction(() => window.__ev('!hcBusy&&!fbPullP')); for (let i = 0; i < 2; i++) { await ev(A, 'fbPull()'); await baja(B); }
    ok(await W(A) === 550 && await W(B) === 550 && nube[uid].water[HOY] === 550, `11a) ${n}, ${m}: se pierde el agua de otro equipo: ` + [await W(A), await W(B), nube[uid].water[HOY]]); await quietos(`11a) ${n}, ${m}`, A, B); await cierra(A, B); }
  // b) vaso del widget: al volver, al abrir en frío y con la app a la vista
  for (const [m, va] of [['al volver', async A => A.evaluate(() => H.L.resume.forEach(f => f()))], ['Centro de Control', async A => A.evaluate(() => H.L.appStateChange.forEach(f => f({ isActive: true })))], ['al abrir', async A => { await A.evaluate(() => { document.activeElement.blur(); sessionStorage.setItem('cola', JSON.stringify(H.cola)); }); await A.reload(); await A.waitForFunction(() => window.__ev); }]]) {
    const uid = 'u_wg' + n + m.length, A = await equipo({ uid }), B = await equipo({ uid, plat: 'ios', html, con: false }); await baja(A); await vaso(A); await baja(A); await baja(A); await baja(B); for (let i = 0; i < 2; i++) await vaso(B, 750); await baja(B); await baja(B); ok(nube[uid].water[HOY] === 1750 && await W(A) === 250, '11b) preparación: ' + [nube[uid].water[HOY], await W(A)]);
    await A.evaluate(d => { H.cola = [{ d, ml: 250 }]; }, HOY); await va(A); await A.waitForTimeout(900); ok(!(await A.evaluate(() => H.cola.length)), `11b) ${m}: el vaso del widget no se recogió`); await baja(A); await baja(B); await baja(A);
    ok(await W(A) === 2000 && await W(B) === 2000, `11b) ${n}, ${m}: el vaso del widget borra el agua de otro equipo: ` + [await W(A), await W(B)]); await quietos(`11b) ${n}, ${m}`, A, B); await cierra(A, B); } }
// b2) 30-dic: sin red en los dos, lo anotado en cada uno se suma al volver (antes quedaba solo lo del último)
{ const uid = 'u_sinred', A = await equipo({ uid }), B = await equipo({ uid, plat: 'ios', con: false }); await baja(A); await baja(B); for (const p of [A, B]) await ev(p, "DEV='igual';0"); /* iPad restaurado desde la copia del iPhone: mismo mt-dev */ for (const p of [A, B]) await p.evaluate(() => { window.fr = fetch; window.fetch = () => Promise.reject(new TypeError('sin red')); });
  for (let i = 0; i < 2; i++) await vaso(B, 750); await vaso(A); await A.waitForTimeout(1800); for (const p of [A, B]) await p.evaluate(() => { window.fetch = window.fr; }); await baja(B); await baja(A); await baja(B); await baja(A);
  ok(await W(A) === 1750 && await W(B) === 1750 && nube[uid].water[HOY] === 1750, '11b2) sin red se pierde el agua de un equipo: ' + [await W(A), await W(B), nube[uid].water[HOY]]); await quietos('11b2)', A, B); await cierra(A, B); }
// c) sin cuenta, sin red o con la nube lenta, el vaso del widget entra igual
{ const p = await equipo(), q = await equipo({ uid: 'u_wgred' }), va = async x => { await x.evaluate(d => { H.cola = [{ d, ml: 250 }]; H.L.resume.forEach(f => f()); }, HOY); }; await baja(q);
  await va(p); await p.waitForTimeout(300); ok(await W(p) === 250, '11c) sin cuenta: ' + await W(p)); ctl.cae = true; await va(q); await q.waitForTimeout(500); ok(await W(q) === 250, '11c) sin red: ' + await W(q)); ctl.cae = false;
  await q.evaluate(() => { window.fe = fetch; window.fetch = (...a) => new Promise(r => setTimeout(r, 8000)).then(() => fe(...a)); }); await va(q); await q.waitForTimeout(1000); ok(await q.evaluate(() => H.cola.length) === 1, '11c) con la nube lenta no espera: si la app se cierra, el vaso debe seguir en la cola'); await q.waitForTimeout(4000); ok(await W(q) === 500, '11c) con la nube lenta el vaso no entra: ' + await W(q)); await q.evaluate(() => { window.fetch = fe; }); await q.waitForFunction(() => window.__ev('!fbPullP'), null, { timeout: 30000 }); await baja(q); ok(nube.u_wgred.water[HOY] === 500, '11c) nube: ' + JSON.stringify(nube.u_wgred.water)); await cierra(p, q); }
// d) 1-ene: si la nube tarda y el agua de Salud entra al final, los avisos de «Moki tiene sed» se rehacen con ella
{ const A = await equipo({ uid: 'u_avisos' }); await baja(A); await ev(A, `H.d.dietaryWater=${JSON.stringify([agua(HOY, '09:00', .3)])},(function(f){scheduleReminders=function(){window.avisos=S.water[today()]||0;return f();};})(scheduleReminders)`);
  await A.evaluate(() => { const f = fetch; window.fetch = (...a) => new Promise(r => setTimeout(r, 6000)).then(() => f(...a)); H.L.resume.forEach(f => f()); }); await A.waitForFunction(() => window.__ev('!hcBusy&&!fbPullP&&S.water[today()]===300'), null, { timeout: 30000 });
  ok(await A.evaluate(() => window.avisos) === 300, '11d) los avisos no cuentan el agua que llegó tarde: ' + await A.evaluate(() => window.avisos)); await cierra(A); }

/* 12) Apariencia, menú y despensa: una lectura de Salud en un equipo atrasado (cada 10 min, o al tocar «Conectar») no deshace lo cambiado en otro */
for (const [n, html] of [['nueva', ACT], ['publicada', PUB]]) { if (!html) continue;
  for (const [m, va] of [['lectura de cada 10 min', A => lee(A)], ['«Conectar»', A => toca(A, { act: 'hc' })]]) for (const ini of [{}, { theme: 'dark', menuPref: { b: 'any', d: 'all', e: 0 }, menuSwap: { [HOY + ':l']: 1 }, despensa: ['arroz'] }]) {
    const de = `12) ${n}, ${m}${ini.theme ? ', con valores previos' : ''}`, uid = 'u_aj' + n + m.length + !!ini.theme, st = { ...BASE, ...ini }, A = await equipo({ uid, st }), B = await equipo({ uid, st, plat: 'ios', html, con: false, ahora: HOY + 'T15:10:00-05:00' }); await baja(A); await baja(B); await baja(A);
    await toca(B, { theme: 'light' }); await toca(B, { mp: 'd:veg' }); await toca(B, { mswap: HOY + ':l' }); await ev(B, "S.despensa=['huevo','papa'];save();0"); await baja(B); await baja(B); ok(nube[uid].theme === 'light' && nube[uid].despensa.length === 2, de + ': preparación');
    const lo = "JSON.stringify([S.theme,(S.menuPref||{}).d,S.menuSwap,S.despensa])", q = await ev(B, lo);
    await A.clock.setSystemTime(new Date(HOY + 'T15:20:00-05:00')); await ev(A, `H.d.weight=[{startDate:'${HOY}T12:00:00Z',value:70.4}];0`); await va(A); await A.waitForTimeout(300); await A.waitForFunction(() => window.__ev('!hcBusy&&!fbPullP')); await baja(A); await baja(B); await baja(A);
    ok(await ev(A, 'S.weights.some(w=>w.kg===70.4)'), de + ': preparación: no leyó Salud'); ok(await ev(A, lo) === q && await ev(B, lo) === q, `${de}: se deshace lo cambiado en otro equipo: ${q} → ${await ev(A, lo)} / ${await ev(B, lo)}`);
    await quietos(de, A, B);
    // y al revés: lo que cambia después cualquiera de los dos llega al otro, también vaciar la despensa
    await B.clock.setSystemTime(new Date(HOY + 'T15:30:00-05:00')); await ev(B, "S.despensa=[];save();0"); await toca(B, { theme: 'auto' }); await baja(B); await baja(B); await baja(A); ok(await ev(A, 'S.theme+(S.despensa||[0]).length') === 'auto0', de + ': no llega lo que cambió el otro: ' + await ev(A, 'S.theme+(S.despensa||[0]).length'));
    await A.clock.setSystemTime(new Date(HOY + 'T15:40:00-05:00')); await toca(A, { theme: 'dark' }); await baja(A); await baja(A); await baja(B); ok(await ev(B, 'S.theme+(S.despensa||[0]).length') === 'dark0', de + ': no llega al otro: ' + await ev(B, 'S.theme')); await quietos(de + ' (fin)', A, B); await cierra(A, B); } }

// 13) Escaneo 24-dic.
{ // un equipo con el reloj 1 h adelantado no frena la lectura de Salud de los demás con la app abierta
  const uid = 'u13b', A = await equipo({ uid, d: { steps: [{ startDate: HOY + 'T14:00:00Z', value: 3000 }] } }); await lee(A); await baja(A);
  const B = await equipo({ uid, ahora: HOY + 'T16:00:00-05:00' }); await baja(B); await lee(B); await B.waitForTimeout(2500); await baja(B); await baja(A); await A.waitForTimeout(300);
  ok(await ev(A, 'S.hc.last-Date.now()') > 30 * 6e4, '13b: preparación: la cuenta no trae la hora adelantada');
  await A.evaluate(() => { H.d.weight = [{ startDate: new Date(Date.now() - 6e4).toISOString(), value: 71.3 }]; H.d.dietaryWater = [{ startDate: new Date(Date.now() - 6e4).toISOString(), value: 0.5, sourceId: 'com.otra.app' }]; });
  for (let i = 0; i < 12; i++) { await A.clock.fastForward(60000); await A.waitForTimeout(40); }
  ok(await ev(A, 'S.weights.some(w=>w.kg===71.3)') && await ev(A, 'S.water[today()]||0') === 500, `13b: en 12 min no leyó Salud: pesos ${await ev(A, 'JSON.stringify(S.weights.map(w=>w.kg))')}, agua ${await ev(A, 'S.water[today()]||0')}`);
  await cierra(A, B); }

// 14) Turno 27-dic: los entrenos del reloj de los últimos 7 días entran aunque otro equipo de la cuenta haya leído Salud antes ese día
const ENT = [5, 3, 0].map((n, i) => ({ startDate: dia(HOY, -n) + 'T12:00:00Z', duration: 1800 + i * 60, workoutType: 'running' })), entra = p => ev(p, "S.ses.filter(s=>s.src==='hc').map(s=>s.d).sort().join()"), TRES = ENT.map(x => x.startDate.slice(0, 10)).join();
const pone = (p, e = ENT) => p.evaluate(e => { H.ent = e; H.reqW = []; }, e);
for (const [pa, pb] of [['ios', 'android'], ['android', 'ios'], ['android', 'android']]) { // A no tiene reloj y lee primero; B es el del reloj
  const uid = 'u14' + pa + pb, n = pa + ' y ' + pb, A = await equipo({ uid, plat: pa }); await lee(A); await baja(A);
  const B = await equipo({ uid, plat: pb, ahora: HOY + 'T15:20:00-05:00' }); await pone(B); await ev(B, "S.hc.day&&S.hc.day.date===today()||(S.hc.day={date:today(),by:'otro',steps:1});hcW7='';0"); await lee(B);
  ok(await entra(B) === TRES, `14) ${n}: entran ${await entra(B)} y debían entrar ${TRES}`);
  // la segunda lectura del mismo equipo vuelve a ser corta, aunque el día quede a nombre del otro
  await ev(B, "S.hc.day.by='otro';0"); await B.evaluate(() => { H.reqW = []; }); await lee(B); ok(await B.evaluate(() => H.reqW.length === 1 && Date.now() - new Date(H.reqW[0]) < 2 * 864e5), `14) ${n}: cada lectura vuelve a pedir 7 días`);
  // lo borrado no vuelve con la lectura larga
  await ev(B, "(function(){var s=S.ses.filter(function(x){return x.src==='hc';})[0];S._del=S._del||{};S._del['ses:'+s._id]=Date.now();S.ses=S.ses.filter(function(x){return x!==s;});hcW7='';})();0"); await lee(B); ok((await entra(B)).split(',').length === 2, `14) ${n}: vuelve un entreno borrado: ${await entra(B)}`);
  await baja(B); await baja(A); ok((await entra(A)).split(',').length === 2, `14) ${n}: no llegan al otro equipo: ${await entra(A)}`); await quietos(`14) ${n}`, A, B); await cierra(A, B); }
{ // si la primera lectura del día falla, la siguiente vuelve a pedir los 7 días; y otra cuenta en el mismo equipo también
  const A = await equipo({ uid: 'u14f' }); await pone(A); await ev(A, "hcW7='';0"); await A.evaluate(() => { H.falla = 1; }); await lee(A); await A.evaluate(() => { H.falla = 0; }); await lee(A);
  ok(await entra(A) === TRES, `14) tras un fallo de Salud entran ${await entra(A)} y debían entrar ${TRES}`);
  await ev(A, "S.ses=[];AU.uid='u14g';syUnida='u14g';0"); await lee(A); ok(await entra(A) === TRES, `14) otra cuenta en el mismo equipo: entran ${await entra(A)}`); await A.context().close(); }
{ // si solo falla la lectura de 7 días, los de hoy entran igual, y los demás en la siguiente
  const A = await equipo({ uid: 'u14h' }); await pone(A); await ev(A, "hcW7='';0"); await A.evaluate(() => { H.falla = 2; }); await lee(A); ok(await entra(A) === HOY, `14) si falla la lectura de 7 días no entra el de hoy: ${await entra(A)}`);
  await A.evaluate(() => { H.falla = 0; }); await lee(A); ok(await entra(A) === TRES, `14) tras fallar solo la de 7 días entran ${await entra(A)}`); await cierra(A); }

// 15) Turno 27-dic, 1 p. m.: un entreno del reloj borrado no vuelve porque el otro equipo lo tenga con 1 min de diferencia
const LUN = dia(HOY, -2), W15 = (min, dur = 30, d = LUN) => ({ startDate: `${d}T12:${String(min).padStart(2, '0')}:00Z`, duration: dur * 60, workoutType: 'running' }), ve = p => ev(p, 'sesV().map(s=>s.d+" "+s.m).join()');
const borra = async p => { const id = await ev(p, "sesV().filter(s=>s.src==='hc')[0]._id"); await toca(p, { del: 'ses', i: id }); await p.clock.fastForward(1500); await toca(p, { act: 'delok' }); };
for (const orden of ['los dos lo tienen', 'el otro no lo ha subido', 'el otro lo lee después']) for (const [pa, pb] of [['ios', 'android'], ['android', 'ios']]) {
  const uid = 'u15' + pa + orden.replace(/\W/g, ''), n = `15) ${orden}, ${pa}`, A = await equipo({ uid, plat: pa }), B = await equipo({ uid, plat: pb });
  await pone(A, [W15(0)]); await ev(A, "hcW7='';0"); await lee(A); await baja(A);
  if (orden === 'los dos lo tienen') { await pone(B, [W15(1, 31)]); await ev(B, "hcW7='';0"); await lee(B); await baja(B); await baja(A); }
  if (orden === 'el otro no lo ha subido') { ctl.cae = true; await pone(B, [W15(1, 31)]); await ev(B, "hcW7='';0"); await lee(B); ctl.cae = false; }
  await borra(A); ok(await ve(A) === '', `${n}: no se borró aquí: ${await ve(A)}`); await baja(A);
  await pone(B, [W15(1, 31)]); await ev(B, "hcW7='';0"); await baja(B); await lee(B); await baja(B); await baja(A); await ev(A, "hcW7='';0"); await lee(A); await baja(A); await baja(B);
  ok(await ve(A) === '' && await ve(B) === '' && !(nube[uid].ses || []).length, `${n}: vuelve el entreno borrado: ${await ve(A)} / ${await ve(B)} / nube ${(nube[uid].ses || []).length}`);
  await quietos(n, A, B); await cierra(A, B); }
// no se lleva lo que la persona no borró: reinicio enseguida, series cortas seguidas, otro tipo a la misma hora (lo tapaba el borrado)
const tipo = (w, workoutType) => ({ ...w, workoutType });
for (const [n, L, cual, quedan] of [['reinicio', [W15(0, 1), W15(2, 40), W15(50, 1)], 1, '1,40'], ['1 y 3 min', [W15(0, 1), W15(2, 3)], 1, '3'], ['series de 2 min', [W15(0, 2), W15(2, 2), W15(4, 2)], 2, '2,2'], ['series de 1:30', [{ startDate: LUN + 'T12:00:30Z', duration: 90, workoutType: 'running' }, { startDate: LUN + 'T12:02:00Z', duration: 90, workoutType: 'running' }], 2, '2'], ['otro tipo', [tipo(W15(0, 45), 'strengthTraining'), tipo(W15(1, 46), 'other')], 46, '45']]) {
  const A = await equipo({ uid: 'u15z' + n.replace(/\W/g, '') }); await pone(A, L); await ev(A, "hcW7='';0"); await lee(A);
  await toca(A, { del: 'ses', i: await ev(A, `S.ses.filter(s=>s.m===${cual})[0]._id`) }); await A.clock.fastForward(1500); await toca(A, { act: 'delok' }); await baja(A); await ev(A, "hcW7='';0"); await lee(A);
  const q = await ev(A, "S.ses.map(s=>s.m).sort().join()"); ok(q === quedan, `15) ${n}: el borrado se lleva otro entreno: queda ${q} y debía quedar ${quedan}`); await cierra(A); }

/* 16) Pasos de los días anteriores (puntaje y carta): vuelven al reconectar Salud el mismo día, y en iPhone entran aunque el permiso llegue después de la primera lectura */
{ const pas = [1, 2, 3].map(n => ({ startDate: dia(HOY, -n) + 'T17:00:00Z', value: 9000 })), n = p => ev(p, 'Object.keys(paLee()).filter(function(d){return d<today()&&paLee()[d]===9000;}).length');
  for (const plat of ['ios', 'android']) { const A = await equipo({ plat, d: { steps: pas } }); await lee(A); ok(await n(A) === 3, `16) preparación (${plat}): ${await n(A)}`);
    await toca(A, { act: 'hcoff' }); ok(await n(A) === 0, `16) ${plat}: desconectar no borra los pasos`); await toca(A, { act: 'hc' }); await A.waitForTimeout(400); await lee(A); ok(await n(A) === 3, `16) ${plat}: al reconectar no vuelven los pasos de días anteriores: ${await n(A)}`); await cierra(A); }
  const B = await equipo({ plat: 'ios' }); await lee(B); await B.evaluate(s => { H.d.steps = s; }, pas); await lee(B); ok(await n(B) === 3, `16) iPhone: con el permiso tardío no entran los días anteriores: ${await n(B)}`);
  const q = () => B.evaluate(() => H.req.filter(o => o.dataType === 'steps' && o.bucket === 'day' && Date.now() - new Date(o.startDate) > 10 * 864e5).length), q0 = await q(); await lee(B); ok(await q() === q0, '16) iPhone: vuelve a pedir los días anteriores en cada lectura'); await cierra(B); }

/* 17) En el computador no están los pasos de días pasados: no propone «Moverte» ni dice «La semana pasada: 0» a quien sí caminó. Sin Salud en la cuenta, lo propone como siempre */
{ const st = { ...BASE, meals: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ({ d: dia(HOY, -n), t: '12:00', n: 'P', k: 1500, p: 95, c: 10, g: 5 })) }, m = p => ev(p, "prios(addDays(wkMon(today()),-7)).some(function(x){return x.id==='mover';})");
  const uid = 'u_mover', A = await equipo({ uid, st }); await lee(A); await baja(A); const C = await equipo({ plat: '', uid, st: { onb: false } }); await baja(C); ok(await ev(C, 'S.hc.on') && !await m(C), '17) el computador propone moverse sin conocer los pasos'); ok(await m(A), '17) el teléfono deja de proponerlo'); await cierra(A, C);
  const D = await equipo({ plat: '', st }); ok(await m(D), '17) sin Salud en la cuenta deja de proponerlo'); await cierra(D); }

await b.close();
if (fallas.length) { console.error('✘ Noche salud: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Salud: meta por cuenta, cambio de horario, agua de otras apps, sueño, plan sin déficit, último kilo, medicamento e IMC' + (PUB ? ', también con la versión publicada.' : '.'));
