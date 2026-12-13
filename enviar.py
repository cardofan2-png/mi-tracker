# Reenvío de MokiFit a revisión de Apple (autorizado por Ricardo el 1-dic-2026)
import os, time, json, urllib.request, urllib.error, jwt
kid, iss, p8 = os.environ['ASC_KEY_ID'], os.environ['ASC_ISSUER_ID'], os.environ['ASC_KEY_P8']
BUILD = os.environ['BUILD_NUM']
body = ''.join(p8.replace('-----BEGIN PRIVATE KEY-----', '').replace('-----END PRIVATE KEY-----', '').split())
pem = '-----BEGIN PRIVATE KEY-----\n' + '\n'.join(body[i:i+64] for i in range(0, len(body), 64)) + '\n-----END PRIVATE KEY-----\n'
def tok(): return jwt.encode({'iss': iss, 'iat': int(time.time()), 'exp': int(time.time()) + 900, 'aud': 'appstoreconnect-v1'}, pem, algorithm='ES256', headers={'kid': kid})
def api(m, p, data=None):
    r = urllib.request.Request('https://api.appstoreconnect.apple.com' + p, method=m, data=json.dumps(data).encode() if data else None,
                               headers={'Authorization': 'Bearer ' + tok(), 'Content-Type': 'application/json'})
    try:
        x = urllib.request.urlopen(r).read(); return json.loads(x) if x else {}
    except urllib.error.HTTPError as e:
        print('ERROR', m, p, e.code, e.read().decode()[:6000]); raise
aid = api('GET', '/v1/apps?filter[bundleId]=com.ricardo.mitracker')['data'][0]['id']
# 1) esperar que Apple procese la compilación
for i in range(60):
    bs = api('GET', f'/v1/builds?filter[app]={aid}&filter[version]={BUILD}&include=preReleaseVersion')
    if bs['data'] and bs['data'][0]['attributes']['processingState'] == 'VALID': break
    print('esperando compilación', BUILD, bs['data'][0]['attributes']['processingState'] if bs['data'] else 'aún no llega'); time.sleep(60)
else: raise SystemExit('La compilación no terminó de procesarse')
b = bs['data'][0]; ver = bs['included'][0]['attributes']['version']
print('BUILD', BUILD, 'versión', ver, 'cifrado', b['attributes'].get('usesNonExemptEncryption'))
# 1b) si hay un envío esperando revisión, se retira (autorizado por Ricardo el 4-dic-2026 para reemplazarlo por 1.94)
if os.environ.get('ENVIAR') == 'si':
    for sb in api('GET', f'/v1/reviewSubmissions?filter[app]={aid}&filter[platform]=IOS&limit=10')['data']:
        if sb['attributes']['state'] in ('WAITING_FOR_REVIEW', 'IN_REVIEW'):
            api('PATCH', f'/v1/reviewSubmissions/{sb["id"]}', {'data': {'type': 'reviewSubmissions', 'id': sb['id'], 'attributes': {'canceled': True}}})
            print('RETIRADO', sb['id'], sb['attributes']['state'])
    for i in range(30):
        st = [x['attributes']['appStoreState'] for x in api('GET', f'/v1/apps/{aid}/appStoreVersions?filter[platform]=IOS&limit=5')['data']]
        print('estado tras retirar:', st)
        if not any(x in ('WAITING_FOR_REVIEW', 'IN_REVIEW') for x in st): break
        time.sleep(20)
