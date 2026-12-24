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
1. Moki nuevo: el gato entrenador en Hoy, el chat, los widgets y el video de bienvenida.
2. Tarjeta del juego en Hoy: escudos por pasos y agua, récord y botón Jugar.
3. Ciclo menstrual (mujeres): Perfil › Configuraciones › Ciclo. Revisa la tarjeta «Tu ciclo» y el botón «Me llegó hoy».
4. Sentadillas: Perfil › Configuraciones › Alerta de movimiento. Cambia la cantidad con − y + (de 5 a 50) y haz la prueba.
5. Recomposición corporal: si rehaces el plan, elige ese objetivo y revisa las calorías y la meta.
6. «¿Qué tienes en tu cocina?» (Plan › Menú): escribe ingredientes o toma foto de la nevera.
7. Escribe comidas en plural, por ejemplo «2 pasteles de zanahoria», y revisa las calorías.
8. Agua y peso: cambia un valor, cierra y vuelve a abrir. No debe volver al valor anterior.
Cuéntanos tu modelo de iPhone y la versión de iOS.''',
       'en-US': '''What to test in this version:
1. New Moki: the coach cat on Today, chat, widgets and the welcome video.
2. Game card on Today: shields from steps and water, best score and Play button.
3. Menstrual cycle (women): Profile › Settings › Cycle. Check the "Your cycle" card and the "It started today" button.
4. Squats: Profile › Settings › Movement alert. Change the number with − and + (5 to 50) and try it.
5. Body recomposition: if you redo your plan, choose that goal and check calories and the goal.
6. "What's in your kitchen?" (Plan › Menu): type ingredients or take a photo of your fridge.
7. Type meals in plural, for example "2 carrot cakes", and check the calories.
8. Water and weight: change a value, close and reopen. It should not go back.
Tell us your iPhone model and iOS version.'''}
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
