// Prueba: pasos de Health Connect/Apple Salud llegan a la tarjeta sin tocar nada, ↻ funciona,
// la contraseña se puede ver y el resumen del plan muestra las mismas calorías que «Hoy».
// Uso: node tests/pasos-calorias.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const APP = 'http://localhost/'; // no file://: ahí Chromium a veces pierde localStorage al recargar y la app arrancaba vacía
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const servir = p => p.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };

const STUB = () => {
  window.__pasos = null; window.__raw = []; window.__perm = ['steps', 'calories'];
  const r = (v, ms) => new Promise(res => setTimeout(() => res(v), ms || 300)); // Health responde tarde, como en el teléfono
  const Health = {
    isAvailable: () => r({ available: true }, 1), requestAuthorization: () => { window.__pideA = (window.__pideA || 0) + 1; return r({ readAuthorized: window.__permPide || ['steps', 'calories'] }, 1); },
    checkAuthorization: () => r({ readAuthorized: window.__perm }, 1),
    readSamples: o => r({ samples: o.dataType === 'steps' ? window.__raw : [] }), queryWorkouts: () => r({ workouts: [] }),
    queryAggregated: o => (o.dataType === 'steps' && (window.__fin = o.endDate), r({ samples: o.dataType === 'steps' ? (window.__pasos == null ? [] : [{ value: window.__pasos }]) : o.dataType === 'calories' ? [{ value: 250 }, { value: 250 }] : [] })),
  };
  const lis = () => Promise.resolve({ remove() {} });
  const plugins = { Health, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: lis, update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }), permisosHC: () => { window.__abre = (window.__abre || 0) + 1; return Promise.resolve(); } } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => plugins[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true }); // sin video de inicio
};

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pg = await b.newPage({ viewport: { width: 412, height: 915 } });
const errores = []; pg.on('pageerror', e => errores.push(e.message));
await servir(pg); await pg.addInitScript(STUB);
await pg.goto(APP); await pg.waitForTimeout(300);
await pg.evaluate(() => {
  const S = JSON.parse(localStorage.getItem('mt-state') || '{}');
  Object.assign(S, { _t: Date.now(), onb: true, lang: 'es', units: 'met', name: 'Mar',
    prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72.5 }],
    hc: { on: true, granted: ['steps'], day: { date: '2000-01-01', steps: 0 } } });
  S.tr = S.tr || { stage: 'none' };
  localStorage.setItem('mt-state', JSON.stringify(S));
});
await pg.reload(); await pg.waitForTimeout(1500);

const sync = async () => { await pg.$eval('button[data-act="hcsync"]', e => e.click()); await pg.waitForTimeout(1200); return pg.evaluate(() => document.body.innerText); };
// 1) Sin pasos de hoy en ninguna fuente: aviso claro en vez de un 0 mudo
ok(/Sin pasos hoy/.test(await pg.evaluate(() => document.body.innerText)), 'sin pasos no se avisa qué revisar');

