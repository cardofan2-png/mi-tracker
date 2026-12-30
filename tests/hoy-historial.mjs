// Nuevo Hoy: días anteriores, historial, Muévete hoy, déficit, ritmo real, peso dudoso, revisión de 14 días y porciones del menú.
// Uso: node tests/hoy-historial.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs'; import http from 'node:http';
const W = new URL('../www/', import.meta.url);
const HTML = readFileSync(new URL('index.html', W), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
/* servidor de verdad y no page.route: al interceptar la red, el WebKit de Playwright no carga imágenes blob: (en Safari sí). El proxy muerto corta lo de afuera */
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; try { const c = u === '/' ? HTML : readFileSync(new URL('.' + u, W)); r.writeHead(200, { 'content-type': u === '/' ? 'text/html; charset=utf-8' : /json$/.test(u) ? 'application/json' : 'image/webp' }); r.end(c); } catch { r.writeHead(404); r.end(); } });
await new Promise(k => srv.listen(0, k)); const URLA = `http://localhost:${srv.address().port}/`, proxy = { server: 'http://127.0.0.1:9', bypass: 'localhost' };
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); }, J = JSON.stringify;
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const HOY = '2026-12-20', D = n => new Date(Date.parse(HOY + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const come = (n, k, p = 100) => ({ d: D(n), t: '12:40', n: 'Plato ' + n, k, p, c: 10, g: 5 });
const BASE = { _t: Date.parse(HOY), onb: true, lang: 'es', units: 'met', name: 'M', legal: true, theme: 'light', catLvl: 9, prof: { h: 175, age: 48, sex: 'M', act: 1.375, goal: 'lose', rate: .5, target: 75 }, weights: [{ d: D(-40), kg: 84 }], tr: { stage: 'none' }, meals: [], water: {} };
async function abre(st = {}) {
  const c = await b.newContext({ proxy, viewport: { width: 390, height: 844 }, timezoneId: 'America/Bogota', locale: 'es-CO', reducedMotion: 'reduce' }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.clock.install({ time: new Date(HOY + 'T17:00:00-05:00') });
  await p.addInitScript(s => { if (!localStorage.getItem('mt-state')) localStorage.setItem('mt-state', s); }, J({ ...BASE, ...st }));
  await p.goto(URLA); await p.waitForFunction(() => window.__ev); await p.clock.runFor(1000); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c), txt = (p, s) => p.evaluate(s => (document.querySelector(s) || {}).textContent || '', s), clic = (p, s) => p.evaluate(s => document.querySelector(s).click(), s);
const nv = (p, x) => ev(p, `nvClic(${J(x.split(':'))})`);

/* 1) Días anteriores: comida, agua y actividad quedan en el día que se está mirando */
let p = await abre({ meals: [come(-1, 1700), come(-3, 500), come(-4, 2600), come(-5, 1400)] });
ok(J(await ev(p, `[-1,-2,-3,-4,-5,0].map(function(n){return diaE(addDays(today(),n));})`)) === J(['m', 'n', 'i', 'a', 'q', 'n']), '1 estados de los días: ' + J(await ev(p, `[-1,-2,-3,-4,-5,0].map(function(n){return diaE(addDays(today(),n));})`)));
ok(await p.$$eval('.tiles .tile[data-m=meals]', l => l.length) === 2 && !(await p.$('.hds,#h-com,#h-res')), '1 Hoy debe tener las tarjetas y no el resumen con barras'); await nv(p, 'his'); ok(/Hoy/.test(await txt(p, '.hh h1')) && !!(await p.$('#h-res .hf')), '1 Historial no abre el resumen de hoy');
ok((await p.$$('.hd')).length === 7, '1 la tira no tiene 7 días');
await clic(p, `.hd[data-nv="dia:${D(-2)}"]`); ok(/Sin comidas registradas/.test(await txt(p, '#h-res')), '1 no abre el día anterior');
await clic(p, '#h-com [data-m=meal]'); ok(await p.inputValue('#c-d') === D(-2), '1 la ventana de comida no trae el día que se mira');
await clic(p, '[data-nv="ty:0"]'); ok(await p.inputValue('#c-t') === '08:00', '1 el momento no pone su hora');
await p.evaluate(() => { document.querySelector('.sheet details').open = true; document.getElementById('f-n').value = 'Sopa'; document.getElementById('f-k').value = '1.2'; document.querySelector('[data-act=meal]').click(); });
ok(!(await ev(p, `S.meals.some(function(m){return m.n==='Sopa';})`)), '1 guardó «1.2» como calorías');
await p.evaluate(() => { document.getElementById('f-k').value = '450'; document.querySelector('[data-act=meal]').click(); });
let m = await ev(p, `S.meals.filter(function(m){return m.n==='Sopa';})[0]`); ok(m && m.d === D(-2) && m.t === '08:00' && m.y === 0 && m.k === 450, '1 la comida de otro día quedó mal: ' + J(m));
ok(/Sopa/.test(await txt(p, '#h-com')), '1 después de agregar no se queda en ese día');
await clic(p, '[data-water="250"]'); ok(await ev(p, `S.water['${D(-2)}']===250&&!S.water['${HOY}']`), '1 el agua fue a otro día');
await nv(p, 'mano:' + D(-2)); await clic(p, '[data-act=mvman]'); ok(await ev(p, `S.ses.length===1&&S.ses[0].d==='${D(-2)}'&&S.ses[0].m===30`), '1 la actividad anotada quedó mal');
await clic(p, '.sheet .btn[data-close]');
// editar: se puede pasar a otro día; y repetir una comida
await clic(p, '#h-com [data-mi]'); await p.fill('#sc-d', D(-1)); await p.dispatchEvent('#sc-d', 'change'); await clic(p, '[data-act=msave]'); ok(await ev(p, `S.meals.filter(function(m){return m.n==='Sopa';})[0].d`) === D(-1), '1 no cambia de día al editar');
await nv(p, 'dia:' + HOY); await clic(p, '#h-com [data-m=meal]'); await clic(p, '[data-nv^="rep:"]'); ok(await ev(p, `msD(today()).length===1&&S.meals.filter(function(m){return m._id===msD(today())[0]._id;}).length===1`), '1 repetir no crea una comida nueva de hoy');
await clic(p, '[data-tab=progreso],[data-t=progreso]').catch(() => {}); await nv(p, 'dia:' + D(-1)); await ev(p, `goTab('inicio')`);

/* 2) Historial: colores, totales sin contar hoy ni días incompletos, y abre el día */
await nv(p, 'cale'); let h = await txt(p, '.hist'); ok((await p.$$('.cal button')).length === 31 && await p.$('.cal .ca') && await p.$('.cal .ci') && await p.$('.cal .cq'), '2 faltan estados en el calendario'); ok(/Registro incompleto/.test(h), '2 no avisa el registro incompleto');
await nv(p, 'mes:-1'); ok(/Noviembre/i.test(await txt(p, '.hmes')) && /No hay registros/.test(await txt(p, '.hist')), '2 mes anterior'); await nv(p, 'mes:1'); await clic(p, '.cal .ca'); ok(/Pasaste tu meta por/.test(await txt(p, '#h-res')), '2 tocar un día no lo abre');

/* 3) La meta de cada día es la que regía ese día */
await ev(p, `S.metas=[{d:addDays(today(),-30),k:2000,p:100,g:2500,w:3}];S.prof.rate=1;save();0`); let k = await ev(p, `plan().kcal`); ok(k !== 2000 && await ev(p, `metaDe(addDays(today(),-4)).k`) === 2000 && await ev(p, `metaDe(today()).k`) === k && await ev(p, `S.metas.length`) === 2, '3 cambiar el plan reescribe los días pasados');

/* 4) Moki siempre en movimiento, aunque el teléfono reduzca animaciones (pedido del dueño) */
await nv(p, 'hoy'); ok(/^moki\/\w+\.webp$/.test(await p.getAttribute('.hmv .hg', 'src')) && !/-q/.test(await p.getAttribute('.hmv .hg', 'src')), '4 Moki sale quieto');
for (const a of ['caminar', 'trotar', 'cinta', 'bici', 'fuerza']) for (const s of ['', 'F']) { const f = readFileSync(new URL(`moki/${a}${s}.webp`, W)); ok(f.toString('latin1').split('ANMF').length > 10, `4 ${a}${s} no está animado`); readFileSync(new URL(`moki/${a}${s}-q.webp`, W)); }

await ev(p, `goTab('inicio');0`); { const m = await ev(p, `document.getAnimations().filter(a=>a.effect.target.closest&&a.effect.target.closest('.mimg,.moki,.hh,.mokib,.jban')).map(a=>a.animationName)`), g = await ev(p, `[...document.querySelectorAll('img')].filter(i=>/moki.[a-zA-Z]+[.]webp|^blob:/.test(i.src)).map(i=>i.className)`); ok(!m.length && g.join() === 'hg', '4 solo se mueve el Moki de Muévete hoy: ' + J([m, g])); } // pedido del dueño, 26-dic

/* 4b) Moki va al compás de la barra: su ciclo dura dos pasos (o un pedaleo) del metrónomo, y corriendo cambia al mover la barra */
const ciclo = async sel => { await p.clock.runFor(300); await p.waitForFunction(s => window.__ev('mkHay(MKk)') === (document.querySelector(s) || {}).src, sel, { polling: 100 }).catch(() => {}); await p.clock.runFor(300); return p.evaluate(async s => { const u = new Uint8Array(await (await fetch(document.querySelector(s).src)).arrayBuffer()); let t = 0; for (let o = 12; o + 8 <= u.length;) { const n = u[o + 4] | u[o + 5] << 8 | u[o + 6] << 16; if (String.fromCharCode(...u.slice(o, o + 4)) === 'ANMF') t += u[o + 20] | u[o + 21] << 8 | u[o + 22] << 16; o += 8 + n + (n & 1); } return t; }, sel); };
for (const [a, l, r] of [['caminar', 1333, 896], ['trotar', 926, 643], ['bici', 1071, 638], ['fuerza', 3200, 1500]]) { await nv(p, 'cfg:' + a); await p.clock.runFor(50); await nv(p, 'n:0'); const x = await ciclo('.mvh img'); await nv(p, 'n:3'); const y = await ciclo('.mvh img'); ok(Math.abs(x - l) < 45 && Math.abs(y - r) < 45, `4b ${a}: suave ${x} ms, intenso ${y} ms`); }
await nv(p, 'cfg:caminar'); await nv(p, 'go'); { const x = await ciclo('.mvm'); await nv(p, 'n:3:1'); const y = await ciclo('.mvm'); ok(y < x - 100, `4b en marcha no acelera: ${x} → ${y}`); } await nv(p, 'pau'); ok(/-q\.webp$/.test(await p.getAttribute('.mvm', 'src')), '4b en pausa no se queda quieto'); await nv(p, 'fin'); await ev(p, `modal=null;render()`);

/* 5) Cronómetro: sigue tras cerrar la app, la pausa no cuenta y menos de un minuto no se guarda */
await nv(p, 'cfg:trotar'); await nv(p, 'go'); await p.clock.runFor(30e3); await nv(p, 'fin'); ok(await ev(p, `modal==='mvcorto'&&S.ses.length===1`), '5 guardó menos de un minuto');
await nv(p, 'go'); await p.clock.runFor(5 * 60e3); await p.reload(); await p.waitForFunction(() => window.__ev); await p.clock.runFor(1000); ok(/05:0/.test(await txt(p, '#mvc')), '5 el cronómetro no sobrevive al cierre: ' + await txt(p, '#mvc'));
await nv(p, 'pau'); await p.clock.runFor(10 * 60e3); await nv(p, 'pau'); await p.clock.runFor(60e3); await nv(p, 'fin'); m = await ev(p, `S.ses[1]`); ok(m && m.m === 6 && m.a === 'trotar' && Math.abs(m.k - 64) <= 2, '5 sesión mal medida: ' + J(m));
await nv(p, 'cfg:caminar'); await nv(p, 'go'); await ev(p, `CUR.t0-=5*36e5;0`); await nv(p, 'fin'); ok(await ev(p, `modal==='mvman'&&S.ses.length===2`), '5 un cronómetro olvidado se guardó solo');
await ev(p, `modal=null;render()`);

/* 6) Reloj: no se cuenta dos veces lo que también se hizo aquí, y lo borrado no vuelve */
await ev(p, `S.ses=[{_id:'a',d:today(),t:'10:00',a:'caminar',m:30,k:90,x:3.8}];hcSes([{workoutType:'walking',startDate:'${HOY}T10:05:00-05:00',duration:1500},{workoutType:'running',startDate:'${HOY}T15:00:00-05:00',duration:1200}]);save();0`);
ok(await ev(p, `S.ses.length===3&&movD(today())===50&&semana().m===70`), '6 minutos del reloj: ' + await ev(p, `movD(today())+'/'+semana().m`));
await ev(p, `hcSes([{workoutType:'running',startDate:'${HOY}T15:00:00-05:00',duration:1200}]);0`); ok(await ev(p, `S.ses.length`) === 3, '6 repite el ejercicio en cada lectura');
await ev(p, `modal=null;render()`); await p.evaluate(() => { [...document.querySelectorAll('[data-del=ses]')].pop().click(); document.querySelector('[data-act=delok]').click(); }); await ev(p, `hcSes([{workoutType:'running',startDate:'${HOY}T15:00:00-05:00',duration:1200}]);0`); ok(await ev(p, `movD(today())`) === 30, '6 vuelve el ejercicio borrado');
await ev(p, `S.ses=[{_id:'m',d:today(),t:'12:00',a:'caminar',m:10,k:30,x:3.8,mano:1},{_id:'h1',d:today(),t:'15:00',a:'caminar',m:60,k:200,x:3.8,src:'hc'},{_id:'h2',d:today(),t:'15:02',a:'caminar',m:57,k:190,x:3.8,src:'hc'}];0`); ok(await ev(p, `movD(today())`) === 70, '6 dos apps con la misma caminata, o una anotada a mano que tapa otra: ' + await ev(p, `movD(today())`));
/* 6b) 26-dic (escaneo): lo anotado a mano guarda la hora de anotarlo y borraba de la vista el cronómetro de esa hora; dos cronómetros a la vez siguen contando una vez */
await ev(p, `S.ses=[{_id:'c',d:today(),t:'10:21',a:'caminar',m:30,k:90,x:3.8},{_id:'m',d:today(),t:'10:20',a:'bici',m:20,k:90,x:6.8,mano:1}];0`); ok(await ev(p, `movD(today())`) === 50, '6b una actividad anotada a mano tapa la del cronómetro: ' + await ev(p, `movD(today())`));
await ev(p, `S.ses=[{_id:'c',d:today(),t:'10:21',a:'caminar',m:30,k:90,x:3.8},{_id:'e',d:today(),t:'10:21',a:'caminar',m:30,k:90,x:3.8}];0`); ok(await ev(p, `movD(today())`) === 30, '6b el mismo rato en dos cronómetros cuenta doble');
await ev(p, `S.ses=[{_id:'c',d:today(),t:'10:21',a:'caminar',m:30,k:90,x:3.8},{_id:'m',d:today(),t:'10:40',a:'caminar',m:30,k:90,x:3.8,mano:1}];0`); ok(await ev(p, `movD(today())`) === 30, '6b anotar a mano lo que ya mide el cronómetro cuenta doble'); await ev(p, `S.ses[1].t='10:15';0`); ok(await ev(p, `movD(today())`) === 60, '6b lo anotado antes de empezar el cronómetro es otra actividad');
// «Esta semana» en vivo es lo mismo que queda al terminar, aunque cambie el ritmo a mitad de camino
for (const [a, b2, m1, m2] of [[1, 0, 20, 1], [1, 3, 15, 5]]) { await ev(p, `CUR=null;S.ses=[];0`); await nv(p, 'cfg:caminar'); await nv(p, 'n:' + a); await nv(p, 'go'); await p.clock.runFor(m1 * 60e3); await nv(p, `n:${b2}:1`); await p.clock.runFor(m2 * 60e3 + 1500); const v = parseInt(await txt(p, '#mvw')); await nv(p, 'fin'); const f = await ev(p, `semana().m`); ok(v === f && f > 0, `6b la semana dice ${v} min en vivo y ${f} al terminar`); }
// un día con solo un té de 0 kcal no es «Sin comidas registradas», y sigue sin contar para los promedios
await ev(p, `modal=null;S.meals=[{_id:'te',d:addDays(today(),-2),t:'09:00',n:'Té',k:0,p:0,c:0,g:0}];0`); await nv(p, 'dia:' + D(-2)); ok(/Registro incompleto/.test(await txt(p, '#h-res')) && await ev(p, `diaE(addDays(today(),-3))`) === 'n', '6b niega una comida de 0 kcal: ' + await txt(p, '#h-res')); ok(await ev(p, `S.meals[0].d=today(),diaE(today())`) === 'h', '6b hoy con un té no está «En curso»'); await ev(p, `S.meals[0].d=addDays(today(),-2);0`); await nv(p, 'cale'); ok(/1 comida/.test(await txt(p, '.hist .hl')), '6b el historial no lista el día con una comida de 0 kcal');
ok(await ev(p, `LOCK.indexOf('mt-cur')>0`), '6 el cronómetro pasa a la cuenta de otra persona');
ok(!p.errs.length, '1-6 errores: ' + p.errs.join(' | '));

/* 6c) 27-dic (escaneo): «Agua» abierta desde anoche suma en el día de hoy; un sueño sin duración explica por qué no guarda; un síntoma con solo una nota no sale con dos puntos seguidos */
p = await abre({ sym: [{ _id: 'n', d: HOY, t: '15:00', s: [], i: 0, note: 'Solo nota' }] });
await ev(p, `modal='water';render()`); await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); await clic(p, '.sheet [data-water="250"]'); ok(await ev(p, `S.water['${D(1)}']===250&&!S.water['${HOY}']`), '6c el agua fue al día anterior: ' + J(await ev(p, 'S.water')));
await ev(p, `verD='${D(-2)}';modal='water';render()`); await clic(p, '.sheet [data-water="500"]'); ok(await ev(p, `S.water['${D(-2)}']`) === 500, '6c el agua de un día abierto en Historial va a otro día');
await ev(p, `verD=null;modal='sleep';render()`); await p.fill('#s-bed', '07:00'); await p.fill('#s-wake', '07:00'); await clic(p, '[data-act=sleepsave]'); ok(/Revisa las horas/.test(await txt(p, '#falta')) && !(await ev(p, 'S.sleep.length')), '6c el sueño sin duración no explica por qué no guarda');
await ev(p, `modal=null;goTab('tratamiento');render()`); { const t = await ev(p, 'vTrat()'); ok(/Solo nota/.test(t) && !/·\s*·/.test(t.replace(/<[^>]*>/g, '')), '6c doble separador en un síntoma con solo nota'); }
ok(!p.errs.length, '6c errores: ' + p.errs.join(' | '));

/* 6d) 28-dic (5 a. m.): «Registrar aplicación», peso, sueño… abiertos desde anoche avisan antes de guardar en el día de ayer; con la fecha tocada, el mismo día o un segundo toque, guardan */
for (const [m, act, id, lista] of [['dose', 'dose', 'f-d', 'doses'], ['weight', 'weight', 'f-d', 'weights'], ['sleep', 'sleepsave', 's-d', 'sleep']]) for (const caso of ['otra', 'igual', 'hoy']) {
  p = await abre({ tr: { stage: 'using', med: 'Ozempic', mg: 0.5 }, weights: [{ d: D(-40), kg: 84 }, { d: HOY, kg: 83.8 }] });
  await ev(p, `modal='${m}';render()`); const n0 = await ev(p, `window.J0=JSON.stringify(S.${lista})`), l = `6d ${m} (${caso}): `, act_ = `[data-act=${act}]`;
  if (caso === 'hoy') { await clic(p, act_); ok(!(await p.$('#falta')) && await ev(p, `JSON.stringify(S.${lista})!==J0||modal!=='${m}'`), l + 'avisa el mismo día'); continue; }
  await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); await clic(p, act_);
  ok(/Abriste esta ventana otro día/.test(await txt(p, '#falta')) && await ev(p, `JSON.stringify(S.${lista})`) === n0, l + 'guardó en ayer sin avisar: ' + await ev(p, `JSON.stringify(S.${lista})`));
  if (!(await p.$('#' + id))) continue;
  await clic(p, act_); ok(await ev(p, `JSON.stringify(S.${lista})`) === n0 && !!(await p.$('#falta')), l + 'un doble toque se salta o borra el aviso'); await p.clock.runFor(700);
  if (caso === 'otra') await p.fill('#' + id, D(1)); await clic(p, act_); const f = caso === 'otra' ? D(1) : HOY;
  ok(!(await p.$('#falta')) && await ev(p, `S.${lista}.some(function(x){return x.d==='${f}';})`), l + 'no guardó: ' + await ev(p, `JSON.stringify(S.${lista})`)); ok(!p.errs.length, l + p.errs.join(' | ')); await p.context().close(); }

// 29-dic: dosis y deposición abiertas ayer: al elegir hoy, la hora sin tocar pasa a la actual (quedaba en el futuro y corría la próxima dosis); si se vuelve a ayer, vuelve la de ayer; la escrita a mano se respeta
for (const [m, lista] of [['dose', 'doses'], ['bowel', 'bowel']]) for (const caso of ['hoy', 'antes', 'borrada', 'vuelve', 'amano', 'mismodia']) { const l = `6d hora ${m} (${caso}): `;
  p = await abre({ tr: { stage: 'using', med: 'Ozempic', mg: 0.5 } }); await ev(p, `modal='${m}';render()`); if (m === 'bowel') await clic(p, '[data-bt="4"]'); const g = () => clic(p, `[data-act=${m}]`), hora = () => p.inputValue('#f-t'), era = await hora();
  await p.clock.setSystemTime(new Date(caso === 'mismodia' ? HOY + 'T17:25:00-05:00' : D(1) + 'T08:00:00-05:00')); if (!['antes', 'mismodia'].includes(caso)) { await g(); await p.clock.runFor(700); }
  if (caso === 'amano') await p.fill('#f-t', '07:15'); await p.fill('#f-d', caso === 'mismodia' ? D(-1) : D(1)); if (caso === 'mismodia') await p.fill('#f-d', HOY); if (caso === 'vuelve') await p.fill('#f-d', HOY); if (caso === 'borrada') await p.fill('#f-d', ''); await g();
  const q = { hoy: [D(1), '08:00'], borrada: [D(1), '08:00'], antes: [D(1), '08:00'], vuelve: [HOY, era], amano: [D(1), '07:15'], mismodia: [HOY, era] }[caso], r = await ev(p, `S.${lista}[0]||{}`); ok(r.d === q[0] && r.t === q[1], l + `quedó ${r.d} ${r.t} y debía ser ${q}`); ok(!p.errs.length, l + p.errs.join(' | ')); await p.context().close(); }

// 29-dic (5 a. m.): una hora de hoy que aún no llega no se guarda en dosis ni deposición, como ya pasaba con la fecha; la de ahora y las de días anteriores sí
for (const [m, lista] of [['dose', 'doses'], ['bowel', 'bowel']]) { const l = `6d hora futura ${m}: `, g = async () => { await clic(p, `[data-act=${m}]`); return ev(p, `S.${lista}.map(function(x){return x.d+' '+x.t;}).join()`); };
  p = await abre({ tr: { stage: 'using', med: 'Ozempic', mg: 0.5 }, inv: { n: 4 } }); await ev(p, `modal='${m}';render()`); if (m === 'bowel') await clic(p, '[data-bt="4"]');
  await p.clock.setSystemTime(new Date(HOY + 'T17:20:00-05:00')); await p.fill('#f-t', '17:21'); for (const f of [HOY, '']) { if (!(await p.$('#f-d'))) break; await p.fill('#f-d', f); ok(await g() === '' && /Esa hora todavía no llega/.test(await txt(p, '#falta')) && await ev(p, 'S.inv.n') === 4, l + `se guardó (fecha «${f}»): ` + await ev(p, `JSON.stringify(S.${lista})`));
    await p.evaluate(() => document.querySelector('#falta')?.click()); ok(!!(await p.$('#falta')), l + 'un doble toque borra el aviso'); await p.clock.runFor(700); }
  if (!(await p.$('#f-d'))) { await p.context().close(); continue; } await p.fill('#f-d', D(-1)); ok(await g() === D(-1) + ' 17:21', l + 'no deja guardar esa hora de ayer');
  await ev(p, `modal='${m}';render()`); if (m === 'bowel') await clic(p, '[data-bt="4"]'); await p.fill('#f-t', '17:20'); ok((await g()).includes(HOY + ' 17:20'), l + 'no deja guardar la hora de ahora'); ok(!p.errs.length, l + p.errs.join(' | ')); await p.context().close(); }

// 30-dic (4 p. m.): dosis y deposición de otro día sin hora, o con la hora a medias, preguntan en vez de guardar la hora de ahora; un año de cuatro cifras mal escrito (0026) o de seis tampoco entra
for (const [m, lista] of [['dose', 'doses'], ['bowel', 'bowel']]) { const l = `6d sin hora ${m}: `, g = async () => { await p.clock.runFor(700); await clic(p, `[data-act=${m}]`); return ev(p, `S.${lista}.map(function(x){return x.d+' '+x.t;}).join()`); }, abreV = async () => { await ev(p, `modal='${m}';render()`); if (m === 'bowel') await clic(p, '[data-bt="4"]'); };
  p = await abre({ tr: { stage: 'using', med: 'Ozempic', mg: 0.5 }, inv: { n: 4 } }); await p.clock.setSystemTime(new Date(HOY + 'T17:20:00-05:00')); await abreV();
  await p.fill('#f-d', D(-1)); await p.fill('#f-t', ''); ok(await g() === '' && /Falta la hora/.test(await txt(p, '#falta')) && await ev(p, 'S.inv.n') === 4, l + 'se guardó ayer con la hora de ahora: ' + await ev(p, `JSON.stringify(S.${lista})`)); await p.evaluate(() => document.querySelector('#falta')?.click()); ok(!!(await p.$('#falta')), l + 'un doble toque borra el aviso');
  if (await p.$('#f-d')) { for (const y of ['0026-12-30', '122026-02-09', '202512-02-09']) { await p.fill('#f-t', '08:00'); await ev(p, `$('f-d').value='${y}'`); ok(await g() === '' && !!(await p.$('#f-d')), l + 'guardó el año ' + y); if (!(await p.$('#f-d'))) await abreV(); }
    await p.fill('#f-d', D(-1)); ok(await g() === D(-1) + ' 08:00', l + 'no guarda al completarla'); await abreV(); await p.focus('#f-t'); await p.keyboard.press('Backspace'); ok(await ev(p, `$('f-t').value===''&&$('f-t').validity.badInput`), l + 'la hora no quedó a medias'); ok(await g() === D(-1) + ' 08:00' && /Falta la hora/.test(await txt(p, '#falta')), l + 'guardó hoy una hora a medias');
    await p.fill('#f-t', '00:00'); await p.fill('#f-t', ''); ok((await g()).includes(HOY + ' 17:20'), l + 'hoy y sin hora ya no vale por ahora'); }
  ok(!p.errs.length, l + p.errs.join(' | ')); await p.context().close(); }

// 28-dic (1 p. m.): la comida escrita también avisa; si se deja en ayer conserva la hora de anoche, y la abierta a propósito en un día anterior no avisa
for (const caso of ['ayer', 'otra', 'antes', 'texto', 'widget', 'redibujo', 'sinhora', 'hoy', 'historial']) { const l = `6d comida (${caso}): `; p = await abre({ meals: [come(-3, 500)] });
  if (caso === 'historial') { await nv(p, 'his'); await clic(p, `.hd[data-nv="dia:${D(-2)}"]`); await clic(p, '#h-com [data-m=meal]'); } else if (caso === 'widget') await ev(p, `deep('mokifit://foto')`); else await clic(p, '[data-m=meal]');
  if (caso === 'redibujo') { await p.clock.setSystemTime(new Date(D(1) + 'T07:59:00-05:00')); await ev(p, 'render()'); } // p. ej. una foto analizada y descartada
  await p.evaluate(k => { document.querySelector('.sheet details').open = true; document.getElementById('f-n').value = k ? 'Sopa' : '2 huevos cocidos'; document.getElementById('f-k').value = k; }, caso === 'texto' ? '' : '450');
  if (caso !== 'hoy') await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); if (caso === 'sinhora') await p.fill('#c-t', ''); if (caso === 'antes') await p.fill('#c-d', D(1));
  const pon = async () => { await clic(p, '[data-act=meal]'); await p.clock.runFor(700); await p.waitForTimeout(100); }, nuevas = () => ev(p, `S.meals.filter(function(m){return m.d!=='${D(-3)}';})`); await pon();
  if (['ayer', 'otra', 'texto', 'widget', 'redibujo', 'sinhora'].includes(caso)) { ok(/Abriste esta ventana otro día/.test(await txt(p, '#falta')) && !(await nuevas()).length, l + 'guardó en ayer sin avisar: ' + J(await nuevas())); if (!(await p.$('#c-d'))) continue; if (caso === 'otra') await p.fill('#c-d', D(1)); await pon(); }
  const R = await nuevas(), q = { ayer: [HOY, '17:0'], widget: [HOY, '17:0'], redibujo: [HOY, '17:0'], sinhora: [HOY, '17:0'], texto: [HOY, '17:0'], otra: [D(1), '08:0'], antes: [D(1), '08:0'], hoy: [HOY, '17:0'], historial: [D(-2), '12:30'] }[caso];
  ok(R.length === 1 && R[0].d === q[0] && R[0].t.startsWith(q[1]), l + 'quedó mal: ' + J(R)); ok(!p.errs.length, l + p.errs.join(' | ')); await p.context().close(); }
