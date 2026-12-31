// Medidas del mismo día que se borraban entre sí, y pesos de Salud borrados que volvían solos (16-dic).
// Uso: node tests/medianos-medidas.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const D = '2026-12-10', J = JSON.stringify, dia = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
const BASE = { uid: 'u1', onb: true, lang: 'es', units: 'met', name: 'M', legal: true, catLvl: 9, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 75 }], tr: { stage: 'none' }, hc: { on: true } };
let nube = null, v = 0, subidas = 0; // una cuenta, varios equipos
const STUB = dia => { const r = x => Promise.resolve(x), g = ['weight', 'steps']; window.PESO = 72;
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: g }), checkAuthorization: () => r({ readAuthorized: g }), saveSample: () => r({}), queryWorkouts: () => r({ workouts: [] }), queryAggregated: () => r({ samples: [] }),
    readSamples: o => r({ samples: o.dataType === 'weight' && window.PESO ? [{ startDate: dia + 'T15:00:00Z', value: window.PESO }] : [] }) };
  const pl = { Health, App: { addListener: () => r({ remove() {} }), getLaunchUrl: () => r({ url: '' }) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true }); };
async function equipo(st = {}, cuenta = true) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota' })).newPage(); p.errs = []; p.on('pageerror', e => { if (!/stub$/.test(e.message)) p.errs.push(e.message); });
  await p.route('**/*', r => { const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, R = (o, s = 200) => r.fulfill({ status: s, headers: h, contentType: 'application/json', body: J(o) });
    if (q.url() === 'http://localhost/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }); if (/securetoken/.test(q.url())) return R({ id_token: 'x.e30.x', refresh_token: 'r', expires_in: '3600' }); if (!/firestore/.test(q.url())) return r.abort(); if (q.method() === 'OPTIONS') return R({});
    if (q.method() === 'PATCH') { nube = JSON.parse(q.postData()); v++; subidas++; return R({ updateTime: 'v' + v }); } return nube ? R({ ...nube, updateTime: 'v' + v }) : R({}, 404); });
  await p.addInitScript(STUB, dia);
  await p.addInitScript(([s, c]) => { if (localStorage.getItem('mt-state')) return; localStorage.setItem('mt-hk', '1'); localStorage.setItem('mt-hcg', '["weight","steps"]'); if (c) localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.c', uid: 'u1', tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e8 })); localStorage.setItem('mt-state', JSON.stringify(s)); }, [{ _t: Date.now(), ...BASE, ...st }, cuenta]);
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev); await p.waitForTimeout(700); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c), lee = p => ev(p, 'hcSync()').then(() => p.waitForTimeout(50)), baja = p => ev(p, 'fbPull()').then(() => p.waitForTimeout(250));
// Esperas por lo que pasa, no por tiempo fijo: con la máquina cargada 1,8 s no siempre alcanzaban
const espera = p => p.waitForFunction(() => window.__ev('!pushT&&!fbPullP'), null, { polling: 50 }); // terminó la subida programada por save()
const quieto = async (...L) => { for (let i = 0; i < 10; i++) { const n = subidas; for (const q of L) { await espera(q); await baja(q); } if (subidas === n && !(await Promise.all(L.map(q => ev(q, 'syDebe()')))).includes(true)) return; } ok(false, 'Nube: tras 10 vueltas siguen subiendo'); }; // al día: nada por subir. Un bucle de verdad nunca llega aquí
const kg = (p, d = dia) => ev(p, `S.weights.filter(function(w){return w.d==='${d}';}).map(function(w){return w.kg;}).join()`);
const borra = async (p, d = dia) => { await ev(p, `modal=null;tab='progreso';render()`); await p.evaluate(i => { document.querySelector(`[data-del=weights][data-i="${i}"]`).click(); document.querySelector('[data-act=delok]').click(); }, d); };
const llena = async (p, m, act, o) => { await ev(p, `modal='${m}';render()`); await p.evaluate(([a, o]) => { for (const k in o) document.getElementById(k).value = o[k]; document.querySelector(`[data-act=${a}]`).click(); }, [act, o]); await p.waitForTimeout(80); };

/* 1) Medidas y báscula: lo nuevo pisa solo lo escrito, y cuenta como cambio para la nube */
let p = await equipo({ hc: {} }, false);
for (const [L, m, act, uno, dos, esp] of [['meas', 'meas', 'meas', { 'ms-cin': '80', 'ms-cad': '100' }, { 'ms-cad': '99', 'ms-pec': '90' }, { cin: 80, cad: 99, pec: 90 }],
  ['body', 'bodyrev', 'bodysave', { 'bd-fat': '30', 'bd-mus': '40' }, { 'bd-mus': '41', 'bd-wat': '50' }, { fat: 30, mus: 41, wat: 50 }]]) {
  await llena(p, m, act, { 'f-d': D, ...uno }); const viejo = await ev(p, 'JSON.stringify(S)'), m0 = await ev(p, `S.${L}[0]._m`);
  await llena(p, m, act, { 'f-d': D, ...dos }); await llena(p, m, act, { 'f-d': '2026-12-11', ...uno }); const r = await ev(p, `S.${L}`), x = r.find(y => y.d === D);
  ok(r.length === 2 && J(Object.keys(esp).map(k => x[k])) === J(Object.values(esp)), `${L}: perdió campos del mismo día: ${J(r)}`); ok(x._m > m0, L + ': editar no se marcó como cambio');
  const u = await ev(p, `[syFusion(S,${viejo}),syFusion(${viejo},S)].map(function(s){return s.${L}.filter(function(y){return y.d==='${D}';})[0];})`); ok(u.every(y => J(Object.keys(esp).map(k => y[k])) === J(Object.values(esp))), L + ': la copia vieja de otro equipo ganó: ' + J(u)); }
// Se borra el registro que se tocó, aunque la lista haya cambiado desde que se dibujó (sincronización)
const tocar = L => p.evaluate(L => { window.__ev(L === 'weights' ? "S.weights.unshift({d:'2026-09-01',kg:80})" : "S.doses.unshift({_id:'x0',d:'2026-09-01',t:'08:00',med:'Wegovy',mg:'1'})"); document.querySelector(`[data-del=${L}]`).click(); document.querySelector('[data-act=delok]').click(); }, L);
await ev(p, `S.weights=[{d:'2026-10-01',kg:75}];S.doses=[{_id:'x1',d:'2026-10-01',t:'08:00',med:'Wegovy',mg:'1'}];modal=null;tab='progreso';render()`); await tocar('weights'); ok(await ev(p, 'S.weights.map(function(x){return x.kg;}).join()') === '80', 'Borró otro peso');
ok(await ev(p, "S._del['escr:2026-10-01']>0&&!S._del['escr:2026-09-01']"), 'Borrar un peso escrito a mano no dejó la marca escr: de ese día');
await ev(p, `S.tr.stage='using';planSub='trat';tab='plan';render()`); await tocar('doses'); ok(await ev(p, 'S.doses.map(function(x){return x._id;}).join()') === 'x0', 'Borró otra dosis');
ok(!p.errs.length, 'Errores: ' + p.errs); await p.context().close();

/* 2) Peso de Salud borrado: no vuelve aquí, ni al reabrir, ni desde otro equipo */
const A = await equipo(); await lee(A); ok(await kg(A) === '72', 'preparación: no importó el peso'); await espera(A); await baja(A); const B = await equipo(); await baja(B); ok(await kg(B) === '72', 'preparación: B sin el peso');
await borra(A); ok(await kg(A) === '', 'preparación: no se borró'); ok(await ev(A, `!S._del['escr:${dia}']`), 'Borrar un peso de Salud dejó la marca escr: (es solo para lo escrito a mano)'); await lee(A); ok(await kg(A) === '', 'Salud: el peso borrado volvió en la siguiente lectura: ' + await kg(A));
await espera(A); await lee(B); await baja(B); await lee(B); await baja(B); ok(await kg(B) === '', 'Salud: volvió en el otro equipo: ' + await kg(B));
// C lo leyó de Salud DESPUÉS del borrado y sin haber visto la nube: tampoco lo revive
const C = await equipo({ weights: [{ d: '2026-10-01', kg: 75 }, { d: dia, kg: 72, src: 'hc', _m: Date.now() + 5000 }] }); await baja(C); ok(await kg(C) === '', 'Salud: lo revivió un equipo que no sabía del borrado: ' + await kg(C));
await espera(A); for (const q of [A, B, C]) await baja(q); // se ponen al día
const huella = () => Promise.all([A, B, C].map(q => ev(q, 'JSON.stringify([S.weights,S._del])'))), h0 = J(await huella());
for (const q of [A, B, C, A, B, C]) { await lee(q); await baja(q); } const h1 = J(await huella()); ok(h1 === h0, `Nube: pesos o marcas cambian en cada vuelta: ${h0} → ${h1}`); // la hora de lectura (hc.last) sí se sube
await quieto(A, B, C); const s0 = subidas; for (const q of [A, B, C, A, B, C]) await baja(q); ok(subidas === s0, 'Nube: los equipos se suben en bucle: ' + (subidas - s0)); ok(await kg(A) + await kg(B) + await kg(C) === '', 'Salud: volvió tras varias vueltas');
await A.reload(); await A.waitForFunction(() => window.__ev); await A.waitForTimeout(700); await lee(A); ok(await kg(A) === '', 'Salud: volvió al reabrir la app');
// Un valor distinto en Salud sí entra y llega a todos; que Salud lo corrija no es un borrado
for (const n of [73, 73.5]) { for (const q of [A, B, C]) await q.evaluate(n => { window.PESO = n; }, n); await lee(A); ok(await kg(A) === String(n), `Salud: no entró el valor distinto ${n}: ` + await kg(A)); await ev(A, 'save()'); await espera(A); await baja(B); ok(await kg(B) === String(n), `Nube: ${n} no llegó al otro equipo: ` + await kg(B)); }
ok(await ev(A, `!S._del['hc:${dia}:73']`), 'Salud: corregir el valor se anotó como borrado');
// Borrado y escrito a mano, con el mismo número: se queda
await borra(A); await llena(A, 'weight', 'weight', { 'f-d': dia }); const mano = await kg(A); await lee(A); await espera(A); await baja(B); await lee(B); ok(mano && await kg(A) === mano && await kg(B) === mano, 'A mano: se perdió: ' + [mano, await kg(A), await kg(B)]);
const w = (k, m, hc) => J({ _t: m, _del: {}, weights: [{ d: D, kg: k, _m: m, ...(hc ? { src: 'hc' } : {}) }] }), del = J({ _t: 5, _del: { ['weights:' + D]: 100, ['hc:' + D + ':72']: 100 }, weights: [] });
const f = await ev(A, `(function(){var D=${del},une=function(a,b){return [syFusion(a,b),syFusion(b,a)].map(function(s){return s.weights.map(function(x){return x.kg;}).join();}).join('|');},con=function(x){x._del=D._del;return x;};
  return [une(D,${w(72, 900, 1)}),une(D,${w(72, 900)}),une(D,${w(73, 900, 1)}),une(con(${w(73, 800, 1)}),${w(72, 900, 1)}),une(con(${w(70, 800)}),${w(72, 900, 1)})];})()`);
ok(J(f) === J(['|', '72|72', '73|73', '73|73', '70|70']), 'Fusión: ' + J(f));
// Auditoría externa: una importación vieja de Salud no se lleva el peso escrito a mano en otro equipo; borrarlo a mano sí manda
const g2 = await ev(A, `(function(){var k='weights:${D}',h='hc:${D}:72',del={};del[k]=100;del[h]=100;var H=function(m){return {d:'${D}',kg:71,_m:m};},
  nube=syFusion({_t:300,_del:{},weights:[{d:'${D}',kg:72,src:'hc',_m:300}]},{_t:100,_del:del,weights:[]}),a={_t:200,_del:JSON.parse(JSON.stringify(del)),weights:[H(200)]},kg=function(s){return s.weights.map(function(x){return x.kg;}).join();},
  r=syFusion(a,nube),r2=syFusion(nube,a),b=JSON.parse(JSON.stringify(nube));b._del[k]=400;return [kg(nube),kg(r),kg(r2),syCan(r)===syCan(syFusion(r,r2)),kg(syFusion(a,b))];})()`);
ok(J(g2) === J(['', '71', '71', true, '']), 'Peso a mano contra importación vieja: ' + J(g2));
// Segunda auditoría: el borrado de la persona es siempre entero (no pasa por automático) y un equipo atrasado no revive lo que ella borró
const g4 = await ev(A, `(function(){var k='weights:${D}',s={_t:1,_del:{},weights:[{d:'${D}',kg:71,_m:9e15/1000+.5}]},sn=syMarca(s,null,1);s.weights=[];syMarca(s,sn,2);
  var del={};del['hc:${D}:72']=150;del[k]=200;var n=syFusion({_t:200,_del:del,weights:[]},{_t:300,_del:{},weights:[{d:'${D}',kg:72,src:'hc',_m:300}]}),r=syFusion(n,{_t:100,_del:{},weights:[{d:'${D}',kg:71,_m:100}]});
  var c=JSON.parse(JSON.stringify(S));delete c.meas;c._t=S._t+50;S.meas=[{d:'${D}',cin:80,_m:1}];syAplicar(c);return [s._del[k]%1,r.weights.length,S._t>c._t];})()`);
ok(J(g4) === J([0, 0, true]), 'Borrado de la persona o empate de hora con la nube: ' + J(g4));
// Medidas y báscula del mismo día en dos equipos sin red: se unen, gana lo más nuevo, los dos llegan a lo mismo y no revive lo borrado
for (const L of ['meas', 'body']) { const g3 = await ev(A, `(function(){var x=function(t,o,del){var s={_t:t,_del:del||{}};s.${L}=o?[Object.assign({d:'${D}',_m:t},o)]:[];return s;},c=function(s){return s.${L}.map(function(r){return [r.a,r.b,r.c].join('/');}).join();},
  a=x(100,{a:1,b:2}),b=x(200,{b:3,c:4}),r=syFusion(a,b),q=syFusion(b,a),del={};del['${L}:${D}']=150;return [c(r),c(q),syCan(syFusion(r,q))===syCan(r)&&syFusion(r,q).${L}[0]._m===r.${L}[0]._m,c(syFusion(a,x(200,{b:3},del))),c(syFusion(x(100,{a:1}),x(100,{a:2})))===c(syFusion(x(100,{a:2}),x(100,{a:1})))];})()`);
  ok(J(g3) === J(['1/3/4', '1/3/4', true, '/3/', true]), L + ' entre equipos: ' + J(g3)); }
/* 3) Peso A MANO borrado con otro peso en Salud ese día: no vuelve el de la mano (pasaba con un solo teléfono, al leer Salud antes de subir el borrado) */
// A, B y C siguen abiertos y bajan la nube cada minuto: si la prueba pasaba de 60 s, sus borrados llegaban a la nube de E («quedó vacío», «sube en bucle»). Se quedan sin red
for (const q of [A, B, C]) await q.route(/firestore/, r => r.abort());
for (const [mano, salud, esp] of [[71, 72, '72'], [72, 72, ''], [71.985 /* 158,7 lb */, 72, '']]) { nube = null; const E = await equipo({ weights: [{ d: '2026-10-01', kg: 75 }, { d: dia, kg: mano }] }), t = `A mano ${mano} y Salud ${salud}: `; await E.evaluate(n => { window.PESO = n; }, salud);
  await lee(E); await ev(E, 'save()'); await espera(E); ok(await kg(E) === String(mano) && J(nube).includes(String(mano)), t + 'preparación: no subió'); await borra(E); await lee(E); await baja(E); ok(await kg(E) === esp, t + 'tras borrarlo quedó ' + await kg(E));
  await espera(E); await lee(E); await baja(E); await E.reload(); await E.waitForFunction(() => window.__ev); await E.waitForTimeout(700); await lee(E); await baja(E); ok(await kg(E) === esp, t + 'volvió al reabrir: ' + await kg(E));
  await quieto(E); const n0 = subidas; for (let i = 0; i < 5; i++) await baja(E); ok(subidas === n0, t + 'sube en bucle'); if (mano === 71) { await llena(E, 'weight', 'weight', { 'f-d': dia }); const m = await kg(E); await lee(E); await baja(E); ok(m && await ev(E, `!S.weights.filter(function(w){return w.d==='${dia}';})[0].src`) && await kg(E) === m, t + 'escrito otra vez, no se quedó'); }
  ok(!E.errs.length, 'Errores: ' + E.errs); await E.context().close(); }
const g5 = await ev(A, `(function(){return ['weights','sleep'].map(function(L){var e=function(t,del,r){var s={_t:t,_del:del};s[L]=r;return s;},k={},c=function(a,b){return [syFusion(a,b),syFusion(b,a)].map(function(s){return s[L].map(function(x){return x.kg+(x.src||'');}).join();}).join('|');};k[L+':${D}']=200;
  var M=function(m){return {d:'${D}',kg:71,_m:m};},H=function(m){return {d:'${D}',kg:72,src:'hc',_m:m};};return [c(e(201,k,[H(201)]),e(100,{},[M(100)])),c(e(201,k,[H(201)]),e(300,{},[M(300)])),c(e(201,{},[H(201)]),e(100,{},[M(100)])),c(e(201,k,[H(150)]),e(100,{},[M(100)]))];});})()`);
ok(J(g5) === J(Array(2).fill(['72hc|72hc', '71|71', '71|71', '|'])), 'A mano borrado contra Salud: ' + J(g5));
// Con la marca automática (,5) encima, el borrado de la persona queda en «mano:» y también cuenta
const g6 = await ev(A, `(function(){var D='${D}',del={};del['weights:'+D]=250.5;del['mano:'+D]=200;del['hc:'+D+':72']=250;var f=function(m){var a={_t:300,_del:del,weights:[{d:D,kg:73,src:'hc',_m:300}]},b={_t:100,_del:{},weights:[{d:D,kg:71,_m:m}]};return [syFusion(a,b),syFusion(b,a)].map(function(s){return s.weights.map(function(x){return x.kg;}).join();}).join('|');};return [f(150),f(220)];})()`);
ok(J(g6) === J(['73|73', '71|71']), 'A mano borrado, con marca automática: ' + J(g6));
for (const q of [A, B, C]) ok(!q.errs.length, 'Errores: ' + q.errs);
await b.close();
if (fallas.length) { console.error('✘ Medidas y Salud:\n' + fallas.map(x => '  - ' + x).join('\n')); process.exit(1); }
console.log('✔ Medidas y Salud: todo bien.');
