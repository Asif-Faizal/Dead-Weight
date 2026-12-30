#!/usr/bin/env bash
# Builds and signs the Android app: build/dead-weight.apk
# Needs a JDK, and an Android SDK folder with build-tools and a platform.
#   BUILD_TOOLS=~/Library/Android/sdk/build-tools/35.0.0 PLATFORM=~/Library/Android/sdk/platforms/android-35 \
#   KEYSTORE=debug.keystore bash tools/build_apk.sh
# KEYSTORE must be the same file every time, or a new build will not install over the last one. Never commit it.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${BUILD_TOOLS:?set BUILD_TOOLS}" "${PLATFORM:?set PLATFORM}" "${KEYSTORE:?set KEYSTORE}"
O=build/apk; mkdir -p "$O/classes"
python3 tools/build.py
javac -nowarn -source 11 -target 11 -classpath "$PLATFORM/android.jar" -d "$O/classes" android/src/com/ragebaitlabs/deadweight/MainActivity.java
"$BUILD_TOOLS/d8" --min-api 26 --lib "$PLATFORM/android.jar" --output "$O" "$O"/classes/com/ragebaitlabs/deadweight/*.class
"$BUILD_TOOLS/aapt2" compile --dir android/res -o "$O/res.zip"
"$BUILD_TOOLS/aapt2" link -o "$O/raw.apk" -I "$PLATFORM/android.jar" --manifest android/AndroidManifest.xml -A build/app "$O/res.zip"
(cd "$O" && zip -qj raw.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f 4 "$O/raw.apk" "$O/aligned.apk"
"$BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:${KEYSTORE_PASS:-android}" --out build/dead-weight.apk "$O/aligned.apk"
echo "build/dead-weight.apk"