# 2) versión editable (la rechazada) → número de versión y compilación nuevos
vs = api('GET', f'/v1/apps/{aid}/appStoreVersions?filter[platform]=IOS&limit=5')['data']
print('VERSIONES', [(x['attributes']['versionString'], x['attributes']['appStoreState']) for x in vs])
ED = ('REJECTED', 'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'METADATA_REJECTED', 'READY_FOR_REVIEW', 'INVALID_BINARY')
if not any(x['attributes']['appStoreState'] in ED for x in vs):  # la anterior ya está a la venta: se crea la versión de la actualización
    nv = api('POST', '/v1/appStoreVersions', {'data': {'type': 'appStoreVersions', 'attributes': {'platform': 'IOS', 'versionString': ver, 'releaseType': 'AFTER_APPROVAL'},
             'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})['data']
    print('VERSION NUEVA', ver, nv['id']); vs = [nv] + vs
v = [x for x in vs
     if x['attributes']['appStoreState'] in ('REJECTED', 'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'METADATA_REJECTED', 'READY_FOR_REVIEW', 'INVALID_BINARY', 'DEVELOPER_REJECTED')][0]
vid = v['id']; print('VERSION', v['attributes']['versionString'], '→', ver)
if v['attributes']['versionString'] != ver:
    api('PATCH', f'/v1/appStoreVersions/{vid}', {'data': {'type': 'appStoreVersions', 'id': vid, 'attributes': {'versionString': ver}}})
api('PATCH', f'/v1/appStoreVersions/{vid}/relationships/build', {'data': {'type': 'builds', 'id': b['id']}})
# 2b) novedades de la versión (obligatorias en actualizaciones)
NOV = {'es': 'Nuevo escáner de comida con IA: toma una foto y MokiFit nombra cada alimento en vivo, con gramos y calorías que puedes ajustar. Ahora también en iPad. Además: pasos de Apple Salud en iPhone y iPad, botón para ver la contraseña, calorías del plan iguales en todas las pantallas, dictado por voz y fotos más confiables, lector de códigos de barras en iPhone y tus registros sincronizados entre todos tus equipos.',
       'en': 'New AI food scanner: take a photo and MokiFit names each food live, with grams and calories you can adjust. Now on iPad too. Also: Apple Health steps on iPhone and iPad, show-password button, plan calories consistent across screens, more reliable voice dictation and photos, barcode scanner on iPhone, and your logs synced across all your devices.'}
for loc in api('GET', f'/v1/appStoreVersions/{vid}/appStoreVersionLocalizations')['data']:
    try:
        api('PATCH', f'/v1/appStoreVersionLocalizations/{loc["id"]}', {'data': {'type': 'appStoreVersionLocalizations', 'id': loc['id'],
            'attributes': {'whatsNew': NOV['es' if loc['attributes']['locale'].startswith('es') else 'en']}}})
        print('NOVEDADES', loc['attributes']['locale'])
    except Exception: print('NOVEDADES: no se pudo en', loc['attributes']['locale'])
# 3) nota para los revisores
priv = 'https://mokifit.com/privacidad.html'
assert urllib.request.urlopen(priv).status == 200
ai = [x for x in api('GET', f'/v1/apps/{aid}/appInfos')['data'] if x['attributes'].get('appStoreState') != 'READY_FOR_SALE'][0]['id']
for l in api('GET', f'/v1/appInfos/{ai}/appInfoLocalizations')['data']:
    if l['attributes'].get('privacyPolicyUrl') != priv:
        try:
            api('PATCH', f'/v1/appInfoLocalizations/{l["id"]}', {'data': {'type': 'appInfoLocalizations', 'id': l['id'], 'attributes': {'privacyPolicyUrl': priv}}})
            print('PRIVACIDAD actualizada en', l['attributes']['locale'])
        except Exception: print('PRIVACIDAD: no se pudo cambiar en', l['attributes']['locale'])
print('PRIVACIDAD', priv, urllib.request.urlopen(priv).status)
rd = api('GET', f'/v1/appStoreVersions/{vid}/appStoreReviewDetail')['data']
a = rd['attributes']; print('CUENTA DEMO', 'sí' if a.get('demoAccountName') else 'NO', '· requerida:', a.get('demoAccountRequired'))
nota = ("Thank you for approving version 1.112. What is new in this update:\n"
 "- iPad support (universal app). The layout adapts to the larger screen.\n"
 "- AI food scanner: after the user takes or picks a meal photo, the AI assistant lists each food with estimated grams and calories as it identifies them. "
 "The photo is only sent after the same explicit in-app consent reviewed before (Settings lets the user withdraw it). Results are labeled as AI estimates and are fully editable.\n"
 "- Apple Health: steps are read only after the user taps 'Connect Apple Health here' on each device (no permission prompt at launch). Health data is not used for advertising.\n"
 "- Fixes: status-bar safe areas on iPhone, show-password button, consistent calorie plan, more reliable dictation, photos and barcode scanning, and sync of logs across the user's devices.\n"
 "Unchanged from the approved version: no dose or vial calculator, the estimated medication level is labeled as an approximation with its source, privacy policy in Settings (" + priv + "), account deletion in Profile, and no in-app purchases in this version.")[:3900]
api('PATCH', f'/v1/appStoreReviewDetails/{rd["id"]}', {'data': {'type': 'appStoreReviewDetails', 'id': rd['id'], 'attributes': {'notes': nota}}})
print('NOTA PARA EL REVISOR:\n' + nota)
if os.environ.get('ENVIAR') != 'si': raise SystemExit(0)  # solo preparar: se envía cuando Ricardo dé el visto bueno
# 3b) capturas del Apple Watch y del iPad de 13 in (obligatorias: la compilación incluye el reloj y ahora es universal)
import glob, hashlib, struct
TIPOS = {(2048, 2732): 'APP_IPAD_PRO_3GEN_129', (2064, 2752): 'APP_IPAD_PRO_3GEN_129', (422, 514): 'APP_WATCH_ULTRA', (410, 502): 'APP_WATCH_ULTRA', (416, 496): 'APP_WATCH_SERIES_10', (396, 484): 'APP_WATCH_SERIES_7', (368, 448): 'APP_WATCH_SERIES_4'}
def tam(f): w, h = struct.unpack('>II', open(f, 'rb').read()[16:24]); return w, h
for loc in api('GET', f'/v1/appStoreVersions/{vid}/appStoreVersionLocalizations')['data']:
    lang = 'es' if loc['attributes']['locale'].startswith('es') else 'en'
    borrados = set()
    sets = {x['attributes']['screenshotDisplayType']: x['id'] for x in api('GET', f'/v1/appStoreVersionLocalizations/{loc["id"]}/appScreenshotSets')['data']}
    for f in sorted(glob.glob(f'shots/{lang}/*.png') + glob.glob(f'shots-ipad/{lang}/*.png')):
        t = TIPOS.get(tam(f)); print('CAPTURA', loc['attributes']['locale'], f, tam(f), t)
        if not t: continue
        if t in sets and t not in borrados:
            borrados.add(t)
            for sc in api('GET', f'/v1/appScreenshotSets/{sets[t]}/appScreenshots')['data']: api('DELETE', f'/v1/appScreenshots/{sc["id"]}')
        elif t not in sets:
            borrados.add(t)
            sets[t] = api('POST', '/v1/appScreenshotSets', {'data': {'type': 'appScreenshotSets', 'attributes': {'screenshotDisplayType': t},
                      'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': loc['id']}}}}})['data']['id']
        datos = open(f, 'rb').read()
        sc = api('POST', '/v1/appScreenshots', {'data': {'type': 'appScreenshots', 'attributes': {'fileName': os.path.basename(f), 'fileSize': len(datos)},
                 'relationships': {'appScreenshotSet': {'data': {'type': 'appScreenshotSets', 'id': sets[t]}}}}})['data']
        for op in sc['attributes']['uploadOperations']:
            r = urllib.request.Request(op['url'], method=op['method'], data=datos[op['offset']:op['offset'] + op['length']],
                                       headers={h['name']: h['value'] for h in op['requestHeaders']})
            urllib.request.urlopen(r).read()
        api('PATCH', f'/v1/appScreenshots/{sc["id"]}', {'data': {'type': 'appScreenshots', 'id': sc['id'], 'attributes': {'uploaded': True, 'sourceFileChecksum': hashlib.md5(datos).hexdigest()}}})
for i in range(20):  # Apple procesa las capturas antes de permitir el envío
    estados = [x['attributes'].get('assetDeliveryState', {}).get('state') for loc in api('GET', f'/v1/appStoreVersions/{vid}/appStoreVersionLocalizations')['data']
               for st in api('GET', f'/v1/appStoreVersionLocalizations/{loc["id"]}/appScreenshotSets')['data'] if st['attributes']['screenshotDisplayType'].startswith(('APP_WATCH', 'APP_IPAD'))
               for x in api('GET', f'/v1/appScreenshotSets/{st["id"]}/appScreenshots')['data']]
    print('capturas reloj/iPad:', estados)
    if estados and all(e == 'COMPLETE' for e in estados): break
    time.sleep(15)
# 4) reenviar
subs = api('GET', f'/v1/reviewSubmissions?filter[app]={aid}&filter[platform]=IOS&limit=10')['data']
con_version = None
for sb in subs:
    if sb['attributes']['state'] not in ('UNRESOLVED_ISSUES', 'READY_FOR_REVIEW'): continue
    items = api('GET', f'/v1/reviewSubmissions/{sb["id"]}/items')['data']
    print('ENVIO', sb['id'], sb['attributes']['state'], len(items), 'elementos')
    if items and not con_version: con_version = sb['id']
    elif not items:  # envío vacío que quedó de un intento anterior
        print('  vacío: se ignora (Apple lo descarta solo)')
if not con_version:  # el envío anterior se retiró: se usa uno vacío (o uno nuevo) y se le agrega la versión
    vacios = [sb['id'] for sb in subs if sb['attributes']['state'] == 'READY_FOR_REVIEW']
    con_version = vacios[0] if vacios else api('POST', '/v1/reviewSubmissions', {'data': {'type': 'reviewSubmissions', 'attributes': {'platform': 'IOS'},
                  'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})['data']['id']
    api('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems',
        'relationships': {'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': con_version}},
                          'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}})
    print('VERSION AGREGADA al envío', con_version)
for it in api('GET', f'/v1/reviewSubmissions/{con_version}/items')['data']:
    print('ELEMENTO', it['id'], it['attributes'])
    if it['attributes'].get('state') in ('REJECTED', 'UNRESOLVED') or it['attributes'].get('resolved') is False:
        try: api('PATCH', f'/v1/reviewSubmissionItems/{it["id"]}', {'data': {'type': 'reviewSubmissionItems', 'id': it['id'], 'attributes': {'resolved': True}}}); print('  marcado como resuelto')
        except Exception: pass
for intento in range(8):
    try:
        api('PATCH', f'/v1/reviewSubmissions/{con_version}', {'data': {'type': 'reviewSubmissions', 'id': con_version, 'attributes': {'submitted': True}}})
        print('ENVIADO', con_version); break
    except Exception:
        print('reintento en 60 s'); time.sleep(60)
else: raise SystemExit('Apple aún no acepta el envío')
for s in api('GET', f'/v1/reviewSubmissions?filter[app]={aid}&limit=3')['data']:
    print('REVISION', s['attributes']['state'], s['attributes'].get('submittedDate'))
print('ESTADO', api('GET', f'/v1/appStoreVersions/{vid}')['data']['attributes']['appStoreState'])

# 5) TestFlight: la misma compilación al grupo externo (con notas de qué probar) y a revisión beta
QUE = {'es-MX': 'Escáner de comida con IA en vivo: toma una foto y mira cómo nombra cada alimento con una flecha. Ahora también en iPad. Prueba los pasos de Apple Salud, el dictado por voz, el lector de códigos de barras y que tus registros aparezcan en todos tus equipos; cuéntanos cualquier error.',
       'en-US': 'Live AI food scanner: take a photo and watch it name each food with an arrow. Now on iPad too. Try Apple Health steps, voice dictation, the barcode scanner and that your logs show up on all your devices; tell us about any bug.'}
locs = {x['attributes']['locale']: x['id'] for x in api('GET', f'/v1/builds/{b["id"]}/betaBuildLocalizations')['data']}
for loc, txt in QUE.items():
    if loc in locs: api('PATCH', f'/v1/betaBuildLocalizations/{locs[loc]}', {'data': {'type': 'betaBuildLocalizations', 'id': locs[loc], 'attributes': {'whatsNew': txt}}})
    else: api('POST', '/v1/betaBuildLocalizations', {'data': {'type': 'betaBuildLocalizations', 'attributes': {'locale': loc, 'whatsNew': txt}, 'relationships': {'build': {'data': {'type': 'builds', 'id': b['id']}}}}})
g = [x for x in api('GET', f'/v1/apps/{aid}/betaGroups')['data'] if x['attributes']['name'] == 'Testers MokiFit'][0]
api('POST', f'/v1/betaGroups/{g["id"]}/relationships/builds', {'data': [{'type': 'builds', 'id': b['id']}]})
print('TESTFLIGHT: build', BUILD, 'en el grupo', g['attributes']['name'])
try:
    api('POST', '/v1/betaAppReviewSubmissions', {'data': {'type': 'betaAppReviewSubmissions', 'relationships': {'build': {'data': {'type': 'builds', 'id': b['id']}}}}})
    print('TESTFLIGHT: enviada a revisión beta')
except Exception: print('TESTFLIGHT: revisión beta ya enviada o no requerida')
