// Prueba de la suscripción (pantalla de pago con RevenueCat), con la tienda y el servidor simulados.
// Fuerza VENTA=true en una copia servida en memoria (el archivo real queda con VENTA=false) y simula
// Capacitor.Plugins.Purchases: ofertas mensual/anual con precios de la tienda, compra, cancelación y restaurar.
// Verifica: textos obligatorios de Apple 3.1.2 y Google Play, precios de la tienda, ahorro calculado, compra que
// activa Premium, restaurar, cerrar con ✕ y Escape, web sin plugin (enlaces a las tiendas), aparición al terminar
// la bienvenida (una vez) y con el 402 de la IA, contraste AA en claro y oscuro, y que con VENTA=false la app es
// EXACTAMENTE igual a la rama anterior.   Uso: CHROME=/usr/bin/google-chrome node tests/pagos.mjs
// Capturas opcionales: CAPTURAS=/ruta node tests/pagos.mjs
import { chromium, devices } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, extname } from 'node:path';

const WWW = new URL('../www/', import.meta.url).pathname;
const HTML = readFileSync(WWW + 'index.html', 'utf8');
const MS_AI = HTML.match(/var MS_AI='([^']+)'/)[1];
const DEMO = readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
if (!HTML.includes('var VENTA=false;')) fallas.push('el archivo debe quedar con VENTA=false');
const VENTA = HTML.replace('var VENTA=false;', 'var VENTA=true;').replace("var RC_KEY_IOS=''", "var RC_KEY_IOS='appl_prueba'").replace("RC_KEY_ANDROID=''", "RC_KEY_ANDROID='goog_prueba'");
ok(VENTA.includes('var VENTA=true;') && VENTA.includes('appl_prueba'), 'no se pudo forzar VENTA=true en la copia de prueba');
// Versión anterior (rama base) para comparar que con VENTA=false nada cambió
let ORIG = null; const base = process.env.BASE || 'unido';
try { ORIG = execSync(`git show ${base}:www/index.html`, { cwd: WWW, maxBuffer: 64e6 }).toString(); } catch (e) { console.warn('(sin rama ' + base + ' para comparar)'); }

