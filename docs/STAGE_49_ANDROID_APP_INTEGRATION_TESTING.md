# Stage 49 — Android App Integration & Testing

## Android delivery architecture
- The Android client is a Capacitor 7 shell that loads the deployed Next.js website over HTTPS.
- The Android platform is generated during GitHub Actions; generated native project files are intentionally excluded from source control.
- The application ID remains `com.aigames.platform` and the display name is `AI Games`.
- `APP_URL` is read from the GitHub Actions repository variable. It must be a valid HTTPS URL without credentials, query parameters, or fragments.
- If `APP_URL` is absent, the APK intentionally opens the bundled offline fallback page. This is a build fallback, not a usable online application.

## Changes
- Added shared APP_URL validation and TypeScript declarations.
- Hardened Capacitor configuration against cleartext and mixed-content loading.
- Updated the Android workflow to use `npm install` (the repository currently has no committed lockfile), run the worker regression suite, validate APP_URL, synchronize the generated Android project, verify that the debug APK exists, and upload it as a workflow artifact.
- Reworked the offline fallback screen for small screens and added a retry action.
- Expanded Android workflow triggers to include mobile configuration and regression tests.

## Required deployment setup
1. Deploy the Next.js website to an HTTPS host.
2. Set repository variable `APP_URL` to the deployed website's HTTPS URL.
3. Run the **Android APK** GitHub Actions workflow.
4. Download `ai-games-debug-apk` from the successful run and install it on a compatible test device.

## Verification boundaries
- This stage adds build and regression checks to CI; a successful GitHub Actions run is required before claiming an APK was built.
- No deployed website URL, live Supabase project, Android device, signing key, or Play Console release credentials were available for this repository change.
- A debug APK is for testing, not Play Store release. Release signing, icon/splash assets, device testing, deep-link review, and Play Store policy checks remain outstanding.
- Capacitor's remote `server.url` is a deployment approach that must be reviewed for production distribution; do not treat this debug shell as release-ready.
