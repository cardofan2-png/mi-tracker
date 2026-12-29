// Dosis, inventario, borrados y sincronización: pendientes de la noche del 17-dic-2026. Cada caso falló de verdad antes de su arreglo.
// Uso: node tests/noche-dosis.mjs   (requiere playwright con chromium; HTML=ruta prueba otra versión; VIEJA=ruta de la publicada suma la convivencia)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const leer = f => readFileSync(f, 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const ACT = leer(process.env.HTML || new URL('../www/index.html', import.meta.url)), J = JSON.stringify;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const BASE = { onb: true, lang: 'es', units: 'met', name: 'Ana', legal: true, notif: true, catLvl: 9, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'using', med: 'Wegovy', mg: '1', freq: 7 } };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const STUB = () => { const pl = { LocalNotifications: { checkPermissions: () => Promise.resolve({ display: 'granted' }), requestPermissions: () => Promise.resolve({ display: 'granted' }), cancel: () => Promise.resolve(), createChannel: () => Promise.resolve(), schedule: o => { window.PROG = o.notifications; return Promise.resolve(); }, addListener: () => Promise.resolve({ remove() {} }) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) }; };
const nube = {}, ver = {}, ctl = { subidas: 0, renueva: 0, n401: 0, entrar: '' };
async function abrir({ st = {}, uid, ahora, tz = 'America/Bogota', plat, html = ACT } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: tz, locale: 'es-CO' }), p = await ctx.newPage();
  p.errs = []; p.on('pageerror', e => { if (!/stub$/.test(e.message)) p.errs.push(e.message); });
  if (ahora) await p.clock.install({ time: new Date(ahora) });
  await p.route('**/*', r => { const q = r.request(), u = new URL(q.url()), R = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: cors, body: J(o) });
    if (u.href === 'http://localhost/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (/identitytoolkit/.test(u.host)) return ctl.entrar ? R({ error: { message: ctl.entrar } }, 400) : R({});
    if (/securetoken/.test(u.host)) { ctl.renueva++; return R({ id_token: 'x.e30.n' + ctl.renueva, refresh_token: 'r', expires_in: '3600' }); }
    if (ctl.n401 > 0 && /firestore|workers\.dev/.test(u.host)) { ctl.n401--; return R({ error: {} }, 401); }
    if (/workers\.dev/.test(u.host)) return R({ content: [{ text: 'Hola' }] });
    if (/firestore/.test(u.host)) { const id = u.pathname.match(/users\/(\w+)/)[1];
      if (q.method() === 'PATCH') { const c = u.searchParams.get('currentDocument.updateTime'); if (c && c !== 'v' + (ver[id] || 0)) return R({}, 400); ver[id] = (ver[id] || 0) + 1; ctl.subidas++; nube[id] = JSON.parse(JSON.parse(q.postData()).fields.state.stringValue); return R({ updateTime: 'v' + ver[id] }); }
      return nube[id] ? R({ updateTime: 'v' + ver[id], fields: { state: { stringValue: J(nube[id]) } } }) : R({}, 404); }
    return r.abort(); });
  await p.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true })); if (plat) await p.addInitScript(STUB);
  await p.addInitScript(a => { if (localStorage.getItem('ini')) return; localStorage.setItem('ini', 1); if (a.uid) localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.c', uid: a.uid, tok: 'x.e30.x', ref: 'r', exp: Date.now() + 9e8 })); localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now() - 1000, uid: a.uid, ...a.st })); }, { uid, st: { ...BASE, ...st } });
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev); if (ahora) await p.clock.runFor(500); else await p.waitForTimeout(500); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c), cierra = async (p, m) => { ok(!p.errs.length, m + ' excepciones: ' + p.errs); await p.context().close(); };
const ve = (p, t) => ev(p, `modal=null;tab='${t === 'trat' ? 'plan' : t}';${t === 'trat' ? "planSub='trat';" : ''}render()`).then(() => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')));
const dosis = (d, t = '08:00', x = {}) => ({ d, t, med: 'Wegovy', mg: '1', site: 'Abdomen izq', ...x });
const J17 = '2026-12-17T17:00:00Z'; // mediodía en Bogotá

// 1) Dosis atrasada: dice cuántos días, en los tres idiomas; el mismo día sigue diciendo «¡Hoy toca!»
for (const [lang, uno, tres, hoy, med] of [['es', 'Atrasada 1 día', 'Atrasada 3 días', '¡Hoy toca!', 'consulta a tu médico'], ['en', '1 day overdue', '3 days overdue', 'Due today!', 'ask your doctor'], ['pt', 'Atrasada há 1 dia', 'Atrasada há 3 dias', 'É hoje!', 'consulte seu médico']])
  for (const [d, t, esp] of [['2026-12-07', '08:00', tres], ['2026-12-09', '23:30', uno], ['2026-12-10', '08:00', hoy]]) { const p = await abrir({ ahora: J17, st: { lang, doses: [dosis(d, t)], fastPlan: { h: 16, eat: '12:00' } } });
    const i = await ve(p, 'inicio'), x = await ve(p, 'trat'); ok(i.includes(esp) && x.includes(esp), `1) ${lang} ${d} ${t}: falta «${esp}»: ${x.slice(0, 260)}`); ok((esp === hoy) === !x.includes(med), `1) ${lang} ${d}: aviso: ` + x.slice(0, 200));
    if (esp !== hoy) ok(!i.includes(hoy) && !x.includes(hoy), `1) ${lang} ${d}: sigue «${hoy}»`);
    if (lang !== 'es') ok(!/[Aa]trasada \d|días|dudas/.test(i + x), `1) ${lang}: sin traducir: ` + x.slice(0, 260));
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '1) desborda'); await cierra(p, '1)'); }

