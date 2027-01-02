// Prueba de los widgets: simula la app instalada en Android y revisa lo que se le manda a los widgets,
// el agua sumada desde el widget, el enlace «Foto de comida» y el gesto Atrás.
// Uso: node tests/widgets.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };

// Capacitor de mentira: guarda lo que la app le manda al puente y deja disparar eventos
const STUB = () => {
  const L = {}, W = { updates: [], pend: '[]', L: {}, barras: [] };
  window.__W = W; window.__L = L; window.__exit = 0;
  const lis = (o) => (ev, fn) => { o[ev] = fn; return Promise.resolve({ remove() {} }); };
  const plugins = {
    App: { addListener: lis(L), exitApp() { window.__exit++; }, getLaunchUrl: () => Promise.resolve({ url: window.__launch || '' }) },
    MokiWidgets: { addListener: lis(W.L), update(o) { W.updates.push(o); return Promise.resolve(); }, takeWater() { const r = { items: W.pend }; W.pend = '[]'; return Promise.resolve(r); }, barras(o) { W.barras.push(o); return Promise.resolve(); } },
  };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => plugins[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true }); // sin video de inicio
};

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pg = await b.newPage({ viewport: { width: 412, height: 915 } });
const errores = []; pg.on('pageerror', e => errores.push(e.message));
await pg.addInitScript(STUB);
await pg.route(APP, r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){') }));
// Hora fija: el ánimo de Moki depende de la hora (a las 9 no hay comida ni agua atrasada)
const hora = (h) => { const d = new Date(); d.setHours(h, 0, 0, 0); return pg.clock.setFixedTime(d); }; await hora(9);
await pg.goto(APP); await pg.waitForTimeout(500);

// 1) Antes de la bienvenida: el widget recibe onb:false (muestra «Abre MokiFit»)
let u = await pg.evaluate(() => window.__W.updates.at(-1));
ok(u && JSON.parse(u.data).onb === false, 'sin perfil: no se mandó onb:false al widget');
ok(u && /^data:image\/png;base64,/.test(u.moki) && /^data:image\/png;base64,/.test(u.mokiSed), 'no se mandaron las imágenes de Moki');

// 2) Perfil hecho, en inglés, con comidas y agua de hoy
await pg.evaluate(() => {
  const d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const S = JSON.parse(localStorage.getItem('mt-state') || '{}');
  Object.assign(S, { _t: Date.now(), onb: true, lang: 'en', units: 'met', name: 'Ana',
    prof: Object.assign({ h: 165, age: 40, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 70 }, S.prof || {}, { sex: 'F', goal: 'lose', target: 70 }),
    weights: [{ d: '2026-10-01', kg: 82 }, { d: t, kg: 78 }],
    meals: [{ d: t, t: '08:00', n: 'Huevos', k: 420, p: 30, c: 20, f: 22 }, { d: '2026-01-01', t: '08:00', n: 'Viejo', k: 999, p: 9, c: 9, f: 9 }],
    water: { [t]: 750 } });
  S.tr = S.tr || { stage: 'none' };
  localStorage.setItem('mt-state', JSON.stringify(S)); window.__t = t;
});
await pg.reload(); await pg.waitForTimeout(800);
u = await pg.evaluate(() => window.__W.updates.at(-1));
const d = u && JSON.parse(u.data), t = await pg.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
ok(d && d.onb && d.d === t, 'con perfil: datos sin fecha de hoy');
ok(d && d.kcal === 420 && d.p === 30 && d.c === 20 && d.f === 22, 'calorías/macros de hoy mal sumadas: ' + JSON.stringify(d && [d.kcal, d.p, d.c, d.f]));
ok(d && d.kcalGoal > 1000 && d.pGoal > 0 && d.cGoal > 0 && d.fGoal > 0, 'faltan las metas de calorías y macros');
ok(d && d.water === 750 && d.waterGoal > 1000, 'agua de hoy o meta de agua mal');
ok(d && d.t.left === 'kcal left' && d.t.p === 'Protein' && d.t.agua === "Today's water" && /^Level \d$/.test(d.t.lvl), 'textos del widget no están en inglés: ' + JSON.stringify(d && d.t));
ok(d && d.big === '−4 kg' && d.sub === 'of 12 kg' && d.pct === 33, 'avance de Moki mal: ' + JSON.stringify(d && [d.big, d.sub, d.pct]));
ok(d && /to level \d/.test(d.foot), 'falta «lo que falta para el siguiente nivel»: ' + (d && d.foot));

// 3) Sin cambios no se vuelve a mandar nada (no gasta batería)
const n0 = await pg.evaluate(() => window.__W.updates.length);
await pg.evaluate(() => window.__L.pause && window.__L.pause()); await pg.waitForTimeout(100);
ok(await pg.evaluate(() => window.__W.updates.length) === n0, 'se reenvió al widget sin cambios');

// 4) Agua sumada desde el widget con la app abierta: entra al historial y vuelve al widget
// (sin llegar a la mitad de la meta de agua, así el ánimo de Moki no cambia y sus imágenes no se reenvían)
await pg.evaluate(t => { window.__W.pend = JSON.stringify([{ d: t, ml: 100 }, { d: t, ml: 150 }]); window.__W.L.agua(); }, t);
await pg.waitForTimeout(1200);
const agua = await pg.evaluate(t => JSON.parse(localStorage.getItem('mt-state')).water[t], t);
ok(agua === 1000, 'el agua del widget no entró al historial: ' + agua);
u = await pg.evaluate(() => window.__W.updates.at(-1));
ok(JSON.parse(u.data).water === 1000 && JSON.parse(u.data).waterGoal / 2 > 1000, 'el widget no recibió el agua nueva');
ok(!u.moki, 'se volvieron a mandar las imágenes de Moki sin que cambiara');
// 4b) Al cambiar el ánimo (a las 15 falta el almuerzo) sus imágenes sí se actualizan en el widget
await hora(15);
await pg.evaluate(t => { window.__W.pend = JSON.stringify([{ d: t, ml: 1500 }]); window.__W.L.agua(); }, t);
await pg.waitForTimeout(1500);
u = await pg.evaluate(() => window.__W.updates.at(-1));
ok(!!u.moki && !!u.mokiOk, 'Moki no cambió de ánimo en el widget al faltar el almuerzo');

// 4c) Sin espacio en el teléfono: el agua sigue en la cola del widget hasta que se pueda guardar (se perdía al cerrar la app)
await pg.evaluate(() => { if (document.querySelector('.ov')) window.__L.backButton({}); }); await pg.waitForTimeout(200);
await pg.evaluate(t => { const P = Storage.prototype, f = P.setItem; window.__lleno = f; P.setItem = function (k, v) { if (k === 'mt-state') throw new DOMException('lleno', 'QuotaExceededError'); return f.call(this, k, v); };
  window.__W.pend = JSON.stringify([{ d: t, ml: 250 }]); window.__W.L.agua(); }, t); await pg.waitForTimeout(300);
ok(await pg.evaluate(() => JSON.parse(window.__W.pend).length) === 1, 'sin espacio, el agua del widget salió de la cola y se perdía');
ok(await pg.evaluate(() => /falta espacio|out of space|couldn’t save/i.test(document.body.innerText)), 'sin espacio, no avisó que no se pudo guardar');
await pg.evaluate(() => { Storage.prototype.setItem = window.__lleno; window.__W.L.agua(); }); await pg.waitForTimeout(300);
ok(await pg.evaluate(t => window.__W.pend === '[]' && JSON.parse(localStorage.getItem('mt-state')).water[t], t) === 2750, 'al volver el espacio, el agua del widget no entró una sola vez');
// Casi lleno: cabe lo de ahora, pero no el vaso
await pg.evaluate(t => { const n = localStorage.getItem('mt-state').length + 40; Storage.prototype.setItem = function (k, v) { if (k === 'mt-state' && v.length > n) throw new DOMException('lleno', 'QuotaExceededError'); return window.__lleno.call(this, k, v); };
  window.__W.pend = JSON.stringify([{ d: t, ml: 250 }]); window.__W.L.agua(); }, t); await pg.waitForTimeout(300);
ok(await pg.evaluate(() => { Storage.prototype.setItem = window.__lleno; const n = JSON.parse(window.__W.pend).length; window.__W.pend = '[]'; return n; }) === 1, 'casi sin espacio, el agua del widget salió de la cola');
// Dos semanas en cola y 1.500 letras libres: al sumarlas todas no cabían y se perdían
await pg.evaluate(t => { const n = localStorage.getItem('mt-state').length + 1500; Storage.prototype.setItem = function (k, v) { if (k === 'mt-state' && v.length > n) throw new DOMException('lleno', 'QuotaExceededError'); return window.__lleno.call(this, k, v); };
  window.__W.pend = JSON.stringify([...Array(14)].map((_, i) => ({ d: new Date(Date.parse(t) - i * 864e5).toISOString().slice(0, 10), ml: 250 }))); window.__W.L.agua(); }, t); await pg.waitForTimeout(300);
ok(await pg.evaluate(() => { Storage.prototype.setItem = window.__lleno; const n = JSON.parse(window.__W.pend).length; window.__W.pend = '[]'; return n; }) === 14, 'con varios días en cola y poco espacio, el agua del widget salió de la cola');
// Con cuenta y la nube ya leída: si no cabe en el teléfono, tampoco sale de la cola (subía 1,5 s después; al cerrar antes, o si la nube no aceptaba, se perdía)
await pg.evaluate(t => { const P = Storage.prototype; P.setItem = function (k, v) { if (k === 'mt-state') throw new DOMException('lleno', 'QuotaExceededError'); return window.__lleno.call(this, k, v); };
  window.__ev("window.__g=[AU,syUnida,nubeYa,sube];AU={uid:'u1'};syUnida='u1';nubeYa=function(){return Promise.resolve();};sube=function(){};");
  window.__W.pend = JSON.stringify([{ d: t, ml: 250 }]); window.__W.L.agua(); }, t); await pg.waitForTimeout(300);
ok(await pg.evaluate(() => JSON.parse(window.__W.pend).length) === 1, 'sin espacio y con cuenta, el agua del widget salió de la cola antes de subir');
await pg.evaluate(() => { Storage.prototype.setItem = window.__lleno; window.__W.L.agua(); }); await pg.waitForTimeout(300);
ok(await pg.evaluate(t => window.__W.pend === '[]' && JSON.parse(localStorage.getItem('mt-state')).water[t], t) === 3000, 'con cuenta, al volver el espacio el agua del widget no entró una sola vez');
await pg.evaluate(() => window.__ev('AU=__g[0];syUnida=__g[1];nubeYa=__g[2];sube=__g[3];'));

// 5) «Foto de comida» desde el widget abre la ventana de comida
await pg.evaluate(() => { location.hash = '#progreso'; window.__L.appUrlOpen({ url: 'mokifit://foto' }); }); await pg.waitForTimeout(300);
ok(await pg.evaluate(() => location.hash === '#inicio' && !!document.querySelector('.ov')), 'mokifit://foto no abrió la ventana de comida en Hoy');

// 6) Gesto Atrás: cierra la ventana, luego (desde otra pestaña) vuelve a Hoy, y en Hoy sale
await pg.evaluate(() => window.__L.backButton({})); await pg.waitForTimeout(150);
ok(await pg.evaluate(() => !document.querySelector('.ov')), 'Atrás no cerró la ventana');
await pg.evaluate(() => window.__L.appUrlOpen({ url: 'mokifit://progreso' })); await pg.waitForTimeout(150);
ok(await pg.evaluate(() => location.hash === '#progreso'), 'mokifit://progreso no abrió Progreso');
await pg.evaluate(() => window.__L.backButton({})); await pg.waitForTimeout(150);
ok(await pg.evaluate(() => location.hash === '#inicio' && window.__exit === 0), 'Atrás no volvió a Hoy');
await pg.evaluate(() => window.__L.backButton({}));
ok(await pg.evaluate(() => window.__exit === 1), 'Atrás en Hoy no salió de la app');

// 6b) Borde a borde: las barras del sistema siguen el tema de la app (oscuro por defecto) y solo se piden al cambiar
let br = await pg.evaluate(() => window.__W.barras);
ok(br.length >= 1 && br.at(-1).oscuro === true && br.at(-1).color === '#14121f', 'las barras del sistema no recibieron el tema oscuro: ' + JSON.stringify(br.at(-1)));
await pg.evaluate(() => { const S = JSON.parse(localStorage.getItem('mt-state')); S.theme = 'light'; localStorage.setItem('mt-state', JSON.stringify(S)); });
await pg.reload(); await pg.waitForTimeout(600);
br = await pg.evaluate(() => window.__W.barras);
ok(br.length === 1 && br[0].oscuro === false && br[0].color === '#f6f4fb', 'con tema claro las barras debían ir con íconos oscuros, una sola vez: ' + JSON.stringify(br));

// 7) Moki en el widget: imagen real (no vacía)
const tam = await pg.evaluate(() => { const u = window.__W.updates.find(x => x.moki && JSON.parse(x.data).onb); return u ? u.moki.length : 0; });
ok(tam > 20000, 'la imagen de Moki para el widget está vacía o muy pequeña: ' + tam);

ok(!errores.length, 'errores de la app: ' + errores.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ Widgets:\n' + fallas.map(x => '  - ' + x).join('\n')); process.exit(1); }
console.log('✔ Widgets: datos, agua desde el widget, enlace a la cámara, gesto Atrás y color de las barras del sistema funcionan.');
