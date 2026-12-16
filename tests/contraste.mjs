// Prueba de contraste de MokiFit (WCAG AA): recorre pestañas y ventanas en modo oscuro y claro y
// falla si algún texto visible no se lee (menos de 4,5:1, o 3:1 en letra grande).
// Uso: node tests/contraste.mjs
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const st0 = JSON.parse(readFileSync(new URL('./estado-demo.json', import.meta.url), 'utf8'));
const b=await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const out={};
const scan=()=>{const P=c=>{const m=c.match(/[\d.]+/g);return m?m.map(Number):[0,0,0,0]};
 const L=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
 const bg=el=>{for(;el;el=el.parentElement){const s=getComputedStyle(el);if(s.backgroundImage!=='none'&&!/gradient/.test(s.backgroundImage))return null;const c=P(s.backgroundColor);if((c[3]??1)>.85&&s.backgroundColor!=='rgba(0, 0, 0, 0)')return c;}return null};
 const r=[];document.querySelectorAll('body *').forEach(e=>{const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ');if(!t)return;const rc=e.getBoundingClientRect();if(!rc.width||rc.bottom<0||rc.top>innerHeight)return;const s=getComputedStyle(e);if(s.visibility==='hidden'||+s.opacity===0)return;
  const B=bg(e);if(!B)return;const C=P(s.color);const a=C[3]??1;const F=[0,1,2].map(i=>C[i]*a+B[i]*(1-a));const l1=L(F),l2=L(B);const k=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
  const big=parseFloat(s.fontSize)>=18.66||(parseFloat(s.fontSize)>=14&&+s.fontWeight>=700);if(k<(big?3:4.5))r.push(k.toFixed(2)+' '+t.slice(0,45)+' ['+e.tagName+'.'+e.className+']');});return [...new Set(r)];};
for(const th of ['dark','light']){
 const pg=await b.newPage({viewport:{width:412,height:915}});
 const st={...st0,theme:th,iaOk2:Date.now()};
 await pg.goto(APP);
 await pg.evaluate(s=>{localStorage.setItem('mt-state',s);localStorage.setItem('mt-chat',JSON.stringify([{role:'user',content:'hola'},{role:'assistant',content:'Hola **Ricky**'}]));},JSON.stringify(st));
 await pg.reload(); await pg.waitForTimeout(700);
 await pg.evaluate(()=>{window.AIQ={max:8,usados:5,fotos:{max:2,usados:0}};window.llm=window.llm||1;});
 const go=async(n,fn)=>{await pg.evaluate(fn);await pg.waitForTimeout(350);for(let y=0;y<4;y++){out[th+' · '+n+' '+y]=await pg.evaluate(scan);await pg.mouse.wheel(0,800);await pg.waitForTimeout(150);} await pg.evaluate(()=>scrollTo(0,0));};
 for(const t of ['inicio','plan','tratamiento','ayuno','menu','progreso','perfil','ia']) await go(t,`(()=>{const x=document.querySelector('[data-tab=${t}]');x&&x.click();})()`);
 for(const m of ['menu','add','dose','water','weight']) {await go('modal-'+m,`(()=>{const x=document.createElement('button');x.dataset.m='${m}';document.querySelector('#app,body').appendChild(x);x.click();})()`);await pg.keyboard.press('Escape');await pg.evaluate(()=>{const c=document.querySelector('.sheet [data-close], [data-close]');c&&c.click();});}
 await pg.close();
}
await b.close();
const malas=[...new Set(Object.entries(out).flatMap(([k,v])=>v.map(x=>k.replace(/ \d$/,'')+': '+x)))];
if(malas.length){console.error('✘ Contraste insuficiente:\n  '+malas.join('\n  '));process.exit(1);}
console.log('✔ Contraste: todo el texto se lee en modo oscuro y claro (WCAG AA).');
