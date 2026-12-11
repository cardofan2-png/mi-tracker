# Publica en App Store la versión aprobada que espera al desarrollador (autorizado por Ricardo el 11-dic-2026: «súbelas ya»)
import os, time, json, urllib.request, urllib.error, jwt
kid, iss, p8 = os.environ['ASC_KEY_ID'], os.environ['ASC_ISSUER_ID'], os.environ['ASC_KEY_P8']
body = ''.join(p8.replace('-----BEGIN PRIVATE KEY-----', '').replace('-----END PRIVATE KEY-----', '').split())
pem = '-----BEGIN PRIVATE KEY-----\n' + '\n'.join(body[i:i+64] for i in range(0, len(body), 64)) + '\n-----END PRIVATE KEY-----\n'
def tok(): return jwt.encode({'iss': iss, 'iat': int(time.time()), 'exp': int(time.time()) + 900, 'aud': 'appstoreconnect-v1'}, pem, algorithm='ES256', headers={'kid': kid})
def api(m, p, data=None):
    r = urllib.request.Request('https://api.appstoreconnect.apple.com' + p, method=m, data=json.dumps(data).encode() if data else None,
                               headers={'Authorization': 'Bearer ' + tok(), 'Content-Type': 'application/json'})
    try:
        x = urllib.request.urlopen(r).read(); return json.loads(x) if x else {}
    except urllib.error.HTTPError as e:
        print('ERROR', m, p, e.code, e.read().decode()[:3000]); raise
aid = api('GET', '/v1/apps?filter[bundleId]=com.ricardo.mitracker')['data'][0]['id']
vs = api('GET', f'/v1/apps/{aid}/appStoreVersions?filter[platform]=IOS&limit=5')['data']
print('VERSIONES', [(x['attributes']['versionString'], x['attributes']['appStoreState']) for x in vs])
p = [x for x in vs if x['attributes']['appStoreState'] == 'PENDING_DEVELOPER_RELEASE']
if not p: raise SystemExit('No hay versión aprobada esperando publicación')
api('POST', '/v1/appStoreVersionReleaseRequests', {'data': {'type': 'appStoreVersionReleaseRequests',
    'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': p[0]['id']}}}}})
print('PUBLICADA', p[0]['attributes']['versionString'])
time.sleep(20)
print('ESTADO', [(x['attributes']['versionString'], x['attributes']['appStoreState']) for x in api('GET', f'/v1/apps/{aid}/appStoreVersions?filter[platform]=IOS&limit=3')['data']])
