// Prueba de la IA de Moki sin cuenta (sesión anónima de Firebase), con Firebase y el worker simulados.
// Verifica: el chat responde sin cuenta tras aceptar el aviso, se guarda 'mt-anon', no se crea otra sesión
// en cada consulta, el token vencido se renueva, un 401 borra la sesión con un mensaje amable y,
// con cuenta, nunca se crea una sesión anónima.   Uso: node tests/ia-sin-cuenta.mjs   (requiere playwright con chromium)
import { chromium, devices } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const MS_AI = HTML.match(/var MS_AI='([^']+)'/)[1];
const DEMO = readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

// ---------- Firebase y worker simulados: nada sale a la red real ----------
const n = { signUp: 0, refresh: 0, chat: 0, cupo: 0 }, tokens = []; let modo = 'ok', prem = false, cupoCae = false, cupoTarda = 0;
async function red(ctx) {
  await ctx.route('**/firestore.googleapis.com/**', r => r.abort()); // nunca la nube real: con un token falso responde 401 y la app, con razón, renueva la sesión
  await ctx.route('**/identitytoolkit.googleapis.com/**', r => {
    if (/accounts:signUp/.test(r.request().url())) n.signUp++;
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ localId: 'anon1', idToken: 't1', refreshToken: 'r1', expiresIn: '3600' }) });
  });
  await ctx.route('**/securetoken.googleapis.com/**', r => { n.refresh++;
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ user_id: 'anon1', id_token: 't2', refresh_token: 'r2', expires_in: '3600' }) }); });
  await ctx.route(MS_AI + '**', async r => {
    const cupo = { premium: prem, usados: n.chat, max: prem ? 28 : 5, fotos: { usados: 0, max: 1 } };
    if (r.request().method() !== 'POST') { n.cupo++; if (cupoCae) return r.abort('failed'); if (cupoTarda) await new Promise(f => setTimeout(f, cupoTarda)); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ cupo, disponible: true }) }); }
    n.chat++; tokens.push(r.request().headers().authorization);
    if (modo === 'caida') return r.abort('failed'); // sin red / servidor caído (iPhone: «Load failed»; Android: «Failed to fetch»)
    if (modo === 'colgado') return; // nunca responde (CapacitorHttp no corta solo: iOS espera 600 s, Android sin límite)
    if (modo === '401') return r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: { message: 'TOKEN' } }) });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: `Hola, soy Moki. Respuesta de prueba ${n.chat}.` }], stop_reason: 'end_turn', cupo }) });
  });
}
async function telefono(auth, reloj) {
  const ctx = await b.newContext({ ...devices['iPhone 15'] });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
  await red(ctx);
  const pg = await ctx.newPage(); pg.__err = []; pg.on('pageerror', e => pg.__err.push(e.message));
  if (reloj) await pg.clock.install(reloj === true ? undefined : { time: reloj }); // el tiempo corre normal; fastForward salta el tiempo límite de la IA
  await pg.goto(APP);
  await pg.evaluate(([s, a]) => { localStorage.clear(); localStorage.setItem('mt-state', s); if (a) localStorage.setItem('mt-auth', JSON.stringify(a)); }, [DEMO, auth]);
  await pg.reload(); await pg.waitForTimeout(600);
  await pg.evaluate(() => document.querySelector('[data-tab=ia]')?.click()); await pg.waitForTimeout(300);
  return pg;
}
const anon = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('mt-anon') || 'null'));
const texto = pg => pg.evaluate(() => document.body.innerText);
async function preguntar(pg, q, espera) {
  await pg.waitForSelector('#q:not([disabled])', { timeout: 5000 }); await pg.fill('#q', q); await pg.press('#q', 'Enter');
  await pg.waitForTimeout(300);
  if (await pg.$('[data-act=iaok]')) { await pg.click('[data-act=iaok]'); await pg.waitForTimeout(200); }
  await pg.waitForFunction(t => document.body.innerText.includes(t), espera, { timeout: 5000 }).catch(() => {});
}

// ===== 1) Sin cuenta: aviso de IA, luego Moki responde y queda la sesión anónima guardada =====
let pg = await telefono(null);
ok(!(await pg.evaluate(() => localStorage.getItem('mt-auth'))), '1) el teléfono empezó con cuenta');
await pg.fill('#q', '¿Cuánta proteína necesito?'); await pg.press('#q', 'Enter'); await pg.waitForTimeout(300);
ok(!!(await pg.$('[data-act=iaok]')), '1) sin aceptar el aviso de IA no se mostró «Antes de hablar con Moki»');
ok(n.signUp === 0 && n.chat === 0, '1) se llamó a Firebase o a la IA antes de aceptar el aviso');
await pg.click('[data-act=iaok]');
await pg.waitForFunction(() => document.body.innerText.includes('Respuesta de prueba 1'), null, { timeout: 5000 }).catch(() => {});
ok((await texto(pg)).includes('Respuesta de prueba 1'), '1) sin cuenta, Moki no respondió tras aceptar el aviso');
ok(n.signUp === 1, `1) se llamó a signUp ${n.signUp} veces (debía ser 1)`);
ok(tokens[0] === 'Bearer t1', '1) la consulta no llevó el token anónimo: ' + tokens[0]);
let a = await anon(pg);
ok(a && a.uid === 'anon1' && a.tok === 't1' && a.ref === 'r1' && a.exp > Date.now(), "1) no se guardó 'mt-anon' con la sesión anónima: " + JSON.stringify(a));