const TIPOS = { '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.js': 'text/javascript', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.css': 'text/css' };
const srv = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const html = { '/venta.html': VENTA, '/actual.html': HTML, '/orig.html': ORIG }[u];
  if (html) { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(html); }
  const f = join(WWW, u); if (!f.startsWith(WWW) || !existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TIPOS[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const URL0 = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

// ---------- Tienda simulada (RevenueCat) ----------
function tienda(plat) {
  const rc = window.__rc = { calls: [], modo: 'ok', propia: false };
  const intro = { price: 0, priceString: 'COP 0', periodNumberOfUnits: 14, periodUnit: 'DAY', cycles: 1 };
  const pk = (id, t, pid, price, ps) => ({ identifier: id, packageType: t, offeringIdentifier: 'default', product: { identifier: pid, price, priceString: ps, currencyCode: 'COP', title: 'MokiFit Premium', introPrice: intro } });
  const activo = () => ({ entitlements: { active: { premium: { identifier: 'premium', isActive: true, periodType: 'TRIAL', willRenew: true } }, all: {} }, activeSubscriptions: ['mokifit_premium_anual'] });
  const vacio = () => ({ entitlements: { active: {}, all: {} }, activeSubscriptions: [] });
  const ci = () => rc.propia ? activo() : vacio();
  const anota = (n, a) => rc.calls.push([n, a === undefined ? null : JSON.parse(JSON.stringify(a))]);
  const Purchases = {
    configure: async a => { anota('configure', a); },
    logIn: async a => { anota('logIn', a); return { customerInfo: ci(), created: false }; },
    getCustomerInfo: async () => { anota('getCustomerInfo'); return { customerInfo: ci() }; },
    getOfferings: async () => { anota('getOfferings'); const d = { identifier: 'default', availablePackages: [pk('$rc_monthly', 'MONTHLY', 'mokifit_premium_mensual', 21900, 'COP 21.900'), pk('$rc_annual', 'ANNUAL', 'mokifit_premium_anual', 129900, 'COP 129.900')] }; return { current: d, all: { default: d } }; },
    checkTrialOrIntroductoryPriceEligibility: async a => { anota('elig', a); return Object.fromEntries(a.productIdentifiers.map(i => [i, { status: 2 }])); },
    purchasePackage: async a => { anota('purchasePackage', a.aPackage.identifier);
      if (rc.modo === 'cancel') throw { code: '1', message: 'Purchase was cancelled.', userCancelled: true };
      if (rc.modo === 'error') throw { code: '2', message: 'Store problem' };
      rc.propia = true; return { customerInfo: activo(), productIdentifier: a.aPackage.product.identifier }; },
    restorePurchases: async () => { anota('restorePurchases'); return { customerInfo: ci() }; },
  };
  window.Capacitor = { getPlatform: () => plat, Plugins: { Purchases } };
}
async function telefono({ pagina = 'venta.html', plat = 'ios', plugin = true, estado = {}, auth = { email: 'ana@correo.com', uid: 'u_ana', tok: 'ta', ref: 'ra', exp: Date.now() + 3600e3 }, ver = devices['iPhone 15'], tema, lang, propia = false, ia402 = false, premCuenta = false } = {}) {
  const ctx = await b.newContext({ ...ver });
  if (plugin) await ctx.addInitScript(tienda, plat);
  if (propia) await ctx.addInitScript(() => { window.__rcPropia = 1; });
  await ctx.route('**/identitytoolkit.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ localId: 'anon9', idToken: 't9', refreshToken: 'r9', expiresIn: '3600' }) }));
  await ctx.route('**/securetoken.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await ctx.route('**/firestore.googleapis.com/**', r => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
  await ctx.route('**/fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route('**/fonts.gstatic.com/**', r => r.fulfill({ status: 404, body: '' }));
  await ctx.route(MS_AI + '**', r => {
    const cupo = premCuenta ? { premium: true, usados: 0, max: 80 } : { premium: false, usados: 0, max: 8, fotos: { usados: 0, max: 2 } };
    if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ cupo, disponible: true }) });
    if (ia402) return r.fulfill({ status: 402, contentType: 'application/json', body: JSON.stringify({ error: { message: 'PREMIUM' }, cupo }) });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: 'Hola, soy Moki.' }], stop_reason: 'end_turn', cupo }) });
  });
  const pg = await ctx.newPage(); pg.__err = []; pg.on('pageerror', e => pg.__err.push(e.message));
  await pg.goto(URL0 + pagina);
  const st = { ...JSON.parse(DEMO), iaOk2: Date.now(), ...estado }; if (tema) st.theme = tema; if (lang) st.lang = lang;
  await pg.evaluate(([s, a]) => { localStorage.clear(); localStorage.setItem('mt-state', s); if (a) localStorage.setItem('mt-auth', JSON.stringify(a)); }, [JSON.stringify(st), auth]);
  if (propia) await pg.addInitScript(() => { const t = setInterval(() => { if (window.__rc) { window.__rc.propia = true; clearInterval(t); } }, 0); });
  await pg.reload(); await pg.waitForTimeout(700);
  return pg;
}
const texto = pg => pg.evaluate(() => document.body.innerText);
const llamadas = pg => pg.evaluate(() => (window.__rc || { calls: [] }).calls);
const tab = (pg, t) => pg.evaluate(t => { document.querySelector(`[data-tab=${t}]`)?.click(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }, t).then(() => pg.waitForTimeout(250));
const abrirPremium = async pg => { await tab(pg, 'perfil'); await pg.evaluate(() => document.querySelector('.paycard [data-m=premium]')?.click()); await pg.waitForSelector('.paysh .payo', { timeout: 4000 }).catch(() => {}); await pg.waitForTimeout(150); };
const hay = (pg, sel) => pg.$(sel).then(Boolean);
const estado = pg => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('mt-state') || '{}'); } catch (e) { return {}; } });
// Recorre la bienvenida como una persona (igual que tests/cuenta.mjs) hasta que el plan queda listo
const btns = pg => pg.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.closest('.sheet')).map(b => ({ t: b.innerText.trim().replace(/\s+/g, ' '), d: b.disabled })));
const tocar = (pg, t) => pg.evaluate(t => { const x = [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.innerText.trim().replace(/\s+/g, ' ') === t)[0]; if (x) x.click(); return !!x; }, t);
const LLENAR = () => { document.querySelectorAll('input,select').forEach(x => { if (!x.offsetParent) return;
  if (x.type === 'checkbox') { if (!x.checked) x.click(); return; }
  if (x.tagName === 'SELECT') { if (x.selectedIndex < 1 && x.options.length > 1) { x.selectedIndex = 1; x.dispatchEvent(new Event('change', { bubbles: true })); } return; }
  if (x.value || /email|password|range/.test(x.type)) return;
  x.value = x.type === 'number' ? '80' : x.type === 'time' ? '08:00' : x.type === 'date' ? '2026-11-10' : 'Ana';
  x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }); };
