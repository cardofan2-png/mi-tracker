// Prueba de sincronización entre equipos (celular, tableta, computador; el reloj entra por el celular).
// 1) Fusión pura (syMarca/syFusion sacadas de www/index.html).  2) Dos equipos reales con una nube Firestore simulada.
// Uso: node tests/sync.mjs   (requiere playwright con chromium)
import fs from 'node:fs'; import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';

const src = fs.readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const a = src.indexOf('/* SYNC-INICIO'), z = src.indexOf('/* SYNC-FIN */');
assert.ok(a > 0 && z > a, 'no está el bloque SYNC-INICIO/SYNC-FIN');
const sy = new Function(src.slice(a, z) + src.slice(src.indexOf('function syCan('), src.indexOf('\n', src.indexOf('function syCan('))) + ';return {syMarca,syFusion,syCan};')();
const C = o => JSON.parse(JSON.stringify(o));
const ok1 = m => console.log('✔', m);

// Estado común de partida (ya sincronizado una vez, de una versión anterior: sin _id ni _m)
const base = { onb: true, _t: 1000, name: 'Ana', prof: { target: 70 }, meals: [{ d: '2026-12-10', t: '08:00', n: 'Arepa', k: 300 }],
  weights: [{ d: '2026-12-09', kg: 80 }], sym: [], doses: [], sleep: [], meas: [], bowel: [], body: [], fastLog: [], supp: [], water: { '2026-12-10': 500 }, suppLog: {} };

// Los dos equipos preparan lo viejo igual: mismo _id para la misma comida (no se duplica)
let A = C(base), B = C(base); let sa = sy.syMarca(A, null, 1000), sb = sy.syMarca(B, null, 1000);
assert.equal(A.meals[0]._id, B.meals[0]._id); ok1('registro antiguo: mismo _id en los dos equipos');
assert.equal(sy.syFusion(A, B).meals.length, 1); ok1('registro antiguo: no se duplica al unir');

// Dos equipos agregan comidas distintas sin conexión → ambas quedan
A.meals.push({ d: '2026-12-11', t: '12:00', n: 'Pollo', k: 500 }); A._t = 2000; sa = sy.syMarca(A, sa, 2000);
B.meals.push({ d: '2026-12-11', t: '13:00', n: 'Ensalada', k: 200 }); B._t = 2100; sb = sy.syMarca(B, sb, 2100);
let M = sy.syFusion(A, B);
assert.deepEqual(M.meals.map(m => m.n).sort(), ['Arepa', 'Ensalada', 'Pollo']); ok1('comidas agregadas offline en dos equipos: quedan las tres');
// dos comidas idénticas el mismo minuto en un equipo: no se pisan
const D = C(base); sy.syMarca(D, null, 1); D.meals.push({ d: '2026-12-11', t: '09:00', n: 'Café', k: 50 }, { d: '2026-12-11', t: '09:00', n: 'Café', k: 50 }); sy.syMarca(D, {meals:{}}, 5);
assert.equal(new Set(D.meals.map(m => m._id)).size, 3); ok1('dos comidas iguales en el mismo minuto: _id distintos');

// Uno borra → no resucita
A = C(M); B = C(M); sa = sy.syMarca(A, null, 3000); sb = sy.syMarca(B, null, 3000);
A.meals = A.meals.filter(m => m.n !== 'Pollo'); A._t = 3100; sa = sy.syMarca(A, sa, 3100);
assert.ok(Object.keys(A._del).some(k => k.startsWith('meals:')), 'el borrado no dejó marca');
B.water['2026-12-11'] = 750; B._t = 3200; sb = sy.syMarca(B, sb, 3200); // el otro sigue con su copia (más nueva) que aún tiene el Pollo
M = sy.syFusion(B, A);
assert.ok(!M.meals.some(m => m.n === 'Pollo')); ok1('comida borrada en un equipo: no resucita desde el otro');
assert.ok(!sy.syFusion(A, B).meals.some(m => m.n === 'Pollo')); ok1('… en cualquier orden de fusión');

// Agua del día = máximo (p. ej. 250 ml del reloj llegan al celular: 500 → 750; la tableta sigue en 500)
const P = C(M), T = C(M); P.water['2026-12-10'] = 750; T.water['2026-12-10'] = 500; T._t = 9999;
{ const nuevo = { _t: 100, metaPasos: 8000 }; let pn = sy.syMarca(nuevo, null, 100); nuevo.metaPasos = 10000; sy.syMarca(nuevo, pn, 200); const viejo = { _t: 900, name: 'X' }; // equipo con una versión anterior (sin _kt) y cambios más nuevos
  assert.equal(sy.syFusion(nuevo, viejo).metaPasos, 10000); assert.equal(sy.syFusion(viejo, nuevo).metaPasos, 10000); ok1('meta de pasos: una versión anterior no la borra'); }
assert.equal(sy.syFusion(P, T).water['2026-12-10'], 750); assert.equal(sy.syFusion(T, P).water['2026-12-10'], 750); ok1('agua del día = máximo');
// Agua que se RESTA (bug iPhone 14-dic: bajaba a 3 L y volvía a 4 L): gana el cambio más nuevo del día, aunque sea menor
{ const R = C(M), V = C(M); V.water['2026-12-14'] = 4000; V.waterT = { '2026-12-14': 100 }; R.water['2026-12-14'] = 3000; R.waterT = { '2026-12-14': 200 }; V._t = 9999;
  assert.equal(sy.syFusion(R, V).water['2026-12-14'], 3000); assert.equal(sy.syFusion(V, R).water['2026-12-14'], 3000);
  const U = C(M); U.water['2026-12-14'] = 4000; // copia de una versión vieja (sin hora): no pisa una resta con hora
  assert.equal(sy.syFusion(R, U).water['2026-12-14'], 3000); assert.equal(sy.syFusion(U, R).waterT['2026-12-14'], 200);
  ok1('agua restada: gana el cambio más nuevo (no vuelve el valor viejo de la nube)'); }
