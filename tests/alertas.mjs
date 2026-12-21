// Prueba de las alertas: calorías (vibra y destella en rojo), agua (azul, canal que vibra), movimiento (verde) y las 5 sentadillas con el acelerómetro.
// Uso: node tests/alertas.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const APP = 'http://localhost/', VARS = 'S plan today save ALR modal render goTab movS movG sqDet SQ sqN movCfg sqStop sqPinta'.split(' ');
// La app vive dentro de una función: solo para la prueba se asoman estas variables
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace(/\}\)\(\);\s*<\/script>\s*<\/body>/, () => VARS.map(v => `Object.defineProperty(window,'${v}',{configurable:true,get:function(){return ${v};},set:function(x){${v}=x;}});`).join('') + '})();</script></body>');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const STUB = plat => {
  const L = window.__L = {}, N = window.__N = { vib: [], mover: [], notif: [], canales: [], L: {}, W: {} }; window.__okMover = true;
  const lis = o => (ev, fn) => { o[ev] = fn; return Promise.resolve({ remove() {} }); };
  const P = { App: { addListener: lis(L), getLaunchUrl: () => Promise.resolve({ url: '' }) },
    LocalNotifications: { addListener: lis(N.L), cancel: () => Promise.resolve(), checkPermissions: () => Promise.resolve({ display: 'granted' }), requestPermissions: () => Promise.resolve({ display: 'granted' }), schedule: o => { N.notif = o.notifications; return Promise.resolve(); },  },
    MokiWidgets: { addListener: lis(N.W), update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }), barras: () => Promise.resolve(), vibrar: o => { N.vib.push(o.patron); return Promise.resolve(); }, canales: o => { N.canales.push(o); return Promise.resolve(); }, mover: o => { N.mover.push(o); return Promise.resolve({ ok: window.__okMover }); } } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: n => P[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  // iPhone concede el permiso del sensor al tocar; en Android se simula un Chromium que lo niega: igual debe contar si llegan lecturas
  window.DeviceMotionEvent = window.DeviceMotionEvent || function () {}; window.DeviceMotionEvent.requestPermission = () => Promise.resolve(plat === 'ios' ? 'granted' : 'denied');
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
};
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errores = [];
async function abrir(plat, extra = {}, media = {}) {
  const c = await b.newContext({ viewport: { width: 360, height: 740 }, ...media }), pg = await c.newPage();
  pg.on('pageerror', e => { if (!/stub/.test(e.message)) errores.push(plat + ': ' + e.message); });
  await pg.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
  await pg.addInitScript(STUB, plat); await pg.goto(APP); await pg.waitForTimeout(300);
  await pg.evaluate(x => { const S = JSON.parse(localStorage.getItem('mt-state') || '{}'); Object.assign(S, { _t: Date.now(), onb: true, lang: 'es', units: 'met', name: 'Mar', notif: true, meals: [], water: {}, catLvl: 4,
    prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72.5 }] }, x); S.tr = S.tr || { stage: 'none' }; localStorage.setItem('mt-state', JSON.stringify(S)); }, extra);
  await pg.reload(); await pg.waitForTimeout(600); return pg;
}
const come = (pg, f) => pg.evaluate(f => { S.meals.push({ d: today(), t: '12:00', n: 'X', k: Math.round(plan().kcal * f), p: 1, c: 1, f: 1 }); save(); return { al: ALR && ALR.h, k: ALR && ALR.k, col: (document.querySelector('.dest') || { style: { getPropertyValue() {} } }).style.getPropertyValue('--ac'), vib: __N.vib.length }; }, f);