{ const p = await abrir(); await ev(p, `S.tr.stage='none';S.doses=[{_id:'z',d:addDays(today(),-130),t:'08:00',mg:1}];0`); ok(!/atrasada/i.test(await ev(p, `String(alerts())`)), '1) quien dejó el tratamiento ve «atrasada»');
  ok(!/undefined|null/.test(await ev(p, `delTxt('doses',S.doses[0])`)), '9) dosis antigua sin medicamento: «undefined»'); await cierra(p, '1)'); }
// 2) Frecuencia «Otro»: 1 a 365; un número enorme ya guardado no muestra NaN
{ const p = await abrir({ st: { tr: { ...BASE.tr, freq: 1e9 }, doses: [dosis('2026-12-10')] } }); ok(!/NaN/.test(await ve(p, 'trat') + await ve(p, 'inicio')), '2) NaN en la cuenta regresiva'); await cierra(p, '2)'); }
for (const [v, pasa] of [['1000000', 0], ['366', 0], ['0', 0], ['-5', 0], ['365', 1], ['1', 1], ['10', 1]]) { const p = await abrir();
  await ev(p, `startOnb();tmp.stage='using';tmp.freq=3;step=STEPS.map(function(s){return s.key;}).indexOf('freq');phase='ans';render()`); await p.fill('#ob-fq', v); const s0 = await ev(p, 'step'); await ev(p, 'obNav(1)'); ok((await ev(p, 'step') > s0) === !!pasa, `2) cada ${v} días: ${pasa ? 'no deja seguir' : 'deja seguir'}`);
  if (!pasa) ok(/entre 1 y 365/.test(await p.evaluate(() => (document.querySelector('#ob-fe') || {}).textContent)), `2) ${v}: no dice el límite`); await cierra(p, '2)'); }

// 3) La dosis vence con la pantalla abierta: Hoy y Tratamiento se actualizan solos; a quien escribe no se le redibuja
for (const t of ['inicio', 'trat']) { const p = await abrir({ ahora: '2026-12-17T12:59:30Z', st: { doses: [dosis('2026-12-10')] } }), a = await ve(p, t); ok(!a.includes('¡Hoy toca!'), '3) preparación ' + t); await p.clock.runFor(50000); const x = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')); ok(x.includes('¡Hoy toca!') && (t === 'inicio' || !/jueves/.test(x)), `3) ${t}: no se actualizó: ` + x.slice(0, 300)); await cierra(p, '3)'); }
{ const p = await abrir({ ahora: '2026-12-17T12:59:30Z', st: { doses: [dosis('2026-12-10')] } }); await ev(p, `tab='inicio';modal='weight';render()`); await p.evaluate(() => { window.hoja = document.querySelector('.sheet'); }); await p.clock.runFor(50000); ok(await p.evaluate(() => window.hoja === document.querySelector('.sheet')), '3) redibuja con una ventana abierta'); await cierra(p, '3)'); }

// 4) Aviso en portugués: un solo punto tras el lugar. 5) Hora que no existe (cambio de horario): tarjeta y aviso iguales
const aviso = async p => { await ev(p, 'scheduleReminders()'); await p.clock.runFor(3000); return p.evaluate(() => { const n = (window.PROG || []).find(n => n.id === 1), d = n && new Date(n.schedule.at); return n && { b: n.body, h: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }; }); };
{ const p = await abrir({ ahora: J17, plat: 1, st: { doses: [dosis('2026-12-15')] } }); await ev(p, "S.tr.stage='none';0"); ok(!await aviso(p), '4) quien dejó el tratamiento recibe «Hora de tu aplicación»'); await cierra(p, '4)'); }
for (const lang of ['pt', 'es', 'en']) { const p = await abrir({ ahora: J17, plat: 1, st: { lang, doses: [dosis('2026-12-15')] } }), a = await aviso(p); ok(a && !/\.\./.test(a.b) && (lang !== 'pt' || /Abdômen dir\. Siga/.test(a.b)), '4) ' + lang + ': ' + (a && a.b)); await cierra(p, '4)'); }
for (const [tz, d, t, ahora] of [['America/New_York', '2027-03-07', '02:30', '2027-03-10T15:00:00Z'], ['Europe/Madrid', '2027-03-21', '02:15', '2027-03-24T15:00:00Z'], ['America/New_York', '2026-10-25', '01:30', '2026-10-28T15:00:00Z'], ['America/Bogota', '2027-03-07', '02:30', '2027-03-10T15:00:00Z']]) {
  const p = await abrir({ tz, ahora, plat: 1, st: { doses: [dosis(d, t)] } }), a = await aviso(p), h = ((await ve(p, 'trat')).match(/· (\d\d:\d\d) · Sitio/) || [])[1]; ok(a && a.h === h, `5) ${tz} ${t}: tarjeta ${h}, aviso ${a && a.h}`); await cierra(p, '5)'); }

