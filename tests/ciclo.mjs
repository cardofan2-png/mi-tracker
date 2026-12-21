// Prueba: ciclo menstrual (bienvenida, tarjeta en Hoy, Configuraciones, «Me llegó hoy», IA y datos dañados).
// Uso: CHROME=/ruta/chrome node tests/ciclo.mjs   (requiere playwright con chromium)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const APP = 'http://localhost/';
const HTML = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8').replace('\nfunction goalCheck(){', '\nwindow.__ev=function(c){return eval(c);};\nfunction goalCheck(){');
const ev = (p, c) => p.evaluate(c => window.__ev(c), c);
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); };
const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const menos = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const base = (extra) => ({ _t: Date.now(), onb: true, legal: true, lang: 'es', units: 'met', name: 'Ana', prof: { h: 165, age: 30, sex: 'F', act: 1.375, goal: 'lose', rate: 0.5, target: 60 }, weights: [{ d: '2026-11-01', kg: 70 }], tr: { stage: 'none' }, ...extra });
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
async function abre(estado, lang) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('ini')) { sessionStorage.setItem('ini', 1); localStorage.setItem('mt-state', s); } }, JSON.stringify(estado));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
  await p.goto(APP); await p.waitForSelector('.tiles', { timeout: 15000 }); p.errs = errs; return p;
}

// 1) Tarjeta en Hoy: día 4 de 28 → fase menstrual
let p = await abre(base({ ciclo: { on: true, last: menos(3), len: 28, dur: 5, ho: false } }));
let t = await p.textContent('.tile.cic');
ok(t.includes('Día4') && t.includes('Fase Menstrual'), 'Tarjeta: no muestra día 4 y fase menstrual (' + t + ')');
ok(t.includes('No es un método anticonceptivo'), 'Tarjeta sin aviso');
// fases por cálculo (ciclo 28, regla 5): 1-5 men, 6-12 fol, 14-16 ovu, 17-28 lut; 30 días después = regla atrasada (día 31, sin fase)
const fz = await ev(p, '[0,4,5,11,12,14,15,27,30].map(function(n){var e=cicEst({last:addDays(today(),-n),len:28,dur:5});return e.d+e.f+(e.tarde?"T":"");}).join(" ")');
ok(fz === '1men 5men 6fol 12fol 13fol 15ovu 16ovu 28lut 31lutT', 'Fases mal calculadas: ' + fz);
ok((await ev(p, 'ctx()')).includes('Ciclo menstrual'), 'La IA no recibe la fase');
// 2) Configuraciones: validación, guardar y desactivar
await p.click('[data-tab=perfil]'); await p.click('[data-act=ajustes]');
ok(await p.$('[data-m=ciclo]') !== null, 'Configuraciones no tiene la fila del ciclo');
await p.click('.srow [data-m=ciclo]'); await p.fill('#cy-len', '50'); await p.click('[data-act=ciclo]');
ok(await p.$('#cy-len') !== null && await ev(p, 'S.ciclo.len') === 28, 'Aceptó un ciclo de 50 días');
await p.fill('#cy-len', '30'); await p.check('#cy-ho'); await p.click('[data-act=ciclo]');
ok(await ev(p, 'S.ciclo.len===30&&S.ciclo.ho===true&&!modal'), 'No guardó el ciclo editado');
ok((await p.textContent('.slist')).includes('anticonceptivo hormonal'), 'La fila no refleja el cambio');
await p.click('.srow [data-m=ciclo]'); await p.uncheck('#cy-on'); await p.click('[data-act=ciclo]');
ok(await ev(p, 'S.ciclo.on===false&&!S.ciclo.last'), 'Desactivar no borra los datos');
await p.click('[data-tab=inicio]');
ok(await p.$('.tile.cic') === null, 'La tarjeta sigue con el ciclo apagado');
ok(!p.errs.length, 'Errores (1-2): ' + p.errs.join(' | '));

