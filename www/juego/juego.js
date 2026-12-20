'use strict';
// ---------- Textos es/en/pt ----------
const T={
es:{sigue:'En pausa. Toca para seguir',salir:'Conoce MokiFit',volver:'Volver a MokiFit',firma:'Moki mejora contigo.',record:'Récord',racha:'Racha (días)',tocar:'Toca para empezar',trajes:'Trajes de Moki',otra:'Otra vez',inicio:'Inicio',gotasPartida:'Premio (gotas)',
 nuevo:'¡Nuevo récord!',cerca:n=>`¡A ${n} de tu récord!`,pasos:n=>`Moki avanzó ${n} baldosas contigo.`,perfecto:'¡Perfecto!',combo:n=>`Combo x${n}`,
 misiones:['Junta {n} gotas de agua','Haz {n} giros perfectos','Llega a {n} puntos en una partida','Recoge {n} frutas','Avanza {n} baldosas con Moki'],
 mision:'Misión del día',hecha:'Meta ✓',premioM:n=>`Misión cumplida: +${n} gotas`,diario:(d,n)=>`Día ${d} de racha: +${n} gotas`,
 siestaProt:'Una siesta de Moki cuidó tu racha',tienes:n=>`Tienes ${n} gotas`,unidad:'gotas',usar:'Usar',puesto:'Puesto',
 siestaT:'Moki se toma una siesta',siestaM:'Ya jugaste 5 partidas con premio hoy. Mañana Moki te espera con gotas nuevas. ¿Un vaso de agua mientras tanto?',
 siestaOk:'Listo, hasta mañana',siestaSeguir:'Seguir jugando (sin gotas)',sinGotas:'Hoy ya no suma gotas; mañana sí',escudo:'Escudo: Moki se salvó',iman:'Imán activado',bono:n=>n===1?'Tus hábitos de hoy: +1 escudo':`Tus hábitos de hoy: +${n} escudos`,aVib:'Vibración',aSnd:'Sonido',aX:'Cerrar',
 skins:{base:'Moki',gorra:'Gorra',banda:'Banda',bufanda:'Bufanda',gafas:'Gafas',capa:'Capa'}},
en:{sigue:'Paused. Tap to continue',salir:'Discover MokiFit',volver:'Back to MokiFit',firma:'Moki gets better with you.',record:'Best',racha:'Streak (days)',tocar:'Tap to start',trajes:"Moki's outfits",otra:'Play again',inicio:'Home',gotasPartida:'Reward (drops)',
 nuevo:'New best!',cerca:n=>`${n} away from your best!`,pasos:n=>`Moki crossed ${n} tiles with you.`,perfecto:'Perfect!',combo:n=>`Combo x${n}`,
 misiones:['Collect {n} water drops','Make {n} perfect turns','Reach {n} points in one run','Pick up {n} fruits','Cross {n} tiles with Moki'],
 mision:"Today's mission",hecha:'Goal ✓',premioM:n=>`Mission done: +${n} drops`,diario:(d,n)=>`Day ${d} streak: +${n} drops`,
 siestaProt:'A Moki nap protected your streak',tienes:n=>`You have ${n} drops`,unidad:'drops',usar:'Wear',puesto:'Wearing',
 siestaT:'Moki is taking a nap',siestaM:'You played 5 rewarded runs today. Tomorrow Moki has new drops for you. How about a glass of water in the meantime?',
 siestaOk:'OK, see you tomorrow',siestaSeguir:'Keep playing (no drops)',sinGotas:'No more drops today — back tomorrow',escudo:'Shield: Moki is safe',iman:'Magnet on',bono:n=>n===1?"Today's habits: +1 shield":`Today's habits: +${n} shields`,aVib:'Vibration',aSnd:'Sound',aX:'Close',
 skins:{base:'Moki',gorra:'Cap',banda:'Headband',bufanda:'Scarf',gafas:'Glasses',capa:'Cape'}},
pt:{sigue:'Em pausa. Toque para continuar',salir:'Conheça o MokiFit',volver:'Voltar ao MokiFit',firma:'O Moki melhora com você.',record:'Recorde',racha:'Sequência (dias)',tocar:'Toque para começar',trajes:'Roupas do Moki',otra:'De novo',inicio:'Início',gotasPartida:'Prêmio (gotas)',
 nuevo:'Novo recorde!',cerca:n=>`Faltam ${n} para o seu recorde!`,pasos:n=>`O Moki avançou ${n} blocos com você.`,perfecto:'Perfeito!',combo:n=>`Combo x${n}`,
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
document.documentElement.lang=LG;document.title='Moki Pasos · '+{es:'El juego de MokiFit',en:'The MokiFit game',pt:'O jogo do MokiFit'}[LG];if(/^(dark|light)$/.test(Q.get('tema')))document.documentElement.dataset.theme=Q.get('tema');
if(APP){document.documentElement.style.setProperty('--st','0px');document.documentElement.style.setProperty('--sb','0px');/* la app ya deja el margen de la muesca */L.salir=L.volver;document.getElementById('bSalir').onclick=e=>{e.preventDefault();try{parent.dispatchEvent(new Event('mokijuego'))}catch(x){}}}
if(!navigator.vibrate)document.getElementById('bVib').classList.add('hide'); // iPhone: la web no puede vibrar
document.querySelectorAll('[data-t]').forEach(e=>e.textContent=L[e.dataset.t]);document.querySelectorAll('[data-a]').forEach(e=>e.setAttribute('aria-label',L[e.dataset.a]));

// ---------- Guardado (seguro si falla) ----------
const KEY='mt-juego';
const DEF={best:0,gems:0,skins:['base'],skin:'base',streak:{n:0,last:''},naps:{week:'',used:0},mission:{date:'',p:0,done:false},rewarded:{date:'',n:0},set:{vib:true,snd:true}};
const clone=o=>JSON.parse(JSON.stringify(o));let S;try{S=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){S={}}
if(!S||typeof S!=='object'||Array.isArray(S))S={};for(const k in DEF)if(S[k]===null||typeof S[k]!==typeof DEF[k]||Array.isArray(DEF[k])!==Array.isArray(S[k]))S[k]=clone(DEF[k]);
const num=x=>Number.isFinite(+x)?Math.max(0,+x):0;S.best=num(S.best);S.gems=num(S.gems);S.bank=Math.min(4,Math.max(0,+S.bank||0));if(!S.bono||typeof S.bono!=='object')S.bono=null;else S.bono.n=Math.min(4,Math.max(0,+S.bono.n||0));if(!S.skins.includes(S.skin))S.skin='base';S.mission.p=+S.mission.p||0;S.streak.n=+S.streak.n||0;S.naps.used=+S.naps.used||0;S.rewarded.n=+S.rewarded.n||0;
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
function checkIn(){const t=today();const st=S.streak;if(st.last===t)return;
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
const cv=document.getElementById('c'),ctx=cv.getContext('2d');
let W,H,DPR,TW,TH,DEPTH;
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let C={};
function readColors(){const dark=css('--bg').toUpperCase()!=='#FAF7F2';
  C=dark?{bg1:'#1E1936',bg2:'#120F22',top:'#2E2850',edge:'#3D3566',l:'#231E40',r:'#1A1631',shadow:'rgba(0,0,0,.35)'}
        :{bg1:'#F3EEFF',bg2:'#FAF7F2',top:'#FFFFFF',edge:'#E2DAF7',l:'#DCD3F6',r:'#C9BDF0',shadow:'rgba(91,61,245,.10)'}}
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);
  const s=Math.max(.75,Math.min(1.25,Math.min(W,H)/420));TW=72*s;TH=TW/2;DEPTH=26*s;readColors()}
addEventListener('resize',resize);resize();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',readColors);

// ---------- Mundo ----------
// Rejilla isométrica: dir 0 avanza en i (arriba-derecha), dir 1 en j (arriba-izquierda)
let path,map,G;
const key=(i,j)=>i+','+j;
function addTile(i,j,corner){const t={i,j,k:path.length?path[path.length-1].k+1:0,corner,fall:0,item:null};path.push(t);map.set(key(i,j),t);return t}
function genSeg(){const last=path[path.length-1];G.genDir^=1;
  const sc=G.tilesRun;const mx=Math.max(3,6-Math.floor(sc/60)),mn=sc>150?1:2;
  let len=mn+Math.floor(Math.random()*(mx-mn+1));let i=last.i,j=last.j;
  for(let n=0;n<len;n++){if(G.genDir===0)i++;else j++;const t=addTile(i,j,false);
    if(t.k>6&&Math.random()<.33){const r=Math.random();t.item=r<.6?'gota':r<.9?'fruta':(Math.random()<.5?'escudo':'iman')}}
  path[path.length-1].corner=true}
function newWorld(){path=[];map=new Map();
  G={state:'ready',p:{i:0,j:0},dir:0,genDir:0,v:3.2,t:0,score:0,tilesRun:0,lastK:0,combo:1,perf:0,gotas:0,frutas:0,shield:0,magnet:0,
     fallV:0,fallY:0,rot:0,fallT:0,shake:0,cam:{x:0,y:0},ay:.36,parts:[],trail:[],bob:0,rewarded:true};
  for(let n=0;n<4;n++)addTile(n,0,false);path[3].corner=true;G.genDir=0;
  while(path.length<70)genSeg();
  const m=scr(0,0);G.cam.x=m.x;G.cam.y=m.y}
const scr=(i,j)=>({x:(i-j)*TW/2,y:-(i+j)*TH/2});

// ---------- Moki (dibujo propio) ----------
function drawMoki(c,x,y,s,skin,face,t){ // s ≈ alto total en px
  const u=s/40;c.save();c.translate(x,y);c.scale(face,1);
  if(skin==='capa'){c.fillStyle='#5B3DF5';c.beginPath();c.moveTo(-6*u,-26*u);c.quadraticCurveTo(-18*u,-8*u,-14*u+Math.sin(t*8)*2*u,2*u);c.lineTo(8*u,0);c.closePath();c.fill()}
  // sombra
  c.fillStyle='rgba(31,27,46,.18)';c.beginPath();c.ellipse(0,0,11*u,4*u,0,0,7);c.fill();
  // cola
  c.strokeStyle='#F2763F';c.lineWidth=4*u;c.lineCap='round';c.beginPath();c.moveTo(-8*u,-8*u);c.quadraticCurveTo(-18*u,-12*u+Math.sin(t*6)*3*u,-15*u,-24*u);c.stroke();
  // cuerpo
  c.fillStyle='#FF8A5B';c.beginPath();c.ellipse(0,-11*u,10*u,11*u,0,0,7);c.fill();
  c.fillStyle='#FFE7DA';c.beginPath();c.ellipse(1.5*u,-9*u,5.5*u,7*u,0,0,7);c.fill();
  // patas
  c.fillStyle='#FF8A5B';const st=Math.sin(t*18)*2*u;
  c.beginPath();c.ellipse(-4*u,-1*u+st*.3,3.2*u,2.4*u,0,0,7);c.ellipse(5*u,-1*u-st*.3,3.2*u,2.4*u,0,0,7);c.fill();
  if(skin==='bufanda'){c.fillStyle='#D9468F';c.fillRect(-9*u,-21*u,18*u,4*u);c.fillRect(3*u,-19*u,4*u,9*u)}
  // cabeza
  c.fillStyle='#FF8A5B';c.beginPath();c.moveTo(-10*u,-30*u);c.lineTo(-11*u,-41*u);c.lineTo(-3*u,-35*u);c.closePath();c.moveTo(10*u,-30*u);c.lineTo(11*u,-41*u);c.lineTo(3*u,-35*u);c.closePath();c.fill();
  c.fillStyle='#FFB79A';c.beginPath();c.moveTo(-9*u,-32*u);c.lineTo(-9.5*u,-38.5*u);c.lineTo(-5*u,-35*u);c.closePath();c.moveTo(9*u,-32*u);c.lineTo(9.5*u,-38.5*u);c.lineTo(5*u,-35*u);c.closePath();c.fill();
  c.fillStyle='#FF8A5B';c.beginPath();c.ellipse(0,-28*u,12*u,10*u,0,0,7);c.fill();
  c.fillStyle='#FFE7DA';c.beginPath();c.ellipse(1*u,-24.5*u,6*u,4.2*u,0,0,7);c.fill();
  // ojos cerrados felices
  c.strokeStyle='#1F1B2E';c.lineWidth=1.8*u;c.beginPath();c.arc(-4*u,-29*u,2.4*u,Math.PI*1.1,Math.PI*1.9);c.moveTo(8.4*u,-29.6*u);c.arc(6*u,-29*u,2.4*u,Math.PI*1.1,Math.PI*1.9);c.stroke();
  c.fillStyle='#D9468F';c.beginPath();c.ellipse(1*u,-26*u,1.4*u,1*u,0,0,7);c.fill();
  c.strokeStyle='#1F1B2E';c.lineWidth=1.2*u;c.beginPath();c.moveTo(1*u,-25*u);c.quadraticCurveTo(-1*u,-22.5*u,-2.5*u,-24*u);c.moveTo(1*u,-25*u);c.quadraticCurveTo(3*u,-22.5*u,4.5*u,-24*u);c.stroke();
  c.fillStyle='rgba(217,70,143,.35)';c.beginPath();c.ellipse(-8*u,-25*u,2.2*u,1.4*u,0,0,7);c.ellipse(10*u,-25*u,2.2*u,1.4*u,0,0,7);c.fill();
  if(skin==='gorra'){c.fillStyle='#5B3DF5';c.beginPath();c.ellipse(0,-35*u,11*u,6*u,0,Math.PI,0);c.fill();c.fillRect(0,-35.5*u,16*u,2.6*u);
    c.fillStyle='#fff';c.font=`700 ${5*u}px Inter`;c.textAlign='center';c.fillText('MF',-1*u,-36*u)}
  if(skin==='banda'){c.fillStyle='#CCFF00';c.fillRect(-12*u,-35*u,24*u,3.4*u);c.fillStyle='#1F1B2E';c.fillRect(-12*u,-35*u,24*u,.8*u)}
  if(skin==='gafas'){c.fillStyle='#1F1B2E';c.fillRect(-8*u,-31.5*u,7*u,4.5*u);c.fillRect(2.5*u,-31.5*u,7*u,4.5*u);c.fillRect(-1*u,-30*u,3.5*u,1*u)}
  c.restore()}

// ---------- Objetos ----------
function drawItem(type,x,y,s){ctx.save();ctx.translate(x,y);const u=s/20;
  if(type==='gota'){ctx.fillStyle='#2F80ED';ctx.beginPath();ctx.moveTo(0,-12*u);ctx.bezierCurveTo(6*u,-4*u,8*u,0,8*u,3*u);ctx.arc(0,3*u,8*u,0,Math.PI);ctx.bezierCurveTo(-8*u,0,-6*u,-4*u,0,-12*u);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.6)';ctx.beginPath();ctx.ellipse(-3*u,2*u,1.8*u,3*u,-.4,0,7);ctx.fill()}
  else if(type==='fruta'){ctx.fillStyle='#1E9E5A';ctx.beginPath();ctx.arc(0,0,8*u,0,7);ctx.fill();ctx.fillStyle='#7A4B2A';ctx.fillRect(-.8*u,-12*u,1.6*u,5*u);
    ctx.fillStyle='#CCFF00';ctx.beginPath();ctx.ellipse(4*u,-10*u,4*u,2*u,-.5,0,7);ctx.fill();ctx.fillStyle='rgba(255,255,255,.4)';ctx.beginPath();ctx.arc(-3*u,-3*u,2.2*u,0,7);ctx.fill()}
  else if(type==='escudo'){ctx.fillStyle='#1E9E5A';ctx.beginPath();ctx.moveTo(0,-11*u);ctx.lineTo(9*u,-7*u);ctx.lineTo(9*u,0);ctx.quadraticCurveTo(8*u,8*u,0,11*u);ctx.quadraticCurveTo(-8*u,8*u,-9*u,0);ctx.lineTo(-9*u,-7*u);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=2*u;ctx.beginPath();ctx.moveTo(-4*u,0);ctx.lineTo(-1*u,3*u);ctx.lineTo(5*u,-4*u);ctx.stroke()}
  else{ctx.strokeStyle='#5B3DF5';ctx.lineWidth=4*u;ctx.beginPath();ctx.arc(0,0,7*u,Math.PI,0);ctx.stroke();ctx.fillStyle='#D9468F';ctx.fillRect(-9*u,0,4*u,4*u);ctx.fillRect(5*u,0,4*u,4*u)}
  ctx.restore()}

// ---------- Baldosa isométrica ----------
function drawTile(x,y,a){ctx.globalAlpha=a;const w=TW/2,h=TH/2;
  ctx.fillStyle=C.l;ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x,y+h);ctx.lineTo(x,y+h+DEPTH);ctx.lineTo(x-w,y+DEPTH);ctx.closePath();ctx.fill();
  ctx.fillStyle=C.r;ctx.beginPath();ctx.moveTo(x+w,y);ctx.lineTo(x,y+h);ctx.lineTo(x,y+h+DEPTH);ctx.lineTo(x+w,y+DEPTH);ctx.closePath();ctx.fill();
  ctx.fillStyle=C.top;ctx.strokeStyle=C.edge;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x+w,y);ctx.lineTo(x,y+h);ctx.lineTo(x-w,y);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.globalAlpha=1}

