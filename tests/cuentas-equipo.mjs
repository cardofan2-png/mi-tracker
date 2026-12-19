// Candados de los cinco fallos altos del 15-dic: cuentas en un mismo teléfono, salir con la nube caída, permisos retirados, avisos e inventario.
// Uso: node tests/cuentas-equipo.mjs   (requiere playwright con chromium; HTML=ruta prueba otra versión)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const leer = f => readFileSync(f, 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const ACT = leer(process.env.HTML || new URL('../www/index.html', import.meta.url));
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const BASE = { onb: true, lang: 'es', units: 'met', name: 'Ana', legal: true, catLvl: 9, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'using', med: 'Ozempic', mg: '1', freq: 7 } };
const STUB = plat => {
  const H = window.H = { prog: [], canc: [], L: {}, lecturas: 0, peso: 91 }, r = v => new Promise(s => setTimeout(() => s(v), 10));
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: ['steps', 'weight'] }), checkAuthorization: () => r({ readAuthorized: ['steps', 'weight'] }), saveSample: () => r({}),
    readSamples: o => { H.lecturas++; return r({ samples: o.dataType === 'weight' ? [{ startDate: new Date().toISOString(), value: H.peso }] : [] }); }, queryWorkouts: () => r({ workouts: [] }), queryAggregated: o => r({ samples: o.dataType === 'steps' ? [{ value: 7777 }] : [] }) };
  const lis = (e, f) => { (H.L[e] = H.L[e] || []).push(f); return Promise.resolve({ remove() {} }); };
  const LN = { addListener: lis, cancel: o => { H.canc = o.notifications.map(n => n.id); return Promise.resolve(); }, checkPermissions: () => Promise.resolve({ display: 'granted' }), requestPermissions: () => Promise.resolve({ display: 'granted' }), schedule: o => { H.prog = o.notifications.map(n => ({ id: n.id, at: +n.schedule.at })); H.veces = (H.veces || 0) + 1; return Promise.resolve(); } };
  const pl = { Health, LocalNotifications: LN, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) } };
  if (plat) window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
};
// Nube simulada: cuentas + documentos con updateTime
const nube = {}, ver = {}, cuenta = {}, ctl = { estado: 0, demoraPatch: 0, subidas: 0 };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
async function equipo({ plat = '', st = null, uid, html = ACT, init, extra } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-CO', timezoneId: 'America/Bogota' });
  await ctx.route('**/*', async r => { const q = r.request(), u = new URL(q.url()), J = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(o) });
    if (u.href === 'http://localhost/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (/identitytoolkit/.test(u.host)) { const k = u.pathname.split(':')[1], d = JSON.parse(q.postData() || '{}'); if (k === 'sendOobCode') { ctl.correo = (ctl.correo || 0) + 1; return J({}); } const id = 'u_' + String(d.email || 'anon').split('@')[0]; if (k === 'signUp' && cuenta[id]) return J({ error: { message: 'EMAIL_EXISTS' } }, 400); cuenta[id] = 1; return J({ idToken: 'x.' + Buffer.from('{"email_verified":false}').toString('base64') + '.x', email: d.email, localId: id, refreshToken: 'r', expiresIn: '360000' }); }
    if (/firestore/.test(u.host)) { const id = u.pathname.match(/users\/(\w+)/)[1]; if (ctl.estado) return J({ error: { status: 'X' } }, ctl.estado);
      if (q.method() === 'PATCH') { if (ctl.demoraPatch) await new Promise(s => setTimeout(s, ctl.demoraPatch)); const c = u.searchParams.get('currentDocument.updateTime'); if (c && c !== 'v' + (ver[id] || 0)) return J({ error: { status: 'FAILED_PRECONDITION' } }, 400); ver[id] = (ver[id] || 0) + 1; ctl.subidas++; nube[id] = JSON.parse(JSON.parse(q.postData()).fields.state.stringValue); return J({ updateTime: 'v' + ver[id] }); }
      return nube[id] ? J({ updateTime: 'v' + (ver[id] || 0), fields: { state: { stringValue: JSON.stringify(nube[id]) } } }) : J({}, 404); }
    return r.abort(); });
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => { if (!/stub$/.test(e.message)) p.errs.push(e.message); }); await p.addInitScript(STUB, plat); if (init) await p.addInitScript(init);
  await p.addInitScript(a => { if (localStorage.getItem('ini')) return; localStorage.setItem('ini', 1); for (const k in a.extra || {}) localStorage.setItem(k, a.extra[k]); if (a.uid) localStorage.setItem('mt-auth', JSON.stringify({ email: a.uid.slice(2) + '@b.c', uid: a.uid, tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e8 })); if (a.st) localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now() - 1000, uid: a.uid, ...a.st })); }, { uid, st, extra });
  await p.goto('http://localhost/'); await p.waitForTimeout(700); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c), E = p => p.evaluate(() => JSON.parse(localStorage.getItem('mt-state') || '{}'));