// 1) Calorías
let pg = await abrir('android');
let r = await come(pg, .5); ok(!r.al && r.vib === 0, 'calorías: avisó al 50 %');
r = await come(pg, .42); ok(/Cerca/.test(r.al) && r.k === 'kal' && r.col === '#c9303a' && r.vib === 1, 'calorías al 92 %: falta alerta, rojo o vibración ' + JSON.stringify(r));
ok(await pg.$('.alr[role=alert]') && await pg.$eval('.alr', e => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth && q.top >= 0; }), 'la alerta no cabe en 360 px');
await pg.evaluate(() => save()); ok(await pg.evaluate(() => __N.vib.length) === 1, 'calorías: repitió la alerta sin comida nueva');
r = await come(pg, .2); ok(/Pasaste/.test(r.al) && r.vib === 2, 'calorías: no avisó al pasarse');
r = await come(pg, .1); ok(r.vib === 2, 'calorías: avisó dos veces por lo mismo');
await pg.click('.alx'); ok(!(await pg.$('.alr')), 'la ✕ no cierra la alerta');
await pg.waitForTimeout(2600); ok(!(await pg.$('.dest')), 'el destello no se quitó');
await pg.evaluate(() => { S.meals = []; save(); }); r = await come(pg, .95); ok(r.vib === 3, 'calorías: tras borrar y volver a llegar no avisó');
await pg.evaluate(() => { S.meals = []; S.noKal = true; save(); }); r = await come(pg, 1.5); ok(r.vib === 3, 'calorías: avisó estando apagada');
pg = await abrir('android', { prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'gain', rate: .25, target: 80 } });
r = await come(pg, 1.3); ok(r.vib === 0, 'calorías: avisó a quien quiere subir de peso');

// 1b) Bajar la meta no avisa, pero la siguiente comida sí; lo que llega de otro equipo se anota sin avisar; borrar quita la alerta
pg = await abrir('android'); await come(pg, .85); await pg.evaluate(() => { S.prof.rate = 1; save(); });
ok(await pg.evaluate(() => __N.vib.length) === 0, 'bajar la meta hizo sonar la alerta'); r = await come(pg, .2); ok(r.vib === 1, 'tras bajar la meta, la comida siguiente no avisó');
await pg.evaluate(() => { S.meals = []; save(); }); ok(!(await pg.$('.alr')), 'al borrar la comida siguió la alerta vieja');
// 1c) Una alerta no borra lo que se está escribiendo
await pg.evaluate(() => { modal = 'meal'; render(); __N.L.localNotificationReceived({ id: 103 }); }); ok(await pg.$('.alr') && !(await pg.$('.alb')), 'con una ventana abierta la alerta ofrece cambiar de pantalla');
await pg.evaluate(() => __N.L.localNotificationActionPerformed({ actionId: 'tap', notification: { id: 103 } })); ok(await pg.evaluate(() => modal) === 'meal', 'la alerta cerró la ventana de comida');

// 2) Agua
for (const pl of ['android', 'ios']) {
  pg = await abrir(pl); await pg.evaluate(() => save()); await pg.waitForTimeout(200);
  const n = await pg.evaluate(() => ({ a: __N.notif.filter(x => x.id >= 100 && x.id < 130), c: __N.canales }));
  ok(n.a.length > 5 && n.a.every(x => x.channelId === 'moki-agua' && (pl === 'ios' ? x.sound === 'default' : !x.sound)), pl + ': los avisos de agua no llevan canal/sonido que vibra');
  if (pl === 'android') ok(n.c.some(x => x.agua && x.mover) && /0, 400, 200, 400, 200, 400, 200, 400/.test(readFileSync(new URL('../android/app/src/main/java/com/ricardo/mitracker/Widgets.java', import.meta.url), 'utf8')), 'los canales de agua y movimiento no llevan 4 vibraciones');
  await pg.evaluate(() => __N.L.localNotificationReceived({ id: 103 }));
  ok(await pg.evaluate(() => ALR.k === 'agua' && document.querySelector('.dest').style.getPropertyValue('--ac') === '#1f6fd6'), pl + ': el agua no destella en azul'); ok(await pg.evaluate(() => __N.vib.length === 1 && __N.vib[0].length === 7), pl + ': el agua no vibra 4 veces');
  await pg.click('.alb'); ok(await pg.evaluate(() => modal) === 'water', pl + ': «Registrar agua» no abre el agua');
}

