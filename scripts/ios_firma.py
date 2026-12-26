#!/usr/bin/env python3
"""Firma de MokiFit para App Store sin iPhone registrado (solo en GitHub Actions).

Con la llave de App Store Connect crea un certificado «Apple Distribution» y los perfiles de App Store
de la app y de los widgets, los deja instalados en la Mac de GitHub y ajusta el proyecto para firmar
a mano con ellos. Nada de esto se guarda en el repositorio: cada compilación crea los suyos.
Apple permite pocos certificados de distribución; si ya no cabe otro, se revoca el más antiguo
(no afecta a las versiones ya publicadas en la App Store).

Uso: python3 scripts/ios_firma.py   con ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH, TEAM y RUNNER_TEMP en el entorno.
"""
import base64, json, os, plistlib, re, subprocess, sys, time, urllib.error, urllib.request
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa, utils
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

API = 'https://api.appstoreconnect.apple.com/v1'
BUNDLES = {'com.ricardo.mitracker': 'MokiFit CI App Store', 'com.ricardo.mitracker.widgets': 'MokiFit CI Widgets App Store',
           'com.ricardo.mitracker.watchkitapp': 'MokiFit CI Watch App Store'}
SIN_GRUPO = {'com.ricardo.mitracker.watchkitapp'}  # el reloj guarda sus datos aparte: no usa el grupo compartido
CON_SALUD = {'com.ricardo.mitracker.watchkitapp'}
GRUPO = 'group.com.ricardo.mitracker'
P12_PASS = 'ci'


