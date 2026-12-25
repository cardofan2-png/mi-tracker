// Prueba: la foto de comida (cámara y galería nativas) llega a la IA igual en iPhone, iPad y Android.
// Simula el complemento @capacitor/camera 8 (takePhoto / chooseFromGallery) y el lector de códigos.
// Casos: webPath legible (Android), webPath ilegible o HEIC que el WebView no decodifica (galería de iPhone/iPad → miniatura),
// cancelar (sin mensaje), permiso negado (aviso + botón dentro del toque), foto de progreso y código de barras en iOS.
// Uso: node tests/fotos-camara.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const MS_AI = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').match(/var MS_AI='([^']+)'/)[1];
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const SVG_FO = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><foreignObject width="40" height="40"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject></svg>');

const STUB = ([plat, png]) => {
  window.__cam = null; window.__gal = null; window.__clicks = 0; window.__scan = 0;
  window.DataTransfer = function () { throw new Error('DataTransfer no debe usarse'); }; // WKWebView antiguo / camino frágil
  const host = plat === 'ios' ? 'capacitor://localhost' : 'http://localhost';
  const res = k => { const v = window[k]; return v && v.err ? Promise.reject(v.err) : Promise.resolve(v); };
  const Camera = {
    takePhoto: () => res('__cam'),
    chooseFromGallery: () => res('__gal').then(m => ({ results: m ? [m] : [] })),
  };
  const BarcodeScanner = {
    isGoogleBarcodeScannerModuleAvailable: () => plat === 'ios' ? Promise.reject({ code: 'UNIMPLEMENTED', message: 'not implemented on iOS' }) : Promise.resolve({ available: true }),
    installGoogleBarcodeScannerModule: () => Promise.resolve(),
    scan: () => { window.__scan++; return Promise.resolve({ barcodes: [{ rawValue: '7702001000000' }] }); },
  };
  const lis = () => Promise.resolve({ remove() {} });
  const plugins = { Camera, BarcodeScanner, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: lis, update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: n => plugins[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  window.__host = host; window.__png = png;
  const oc = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === 'file') { window.__clicks++; return; } return oc.call(this); };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
};

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errores = [];

async function pagina(plat) {
  const pg = await b.newPage({ viewport: plat === 'ios' ? { width: 820, height: 1180 } : { width: 412, height: 915 } }); // iPad / Android
  pg.on('pageerror', e => errores.push(plat + ': ' + e.message));
  await pg.addInitScript(STUB, [plat, PNG]);
  // Archivos que sirve Capacitor: uno legible (JPEG/PNG), uno que no existe (ruta de Fotos fuera del sandbox) y un HEIC que no se decodifica.
  await pg.route('**/_capacitor_file_/**', r => {
    const u = r.request().url();
    if (u.includes('falta')) return r.fulfill({ status: 404, body: '' });
    if (u.includes('.HEIC')) return r.fulfill({ status: 200, contentType: 'application/octet-stream', body: Buffer.from('ftypheic-no-decodificable') });
    if (u.includes('fo.svg')) return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG_FO }); // se abre, pero toDataURL lanza (lienzo «tainted»)
    return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(PNG, 'base64') });
  });
  pg.__envios = [];
  await pg.route('**/identitytoolkit.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ localId: 'anon1', idToken: 't1', refreshToken: 'r1', expiresIn: '3600' }) }));
  await pg.route('**/securetoken.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ user_id: 'anon1', id_token: 't2', refresh_token: 'r2', expires_in: '3600' }) }));
  await pg.route(u => u.href.startsWith(MS_AI), r => {
    const cupo = { premium: !!pg.__prem, usados: 0, max: 50, fotos: { usados: 0, max: 50 } };
    if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ cupo, disponible: true }) });
    const j = JSON.parse(r.request().postData() || '{}'), img = ((j.messages || [])[0]?.content || []).find?.(x => x.type === 'image');
    pg.__envios.push(img ? img.source.data : null);
    if (j.stream) return r.fulfill({ contentType: 'application/x-ndjson', body: '{"plato":"Arepa con queso"}\n{"n":"Arepa con queso","g":100,"kcal":321,"p":12,"c":35,"f":11,"fi":2,"conf":0.9,"box":[0.1,0.1,0.6,0.6]}\n{"fin":true}\n' }); // escáner en vivo
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: '{"nombre":"Arepa con queso (1 unidad)","kcal":321,"proteina_g":12,"carbohidratos_g":35,"grasas_g":11,"fibra_g":2,"azucar_g":1,"sodio_mg":400}' }], stop_reason: 'end_turn', cupo }) });
  });
  await pg.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ product: { product_name: 'Galletas', nutriments: { 'energy-kcal_100g': 480, proteins_100g: 6 } } }) }));
  await pg.goto(APP); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const S = JSON.parse(localStorage.getItem('mt-state') || '{}');
    Object.assign(S, { _t: Date.now(), onb: true, iaOk2: true, lang: 'es', units: 'met', name: 'Mar', prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72.5 }] });
    S.tr = S.tr || { stage: 'none' }; localStorage.setItem('mt-state', JSON.stringify(S)); });
  await pg.reload(); await pg.waitForTimeout(1200);
  return pg;
}

