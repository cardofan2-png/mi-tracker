# SOLO LECTURA: estado de App Store y TestFlight. No cambia nada.
import os, time, json, urllib.request, jwt
kid, iss, p8 = os.environ['ASC_KEY_ID'], os.environ['ASC_ISSUER_ID'], os.environ['ASC_KEY_P8']
body=''.join(p8.replace('-----BEGIN PRIVATE KEY-----','').replace('-----END PRIVATE KEY-----','').split())
pem='-----BEGIN PRIVATE KEY-----\n'+'\n'.join(body[i:i+64] for i in range(0,len(body),64))+'\n-----END PRIVATE KEY-----\n'
def api(p):
    t=jwt.encode({'iss':iss,'iat':int(time.time()),'exp':int(time.time())+900,'aud':'appstoreconnect-v1'},pem,algorithm='ES256',headers={'kid':kid})
    return json.loads(urllib.request.urlopen(urllib.request.Request('https://api.appstoreconnect.apple.com'+p,headers={'Authorization':'Bearer '+t})).read())
aid=api('/v1/apps?filter[bundleId]=com.ricardo.mitracker')['data'][0]['id']
for v in api(f'/v1/apps/{aid}/appStoreVersions?limit=5')['data']:
    a=v['attributes'];print('APPSTORE',a['versionString'],a['appStoreState'],a.get('createdDate'))
bs=api(f'/v1/builds?filter[app]={aid}&sort=-uploadedDate&limit=8&include=buildBetaDetail,preReleaseVersion')
det={x['id']:x['attributes'] for x in bs.get('included',[]) if x['type']=='buildBetaDetails'}
pv={x['id']:x['attributes']['version'] for x in bs.get('included',[]) if x['type']=='preReleaseVersions'}
for b in bs['data']:
    d=det.get(b['relationships']['buildBetaDetail']['data']['id'],{})
    print('BUILD',b['attributes']['version'],pv.get(b['relationships']['preReleaseVersion']['data']['id']),b['attributes']['uploadedDate'][:16],b['attributes']['processingState'],'externo:',d.get('externalBuildState'),'interno:',d.get('internalBuildState'))
for g in api(f'/v1/apps/{aid}/betaGroups')['data']:
    bb=api(f'/v1/betaGroups/{g["id"]}/builds?limit=3&sort=-version') if False else api(f'/v1/betaGroups/{g["id"]}/builds?limit=50')
    print('GRUPO',g['attributes']['name'],'externo' if not g['attributes'].get('isInternalGroup') else 'interno','compilaciones:',sorted(int(x['attributes']['version']) for x in bb['data'])[-4:])