// Lectura de Apple Salud / Health Connect: solo suma lo que entró por otras apps, nunca deshace un «−»
{ const fn = n => { const i = src.indexOf('function ' + n + '('); return src.slice(i, i + 1 + src.slice(i + 1).search(/\n(function |\/\/)/)); };
  const env = (S, LS, H) => new Function('S', 'LS', 'H', `${fn('syAg')}\nvar localStorage={getItem:k=>LS[k]??null,setItem:(k,v)=>{LS[k]=v;}};var today=()=>'2026-12-14',nowT=()=>'10:00',iso=d=>d.toISOString(),addDays=()=>'2026-12-07',hcOn=()=>true,Health=H,AU=LS.AU||null,syUnida=LS.unida||null,aguaP=null,AGK=LS.dev||'x';
    ${fn('wAdd')}\n${fn('hcAgua')}\nreturn {wAdd, leer: hcAgua};`)(S, LS, H);
  const D = '2026-12-14', S = { water: {} }, guard = [], H = { saveSample: x => { guard.push(x); return Promise.resolve(); } }, f = env(S, {}, H);
  f.wAdd(D, 250); f.leer(0); assert.equal(S.water[D], 250);             // el vaso propio no vuelve por Salud, ni antes de la primera lectura
  f.leer(500); assert.equal(S.water[D], 750); f.leer(500); assert.equal(S.water[D], 750); // 500 ml de otra app entran una sola vez
  f.wAdd(D, -250); f.leer(500); assert.equal(S.water[D], 500);          // el «−» se respeta
  f.wAdd('2026-12-13', 250); assert.ok(guard[1].startDate < guard[1].endDate && guard[1].endDate.startsWith('2026-12-13')); // agua de ayer: con fecha de ayer
  const B = C(S), fB = env(B, {}, H); fB.leer(500); assert.equal(B.water[D], 500); // otro equipo de la cuenta no la suma otra vez
  const At = { water: {} }; env(At, { AU: { uid: 'u' } }, H).leer(500); assert.deepEqual(At.water, {}); // con cuenta y sin unir la nube: espera (si no, 500 ml pisaban los 1750 de otro equipo)
  const V = { water: { [D]: 1000 } }; env(V, {}, H).leer(1000); assert.equal(V.water[D], 1000); // al actualizar la app hoy no se duplica
  // 30-dic: dos equipos sin red suman agua y al unirse vale la suma de los dos, no la del último que tocó
  { const eq = (x, dev) => env(x, { dev }, H), une = (x, y) => { const r = sy.syFusion(x, y), q = sy.syFusion(y, x); assert.equal(r.water[D], q.water[D]); assert.equal(sy.syFusion(r, x).water[D], r.water[D], 'unir otra vez cambia el total'); assert.equal(sy.syCan(sy.syFusion(r, y)), sy.syCan(r)); return r; };
    const cero = { _t: 1, meals: [], water: {} }, T = C(cero), P = C(cero); eq(T, 'tab').wAdd(D, 1500); eq(P, 'tel').wAdd(D, 250); let N = une(T, P); assert.equal(N.water[D], 1750, 'el vaso del teléfono borra el agua de la tableta'); assert.ok(N.waterT[D] > Math.max(T.waterT[D], P.waterT[D]), 'la suma no queda más nueva: una versión anterior no la acepta');
    const T2 = C(N), P2 = C(N); eq(T2, 'tab').wAdd(D, -500); eq(P2, 'tel').wAdd(D, 250); eq(P2, 'tel').wAdd(D, 250); N = une(P2, T2); assert.equal(N.water[D], 1750); assert.equal(une(N, P).water[D], 1750, 'una copia vieja se cuenta otra vez'); // restar en uno y sumar en otro
    const S1 = C(cero), S2 = C(cero); eq(S1, 'a').leer(500); eq(S1, 'a').wAdd(D, 250); eq(S2, 'b').leer(500); eq(S2, 'b').wAdd(D, 250); assert.equal(une(S1, S2).water[D], 1000, 'el agua de Salud se cuenta dos veces'); // la de otras apps la leen los dos: una vez
    const L = C(N); L.water[D] = 3000; L.waterT[D] += 9; assert.equal(une(L, N).water[D], 3000); const L2 = C(L); eq(L2, 'tel').wAdd(D, 250); const N2 = C(N); eq(N2, 'tab').wAdd(D, 250); N2.waterT[D] = N2.it[D].t = L2.waterT[D] - 1; assert.equal(une(L2, N2).water[D], 3250, 'lo que ya contó una versión anterior se suma dos veces'); // una versión anterior cambió el total
    const Z = C(cero); eq(Z, 'a').wAdd(D, 250); const Z1 = C(Z), Z2 = C(Z); eq(Z1, 'b').wAdd(D, -250); eq(Z2, 'c').wAdd(D, -250); assert.equal(une(Z1, Z2).water[D], 0, 'los dos lo bajan a 0');
    const H1 = C(Z), H2 = C(Z); eq(H1, 'b').leer(500); eq(H2, 'c').wAdd(D, 250); assert.equal(une(H1, H2).water[D], 1000, 'solo uno leyó Salud');
    for (const m of [null, 5, ['500', 9], [1]]) { const X = C(H1); X.it[D].v.b = m; assert.ok(une(X, H2).water[D] >= 500, 'S.it dañado'); eq(X, 'b').wAdd(D, 250); assert.equal(X.water[D], 1000); }
    assert.equal(sy.syCan(Z), sy.syCan({ ...Z, it: undefined }), 'it entra en la comparación: dos versiones anteriores se suben en bucle');
    const M9 = C(cero); for (let i = 1; i < 29; i++) { const d = '2026-11-' + String(i).padStart(2, '0'); M9.water[d] = 250; (M9.waterT = M9.waterT || {})[d] = 9; (M9.it = M9.it || {})[d] = { t: 9, n: 250, g: 0, v: { z: [250, 9] } }; } assert.equal(Object.keys(sy.syFusion(M9, cero).it).length, 14); assert.equal(Object.keys(sy.syFusion(M9, cero).water).length, 28); // no crece sin fin
    let q = 7; const az = n => (q = q * 16807 % 2147483647) % n; // al azar: 3 equipos con y sin red; al final, todo lo anotado y nada dos veces
    for (let k = 0; k < 300; k++) { let nube = C(cero), Q = ['a', 'b', 'c'].map(() => C(cero)), tot = 5000; Q.forEach(x => { x.water[D] = 5000; x.waterT = { [D]: 5 }; });
      for (let i = 0; i < 14; i++) { const e = az(3); if (az(3)) { const ml = (az(3) ? 1 : -1) * 250; eq(Q[e], 'abc'[e]).wAdd(D, ml); tot += ml; } else nube = Q[e] = C(sy.syFusion(Q[e], nube)); }
      for (let v = 0; v < 2; v++) for (let e = 0; e < 3; e++) nube = Q[e] = C(sy.syFusion(Q[e], nube));
      Q.forEach(x => assert.equal(x.water[D], tot, 'al azar, vuelta ' + k)); }
    // +250 en uno y −250 en otro: el total no cambia, pero lo que puso cada uno se guarda; si no, un tercero que llega tarde lo deshace
    { const aplica = (S, c) => new Function('S', 'c', 'sy', 'fn', `var syMarca=sy.syMarca,syFusion=sy.syFusion,syCan=sy.syCan,DEF={},AU={uid:'u'},sySnap,syNube,syErr,nada=()=>0,sano=nada,syPt=nada,syPub=nada,syEscribe=()=>true,guarda=nada,wgSync=nada,kalCheck=nada,scheduleReminders=nada,fbPush=nada,syH=nada;${fn('syAplicar')}\nsyAplicar(c);return S;`)(S, c, sy);
      const B = C(cero); eq(B, 'tel').wAdd(D, 1000); const S0 = aplica(C(B), C(B)), nb = C(S0), e = nb.it[D]; e.v.tab = [250, 9]; e.v.pc = [-250, 9]; S0._t = nb._t + 9; /* la nube ya trae las dos partes; este equipo no */ const R = aplica(S0, C(nb));
      assert.equal(R.water[D], 1000); assert.deepEqual(Object.keys(R.it[D].v).sort(), ['pc', 'tab', 'tel'], 'se pierde lo que puso cada equipo si el total no cambia'); }
    ok1('agua sin red en dos equipos: se suma, no se pisa'); }
  // Ajustes: convivencia con una versión anterior (no conoce _kt) y con un _kt viejo: siempre converge al último cambio, sin ping-pong
  const base = { _t: 100, tr: { mg: '1' }, inv: { n: 1 }, meals: [], water: {} };
  const marca = (x, f, t) => { const p = sy.syMarca(x, null, t - 1); f(x); x._t = t; sy.syMarca(x, p, t); return x; };
  const viejaEdita = (x, f, t) => { f(x); x._t = t; return x; }; // la versión anterior cambia el valor y la hora del estado, nada más
  const viejaUne = (a, b) => C((b._t || 0) > (a._t || 0) ? b : a);
  for (const conKt of [0, 1]) { let N = marca(C(base), x => { x.tr.mg = '0.5'; }, 200), O = viejaEdita(C(conKt ? N : base), x => { x.tr.mg = '2'; }, 300), nube = C(O), subidas = 0;
    for (let i = 0; i < 6; i++) { const u = sy.syFusion(N, nube); if (JSON.stringify(u.tr) !== JSON.stringify(nube.tr)) subidas++; N = u; nube = C(u); const v = viejaUne(O, nube); if (JSON.stringify(v.tr) !== JSON.stringify(nube.tr)) { subidas++; nube = C(v); } O = v; }
    assert.equal(N.tr.mg, '2'); assert.equal(O.tr.mg, '2'); assert.ok(subidas <= 1, 'bucle de subidas: ' + subidas); }
  const a1 = marca(C(base), x => { x.inv.n = 4; }, 200), b1 = marca(C(base), x => { x.tr.mg = '3'; }, 300), j1 = sy.syFusion(a1, b1), j2 = sy.syFusion(b1, a1);
  assert.deepEqual([j1.inv.n, j1.tr.mg, j2.inv.n, j2.tr.mg], [4, '3', 4, '3']); // dos equipos nuevos: cada ajuste conserva su cambio
  // Reloj adelantado 2 h en otro equipo: borrar y volver a registrar el mismo día gana
  { const x = { _t: 1, weights: [{ d: D, kg: 80, _m: 9000 }], meals: [] }, copia = C(x); let p = sy.syMarca(x, null, 1000); x.weights = []; p = sy.syMarca(x, p, 1100); x.weights = [{ d: D, kg: 70 }]; sy.syMarca(x, p, 1200); assert.equal(sy.syFusion(x, copia).weights[0].kg, 70); assert.equal(sy.syFusion(copia, x).weights[0].kg, 70); }
  { const x = { _t: 1, meals: [{ d: D, n: 'a', _id: 'q', _m: 'basura' }] }; sy.syMarca(x, null, 5); assert.ok(x.meals[0]._m > 0); }
  // Peso a mano contra el de Salud: gana el manual en cualquier orden y queda más nuevo (si no, una versión anterior lo devolvía en bucle)
  { const m = { _t: 5, weights: [{ d: D, kg: 70.5, _m: 100 }] }, h = { _t: 9, weights: [{ d: D, kg: 72, src: 'hc', _m: 900 }] }; for (const u of [sy.syFusion(m, h), sy.syFusion(h, m)]) { assert.equal(u.weights[0].kg, 70.5); assert.ok(u.weights[0]._m > 900); } }
  // Peso a mano borrado en A mientras B, que no lo había bajado, lee otro valor de Salud: el peso a mano le gana al de Salud en B y sube su hora,
  // pero no vuelve en A ni en la nube (se mira cuándo se escribió de verdad, _mm). Y borrar el valor de Salud no se lleva uno escrito sin red en otro equipo
  { const nube = { _t: 100, weights: [{ d: '2026-12-01', kg: 80 }, { d: D, kg: 75 }] }; sy.syMarca(nube, null, 100);
    const A = C(nube); let sa = sy.syMarca(A, null, 100); const B = { _t: 50, weights: [{ d: '2026-12-01', kg: 80 }] }; let sb = sy.syMarca(B, null, 50);
    A.weights = A.weights.filter(w => w.d !== D); A._del['hc:' + D + ':75'] = 1000; A._t = 1000; sa = sy.syMarca(A, sa, 1000);
    B.weights.push({ d: D, kg: 74, src: 'hc' }); B._t = 2000; sb = sy.syMarca(B, sb, 2000);
    const n1 = sy.syFusion(B, nube); n1._t = 2001; sy.syMarca(n1, null, 2001); assert.equal(n1.weights.find(w => w.d === D).kg, 75);
    const n2 = sy.syFusion(A, n1); assert.ok(!n2.weights.some(w => w.d === D && !w.src), 'el peso a mano borrado en A volvió porque B leyó Salud: ' + JSON.stringify(n2.weights));
    assert.ok(!sy.syFusion(n1, n2).weights.some(w => w.d === D && !w.src), 'el peso a mano borrado volvió al unir en B');
    { const A2 = C(nube); let s2 = sy.syMarca(A2, null, 100); A2.weights = A2.weights.filter(w => w.d !== D); A2._del['hc:' + D + ':75'] = 1000; A2._t = 1000; s2 = sy.syMarca(A2, s2, 1000);
      A2.weights.push({ d: D, kg: 77 }); A2._t = 1500; s2 = sy.syMarca(A2, s2, 1500); // la persona vuelve a escribir el peso después de borrarlo
      for (const u of [sy.syFusion(A2, n1), sy.syFusion(n1, A2)]) { const m = sy.syFusion(n1, u); assert.equal((m.weights.find(w => w.d === D) || {}).kg, 77, 'la marca de borrado subida se llevó el peso escrito después: ' + JSON.stringify(m.weights)); } }
    const vieja = { _t: 1, _del: { ['weights:' + D]: 93, ['hc:' + D + ':70']: 93 }, weights: [] }, otro = { _t: 2, weights: [{ d: D, kg: 76, _m: 111, _mm: 90 }] };
    for (const u of [sy.syFusion(vieja, otro), sy.syFusion(otro, vieja)]) assert.equal((u.weights.find(w => w.d === D) || {}).kg, 76, 'borrar el valor de Salud (70) se llevó el 76 escrito a mano en otro equipo'); }
  // Peso a mano cambiado sin red en A (75 → 77) mientras B, atrasado, lee Salud (74): en B el 75 le gana a Salud y sube su hora (_m),
  // pero no debe ganarle al 77 que la persona escribió después; se comparan las horas reales (_mm) y el ganador queda por encima de los dos
  { const nube = { _t: 100, weights: [{ d: '2026-12-01', kg: 80 }, { d: D, kg: 75 }] }; sy.syMarca(nube, null, 100);
    const A = C(nube); let sa = sy.syMarca(A, null, 100); const B = { _t: 50, weights: [{ d: '2026-12-01', kg: 80 }] }; let sb = sy.syMarca(B, null, 50);
    A.weights = A.weights.map(w => w.d === D ? { d: D, kg: 77 } : w); A._t = 1500; sa = sy.syMarca(A, sa, 1500);
    B.weights.push({ d: D, kg: 74, src: 'hc' }); B._t = 2000; sb = sy.syMarca(B, sb, 2000);
    const n1 = sy.syFusion(B, nube); n1._t = 2001; sy.syMarca(n1, null, 2001); assert.equal(n1.weights.find(w => w.d === D).kg, 75);
    for (const u of [sy.syFusion(A, n1), sy.syFusion(n1, A)]) { const w = u.weights.find(w => w.d === D) || {}; assert.equal(w.kg, 77, 'el 77 escrito a mano sin red perdió contra el 75 que subió su hora al ganarle a Salud: ' + JSON.stringify(u.weights)); assert.ok(w._m > 2001, 'el 77 debe quedar por encima para que una versión anterior lo acepte');
      for (const v of [sy.syFusion(B, u), sy.syFusion(u, B), sy.syFusion(n1, u)]) assert.equal((v.weights.find(w => w.d === D) || {}).kg, 77, 'el 75 volvió al unir otra vez'); } }
  // Peso a mano cambiado sin red en A (75 → 77) y luego borrado, mientras B, atrasado, lee Salud (74): en B el 75 le gana a Salud y sube su hora,
  // pero el borrado de A (posterior a cuando se escribió el 75 de verdad) debe llevárselo, aunque la marca hc: sea del 77 y no del 75
  { const nube = { _t: 100, weights: [{ d: '2026-12-01', kg: 80 }, { d: D, kg: 75 }] }; sy.syMarca(nube, null, 100);
    const A = C(nube); let sa = sy.syMarca(A, null, 100); const B = { _t: 50, weights: [{ d: '2026-12-01', kg: 80 }] }; let sb = sy.syMarca(B, null, 50);
    A.weights = A.weights.map(w => w.d === D ? { d: D, kg: 77 } : w); A._t = 1500; sa = sy.syMarca(A, sa, 1500);
    A.weights = A.weights.filter(w => w.d !== D); A._del['hc:' + D + ':77'] = 1600; A._del['escr:' + D] = 1600; A._t = 1600; sa = sy.syMarca(A, sa, 1600);
    B.weights.push({ d: D, kg: 74, src: 'hc' }); B._t = 2000; sb = sy.syMarca(B, sb, 2000);
    const n1 = sy.syFusion(B, nube); n1._t = 2001; sy.syMarca(n1, null, 2001); assert.equal(n1.weights.find(w => w.d === D).kg, 75);
    for (const u of [sy.syFusion(A, n1), sy.syFusion(n1, A)]) { assert.ok(!u.weights.some(w => w.d === D && !w.src), 'el peso a mano cambiado y borrado en A volvió porque B leyó Salud: ' + JSON.stringify(u.weights));
      for (const v of [sy.syFusion(B, u), sy.syFusion(u, B), sy.syFusion(n1, u), sy.syFusion(u, n1)]) assert.ok(!v.weights.some(w => w.d === D && !w.src), 'el 75 volvió al unir otra vez: ' + JSON.stringify(v.weights)); }
    // y si la persona escribe otro peso después del borrado, se conserva
    const A2 = C(A); let s2 = sy.syMarca(A2, null, 1600); A2.weights.push({ d: D, kg: 76 }); A2._t = 1700; s2 = sy.syMarca(A2, s2, 1700);
    for (const u of [sy.syFusion(A2, n1), sy.syFusion(n1, A2)]) { const m = sy.syFusion(n1, u); assert.equal((m.weights.find(w => w.d === D && !w.src) || {}).kg, 76, 'el peso escrito tras el borrado se perdió: ' + JSON.stringify(m.weights)); } }
  // Auditoría: una marca hc: vieja del mismo valor no tapa un escr: más nuevo; y un escr: dañado o enorme no anula la regla «borrar el de Salud no se lleva lo escrito en otro equipo»
  { const B0 = { _t: 2001, weights: [{ d: D, kg: 75, _m: 701, _mm: 400 }] }, A0 = { _t: 600, _del: { ['weights:' + D]: 600, ['hc:' + D + ':75']: 300, ['hc:' + D + ':77']: 600, ['escr:' + D]: 600 }, weights: [] };
    for (const u of [sy.syFusion(A0, B0), sy.syFusion(B0, A0)]) assert.ok(!u.weights.some(w => w.d === D && !w.src), 'una marca hc: vieja tapó el borrado más nuevo (escr:): ' + JSON.stringify(u.weights));
    for (const X of [9e15, '9e15', '1e3', -5, 'abc']) { const vieja = { _t: 1, _del: { ['weights:' + D]: 93, ['hc:' + D + ':70']: 93, ['escr:' + D]: X }, weights: [] }, otro = { _t: 2, weights: [{ d: D, kg: 76, _m: 111, _mm: 90 }] };
      for (const u of [sy.syFusion(vieja, otro), sy.syFusion(otro, vieja)]) assert.equal((u.weights.find(w => w.d === D) || {}).kg, 76, 'un escr: dañado (' + X + ') se llevó el 76 escrito a mano en otro equipo'); } }
  // Hallazgos de la auditoría: un _mm dañado no manda; el mismo valor reescrito conserva su hora real
  { const nube = { _t: 3, weights: [{ d: D, kg: 75, _m: 2001, _mm: 1e15 }] }, A = { _t: 4, weights: [{ d: D, kg: 77, _m: 3000 }] };
    for (const u of [sy.syFusion(A, nube), sy.syFusion(nube, A)]) assert.equal(u.weights.find(w => w.d === D).kg, 77, 'un _mm dañado y enorme le ganó a un peso escrito después');
    const z = { _t: 3, weights: [{ d: D, kg: 77, _m: 3000, _mm: 'abc' }] }, y = { _t: 4, weights: [{ d: D, kg: 75, _m: 100 }] };
    for (const u of [sy.syFusion(z, y), sy.syFusion(y, z)]) assert.equal(u.weights.find(w => w.d === D).kg, 77, 'un _mm ilegible hizo perder a un peso más nuevo');
    const vie = { _t: 5, weights: [{ d: D, kg: 72, _m: 1601, _mm: 1100 }] }, reesc = { _t: 6, weights: [{ d: D, kg: 72, _m: 1500 }] };
    for (const u of [sy.syFusion(vie, reesc), sy.syFusion(reesc, vie)]) { const w = u.weights.find(w => w.d === D); assert.equal(w._mm, 1500, 'el mismo valor reescrito perdió su hora real'); assert.equal(w._m, 1602);
      const otro = { _t: 7, weights: [{ d: D, kg: 73, _m: 1300 }] }; for (const v of [sy.syFusion(u, otro), sy.syFusion(otro, u)]) assert.equal(v.weights.find(w => w.d === D).kg, 72, 'un 73 escrito antes le ganó al 72 reescrito después'); } }
  // Mismo valor, distinto _mm: al unir de nuevo no cambia nada (si no, dos equipos se suben sin fin); y un borrado anterior a la hora real no se lleva el peso
  for (const [p, q] of [[{ kg: 75, _m: 900 }, { kg: 75, _m: 900, _mm: 900 }], [{ kg: 77, _m: 2601, _mm: 1942 }, { kg: 77, _m: 2602, _mm: 1374 }], [{ kg: 72, _m: 1601, _mm: 1100 }, { kg: 72, _m: 1500 }], [{ kg: 70, _m: 50, _mm: 'x' }, { kg: 70, _m: 50 }]]) {
    let a = { _t: 1, weights: [{ d: D, ...p }] }, b = { _t: 2, weights: [{ d: D, ...q }] };
    for (let i = 0; i < 6; i++) { const m = sy.syFusion(a, b); if (i >= 2) assert.equal(sy.syCan(m.weights), sy.syCan(b.weights), 'mismo peso con distinto _mm se sube sin fin: ' + JSON.stringify([p, q, m.weights])); a = b; b = m; } }
  for (const mm of [0, -5]) { const a = { _t: 3, weights: [{ d: D, kg: 75, _m: 3000, _mm: mm }] }, b = { _t: 4, _del: { ['weights:' + D]: 2500, ['hc:' + D + ':75']: 2500 }, weights: [] };
    for (const u of [sy.syFusion(a, b), sy.syFusion(b, a)]) assert.equal((u.weights.find(w => w.d === D) || {}).kg, 75, 'un borrado anterior se llevó el 75 escrito a las 3000 (_mm dañado)'); }
  // Apariencia, menú y despensa al estrenar esta versión: lo guardado por la anterior no trae la hora de cada uno, y una lectura de Salud no los hace pasar por recién elegidos
  for (const [k, viejo, elegido] of [['theme', 'dark', 'light'], ['menuPref', { d: 'all' }, { d: 'veg' }], ['menuSwap', { a: 1 }, { a: 2 }], ['despensa', ['arroz'], []]]) {
    const est = (v, t, o) => ({ _t: t, _kt: {}, meals: [], water: {}, ...(v === undefined ? {} : { [k]: v }), ...o }), lee = (x, t) => { const p = sy.syMarca(x, null, x._t); x.hc = { last: t }; x._t = t; sy.syMarca(x, p, t); return x; };
    const dos = (x, y, m) => { for (const u of [sy.syFusion(x, y), sy.syFusion(y, x)]) assert.deepEqual(u[k], elegido, k + ': ' + m); };
    dos(lee(est(viejo, 100), 900), est(elegido, 500), 'leer Salud tras actualizar pisa lo de otro equipo'); // el otro lo cambió a las 500; este, atrasado, guarda a las 900
    dos(est(undefined, 900), est(elegido, 500), 'un equipo que nunca lo eligió lo borra');
    dos(lee(est(elegido, 500), 900), lee(est(viejo, 100), 1100), 'se pierde lo elegido sin red antes de actualizar'); }
  ok1('apariencia, menú y despensa: vale la última elección, no el último guardado');
  // Comparación: ni el orden de dos comidas del mismo minuto ni la marca _kt cuentan como cambio (subían sin fin)
  { const can = new Function(src.slice(src.indexOf('function syCan('), src.indexOf('\n', src.indexOf('function syCan('))) + ';return syCan')(); const q = [{ _id: 'a', n: 1 }, { _id: 'b', n: 2 }];
    assert.equal(can({ meals: q, _kt: { tr: { t: 1 } }, waterX: {} }), can({ meals: q.slice().reverse() })); assert.notEqual(can({ meals: q }), can({ meals: q.slice(1) })); }
  // Pasos del día: otro equipo atrasado no los baja; el mismo equipo sí los corrige
  const pasos = (by, n, t) => ({ _t: t, hc: { on: true, day: { date: D, by, steps: n } } });
  assert.equal(sy.syFusion(pasos('ipad', 3000, 9), pasos('android', 8000, 5)).hc.day.steps, 8000); assert.equal(sy.syFusion(pasos('x', 8000, 9), pasos('x', 16000, 5)).hc.day.steps, 8000);
  // 28-dic: un cambio cualquiera (agua) en un equipo atrasado no borra los pasos ni cambia la meta de la cuenta, ni revive lo de quien desconectó Salud
  { const hc = (steps, avg, by = 'iphone', d = D) => ({ on: true, day: { date: d, by, steps }, avgActive: avg, avgBy: by, avgD: d }), AY = '2026-12-01';
    const lee = (hc, t, kt = {}) => ({ _t: t, _kt: kt, meals: [], water: {}, ...(hc ? { hc } : {}) }), cambia = (x, f, t) => { const p = sy.syMarca(x, null, x._t); f(x); x._t = t; sy.syMarca(x, p, t); return x; };
    const agua = (hc, t0, t) => cambia(lee(hc, t0), x => { x.water[D] = 250; }, t), mide = (hc, t) => cambia(lee(undefined, 1), x => { x.hc = hc; }, t);
    const une = (x, y, m) => { const p = sy.syFusion(x, y), q = sy.syFusion(y, x); assert.equal(sy.syCan(p), sy.syCan(q), m + ': los dos equipos no llegan a lo mismo'); for (const z of [x, y]) assert.equal(sy.syCan(sy.syFusion(p, z)), sy.syCan(p), m + ': se subirían sin fin'); return p; };
    for (const [m, v] of [['ayer', hc(900, 100, 'iphone', AY)], ['misma mañana', hc(900, 100)], ['midió más otro día', hc(9000, 500, 'android', AY)], ['sin Salud', undefined], ['desconectado hace días', { on: false }]]) for (const kt of [1, 0]) {
      const bueno = kt ? mide(hc(8000, 300), 500) : lee(hc(8000, 300), 500), r = une(agua(v, 100, 900), bueno, m); assert.deepEqual(r.hc, hc(8000, 300), m + (kt ? '' : ' (leído con la versión anterior)') + ': se perdió lo medido'); assert.equal(r.water[D], 250); }
    // desconectó el iPhone, después midió el Android: el computador atrasado no devuelve la meta del iPhone, aunque anote agua
    assert.deepEqual(une(agua(hc(8000, 400, 'iphone', AY), 100, 900), mide({ on: false }, 500), 'desconectar').hc, { on: false }); assert.equal(une(agua(hc(8000, 400), 100, 900), mide(hc(50, 90, 'android', D), 600), 'desconectar y medir').hc.avgActive, 90);
    // pasos unidos de dos equipos: la hora de lo leído sigue valiendo en la siguiente unión
    const u = une(mide(hc(3000, 100, 'ipad'), 700), mide(hc(8000, 100, 'iphone'), 500), 'dos leen'); assert.equal(u.hc.day.steps, 8000); u._t = 5000; assert.equal(une(u, mide(hc(8500, 120, 'iphone'), 800), 'lectura siguiente').hc.avgActive, 120, 'la unión cuenta como lectura nueva'); 
    // leer Salud solo, sin haber visto la nube: no le gana a lo que otro equipo midió o desconectó después, tampoco si luego anota agua; sí a la copia de la que partió
    const ln = src.slice(src.indexOf('function persist('), src.indexOf('\n', src.indexOf('function persist('))), app = new Function('S', 'agua', 'vista', src.slice(a, z) + 'var metaHoy=function(){},guarda=metaHoy,render=metaHoy,syEscribe=metaHoy;' + ln + ';sySnap=syMarca(S,null,S._t);S.hc=Object.assign({},S.hc,{day:{date:"' + D + '",by:"ipad",steps:4000},last:9});persist(!vista);if(agua){S.water={"' + D + '":250};persist();}return S;');
    for (const kt of [{}, { hc: { t: 90, h: sy.syMarca(lee(hc(900, 500, 'iphone', AY), 100), null, 100)._k.hc } }]) for (const w of [0, 1]) { const auto = () => app(lee(hc(900, 500, 'iphone', AY), 100, C(kt)), w), m = 'lectura sin red' + (w ? ' y agua' : '');
      assert.equal(une(auto(), mide(hc(8000, 200), 500), m).hc.avgActive, 200, m + ': volvió la meta vieja'); assert.deepEqual(une(auto(), mide({ on: false }, 500), m).hc, { on: false }, m + ': revivió lo desconectado');
      const otro = agua(hc(900, 500, 'iphone', AY), 100, 1000); otro._kt = Object.assign({}, otro._kt, C(kt)); assert.equal(une(auto(), otro, m).hc.day.steps, 4000, m + ': se perdió la lectura'); }
    assert.equal(une(app(lee(hc(900, 500, 'iphone', AY), 100), 0, 1), mide(hc(8000, 200), 500), 'con la nube vista').hc.avgActive, 500, 'una lectura normal no cuenta como nueva');
    ok1('Salud: un equipo atrasado no borra los pasos ni cambia la meta de la cuenta, ni revive lo desconectado'); }
  assert.equal(sy.syFusion({ _t: 1, waterX: { [D]: 500 } }, { _t: 2, waterX: { [D]: 250 } }).waterX[D], 500);
  ok1('Salud: el «−» se respeta al volver a la app; solo entra agua de otras apps'); }

