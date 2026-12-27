/**
 * Binary School — Server-Side Firebase Cloud Functions (Razorpay & RBAC)
 *
 * Secret keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET)
 * MUST be stored in Firebase Functions Secrets / Environment, NEVER in frontend code.
 */
const crypto = require("crypto");

/**
 * 1. Create Razorpay Order (INR) on server after calculating authoritative prices from Firestore
 */
exports.createRazorpayOrder = async (req, res) => {
  // Verify Firebase ID token from Authorization header
  // Fetch product prices from Firestore `products` collection (never trust frontend amounts)
  // Create Razorpay order via Razorpay SDK in INR (amount * 100 paise)
  // Save `orders` document with status: "Pending"
  return res.status(200).json({ message: "Server-side Razorpay order creation endpoint ready." });
};

/**
 * 2. Razorpay Webhook Handler (Authoritative Payment Confirmation)
 * Never mark an order paid solely from a frontend callback!
 */
exports.razorpayWebhook = async (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
  const signature = req.headers["x-razorpay-signature"] || "";
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(JSON.stringify(req.body))
    .digest("hex");

  if (!webhookSecret || signature !== expected) {
    return res.status(400).json({ error: "Invalid Razorpay webhook signature" });
  }

  // Idempotency check: if order is already "Paid", return 200 without duplicating digital access grants
  // Update order -> "Paid", record `payments` entry, and grant digital access in `users` & `enrollments`
  return res.status(200).json({ received: true });
};
