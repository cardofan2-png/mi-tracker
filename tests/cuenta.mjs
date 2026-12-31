// Prueba de cuentas y bienvenida desde el lado del usuario, con una nube de Firebase simulada.
// Reproduce el error del iPhone (Safari recarga al cambiar de app y se perdía todo) y los caminos vecinos:
// recargar a mitad, registrarse a mitad, otro teléfono / app de pantalla de inicio, cuenta con perfil terminado,
// cambiar de cuenta y rehacer el plan.   Uso: node tests/cuenta.mjs   (requiere playwright con chromium)
import { chromium, devices } from 'playwright';
import { readFileSync } from 'node:fs';

const APP = 'http://localhost/'; // no file://: ahí Chromium a veces pierde localStorage al recargar
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

// ---------- Nube simulada (Auth + Firestore por REST, como la app) ----------
const cuentas = {}, docs = {};
async function nube(ctx) {
  await ctx.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
  await ctx.route('**/identitytoolkit.googleapis.com/**', async r => {
    const kind = r.request().url().match(/accounts:(\w+)/)[1], { email, password } = JSON.parse(r.request().postData() || '{}');
    const err = m => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: { message: m } }) });
    if (kind === 'signUp') { if (cuentas[email]) return err('EMAIL_EXISTS'); cuentas[email] = password; }
    else if (cuentas[email] !== password) return err('INVALID_LOGIN_CREDENTIALS');
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ idToken: 't', email, localId: 'u_' + email.replace(/\W/g, ''), refreshToken: 'r', expiresIn: '3600' }) });
  });
  await ctx.route('**/securetoken.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ id_token: 't', refresh_token: 'r', expires_in: '3600' }) }));
  await ctx.route('**/firestore.googleapis.com/**', async r => {
    const uid = r.request().url().split('/users/')[1];
    if (r.request().method() === 'PATCH') { docs[uid] = JSON.parse(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: '{}' }); }
    if (!docs[uid]) return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(docs[uid]) });
  });
}
const nubeDe = email => { const d = docs['u_' + email.replace(/\W/g, '')]; return d && JSON.parse(d.fields.state.stringValue); };

// Un "teléfono" nuevo: almacenamiento vacío (otro celular, otro navegador o la app de pantalla de inicio del iPhone)
async function telefono() {
  const ctx = await b.newContext({ ...devices['iPhone 15'] });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true })); // sin video
  await nube(ctx);
  const pg = await ctx.newPage(); pg.__err = []; pg.on('pageerror', e => pg.__err.push(e.message));
  await pg.goto(APP); await pg.waitForTimeout(500);
  return pg;
}

// ---------- Ayudantes para recorrer la bienvenida como una persona ----------
const estado = pg => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('mt-state') || '{}'); } catch (e) { return {}; } });
const texto = pg => pg.evaluate(() => document.body.innerText);
const btns = pg => pg.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => ({ t: b.innerText.trim().replace(/\s+/g, ' '), d: b.disabled })));
const tocar = (pg, t) => pg.evaluate(t => { const x = [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.innerText.trim().replace(/\s+/g, ' ') === t)[0]; if (x) x.click(); return !!x; }, t);
const LLENAR = () => { document.querySelectorAll('input,select').forEach(x => { if (!x.offsetParent) return;
  if (x.type === 'checkbox') { if (!x.checked) x.click(); return; }
  if (x.tagName === 'SELECT') { if (x.selectedIndex < 1 && x.options.length > 1) { x.selectedIndex = 1; x.dispatchEvent(new Event('change', { bubbles: true })); } return; }
  if (x.value || /email|password|range/.test(x.type)) return;
  x.value = x.type === 'number' ? '80' : x.type === 'time' ? '08:00' : x.type === 'date' ? '2026-11-10' : 'Ana';
  x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }); };
const SIG = /^(Responder|Comenzar|Continuar|Siguiente|Listo|Guardar|Aceptar|Confirmar|Finalizar|Empezar)/i;

