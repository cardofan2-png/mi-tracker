// Prueba: dictado por voz 🎤 en iPhone/iPad (reconocedor de Apple que NO termina solo), Android y web de escritorio.
// Simula el complemento @capgo/capacitor-speech-recognition con su comportamiento real en iOS: con partialResults
// start() resuelve al arrancar, los textos llegan por 'partialResults' y la sesión solo termina con stop().
// Uso: node tests/voz.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };

const STUB = cfg => {
  const L = {}, emit = (n, d) => (L[n] || []).forEach(f => f(d));
  window.__sr = { starts: [], stops: 0, sid: 0, activo: false, cfg };
  const SR = {
    addListener: (n, f) => { (L[n] = L[n] || []).push(f); return Promise.resolve({ remove() { L[n] = L[n].filter(x => x !== f); } }); },
    checkPermissions: () => Promise.resolve({ speechRecognition: window.__sr.cfg.perm || 'granted' }),
    requestPermissions: () => Promise.resolve({ speechRecognition: window.__sr.cfg.perm || 'granted' }),
    getSupportedLanguages: () => Promise.resolve({ languages: window.__sr.cfg.langs || ['es-CO', 'es-MX', 'en-US', 'pt-BR'] }),
    start: o => { const s = window.__sr; s.starts.push(o);
      if (s.cfg.rechazo) return Promise.reject(new Error(s.cfg.rechazo));
      if (s.activo) return Promise.reject(new Error('Speech recognition is already running.'));
      s.activo = true; const id = ++s.sid; emit('listeningState', { state: 'startingListening', sessionId: id });
      setTimeout(() => { emit('listeningState', { state: 'started', sessionId: id });
        (s.cfg.dice || []).forEach((t, i) => setTimeout(() => s.activo && emit('partialResults', { matches: [t] }), 150 * (i + 1))); }, 30);
      return Promise.resolve(); },
    stop: () => { const s = window.__sr; s.stops++; if (!s.activo) return Promise.resolve(); s.activo = false; const id = s.sid;
      setTimeout(() => { const d = s.cfg.dice || []; if (d.length) emit('partialResults', { matches: [d[d.length - 1]] }); emit('listeningState', { state: 'stopped', sessionId: id }); }, 120);
      return Promise.resolve(); },
    forceStop: () => { window.__sr.activo = false; return Promise.resolve(); },
  };
  const lis = () => Promise.resolve({ remove() {} });
  const plugins = { SpeechRecognition: SR, App: { addListener: lis, getLaunchUrl: () => Promise.resolve({ url: '' }) }, MokiWidgets: { addListener: lis, update: () => Promise.resolve(), takeWater: () => Promise.resolve({ items: '[]' }) } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => cfg.plat || 'ios', registerPlugin: n => plugins[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
};
const WEB = () => { // Chrome/Safari de escritorio: webkitSpeechRecognition
  window.__w = { n: 0, stops: 0 };
  window.webkitSpeechRecognition = function () { const r = this; window.__w.n++; window.__w.last = r;
    r.start = () => setTimeout(() => r.onresult && r.onresult({ results: [[{ transcript: 'un café con leche' }]] }), 100);
    r.stop = () => { window.__w.stops++; setTimeout(() => r.onend && r.onend(), 50); }; };
  window.SpeechRecognition = window.webkitSpeechRecognition; // Chromium reciente ya trae la versión sin prefijo
  Object.defineProperty(navigator, 'webdriver', { get: () => true });
};

const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errores = [];
const abrir = async (init, arg, vp) => {
  const pg = await b.newPage({ viewport: vp || { width: 820, height: 1180 } }); // iPad
  pg.on('pageerror', e => errores.push(e.message));
  await pg.addInitScript(() => { window.__vozT = { sil: 400, espera: 900, max: 3000 }; });
  await pg.addInitScript(init, arg); await pg.goto(APP); await pg.waitForTimeout(400);
  await pg.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<input id="tv" placeholder="Escribe"><p id="tm"></p><button id="tb" class="mic" data-mic="tv" data-go="" data-msg="tm">🎤</button>'); });
  return pg;
};
const toca = pg => pg.evaluate(() => document.getElementById('tb').click()); // mismo camino que el dedo: el clic general llama a voz()
const est = pg => pg.evaluate(() => ({ v: document.getElementById('tv').value, m: document.getElementById('tm').textContent, on: document.getElementById('tb').classList.contains('on'), oyendo: document.getElementById('tb').classList.contains('on') || document.getElementById('tv').placeholder === 'Escuchando… habla ahora', sr: window.__sr && { starts: window.__sr.starts, stops: window.__sr.stops } }));

// 1) iPad: Apple no termina solo → tras el silencio la app llama stop(), escribe lo dicho y apaga el 🎤
{ const pg = await abrir(STUB, { dice: ['dos', 'dos huevos', 'dos huevos con arepa'] });
  await toca(pg); await pg.waitForTimeout(250);
  let e = await est(pg); ok(e.on && e.oyendo, 'iPad: el 🎤 no quedó encendido al escuchar');
  ok(e.sr.starts[0] && e.sr.starts[0].partialResults === true && e.sr.starts[0].popup === false, 'iOS: start sin partialResults (Apple no entrega el texto hasta stop)');
  await pg.waitForTimeout(1500); e = await est(pg);
  ok(e.v === 'dos huevos con arepa', 'iPad: no se escribió lo dicho tras el silencio (quedó «' + e.v + '»)');
  ok(!e.on && !e.oyendo && e.sr.stops >= 1, 'iPad: el micrófono se quedó escuchando para siempre');
  // 2) 🎤 otra vez mientras escucha = terminar y CONSERVAR lo dicho
  await pg.evaluate(() => { window.__sr.cfg.dice = ['dos huevos', 'dos huevos con arepa', 'dos huevos con arepa', 'dos huevos con arepa']; document.getElementById('tv').value = ''; });
  await toca(pg); await pg.waitForTimeout(500); await toca(pg); await pg.waitForTimeout(500); e = await est(pg);
  ok(e.v === 'dos huevos con arepa' && !e.oyendo && !e.on, 'iPad: tocar 🎤 para parar descartó lo dicho o no apagó el micrófono');
  // 3) Nadie habla → se detiene solo y avisa
  await pg.evaluate(() => { window.__sr.cfg.dice = []; document.getElementById('tv').value = ''; });
  await toca(pg); await pg.waitForTimeout(1800); e = await est(pg);
  ok(!e.oyendo && /No te escuché/.test(e.m), 'iPad: sin voz no se detuvo solo ni avisó');
  await pg.close(); }

// 4) iPad sin es-CO: idioma de respaldo del mismo idioma
{ const pg = await abrir(STUB, { dice: ['hola'], langs: ['en-US', 'es-ES', 'es-MX'] });
  await toca(pg); await pg.waitForTimeout(1200); const e = await est(pg);
  ok(e.sr.starts[0] && e.sr.starts[0].language === 'es-MX', 'iPad sin es-CO: no usó un español de respaldo (usó ' + (e.sr.starts[0] || {}).language + ')');
  await pg.close(); }

// 5) Permisos negados (micrófono o reconocimiento) → mensaje claro de Ajustes, sin quedarse escuchando
{ const pg = await abrir(STUB, { perm: 'denied' });
  await toca(pg); await pg.waitForTimeout(300); const e = await est(pg);
  ok(!e.oyendo && /Micrófono y Reconocimiento de voz/.test(e.m) && !e.sr.starts.length, 'iOS: sin permiso no se explicó qué activar en Ajustes');
  await pg.close(); }

// 6) iPad sin Siri/Dictado: el reconocedor de Apple no está disponible
{ const pg = await abrir(STUB, { rechazo: 'Speech recognizer is currently unavailable.' });
  await toca(pg); await pg.waitForTimeout(300); const e = await est(pg);
  ok(!e.oyendo && !e.on && /Dictado/.test(e.m), 'iPad sin dictado: no se explicó cómo activarlo');
  await pg.close(); }

// 7) Android (teléfono y tableta): mismo flujo; tableta sin servicio de Google → aviso
{ const pg = await abrir(STUB, { plat: 'android', dice: ['un vaso de agua'] }, { width: 412, height: 915 });
  await toca(pg); await pg.waitForTimeout(1500); let e = await est(pg);
  ok(e.v === 'un vaso de agua' && !e.oyendo && e.sr.starts[0].language === 'es-CO', 'Android: el dictado no escribió lo dicho');
  await pg.evaluate(() => { window.__sr.cfg.rechazo = 'Speech recognition service is not available.'; });
  await toca(pg); await pg.waitForTimeout(300); e = await est(pg);
  ok(!e.oyendo && /no tiene servicio de dictado/.test(e.m), 'Android sin servicio de reconocimiento: no se avisó');
  await pg.close(); }

// 8) Web de escritorio: webkitSpeechRecognition, 🎤 para parar y tiempo límite
{ const pg = await abrir(WEB, null, { width: 1280, height: 800 });
  await toca(pg); await pg.waitForTimeout(300); await toca(pg); await pg.waitForTimeout(200); const e = await est(pg);
  const w = await pg.evaluate(() => window.__w);
  ok(e.v === 'un café con leche' && !e.oyendo && w.stops === 1, 'Web: 🎤 no detuvo el dictado o se perdió el texto');
  await pg.evaluate(() => { document.getElementById('tv').value = ''; }); await toca(pg); await pg.waitForTimeout(3400);
  ok(!(await est(pg)).oyendo, 'Web: el dictado no tiene tiempo límite');
  await pg.close(); }

ok(!errores.length, 'errores en la página: ' + errores.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ ' + fallas.join('\n✘ ')); process.exit(1); }
console.log('✔ Voz: iPhone/iPad termina solo tras el silencio, 🎤 detiene sin perder lo dicho, idioma de respaldo, permisos y dictado no disponible con aviso; Android y web de escritorio.');
