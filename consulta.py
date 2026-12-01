# Solo lectura: estado de MokiFit en App Store Connect
import os, time, json, urllib.request, jwt
kid, iss, p8 = os.environ['ASC_KEY_ID'], os.environ['ASC_ISSUER_ID'], os.environ['ASC_KEY_P8']
body = ''.join(p8.replace('-----BEGIN PRIVATE KEY-----', '').replace('-----END PRIVATE KEY-----', '').split())
pem = '-----BEGIN PRIVATE KEY-----\n' + '\n'.join(body[i:i+64] for i in range(0, len(body), 64)) + '\n-----END PRIVATE KEY-----\n'
tok = jwt.encode({'iss': iss, 'iat': int(time.time()), 'exp': int(time.time()) + 900, 'aud': 'appstoreconnect-v1'}, pem, algorithm='ES256', headers={'kid': kid})
def g(p):
    r = urllib.request.Request('https://api.appstoreconnect.apple.com' + p, headers={'Authorization': 'Bearer ' + tok})
    return json.load(urllib.request.urlopen(r))
app = g('/v1/apps?filter[bundleId]=com.ricardo.mitracker')['data'][0]; aid = app['id']
print('APP', app['attributes']['name'], aid)
for v in g(f'/v1/apps/{aid}/appStoreVersions?limit=6')['data']:
    a = v['attributes']; print('VERSION', a['versionString'], a.get('platform'), a.get('appStoreState'), a.get('appVersionState'), a.get('releaseType'), a.get('createdDate'))
for s in g(f'/v1/reviewSubmissions?filter[app]={aid}&limit=6')['data']:
    a = s['attributes']; print('REVISION', a.get('state'), a.get('submittedDate'), a.get('platform'))
for b in g(f'/v1/builds?filter[app]={aid}&sort=-uploadedDate&limit=4')['data']:
    a = b['attributes']; print('BUILD', a['version'], a['processingState'], a['uploadedDate'], 'expirado' if a.get('expired') else '')
