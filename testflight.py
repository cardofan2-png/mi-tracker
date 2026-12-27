# SOLO TestFlight: pone la compilación en el grupo externo y la envía a revisión beta. No toca la App Store. (autorizado por Ricardo el 16-dic-2026)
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
assert ver == os.environ['VER_ESPERADA'], f'La compilación {BUILD} es {ver}, no la esperada'
# 5) TestFlight: la misma compilación al grupo externo (con notas de qué probar) y a revisión beta
QUE = {'es-MX': '''Qué probar en esta versión:
1. Comida escrita: escribe como hablas, por ejemplo «pedí 3 empanadas y comí una» o «sobre las 9 comí una arepa». Debe contar solo lo que comiste y no confundir la hora con la cantidad.
2. Hoy: en las tarjetas solo se mueve el Moki de «Muévete hoy». Revisa que ningún texto ni imagen quede cortado.
3. Historial: ábrelo con su botón, mira un día pasado y registra ahí lo que te faltó.
4. «Muévete hoy»: elige una actividad y mueve la barra de ritmo. Moki debe acelerar o desacelerar contigo.
5. Con Apple Watch: empieza un ejercicio en el iPhone. El reloj debe abrir MokiFit, pedir permiso y mostrar tu pulso y calorías en vivo.
6. Pausa, continúa y termina el ejercicio, y revisa que quede en tu historial una sola vez.
7. Gira el teléfono o úsalo con letra grande y cuéntanos si algo se ve estirado o encimado.
Cuéntanos tu modelo de iPhone, de Apple Watch y la versión de iOS.''',
       'en-US': '''What to test in this version:
1. Typed meals: write the way you talk, for example "I ordered 3 burgers and ate one" or "around 9 I had a banana". It should count only what you ate and not mistake the time for a quantity.
2. Today: only the Moki on "Move today" moves. Check that no text or image is cut off.
3. History: open it with its button, view a past day and log what you missed there.
4. "Move today": choose an activity and drag the pace bar. Moki should speed up or slow down with you.
5. With Apple Watch: start a workout on the iPhone. The watch should open MokiFit, ask for permission and show your heart rate and calories live.
6. Pause, resume and finish the workout, and check it appears in your history only once.
7. Rotate the phone or use larger text and tell us if anything looks stretched or overlapping.
Tell us your iPhone and Apple Watch models and your iOS version.'''}
locs = {x['attributes']['locale']: x['id'] for x in api('GET', f'/v1/builds/{b["id"]}/betaBuildLocalizations')['data']}
for loc, txt in QUE.items():
    if loc in locs: api('PATCH', f'/v1/betaBuildLocalizations/{locs[loc]}', {'data': {'type': 'betaBuildLocalizations', 'id': locs[loc], 'attributes': {'whatsNew': txt}}})
    else: api('POST', '/v1/betaBuildLocalizations', {'data': {'type': 'betaBuildLocalizations', 'attributes': {'locale': loc, 'whatsNew': txt}, 'relationships': {'build': {'data': {'type': 'builds', 'id': b['id']}}}}})
g = [x for x in api('GET', f'/v1/apps/{aid}/betaGroups')['data'] if x['attributes']['name'] == 'Testers MokiFit'][0]
print('ANTES', api('GET', f'/v1/builds/{b["id"]}/buildBetaDetail')['data']['attributes'], b['attributes'].get('buildAudienceType'))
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
print('ESTADO BETA', api('GET', f'/v1/builds/{b["id"]}/buildBetaDetail')['data']['attributes'])
