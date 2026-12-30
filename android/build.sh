#!/bin/bash
# Собирает android/build/grammatika-konlanga.apk. Android Studio не нужна:
#   apt-get install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk
# Ключ подписи берётся из KEYSTORE (пароль в KEYPASS). Обновить установленное приложение можно только с тем же ключом.
set -euo pipefail
cd "$(dirname "$0")"
VERSION=${VERSION:-1.10} CODE=${CODE:-11} SDK=/usr/lib/android-sdk/platforms/android-23/android.jar
KEYSTORE=${KEYSTORE:-build/key.jks} KEYPASS=${KEYPASS:-conlang}
rm -rf build/assets build/classes build/gen
mkdir -p build/assets build/classes build/gen
[ -f build/fonts/base.css ] || node fonts.js build/fonts
cp -r ../site/. build/assets/; cp -r build/fonts/. build/assets/fonts/; cp OFL.txt build/assets/fonts/; cp offline.js build/assets/
sed -i 's|href="https://fonts.googleapis.com[^"]*"|href="fonts/base.css"|; s|</head>|<script src="offline.js"></script>\n</head>|' build/assets/index.html
grep -q 'fonts/base.css' build/assets/index.html && grep -q 'offline.js' build/assets/index.html
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $SDK
javac -nowarn --release 8 -Xlint:-options -cp $SDK -d build/classes java/conlang/grammar/Main.java build/gen/conlang/grammar/R.java
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I $SDK --min-sdk-version 26 --target-sdk-version 34 --version-code $CODE --version-name $VERSION -F build/raw.apk
(cd build && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 build/raw.apk build/aligned.apk
[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYPASS" -alias app -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Conlang Grammar"
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KEYPASS" --out build/grammatika-konlanga.apk build/aligned.apk
apksigner verify --min-sdk-version 26 build/grammatika-konlanga.apk
rm -f build/raw.apk build/aligned.apk build/grammatika-konlanga.apk.idsig
ls -l build/grammatika-konlanga.apk | awk '{printf "готово: %.1f МБ\n", $5/1e6}'
