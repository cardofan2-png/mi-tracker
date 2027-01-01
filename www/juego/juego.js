'use strict';
// ---------- Textos es/en/pt ----------
const T={
es:{sigue:'En pausa. Toca para seguir',salir:'Conoce MokiFit',volver:'Volver a MokiFit',firma:'Moki mejora contigo.',record:'Récord',racha:'Racha (días)',tocar:'Toca para empezar',trajes:'Trajes de Moki',otra:'Otra vez',inicio:'Inicio',gotasPartida:'Premio (gotas)',
 nuevo:'¡Nuevo récord!',cerca:n=>`¡A ${n} de tu récord!`,pasos:n=>`Moki avanzó ${n} baldosas contigo.`,perfecto:'¡Perfecto!',combo:n=>`Combo x${n}`,mundos:['Parque','Playa','Nieve','Noche'],llega:m=>`Mundo: ${m}`,bandera:'¡Pasaste tu bandera!',lejos:n=>`Tu bandera ahora está en la baldosa ${n}.`,haciaEsc:'Escudo',cinco:'¡5 giros perfectos! +1 escudo',
 misiones:['Junta {n} gotas de agua','Haz {n} giros perfectos','Llega a {n} puntos en una partida','Recoge {n} frutas','Avanza {n} baldosas con Moki'],
 mision:'Misión del día',hecha:'Meta ✓',premioM:n=>`Misión cumplida: +${n} gotas`,diario:(d,n)=>`Día ${d} de racha: +${n} gotas`,
 siestaProt:'Una siesta de Moki cuidó tu racha',tienes:n=>`Tienes ${n} gotas`,unidad:'gotas',usar:'Usar',puesto:'Puesto',
 siestaT:'Moki se toma una siesta',siestaM:'Ya jugaste 5 partidas con premio hoy. Mañana Moki te espera con gotas nuevas. ¿Un vaso de agua mientras tanto?',
 siestaOk:'Listo, hasta mañana',siestaSeguir:'Seguir jugando (sin gotas)',sinGotas:'Hoy ya no suma gotas; mañana sí',escudo:'Escudo: Moki se salvó',iman:'Imán activado',bono:n=>n===1?'Tus hábitos de hoy: +1 escudo':`Tus hábitos de hoy: +${n} escudos`,aVib:'Vibración',aSnd:'Sonido',aX:'Cerrar',
 skins:{base:'Moki',gorra:'Gorra',banda:'Banda',bufanda:'Bufanda',gafas:'Gafas',capa:'Capa'}},
en:{sigue:'Paused. Tap to continue',salir:'Discover MokiFit',volver:'Back to MokiFit',firma:'Moki gets better with you.',record:'Best',racha:'Streak (days)',tocar:'Tap to start',trajes:"Moki's outfits",otra:'Play again',inicio:'Home',gotasPartida:'Reward (drops)',
 nuevo:'New best!',cerca:n=>`${n} away from your best!`,pasos:n=>`Moki crossed ${n} tiles with you.`,perfecto:'Perfect!',combo:n=>`Combo x${n}`,mundos:['Park','Beach','Snow','Night'],llega:m=>`World: ${m}`,bandera:'You passed your flag!',lejos:n=>`Your flag is now on tile ${n}.`,haciaEsc:'Shield',cinco:'5 perfect turns! +1 shield',
 misiones:['Collect {n} water drops','Make {n} perfect turns','Reach {n} points in one run','Pick up {n} fruits','Cross {n} tiles with Moki'],
 mision:"Today's mission",hecha:'Goal ✓',premioM:n=>`Mission done: +${n} drops`,diario:(d,n)=>`Day ${d} streak: +${n} drops`,
 siestaProt:'A Moki nap protected your streak',tienes:n=>`You have ${n} drops`,unidad:'drops',usar:'Wear',puesto:'Wearing',
 siestaT:'Moki is taking a nap',siestaM:'You played 5 rewarded runs today. Tomorrow Moki has new drops for you. How about a glass of water in the meantime?',
 siestaOk:'OK, see you tomorrow',siestaSeguir:'Keep playing (no drops)',sinGotas:'No more drops today — back tomorrow',escudo:'Shield: Moki is safe',iman:'Magnet on',bono:n=>n===1?"Today's habits: +1 shield":`Today's habits: +${n} shields`,aVib:'Vibration',aSnd:'Sound',aX:'Close',
 skins:{base:'Moki',gorra:'Cap',banda:'Headband',bufanda:'Scarf',gafas:'Glasses',capa:'Cape'}},
pt:{sigue:'Em pausa. Toque para continuar',salir:'Conheça o MokiFit',volver:'Voltar ao MokiFit',firma:'O Moki melhora com você.',record:'Recorde',racha:'Sequência (dias)',tocar:'Toque para começar',trajes:'Roupas do Moki',otra:'De novo',inicio:'Início',gotasPartida:'Prêmio (gotas)',
 nuevo:'Novo recorde!',cerca:n=>`Faltam ${n} para o seu recorde!`,pasos:n=>`O Moki avançou ${n} blocos com você.`,perfecto:'Perfeito!',combo:n=>`Combo x${n}`,mundos:['Parque','Praia','Neve','Noite'],llega:m=>`Mundo: ${m}`,bandera:'Você passou da sua bandeira!',lejos:n=>`Sua bandeira agora está no bloco ${n}.`,haciaEsc:'Escudo',cinco:'5 curvas perfeitas! +1 escudo',
 misiones:['Junte {n} gotas de água','Faça {n} curvas perfeitas','Chegue a {n} pontos numa partida','Pegue {n} frutas','Avance {n} blocos com o Moki'],
 mision:'Missão do dia',hecha:'Meta ✓',premioM:n=>`Missão cumprida: +${n} gotas`,diario:(d,n)=>`Dia ${d} de sequência: +${n} gotas`,
 siestaProt:'Uma soneca do Moki protegeu sua sequência',tienes:n=>`Você tem ${n} gotas`,unidad:'gotas',usar:'Usar',puesto:'Usando',
 siestaT:'O Moki vai tirar uma soneca',siestaM:'Você jogou 5 partidas com prêmio hoje. Amanhã o Moki te espera com gotas novas. Um copo de água enquanto isso?',
 siestaOk:'Ok, até amanhã',siestaSeguir:'Continuar jogando (sem gotas)',sinGotas:'Sem gotas pelo resto do dia; amanhã tem mais',escudo:'Escudo: o Moki se salvou',iman:'Ímã ativado',bono:n=>n===1?'Seus hábitos de hoje: +1 escudo':`Seus hábitos de hoje: +${n} escudos`,aVib:'Vibração',aSnd:'Som',aX:'Fechar',
 skins:{base:'Moki',gorra:'Boné',banda:'Faixa',bufanda:'Cachecol',gafas:'Óculos',capa:'Capa'}}};
