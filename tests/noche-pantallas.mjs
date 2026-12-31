// Prueba: pendientes de pantallas (17-dic): letreros que se tapan o se parten, números, singulares, contraste, zonas de toque, ritmo real, avisos al guardar vacío, foco del teclado, y las piezas del reloj y del widget de iPhone.
// Uso: node tests/noche-pantallas.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const leer = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ORIG = process.env.HTML ? readFileSync(process.env.HTML, 'utf8') : leer('www/index.html'), HTML = ORIG.replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); }, J = JSON.stringify, HOY = '2026-12-15';
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const STUB = a => {
  const r = v => Promise.resolve(v), nada = () => r({ remove() {} });
  Object.defineProperty(navigator, 'webdriver', { get: () => true }); window.fetch = () => Promise.reject(new Error('off'));
  sessionStorage.setItem('carga', +sessionStorage.getItem('carga') + 1);
  if (a.nativo) { const pl = { App: { addListener: nada, getLaunchUrl: () => r({ url: '' }) }, MokiWidgets: { addListener: nada, update: () => r({}), takeWater: () => r({ items: '[]' }), pasosReloj: o => { const L = JSON.parse(sessionStorage.getItem('pr') || '[]'); L.push(Object.assign({ c: +sessionStorage.getItem('carga') }, o)); sessionStorage.setItem('pr', JSON.stringify(L)); return r({}); } } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => pl[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) }; }
  if (localStorage.getItem('mt-ini')) return; localStorage.setItem('mt-ini', 1); if (a.ls) for (const k in a.ls) localStorage.setItem(k, a.ls[k]);
  localStorage.setItem('mt-state', JSON.stringify(Object.assign({ _t: Date.now(), onb: true, lang: a.lang || 'es', theme: a.theme || 'dark', units: 'met', name: 'M', legal: true, catLvl: 9, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72.5 }], tr: { stage: 'none' } }, a.st || {})));
};
const paginas = [];
async function nueva(a = {}) {
  const cx = await b.newContext({ viewport: { width: a.ancho || 390, height: 844 }, timezoneId: 'America/Bogota', reducedMotion: 'reduce' }), p = await cx.newPage();
  p.errs = []; p.on('pageerror', e => { if (!/stub$/.test(e.message)) p.errs.push(e.message); }); paginas.push(p);
  await p.clock.install({ time: new Date(HOY + 'T10:00:00-05:00') }); await p.addInitScript(STUB, a);
  await p.route('https://fonts.*/**', r => r.abort()); // sin la letra de la web: mientras carga, el navegador mide con la de respaldo. Se usa Inter instalada en el equipo (en GitHub la pone build.yml)
  await p.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
  await p.goto('http://localhost/'); await p.clock.runFor(2500); await p.evaluate(() => document.getElementById('intro')?.remove()); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c), txt = (p, q) => p.evaluate(q => document.querySelector(q)?.innerText || '', q);