// Avanza hasta que se cumpla `hasta` (texto de la pantalla o estado guardado)
async function avanzar(pg, hasta, donde) {
  let ultimo = '', igual = 0;
  for (let i = 0; i < 150; i++) {
    const tx = await texto(pg), st = await estado(pg);
    if (await hasta(tx, st)) return true;
    igual = tx === ultimo ? igual + 1 : 0; ultimo = tx;
    if (igual > 8) { fallas.push(`[${donde}] la bienvenida se atascó en: ${tx.slice(0, 90)}`); return false; }
    await pg.evaluate(LLENAR);
    let bs = await btns(pg), sig = bs.filter(x => SIG.test(x.t));
    const opc = bs.filter(x => x.t && !SIG.test(x.t) && !x.t.includes('▾') && !['‹', '✕'].includes(x.t) && !/cuenta|account|conta|dispositivos|devices|Health|Sesión|sesión/i.test(x.t));
    if ((!sig.length || sig.at(-1).d || igual) && opc.length) { await tocar(pg, opc[Math.min(igual, opc.length - 1)].t); await pg.waitForTimeout(120); bs = await btns(pg); sig = bs.filter(x => SIG.test(x.t)); }
    if (sig.length) await tocar(pg, sig.at(-1).t);
    await pg.waitForTimeout(200);
  }
  fallas.push(`[${donde}] no llegó a donde debía`); return false;
}
async function entrar(pg, modo, email, pw = 'secreta1') { // modo: 'up' crear cuenta, 'in' entrar
  await pg.waitForSelector('#au-e'); await pg.fill('#au-e', email); await pg.fill('#au-p', pw); if (modo === 'up') await pg.check('#au-ok');
  await pg.evaluate(m => document.querySelector(`[data-act=${m === 'up' ? 'signup' : 'signin'}]`).click(), modo);
  await pg.waitForTimeout(900);
}
const enBienvenidaInicial = tx => /Bienvenido a\s*MokiFit/.test(tx);

// ===== 1) iPhone: responde la mitad y Safari recarga la página (cambió de app) =====
let pg = await telefono();
ok(/Ya tengo una cuenta/.test(await texto(pg)), '1) sin sesión, la bienvenida no ofrece «Ya tengo una cuenta»');
await avanzar(pg, (tx, st) => st.obd && st.obd.s >= 4 && st.obd.t && st.obd.t.name, '1');
let antes = await estado(pg);
await pg.reload(); await pg.waitForTimeout(500);
let tx = await texto(pg), desp = await estado(pg);
ok(!enBienvenidaInicial(tx), '1) al recargar a mitad volvió a «Bienvenido a MokiFit» (se perdió el avance)');
ok(desp.obd && desp.obd.s === antes.obd.s && desp.obd.t.name === antes.obd.t.name, '1) al recargar no conservó el paso o el nombre');

// ===== 2) Se registra en «Guarda tu progreso», cambia de app y Safari recarga =====
await avanzar(pg, tx => /Crear cuenta con correo/.test(tx), '2');
await tocar(pg, 'Crear cuenta con correo'); await entrar(pg, 'up', 'ana@correo.com');
ok(!(await pg.$('#au-e')), '2) la ventana de crear cuenta no se cerró tras registrarse');
let c = nubeDe('ana@correo.com');
ok(c && c.obd && c.obd.t && c.obd.t.name === 'Ana', '2) la nube no guardó el avance de la bienvenida al registrarse');
const pasoAna = (await estado(pg)).obd.s;
await pg.reload(); await pg.waitForTimeout(700);
tx = await texto(pg);
ok(!enBienvenidaInicial(tx), '2) tras registrarse y recargar volvió al inicio (el error reportado en iPhone)');
ok((await estado(pg)).obd.s === pasoAna, '2) tras recargar no quedó en el mismo paso');

