# Envío de MokiFit 1.385 (build 122) a revisión de la App Store y a TestFlight (autorizado por Ricardo el 24-dic-2026, «Envía a todos»)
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
if ver != os.environ['VER_ESPERADA']: raise SystemExit(f'Versión {ver}, se esperaba ' + os.environ['VER_ESPERADA'])
print('BUILD', BUILD, 'versión', ver, 'cifrado', b['attributes'].get('usesNonExemptEncryption'))
# 1b) si ya hay un envío en revisión NO se retira (para reintentar solo TestFlight usar testflight.py)
if os.environ.get('ENVIAR') == 'si':
    for sb in api('GET', f'/v1/reviewSubmissions?filter[app]={aid}&filter[platform]=IOS&limit=10')['data']:
        if sb['attributes']['state'] in ('WAITING_FOR_REVIEW', 'IN_REVIEW'):
            raise SystemExit('Ya hay un envío en revisión (' + sb['id'] + '): no se retira. Para solo TestFlight usa testflight.py')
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
NOV = {'es': '''Moki se renovó:
• Moki entrenador y, para las usuarias, Moki en top y leggins. Moki cambia con tu día: feliz, con sed o cansado.
• Nuevo video de bienvenida.

Nuevo:
• Juega con Moki: minijuego en Hoy. Tus pasos y tu agua del día te dan escudos.
• «¿Qué tienes en tu cocina?» (Plan › Menú): escribe tus ingredientes o toma una foto de tu nevera y Moki te sugiere recetas con calorías.
• Ciclo menstrual (opcional): tarjeta con la fase estimada y la próxima regla.
• Recomposición corporal: nuevo objetivo para bajar grasa y ganar fuerza casi sin cambiar tu peso.
• Sentadillas: elige cuántas hacer, de 5 a 50.
• Editar comida alimento por alimento, y tus pasos en el Apple Watch.

Corregimos:
• Comida escrita: horas, fracciones y plurales («2 pasteles de zanahoria»).
• Peso, agua, ayuno y ajustes ya no se deshacen entre equipos.
• Al escribir un número fuera de rango, la app te avisa en vez de cambiarlo.

MokiFit es una guía de bienestar y no reemplaza a tu médico.''',
       'pt': '''Moki está de visual novo:
• Moki treinador e, para as usuárias, Moki de top e legging. O Moki muda com o seu dia: feliz, com sede ou cansado.
• Novo vídeo de boas-vindas.

Novidades:
• Jogue com o Moki: minijogo na tela Hoje. Seus passos e sua água do dia dão escudos.
• “O que você tem na cozinha?” (Plano › Cardápio): digite seus ingredientes ou tire uma foto da geladeira e o Moki sugere receitas com calorias.
• Ciclo menstrual (opcional): cartão com a fase estimada e a próxima menstruação.
• Recomposição corporal: novo objetivo para perder gordura e ganhar força quase sem mudar seu peso.
• Agachamentos: escolha quantos fazer, de 5 a 50.
• Editar refeição alimento por alimento, e seus passos no Apple Watch.

Correções:
• Refeição digitada: horários, frações e plurais.
• Peso, água, jejum e ajustes não se desfazem mais entre aparelhos.
• Ao digitar um número fora do intervalo, o app avisa em vez de alterá-lo.

O MokiFit é um guia de bem-estar e não substitui o seu médico.''',
       'en': '''Moki has a new look:
• Coach Moki, and for women, Moki in a sports top and leggings. Moki changes with your day: happy, thirsty or tired.
• New welcome video.

New:
• Play with Moki: a mini game on Today. Your steps and water for the day earn shields.
• "What's in your kitchen?" (Plan › Menu): type your ingredients or snap a photo of your fridge and Moki suggests recipes with calories.
• Menstrual cycle (optional): a card with the estimated phase and your next period.
• Body recomposition: a new goal to lose fat and gain strength while your weight stays about the same.
• Squats: choose how many, from 5 to 50.
• Edit a meal food by food, and your steps on Apple Watch.

Fixes:
• Typed meals: times, fractions and plurals.
• Weight, water, fasting and settings no longer get undone across devices.
• If you type a number out of range, the app tells you instead of changing it.

MokiFit is a wellness guide and does not replace your doctor.'''}
for loc in api('GET', f'/v1/appStoreVersions/{vid}/appStoreVersionLocalizations')['data']:
    try:
        api('PATCH', f'/v1/appStoreVersionLocalizations/{loc["id"]}', {'data': {'type': 'appStoreVersionLocalizations', 'id': loc['id'],
            'attributes': {'whatsNew': NOV[loc['attributes']['locale'][:2] if loc['attributes']['locale'][:2] in NOV else 'en']}}})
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
nota = '''Thank you for reviewing this update (version 1.385). No account is needed: complete the short onboarding. Language: button at the top of Today (EN). No in-app purchases.

WHAT IS NEW AND HOW TO TEST IT
1) New mascot art (coach cat; female version when the user picks "Female" in onboarding ("How do you identify?")) and a new welcome video.
2) Mini game "Moki Pasos": Today > "Play with Moki" card > Play. A simple tap game with no violence, no ads, no purchases and no chat. Steps and water logged that day give in-game shields.
3) "What's in your kitchen?": Plan > Menu. Type ingredients to get recipes from the built-in recipe book (offline). Optional: take a photo of the fridge or pantry; the photo is sent to our server and on to the AI provider (Anthropic) only after the user accepts the AI notice, to list the foods. Allergies and diet from the profile are applied.
4) Menstrual cycle (optional, women only): an onboarding step that can be answered "Not now" or "Does not apply", or Profile > Settings > Menstrual cycle. It shows an estimated phase and next period. It is informational, not a medical or contraceptive tool, and suggests seeing a doctor in specific cases. Turning it off deletes that data.
5) Body recomposition: a 4th goal in onboarding (same weight, slight deficit, protein and strength training).
6) Squats: Profile > Settings > Movement alert: choose 5 to 50 with - / +.
8) Meal editing food by food (Today > "View or fix today's meals"), and steps on the Apple Watch app: the "Show steps" button asks for the watch's Motion permission; readings stay on the watch.
9) Fixes: typed meals, sync between devices, and out-of-range numbers now show a message instead of being changed.

PERMISSIONS (unchanged purposes)
- Camera: meal photo, fridge/pantry photo, barcodes and progress photos. Requested only after a tap.
- Motion: live steps and squat counting while the app is open; readings stay on the iPhone and Apple Watch.
- Apple Health: to show progress and adjust daily goals; the app writes only the water the user logs. Health data is not used for advertising.

WHERE DATA GOES
Logs, including the optional cycle data, are stored on the device. If the user creates the optional account, they are backed up to that account (Google Firebase). AI features (meal photo, chat, kitchen photo and AI recipes) run only after the user accepts an in-app notice that names the provider (Anthropic) and lists what is sent: the text or photo plus profile and plan data and, only if the user turned it on, a cycle summary (day, length, estimated phase, hormonal contraceptive yes/no). Nothing is sent for advertising.

Unchanged: no dose or vial calculator; estimates are labeled as such; privacy policy in Profile > Settings; data and account deletion at the bottom of Profile. MokiFit is not a medical device.
Privacy policy: https://mokifit.com/privacidad.html'''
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
QUE = {'es-MX': '''Qué probar en esta versión:
1. Moki nuevo: entrenador, y en top y leggins si elegiste «Femenino». Moki cambia: feliz, con sed o cansado.
2. Juega con Moki (Hoy): escudos por pasos y agua.
3. «¿Qué tienes en tu cocina?» (Plan › Menú): escribe ingredientes o toma foto de la nevera.
4. Ciclo menstrual: Perfil › Configuraciones › Ciclo menstrual.
5. Recomposición corporal: si rehaces el plan, elige ese objetivo.
6. Sentadillas: Perfil › Configuraciones › Alerta de movimiento, de 5 a 50.
7. Escribe un peso o una edad fuera de rango: debe avisarte y no cambiar el número.
Cuéntanos tu modelo de iPhone y la versión de iOS.''',
       'en-US': '''What to test in this version:
1. New Moki: coach, and in a top and leggings if you chose "Female". Moki changes: happy, thirsty or tired.
2. Play with Moki (Today): shields from steps and water.
3. "What's in your kitchen?" (Plan › Menu): type ingredients or take a photo of your fridge.
4. Menstrual cycle: Profile › Settings › Menstrual cycle.
5. Body recomposition: if you redo your plan, choose that goal.
6. Squats: Profile › Settings › Movement alert, 5 to 50.
7. Type a weight or age out of range: it should warn you and not change the number.
Tell us your iPhone model and iOS version.'''}
locs = {x['attributes']['locale']: x['id'] for x in api('GET', f'/v1/builds/{b["id"]}/betaBuildLocalizations')['data']}
for loc, txt in QUE.items():
    if loc in locs: api('PATCH', f'/v1/betaBuildLocalizations/{locs[loc]}', {'data': {'type': 'betaBuildLocalizations', 'id': locs[loc], 'attributes': {'whatsNew': txt}}})
    else: api('POST', '/v1/betaBuildLocalizations', {'data': {'type': 'betaBuildLocalizations', 'attributes': {'locale': loc, 'whatsNew': txt}, 'relationships': {'build': {'data': {'type': 'builds', 'id': b['id']}}}}})