const letra = p => p.evaluate(() => [...document.querySelectorAll('.tile *')].map(e => [e, parseFloat(getComputedStyle(e).fontSize)]).forEach(([e, f]) => e.style.setProperty('font-size', f * 1.15 + 'px', 'important'))); // como el textZoom de Android, que la app limita a 115 %
const com = k => ({ meals: [{ _id: 'a', d: HOY, t: '08:00', n: 'x', k, p: 100, c: 1, f: 1, fi: 1 }], water: { [HOY]: 3000 } });
let p;
// 1: el exceso de calorías y «Meta ✓» no tapan el título, ni a 320 px ni con la letra al 115 %
for (const [lang, ancho, z] of [['es', 320], ['en', 320], ['pt', 320], ['es', 360], ['es', 390], ['es', 320, 1], ['es', 412, 1]]) {
  p = await nueva({ lang, ancho, st: com(3800) }); if (z) await letra(p);
  const r = await p.evaluate(() => { const choca = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    return [...document.querySelectorAll('.tile.tover,.tile.tok')].map(t => { const h = t.querySelector('.tlh'), g = document.createRange(); g.selectNodeContents(h.firstChild); const a = g.getBoundingClientRect(), T = t.getBoundingClientRect(), s = h.querySelector('.tov'), c = getComputedStyle(t, '::after'), n = x => parseFloat(c[x]);
      const i = s ? s.getBoundingClientRect() : { right: T.right - 1 - n('right'), left: T.right - 1 - n('right') - n('width') - n('paddingLeft') - n('paddingRight'), top: T.top + 1 + n('top') + 4, bottom: T.top + 1 + n('top') + n('height') + n('paddingTop') };
      const u = t.querySelector('.tb,.rb').getBoundingClientRect(); return { t: h.innerText, over: t.classList.contains('tover'), mal: choca({ left: a.left, right: a.right, top: a.top + 4, bottom: a.bottom - 4 }, i) || (s && (choca(i, u) || i.right > T.right || !/kcal/.test(s.innerText))) }; }); });
  ok(r.some(x => x.over) && r.filter(x => !z || x.over).every(x => !x.mal), `1 la insignia tapa el título (${lang}, ${ancho}${z ? ', 115 %' : ''}): ${J(r)}`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '1 se desborda');
}
// 2: miles iguales en todo Perfil; decimales con coma en español y portugués, con punto en inglés (mg y regla de peso)
const TR = { tr: { stage: 'using', med: 'Wegovy', mg: '0.25', freq: 7 }, doses: [{ d: '2026-12-14', t: '08:00', med: 'Wegovy', mg: '0.25', site: 'Muslo izq' }] };
for (const [lang, kc, ga, mg, kg] of [['es', '1.484', '1.979', '0,25', '72,5'], ['pt', '1.484', '1.979', '0,25', '72,5'], ['en', '1,484', '1,979', '0.25', '72.5']]) {
  p = await nueva({ lang, st: { ...TR, ...com(300) } }); let t = await txt(p, '.wrap'); ok(t.includes(mg + ' mg'), `2 mg en Hoy (${lang})`);
  ok(/1[.,]184/.test(await txt(p, '.moki')), `2 Moki sin miles (${lang}): ` + await txt(p, '.moki'));
  await ev(p, "tab='perfil';render()"); t = await txt(p, '.wrap'); ok(t.split(kc).length === 3 && t.includes(ga) && !/\d{4} ?kcal|1484|1979/.test(t), `2 miles distintos en Perfil (${lang}): ` + (t.match(/1.?[49]\d\d/g) || []));
  await ev(p, "tab='plan';planSub='trat';render()"); t = await txt(p, '.wrap'); ok(t.split(mg + ' mg').length >= 3 && !(lang !== 'en' && /\d\.\d+ mg/.test(t)), `2 mg en Tratamiento (${lang})`);
  await ev(p, "modal='dose';render()"); ok((await txt(p, '.sheet')).includes(mg + ' mg'), `2 mg al registrar la dosis (${lang})`);
  await ev(p, "modal='tr';render()"); ok(await p.inputValue('#f-mg') === mg, `2 mg al editar (${lang}): ` + await p.inputValue('#f-mg')); await p.click('[data-act=tr]'); ok(await ev(p, 'S.tr.mg') === '0.25', '2 guardar cambió los mg: ' + await ev(p, 'S.tr.mg'));
  await ev(p, "modal='weight';render()"); await p.clock.runFor(600); ok(await p.inputValue('#rv') === kg, `2 regla de peso (${lang}): ` + await p.inputValue('#rv')); await p.click('[data-act=weight]'); ok(await ev(p, 'curW()') === 72.5, '2 la regla guardó ' + await ev(p, 'curW()'));
  if (lang === 'es') { await ev(p, "modal='weight';render()"); await p.fill('#rv', '71,4'); await p.evaluate(() => document.activeElement.blur()); await p.clock.runFor(900); ok(await p.inputValue('#rv') === '71,4', '2 la regla no conserva lo escrito con coma'); await p.click('[data-act=weight]'); ok(await ev(p, 'curW()') === 71.4, '2 escribir con coma guardó ' + await ev(p, 'curW()')); ok(await ev(p, 'atob(btoa(reportPDF())).includes("0,25 mg")'), '2 mg en el informe'); }
}
// 3: con 1, singular; con 2, plural
p = await nueva(); for (const [l, L] of Object.entries({ es: ['1 día seguido registrando', '1 registro', '1 aplicación registrada', '1 alimento encontrado', 'Te queda 1 foto gratis de 2 hoy', 'Te queda 1 consulta gratis de 8 hoy'], en: ['1-day logging streak', '1 entry', '1 injection logged', '1 food found', '1 of 2 free photos left today', '1 of 8 free questions left today'], pt: ['1 dia seguido registrando', '1 registro', '1 aplicação registrada', '1 alimento encontrado', 'Resta 1 foto grátis de 2 hoje', 'Resta 1 consulta grátis de 8 hoje'] }))
  { const r = await ev(p, `S.lang='${l}';[['{0} días seguidos registrando',[1]],['{0} registros',[1]],['{0} aplicaciones registradas',[1]],['{0} alimentos encontrados',[1]],['Te quedan {0} de {1} fotos gratis hoy',[1,2]],['Te quedan {0} de {1} consultas gratis hoy',[1,8]]].map(function(x){return Tf(x[0],x[1]);})`); ok(J(r) === J(L), `3 singular en ${l}: ${J(r)}`); }