// Dentro de la app (marco con ?app=1) llegan el idioma y la apariencia; en la web se usa el idioma elegido en mokifit.com
const Q=new URLSearchParams(location.search),APP=Q.get('app')==='1'&&parent!==window,tiene=l=>Object.prototype.hasOwnProperty.call(T,l);
let guardado='';try{guardado=localStorage.getItem('mf-lang')}catch(e){}
const LG=[Q.get('lang'),APP?'':guardado,(navigator.language||'').slice(0,2)].find(tiene)||'es',L=T[LG];
if(LG==='pt'&&Q.get('gata')==='1'){const g=s=>typeof s==='string'?s.replace(/\b(O|o|do) Moki\b/g,(m,a)=>({O:'A',o:'a',do:'da'})[a]+' Moki'):s;for(const k in L)if(k!=='firma'){const f=L[k];L[k]=typeof f==='function'?(...a)=>g(f(...a)):Array.isArray(f)?f.map(g):g(f)}} // la gata, en femenino; la firma no cambia
document.documentElement.lang=LG;document.title='Moki Pasos · '+{es:'El juego de MokiFit',en:'The MokiFit game',pt:'O jogo do MokiFit'}[LG];if(/^(dark|light)$/.test(Q.get('tema')))document.documentElement.dataset.theme=Q.get('tema');
if(APP){document.documentElement.style.setProperty('--st','0px');document.documentElement.style.setProperty('--sb','0px');/* la app ya deja el margen de la muesca */L.salir=L.volver;document.getElementById('bSalir').onclick=e=>{e.preventDefault();try{parent.dispatchEvent(new Event('mokijuego'))}catch(x){}}}
if(!navigator.vibrate)document.getElementById('bVib').classList.add('hide'); // iPhone: la web no puede vibrar
document.querySelectorAll('[data-t]').forEach(e=>e.textContent=L[e.dataset.t]);document.querySelectorAll('[data-a]').forEach(e=>e.setAttribute('aria-label',L[e.dataset.a]));

// ---------- Guardado (seguro si falla) ----------
const KEY='mt-juego';
const DEF={best:0,lejos:0,gems:0,skins:['base'],skin:'base',streak:{n:0,last:''},naps:{week:'',used:0},mission:{date:'',p:0,done:false},rewarded:{date:'',n:0},set:{vib:true,snd:true}};
const clone=o=>JSON.parse(JSON.stringify(o));let S;try{S=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){S={}}
if(!S||typeof S!=='object'||Array.isArray(S))S={};for(const k in DEF)if(S[k]===null||typeof S[k]!==typeof DEF[k]||Array.isArray(DEF[k])!==Array.isArray(S[k]))S[k]=clone(DEF[k]);
const num=x=>Number.isFinite(+x)?Math.max(0,+x):0;S.best=num(S.best);S.gems=num(S.gems);S.lejos=Math.floor(num(S.lejos));S.bank=Math.min(4,Math.max(0,+S.bank||0));if(!S.bono||typeof S.bono!=='object')S.bono=null;else S.bono.n=Math.min(4,Math.max(0,+S.bono.n||0));if(!S.skins.includes(S.skin))S.skin='base';S.mission.p=+S.mission.p||0;S.streak.n=+S.streak.n||0;S.naps.used=+S.naps.used||0;S.rewarded.n=+S.rewarded.n||0;
// mt-: «Borrar mis datos» de la app también borra el juego
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const dk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>dk(new Date());
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const weekKey=()=>{const d=new Date();const j=new Date(d.getFullYear(),0,1);return d.getFullYear()+'-'+Math.floor(((d-j)/864e5+j.getDay())/7)};

// Misión del día (rota por fecha). ponytail: 5 misiones fijas; ampliar la lista cuando haga falta variedad
const MIS=[{k:'gotas',n:25},{k:'perf',n:8},{k:'pts',n:120},{k:'frutas',n:10},{k:'pasos',n:200}];
const misIdx=()=>{const d=new Date();return (d.getFullYear()*372+d.getMonth()*31+d.getDate())%MIS.length};
const MREWARD=30;
function misionTxt(){const m=MIS[misIdx()];if(S.mission.date!==today())S.mission={date:today(),p:0,done:false};
  const pct=Math.min(100,S.mission.p/m.n*100);
  return `<b>${L.mision}</b>${S.mission.done?`<span class="ok">${L.hecha}</span>`:''}<br>${L.misiones[misIdx()].replace('{n}',m.n)} · ${Math.min(S.mission.p,m.n)}/${m.n}<div class="bar"><i style="width:${pct}%"></i></div>`}

