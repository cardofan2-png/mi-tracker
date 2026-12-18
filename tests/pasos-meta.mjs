// Prueba: meta de pasos editable (por persona, validada, sin tocar el plan), hora del dato en la tarjeta Actividad y franja detrás de la hora/batería al bajar.
// Uso: node tests/pasos-meta.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const APP = 'http://localhost/', HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const STUB = a => {
  const H = window.H = { steps: a.steps ?? 9000, upd: [], L: {}, cuelga: false };
  const r = v => new Promise(s => setTimeout(() => s(v), 20)), nada = () => Promise.resolve({ remove() {} });
  const Health = { isAvailable: () => r({ available: true }), requestAuthorization: () => r({ readAuthorized: ['steps'] }), checkAuthorization: () => r({ readAuthorized: ['steps'] }), saveSample: () => r({}), readSamples: () => r({ samples: [] }), queryWorkouts: () => r({ workouts: [] }),
    queryAggregated: o => H.cuelga ? Promise.reject(new Error('x')) : r({ samples: o.dataType === 'steps' ? [{ value: H.steps }] : [] }) };
  const pl = { Health, App: { addListener: (e, f) => { (H.L[e] = H.L[e] || []).push(f); return nada(); }, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: nada, update: o => { H.upd.push(JSON.parse(o.data)); return Promise.resolve(); }, takeWater: () => Promise.resolve({ items: '[]' }), pasosReloj: () => r({}) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true }); window.fetch = () => Promise.reject(new Error('off'));
  if (localStorage.getItem('mt-ini')) return; localStorage.setItem('mt-ini', 1);
  localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), onb: true, lang: a.lang || 'es', theme: a.theme || 'dark', units: 'met', name: 'M', legal: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60, }, ...(a.pasos !== undefined ? { metaPasos: a.pasos } : {}), weights: [{ d: '2026-10-01', kg: 72 }], hc: { on: true }, tr: { stage: 'none' } }));
};
const paginas = [];
async function nueva(a = {}) {
  const cx = await b.newContext({ viewport: { width: a.ancho || 390, height: 844 }, timezoneId: 'America/Bogota' }), p = await cx.newPage();
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); paginas.push(p);
  if (a.zona) await (await cx.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 48, bottom: 24, left: 0, right: 0 } });
  await p.clock.install({ time: new Date('2026-12-15T10:00:00-05:00') }); await p.addInitScript(STUB, a);
  await p.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
  await p.goto(APP); await p.clock.runFor(2500); return p;
}
const tarj = p => p.evaluate(() => { const t = document.querySelector('.vvn').closest('.tile'); return { txt: t.innerText, meta: t.dataset.meta || '', lleno: t.style.getPropertyValue('--f'), cabe: t.scrollWidth <= t.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth && [...t.querySelectorAll('*')].every(e => e.getBoundingClientRect().right <= t.getBoundingClientRect().right + 1), aro: (c => +(1 - c.getAttribute('stroke-dashoffset') / c.getAttribute('stroke-dasharray')).toFixed(2))(t.querySelectorAll('circle')[1]) }; });
const prof = p => p.evaluate(() => JSON.parse(localStorage.getItem('mt-state')).metaPasos);
const kcal = p => p.evaluate(() => H.upd.at(-1).kcalGoal);
const pon = async (p, v) => { if (!await p.$('#f-mp')) await p.evaluate(() => document.querySelector('[data-m=mpasos]').click()); await p.fill('#f-mp', v); await p.evaluate(() => document.querySelector('[data-act=mpasos]').click()); await p.clock.runFor(1200); };