const SIG = /^(Responder|Comenzar|Continuar|Siguiente|Listo|Guardar|Aceptar|Confirmar|Finalizar|Empezar)/i;
async function bienvenida(pg, donde) {
  let ultimo = '', igual = 0;
  for (let i = 0; i < 150; i++) {
    if ((await estado(pg)).onb) return true;
    const tx = await texto(pg); igual = tx === ultimo ? igual + 1 : 0; ultimo = tx;
    if (igual > 8) { fallas.push(`[${donde}] la bienvenida se atascó en: ${tx.slice(0, 90)}`); return false; }
    await pg.evaluate(LLENAR);
    let bs = await btns(pg), sig = bs.filter(x => SIG.test(x.t));
    const opc = bs.filter(x => x.t && !SIG.test(x.t) && !x.t.includes('▾') && !['‹', '✕'].includes(x.t) && !/cuenta|account|conta|dispositivos|devices|Health|Sesión|sesión|Volver a la app/i.test(x.t));
    if ((!sig.length || sig.at(-1).d || igual) && opc.length) { await tocar(pg, opc[Math.min(igual, opc.length - 1)].t); await pg.waitForTimeout(120); bs = await btns(pg); sig = bs.filter(x => SIG.test(x.t)); }
    if (sig.length) await tocar(pg, sig.at(-1).t);
    await pg.waitForTimeout(200);
  }
  fallas.push(`[${donde}] la bienvenida no terminó`); return false;
}
const SCAN = (sel = '.sheet *') => { const P = c => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  const L = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const bg = el => { for (; el; el = el.parentElement) { const s = getComputedStyle(el); if (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) return null; const c = P(s.backgroundColor); if ((c[3] ?? 1) > .85 && s.backgroundColor !== 'rgba(0, 0, 0, 0)') return c; } return [255, 255, 255]; };
  const r = []; document.querySelectorAll(sel).forEach(e => { const t = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' '); if (!t) return; const rc = e.getBoundingClientRect(); if (!rc.width) return; const s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity === 0) return;
    const B = bg(e); if (!B) return; const C = P(s.color); const a = (C[3] ?? 1) * (+s.opacity || 1); const F = [0, 1, 2].map(i => C[i] * a + B[i] * (1 - a)); const l1 = L(F), l2 = L(B); const k = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
    const big = parseFloat(s.fontSize) >= 18.66 || (parseFloat(s.fontSize) >= 14 && +s.fontWeight >= 700); if (k < (big ? 3 : 4.5)) r.push(k.toFixed(2) + ' «' + t.slice(0, 40) + '»'); }); return [...new Set(r)]; };

// ===== 1) Perfil con VENTA: estado Gratis, botón Premium y Administrar suscripción; configure + uid =====
let pg = await telefono();
await tab(pg, 'perfil');
let tx = await texto(pg);
ok(/MokiFit Premium/.test(tx) && /Administrar suscripción/.test(tx), '1) Perfil no muestra la tarjeta Premium con «Administrar suscripción»');
ok(await hay(pg, '.paycard [data-m=premium]'), '1) Perfil no tiene botón «Premium»');
ok(/Gratis/.test(await pg.evaluate(() => document.querySelector('.paycard .paystat')?.innerText || '')), '1) el estado en Perfil no dice «Gratis»');
let c = await llamadas(pg);
const cfg = c.find(x => x[0] === 'configure');
ok(cfg && cfg[1].apiKey === 'appl_prueba' && cfg[1].appUserID === 'u_ana', '1) configure no usó la clave de iOS y el uid de la cuenta: ' + JSON.stringify(cfg));