// Abre «Agregar comida», toca el botón y espera el resultado de la IA (o el mensaje)
const abrirComida = async pg => { await pg.evaluate(() => { const x = document.querySelector('[data-act="pendno"]') || document.querySelector('.mx[data-close]'); if (x) x.click(); }); await pg.waitForTimeout(150);
  await pg.evaluate(() => { const t = document.querySelector('[data-tab="inicio"]'); if (t) t.click(); }); await pg.waitForTimeout(150);
  await pg.$eval('[data-m="meal"]:not([data-cam]):not([data-voz])', e => e.click()); await pg.waitForTimeout(250); };
async function foto(pg, act, set) {
  await abrirComida(pg); pg.__envios.length = 0;
  await pg.evaluate(s => Object.assign(window, s), set);
  await pg.$eval(`button[data-act="${act}"]`, e => e.click());
  await pg.waitForTimeout(1200);
  return { envios: pg.__envios.slice(), txt: await pg.evaluate(() => document.body.innerText), clicks: await pg.evaluate(() => window.__clicks) };
}
const listo = r => /Arepa con queso/.test(r.txt) && /321/.test(r.txt);
const esJpeg = b64 => !!b64 && Buffer.from(b64, 'base64').slice(0, 3).toString('hex') === 'ffd8ff';

