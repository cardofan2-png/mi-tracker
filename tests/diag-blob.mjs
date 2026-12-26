// TEMPORAL: ¿la imagen blob: falla por el navegador o por interceptar la red en la prueba?
import { chromium } from 'playwright'; import http from 'http';
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<p>x'); }).listen(8123);
const b = await chromium.launch(); let r = [];
for (const ruta of [0, 1]) { const p = await b.newPage(); if (ruta) await p.route('**/*', x => x.fulfill({ contentType: 'text/html', body: '<p>x' })); await p.goto('http://localhost:8123/');
  r.push((ruta ? 'interceptada' : 'servidor real') + ': ' + await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 4; c.getContext('2d').fillRect(0, 0, 4, 4); const d = c.toDataURL('image/png'), bl = await new Promise(r => c.toBlob(r)); const z = s => new Promise(r => { const i = new Image(); i.onload = () => r('ok ' + i.naturalWidth); i.onerror = () => r('FALLA'); i.src = s; }); return 'blob ' + await z(URL.createObjectURL(bl)) + ', data ' + await z(d); })); }
console.log(r.join('\n')); await b.close(); srv.close(); process.exit(1); // sale con error para que el flujo muestre el texto
