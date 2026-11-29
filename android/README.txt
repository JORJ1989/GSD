GSD for Android
===============

Install GSD.apk
  1. Copy GSD.apk to your phone (or download it there).
  2. Open it. Android asks you to allow installs from that app (Files, Chrome, ...): allow it, then Install.
  Android 7.0 or later. The app has no internet permission: everything runs on the phone.

Use
  Your data is kept inside the app on the phone. Use Save all in GSD for backups.
  Exports and backups are saved to Downloads/GSD. Import buttons open the phone's file chooser.
  Dictation asks for the microphone the first time.
  Uninstalling the app deletes its data, so save a backup first.

Build it yourself
  The GitHub Actions workflow (.github/workflows/build.yml) builds GSD.apk on every push.
  Locally: install Android Studio, open the android folder, then Build > Build APK(s).
  Or from a terminal with JDK 17, the Android SDK and Gradle 8.7+: cd android, then gradle assembleRelease.
  The APK appears in android/app/build/outputs/apk/release/.
  The build copies index.html, css and js from the repository root into the APK, so it always matches the web app.
