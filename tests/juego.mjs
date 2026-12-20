// Juego «Moki Pasos» dentro de la app: abre sobre Hoy, entrega escudos por pasos y agua una vez, se juega y vuelve sin perder la pantalla.
// Uso: node tests/juego.mjs   (CAPTURA=carpeta para guardar imágenes)
import { chromium, devices } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
const WWW = new URL('../www/', import.meta.url), fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const HTML = readFileSync(new URL('index.html', WWW), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const DEMO = JSON.parse(readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8'));
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const [lang, theme, volver] of [['es', 'dark', 'Volver a MokiFit'], ['en', 'light', 'Back to MokiFit'], ['pt', 'auto', 'Voltar ao MokiFit']]) {
  const ctx = await b.newContext({ ...devices['iPhone 15'], deviceScaleFactor: 1, locale: 'fr-FR' }); await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
  const fuera = [];
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin !== 'http://localhost') { if (r.request().frame()?.parentFrame()) fuera.push(u.href); return r.abort(); }
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }); const f = new URL(u.pathname.slice(1), WWW);
    return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', woff2: 'font/woff2' }[u.pathname.split('.').pop()] }) : r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost/'); await p.evaluate(s => { const d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); localStorage.clear(); localStorage.setItem('mt-state', JSON.stringify({ ...s, water: { [t]: 250 } })); }, { ...DEMO, lang, theme });
  await p.reload(); await p.waitForSelector('[data-act=juego]'); const ult = await p.evaluate(() => [...document.querySelector('.wrap').children].filter(x => x.offsetHeight).pop().className);
  ok(/mjg/.test(ult), lang + ': la tarjeta del juego no va al final de Hoy (' + ult + ')');
  if (process.env.CAPTURA) { await p.locator('.mjg').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.screenshot({ path: process.env.CAPTURA + '/juego-tarjeta-' + lang + '.png' }); }
  await p.locator('[data-act=juego]').scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
  const y0 = await p.evaluate(() => scrollY); await p.click('[data-act=juego]'); const f = await (await p.waitForSelector('#jg')).contentFrame(); await f.waitForSelector('#bPlay'); await f.waitForFunction(() => S.bank === 1);
  ok(await f.textContent('#bSalir') === volver, lang + ': botón de volver'); ok(await f.evaluate(() => document.documentElement.dataset.theme || 'auto') === theme, lang + ': apariencia'); ok(await p.evaluate(() => document.body.inert), lang + ': la app sigue activa detrás');
  if (process.env.CAPTURA) { await p.waitForTimeout(400); await p.screenshot({ path: process.env.CAPTURA + '/juego-app-' + lang + '.png' }); }
  await p.evaluate(() => window.__ev('render()')); ok(await p.$('#jg'), lang + ': un redibujo de la app cierra el juego');
  ok(await f.evaluate(() => mokiBonus({ vasos: 9 }) === 0 && mokiBonus({ pasos: 2500, vasos: 1 }) === 2 && mokiBonus({ pasos: 99999, vasos: 1 }) === 1 && mokiBonus({ pasos: 99999, vasos: 1 }) === 0 && mokiBonus({ pasos: 'x', vasos: null }) === 0 && mokiBonus(null) === 0 && S.bank === 4), lang + ': escudos por hábitos'); ok(await f.textContent('#shields') === '4', lang + ': los escudos ganados no se ven antes de jugar');
  await f.click('#bPlay'); ok(await f.evaluate(() => G.state === 'run' && G.shield === 4), lang + ': no arranca con los escudos'); await f.waitForSelector('#over:not(.hide)', { timeout: 25000 });
  await f.click('#bHome'); await f.click('#bSalir'); await p.waitForFunction(() => !document.getElementById('jg')); ok(await p.evaluate(() => !document.body.inert && !!document.querySelector('[data-act=juego]') && document.activeElement.dataset.act === 'juego'), lang + ': no vuelve a Hoy'); ok(Math.abs(await p.evaluate(() => scrollY) - y0) < 80, lang + ': pierde el lugar en Hoy');
  await p.click('[data-act=juego]'); const g = await (await p.waitForSelector('#jg')).contentFrame(); await g.waitForSelector('#bPlay'); await p.waitForTimeout(200); ok(await g.evaluate(() => S.bank) === 0, lang + ': regala escudos dos veces el mismo día');
  // salir de la app a mitad de partida: pausa hasta el próximo toque; avisos y enlaces con el juego abierto se ven
  await g.evaluate(() => { document.querySelector('#bPlay').click(); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); const k0 = await g.evaluate(() => G.p.i + G.p.j); await p.waitForTimeout(300);
  ok(await g.evaluate(() => G.state) === 'pausa' && await g.evaluate(() => G.p.i + G.p.j) === k0, lang + ': no se pausa al ocultar la app');
  await g.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await g.evaluate(() => toast('otra alerta')); await p.waitForTimeout(2800); ok(await g.isVisible('#toast') && /pausa|Paused/i.test(await g.textContent('#toast')), lang + ': no dice cómo seguir'); await p.mouse.click(200, 200); ok(await g.evaluate(() => G.state !== 'pausa'), lang + ': no sigue tras la pausa');
  await p.evaluate(() => window.__ev("alerta('agua','Hora de tu agua','','')")); ok(/Hora de tu agua|water|água/i.test(await g.textContent('#toast')), lang + ': la alerta no se ve dentro del juego');
  await p.evaluate(() => window.__ev("deep('mokifit://mover')")); ok(await p.evaluate(() => !document.getElementById('jg') && !document.body.inert && !!document.querySelector('.sheet')), lang + ': un enlace con el juego abierto queda tapado');
  ok(await p.evaluate(() => !!localStorage.getItem('mt-juego')), lang + ': clave sin mt- («Borrar mis datos» no lo borraría)'); ok(!errs.length, lang + ': errores ' + errs); ok(!fuera.length, lang + ': el juego sale a internet ' + fuera); await ctx.close();
}
ok(/backButton',function\(\)\{\n    if\(jgCierra\(\)\)return;/.test(HTML), 'el botón Atrás de Android no cierra el juego');
await b.close(); if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); } console.log('juego: OK');
