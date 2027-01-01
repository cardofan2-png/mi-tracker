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

// Tarjeta: racha con la misma regla del juego (siestas), singular, datos dañados, escudos con nombre accesible y para qué sirven (es/en/pt)
{
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 } }); await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin !== 'http://localhost') return r.abort(); if (u.pathname === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML });
    const f = new URL(u.pathname.slice(1), WWW); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: { html: 'text/html; charset=utf-8', js: 'text/javascript', woff2: 'font/woff2' }[u.pathname.split('.').pop()] }) : r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); const ev = c => p.evaluate(c => window.__ev(c), c);
  await p.goto('http://localhost/'); await p.evaluate(s => { localStorage.clear(); localStorage.setItem('mt-state', JSON.stringify({ ...s, lang: 'es', water: {} })); }, DEMO); await p.reload(); await p.waitForSelector('[data-act=juego]');
  await p.click('[data-act=juego]'); const g = await (await p.waitForSelector('#jg')).contentFrame(); await g.waitForSelector('#bPlay');
  // [días desde la última partida, racha, siestas usadas, misma semana]
  const casos = [[0, 5, 0, 1], [1, 5, 0, 1], [2, 5, 0, 1], [3, 5, 0, 1], [3, 5, 1, 1], [4, 5, 0, 1], [2, 5, 2, 1], [3, 7, 0, 0], [4, 7, 0, 0], [1, 1, 0, 1], [0, 0, 0, 1]];
  for (const [gap, n, used, misma] of casos) {
    const juego = await g.evaluate(([gap, n, used, misma]) => { const d = new Date(); d.setDate(d.getDate() - gap); S.streak = { n, last: dk(d) }; S.naps = { week: misma ? weekKey() : 'otra', used }; save(); return streakShown(); }, [gap, n, used, misma]);
    const tarjeta = await ev('jgRacha(jgDat())'); ok(tarjeta === juego, `racha: la tarjeta (${tarjeta}) no coincide con el juego (${juego}) en ${JSON.stringify([gap, n, used, misma])}`);
  }
  await ev('jgCierra();0'); await p.waitForFunction(() => !document.getElementById('jg'));
  const tarj = (st, pasos, agua) => ev(`localStorage.setItem('mt-juego',${JSON.stringify(JSON.stringify(st))});pasosSalud=function(){return ${JSON.stringify(pasos)}};S.water[today()]=${agua};render();var t=document.querySelector('.mjg');[t.innerText.replace(/\\s+/g,' '),t.querySelector('.jsh').getAttribute('aria-label')].join('|')`);
  let t = await tarj({ best: 1200, streak: { n: 1, last: await ev('today()') } }, 999, 0);
  ok(/1 paso más = \+1 escudo/.test(t) && !/1 pasos/.test(t) && /1 día de racha/.test(t) && /\|0 de 4 escudos de hoy$/.test(t) && /Cada escudo te salva de una caída\./.test(t), 'tarjeta es: singular, escudos o racha mal: ' + t);
  t = await tarj({ best: -5, streak: { n: -3, last: await ev('today()') } }, -800, 250); ok(/1\.000 pasos más/.test(t) && !/Récord|-5|-3|racha/.test(t) && /\|1 de 4 escudos de hoy$/.test(t), 'tarjeta: datos negativos se muestran: ' + t);
  t = await tarj({ best: 1e21, streak: { n: 1e21, last: await ev('today()') } }, 2500, 0); ok(/999\.999/.test(t) && /9\.999 días de racha/.test(t) && !/e\+|Infinity|NaN/.test(t) && /500 pasos más/.test(t) && /\|2 de 4 escudos de hoy$/.test(t), 'tarjeta: récord o racha enormes sin tope: ' + t);
  t = await tarj({ best: 'x', streak: 'y' }, 'z', 0); ok(!/NaN|undefined|Récord/.test(t) && /\|0 de 4 escudos de hoy$/.test(t), 'tarjeta: datos que no son números: ' + t);
  for (const [lg, uno, n4, es] of [['en', '1 more step = +1 shield', '4 of 4 shields today', 'Each shield saves you from one fall.'], ['pt', 'Mais 1 passo = +1 escudo', '4 de 4 escudos de hoje', 'Cada escudo salva você de uma queda.']]) {
    await ev(`S.lang='${lg}';0`); t = await tarj({ best: 10 }, 999, 0); ok(t.includes(uno) && t.includes(es), lg + ': singular o para qué sirve el escudo: ' + t);
    t = await tarj({ best: 10, streak: { n: 1, last: await ev('today()') } }, 5000, 250); ok(t.endsWith('|' + n4) && /1-day streak|1 dia de sequência/.test(t), lg + ': nombre de los escudos o racha de 1: ' + t);
  }
  ok(!errs.length, 'tarjeta: errores ' + errs); await ctx.close();
}
// Mejoras de enero: Moki de la app (gata si la usuaria es mujer), mundos, bandera, 5 perfectos = 1 escudo, doble toque y reinicio tocando fuera
for (const [lang, sex, mundo] of [['es', 'M', 'Mundo: Playa'], ['en', 'F', 'World: Beach'], ['pt', 'F', 'Mundo: Praia']]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 } }); await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin !== 'http://localhost') return r.abort(); if (u.pathname === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML });
    const f = new URL(u.pathname.slice(1), WWW); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: { html: 'text/html; charset=utf-8', js: 'text/javascript', woff2: 'font/woff2', webp: 'image/webp' }[u.pathname.split('.').pop()] }) : r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost/'); await p.evaluate(s => { localStorage.clear(); localStorage.setItem('mt-state', JSON.stringify(s)); localStorage.setItem('mt-juego', JSON.stringify({ best: 50, lejos: 'x' })); }, { ...DEMO, lang, theme: 'light', water: {}, prof: { ...DEMO.prof, sex } });
  await p.reload(); await p.waitForSelector('[data-act=juego]'); await p.click('[data-act=juego]'); const g = await (await p.waitForSelector('#jg')).contentFrame(); await g.waitForSelector('#bPlay'); await g.waitForFunction(() => spr.naturalWidth > 0);
  ok((await g.evaluate(() => spr.src)).endsWith(sex === 'F' ? 'gata.webp' : 'moki.webp'), lang + ': Moki no es el de la app'); ok(await g.evaluate(() => spr.naturalWidth === 2912 && S.lejos === 0 && G.meta === 0), lang + ': tira de Moki o bandera dañada');
  const r = await g.evaluate(() => { const o = {}, avisos = [], t0 = toast; toast = m => { avisos.push(m); t0(m); };
    const bot = (n, perfecto = true) => { let c = 0; while (G.state === 'run' && G.tilesRun < n && c++ < 1e5) { const t = map.get(key(Math.round(G.p.i), Math.round(G.p.j))), a = G.dir ? G.p.j - t?.j : G.p.i - t?.i; if (t && t.corner && t.k !== G.pk && (perfecto ? Math.abs(a) < .08 : a > .32)) turn(); update(.008); } };
    path.forEach(t => t.item = null); start(); turn(); o.doble = G.dir === 0; bot(8); G.seg = 4; G.dio = false; const e0 = G.shield; while (G.seg === 4) { path.forEach(t => t.item = null); bot(G.tilesRun + 1); } o.cinco = G.dio && G.shield === e0 + 1 && avisos.includes(L.cinco);
    const e1 = G.shield; while (G.seg < 12) { path.forEach(t => t.item = null); bot(G.tilesRun + 1); } o.unaVez = G.shield === e1; bot(61); o.avisos = avisos.join('|');
    G.shield = 1; const d0 = G.tilesRun; while (G.shield) update(.008); const dir = G.dir; turn(); o.gracia = G.dir === dir && G.state === 'run'; while (G.state !== 'over') update(.008); o.lejos = S.lejos === G.tilesRun && S.lejos >= d0; return o; });
  // rescates a toda velocidad, girando antes de tiempo o tarde: nunca provocan otra caída
  const malos = await g.evaluate(() => { let m = 0; for (const pronto of [1, 0]) for (let n = 0; n < 40; n++) { newWorld(); G.state = 'run'; G.tilesRun = 330; G.shield = 1; let usado = 0, c = 0, tras = 0;
    while (G.state === 'run' && c++ < 9000 && tras < 12) { const t = map.get(key(Math.round(G.p.i), Math.round(G.p.j))), a = G.dir ? G.p.j - t?.j : G.p.i - t?.i; if (t) t.item = null;
      if (!usado && G.lastK > 9) { if (pronto && t && !t.corner) turn(); while (G.shield && G.state === 'run') update(.008); usado = G.lastK; G.fin = 0; if (!pronto) { for (let q = 0; q < 8; q++) update(.008); turn(); } continue; }
      if (t && t.corner && t.k !== G.pk && a > -.08) turn(); update(.008); if (usado) tras = G.lastK - usado; } if (G.state !== 'run') m++; } return m; });
  ok(malos === 0, lang + ': el rescate con escudo provoca otra caída (' + malos + ' de 80)');
  await g.evaluate(() => { newWorld(); start(); while (G.state !== 'over') update(.008); });
  ok(r.doble, lang + ': el doble toque al empezar tumba a Moki'); ok(r.cinco && r.unaVez, lang + ': 5 perfectos no dan un solo escudo'); ok(r.avisos.includes(mundo), lang + ': no anuncia el mundo: ' + r.avisos); ok(r.gracia, lang + ': un toque tardío anula el rescate'); ok(r.lejos, lang + ': no guarda la baldosa más lejana');
  await g.waitForSelector('#over:not(.hide)'); await p.mouse.click(195, 200); ok(await g.evaluate(() => G.state === 'over'), lang + ': un toque nervioso se salta el resultado'); await p.waitForTimeout(600); await p.mouse.click(195, 200); ok(await g.evaluate(() => G.state === 'run' && G.meta === S.lejos && G.meta > 4), lang + ': tocar fuera no reinicia o falta la bandera');
  // Escaneo 1-ene: cerrar con «Atrás» a mitad guarda la partida y devuelve los escudos; la tarjeta se actualiza; viajar al oeste no rompe la racha; la gata, en femenino
  const fem = await g.evaluate(() => L.pasos(3) + L.siestaT + L.firma); if (lang === 'pt') ok(/A Moki avançou.*A Moki vai.*O Moki melhora/.test(fem), 'pt: la gata en masculino: ' + fem);
  ok(await g.evaluate(() => { const k = d => dk(new Date(Date.now() + d * 864e5)); S.streak = { n: 12, last: k(1) }; checkIn(); const a = S.streak.n; S.streak = { n: 12, last: k(-1) }; checkIn(); return a === 12 && S.streak.n === 13; }), lang + ': la racha se rompe si la fecha retrocede un día');
  const vp = p.viewportSize(); await p.setViewportSize({ width: 667, height: 360 }); await p.waitForTimeout(80); ok(await g.evaluate(() => { const e = document.getElementById('sStreak'), o = e.closest('.ov'); document.querySelectorAll('.ov').forEach(x => x.classList.toggle('hide', x !== o)); e.textContent = '12'; const s = e.closest('.grid').querySelector('.stat'); s.querySelector('span').textContent = '12345'; return s.scrollWidth <= s.clientWidth && e.getBoundingClientRect().right <= e.closest('.card').getBoundingClientRect().right - 8; }), lang + ': acostado, se corta la racha'); await p.setViewportSize(vp);
  await g.evaluate(() => { newWorld(); G.state = 'run'; G.score = 5000; G.tilesRun = 300; G.shield = 2; S.best = 50; S.lejos = 1; save(); }); await p.evaluate(() => dispatchEvent(new Event('mokijuego')));
  const fj = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('mt-juego')); return { best: s.best, lejos: s.lejos, bank: s.bank, t: document.querySelector('.mjg').innerText, foco: document.activeElement?.dataset.act }; });
  ok(fj.best >= 5000 && fj.lejos >= 300 && fj.bank === 2, lang + ': «Atrás» pierde la partida: ' + JSON.stringify(fj)); ok(/5[.,]?00\d/.test(fj.t) && fj.foco === 'juego', lang + ': la tarjeta no muestra el récord nuevo o pierde el foco: ' + fj.t);
  if (process.env.CAPTURA) await p.screenshot({ path: process.env.CAPTURA + '/juego-nuevo-' + lang + '.png' }); ok(!errs.length, lang + ': errores ' + errs); await ctx.close();
}
ok(/backButton',function\(\)\{\n    if\(jgCierra\(\)\)return;/.test(HTML), 'el botón Atrás de Android no cierra el juego');
await b.close(); if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); } console.log('juego: OK');