g = [x for x in api('GET', f'/v1/apps/{aid}/betaGroups')['data'] if x['attributes']['name'] == 'Testers MokiFit'][0]
for k in range(12):  # recién subida, Apple tarda en ofrecerla a los grupos
    try: api('POST', f'/v1/betaGroups/{g["id"]}/relationships/builds', {'data': [{'type': 'builds', 'id': b['id']}]}); break
    except Exception: print('reintento en 60 s', flush=True); time.sleep(60)
else: raise SystemExit('Apple aún no ofrece la compilación al grupo')
print('TESTFLIGHT: build', BUILD, 'en el grupo', g['attributes']['name'])
# Aviso por correo a los testers (regla de Ricardo, 24-dic-2026: siempre). TestFlight lo envía al quedar disponible la compilación.
bbd = api('GET', f'/v1/builds/{b["id"]}/buildBetaDetail')['data']
if not bbd['attributes'].get('autoNotifyEnabled'):
    api('PATCH', f'/v1/buildBetaDetails/{bbd["id"]}', {'data': {'type': 'buildBetaDetails', 'id': bbd['id'], 'attributes': {'autoNotifyEnabled': True}}})
print('TESTFLIGHT: aviso automático por correo activado')
if bbd['attributes'].get('externalBuildState') == 'IN_BETA_TESTING':  # ya aprobada: se avisa ahora
    try: api('POST', '/v1/buildBetaNotifications', {'data': {'type': 'buildBetaNotifications', 'relationships': {'build': {'data': {'type': 'builds', 'id': b['id']}}}}}); print('TESTFLIGHT: correo enviado a los testers')
    except Exception: print('TESTFLIGHT: el correo ya se había enviado')

try:
    api('POST', '/v1/betaAppReviewSubmissions', {'data': {'type': 'betaAppReviewSubmissions', 'relationships': {'build': {'data': {'type': 'builds', 'id': b['id']}}}}})
    print('TESTFLIGHT: enviada a revisión beta')
except Exception: print('TESTFLIGHT: revisión beta ya enviada o no requerida')
