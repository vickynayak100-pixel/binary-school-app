/**
 * Provider-Independent Commerce & Payment Abstraction
 *
 * Separates payment provider specifics from Products, Pricing, Orders, and Entitlements.
 * Adapters:
 *   1. RazorpayTestProvider (Direct/Web Test Mode)
 *   2. RazorpayLiveProvider (Reserved for KYC-verified live merchant)
 *   3. GooglePlayBillingProvider (Reserved for Google Play-distributed digital products)
 */

const Razorpay = require("razorpay");
const {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} = require("./paymentLogic");

class RazorpayTestProvider {
  constructor({ keyId, keySecret, webhookSecret }) {
    this.providerName = "razorpay_test";
    this.keyId = keyId;
    this.keySecret = keySecret;
    this.webhookSecret = webhookSecret;
    this.client = keyId && keySecret ? new Razorpay({ key_id: keyId, key_secret: keySecret }) : null;
  }

  async createProviderOrder({ amountMinor, currency, receipt, notes }) {
    if (!this.client) throw new Error("Razorpay credentials are not configured.");
    const rzpOrder = await this.client.orders.create({
      amount: amountMinor,
      currency: currency || "INR",
      receipt,
      notes: notes || {},
    });
    return {
      providerOrderId: rzpOrder.id,
      amountMinor: rzpOrder.amount,
      currency: rzpOrder.currency,
      publicKeyId: this.keyId,
    };
  }

  verifyClientPayment({ storedProviderOrderId, providerPaymentId, signature }) {
    return verifyRazorpayPaymentSignature({
      razorpayOrderId: storedProviderOrderId,
      razorpayPaymentId: providerPaymentId,
      razorpaySignature: signature,
      keySecret: this.keySecret,
    });
  }

  verifyWebhook({ rawBody, signature }) {
    return verifyRazorpayWebhookSignature({
      rawBody,
      signature,
      webhookSecret: this.webhookSecret,
    });
  }

  async fetchPaymentStatus(providerPaymentId) {
    if (!this.client) throw new Error("Razorpay credentials are not configured.");
    return this.client.payments.fetch(providerPaymentId);
  }

  normalizePaymentEvent(body) {
    const event = body?.event || "unknown";
    const entity = body?.payload?.payment?.entity || {};
    return {
      event,
      providerOrderId: entity.order_id || null,
      providerPaymentId: entity.id || null,
      amountMinor: Number(entity.amount || 0),
      currency: entity.currency || "INR",
      status: entity.status || null,
    };
  }
}

class GooglePlayBillingProvider {
  constructor() {
    this.providerName = "google_play_billing";
  }
  async createProviderOrder() {
    throw new Error("Google Play Billing adapter is reserved for Play-distributed builds.");
  }
}

function getPaymentProvider(providerName, secrets) {
  if (providerName === "google_play_billing") {
    return new GooglePlayBillingProvider();
  }
  return new RazorpayTestProvider(secrets);
}

module.exports = {
  RazorpayTestProvider,
  GooglePlayBillingProvider,
  getPaymentProvider,
};