// ===== 2) Pantalla de pago: textos obligatorios, precios de la tienda y ahorro calculado =====
await abrirPremium(pg);
tx = await texto(pg);
for (const t of ['MokiFit Premium', 'Calcula calorías y nutrientes con una foto', 'Habla con Moki, tu coach con IA', 'Planes de comida y recetas',
  'Sin suscripción sigues registrando comidas, peso, agua, ayuno, sueño y tratamiento gratis.', 'Anual', 'Mensual', 'COP 129.900', 'COP 21.900',
  'Ahorra 50 % frente al mensual', '14 días gratis, luego COP 129.900/año.', 'El primer cobro es el', 'Se renueva automáticamente', 'al menos 24 h antes',
  'cuenta de Apple', 'Ajustes › tu nombre › Suscripciones', 'Probar gratis 14 días', 'Restaurar compras', 'Términos de uso', 'Política de privacidad'])
  ok(tx.includes(t), '2) falta en la pantalla de pago: «' + t + '»');
ok(!/USD|2,99|4,99|29,99/.test(await pg.evaluate(() => document.querySelector('.sheet').innerText)), '2) la pantalla muestra un precio que no viene de la tienda');
ok(!/\/ ?semana|al mes con el anual|per week/i.test(tx), '2) se muestra un equivalente semanal o mensual del plan anual');
const links = await pg.evaluate(() => [...document.querySelectorAll('.sheet a')].map(a => a.href));
ok(links.includes('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/') && links.includes('https://mokifit.com/privacidad.html'), '2) faltan los enlaces a Términos (EULA) o Privacidad: ' + links);
const a11y = await pg.evaluate(() => { const s = document.querySelector('.sheet'), x = s.querySelector('.mx'), r = x.getBoundingClientRect();
  return { lab: s.getAttribute('aria-labelledby'), tit: document.getElementById(s.getAttribute('aria-labelledby'))?.innerText, modal: s.getAttribute('aria-modal'), x: r.width >= 40 && r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(x).visibility === 'visible', xl: x.getAttribute('aria-label'),
    radios: [...s.querySelectorAll('[role=radio]')].map(e => e.dataset.plan + ':' + e.getAttribute('aria-checked')), grupo: !!s.querySelector('[role=radiogroup][aria-label]'), vivo: s.querySelector('#pw-msg')?.getAttribute('aria-live'),
    toggles: s.querySelectorAll('input[type=checkbox],[role=switch]').length, foco: document.activeElement === x,
    ppA: parseFloat(getComputedStyle(s.querySelector('.payo[data-plan=a] .pp')).fontSize), otros: Math.max(...[...s.querySelectorAll('.payo .ps,.payl,.payl *')].map(e => parseFloat(getComputedStyle(e).fontSize))) }; });
ok(a11y.lab === 'pay-t' && a11y.tit === 'MokiFit Premium' && a11y.modal === 'true', '2) el diálogo no está rotulado con su título: ' + JSON.stringify(a11y));
ok(a11y.x && a11y.xl, '2) la ✕ no está siempre visible o no tiene nombre accesible');
ok(a11y.foco, '2) el foco no quedó dentro del diálogo (en la ✕)');
ok(a11y.grupo && a11y.radios.join() === 'a:true,m:false', '2) las opciones no son radio con el anual elegido primero: ' + a11y.radios);
ok(a11y.vivo === 'polite', '2) los mensajes de compra no se anuncian (aria-live)');
ok(a11y.toggles === 0, '2) hay un interruptor en la pantalla de pago (Apple lo rechaza)');
ok(a11y.ppA > a11y.otros, `2) el monto cobrado (${a11y.ppA}px) no es lo más visible (${a11y.otros}px)`);
c = await llamadas(pg);
ok(c.some(x => x[0] === 'getOfferings') && c.some(x => x[0] === 'elig'), '2) no se pidieron las ofertas o la elegibilidad de la prueba a la tienda');