ok(await ev(p, "S.lang='es';Tf('{0} días seguidos registrando',[2])+Tf('{0} registros',[0])") === '2 días seguidos registrando0 registros', '3 se dañó el plural');
await ev(p, `S.weights=[{d:'${HOY}',kg:72}];render()`); ok(await p.evaluate(() => document.querySelector('.hsk').title) === '1 día seguido registrando', '3 la racha de 1 en Hoy');
// 4: «Cintura» (guía de medidas) con contraste AA en los dos temas
for (const theme of ['dark', 'light']) { p = await nueva({ theme }); await ev(p, "modal='meas';render()"); const c = await p.evaluate(() => { const n = s => s.match(/[\d.]+/g).slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0), e = document.querySelector('.mtip b'), a = n(getComputedStyle(e).color), f = n(getComputedStyle(e.closest('.mguide')).backgroundColor); return (Math.max(a, f) + .05) / (Math.min(a, f) + .05); }); ok(c >= 4.5, `4 contraste de Cintura en ${theme}: ${c.toFixed(2)}`); }
// 5: botones de agua: 44 px de toque, sin montarse ni salirse, y la píldora se ve igual (33 px)
for (const ancho of [320, 390]) { p = await nueva({ ancho, st: com(300) }); const r = await p.evaluate(() => { const t = document.querySelector('.tact').closest('.tile').getBoundingClientRect(); return [...document.querySelectorAll('.tact .tp')].map(e => { const q = e.getBoundingClientRect(), c = getComputedStyle(e); return { w: q.width, h: q.height, i: q.left, d: q.right, dentro: q.left >= t.left && q.right <= t.right && q.bottom <= t.bottom, vis: q.height - parseFloat(c.borderTopWidth) * 2, clip: c.backgroundClip }; }); });
  ok(r.length === 2 && r.every(x => x.w >= 44 && x.h >= 44 && x.dentro && x.vis <= 34 && x.clip === 'padding-box') && r[0].d <= r[1].i + .5, `5 botones de agua a ${ancho}: ${J(r)}`); }
// 6: ninguna palabra partida en las tarjetas de Hoy, tampoco «alimentação» con la letra al 115 %
for (const lang of ['pt', 'es', 'en']) for (const ancho of [320, 360, 390, 412]) for (const z of lang === 'pt' ? [0, 1] : [0]) { p = await nueva({ lang, ancho, st: { fastPlan: { h: 16, eat: '08:00' } } }); if (z) await letra(p);
  const r = await p.evaluate(() => [...document.querySelectorAll('.tile .tb')].flatMap(e => { const n = e.firstChild; return !n || n.nodeType !== 3 ? [] : [...n.nodeValue.matchAll(/\S+/g)].filter(m => { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const q = [...g.getClientRects()]; return q.length > 1 && q.at(-1).top > q[0].top + 5; }).map(m => m[0]); }));
  ok(z ? !r.includes('alimentação') : !r.length, `6 palabra partida (${lang}, ${ancho}${z ? ', 115 %' : ''}): ${r}`); }
// 7: el ritmo de Perfil es el que da la fecha de la meta
for (const [prof, kg, esp] of [[{ h: 155, age: 60, sex: 'F', act: 1.2, goal: 'lose', rate: 1, target: 50 }, 60, '−0,12 kg'], [{ h: 180, age: 30, sex: 'M', act: 1.55, goal: 'lose', rate: .5, target: 80 }, 90, '−0,5 kg'], [{ h: 180, age: 30, sex: 'M', act: 1.55, goal: 'gain', rate: .5, target: 75 }, 70, '+0,45 kg']]) {
  p = await nueva({ st: { prof, weights: [{ d: '2026-10-01', kg }] } }); await ev(p, "tab='perfil';render()"); const t = await txt(p, '.tiles'); ok(t.includes(esp + ' por semana'), `7 ritmo (esperado ${esp}): ` + t.slice(0, 60));
  const r = await ev(p, `(function(){var P=plan();return [Math.round((new Date(P.eta)-new Date(today()))/864e5),(Math.abs(S.prof.target-curW())+(P.gain?0:Math.log(P.rate/.05)))/P.rate*7];})()`); ok(Math.abs(r[0] - r[1]) <= 1, '7 la fecha no sale de ese ritmo: ' + r); }
