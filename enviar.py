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
# 2) versión editable (la rechazada) → número de versión y compilación nuevos
v = [x for x in api('GET', f'/v1/apps/{aid}/appStoreVersions?filter[platform]=IOS&limit=5')['data']
     if x['attributes']['appStoreState'] in ('REJECTED', 'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'METADATA_REJECTED')][0]
vid = v['id']; print('VERSION', v['attributes']['versionString'], '→', ver)
if v['attributes']['versionString'] != ver:
    api('PATCH', f'/v1/appStoreVersions/{vid}', {'data': {'type': 'appStoreVersions', 'id': vid, 'attributes': {'versionString': ver}}})
api('PATCH', f'/v1/appStoreVersions/{vid}/relationships/build', {'data': {'type': 'builds', 'id': b['id']}})
# 3) nota para los revisores
priv = 'https://cardofan2-png.github.io/mi-tracker/privacidad.html'
try:
    ai = api('GET', f'/v1/apps/{aid}/appInfos')['data'][0]['id']
    priv = next(l['attributes']['privacyPolicyUrl'] for l in api('GET', f'/v1/appInfos/{ai}/appInfoLocalizations')['data'] if l['attributes'].get('privacyPolicyUrl')) or priv
except Exception as e: print('sin URL de privacidad registrada:', e)
print('PRIVACIDAD', priv, urllib.request.urlopen(priv).status)
rd = api('GET', f'/v1/appStoreVersions/{vid}/appStoreReviewDetail')['data']
a = rd['attributes']; print('CUENTA DEMO', 'sí' if a.get('demoAccountName') else 'NO', '· requerida:', a.get('demoAccountRequired'))
nota = ("Thank you for the review. Changes in this build:\n"
 "1) Guidelines 2.1 / 3.1.1: the Premium screen and the 'Subscribe' button were removed. This version has no in-app purchases or subscriptions; every feature shown is free.\n"
 "2) Guideline 5.1.2(i): before any data is sent to the AI assistant, the app shows a notice explaining that the user's message or photo and a summary of their plan are sent to Anthropic (Claude AI) and asks for explicit permission ('I agree, use the AI'). Nothing is sent if the user declines. Privacy policy: " + priv + "\n"
 "3) Account deletion is available in Profile > Delete my account.\n\n" + (a.get('notes') or ''))[:3900]
api('PATCH', f'/v1/appStoreReviewDetails/{rd["id"]}', {'data': {'type': 'appStoreReviewDetails', 'id': rd['id'], 'attributes': {'notes': nota}}})
# 4) reenviar
subs = api('GET', f'/v1/reviewSubmissions?filter[app]={aid}&filter[platform]=IOS&limit=5')['data']
abierta = [s for s in subs if s['attributes']['state'] in ('UNRESOLVED_ISSUES', 'READY_FOR_REVIEW')]
try:
    sid = abierta[0]['id']
    api('PATCH', f'/v1/reviewSubmissions/{sid}', {'data': {'type': 'reviewSubmissions', 'id': sid, 'attributes': {'submitted': True}}})
except Exception:
    s = api('POST', '/v1/reviewSubmissions', {'data': {'type': 'reviewSubmissions', 'attributes': {'platform': 'IOS'}, 'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})['data']
    api('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems', 'relationships': {'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': s['id']}}, 'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}})
    api('PATCH', f'/v1/reviewSubmissions/{s["id"]}', {'data': {'type': 'reviewSubmissions', 'id': s['id'], 'attributes': {'submitted': True}}})
for s in api('GET', f'/v1/reviewSubmissions?filter[app]={aid}&limit=3')['data']:
    print('REVISION', s['attributes']['state'], s['attributes'].get('submittedDate'))
print('ESTADO', api('GET', f'/v1/appStoreVersions/{vid}')['data']['attributes']['appStoreState'])