// ===== 3) Elegir mensual =====
await pg.click('.payo[data-plan=m]'); await pg.waitForTimeout(150);
tx = await texto(pg);
ok(tx.includes('14 días gratis, luego COP 21.900/mes.'), '3) al elegir Mensual no cambió el texto del cobro');
ok((await pg.evaluate(() => document.querySelector('.payo[data-plan=m]').getAttribute('aria-checked'))) === 'true', '3) Mensual no quedó marcado');
ok(await pg.evaluate(() => document.activeElement?.dataset?.plan === 'm'), '3) el foco no quedó en la opción elegida');

// ===== 4) Cancelar en la tienda: sin Premium y mensaje claro =====
await pg.evaluate(() => { window.__rc.modo = 'cancel'; });
await pg.click('[data-act=paybuy]'); await pg.waitForTimeout(250);
ok((await texto(pg)).includes('Compra cancelada. No se hizo ningún cobro.'), '4) cancelar no mostró «Compra cancelada»');
ok(await hay(pg, '.paysh'), '4) cancelar cerró la pantalla');
await pg.evaluate(() => { window.__rc.modo = 'error'; });
await pg.click('[data-act=paybuy]'); await pg.waitForTimeout(250);
ok((await texto(pg)).includes('No se pudo completar la compra'), '4) un error de la tienda no mostró mensaje');

// ===== 5) Restaurar sin compras =====
await pg.click('[data-act=payrest]'); await pg.waitForTimeout(250);
ok((await texto(pg)).includes('No encontramos compras activas para restaurar.'), '5) restaurar sin compras no lo dijo');

// ===== 6) Cerrar con ✕ y con Escape =====
await pg.click('.sheet .mx'); await pg.waitForTimeout(200);
ok(!(await hay(pg, '.sheet')), '6) la ✕ no cerró la pantalla de pago');
await abrirPremium(pg); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
ok(!(await hay(pg, '.sheet')), '6) Escape no cerró la pantalla de pago');

// ===== 7) Comprar: activa Premium, cierra, avisa y el Perfil dice «Prueba» =====
await abrirPremium(pg);
await pg.click('.payo[data-plan=a]'); await pg.waitForTimeout(100);
await pg.evaluate(() => { window.__rc.modo = 'ok'; });
await pg.click('[data-act=paybuy]'); await pg.waitForTimeout(300);
c = await llamadas(pg);
ok(c.some(x => x[0] === 'purchasePackage' && x[1] === '$rc_annual'), '7) no se compró el paquete anual elegido');
ok(!(await hay(pg, '.sheet')), '7) la pantalla no se cerró tras comprar');
ok((await texto(pg)).includes('MokiFit Premium está activo'), '7) no se avisó que Premium quedó activo');
await tab(pg, 'perfil');
ok(/Prueba/.test(await pg.evaluate(() => document.querySelector('.paycard .paystat')?.innerText || '')), '7) Perfil no dice «Prueba» con la prueba activa');
ok(!(await hay(pg, '.paycard [data-m=premium]')), '7) con Premium sigue el botón «Premium» en Perfil');
ok(/IA de Moki\s*\S*\s*Premium activo/.test(await texto(pg)), '7) la IA de Moki no quedó como Premium activo (AIQ.premium)');
let errs = pg.__err; await pg.context().close();

// ===== 8) Restaurar en otro teléfono (Android): activa Premium; textos de Google =====
pg = await telefono({ plat: 'android', ver: devices['Pixel 7'] });
await abrirPremium(pg);
tx = await texto(pg);
ok(tx.includes('cuenta de Google') && tx.includes('Play Store › tu perfil › Pagos y suscripciones'), '8) en Android no dice cómo cancelar en Google Play');
ok(!(await llamadas(pg)).some(x => x[0] === 'elig'), '8) en Android se pidió la elegibilidad de iOS');
c = await llamadas(pg);
ok(c.find(x => x[0] === 'configure')?.[1].apiKey === 'goog_prueba', '8) Android no usó su clave');
await pg.evaluate(() => { window.__rc.propia = true; });
await pg.click('[data-act=payrest]'); await pg.waitForTimeout(300);
ok(!(await hay(pg, '.sheet')) && (await texto(pg)).includes('MokiFit Premium está activo'), '8) restaurar con una compra no activó Premium');
await tab(pg, 'perfil'); ok(/IA de Moki\s*\S*\s*Premium activo/.test(await texto(pg)), '8) tras restaurar, la IA no quedó Premium');
errs = errs.concat(pg.__err); await pg.context().close();

