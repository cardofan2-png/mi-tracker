// Recorrido manual automatizado de MokiFit (auditoría QA). Uso: CHROME=... node flujos.mjs (desde el repo, con node_modules)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const APP = 'file:///home/claude/mi-tracker/www/index.html';
const CAP = '/home/claude/auditoria/qa/cap/';
const demo = readFileSync('/home/claude/mi-tracker/tests/estado-demo.json', 'utf8');
const b = await chromium.launch({ executablePath: process.env.CHROME });
const out = []; const log = (...a) => { const s = a.join(' '); out.push(s); console.log(s); };
const ESP = /\b(Agregar|Guardar|Comidas de hoy|Editar comida|Porción|Calorías|Proteína|Sueño|Peso|Agua|Medidas|Ayuno|Dosis|registrar|Toca|Hoy|Perfil|Progreso|Borrar|Eliminar|hábitos|Cómo|Comida|Síntoma|Inventario|Deposición|Suplementos|Aplicación|Métrico|Claro|Oscuro|Sistema|Rehacer|semana|días|meta|Crear cuenta|Muy mal|Mal|Bien|Excelente|Abdomen|Muslo|Brazo|Cintura|Cadera)\b/;

async function nueva(w, estado, extra = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: w > 800 ? 900 : 915 }, timezoneId: 'America/Bogota', locale: 'es-CO', ...extra });
  if (estado) await ctx.addInitScript(s => { if (!sessionStorage.getItem('x')) { localStorage.setItem('mt-state', s); sessionStorage.setItem('x', 1); } }, estado);
  const pg = await ctx.newPage(); pg.__e = [];
  pg.on('pageerror', e => pg.__e.push('pageerror: ' + e.message));
  pg.on('console', m => { if (m.type() === 'error') pg.__e.push('console.error: ' + m.text().slice(0, 200)); });
  return { ctx, pg };
}
const paso = async (pg, w, nombre, fn) => {
  const antes = pg.__e.length; let err = '';
  try { await fn(); } catch (e) { err = ' EXCEPCIÓN: ' + e.message.split('\n')[0]; }
  await pg.waitForTimeout(250);
  const nuevos = pg.__e.slice(antes);
  const nan = await pg.evaluate(() => { const t = document.body.innerText; const m = t.match(/.{0,30}\b(NaN|undefined|Infinity|null)\b.{0,30}/g); return m ? m.slice(0, 3) : []; });
  log(`[${w}] ${nombre}: ${err || nuevos.length || nan.length ? 'FALLA' : 'ok'}${err}${nuevos.length ? ' | ' + nuevos.join(' ; ') : ''}${nan.length ? ' | TEXTO RARO: ' + JSON.stringify(nan) : ''}`);
};
const st = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('mt-state') || '{}'));
const clic = (pg, sel) => pg.evaluate(s => { const e = [...document.querySelectorAll(s)].filter(x => x.offsetParent).pop(); if (!e) throw new Error('no existe ' + s); e.click(); }, sel);
const val = (pg, id, v) => pg.evaluate(([id, v]) => { const e = document.getElementById(id); if (!e) throw new Error('no existe #' + id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);
const cerrar = pg => pg.evaluate(() => { const c = [...document.querySelectorAll('[data-close]')].filter(x => x.offsetParent)[0]; c && c.click(); });

// ---------- Bienvenida completa sin estado ----------
const SIG = /^(Responder|Comenzar|Continuar|Siguiente|Listo|Guardar|Aceptar|Confirmar|Finalizar|Empezar)/i;
async function bienvenida(w) {
  const { ctx, pg } = await nueva(w, null);
  await pg.goto(APP); await pg.waitForTimeout(800);
  let ultimo = '', igual = 0, pasos = 0, fin = false;
  for (let i = 0; i < 150; i++) {
    const s = await st(pg); if (s.onb) { fin = true; break; }
    const tx = await pg.evaluate(() => document.body.innerText.slice(0, 160));
    igual = tx === ultimo ? igual + 1 : 0; if (tx !== ultimo) pasos++; ultimo = tx;
    await pg.evaluate(() => document.querySelectorAll('input,select').forEach(x => { if (!x.offsetParent) return;
      if (x.type === 'checkbox') { if (!x.checked) x.click(); return; }
      if (x.tagName === 'SELECT') { if (x.selectedIndex < 1 && x.options.length > 1) { x.selectedIndex = 1; x.dispatchEvent(new Event('change', { bubbles: true })); } return; }
      if (x.value || /email|password|range/.test(x.type)) return;
      x.value = x.type === 'number' ? '80' : x.type === 'time' ? '08:00' : x.type === 'date' ? '2026-11-10' : 'Ana';
      x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); }));
    const bs = await pg.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => ({ t: b.innerText.trim().replace(/\s+/g, ' '), d: b.disabled })));
    let sig = bs.filter(x => SIG.test(x.t));
    const opc = bs.filter(x => x.t && !SIG.test(x.t) && !x.t.includes('▾') && !['‹', '✕'].includes(x.t) && !/cuenta|account|dispositivos|Health|Conectar/i.test(x.t));
    const tocar = t => pg.evaluate(t => { const x = [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.innerText.trim().replace(/\s+/g, ' ') === t)[0]; x && x.click(); }, t);
    if ((!sig.length || sig.at(-1).d || igual) && opc.length) { await tocar(opc[Math.min(igual, opc.length - 1)].t); await pg.waitForTimeout(150);
      sig = (await pg.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => ({ t: b.innerText.trim().replace(/\s+/g, ' '), d: b.disabled })))).filter(x => SIG.test(x.t)); }
    if (sig.length) await tocar(sig.at(-1).t);
    await pg.waitForTimeout(220);
    if (igual > 10) { log(`[${w}] bienvenida ATASCADA en: ${tx.replace(/\n/g, ' ')}`); await pg.screenshot({ path: CAP + `onb-atasco-${w}.png` }); break; }
  }
  const s = await st(pg);
  log(`[${w}] bienvenida sin estado: ${fin ? 'terminó' : 'NO terminó'} en ~${pasos} pantallas; errores: ${pg.__e.length ? pg.__e.join(' ; ') : 'ninguno'}; plan kcal guardado: ${s.prof && JSON.stringify({ age: s.prof.age, h: s.prof.h, target: s.prof.target, goal: s.prof.goal })}`);
  await pg.screenshot({ path: CAP + `onb-fin-${w}.png` });
  const nan = await pg.evaluate(() => (document.body.innerText.match(/.{0,30}\b(NaN|undefined|Infinity)\b.{0,30}/g) || []).slice(0, 3));
  if (nan.length) log(`[${w}] TEXTO RARO tras bienvenida: ${JSON.stringify(nan)}`);
  await ctx.close();
}

