// Suplementos: tarjeta para marcarlos en Hoy, el último cambio gana entre equipos y se borra el que se tocó.
// Uso: node tests/medianos-suplementos.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const TRES = [{ n: 'Magnesio', t: '08:00' }, { n: 'Omega 3', t: '' }, { n: 'Suplemento de nombre larguísimo con calcio, zinc y colágeno', t: '21:30' }];
async function abrir(st = {}, width = 390) {
  const p = await (await b.newContext({ viewport: { width, height: 844 }, timezoneId: 'America/Bogota' })).newPage();
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.route('**/*', r => r.request().url() === 'http://localhost/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.abort());
  await p.addInitScript(s => { Object.defineProperty(navigator, 'webdriver', { get: () => true }); if (!localStorage.getItem('mt-state')) localStorage.setItem('mt-state', JSON.stringify(s)); },
    { _t: Date.now(), uid: 'u1', onb: true, lang: 'es', units: 'met', name: 'M', legal: true, prof: { h: 168, age: 35, sex: 'F', act: 1.375, goal: 'lose', rate: .5, target: 60 }, weights: [{ d: '2026-10-01', kg: 72 }], tr: { stage: 'none' }, ...st });
  await p.goto('http://localhost/'); await p.waitForFunction(() => window.__ev && document.querySelector('nav,.nav,[data-tab]')); return p;
}
const ev = (p, c) => p.evaluate(c => window.__ev(c), c), J = JSON.stringify;

/* ---------- 1) Tarjeta en Hoy ---------- */
for (const [lang, w, tit] of [['es', 320, 'Suplementos de hoy'], ['en', 390, 'Today’s supplements'], ['pt', 430, 'Suplementos de hoje']]) {
  const p = await abrir({ lang, supp: TRES }, w);
  const q = await p.evaluate(() => [...document.querySelectorAll('[data-supp]')].map(x => { const r = x.getBoundingClientRect(); return { h: r.height, der: r.right, ap: x.getAttribute('aria-pressed'), t: x.closest('.card').innerText }; }));
  ok(q.length === 3 && q.every(x => x.h >= 43.9 && x.der <= w && x.ap === 'false' && x.t.includes(tit)), `Tarjeta en Hoy (${lang}, ${w} px): ` + J(q));
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `La tarjeta desborda a ${w} px`);
  if (q.length) { const c = p.locator('[data-supp="Magnesio"]'); await c.click();
    ok(await c.getAttribute('aria-pressed') === 'true' && await ev(p, `suppDone('Magnesio')`), 'El toque no marca');
    await c.click(); ok(await c.getAttribute('aria-pressed') === 'false' && !await ev(p, `suppDone('Magnesio')`), 'El segundo toque no desmarca'); }
  ok(!p.errs.length, 'Excepciones: ' + p.errs);
}
let p = await abrir(); ok(!await p.locator('[data-supp]').count() && !(await p.locator('body').innerText()).includes('Suplementos de hoy'), 'Sin suplementos no debe haber tarjeta');

/* ---------- 2) El último cambio gana ---------- */
// N = equipo actual (marca con syMarca al guardar); V = versión publicada antes: une listas, no conoce suppT y sube si ve diferencias
const r = await ev(p, `(function(){var D='2026-12-11',C=function(o){return JSON.parse(JSON.stringify(o));},Z=function(x){return ((x.suppLog||{})[D]||[]).slice().sort().join();},
  pon=function(x,n,si,t){var l=x.suppLog[D]=(x.suppLog[D]||[]).filter(function(y){return y!==n;});if(si)l.push(n);x._t=t;syMarca(x,null,t);return x;},
  base=function(L){var x={_t:100,onb:true,meals:[],water:{},waterT:{},waterX:{},suppLog:{}};x.suppLog[D]=L;SY_AJ.forEach(function(k){x[k]=null;});syMarca(x,null,100);return x;},o={};
  var a=pon(base(['X']),'X',0,200),b=base(['X']);b._t=999;o.desmarca=[Z(syFusion(a,b)),Z(syFusion(b,a))];
  pon(b,'X',0,1000);pon(b,'X',1,1001);o.remarca=[Z(syFusion(a,b)),Z(syFusion(b,a))];
  var c=pon(base([]),'X',1,200),d=pon(base([]),'Y',1,201);o.ambos=[Z(syFusion(c,d)),Z(syFusion(d,c))];
  // convivencia con una versión anterior: [hora del desmarcado, hora de V, ¿V la marcó?, ¿V arrastra suppT?]
  var orden=function(x){return JSON.stringify(x,function(k,v){if(v&&typeof v==='object'&&!Array.isArray(v)){var q={};Object.keys(v).sort().forEach(function(z){if(z!=='_t'&&z!=='_kt')q[z]=v[z];});return q;}return v;});};
  var vUne=function(a,b){a=C(a);b=C(b);var n=b._t>a._t,r=n?b:a,o=n?a:b,l={};[o,r].forEach(function(x){for(var d in x.suppLog)x.suppLog[d].forEach(function(n){l[d]=l[d]||[];if(l[d].indexOf(n)<0)l[d].push(n);});});r.suppLog=l;r._t=Math.max(a._t,b._t);return r;};
  o.vieja=[[200,150,0,0],[200,150,0,1],[200,400,0,1],[200,400,1,0],[200,400,1,1],[9000,400,1,0],[9000,400,0,0]].map(function(q){
    var N=pon(base(['X','Z']),'X',0,q[0]),V=base(q[2]?['Z']:['X','Z']);V.suppLog[D]=q[2]?['Z','X']:['Z','X'];V._t=q[1];if(!q[3])delete V.suppT;N._t=Math.min(q[0],300);
    var nube=C(V),sub=0,ult=0;for(var i=1;i<9;i++){var c=C(nube);syMarca(c,null,500);var m=syFusion(N,c);if(syCan(m)!==syCan(c)){nube=C(m);sub++;ult=i;}N=m;
      var v=vUne(V,nube);if(orden(v)!==orden(nube)){nube=C(v);sub++;ult=i;}V=v;}
    return {q:q,N:Z(N),V:Z(V),sub:sub,ult:ult};});
  var e=base([]),t=Date.now();e.suppLog={'2020-01-01':['X'],'2020-01-02':[]};e.suppT={'2020-01-03 X':-5};e._t=t;syMarca(e,null,t);o.viejos=[e.suppLog,e.suppT];
  var f=syFusion(a,b);o.estable=syCan(syFusion(f,f))===syCan(f);return o;})()`);