const toca = (p, ds, ms = 150) => p.evaluate(ds => { const x = document.createElement('button'); Object.assign(x.dataset, ds); document.body.appendChild(x); x.click(); }, ds).then(() => p.waitForTimeout(ms));
const entra = async (p, quien, modo = 'in') => { await ev(p, `tmp.am='${modo}';modal='auth';render()`); await p.fill('#au-e', quien + '@b.c'); await p.fill('#au-p', 'secreta12'); if (modo === 'up') await p.check('#au-ok'); await p.evaluate(m => document.querySelector(`[data-act=${m}]`).click(), modo === 'up' ? 'signup' : 'signin'); await p.waitForTimeout(1800); };
const sale = async p => { await toca(p, { act: 'logout' }, 900); if (await ev(p, '!!AU')) await toca(p, { act: 'logout' }, 900); };
const come = (p, n) => ev(p, `S.meals.push({d:today(),t:nowT(),n:'${n}',k:100,p:1,c:1,f:1,fi:0});save()`);
const N = s => (s.meals || []).map(m => m.n).sort().join(',');
let hd = 0; const dosis = async p => { await toca(p, { m: 'dose' }); await p.evaluate(t => { document.querySelector('#f-t').value = t; document.querySelector('[data-act=dose]').click(); }, '00:0' + (hd++ % 10)); await p.waitForTimeout(100); }; // cada una a su hora: la misma dosis en el mismo minuto es una sola
const bajar = p => ev(p, 'fbPull()').then(() => p.waitForTimeout(150));
const FOTO = JSON.stringify([{ d: '2026-11-01', img: 'data:image/jpeg;base64,AAAA' }]), CHAT = JSON.stringify([{ role: 'user', content: 'secreto de Ana' }]);

// 1) Otra cuenta en el mismo teléfono: ni Salud, ni chat, ni fotos, ni comidas del dueño; y todo vuelve cuando el dueño entra
for (const plat of ['android', 'ios']) for (const modo of ['up', 'in']) { const t = `1) ${plat}/${modo}: `, A = 'ana' + plat + modo, B = 'beto' + plat + modo;
  if (modo === 'in') nube['u_' + B] = { ...BASE, name: 'Beto', _t: 5, weights: [{ d: '2026-10-01', kg: 80 }], meals: [], hc: { on: true } }, cuenta['u_' + B] = 1; // Beto conectó Salud en SU teléfono
  const p = await equipo({ plat, uid: 'u_' + A, st: { ...BASE, hc: { on: true } }, extra: { 'mt-hk': '1', 'mt-hcg': '["steps","weight"]', 'mt-chat': CHAT, 'mt-photos': FOTO } }); cuenta['u_' + A] = 1;
  await come(p, 'De Ana'); await p.waitForTimeout(1800); ok(N(nube['u_' + A]) === 'De Ana', t + 'preparación: Ana no subió');
  ok((await E(p)).weights.some(w => w.kg === 91), t + 'preparación: no leyó Salud'); await sale(p); await entra(p, B, modo); const l0 = await p.evaluate(() => H.lecturas);
  for (const e of ['resume']) await p.evaluate(e => (H.L[e] || []).forEach(f => f()), e); await p.waitForTimeout(500);
  if (modo === 'up') { await ev(p, `Object.assign(S,${JSON.stringify({ ...BASE, name: 'Beto' })});S.meals=[];save()`); await p.waitForTimeout(300); }
  await come(p, 'De Beto'); await p.waitForTimeout(2000); const nb = JSON.stringify(nube['u_' + B] || {}), s = await E(p);
  ok(!/De Ana|7777|"kg":91/.test(nb) && !/De Ana|7777|"kg":91/.test(JSON.stringify(s)), t + 'los datos del dueño llegaron a la otra cuenta'); ok(N(nube['u_' + B]) === 'De Beto', t + 'se perdió la primera comida: ' + N(nube['u_' + B] || {}));
  ok(await p.evaluate(() => H.lecturas) === 0 && l0 === 0, t + 'leyó la Salud del dueño'); ok(await ev(p, 'chat.length+PH.length') === 0 && !(await p.evaluate(() => localStorage.getItem('mt-chat') || localStorage.getItem('mt-photos'))), t + 've el chat o las fotos del dueño');
  if (modo === 'up') ok(ctl.correo > 0, t + 'no envió el correo de verificación'); ctl.correo = 0;
  await toca(p, { act: 'hc' }, 900); ok((await E(p)).weights.some(w => w.kg === 91), t + 'ni tocando «Conectar» lee Salud'); // decisión expresa
  await sale(p); await entra(p, A); const v = await E(p); ok(N(v) === 'De Ana' && await ev(p, 'chat.length===1&&PH.length===1&&hcOn()'), t + 'al volver, el dueño perdió algo: ' + N(v) + ' ' + await ev(p, '[chat.length,PH.length,hcOn()]')); ok(!p.errs.length, t + p.errs); await p.context().close(); }