// Racha amable: 2 siestas por semana la protegen; nunca hay castigo
function streakShown(){const st=S.streak;if(!st.last)return 0;const g=daysBetween(st.last,today());if(S.naps.week!==weekKey())return g<=3?st.n:0;return g-1<=2-S.naps.used?st.n:0}
function checkIn(){const t=today();const st=S.streak;if(st.last===t||st.last&&daysBetween(st.last,t)===-1)return; // viaje al oeste: no se pierde la racha
  if(S.naps.week!==weekKey())S.naps={week:weekKey(),used:0};
  const gap=st.last?daysBetween(st.last,t):0;
  if(gap===1)st.n++;
  else if(gap>1&&gap-1<=2-S.naps.used&&st.n>0){S.naps.used+=gap-1;st.n++;toast(L.siestaProt)}
  else st.n=1;
  st.last=t;const bonus=10+Math.min(st.n,3)*5;S.gems+=bonus;save();
  setTimeout(()=>toast(L.diario(st.n,bonus)),st.n>1&&gap>1?2600:0)}

// ---------- Sonido y vibración ----------
let AC=null;
function beep(f,d=.08,type='sine',v=.08){if(!S.set.snd)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(AC.destination);
  g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.start();o.stop(AC.currentTime+d)}catch(e){}}
const vib=p=>{if(S.set.vib)try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};

// ---------- Canvas ----------
const quieto=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
let W,H,DPR,TW,TH,DEPTH;
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// Mundos: cada baldosa lleva los colores del suyo (se ve venir el siguiente) y el cielo se funde al llegar. Con apariencia oscura se empieza por la noche
const MU=[{a:'#BDEBFF',b:'#E9FBE0',t:'#8EDB6B',l:'#5DAE48',r:'#458F3A'},{a:'#7FD6F7',b:'#FFF1C9',t:'#FFE3A0',l:'#E8B45E',r:'#CE9442'},
 {a:'#A9C8F5',b:'#F3F8FF',t:'#FFFFFF',l:'#B9CFEE',r:'#94B2DD'},{a:'#1B1450',b:'#4B2FB8',t:'#9A84FF',l:'#5B3DF5',r:'#3F27BD'}],LARGO=60;
let noche0=0;const mundoDe=k=>(Math.floor(k/LARGO)+noche0)%4;
function readColors(){noche0=css('--bg').toUpperCase()!=='#FAF7F2'?3:0}
const mez=(a,b,p)=>'rgb('+[1,3,5].map(n=>{const x=parseInt(a.substr(n,2),16);return Math.round(x+(parseInt(b.substr(n,2),16)-x)*p)})+')';
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);
  const s=Math.max(.75,Math.min(1.25,Math.min(W,H)/420));TW=72*s;TH=TW/2;DEPTH=26*s;readColors()}
addEventListener('resize',resize);resize();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',readColors);

// ---------- Mundo ----------
// Rejilla isométrica: dir 0 avanza en i (arriba-derecha), dir 1 en j (arriba-izquierda)
let path,map,G;
const key=(i,j)=>i+','+j;
function addTile(i,j,corner){const t={i,j,k:path.length?path[path.length-1].k+1:0,corner,fall:0,item:null,deco:0,dd:0};path.push(t);map.set(key(i,j),t);return t}
function genSeg(){const last=path[path.length-1];G.genDir^=1;
  const sc=G.tilesRun;const mx=Math.max(3,6-Math.floor(sc/60)),mn=sc>150?1:2;
  let len=mn+Math.floor(Math.random()*(mx-mn+1));
  if(len>1&&Math.random()<.7){last.deco=1+Math.floor(Math.random()*2);last.dd=G.genDir^1} // adorno más allá de la esquina
  let i=last.i,j=last.j;
  for(let n=0;n<len;n++){if(G.genDir===0)i++;else j++;const t=addTile(i,j,false);
    if(t.k>6&&t.k!==G.meta&&Math.random()<.33){const r=Math.random();t.item=r<.6?'gota':r<.9?'fruta':(Math.random()<.5?'escudo':'iman')}}
  path[path.length-1].corner=true}
function newWorld(){path=[];map=new Map();
  G={state:'ready',p:{i:0,j:0},dir:0,genDir:0,v:3.2,t:0,score:0,tilesRun:0,lastK:0,combo:1,perf:0,gotas:0,frutas:0,shield:0,magnet:0,seg:0,dio:false,gracia:0,cielo:1,antes:0,meta:S.lejos,
     fallV:0,fallY:0,rot:0,fallT:0,shake:0,cam:{x:0,y:0},ay:.36,parts:[],trail:[],bob:0,rewarded:true};
  for(let n=0;n<4;n++)addTile(n,0,false);path[3].corner=true;G.genDir=0;
  while(path.length<70)genSeg();
  const m=scr(0,0);G.cam.x=m.x;G.cam.y=m.y}
const scr=(i,j)=>({x:(i-j)*TW/2,y:-(i+j)*TH/2});

