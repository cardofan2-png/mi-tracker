#!/usr/bin/env python3
"""Genera la foto de cada receta en www/platos/<id>.webp (640x480) desde www/recetas.json.

Corre en GitHub Actions (.github/workflows/platos.yml). Solo crea las que faltan,
así que para rehacer una foto basta con borrar su archivo.
Motor: Workers AI de Cloudflare (flux-1-schnell) si el token lo permite; si no, Pollinations.
Uso: python3 scripts/platos.py [ID ...]
"""
import base64, io, json, os, sys, time, urllib.parse, urllib.request
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(RAIZ, 'www', 'platos')
d = json.load(open(os.path.join(RAIZ, 'www', 'recetas.json'), encoding='utf-8'))
ING = (d.get('L') or {}).get('ing', {})
TIPO = {'D': 'breakfast', 'A': 'lunch', 'C': 'dinner', 'S': 'snack', 'P': 'light dessert'}
SKIP = {'salt and spices', 'vegetable oil', 'olive oil', 'zero-calorie sweetener (stevia/erythritol)', 'water'}
ACC, TOK = os.environ.get('CLOUDFLARE_ACCOUNT_ID'), os.environ.get('CLOUDFLARE_API_TOKEN')


def prompt(r):
    ing = [ING.get(i[0], [i[3] if len(i) > 3 else i[0]])[0] for i in r['in']]
    ing = ', '.join(x for x in ing if x not in SKIP)
    return (f"Appetizing realistic food photograph of {r['ne']} ({TIPO[r['id'][0]]}, {r['ro']} home cooking), "
            f"made with {ing}. Single portion served on a simple ceramic plate or bowl on a wooden table, "
            "45 degree angle, soft natural daylight, shallow depth of field. No people, no hands, no text, no logos.")


def cloudflare(p, seed):
    req = urllib.request.Request(
        f'https://api.cloudflare.com/client/v4/accounts/{ACC}/ai/run/@cf/black-forest-labs/flux-1-schnell',
        data=json.dumps({'prompt': p, 'steps': 8, 'seed': seed}).encode(),
        headers={'Authorization': f'Bearer {TOK}', 'Content-Type': 'application/json'})
    j = json.load(urllib.request.urlopen(req, timeout=120))
    return base64.b64decode(j['result']['image'])


def pollinations(p, seed):
    u = ('https://image.pollinations.ai/prompt/' + urllib.parse.quote(p) +
         f'?width=768&height=576&nologo=true&model=flux&seed={seed}')
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'MokiFit'}), timeout=180).read()


os.makedirs(OUT, exist_ok=True)
ids = set(sys.argv[1:])
motores = [m for m in ([cloudflare] if ACC and TOK else []) + [pollinations]]
hechas = fallas = 0
for r in d['r']:
    dst = os.path.join(OUT, r['id'] + '.webp')
    if (ids and r['id'] not in ids) or os.path.exists(dst):
        continue
    p, seed = prompt(r), sum(map(ord, r['id']))
    for intento in range(6):
        m = motores[0]
        try:
            im = Image.open(io.BytesIO(m(p, seed))).convert('RGB')
            if m is pollinations:  # ponytail: quita la franja de abajo con la marca de agua de Pollinations
                im = im.crop((0, 0, im.width, int(im.height * .9)))
            w, h = im.size; t = min(w, h * 4 // 3)  # ponytail: recorte central a 4:3
            im = im.crop(((w - t) // 2, (h - t * 3 // 4) // 2, (w + t) // 2, (h + t * 3 // 4) // 2)).resize((640, 480), Image.LANCZOS)
            im.save(dst, 'WEBP', quality=72, method=6)
            hechas += 1; print('OK', r['id'], m.__name__, os.path.getsize(dst), 'bytes', flush=True)
            if m is pollinations: time.sleep(16)  # ponytail: límite anónimo de Pollinations (~1 cada 15 s)
            break
        except Exception as e:
            print('..', r['id'], m.__name__, 'falló:', str(e)[:160], flush=True)
            if m is cloudflare and len(motores) > 1 and intento == 0:
                motores.pop(0)  # token sin permiso de Workers AI: seguimos con Pollinations
            time.sleep(20 * (intento + 1))
    else:
        fallas += 1
print(f'Listo: {hechas} nuevas, {fallas} sin foto, {len(os.listdir(OUT))} en total')
