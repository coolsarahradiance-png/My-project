#!/bin/bash
# Собирает keyboard/build/ngimannit-keyboard.apk. Android Studio не нужна:
#   apt-get install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk
# Ключ подписи – в KEYSTORE (пароль в KEYPASS). Обновить установленную клавиатуру можно только с тем же ключом; в репозиторий его не кладём.
set -euo pipefail
cd "$(dirname "$0")"
VERSION=${VERSION:-1.0} CODE=${CODE:-1} SDK=/usr/lib/android-sdk/platforms/android-23/android.jar
KEYSTORE=${KEYSTORE:-build/key.jks} KEYPASS=${KEYPASS:?пароль ключа}
(cd .. && node keyboard/export.mjs)
rm -rf build/classes build/gen; mkdir -p build/classes build/gen
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I $SDK
javac -nowarn --release 8 -Xlint:-options -encoding UTF-8 -cp $SDK -d build/classes java/ngimannit/keyboard/*.java build/gen/ngimannit/keyboard/R.java
dalvik-exchange --dex --min-sdk-version=26 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A assets -I $SDK --min-sdk-version 26 --target-sdk-version 34 --version-code "$CODE" --version-name "$VERSION" -F build/raw.apk
(cd build && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 build/raw.apk build/aligned.apk
[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYPASS" -alias app -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Ngimannit Keyboard"
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KEYPASS" --out build/ngimannit-keyboard.apk build/aligned.apk
apksigner verify --min-sdk-version 26 build/ngimannit-keyboard.apk
rm -f build/raw.apk build/aligned.apk build/*.idsig
ls -l build/ngimannit-keyboard.apk