// ---------- Moki de la app (16 cuadros de «trotar»; gata si la usuaria es mujer) ----------
// Para rehacer la tira: 16 cuadros de www/moki/trotar(F).webp a 182×221. CAB = cuánto se mueve la cabeza en cada cuadro, para que el traje la siga
const GATA=Q.get('gata')==='1',spr=new Image();spr.onload=()=>{if(!$('skinsOv').classList.contains('hide'))renderSkins()};
const CAB=GATA?[[0,0],[0,1],[-1,4],[0,8],[1,9],[1,6],[1,4],[-1,2],[-2,1],[-3,3],[-3,6],[-2,8],[0,9],[2,5],[2,2],[1,0]]:[[0,0],[-1,1],[0,4],[1,6],[2,5],[3,2],[2,-1],[1,-3],[0,-2],[-1,0],[0,3],[1,6],[3,6],[3,4],[2,1],[1,0]];
function drawMoki(c,x,y,s,skin,face,t,q){ // s = alto total en px; (x,y) = piso; q = cuadro
  if(!spr.naturalWidth){const v=s/60;c.fillStyle='#FF8A5B';c.beginPath();c.ellipse(x,y-14*v,11*v,14*v,0,0,7);c.ellipse(x,y-38*v,12*v,10*v,0,0,7);c.moveTo(x-11*v,y-40*v);c.lineTo(x-10*v,y-56*v);c.lineTo(x-2*v,y-46*v);c.moveTo(x+11*v,y-40*v);c.lineTo(x+10*v,y-56*v);c.lineTo(x+2*v,y-46*v);c.fill();return} // mientras carga la imagen, una silueta
  const u=s/170,[dx,dy]=CAB[q];c.save();c.translate(x,y);c.scale(face*u,u);c.translate(-70,-163);c.lineCap='round';
  const hx=dx-(GATA?4:0),cab=f=>{c.save();c.translate(hx,dy);f();c.restore()},raya=(col,w,...p)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(p[0],p[1]);c.quadraticCurveTo(p[2],p[3],p[4],p[5]);c.stroke()};
  if(skin==='capa')cab(()=>{const o=Math.sin(t*8)*4;c.fillStyle='#CCFF00';c.strokeStyle='#1F1B2E';c.lineWidth=2;c.beginPath();c.moveTo(88,52);c.quadraticCurveTo(50,62,22+o,112+o);c.quadraticCurveTo(44,112,66,122-o);c.lineTo(90,60);c.closePath();c.fill();c.stroke()});
  c.drawImage(spr,q*182,0,182,221,0,0,140,170);
  if(skin==='capa')cab(()=>raya('#CCFF00',5,73,51,86,58,99,52));
  if(skin==='bufanda')cab(()=>{raya('#D9468F',10,72,50,86,58,101,50);raya('#D9468F',8,76,54,66,66,62+Math.sin(t*9)*3,82)});
  if(skin==='banda')cab(()=>{raya('#CCFF00',6,69,25,88,17,105,21);raya('#1F1B2E',1.2,69,21.5,88,13.5,104,17.5)});
  if(skin==='gorra')cab(()=>{c.fillStyle='#5B3DF5';c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();c.moveTo(70,22);c.bezierCurveTo(70,0,106,-2,107,18);c.quadraticCurveTo(88,15,70,22);c.fill();c.stroke();raya('#3F27BD',5,92,17,108,14,124,20);c.fillStyle='#fff';c.font='700 11px "Plus Jakarta Sans",Inter,sans-serif';c.textAlign='center';c.translate(89,15);c.scale(face,1);c.fillText('MF',0,0)});
  if(skin==='gafas')cab(()=>{raya('#1F1B2E',2.5,72,29,82,29,90,29);c.fillStyle='#1F1B2E';c.beginPath();c.ellipse(93,31,8,6.5,0,0,7);c.ellipse(105,29.5,3.6,5.6,0,0,7);c.fill();c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.ellipse(90,29,2.4,1.6,-.5,0,7);c.fill()});
  c.restore()}

// ---------- Objetos ----------
function drawItem(type,x,y,s){ctx.save();ctx.translate(x,y);const u=s/20;
  ctx.fillStyle='rgba(255,255,255,.92)';ctx.beginPath();if(type==='gota'){ctx.moveTo(0,-15*u);ctx.bezierCurveTo(8*u,-5*u,10.5*u,0,10.5*u,3*u);ctx.arc(0,3*u,10.5*u,0,Math.PI);ctx.bezierCurveTo(-10.5*u,0,-8*u,-5*u,0,-15*u)}else ctx.arc(0,type==='iman'?-1*u:0,type==='fruta'?10.5*u:13*u,0,7);ctx.fill(); // borde claro: se distinguen en todos los mundos
  if(type==='gota'){ctx.fillStyle='#2F80ED';ctx.beginPath();ctx.moveTo(0,-12*u);ctx.bezierCurveTo(6*u,-4*u,8*u,0,8*u,3*u);ctx.arc(0,3*u,8*u,0,Math.PI);ctx.bezierCurveTo(-8*u,0,-6*u,-4*u,0,-12*u);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.6)';ctx.beginPath();ctx.ellipse(-3*u,2*u,1.8*u,3*u,-.4,0,7);ctx.fill()}
  else if(type==='fruta'){ctx.fillStyle='#E8452C';ctx.beginPath();ctx.arc(0,0,8*u,0,7);ctx.fill();ctx.fillStyle='#7A4B2A';ctx.fillRect(-.8*u,-12*u,1.6*u,5*u);
    ctx.fillStyle='#1E9E5A';ctx.beginPath();ctx.ellipse(4*u,-10*u,4*u,2*u,-.5,0,7);ctx.fill();ctx.fillStyle='rgba(255,255,255,.4)';ctx.beginPath();ctx.arc(-3*u,-3*u,2.2*u,0,7);ctx.fill()}
  else if(type==='escudo'){ctx.fillStyle='#1E9E5A';ctx.beginPath();ctx.moveTo(0,-11*u);ctx.lineTo(9*u,-7*u);ctx.lineTo(9*u,0);ctx.quadraticCurveTo(8*u,8*u,0,11*u);ctx.quadraticCurveTo(-8*u,8*u,-9*u,0);ctx.lineTo(-9*u,-7*u);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=2*u;ctx.beginPath();ctx.moveTo(-4*u,0);ctx.lineTo(-1*u,3*u);ctx.lineTo(5*u,-4*u);ctx.stroke()}
  else{ctx.strokeStyle='#5B3DF5';ctx.lineWidth=4*u;ctx.beginPath();ctx.arc(0,0,7*u,Math.PI,0);ctx.stroke();ctx.fillStyle='#D9468F';ctx.fillRect(-9*u,0,4*u,4*u);ctx.fillRect(5*u,0,4*u,4*u)}
  ctx.restore()}