// Perfil más reciente gana (sin perder registros del otro)
const X = C(M), Y = C(M); X.prof.target = 65; X._t = 5000; Y.prof.target = 68; Y._t = 6000; Y.meals.push({ d: '2026-12-11', t: '19:00', n: 'Sopa', k: 250, _id: 'n1', _m: 6000 });
X.meals.push({ d: '2026-12-11', t: '18:00', n: 'Fruta', k: 90, _id: 'n2', _m: 5000 });
M = sy.syFusion(X, Y); assert.equal(M.prof.target, 68); assert.ok(M.meals.some(m => m.n === 'Fruta') && M.meals.some(m => m.n === 'Sopa'));
assert.equal(sy.syFusion(Y, X).prof.target, 68); ok1('perfil: gana el más reciente y se conservan las comidas de ambos');

// Peso del mismo día corregido en otro equipo: gana la corrección más nueva; se puede volver a registrar un día borrado
const W1 = C(M), W2 = C(M); let s1 = sy.syMarca(W1, null, 7000), s2 = sy.syMarca(W2, null, 7000);
W1.weights = W1.weights.filter(w => w.d !== '2026-12-09').concat([{ d: '2026-12-09', kg: 79 }]); sy.syMarca(W1, s1, 7100);
assert.equal(sy.syFusion(W2, W1).weights.find(w => w.d === '2026-12-09').kg, 79); ok1('peso del día: gana la corrección más nueva');
W2.weights = []; s2 = sy.syMarca(W2, s2, 7200); W2.weights.push({ d: '2026-12-09', kg: 78 }); sy.syMarca(W2, s2, 7300);
assert.equal(sy.syFusion(W1, W2).weights.find(w => w.d === '2026-12-09').kg, 78); ok1('día borrado y registrado de nuevo: queda el nuevo');
// Editar una comida en un equipo
const E1 = C(M), E2 = C(M); const e1 = sy.syMarca(E1, null, 8000); sy.syMarca(E2, null, 8000); E1.meals[0].k = 999; sy.syMarca(E1, e1, 8100);
assert.equal(sy.syFusion(E2, E1).meals.find(m => m._id === E1.meals[0]._id).k, 999); ok1('comida editada: gana la edición');
// Suplementos del día = unión; comparación estable
const U1 = C(M), U2 = C(M); U1.suppLog = { '2026-12-11': ['Omega'] }; U2.suppLog = { '2026-12-11': ['Magnesio'] };
assert.deepEqual(sy.syFusion(U1, U2).suppLog['2026-12-11'].sort(), ['Magnesio', 'Omega']); ok1('suplementos del día: unión');
const F = sy.syFusion(U1, U2); assert.equal(sy.syCan(sy.syFusion(F, F)), sy.syCan(F)); ok1('fusionar dos veces no cambia nada (no hay subidas en bucle)');