// 3) «Me llegó hoy» con la regla atrasada: aprende la duración real (28 y 30 → 29)
p = await abre(base({ ciclo: { on: true, last: menos(30), len: 28, dur: 5 } }));
t = await p.textContent('.tile.cic');
ok(t.includes('Tu regla lleva 2 días de retraso') && !t.includes('Fase') && !t.includes('prueba'), 'Regla 2 días tarde: título sin N o muestra fase (' + t + ')');
// 9) Título con los días reales de retraso: 0 → «debería llegar», 1 → singular; 11) «Día» encima del número; 12) anillo gris y discontinuo; subtítulo gris normal
const titulo = n => ev(p, 'S.ciclo.last=addDays(today(),-' + n + ');save();document.querySelector(".tile.cic .row>.f>b").textContent');
ok(await titulo(28) === 'Tu regla debería llegar por estos días', 'Regla del día esperado (N=0): ' + await titulo(28));
ok(await titulo(29) === 'Tu regla lleva 1 día de retraso', 'Retraso de 1 día sin singular: ' + await titulo(29));
await titulo(32);
const an = await ev(p, '(function(){var c=document.querySelector(".tile.cic .cicr circle"),s=document.querySelector(".tile.cic .row .f>div"),k=getComputedStyle(s),m=getComputedStyle(document.querySelector(".tile.cic .cicr span"));return [c.getAttribute("stroke"),!!c.getAttribute("stroke-dasharray"),getComputedStyle(c).stroke===m.color,document.querySelector(".tile.cic .cicr>div").textContent,k.fontWeight,k.color===m.color].join("|");})()');
// El aviso de retraso va en color de texto normal (no gris) para que se vea: pedido de Florence, 20-dic
ok(an === 'var(--mu)|true|true|Día33|400|false', 'Regla atrasada: anillo, «Día» o subtítulo mal: ' + an);
await ev(p, 'S.ciclo.last=addDays(today(),-30);save();0');
await p.click('[data-act=ciclohoy]');
ok(await ev(p, 'S.ciclo.last===today()&&S.ciclo.len===29'), 'Me llegó hoy no actualiza fecha y duración');
ok(await p.$('[data-act=ciclohoy]') === null || (await p.textContent('.tile.cic')).includes('Día1'), 'Tras marcar no queda en el día 1');
ok(!p.errs.length, 'Errores (3): ' + p.errs.join(' | '));
// 3a) Deshacer «Me llegó hoy»
await p.click('#toast [data-act=undo]');
ok(await ev(p, 'S.ciclo.last===addDays(today(),-30)&&S.ciclo.len===28'), 'Deshacer no devuelve la fecha y la duración');
// 3a-bis) Ciclo sin actualizar hace mucho: no insiste con el retraso; fecha imposible no da NaN
await ev(p, 'S.ciclo.last=addDays(today(),-100);save();0');
t = await p.textContent('.tile.cic');
ok(t.includes('Hace tiempo') && !t.includes('prueba'), 'Ciclo viejo: sigue avisando retraso (' + t + ')');
p = await abre(base({ ciclo: { on: true, last: '2026-00-10', len: 28, dur: 5 } }));
ok(await ev(p, 'S.ciclo.on===false') && await p.$('.tile.cic') === null, 'Fecha imposible no se apaga');