// ---------- Baldosa isométrica ----------
function drawTile(x,y,a,m=MU[0],z=1,h=DEPTH){ctx.globalAlpha=a;const w=TW/2*z,g=TH/2*z;
  ctx.fillStyle=m.l;ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x,y+g);ctx.lineTo(x,y+g+h);ctx.lineTo(x-w,y+h);ctx.closePath();ctx.fill();
  ctx.fillStyle=m.r;ctx.beginPath();ctx.moveTo(x+w,y);ctx.lineTo(x,y+g);ctx.lineTo(x,y+g+h);ctx.lineTo(x+w,y+h);ctx.closePath();ctx.fill();
  ctx.fillStyle=m.t;ctx.strokeStyle=m.l;ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(x,y-g);ctx.lineTo(x+w,y);ctx.lineTo(x,y+g);ctx.lineTo(x-w,y);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.globalAlpha=1}
const pol=(c,...p)=>{ctx.fillStyle=c;ctx.beginPath();for(let q=0;q<p.length;q+=2)ctx.lineTo(p[q],p[q+1]);ctx.fill()},ova=(c,x,y,r,r2=r)=>{ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,r,r2,0,0,7);ctx.fill()},caja=(c,...p)=>{ctx.fillStyle=c;ctx.fillRect(...p)};
const ADORNO=[ // por mundo: alto, bajo
  [()=>{caja('#7A4B2A',-3,-16,6,18);ova('#2F9E4B',0,-30,17,19);ova('#54C06A',-5,-35,8,9)},()=>{ova('#3BAA55',-6,-4,10,9);ova('#54C06A',6,-5,11,10);ova('#FF6FA8',-7,-7,2.5);ova('#fff',7,-9,2.5);ova('#FFD23F',1,-3,2.5)}],
  [()=>{const c=ctx;c.lineCap='round';c.strokeStyle='#A8713E';c.lineWidth=5;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(3,-20,8,-38);c.stroke();c.strokeStyle='#23A05B';c.lineWidth=6;for(const [p,q] of [[-14,-34],[-8,-50],[14,-54],[30,-44],[26,-30]]){c.beginPath();c.moveTo(8,-39);c.quadraticCurveTo((8+p)/2,q-6,p,q);c.stroke()}},
   ()=>{caja('#fff',-1.5,-32,3,32);pol('#FF5C5C',-22,-24,-7,-36,0,-38,0,-24);pol('#fff',-9,-24,-3,-37,3,-37,9,-24);pol('#FF5C5C',9,-24,3,-37,8,-36,22,-24)}],
  [()=>{caja('#7A5A45',-3,-8,6,10);pol('#2E7D6B',-17,-6,0,-30,17,-6);pol('#3C9681',-13,-20,0,-42,13,-20);pol('#fff',-6,-32,0,-42,6,-32,0,-29)},()=>{ova('#fff',0,-7,11);ova('#fff',0,-22,8);ova('#1F1B2E',-3,-24,1.3);ova('#1F1B2E',3,-24,1.3);pol('#FF8A5B',0,-22,8,-20,0,-19);caja('#5B3DF5',-7,-17,14,4)}],
  [()=>{caja('#2A1C7A',-2,-34,4,36);ova('rgba(204,255,0,.25)',0,-38,15);ova('#CCFF00',0,-38,7)},()=>{pol('#C9BDFF',-8,0,-4,-24,2,0);pol('#EDE8FF',0,2,6,-32,11,0)}]];
function drawCielo(w,time,al){ctx.globalAlpha=al*.75;const n=quieto?0:time;
  if(w<2)for(let q=0;q<4;q++){const x=(q*137+n*7)%(W+140)-70,y=90+q*H*.21;ova('#fff',x,y,34,12);ova('#fff',x+14,y-9,18,13)}
  else{ctx.globalAlpha=al;for(let q=0;q<34;q++)ova(w===2?'#fff':'#E8E1FF',(q*97.3)%W,w===2?(q*61+n*(22+q%5*7))%H:(q*53.7)%H,w===2?2+q%3:1+q%3*.6);
    if(w===3){const x=W-62,y=150;ctx.fillStyle='#FFF3C4';ctx.beginPath();ctx.arc(x,y,26,-1.1,2.7);ctx.quadraticCurveTo(x+6,y+4,x+11.8,y-23.2);ctx.fill()}}
  ctx.globalAlpha=1}

// ---------- UI ----------
const $=id=>document.getElementById(id);
let toastT;function toast(m){const e=$('toast');e.textContent=m;e.classList.toggle('alto',!G||G.state!=='run');e.classList.remove('hide');e.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>{if(G&&G.state==='pausa'){e.textContent=L.sigue;return}e.style.opacity=0;setTimeout(()=>e.classList.add('hide'),300)},2300)}
function hud(){$('gems').textContent=S.gems;const es=G.shield+(G.state==='ready'?S.bank||0:0);$('shields').textContent=es;$('shieldPill').style.opacity=es?1:.4;$('score').textContent=G.score;
  const cb=$('combo');document.body.classList.toggle('osc',mundoDe(G.lastK)===3);
  if(G.combo>1&&G.state==='run'){cb.firstChild.textContent=L.combo(G.combo)+(G.dio?'':' · '+L.haciaEsc+' '+Math.min(5,G.seg)+'/5');cb.classList.remove('hide')}else cb.classList.add('hide')}
