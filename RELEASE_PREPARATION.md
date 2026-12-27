# Binary School — Production Release Preparation Guide

## 1. Versioning
- **Application ID**: `com.binaryschool.app`
- **Version Name**: `0.1.0` (increment for each release, e.g. `1.0.0`)
- **Version Code**: `1` (must strictly increase integer `1, 2, 3...` for every Play Store upload)

## 2. Release Keystore & Secure Signing
- Generate an upload keystore **offline** on a secure machine (never commit `.jks` or passwords to Git):
  ```bash
  keytool -genkey -v -keystore binary-school-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias binaryschool
  ```
- For CI/CD signing, store `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD` strictly inside **GitHub Actions Secrets** — never in `build.gradle` or `.env`.

## 3. Android App Bundle (AAB) for Google Play
- Play Store requires `.aab` instead of `.apk`:
  ```bash
  cd android && ./gradlew bundleRelease
  ```
- Output: `android/app/build/outputs/bundle/release/app-release.aab`

## 4. Play Store Compliance Checklist
- **Privacy Policy URL**: Host a public Privacy Policy explaining email/name collection, Firebase Auth, and test attempt storage.
- **Data Safety Declaration**: Declare Name, Email, User ID, App Activity (test attempts), and Purchase History (encrypted in transit via HTTPS).
- **Payment Policy**: If distributed via Google Play Store, digital PDFs & Mock Tests must use **Google Play Billing** (`GooglePlayBillingProvider` in `functions/lib/paymentProvider.js`). Direct/web builds outside Google Play may use **Razorpay** (`RazorpayLiveProvider`).
- **Production Backend**: Configure `.env` Firebase keys, deploy `firestore.rules`, `storage.rules`, `firestore.indexes.json`, and upgrade to Firebase Blaze to deploy `functions/`.
