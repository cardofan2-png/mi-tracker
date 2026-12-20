// Recomposición corporal: 4.º objetivo. Mismo peso (rango ±2 kg), déficit leve 10 %, proteína 2 g/kg (tope IMC 25), grasa 25 %.
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FALLA:', m); process.exit(1); } };
const grab = n => { const i = app.indexOf('function ' + n + '('); let d = 0, j = app.indexOf('{', i); for (let k = j; ; k++) { if (app[k] === '{') d++; else if (app[k] === '}' && !--d) return app.slice(i, k + 1); } };
const S = { onb: true, hc: null, prof: {} }, tmp = {};
const ctx = new Function('S', 'tmp', 'curW', 'today', 'addDays', grab('kG') + grab('plan') + 'return {kG,plan};')(S, tmp, () => 80, () => '2026-12-20', d => d);
const base = { sex: 'M', age: 40, h: 175, act: 1.375, rate: 0.5 };
const keep = ctx.plan({ ...base, goal: 'keep', target: 80 }, 80), rec = ctx.plan({ ...base, goal: 'recomp', target: 80 }, 80);
ok(rec.kcal === Math.round(keep.tdee * 0.9), 'recomposición = 90 % del gasto ' + rec.kcal);
ok(keep.kcal === keep.tdee, 'mantener sigue igual');
ok(rec.prot === Math.round(2 * 25 * 1.75 * 1.75) && keep.prot === 112, 'proteína 2 g/kg (tope IMC 25) vs 1,4 g/kg ' + rec.prot);
ok(rec.fat === Math.round(rec.kcal * 0.25 / 9), 'grasa 25 %');
ok(rec.carb >= 0 && rec.nof && !rec.stop, 'sin fecha de meta');
const obeso = ctx.plan({ ...base, goal: 'recomp', target: 120 }, 120);
ok(obeso.prot === Math.round(2 * 25 * 1.75 * 1.75), 'proteína con tope IMC 25 ' + obeso.prot);
const bajo = ctx.plan({ ...base, goal: 'recomp', target: 55 }, 55);
ok(bajo.stop === 'bajo' && bajo.kcal === bajo.tdee && !bajo.rdef, 'bajo peso: sin déficit');
const bajo5 = ctx.plan({ ...base, goal: 'recomp', target: 80 }, 75);
ok(bajo5.kcal === bajo5.tdee && !bajo5.rdef, 'bajó más del 5 %: se apaga el déficit');
ok(rec.rdef, 'déficit activo en el caso normal');
const mujer = ctx.plan({ sex: 'F', age: 60, h: 150, act: 1.2, goal: 'recomp', target: 48, rate: .5 }, 48);
ok(mujer.kcal >= Math.min(mujer.tdee, 1200), 'piso 1200 ' + mujer.kcal);
ok(ctx.kG('recomp') && ctx.kG('keep') && !ctx.kG('lose') && !ctx.kG('gain'), 'kG');
ok(app.includes("['recomp','💪','Recomposición corporal'") && app.includes("['keep','↔️','Mantener mi peso'"), 'los 4 objetivos en el registro');
console.log('recomposicion: OK', { keep: [keep.kcal, keep.prot], rec: [rec.kcal, rec.prot, rec.fat, rec.carb], obeso: obeso.prot, mujer: mujer.kcal });
// Bajar del rango con déficit leve no es «salirse» en recomposición (IMC ≥ 18,5); en mantener sí.
{
  const src = grab('kOut') + grab('kOff') + grab('rM') + grab('kM') + grab('kG');
  const f = (goal, w) => new Function('S', 'tmp', 'curW', 'KEEPB', src + 'return kOut();')({ onb: true, prof: { goal, target: 65, h: 165 } }, {}, () => w, 2);
  ok(!f('recomp', 62.5) && f('keep', 62.5), 'recomposición bajo el rango con IMC sano = bien');
  ok(f('recomp', 61.5) && f('recomp', 52), 'recomposición: más de 5 % bajo la referencia o IMC < 20 sí avisa');
  ok(f('recomp', 67.5) && f('recomp', 48), 'recomposición: sobre el rango o en bajo peso sí avisa');
  ok(app.includes("rM()&&P.rdef?T('Recomposición corporal')"), 'Perfil sin déficit no dice recomposición');
  console.log('recomposicion: rango OK');
}
