# ihatetool for Android

ihatetool is a hybrid Android app. The Flutter Cupertino shell provides a branded launch screen, first-run onboarding, tool search, bookmarks, a tab bar, and System, Light, and Dark appearance. Its WebView runs all 546 bundled website tool pages from the APK. Tools that explicitly retrieve remote resources still need a network connection.

The system file picker opens documents and supports multiple selection for tools that request it. Web-generated files use Android's Create Document and share sheets. The app accepts exports up to 128 MiB. Export support requires an Android System WebView that exposes the AndroidX WebMessageListener feature.

## Install the preview

Download [the ARM64 Android preview APK](preview/ihatetool-android-preview.apk) on an Android 7.0 or later device, open it in Files, and choose Install. Android may ask you to allow installs from that source. This build uses a test signing key. If Android reports a signing conflict with an older preview, export any data you need before you uninstall the old app.

## Build

Prerequisites are Flutter 3.50.1, JDK 21, Python 3, and Android SDK Platform 36. Set `ANDROID_HOME` to your Android SDK. Check out this repository's `website` branch in a separate directory and pass its `dist` folder to Gradle.

```sh
git worktree add /tmp/ihatetool-website origin/website
flutter pub get
flutter build apk --release --target-platform android-arm64 -PwebsiteDist=/tmp/ihatetool-website/dist
```

The release APK is unsigned by default. Add `-PpreviewSigning=true` for a locally installable test APK. The result is under `build/app/outputs/flutter-apk/`. The bundled web export and search index are generated at build time.

To run the mobile browser regression check, install Playwright and run `node checks/check-hybrid.cjs /tmp/ihatetool-website/dist` from the repository root. The test uses Chromium and a simulated Android export bridge.

The bundled website code is shared with the website branch. The Flutter shell uses Android System WebView for the locally bundled website tool pages and the Android document picker and share sheet for file operations.

Report issues with the tool name, device model, Android version, and Android System WebView version to [aman@ihatetool.site](mailto:aman@ihatetool.site).
