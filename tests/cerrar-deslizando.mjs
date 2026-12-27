// Las ventanas de las tarjetas se cierran deslizando hacia abajo (con toques reales de Chrome, no eventos inventados).
// Uso: node tests/cerrar-deslizando.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs'; import http from 'node:http';
const W = new URL('../www/', import.meta.url);
const HTML = readFileSync(new URL('index.html', W), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; try { const c = u === '/' ? HTML : readFileSync(new URL('.' + u, W)); r.writeHead(200, { 'content-type': u === '/' ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(c); } catch { r.writeHead(404); r.end(); } });
await new Promise(k => srv.listen(0, k));
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const c = await b.newContext({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost' }, viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, locale: 'es-CO' }), p = await c.newPage(); p.on('pageerror', e => fallas.push('error: ' + e.message));
const st = { _t: Date.now(), onb: true, lang: 'es', units: 'met', name: 'M', legal: true, theme: 'light', catLvl: 9, prof: { h: 175, age: 48, sex: 'M', act: 1.375, goal: 'lose', rate: .5, target: 75 }, weights: [{ d: new Date().toISOString().slice(0, 10), kg: 84 }], tr: { stage: 'none' } };
await p.addInitScript(s => localStorage.getItem('mt-state') || localStorage.setItem('mt-state', s), JSON.stringify(st));
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.__ev);
const cdp = await c.newCDPSession(p), ev = x => p.evaluate(x => window.__ev(x), x), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
const abre = async m => { await ev(`modal='${m}';render();0`); await p.waitForTimeout(450); return p.$eval('.sheet', h => { const r = h.getBoundingClientRect(); return { y: r.top, alto: h.scrollHeight > h.clientHeight + 40 }; }); };
const desliza = async (x, y, dx, dy, ms = 16) => { await T('touchStart', x, y); for (let i = 1; i <= 12; i++) { await T('touchMove', x + dx * i / 12, y + dy * i / 12); await p.waitForTimeout(ms); } await T('touchEnd'); await p.waitForTimeout(450); };
const abierta = () => p.evaluate(() => { const h = document.querySelector('.sheet'); return h ? { m: window.__ev('modal'), tr: h.style.transform, s: h.scrollTop } : null; });
const dentro = async () => p.$eval('.sheet h3', h => { const r = h.getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; });

for (const m of ['water', 'menu', 'meal', 'sleep', 'weight', 'supp', 'fast']) { const a = await abre(m); await desliza(195, a.y + 12, 0, 220); ok(!(await abierta()), m + ': no se cierra desde la barrita'); }
await abre('water'); await desliza(...await dentro(), 0, 200); ok(!(await abierta()), 'agua: no se cierra desde el título');
{ const a = await abre('water'), t = await p.$eval('.sheet [data-water]', e => { const r = e.getBoundingClientRect(); return [r.left + 20, r.top + 20]; }); await desliza(...t, 0, 180); ok(!(await abierta()) && !(await ev(`S.water[today()]||0`)), 'agua: deslizar sobre «Vaso» no cierra o suma agua'); }
{ const a = await abre('water'); await desliza(195, a.y + 12, 0, 50, 40); const r = await abierta(); ok(r && !r.tr, 'un tirón corto debe devolver la ventana a su sitio: ' + JSON.stringify(r)); }
{ const a = await abre('water'); await desliza(100, a.y + 30, 200, 20); const r = await abierta(); ok(r && !r.tr, 'de lado no debe cerrarla'); }
{ const a = await abre('meal'); ok(a.alto, 'la ventana de comida debía tener desplazamiento para esta prueba'); await p.$eval('.sheet', h => h.scrollTop = 200); await desliza(30, 400, 0, 120); const r = await abierta(); ok(r && !r.tr && r.s < 200, 'con contenido arriba debe desplazarse y no cerrarse: ' + JSON.stringify(r)); await p.$eval('.sheet', h => h.scrollTop = 0); await desliza(30, 500, 0, -200); const q = await abierta(); ok(q && q.s > 50, 'hacia arriba debe desplazar: ' + JSON.stringify(q)); }
await abre('water'); await p.touchscreen.tap(...await p.$eval('.sheet [data-water]', e => { const r = e.getBoundingClientRect(); return [r.left + 20, r.top + 20]; })); await p.waitForTimeout(300); { const w = await ev(`S.water`); ok(w && Object.values(w)[0] === 250, 'el toque normal dejó de funcionar: ' + JSON.stringify(w)); };
await ev(`nvClic(['cale']);0`); await p.waitForTimeout(450); ok(await p.$('.ov.full'), 'no abrió el historial'); await desliza(195, 60, 0, 300); ok(!(await abierta()), 'el historial no se cierra');
await ev(`nvClic(['cfg','caminar']);nvClic(['go']);0`); await p.waitForTimeout(450); ok((await abierta() || {}).m === 'mvrun', 'no empezó el ejercicio'); await desliza(195, 60, 0, 300); ok((await abierta() || {}).m === 'mvrun', 'un ejercicio en marcha no debe cortarse al deslizar'); await ev(`CUR=null;modal=null;render();0`);
/* si la ventana se repinta bajo el dedo no queda trabada; bajar, frenar y soltar no cierra; escribiendo, primero guarda el teclado; contando sentadillas no se cierra */
for (const [dy, cierra] of [[90, false], [200, true]]) { await abre('water'); const [x, y] = await dentro(); await T('touchStart', x, y); await T('touchMove', x, y + 30); await p.evaluate(() => { const t = document.querySelector('.sheet h3'); t.replaceWith(t.cloneNode(true)); }); for (let i = 40; i <= dy; i += 10) { await T('touchMove', x, y + i); await p.waitForTimeout(16); } await p.waitForTimeout(150); await T('touchEnd'); await p.waitForTimeout(450); const r = await abierta(); ok(cierra ? !r : r && !r.tr, 'repintada a mitad del gesto (' + dy + ' px): ' + JSON.stringify(r)); }
{ const a = await abre('inv'); await p.focus('#f-n'); await desliza(195, a.y + 12, 0, 220); const r = await abierta(); ok(r && !r.tr && await p.evaluate(() => document.activeElement.id !== 'f-n'), 'escribiendo no debe cerrar, solo guardar el teclado'); await desliza(195, a.y + 12, 0, 220); ok(!(await abierta()), 'sin teclado debe cerrar'); }
{ const a = await abre('squat'); await ev('SQ={on:true};0'); await desliza(195, a.y + 12, 0, 220); ok(await abierta(), 'contando sentadillas no debe cerrarse'); await ev('SQ=null;modal=null;render();0'); }
/* todas las ventanas de la app: deslizar hace lo mismo que la ✕ */
const nombres = [...new Set([...HTML.slice(HTML.indexOf('function vModal('), HTML.indexOf('function dc(t)')).matchAll(/\bm==='(\w+)'/g)].map(x => x[1]))]; let n = 0;
for (const m of nombres) {
  const pon = () => ev(`(function(){tmp.dBack=null;tmp.rback=false;modal='${m}';try{render();}catch(e){modal=null;render();return 0;}return document.querySelector('.sheet h1,.sheet h3,.sheet button:not(.mx)')?1:0;})()`);
  if (!await pon()) { await p.waitForTimeout(450); continue; } /* «borrar» sin registro: después la app ignora los toques 400 ms */ await p.click('.sheet .mx', { force: true }); const x = await ev('modal'); await pon(); await p.waitForTimeout(400); const y = await p.$eval('.sheet', h => h.getBoundingClientRect().top); await desliza(195, y + 9, 0, 240, 8); const d = await ev('modal'); ok(d === x, m + ': con la ✕ queda en ' + x + ' y deslizando en ' + d); n++; await ev(`modal=null;render();0`);
}
ok(n > 15, 'solo se probaron ' + n + ' ventanas'); console.log(n + ' ventanas de ' + nombres.length + ' nombres: ' + nombres.join(' '));
await b.close(); srv.close();
if (fallas.length) { console.error('FALLA\n- ' + fallas.join('\n- ')); process.exit(1); } console.log('OK: las ventanas se cierran deslizando hacia abajo');