function showStart(){$('start').classList.remove('hide');$('over').classList.add('hide');$('score').classList.add('hide');
  $('sBest').textContent=S.best;$('sStreak').textContent=streakShown();$('sMision').innerHTML=misionTxt();
  $('bVib').classList.toggle('off',!S.set.vib);$('bSnd').classList.toggle('off',!S.set.snd);$('bVib').setAttribute('aria-pressed',S.set.vib);$('bSnd').setAttribute('aria-pressed',S.set.snd);hud()}
const SKINS=[['base',0],['gorra',40],['banda',80],['bufanda',140],['gafas',220],['capa',320]];
function renderSkins(){$('kGems').textContent=L.tienes(S.gems);const box=$('skinList');box.innerHTML='';
  SKINS.forEach(([id,cost])=>{const own=S.skins.includes(id);const b=document.createElement('button');b.className='skin'+(S.skin===id?' on':'');
    const cc=document.createElement('canvas');cc.width=128;cc.height=128;const c2=cc.getContext('2d');drawMoki(c2,64,170,172,id,1,0,0);
    b.appendChild(cc);b.insertAdjacentHTML('beforeend',`${L.skins[id]}<em>${S.skin===id?L.puesto:own?L.usar:cost+' '+L.unidad}</em>`);
    if(!own&&S.gems<cost)cc.style.opacity=.45;
    b.onclick=()=>{if(own){S.skin=id}else if(S.gems>=cost){S.gems-=cost;S.skins.push(id);S.skin=id;beep(880,.12);vib([20,30,20])}else return;save();renderSkins();hud()};
    box.appendChild(b)})}

// ---------- Bucle ----------
let overT;function start(){clearTimeout(overT);$('pausa').classList.add('hide');$('over').classList.add('hide');checkIn();if(S.rewarded.date!==today())S.rewarded={date:today(),n:0};
  G.rewarded=S.rewarded.n<5;if(S.bank){G.shield+=S.bank;S.bank=0;save()}if(!G.rewarded)setTimeout(()=>toast(L.sinGotas),2700);
  $('start').classList.add('hide');$('over').classList.add('hide');$('score').classList.remove('hide');G.state='run';beep(520,.06);hud()}
function turn(){const fi=Math.round(G.p.i),fj=Math.round(G.p.j);const t=map.get(key(fi,fj));
  if(G.tilesRun<2||G.t<G.gracia&&!(t&&t.corner&&t.k!==G.pk))return; // doble toque al empezar o toque tardío tras un rescate; una esquina nueva siempre se puede girar
 
  const along=G.dir===0?Math.abs(G.p.i-fi):Math.abs(G.p.j-fj);
  if(G.dir===0)G.p.i=fi;else G.p.j=fj; // ajusta al centro de la baldosa
  G.dir^=1;G.bob=1;
  if(t&&t.corner&&along<.3&&t.k!==G.pk){G.pk=t.k;G.combo=Math.min(5,G.combo+1);G.perf++;G.seg++;G.score+=G.combo;vib([25,30,25]);beep([523,587,659,784,880,1047,1175,1319][Math.min(8,G.seg)-1],.2,'triangle');
    burst(G.p.i,G.p.j,'#5B3DF5',8);if(G.seg===5&&!G.dio){G.dio=true;G.shield++;toast(L.cinco)}else if(G.combo>=3&&$('toast').classList.contains('hide'))toast(L.perfecto); // sin tapar otro aviso
    misAdd('perf',1)}
  else{G.combo=1;G.seg=0;beep(440,.04)}
  hud()}
function misAdd(k,n){if(S.mission.date!==today())S.mission={date:today(),p:0,done:false};const m=MIS[misIdx()];if(m.k!==k||S.mission.done)return;
  if(k==='pts')S.mission.p=Math.max(S.mission.p,n);else S.mission.p+=n;
  if(S.mission.p>=m.n){S.mission.done=true;S.gems+=MREWARD;toast(L.premioM(MREWARD));vib([40,40,40,40,80])}save()}
function burst(i,j,col,n){const s=scr(i,j);for(let k=0;k<n;k++){const a=Math.random()*Math.PI*2,sp=60+Math.random()*120;G.parts.push({x:s.x,y:s.y-TH*.6,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-80,life:.5,col})}}
function collect(t){const it=t.item;t.item=null;
  if(it==='gota'){G.gotas++;G.score+=1*G.combo;burst(t.i,t.j,'#2F80ED',12);beep(980,.05);vib(15);misAdd('gotas',1)}
  else if(it==='fruta'){G.frutas++;G.score+=2*G.combo;burst(t.i,t.j,'#E8452C',12);beep(780,.06);vib(15);misAdd('frutas',1)}
  else if(it==='escudo'){G.shield++;burst(t.i,t.j,'#1E9E5A',14);beep(600,.1,'triangle');vib(20)}
  else{G.magnet=6;toast(L.iman);burst(t.i,t.j,'#5B3DF5',14);beep(700,.1,'triangle');vib(20)}
  hud()}
function fall(){
  if(G.shield>0){G.shield--;const t=path.find(x=>x.k===G.lastK);const nx=path.find(x=>x.k===G.lastK+1);
    G.p.i=t.i;G.p.j=t.j;G.dir=nx&&nx.i>t.i?0:1;if(t.corner)G.pk=t.k;G.combo=1;G.seg=0;G.gracia=G.t+.25;toast(L.escudo);vib([30,30,30]);beep(500,.12,'triangle');hud();return}
  G.state='fall';G.fallV=-260;G.fallY=0;G.fallT=0;G.shake=.2;vib(120);beep(220,.25,'sawtooth',.05)}
