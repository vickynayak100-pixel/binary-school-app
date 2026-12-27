const crypto = require("crypto");

/**
 * Computes authoritative INR paise from Firestore product price.
 * Never trusts frontend-supplied amounts.
 */
function computeAuthoritativeAmountPaise(product) {
  if (!product || product.status !== "published") {
    throw new Error("Product is not available for purchase.");
  }
  const priceInr = Number(product.sellingPrice);
  if (!Number.isFinite(priceInr) || priceInr <= 0) {
    throw new Error("Product price must be greater than zero.");
  }
  return Math.round(priceInr * 100);
}

/**
 * Verifies Razorpay Checkout signature:
 * HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
function verifyRazorpayPaymentSignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  keySecret,
}) {
  if (!keySecret || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(razorpaySignature), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies Razorpay Webhook signature using raw request body.
 */
function verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret }) {
  if (!webhookSecret || !signature || rawBody === undefined || rawBody === null) {
    return false;
  }
  const payload = typeof rawBody === "string" ? rawBody : JSON.stringify(rawBody);
  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(payload)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(signature), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Prevents duplicate entitlement grants for the same user + resource.
 */
function shouldGrantEntitlement(existingEntitlements, userId, resourceId) {
  return !existingEntitlements.some(
    (e) => e.userId === userId && e.resourceId === resourceId && e.status === "active"
  );
}

module.exports = {
  computeAuthoritativeAmountPaise,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  shouldGrantEntitlement,
};