// ---------- UI ----------
const $=id=>document.getElementById(id);
let toastT;function toast(m){const e=$('toast');e.textContent=m;e.classList.toggle('alto',!G||G.state!=='run');e.classList.remove('hide');e.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>{if(G&&G.state==='pausa'){e.textContent=L.sigue;return}e.style.opacity=0;setTimeout(()=>e.classList.add('hide'),300)},2300)}
function hud(){$('gems').textContent=S.gems;const es=G.shield+(G.state==='ready'?S.bank||0:0);$('shields').textContent=es;$('shieldPill').style.opacity=es?1:.4;$('score').textContent=G.score;
  const cb=$('combo');if(G.combo>1&&G.state==='run'){cb.textContent=L.combo(G.combo);cb.classList.remove('hide')}else cb.classList.add('hide')}
function showStart(){$('start').classList.remove('hide');$('over').classList.add('hide');$('score').classList.add('hide');
  $('sBest').textContent=S.best;$('sStreak').textContent=streakShown();$('sMision').innerHTML=misionTxt();
  $('bVib').classList.toggle('off',!S.set.vib);$('bSnd').classList.toggle('off',!S.set.snd);$('bVib').setAttribute('aria-pressed',S.set.vib);$('bSnd').setAttribute('aria-pressed',S.set.snd);hud()}