for (const plat of ['android', 'ios']) {
  const pg = await pagina(plat), H = await pg.evaluate(() => window.__host);
  // 1) Cámara: webPath legible → la IA recibe un JPEG y sale la revisión con las calorías
  let r = await foto(pg, 'aicam', { __cam: { type: 0, uri: '/tmp/foto.jpg', webPath: H + '/_capacitor_file_/tmp/foto.jpg', thumbnail: PNG } });
  ok(r.envios.length === 1 && esJpeg(r.envios[0]), plat + ': la foto de la cámara no llegó a la IA como JPEG');
  ok(listo(r), plat + ': tras la foto de la cámara no aparece la revisión (321 kcal)');
  // 2) Galería con ruta ilegible (original en Fotos de iPhone/iPad): se usa la miniatura, sin pantalla muda
  r = await foto(pg, 'aigal', { __gal: { type: 0, uri: 'file:///var/mobile/Media/DCIM/falta.HEIC', webPath: H + '/_capacitor_file_/var/mobile/Media/DCIM/falta.HEIC', thumbnail: PNG } });
  ok(r.envios.length === 1 && esJpeg(r.envios[0]) && listo(r), plat + ': galería con ruta ilegible no cayó a la miniatura');
  // 3) HEIC que el WebView no decodifica (iOS < 17): miniatura
  r = await foto(pg, 'aigal', { __gal: { type: 0, uri: 'file:///x/IMG_1.HEIC', webPath: H + '/_capacitor_file_/x/IMG_1.HEIC', thumbnail: PNG } });
  ok(r.envios.length === 1 && esJpeg(r.envios[0]) && listo(r), plat + ': HEIC no decodificable no cayó a la miniatura');
  // 4) Cancelar: sin mensaje, sin IA y sin abrir el <input> fuera del toque
  const c0 = r.clicks;
  r = await foto(pg, 'aicam', { __cam: { err: { code: 'OS-PLUG-CAMR-0006', message: "Couldn't take photo because the process was canceled." } } });
  ok(!r.envios.length && r.clicks === c0 && !/No pude abrir/.test(r.txt), plat + ': cancelar la cámara mostró algo o abrió el selector');
  // 5) Permiso negado: aviso claro + botón; el botón abre el selector del sistema dentro del toque
  r = await foto(pg, 'aigal', { __gal: { err: { code: 'OS-PLUG-CAMR-0005', message: 'Couldn’t access your photo library.' } } });
  ok(/no tiene permiso para ver tus fotos/.test(r.txt) && r.clicks === c0, plat + ': permiso de fotos negado sin aviso o con click fuera del toque');
  const fb = await pg.$('button[data-act="fotoinp"]'); if (fb) await fb.evaluate(e => e.click());
  ok(fb && await pg.evaluate(() => window.__clicks) === c0 + 1, plat + ': «Elegir otra foto» no abrió el selector');
  // 6) Error cualquiera de la cámara: aviso, nunca silencio
  r = await foto(pg, 'aicam', { __cam: { err: { code: 'OS-PLUG-CAMR-0007', message: 'No camera available' } } });
  ok(/No pude abrir la cámara/.test(r.txt), plat + ': un error de la cámara quedó en silencio');
  // 7) El <input type=file> (web / respaldo) usa el mismo camino
  await abrirComida(pg); pg.__envios.length = 0;
  await pg.setInputFiles('#ai-gal', { name: 'comida.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
  await pg.waitForTimeout(1200);
  ok(pg.__envios.length === 1 && listo({ txt: await pg.evaluate(() => document.body.innerText) }), plat + ': el <input> de galería no llegó a la IA');
  // 7b) Escáner con una imagen que no se puede convertir (SVG con <foreignObject>): antes esperaba 90 s y decía «revisa tu conexión»; ahora avisa al instante y no gasta una foto en el servidor
  await abrirComida(pg); pg.__envios.length = 0;
  await pg.setInputFiles('#ai-gal', { name: 'fo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><foreignObject width="40" height="40"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject></svg>') });
  await pg.waitForFunction(() => /No pude abrir tus fotos/.test(document.body.innerText), null, { timeout: 4000 }).catch(() => {});
  ok(/No pude abrir tus fotos/.test(await pg.evaluate(() => document.body.innerText)) && !pg.__envios.length, plat + ': el escáner no avisó enseguida con un SVG que no se puede convertir');
  // 8) Foto de progreso desde la galería nativa
  const fotos = () => pg.evaluate(() => JSON.parse(localStorage.getItem('mt-photos') || '[]').length);
  const n0 = await fotos();
  await pg.evaluate(p => { window.__gal = { type: 0, webPath: window.__host + '/_capacitor_file_/falta.jpg', thumbnail: p }; }, PNG);
  await pg.evaluate(() => { const x = document.querySelector('[data-act="pendno"]') || document.querySelector('.mx[data-close]'); if (x) x.click(); }); await pg.waitForTimeout(150);
  await pg.evaluate(() => { const x = document.querySelector('.mx[data-close]'); if (x) x.click(); }); await pg.waitForTimeout(150);
  await pg.$eval('[data-tab="progreso"]', e => e.click()); await pg.waitForTimeout(300);
  const bt = await pg.$('button[data-act="addphoto"]');
  if (bt) { await bt.evaluate(e => e.click()); await pg.waitForTimeout(800); }
  ok(bt && await fotos() === n0 + 1, plat + ': la foto de progreso no se guardó');
  // 8b) Sin espacio en el equipo: avisa, no quita otra foto (la última de la lista no siempre es la nueva: aquí hay una de otra fecha) y al liberar espacio se guarda la siguiente
  const enPantalla = () => pg.evaluate(() => [...document.querySelectorAll('.ph img')].map(x => x.src.slice(-6)).join());
  const aviso = () => pg.evaluate(() => (document.getElementById('toast') || {}).innerText || '');
  const agrega = async () => { const n = (await enPantalla()).split(',').length; await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) t.remove(); }); await pg.$eval('button[data-act="addphoto"]', e => e.click());
    await pg.waitForFunction(n => document.getElementById('toast') || document.querySelectorAll('.ph img').length > n, n, { timeout: 8000 }).catch(() => {}); };
  await pg.evaluate(() => { const L = localStorage, f = JSON.parse(L.getItem('mt-photos')); f.push({ d: '2099-01-01', img: 'data:image/gif;base64,R0lGODlhAQABAAAAACwFUT' }); L.setItem('mt-photos', JSON.stringify(f)); });
  await pg.reload(); await pg.waitForTimeout(1000);
  await pg.evaluate(p => { window.__gal = { type: 0, webPath: window.__host + '/_capacitor_file_/falta.jpg', thumbnail: p }; }, PNG);
  await pg.$eval('[data-tab="progreso"]', e => e.click()); await pg.waitForTimeout(300);
  const antes = await enPantalla(), disco = await pg.evaluate(() => localStorage.getItem('mt-photos'));
  await pg.evaluate(() => { let x = 'x'.repeat(1 << 20), i = 0; while (x) { try { localStorage.setItem('lleno' + i++, x); } catch (e) { x = x.slice(0, x.length >> 1); } } });
  await agrega();
  ok(/No se pudo guardar en este equipo/.test(await aviso()), plat + ': sin espacio, la foto de progreso se perdió sin avisar');
  ok(antes.split(',').length === n0 + 2 && await enPantalla() === antes && await pg.evaluate(() => localStorage.getItem('mt-photos')) === disco, plat + ': sin espacio, cambió la lista de fotos: ' + antes + ' → ' + await enPantalla());
  await pg.evaluate(() => Object.keys(localStorage).filter(k => /^lleno/.test(k)).forEach(k => localStorage.removeItem(k)));
  await agrega();
  ok(await fotos() === n0 + 3 && (await enPantalla()).endsWith('CwFUT'), plat + ': tras liberar espacio se perdió una foto ya guardada: quedan ' + await fotos());
  // 8c) Archivo de progreso que no es una imagen legible (<input>): avisa
  await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) t.remove(); });
  await pg.setInputFiles('#ph-file', { name: 'rota.heic', mimeType: 'image/heic', buffer: Buffer.from('no es una imagen') }); await pg.waitForFunction(() => document.getElementById('toast'), null, { timeout: 8000 }).catch(() => {});
  ok(/No pude abrir tus fotos/.test(await aviso()) && await fotos() === n0 + 3, plat + ': una foto de progreso ilegible no avisó');
  // 8d) Imagen sin tamaño útil: un SVG de 0×0 antes se guardaba «data:,» (foto rota que desaparecía al reabrir, sin aviso): ahora avisa y no se guarda. Una muy ancha (5000×1) al achicarla quedaba de 0 px de alto, igual de rota: ahora se guarda válida
  const png = (w, h) => pg.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').fillRect(0, 0, w, h); return c.toDataURL('image/png').split(',')[1]; }, [w, h]).then(x => Buffer.from(x, 'base64'));
  const bien = () => pg.evaluate(() => JSON.parse(localStorage.getItem('mt-photos') || '[]').every(f => /^data:image\/[a-z]+;base64,./.test(f.img)));
  await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) t.remove(); });
  await pg.setInputFiles('#ph-file', { name: 'vacia.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"/>') }); await pg.waitForFunction(() => document.getElementById('toast'), null, { timeout: 8000 }).catch(() => {});
  ok(/No pude abrir tus fotos/.test(await aviso()) && await fotos() === n0 + 3 && await bien(), plat + ': una imagen de 0×0 se guardó como foto rota o no avisó');
  for (const [name, w, h, n] of [['ancha.png', 5000, 1, 4], ['alta.png', 1, 5000, 5], ['fina.png', 3000, 4, 6]]) {
    await pg.setInputFiles('#ph-file', { name, mimeType: 'image/png', buffer: await png(w, h) }); await pg.waitForFunction(n => JSON.parse(localStorage.getItem('mt-photos') || '[]').length >= n, n0 + n, { timeout: 8000 }).catch(() => {});
    ok(await fotos() === n0 + n && await bien(), plat + ': ' + name + ' (' + w + '×' + h + ') no se guardó como foto válida');
  }
  // 8e) Imagen que el navegador abre pero no deja convertir (SVG con <foreignObject>: toDataURL lanza SecurityError dentro de onload). Antes la promesa de shrink no terminaba nunca: la foto de progreso no avisaba nada. Ahora avisa y no guarda
  const FO = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><foreignObject width="40" height="40"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject></svg>');
  await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) t.remove(); });
  await pg.setInputFiles('#ph-file', { name: 'fo.svg', mimeType: 'image/svg+xml', buffer: FO }); await pg.waitForFunction(() => document.getElementById('toast'), null, { timeout: 8000 }).catch(() => {});
  ok(/No pude abrir tus fotos/.test(await aviso()) && await fotos() === n0 + 6 && await bien(), plat + ': un SVG con foreignObject dejó la foto de progreso sin aviso');
  // 9) Código de barras: en iOS no existe el chequeo del módulo de Google; debe escanear igual
  await abrirComida(pg);
  await pg.$eval('button[data-act="bc"]', e => e.click()); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => window.__scan) === 1, plat + ': el lector de códigos no se abrió');
  // 10) Galería nativa con una imagen que se abre pero no deja convertir (SVG con <foreignObject>): antes aJpeg no terminaba nunca y la foto quedaba muda; ahora cae a la miniatura y llega a la IA
  // Solo Android: en Chromium el fetch a capacitor://localhost (iOS) falla antes de llegar a aJpeg y pasaría sin probar nada
  if (plat === 'android') { r = await foto(pg, 'aigal', { __gal: { type: 0, uri: 'file:///x/fo.svg', webPath: H + '/_capacitor_file_/x/fo.svg', thumbnail: PNG } });
    ok(r.envios.length === 1 && esJpeg(r.envios[0]) && listo(r), plat + ': galería con un SVG que no se puede convertir no cayó a la miniatura'); }
  // 11) «Leer báscula» con esa misma imagen: antes imgB64 no terminaba y decía «Leyendo la captura…» para siempre; ahora avisa enseguida y no envía nada
  pg.__prem = true; await pg.reload(); await pg.waitForTimeout(1200); // «Leer báscula» solo se ofrece con Premium
  await pg.$eval('[data-tab="progreso"]', e => e.click()); await pg.waitForSelector('#sc-file', { state: 'attached', timeout: 5000 }).catch(() => {}); pg.__envios.length = 0;
  await pg.setInputFiles('#sc-file', { name: 'fo.svg', mimeType: 'image/svg+xml', buffer: SVG_FO });
  await pg.waitForFunction(() => /No pude abrir tus fotos/.test((document.getElementById('sc-msg') || {}).textContent || ''), null, { timeout: 4000 }).catch(() => {});
  ok(/No pude abrir tus fotos/.test(await pg.$eval('#sc-msg', e => e.textContent)) && !pg.__envios.length, plat + ': «Leer báscula» con un SVG que no se puede convertir se quedó esperando o dijo «más nítida» (no es la causa): ' + await pg.$eval('#sc-msg', e => e.textContent));
  await pg.close();
}

ok(!errores.length, 'errores en la página: ' + errores.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Fotos: cámara y galería nativas llegan a la IA como JPEG en Android e iOS/iPad (ruta ilegible y HEIC → miniatura), cancelar en silencio, permiso negado con aviso y botón, <input> de respaldo, foto de progreso (también sin espacio) y lector de códigos en iOS.');
