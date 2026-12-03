# ihatetool for Android

A native Flutter toolbox for working on files and text on Android. It uses the system file picker, Save As and share sheet. Processing runs on the device. The app does not use a WebView or bundle the website.

## Tools

- Text editor, cleaner and counter
- JSON formatter and minifier
- Base64 text encoder and decoder
- SHA-256 checksums for text and files
- Image resize, rotation, PNG and JPEG conversion
- Images to PDF and ZIP creation

The Android catalog is currently 15 tools. The separate website and Windows builds have a larger catalog.

## Run and build

Install Flutter 3.50 or newer and the Android SDK. From this branch:

```sh
flutter pub get
flutter analyze
flutter test
flutter run
flutter build apk --debug
```

The debug APK is under `build/app/outputs/flutter-apk/`. For Google Play, configure an upload keystore outside the repo and build a release app bundle.

Select **Open file** or **Open files** to import files through Android's picker. After processing, **Save to device** opens the Android save dialog. Choose **Downloads** or another folder. **Share** opens the system share sheet. Imported files are read locally and unchanged. Limits are 24 MB per file, 48 MB per batch and 16 megapixels per image. Text imports accept UTF-8 files up to 1 MB.