// 29-dic (1 p. m.): «Repetir», foto, galería y código de barras (tocado o con Intro) tampoco guardan en ayer sin avisar
for (const [via, sel] of [['repetir', '.arp [data-nv^="rep:"]'], ['foto', '[data-act=aicam]'], ['galería', '[data-act=aigal]'], ['otra foto', '[data-act=fotoinp]'], ['lector', '[data-act=bc]'], ['código', '#bcf button'], ['código con Intro', '']]) for (const caso of ['ayer', 'otra', 'antes', 'hoy', 'historial', 'widget']) { const l = `6d ${via} (${caso}): `; p = await abre({ meals: [{ ...come(-3, 500), _id: 'm3' }] });
  await ev(p, `pick=function(i){window.__v=sello();};offLookup=pick;bcNative=pick;BS={};0`); // hasta aquí llega la app: la cámara, el lector y la búsqueda son de afuera
  if (caso === 'historial') { await nv(p, 'his'); await clic(p, `.hd[data-nv="dia:${D(-2)}"]`); await clic(p, '#h-com [data-m=meal]'); } else if (caso === 'widget') await ev(p, `deep('mokifit://foto')`); else await clic(p, '[data-m=meal]');
  if (via === 'otra foto') { await ev(p, `fotoFallo('ai-gal',{},0)`); await p.evaluate(() => { document.querySelector('#ai-gal').click = () => window.__ev('pick()'); }); } // la galería del teléfono falló y queda el botón de reintento
  await p.evaluate(() => { delete window.__v; /* el botón de Hoy abre ya la cámara */ document.querySelector('#bcf').style.display = 'flex'; document.querySelector('#bc-code').value = '7702001'; });
  if (caso !== 'hoy') await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); if (caso === 'antes') await p.fill('#c-d', D(1));
  const toca = async () => { if (sel) await clic(p, sel); else await p.press('#bc-code', 'Enter'); const v = await ev(p, `window.__v||S.meals.filter(function(m){return m.d!=='${D(-3)}';})[0]`); return v; }; let v = await toca();
  if (['ayer', 'otra', 'widget'].includes(caso)) { ok(!v && /Abriste esta ventana otro día/.test(await txt(p, '#falta')), l + 'siguió en ayer sin avisar: ' + J(v)); if (v) { await p.context().close(); continue; } v = await toca(); ok(!v && !!(await p.$('#falta')), l + 'un doble toque salta el aviso: ' + J(v)); await p.clock.runFor(700); if (caso === 'otra') await p.fill('#c-d', D(1)); v = await toca(); }
  const q = { ayer: [HOY, '17:0'], widget: [HOY, '17:0'], otra: [D(1), '08:0'], antes: [D(1), '08:0'], hoy: [HOY, '17:0'], historial: [D(-2), '12:30'] }[caso]; ok(v && v.d === q[0] && v.t.startsWith(q[1]), l + 'quedó mal: ' + J(v)); ok(!p.errs.length, l + p.errs.join(' | ')); await p.context().close(); }
