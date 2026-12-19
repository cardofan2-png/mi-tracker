// Candados de dos fallos medianos: lo que Perfil dice de la nube y los ayunos de 0 h.
// Uso: node tests/medianos-sesion.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const BASE = { _t: 5, uid: 'u_ana', onb: true, lang: 'es', units: 'met', name: 'Ana', legal: true, catLvl: 9, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'none' } };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
// Nube simulada. ctl.token: error al renovar la sesión ('RED' = sin conexión) · ctl.estado: error de Firestore · ctl.demora: subida lenta
async function abrir(ctl, st = {}, sesion = true) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota' })).newPage(); let v = 0; ctl.nube = null; p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.route('**/*', async r => { const q = r.request(), u = new URL(q.url()), J = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: cors, body: JSON.stringify(o) });
    if (u.href === 'http://localhost/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (/securetoken/.test(u.host)) return ctl.token === 'RED' ? r.abort() : ctl.token ? J({ error: { message: ctl.token } }, 400) : J({ id_token: 'x.e30.x', refresh_token: 'r2', expires_in: '3600' });
    if (/identitytoolkit/.test(u.host)) return J({ idToken: 'x.e30.x', email: 'ana@b.c', localId: 'u_ana', refreshToken: 'r3', expiresIn: '3600' });
    if (/firestore/.test(u.host)) { if (ctl.estado) return J({}, ctl.estado);
      if (q.method() === 'PATCH') { if (ctl.demora) await new Promise(s => setTimeout(s, ctl.demora)); ctl.nube = JSON.parse(JSON.parse(q.postData()).fields.state.stringValue); return J({ updateTime: 'v' + ++v }); }
      return ctl.nube ? J({ updateTime: 'v' + v, fields: { state: { stringValue: JSON.stringify(ctl.nube) } } }) : J({}, 404); }
    return r.abort(); });
  await p.addInitScript(([st, s]) => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); if (localStorage.getItem('mt-state')) return; localStorage.setItem('mt-state', JSON.stringify(st)); if (s) localStorage.setItem('mt-auth', JSON.stringify({ email: 'ana@b.c', uid: 'u_ana', tok: 'x.e30.x', ref: 'r', exp: 1 })); }, [{ ...BASE, ...st }, sesion]);
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev && document.querySelector('nav')); await p.evaluate(() => { document.querySelector('nav [data-tab=perfil]').click(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c);
const fila = p => p.evaluate(() => [...document.querySelectorAll('.srow')].find(x => /Cuenta y respaldo|Account|Conta/.test(x.innerText)).innerText);
const llega = (p, re) => p.waitForFunction(s => [...document.querySelectorAll('.srow')].some(x => /ana@b\.c/.test(x.innerText) && new RegExp(s).test(x.innerText)), re.source, { timeout: 6000 }).then(() => true, () => false);
const come = (p, n) => ev(p, `S.meals.push({d:today(),t:nowT(),n:'${n}',k:100,p:1,c:1,f:1,fi:0});save()`);
const BIEN = /Sincronizado en la nube/, FALTA = /Hay cambios sin subir/, CADUCO = /Tu sesión caducó/;

// 1) Con la nube bien dice «Sincronizado»; una subida normal (lenta) no alarma; si la nube falla lo dice, y al volver se corrige solo
{ const ctl = {}, p = await abrir(ctl); ok(await llega(p, BIEN), '1) con la nube bien no dice «Sincronizado»: ' + await fila(p));
  ctl.demora = 1200; await p.evaluate(() => { window.vistos = []; setInterval(() => { const x = [...document.querySelectorAll('.srow')].find(x => /ana@b/.test(x.innerText)); if (x && vistos.at(-1) !== x.innerText) vistos.push(x.innerText); }, 30); });
  await come(p, 'Uno'); ok(!BIEN.test(await fila(p)), '1) dice «Sincronizado» antes de subir'); await p.waitForTimeout(3600); const vistos = (await p.evaluate(() => vistos)).join('|');
  ok(!FALTA.test(vistos) && !CADUCO.test(vistos), '1) alarma durante una subida normal: ' + vistos); ok(BIEN.test(await fila(p)), '1) tras subir no vuelve a «Sincronizado»: ' + await fila(p));
  ctl.demora = 0; ctl.estado = 503; await come(p, 'Dos'); ok(await llega(p, FALTA), '1) la nube falla y Perfil dice: ' + await fila(p)); ok(!await p.$('.srow [data-m=auth]'), '1) pide entrar por un fallo de la nube');
  // Quien escribe no pierde su texto cuando el estado cambia
  await p.evaluate(() => { const i = document.createElement('input'); i.id = 'esc'; document.querySelector('.wrap').prepend(i); i.focus(); i.value = 'a medias'; }); ctl.estado = 0; await ev(p, 'syUlt=0;fbPull()');
  ok(await llega(p, BIEN), '1) la nube volvió y Perfil dice: ' + await fila(p)); ok(await p.evaluate(() => document.activeElement.id === 'esc' && document.activeElement.value === 'a medias'), '1) redibujó encima de quien escribía');
  ok(!p.errs.length, '1) ' + p.errs); await p.context().close(); }

// 2) Sin red al renovar la sesión no es sesión caducada
{ const ctl = { token: 'RED' }, p = await abrir(ctl); ok(await llega(p, /No pude conectar con la nube/), '2) sin red Perfil dice: ' + await fila(p)); ok(!await p.$('.srow [data-m=auth]'), '2) sin red pide entrar de nuevo'); await p.context().close(); }

// 3) Sesión rechazada por Firebase: lo dice, y volver a entrar sube lo que faltaba sin perder nada
for (const e of ['TOKEN_EXPIRED', 'INVALID_REFRESH_TOKEN', 'USER_DISABLED', 'USER_NOT_FOUND']) { const ctl = { token: e }, p = await abrir(ctl); ok(await llega(p, CADUCO), `3) ${e}: Perfil dice: ` + await fila(p));
  if (e === 'TOKEN_EXPIRED' && await p.$('.srow [data-m=auth]')) { await come(p, 'Sin subir'); ctl.nube = { ...BASE, meals: [{ d: '2026-12-01', t: '08:00', n: 'De la nube', k: 1, _id: 'n1', _m: 5 }] };
    await p.click('.srow [data-m=auth]'); ok(await p.inputValue('#au-e') === 'ana@b.c', '3) no trae el correo escrito'); await p.fill('#au-p', 'secreta12'); await p.click('[data-act=signin]'); ok(await llega(p, BIEN), '3) tras entrar Perfil dice: ' + await fila(p));
    const n = s => (s.meals || []).map(m => m.n).sort().join(); ok(n(ctl.nube) === 'De la nube,Sin subir' && n(await ev(p, 'S')) === 'De la nube,Sin subir', '3) volver a entrar perdió registros: ' + n(ctl.nube)); }
  ok(!p.errs.length, '3) ' + p.errs); await p.context().close(); }

// 4) Ayuno: uno de 0 h no se guarda, uno corto real sí; los 0 h viejos no rompen la racha ni bajan el promedio
{ const p = await abrir({}, { fastLog: [{ d: '2026-12-01', h: 16, g: 16 }, { d: '2026-12-02', h: 18, g: 16 }, { d: '2026-12-02', h: 0, g: 16 }] }, false);
  await ev(p, `tab='plan';planSub='ayuno';render()`); const t = await p.evaluate(() => [...document.querySelectorAll('.tb')].map(x => x.innerText).join()); ok(t === '2,17 h', '4) racha y promedio con un 0 h viejo: ' + t);
  const fin = async ms => { await ev(p, `S.fast={st:Date.now()-${ms},h:16};tab='plan';planSub='ayuno';render()`); await p.click('[data-act=faststop]'); return ev(p, `[S.fastLog.length,S.fast,S.fastLog[S.fastLog.length-1].h]`); };
  let r = await fin(1000); ok(r[0] === 3 && r[1] === null, '4) guardó un ayuno de 0 h: ' + r); ok(/no se guardó/.test(await p.evaluate(() => document.body.innerText)), '4) no avisa que no lo guardó');
  r = await fin(30 * 6e4); ok(r[0] === 4 && r[2] === .5, '4) no guardó un ayuno corto real: ' + r); ok(!p.errs.length, '4) ' + p.errs); await p.context().close(); }

// 5) El mismo ayuno terminado en dos equipos queda una sola vez, con la primera hora en que se terminó; dos ayunos distintos se conservan
for (const orden of ['AB', 'BA']) { const ctl = {}, A = await abrir(ctl), B = await abrir(ctl), st = Date.now() - 16 * 36e5, fin = async (p, st) => { await ev(p, `S.fast={st:${st},h:16};modal=null;tab='plan';planSub='ayuno';render()`); await p.click('[data-act=faststop]'); }, une = p => ev(p, 'clearTimeout(pushT);fbPull()');
  ctl.estado = 503; await B.clock.setSystemTime(Date.now() + 2 * 36e5); await fin(A, st); await fin(B, st); ctl.estado = 0; // sin nube: cada uno termina por su lado, B dos horas después
  const P = orden === 'AB' ? [A, B] : [B, A]; for (let i = 0; i < 3; i++) for (const p of P) await une(p);
  const ve = s => (s.fastLog || []).map(x => x.h).join(); for (const [n, s] of [['A', await ev(A, 'S')], ['B', await ev(B, 'S')], ['nube', ctl.nube]]) ok(ve(s) === '16', `5) ${orden}: un ayuno terminado en dos equipos queda en ${n} como: ${ve(s)} h`);
  ok(await ev(B, `tab='plan';planSub='ayuno';render();document.querySelector('.tb').innerText`) === '1', `5) ${orden}: la racha lo cuenta dos veces`);
  let subidas = 0; for (const p of P) p.on('request', r => { if (r.method() === 'PATCH') subidas++; }); for (let i = 0; i < 10; i++) for (const p of P) await une(p); ok(!subidas, `5) ${orden}: sube en bucle (${subidas})`);
  await fin(A, st - 36e5); for (const p of [A, B, A]) await une(p); ok(ve(ctl.nube).split(',').length === 2, `5) ${orden}: dos ayunos distintos no quedan los dos: ` + ve(ctl.nube));
  for (const p of P) { ok(!p.errs.length, '5) ' + p.errs); await p.context().close(); } }

// 6) Un equipo sin red termina tarde el ayuno viejo: el ayuno nuevo que ya corre en el otro no se pierde; y el que de verdad terminó no vuelve
for (const orden of ['AB', 'BA']) { const ctl = {}, st = Date.now() - 16 * 36e5, ini = { fast: { st, h: 16 }, _kt: {} }, A = await abrir(ctl, ini), B = await abrir(ctl, ini), P = orden === 'AB' ? [A, B] : [B, A], une = p => ev(p, 'clearTimeout(pushT);fbPull()');
  const ve = async () => JSON.stringify([await ev(A, '(S.fast||{}).st||0'), await ev(B, '(S.fast||{}).st||0'), (ctl.nube.fast || {}).st || 0]), fin = async p => { await ev(p, `modal=null;tab='plan';planSub='ayuno';render()`); await p.click('[data-act=faststop]'); };
  for (let i = 0; i < 2; i++) for (const p of P) await une(p); ok(await ve() === JSON.stringify([st, st, st]), `6) ${orden}: el ayuno compartido no está en los dos: ` + await ve());
  ctl.estado = 503; await fin(A); await A.clock.setSystemTime(Date.now() + 36e5); await ev(A, `tab='plan';planSub='ayuno';render()`); await A.click('[data-fh="16"]'); const st2 = await ev(A, 'S.fast.st'); // A termina el viejo y una hora después empieza otro
  await B.clock.setSystemTime(Date.now() + 2 * 36e5); await fin(B); ctl.estado = 0; // B, sin red, termina el viejo después
  for (let i = 0; i < 3; i++) for (const p of P) await une(p); ok(await ve() === JSON.stringify([st2, st2, st2]), `6) ${orden}: se perdió el ayuno nuevo en curso: ` + await ve());
  ok((ctl.nube.fastLog || []).map(x => x.h).join() === '16', `6) ${orden}: el ayuno viejo quedó como: ` + (ctl.nube.fastLog || []).map(x => x.h));
  let subidas = 0; for (const p of P) p.on('request', r => { if (r.method() === 'PATCH') subidas++; }); for (let i = 0; i < 10; i++) for (const p of P) await une(p); ok(!subidas, `6) ${orden}: sube en bucle (${subidas})`);
  if (await ev(A, '!!S.fast')) await fin(A); for (let i = 0; i < 3; i++) for (const p of P) await une(p); ok(await ve() === '[0,0,0]', `6) ${orden}: el ayuno nuevo, ya terminado, volvió: ` + await ve());
  for (const p of P) { ok(!p.errs.length, '6) ' + p.errs); await p.context().close(); } }

await b.close();
if (fallas.length) { console.error('✘ Sesión y ayuno: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Sesión y ayuno: Perfil dice la verdad de la nube y los ayunos de 0 h no cuentan.');