// El mismo ayuno terminado en dos equipos: vale el primer final, en cualquier orden, y queda más nuevo (si no, una versión anterior devuelve el otro en bucle)
{ const f = (h, d, _m) => ({ _t: _m, fastLog: [{ _id: 'f1', d, h, g: 16, _m }] });
  for (const [p, q, h, d] of [[f(16, '2026-12-11', 100), f(18, '2026-12-11', 200), 16, '2026-12-11'], [f(16, '2026-12-11', 100), f(16, '2026-12-12', 200), 16, '2026-12-11'], [f(16, '2026-12-11', 200), f(18, '2026-12-11', 200), 16, '2026-12-11']]) for (const u of [sy.syFusion(p, q), sy.syFusion(q, p)]) {
    assert.equal(u.fastLog.length, 1); assert.equal(u.fastLog[0].h, h); assert.equal(u.fastLog[0].d, d); assert.ok(u.fastLog[0]._m > 200); }
  for (const h of ['16', 'x', null, undefined, {}, []]) { const p = f(16, '2026-12-11', 100), q = f(h, '2026-12-11', 200); assert.equal(sy.syCan(sy.syFusion(p, q)), sy.syCan(sy.syFusion(q, p)), 'dato dañado: los equipos no coinciden'); const u = sy.syFusion(p, q); assert.equal(sy.syCan(sy.syFusion(u, u)), sy.syCan(u)); }
  ok1('ayuno terminado en dos equipos: un solo registro, con el primer final'); }