const SKINS=[['base',0],['gorra',40],['banda',80],['bufanda',140],['gafas',220],['capa',320]];
function renderSkins(){$('kGems').textContent=L.tienes(S.gems);const box=$('skinList');box.innerHTML='';
  SKINS.forEach(([id,cost])=>{const own=S.skins.includes(id);const b=document.createElement('button');b.className='skin'+(S.skin===id?' on':'');
    const cc=document.createElement('canvas');cc.width=128;cc.height=128;const c2=cc.getContext('2d');drawMoki(c2,64,118,110,id,1,0);
    b.appendChild(cc);b.insertAdjacentHTML('beforeend',`${L.skins[id]}<em>${S.skin===id?L.puesto:own?L.usar:cost+' '+L.unidad}</em>`);
    if(!own&&S.gems<cost)cc.style.opacity=.45;
    b.onclick=()=>{if(own){S.skin=id}else if(S.gems>=cost){S.gems-=cost;S.skins.push(id);S.skin=id;beep(880,.12);vib([20,30,20])}else return;save();renderSkins();hud()};
    box.appendChild(b)})}

// ---------- Bucle ----------
let overT;function start(){clearTimeout(overT);$('pausa').classList.add('hide');$('over').classList.add('hide');checkIn();if(S.rewarded.date!==today())S.rewarded={date:today(),n:0};
  G.rewarded=S.rewarded.n<5;if(S.bank){G.shield+=S.bank;S.bank=0;save()}if(!G.rewarded)setTimeout(()=>toast(L.sinGotas),2700);
  $('start').classList.add('hide');$('over').classList.add('hide');$('score').classList.remove('hide');G.state='run';beep(520,.06);hud()}
