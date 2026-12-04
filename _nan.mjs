import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const demo=JSON.parse(readFileSync('/home/claude/mi-tracker/tests/estado-demo.json','utf8'));
const b=await chromium.launch({executablePath:process.env.CHROME});
const casos={
 'sin pesos':{...demo,weights:[]},
 'meta = peso actual = inicial':{...demo,weights:[{d:'2026-12-02',kg:70}],prof:{...demo.prof,target:70}},
 'un solo peso igual meta, goal keep':{...demo,weights:[{d:'2026-12-04',kg:70}],prof:{...demo.prof,target:70,goal:'keep'}},
 'subir peso (gain)':{...demo,weights:[{d:'2026-11-01',kg:55},{d:'2026-12-04',kg:56}],prof:{...demo.prof,target:62,goal:'gain',rate:0.25}},
 'ritmo 0':{...demo,prof:{...demo.prof,rate:0}},
 'pesos mismo día x2 + medidas vacías':{...demo,weights:[{d:'2026-12-04',kg:80},{d:'2026-12-04',kg:80}],meas:[{d:'2026-12-04'}]},
 'sueño 0 min y ayuno 0 h':{...demo,sleep:[{d:'2026-12-04',bed:'06:30',wake:'06:30',min:0,aw:0,q:3,h:[]}],fastLog:[{d:'2026-12-04',h:0,g:16}]},
 'imperial + pt':{...demo,units:'imp',lang:'pt'},
 'comida con k=0':{...demo,meals:[{d:'2026-12-04',t:'20:00',n:'agua',k:0,p:0,c:0,f:0,fi:0}]},
};
for (const [n,s] of Object.entries(casos)) {
  const ctx=await b.newContext({viewport:{width:412,height:915},timezoneId:'America/Bogota'});
  await ctx.addInitScript(s=>{if(!sessionStorage.x){localStorage.setItem('mt-state',s);sessionStorage.x=1}},JSON.stringify(s));
  const pg=await ctx.newPage(); const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
  await pg.clock.install({time:new Date('2026-12-04T20:30:00-05:00')});
  await pg.goto('file:///home/claude/mi-tracker/www/index.html'); await pg.waitForTimeout(900);
  const raro=new Set();
  const scan=async w=>{for(const x of await pg.evaluate(()=>{const t=document.body.innerText+' '+[...document.querySelectorAll('[style]')].map(e=>e.getAttribute('style')).join(' ');return t.match(/.{0,35}(NaN|Infinity|undefined|null%|-0 )\b.{0,25}/g)||[]}))raro.add(w+': '+x.replace(/\n/g,' '));};
  for (const t of ['inicio','plan','progreso','perfil']) { await pg.evaluate(t=>document.querySelector('nav button[data-tab='+t+']').click(),t); await pg.waitForTimeout(400); await scan(t);
    if(t==='plan') for(const sub of ['menu','ayuno']){await pg.evaluate(s=>{const e=[...document.querySelectorAll('button')].find(b=>Object.values(b.dataset).includes(s));e&&e.click()},sub);await pg.waitForTimeout(400);await scan('plan/'+sub);} }
  for (const m of ['meals','sleep','weight','meas']) { await pg.evaluate(()=>document.querySelector('nav button[data-tab=inicio]').click()); await pg.waitForTimeout(200);
    await pg.evaluate(m=>{const e=[...document.querySelectorAll('[data-m='+m+']')].filter(e=>e.offsetParent)[0]; if(e)e.click(); else {document.querySelector('button[data-m=menu]').click();}},m); await pg.waitForTimeout(300);
    if(m==='meas'){await pg.evaluate(()=>{const e=document.querySelector('.sheet [data-m=meas]');e&&e.click()});await pg.waitForTimeout(300);}
    await scan('modal '+m); await pg.evaluate(()=>{const c=[...document.querySelectorAll('[data-close]')].filter(x=>x.offsetParent)[0];c&&c.click()}); }
  console.log('['+n+']', errs.length?'ERRORES: '+errs.join(' ; '):'sin errores', raro.size?'| RARO: '+JSON.stringify([...raro].slice(0,6)):'| sin NaN');
  await ctx.close();
}
await b.close();
