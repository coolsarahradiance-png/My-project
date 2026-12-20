#!/usr/bin/env bash
# Сборка Android-APK без Gradle: aapt + javac + dx + zipalign + apksigner.
# Зависимости (Ubuntu/Debian): apt-get install aapt zipalign apksigner dalvik-exchange android-sdk-platform-23 openjdk-17-jdk
# Использование: android/build.sh [путь_к_keystore]   → android/out/AnatomyQuest.apk
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$(pwd)/..
OUT=$(pwd)/out
BUILD=$(pwd)/build
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEYSTORE=${1:-$(pwd)/keystore/anatomy-quest.jks}
KS_PASS=${KS_PASS:-anatomyquest}

[ -f "$ANDROID_JAR" ] || { echo "Нет android.jar: $ANDROID_JAR"; exit 1; }
rm -rf "$BUILD" && mkdir -p "$BUILD"/{assets/www,classes,gen} "$OUT"

echo "▸ Сборка веб-приложения"
(cd "$ROOT" && npm run build --silent)
cp -r "$ROOT"/dist/. "$BUILD"/assets/www/

echo "▸ Ресурсы и манифест"
aapt package -f -m -J "$BUILD/gen" -M AndroidManifest.xml -S res -I "$ANDROID_JAR"

echo "▸ Компиляция Java"
javac -nowarn --release 8 -Xlint:-options -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$BUILD/classes" \
  $(find src "$BUILD/gen" -name '*.java')

echo "▸ DEX"
dalvik-exchange --dex --min-sdk-version=24 --output="$BUILD/classes.dex" "$BUILD/classes"

echo "▸ Упаковка"
aapt package -f -M AndroidManifest.xml -S res -A "$BUILD/assets" -I "$ANDROID_JAR" \
  -0 arsc -0 wasm -F "$BUILD/unsigned.apk"
(cd "$BUILD" && aapt add -f unsigned.apk classes.dex >/dev/null)
zipalign -f -p 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"

echo "▸ Подпись"
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -keystore "$KEYSTORE" -alias anatomyquest -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KS_PASS" -keypass "$KS_PASS" -dname "CN=Anatomy Quest" >/dev/null 2>&1
  echo "  создан новый ключ: $KEYSTORE (сохраните его — обновления подписываются тем же ключом)"
fi
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --ks-key-alias anatomyquest \
  --min-sdk-version 24 --out "$OUT/AnatomyQuest.apk" "$BUILD/aligned.apk"
apksigner verify --min-sdk-version 24 "$OUT/AnatomyQuest.apk"
echo "✓ $OUT/AnatomyQuest.apk ($(du -h "$OUT/AnatomyQuest.apk" | cut -f1))"
