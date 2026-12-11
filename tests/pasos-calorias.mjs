// Prueba: pasos de Health Connect/Apple Salud llegan a la tarjeta sin tocar nada, ↻ funciona,
// la contraseña se puede ver y el resumen del plan muestra las mismas calorías que «Hoy».
// Uso: node tests/pasos-calorias.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };

const STUB = () => {
  window.__pasos = null; window.__raw = []; window.__perm = ['steps', 'calories'];
  const r = (v, ms) => new Promise(res => setTimeout(() => res(v), ms || 300)); // Health responde tarde, como en el teléfono
  const Health = {
    isAvailable: () => r({ available: true }, 1), requestAuthorization: () => r({ readAuthorized: ['steps', 'calories'] }, 1),
    checkAuthorization: () => r({ readAuthorized: window.__perm }, 1),
    readSamples: o => r({ samples: o.dataType === 'steps' ? window.__raw : [] }), queryWorkouts: () => r({ workouts: [] }),
    queryAggregated: o => r({ samples: o.dataType === 'steps' ? (window.__pasos == null ? [] : [{ value: window.__pasos }]) : o.dataType === 'calories' ? [{ value: 250 }, { value: 250 }] : [] }),
  };
  const lis = () => Promise.resolve({ remove() {} });
  const plugins = { Health, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: lis, update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => plugins[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true }); // sin video de inicio
};

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pg = await b.newPage({ viewport: { width: 412, height: 915 } });
const errores = []; pg.on('pageerror', e => errores.push(e.message));
await pg.addInitScript(STUB);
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
ok(/Permitir pasos/.test(await sync()) && await pg.$('button[data-act="hcset"]'), 'sin permiso de pasos no aparece «Permitir pasos»');
await pg.evaluate(() => { window.__perm = ['steps', 'calories']; window.__pasos = 4706; });

// 3) ↻ trae los pasos (agregados de Health Connect)
ok(/4\.706|4,706/.test(await sync()), '↻ no mostró los 4.706 pasos');
await pg.evaluate(() => { window.__pasos = 5210; });
ok(/5\.210|5,210/.test(await sync()), '↻ no actualizó los pasos');

// 4) Agregación vacía (Samsung Health sin prioridad en Health Connect): suma los registros, Samsung Health primero
await pg.evaluate(() => { window.__pasos = null; window.__raw = [{ value: 3000, sourceId: 'com.sec.android.app.shealth' }, { value: 3000, sourceId: 'com.google.android.apps.fitness' }]; });
ok(/3\.000|3,000/.test(await sync()), 'con la agregación vacía no se usaron los registros de Samsung Health');

// 5) Si una sincronización falla, no se borra el último valor bueno
await pg.evaluate(() => { window.__raw = []; });
ok(/3\.000|3,000/.test(await sync()), 'una sincronización vacía borró los pasos de hoy');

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
await pg.$eval('[data-tab="perfil"]', e => e.click()); await pg.waitForTimeout(300);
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
console.log('✔ Pasos: ↻, aviso sin pasos o sin permiso, respaldo con registros y sin borrar el último valor; resumen = Hoy en calorías y contraseña con ojo.');