// ===== 2) Segunda consulta: reutiliza la sesión, no crea otra =====
await preguntar(pg, '¿Y de agua?', 'Respuesta de prueba 2');
ok((await texto(pg)).includes('Respuesta de prueba 2'), '2) la segunda consulta no respondió');
ok(n.signUp === 1, `2) la segunda consulta volvió a llamar signUp (${n.signUp} veces)`);

// ===== 3) Token vencido: se renueva con securetoken, sin crear otra sesión =====
await pg.evaluate(() => { const x = JSON.parse(localStorage.getItem('mt-anon')); x.exp = 0; localStorage.setItem('mt-anon', JSON.stringify(x)); });
await pg.reload(); await pg.waitForTimeout(600);
await pg.evaluate(() => document.querySelector('[data-tab=ia]')?.click()); await pg.waitForTimeout(300);
await preguntar(pg, '¿Puedo comer fruta?', 'Respuesta de prueba 3');
ok((await texto(pg)).includes('Respuesta de prueba 3'), '3) con el token vencido Moki no respondió');
ok(n.refresh >= 1 && n.signUp === 1, `3) el token vencido no se renovó bien (securetoken ${n.refresh}, signUp ${n.signUp})`);
ok(tokens.at(-1) === 'Bearer t2', '3) la consulta no usó el token renovado: ' + tokens.at(-1));
a = await anon(pg);
ok(a && a.tok === 't2' && a.ref === 'r2', "3) 'mt-anon' no guardó el token renovado");

// ===== 4) El worker responde 401: se borra la sesión anónima y el mensaje es amable =====
modo = '401';
await preguntar(pg, '¿Y mañana?', 'No pude conectar con Moki');
ok(!(await anon(pg)), "4) con 401 no se borró 'mt-anon'");
const t4 = await texto(pg);
ok(t4.includes('No pude conectar con Moki. Intenta de nuevo.'), '4) con 401 no se mostró un mensaje amable');
ok(!/sesión venció|TOKEN|401/.test(t4), '4) con 401 sin cuenta se mostró un mensaje técnico o de sesión vencida');
ok(!(await pg.evaluate(() => localStorage.getItem('mt-auth'))), '4) apareció una cuenta que no existía');
// tras el 401, la siguiente consulta crea una sesión nueva y vuelve a funcionar
modo = 'ok'; const su4 = n.signUp;
await preguntar(pg, 'Otra vez', 'Respuesta de prueba');
ok(n.signUp === su4 + 1 && (await anon(pg))?.tok === 't1', '4) tras el 401 no se creó una sesión anónima nueva');
let errs = pg.__err; await pg.context().close();

// ===== 5) Con cuenta: nunca se llama signUp y se usa el token de la cuenta =====
const su0 = n.signUp, ch0 = n.chat;
pg = await telefono({ email: 'ana@correo.com', uid: 'u_ana', tok: 'ta', ref: 'ra', exp: Date.now() + 3600e3 });
await preguntar(pg, '¿Cuánta proteína necesito?', 'Respuesta de prueba');
ok(n.chat === ch0 + 1, '5) con cuenta Moki no respondió');
ok(n.signUp === su0, '5) con cuenta se llamó a signUp (sesión anónima innecesaria)');
ok(tokens.at(-1) === 'Bearer ta', '5) con cuenta no se usó el token de la cuenta: ' + tokens.at(-1));
ok(!(await anon(pg)), "5) con cuenta se guardó 'mt-anon'");
errs = errs.concat(pg.__err); await pg.context().close();

// ===== 6) Red caída: mensaje amable, sin texto técnico, y Probar IA muestra el detalle para diagnosticar =====
pg = await telefono(null);
await preguntar(pg, 'Hola', 'Respuesta de prueba');
modo = 'caida';
await preguntar(pg, '¿Sigues ahí?', 'No pude conectar con Moki');
const t6 = await texto(pg);
ok(t6.includes('No pude conectar con Moki. Intenta de nuevo.'), '6) con la red caída no se mostró el mensaje de conexión');
ok(!/Failed to fetch|Load failed|TypeError|net::/.test(t6), '6) con la red caída se mostró un error técnico');
ok(await pg.evaluate(() => !document.querySelector('#q')?.disabled), '6) tras la red caída el chat quedó bloqueado');

