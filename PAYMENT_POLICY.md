# Binary School — Payment & Distribution Policy

## 1. Distribution Channels & Applicable Rules

| Distribution Channel | Applicable Payment Provider | Policy Notes |
| :--- | :--- | :--- |
| **Direct APK / Web PWA** (distributed outside Google Play) | **Razorpay** (`RazorpayTestProvider` / `RazorpayLiveProvider`) | Permitted for direct web & sideloaded APK educational commerce. |
| **Google Play Store Build** (if published on Play Store later) | **Google Play Billing** (`GooglePlayBillingProvider`) | Required by Google Play Payments Policy for digital PDFs, Mock Tests, and Subscriptions sold inside Play-distributed Android apps. |

## 2. Policy Compliance
- Binary School uses a **provider-independent commerce abstraction** (`functions/lib/paymentProvider.js`) so Products, Pricing, Orders, and Entitlements never hardcode Razorpay.
- We do **not** implement any mechanism to bypass Google Play Billing in Play-distributed builds.
- Live Razorpay checkout requires merchant KYC activation and Firebase Blaze Cloud Functions deployment; until then, Razorpay remains in **Test Mode**.