// ===== 9) Sin cuenta: logIn con el uid de la sesión anónima de la IA en cuanto se crea =====
pg = await telefono({ auth: null });
c = await llamadas(pg);
ok(c.find(x => x[0] === 'configure') && !c.find(x => x[0] === 'configure')[1].appUserID, '9) sin cuenta ni sesión, configure no debía llevar uid');
await tab(pg, 'ia'); await pg.waitForSelector('#q', { timeout: 4000 }); await pg.fill('#q', 'Hola'); await pg.press('#q', 'Enter');
await pg.waitForFunction(() => document.body.innerText.includes('Hola, soy Moki.'), null, { timeout: 5000 }).catch(() => {});
ok((await llamadas(pg)).some(x => x[0] === 'logIn' && x[1].appUserID === 'anon9'), '9) no se hizo logIn con el uid de la sesión anónima: ' + JSON.stringify(await llamadas(pg)));
errs = errs.concat(pg.__err); await pg.context().close();

// ===== 10) Al terminar la bienvenida aparece una vez (cerrable); al rehacer el plan ya no =====
pg = await telefono({ estado: { onb: false } });
await bienvenida(pg, '10 primera vez');
await pg.waitForSelector('.paysh', { timeout: 3000 }).catch(() => {});
ok(await hay(pg, '.paysh'), '10) al terminar la bienvenida no apareció la pantalla de pago');
ok((await estado(pg)).pwOnb === 1, '10) no quedó guardado que ya se mostró');
await pg.click('.sheet .mx'); await pg.waitForTimeout(150);
ok(!(await hay(pg, '.sheet')), '10) no se pudo cerrar la pantalla de la bienvenida');
await tab(pg, 'perfil'); await pg.evaluate(() => document.querySelector('[data-act=reonb]').click()); await pg.waitForTimeout(300);
await bienvenida(pg, '10 rehacer plan'); await pg.waitForTimeout(300);
ok(!(await hay(pg, '.paysh')), '10) la pantalla de pago salió dos veces al terminar la bienvenida');
errs = errs.concat(pg.__err); await pg.context().close();

// ===== 10b) iPad (app universal), horizontal: la hoja de pago se ve entera y compra =====
for (const disp of ['iPad (gen 7)', 'iPad (gen 7) landscape']) {
  pg = await telefono({ ver: devices[disp] });
  await abrirPremium(pg);
  ok(await hay(pg, '.paysh .payo'), `10b) [${disp}] no se ven los planes`);
  const caja = await pg.evaluate(() => { const r = document.querySelector('.paysh').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; });
  ok(caja, `10b) [${disp}] la hoja de pago se sale de la pantalla`);
  await pg.evaluate(() => { window.__rc.modo = 'ok'; });
  await pg.click('[data-act=paybuy]'); await pg.waitForTimeout(300);
  ok((await llamadas(pg)).some(x => x[0] === 'purchasePackage'), `10b) [${disp}] el botón no abrió la compra de la tienda`);
  errs = errs.concat(pg.__err); await pg.context().close();
}

// ===== 11) El servidor responde 402 'premium' en el chat: aparece la pantalla de pago =====
pg = await telefono({ ia402: true });
await tab(pg, 'ia');
await pg.waitForSelector('#q', { timeout: 4000 }); await pg.fill('#q', '¿Qué ceno?'); await pg.press('#q', 'Enter');
await pg.waitForSelector('.paysh', { timeout: 5000 }).catch(() => {});
ok(await hay(pg, '.paysh'), '11) con el 402 del chat no apareció la pantalla de pago');
ok((await texto(pg)).includes('Esta función es parte de Premium.'), '11) la pantalla no dice por qué apareció');
errs = errs.concat(pg.__err); await pg.context().close();