// 1: por defecto 8.000 (quien ya usa la app no cambia); al subirla a 10.000 cambian anillo, llenado y «Meta ✓», y el plan queda igual
let p = await nueva(), t = await tarj(p); ok(/de 8\.000/.test(t.txt) && /Meta ✓/.test(t.meta) && t.aro === 1 && await prof(p) === undefined, '1 por defecto no es 8.000: ' + JSON.stringify(t));
const k0 = await kcal(p); await pon(p, '10.000'); t = await tarj(p);
ok(await prof(p) === 10000 && /de 10\.000/.test(t.txt) && !t.meta && t.lleno === '90%' && t.aro === .9, '1 la meta nueva no se aplica: ' + JSON.stringify(t)); ok(!await p.$('.sheet'), '1 la ventana no cierra');
for (const v of ['1000.5', '3000,5', '-5000', '1e4', '', '0', '50001']) { await pon(p, v); ok(await prof(p) === 10000, '1 aceptó «' + v + '»: ' + await prof(p)); } await p.evaluate(() => document.querySelector('.ov .x, [data-act=close], [data-act=x]')?.click());
for (const [v, n] of [['12.000', 12000], ['9,500', 9500], ['10 000', 10000]]) { await pon(p, v); ok(await prof(p) === n, '1 no aceptó «' + v + '»'); }
ok(k0 > 1000 && await kcal(p) === k0, '1 cambió el plan de calorías'); await p.reload(); await p.clock.runFor(2500); ok(/de 10\.000/.test((await tarj(p)).txt), '1 se pierde al recargar');
for (const v of ['', '999', '50001', 'abc']) { await pon(p, v); ok(await prof(p) === 10000 && await p.$('#f-mp'), '1 aceptó «' + v + '»'); }
// 2: un valor dañado (guardado o de la nube) vuelve a 8.000; los decimales se redondean
for (const [v, m] of [[-1, '8.000'], ['<img>', '8.000'], [1e9, '8.000'], [null, '8.000'], [12000.4, '12.000']]) { p = await nueva({ pasos: v }); ok((await tarj(p)).txt.includes('de ' + m), '2 valor dañado ' + v); }
ok(/SY_AJ=\[[^\]]*'prof'/.test(HTML), '2 el perfil ya no viaja con la cuenta');
// 3: 320 px, letra al 115 % y los tres idiomas
for (const [lang, x, l] of [['es', 'de 50.000', 'Leído'], ['en', 'of 50,000', 'Read'], ['pt', 'de 50.000', 'Lido']]) { p = await nueva({ ancho: 320, lang, pasos: 50000, steps: 48765 }); await p.evaluate(() => { const t = document.querySelector('.vvn').closest('.tile'); [...t.querySelectorAll('*')].map(e => [e, parseFloat(getComputedStyle(e).fontSize)]).forEach(([e, f]) => e.style.setProperty('font-size', f * 1.15 + 'px', 'important')); }); /* como el textZoom de Android, que la app limita a 115 % */ t = await tarj(p); ok(t.cabe, '3 se desborda en ' + lang); ok(t.txt.includes(x) && t.txt.includes(l), '3 texto en ' + lang + ': ' + t.txt);
  if (process.env.CAPTURA) await (await p.$('.tile:has(.vvn)')).screenshot({ path: process.env.CAPTURA + lang + '.png' });
  await p.evaluate(() => document.querySelector('[data-m=mpasos]').click()); await p.clock.runFor(400); ok(await p.evaluate(() => { const s = document.querySelector('.sheet'); return s.scrollWidth <= s.clientWidth + 1; }), '3 ventana desbordada en ' + lang); if (lang !== 'es') ok(!/Meta de pasos al día|Guardar$|Entre 1\.000 y/m.test(await p.evaluate(() => document.querySelector('.sheet').innerText)), '3 ventana sin traducir en ' + lang); }
// 4: la hora es la de la última lectura que sí respondió y avanza sola; nunca promete que el dato esté al día
p = await nueva(); ok(/Leído justo ahora/.test((await tarj(p)).txt), '4 sin hora'); await p.evaluate(() => { H.cuelga = true; }); await p.clock.runFor(5 * 6e4); ok(/Leído hace [45] min/.test((await tarj(p)).txt), '4 la hora no avanza si Salud no responde: ' + (await tarj(p)).txt);
await p.evaluate(() => { H.cuelga = false; }); await p.clock.runFor(62e3); ok(/Leído (justo ahora|hace 1 min)/.test((await tarj(p)).txt), '4 no se renueva al leer');
// 5: con la barra de estado encima, al bajar nada se ve detrás de la hora; en claro y oscuro; las ventanas y el menú quedan por encima
for (const theme of ['dark', 'light']) {
  p = await nueva({ zona: true, theme }); const franja = () => p.evaluate(() => { const c = getComputedStyle(document.body, '::before'); return { h: c.height, pos: c.position, bg: c.backgroundColor, fondo: getComputedStyle(document.body).backgroundColor, z: +c.zIndex, pe: c.pointerEvents }; });
  const f = await franja(); ok(f.h === '48px' && f.pos === 'fixed' && f.bg === f.fondo && f.pe === 'none', '5 franja en ' + theme + ': ' + JSON.stringify(f));
  const px = async () => { const s = (await p.screenshot({ clip: { x: 0, y: 0, width: 390, height: 48 } })).toString('base64'); return p.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = 390; c.height = 48; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, 390, 48).data, q = new Set(); for (let k = 0; k < d.length; k += 4) q.add(d[k] + ',' + d[k + 1] + ',' + d[k + 2]); return [...q]; }, s); };
  for (const y of [0, 150, 333, 700]) { await p.evaluate(y => scrollTo(0, y), y); await p.clock.runFor(300); const c = await px(); ok(c.length === 1, '5 hay contenido detrás de la hora (' + theme + ', bajando ' + y + '): ' + c.length + ' colores'); }
  if (process.env.CAPTURA) await p.screenshot({ path: process.env.CAPTURA + theme + '.png' });
  await p.evaluate(() => document.querySelector('[data-m=mpasos]').click()); await p.clock.runFor(400); ok(await p.evaluate(z => +getComputedStyle(document.querySelector('.ov')).zIndex > z && document.querySelector('.mx').getBoundingClientRect().top >= 48, f.z), '5 la franja tapa la ventana o el ✕'); ok((await px()).length >= 1 && f.z < 5, '5 tapa el menú');
}
p = await nueva(); ok(await p.evaluate(() => getComputedStyle(document.body, '::before').height) === '0px', '5 aparece sin zona segura');
for (const x of paginas) ok(!x.errs.length, 'errores de página: ' + x.errs.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Meta de pasos editable y validada, hora del dato en es/en/pt y franja detrás de la barra de estado en claro y oscuro.');