def b64url(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def token():
    key = serialization.load_pem_private_key(open(os.environ['ASC_KEY_PATH'], 'rb').read(), None)
    head = b64url(json.dumps({'alg': 'ES256', 'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'}).encode())
    now = int(time.time())
    body = b64url(json.dumps({'iss': os.environ['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 1100, 'aud': 'appstoreconnect-v1'}).encode())
    r, s = utils.decode_dss_signature(key.sign(f'{head}.{body}'.encode(), ec.ECDSA(hashes.SHA256())))
    return f'{head}.{body}.' + b64url(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))


TOK = None
def api(method, path, data=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(data).encode() if data else None,
                                 headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        detalle = e.read().decode(errors='replace')
        raise RuntimeError(f'{method} {path} → {e.code}: {detalle[:600]}') from None


def crear_certificado():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    csr = (x509.CertificateSigningRequestBuilder()
           .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'MokiFit CI'), x509.NameAttribute(NameOID.COUNTRY_NAME, 'CO')]))
           .sign(key, hashes.SHA256()))
    pedido = {'data': {'type': 'certificates', 'attributes': {'certificateType': 'DISTRIBUTION', 'csrContent': csr.public_bytes(serialization.Encoding.PEM).decode()}}}
    for intento in range(3):
        try:
            res = api('POST', '/certificates', pedido)['data']
            break
        except RuntimeError as e:
            if intento == 2 or not re.search(r'409|maximum|limit', str(e), re.I):
                raise
            viejos = sorted(api('GET', '/certificates?filter[certificateType]=DISTRIBUTION,IOS_DISTRIBUTION&limit=200')['data'],
                            key=lambda c: c['attributes'].get('expirationDate', ''))
            print(f'Ya no cabe otro certificado de distribución: se revoca el más antiguo ({viejos[0]["attributes"].get("name")}).')
            api('DELETE', f'/certificates/{viejos[0]["id"]}')
            time.sleep(20)  # ponytail: Apple tarda en liberar el cupo tras revocar; 20 s bastan en la práctica
    cert = x509.load_der_x509_certificate(base64.b64decode(res['attributes']['certificateContent']))
    enc = (serialization.PrivateFormat.PKCS12.encryption_builder().kdf_rounds(50000)
           .key_cert_algorithm(pkcs12.PBES.PBESv1SHA1And3KeyTripleDESCBC).hmac_hash(hashes.SHA1()).build(P12_PASS.encode()))
    p12 = pkcs12.serialize_key_and_certificates(b'MokiFit CI', key, cert, None, enc)
    print(f'✔ Certificado de distribución creado: {res["attributes"].get("name")} (vence {res["attributes"].get("expirationDate", "")[:10]})')
    return res['id'], p12


def crear_perfiles(cert_id):
    carpeta = os.path.expanduser('~/Library/MobileDevice/Provisioning Profiles')
    os.makedirs(carpeta, exist_ok=True)
    for ident, nombre in BUNDLES.items():
        bid = next((b for b in api('GET', f'/bundleIds?filter[identifier]={ident}&limit=200')['data'] if b['attributes']['identifier'] == ident), None)
        if bid is None:  # identificador nuevo (p. ej. la app del Apple Watch): se registra en developer.apple.com
            bid = api('POST', '/bundleIds', {'data': {'type': 'bundleIds', 'attributes': {'identifier': ident, 'name': nombre.replace(' CI', '').replace(' App Store', ''), 'platform': 'IOS'}}})['data']
            print(f'✔ Identificador {ident} registrado')
        if ident in CON_SALUD:  # el reloj mide el ejercicio: su identificador necesita HealthKit
            hay = [c['attributes']['capabilityType'] for c in api('GET', f'/bundleIds/{bid["id"]}/bundleIdCapabilities')['data']]
            if 'HEALTHKIT' not in hay:
                api('POST', '/bundleIdCapabilities', {'data': {'type': 'bundleIdCapabilities', 'attributes': {'capabilityType': 'HEALTHKIT', 'settings': []},
                                                              'relationships': {'bundleId': {'data': {'type': 'bundleIds', 'id': bid['id']}}}}})
                print(f'✔ HealthKit activado en {ident}')
        for viejo in api('GET', '/profiles?filter[name]=' + urllib.request.quote(nombre) + '&limit=200')['data']:
            api('DELETE', f'/profiles/{viejo["id"]}')
        res = api('POST', '/profiles', {'data': {'type': 'profiles', 'attributes': {'name': nombre, 'profileType': 'IOS_APP_STORE'},
                                                 'relationships': {'bundleId': {'data': {'type': 'bundleIds', 'id': bid['id']}},
                                                                   'certificates': {'data': [{'type': 'certificates', 'id': cert_id}]}}}})['data']
        contenido = base64.b64decode(res['attributes']['profileContent'])
        open(os.path.join(carpeta, res['attributes']['uuid'] + '.mobileprovision'), 'wb').write(contenido)
        # el perfil viene firmado (CMS); el plist va adentro: se extrae para revisar los permisos
        ini, fin = contenido.find(b'<?xml'), contenido.find(b'</plist>') + 8
        ent = plistlib.loads(contenido[ini:fin]).get('Entitlements', {})
        grupos = ent.get('com.apple.security.application-groups', [])
        print(f'✔ Perfil {nombre}: grupos {grupos}' + (', HealthKit' if ent.get('com.apple.developer.healthkit') else ''))
        # Alerta de movimiento: si el perfil no trae la entrega en segundo plano de Salud, se quita del proyecto para no frenar la firma
        bg = 'com.apple.developer.healthkit.background-delivery'
        if ident == 'com.ricardo.mitracker' and bg not in ent:
            ruta = 'ios/App/App/App.entitlements'
            with open(ruta, 'rb') as f:
                e = plistlib.load(f)
            e.pop(bg, None)
            with open(ruta, 'wb') as f:
                plistlib.dump(e, f)
            print('::warning::El perfil no incluye HealthKit Background Delivery: en iPhone la alerta de movimiento solo se actualiza al abrir la app')
        if GRUPO not in grupos and ident not in SIN_GRUPO:
            sys.exit(f'::error::El identificador {ident} no tiene asignado el grupo {GRUPO} en developer.apple.com')


def firmar_proyecto():
    """App, widgets y reloj firman a mano con los perfiles creados; las librerías (Pods) quedan como están."""
    p = 'ios/App/App.xcodeproj/project.pbxproj'
    s = open(p).read()
    team = os.environ['TEAM']
    def bloque(cfg_id, perfil):
        nonlocal s
        i = s.index(f'\t\t{cfg_id} /*')
        j = s.index('\t\t\tname = ', i)
        trozo = s[i:j]
        assert 'CODE_SIGN_STYLE = Automatic;' in trozo, cfg_id
        nuevo = trozo.replace('CODE_SIGN_STYLE = Automatic;',
                              f'CODE_SIGN_STYLE = Manual;\n\t\t\t\tCODE_SIGN_IDENTITY = "Apple Distribution";\n\t\t\t\t'
                              f'DEVELOPMENT_TEAM = {team};\n\t\t\t\tPROVISIONING_PROFILE_SPECIFIER = "{perfil}";')
        s = s[:i] + nuevo + s[j:]
    for cfg in ('504EC3171FED79650016851F', '504EC3181FED79650016851F'):          # App: Debug y Release
        bloque(cfg, BUNDLES['com.ricardo.mitracker'])
    for cfg in ('A1F0CA5E0000000000000016', 'A1F0CA5E0000000000000017'):          # MokiWidgets: Debug y Release
        bloque(cfg, BUNDLES['com.ricardo.mitracker.widgets'])
    for cfg in ('B2C0FFEE000000000000000B', 'B2C0FFEE000000000000000C'):          # MokiWatch (Apple Watch): Debug y Release
        bloque(cfg, BUNDLES['com.ricardo.mitracker.watchkitapp'])
    open(p, 'w').write(s)
    print('✔ Proyecto ajustado para firmar con los perfiles de App Store')


def instalar_certificado(p12):
    tmp = os.environ.get('RUNNER_TEMP', '/tmp')
    ruta, kc = os.path.join(tmp, 'dist.p12'), os.path.join(tmp, 'mokifit.keychain-db')
    open(ruta, 'wb').write(p12)
    for cmd in (['security', 'create-keychain', '-p', P12_PASS, kc],
                ['security', 'set-keychain-settings', '-lut', '21600', kc],
                ['security', 'unlock-keychain', '-p', P12_PASS, kc],
                ['security', 'import', ruta, '-P', P12_PASS, '-A', '-t', 'cert', '-f', 'pkcs12', '-k', kc],
                ['security', 'set-key-partition-list', '-S', 'apple-tool:,apple:,codesign:', '-s', '-k', P12_PASS, kc]):
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
    actuales = subprocess.run(['security', 'list-keychains', '-d', 'user'], capture_output=True, text=True).stdout.split()
    subprocess.run(['security', 'list-keychains', '-d', 'user', '-s', kc] + [k.strip('"') for k in actuales], check=True)
    os.remove(ruta)
    print('✔ Certificado instalado en un llavero temporal')


if __name__ == '__main__':
    TOK = token()
    cert_id, p12 = crear_certificado()
    instalar_certificado(p12)
    crear_perfiles(cert_id)
    firmar_proyecto()