// 3) Movimiento
pg = await abrir('android', { sleepGoal: { bed: '23:00', wake: '06:30' } });
ok(await pg.evaluate(() => __N.mover.length) === 0, 'movimiento: se configuró sin que el usuario lo activara');
await pg.evaluate(() => { goTab('perfil'); render(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); await pg.click('[data-act=almov]'); ok(await pg.evaluate(() => __N.mover.length) === 0 && /No salen de tu teléfono/.test(await pg.textContent('.sheet')), 'movimiento: pidió el permiso sin explicar antes'); await pg.click('[data-act=almovok]'); await pg.waitForTimeout(200);
let m = await pg.evaluate(() => __N.mover.at(-1)); ok(m && m.on && m.pedir && m.min === 45 && m.desde === 450 && m.hasta === 1320 && /5 sentadillas/.test(m.cuerpo), 'movimiento: configuración mal ' + JSON.stringify(m));
await pg.click('[data-act=almin][data-min="30"]'); ok(await pg.evaluate(() => __N.mover.at(-1).min) === 30, 'movimiento: no cambió a 30 min');
await pg.click('[data-act=alpausa]'); ok(await pg.evaluate(() => __N.mover.at(-1).pausa > Date.now() + 7e6), 'movimiento: no pausó'); await pg.click('[data-act=alpausa]');
await pg.click('[data-act=almov]'); ok(await pg.evaluate(() => __N.mover.at(-1).on) === false, 'movimiento: no se apagó en el teléfono');
await pg.evaluate(() => movS({ on: true })); await pg.reload(); await pg.waitForTimeout(500); await pg.evaluate(() => { S.notif = false; goTab('perfil'); render(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); await pg.click('[data-act=almov]'); ok(await pg.evaluate(() => __N.mover.at(-1).on) === false, 'movimiento: tras reabrir no se apaga');
await pg.evaluate(() => __N.W.mover()); ok(await pg.evaluate(() => ALR.k === 'mov' && document.querySelector('.dest').style.getPropertyValue('--ac') === '#157a45'), 'movimiento: no destella en verde'); ok(await pg.evaluate(() => __N.vib.at(-1).length === 7), 'movimiento: no vibra 4 veces');
await pg.evaluate(() => __L.appUrlOpen({ url: 'mokifit://mover' })); ok(await pg.evaluate(() => modal) === 'squat', 'tocar la notificación no abre las sentadillas');
pg = await abrir('android'); await pg.evaluate(() => { window.__okMover = false; goTab('perfil'); render(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); await pg.click('[data-act=almov]'); await pg.click('[data-act=almovok]'); await pg.waitForTimeout(200);
ok(await pg.evaluate(() => !movG().on && /permite las notificaciones/.test(document.body.innerText)), 'movimiento: sin permiso quedó encendida o no explicó');

// 4) Detector de sentadillas: señales simuladas a 60 Hz con ruido y error del sensor
const sim = await pg.evaluate(() => {
  let sem = 7; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647 - .5; };
  const corre = (y, dur, u, ruido = .6, sesgo = .08) => { const det = sqDet(), h = 1 / 60, o = { si: 0, poco: 0, gira: 0 }; for (let t = 0; t < dur; t += h) { const a = (y(t + h) - 2 * y(t) + y(t - h)) / h / h, x = det(a + rnd() * ruido + sesgo, h, u ? u(t) : [0, 1, 0]); if (x) o[x]++; } return o; };
  const serie = (prof, per, n, pausa) => t => { t -= 1.5; if (t < 0 || t > n * (per + pausa)) return 0; const f = t % (per + pausa); return f > per ? 0 : -prof * (1 - Math.cos(2 * Math.PI * f / per)) / 2; };
  return { normal: corre(serie(.4, 2.6, 5, .8), 22), lenta: corre(serie(.4, 4, 5, 1), 30), rapida: corre(serie(.35, 1.5, 5, .4), 14), sesgoNeg: corre(serie(.4, 2.6, 5, .8), 22, 0, .6, -.08),
    corta: corre(serie(.09, 2, 5, .8), 18), agitar: corre(t => .05 * Math.sin(2 * Math.PI * 4 * t), 15), caminar: corre(t => .03 * Math.sin(2 * Math.PI * 1.9 * t), 30), quieto: corre(() => 0, 60),
    sentarse: corre(t => { const x = Math.max(0, Math.min(1, (t - 2) / 1.2)); return -.45 * x * x * x * (10 - 15 * x + 6 * x * x); }, 30),
    gira: corre(serie(.4, 2.6, 5, .8), 22, t => { const g = Math.sin(2 * Math.PI * t / 3.4) * 1.5; return [Math.sin(g), Math.cos(g), 0]; }) };
});
ok(sim.lenta.si >= 4 && sim.lenta.si <= 5, 'sentadillas muy lentas (4 s): contó ' + JSON.stringify(sim.lenta)); // puede pedir una más; nunca regala
for (const k of ['normal', 'rapida', 'sesgoNeg']) ok(sim[k].si === 5, 'sentadillas «' + k + '»: contó ' + JSON.stringify(sim[k]) + ' en vez de 5');
for (const k of ['corta', 'agitar', 'caminar', 'quieto', 'sentarse']) ok(sim[k].si === 0, 'sentadillas: «' + k + '» contó ' + JSON.stringify(sim[k]));
ok(sim.gira.si < 3, 'sentadillas: girar el celular cuenta ' + JSON.stringify(sim.gira));

// 5) Flujo completo con eventos del teléfono (signo de Android y de iPhone)
for (const pl of ['android', 'ios']) {
  pg = await abrir(pl); await pg.evaluate(() => { movS({ on: true }); modal = 'squat'; render(); }); await pg.click('[data-act=alsq]'); await pg.waitForFunction(() => SQ); await pg.waitForTimeout(100);
  const n = await pg.evaluate(s => { const h = 1 / 60, per = 2.6, y = t => { t -= 1; if (t < 0 || t > 5 * 3.4) return 0; const f = t % 3.4; return f > per ? 0 : -.2 * (1 - Math.cos(2 * Math.PI * f / per)); };
    let i = 0; for (let t = 0; t < 19; t += h) { const a = (y(t + h) - 2 * y(t) + y(t - h)) / h / h, e = new Event('devicemotion'); Object.defineProperties(e, { timeStamp: { value: 1000 + (++i) * h * 1000 }, acceleration: { value: { x: 0, y: a * s, z: 0 } }, accelerationIncludingGravity: { value: { x: 0, y: (a + 9.8) * s, z: 0 } } }); window.dispatchEvent(e); }
    return { n: SQ.n, on: document.querySelectorAll('.sqd i.on').length, txt: document.querySelector('.sheet').innerText, vib: __N.vib.length, pausa: movG().pausa }; }, pl === 'ios' ? -1 : 1);
  ok(n.n === 5 && /5\/5/.test(n.txt) && n.on === 5 && /Lograste/.test(n.txt) && n.vib === 5 && n.pausa > Date.now() - 5000, pl + ': el flujo de sentadillas no llegó a 5 ' + JSON.stringify(n));
}
pg = await abrir('android'); await pg.evaluate(() => { modal = 'squat'; render(); }); await pg.click('[data-act=alsq]'); await pg.waitForTimeout(3700);
ok(/No pude leer el sensor/.test(await pg.evaluate(() => document.body.innerText)), 'sin sensor no se explica');

// 5b) Cantidad elegida: de 5 a 50 de 5 en 5; por defecto 5; un valor dañado o de otra versión se ajusta
{
  const p = await abrir('android');
  const r = await p.evaluate(() => { const v = [sqN()]; movS({ sq: 4 }); v.push(sqN()); movS({ sq: 55 }); v.push(sqN()); movS({ sq: 'x' }); v.push(sqN()); movS({ sq: -20 }); v.push(sqN()); movS({ sq: 1e9 }); v.push(sqN()); movS({ sq: 12 }); v.push(sqN()); localStorage.removeItem('mt-mov'); return v; });
  ok(r.join() === '5,5,50,5,5,50,10', 'sentadillas: por defecto o ajuste fuera de rango mal ' + r);
  await p.evaluate(() => { movS({ on: true }); goTab('perfil'); render(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); });
  const est = () => p.evaluate(() => { const b = [...document.querySelectorAll('[data-act=alsqn]')]; return { v: document.querySelector('#sq-v').textContent, go: document.querySelector('#sq-go').textContent, men: b[0].getAttribute('aria-disabled') === 'true' && !b[0].disabled, mas: b[1].getAttribute('aria-disabled') === 'true' && !b[1].disabled, mm: document.querySelector('.sqmm')?.textContent, g: movG().sq, live: document.querySelector('#sq-v').getAttribute('aria-live'), al: b.map(x => x.getAttribute('aria-label')).join('|'), tam: b.every(x => { const q = x.getBoundingClientRect(); return q.width >= 44 && q.height >= 44; }) }; });
  let e = await est(); ok(e.v === '5' && /Hacer 5 sentadillas/.test(e.go) && e.men && !e.mas && e.live === 'polite' && e.al === 'Restar 5 sentadillas|Sumar 5 sentadillas' && e.mm === 'Mín. 5 · Máx. 50' && e.tam, 'sentadillas: control inicial mal ' + JSON.stringify(e));
  await p.evaluate(() => document.querySelector('[data-act=alsqn][data-d="-5"]').click()); e = await est(); ok(e.v === '5' && e.g === undefined, 'sentadillas: se pudo bajar de 5 ' + JSON.stringify(e));
  // con teclado: el foco se queda en «+» al llegar a 50 y Enter en el tope no hace nada (antes saltaba a «−» y Enter devolvía el valor)
  await p.focus('[data-act=alsqn][data-d="5"]'); for (let i = 0; i < 12; i++) await p.keyboard.press('Enter');
  e = await est(); ok(e.v === '50' && e.g === 50 && /Hacer 50 sentadillas/.test(e.go) && !e.men && e.mas && (await p.evaluate(() => document.activeElement.dataset.d)) === '5', 'sentadillas: no llega/pasa de 50 o el foco saltó ' + JSON.stringify(e));
  await p.click('[data-act=alsqn][data-d="5"]', { force: true }); ok((await est()).v === '50', 'sentadillas: el clic en «+» con 50 cambió el valor');
  ok(/haz 50 sentadillas/.test(await p.evaluate(() => __N.mover.at(-1)?.cuerpo || movCfg(movG()).cuerpo)), 'sentadillas: la notificación no usa la cantidad elegida');
  await p.focus('[data-act=alsqn][data-d="-5"]'); for (let i = 0; i < 10; i++) await p.keyboard.press('Space');
  e = await est(); ok(e.v === '5' && e.men && !e.mas && (await p.evaluate(() => document.activeElement.dataset.d)) === '-5', 'sentadillas: al bajar a 5 con teclado el foco saltó o pasó de 5 ' + JSON.stringify(e));
  // −, número y + en la misma línea (antes el «+» bajaba de línea a 320 y 390 px), en es/en/pt
  for (const lg of ['es', 'en', 'pt']) for (const w of [320, 360, 375, 390, 412]) {
    await p.setViewportSize({ width: w, height: 740 }); const l = await p.evaluate(lg => { S.lang = lg; render(); const q = ['[data-act=alsqn][data-d="-5"]', '#sq-v', '[data-act=alsqn][data-d="5"]'].map(x => document.querySelector(x).getBoundingClientRect()), et = document.querySelector('.sqr>.f').getBoundingClientRect();
      return { misma: Math.abs(q[0].top + q[0].height / 2 - (q[2].top + q[2].height / 2)) < 2 && Math.abs(q[1].top + q[1].height / 2 - (q[2].top + q[2].height / 2)) < 4 && q[0].right <= q[1].left && q[1].right <= q[2].left, dentro: q[2].right <= innerWidth, et: Math.abs(et.top + et.height / 2 - (q[0].top + q[0].height / 2)) < 12 }; }, lg);
    ok(l.misma && l.dentro && l.et, `sentadillas ${lg} ${w} px: −, número y + no quedan en la misma línea ` + JSON.stringify(l));
  }
  await p.setViewportSize({ width: 360, height: 740 }); await p.evaluate(() => { S.lang = 'es'; render(); });
  await p.evaluate(() => { movS({ sq: 10 }); modal = 'squat'; render(); });
  const t = await p.evaluate(() => ({ h: document.querySelector('.sheet h3').textContent, n: document.querySelector('#sq-n').textContent, d: document.querySelectorAll('.sqd i').length }));
  ok(t.h === '10 sentadillas' && t.n === '0/10' && t.d === 10, 'sentadillas: la pantalla no usa N=10 ' + JSON.stringify(t));
  await p.click('[data-act=alsq]'); await p.waitForFunction(() => SQ);
  const f = await p.evaluate(() => { const h = 1 / 60, per = 2.6, y = t => { t -= 1; if (t < 0 || t > 10 * 3.4) return 0; const f = t % 3.4; return f > per ? 0 : -.2 * (1 - Math.cos(2 * Math.PI * f / per)); };
    let i = 0; for (let t = 0; t < 37; t += h) { const a = (y(t + h) - 2 * y(t) + y(t - h)) / h / h, e = new Event('devicemotion'); Object.defineProperties(e, { timeStamp: { value: 1000 + (++i) * h * 1000 }, acceleration: { value: { x: 0, y: a, z: 0 } }, accelerationIncludingGravity: { value: { x: 0, y: a + 9.8, z: 0 } } }); window.dispatchEvent(e); }
    return { n: SQ.n, txt: document.querySelector('.sheet').innerText }; });
  ok(f.n === 10 && /10\/10/.test(f.txt) && /Lograste tus 10 sentadillas/.test(f.txt), 'sentadillas: con N=10 no cuenta hasta 10 ' + JSON.stringify(f));
  // hasta 20: un punto por sentadilla; desde 21: barra de progreso accesible que avanza
  const pinta = n => p.evaluate(n => { sqStop(); movS({ sq: n }); modal = 'squat'; render(); const d = document.querySelector('#sq-d'); return { pb: d.getAttribute('role'), max: d.getAttribute('aria-valuemax'), now: d.getAttribute('aria-valuenow'), pts: document.querySelectorAll('.sqd i').length }; }, n);
  let q = await pinta(20); ok(q.pb === null && q.pts === 20, 'sentadillas: con 20 no hay 20 puntos ' + JSON.stringify(q));
  q = await pinta(30); ok(q.pb === 'progressbar' && q.max === '30' && q.now === '0' && q.pts === 0, 'sentadillas: con 30 no hay barra de progreso ' + JSON.stringify(q));
  await p.click('[data-act=alsq]'); await p.waitForFunction(() => SQ);
  q = await p.evaluate(() => { SQ.n = 12; sqPinta(); const d = document.querySelector('#sq-d'); return { now: d.getAttribute('aria-valuenow'), w: d.firstChild.style.width, t: document.querySelector('#sq-n').textContent }; });
  ok(q.now === '12' && q.w === '40%' && q.t === '12/30', 'sentadillas: la barra no avanza ' + JSON.stringify(q));
  await p.context().close();
}
// 6) Idiomas, textos completos y reducción de movimiento
for (const l of ['en', 'pt']) { pg = await abrir('android', { lang: l }); const t = await pg.evaluate(() => { movS({ on: true }); goTab('perfil'); render(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); const a = document.body.innerText; modal = 'squat'; render(); return a + document.querySelector('.sheet').innerText; });
  ok(!/Alerta de movimiento|sentadillas|Sostén|Vibra y destella/.test(t), l + ': quedaron textos en español'); }
pg = await abrir('android', {}, { reducedMotion: 'reduce' }); await come(pg, 1.2);
ok(await pg.$eval('.dest', e => getComputedStyle(e).animationName) === 'destq', 'con «reducir movimiento» sigue el destello a pantalla completa');
// 7) Todos los equipos: la alerta cabe y el halo cubre la pantalla (celular chico, grande, plegable, tableta, horizontal, escritorio; es/en/pt)
for (const [w, h] of [[320, 568], [360, 800], [393, 852], [412, 915], [440, 956], [280, 653], [884, 1104], [820, 1180], [1180, 820], [852, 393], [1440, 900]]) for (const pl of ['android', 'ios']) {
  pg = await abrir(pl, { lang: pl === 'ios' ? 'pt' : 'en' }, { viewport: { width: w, height: h } }); await pg.evaluate(() => __N.W.mover());
  const q = await pg.evaluate(() => { const a = document.querySelector('.alr').getBoundingClientRect(), d = document.querySelector('.dest').getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth && a.bottom <= innerHeight && [...document.querySelectorAll('.alr button')].every(b => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.right <= innerWidth && r.bottom <= innerHeight; }) && d.width === innerWidth && d.height === innerHeight; });
  ok(q, `${pl} ${w}×${h}: la alerta o el halo no caben`);
  await pg.click('.alb'); const fuera = await pg.evaluate(() => { const b = document.querySelector('[data-act=alsq]'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return Math.max(r.bottom - innerHeight, r.right - innerWidth); }); ok(fuera <= 2, `${pl} ${w}×${h}: no se alcanza «Empezar» por ${fuera} px`); // 2 px: Firefox en Linux se queda a 1,45 px al desplazar
  await pg.context().close();
}
// 8) Sensores distintos: de 15 a 200 lecturas por segundo, celular vertical, inclinado u horizontal, y equipos que solo entregan la aceleración con gravedad
for (const pl of ['android', 'ios']) for (const hz of [15, 50, 100, 200]) for (const [nom, u] of [['vertical', [0, 1, 0]], ['inclinado', [0, .77, .64]], ['horizontal', [1, 0, 0]]]) for (const solo of [false, true]) {
  if (solo && hz !== 50) continue;
  pg = await abrir(pl); await pg.evaluate(() => { modal = 'squat'; render(); }); await pg.click('[data-act=alsq]'); await pg.waitForFunction(() => SQ); await pg.waitForTimeout(100);
  const n = await pg.evaluate(({ s, hz, u, solo }) => { const h = 1 / hz, y = t => { t -= 2; if (t < 0 || t > 6 * 3.4) return 0; const f = t % 3.4; return f > 2.6 ? 0 : -.2 * (1 - Math.cos(2 * Math.PI * f / 2.6)); }, o = k => ({ x: u[0] * k * s, y: u[1] * k * s, z: u[2] * k * s });
    let i = 0; for (let t = 0; t < 19.2; t += h) { const a = (y(t + .01) - 2 * y(t) + y(t - .01)) / 1e-4, e = new Event('devicemotion'); Object.defineProperties(e, { timeStamp: { value: 1000 + (++i) * h * 1000 }, acceleration: { value: solo ? null : o(a) }, accelerationIncludingGravity: { value: o(a + 9.8) } }); window.dispatchEvent(e); } return SQ.n; }, { s: pl === 'ios' ? -1 : 1, hz, u, solo });
  ok(solo ? n >= 4 : n === 5, `${pl} ${hz} Hz ${nom}${solo ? ' sin aceleración lineal' : ''}: contó ${n}`); await pg.context().close();
}
// Configuraciones plegada: cerrada no muestra ajustes; al tocarla se despliega. iPhone ofrece 45/60/75 (30 guardado cae en 75) y guarda el tiempo elegido
{
  const p2 = await abrir('ios');
  const r = await p2.evaluate(() => { movS({ on: true, min: 30 }); goTab('perfil'); render(); const cerrado = !document.querySelector('[data-act=almov]') && /Configuraciones/.test(document.body.innerText);
    document.querySelector('[data-act=ajustes]').click(); const abierto = !!document.querySelector('[data-act=almov]');
    const op = [...document.querySelectorAll('[data-act=almin]')].map(b => +b.dataset.min), on = document.querySelector('[data-act=almin].on')?.dataset.min;
    return { cerrado, abierto, op, on }; });
  ok(r.cerrado, 'Configuraciones: cerrada todavía muestra los ajustes');
  ok(r.abierto, 'Configuraciones: al tocarla no se despliega');
  ok(r.op.join() === '45,60,75' && r.on === '75', 'iPhone: el selector no ofrece 45/60/75 o 30 no cae en 75: ' + JSON.stringify(r));
  await p2.click('[data-act=almin][data-min="60"]'); await p2.waitForTimeout(200);
  ok(await p2.evaluate(() => movG().min === 60 && __N.mover.some(o => o.min === 60)), 'iPhone: elegir 60 min no se guardó o no llegó al iPhone');
  await p2.context().close();
}
if (errores.length) fallas.push('errores de JavaScript: ' + [...new Set(errores)].join(' | '));
await b.close();
if (fallas.length) { console.error('✘ Alertas:\n  - ' + fallas.join('\n  - ')); process.exit(1); }
console.log('✔ Alertas: calorías, agua y movimiento vibran y destellan en su color; las sentadillas (5 a 50) se cuentan bien.');