// ===== 7) Servidor que no responde: la app corta sola a los 60 s (reloj simulado) y libera el chat =====
errs = errs.concat(pg.__err); await pg.context().close();
modo = 'ok'; pg = await telefono(null, true);
await preguntar(pg, 'Hola', 'Respuesta de prueba');
modo = 'colgado';
await pg.waitForSelector('#q:not([disabled])', { timeout: 5000 }); await pg.fill('#q', '¿Y ahora?'); await pg.press('#q', 'Enter');
await pg.waitForTimeout(500);
ok(!(await texto(pg)).includes('Moki está tardando demasiado'), '7) cortó antes del tiempo límite');
await pg.clock.fastForward(61000);
await pg.waitForFunction(() => document.body.innerText.includes('Moki está tardando demasiado'), null, { timeout: 5000 }).catch(() => {});
ok((await texto(pg)).includes('Moki está tardando demasiado. Revisa tu conexión e intenta de nuevo.'), '7) sin respuesta del servidor el chat quedó esperando para siempre');
ok(await pg.evaluate(() => !document.querySelector('#q')?.disabled), '7) tras el tiempo límite el chat quedó bloqueado');
modo = 'ok';
errs = errs.concat(pg.__err); await pg.context().close();

// ===== 8) Premium en Perfil al cambiar el día (o al vencer la dosis): no pasa a «Plan gratis» =====
// render() borra el cupo al cambiar diaK() y lo pide otra vez; la respuesta solo redibujaba la pestaña de Moki.
prem = true;
const m8 = new Date(); m8.setHours(23, 59, 30, 0); // medio minuto antes de la medianoche, hora del equipo
pg = await telefono({ email: 'ana@correo.com', uid: 'u_ana', tok: 'ta', ref: 'ra', exp: Date.now() + 3600e3 }, m8);
await pg.evaluate(() => { document.querySelector('[data-tab=perfil]')?.click(); document.querySelector('[data-act=ajustes]')?.click(); }); // Configuraciones › IA de Moki
await pg.waitForFunction(() => document.body.innerText.includes('Premium activo'), null, { timeout: 5000 }).catch(() => {});
ok((await texto(pg)).includes('Premium activo'), '8) Perfil no mostró «Premium activo» con una cuenta Premium');
const c8 = n.cupo;
const y8 = await pg.evaluate(() => { scrollTo(0, 400); return scrollY; });
await pg.clock.fastForward(46000); // pasa la medianoche: diaNuevo() (cada 15 s) redibuja con el día nuevo y borra el cupo
await pg.waitForFunction(() => document.body.innerText.includes('Premium activo'), null, { timeout: 5000 }).catch(() => {});
ok(n.cupo > c8, '8) al cambiar el día no se volvió a pedir el cupo');
const t8 = await texto(pg);
ok(t8.includes('Premium activo') && !t8.includes('Plan gratis'), '8) al cambiar el día, Perfil dijo «Plan gratis» a una cuenta Premium');
ok(y8 > 0 && await pg.evaluate(y => scrollY === y, y8), '8) al volver el cupo, Perfil cambió el desplazamiento');
// sin red al cambiar el día (o al vencer la dosis): el Premium no pasa a «Plan gratis» mientras no conteste el servidor
cupoCae = true; const c8b = n.cupo;
await pg.clock.fastForward(24 * 3600e3);
await pg.waitForTimeout(300);
const t8b = await texto(pg);
ok(n.cupo > c8b, '8) al cambiar otra vez el día no se pidió el cupo');
ok(t8b.includes('Premium activo') && !t8b.includes('Plan gratis'), '8) sin red al cambiar el día, Perfil dijo «Plan gratis» a una cuenta Premium');
cupoCae = false;
// Progreso: «Leer báscula» (solo Premium mientras no se vende) vuelve al llegar el cupo de un Premium que abrió en Progreso
cupoTarda = 1500; const pr8 = await pg.context().newPage(); pr8.on('pageerror', e => pg.__err.push(e.message));
await pr8.goto(APP); await pr8.evaluate(() => document.querySelector('[data-tab=progreso]')?.click());
await pr8.waitForFunction(() => document.body.innerText.includes('Leer báscula'), null, { timeout: 5000 }).catch(() => {});
ok((await texto(pr8)).includes('Leer báscula'), '8) en Progreso, un Premium no vio «Leer báscula» al llegar el cupo');
await pr8.close(); cupoTarda = 0;
prem = false;
errs = errs.concat(pg.__err); await pg.context().close();

ok(!errs.length, 'errores de la app: ' + errs.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ IA sin cuenta:\n' + fallas.map(x => '  - ' + x).join('\n')); process.exit(1); }
console.log('✔ IA sin cuenta: Moki responde sin registrarse, reutiliza y renueva la sesión anónima, maneja el 401 y respeta la cuenta.');