// elegir hoy ANTES de guardar también vale en actividad y en «¿De qué fecha es?»: el tope ya no es el del día en que se abrió
p = await abre(); await nv(p, 'mano:'); await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); await p.fill('#f-d', D(1)); await clic(p, '[data-act=mvman]'); ok(await ev(p, `S.ses.length===1&&S.ses[0].d==='${D(1)}'`), '6d actividad: no deja guardar en hoy'); await p.context().close();
p = await abre({ weights: [{ d: D(-40), kg: 84 }, { d: HOY, kg: 83 }] }); await nv(p, 'pf:' + HOY); await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); await p.evaluate(() => { document.activeElement.blur(); document.querySelector('#f-d').focus(); }); ok(await p.evaluate(() => document.querySelector('#f-d').max) === D(1), '6d fecha del peso: el calendario no ofrece hoy');
await p.evaluate(m => { const e = document.querySelector('#f-d'); e.max = m; e.value = '2026-12-21'; }, HOY); await clic(p, '[data-act=pfecha]'); ok(await ev(p, `S.weights.some(function(w){return w.d==='${D(1)}'&&w.kg===83;})`), '6d fecha del peso: no deja guardar en hoy'); await p.context().close();

// actividad: tras el aviso se puede elegir hoy; y si se deja en ayer, cambiar los minutos no la mueve
p = await abre(); await nv(p, 'mano:'); await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); await clic(p, '[data-act=mvman]'); ok(await p.evaluate(() => document.querySelector('#f-d').max) === D(1), '6d actividad: tras el aviso no deja elegir hoy');
await p.clock.runFor(700); await nv(p, 'mm:1'); ok(await p.inputValue('#f-d') === HOY, '6d actividad: la fecha ya revisada se movió'); await clic(p, '[data-act=mvman]'); ok(await ev(p, `S.ses.length===1&&S.ses[0].d==='${HOY}'`), '6d actividad: no guardó'); ok(!p.errs.length, '6d ' + p.errs.join(' | ')); await p.context().close();
// si algo redibuja la ventana al día siguiente, la fecha sin tocar pasa a hoy; la elegida se conserva
for (const toca of [false, true]) { const l = `6d redibujo (${toca ? 'fecha elegida' : 'sin tocar'}): `, f = toca ? D(-3) : D(1); p = await abre({ weights: [{ d: D(-40), kg: 84 }, { d: HOY, kg: 83.8 }] });
  await nv(p, 'mano:'); if (toca) await p.fill('#f-d', f); await p.clock.setSystemTime(new Date(D(1) + 'T08:00:00-05:00')); await nv(p, 'mm:1'); await nv(p, 'mm:1'); ok(await p.inputValue('#f-d') === f, l + 'actividad con fecha ' + await p.inputValue('#f-d'));
  await ev(p, `modal='weight';tmp.md=null;render()`); if (toca) await p.fill('#f-d', f); else await p.clock.setSystemTime(new Date(D(2) + 'T08:00:00-05:00')); await ev(p, `setUnits('imp');render()`); await ev(p, `setUnits('met');render()`); ok(await p.inputValue('#f-d') === (toca ? f : D(2)), l + 'peso con fecha ' + await p.inputValue('#f-d')); ok(!p.errs.length, l + p.errs.join(' | ')); await p.context().close(); }

