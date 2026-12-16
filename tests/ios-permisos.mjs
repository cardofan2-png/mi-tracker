// Permisos del iPhone en los tres idiomas: cada clave *UsageDescription de Info.plist está en en, es y pt (InfoPlist.strings),
// con texto, y esos archivos van enlazados al objetivo App del proyecto de Xcode.
// Uso: node tests/ios-permisos.mjs   (solo node, sin dependencias ni Xcode)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const leer = r => { try { return readFileSync(fileURLToPath(new URL('../ios/App/' + r, import.meta.url)), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const fallas = [], ok = (c, m) => { if (!c) fallas.push(m); return c; };
const LANGS = ['en', 'es', 'pt'];
const ent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const base = Object.fromEntries([...leer('App/Info.plist').matchAll(/<key>(\w+UsageDescription)<\/key>\s*<string>([^<]*)<\/string>/g)].map(m => [m[1], ent(m[2])]));
const claves = Object.keys(base);
ok(claves.length, 'Info.plist no tiene claves *UsageDescription');

const T = {};
for (const l of LANGS) {
  const f = `${l}.lproj/InfoPlist.strings`, txt = leer('App/' + f);
  if (!ok(txt, `falta App/${f}`)) continue;
  const linea = /^"(\w+)"\s*=\s*"((?:[^"\\\n]|\\.)*)";$/gm, t = T[l] = {};
  for (const m of txt.matchAll(linea)) { ok(!(m[1] in t), `${f}: ${m[1]} repetida`); t[m[1]] = m[2].replace(/\\(.)/g, '$1'); }
  const resto = txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(linea, '').trim();
  ok(!resto, `${f}: línea mal escrita: ${resto.slice(0, 80)}`);
  for (const k of claves) ok((t[k] || '').trim(), `${f}: falta ${k} o está vacía`);
  for (const k of Object.keys(t)) ok(k in base, `${f}: ${k} no está en Info.plist`);
}
for (const k of claves) {
  if (T.es) ok(T.es[k] === base[k], `es: ${k} no dice lo mismo que Info.plist`);
  for (const l of ['en', 'pt']) if (T[l]?.[k]) ok(T[l][k] !== base[k], `${l}: ${k} sigue en español`);
}

// Proyecto de Xcode: objetivo App → fase Resources → PBXBuildFile → PBXVariantGroup → un archivo por idioma
const pbx = leer('App.xcodeproj/project.pbxproj');
const obj = id => (pbx.match(new RegExp(`^\\t\\t${id}(?: /\\*.*?\\*/)? = \\{(.*\\};$|[\\s\\S]*?^\\t\\t\\};$)`, 'm')) || [])[1] || '';
const lista = (s, n) => ((s.match(new RegExp(`\\b${n} = \\(([\\s\\S]*?)\\);`)) || [])[1] || '').split('\n').map(x => x.trim().split(/[ ,]/)[0]).filter(Boolean);
const app = (pbx.match(/^\t\t(\w{24}) \/\* App \*\/ = \{\n\t\t\tisa = PBXNativeTarget;/m) || [])[1];
const recursos = lista(obj(app), 'buildPhases').map(obj).find(s => s.includes('isa = PBXResourcesBuildPhase')) || '';
const grupos = lista(recursos, 'files').map(id => (obj(id).match(/fileRef = (\w{24})/) || [])[1]).filter(id => id && /isa = PBXVariantGroup;[\s\S]*name = InfoPlist\.strings;/.test(obj(id)));
if (ok(grupos.length === 1, `InfoPlist.strings debe estar una vez en Resources del objetivo App (está ${grupos.length})`)) {
  const hijos = lista(obj(grupos[0]), 'children').map(obj);
  for (const l of LANGS) ok(hijos.some(h => h.includes('isa = PBXFileReference') && h.includes(`path = ${l}.lproj/InfoPlist.strings;`)), `pbxproj: falta enlazar ${l}.lproj/InfoPlist.strings`);
  ok(new RegExp(`isa = PBXGroup;[\\s\\S]*?${grupos[0]}[\\s\\S]*?path = App;`).test(pbx), 'pbxproj: InfoPlist.strings no está en el grupo App');
}
for (const l of LANGS) ok(lista(pbx, 'knownRegions').includes(l), `pbxproj: falta ${l} en knownRegions`);

if (fallas.length) { console.error('✘ Permisos del iPhone:\n - ' + fallas.join('\n - ')); process.exit(1); }
console.log(`✔ Permisos del iPhone: ${claves.length} textos en ${LANGS.join(', ')}, enlazados al objetivo App`);
