// Proporción en todos los tamaños: ninguna imagen se estira, se sale, se corta ni tapa un texto, y nada obliga a mover la pantalla de lado.
// Uso: node tests/proporcion.mjs   (SOLO=«parte del nombre» prueba un equipo; FOTOS=carpeta guarda capturas)
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs'; import http from 'node:http';
const W = new URL('../www/', import.meta.url), OUT = process.env.FOTOS;
const HTML = readFileSync(new URL('index.html', W), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const HOY = '2026-12-20', D = n => new Date(Date.parse(HOY + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), J = JSON.stringify, fallas = [];
const EQ = [['iPhone SE 1', 320, 568], ['Fold cerrado', 344, 882], ['Galaxy S', 360, 780], ['iPhone SE 3', 375, 667], ['iPhone 17', 402, 874], ['Pixel', 412, 915], ['iPhone Pro Max', 440, 956],
  ['teléfono de lado', 874, 402], ['Flip mitad', 412, 460], ['Fold abierto', 673, 841], ['iPad mini', 744, 1133], ['Galaxy Tab', 800, 1280], ['iPad Air', 820, 1180], ['iPad mitad', 507, 1180], ['iPad Pro de lado', 1366, 1024], ['portátil', 1280, 800], ['monitor', 1920, 1080]]
  .filter(e => !process.env.SOLO || e[0].includes(process.env.SOLO));
const estado = i => { const m = []; for (let n = -9; n <= 0; n++) for (const [t, x, k] of [['08:10', 'Huevos con arepa', 420], ['12:40', 'Pollo con arroz', 640]]) if (n || t < '09') m.push({ d: D(n), t, n: x, k, p: 25, c: 40, g: 12 });
  return { _t: Date.parse(HOY), onb: true, legal: true, tourOk: 1, iaOk2: 1, lang: ['es', 'en', 'pt'][i % 3], theme: i % 2 ? 'dark' : 'light', units: 'met', name: 'M', prof: { h: 175, age: 48, sex: i % 2 ? 'F' : 'M', act: 1.375, goal: 'lose', rate: .5, target: 75 }, weights: [[-40, 86], [-20, 85], [0, 84.3]].map(x => ({ d: D(x[0]), kg: x[1] })), tr: { stage: 'none' }, meals: m, water: { [HOY]: 750 }, ses: [{ _id: 'x', d: D(-1), t: '18:00', a: 'caminar', m: 32, k: 98, x: 3.8 }] }; };
// lo que se ve del dibujo, sin su margen transparente: [izquierda, arriba, derecha, abajo] de 0 a 1
const MIDE = () => { const AL = window.__al = window.__al || {}, caja = i => AL[i.src] = AL[i.src] || (() => { const c = document.createElement('canvas'), k = c.width = c.height = 100, g = c.getContext('2d'); g.drawImage(i, 0, 0, k, k); const d = g.getImageData(0, 0, k, k).data, B = [k, k, 0, 0]; for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) if (d[(y * k + x) * 4 + 3] > 40) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x + 1); B[3] = Math.max(B[3], y + 1); } return B.map(v => v / k); })();
  const out = [], ve = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 2 && r.height > 2 && c.visibility !== 'hidden' && +c.opacity > .05 ? r : null; };
  const hoja = document.querySelector('.sheet'), raiz = hoja || document.body, W = document.documentElement.clientWidth, fijo = e => { for (; e && e !== raiz; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return true; return false; };
  if (document.documentElement.scrollWidth > W + 1) out.push('la pantalla se mueve de lado ' + (document.documentElement.scrollWidth - W) + ' px');
  const T = [], w = document.createTreeWalker(raiz, 4); for (let n; (n = w.nextNode());) { if (!n.data.trim() || !ve(n.parentElement) || fijo(n.parentElement)) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 3) T.push([r, n]); }
  for (const i of raiz.querySelectorAll('img')) { const r = ve(i), n = (i.getAttribute('src') || '').slice(0, 28) + ' .' + i.className; if (!r) continue; if (!i.naturalWidth) { if (i.complete) out.push('imagen rota ' + n); continue; }
    const c = getComputedStyle(i), a = i.offsetWidth / i.offsetHeight, b = i.naturalWidth / i.naturalHeight; if (c.objectFit === 'fill' && Math.abs(a / b - 1) > .02) out.push('imagen estirada ' + n + ' ' + a.toFixed(2) + ' en vez de ' + b.toFixed(2));
    if (fijo(i)) continue;
    // rectángulo del dibujo visible
    const cov = c.objectFit === 'cover', k = c.objectFit === 'contain' ? Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight) : 0, aw = k ? i.naturalWidth * k : r.width, ah = k ? i.naturalHeight * k : r.height, X = r.left + (r.width - aw) / 2, Y = r.top + (r.height - ah) / 2, A = cov ? [0, 0, 1, 1] : caja(i), v = { left: X + aw * A[0], top: Y + ah * A[1], right: X + aw * A[2], bottom: Y + ah * A[3] };
    let x = 0, cor = 0; for (let p = i.parentElement; p && p !== raiz.parentElement; p = p.parentElement) { const q = getComputedStyle(p); if (/auto|scroll/.test(q.overflowX)) { x = 1; break; } if (q.overflow === 'hidden' && !cov && !/50%/.test(q.borderRadius)) { const s = p.getBoundingClientRect(); cor = Math.max(cor, s.left - v.left, v.right - s.right, v.bottom - s.bottom, s.top - v.top); } }
    if (!x && (v.left < -1 || v.right > W + 1)) out.push('imagen fuera de la pantalla ' + n); if (cor > 2 && !x) out.push('imagen cortada ' + Math.round(cor) + ' px ' + n);
    if (!cov) for (const [t, m] of T) { const h = Math.min(t.right, v.right) - Math.max(t.left, v.left), z = Math.min(t.bottom, v.bottom) - Math.max(t.top, v.top); if (h > 4 && z > 4) { out.push('imagen encima de «' + m.data.trim().slice(0, 24) + '» ' + Math.round(h) + '×' + Math.round(z) + ' ' + n); break; } } }
  return [...new Set(out)]; };
