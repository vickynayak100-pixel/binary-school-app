const crypto = require("crypto");

const RESERVED_TYPES = new Set([
  "COURSE_RESERVED",
  "DIGITAL_BOOK_RESERVED",
  "PHYSICAL_BOOK_RESERVED",
]);

/**
 * Computes authoritative integer paise from Firestore product price + optional coupon.
 * Never uses floating-point arithmetic for final minor units.
 */
function calculateOfficialOrderMinor(product, coupon, nowMs = Date.now()) {
  if (!product || String(product.status).toLowerCase() !== "published") {
    throw new Error("Product is not available for purchase.");
  }
  if (product.catalogType && RESERVED_TYPES.has(product.catalogType)) {
    throw new Error("This product type is reserved and not purchasable yet.");
  }

  const sellingInr = Number(product.sellingPrice);
  if (!Number.isFinite(sellingInr) || sellingInr <= 0) {
    throw new Error("Product selling price must be greater than zero.");
  }

  const subtotalMinor = Math.round(sellingInr * 100);
  let discountMinor = 0;

  if (coupon) {
    if (String(coupon.status).toLowerCase() !== "published") {
      throw new Error("Coupon is inactive.");
    }
    if (coupon.expiresAt && nowMs > Date.parse(coupon.expiresAt)) {
      throw new Error("Coupon has expired.");
    }
    if (coupon.usageLimit && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)) {
      throw new Error("Coupon usage limit reached.");
    }
    const minOrderMinor = Math.round(Number(coupon.minOrderInr || 0) * 100);
    if (subtotalMinor < minOrderMinor) {
      throw new Error(`Minimum order of ₹${coupon.minOrderInr} required for this coupon.`);
    }

    if (coupon.discountType === "PERCENT") {
      const pct = Math.min(90, Math.max(0, Number(coupon.discountValue || 0)));
      discountMinor = Math.floor((subtotalMinor * pct) / 100);
      if (coupon.maxDiscountInr) {
        const capMinor = Math.round(Number(coupon.maxDiscountInr) * 100);
        discountMinor = Math.min(discountMinor, capMinor);
      }
    } else {
      discountMinor = Math.round(Number(coupon.discountValue || 0) * 100);
    }

    discountMinor = Math.max(0, Math.min(discountMinor, subtotalMinor - 100)); // Keep >= ₹1 payable
  }

  const payableMinor = subtotalMinor - discountMinor;
  return { subtotalMinor, discountMinor, payableMinor };
}

function computeAuthoritativeAmountPaise(product) {
  return calculateOfficialOrderMinor(product, null).payableMinor;
}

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

function shouldGrantEntitlement(existingEntitlements, userId, resourceId) {
  return !existingEntitlements.some(
    (e) => e.userId === userId && e.resourceId === resourceId && e.status === "active"
  );
}

/**
 * Expands a single product or bundle into atomic entitlement records.
 */
function buildEntitlementsForProduct(userId, product, orderId, nowMs = Date.now()) {
  const startsAt = new Date(nowMs).toISOString();
  const expiresAt =
    product.accessDurationDays && Number(product.accessDurationDays) > 0
      ? new Date(nowMs + Number(product.accessDurationDays) * 86400000).toISOString()
      : null;

  const list = [];
  const pdfIds = new Set(product.includedPdfIds || []);
  const testIds = new Set(product.includedTestIds || []);

  if (product.linkedResourceId) {
    if (product.category === "PDF" || product.category === "Digital Notes") {
      pdfIds.add(product.linkedResourceId);
    } else if (product.category === "Test Series") {
      testIds.add(product.linkedResourceId);
    }
  }

  for (const pdfId of pdfIds) {
    list.push({
      id: `${userId}_${pdfId}`,
      userId,
      productId: product.id,
      pdfId,
      resourceId: pdfId,
      contentType: "PDF_ACCESS",
      category: "PDF",
      orderId,
      status: "active",
      startsAt,
      expiresAt,
      grantedAt: startsAt,
    });
  }

  for (const testId of testIds) {
    list.push({
      id: `${userId}_${testId}`,
      userId,
      productId: product.id,
      resourceId: testId,
      contentType: "MOCK_TEST_ACCESS",
      category: "Test Series",
      orderId,
      status: "active",
      startsAt,
      expiresAt,
      grantedAt: startsAt,
    });
  }

  return list;
}

module.exports = {
  calculateOfficialOrderMinor,
  computeAuthoritativeAmountPaise,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  shouldGrantEntitlement,
  buildEntitlementsForProduct,
};
