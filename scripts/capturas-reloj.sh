#!/usr/bin/env bash
# Abre la app del reloj con datos de ejemplo (es / en / pt) y guarda capturas cuadradas en capturas-reloj/.
# Uso (dentro del emulador de Wear OS): bash scripts/capturas-reloj.sh ruta/wear-debug.apk
set -u
APK="$1"; PKG=com.ricardo.mitracker; OUT=capturas-reloj; mkdir -p "$OUT"
adb wait-for-device; sleep 20
adb install -r "$APK"
HOY=$(adb shell date +%Y-%m-%d | tr -d '\r')
foto() { adb exec-out screencap -p > "$OUT/$1.png"; echo "captura $1"; }
for L in es en pt; do
  # Mismo JSON que el teléfono manda al reloj (Estado.data): sin «t», los textos salen de los recursos del reloj en su idioma
  JSON="{\"d\":\"$HOY\",\"onb\":true,\"lang\":\"$L\",\"kcal\":1140,\"kcalGoal\":1650,\"water\":1250,\"waterGoal\":2500,\"w1\":250,\"pend\":0}"
  ESC=$(printf '%s' "$JSON" | sed 's/"/\&quot;/g')
  XML="<?xml version='1.0' encoding='utf-8' standalone='yes' ?><map><string name=\"data\">$ESC</string></map>"
  adb shell am force-stop $PKG
  adb shell "run-as $PKG mkdir -p shared_prefs"
  printf '%s' "$XML" | adb shell "run-as $PKG sh -c 'cat > shared_prefs/mokifit_reloj.xml'"
  adb shell "cmd locale set-app-locales $PKG --locales $L" 2>/dev/null || true
  adb shell am start -n $PKG/.Reloj; sleep 6
  foto "reloj-$L-1"
  # Toca el centro inferior (+vaso) para mostrar el agua sumada
  read W H < <(adb shell wm size | sed -n 's/.*: \([0-9]*\)x\([0-9]*\).*/\1 \2/p')
  adb shell input tap $((W/2)) $((H*78/100)); sleep 3
  foto "reloj-$L-2"
  adb shell input swipe $((W/2)) $((H*70/100)) $((W/2)) $((H*30/100)) 300; sleep 2
  foto "reloj-$L-3"
done
# Ejercicio en vivo: se abre como lo hace el teléfono (mokifit://medir). Va al final porque los permisos cambian la pantalla principal
for P in BODY_SENSORS ACTIVITY_RECOGNITION POST_NOTIFICATIONS; do adb shell pm grant $PKG android.permission.$P || true; done
# El emulador no tiene pulso propio: Health Services lo simula (si la imagen no lo admite, sale «Buscando tu pulso…»)
adb shell "am broadcast -a whs.USE_SYNTHETIC_PROVIDERS com.google.android.wearable.healthservices" || true
adb shell "am broadcast -a whs.synthetic.user.START_WALKING com.google.android.wearable.healthservices" || true
for L in es en pt; do
  adb shell am force-stop $PKG; sleep 3
  adb shell "cmd locale set-app-locales $PKG --locales $L" 2>/dev/null || true
  adb shell "am start -a android.intent.action.VIEW -d 'mokifit://medir?a=caminar' -n $PKG/.Medir"; sleep 20
  foto "reloj-$L-ejercicio"
  adb shell input swipe $((W/2)) $((H*70/100)) $((W/2)) $((H*30/100)) 300; sleep 2
  foto "reloj-$L-ejercicio-2"
done
adb shell am force-stop $PKG
adb logcat -d -s AndroidRuntime > "$OUT/errores.txt" || true
ls "$OUT"