// Ayuno en curso: terminar tarde el viejo no cierra el nuevo; el terminado no vuelve; si lo cerró una versión anterior, vale lo más nuevo como siempre
{ const eq = (...c) => { const x = { _t: 100, onb: true, fast: { st: 100, h: 16 } }; let s = sy.syMarca(x, null, 100); x._kt = {}; for (const [t, st] of c) { x.fast = st ? { st, h: 16 } : null; x._t = t; s = sy.syMarca(x, s, t); } return x; };
  const une = (x, y) => { const r = [sy.syFusion(x, y), sy.syFusion(y, x)]; assert.deepEqual(r[0].fast, r[1].fast, 'los equipos no coinciden'); for (const u of r) assert.deepEqual([sy.syFusion(u, x).fast, sy.syFusion(y, u).fast, sy.syFusion(u, u).fast], [u.fast, u.fast, u.fast], 'cambia al volver a unir'); return (r[0].fast || {}).st || 0; };
  const nuevo = eq([200, 0], [210, 210]), tarde = eq([300, 0]), fin2 = eq([200, 0], [210, 210], [250, 0]), viejo = eq(); assert.equal(une(nuevo, tarde), 210); assert.equal(une(viejo, tarde), 0); assert.equal(une(viejo, fin2), 0);
  assert.equal(une(sy.syFusion(nuevo, tarde), fin2), 0); // el reloj del que lo terminó va atrasado
  const ant = C(tarde); delete ant._kt; ant._del = {}; assert.equal(une(nuevo, ant), 0); const pub = C(fin2); pub._del = {}; assert.equal(sy.syFusion(pub, sy.syFusion(tarde, nuevo)).fast, null, 'vuelve el ayuno que una versión anterior terminó sin red');
  ok1('ayuno nuevo en curso: no lo cierra el final tardío del viejo, y el terminado no vuelve'); }

