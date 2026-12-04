import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const demo=readFileSync('/home/claude/mi-tracker/tests/estado-demo.json','utf8');
const b=await chromium.launch({executablePath:process.env.CHROME});
for (const [w,off] of [[412,true],[412,false],[1440,true],[412,true],[412,true],[1440,false]]) {
  const ctx=await b.newContext({viewport:{width:w,height:900},offline:off,timezoneId:'America/Bogota'});
  await ctx.addInitScript(s=>{if(!sessionStorage.getItem('x')){localStorage.setItem('mt-state',s);sessionStorage.setItem('x',1);console.log('INYECTADO')}else console.log('NO-INYECTA')},demo);
  const pg=await ctx.newPage(); const nav=[];pg.on('console',m=>{if(/INYECT/.test(m.text()))nav.push(m.text())}); pg.on('framenavigated',()=>nav.push(Date.now()));
  await pg.goto('file:///home/claude/mi-tracker/www/index.html'); await pg.waitForTimeout(900);
  await pg.evaluate(()=>document.querySelector('nav button[data-tab=perfil]').click()); await pg.waitForTimeout(300);
  await pg.evaluate(()=>document.querySelector('[data-m=delacc]').click()); await pg.waitForTimeout(300);
  const t=await pg.evaluate(()=>(document.querySelector('.sheet')||document.body).innerText.slice(0,300));
  await pg.evaluate(()=>[...document.querySelectorAll('[data-act=delacc]')].pop().click()); await pg.waitForTimeout(1500);
  const s=await pg.evaluate(()=>localStorage.getItem('mt-state'));
  console.log(w,off?'offline':'online','eventos',nav.filter(x=>typeof x==='string').join(','),'state:',s?('onb='+JSON.parse(s).onb+' name='+JSON.parse(s).name):'null', '| modal:',t.replace(/\n/g,' / ').slice(0,200));
  await ctx.close();
}
await b.close();