ok(J(r.desmarca) === '["",""]', 'Lo desmarcado vuelve desde otro equipo: ' + J(r.desmarca));
ok(J(r.remarca) === '["X","X"]', 'Volver a marcar después debe ganar: ' + J(r.remarca));
ok(J(r.ambos) === '["X,Y","X,Y"]', 'Dos equipos marcan distinto: deben quedar ambos: ' + J(r.ambos));
for (const x of r.vieja) { ok(x.ult <= 2 && x.sub <= 3, 'Bucle de subidas con una versión anterior: ' + J(x)); ok(x.N === x.V && (!x.q[2] || x.N === 'X,Z'), 'Con una versión anterior se pierde una marca o no convergen: ' + J(x)); }
ok(J(r.viejos) === '[{},{}]', 'Quedan datos de más de 800 días: ' + J(r.viejos)); ok(r.estable, 'Unir dos veces lo mismo cambia algo');

/* ---------- 3) Borrar con la lista abierta mientras llega la nube ---------- */
p = await abrir({ supp: [{ n: 'Fibra', t: '08:00' }, { n: 'Magnesio', t: '08:00' }, { n: 'Omega 3', t: '08:00' }] });
await ev(p, `modal='supp';render()`);
await ev(p, `(function(){var c=JSON.parse(JSON.stringify(S)),s=syMarca(c,null,Date.now());c.supp.shift();c._t=Date.now()+5;syMarca(c,s,c._t);syAplicar(c);})()`); // otro equipo borró «Fibra»
await p.locator('.sheet li', { hasText: 'Magnesio' }).locator('[data-del=supp]').click(); await p.waitForTimeout(450); await p.click('[data-act=delok]');
ok(await ev(p, `S.supp.map(function(s){return s.n;}).join()`) === 'Omega 3', 'Se borró el suplemento equivocado: queda ' + await ev(p, `S.supp.map(function(s){return s.n;}).join()`));
ok(!p.errs.length, 'Excepciones: ' + p.errs);
/* ---------- 4) El mismo suplemento dos veces al día: cada toma se marca aparte ---------- */
p = await abrir({ supp: [{ n: 'Magnesio', t: '08:00' }] });
for (const h of ['21:00', '23:00']) { await ev(p, `modal='supp';render()`); await p.fill('#sp-n', 'Magnesio'); await p.fill('#sp-t', h); await p.click('[data-act=suppadd]'); }
ok(await ev(p, `S.supp.map(function(s){return s.n+s.t;}).join()`) === 'Magnesio08:00,Magnesio (2)21:00,Magnesio (3)23:00', 'Repetidos sin numerar: ' + await ev(p, `JSON.stringify(S.supp)`));
await ev(p, `modal=null;render()`); await p.locator('[data-supp="Magnesio"]').click();
ok(await ev(p, `[suppDone('Magnesio'),suppDone('Magnesio (2)')].join()`) === 'true,false', 'Marcar la toma de la mañana marca la de la noche');
ok(await ev(p, `(S.lang='en',TS('Magnesio (2)'))`) === 'Magnesium (2)', 'El repetido no se traduce'); await ev(p, `S.lang='es'`);
ok(!p.errs.length, 'Excepciones: ' + p.errs);
await b.close();
if (fallas.length) { console.error('✘ Suplementos: ' + fallas.length + ' falla(s)\n' + fallas.join('\n')); process.exit(1); }
console.log('✔ Suplementos: tarjeta en Hoy, gana el último cambio entre equipos y se borra el que se tocó.');
