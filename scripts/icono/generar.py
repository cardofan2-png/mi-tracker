"""Genera el ícono de MokiFit (opción C: Moki sobre halo morado claro) para iPhone, Apple Watch, Android, Wear OS y web.
Uso: python3 scripts/icono/generar.py   (desde la raíz del repo). Fuente: scripts/icono/moki.png (Moki recortado, con transparencia)."""
import base64, io, json, os, re
from PIL import Image, ImageDraw, ImageOps

R = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(R, '..', '..'))
MOKI = Image.open(os.path.join(R, 'moki.png')).convert('RGBA')
P, HALO = (91, 61, 245), (122, 99, 255)              # morado de marca y halo
DK, HALO_DK = (30, 27, 46), (46, 42, 66)              # versión oscura

def moki(w):
    h = round(MOKI.height * w / MOKI.width); return MOKI.resize((w, h), Image.LANCZOS)

def icono(S, bg=P, halo=HALO, halo_r=.38, gato=.70, cy=.52):
    im = Image.new('RGBA', (S, S), bg + (255,)); d = ImageDraw.Draw(im); r = S * halo_r
    d.ellipse((S/2 - r, S/2 - r, S/2 + r, S/2 + r), fill=halo + (255,))
    m = moki(round(S * gato)); im.alpha_composite(m, ((S - m.width) // 2, round(S * cy - m.height / 2)))
    return im

def tenido(S):  # variante teñida de iOS: escala de grises (el sistema la colorea)
    return ImageOps.grayscale(icono(S, DK, HALO_DK).convert('RGB'))

def circulo(im):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((0, 0, im.width - 1, im.height - 1), fill=255)
    out = im.copy(); out.putalpha(m); return out

def guardar(im, ruta, rgb=False):
    ruta = os.path.join(ROOT, ruta); os.makedirs(os.path.dirname(ruta), exist_ok=True)
    (im.convert('RGB') if rgb else im).save(ruta, optimize=True); return ruta

# --- iPhone: normal, oscuro y teñido ---
ios = 'ios/App/App/Assets.xcassets/AppIcon.appiconset/'
guardar(icono(1024), ios + 'AppIcon-512@2x.png', rgb=True)
guardar(icono(1024, DK, HALO_DK), ios + 'AppIcon-dark.png', rgb=True)
guardar(tenido(1024), ios + 'AppIcon-tinted.png')
json.dump({'images': [
    {'filename': 'AppIcon-512@2x.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'dark'}], 'filename': 'AppIcon-dark.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'},
    {'appearances': [{'appearance': 'luminosity', 'value': 'tinted'}], 'filename': 'AppIcon-tinted.png', 'idiom': 'universal', 'platform': 'ios', 'size': '1024x1024'}],
    'info': {'author': 'xcode', 'version': 1}}, open(os.path.join(ROOT, ios, 'Contents.json'), 'w'), indent=2)

# --- Apple Watch (el sistema lo recorta en círculo) ---
guardar(icono(1024, halo_r=.40, gato=.66, cy=.53), 'ios/App/MokiWatch/Assets.xcassets/AppIcon.appiconset/icon.png', rgb=True)

# --- Android (teléfono) y Wear OS ---
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
res = 'android/app/src/main/res/'
for d, k in DENS.items():
    L, A = round(48 * k), round(108 * k); vis = A * 2 / 3          # zona segura del ícono adaptable: 72 de 108 dp
    guardar(icono(L), f'{res}mipmap-{d}/ic_launcher.png', rgb=True)
    guardar(circulo(icono(L)), f'{res}mipmap-{d}/ic_launcher_round.png')
    fondo = Image.new('RGBA', (A, A), P + (255,)); r = vis * .38
    ImageDraw.Draw(fondo).ellipse((A/2 - r, A/2 - r, A/2 + r, A/2 + r), fill=HALO + (255,))
    guardar(fondo, f'{res}mipmap-{d}/ic_launcher_background.png', rgb=True)
    frente = Image.new('RGBA', (A, A), (0, 0, 0, 0)); m = moki(round(vis * .70))
    frente.alpha_composite(m, ((A - m.width) // 2, round(A / 2 + vis * .02 - m.height / 2)))
    guardar(frente, f'{res}mipmap-{d}/ic_launcher_foreground.png')
    mono = Image.new('RGBA', (A, A), (0, 0, 0, 0)); mono.putalpha(frente.getchannel('A'))   # silueta para íconos temáticos (Android 13+)
    blanco = Image.new('RGBA', (A, A), (255, 255, 255, 255)); blanco.putalpha(frente.getchannel('A'))
    guardar(blanco, f'{res}mipmap-{d}/ic_launcher_monochrome.png')
    if os.path.isdir(os.path.join(ROOT, f'android/wear/src/main/res/mipmap-{d}')):
        guardar(icono(L), f'android/wear/src/main/res/mipmap-{d}/ic_launcher.png', rgb=True)
        guardar(circulo(icono(L, halo_r=.40, gato=.66, cy=.53)), f'android/wear/src/main/res/mipmap-{d}/ic_launcher_round.png')
for f in ('ic_launcher', 'ic_launcher_round'):
    open(os.path.join(ROOT, res, 'mipmap-anydpi-v26', f + '.xml'), 'w').write(
        '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
        '    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>\n</adaptive-icon>\n')

# --- Web: favicon dentro de index.html y PNG de 512 para las tiendas ---
buf = io.BytesIO(); icono(96).convert('RGB').save(buf, 'PNG', optimize=True)
html = os.path.join(ROOT, 'www/index.html'); s = open(html, encoding='utf8').read()
s, n = re.subn(r'(<link rel="icon" href=")data:image/png;base64,[^"]+', lambda m: m.group(1) + 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), s, count=1)
assert n == 1, 'no encontré el favicon en index.html'; open(html, 'w', encoding='utf8').write(s)
guardar(icono(512), 'scripts/icono/tienda-512.png', rgb=True)
print('✔ Ícono C generado para iPhone (normal, oscuro, teñido), Apple Watch, Android (adaptable y monocromo), Wear OS y web')

# --- Pantalla de carga (Android e iPhone): lienzo crema con el ícono C al centro ---
def carga(w, h):
    im = Image.new('RGBA', (w, h), (250, 247, 242, 255)); s = round(min(w, h) * .30)
    ic = icono(s); m = Image.new('L', (s, s), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, s - 1, s - 1), radius=round(s * .224), fill=255); ic.putalpha(m)
    im.alpha_composite(ic, ((w - s) // 2, (h - s) // 2)); return im.convert('RGB')
import glob
rutas = glob.glob(os.path.join(ROOT, 'android/app/src/main/res/drawable*/splash.png')) + glob.glob(os.path.join(ROOT, 'ios/App/App/Assets.xcassets/Splash.imageset/*.png'))
for p in rutas:
    w, h = Image.open(p).size; carga(w, h).save(p, optimize=True)
print(f'✔ Pantalla de carga actualizada en {len(rutas)} archivos')
