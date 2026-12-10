// Seguridad y síntomas de MokiFit: datos maliciosos guardados no ejecutan código y registrar un síntoma muestra sus consejos.
// Uso: node tests/seguridad-app.mjs
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const st0 = JSON.parse(readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8'));
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const pg = await b.newPage({ viewport: { width: 412, height: 915 } });
const err = []; pg.on('pageerror', e => err.push(e.message));
const X = '"><img src=x onerror="window.__pwn=1">';
const st = { ...st0, iaOk2: Date.now(), _t: Date.now() * 2, inv: { ...(st0.inv || {}), on: true, n: X, exp: X }, sleepGoal: { bed: X, wake: X },
  meals: [{ d: new Date().toISOString().slice(0, 10), t: X, n: 'Arepa', k: X, p: X, c: 1, f: 1 }], sym: [{ d: new Date().toISOString().slice(0, 10), t: X, s: ['Náuseas'], i: X, note: '' }], bowel: [{ d: new Date().toISOString().slice(0, 10), t: '08:00', b: 'x' }] };
await pg.goto(APP);
await pg.evaluate(([s, X]) => { localStorage.setItem('mt-state', s); localStorage.setItem('mt-photos', JSON.stringify([{ d: '2026-12-01', img: 'x" onerror="window.__pwn=1' }])); }, [JSON.stringify(st), X]);
await pg.reload(); await pg.waitForTimeout(700);
const abrir = async m => { await pg.evaluate(m => { const x = document.createElement('button'); x.dataset.m = m; document.body.appendChild(x); x.click(); }, m); await pg.waitForTimeout(300); };
for (const m of ['inv', 'sleepgoal', 'sleep', 'meals']) { await abrir(m); await pg.keyboard.press('Escape'); }
for (const t of ['inicio', 'tratamiento', 'progreso', 'perfil']) { await pg.evaluate(t => { const x = document.querySelector('[data-tab=' + t + ']'); x && x.click(); }, t); await pg.waitForTimeout(250); }
ok(!(await pg.evaluate(() => window.__pwn)), 'datos guardados con HTML ejecutaron código');
await abrir('inv'); ok(await pg.evaluate(() => /^\d+$/.test((document.getElementById('f-n') || {}).value || '')), 'el inventario no se sanea al cargar'); await pg.keyboard.press('Escape');
// Síntomas: elegir Náuseas y guardar → ventana de consejos, sin errores
await abrir('sym');
await pg.click('[data-sym="Náuseas"]'); await pg.click('[data-act="sym"]'); await pg.waitForTimeout(400);
ok(await pg.evaluate(() => /porciones pequeñas/i.test(document.body.innerText)), 'registrar Náuseas no mostró los consejos');
ok(!err.length, 'errores en la página: ' + err.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ Seguridad de la app:\n  ' + fallas.join('\n  ')); process.exit(1); }
console.log('✔ Seguridad de la app: HTML guardado no se ejecuta, el estado se sanea y registrar síntomas muestra sus consejos.');
