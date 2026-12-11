// Google Play: páginas de 16 KB (apps con targetSdk 35+). Revisa los APK ya compilados, sin SDK ni NDK:
//  1) cada biblioteca nativa de 64 bits (lib/arm64-v8a, lib/x86_64) tiene sus segmentos LOAD alineados a 16 KB o más;
//  2) si va sin comprimir dentro del APK (AGP ≥ 8.5.1), empieza en un múltiplo de 16 KB (lo mismo que «zipalign -c -P 16»).
// Uso: node tests/android-16kb.mjs android/app/build/outputs/apk/release/app-release.apk [otro.apk …]
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

const K16 = 16384;

export function revisarApk(buf) {
  const malas = [], buenas = [];
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('no es un APK/ZIP válido');
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('directorio del ZIP dañado');
    const metodo = buf.readUInt16LE(p + 10), comp = buf.readUInt32LE(p + 20);
    const ln = buf.readUInt16LE(p + 28), le = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), loc = buf.readUInt32LE(p + 42);
    const nombre = buf.toString('utf8', p + 46, p + 46 + ln);
    p += 46 + ln + le + lc;
    if (!/^lib\/(arm64-v8a|x86_64)\/[^/]+\.so$/.test(nombre)) continue;
    const ini = loc + 30 + buf.readUInt16LE(loc + 26) + buf.readUInt16LE(loc + 28);
    const datos = metodo === 0 ? buf.subarray(ini, ini + comp) : inflateRawSync(buf.subarray(ini, ini + comp));
    if (metodo === 0 && ini % K16) { malas.push(`${nombre}: sin comprimir pero no empieza en múltiplo de 16 KB (zipalign -P 16)`); continue; }
    if (datos.readUInt32BE(0) !== 0x7f454c46 || datos[4] !== 2) { malas.push(`${nombre}: no es ELF de 64 bits`); continue; }
    const phoff = Number(datos.readBigUInt64LE(32)), phentsize = datos.readUInt16LE(54), phnum = datos.readUInt16LE(56);
    let ok = true;
    for (let h = 0; h < phnum; h++) {
      const o = phoff + h * phentsize;
      if (datos.readUInt32LE(o) !== 1) continue; // PT_LOAD
      const al = Number(datos.readBigUInt64LE(o + 48));
      if (al < K16) { ok = false; malas.push(`${nombre}: segmento LOAD alineado a ${al} bytes (necesita 16384)`); break; }
    }
    if (ok) buenas.push(nombre);
  }
  return { malas, buenas };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const apks = process.argv.slice(2);
  if (!apks.length) { console.error('Uso: node tests/android-16kb.mjs ruta.apk [otra.apk]'); process.exit(2); }
  let mal = 0;
  for (const a of apks) {
    const { malas, buenas } = revisarApk(readFileSync(a));
    if (malas.length) { mal++; console.error(`✘ ${a}: ${malas.length} bibliotecas sin soporte de páginas de 16 KB:\n  - ` + malas.join('\n  - ')); }
    else console.log(`✔ ${a}: ${buenas.length} bibliotecas nativas de 64 bits listas para páginas de 16 KB`);
  }
  process.exit(mal ? 1 : 0);
}