// ---------- 2) Dos equipos reales con la misma cuenta ----------
const APP = pathToFileURL(new URL('../www/index.html', import.meta.url).pathname).href;
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); else ok1(m); };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let doc = null, red = true; const pulls = {}; // bajadas por equipo: el otro también baja cada minuto y no debe contar aquí
const ini = { ...C(base), meals: [], weights: [{ d: '2026-11-01', kg: 82 }], water: {}, v: 4, lang: 'es', units: 'met', legal: true, uid: 'u1',
  prof: { sex: 'F', age: 40, h: 165, act: 1.375, goal: 'lose', rate: 0.5, target: 70 }, tr: { stage: 'start', med: '', mg: '', freq: 7 } };
// Capacitor de mentira (Android): puente de widgets/reloj que guarda lo enviado y deja simular agua sumada en el reloj
const STUB = () => {
  const L = {}, W = { updates: [], pend: '[]', L: {} }; window.__W = W; window.__L = L;
  const lis = o => (ev, fn) => { (o[ev] = o[ev] || []).push(fn); return Promise.resolve({ remove() {} }); };
  const plugins = { App: { addListener: lis(L), exitApp() {}, getLaunchUrl: () => Promise.resolve({ url: '' }) },
    MokiWidgets: { addListener: lis(W.L), update(o) { W.updates.push(o); return Promise.resolve(); }, takeWater() { const r = { items: W.pend }; W.pend = '[]'; return Promise.resolve(r); } } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: n => plugins[n] || new Proxy({}, { get: () => () => Promise.reject(new Error('stub')) }) };
};
async function equipo(nombre, nativo) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 } });
  if (nativo) await ctx.addInitScript(STUB);
  await ctx.addInitScript(([s]) => { Object.defineProperty(navigator, 'webdriver', { get: () => true });
    if (!localStorage.getItem('mt-state')) { localStorage.setItem('mt-state', s); localStorage.setItem('mt-auth', JSON.stringify({ email: 'a@b.co', uid: 'u1', tok: 't', ref: 'r', exp: Date.now() + 36e5 })); } }, [JSON.stringify(ini)]);
  await ctx.route('**/*.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await ctx.route('**/firestore.googleapis.com/**', r => {
    if (!red) return r.abort();
    if (r.request().method() === 'PATCH') { doc = JSON.parse(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: '{}' }); }
    pulls[nombre] = (pulls[nombre] || 0) + 1; if (!doc) return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) });
  });
  const pg = await ctx.newPage(); pg.__err = []; pg.on('pageerror', e => pg.__err.push(nombre + ': ' + e.message));
  await pg.goto(APP); await pg.waitForTimeout(800); return pg;
}
const nube = () => doc && JSON.parse(doc.fields.state.stringValue);
const est = pg => pg.evaluate(() => JSON.parse(localStorage.getItem('mt-state')));
const clic = (pg, sel) => pg.evaluate(sel => { const x = document.querySelector(sel); if (x) x.click(); return !!x; }, sel);
// Registra una comida por la ventana real «Agregar comida» (números a mano)
async function comida(pg, n, k) {
  await clic(pg, '[data-m=meal]'); await pg.waitForTimeout(150);
  await pg.evaluate(([n, k]) => { document.getElementById('f-n').value = n; document.getElementById('f-k').value = k; }, [n, k]);
  await clic(pg, '[data-act=meal]'); await pg.waitForTimeout(200);
}
const nombres = st => (st.meals || []).map(m => m.n).sort().join(',');
const bajar = async pg => { await pg.evaluate(() => { document.activeElement && document.activeElement.blur(); window.dispatchEvent(new Event('focus')); }); await pg.waitForTimeout(600); };

const cel = await equipo('celular'), tab = await equipo('tableta');
ok(nube() && nube().onb, 'la nube recibe el estado al abrir');
red = false; // sin conexión: cada equipo registra lo suyo
await comida(cel, 'Pollo cel', 500); await comida(tab, 'Sopa tab', 250);
ok(nombres(await est(cel)) === 'Pollo cel' && nombres(await est(tab)) === 'Sopa tab', 'cada equipo guarda su comida sin conexión');
red = true;
await cel.waitForTimeout(16000); // espera el límite entre bajadas (15 s)
await bajar(cel); await cel.waitForTimeout(1800); await bajar(tab); await tab.waitForTimeout(1800);
await cel.waitForTimeout(15500); await bajar(cel); await cel.waitForTimeout(800);
ok(nombres(await est(tab)) === 'Pollo cel,Sopa tab', 'tableta: tiene las dos comidas → ' + nombres(await est(tab)));
ok(nombres(await est(cel)) === 'Pollo cel,Sopa tab', 'celular: tiene las dos comidas al volver a la app → ' + nombres(await est(cel)));
ok(nombres(nube()) === 'Pollo cel,Sopa tab', 'nube: tiene las dos comidas');
// Borrar en el celular: la tableta no la resucita
await clic(cel, '[data-m=meals]'); await cel.waitForTimeout(150);
const ix = (await est(cel)).meals.findIndex(m => m.n === 'Sopa tab');
await clic(cel, '[data-mi="' + ix + '"]'); await cel.waitForTimeout(150);
await clic(cel, '[data-act=mdel]'); await cel.waitForTimeout(2000); // se sube a los 1,5 s
await tab.waitForTimeout(14000); await bajar(tab); await tab.waitForTimeout(1500);
ok(nombres(await est(tab)) === 'Pollo cel', 'comida borrada en el celular desaparece de la tableta → ' + nombres(await est(tab)));
ok(nombres(nube()) === 'Pollo cel', 'la nube no la resucita → ' + nombres(nube()));
// Mientras se escribe en una ventana no se baja nada (no se pisa lo que el usuario escribe)
await clic(tab, '[data-m=meal]'); await tab.waitForTimeout(150);
await tab.evaluate(() => { const f = document.getElementById('f-n'); f.focus(); f.value = 'escribiendo…'; });
const antes = pulls.tableta; await tab.waitForTimeout(16000); await tab.evaluate(() => window.dispatchEvent(new Event('focus'))); await tab.waitForTimeout(500);
const fn = await tab.evaluate(() => (document.getElementById('f-n') || {}).value); ok(pulls.tableta === antes && fn === 'escribiendo…', 'con una ventana abierta no se baja ni se redibuja (bajadas ' + (pulls.tableta - antes) + ', escrito ' + fn + ')');
// Reloj → celular → nube → tableta, y tableta → nube → celular → reloj/widgets
const hoy = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
await tab.evaluate(() => { document.activeElement && document.activeElement.blur(); const x = document.querySelector('[data-close]'); if (x) x.click(); });
const and = await equipo('android', true); await and.waitForTimeout(800);
ok(nombres(await est(and)) === 'Pollo cel', 'celular Android nuevo baja lo de la cuenta');
await and.evaluate(d => { window.__W.pend = JSON.stringify([{ d, ml: 250 }]); window.__W.L.agua.forEach(f => f()); }, hoy()); await and.waitForTimeout(2200);
ok((nube().water || {})[hoy()] === 250, 'agua sumada en el reloj llega a la nube → ' + JSON.stringify(nube().water));
await tab.waitForTimeout(12000); await bajar(tab); await tab.waitForTimeout(800);
ok(((await est(tab)).water || {})[hoy()] === 250, 'y de la nube a la tableta');
const kAntes = JSON.parse((await and.evaluate(() => window.__W.updates.at(-1))).data).kcal;
await comida(tab, 'Fruta tab', 90); await tab.waitForTimeout(2000);
await and.evaluate(() => window.__L.resume.forEach(f => f())); await and.waitForTimeout(1800);
const kDesp = JSON.parse((await and.evaluate(() => window.__W.updates.at(-1))).data).kcal;
ok(nombres(await est(and)) === 'Fruta tab,Pollo cel', 'comida de la tableta llega al celular al volver a la app');
ok(kDesp === kAntes + 90, 'widgets y reloj del celular se actualizan tras bajar de la nube (kcal ' + kAntes + ' → ' + kDesp + ')');
for (const pg of [cel, tab, and]) ok(!pg.__err.length, 'sin errores de JavaScript ' + pg.__err.join(' | '));
await b.close();
if (fallas.length) { console.error('✘ Sincronización:\n' + fallas.map(x => '  - ' + x).join('\n')); process.exit(1); }
console.log('✔ Sincronización entre equipos: todo bien.');
