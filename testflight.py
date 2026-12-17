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
print('ANTES', api('GET', f'/v1/builds/{b["id"]}/buildBetaDetail')['data']['attributes'], b['attributes'].get('buildAudienceType'))
for k in range(12):  # recién subida, Apple tarda en ofrecerla a los grupos
    try: api('POST', f'/v1/betaGroups/{g["id"]}/relationships/builds', {'data': [{'type': 'builds', 'id': b['id']}]}); break
    except Exception: print('reintento en 60 s', flush=True); time.sleep(60)
else: raise SystemExit('Apple aún no ofrece la compilación al grupo')
print('TESTFLIGHT: build', BUILD, 'en el grupo', g['attributes']['name'])
try:
    api('POST', '/v1/betaAppReviewSubmissions', {'data': {'type': 'betaAppReviewSubmissions', 'relationships': {'build': {'data': {'type': 'builds', 'id': b['id']}}}}})
    print('TESTFLIGHT: enviada a revisión beta')
except Exception: print('TESTFLIGHT: revisión beta ya enviada o no requerida')
print('ESTADO BETA', api('GET', f'/v1/builds/{b["id"]}/buildBetaDetail')['data']['attributes'])