// 1b) Borrar los datos de una cuenta no toca lo guardado de la otra
// 1b-bis) Una foto que termina de procesarse justo al cambiar de cuenta no pisa las fotos de la cuenta que vuelve
{ const p = await equipo({ uid: 'u_x2', st: BASE, extra: { 'mt-photos@u_vuelve': FOTO, 'mt-state@u_vuelve': JSON.stringify({ ...BASE, uid: 'u_vuelve' }) } }); await ev(p, "cambiaDueno('u_x2','u_vuelve');PH=[{d:today(),img:'data:image/gif;base64,QQ'}];savePH();0"); await p.waitForTimeout(800); const f = await p.evaluate(() => localStorage.getItem('mt-photos')); ok(f === FOTO, '1b-bis) una foto tardía pisó las de la otra cuenta: ' + f); await p.context().close(); }
{ const p = await equipo({ uid: 'u_x1', st: BASE, extra: { 'mt-photos@u_otro': FOTO } }); await ev(p, 'setAU(null)'); await toca(p, { act: 'delacc' }, 900); const k = await p.evaluate(() => Object.keys(localStorage)); ok(k.includes('mt-photos@u_otro') && !k.includes('mt-auth'), '1b) borrar mis datos: ' + k); await p.context().close(); }
// 1b-ter) Web con dos pestañas: agregar o borrar una foto en una no quita las que agregó la otra, ni revive las que borró; borrar mis datos las borra de verdad
{ const G = c => 'data:image/gif;base64,' + c, R = (d, c) => ({ d, img: G(c) }), p = await equipo({ st: BASE, extra: { 'mt-photos': JSON.stringify([R('2026-10-01', 'AAA1'), R('2026-11-01', 'AAA2'), R('2026-11-02', 'AAA3')]) } }), q = await p.context().newPage(); q.on('pageerror', e => p.errs.push(e.message)); await q.goto('http://localhost/'); await q.waitForTimeout(700);
  const disco = () => p.evaluate(() => JSON.parse(localStorage.getItem('mt-photos') || '[]').map(x => /gif/.test(x.img) ? x.img.slice(-1) : 'n').join('')), ve = t => t.evaluate(() => [...document.querySelectorAll('.ph img')].map(x => /gif/.test(x.src) ? x.src.slice(-1) : 'n').join(''));
  const pon = async t => { const n = (await disco()).split('n').length; await t.setInputFiles('#ph-file', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }); await t.waitForFunction(n => (localStorage.getItem('mt-photos') || '').split('jpeg').length > n, n, { timeout: 5000 }).catch(() => {}); await t.waitForTimeout(100); };
  const quita = async (t, i) => { await t.click(`.ph .x >> nth=${i}`); await t.waitForTimeout(500); await t.click('[data-act=delok]'); await t.waitForTimeout(100); };
  for (const t of [p, q]) await ev(t, "tab='progreso';render()"); await pon(p); ok(await disco() === '123n', '1b-ter) preparación: ' + await disco()); await pon(q); ok(await disco() === '123nn' && await ve(q) === '123nn', '1b-ter) la foto de una pestaña pisó la de la otra: ' + await disco() + ' ' + await ve(q));
  await quita(p, 0); ok(await disco() === '23nn' && await ve(p) === '23nn', '1b-ter) borrar una foto quitó la de la otra pestaña: ' + await disco() + ' ' + await ve(p)); await quita(q, 2); ok(await disco() === '2nn' && await ve(q) === '2nn', '1b-ter) borrar revivió la ya borrada o se llevó otra: ' + await disco() + ' ' + await ve(q));
  await quita(p, 1); ok(await disco() === '2nn' && await ve(p) === '2nn' && !await ev(p, 'modal'), '1b-ter) borrar una que ya no está: ' + await disco() + ' ' + await ve(p));
  await toca(p, { act: 'delacc' }, 900); ok(await disco() === '' && await ve(q) === '' && !await ev(q, 'S.onb||PH.length'), '1b-ter) tras borrar mis datos la otra pestaña sigue con las fotos: ' + await disco() + await ve(q)); /* arranca de cero: ya no hay galería donde agregar otra */ ok(!p.errs.length, '1b-ter) ' + p.errs); await p.context().close(); }
