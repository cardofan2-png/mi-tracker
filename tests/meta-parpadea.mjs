// Prueba: «Meta ✓» parpadea solo cuando la meta se acaba de cumplir (una vez por día y tarjeta), no en cada apertura.
// Uso: node tests/meta-parpadea.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const APP = 'http://localhost/'; // no file://: ahí Chromium a veces pierde localStorage al recargar
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => {
  window.__vib = 0; navigator.vibrate = () => { window.__vib++; return true; };
  if (localStorage.getItem('ini')) return; localStorage.setItem('ini', 1);
  const d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), onb: true, lang: 'es', units: 'met', name: 'Ana', prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72.5 }], tr: { stage: 'none' }, water: { [t]: 9000 } }));
  localStorage.setItem('mt-metav-2000-01-01', '{"#2f80ed":1}');
});
const p = await ctx.newPage(); await p.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' })); const errs = []; p.on('pageerror', e => errs.push(e.message));
const nuevas = () => p.$$eval('#h-res .mok.tnew', l => l.map(x => x.closest('.hf').querySelector('span').textContent));
await p.goto(APP); await p.waitForSelector('#h-res .mok', { timeout: 15000 });
const n1 = await nuevas();
ok(n1.includes('Agua'), 'Al cumplir la meta de agua, la insignia no parpadea (' + n1 + ')');
ok(!n1.includes('Proteína'), 'Parpadea una meta que no se ha cumplido');
ok(await p.evaluate(() => window.__vib) >= 1, 'No vibra al cumplirse la meta');
const anim = await p.$eval('#h-res .mok.tnew', el => getComputedStyle(el).animationName);
ok(anim === 'metaya', 'La insignia no tiene la animación de parpadeo (' + anim + ')');
ok(await p.evaluate(() => !localStorage.getItem('mt-metav-2000-01-01')), 'No se borran los avisos de días anteriores');
await p.waitForTimeout(3200); await p.reload(); await p.waitForSelector('#h-res .mok', { timeout: 15000 });
const n2 = await nuevas();
ok(await p.evaluate(() => window.__vib) === 0, 'Vuelve a vibrar al reabrir el mismo día');
ok(!n2.includes('Agua'), 'La insignia vuelve a parpadear al abrir otra vez la app el mismo día');
ok(await p.$('#h-res .mok') !== null, '«Meta ✓» desapareció tras el parpadeo');
ok(!errs.length, 'Errores en la página: ' + errs.join(' | '));
await b.close();
if (fallas.length) { console.error('FALLAS:\n- ' + fallas.join('\n- ')); process.exit(1); }
console.log('meta-parpadea: OK (parpadea al cumplir, una vez por día, sin errores)');