// 6) Pluma vencida: «venció»; la que vence hoy o después, «caduca»
for (const [lang, v, c] of [['es', /Tu pluma venció el 1 de dic.*Venció el 1 de dic/, /Tu pluma caduca el.*Caduca el/], ['en', /Your pen expired on .*Expired on/, /Your pen expires on.*Exp/], ['pt', /Sua caneta venceu em .*Venceu em/, /Sua caneta vence em.*Vence em/]])
  for (const [exp, re] of [['2026-12-01', v], ['2026-12-17', c], ['2026-12-20', c]]) { const p = await abrir({ ahora: J17, st: { lang, inv: { n: 3, exp, on: true } } }), x = await ve(p, 'trat'); ok(re.test(x), `6) ${lang} ${exp}: ` + x.slice(0, 500)); await cierra(p, '6)'); }

// 7) Suplemento marcado, borrado y vuelto a agregar el mismo día: sin marcar (aquí y en la nube); el historial de otros días queda
for (const modo of ['lista', 'escrito']) { const p = await abrir({ st: { supp: [{ n: 'Magnesio', t: '08:00', _id: 'm' }], suppLog: { '2026-12-01': ['Magnesio'] } } }); await ve(p, 'inicio'); await p.click('[data-supp="Magnesio"]'); const antes = await ev(p, 'JSON.stringify(S)');
  await ev(p, `modal='supp';render()`); await p.click('[data-del=supp]'); await p.waitForTimeout(450); await p.click('[data-act=delok]'); await p.waitForTimeout(450); if (modo === 'lista') await p.click('[data-suppq="Magnesio"]'); else { await p.fill('#sp-n', 'Magnesio'); await p.click('[data-act=suppadd]'); }
  ok(!await ev(p, `suppDone('Magnesio')`), `7) ${modo}: sale como ya tomado`); ok(!await ev(p, `(S.suppLog['2026-12-01']||[]).length!==1||[syFusion(S,${antes}),syFusion(${antes},S)].some(function(x){return ((x.suppLog||{})[today()]||[]).length;})`), `7) ${modo}: vuelve desde la nube o perdió otro día`); await cierra(p, '7)'); }