// 8: guardar vacío explica qué falta, en los tres idiomas; el aviso se va al corregir y no se guarda nada
for (const [lang, L] of [['es', ['nombre del suplemento', 'tipo de la escala', 'una medida']], ['en', ['supplement’s name', 'type on the scale', 'one measurement']], ['pt', ['nome do suplemento', 'tipo da escala', 'uma medida']]]) { p = await nueva({ lang });
  for (const [i, m, act, lista] of [[0, 'supp', 'suppadd', 'supp'], [1, 'bowel', 'bowel', 'bowel'], [2, 'meas', 'meas', 'meas']]) { await ev(p, `modal='${m}';render()`); await p.click(`[data-act=${act}]`); await p.click(`[data-act=${act}]`);
    const t = await p.evaluate(() => [...document.querySelectorAll('.sheet [role=alert]')].map(e => e.innerText).join('|')); ok(t.includes(L[i]) && !t.includes('|'), `8 ${m} vacío sin explicación (${lang}): «${t}»`); ok(await ev(p, `(S.${lista}||[]).length`) === 0, `8 ${m} guardó vacío`);
    if (m === 'bowel') await p.click('[data-bt="4"]'); else await p.fill(m === 'supp' ? '#sp-n' : '#ms-cin', m === 'supp' ? 'Hierro' : '80'); ok(!await p.$('.sheet [role=alert]'), `8 ${m}: el aviso no se quita`); await p.click(`[data-act=${act}]`); ok(await ev(p, `S.${lista}.length`) === 1, `8 ${m} no guardó lo correcto`); } }
// 9: teclado: el foco entra en la ventana, Tab da la vuelta sin salir y al cerrar vuelve al botón que la abrió (también tras pasar por el menú y tras un redibujo)
p = await nueva(); const donde = () => p.evaluate(() => { const a = document.activeElement; return [a.dataset.m || a.dataset.tab || a.dataset.act || a.className || a.tagName, !!a.closest('.sheet')]; });
ok(await p.evaluate(() => document.documentElement.lang) === 'es', '9 sin idioma de página');
for (const [abre, pasos] of [['.navadd', 1], ['.qb[data-m=weight]', 0], ['.tile[data-m=meals]', 0]]) { await p.focus(abre); await p.keyboard.press('Enter'); await p.clock.runFor(300); ok((await donde())[1], '9 el foco no entra: ' + abre);
  if (pasos) { await p.focus('.sheet [data-m=meas]'); await p.keyboard.press('Enter'); ok(await p.$('#ms-cin'), '9 no pasó del menú a Medidas'); }
  for (const k of ['Tab', 'Shift+Tab']) for (let i = 0; i < 24; i++) { await p.keyboard.press(k); const d = await donde(); if (!d[1]) { ok(false, `9 ${k} saca el foco de la ventana (${abre}): ${d}`); break; } }
  await p.keyboard.press('Escape'); await p.clock.runFor(300); ok(!await p.$('.sheet') && await p.evaluate(q => document.activeElement === document.querySelector(q), abre), `9 al cerrar no vuelve a ${abre}: ` + await donde()); await ev(p, 'render()'); ok(await p.evaluate(q => document.activeElement === document.querySelector(q), abre), '9 un redibujo pierde el foco: ' + abre); }
await p.evaluate(() => { document.activeElement.blur(); const b = document.querySelector('.qb[data-m=weight]'); b.click(); }); await p.clock.runFor(100); await p.click('.sheet .mx'); ok((await donde())[0] === 'weight', '9 iPhone (el toque no da foco): no vuelve: ' + await donde());
await p.mouse.click(5, 5); await p.click('.qb[data-m=weight]'); await p.click('.sheet .mx'); ok(!await p.evaluate(() => document.activeElement.matches(':focus-visible')), '9 con el dedo queda un borde de foco a la vista');
// 10: código muerto
ok(!/actCard/.test(ORIG), '10 actCard sigue ahí');
// 12: al entrar otra cuenta, Android deja de guardar los pasos del reloj, pedido en la página nueva; los del dueño vuelven con él
{ const TS = Date.parse(HOY + 'T09:59:00-05:00'), au = uid => J({ email: uid + '@b.c', uid, tok: 'x.e30.x', ref: 'r', exp: TS + 9e8 }), entra = async u => { await p.evaluate(a => { sessionStorage.removeItem('pr'); localStorage.setItem('mt-auth', a); }, au(u)); await p.reload(); await p.clock.runFor(2500); return p.evaluate(() => ({ L: JSON.parse(sessionStorage.getItem('pr') || '[]'), yo: +sessionStorage.getItem('carga'), pr: localStorage.getItem('mt-pr') })); };
  p = await nueva({ nativo: 1, st: { uid: 'u' }, ls: { 'mt-auth': au('u'), 'mt-pr': J({ date: HOY, steps: 7856, ts: TS }) } });
  let r = await entra('otro'); ok(r.L.some(o => o.borrar && o.no && o.c === r.yo) && !r.L.some(o => o.pedir), '12 Android sigue guardando los pasos: ' + J(r.L)); ok(r.pr === '{"no":1}' && /7856/.test(await p.evaluate(() => localStorage.getItem('mt-pr@u'))), '12 se perdieron los del dueño');
  await ev(p, "S.uid='otro';guarda()"); r = await entra('u'); ok(/7856/.test(r.pr) && r.L.some(o => o.pedir && o.c === r.yo) && !r.L.some(o => o.borrar && o.c === r.yo), '12 al volver el dueño no se reanudan: ' + J(r)); }