// ---------- Flujos con estado demo, a las 8:30 p. m. hora Colombia ----------
async function flujos(w) {
  const { ctx, pg } = await nueva(w, demo);
  await pg.clock.install({ time: new Date('2026-12-04T20:30:00-05:00') });
  await pg.goto(APP); await pg.waitForTimeout(1000);
  await paso(pg, w, 'carga inicio', async () => {});
  await paso(pg, w, 'comida por texto «2 huevos y 1 arepa» (20:30 COT)', async () => {
    await clic(pg, 'button[data-m=meal]:not([data-cam]):not([data-voz])'); await pg.waitForTimeout(300);
    await val(pg, 'f-n', '2 huevos y 1 arepa'); await clic(pg, '[data-act=meal]'); await pg.waitForTimeout(600);
    const s = await st(pg), m = s.meals.at(-1);
    if (!m) throw new Error('no se registró: ' + (await pg.evaluate(() => (document.getElementById('ai-msg') || {}).textContent)));
    log(`   comida guardada: ${JSON.stringify(m)}`);
    if (m.d !== '2026-12-04') log('   >>> FECHA INCORRECTA (zona horaria): ' + m.d);
  });
  await paso(pg, w, 'editar comida porción ×2 y guardar', async () => {
    await cerrar(pg); await clic(pg, '[data-m=meals]'); await pg.waitForTimeout(300);
    await clic(pg, '[data-mi]'); await pg.waitForTimeout(300);
    const k0 = await pg.evaluate(() => +document.getElementById('f-k').value);
    await clic(pg, '[data-mx="2"]'); const k1 = await pg.evaluate(() => +document.getElementById('f-k').value);
    await clic(pg, '[data-mx="2"]'); const k2 = await pg.evaluate(() => +document.getElementById('f-k').value);
    log(`   kcal ${k0} → ×2 ${k1} → ×2 otra vez ${k2} (se acumula: ${k2 === k0 * 4})`);
    await clic(pg, '[data-mx="0.5"]');
    await clic(pg, '[data-act=msave]'); await pg.waitForTimeout(300);
    const s = await st(pg); log(`   guardada: ${JSON.stringify(s.meals.at(-1))}`);
  });
  await paso(pg, w, 'borrar comida', async () => {
    await clic(pg, '[data-mi]'); await pg.waitForTimeout(300);
    const conf = await pg.evaluate(() => !!document.querySelector('[data-act=mdel]'));
    pg.once('dialog', d => { log('   diálogo: ' + d.message()); d.accept(); });
    await clic(pg, '[data-act=mdel]'); await pg.waitForTimeout(300);
    const s = await st(pg); log(`   comidas restantes: ${s.meals.length}; ¿confirmación o deshacer?: ${await pg.evaluate(() => /Deshacer|Undo/.test(document.body.innerText))}`);
    await cerrar(pg);
  });
  await paso(pg, w, 'agua +250', async () => {
    const a = (await st(pg)).water['2026-12-04'] || 0; await clic(pg, '[data-water="250"]');
    const s = await st(pg); log(`   agua ${a} → ${JSON.stringify(s.water)}`);
  });
  await paso(pg, w, 'peso 79,4 (coma)', async () => {
    await clic(pg, 'button[data-m=weight]'); await pg.waitForTimeout(300);
    await val(pg, 'rv', '79,4'); await clic(pg, '[data-act=weight]'); await pg.waitForTimeout(300);
    log('   pesos: ' + JSON.stringify((await st(pg)).weights));
  });
  await paso(pg, w, 'dosis', async () => {
    await clic(pg, '[data-m=dose]'); await pg.waitForTimeout(300);
    log('   hora propuesta: ' + await pg.evaluate(() => document.getElementById('f-t').value + ' fecha ' + document.getElementById('f-d').value));
    await clic(pg, '[data-site="Abdomen izq"]'); await clic(pg, '[data-act=dose]'); await pg.waitForTimeout(300);
    log('   dosis: ' + JSON.stringify((await st(pg)).doses));
  });
  await paso(pg, w, 'ayuno 16 h', async () => {
    await clic(pg, 'button[data-m=menu]'); await pg.waitForTimeout(300); await clic(pg, '[data-m=fast]'); await pg.waitForTimeout(300);
    await clic(pg, '[data-fh="16"]'); await pg.waitForTimeout(400);
    log('   ayuno: ' + JSON.stringify((await st(pg)).fast)); await cerrar(pg);
    await pg.clock.fastForward('17:00:00'); await pg.waitForTimeout(500);
  });
  await paso(pg, w, 'terminar ayuno tras 17 h (día siguiente 13:30)', async () => {
    const ok = await pg.evaluate(() => { const e = document.querySelector('[data-act=faststop]'); if (e) { e.scrollIntoView(); e.click(); return true; } return false; });
    if (!ok) { await clic(pg, 'button[data-m=menu]'); await pg.waitForTimeout(300); await clic(pg, '[data-m=fast]'); await pg.waitForTimeout(300); await clic(pg, '[data-act=faststop]'); }
    await pg.waitForTimeout(300); log('   fastLog: ' + JSON.stringify((await st(pg)).fastLog));
  });
  await paso(pg, w, 'sueño', async () => {
    await clic(pg, 'button[data-m=menu]'); await pg.waitForTimeout(300); await clic(pg, '[data-m=sleep]'); await pg.waitForTimeout(300);
    await val(pg, 's-bed', '23:15'); await val(pg, 's-wake', '06:05'); await clic(pg, '[data-sq="4"]'); await clic(pg, '[data-act=sleepsave]'); await pg.waitForTimeout(300);
    log('   sueño: ' + JSON.stringify((await st(pg)).sleep));
  });
  await paso(pg, w, 'medidas', async () => {
    await clic(pg, 'button[data-m=menu]'); await pg.waitForTimeout(300); await clic(pg, '[data-m=meas]'); await pg.waitForTimeout(300);
    await val(pg, 'ms-cin', '92'); await val(pg, 'ms-cad', '104'); await clic(pg, '[data-act=meas]'); await pg.waitForTimeout(300);
    log('   medidas: ' + JSON.stringify((await st(pg)).meas));
  });
  await paso(pg, w, 'unidades imperiales (peso)', async () => {
    await clic(pg, 'button[data-m=weight]'); await pg.waitForTimeout(300); await clic(pg, '[data-units=imp]'); await pg.waitForTimeout(300);
    log('   regla muestra: ' + await pg.evaluate(() => document.getElementById('rv').value)); await cerrar(pg); await pg.waitForTimeout(200);
    log('   inicio imperial: ' + await pg.evaluate(() => (document.body.innerText.match(/[\d.,]+\s?(lb|kg|in|cm|ft)\b/g) || []).slice(0, 8).join(' | ')));
    for (const t of ['progreso', 'plan', 'perfil', 'inicio']) { await clic(pg, `nav button[data-tab=${t}]`); await pg.waitForTimeout(400);
      const kg = await pg.evaluate(() => (document.body.innerText.match(/.{0,25}\d\s?(kg|cm)\b.{0,15}/g) || []).slice(0, 4)); if (kg.length) log(`   ${t} en imperial aún muestra métrico: ${JSON.stringify(kg)}`);
      await pg.screenshot({ path: CAP + `imp-${t}-${w}.png`, fullPage: true }); }
    await clic(pg, 'button[data-m=weight]'); await pg.waitForTimeout(300); await clic(pg, '[data-units=met]'); await cerrar(pg);
  });
  for (const L of ['en', 'pt', 'es']) await paso(pg, w, `idioma ${L}`, async () => {
    await clic(pg, '[data-act=langmenu]'); await pg.waitForTimeout(300); await clic(pg, `[data-lang="${L}"]`); await pg.waitForTimeout(400);
    if ((await st(pg)).lang !== L) throw new Error('no cambió el idioma');
    if (L !== 'es') for (const t of ['inicio', 'plan', 'progreso', 'perfil']) { await clic(pg, `nav button[data-tab=${t}]`); await pg.waitForTimeout(400);
      const sp = await pg.evaluate(re => { const R = new RegExp(re); return [...new Set(document.body.innerText.split('\n').map(x => x.trim()).filter(x => x && R.test(x)))].slice(0, 6); }, ESP.source);
      if (sp.length) log(`   ${L}/${t} posible español: ${JSON.stringify(sp)}`); }
    if (L !== 'es') for (const m of ['menu', 'meal', 'sleep', 'dose', 'weight']) { await clic(pg, 'nav button[data-tab=inicio]'); await pg.waitForTimeout(300); await clic(pg, `button[data-m=${m}],div[data-m=${m}]`); await pg.waitForTimeout(350);
      const sp = await pg.evaluate(re => { const R = new RegExp(re); const r = document.querySelector('.sheet') || document.body; return [...new Set(r.innerText.split('\n').map(x => x.trim()).filter(x => x && R.test(x)))].slice(0, 6); }, ESP.source);
      if (sp.length) log(`   ${L}/modal ${m} posible español: ${JSON.stringify(sp)}`); await cerrar(pg); await pg.waitForTimeout(200); }
  });
  // edición/listado en inglés
  await paso(pg, w, 'editar comida en inglés', async () => {
    await clic(pg, '[data-act=langmenu]'); await pg.waitForTimeout(200); await clic(pg, '[data-lang="en"]'); await pg.waitForTimeout(300);
    await clic(pg, 'button[data-m=meal]:not([data-cam]):not([data-voz])'); await pg.waitForTimeout(300); await val(pg, 'f-n', '2 eggs'); await clic(pg, '[data-act=meal]'); await pg.waitForTimeout(500);
    await cerrar(pg); await clic(pg, '[data-m=meals]'); await pg.waitForTimeout(300);
    log('   lista EN: ' + JSON.stringify(await pg.evaluate(() => (document.querySelector('.sheet') || document.body).innerText.slice(0, 160))));
    await clic(pg, '[data-mi]'); await pg.waitForTimeout(300);
    log('   edición EN: ' + JSON.stringify(await pg.evaluate(() => (document.querySelector('.sheet') || document.body).innerText.slice(0, 200))));
    await cerrar(pg); await clic(pg, '[data-act=langmenu]'); await pg.waitForTimeout(200); await clic(pg, '[data-lang="es"]');
  });
  for (const th of ['light', 'dark', 'auto']) await paso(pg, w, `tema ${th}`, async () => {
    await clic(pg, 'nav button[data-tab=perfil]'); await pg.waitForTimeout(300); await clic(pg, `[data-theme=${th}]`); await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => ({ s: JSON.parse(localStorage.getItem('mt-state')).theme, bg: getComputedStyle(document.body).backgroundColor, media: (document.getElementById('dk') || {}).media }));
    log(`   ${JSON.stringify(r)}`); await pg.screenshot({ path: CAP + `tema-${th}-${w}.png` });
  });
  await paso(pg, w, 'exportar informe PDF', async () => {
    await clic(pg, 'nav button[data-tab=progreso]'); await pg.waitForTimeout(400);
    const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 5000 }).catch(() => null), pg.evaluate(() => { const e = document.querySelector('[data-act=report]'); if (!e) throw new Error('sin botón Generar'); e.click(); })]);
    if (!dl) throw new Error('no se descargó el PDF');
    const p = CAP + `informe-${w}.pdf`; await dl.saveAs(p); const buf = readFileSync(p);
    log(`   PDF ${dl.suggestedFilename()} ${buf.length} bytes, empieza ${buf.slice(0, 5)}; NaN en PDF: ${/NaN|undefined/.test(buf.toString('latin1'))}`);
  });
  await ctx.close();
}