// 8) Borrar una dosis la devuelve al inventario una sola vez
const bajar = p => ev(p, 'fbPull()').then(() => p.waitForTimeout(120));
const calla = p => ev(p, 'clearTimeout(pushT);sube=function(){};0');
const pon = (p, t) => ev(p, `modal='dose';render()`).then(() => p.evaluate(t => { const f = document.querySelector('#f-d'), d = new Date(f.value + 'T12:00'); d.setDate(d.getDate() - 1); f.value = d.toLocaleDateString('sv'); /* ayer: hoy a esa hora puede no haber llegado y la app no la guarda */ document.querySelector('#f-t').value = t; document.querySelector('[data-act=dose]').click(); }, t)).then(() => p.waitForTimeout(40));
const quita = (p, t) => ev(p, `modal=null;tab='plan';planSub='trat';render()`).then(() => ev(p, `(S.doses.filter(function(x){return x.t==='${t}';})[0]||{})._id`)).then(i => p.evaluate(i => { const x = [...document.querySelectorAll('[data-del=doses]')].find(x => x.dataset.i === i); if (x) x.click(); const y = document.querySelector('[data-act=delok]'); if (y) y.click(); }, i)).then(() => p.waitForTimeout(40));
const cuenta = (p, n) => ev(p, `modal='inv';render()`).then(() => p.fill('#f-n', String(n))).then(() => p.click('[data-act=inv]')).then(() => p.waitForTimeout(40));
const N = p => ev(p, '[S.inv.n,S.doses.length].join()');
let uu = 0; const dos = async (n = 4, html) => { const uid = 'u_i' + uu++, st = { inv: { n, exp: '', on: true }, doses: [] }, a = await abrir({ uid, st }), z = await abrir({ uid, st, html }); for (const q of [a, z]) { await bajar(q); await calla(q); } await bajar(a); return [a, z]; };
const une = async (a, z, n = 4) => { for (let i = 0; i < n; i++) { await bajar(a); await bajar(z); } };
const fin = async (a, z, m, esp, viejo) => { await une(a, z); const r = [await N(a), await N(z)]; ok(viejo ? viejo(r) : r.every(x => x === esp), `8) ${m}: ${r.join(' | ')}; esperado ${esp}`); const s0 = ctl.subidas; await une(a, z, 10); ok(ctl.subidas === s0, `8) ${m}: ${ctl.subidas - s0} subidas en 10 ciclos`); ok(J([await N(a), await N(z)]) === J(r), `8) ${m}: el número cambia solo`); await cierra(a, '8)'); await cierra(z, '8)'); };
{ const [a, z] = await dos(); await pon(a, '08:00'); await une(a, z); ok(await N(z) === '3,1', '8) preparación: ' + await N(z)); await quita(a, '08:00'); ok(await N(a) === '4,0', '8) borrar no la devuelve: ' + await N(a)); await fin(a, z, 'borrada en uno', '4,0'); }
{ const [a, z] = await dos(); await pon(a, '08:00'); await une(a, z); await quita(a, '08:00'); await quita(z, '08:00'); await fin(a, z, 'la misma borrada en los dos', '4,0'); }
{ const [a, z] = await dos(); await pon(a, '08:00'); await pon(a, '08:01'); await une(a, z); await quita(a, '08:00'); await quita(z, '08:01'); await fin(a, z, 'cada uno borra una distinta', '4,0'); }
for (const orden of [0, 1]) { const [a, z] = await dos(); await pon(a, '08:00'); await une(a, z); for (const i of orden ? [1, 0] : [0, 1]) i ? await pon(z, '09:00') : await quita(a, '08:00'); await fin(a, z, 'uno borra y otro registra, orden ' + orden, '3,1'); }
{ const [a, z] = await dos(); await pon(a, '08:00'); await une(a, z); await cuenta(z, 8); await quita(a, '08:00'); await fin(a, z, 'conteo a mano y luego borra una de antes', '8,0'); }
{ const [a, z] = await dos(); await pon(a, '08:00'); await une(a, z); await cuenta(z, 8); await une(a, z); await quita(a, '08:00'); await fin(a, z, 'borra una de un conteo anterior', '8,0'); }
{ const [a, z] = await dos(); await cuenta(z, 8); await a.waitForTimeout(30); await pon(a, '08:00'); await une(a, z); ok(await N(a) === '7,1', '8) dosis tras el conteo de otro equipo: ' + await N(a)); await quita(z, '08:00'); await fin(a, z, 'dosis tras el conteo de otro equipo, borrada', '8,0'); }
{ const [a, z] = await dos(1); await pon(a, '08:00'); await pon(z, '08:01'); await une(a, z); ok(await N(a) === '0,2', '8) última dosis en dos equipos: ' + await N(a)); await quita(a, '08:01'); await fin(a, z, 'última dosis registrada en dos equipos y corregida', '0,1'); }
{ const [a, z] = await dos(0); await pon(a, '08:00'); await quita(a, '08:00'); await fin(a, z, 'dosis sin inventario', '0,0'); }