function gameOver(){G.state='over';$('toast').classList.add('hide');const prev=S.best;const nuevo=G.score>prev;if(nuevo)S.best=G.score;const lejos=G.tilesRun>S.lejos;if(lejos)S.lejos=G.tilesRun;
  let ganadas=0;if(G.rewarded){ganadas=G.gotas+G.frutas;S.gems+=ganadas;S.rewarded.n++}
  misAdd('pts',G.score);misAdd('pasos',G.tilesRun);save();
  $('oScore').textContent=G.score;$('oNew').textContent=nuevo&&prev>0?L.nuevo:'';
  $('oMsg').textContent=(!nuevo&&prev-G.score<=10&&prev-G.score>0?L.cerca(prev-G.score)+' ':'')+(lejos&&G.meta?L.lejos(G.tilesRun):L.pasos(G.tilesRun));
  $('oBest').textContent=S.best;$('oGems').textContent=ganadas;$('oMision').innerHTML=misionTxt();
  $('score').classList.add('hide');$('combo').classList.add('hide');
  S.played={date:today(),n:S.played&&S.played.date===today()?num(S.played.n):0};S.played.n++;save();
  overT=setTimeout(()=>{if(S.played.n>=5&&S.played.n%5===0)$('pausa').classList.remove('hide');else $('over').classList.remove('hide');G.fin=performance.now()},200);hud()}

let last=performance.now();
function frame(now){const dt=Math.max(0,Math.min(.033,(now-last)/1000));last=now;update(dt);render(now/1000);requestAnimationFrame(frame)}
function update(dt){G.t+=dt;G.bob=Math.max(0,G.bob-dt*5);G.cielo=Math.min(1,G.cielo+dt*1.2);
  if(G.state==='run'){G.v=Math.min(7,3.2+G.tilesRun*.012);
    if(G.dir===0)G.p.i+=G.v*dt;else G.p.j+=G.v*dt;
    const t=map.get(key(Math.round(G.p.i),Math.round(G.p.j)));
    if(!t)fall();
    else{if(t.k>G.lastK){const w=mundoDe(G.lastK);G.tilesRun+=t.k-G.lastK;G.score+=t.k-G.lastK;G.lastK=t.k;
        if(mundoDe(t.k)!==w){G.antes=w;G.cielo=0;toast(L.llega(L.mundos[mundoDe(t.k)]));beep(880,.3,'triangle')}
        if(G.meta>4&&t.k===G.meta+1){toast(L.bandera);burst(t.i,t.j,'#CCFF00',26);beep(1047,.4,'triangle')}}
      if(t.item)collect(t);
      if(G.magnet>0){G.magnet-=dt;for(let d=1;d<=3;d++){const n=path.find(x=>x.k===t.k+d);if(n&&n.item&&(n.item==='gota'||n.item==='fruta'))collect(n)}}
      while(path[path.length-1].k-t.k<60)genSeg();
      while(path.length&&path[0].k<t.k-25){map.delete(key(path[0].i,path[0].j));path.shift()}
      if(G.combo>1)G.trail.push({i:G.p.i,j:G.p.j,life:.35,c:G.combo})}
    hud()}
  if(G.state==='fall'){G.fallT+=dt;G.fallV+=2400*dt;G.fallY+=G.fallV*dt;G.rot+=dt*6;if(G.fallT>.4)gameOver()}
  for(const t of path)if(t.k<G.lastK-2)t.fall+=dt;
  G.parts=G.parts.filter(p=>(p.life-=dt)>0);for(const p of G.parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=500*dt}
  let ay=.62;if(G.state==='ready'){const y=$('start').firstElementChild.getBoundingClientRect().top;if(y>110)ay=Math.min(.36,(y-TH-10)/H);else if(!y)ay=.36} // al inicio, Moki queda por encima de la tarjeta
  else if(G.state==='over')ay=.36;
  G.ay+=(ay-G.ay)*Math.min(1,dt*4);G.trail=G.trail.filter(p=>(p.life-=dt)>0);G.shake=Math.max(0,G.shake-dt);
  const m=scr(G.p.i,G.p.j);G.cam.x+=(m.x-G.cam.x)*Math.min(1,dt*6);G.cam.y+=(m.y-G.cam.y)*Math.min(1,dt*6)}