// ===== 12) Web sin plugin: se suscribe desde la app, con botones a las tiendas =====
pg = await telefono({ plugin: false });
await abrirPremium(pg); await pg.waitForSelector('.paysh', { timeout: 3000 }).catch(() => {});
tx = await texto(pg);
ok(tx.includes('La suscripción se hace desde la app de MokiFit en tu teléfono.'), '12) en la web no se explica que la suscripción es desde la app');
const tiendas = await pg.evaluate(() => [...document.querySelectorAll('.paystore a')].map(a => a.href));
ok(tiendas.includes('https://play.google.com/store/apps/details?id=com.ricardo.mitracker') && tiendas.includes('https://apps.apple.com/app/id6840709801'), '12) faltan los botones a Google Play y App Store: ' + tiendas);
ok(!(await hay(pg, '[data-act=paybuy]')), '12) en la web aparece un botón de compra');
ok(await hay(pg, '.sheet .mx'), '12) en la web no hay ✕');
errs = errs.concat(pg.__err); await pg.context().close();
// 12b) Cuenta Premium (lo dice el servidor) abierta en el computador: Perfil y pantalla muestran el estado, sin vender ni mandar a descargar
pg = await telefono({ plugin: false, premCuenta: true, ver: { viewport: { width: 1280, height: 800 } } });
await tab(pg, 'perfil'); tx = await texto(pg);
ok(tx.includes('Premium activo') && !(await hay(pg, '.paycard [data-m=premium]')), '12b) en la web el Perfil no muestra el Premium de la cuenta');
await pg.evaluate(() => { const x = document.createElement('button'); x.dataset.m = 'premium'; document.body.appendChild(x); x.click(); });
await pg.waitForSelector('.paysh', { timeout: 3000 }).catch(() => {}); tx = await texto(pg);
ok(tx.includes('Tu cuenta tiene MokiFit Premium activo en todos tus equipos.'), '12b) en la web no se ve el Premium de la cuenta en la pantalla de pago');
ok(!(await hay(pg, '.paystore')) && !(await hay(pg, '[data-act=paybuy]')), '12b) en la web con Premium se ofrece comprar o descargar');
errs = errs.concat(pg.__err); await pg.context().close();

// ===== 13) Idiomas en y pt =====
for (const [lang, t] of [['en', ['Try free for 14 days', 'Restore purchases', 'Renews automatically', 'Terms of use', 'Without a subscription you keep logging']], ['pt', ['Experimentar grátis por 14 dias', 'Restaurar compras', 'Renova automaticamente', 'Termos de uso', 'Sem assinatura você continua']]]) {
  pg = await telefono({ lang });
  await abrirPremium(pg); tx = await texto(pg);
  for (const x of t) ok(tx.includes(x), `13) [${lang}] falta «${x}»`);
  errs = errs.concat(pg.__err); await pg.context().close();
}