function turn(){const fi=Math.round(G.p.i),fj=Math.round(G.p.j);const t=map.get(key(fi,fj));
  const along=G.dir===0?Math.abs(G.p.i-fi):Math.abs(G.p.j-fj);
  if(G.dir===0)G.p.i=fi;else G.p.j=fj; // ajusta al centro de la baldosa
  G.dir^=1;G.bob=1;
  if(t&&t.corner&&along<.3&&t.k!==G.pk){G.pk=t.k;G.combo=Math.min(5,G.combo+1);G.perf++;G.score+=G.combo;vib([25,30,25]);beep(660+G.combo*80,.07,'triangle');
    burst(G.p.i,G.p.j,'#5B3DF5',8);if(G.combo>=3)toast(L.perfecto);misAdd('perf',1)}
  else{G.combo=1;beep(440,.04)}
  hud()}
function misAdd(k,n){if(S.mission.date!==today())S.mission={date:today(),p:0,done:false};const m=MIS[misIdx()];if(m.k!==k||S.mission.done)return;
  if(k==='pts')S.mission.p=Math.max(S.mission.p,n);else S.mission.p+=n;
  if(S.mission.p>=m.n){S.mission.done=true;S.gems+=MREWARD;toast(L.premioM(MREWARD));vib([40,40,40,40,80])}save()}