// 2) Le quitaron el permiso de pasos en Health Connect: botón para darlo
await pg.evaluate(() => { window.__perm = ['calories']; });
ok(/Permitir pasos/.test(await sync()) && await pg.$('button[data-act="hcpasos"]'), 'sin permiso de pasos no aparece «Permitir pasos»');
// 2b) «Permitir pasos»: primero la ventana de Android; si la sigue negando, abre los permisos de MokiFit en Health Connect
await pg.evaluate(() => { window.__permPide = ['calories']; });
await pg.$eval('button[data-act="hcpasos"]', e => e.click()); await pg.waitForTimeout(600);
ok(await pg.evaluate(() => window.__pideA) >= 1 && await pg.evaluate(() => window.__abre) === 1, '«Permitir pasos» no pidió el permiso ni abrió los permisos de MokiFit');
// 2c) Con permiso, el botón trae los pasos sin más pasos
await pg.evaluate(() => { window.__permPide = null; window.__perm = ['steps', 'calories']; window.__pasos = 4466; });
await pg.$eval('button[data-act="hcpasos"]', e => e.click()); await pg.waitForTimeout(1200);
ok(/4\.466|4,466/.test(await pg.evaluate(() => document.body.innerText)), 'tras dar el permiso no llegaron los pasos');
// 2d) Los pasos se piden hasta medianoche (Samsung Health guarda el día en un registro 00:00–23:59)
ok(await pg.evaluate(() => { const f = new Date(window.__fin); return f.getHours() === 0 && f > new Date(); }), 'los pasos se consultan solo hasta «ahora» y Samsung Health queda por fuera');
// 2e) Lo que sube otro equipo (iPad: sin permiso de pasos y sin pasos) no tapa los de este teléfono
await pg.evaluate(() => { const d = new Date(), td = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const S = JSON.parse(localStorage.getItem('mt-state')); S.hc.granted = []; S.hc.day = { date: td, by: 'ipad', steps: null }; localStorage.setItem('mt-state', JSON.stringify(S)); window.__pasos = null; });
await pg.reload(); await pg.waitForTimeout(400);
ok(!(await pg.$('button[data-act="hcpasos"]')) && /4\.466|4,466/.test(await pg.evaluate(() => document.body.innerText)), 'la cuenta (otro equipo) borró los pasos o pidió permiso en este teléfono');
// 2f) «Desconectar» en el iPad (S.hc.on=false por la cuenta) no apaga la lectura en este teléfono
await pg.evaluate(() => { const S = JSON.parse(localStorage.getItem('mt-state')); S.hc = { on: false }; localStorage.setItem('mt-state', JSON.stringify(S)); });
await pg.reload(); await pg.waitForTimeout(400); await pg.evaluate(() => { window.__pasos = 4500; });
ok(await pg.$('button[data-act="hcsync"]'), 'el «Desconectar» de otro equipo desconectó este teléfono');
ok(/4\.500|4,500/.test(await sync()), 'tras el «Desconectar» de otro equipo no se leyeron los pasos aquí');
// 2g) Si quitan el permiso de pasos, no se queda el valor viejo: aparece «Permitir pasos»
await pg.evaluate(() => { window.__perm = ['calories']; window.__pasos = null; });
await sync();
ok(await pg.$('button[data-act="hcpasos"]'), 'sin permiso de pasos se siguió mostrando el valor viejo en vez de «Permitir pasos»');
// 2h) Si no se puede abrir Health Connect, el botón avisa
await pg.evaluate(() => { window.__permPide = ['calories']; window.Capacitor.registerPlugin('MokiWidgets').permisosHC = () => Promise.reject(new Error('x')); });
await pg.$eval('button[data-act="hcpasos"]', e => e.click()); await pg.waitForTimeout(600);
ok(/No pude abrir Health Connect/.test(await pg.evaluate(() => document.body.innerText)), 'si Health Connect no abre, «Permitir pasos» no avisa nada');
await pg.evaluate(() => { window.__permPide = null; window.__perm = ['steps', 'calories']; location.reload(); }); await pg.waitForTimeout(1500);
await pg.evaluate(() => { window.__perm = ['steps', 'calories']; window.__pasos = 4706; });

// 3) ↻ trae los pasos (agregados de Health Connect)
ok(/4\.706|4,706/.test(await sync()), '↻ no mostró los 4.706 pasos');
await pg.evaluate(() => { window.__pasos = 5210; });
ok(/5\.210|5,210/.test(await sync()), '↻ no actualizó los pasos');

// 4) Agregación vacía (Samsung Health sin prioridad en Health Connect): suma los registros, Samsung Health primero
await pg.evaluate(() => { window.__pasos = null; window.__raw = [{ value: 6000, sourceId: 'com.sec.android.app.shealth' }, { value: 6000, sourceId: 'com.google.android.apps.fitness' }]; });
ok(/6\.000|6,000/.test(await sync()), 'con la agregación vacía no se usaron los registros de Samsung Health');

// 5) Si una sincronización falla, no se borra el último valor bueno
await pg.evaluate(() => { window.__raw = []; });
ok(/6\.000|6,000/.test(await sync()), 'una sincronización vacía borró los pasos de hoy');

// 5b) Pasos de otro equipo (el iPhone, vía la cuenta) no se bajan con un valor atrasado de este (el iPad)
await pg.evaluate(() => { const d = new Date(), td = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const S = JSON.parse(localStorage.getItem('mt-state')); S.hc.day = { date: td, by: 'otro-equipo', steps: 9000 }; S._t = Date.now() + 1e6; localStorage.setItem('mt-state', JSON.stringify(S)); window.__pasos = 1000; window.__raw = []; });
await pg.reload(); await pg.waitForTimeout(1500);
ok(/9\.000|9,000/.test(await pg.evaluate(() => document.body.innerText)), 'un valor atrasado de este equipo bajó los pasos que trajo la cuenta');
await pg.evaluate(() => { window.__pasos = 800; });
ok(/800/.test(await sync()) , 'en el mismo equipo un valor nuevo menor no se reflejó (Health Connect corrigió el día)');