// ===== 3) El estado exacto del reporte: sesión abierta y bienvenida desde cero =====
// (la versión anterior no guardaba avance: se borra justo antes de que cargue la app, en una recarga normal)
await pg.context().addInitScript(() => { if (window.name === 'viejo') { window.name = ''; sessionStorage.setItem('dbgInit', localStorage.getItem('mt-state') ? 'hay' : 'nulo'); const s = JSON.parse(localStorage.getItem('mt-state')); delete s.obd; s.onb = false; localStorage.setItem('mt-state', JSON.stringify(s)); } });
const guardado = JSON.parse(JSON.stringify(docs)); for (const k in docs) delete docs[k]; // nube sin avance, como antes del arreglo
await pg.evaluate(() => { window.name = 'viejo'; }); await pg.reload(); await pg.waitForTimeout(600);
await pg.waitForFunction(() => /Sesión iniciada como/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {}); // el servidor de pruebas es más lento
tx = await texto(pg);
ok(/Sesión iniciada como ana@correo\.com/.test(tx), '3) con sesión abierta, la bienvenida no dice qué cuenta está usando');
ok(/Usar otra cuenta/.test(tx), '3) con sesión abierta no hay forma de entrar con otra cuenta');
await tocar(pg, 'Usar otra cuenta'); await pg.waitForSelector('#au-e', { timeout: 3000 }).catch(() => {}); // a veces el servidor de pruebas tarda más de 200 ms
ok(!!(await pg.$('#au-e')) && /Entrar/.test(await texto(pg)), '3) «Usar otra cuenta» no abrió la ventana para entrar');
Object.assign(docs, guardado);
await pg.context().close();

// ===== 4) Otro teléfono / app en pantalla de inicio: entra y retoma donde iba =====
pg = await telefono();
await tocar(pg, 'Ya tengo una cuenta'); await entrar(pg, 'in', 'ana@correo.com');
tx = await texto(pg); let s4 = await estado(pg);
ok(!enBienvenidaInicial(tx) && s4.obd && s4.obd.s === pasoAna && s4.obd.t.name === 'Ana', '4) al entrar en otro teléfono no retomó la bienvenida donde iba');
// contraseña equivocada: mensaje claro y sigue en la ventana
await pg.context().close(); pg = await telefono();
await tocar(pg, 'Ya tengo una cuenta'); await entrar(pg, 'in', 'ana@correo.com', 'mala123');
ok(/Correo o contraseña incorrectos/.test(await texto(pg)), '4) con contraseña equivocada no se explica el error');
await entrar(pg, 'in', 'ana@correo.com'); // reintenta bien
ok((await estado(pg)).obd?.s === pasoAna, '4) tras reintentar con la contraseña correcta no retomó el avance');

// ===== 5) Termina la bienvenida: el borrador se limpia y otro teléfono entra directo a la app =====
await avanzar(pg, (t, st) => st.onb === true, '5');
let s5 = await estado(pg);
ok(s5.onb && !s5.obd, '5) al terminar quedó el borrador de la bienvenida guardado');
await pg.waitForTimeout(1800); // la app sube a la nube 1,5 s después de guardar
c = nubeDe('ana@correo.com');
ok(c && c.onb === true && !c.obd, '5) la nube no quedó con el perfil terminado');
await pg.context().close(); pg = await telefono();
await tocar(pg, 'Ya tengo una cuenta'); await entrar(pg, 'in', 'ana@correo.com');
ok((await estado(pg)).onb === true && (await pg.$('nav')), '5) en otro teléfono, entrar a una cuenta con perfil terminado no llevó a la app');

// ===== 6) Una bienvenida a medias más atrasada en la nube no pisa la más avanzada del teléfono =====
await pg.context().close(); pg = await telefono();
await tocar(pg, 'Ya tengo una cuenta'); await pg.waitForSelector('#au-e'); await pg.evaluate(() => document.querySelector('.sheet .mx')?.click());
await avanzar(pg, tx => /Crear cuenta con correo/.test(tx), '6');
await tocar(pg, 'Crear cuenta con correo'); await entrar(pg, 'up', 'leo@correo.com');
const pasoLeo = (await estado(pg)).obd.s;
await pg.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); // pasa a segundo plano
await pg.waitForTimeout(400); await pg.context().close();
const p2 = await telefono();                       // otro teléfono empieza de cero y entra a mitad
await avanzar(p2, (t, st) => st.obd && st.obd.s >= 3, '6b');
await p2.evaluate(() => { [...document.querySelectorAll('button')].find(b => /Ya tengo una cuenta/.test(b.innerText))?.click(); });
if (!(await p2.$('#au-e'))) { await avanzar(p2, tx => /Crear cuenta con correo/.test(tx), '6c'); await tocar(p2, 'Ya tengo una cuenta'); }
const local = (await estado(p2)).obd.s;
await entrar(p2, 'in', 'leo@correo.com');
const fin = (await estado(p2)).obd.s;
ok(fin === Math.max(local, pasoLeo), `6) al entrar se quedó con el paso ${fin}; debía quedarse con el más avanzado (${Math.max(local, pasoLeo)})`);
await p2.context().close();

