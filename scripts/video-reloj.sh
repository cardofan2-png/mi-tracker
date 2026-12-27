#!/usr/bin/env bash
# Graba en el emulador de Wear OS cómo se mide un ejercicio, para la declaración de servicio en primer plano de Google Play.
# Uso: bash scripts/video-reloj.sh ruta/wear-debug.apk → capturas-reloj/medir.mp4 (sale también en el registro)
set -u
PKG=com.ricardo.mitracker; OUT=capturas-reloj; mkdir -p "$OUT"
adb wait-for-device; sleep 20; adb install -r "$1"
for P in BODY_SENSORS ACTIVITY_RECOGNITION POST_NOTIFICATIONS; do adb shell pm grant $PKG android.permission.$P || true; done
adb shell "cmd locale set-app-locales $PKG --locales en" || true
adb shell "am broadcast -a whs.USE_SYNTHETIC_PROVIDERS com.google.android.wearable.healthservices" || true
adb shell "am broadcast -a whs.synthetic.user.START_WALKING com.google.android.wearable.healthservices" || true
read W H < <(adb shell wm size | sed -n 's/.*: \([0-9]*\)x\([0-9]*\).*/\1 \2/p')
adb shell settings put system screen_off_timeout 600000; adb shell svc power stayon true; adb shell input keyevent KEYCODE_WAKEUP; adb shell input keyevent KEYCODE_HOME; sleep 3
adb shell "screenrecord --bit-rate 1500000 --time-limit 75 /sdcard/medir.mp4" & G=$!
sleep 2
adb shell "am start -a android.intent.action.VIEW -d 'mokifit://medir?a=caminar' -n $PKG/.Medir"; sleep 22 # como lo abre el teléfono
adb exec-out screencap -p > "$OUT/v1.png"
adb shell input keyevent KEYCODE_HOME; sleep 3                                  # sale de la app: la medición sigue
adb shell dumpsys activity services $PKG | grep -iE 'isForeground|foregroundServiceType|types=' | head -5
adb shell dumpsys notification --noredact | grep -A12 "pkg=$PKG" | grep -iE 'title|text' | head -4
adb shell input swipe $((W/2)) $((H*95/100)) $((W/2)) $((H*20/100)) 300; sleep 2 # avisos del reloj, hasta el de MokiFit
for i in 1 2 3; do adb shell input swipe $((W/2)) $((H*80/100)) $((W/2)) $((H*25/100)) 250; sleep 1; done; sleep 2
adb exec-out screencap -p > "$OUT/v2.png"
adb shell input keyevent KEYCODE_SLEEP; sleep 5; adb shell input keyevent KEYCODE_WAKEUP; sleep 2 # pantalla apagada
adb shell "am start -n $PKG/.Medir"; sleep 6; adb exec-out screencap -p > "$OUT/v3.png"
adb shell input swipe $((W/2)) $((H*70/100)) $((W/2)) $((H*30/100)) 300; sleep 2
adb exec-out screencap -p > "$OUT/v5.png"
adb shell input tap $((W/2)) $((H*72/100)); sleep 6
adb exec-out screencap -p > "$OUT/v4.png"
wait $G; sleep 2; adb pull /sdcard/medir.mp4 "$OUT/medir.mp4"; ls -l "$OUT"
base64 -w 30000 "$OUT/medir.mp4" | sed 's/^/@@V /'
for f in "$OUT"/v?.png; do echo "@@$(basename $f) $(base64 -w0 $f)"; done