function render(time){const w=mundoDe(G.lastK),A=MU[G.cielo<1?G.antes:w],B=MU[w],g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,mez(A.a,B.a,G.cielo));g.addColorStop(1,mez(A.b,B.b,G.cielo));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  if(G.cielo<1)drawCielo(G.antes,time,1-G.cielo);drawCielo(w,time,G.cielo);
  ctx.save();const sh=G.shake>0?(Math.random()-.5)*12:0;ctx.translate(W/2-G.cam.x+sh,H*G.ay-G.cam.y+sh*.5);
  for(let n=path.length-1;n>=0;n--){const t=path[n];const s=scr(t.i,t.j);const fy=t.fall>0?600*t.fall*t.fall:0;const a=Math.max(0,1-t.fall*1.6);
    if(s.y+fy-G.cam.y+H*G.ay<-TH*2||s.y-G.cam.y+H*G.ay>H+DEPTH+TH)continue;if(a<=0)continue;
    const m=MU[mundoDe(t.k)];
    if(t.deco){const o=t.dd?scr(t.i,t.j+2):scr(t.i+2,t.j),u=TW/72;drawTile(o.x,o.y+fy,a,m,.8,DEPTH*.6);ctx.save();ctx.globalAlpha=a;ctx.translate(o.x,o.y+fy);ctx.scale(u,u);ADORNO[mundoDe(t.k)][t.deco-1]();ctx.restore()}
    drawTile(s.x,s.y+fy,a,m);
    if(G.meta>4&&t.k===G.meta){ctx.save();ctx.globalAlpha=a;ctx.translate(s.x,s.y+fy);ctx.scale(TW/72,TW/72);ctx.fillStyle='#fff';ctx.fillRect(-3,-61,6,62);ctx.fillStyle='#1F1B2E';ctx.fillRect(-1.5,-59,3,59);ctx.strokeStyle='#fff';ctx.lineWidth=2;pol('#5B3DF5',2,-60,47,-47,2,-33);ctx.closePath();ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='left';ctx.font='700 13px "Plus Jakarta Sans",Inter,sans-serif';ctx.fillText(t.k,5,-42);ctx.restore()}
    if(t.item)drawItem(t.item,s.x,s.y-TH*.55+Math.sin(time*4+t.k)*3,TW*.32)}
  for(const p of G.trail){const s=scr(p.i,p.j);ctx.globalAlpha=p.life*2;ctx.fillStyle=p.c>=4?'#D9468F':'#5B3DF5';ctx.beginPath();ctx.arc(s.x,s.y-4,TW*.08*p.life*3,0,7);ctx.fill()}
  ctx.globalAlpha=1;
  const m=scr(G.p.i,G.p.j);const face=G.dir===0?1:-1;
  const alto=TW*1.35,q=Math.floor(G.t*(G.state==='run'?18:G.state==='ready'&&!quieto?8:0))%16;
  if(G.state==='fall'){ctx.save();ctx.globalAlpha=Math.max(0,1-G.fallT/.4);ctx.translate(m.x,m.y+G.fallY);ctx.rotate(G.rot*face*.3);drawMoki(ctx,0,0,alto,S.skin,face,time,q);ctx.restore()}
  else if(G.state!=='over')drawMoki(ctx,m.x,m.y-G.bob*6,alto,S.skin,face,time,q);
  if(G.shield>0&&G.state!=='fall'&&G.state!=='over'){ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(m.x,m.y-TW*.6,TW*.6,TW*.76,0,0,7);ctx.stroke();ctx.strokeStyle='#1E9E5A';ctx.lineWidth=2.5;ctx.stroke()}
  if(G.magnet>0&&G.state==='run'){ctx.strokeStyle='rgba(91,61,245,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(m.x,m.y-TW*.35,TW*.6+Math.sin(time*8)*3,0,7);ctx.stroke()}
  for(const p of G.parts){ctx.globalAlpha=p.life*2;ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(p.x,p.y,3,0,7);ctx.fill()}
  ctx.globalAlpha=1;ctx.restore()}

// ---------- Entrada ----------
function tap(e){if(e.target.closest('button,a,.card'))return;e.preventDefault?.();
  if(G.state==='ready'&&!$('start').classList.contains('hide')){start();return}
  if(G.state==='pausa')sigue();else if(G.state==='run')turn();
  else if(G.state==='over'&&!$('over').classList.contains('hide')&&$('skinsOv').classList.contains('hide')&&performance.now()-G.fin>500)again()} // al terminar, tocar fuera de la tarjeta juega otra vez (medio segundo después, para alcanzar a ver el resultado)
// Al salir de la app a mitad de partida, queda en pausa hasta el próximo toque
function sigue(){G.state='run';$('toast').classList.add('hide');hud()}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(G.state==='run')G.state='pausa'}else if(G.state==='pausa'){toast(L.sigue);clearTimeout(toastT)}});
addEventListener('pointerdown',tap,{passive:false});
addEventListener('keydown',e=>{if(G.state!=='run'&&e.target.closest&&e.target.closest('button,a'))return;if(e.repeat)return;if(e.code==='Escape'&&APP){$('bSalir').click();return}if(G.state==='pausa'&&/^(Space|Enter)$/.test(e.code)){e.preventDefault();sigue();return}if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(G.state==='run')turn();else if(G.state==='ready'&&!$('start').classList.contains('hide'))start();else if(G.state==='over'&&!$('over').classList.contains('hide')){again()}}});
function again(){newWorld();start()}
$('bPlay').onclick=start;
$('bAgain').onclick=again;
$('bHome').onclick=()=>{newWorld();showStart()};
$('bSkins').onclick=()=>{renderSkins();$('start').classList.add('hide');$('skinsOv').classList.remove('hide')};
$('bSkinsX').onclick=()=>{$('skinsOv').classList.add('hide');showStart()};
$('bVib').onclick=()=>{S.set.vib=!S.set.vib;save();showStart();vib(20)};
$('bSnd').onclick=()=>{S.set.snd=!S.set.snd;save();showStart();beep(660)};
const closePausa=()=>{$('pausa').classList.add('hide');$('over').classList.remove('hide')};
$('bOverX').onclick=()=>{newWorld();showStart()};
$('bPausaX').onclick=closePausa;$('bPausaSeguir').onclick=closePausa;
$('bPausaOk').onclick=()=>{$('pausa').classList.add('hide');newWorld();showStart()};

// Puente con la app: 1 escudo por cada 1.000 pasos del día (máx. 3) y 1 si hay agua registrada. Se puede llamar varias veces: solo entrega la diferencia
window.mokiBonus=o=>{const {pasos=0,vasos=0}=o||{};if(!S.bono||S.bono.d!==today())S.bono={d:today(),n:0};
  const n=Math.max(0,Math.min(3,Math.floor((+pasos||0)/1000)))+((+vasos||0)>0?1:0)-(+S.bono.n||0);if(n<=0)return 0;S.bono.n=(+S.bono.n||0)+n;const b=S.bank||0;S.bank=Math.min(4,b+n);save();hud();if(S.bank>b)toast(L.bono(S.bank-b));return n};

// La app cierra el juego con «Atrás» o al tocar un aviso: la partida cuenta y los escudos sin usar vuelven
window.mokiFin=()=>{if(!/run|pausa|fall/.test(G.state))return;S.bank=Math.min(4,(S.bank||0)+G.shield);if(G.tilesRun)gameOver();else save()};

addEventListener('load',()=>spr.src=GATA?'gata.webp':'moki.webp'); // después de cargar: no retrasa los escudos que entrega la app
newWorld();showStart();requestAnimationFrame(frame);