const toca = async (p, q) => { await p.waitForTimeout(450); await p.click(q); }; // la ventana de borrar ignora los toques 400 ms
// 9) La ✕ pregunta antes con el dato, en los tres idiomas; foco, Cancelar, Escape y doble toque
{ const st = { doses: [dosis('2026-12-01', '08:00', { _id: 'a' }), dosis('2026-12-08', '09:15', { _id: 'b' })], sym: [{ _id: 's', d: '2026-12-03', t: '10:00', s: ['Náuseas'], i: 4, note: '' }], weights: [{ d: '2026-10-01', kg: 72 }, { d: '2026-11-01', kg: 70.5 }], bowel: [{ _id: 'w', d: '2026-12-02', t: '07:00', b: 4 }] };
  for (const [lang, q, si, no, dat] of [['es', '¿Borrar este registro?', 'Borrar', 'Cancelar', { doses: /Wegovy 1 mg · 8 de dic.* 2026 · 09:15/, sym: /Náuseas · 3 de dic/, weights: /70,5 kg · 1 de nov/, bowel: /Deposición · Tipo 4 · 2 de dic/ }], ['en', 'Delete this entry?', 'Delete', 'Cancel', { doses: /Wegovy 1 mg · Dec 8/, sym: /Nausea · Dec 3/, weights: /70\.5 kg · Nov 1/, bowel: /Type 4/ }], ['pt', 'Apagar este registro?', 'Apagar', 'Cancelar', { doses: /Wegovy 1 mg · 8 de dez/, sym: /Náusea · 3 de dez/, weights: /70,5 kg · 1 de nov/, bowel: /Tipo 4/ }]]) {
    const p = await abrir({ st: { ...st, lang } }); p.on('dialog', x => { ok(false, '9) usa confirm()'); x.dismiss(); });
    for (const [L, t, i] of [['doses', 'trat', 'b'], ['sym', 'trat', 's'], ['bowel', 'trat', 'w'], ['weights', 'progreso', '2026-11-01']]) { await ve(p, t); const sel = `[data-del=${L}][data-i="${i}"]`, n0 = await ev(p, `S.${L}.length`), n = () => ev(p, `S.${L}.length`), foco = () => p.evaluate(() => [document.activeElement.dataset.del, document.activeElement.dataset.i].join());
      const r = await p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return Math.min(r.width, r.height); }, sel); ok(r >= 43.9, `9) ✕ de ${r} px`);
      await p.focus(sel); await p.waitForTimeout(450); await p.keyboard.press('Enter'); const h = await p.evaluate(() => (document.querySelector('.sheet') || {}).innerText || ''); ok(await n() === n0 && h.includes(q) && h.includes(si) && h.includes(no) && dat[L].test(h), `9) ${lang} ${L}: no pregunta con el dato: ${h.replace(/\s+/g, ' ')}`); if (!h) continue;
      ok(await p.evaluate(() => document.querySelector('.sheet').contains(document.activeElement) && document.activeElement.dataset.act !== 'delok'), `9) ${L}: el foco no entra a la ventana o cae en Borrar`); ok(await p.evaluate(() => [...document.querySelectorAll('.sheet button')].every(x => x.getBoundingClientRect().height >= 44)), '9) botones de menos de 44 px'); ok(await p.evaluate(() => { const d = document.querySelector('[role=dialog]'), t = document.getElementById(d.getAttribute('aria-labelledby')); return t && t.textContent && getComputedStyle(document.querySelector('[data-act=delok]')).backgroundColor === 'rgb(198, 47, 59)'; }), '9) ventana sin nombre o botón rojo de bajo contraste');
      await toca(p, '.sheet .link2'); ok(await n() === n0 && await foco() === L + ',' + i, `9) ${L}: Cancelar borra o pierde el foco: ` + await foco()); await toca(p, sel); await p.keyboard.press('Escape'); ok(await n() === n0 && await foco() === L + ',' + i && !await p.$('.sheet'), `9) ${L}: Escape: ` + await foco());
      await toca(p, sel); if (L === 'weights') await ev(p, `S.weights[1].kg=69;0`), await toca(p, '[data-act=delok]'), ok(await n() === n0 && /69/.test(await p.innerText('.sheet')), '9) borró un dato distinto del que mostró');
      await p.evaluate(() => { const x = document.querySelector('[data-act=delok]'); x.click(); x.click(); document.body.appendChild(x); x.click(); x.remove(); }); ok(await n() === n0 - 1 && !await ev(p, `S.${L}.some(function(x){return syKey('${L}',x)==='${i}';})`), `9) ${L}: no borró solo ese`); ok(await p.evaluate(() => document.activeElement !== document.body), `9) ${L}: foco perdido tras borrar`); }
    ok(await ev(p, 'S.weights.length') === 1, '9) pesos'); await cierra(p, '9)'); } }

