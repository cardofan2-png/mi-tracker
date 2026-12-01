#!/usr/bin/env python3
"""Genera la foto de cada receta en www/platos/<id>.webp (800x600) desde www/recetas.json.

Corre en GitHub Actions (.github/workflows/platos.yml) con un worker temporal de Cloudflare
Workers AI (FLUX.2 [klein] 9B; si falla, FLUX.1 schnell). Las ya hechas con este motor quedan
en scripts/platos-hechas.txt: para rehacer una foto, borra su línea.
Uso: python3 scripts/platos.py [--max N] [ID ...]   (sale con código 3 cuando ya no falta ninguna)
"""
import base64, io, json, os, sys, time, urllib.request
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, 'www', 'platos')
HECHAS = os.path.join(RAIZ, 'scripts', 'platos-hechas.txt')
d = json.load(open(os.path.join(RAIZ, 'www', 'recetas.json'), encoding='utf-8'))
ING = (d.get('L') or {}).get('ing', {})
TIPO = {'D': 'breakfast', 'A': 'lunch', 'C': 'dinner', 'S': 'snack', 'P': 'light dessert'}
SKIP = {'salt and spices', 'vegetable oil', 'olive oil', 'zero-calorie sweetener (stevia/erythritol)', 'water'}
URL, KEY = os.environ.get('FOTOS_URL'), os.environ.get('FOTOS_KEY')
MODELOS = ['@cf/black-forest-labs/flux-2-klein-9b', '@cf/black-forest-labs/flux-1-schnell']


def prompt(r):
    ing = ', '.join(x for x in (ING.get(i[0], [i[0]])[0] for i in r['in']) if x not in SKIP)
    de = (r.get('en') or {}).get('de', '')
    return (f"Professional food photography for a recipe app: {r['ne']}. {de} "
            f"A single {TIPO[r['id'][0]]} portion, {r['ro']} home cooking, visibly made with {ing}. "
            "Served on a simple white ceramic plate or bowl on a light wooden table, three-quarter view (45 degrees), "
            "the whole dish in frame and centered, soft natural window light, realistic textures and true-to-life colors, "
            "sharp focus on the food, appetizing, photorealistic. No people, no hands, no text, no labels, no logos, no watermark.")


def generar(p, seed, modelo):
    req = urllib.request.Request(URL, data=json.dumps({'prompt': p, 'seed': seed, 'model': modelo}).encode(),
                                 headers={'x-k': KEY, 'Content-Type': 'application/json', 'User-Agent': 'MokiFit-fotos/1.0'})  # sin esto Cloudflare responde 1010
    j = json.load(urllib.request.urlopen(req, timeout=180))
    return base64.b64decode(j['image'])


def guardar(datos, dst):
    im = Image.open(io.BytesIO(datos)).convert('RGB')
    w, h = im.size; t = min(w, h * 4 // 3)  # ponytail: recorte central a 4:3
    im = im.crop(((w - t) // 2, (h - t * 3 // 4) // 2, (w + t) // 2, (h + t * 3 // 4) // 2))
    im.resize((800, 600), Image.LANCZOS).save(dst, 'WEBP', quality=76, method=6)


if __name__ == '__main__':
    if not (URL and KEY):
        sys.exit('Falta FOTOS_URL/FOTOS_KEY (lo pone el workflow al publicar el worker temporal)')
    args = sys.argv[1:]
    tope = int(args[args.index('--max') + 1]) if '--max' in args else 10**6
    ids = {a for a in args if a[:1].isalpha() and not a.startswith('--')}
    hechas = set(open(HECHAS).read().split()) if os.path.exists(HECHAS) else set()
    os.makedirs(OUT, exist_ok=True)
    pend = [r for r in d['r'] if r['id'] not in hechas and (not ids or r['id'] in ids)]
    if not pend:
        print('No falta ninguna foto'); sys.exit(3)
    n = 0
    for r in pend[:tope]:
        p, seed = prompt(r), sum(map(ord, r['id']))
        for intento in range(5):
            modelo = MODELOS[0 if intento < 3 else 1]
            try:
                guardar(generar(p, seed + intento, modelo), os.path.join(OUT, r['id'] + '.webp'))
                with open(HECHAS, 'a') as f: f.write(r['id'] + '\n')
                n += 1; print('OK', r['id'], modelo.split('/')[-1], flush=True)
                break
            except Exception as e:
                msg = e.read().decode()[:200] if hasattr(e, 'read') else str(e)[:200]
                print('..', r['id'], modelo.split('/')[-1], 'falló:', msg, flush=True)
                time.sleep(4 * (intento + 1))
    print(f'Tanda lista: {n} nuevas, faltan {len(pend) - n}')