// 6) iPhone/iPad: «conectado» viene de la cuenta, pero el permiso de Salud es de cada equipo: se pide solo al tocar el botón
{
  const p2 = await b.newPage();
  await servir(p2); await p2.addInitScript(STUB);
  await p2.addInitScript(() => { window.__pide = 0; window.__pasos = 812; window.__perm = localStorage.getItem('perm-prueba') ? ['steps'] : []; const g = window.Capacitor.registerPlugin; window.Capacitor.getPlatform = () => 'ios';
    window.Capacitor.registerPlugin = n => { const x = g(n); if (n === 'Health') { const r = x.requestAuthorization; x.requestAuthorization = o => { window.__pide++; return r(o); }; } return x; }; });
  await p2.goto(APP); await p2.waitForTimeout(300);
  await p2.evaluate(() => { const S = JSON.parse(localStorage.getItem('mt-state') || '{}'); Object.assign(S, { _t: Date.now(), onb: true, lang: 'es', name: 'Mar', prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72.5 }], hc: { on: true, granted: [] } }); S.tr = S.tr || { stage: 'none' }; localStorage.setItem('mt-state', JSON.stringify(S)); });
  await p2.reload(); await p2.waitForTimeout(1500);
  ok(await p2.evaluate(() => window.__pide) === 0, 'en iOS se pidió el permiso de Salud sin que el usuario tocara nada (riesgo de rechazo de Apple)');
  ok(await p2.$('button[data-act="hc"]'), 'en un iPad nuevo no aparece «Conectar Apple Salud aquí»');
  await p2.$eval('button[data-act="hc"]', e => e.click()); await p2.waitForTimeout(1500);
  ok(await p2.evaluate(() => window.__pide) >= 1 && /812/.test(await p2.evaluate(() => document.body.innerText)), 'al tocar el botón no se pidió el permiso o no llegaron los pasos');
  await p2.reload(); await p2.waitForTimeout(1200);
  ok(!(await p2.$('button[data-act="hc"]')), 'tras conectar, el botón vuelve a salir en el mismo equipo');
  // iPhone que ya tenía Salud antes de esta versión (sin marca local): se reconoce solo, sin botón ni ventana
  await p2.evaluate(() => { localStorage.removeItem('mt-hk'); localStorage.setItem('perm-prueba', '1'); });
  await p2.reload(); await p2.waitForTimeout(1500);
  ok(!(await p2.$('button[data-act="hc"]')) && await p2.evaluate(() => window.__pide) === 0, 'un iPhone que ya tenía permiso vuelve a ver el botón tras actualizar');
  await p2.close();
}

// 4) Resumen del plan = calorías de «Hoy» (con reloj conectado): se prueba la función plan() del código real
const src = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').match(/function plan\(pr,w,hc\)\{[\s\S]*?\n\}\n/)[0];
const prof = { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 };
const mk = (on, act = 180, pr = prof) => new Function('S', 'curW', 'today', 'addDays', src + 'return plan;')({ prof: pr, hc: { on, avgActive: act } }, () => 72.5, () => '2026-12-11', d => d);
const conReloj = mk(true, 900), sinReloj = mk(false);
ok(mk(true, 50)().kcal === sinReloj().kcal, 'con poca actividad medida (iPhone sin reloj) el plan bajó de lo que da el cuestionario');
ok(conReloj().kcal > sinReloj().kcal, 'con mucha actividad medida el plan no subió');
const baja = { h: 150, age: 60, sex: 'F', act: 1.2, goal: 'lose', rate: 1, target: 45 };
ok(mk(false, 0, baja)(baja, 50).kcal >= 1200 || mk(false, 0, baja)(baja, 50).kcal === mk(false, 0, { ...baja, goal: 'keep' })(baja, 50).tdee, 'el plan baja de 1200 kcal en mujeres');
ok(conReloj(prof, 72.5, 1).kcal === conReloj().kcal && conReloj().hc, 'resumen y «Hoy» con reloj dan calorías distintas');
ok(sinReloj(prof, 72.5, 1).kcal === sinReloj().kcal, 'resumen y «Hoy» sin reloj dan calorías distintas');
ok(/goalsGrid\(P\)\+\(P\.hc\?'<p[^']*'\+Tf\('Calculado con tu reloj/.test(readFileSync(new URL('../www/index.html', import.meta.url), 'utf8')), 'el resumen no explica el cálculo con el reloj');

// 5) Contraseña: el ojo la muestra y la vuelve a ocultar sin borrar lo escrito
await pg.$eval('[data-tab="perfil"]', e => { e.click(); document.querySelector('[data-act=ajustes][aria-expanded=false]')?.click(); }); await pg.waitForTimeout(300);
await pg.$eval('[data-m="auth"]', e => e.click()); await pg.waitForTimeout(300);
await pg.fill('#au-p', 'secreta123');
await pg.click('.pw .eye');
ok(await pg.getAttribute('#au-p', 'type') === 'text' && await pg.inputValue('#au-p') === 'secreta123', 'el ojo no mostró la contraseña');
ok(await pg.getAttribute('.pw .eye', 'aria-pressed') === 'true', 'el ojo no anuncia su estado al lector de pantalla');
await pg.click('.pw .eye');
ok(await pg.getAttribute('#au-p', 'type') === 'password', 'el ojo no volvió a ocultar la contraseña');

ok(!errores.length, 'errores en la página: ' + errores.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Pasos: permiso de Salud por equipo al tocar el botón (iOS), los de otro equipo no bajan, ↻, aviso sin pasos o sin permiso, respaldo con registros y sin borrar el último valor; resumen = Hoy en calorías y contraseña con ojo.');
