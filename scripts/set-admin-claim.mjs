/**
 * Trusted Owner Bootstrap Script — Assigns Firebase Admin Custom Claim
 *
 * Usage (run once by the project owner with a Firebase Service Account JSON):
 *   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json node scripts/set-admin-claim.mjs owner@example.com
 *
 * Never commit service-account.json or run this in frontend code!
 */
import admin from "firebase-admin";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/set-admin-claim.mjs <owner-email>");
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
});

const user = await admin.auth().getUserByEmail(email);
await admin.auth().setCustomUserClaims(user.uid, { admin: true });
await admin.firestore().collection("users").doc(user.uid).set(
  {
    uid: user.uid,
    email: user.email,
    role: "admin",
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  },
  { merge: true }
);

console.log(`Successfully granted admin custom claim to ${email} (uid: ${user.uid}).`);
console.log("The user must sign out and sign back in for the new token claim to take effect.");