/* servidor de verdad y no page.route: al interceptar la red, el WebKit de Playwright no carga imágenes blob: (en Safari sí). El proxy muerto corta lo de afuera */
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; try { const c = u === '/' ? HTML : readFileSync(new URL('.' + u, W)); r.writeHead(200, { 'content-type': u === '/' ? 'text/html; charset=utf-8' : /json$/.test(u) ? 'application/json' : 'image/webp' }); r.end(c); } catch { r.writeHead(404); r.end(); } });
await new Promise(k => srv.listen(0, k)); const URLA = `http://localhost:${srv.address().port}/`, proxy = { server: 'http://127.0.0.1:9', bypass: 'localhost' };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); if (OUT) mkdirSync(OUT, { recursive: true }); let n = 0;
async function equipo([nom, w, h], i) {
  const c = await b.newContext({ proxy, viewport: { width: w, height: h }, timezoneId: 'America/Bogota', locale: 'es-CO', reducedMotion: 'reduce', deviceScaleFactor: OUT && w < 700 ? 2 : 1 }), p = await c.newPage(); p.on('pageerror', e => fallas.push(`[${nom}] error: ${e.message}`));
  await p.clock.setFixedTime(new Date(HOY + 'T09:00:00-05:00')); await p.addInitScript(s => localStorage.setItem('mt-state', s), J(estado(i))); await p.goto(URLA); await p.waitForFunction(() => window.__ev); await p.waitForTimeout(500);
  const ev = c => p.evaluate(c => window.__ev(c), c), mira = async q => { await p.waitForTimeout(process.env.FOTOS ? 1500 : 220); await p.evaluate(() => Promise.all([...document.images].map(i => (i.loading = 'eager', i)).filter(i => !i.complete).map(i => i.decode().catch(() => 0)))); n++;
    for (const f of await p.evaluate(MIDE)) fallas.push(`[${nom} ${w}×${h}] ${q}: ${f}`); if (OUT) await p.screenshot({ path: `${OUT}/${nom.replace(/\W+/g, '-')}-${q}.png`, fullPage: q === 'inicio' && w < 700 }); };
  for (const t of ['inicio', 'tratamiento', 'ayuno', 'ia', 'progreso', 'perfil', 'menu']) { await ev(`(modal=null,goTab(${J(t)}),render(),0)`); await mira(t); }
  await ev(`(modal=null,goTab('inicio'),render(),0)`); for (const q of ['his', 'cale', 'hoy', 'elige', 'cfg:caminar', 'cfg:trotar', 'cfg:cinta', 'cfg:bici', 'cfg:fuerza', 'go', 'mano', 'def']) { await ev(`nvClic(${J(q.split(':'))})`); await mira(q.replace(':', '-')); }
  await ev(`(CUR=null,modal='meal',render(),0)`); await mira('comida'); await ev(`(modal='squat',render(),0)`); await mira('sentadillas'); await c.close();
}
const cola = EQ.map((e, i) => [e, i]); await Promise.all([0, 1, 2, 3].map(async () => { for (let x; (x = cola.shift());) await equipo(...x).catch(e => fallas.push(`[${x[0][0]}] ${e.message.split('\n')[0]}`)); }));
await b.close(); console.log(fallas.map(x => '✘ ' + x).join('\n') || `proporcion: ${EQ.length} equipos, ${n} pantallas, todo bien`); process.exit(fallas.length ? 1 : 0);