/* 7) Peso dudoso y ritmo real */
const pesa = L => L.map(([n, kg]) => ({ d: D(n), kg }));
p = await abre({ weights: pesa([[-40, 85], [-28, 84.4], [-21, 84.3], [-14, 77], [-7, 84.4], [0, 84.3]]) });
ok(await ev(p, `pesos().raros.map(function(w){return w.kg;}).join()`) === '77', '7 no aparta el 77'); ok(await ev(p, `!!ritmoE()`), '7 no ve el peso estancado');
await ev(p, `goTab('progreso');render()`); ok(/¿Este peso es correcto\?/.test(await txt(p, '#p-raro')) && /Tu ritmo real/.test(await txt(p, '#p-rit')) && /fecha en revisión/.test(await p.evaluate(() => document.body.innerText)), '7 faltan las tarjetas de Progreso');
await nv(p, 'pf:' + D(-14)); await p.fill('#f-d', D(-21)); await clic(p, '[data-act=pfecha]'); ok(await ev(p, `S.weights.length`) === 6 && /ya tiene un peso/.test(await txt(p, '.sheet')), '7 pisó otro peso sin avisar'); await clic(p, '[data-act=pfecha]'); ok(await ev(p, `S.weights.length===5&&S.weights.filter(function(w){return w.kg===77;})[0].d`) === D(-21), '7 no corrige la fecha');
await ev(p, `S.weights=${J(pesa([[-28, 85], [-14, 84], [-7, 80], [0, 80]]))};0`); ok(await ev(p, `pesos().raros.length`) === 0, '7 un cambio confirmado por el siguiente peso no es un error');
await ev(p, `S.weights=${J(pesa([[-28, 86], [-21, 85.5], [-14, 85], [-7, 84.5], [-1, 84]]))};modal='weight';render()`); ok(!(await ev(p, 'ritmoE()')), '7 bajando bien, dice que está estancado');
await ev(p, `tmp.mw=74;S.prof.target=70;render()`); await p.evaluate(() => { const e = document.querySelector('.sheet input[type=number],.sheet input[inputmode=decimal]'); if (e) { e.value = '74'; e.dispatchEvent(new Event('input', { bubbles: true })); } document.querySelector('[data-act=weight]').click(); });
ok(await ev(p, `modal`) === 'salto' && await ev(p, `S.weights.length`) === 5, '7 un salto de 10 kg se guardó sin preguntar: ' + await ev(p, `modal+' '+S.weights.length`)); await nv(p, 'psi'); ok(await ev(p, `S.weights.length===6&&pesos().raros.length===0`), '7 confirmado, sigue como dudoso');