// ===== 14) Contraste AA en claro y oscuro + capturas =====
const CAP = process.env.CAPTURAS; if (CAP) mkdirSync(CAP, { recursive: true });
for (const tema of ['dark', 'light']) for (const [w, h] of [[390, 844], [834, 1194]]) {
  pg = await telefono({ tema, ver: { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
  await abrirPremium(pg); await pg.waitForTimeout(600); // fin de la animación de entrada
  const malos = await pg.evaluate(SCAN);
  await pg.click('.sheet .mx'); await pg.waitForTimeout(500);
  const perfil = await pg.evaluate(SCAN, '.paycard *');
  ok(!perfil.length, `14) contraste insuficiente en la tarjeta de Perfil (${tema} ${w}x${h}): ` + perfil.join(' | '));
  await abrirPremium(pg); await pg.waitForTimeout(600);
  ok(!malos.length, `14) contraste insuficiente (${tema} ${w}x${h}): ` + malos.join(' | '));
  const sale = await pg.evaluate(() => [...document.querySelectorAll('.sheet *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).length);
  ok(!sale, `14) algo se sale de la pantalla (${tema} ${w}x${h})`);
  if (CAP) { await pg.screenshot({ path: `${CAP}/pago-es-${tema === 'dark' ? 'oscuro' : 'claro'}-${w}x${h}.png` });
    await pg.evaluate(() => document.querySelector('.sheet').scrollTo(0, 9999)); await pg.waitForTimeout(100);
    await pg.screenshot({ path: `${CAP}/pago-es-${tema === 'dark' ? 'oscuro' : 'claro'}-${w}x${h}-abajo.png` }); }
  errs = errs.concat(pg.__err); await pg.context().close();
}

// ===== 15) VENTA=false: nada de pagos, y la app es EXACTAMENTE igual a la rama anterior =====
const limpiar = h => h.replace(/\d{1,2}:\d{2}(:\d{2})?/g, 'HH:MM');
const foto = async pagina => {
  const out = {};
  let p = await telefono({ pagina, estado: { onb: false } });
  out.bienvenida0 = limpiar(await p.evaluate(() => document.body.innerHTML));
  await bienvenida(p, '15 ' + pagina); await p.waitForTimeout(300);
  out.finBienvenida = await p.evaluate(() => document.querySelector('.sheet')?.className || 'sin ventana');
  out.err = p.__err; out.calls = await llamadas(p); await p.context().close();
  p = await telefono({ pagina });
  for (const t of ['inicio', 'plan', 'progreso', 'perfil', 'ia']) { await tab(p, t); out[t] = limpiar(await p.evaluate(() => document.body.innerHTML)); }
  await tab(p, 'inicio'); await p.evaluate(() => { const x = document.createElement('button'); x.dataset.m = 'meal'; document.body.appendChild(x); x.click(); }); await p.waitForTimeout(150);
  out.comida = limpiar(await p.evaluate(() => document.querySelector('.sheet')?.innerHTML || ''));
  await p.evaluate(() => { const x = document.createElement('button'); x.dataset.m = 'premium'; document.body.appendChild(x); x.click(); }); await p.waitForTimeout(150);
  out.paywall = await p.evaluate(() => document.querySelector('.ov')?.outerHTML || '');
  out.calls = out.calls.concat(await llamadas(p)); out.err = out.err.concat(p.__err); await p.context().close(); return out;
};
const nuevo = await foto('actual.html');
ok(!nuevo.calls.length, '15) con VENTA=false se llamó a la tienda: ' + JSON.stringify(nuevo.calls));
ok(!/paycard|Administrar suscripción|paysh/.test(nuevo.perfil), '15) con VENTA=false aparece la tarjeta de suscripción en Perfil');
ok(!/data-m="premium"/.test(nuevo.comida), '15) con VENTA=false Agregar comida ofrece Premium (Apple 2.1)');
ok(/Moki necesita un descanso/.test(nuevo.paywall) && !/payo|Probar gratis|Restaurar compras/.test(nuevo.paywall), '15) con VENTA=false cambió la ventana «Moki necesita un descanso»');
ok(nuevo.finBienvenida === 'sin ventana' || !/paysh/.test(nuevo.finBienvenida), '15) con VENTA=false salió la pantalla de pago al terminar la bienvenida');
errs = errs.concat(nuevo.err);
if (ORIG) {
  const viejo = await foto('orig.html');
  for (const k of ['bienvenida0', 'finBienvenida', 'inicio', 'plan', 'progreso', 'perfil', 'ia', 'comida', 'paywall']) ok(nuevo[k] === viejo[k], `15) con VENTA=false la pantalla «${k}» no es idéntica a ${base}`);
}

ok(!errs.length, 'errores de la app: ' + [...new Set(errs)].join(' | '));
await b.close(); srv.close();
if (fallas.length) { console.error('✘ Pagos:\n' + fallas.map(x => '  - ' + x).join('\n')); process.exit(1); }
console.log('✔ Pagos: pantalla de suscripción conforme (precios de la tienda, prueba, renovación, cancelar, restaurar, términos, ✕), compra/cancelación/restaurar, Perfil, bienvenida, 402, web, idiomas, contraste AA y VENTA=false idéntico a ' + (ORIG ? base : 'antes') + '.');