// 9b) Fotos de progreso (viven solo en el teléfono) y suplementos: la ✕ también pregunta antes
for (const [lang, q, foto, sup] of [['es', '¿Borrar este registro?', /Foto · 8 de dic.* 2026/, /Magnesio \(2\) · 21:00/], ['en', 'Delete this entry?', /Photo · Dec 8/, /Magnesium \(2\) · 21:00/], ['pt', 'Apagar este registro?', /Foto · 8 de dez/, /Magnésio \(2\) · 21:00/]]) {
  const p = await abrir({ st: { lang, supp: [{ _id: 'm1', n: 'Magnesio', t: '08:00' }, { _id: 'm2', n: 'Magnesio (2)', t: '21:00' }], suppLog: { '2026-12-01': ['Magnesio (2)'] } } });
  const hoja = () => p.evaluate(() => (document.querySelector('.sheet') || {}).innerText || ''), fotos = () => p.evaluate(() => JSON.parse(localStorage.getItem('mt-photos')).map(x => x.img.slice(-1)).join('')), IMG = 'data:image/gif;base64,R0lGODlhAQABAAAAACw', X = '.ph .x >> nth=1';
  await ev(p, `PH=['1','2','3'].map(function(c,i){return {d:['2026-12-01','2026-12-08','2026-12-08'][i],img:'${IMG}'+c};});savePH()`); await ve(p, 'progreso');
  const r = await p.evaluate(() => { const r = document.querySelector('.ph .x').getBoundingClientRect(); return Math.min(r.width, r.height); }); ok(r >= 43.9, `9b) ✕ de la foto de ${r} px`); ok(await p.evaluate(() => [...document.querySelectorAll('.ph .x')].every(x => /\d/.test(x.getAttribute('aria-label')))), '9b) ✕ de la foto sin nombre');
  await toca(p, X); let h = await hoja(); ok(await fotos() === '123' && h.includes(q) && foto.test(h) && await p.evaluate(u => [...document.querySelectorAll('.sheet img')].some(x => x.src === u), IMG + '2'), `9b) ${lang} foto: borra sin preguntar o no la muestra: ` + h);
  if (h) { await toca(p, '.sheet .link2'); ok(await fotos() === '123' && await p.evaluate(() => document.activeElement.dataset.i === '1'), '9b) foto: Cancelar'); await toca(p, X); await p.keyboard.press('Escape'); ok(await fotos() === '123' && !await hoja(), '9b) foto: Escape');
    await toca(p, X); await p.evaluate(() => { const x = document.querySelector('[data-act=delok]'); x.click(); document.body.appendChild(x); x.click(); x.remove(); }); ok(await fotos() === '13' && !await hoja(), '9b) foto: no borró solo la que mostró: ' + await fotos()); }
  const L = () => ev(p, "S.supp.map(function(x){return x._id;}).join()"), abre = () => ev(p, "modal='supp';render()"), S2 = '.sheet li button.x >> nth=1', foco = () => p.evaluate(() => { const a = document.activeElement; return a.closest('.sheet') ? a.dataset.i || a.className : 'fuera'; });
  await abre(); await toca(p, S2); h = await hoja(); ok(await L() === 'm1,m2' && h.includes(q) && sup.test(h), `9b) ${lang} suplemento: borra sin preguntar: ` + h);
  if (h.includes(q)) { for (const no of [() => toca(p, '.sheet .link2'), () => p.keyboard.press('Escape'), () => p.evaluate(() => document.querySelector('.ov').click())]) { await no(); ok(await L() === 'm1,m2' && await ev(p, 'modal') === 'supp' && await foco() === 'm2', '9b) suplemento: al cancelar no vuelve a la lista: ' + await foco()); await toca(p, S2); }
    await toca(p, '[data-act=delok]'); ok(await L() === 'm1' && await ev(p, 'modal') === 'supp' && await foco() === 'm1' && await ev(p, "S.suppLog['2026-12-01'].join()") === 'Magnesio (2)', '9b) suplemento: no borró solo ese, perdió el historial o el foco: ' + await L() + ' ' + await foco());
    await toca(p, '.sheet li button.x'); await toca(p, '[data-act=delok]'); ok(await L() === '' && await foco() === 'mx', '9b) último suplemento: foco ' + await foco()); await p.keyboard.press('Escape'); ok(!await hoja(), '9b) la lista no se cierra'); }
  // doble toque real en el mismo sitio: ni confirma sin leer ni cae en el botón que queda debajo
  await ev(p, "S.supp=[];for(var i=0;i<6;i++)S.supp.push({_id:'s'+i,n:'Sup '+i,t:'08:00'});modal='supp';render()"); await p.setViewportSize({ width: 360, height: 640 });
  await p.fill('#sp-n', 'Creatina'); await p.fill('#sp-t', '10:15'); await toca(p, S2); await toca(p, '.sheet .link2'); ok(await p.inputValue('#sp-n') === 'Creatina' && await p.inputValue('#sp-t') === '10:15', '9b) cancelar borra lo que se escribía');
  for (const fin of ['[data-act=delok]', '.sheet .link2']) { await toca(p, S2); await p.waitForTimeout(450); const n = await L(), c = await p.locator(fin).boundingBox(), x = c.x + c.width / 2, y = c.y + c.height / 2; await p.mouse.click(x, y); await p.waitForTimeout(100); await p.mouse.click(x, y); await p.waitForTimeout(100);
    ok(await L() === (fin.includes('delok') ? n.replace('s1,', '') : n) && await ev(p, 'modal') === 'supp', '9b) doble toque en ' + fin + ': ' + await L()); }
  await toca(p, S2); const n1 = await L(), q1 = await p.evaluate(() => { const r = document.querySelector('[data-act=delok]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.mouse.click(...q1); ok(await L() === n1 && await ev(p, 'modal') === 'borrar', '9b) confirma antes de que se pueda leer'); await p.keyboard.press('Escape');
  // otro equipo ya lo borró: la lista sigue abierta y no se pierde lo escrito
  await p.fill('#sp-n', 'Calcio'); await ev(p, "S.supp=S.supp.filter(function(x){return x._id!=='s3';});0"); const n2 = await L(); await toca(p, '.sheet [data-i=s3]'); ok(await L() === n2 && await ev(p, 'modal') === 'supp' && await p.inputValue('#sp-n') === 'Calcio', '9b) ya borrado en otro equipo: cierra la lista o pierde lo escrito');
  // el aspa de la foto se ve, y la foto queda fijada aunque la lista cambie de orden
  await ev(p, "modal=null;tab='progreso';render()"); ok(await p.evaluate(() => { const g = document.querySelector('.ph .x svg'), r = g.getBoundingClientRect(), b = g.closest('button').getBoundingClientRect(); return r.width >= 12 && Math.abs(r.x + r.width / 2 - b.x - b.width / 2) < 2 && Math.abs(r.y + r.height / 2 - b.y - b.height / 2) < 2 && getComputedStyle(g).stroke === 'rgb(255, 255, 255)'; }), '9b) el aspa de la foto no se ve');
  await toca(p, '.ph .x >> nth=1'); await ev(p, "PH.unshift({d:'2026-11-01',img:'" + IMG + "0'});savePH()"); await toca(p, '[data-act=delok]'); ok(await fotos() === '01', '9b) borró otra foto: ' + await fotos());
  await cierra(p, '9b)'); }

// 10) Editar solo la hora (o el nombre) con la hoja abierta no deshace lo que corrigió otro equipo
for (const [que, hace, esp] of [['hora', p => p.fill('#sc-t', '07:30'), m => m.t === '07:30' && m.k === 900 && m.n === 'Arroz corregido' && m.p === 33], ['nombre', p => p.fill('#sc-n', 'Mi arroz'), m => m.n === 'Mi arroz' && m.k === 900 && m.t === '10:10'], ['gramos', p => p.fill('.sc-g', '100'), m => m.k === 130 && m.t === '10:10'], ['nada', () => {}, m => m.k === 900 && m.n === 'Arroz corregido' && m.t === '10:10']]) {
  const p = await abrir({ uid: 'u_ed' }); await calla(p); await ev(p, `S.meals=[{_id:'z',d:today(),t:'09:00',n:'Arroz 200 g',k:260,p:5,c:56,f:1,fi:1}];save();tmp.mid='z';modal='medit';render()`);
  await ev(p, `(function(){var c=JSON.parse(JSON.stringify(S)),s=syMarca(c,null,Date.now());Object.assign(c.meals[0],{k:900,p:33,n:'Arroz corregido',t:'10:10'});c._t=Date.now()+5;syMarca(c,s,c._t);fbPush=function(){return Promise.resolve();};syAplicar(c);})()`); await hace(p); await p.click('[data-act=msave]'); const m = await ev(p, 'S.meals[0]'); ok(esp(m), `10) ${que}: ` + J(m)); await cierra(p, '10)'); }

// 11) Cuenta deshabilitada: lo dice. 401 con la sesión vigente: se renueva una vez y sigue
for (const [lang, re] of [['es', /cuenta está deshabilitada/], ['en', /account is disabled/], ['pt', /conta está desativada/]]) { const p = await abrir({ st: { lang } }); ctl.entrar = 'USER_DISABLED'; await ev(p, `tmp.am='in';modal='auth';render()`); await p.fill('#au-e', 'a@b.c'); await p.fill('#au-p', 'secreta12'); await p.click('[data-act=signin]'); if (await p.$('[data-mio="1"]')) await p.click('[data-mio="1"]'); await p.waitForTimeout(300); ok(re.test(await p.innerText('#au-msg')), `11) ${lang}: ` + await p.innerText('#au-msg')); ctl.entrar = ''; await cierra(p, '11)'); }
{ const p = await abrir({ uid: 'u_401', st: { iaOk2: 5 } }); await bajar(p); await calla(p); ctl.renueva = 0; ctl.n401 = 1; await bajar(p); ok(ctl.renueva === 1 && !await ev(p, 'syFallo'), `11) bajar con 401: ${ctl.renueva} renovaciones, falló ${await ev(p, 'syFallo')}`);
  await ev(p, `S.meals.push({d:today(),t:'08:00',n:'X',k:1});save()`); ctl.renueva = 0; ctl.n401 = 1; await ev(p, 'fbPush()'); ok(ctl.renueva === 1 && nube.u_401.meals.length === 1 && !await ev(p, 'syErr'), '11) subir con 401: ' + ctl.renueva);
  ctl.renueva = 0; ctl.n401 = 9; await bajar(p); ok(ctl.renueva === 1 && await ev(p, 'syFallo&&!!AU'), '11) un 401 que sigue: ' + ctl.renueva + ' renovaciones');
  ctl.renueva = 0; ctl.n401 = 1; const r = await ev(p, `aiCall([{role:'user',content:'hola'}],9).then(String,function(e){return 'ERR '+e.code;})`); ok(r === 'Hola' && await ev(p, '!!AU') && ctl.renueva === 1, `11) la IA con 401 cierra la sesión: ${r}`); ctl.n401 = 0; await cierra(p, '11)'); }

// 12) Empate exacto de hora: los dos órdenes dan lo mismo y los equipos no se suben en bucle
{ const p = await abrir(), r = await ev(p, `(function(){var o=[],R={meals:[{_id:'q',d:'2026-12-10',t:'08:00',n:'A',k:1},{n:'B'}],doses:[{_id:'q',d:'2026-12-10',t:'08:00',mg:'1'},{mg:'2'}],sym:[{_id:'q',d:'2026-12-10',s:[],i:1},{i:2}],weights:[{d:'2026-12-10',kg:70},{kg:71}],sleep:[{d:'2026-12-10',min:400},{min:420}],supp:[{_id:'q',n:'A',t:'08:00'},{t:'09:00'}]};
  for(var L in R){var a={_t:9,_del:{}},b={_t:9,_del:{}};a[L]=[Object.assign({_m:500},R[L][0])];b[L]=[Object.assign({_m:500},R[L][0],R[L][1])];var x=syFusion(a,b),y=syFusion(b,a),z=syFusion(x,b);a._del[L+':q']=a._del[L+':2026-12-10']=501;a[L]=[];o.push([L,JSON.stringify(x[L])===JSON.stringify(y[L]),x[L].length,JSON.stringify(z[L])===JSON.stringify(x[L]),x[L][0]._m>500,syFusion(a,x)[L].length]);}
  var m={_t:9,_del:{},meals:[{_id:'q',d:'2026-12-10',n:'A',k:1,_m:5,it:[{n:'x',g:1}]}]},n=JSON.parse(JSON.stringify(m));delete n.meals[0].it;o.push(['it',[syFusion(m,n),syFusion(n,m)].every(function(x){return x.meals[0]._m===5&&x.meals[0].it;}),1,true,true,0]);return o;})()`);
  for (const x of r) ok(x[1] && x[2] === 1 && x[3] && x[4] && x[5] === 0, '12) ' + J(x)); await cierra(p, '12)'); }
const empate = async (a, z, m) => { const t = Date.now() + 1000; for (const [q, k] of [[a, 100], [z, 200]]) await ev(q, `S.meals=[{_id:'e',d:today(),t:'08:00',n:'E',k:${k},p:1,c:1,f:1,fi:1,_m:${t}}];S._t=${t};sySnap=syMarca(S,null,${t});guarda();0`); await une(a, z); const k = [await ev(a, 'S.meals[0].k'), await ev(z, 'S.meals[0].k')]; ok(k[0] === k[1], `12) ${m}: cada equipo se quedó con el suyo: ` + k); const s0 = ctl.subidas; await une(a, z, 10); ok(ctl.subidas === s0, `12) ${m}: ${ctl.subidas - s0} subidas en 10 ciclos`); await cierra(a, '12)'); await cierra(z, '12)'); };
await empate(...await dos(), 'dos equipos');

// 13) Convivencia con la versión publicada: 10 ciclos quietos, 0 subidas. Ella no sabe devolver la dosis: si la borra ella, puede faltar una, nunca sobrar
if (process.env.VIEJA) { const V = leer(process.env.VIEJA), v = f => dos(4, V).then(([a, z]) => f(a, z));
  await v((a, z) => empate(a, z, 'publicada'));
  await v(async (a, z) => { await pon(a, '08:00'); await une(a, z); await quita(a, '08:00'); await fin(a, z, 'publicada: borra la nueva', '4,0'); });
  await v(async (a, z) => { await pon(z, '08:00'); await une(a, z); await quita(z, '08:00'); await fin(a, z, 'publicada: borra la vieja', '3 o 4', r => r[0] === r[1] && /^[34],0$/.test(r[0])); });
  await v(async (a, z) => { await pon(a, '08:00'); await une(a, z); await quita(a, '08:00'); await pon(z, '09:00'); await fin(a, z, 'publicada: una borra y otra registra', '2 o 3', r => r[0] === r[1] && /^[23],1$/.test(r[0])); });
  await v(async (a, z) => { await cuenta(z, 8); await a.waitForTimeout(30); await pon(a, '08:00'); await une(a, z); await quita(a, '08:00'); await fin(a, z, 'publicada: conteo, dosis y borrado', '7 u 8', r => r[0] === r[1] && /^[78],0$/.test(r[0])); });
  await v(async (a, z) => { await ev(z, `S.tr.freq=1e6;save()`); await fin(a, z, 'publicada: frecuencia enorme', '4,0'); });
  await v(async (a, z) => { await ev(a, `S.supp=[{n:'Magnesio',t:'08:00'}];S.suppLog[today()]=['Magnesio'];save()`); await une(a, z); await ev(a, `S.supp=[];save()`); await ev(a, `modal='supp';render()`); await a.click('[data-suppq="Magnesio"]'); await une(a, z); ok(!await ev(a, `suppDone('Magnesio')`) && !await ev(z, `suppDone('Magnesio')`), '13) suplemento: vuelve marcado'); await fin(a, z, 'publicada: suplemento', '4,0'); }); }

await b.close();
if (fallas.length) { console.error('✘ Noche, dosis: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Dosis: atraso, frecuencia, vencimiento en vivo, avisos, pluma, suplementos, inventario, borrar con pregunta, edición parcial, 401 y empates' + (process.env.VIEJA ? ', con la versión publicada.' : '.'));