/* 8) Revisión de 14 días: mide el gasto, él decide y se puede volver atrás */
p = await abre({ rev: { d: D(-14) }, weights: pesa([-40, -14, -12, -10, -8, -6, -4, -2, 0].map(n => [n, 84.4])), meals: Array.from({ length: 14 }, (_, i) => come(i - 14, 2150)) });
const g0 = await ev(p, `plan().tdee`), v = await ev(p, `revE()`); ok(v.fin && v.c === 14 && Math.abs(v.g - (g0 + 2150) / 2) <= 10, '8 gasto medido: ' + J(v) + ' plan ' + g0);
await nv(p, 'revsi:' + v.g); ok(await ev(p, `plan().gs==='real'&&Math.abs(plan().tdee-${v.g})<=10&&!S.rev.d`), '8 no usa el gasto medido: ' + await ev(p, `plan().tdee`)); await nv(p, 'real0'); ok(await ev(p, `plan().tdee`) === g0, '8 no vuelve al cálculo anterior');
await ev(p, `S.rev={d:addDays(today(),-14)};S.meals=S.meals.slice(0,5);0`); ok(!(await ev(p, `revE()`)).g, '8 calcula con pocos datos'); ok(!p.errs.length, '7-8 errores: ' + p.errs.join(' | '));

