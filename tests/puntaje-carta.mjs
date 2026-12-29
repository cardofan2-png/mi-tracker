// Puntaje del día, prioridades y carta semanal de Moki (27-dic-2026).
// Uso: node tests/puntaje-carta.mjs   (requiere playwright con chromium; FOTOS=carpeta guarda capturas)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs'; import http from 'node:http';
const W = new URL('../www/', import.meta.url);
const HTML = readFileSync(new URL('index.html', W), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; try { const c = u === '/' ? HTML : readFileSync(new URL('.' + u, W)); r.writeHead(200, { 'content-type': u === '/' ? 'text/html; charset=utf-8' : /json$/.test(u) ? 'application/json' : 'image/webp' }); r.end(c); } catch { r.writeHead(404); r.end(); } });
await new Promise(k => srv.listen(0, k)); const URLA = `http://localhost:${srv.address().port}/`, proxy = { server: 'http://127.0.0.1:9', bypass: 'localhost' };
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); }, J = JSON.stringify, FOTOS = process.env.FOTOS;
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const LUN = '2026-12-14', D = n => new Date(Date.parse(LUN + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10); // 0-6 = semana contada; 7 = lunes de la carta
const come = (n, k, p = 100) => ({ d: D(n), t: '12:40', n: 'Plato ' + n, k, p, c: 10, g: 5 }), duerme = (n, m) => ({ d: D(n), min: m, bed: '23:00', wake: '06:30' });
const BASE = { _t: Date.parse(LUN), onb: true, onbDay: D(-30), lang: 'es', units: 'met', name: 'Laura', legal: true, theme: 'light', catLvl: 9, notif: true, prof: { h: 175, age: 40, sex: 'M', act: 1.375, goal: 'lose', rate: .5, target: 70 }, weights: [{ d: D(-40), kg: 84 }, { d: D(0), kg: 77 }], tr: { stage: 'none' }, inv: {}, meals: [], doses: [], sym: [], supp: [], sleep: [], water: {}, sleepGoal: { bed: '22:30', wake: '06:30' } };
async function abre(st = {}, { dia = 7, hora = '17:00', w = 390, ls = {}, zoom } = {}) {
  const c = await b.newContext({ proxy, viewport: { width: w, height: 844 }, timezoneId: 'America/Bogota', locale: 'es-CO', reducedMotion: 'reduce' }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.clock.install({ time: new Date(D(dia) + 'T' + hora + ':00-05:00') });
  await p.addInitScript(([s, ls]) => { if (!localStorage.getItem('mt-state')) { localStorage.setItem('mt-state', s); for (const k in ls) localStorage.setItem(k, ls[k]); } }, [J({ ...BASE, ...st }), ls]);
  await p.goto(URLA); await p.waitForFunction(() => window.__ev); await p.clock.runFor(1000); if (zoom) await p.addStyleTag({ content: `html{zoom:${zoom}}` }); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c), txt = (p, s) => p.evaluate(s => (document.querySelector(s) || {}).innerText || '', s), clic = (p, s) => p.evaluate(s => document.querySelector(s).click(), s);
const cierra = async (p, m) => { ok(!p.errs.length, m + ' errores: ' + p.errs.join(' | ')); await p.context().close(); };
const foto = async (p, n) => { if (FOTOS) { await p.clock.runFor(800); await p.waitForTimeout(500); await p.screenshot({ path: `${FOTOS}/${n}.png` }); } };
const desborda = p => p.evaluate(() => { const o = [], W = innerWidth; if (document.documentElement.scrollWidth > W) o.push('página'); document.querySelectorAll('.moki *,.sheet *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -30) && !e.closest('.mk-c')) o.push(e.className || e.tagName); }); return o; });

/* 1) Fórmula */
let p = await abre({}, { hora: '12:00' });
const M = await ev(p, 'metaDe(today())'), dia = D(3), pt = async (o) => { // un día cerrado o en curso con lo que se le dé
  const d = o.hoy ? D(7) : dia; await ev(p, `S.meals=${J(o.k ? [{ d, t: '12:00', n: 'x', k: o.k, p: o.p ?? 200, c: 1, g: 1 }] : [])};S.water=${J(o.a ? { [d]: o.a * 1000 } : {})};S.sleep=${J(o.s ? [{ d, min: o.s }] : [])};S.ses=${J(o.m ? [{ _id: 'q', d, t: '10:00', a: 'caminar', m: o.m, k: 1, x: 3.8 }] : [])};localStorage.setItem('mt-pasos',${J(J(o.st ? { [d]: o.st } : {}))});0`);
  if (o.hoy) await ev(p, `localStorage.setItem('mt-pr',${J(J(o.st ? { date: d, steps: o.st, ts: 1 } : {}))});0`); return (await ev(p, `puntaje('${d}')`)).n; };
const G = M.k, full = { k: G, a: M.w, s: 450, st: 8000 };
const casos = [['perfecto', full, 100], ['sin sueño', { ...full, s: 0 }, 75], ['solo comida', { k: G }, 25], ['solo agua', { a: 3 }, null], ['vacío', {}, null], ['600 kcal, cerrado', { ...full, k: 600 }, null], ['justo 60 %', { ...full, k: Math.ceil(G * .6) }, 50], ['café en curso', { ...full, k: 60, p: 1, hoy: 1 }, 50], ['en curso perfecto', { ...full, hoy: 1 }, 100], ['30 min sin pasos', { ...full, st: 0, m: 30 }, 100]];
for (const [n, o, e] of casos) { const v = await pt(o); ok(e == null ? v === null : Math.abs(v - e) <= 1, `1 ${n}: esperaba ${e}, dio ${v}`); }
ok(await pt({ ...full, k: G * 1.4 }) >= 75 && await pt({ ...full, k: G * 1.4 }) < 90, '1 pasarse 40 % debe bajar un poco, no castigar: ' + await pt({ ...full, k: G * 1.4 }));
// Registrar nunca resta; comer más dentro de la meta nunca resta; en curso y cerrado dan lo mismo
const az = await ev(p, `(function(){var R=function(a,b){return a+Math.random()*(b-a);},mal=[],n=0,t=today(),y='${dia}',g=metaDe(y).k,pon=function(d,o){S.meals=o.k?[{d:d,k:o.k,p:o.p}]:[];S.water={};if(o.a)S.water[d]=o.a*1000;S.sleep=o.s?[{d:d,min:o.s}]:[];S.ses=o.m?[{_id:'q',d:d,t:'10:00',a:'caminar',m:o.m,k:1,x:3.8}]:[];return puntaje(d);};
 for(var i=0;i<4000;i++){var o={k:R(1,g*2),p:R(0,220),a:Math.random()<.2?0:R(0,5),s:Math.random()<.2?0:R(30,700),m:Math.random()<.3?0:Math.round(R(1,90))},r=pon(y,o),h=pon(t,o);
  if(r.n!=null){n++;if(r.n!==h.n)mal.push('cierre');if(!(r.n>=0&&r.n<=100&&r.n===Math.round(r.n)))mal.push('rango');['a','s','m'].forEach(function(k){var q=Object.assign({},o);q[k]=0;if(pon(y,q).n>r.n)mal.push('resta '+k);});var q=Object.assign({},o);q.k+=20;if(q.k<=g&&pon(y,q).n<r.n)mal.push('comer más');}
  if(o.k<g*.6&&(r.n!=null||h.n>50))mal.push('poco');}
 return {n:n,mal:mal.slice(0,5)};})()`); ok(az.n > 1500 && !az.mal.length, '1 al azar: ' + J(az));
// Datos dañados: nunca NaN
await ev(p, `S.meals=[{d:'${dia}',k:1500}];S.water={'${dia}':'x'};S.sleep=[{d:'${dia}'}];localStorage.setItem('mt-pasos','[1');0`); ok(Number.isInteger((await ev(p, `puntaje('${dia}')`)).n), '1 datos dañados'); await ev(p, `localStorage.setItem('mt-pasos','{"${dia}":"zzz"}');0`); ok(Number.isInteger((await ev(p, `puntaje('${dia}')`)).n), '1 pasos dañados');
await cierra(p, '1');

/* 2) Pasos por día: solo en este equipo, nunca en el estado que va a la nube */
p = await abre({}, { ls: { 'mt-pr': J({ date: D(7), steps: 6123, ts: 1 }) } });
ok(await ev(p, `paLee()['${D(7)}']`) === 6123, '2 no guarda los pasos de hoy'); await ev(p, `paPon({'${D(5)}':9000,'${D(-60)}':5000,'x':3});paPon({'${D(5)}':100});0`); ok(await ev(p, `pasosD('${D(5)}')===9000&&!paLee()['${D(-60)}']&&!paLee().x`), '2 pasos: mayor del día y 40 días');
await ev(p, 'save();0'); ok(!/9000|6123/.test(await ev(p, `localStorage.getItem('mt-state')`)) && await ev(p, `!SY_AJ.concat(SY_DIA,SY_ID).some(function(k){return /paso/i.test(k)&&k!=='metaPasos';})&&LOCK.indexOf('mt-pasos')>=0`), '2 los pasos del reloj no pueden ir a la cuenta');
await cierra(p, '2');

/* 3) Semana buena: carta del lunes */
const BUENA = { meals: [0, 1, 2, 3, 4, 5, 6, 7].map(n => come(n, n === 7 ? 900 : 1650, 110)), sleep: [0, 1, 2, 3, 4, 5, 6, 7].map(n => duerme(n, n === 2 ? 460 : n % 2 ? 430 : 400)), water: { [D(1)]: 2800, [D(2)]: 3000, [D(3)]: 1500, [D(4)]: 2700, [D(5)]: 900, [D(7)]: 1600 }, ses: [1, 3, 5].map(n => ({ _id: 's' + n, d: D(n), t: '18:00', a: 'caminar', m: 25, k: 90, x: 3.8 })) };
p = await abre(BUENA);
ok(/Moki te escribió/.test(await txt(p, '.moki')) && /Puntaje: vas en \d+/.test(await txt(p, '.moki')) && !/camino a/.test(await txt(p, '.moki')), '3 tarjeta: ' + await txt(p, '.moki')); await foto(p, 'hoy-carta');
await clic(p, '.moki [data-m=carta]'); let c = await txt(p, '.sheet'); await foto(p, 'carta');
ok(/Semana del 14 al 20 de diciembre/.test(c) && /Hola, Laura/.test(c) && /miércoles dormiste 7\s?h\s?40\s?min y llegaste a tu meta de agua/.test(c) && /comidas 7 días/.test(c), '3 carta: ' + c); ok(/Moki mejora contigo\./.test(c), '3 falta la frase firma');
ok((await p.$$('.cts>div')).length === 7 && (await p.$$('.ctp li')).length === 3, '3 gráfica o prioridades'); ok(!/undefined|NaN|null/.test(c), '3 texto roto');
await clic(p, '.sheet .btn[data-close]'); ok(!/te escribió/.test(await txt(p, '.moki')), '3 la carta leída sigue anunciada'); await foto(p, 'hoy');
await clic(p, '.moki .mk-f'); c = await txt(p, '.sheet'); await foto(p, 'tu-dia'); ok(/de 100, y el día sigue/.test(c) && /No mide tu salud/.test(c) && (await p.$$('.prr')).length === 3 && /de \d (días|noches)/.test(c), '3 Tu día: ' + c);
await clic(p, '[data-nv="ptno:1"]'); ok(!/de 100/.test(await txt(p, '.sheet')) && /Mostrar el puntaje/.test(await txt(p, '.sheet')), '3 no se oculta'); await clic(p, '.sheet .mx'); ok(/camino a/.test(await txt(p, '.moki')) && /Ver prioridades/.test(await txt(p, '.moki')), '3 oculto: vuelve la barra del peso'); await clic(p, '.moki .mk-f'); await clic(p, '[data-nv="ptno:0"]'); await clic(p, '.sheet .mx');
await ev(p, `nvClic(['dia','${D(4)}']);0`); ok(/Puntaje: \d+/.test(await txt(p, '#h-res')), '3 Historial sin puntaje'); await cierra(p, '3');

/* 4) Cuándo llega */
p = await abre(BUENA, { hora: '07:30' }); ok(!/te escribió/.test(await txt(p, '.moki')), '4 lunes 7:30: todavía no'); await cierra(p, '4a');
p = await abre({ ...BUENA, sleepGoal: { bed: '02:00', wake: '09:00' } }, { hora: '09:30' }); ok(!/te escribió/.test(await txt(p, '.moki')), '4 quien despierta a las 9 la recibe a las 10'); await cierra(p, '4b');
p = await abre({ ...BUENA, water: { ...BUENA.water, [D(8)]: 0 } }, { dia: 8, hora: '17:00' }); ok(!/te escribió/.test(await txt(p, '.moki')) && /sed|energía/.test(await txt(p, '.moki')), '4 martes con algo urgente: la carta espera'); await cierra(p, '4c');
p = await abre({ ...BASE, meals: [] }, {}); ok(!/te escribió/.test(await txt(p, '.moki')) && /empieza con tu primera comida/.test(await txt(p, '.moki')), '4 sin registros no hay carta'); await foto(p, 'vacio'); await clic(p, '.moki .mk-f'); ok(!(await p.$('.sheet [data-m=carta]')), '4 ofrece una carta vacía'); await cierra(p, '4d');

/* 5) Pocos datos, poca comida, malestar y bajo peso */
p = await abre({ meals: [come(1, 1500), come(3, 1500)] }); await clic(p, '.moki [data-m=carta]'); c = await txt(p, '.sheet'); await foto(p, 'pocos'); ok(/hay pocos registros/.test(c) && /Registrar una comida, 3 días/.test(c) && !(await p.$('.cts')), '5 pocos datos: ' + c); await cierra(p, '5a');
p = await abre({ meals: [0, 1, 2, 3].map(n => come(n, 500, 20)) }); await clic(p, '.moki [data-m=carta]'); c = await txt(p, '.sheet'); ok(/habla con tu médico/.test(c) && !(await p.$('.cts')), '5 comió muy poco: ' + c); ok(/1\.|Llegar a tu meta de comida/.test(await txt(p, '.ctp li')) && /meta de comida/.test(await txt(p, '.ctp li')) && !/Moverte/.test(c), '5 comió muy poco: primero la comida y nada de moverse: ' + await txt(p, '.ctp')); await cierra(p, '5b');
p = await abre({ ...BUENA, sym: [{ d: D(3), s: ['Mareo'], i: 8 }] }); ok(!(await ev(p, `prios('${D(0)}')`)).some(x => x.id === 'mover'), '5 malestar fuerte: no pedir moverse'); await cierra(p, '5c');
for (const goal of ['lose', 'keep', 'gain']) { p = await abre({ ...BUENA, prof: { ...BASE.prof, goal, target: 55 }, weights: [{ d: D(0), kg: 54 }] }); c = await txt(p, '.moki'); ok(!/Puntaje/.test(c), `5 bajo peso (${goal}) muestra puntaje`); await clic(p, '.moki .mk-f'); c = await txt(p, '.sheet'); ok(!/de 100|Moverte|puntaje/i.test(c), `5 bajo peso (${goal}): ` + c); await cierra(p, '5d'); }
// Ninguna prioridad pide comer menos, ayunar ni compensar; siempre 3, sin repetir, de 2 a 5 días
p = await abre({}); const pr = await ev(p, `(function(){var R=Math.random,mal=[];for(var i=0;i<400;i++){S.meals=[];S.sleep=[];S.water={};S.ses=[];for(var j=0;j<7;j++){var d=addDays('${D(0)}',j);if(R()<.7)S.meals.push({d:d,k:R()*3000,p:R()*200});if(R()<.6)S.water[d]=R()*4000;if(R()<.6)S.sleep.push({d:d,min:200+R()*350});if(R()<.5)S.ses.push({_id:'z'+j,d:d,t:'10:00',a:'caminar',m:10+Math.round(R()*50),k:1,x:3.8});}
 var P=prios('${D(0)}');if(P.length!==3||new Set(P.map(function(x){return x.id;})).size!==3||P.some(function(x){return !(x.v>=2&&x.v<=5)||x.a>7;}))mal.push(P);}return mal.slice(0,2);})()`); ok(!pr.length, '5 prioridades al azar: ' + J(pr)); await cierra(p, '5e');

/* 6) Aviso del lunes: uno solo, a su hora, y al tocarlo abre la carta */
p = await abre(BUENA, { dia: 9 }); await ev(p, `window.__N=[];LN={cancel:function(){return Promise.resolve();},schedule:function(o){window.__N=o.notifications;return Promise.resolve();},createChannel:function(){return Promise.resolve();},addListener:function(){return Promise.resolve();}};S.meals.push({d:today(),t:'12:00',n:'x',k:900,p:50});save();0`).catch(e => fallas.push('6 ' + e.message)); await p.clock.runFor(500);
const av = (await p.evaluate(() => (window.__N || []).filter(n => n.id === 6).map(n => [n.title, n.body, new Date(n.schedule.at).toISOString()]))); ok(J(av) === J([['Moki te escribió', 'Tu carta de la semana está lista', D(14) + 'T13:00:00.000Z']]), '6 aviso: ' + J(av));
ok(await ev(p, `alTipo({id:6})`) === 'carta', '6 tipo'); await ev(p, `alAbrir('carta');0`); ok(/Carta de Moki/.test(await txt(p, '.sheet')), '6 el aviso no abre la carta'); await cierra(p, '6');

/* 7) Idiomas, gata, 320 px, oscuro y letra grande */
for (const [n, st, o] of [['en', { lang: 'en' }, {}], ['pt', { lang: 'pt' }, {}], ['en320', { lang: 'en' }, { w: 320 }], ['pt320-gata', { lang: 'pt', prof: { ...BASE.prof, sex: 'F' } }, { w: 320 }], ['oscuro', { theme: 'dark' }, {}], ['nombre-largo', { name: 'María Fernanda de los Ángeles' }, { w: 320 }], ['letra-grande', {}, { zoom: 1.3 }], ['mantener', { prof: { ...BASE.prof, goal: 'keep', target: 77 } }, {}]]) {
  p = await abre({ ...BUENA, ...st }, o); let t = await txt(p, '.moki'), x = await desborda(p); ok(!x.length, `7 ${n} Hoy se sale: ${x}`); await foto(p, n + '-1');
  await clic(p, '.moki [data-m=carta]'); t += await txt(p, '.sheet'); x = await desborda(p); ok(!x.length, `7 ${n} carta se sale: ${x}`); await foto(p, n + '-2'); await clic(p, '.sheet .mx'); await clic(p, '.moki .mk-f'); t += await txt(p, '.sheet'); x = await desborda(p); ok(!x.length, `7 ${n} Tu día se sale: ${x}`); await foto(p, n + '-3');
  if (/^(en|pt)/.test(n)) ok(!/prioridad|semana pasada:|Puntaje|registraste|noches\b/.test(t.replace(/Semana passada|prioridades/gi, m => n[0] === 'p' ? '' : m)), `7 ${n} quedó español: ` + t); ok(!/undefined|NaN|\{\d\}/.test(t), `7 ${n} texto roto`); await cierra(p, '7 ' + n); }

/* 8) Auditoría del 27-dic: rapidez con dos años de datos, aviso ya leído, foco, ganar peso y tramos de Salud con cambio de hora */
p = await abre({ ...BUENA, ses: Array.from({ length: 370 }, (_, i) => ({ _id: 'v' + i, d: D(5 - i * 2), t: '18:00', a: 'caminar', m: 25, k: 90, x: 3.8 })), meals: Array.from({ length: 3600 }, (_, i) => come(6 - Math.floor(i / 5), 340, 20)) });
const ms = await ev(p, `(function(){var P=performance,q=[];for(var i=0;i<9;i++){var a=P.now();vInicio();q.push(P.now()-a);}return q.sort(function(a,b){return a-b;})[4];})()`); const cn = await ev(p, `(function(){var n=0,o=sesV;sesV=function(d){if(!d)n++;return o(d);};localStorage.setItem('mt-carta','${D(0)}');cartaNueva();puntaje(today());prios('${D(0)}');sesV=o;return n;})()`); ok(cn === 0, '8 el puntaje depura todos los ejercicios: ' + cn); if (process.env.FOTOS) console.log('vInicio con 2 años:', ms.toFixed(1), 'ms'); await cierra(p, '8a');
p = await abre(BUENA, { hora: '07:20' }); await ev(p, `window.__N=[];LN={cancel:function(){return Promise.resolve();},schedule:function(o){window.__N=o.notifications;return Promise.resolve();},createChannel:function(){return Promise.resolve();},addListener:function(){return Promise.resolve();}};scheduleReminders();0`); await p.clock.runFor(500); const seis = () => p.evaluate(() => (window.__N || []).filter(n => n.id === 6).map(n => new Date(n.schedule.at).toISOString()).join()); ok(await seis() === D(7) + 'T13:00:00.000Z', '8 aviso de hoy: ' + await seis());
await clic(p, '.moki .mk-f'); await clic(p, '.sheet [data-m=carta]'); await p.clock.runFor(500); ok(await seis() !== D(7) + 'T13:00:00.000Z', '8 avisa una carta ya leída'); await clic(p, '.sheet .mx'); await clic(p, '.moki .mk-f'); await clic(p, '[data-nv="ptno:1"]'); ok(await p.evaluate(() => document.activeElement.dataset.nv) === 'ptno:0', '8 se pierde el foco al ocultar'); await cierra(p, '8b');
p = await abre({ ...BUENA, prof: { ...BASE.prof, goal: 'gain', target: 85 } }); ok(await ev(p, `(function(){var g=metaDe('${D(3)}').k;S.meals=[{d:'${D(3)}',k:Math.round(g*1.08),p:300}];return sem('${D(0)}').me===1&&puntaje('${D(3)}').p[0]===1;})()`), '8 ganar peso: +8 % es cumplir'); await cierra(p, '8c');
p = await abre({}); await ev(p, `Health={readSamples:function(){var x=function(d,v,o){return {startDate:d+'T15:00:00Z',endDate:d+'T15:10:00Z',value:v,sourceId:o};};return Promise.resolve({samples:[x('${D(3)}',3000,'a'),x('${D(3)}',2000,'a'),x('${D(4)}',7000,'com.sec.android.app.shealth'),x('${D(4)}',6500,'otra')]});}};hcNo=function(){return false;};hcSinPasos=function(){return false;};paSueltos(today());0`); await p.clock.runFor(100); ok(await ev(p, `pasosD('${D(3)}')===5000&&pasosD('${D(4)}')===7000`), '8 respaldo de pasos por día: ' + J(await ev(p, 'paLee()'))); await cierra(p, '8d');
p = await abre({ meals: [0, 1, 2, 3].map(n => come(n, 500, 20)) }); await clic(p, '.moki [data-m=carta]'); const pose = await p.evaluate(() => document.querySelector('.ctf').innerHTML.replace(/\\s/g, '')); await cierra(p, '8e'); p = await abre(BUENA); await clic(p, '.moki [data-m=carta]'); ok(pose !== await p.evaluate(() => document.querySelector('.ctf').innerHTML.replace(/\\s/g, '')), '8 Moki celebra junto al aviso del médico'); ok(await p.evaluate(() => { const r = document.querySelector('.mx').getBoundingClientRect(); return document.elementFromPoint(r.left + 1, r.top + r.height / 2 ).closest('.mx') && document.elementFromPoint(r.left - 1, r.top + r.height / 2).closest('.mx'); }) != null, '8 la ✕ se toca en menos de 44 px'); await clic(p, '.sheet .mx'); await clic(p, '.moki .mk-f'); ok(await p.evaluate(() => document.querySelector('[data-nv^="ptno:"]').offsetHeight) >= 44, '8 Ocultar el puntaje mide menos de 44 px'); await cierra(p, '8f');
ok(/z>a\?\(a\+z\)\/2:a/.test(HTML), '8 los pasos se fechan por el centro del tramo');

/* 9) Escaneo del 28-dic: «Completo» con el 80 % del agua, semanas de solo ejercicio, «un paso más» que pedía menos y cartas viejas al viajar */
p = await abre({ ...BUENA, water: { [D(7)]: Math.round(M.w * 850) } }); await clic(p, '.moki .mk-f'); const fila = async n => p.evaluate(n => [...document.querySelectorAll('.ptf')].find(e => e.innerText.includes(n)).innerText, n);
ok(/Vas bien/.test(await fila('Agua')), '9 agua al 85 %: ' + await fila('Agua')); await clic(p, '.sheet .mx'); await ev(p, `S.water[today()]=${Math.ceil(M.w * 1000)};save();0`); await clic(p, '.moki .mk-f'); ok(/Completo/.test(await fila('Agua')), '9 agua completa: ' + await fila('Agua')); await cierra(p, '9a');
p = await abre({ ses: [0, 1, 2, 3, 4].map(n => ({ _id: 'e' + n, d: D(n), t: '18:00', a: 'caminar', m: 40, k: 90, x: 3.8 })) }); await clic(p, '.moki [data-m=carta]'); c = await txt(p, '.sheet'); ok(/te moviste bien/.test(c) && !/pocos registros/.test(c), '9 solo ejercicio: ' + c); await cierra(p, '9b');
const TODO = [0, 1, 2, 3, 4, 5, 6]; p = await abre({ meals: TODO.map(n => come(n, G, 200)), water: Object.fromEntries(TODO.map(n => [D(n), 4000])), sleep: TODO.map(n => duerme(n, 450)), ses: TODO.map(n => ({ _id: 't' + n, d: D(n), t: '18:00', a: 'caminar', m: 40, k: 90, x: 3.8 })) }); await clic(p, '.moki [data-m=carta]'); c = await txt(p, '.sheet'); ok(/sostenemos lo que ya te funciona\./.test(c) && !/paso pequeño/.test(c), '9 semana completa: ' + c); await cierra(p, '9c');
p = await abre({ ...BUENA, meals: [...BUENA.meals, come(-3, 1600)] }, { dia: 6, hora: '21:30', ls: { 'mt-carta': D(0) } }); ok(await ev(p, 'cartaNueva()') === null, '9 al viajar al oeste vuelve una carta anterior'); await ev(p, `cartaHtml('${D(-7)}');0`); ok(await ev(p, `localStorage.getItem('mt-carta')`) === D(0), '9 la carta leída retrocede'); await ev(p, `localStorage.setItem('mt-carta','${D(200)}');0`); ok(await ev(p, 'cartaNueva()') === D(-7), '9 con el reloj adelantado una vez, la carta no vuelve'); await cierra(p, '9d');
// Un síntoma con solo la nota no es «Sin síntomas»; y cada casilla lleva su nombre
p = await abre({ sym: [{ _id: 'n', d: D(7), t: '10:00', s: [], i: 0, note: 'Dolor en el pecho' }] }); ok(await ev(p, `!/Sin síntomas/.test(symTile()+delTxt('sym',S.sym[0]))&&/Nota/.test(symTile())`), '9 nota sin ficha: «Sin síntomas»'); await ev(p, `S.sym[0].note='';0`); ok(await ev(p, `/Sin síntomas/.test(symTile())`), '9 sin nota sí es «Sin síntomas»');
// Con solo la nota se guarda la intensidad que marcó; sin tocar la barra, 0
for (const [val, nota, i] of [[9, 'Dolor fuerte', 9], [null, 'Me siento bien', 0], [8, '', 0]]) { await ev(p, `S.sym=[];modal='sym';render();0`); if (val) await p.$eval('#f-i', (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, val); await p.fill('#f-n', nota); await clic(p, '.sheet [data-act=sym]'); const y = await ev(p, 'S.sym[0]'); ok(y && y.i === i && y.note === nota && !y.s.length, `9 intensidad con «${nota}»: ` + J(y)); }
await ev(p, `S.sym=[];modal='sym';render();0`); await clic(p, '[data-sym="Náuseas"]'); await clic(p, '.sheet [data-act=sym]'); ok(await ev(p, 'S.sym[0].i') === 5, '9 con ficha se guarda lo que muestra la barra'); await ev(p, 'modal=null;render();0');
ok(await ev(p, `field('Peso','<input class="i" id="f-w" type="text">').indexOf('<label class="l" for="f-w">')>0&&field('X','<div id="z"></div>').indexOf(' for=')<0`), '9 casillas sin nombre'); await cierra(p, '9e');

await b.close(); srv.close();
if (fallas.length) { console.error('FALLAS:\n- ' + fallas.join('\n- ')); process.exit(1); } console.log('puntaje-carta: todo bien');