// 1b-quater) Una foto que termina de procesarse justo al borrar mis datos no las vuelve a escribir
{ const p = await equipo({ st: BASE, extra: { 'mt-photos': FOTO } }); await p.evaluate(() => { const x = document.createElement('button'); x.dataset.act = 'delacc'; document.body.appendChild(x); x.click(); window.__ev("savePH();0"); }); await p.waitForTimeout(900); ok(!await p.evaluate(() => localStorage.getItem('mt-photos')), '1b-quater) una foto tardía revivió las borradas'); await p.context().close(); }
// 1b-quinquies) «Borrar mis datos» con otra pestaña abierta: lo borrado no vuelve aunque la otra guarde después, en ese mismo instante o a mitad de la bienvenida
for (const [como, uid, tarde] of [['después'], ['en el mismo instante', , 1], ['a mitad de la bienvenida', , 1], ['con cuenta', 'u_dosp', 1], ['desde la pantalla de error']]) { const t = `1b-quinquies) ${como}: `;
  const p = await equipo({ uid, st: { ...BASE, meals: [{ d: '2026-11-01', t: '08:00', n: 'Secreta', k: 100, p: 1, c: 1, f: 1, fi: 0 }] }, extra: { 'mt-chat': CHAT, 'mt-photos': FOTO, 'mt-state@u_otro': '{"a":1}' } }), q = await p.context().newPage(); q.on('pageerror', e => p.errs.push(e.message)); if (tarde) await q.addInitScript(() => { const f = window.addEventListener; window.addEventListener = function (n) { if (n !== 'storage') f.apply(this, arguments); }; }); /* el aviso no llega a tiempo (pestaña congelada) */ await q.goto('http://localhost/'); await q.waitForTimeout(900); if (uid) cuenta[uid] = 1;
  if (/bienvenida/.test(como)) await ev(q, 'S.onb=false;0');
  ok(/Secreta/.test(JSON.stringify(await ev(q, 'S'))), t + 'preparación: la otra pestaña no tenía los datos');
  if (/error/.test(como)) { await ev(p, "0"); await p.evaluate(() => { mtFail('x'); const x = document.querySelectorAll('button')[1]; x.click(); x.click(); localStorage.setItem('ini', 1); }); } else { if (uid) await ev(p, "modal='delacc';render()"); if (uid) await p.fill('#del-p', 'secreta12'); if (uid) await p.evaluate(() => document.querySelector('[data-act=delacc]').click()); else await toca(p, { act: 'delacc' }, 0).catch(() => {}); }
  await p.waitForFunction(() => !localStorage.getItem('mt-photos'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(tarde ? 0 : 900);
  await ev(q, /bienvenida/.test(como) ? 'obSave();0' : "S.water[today()]=1;save();var c9=JSON.parse(JSON.stringify(S));c9.water[today()]=3;c9.waterT={};c9.waterT[today()]=Date.now()+9;c9.meals=c9.meals.concat([{d:today(),t:'10:00',n:'De la nube',k:1,p:0,c:0,f:0,fi:0}]);if(AU)syAplicar(c9);0").catch(() => {}); await p.waitForTimeout(1200);
  const d = await p.evaluate(() => JSON.stringify(Object.assign({}, localStorage))); ok(!/Secreta|secreto de Ana|"kg":72|AAAA/.test(d), t + 'volvieron los datos borrados: ' + d.slice(0, 300)); ok(/error/.test(como) || /mt-state@u_otro/.test(d), t + 'se llevó lo de otra cuenta');
  for (const x of [p, q]) ok(!/Secreta|"kg":72/.test(JSON.stringify(await ev(x, 'S'))) && !await ev(x, 'chat.length+PH.length') && !await ev(x, 'syNo'), t + (x === p ? 'la pestaña que borró' : 'la otra pestaña') + ' sigue con los datos');
  await ev(q, "Object.assign(S,JSON.parse(JSON.stringify(DEF))," + JSON.stringify({ ...BASE, name: 'Nueva' }) + ");save();0"); ok((await E(q)).name === 'Nueva', t + 'después ya no guarda'); ok(!p.errs.length, t + p.errs); await p.context().close(); }
// 1c) La misma cuenta que sale y vuelve a entrar no pierde nada; quien aún no tenía cuenta conserva lo suyo al crearla
{ const p = await equipo({ st: BASE, extra: { 'mt-chat': CHAT } }); await come(p, 'Sin cuenta'); await entra(p, 'nueva', 'up'); ok(N(nube.u_nueva || {}) === 'Sin cuenta' && await ev(p, 'chat.length') === 1, '1c) crear la cuenta perdió lo registrado antes'); await sale(p); await entra(p, 'nueva'); ok(N(await E(p)) === 'Sin cuenta' && await ev(p, 'chat.length') === 1, '1c) salir y volver a entrar perdió datos'); await p.context().close(); }

// 2) Salir con la nube caída (503, 429, 403), o con una subida lenta: avisa y no se pierde aunque luego entre otra cuenta
for (const e of [503, 429, 403]) { const A = 'caida' + e, p = await equipo({ uid: 'u_' + A, st: BASE }); cuenta['u_' + A] = 1; ctl.estado = e; await come(p, 'Última'); await toca(p, { act: 'logout' }, 900);
  ok(await ev(p, '!!AU') && /Toca otra vez para salir/.test(await p.evaluate(() => document.body.innerText)), `2) ${e}: salió sin avisar`); await toca(p, { act: 'logout' }, 900); ok(await ev(p, '!AU'), `2) ${e}: el segundo toque no sale`);
  ctl.estado = 0; await entra(p, 'otra' + e, 'up'); ok(!/Última/.test(JSON.stringify(await E(p))), `2) ${e}: la otra cuenta ve la comida`); await sale(p); await entra(p, A); await p.waitForTimeout(600); ok(N(nube['u_' + A] || {}) === 'Última', `2) ${e}: lo último se perdió: ` + N(nube['u_' + A] || {})); await p.context().close(); }
{ const p = await equipo({ uid: 'u_lenta', st: BASE }); ctl.demoraPatch = 1200; await come(p, 'Uno'); await ev(p, 'syYa();0'); await p.waitForTimeout(400); await come(p, 'Dos'); await toca(p, { act: 'logout' }, 4200); ok(await ev(p, '!AU') && N(nube.u_lenta) === 'Dos,Uno', '2) subida lenta: salió sin subir lo último: ' + N(nube.u_lenta || {})); ctl.demoraPatch = 0; await p.context().close(); }
{ const p = await equipo({ uid: 'u_bien', st: BASE }); await come(p, 'A'); await toca(p, { act: 'logout' }, 900); ok(await ev(p, '!AU'), '2) con la nube bien pide un segundo toque'); await p.context().close(); }

// 3) Permisos: lo retirado aquí no lo revive otro equipo atrasado, con cualquier hora de estado; y aceptar después sí vale
{ const st = { ...BASE, iaOk2: Date.now() - 9e6, hc: { on: true } }, a = await equipo({ plat: 'android', uid: 'u_perm', st, extra: { 'mt-hcg': '["steps"]' } }), z = await equipo({ plat: 'android', uid: 'u_perm', st, extra: { 'mt-hcg': '["steps"]' } }); await bajar(a); await bajar(z);
  await toca(a, { act: 'aino' }); await toca(a, { act: 'alkal' }); await toca(a, { act: 'hcoff' }); await a.waitForTimeout(1800); await ev(z, `S.meals.push({d:today(),t:nowT(),n:'z',k:1,_id:'z'});S._t=Date.now()+5000;sySnap=syMarca(S,sySnap,S._t);0`); // z estaba sin red y tiene un cambio más nuevo
  await bajar(z); await bajar(a); await bajar(z); for (const [q, n] of [[a, 'quien lo retiró'], [z, 'el otro']]) { const s = await ev(q, '({ia:S.iaOk2||0,kal:!!S.noKal})'); ok(!s.ia && s.kal, `3) ${n}: permiso revivido ` + JSON.stringify(s)); }
  ok(!await ev(a, 'hcOn()'), '3) «Desconectar Salud» se revirtió'); const l = await a.evaluate(() => H.lecturas); await a.evaluate(() => H.L.resume.forEach(f => f())); await a.waitForTimeout(500); ok(await a.evaluate(() => H.lecturas) === l, '3) siguió leyendo Salud'); ok(!nube.u_perm.iaOk2 && nube.u_perm.noKal, '3) la nube no guardó el retiro');
  await toca(z, { act: 'iaok' }); await z.waitForTimeout(1800); await bajar(a); ok(await ev(a, '!!S.iaOk2'), '3) volver a aceptar no llega al otro equipo'); await a.context().close(); await z.context().close(); }

// 4) Avisos: siguen después del tercer día, sin pasar de 64 en iPhone, la dosis siempre entra, y al cambiar de zona horaria se recalculan
for (const plat of ['android', 'ios']) { const supp = plat === 'ios' ? Array.from({ length: 9 }, (_, i) => ({ n: 's' + i, t: '1' + i + ':15' })) : [], p = await equipo({ plat, st: { ...BASE, supp, doses: [{ d: '2026-01-01', t: '08:00' }], tr: { ...BASE.tr, freq: 7 } } });
  await ev(p, `S.doses=[{d:today(),t:'08:00',mg:'1'}];save()`); await p.waitForTimeout(400); const g = await p.evaluate(() => H.prog), canc = await p.evaluate(() => H.canc), dia = x => Math.floor((x.at - Date.now()) / 864e5);
  ok(g.some(x => x.id === 1), `4) ${plat}: falta la dosis`); ok(new Set(g.map(x => x.id)).size === g.length, `4) ${plat}: ids repetidos`); ok(g.every(x => canc.includes(x.id)), `4) ${plat}: avisos que no se cancelan`); ok(!canc.some(i => i >= 500 && i < 510), `4) ${plat}: cancela la alerta de movimiento`);
  if (plat === 'ios') ok(g.length <= 60, '4) iOS: ' + g.length + ' avisos'); else { ok(g.some(x => x.id >= 1000 && x.id < 1020 && dia(x) >= 11) && g.some(x => x.id >= 1020 && x.id < 1040 && dia(x) >= 11), '4) android: se agotan antes de dos semanas'); ok(g.filter(x => dia(x) === 8 && x.id !== 1).length <= 2, '4) android: demasiados avisos a quien no abre la app'); }
  const h = async () => new Date((await p.evaluate(() => H.prog.find(x => x.id === 1).at))).toISOString().slice(11, 16); ok(await h() === '13:00', `4) ${plat}: dosis a otra hora ` + await h());
  await p.evaluate(() => { Date.prototype.getTimezoneOffset = () => -540; }); // aterrizó en Tokio
  const v0 = await p.evaluate(() => H.veces); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(300); ok(await p.evaluate(() => H.veces) > v0, `4) ${plat}: al viajar no se recalculan`); ok(!p.errs.length, '4) ' + p.errs); await p.context().close(); }

// 5) Inventario: dos dosis en dos equipos descuentan dos; contar a mano después manda; sin bucles
{ const st = { ...BASE, inv: { n: 4, exp: '', on: true }, doses: [] }, a = await equipo({ uid: 'u_inv', st }), z = await equipo({ uid: 'u_inv', st }); await bajar(a); await bajar(z);
  
  await ev(a, 'clearTimeout(pushT);sube=function(){};0'); await ev(z, 'sube=function(){};0'); await dosis(a); await z.waitForTimeout(30); await dosis(z); for (let i = 0; i < 3; i++) { await bajar(a); await bajar(z); }
  const n = async p => ev(p, '[S.inv.n,S.doses.length].join()'); ok(await n(a) === '2,2' && await n(z) === '2,2', '5) inventario: ' + await n(a) + ' | ' + await n(z)); const s0 = ctl.subidas; for (let i = 0; i < 5; i++) { await bajar(a); await bajar(z); } ok(ctl.subidas === s0, '5) sube sin parar: ' + (ctl.subidas - s0));
  await dosis(a); await a.waitForTimeout(30); await toca(z, { m: 'inv' }); await z.fill('#f-n', '8'); await z.evaluate(() => document.querySelector('[data-act=inv]').click()); for (let i = 0; i < 2; i++) { await bajar(a); await bajar(z); } ok(await n(a) === '8,3' && await n(z) === '8,3', '5) el conteo a mano no manda: ' + await n(a) + ' | ' + await n(z));
  await dosis(a); await bajar(a); await bajar(z); ok(await n(z) === '7,4', '5) tras contar a mano: ' + await n(z)); await a.context().close(); await z.context().close(); }

// 7) Hallazgos de la revisión externa
// a) Invitado con registros y otra persona entra a su cuenta: se pregunta; «de otra persona» los aparta y vuelven al salir; «son míos» los une y en el perfil manda la cuenta
for (const mio of ['0', '1']) { const B = 'inv' + mio; nube['u_' + B] = { ...BASE, name: 'Beto', _t: 5, weights: [{ d: '2026-09-01', kg: 80 }], meals: [{ d: '2026-12-01', t: '08:00', n: 'De Beto', k: 9 }], hc: { on: true } }; cuenta['u_' + B] = 1;
  const p = await equipo({ plat: 'android', st: { ...BASE, hc: { on: true } }, extra: { 'mt-hcg': '["steps","weight"]', 'mt-chat': CHAT, 'mt-photos': FOTO } }); await come(p, 'Invitada'); await entra(p, B); ok(await ev(p, '!AU') && /De quién son/.test(await p.evaluate(() => document.body.innerText)), '7a) no pregunta de quién son los registros');
  await p.click(`[data-mio="${mio}"]`).catch(() => {}); await p.waitForTimeout(2200); const s = await E(p), nb = JSON.stringify(nube['u_' + B]);
  if (mio === '1') ok(N(s) === 'De Beto,Invitada' && s.name === 'Beto' && N(nube['u_' + B]) === 'De Beto,Invitada' && await ev(p, 'chat.length') === 1, '7a) «son míos» no unió: ' + s.name + ' ' + N(s));
  else { ok(N(s) === 'De Beto' && !/Invitada|"kg":91|7777/.test(nb) && await ev(p, 'chat.length+PH.length') === 0, '7a) se mezcló lo de la otra persona'); await sale(p); await p.waitForTimeout(900); ok(N(await E(p)) === 'Invitada' && await ev(p, 'chat.length===1&&PH.length===1&&hcOn()'), '7a) al salir no volvió lo de la invitada: ' + N(await E(p))); }
  ok(!p.errs.length, '7a) ' + p.errs); await p.context().close(); }
// b) Equipo casi lleno: la Salud del dueño queda bloqueada igual. c) Eliminar la cuenta: la siguiente no lee la Salud
{ nube.u_lleno = { ...BASE, _t: 5, hc: { on: true } }; cuenta.u_lleno = 1; const p = await equipo({ plat: 'android', uid: 'u_duena', st: { ...BASE, hc: { on: true } }, extra: { 'mt-hcg': '["steps"]' } }); await p.waitForTimeout(900); await sale(p);
  await ev(p, `(function(){var o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='mt-state')throw new Error('QuotaExceededError');return o.call(this,k,v);};})()`); await entra(p, 'lleno'); ok(!await ev(p, 'hcOn()'), '7b) sin espacio lee la Salud de la dueña'); await p.context().close(); }
{ const p = await equipo({ plat: 'ios', st: { ...BASE, hc: { on: true } } }); await toca(p, { act: 'delacc' }, 1200); ok(await ev(p, 'hcNo()'), '7c) tras borrar los datos la Salud queda abierta'); await p.context().close(); }
// d) Retirar la IA con el reloj corrido; desconectar con un error de Salud pendiente
{ const p = await equipo({ plat: 'android', uid: 'u_reloj', st: { ...BASE, iaOk2: Date.now() + 36e5, hc: { on: true } }, extra: { 'mt-hcg': '["steps"]' } }); await bajar(p); await toca(p, { act: 'aino' }); await bajar(p); await bajar(p); ok(!await ev(p, 'S.iaOk2'), '7d) el reloj corrido revive el permiso de IA');
  await ev(p, `hcErr='x'`); await toca(p, { act: 'hcoff' }); await p.evaluate(() => H.L.resume.forEach(f => f())); await p.waitForTimeout(600); ok(!await ev(p, 'hcOn()'), '7d) volver a la app reconectó Salud'); await p.context().close(); }
// e) «Usar otra cuenta» al rehacer el plan no pisa lo que subió otro equipo
{ const p = await equipo({ uid: 'u_rehace', st: BASE }); cuenta.u_rehace = 1; await bajar(p); nube.u_rehace.meals = [{ d: '2026-12-10', t: '08:00', n: 'Otro equipo', k: 5, _id: 'oe', _m: 9 }]; ver.u_rehace++; await toca(p, { act: 'reonb' }); await toca(p, { act: 'swacc' }, 1500); ok(nube.u_rehace.onb && N(nube.u_rehace) === 'Otro equipo', '7e) al salir pisó la nube: ' + N(nube.u_rehace)); await p.context().close(); }
// h) Invitada que está rehaciendo el plan: también se pregunta, y no se pierde ni se mezcla nada
for (const mio of ['0', '1']) { const B = 'reh' + mio; nube['u_' + B] = { ...BASE, name: 'Beto', _t: 5, meals: [{ d: '2026-12-01', t: '08:00', n: 'De Beto', k: 9 }] }; cuenta['u_' + B] = 1;
  const p = await equipo({ plat: 'ios', st: { ...BASE, hc: { on: true } }, extra: { 'mt-hk': '1', 'mt-chat': CHAT, 'mt-photos': FOTO } }); await come(p, 'Invitada'); await toca(p, { act: 'reonb' }); await entra(p, B); ok(await ev(p, '!AU') && /De quién son/.test(await p.evaluate(() => document.body.innerText)), '7h) rehaciendo el plan no pregunta');
  await p.click(`[data-mio="${mio}"]`).catch(() => {}); await p.waitForTimeout(2600); const s = await E(p);
  if (mio === '1') ok(N(s) === 'De Beto,Invitada' && s.name === 'Beto' && s.onb && N(nube['u_' + B]) === 'De Beto,Invitada', '7h) «son míos»: ' + s.name + ' ' + N(s) + ' | nube ' + N(nube['u_' + B]));
  else { ok(N(s) === 'De Beto' && await ev(p, 'chat.length+PH.length') === 0 && !await ev(p, 'hcOn()'), '7h) se mezcló: ' + N(s)); await sale(p); await p.waitForTimeout(900); ok(N(await E(p)) === 'Invitada' && await ev(p, 'chat.length===1&&PH.length===1'), '7h) no volvió lo de la invitada: ' + N(await E(p))); }
  const n0 = ctl.subidas; if (mio === '1') for (let i = 0; i < 4; i++) await bajar(p); ok(ctl.subidas === n0, '7h) sube sin parar'); ok(!p.errs.length, '7h) ' + p.errs); await p.context().close(); }
// i) Dos toques seguidos en «Son de otra persona» no pisan lo apartado
for (const ms of [0, 20]) { const B = 'dob' + ms; nube['u_' + B] = { ...BASE, name: 'Beto', _t: 5, meals: [] }; cuenta['u_' + B] = 1; const p = await equipo({ st: BASE }); await come(p, 'Invitada'); await entra(p, B);
  await p.evaluate(ms => { const x = document.querySelector('[data-mio="0"]'), o = document.createElement('button'); Object.assign(o.dataset, { act: 'signin', mio: '0' }); document.body.appendChild(o); x.click(); setTimeout(() => o.click(), ms); }, ms); await p.waitForTimeout(3500); await sale(p); await p.waitForTimeout(900); ok(N(await E(p)) === 'Invitada', `7i) ${ms} ms: se perdió lo de la invitada: ` + N(await E(p))); await p.context().close(); }
// j) Comida sin subir + rehacer el plan + reabrir: no se pierde
{ const p = await equipo({ uid: 'u_rehsub', st: BASE }); cuenta.u_rehsub = 1; await bajar(p); await p.waitForTimeout(400); ctl.estado = 503; await come(p, 'Sin subir'); await p.waitForTimeout(1800); await toca(p, { act: 'reonb' }); await ev(p, 'guarda();0'); ctl.estado = 0; await p.reload(); await p.waitForTimeout(3000); const s = await E(p);
  ok(N(s) === 'Sin subir' && N(nube.u_rehsub) === 'Sin subir', '7j) se perdió: ' + s.onb + ' ' + N(s) + ' | nube ' + N(nube.u_rehsub)); ok(!p.errs.length, '7j) ' + p.errs); await p.context().close(); }
// k) Red colgada al entrar: avisa a los 20 s, deja reintentar y la respuesta tardía no entra
{ const p = await equipo({ st: { onb: false } }); cuenta.u_colg = 1; nube.u_colg = { ...BASE, _t: 5 }; await p.evaluate(() => { const f = window.fetch, t = window.setTimeout; window.__f = f; window.setTimeout = (a, ms, ...z) => t(a, ms === 2e4 ? 1500 : ms, ...z); window.fetch = (u, o) => /signInWithPassword/.test(u) ? new Promise(s => { window.__tarde = () => s(f(u, o)); }) : f(u, o); });
  await entra(p, 'colg'); ok(await ev(p, '!AU&&!auEsp') && !/Entrando/.test(await p.evaluate(() => document.querySelector('#au-msg').textContent)), '7k) la red colgada deja el botón bloqueado'); await p.evaluate(() => window.__tarde()); await p.waitForTimeout(500); ok(await ev(p, '!AU'), '7k) entró con la respuesta tardía');
  await p.evaluate(() => { window.fetch = window.__f; }); await entra(p, 'colg'); ok(await ev(p, '!!AU'), '7k) no deja reintentar'); await p.context().close(); }
// f) Apagar los avisos mientras se programan no deja ninguno vivo
{ const p = await equipo({ plat: 'android', st: BASE }); await p.waitForTimeout(400); await ev(p, `H.prog=[];canales=function(){return new Promise(function(r){setTimeout(r,80);});};save();S.notif=false;save();0`); await p.waitForTimeout(400); ok((await p.evaluate(() => H.prog.length)) === 0, '7f) avisos vivos tras apagarlos'); await p.context().close(); }
// g) Una dosis en otro equipo no anula un conteo a mano anterior
{ const st = { ...BASE, inv: { n: 4, exp: '', on: true }, doses: [] }, a = await equipo({ uid: 'u_cont', st }), z = await equipo({ uid: 'u_cont', st }); await bajar(a); await bajar(z); await ev(a, 'sube=function(){};0'); await ev(z, 'sube=function(){};0');
  await toca(a, { m: 'inv' }); await a.fill('#f-n', '8'); await a.evaluate(() => document.querySelector('[data-act=inv]').click()); await a.waitForTimeout(60); await dosis(z); for (let i = 0; i < 3; i++) { await bajar(a); await bajar(z); } const n = [await ev(a, 'S.inv.n'), await ev(z, 'S.inv.n')]; ok(n.join() === '7,7', '7g) conteo y dosis: ' + n); await a.context().close(); await z.context().close(); }

// 6) Convivencia con la versión publicada (VIEJA=ruta de su index.html): en 10 ciclos quietos no hay bucle (una subida suelta ya pasaba entre la 1.158 y la 1.188)
if (process.env.VIEJA) for (const caso of ['permiso', 'inventario', 'ambos']) { const uid = 'u_mix' + caso, st = { ...BASE, iaOk2: Date.now() - 9e6, inv: { n: 4, exp: '', on: true }, doses: [] }, a = await equipo({ uid, st }), v = await equipo({ uid, st, html: leer(process.env.VIEJA) }); await bajar(a); await bajar(v);
  await ev(a, 'sube=function(){};0'); await ev(v, 'sube=function(){};0'); 
  if (caso !== 'inventario') await toca(a, { act: 'aino' }); if (caso !== 'permiso') { await dosis(a); await dosis(v); } await come(v, 'vieja'); for (let i = 0; i < 4; i++) { await bajar(a); await bajar(v); } const s0 = ctl.subidas; for (let i = 0; i < 10; i++) { await bajar(a); await bajar(v); }
  ok(ctl.subidas - s0 <= 1, `6) ${caso}: bucle con la versión publicada, ${ctl.subidas - s0} subidas`); if (caso !== 'inventario') ok(!await ev(a, 'S.iaOk2'), `6) ${caso}: la versión vieja revivió el permiso`); if (caso !== 'permiso') ok(await ev(a, 'S.doses.length') === 2, `6) ${caso}: se perdió una dosis`); await a.context().close(); await v.context().close(); }
await b.close();
if (fallas.length) { console.error('✘ Cuentas y equipos: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Cuentas y equipos: cambio de cuenta, salida con la nube caída, permisos retirados, avisos e inventario' + (process.env.VIEJA ? ', con la versión publicada.' : '.'));