// 3b) Retraso de 3+ días: aviso de prueba de embarazo; la IA no recibe fase. Tirzepatida + anticonceptivo: aviso
p = await abre(base({ tr: { stage: 'using', med: 'Mounjaro', mg: '5', freq: 7 }, ciclo: { on: true, last: menos(33), len: 28, dur: 5, ho: false } }));
t = await p.textContent('.tile.cic');
ok(t.includes('Día34') && t.includes('Tu regla lleva 5 días de retraso') && t.includes('Si existe la posibilidad de embarazo, haz una prueba y habla con tu médico antes de tu próxima dosis.') && !/Si podrías|unos días de retraso/.test(t) && !t.includes('Fase'), 'Retraso: falta el aviso, la gramática o muestra fase (' + t + ')');
await ev(p, 'S.tr={stage:"none"};save();0'); t = await p.textContent('.tile.cic');
ok(t.includes('Si existe la posibilidad de embarazo, haz una prueba y habla con tu médico.') && !t.includes('próxima dosis'), 'Retraso sin tratamiento: aviso mal (' + t + ')'); await ev(p, 'S.tr={stage:"using",med:"Mounjaro",mg:"5",freq:7};save();0');
ok(/no asumas fase/.test(await ev(p, 'ctx()')), 'Retraso: la IA recibe una fase');
await ev(p, 'S.ciclo.ho=true;S.ciclo.last=addDays(today(),-10);save();0');
t = await p.textContent('.tile.cic');
ok(t.includes('tirzepatida') && t.includes('Días desde tu último sangrado') && !t.includes('Próxima regla'), 'Anticonceptivo + tirzepatida: textos mal (' + t + ')');
ok(t.includes('11días') && t.includes('Seguimiento informativo. No es un método anticonceptivo ni un consejo médico.') && !t.includes('Estimación por calendario'), 'Hormonal: «días» bajo el número o nota final mal (' + t + ')');
ok(await ev(p, 'var c=document.querySelector(".tile.cic .cicr circle");c.getAttribute("stroke")==="var(--mu)"&&!c.getAttribute("stroke-dasharray")'), 'Hormonal: el anillo no es gris continuo');
ok(await ev(p, 'var a=document.querySelector(".tile.cic .alert"),b=a.querySelectorAll("b");b.length===1&&/^Si tu anticonceptivo es la pastilla.*subida de dosis\.$/.test(b[0].textContent)&&/o cambiar a un método que no sea la pastilla\.$/.test(a.textContent)&&getComputedStyle(a).fontWeight==="400"'), 'Tirzepatida: negrita o texto del aviso mal');
await ev(p, 'S.ciclo.last=today();save();0'); ok((await p.textContent('.tile.cic .cicr')).trim() === '1día', 'Hormonal: 1 día no concuerda: ' + await p.textContent('.tile.cic .cicr'));
// 3c) «Activar» desde apagado: la casilla abre marcada, guarda y pide de nuevo el aviso de la IA
p = await abre(base({ iaOk2: 123, ciclo: { on: false } }));
ok(await p.$('.tile.cic') === null, 'Tarjeta con el ciclo apagado');
await p.click('[data-tab=perfil]'); await p.click('[data-act=ajustes]'); await p.click('.srow [data-m=ciclo]');
ok(await p.isChecked('#cy-on'), '«Activar» abre con la casilla desmarcada');
await p.fill('#cy-last', menos(5)); await p.click('[data-act=ciclo]');
ok(await ev(p, 'S.ciclo.on===true&&S.ciclo.last===addDays(today(),-5)&&!S.iaOk2'), 'Activar no guarda o no vuelve a pedir el aviso de IA');
ok(await ev(p, 'syKt({_t:9e12},"ciclo")===0&&syKt({_t:9e12,ciclo:{on:true}},"ciclo")===9e12'), 'Una versión sin _kt puede borrar el ciclo');
ok(!p.errs.length, 'Errores (3b-3c): ' + p.errs.join(' | '));

// 4) Hombres: ni tarjeta ni fila. Datos dañados: no tumban la app
p = await abre(base({ prof: { h: 175, age: 40, sex: 'M', act: 1.2, goal: 'lose', rate: 0.5, target: 75 }, ciclo: { on: true, last: menos(3), len: 28, dur: 5 } }));
ok(await p.$('.tile.cic') === null, 'Hombre ve la tarjeta del ciclo');
await p.click('[data-tab=perfil]'); await p.click('[data-act=ajustes]');
ok(await p.$('.srow [data-m=ciclo]') === null, 'Hombre ve la fila del ciclo');
p = await abre(base({ ciclo: { on: true, last: 'ayer', len: 99 } }));
ok(await ev(p, 'S.ciclo.on===false') && !p.errs.length, 'Ciclo dañado no se apaga o da error: ' + p.errs.join(' | '));

