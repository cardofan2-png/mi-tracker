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
if ver != os.environ['VER_ESPERADA']: raise SystemExit(f'Versión {ver}, se esperaba ' + os.environ['VER_ESPERADA'])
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
NOV = {'es': '''Moki ahora te avisa a tiempo:
• Calorías: aviso en rojo al llegar al 90 % de tu meta y otro si la pasas.
• Agua: con la app abierta, el recordatorio ahora se ve en azul, con un botón para registrar tu vaso.
• Movimiento: actívalo en Perfil › Ajustes y te avisa tras 75 minutos o más sin pasos, fuera de tu horario de sueño. Puedes pausarlo 2 horas.

Muévete con Moki:
• 5 sentadillas guiadas: el iPhone las cuenta mientras lo sostienes contra el pecho.
• Pasos en vivo: con la app abierta, tus pasos suben al instante.

Corregimos:
• Agua: lo que restas ya no vuelve a aparecer.
• Calorías y porciones: al cambiar los gramos se actualizan las calorías, y las bebidas sin azúcar ya no suman el azúcar.
• Suplementos: márcalos desde Hoy. Medidas: registrar dos veces el mismo día ya no borra lo anterior.
• Comida escrita: entiende mejor las horas, las cantidades en palabras y las calorías que escribes.
• Números con coma decimal, sincronización entre equipos y cambio de cuenta en un mismo teléfono.

Además, desde esta versión la app te avisa cuando haya una nueva.

MokiFit es una guía de bienestar y no reemplaza a tu médico.''',
       'en': '''Moki now gives you a timely nudge:
• Calories: a red alert when you reach 90% of your goal, and another if you go over.
• Water: with the app open, your reminder now shows in blue, with a button to log your glass.
• Movement: turn it on in Profile › Settings and get an alert after 75 minutes or more without steps, outside your sleep hours. You can pause it for 2 hours.

Move with Moki:
• 5 guided squats: your iPhone counts them while you hold it against your chest.
• Live steps: with the app open, your steps go up right away.

Fixes:
• Water: what you subtract no longer comes back.
• Calories and portions: changing the grams now updates the calories, and sugar-free drinks no longer count sugar.
• Supplements: check them off from Today. Measurements: logging twice on the same day no longer erases the first one.
• Typed meals: better at understanding times, amounts in words and the calories you write.
• Decimal commas, sync across devices, and switching accounts on the same phone.

Also, starting with this version, the app tells you when a new one is available.

MokiFit is a wellness guide and does not replace your doctor.'''}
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
nota = '''Thank you for reviewing this update to version 1.136. No account is needed: complete the short onboarding. Language: button at the top of Today (EN).

WHAT IS NEW AND HOW TO TEST IT
1) Calorie alert (on by default). Tap the + (Log) button > Meal > "I\'d rather enter the numbers myself". Enter a meal of at least 90% of the daily goal. A red banner appears; a second one appears when the goal is passed. It is not shown to users whose goal is to gain weight. Switch: Profile > Settings > Calorie alert.
2) Water reminder. Profile > Settings > Reminders (on by default). Scheduled at 9, 11, 13, 15, 17 and 19 h until the water goal is met, for 3 days, then once daily at 11 until the app is reopened. If the app is open, a blue banner offers "Log water".
3) Movement alert (off by default). Profile > Settings > Movement alert > Turn on. iOS asks for notifications and for Apple Health steps. It is a local notification sent after 75 minutes or more without steps, outside the user\'s sleep hours. It needs recorded steps in Apple Health, so it cannot be triggered immediately. "Pause 2 h" and the switch stop it.
4) 5 squats. Profile > Settings > Movement alert > "Do 5 squats" > "Let\'s go". Hold the iPhone against the chest; the motion sensor counts each repetition. "I\'d rather walk" skips it. The screen says the phone cannot see posture and suggests walking in case of pain, dizziness or pregnancy.
5) Live steps (iPhone with step sensor; hidden on iPad). Today > Activity > Connect (Apple Health), then "Live steps". Steps update while the app is open.
6) New version banner on Today. It appears only when the App Store has a newer version, so it will not show during review.
7) Supplements tile on Today (only if the user added any in Plan) and permission texts now also in English and Portuguese.
8) Fixes: water subtraction, calories when grams change, sync and account switching.

WHY WE ASK FOR THESE PERMISSIONS
- Motion: to show live steps while the app is open. Requested only after tapping "Live steps". The squat counter also uses the motion sensor, only while that screen is open.
- Apple Health: to show the user\'s progress and adjust daily goals. Steps are also used for the movement alert. Background delivery is used only to postpone that alert when new steps arrive. The app writes only the water the user logs.
Notifications are requested at first launch; all other permissions after a tap. The app works without them.

WHERE DATA GOES
- Live step sensor readings, squat motion data and the movement alert calculation stay on the device. They are not sent to us or to third parties.
- Separately, if the user creates the optional account, their logs and the Apple Health data shown in the app, including the daily step total, are backed up to that account (Google Firebase). Health data is not used for advertising.

Unchanged: no dose or vial calculator; estimates are labeled as such; AI features ask for consent first; privacy policy in Profile > Settings; data deletion at the bottom of Profile; no in-app purchases. MokiFit is not a medical device.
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
QUE = {'es-MX': '''Qué probar:
1. Calorías: registra comida hasta pasar el 90 % de tu meta. Debe salir el aviso rojo, y otro al pasarla.
2. Movimiento: Perfil › Ajustes › Alerta de movimiento › Activar. Da los permisos, no cierres la app a la fuerza y quédate 75 minutos o más sin caminar. Dinos a qué hora llegó. Camina y confirma que se aplaza.
3. Haz las 5 sentadillas: ¿contó las que hiciste?
4. Pasos en vivo: Hoy › Actividad. Camina con la app abierta y compara con Salud.
5. Agua: suma y resta, cierra y vuelve a abrir. El valor no debe cambiar.
6. Escáner: cambia los gramos y revisa que cambien las calorías.
7. Cierra sesión y entra con otra cuenta: no deben mezclarse los registros.
8. Escribe una comida con la hora, por ejemplo «siete y media arroz con huevo»: las calorías deben ser de una porción normal.
9. Si tomas suplementos, márcalos desde Hoy.
Cuéntanos tu modelo de iPhone y la versión de iOS.''',
       'en-US': """What to test:
1. Calories: log food until you pass 90% of your goal. You should see the red alert, and another when you go over.
2. Movement: Profile › Settings › Movement alert › Turn on. Allow the permissions, don't force-quit the app, and stay 75 minutes or more without walking. Tell us when it arrived. Then walk and check that it is postponed.
3. Do the 5 squats: did it count the ones you did?
4. Live steps: Today › Activity. Walk with the app open and compare with Health.
5. Water: add and subtract, close and reopen. The value should not change.
6. Scanner: change the grams and check that the calories change.
7. Log out and sign in with another account: entries should not mix.
8. Type a meal with the time, for example "seven thirty eggs and toast": the calories should be for a normal portion.
9. If you take supplements, check them off from Today.
Tell us your iPhone model and iOS version."""}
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
