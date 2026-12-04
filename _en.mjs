import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const demo=JSON.parse(readFileSync('/home/claude/mi-tracker/tests/estado-demo.json','utf8'));
const b=await chromium.launch({executablePath:process.env.CHROME});
const ESP=/\b(Agregar|Guardar|Comidas|Editar|Porción|Calorías|Sueño|Agua|Medidas|Ayuno|Dosis|registrar|Toca|Hoy|Perfil|Progreso|Borrar|Eliminar|hábitos|Cómo|Comida|Síntoma|Síntomas|Inventario|Deposición|Suplementos|Aplicación|Métrico|Oscuro|Sistema|Rehacer|semana|días|Muy mal|Bien|Excelente|Abdomen|Muslo|Brazo|Cintura|Cadera|Vaso|Botella|litro|pluma|restantes|Caduca|Hora|Fecha|Nota|Intensidad|Tipo|Nombre|Elige|cuántas|Últimos|Pecho|Cuello|Pantorrilla|Muñeca|Antebrazo|de hoy|Mañana|Noche|Tarde)\b/;
for (const L of ['en','pt']) {
  const ctx=await b.newContext({viewport:{width:412,height:915},timezoneId:'America/Bogota'});
  await ctx.addInitScript(s=>{if(!sessionStorage.x){localStorage.setItem('mt-state',s);sessionStorage.x=1}},JSON.stringify({...demo,lang:L}));
  const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
  await pg.goto('file:///home/claude/mi-tracker/www/index.html'); await pg.waitForTimeout(900);
  for (const m of ['meal','dose','weight','sym','water','sleep','inv','meas','bowel','supp','fast']) {
    await pg.evaluate(()=>[...document.querySelectorAll('button[data-m=menu]')].filter(e=>e.offsetParent)[0].click()); await pg.waitForTimeout(250);
    await pg.evaluate(m=>[...document.querySelectorAll('.sheet [data-m='+m+'], [data-m='+m+'].act')].filter(e=>e.offsetParent)[0].click(),m); await pg.waitForTimeout(350);
    const sp=await pg.evaluate(re=>{const R=new RegExp(re);const r=[...document.querySelectorAll('.sheet')].filter(e=>e.offsetParent).pop()||document.body;return [...new Set((r.innerText+'\n'+[...r.querySelectorAll('[placeholder]')].map(e=>e.placeholder).join('\n')).split('\n').map(x=>x.trim()).filter(x=>x&&R.test(x)))].slice(0,8)},ESP.source);
    if(sp.length) console.log(L,'modal',m,JSON.stringify(sp));
    await pg.screenshot({path:`/home/claude/auditoria/qa/cap/${L}-${m}.png`});
    await pg.evaluate(()=>{const c=[...document.querySelectorAll('[data-close]')].filter(x=>x.offsetParent)[0];c&&c.click()}); await pg.waitForTimeout(200);
  }
  // sub-pestañas del plan
  await pg.evaluate(()=>document.querySelector('nav button[data-tab=plan]').click()); await pg.waitForTimeout(300);
  for (const sub of ['trat','menu','ayuno']) { const ok=await pg.evaluate(s=>{const e=[...document.querySelectorAll('button')].find(b=>b.dataset&&Object.values(b.dataset).includes(s));if(e){e.click();return Object.keys(e.dataset).join()}return null},sub); await pg.waitForTimeout(500);
    const sp=await pg.evaluate(re=>{const R=new RegExp(re);return [...new Set(document.body.innerText.split('\n').map(x=>x.trim()).filter(x=>x&&R.test(x)))].slice(0,8)},ESP.source);
    console.log(L,'plan/'+sub,'(boton:'+ok+')',sp.length?JSON.stringify(sp):'sin español'); }
  console.log(L,'errores:',errs.length?errs:'ninguno');
  await ctx.close();
}
// Terminar ayuno desde Plan › Ayuno
const ctx=await b.newContext({viewport:{width:412,height:915},timezoneId:'America/Bogota'});
await ctx.addInitScript(s=>{if(!sessionStorage.x){localStorage.setItem('mt-state',s);sessionStorage.x=1}},JSON.stringify(demo));
const pg=await ctx.newPage(); await pg.clock.install({time:new Date('2026-12-04T20:30:00-05:00')});
await pg.goto('file:///home/claude/mi-tracker/www/index.html'); await pg.waitForTimeout(900);
await pg.evaluate(()=>[...document.querySelectorAll('button[data-m=menu]')].filter(e=>e.offsetParent)[0].click()); await pg.waitForTimeout(250);
await pg.evaluate(()=>document.querySelector('.sheet [data-m=fast], .act[data-m=fast]').click()); await pg.waitForTimeout(300);
await pg.evaluate(()=>document.querySelector('[data-fh="16"]').click()); await pg.waitForTimeout(300);
const st1=await pg.evaluate(()=>JSON.parse(localStorage.getItem('mt-state')).fast);
await pg.clock.fastForward('03:00:00');
await pg.evaluate(()=>[...document.querySelectorAll('button[data-m=menu]')].filter(e=>e.offsetParent)[0].click()); await pg.waitForTimeout(250);
await pg.evaluate(()=>document.querySelector('.sheet [data-m=fast], .act[data-m=fast]').click()); await pg.waitForTimeout(300);
const muestraCurso=await pg.evaluate(()=>/Terminar|en curso|Llevas|Estás en ayuno/.test(document.querySelector('.sheet').innerText));
await pg.evaluate(()=>document.querySelector('[data-fh="16"]').click()); await pg.waitForTimeout(300);
const st2=await pg.evaluate(()=>JSON.parse(localStorage.getItem('mt-state')));
console.log('ayuno inicial',JSON.stringify(st1),'| modal muestra el ayuno en curso tras 3 h:',muestraCurso,'| tras tocar 16 h otra vez:',JSON.stringify(st2.fast),'reinició:',st2.fast.st!==st1.st,'fastLog:',JSON.stringify(st2.fastLog));
await pg.clock.fastForward('17:00:00');
await pg.evaluate(()=>document.querySelector('nav button[data-tab=plan]').click()); await pg.waitForTimeout(300);
await pg.evaluate(()=>{const e=[...document.querySelectorAll('button')].find(b=>Object.values(b.dataset).includes('ayuno'));e&&e.click()}); await pg.waitForTimeout(400);
const tx=await pg.evaluate(()=>document.body.innerText.match(/.{0,40}(Terminar ayuno|NaN).{0,40}/g));
await pg.evaluate(()=>document.querySelector('[data-act=faststop]').click()); await pg.waitForTimeout(300);
console.log('plan/ayuno:',JSON.stringify(tx),'fastLog tras terminar:',JSON.stringify(await pg.evaluate(()=>JSON.parse(localStorage.getItem('mt-state')).fastLog)));
await b.close();