// ===== 7) Rehacer el plan: recargar a mitad no deja la app rota y al terminar se limpia =====
pg = await telefono();
await tocar(pg, 'Ya tengo una cuenta'); await entrar(pg, 'in', 'ana@correo.com');
await pg.evaluate(() => { document.querySelector('nav button[data-tab=perfil]')?.click(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); await pg.waitForTimeout(200);
await pg.evaluate(() => document.querySelector('[data-act=reonb]')?.click()); await pg.waitForTimeout(300);
await avanzar(pg, (t, st) => st.obd && st.obd.s >= 3, '7');
await pg.reload(); await pg.waitForTimeout(500);
ok(!enBienvenidaInicial(await texto(pg)), '7) al recargar mientras rehace el plan volvió al inicio');
await avanzar(pg, (t, st) => st.onb === true, '7b');
ok(!(await estado(pg)).obd, '7) al terminar de rehacer el plan quedó el borrador guardado');

// ===== 8) Rehacer el plan «solo para mirar»: hay salida y no queda atrapado =====
await pg.evaluate(() => { document.querySelector('nav button[data-tab=perfil]')?.click(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); await pg.waitForTimeout(200);
await pg.evaluate(() => document.querySelector('[data-act=reonb]')?.click()); await pg.waitForTimeout(300);
ok(/Volver a la app/.test(await texto(pg)), '8) al rehacer el plan no aparece «Volver a la app»');
await tocar(pg, 'Volver a la app'); await pg.waitForTimeout(300);
let s8 = await estado(pg);
ok(s8.onb === true && !s8.obd && !!(await pg.$('nav')), '8) «Volver a la app» no devolvió a la app con el perfil intacto');
await pg.reload(); await pg.waitForTimeout(500);
ok(!!(await pg.$('nav')), '8) tras «Volver a la app» y recargar, quedó atrapado en la bienvenida');

// ===== 9) Cierra sesión y entra con otra cuenta: los datos de una persona no van a la cuenta de otra =====
await pg.evaluate(() => { document.querySelector('nav button[data-tab=perfil]')?.click(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); await pg.waitForTimeout(200);
await pg.evaluate(() => document.querySelector('[data-act=logout]')?.click()); await pg.waitForTimeout(200);
const leoAntes = JSON.stringify(nubeDe('leo@correo.com'));
await pg.evaluate(() => document.querySelector('[data-m=auth]')?.click()); await pg.waitForTimeout(200);
if (!(await pg.$('[data-act=signin]'))) await pg.evaluate(() => [...document.querySelectorAll('button')].find(b => /Entra$|Entrar$|Ya tengo/.test(b.innerText.trim()))?.click());
await entrar(pg, 'in', 'leo@correo.com'); await pg.waitForTimeout(1800);
const leo = nubeDe('leo@correo.com'), s9 = await estado(pg);
ok(leo && leo.onb !== true, '9) el perfil terminado de Ana se subió a la cuenta de Leo');
ok(JSON.stringify(leo) === leoAntes || (leo.obd && leo.obd.t && !s9.onb), '9) la cuenta de Leo quedó con datos que no son suyos');
ok(s9.onb !== true && s9.uid && s9.uid.includes('leo'), '9) el teléfono siguió mostrando los datos de Ana dentro de la cuenta de Leo');
const errs = pg.__err; await pg.context().close();

ok(!errs.length, 'errores de la app: ' + errs.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ Cuentas y bienvenida:\n' + fallas.map(x => '  - ' + x).join('\n')); process.exit(1); }
console.log('✔ Cuentas y bienvenida: el avance sobrevive recargas, registro, otro teléfono y cambio de cuenta.');
