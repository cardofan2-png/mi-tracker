import { DatabaseSync } from 'node:sqlite';
import { webcrypto as C } from 'node:crypto';
const W = await import(process.argv[2] || new URL('../worker/worker.js', import.meta.url).href);
const { privateKey, publicKey } = await C.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: 'SHA-256' }, true, ['sign','verify']);
const jwk = { ...(await C.subtle.exportKey('jwk', publicKey)), kid: 'k1', alg: 'RS256' };
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const tok = async (sub, prov) => { const h = b64({ alg: 'RS256', kid: 'k1' }), p = b64({ sub, aud: 'mi-tracker-a6d2e', iss: 'https://securetoken.google.com/mi-tracker-a6d2e', exp: Date.now()/1000+3600, firebase: { sign_in_provider: prov } });
  const s = Buffer.from(await C.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(h+'.'+p))).toString('base64url'); return h+'.'+p+'.'+s; };
let llamadas = 0;
globalThis.fetch = async (u) => { if (String(u).includes('googleapis')) return Response.json({ keys: [jwk] });
  llamadas++; return Response.json({ content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 1e6, output_tokens: 0 } }); }; // USD 0,10 por llamada
const db = new DatabaseSync(':memory:'); const sql = { exec: (q, ...a) => { const st = db.prepare(q); return /^\s*SELECT/i.test(q) ? { toArray: () => st.all(...a) } : (st.run(...a), { toArray: () => [] }); } };
const obj = new W.Cupos({ storage: { sql } });
const env = { CUPOS: { idFromName: () => 0, get: () => ({ fetch: (u, i) => obj.fetch(new Request(u, i)) }) }, ANTHROPIC_API_KEY: 'x', ANON_IP_DAILY: '7' };
const pedir = async (t, ip, img) => (await W.default.fetch(new Request('https://w/', { method: 'POST', headers: { authorization: 'Bearer ' + t, 'cf-connecting-ip': ip, 'content-type': 'application/json' },
  body: JSON.stringify({ messages: [{ role: 'user', content: img ? [{ type: 'image', source: {} }] : 'hola' }] }) }), env)).status;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + m); if (!c) process.exitCode = 1; };
const A = await tok('anon1', 'anonymous');
const s1 = []; for (let i = 0; i < 6; i++) s1.push(await pedir(A, '1.1.1.1'));
ok(s1.slice(0,5).every(x => x === 200) && s1[5] === 429, 'anónimo: 5 consultas y la 6.ª se rechaza ' + s1);
ok(await pedir(A, '1.1.1.1', 1) === 200 && await pedir(A, '1.1.1.1', 1) === 429, 'anónimo: 1 foto al día');
const B = await tok('anon2', 'anonymous'); const s2 = []; for (let i = 0; i < 3; i++) s2.push(await pedir(B, '1.1.1.1'));
ok(s2.join() === '200,429,429', 'misma IP, UID nuevo: tope por IP (7) ' + s2);
ok(await pedir(B, '2001:db8:1:2:aaaa::1') === 200, 'otra IP (IPv6) sí responde');
const R = await tok('real', 'password'); const s3 = []; for (let i = 0; i < 9; i++) s3.push(await pedir(R, '1.1.1.1'));
ok(s3.slice(0,8).every(x => x === 200), 'registrado no sufre el tope por IP ni el cupo anónimo ' + s3);
// bolsa anónima (USD 2 = 20 llamadas) agotada no afecta a registrados
for (let i = 0; i < 30; i++) await pedir(await tok('a' + i, 'anonymous'), '9.9.' + i + '.1');
ok(await pedir(await tok('z', 'anonymous'), '8.8.8.8') === 503, 'bolsa anónima agotada → 503 BUDGET');
ok(await pedir(await tok('real2', 'password'), '8.8.8.8') === 200, 'registrados siguen con IA');
const g = (await W.default.fetch(new Request('https://w/', { headers: { authorization: 'Bearer ' + R, 'content-length': '3000000' }, method: 'POST', body: 'x' }), env)).status;
ok(g === 413, 'cuerpo > 2 MB → 413');
