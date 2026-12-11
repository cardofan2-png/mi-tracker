// Prueba: el escáner de códigos de barras funciona en iPhone/iPad (sin módulo de Google) y en Android.
// Uso: node tests/barras.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };

const STUB = ([plat, modulo, err]) => {
  window.__scan = 0;
  const lis = () => Promise.resolve({ remove() {} });
  const BS = {
    // como el plugin real en iOS: estos métodos se rechazan («not available on this platform»)
    isGoogleBarcodeScannerModuleAvailable: () => plat === 'ios' ? Promise.reject(new Error('This method is not available on this platform.')) : Promise.resolve({ available: modulo }),
    installGoogleBarcodeScannerModule: () => plat === 'ios' ? Promise.reject(new Error('unimplemented')) : Promise.resolve(),
    scan: () => { window.__scan++; return err ? Promise.reject(new Error(err)) : Promise.resolve({ barcodes: [{ rawValue: '7702004003508', format: 'EAN_13' }] }); },
    addListener: lis,
  };
  const P = { BarcodeScanner: BS, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: lis, update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, registerPlugin: n => P[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
  localStorage.setItem('mt-state', JSON.stringify({ _t: Date.now(), onb: true, lang: 'es', units: 'met', name: 'Mar', prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72.5 }], tr: { stage: 'none' } }));
};

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const [plat, modulo, err, espera, nombre] of [
  ['ios', true, null, /Galletas de prueba/, 'iPhone/iPad escanea'],
  ['android', true, null, /Galletas de prueba/, 'Android con módulo escanea'],
  ['android', false, null, /descargando el lector/, 'Android sin módulo avisa y deja escribir'],
  ['ios', true, 'User denied access to camera', /permiso de la cámara/, 'iPhone sin permiso de cámara lo explica'],
]) {
  const pg = await b.newPage({ viewport: { width: 393, height: 852 } });
  const errores = []; pg.on('pageerror', e => errores.push(e.message));
  await pg.route('**/world.openfoodfacts.org/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ product: { product_name: 'Galletas de prueba', serving_size: '30 g', nutriments: { 'energy-kcal_serving': 140, proteins_serving: 2, carbohydrates_serving: 20, fat_serving: 6 } } }) }));
  await pg.addInitScript(STUB, [plat, modulo, err]);
  await pg.goto(APP); await pg.waitForTimeout(800);
  await pg.$eval('[data-m="meal"]', e => e.click()); await pg.waitForTimeout(300);
  await pg.$eval('[data-act="bc"]', e => e.click()); await pg.waitForTimeout(1200);
  const tx = await pg.evaluate(() => document.body.innerText);
  ok(espera.test(tx), nombre + ': no pasó lo esperado');
  if (modulo && !err) ok(await pg.evaluate(() => window.__scan) === 1, nombre + ': no se abrió el lector');
  ok(!errores.length, nombre + ': errores ' + errores.join(' | '));
  await pg.close();
}
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Código de barras: escanea en iPhone/iPad y Android, avisa sin módulo o sin permiso de cámara.');