// 11 y 13: sin SDK de Android ni Xcode se revisa el código
const pasos = leer('android/wear/src/main/java/com/ricardo/mitracker/Pasos.java'), swift = leer('ios/App/MokiWidgets/MokiWidgets.swift');
ok(/boolean reintentar\(Context c\) \{\s*if \(!Estado\.prefs\(c\)\.getBoolean\("pasosMal", false\) \|\| !permiso\(c\) \|\| !hace\(c, "pasosReg", 5 \* 60_000\)\) return false;\s*registrar\(c\);/.test(pasos) && /enviar\(c, true\);\s*if \(reintentar\(c\)\) return;/.test(pasos), '11 un registro fallido no se repite a los 5 min');
ok(/if \(mal != antes\) try \{ TileService\.getUpdater\(c\)\.requestUpdate\(Tile\.class\)/.test(pasos) && leer('android/wear/src/main/java/com/ricardo/mitracker/Tile.java').includes('Pasos.reintentar(this);'), '11 el Tile no se entera del fallo');
ok(/date\(byAdding: \.day, value: 1, to: hoy0\)/.test(swift) && !/addingTimeInterval\(86400\)/.test(swift), '13 el widget de iPhone calcula «mañana» con 24 h fijas');
// 14: un número fuera de la regla no se recorta en silencio («7» guardaba 30 kg, «725» 250, «16» lb 66 lb, «25» mg 20): avisa y no guarda ni avanza
for (const [lang, units, mal, bien, kg, rango] of [['es', 'met', '7', '70', 70, /30.*250\skg/], ['es', 'met', '725', '72,5', 72.5, /30.*250\skg/], ['en', 'imp', '16', '160', 72.575, /66.*550\slb/], ['pt', 'met', '0', '80', 80, /30.*250\skg/]]) {
  p = await nueva({ lang, st: { units } }); await ev(p, "modal='weight';render()"); await p.clock.runFor(600);
  await p.fill('#rv', mal); await p.click('[data-act=weight]'); await p.clock.runFor(900);
  ok(J(await ev(p, 'S.weights.map(function(x){return x.kg;})')) === '[72.5]' && await ev(p, 'modal') === 'weight', `14 «${mal}» (${lang}) se guardó: ` + J(await ev(p, 'S.weights')));
  const av = await txt(p, '#falta'); ok(rango.test(av) && (lang === 'es' || !/Escribe/.test(av)), `14 sin aviso o sin traducir con «${mal}» (${lang}): ${av}`);
  ok(await p.evaluate(() => document.getElementById('rv')?.value) === mal, `14 se borró lo escrito «${mal}»: ` + await p.evaluate(() => document.getElementById('rv')?.value));
  if (!(await p.$('#rv'))) continue; await p.fill('#rv', bien); ok(!(await txt(p, '#falta')), '14 el aviso sigue al corregir'); await p.click('[data-act=weight]');
  ok(Math.abs(await ev(p, 'curW()') - kg) < .01 && await ev(p, 'modal') == null, `14 al corregir a «${bien}» no guardó: ` + await ev(p, 'curW()'));
}
// 14b (escaneo 22-dic): al corregir con la regla, el aviso se va; y la unidad no queda sola en otro renglón (espacio duro)
p = await nueva({ lang: 'pt', st: { units: 'imp' } }); await ev(p, "modal='weight';render()"); await p.clock.runFor(600);
await p.fill('#rv', '7'); await p.click('[data-act=weight]'); await p.clock.runFor(900); ok(/550\u00a0lb/.test(await txt(p, '#falta')), '14b el aviso no une «550 lb» con espacio duro: ' + JSON.stringify(await txt(p, '#falta')));
await ev(p, "RC.touched=true;rGo(165.6);document.getElementById('rl').dispatchEvent(new Event('scroll'));0"); await p.clock.runFor(300);
ok(!(await txt(p, '#falta')) && !(await ev(p, 'RC.bad')), '14b el aviso sigue tras mover la regla: ' + await txt(p, '#falta'));
{ // bienvenida: peso, edad y dosis fuera de rango no dejan avanzar; dentro del rango sí
  p = await nueva({ st: { tr: { stage: 'using', med: 'Mounjaro', mg: '5', freq: 7 } } }); await ev(p, "startOnb()"); await p.clock.runFor(600);
  for (const [q, mal, rango, campo, bien, val] of [['¿Cuál es tu peso actual?', '7', /30.*250\skg/, 'w', '68', 68], ['¿Cuántos años tienes?', '120', /16.*90\saños/, 'age', '40', 40], ['¿Con qué dosis?', '25', /0.*20\smg/, 'mg', '7,5', '7.5']]) {
    await ev(p, `step=STEPS.findIndex(function(s){return s.q==='${q}';});phase='ans';render()`); await p.clock.runFor(600); const antes = await ev(p, 'step'), v0 = await ev(p, `tmp.${campo}`);
    if (!(await p.$('#rv'))) { ok(0, `14 bienvenida «${q}» sin regla: paso ${antes}`); continue; } await p.fill('#rv', mal); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(600);
    ok(await ev(p, 'step') === antes && J(await ev(p, `tmp.${campo}`)) === J(v0) && rango.test(await txt(p, '#falta')), `14 bienvenida «${q}» con «${mal}» avanzó o no avisó: ${await ev(p, 'step')} ${J(await ev(p, `tmp.${campo}`))} ${await txt(p, '#falta')}`);
    if (!(await p.$('#rv'))) continue; if (await ev(p, 'step') !== antes) continue; await p.fill('#rv', bien); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(600);
    ok(await ev(p, 'step') !== antes && J(await ev(p, `tmp.${campo}`)) === J(val), `14 bienvenida «${q}» con «${bien}» no avanzó: ${J(await ev(p, `tmp.${campo}`))}`);
  }
}
{ // iPhone: tocar Guardar no quita el foco del campo y `change` llega después del clic; y un texto que no es número tampoco guarda el peso viejo
  for (const [mal, m] of [['7', 'iphone'], ['725', 'iphone'], ['abc', 'texto']]) {
    p = await nueva(); await ev(p, "modal='weight';render()"); await p.clock.runFor(600); await p.fill('#rv', mal);
    if (m === 'iphone') await p.evaluate(() => { document.getElementById('rv').focus(); document.querySelector('[data-act=weight]').click(); }); else await p.click('[data-act=weight]');
    await p.clock.runFor(600); ok(J(await ev(p, 'S.weights.map(function(x){return x.kg;})')) === '[72.5]' && await ev(p, 'modal') === 'weight' && /30.*250\skg/.test(await txt(p, '#falta')), `14 «${mal}» (${m}) guardó o no avisó: ` + J(await ev(p, 'S.weights')) + ' ' + await txt(p, '#falta'));
  }
  p = await nueva({ st: { units: 'imp' } }); await ev(p, "startOnb()"); await p.clock.runFor(600); await ev(p, "step=STEPS.findIndex(function(s){return s.q==='¿Cuál es tu estatura?';});phase='ans';render()"); await p.clock.runFor(600);
  const e0 = await ev(p, 'step'); await p.fill('#rv', '5'); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(600); ok(await ev(p, 'step') === e0 && /4′ 0″.*7′ 6″/.test(await txt(p, '#falta')), '14 estatura «5» en pies avanzó: ' + await txt(p, '#falta'));
  await p.fill('#rv', "5'6"); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(600); ok(await ev(p, 'step') !== e0 && await ev(p, 'tmp.h') === 168, '14 estatura «5\'6» no avanzó: ' + await ev(p, 'tmp.h'));
}
{ // 14c (turno 24-dic): tras el aviso, un desplazamiento que no hizo la persona (animación de la regla, rShow tardío) no devuelve el campo al valor anterior ni quita el aviso; si no, el segundo toque guardaba ese valor (dosis 25 → 1 mg)
  const dosis = async () => { const p = await nueva({ st: { tr: { stage: 'using', med: 'Mounjaro', mg: '1', freq: 7 } } }); await ev(p, "startOnb()"); await p.clock.runFor(600);
    await ev(p, "step=STEPS.findIndex(function(s){return s.q==='¿Con qué dosis?';});phase='ans';render()"); await p.clock.runFor(600); return p; };
  const mira = async (p, q, m) => { const v = await p.evaluate(() => document.getElementById('rv')?.value); ok(v === '25' && await ev(p, 'RC.bad') === 1 && /0.*20\smg/.test(await txt(p, '#falta')), `14c ${m}: el campo volvió a «${v}» o se quitó el aviso: ` + await txt(p, '#falta'));
    const e0 = await ev(p, 'step'); await p.click(q); await p.clock.runFor(600); ok(await ev(p, 'step') === e0 && await ev(p, 'tmp.mg') === '1', `14c ${m}: el segundo toque avanzó con ` + await ev(p, 'tmp.mg')); };
  p = await dosis(); await p.fill('#rv', '25'); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(300);
  await ev(p, "document.getElementById('rl').dispatchEvent(new Event('scroll'));0"); await p.clock.runFor(300); await mira(p, '.foot [data-ob="1"]', 'desplazamiento del programa');
  p = await dosis(); await p.fill('#rv', '7,5'); await p.keyboard.press('Tab'); await p.fill('#rv', '25'); await p.click('.foot [data-ob="1"]');
  await p.clock.runFor(100); await p.waitForTimeout(150); await p.clock.runFor(900); await mira(p, '.foot [data-ob="1"]', '7,5 y luego 25');
  p = await dosis(); await p.dispatchEvent('#rl', 'pointerdown'); await p.fill('#rv', '25'); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(300); // la regla tocada ANTES del aviso no cuenta como corrección
  await ev(p, "document.getElementById('rl').dispatchEvent(new Event('scroll'));0"); await p.clock.runFor(300); await mira(p, '.foot [data-ob="1"]', 'regla tocada antes del aviso');
  if (!(await p.$('#rl'))) p = await dosis(), await p.fill('#rv', '25'), await p.click('.foot [data-ob="1"]'), await p.clock.runFor(300);
  await p.dispatchEvent('#rl', 'pointerdown'); await ev(p, "document.getElementById('rl').scrollLeft+=200;0"); await p.waitForTimeout(100); await p.clock.runFor(300); // tocarla DESPUÉS sí corrige
  const vr = await p.evaluate(() => document.getElementById('rv')?.value); ok(!(await txt(p, '#falta')) && vr !== '25' && !(await ev(p, 'RC.bad')), '14c mover la regla tras el aviso no corrige: ' + vr);
  { const e0 = await ev(p, 'step'); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(600); ok(await ev(p, 'step') !== e0 && await ev(p, 'tmp.mg') === String(parseFloat(vr.replace(',', '.'))), '14c tras mover la regla no guardó lo que muestra: ' + vr + ' ' + await ev(p, 'tmp.mg')); }
  p = await nueva(); await ev(p, "startOnb()"); await p.clock.runFor(600); // «Meta sugerida» tras el aviso escribe la meta y deja avanzar
  await ev(p, "tmp.w=72.5;tmp.h=168;tmp.target=45;step=STEPS.findIndex(function(s){return s.q==='¿Qué peso deseas alcanzar?';});phase='ans';render()"); await p.clock.runFor(600);
  await p.fill('#rv', '7'); await p.click('.foot [data-ob="1"]'); await p.clock.runFor(300);
  if (!(await p.$('[data-act=usesug]'))) ok(0, '14c sin botón de meta sugerida'); else { await p.click('[data-act=usesug]'); await p.clock.runFor(900); const vs = await p.evaluate(() => document.getElementById('rv')?.value), e0 = await ev(p, 'step');
    await p.click('.foot [data-ob="1"]'); await p.clock.runFor(600); ok(vs !== '7' && await ev(p, 'step') !== e0 && await ev(p, 'tmp.target') === parseFloat(vs.replace(',', '.')), `14c «Meta sugerida» tras el aviso: campo «${vs}», meta ` + await ev(p, 'tmp.target')); }
  p = await nueva(); await ev(p, "modal='weight';render()"); await p.clock.runFor(600); await p.fill('#rv', '7'); await p.click('[data-act=weight]'); await p.clock.runFor(300);
  await ev(p, "document.getElementById('rl').dispatchEvent(new Event('scroll'));0"); await p.clock.runFor(300); await p.click('[data-act=weight]'); await p.clock.runFor(600);
  ok(J(await ev(p, 'S.weights.map(function(x){return x.kg;})')) === '[72.5]' && await p.evaluate(() => document.getElementById('rv')?.value) === '7', '14c peso: el segundo toque guardó el valor anterior: ' + J(await ev(p, 'S.weights')));
}
{ // 15 (escaneo 29-dic): el número de la regla va centrado sobre ella, y el informe escribe pies y pulgadas (antes «5 5»)
  p = await nueva(); await ev(p, "modal='weight';render()"); await p.clock.runFor(600);
  const d = await p.evaluate(() => { const m = q => { const r = document.querySelector(q).getBoundingClientRect(); return r.left + r.width / 2; }; return Math.abs(m('#rl') - m('#rv')); }); ok(d < 40, '15 el número de la regla no está centrado: ' + Math.round(d) + ' px');
  const h = await ev(p, "S.units='imp';pdfTxt(fH(165))"); ok(h === '5\' 5"', '15 estatura en el informe: ' + h); }
{ // 16 (escaneo 30-dic): con el teclado abierto, el aviso y «Guardar» quedan a la vista; quien gana peso no lee «déficit»
  p = await nueva({ ancho: 360 }); await p.setViewportSize({ width: 360, height: 400 }); await ev(p, "modal='bowel';render()"); await p.clock.runFor(600);
  await p.evaluate(() => { const f = document.getElementById('f-d'); f.value = '2026-12-14'; document.getElementById('f-t').value = ''; }); await p.click('[data-act=bowel]'); await p.clock.runFor(900);
  const v = await p.evaluate(() => { const r = q => document.querySelector(q)?.getBoundingClientRect(), a = r('#falta'), g = r('[data-act=bowel]'); return a && a.top >= 0 && g.bottom <= innerHeight + 1; }); ok(v, '16 el aviso empuja «Guardar» fuera de la vista');
  ok(!/déficit/.test(await ev(p, "tmp={act:1.9,goal:'gain'};actPlan()")) && /déficit/.test(await ev(p, "tmp={act:1.9,goal:'lose'};actPlan()")), '16 plan de actividad: déficit según la meta'); }
{ // 17 (escaneo 31-dic): una lectura de báscula vacía no tapa la anterior; campos con nombre; «Ana, ¿en qué…»; coma decimal en la meta
  p = await nueva(); await ev(p, "S.body=[{d:'2026-12-01',fat:30}];modal='bodyrev';tmp.body={};render()"); await p.clock.runFor(600); await p.click('[data-act=bodysave]'); await p.clock.runFor(600);
  ok(await ev(p, 'S.body.length') === 1 && await p.$('#falta'), '17 lectura vacía guardada: ' + J(await ev(p, 'S.body')));
  await p.fill('#bd-fat', '28'); await p.click('[data-act=bodysave]'); await p.clock.runFor(600); ok(await ev(p, 'S.body.length') === 2 && await ev(p, 'S.body[1].fat') === 28, '17 la lectura con un dato no se guarda');
  ok(/for="au-p"/.test(await ev(p, "field('Contraseña','<div class=\"pw\"><input id=\"au-p\" type=\"password\"></div>')")) && /id="rv" aria-label="Peso"/.test(await ev(p, 'wRuler(70)')) && /aria-label="Estatura"/.test(await ev(p, 'hRuler(168)')), '17 contraseña o regla sin nombre');
  for (const [l, r] of [['es', /12,5% .*8,6%/], ['en', /12\.5% .*8\.6%/], ['pt', /12,5% .*8,6%/]]) { const q = await ev(p, `S.lang='${l}';tmp={w:80,target:70,h:168,goal:'lose',stage:'none'};tr(goalEval(tmp).m)`); ok(r.test(q), `17 decimales ${l}: ${q}`); }
  for (const [l, r] of [['es', /^Ana, ¿(en )?qu/], ['en', /^Ana, [a-z]/], ['pt', /^Ana, [a-z]/]]) for (const x of ["{q:'¿En qué quieres que te ayudemos?'}", "STEPS.find(function(s){return s.q==='¿Qué ritmo de pérdida prefieres?';})"]) { const q = await ev(p, `S.lang='${l}';tmp={name:'Ana'};step=3;qText(${x})`); ok(r.test(q), `17 ${l}: ${q}`); }
}
for (const x of paginas) ok(!x.errs.length, 'errores de página: ' + x.errs.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Pantallas: títulos y palabras enteras, números y singulares por idioma, contraste, zonas de toque, ritmo real, avisos al guardar vacío y foco del teclado.');
