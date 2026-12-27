# Binary School — Mobile-First CS Exam Platform (PWA)

A unified, mobile-first **Student + Admin** web application & installable PWA built with **React, TypeScript, Tailwind CSS, and Firebase**, designed for Indian Computer Science exam aspirants (**BPSC TRE 4 Computer Science**, **School CS**).

---

## 1. Free Development vs. Services That May Incur Charges

### Completely Free (Development & Initial Launch)
- **Frontend Hosting**: Firebase Hosting (Spark Plan), Vercel Hobby, or Netlify Free Tier.
- **PWA on Android**: Users install directly from Chrome ("Add to Home Screen") — **₹0 Play Store fee**.
- **Firebase Authentication**: Email/Password & Google Sign-In are free on Spark Plan.
- **Cloud Firestore & Storage**: Generous free daily quotas on Spark Plan for initial students.

### Services That May Incur Charges Later
- **Firebase Blaze (Pay-as-you-go)**: Required to deploy server-side Cloud Functions (`functions/index.js`) for live Razorpay webhook verification. (Has a free monthly invocation tier; you only pay if traffic exceeds it.)
- **Razorpay Transaction Fee**: Standard ~2% payment gateway fee per successful paid order (Test Mode is 100% free; live activation requires adult/business KYC).

---

## 2. How to Use (Non-Technical Android Guide)

### Right Now (Demo Mode)
1. Open the app URL in Chrome on your Android phone.
2. You can explore **Guest Mode**, **Demo Student**, or **Demo Admin** directly.
3. Anything you add or publish in **Demo Admin** (courses, PDFs, MCQs, store products) immediately updates the **Student Dashboard**.

### Going Live with Firebase (Production)
1. Create a free project at [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** (Email/Password + Google), **Firestore Database**, and **Storage**.
3. Deploy `firestore.rules` and `storage.rules` from this repository.
4. Copy `.env.example` to `.env` and fill in your Firebase public keys.
5. **Creating Your Admin Account Safely**:
   - Register your own email normally in the app (which creates a `student` account).
   - Open Firebase Console → Firestore → `users` → find your document → change `role` from `"student"` to `"admin"`.
   - Public registration can **never** create an admin account.