function burst(i,j,col,n){const s=scr(i,j);for(let k=0;k<n;k++){const a=Math.random()*Math.PI*2,sp=60+Math.random()*120;G.parts.push({x:s.x,y:s.y-TH*.6,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-80,life:.5,col})}}
function collect(t){const it=t.item;t.item=null;
  if(it==='gota'){G.gotas++;G.score+=1*G.combo;burst(t.i,t.j,'#2F80ED',12);beep(980,.05);vib(15);misAdd('gotas',1)}
  else if(it==='fruta'){G.frutas++;G.score+=2*G.combo;burst(t.i,t.j,'#1E9E5A',12);beep(780,.06);vib(15);misAdd('frutas',1)}
  else if(it==='escudo'){G.shield++;burst(t.i,t.j,'#1E9E5A',14);beep(600,.1,'triangle');vib(20)}
  else{G.magnet=6;toast(L.iman);burst(t.i,t.j,'#5B3DF5',14);beep(700,.1,'triangle');vib(20)}
  hud()}
function fall(){
  if(G.shield>0){G.shield--;const t=path.find(x=>x.k===G.lastK);const nx=path.find(x=>x.k===G.lastK+1);
    G.p.i=t.i;G.p.j=t.j;G.dir=nx&&nx.i>t.i?0:1;G.combo=1;toast(L.escudo);vib([30,30,30]);beep(500,.12,'triangle');hud();return}
  G.state='fall';G.fallV=-260;G.fallY=0;G.fallT=0;G.shake=.2;vib(120);beep(220,.25,'sawtooth',.05)}
