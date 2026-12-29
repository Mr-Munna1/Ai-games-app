# Android build

The Android app is a Capacitor shell around the deployed website.

1. Deploy the website.
2. In GitHub: Settings → Secrets and variables → Actions → Variables, add `APP_URL` with the site's HTTPS address.
3. Re-run the latest "Android APK" workflow run, then download the `ai-games-debug-apk` artifact.

Without `APP_URL` the APK only shows the offline screen.

## Not done yet
- Signed release APK/AAB (needs a signing key that you keep private).
- Custom app icon and splash screen.
- Testing on a real device.
- Play Store readiness: Capacitor documents `server.url` as a development feature, so review this approach before release.
