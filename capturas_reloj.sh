#!/bin/bash
# Capturas reales del Apple Watch en el simulador (Ultra y Series), en español e inglés.
set -eo pipefail
xcodebuild -project ios/App/App.xcodeproj -target MokiWatch -sdk watchsimulator -configuration Debug \
  CODE_SIGNING_ALLOWED=NO SYMROOT="$PWD/wbuild" build | tail -5
APP=$(ls -d wbuild/Debug-watchsimulator/*.app | head -1); echo "App: $APP"
BID=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist"); echo "Bundle: $BID"
RT=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['platform']=='watchOS' and x['isAvailable']];print(r[-1]['identifier'])")
echo "Runtime: $RT"; xcrun simctl list devicetypes | grep -i watch
HOY=$(date +%F); mkdir -p shots/es shots/en
for TIPO in "Ultra" "Series 1[01].*46mm"; do
  DT=$(xcrun simctl list devicetypes -j | python3 -c "import json,sys,re;d=[x for x in json.load(sys.stdin)['devicetypes'] if 'Watch' in x['name'] and re.search(r'$TIPO',x['name'])];print(d[-1]['identifier'] if d else '')")
  [ -n "$DT" ] || { echo "Sin tipo $TIPO"; continue; }
  U=$(xcrun simctl create "MokiWatch" "$DT" "$RT"); xcrun simctl boot "$U"; sleep 25
  xcrun simctl status_bar "$U" override --time "9:41" 2>/dev/null || true
  xcrun simctl install "$U" "$APP"
  for L in es en; do
    xcrun simctl terminate "$U" "$BID" 2>/dev/null || true
    xcrun simctl spawn "$U" defaults write "$BID" data "{\"onb\":true,\"d\":\"$HOY\",\"kcalGoal\":1938,\"kcal\":1214,\"water\":1250,\"pend\":0,\"waterGoal\":2500,\"w1\":250,\"lang\":\"$L\"}"
    xcrun simctl launch "$U" "$BID"; sleep 12
    xcrun simctl io "$U" screenshot "shots/$L/$(echo $TIPO | cut -c1-6 | tr -dc 'A-Za-z0-9').png"
  done
  xcrun simctl shutdown "$U"; xcrun simctl delete "$U"
done
ls -la shots/*; sips -g pixelWidth -g pixelHeight shots/*/*.png
