// El complemento de Health Connect no trae masa magra, agua corporal ni masa ósea (tampoco su versión 9.0.1). Se agregan aquí, tras cada «npm ci».
// ponytail: parche por texto; si el complemento cambia, falla la compilación en vez de publicar sin estos datos. Quitarlo cuando los traiga de fábrica.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const D = new URL('../node_modules/@capgo/capacitor-health/android/src/main/java/app/capgo/plugin/health/', import.meta.url);
const N = [['LEAN_BODY_MASS', 'leanBodyMass', 'LeanBodyMassRecord'], ['BODY_WATER_MASS', 'bodyWaterMass', 'BodyWaterMassRecord'], ['BONE_MASS', 'boneMass', 'BoneMassRecord']];
const imp = 'import androidx.health.connect.client.records.BodyFatRecord\n', imps = N.map(n => `import androidx.health.connect.client.records.${n[2]}\n`).join('');
const cambia = (f, pares) => { const u = new URL(f, D); let s = readFileSync(u, 'utf8').replace(/\r\n/g, '\n'); if (s.includes('LeanBodyMassRecord')) return;
  for (const [a, b] of pares) { if (s.split(a).length !== 2) throw new Error(`parche-salud: «${a.trim()}» no aparece una sola vez en ${f}; revisa la versión del complemento`); s = s.replace(a, () => b + a); } writeFileSync(u, s); };
if (existsSync(D)) {
  cambia('HealthDataType.kt', [[imp, imps], ['    BODY_FAT("bodyFat"', N.map(n => `    ${n[0]}("${n[1]}", ${n[2]}::class, "kilogram"),\n`).join('')]]);
  cambia('HealthManager.kt', [[imp, imps],
    ['            HealthDataType.BODY_FAT -> readRecords(', N.map(n => `            HealthDataType.${n[0]} -> readRecords(client, ${n[2]}::class, startTime, endTime, limit) { record ->
                samples.add(record.time to createSamplePayload(dataType, record.time, record.time, record.mass.inKilograms, record.metadata))
            }\n`).join('')],
    ['            HealthDataType.BODY_FAT -> {\n', `            ${N.map(n => 'HealthDataType.' + n[0]).join(', ')} -> throw IllegalArgumentException("Solo lectura: \${dataType.identifier}")\n`]]);
}