function gameOver(){G.state='over';$('toast').classList.add('hide');const prev=S.best;const nuevo=G.score>prev;if(nuevo)S.best=G.score;
  let ganadas=0;if(G.rewarded){ganadas=G.gotas+G.frutas;S.gems+=ganadas;S.rewarded.n++}
  misAdd('pts',G.score);misAdd('pasos',G.tilesRun);save();
  $('oScore').textContent=G.score;$('oNew').textContent=nuevo&&prev>0?L.nuevo:'';
  $('oMsg').textContent=(!nuevo&&prev-G.score<=10&&prev-G.score>0?L.cerca(prev-G.score)+' ':'')+L.pasos(G.tilesRun);
  $('oBest').textContent=S.best;$('oGems').textContent=ganadas;$('oMision').innerHTML=misionTxt();
  $('score').classList.add('hide');$('combo').classList.add('hide');
  S.played={date:today(),n:S.played&&S.played.date===today()?num(S.played.n):0};S.played.n++;save();
  overT=setTimeout(()=>{if(S.played.n>=5&&S.played.n%5===0)$('pausa').classList.remove('hide');else $('over').classList.remove('hide')},350);hud()}

let last=performance.now();
function frame(now){const dt=Math.min(.033,(now-last)/1000);last=now;update(dt);render(now/1000);requestAnimationFrame(frame)}
function update(dt){G.t+=dt;G.bob=Math.max(0,G.bob-dt*5);
  if(G.state==='run'){G.v=Math.min(7,3.2+G.tilesRun*.012);
    if(G.dir===0)G.p.i+=G.v*dt;else G.p.j+=G.v*dt;
    const t=map.get(key(Math.round(G.p.i),Math.round(G.p.j)));
    if(!t)fall();
    else{if(t.k>G.lastK){G.tilesRun+=t.k-G.lastK;G.score+=t.k-G.lastK;G.lastK=t.k}
      if(t.item)collect(t);
      if(G.magnet>0){G.magnet-=dt;for(let d=1;d<=3;d++){const n=path.find(x=>x.k===t.k+d);if(n&&n.item&&(n.item==='gota'||n.item==='fruta'))collect(n)}}
      while(path[path.length-1].k-t.k<60)genSeg();
      while(path.length&&path[0].k<t.k-25){map.delete(key(path[0].i,path[0].j));path.shift()}
      if(G.combo>1)G.trail.push({i:G.p.i,j:G.p.j,life:.35,c:G.combo})}
    hud()}
  if(G.state==='fall'){G.fallT+=dt;G.fallV+=2400*dt;G.fallY+=G.fallV*dt;G.rot+=dt*6;if(G.fallT>.7)gameOver()}
  for(const t of path)if(t.k<G.lastK-2)t.fall+=dt;
  G.parts=G.parts.filter(p=>(p.life-=dt)>0);for(const p of G.parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=500*dt}
  G.ay+=((G.state==='run'||G.state==='fall'?.62:.36)-G.ay)*Math.min(1,dt*4);G.trail=G.trail.filter(p=>(p.life-=dt)>0);G.shake=Math.max(0,G.shake-dt);
  const m=scr(G.p.i,G.p.j);G.cam.x+=(m.x-G.cam.x)*Math.min(1,dt*6);G.cam.y+=(m.y-G.cam.y)*Math.min(1,dt*6)}