// 5) Bienvenida: el paso sale solo para mujeres, valida y guarda
p = await abre(base({}));
const idx = await ev(p, 'STEPS.findIndex(function(s){return s.key==="cyon";})');
ok(idx > 0 && await ev(p, 'STEPS['+(idx-1)+'].key==="sex"'), 'El paso del ciclo no va después de «¿Cómo te identificas?»');
await ev(p, 'startOnb();tmp.sex="M";0');
ok(await ev(p, '!obVisible('+idx+')'), 'El paso sale para hombres');
await ev(p, 'tmp.sex="F";step='+idx+';phase="ans";render();0');
await p.click('[data-o=si]'); await p.fill('#cy-last', menos(10)); await p.fill('#cy-len', '33');
await p.click('[data-act=langmenu]'); await p.click('[data-lang=en]');
ok(await p.inputValue('#cy-len') === '33' && await p.inputValue('#cy-last') === menos(10), 'Cambiar de idioma borra lo escrito');
await p.click('[data-act=langmenu]'); await p.click('[data-lang=es]');
await p.fill('#cy-last', menos(10)); await p.fill('#cy-len', '19');
await p.click('[data-ob="1"]');
ok(await ev(p, 'step==='+idx), 'Avanzó con un ciclo de 19 días');
await p.fill('#cy-len', '31'); await p.click('[data-ob="1"]');
ok(await ev(p, 'step>'+idx+'&&!!tmp.cyc&&tmp.cyc.len===31'), 'No avanzó con datos válidos');
await ev(p, 'finishOnb();0');

ok(await ev(p, '!!(S.ciclo&&S.ciclo.on&&S.ciclo.len===31&&S.ciclo.last==="'+menos(10)+'")'), 'Al terminar la bienvenida no queda guardado el ciclo');
await ev(p, 'startOnb();0');
ok(await ev(p, 'tmp.cyon==="si"&&tmp.cyc.len===31'), 'Rehacer el plan no trae el ciclo guardado');
await ev(p, 'tmp.cyon="na";finishOnb();0');
ok(await ev(p, 'JSON.stringify(S.ciclo)===\'{"on":false}\''), '«No aplica» guarda un dato deducido: ' + await ev(p, 'JSON.stringify(S.ciclo)'));
ok(!p.errs.length, 'Errores (5): ' + p.errs.join(' | '));