// Nunca por debajo de lo seguro, y días a medio anotar no bajan el plan
await ev(p, `S.rev={d:addDays(today(),-14)};S.meals=${J(Array.from({ length: 14 }, (_, i) => come(i - 14, 1400)))};0`); { const q = await ev(p, `revE()`); ok(!q.g && q.duda >= 4, '8 baja el plan con días a medio anotar: ' + J(q)); }
/* 8b) Barra de ritmo, metrónomo, pulso y calorías por tramos */
await p.evaluate(() => { window.MET_ = []; window.AudioContext = class { constructor() { this.sampleRate = 1000; this.state = 'running'; } createBuffer(c, n, r) { return { n, getChannelData: () => new Float32Array(n) }; } createBufferSource() { const s = { connect() {}, start() { window.MET_.push(Math.round(6e4 / s.buffer.n)); }, stop() { window.MET_.push(0); } }; return s; } }; });
await nv(p, 'ini'); ok(/110 pasos\/min/.test(await txt(p, '#rit-o')) && /recomendado/.test(await txt(p, '#rit-o')), '8b caminar no arranca en moderado'); const mueve = v => p.evaluate(v => { const e = document.getElementById('rit'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
await mueve(132); ok(/Intenso/.test(await txt(p, '#rit-o')) && await txt(p, '.niv .on') === 'Intenso', '8b la barra no cambia el nivel'); await nv(p, 'n:1'); ok(await p.inputValue('#rit') === '110', '8b el nivel no mueve la barra');
await nv(p, 'go'); await p.clock.runFor(10 * 60e3); await mueve(130); await p.clock.runFor(10 * 60e3); const kg = await ev(p, 'curW()'), esp = (3 * 10 + 5 * 10) * kg / 60; ok(Math.abs(await ev(p, 'curK()') - esp) < 3, `8b calorías por tramos: ${await ev(p, 'curK()')} en vez de ${esp}`);
await nv(p, 'pau'); await nv(p, 'pau'); await ev(p, `PUL={v:170,t:Date.now()};AVI={};0`); await p.clock.runFor(1500); ok(/Tu pulso va en 170/.test(await txt(p, '#mvf')) && await txt(p, '#mvp') === '170', '8b no avisa el pulso alto: ' + await txt(p, '#mvf')); await p.clock.runFor(4 * 60e3); ok(await txt(p, '#mvp') === '—', '8b muestra un pulso viejo como si fuera de ahora');
await nv(p, 'fin'); const met = await p.evaluate(() => window.MET_.join()); ok(met === '110,0,130,0,130,0', '8b metrónomo: ' + met);
/* 8c) Reloj en vivo: pulso y calorías medidas reemplazan el estimado; si el reloj se aleja, sigue el estimado; la sesión larga del reloj gana a una corta de aquí */
await ev(p, `CUR=null;MP.rel=1;OPS=[];WG={ejReloj:o=>{OPS.push(o.op);return Promise.resolve({relojes:1})},pantalla:()=>Promise.resolve(),decir:()=>Promise.resolve(),vibrar:()=>Promise.resolve()};0`);
await nv(p, 'ini'); await nv(p, 'go'); await p.clock.runFor(60e3); const e1 = await ev(p, 'curK()'), viv = o => ev(p, `vivo({j:${JSON.stringify(JSON.stringify(o))}});0`);
await viv({ i: 'a', h: 118, k: 5, b: 1, s: 0 }); ok(Math.abs(await ev(p, 'curK()') - e1) < .2, '8c el primer dato del reloj cambió lo ya contado');
const bm = await ev(p, 'plan().bmr'); await p.clock.runFor(300e3); await viv({ i: 'a', h: 122, k: 65, b: 1, s: 300 }); await p.clock.runFor(1000); const e2 = await ev(p, 'curK()');
ok(Math.abs(e2 - e1 - (60 - bm * 300 / 86400)) < 1.5 && await txt(p, '#mvp') === '122', `8c calorías del reloj sin el gasto en reposo: ${e1} → ${e2}`);
await viv({ i: 'a', h: 120, k: 65, b: 1, s: 300 }); await viv({ i: 'a', h: 999, k: -4, b: 1, s: 1 }); await ev(p, `vivo({j:'{roto'});vivo(null);0`); ok(Math.abs(await ev(p, 'curK()') - e2) < .3 && await ev(p, 'PUL.v') === 120, '8c aceptó un dato inválido');
await p.clock.runFor(60e3); ok(await ev(p, 'curK()') > e2 + 1 && !(await ev(p, 'vivOk()')), '8c sin reloj no sigue el estimado');
const e3 = await ev(p, 'curK()'); await ev(p, 'curV(130);0'); await viv({ i: 'a', h: 120, k: 70, b: 0, s: 300 }); ok(Math.abs(await ev(p, 'curK()') - e2 - (70 - 65 + bm * 300 / 86400)) < 1, '8c al cambiar el ritmo se sumó dos veces el tramo: ' + [e2, e3, await ev(p, 'curK()')]);
await nv(p, 'pau'); const e4 = await ev(p, 'curK()'); await p.clock.runFor(9000); await viv({ i: 'a', h: 120, k: 80, b: 0, s: 320, p: false }); ok(Math.abs(await ev(p, 'curK()') - e4) < .01 && await ev(p, 'OPS.pop()') === 'pau' && await ev(p, 'OPS.length') === 2, '8c en pausa siguió sumando o no repitió el aviso'); await nv(p, 'pau'); await nv(p, 'fin'); await p.clock.runFor(9000); await viv({ i: 'a', h: 120, k: 80, b: 0, s: 320 }); ok(await ev(p, 'OPS.pop()') === 'fin', '8c el reloj sigue midiendo y no se le repite «fin»'); ok(/Pulso promedio 120 · máximo 122/.test(await txt(p, '.sheet')) && await ev(p, 'OPS.join()') === 'ini,pau,seg,fin', '8c cierre: ' + await ev(p, 'OPS.join()') + ' ' + await txt(p, '.sheet'));
ok(await ev(p, `(S.ses=[{_id:'x1',d:today(),t:'15:30',a:'trotar',m:10,k:9,x:8},{_id:'hc1',d:today(),t:'15:00',a:'caminar',m:60,k:9,x:4,src:'hc'}],movD(today()))`) === 60, '8c la sesión corta borró la larga del reloj');
ok(await ev(p, `(S.ses=[{_id:'x1',d:today(),t:'15:00',a:'trotar',m:30,k:9,x:8},{_id:'hc1',d:today(),t:'15:00',a:'trotar',m:32,k:9,x:8,src:'hc'}],sesD(today())[0]._id)`) === 'x1', '8c el mismo ejercicio en el reloj reemplazó al de aquí');
/* 9) Menú: lo que ya comió cuenta, y las porciones completan la meta sin pasarse de ×0,7 a ×1,5 */
p = await abre({ meals: [{ d: HOY, t: '08:00', n: 'Avena', k: 400, p: 15, c: 50, g: 8 }] });
await ev(p, `goTab('plan');planSub='menu';render()`); await p.waitForFunction(() => window.__ev('!!REC'), null, { polling: 100 });
let f = await ev(p, `mFac(today(),mPlan())`); ok(f >= .7 && f <= 1.5, '9 factor fuera de rango ' + f); ok(await ev(p, `!!mHecha(MTY[0])&&!mHecha(MTY[1])`), '9 el desayuno no figura como hecho');
let s = await ev(p, `(function(){var k=400,pi=mPlan(),f=mFac(today(),pi);MTY.slice(1).forEach(function(x){k+=mPor(mPick(x[0],today()).r,pi,f)[0];});return [k,plan().kcal];})()`); ok(f === .7 || f === 1.5 || Math.abs(s[0] - s[1]) < 5, '9 las porciones no completan la meta: ' + J(s));
await ev(p, `S.meals[0].k=3000;0`); ok(/no hace falta compensar/.test(await ev(p, `vMenu()`)), '9 pasado de la meta, sigue sugiriendo comer');
/* 10) Datos rotos: se reparan sin perder el resto */
p = await abre({ ses: [{ d: 'x', a: 'caminar', m: 3 }, { d: HOY, a: '<b>', m: 3 }, { d: HOY, a: 'bici', m: '20', k: '80', x: 6.8 }], metas: [{ d: HOY }], rev: 5, fReal: { f: 99, d: HOY } });
ok(await ev(p, `S.ses.length===1&&S.ses[0].m===20&&plan().gs==='act'&&!S.rev.d`), '10 datos rotos: ' + J(await ev(p, `[S.ses,S.rev,S.fReal]`))); ok(!p.errs.length, '9-10 errores: ' + p.errs.join(' | '));
/* 11) Lo guardado con la 1.417 no se pierde ni se repite al actualizar */
{ const act = [{ _id: 'e1', d: HOY, t: '07:00', a: 'trotar', m: 20, k: 180, x: 8.5 }, { _id: 'm2', d: D(-1), t: '12:00', a: 'fuerza', m: 30, k: 100, x: 3.5 }, { _id: 'z', d: HOY, t: '08:00', a: 'bici', m: 9, k: 9, x: 4 }];
p = await abre({ act, dm: [{ d: D(-1), k: 1700, p: 100, w: 2.5, g: 2200 }], pesoOk: [D(-3) + ':84'], weights: [{ d: D(-3), kg: 84 }, { d: HOY, kg: 84 }], rev: { d: D(-20), f: 1.1 }, _del: { 'act:z': Date.now() } });
const r = await ev(p, `[S.ses.map(function(x){return x._id+(x.mano||'');}).sort().join(),S.act,S.dm,S.pesoOk,metaDe(addDays(today(),-1)).k,S.weights.filter(function(w){return w.ok;}).length,Math.abs(S.fReal.f-1.1*S.prof.act)<.001,plan().gs]`);
ok(r[0] === 'e1,m21' && r[1] == null && r[2] == null && r[3] == null && r[4] === 1700 && r[5] === 1 && r[6], '11 datos de la 1.417: ' + J(r));
ok(await ev(p, `(function(){var c=JSON.parse(JSON.stringify(S));c.act=${J(act)};sano(c);return c.ses.length;})()`) === 2, '11 un equipo sin actualizar repite la actividad'); ok(!p.errs.length, '11 errores: ' + p.errs.join(' | ')); }
/* 12) Auditoría de la unión: piso de calorías, avisos en hoy, metas pasadas y borrados de la 1.417 */
p = await abre({ fReal: { f: .9, d: HOY } });
ok(await ev(p, `plan().kcal>=(S.prof.sex==='F'?1200:1500)`), '12 el gasto medido baja la meta del piso: ' + await ev(p, `plan().kcal`));
ok(await ev(p, `(verD=addDays(today(),-1),alAbrir('agua'),verD===null)`), '12 el aviso de agua queda en otro día');
ok(await ev(p, `(modal=null,verD=addDays(today(),-1),deep('foto'),fcD()===today())`), '12 el aviso de foto queda en otro día');
const m12 = await ev(p, `(function(){var a=metaDe(addDays(today(),-1)).k;S.prof.goal='gain';S.prof.target=99;return [a,metaDe(addDays(today(),-1)).k];})()`); ok(m12[0] === m12[1], '12 cambiar el objetivo cambia ayer: ' + J(m12));
ok(await ev(p, `(function(){var c={ses:[{_id:'q'}],_del:{'act:q':5}};de1417(c);return c._del['ses:q'];})()`) === 5, '12 lo borrado en la 1.417 no se borra'); ok(!p.errs.length, '12 errores: ' + p.errs.join(' | '));
await b.close(); console.log(fallas.map(x => '✘ ' + x).join('\n') || 'hoy-historial: todo bien'); process.exit(fallas.length ? 1 : 0);