function render(time){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,C.bg1);g.addColorStop(1,C.bg2);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.save();const sh=G.shake>0?(Math.random()-.5)*12:0;ctx.translate(W/2-G.cam.x+sh,H*G.ay-G.cam.y+sh*.5);
  for(let n=path.length-1;n>=0;n--){const t=path[n];const s=scr(t.i,t.j);const fy=t.fall>0?600*t.fall*t.fall:0;const a=Math.max(0,1-t.fall*1.6);
    if(s.y+fy-G.cam.y+H*G.ay<-TH*2||s.y-G.cam.y+H*G.ay>H+DEPTH+TH)continue;if(a<=0)continue;
    drawTile(s.x,s.y+fy,a);
    if(t.item)drawItem(t.item,s.x,s.y-TH*.55+Math.sin(time*4+t.k)*3,TW*.32)}
  for(const p of G.trail){const s=scr(p.i,p.j);ctx.globalAlpha=p.life*2;ctx.fillStyle=p.c>=4?'#D9468F':'#5B3DF5';ctx.beginPath();ctx.arc(s.x,s.y-4,TW*.08*p.life*3,0,7);ctx.fill()}
  ctx.globalAlpha=1;
  const m=scr(G.p.i,G.p.j);const face=G.dir===0?1:-1;
  if(G.state==='fall'){ctx.save();ctx.globalAlpha=Math.max(0,1-G.fallT/.7);ctx.translate(m.x,m.y+G.fallY);ctx.rotate(G.rot*face*.3);drawMoki(ctx,0,0,TW*.75,S.skin,face,time);ctx.restore()}
  else{const hop=G.state==='run'?Math.abs(Math.sin(time*14))*3:Math.abs(Math.sin(time*3))*4;drawMoki(ctx,m.x,m.y-hop-G.bob*6,TW*.75,S.skin,face,G.state==='run'?time:time*.3)}
  if(G.magnet>0){ctx.strokeStyle='rgba(91,61,245,.35)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(m.x,m.y-TW*.35,TW*.6+Math.sin(time*8)*3,0,7);ctx.stroke()}
  for(const p of G.parts){ctx.globalAlpha=p.life*2;ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(p.x,p.y,3,0,7);ctx.fill()}
  ctx.globalAlpha=1;ctx.restore()}

// ---------- Entrada ----------
function tap(e){if(e.target.closest('button,a,.card'))return;e.preventDefault?.();
  if(G.state==='ready'&&!$('start').classList.contains('hide')){start();return}
  if(G.state==='pausa')sigue();else if(G.state==='run')turn()}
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
  const n=Math.max(0,Math.min(3,Math.floor((+pasos||0)/1000)))+((+vasos||0)>0?1:0)-(+S.bono.n||0);if(n<=0)return 0;S.bono.n=(+S.bono.n||0)+n;S.bank=(S.bank||0)+n;save();hud();toast(L.bono(n));return n};

newWorld();showStart();requestAnimationFrame(frame);
