import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const APP='file:///home/claude/mi-tracker/www/index.html';
const demo=readFileSync('/home/claude/mi-tracker/tests/estado-demo.json','utf8');
const b=await chromium.launch({executablePath:process.env.CHROME});
const ctx=await b.newContext({viewport:{width:412,height:915}});
await ctx.addInitScript(s=>{if(!localStorage.getItem('mt-state'))localStorage.setItem('mt-state',s)},demo);
const pg=await ctx.newPage(); pg.on('pageerror',e=>console.log('PAGEERROR',e.message));
await pg.goto(APP); await pg.waitForTimeout(1200);
const dump=async(n)=>console.log('### '+n+'\n'+await pg.evaluate(()=>{const m=document.querySelector('.modal,.sheet,[class*=modal]');const r=m&&m.offsetParent?m:document.body;return [...r.querySelectorAll('input,select,textarea,button,[data-act],[data-m]')].filter(e=>e.offsetParent).map(e=>e.tagName+(e.type?'['+e.type+']':'')+(e.id?'#'+e.id:'')+' '+[...e.attributes].filter(a=>a.name.startsWith('data-')).map(a=>a.name+'='+a.value).join(' ')+' «'+(e.innerText||e.placeholder||e.value||'').trim().replace(/\s+/g,' ').slice(0,40)+'»').join('\n')}));
await dump('inicio');
for(const m of process.argv.slice(2)){if(m.startsWith('tab:')){await pg.evaluate(t=>document.querySelector('nav button[data-tab='+t+']').click(),m.slice(4));await pg.waitForTimeout(500);await dump(m);await pg.screenshot({path:'/home/claude/auditoria/qa/cap/x-'+m.slice(4)+'.png',fullPage:true});continue;}
if(m.startsWith('via:')){await pg.evaluate(()=>document.querySelector('[data-m=menu]').click());await pg.waitForTimeout(300);}
const mm=m.replace('via:','');await pg.evaluate(m=>{const b=[...document.querySelectorAll('[data-m="'+m+'"]')].filter(e=>e.offsetParent).pop();if(b)b.click();else console.log('no')},mm);await pg.waitForTimeout(400);await dump(m);await pg.screenshot({path:'/home/claude/auditoria/qa/cap/x-'+mm+'.png'});await pg.evaluate(()=>{const c=document.querySelector('[data-close]');c&&c.click()});await pg.waitForTimeout(200);}
await b.close();