// ---------- Eliminar cuenta / borrar datos sin red ----------
async function eliminar(w) {
  // a) sin sesión: borra datos locales
  let { ctx, pg } = await nueva(w, demo, { offline: true });
  await pg.goto(APP); await pg.waitForTimeout(800);
  await paso(pg, w, 'borrar datos sin sesión (sin red)', async () => {
    await clic(pg, 'nav button[data-tab=perfil]'); await pg.waitForTimeout(300); await clic(pg, '[data-m=delacc]'); await pg.waitForTimeout(300);
    await Promise.all([pg.waitForNavigation({ timeout: 4000 }).catch(() => null), clic(pg, '[data-act=delacc]')]); await pg.waitForTimeout(800);
    const s = await pg.evaluate(() => localStorage.getItem('mt-state'));
    log(`   tras borrar: mt-state=${s ? (JSON.parse(s).onb ? 'SIGUE con datos' : 'reiniciado (bienvenida)') : 'vacío'}`);
  });
  await ctx.close();
  // b) con sesión simulada y sin red: no debe romperse
  const conAU = JSON.parse(demo);
  ({ ctx, pg } = await nueva(w, JSON.stringify(conAU), { offline: true }));
  await ctx.addInitScript(() => { const AUQA={email:'qa@ejemplo.test',uid:'u1',tok:'t',ref:'r',exp:Date.now()+3e6}; if(!sessionStorage.getItem('y')){localStorage.setItem('mt-auth', JSON.stringify(AUQA));sessionStorage.setItem('y',1)}; });
  await pg.goto(APP); await pg.waitForTimeout(1000);
  await paso(pg, w, 'eliminar cuenta con sesión (sin red)', async () => {
    const keys = await pg.evaluate(() => Object.keys(localStorage)); log('   claves localStorage: ' + keys.join(','));
    await clic(pg, 'nav button[data-tab=perfil]'); await pg.waitForTimeout(300); await clic(pg, '[data-m=delacc]'); await pg.waitForTimeout(300);
    const tieneP = await pg.evaluate(() => !!document.getElementById('del-p')); log('   pide contraseña: ' + tieneP);
    if (tieneP) await val(pg, 'del-p', 'clave-de-prueba');
    await clic(pg, '[data-act=delacc]'); await pg.waitForTimeout(2500);
    log('   mensaje: ' + JSON.stringify(await pg.evaluate(() => (document.getElementById('del-msg') || {}).textContent)) + '; botón habilitado: ' + await pg.evaluate(() => { const e = document.querySelector('[data-act=delacc]'); return e && !e.disabled; }) + '; datos intactos: ' + await pg.evaluate(() => !!JSON.parse(localStorage.getItem('mt-state') || '{}').onb));
  });
  // c) exportar sin red
  await paso(pg, w, 'exportar informe sin red', async () => {
    await cerrar(pg); await clic(pg, 'nav button[data-tab=progreso]'); await pg.waitForTimeout(300);
    const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 5000 }).catch(() => null), pg.evaluate(() => document.querySelector('[data-act=report]').click())]);
    log('   descarga sin red: ' + (dl ? dl.suggestedFilename() : 'NO'));
  });
  await ctx.close();
}

for (const w of [412, 1440]) { await bienvenida(w); await flujos(w); await eliminar(w); }
writeFileSync('/home/claude/auditoria/qa/flujos.log', out.join('\n'));
await b.close();