// 6b) Retraso, tirzepatida y nota en inglés y portugués; subtítulo gris normal en los tres idiomas
for (const [lg, t4, t1, emb, tz, tz2, nota] of [['es', 'Tu regla lleva 4 días de retraso', 'Tu regla lleva 1 día de retraso', 'Si existe la posibilidad de embarazo', 'durante 4 semanas al empezar y tras cada subida de dosis', 'que no sea la pastilla', 'Seguimiento informativo'],
  ['en', 'Your period is 4 days late', 'Your period is 1 day late', 'If there is any chance you are pregnant', 'for 4 weeks when you start and after each dose increase', 'a method that is not the pill', 'For information only'],
  ['pt', 'Sua menstruação está 4 dias atrasada', 'Sua menstruação está 1 dia atrasada', 'Se houver chance de gravidez', 'durante 4 semanas ao começar e após cada aumento de dose', 'um método que não seja a pílula', 'Acompanhamento informativo']]) {
  p = await abre(base({ lang: lg, ciclo: { on: true, last: menos(32), len: 28, dur: 5 } }));
  t = await p.textContent('.tile.cic');
  const st = await ev(p, 'var s=document.querySelector(".tile.cic .row .f>div"),k=getComputedStyle(s);k.fontWeight+"|"+(k.color===getComputedStyle(document.querySelector(".tile.cic .cicr span")).color)');
  ok(t.includes(t4) && t.includes(emb) && st === '400|false', lg + ': retraso de 4 días mal (' + st + ') ' + t);
  ok(await ev(p, 'S.ciclo.last=addDays(today(),-29);save();document.querySelector(".tile.cic .row>.f>b").textContent') === t1, lg + ': retraso de 1 día sin singular');
  await ev(p, 'S.tr={stage:"using",med:"Mounjaro",mg:"5",freq:7};S.ciclo.ho=true;S.ciclo.last=addDays(today(),-10);save();0'); t = await p.textContent('.tile.cic');
  ok(t.includes(tz) && t.includes(tz2) && t.includes(nota), lg + ': aviso de tirzepatida o nota hormonal mal (' + t + ')');
  ok(!p.errs.length, lg + ': errores ' + p.errs.join(' | '));
}
// 6) Inglés y portugués: la tarjeta no queda en español
for (const [lg, w] of [['en', 'Your cycle'], ['pt', 'Seu ciclo']]) {
  p = await abre(base({ lang: lg, ciclo: { on: true, last: menos(20), len: 28, dur: 5 } }));
  t = await p.textContent('.tile.cic');
  ok(t.includes(w) && !/Próxima regla|Muévete|Es normal retener/.test(t), lg + ': tarjeta sin traducir (' + t + ')');
}
// 7) Reloj atrasado: un equipo con la fecha 2 días atrás no apaga ni borra el ciclo marcado hoy en otro equipo (nube simulada)
{ let doc = null; const ini = { ...base({ ciclo: { on: true, last: menos(10), len: 28, dur: 5, ho: false } }), uid: 'u1', _t: Date.now() - 6e4 };
  const eq = async off => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(([s, off]) => { if (off) { const RD = Date; class D extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); } static now() { return RD.now() + off; } } window.Date = D; }
      if (!localStorage.getItem('mt-state')) { localStorage.setItem('mt-state', s); localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.co', uid: 'u1', tok: 't', ref: 'r', exp: Date.now() + 36e5 })); } }, [JSON.stringify(ini), off]);
    await ctx.route('**/*.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: '{}' })); await ctx.route('**/*.workers.dev/**', r => r.abort());
    await ctx.route('**/firestore.googleapis.com/**', r => { if (r.request().method() === 'PATCH') { doc = JSON.parse(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: '{}' }); }
      return doc ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) }) : r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }); });
    const q = await ctx.newPage(); q.errs = []; q.on('pageerror', e => q.errs.push(e.message));
    await q.route('http://localhost/**', r => new URL(r.request().url()).pathname === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }) : r.fulfill({ status: 404, body: '' }));
    await q.goto(APP); await q.waitForSelector('.tiles', { timeout: 15000 }); await q.waitForTimeout(1500); return q; };
  const nube = () => doc && JSON.parse(doc.fields.state.stringValue).ciclo;
  const A = await eq(0);
  await ev(A, 'S.ciclo.last=today();save();0'); await A.waitForTimeout(2500); // «Me llegó hoy» en el teléfono (en hora); sube a los 1,5 s
  ok((nube() || {}).last === hoy(), 'Reloj atrasado: la nube no recibió la fecha de hoy ' + JSON.stringify(nube()));
  const B = await eq(-2 * 864e5); await B.waitForTimeout(2500); // la tableta con la fecha 2 días atrás abre, baja, une y sube
  ok(await ev(B, '!!(S.ciclo&&S.ciclo.on&&S.ciclo.last==="' + hoy() + '")'), 'Reloj atrasado: la tableta apagó o cambió el ciclo ' + await ev(B, 'JSON.stringify(S.ciclo)'));
  await ev(B, 'S.water[today()]=250;save();0'); await B.waitForTimeout(2500); // la tableta guarda otra cosa y sube
  ok((nube() || {}).on === true && (nube() || {}).last === hoy(), 'Reloj atrasado: la nube perdió el ciclo ' + JSON.stringify(nube()));
  const tc = await B.$('.tile.cic') && await B.textContent('.tile.cic'); ok(tc && !/NaN|undefined|-\d/.test(tc), 'Reloj atrasado: sin tarjeta o con NaN: ' + tc);
  ok(!A.errs.length && !B.errs.length, 'Errores (7): ' + A.errs.concat(B.errs).join(' | ')); }
await b.close();
if (fallas.length) { console.error('FALLAS:\n- ' + fallas.join('\n- ')); process.exit(1); }
console.log('ciclo: OK (tarjeta, fases, Configuraciones, Me llegó hoy, hombres, datos dañados, bienvenida, idiomas)');
