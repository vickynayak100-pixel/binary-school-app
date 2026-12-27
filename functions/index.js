/**
 * Binary School — Production Firebase Cloud Functions
 *
 * Required Secrets (set via `firebase functions:secrets:set`):
 *   RAZORPAY_KEY_ID
 *   RAZORPAY_KEY_SECRET
 *   RAZORPAY_WEBHOOK_SECRET
 */
const { onCall, HttpsError, onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const Razorpay = require("razorpay");

const {
  calculateOfficialOrderMinor,
  verifyRazorpayWebhookSignature,
  buildEntitlementsForProduct,
} = require("./lib/paymentLogic");
const { getPaymentProvider } = require("./lib/paymentProvider");
const {
  sanitizeQuestionsForStudent,
  gradeMockTestAttempt,
} = require("./lib/testGrading");

admin.initializeApp();
const db = admin.firestore();
const storage = admin.storage();

const RAZORPAY_KEY_ID = defineSecret("RAZORPAY_KEY_ID");
const RAZORPAY_KEY_SECRET = defineSecret("RAZORPAY_KEY_SECRET");
const RAZORPAY_WEBHOOK_SECRET = defineSecret("RAZORPAY_WEBHOOK_SECRET");

function requireAuth(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  return request.auth;
}

function requireAdmin(request) {
  const auth = requireAuth(request);
  if (auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "Admin privileges required.");
  }
  return auth;
}

async function hasActiveEntitlement(userId, resourceId) {
  const snap = await db
    .collection("entitlements")
    .where("userId", "==", userId)
    .where("resourceId", "==", resourceId)
    .where("status", "==", "active")
    .limit(1)
    .get();
  return !snap.empty;
}

/**
 * 1. Controlled Paid PDF Delivery (returns short-lived 5-min signed URL)
 */
exports.getAuthorizedPdfUrl = onCall(async (request) => {
  const { pdfId } = request.data || {};
  if (!pdfId) throw new HttpsError("invalid-argument", "pdfId is required.");

  const pdfSnap = await db.collection("pdfs").doc(pdfId).get();
  if (!pdfSnap.exists) throw new HttpsError("not-found", "PDF not found.");
  const pdf = pdfSnap.data();

  if (pdf.status !== "published" && request.auth?.token?.admin !== true) {
    throw new HttpsError("permission-denied", "PDF is not published.");
  }

  if (!pdf.isFree) {
    const auth = requireAuth(request);
    if (auth.token.admin !== true) {
      const entitled = await hasActiveEntitlement(auth.uid, pdfId);
      if (!entitled) {
        throw new HttpsError("permission-denied", "Purchase required to access this PDF.");
      }
    }
  }

  if (String(pdf.storagePath).startsWith("http")) {
    return { url: pdf.storagePath };
  }

  const file = storage.bucket().file(pdf.storagePath);
  const [signedUrl] = await file.getSignedUrl({
    action: "read",
    expires: Date.now() + 5 * 60 * 1000,
  });
  return { url: signedUrl };
});

/**
 * 2. Start or Resume Mock Test (server-authoritative timer, max attempts, no answer keys)
 */
exports.startMockTest = onCall(async (request) => {
  const auth = requireAuth(request);
  const { testId } = request.data || {};
  if (!testId) throw new HttpsError("invalid-argument", "testId is required.");

  const testSnap = await db.collection("tests").doc(testId).get();
  if (!testSnap.exists) throw new HttpsError("not-found", "Mock test not found.");
  const test = testSnap.data();

  if (test.status !== "published" && auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "Mock test is not published.");
  }

  const nowMs = Date.now();
  if (test.availableFrom && nowMs < Date.parse(test.availableFrom)) {
    throw new HttpsError("failed-precondition", "Test availability window has not started yet.");
  }
  if (test.availableUntil && nowMs > Date.parse(test.availableUntil)) {
    throw new HttpsError("failed-precondition", "Test availability window has ended.");
  }

  if (!test.isFree && auth.token.admin !== true) {
    const entitled = await hasActiveEntitlement(auth.uid, testId);
    if (!entitled) {
      throw new HttpsError("permission-denied", "Purchase required for this mock test.");
    }
  }

  // Check existing attempts for resume or maxAttempts
  const prevAttemptsSnap = await db
    .collection("testAttempts")
    .where("userId", "==", auth.uid)
    .where("testId", "==", testId)
    .get();

  const existingInProgress = prevAttemptsSnap.docs.find(
    (d) => d.data().status === "IN_PROGRESS" && Date.parse(d.data().deadlineAt) > nowMs
  );

  const qSnap = await db
    .collection("questions")
    .where("testId", "==", testId)
    .where("status", "==", "published")
    .get();

  let questions = qSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (questions.length === 0) {
    throw new HttpsError("failed-precondition", "This mock test has no published questions.");
  }

  if (existingInProgress) {
    const att = existingInProgress.data();
    return {
      attempt: att,
      test: { id: testSnap.id, ...test },
      questions: sanitizeQuestionsForStudent(questions),
    };
  }

  const completedCount = prevAttemptsSnap.docs.filter((d) => d.data().status !== "IN_PROGRESS").length;
  if (test.maxAttempts && Number(test.maxAttempts) > 0 && completedCount >= Number(test.maxAttempts)) {
    throw new HttpsError("resource-exhausted", "Maximum attempts reached for this test.");
  }

  if (test.randomizeQuestions) {
    questions = [...questions].sort(() => Math.random() - 0.5);
  }

  const durationMs = Number(test.durationMinutes || 15) * 60 * 1000;
  const startedAt = new Date(nowMs).toISOString();
  const deadlineAt = new Date(nowMs + durationMs).toISOString();
  const attemptRef = db.collection("testAttempts").doc();

  const attemptDoc = {
    id: attemptRef.id,
    userId: auth.uid,
    testId,
    examId: test.examId || null,
    testTitle: test.title,
    attemptNumber: prevAttemptsSnap.size + 1,
    status: "IN_PROGRESS",
    testVersionId: test.currentVersionId || "v1",
    startedAt,
    deadlineAt,
    answers: {},
    markedQuestionIds: [],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  await attemptRef.set(attemptDoc);
  return {
    attempt: attemptDoc,
    test: { id: testSnap.id, ...test },
    questions: sanitizeQuestionsForStudent(questions),
  };
});

/**
 * 2b. Save Individual Response (rejects late saves past server deadline)
 */
exports.saveAttemptResponse = onCall(async (request) => {
  const auth = requireAuth(request);
  const { attemptId, questionId, selectedOption, markedForReview } = request.data || {};
  if (!attemptId || !questionId) {
    throw new HttpsError("invalid-argument", "attemptId and questionId are required.");
  }

  const attemptRef = db.collection("testAttempts").doc(attemptId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(attemptRef);
    if (!snap.exists) throw new HttpsError("not-found", "Attempt not found.");
    const att = snap.data();

    if (att.userId !== auth.uid) throw new HttpsError("permission-denied", "Ownership mismatch.");
    if (att.status !== "IN_PROGRESS") throw new HttpsError("failed-precondition", "Attempt is already closed.");
    if (Date.now() > Date.parse(att.deadlineAt) + 5000) {
      throw new HttpsError("deadline-exceeded", "Test deadline has expired.");
    }

    const nextAnswers = { ...(att.answers || {}) };
    if (selectedOption) nextAnswers[questionId] = selectedOption;
    else delete nextAnswers[questionId];

    const markedSet = new Set(att.markedQuestionIds || []);
    if (markedForReview) markedSet.add(questionId);
    else markedSet.delete(questionId);

    tx.update(attemptRef, {
      answers: nextAnswers,
      markedQuestionIds: Array.from(markedSet),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  });

  return { saved: true };
});

/**
 * 3. Submit Mock Test (idempotent official server-side grading)
 */
exports.submitMockTest = onCall(async (request) => {
  const auth = requireAuth(request);
  const { testId, attemptId, answers } = request.data || {};
  if (!testId) throw new HttpsError("invalid-argument", "testId is required.");

  const testSnap = await db.collection("tests").doc(testId).get();
  if (!testSnap.exists) throw new HttpsError("not-found", "Mock test not found.");
  const test = testSnap.data();

  if (!test.isFree && auth.token.admin !== true) {
    const entitled = await hasActiveEntitlement(auth.uid, testId);
    if (!entitled) {
      throw new HttpsError("permission-denied", "Not authorized for this test.");
    }
  }

  const attemptRef = attemptId
    ? db.collection("testAttempts").doc(attemptId)
    : db.collection("testAttempts").doc();

  const existingSnap = attemptId ? await attemptRef.get() : null;
  if (existingSnap && existingSnap.exists) {
    const existing = existingSnap.data();
    if (existing.userId !== auth.uid) {
      throw new HttpsError("permission-denied", "Attempt ownership mismatch.");
    }
    if (existing.status === "SUBMITTED" || existing.status === "AUTO_SUBMITTED" || existing.status === "EVALUATED") {
      return existing; // Idempotent: prevent duplicate evaluation
    }
  }

  const qSnap = await db
    .collection("questions")
    .where("testId", "==", testId)
    .where("status", "==", "published")
    .get();
  const questions = qSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const finalAnswers = existingSnap?.exists
    ? { ...(existingSnap.data().answers || {}), ...(answers || {}) }
    : answers || {};

  const nowMs = Date.now();
  const isExpired = existingSnap?.exists && nowMs > Date.parse(existingSnap.data().deadlineAt) + 5000;
  const graded = gradeMockTestAttempt(test, questions, finalAnswers);

  const attemptRecord = {
    id: attemptRef.id,
    userId: auth.uid,
    testId,
    examId: test.examId || null,
    testTitle: test.title,
    status: isExpired ? "AUTO_SUBMITTED" : "EVALUATED",
    score: graded.score,
    totalMarks: graded.totalMarks,
    percentage: graded.percentage,
    accuracy: graded.accuracy,
    passed: graded.passed,
    correctCount: graded.correctCount,
    wrongCount: graded.wrongCount,
    unansweredCount: graded.unansweredCount,
    answers: finalAnswers,
    solutions: graded.solutions,
    submittedAt: new Date(nowMs).toISOString(),
  };

  await attemptRef.set(attemptRecord, { merge: true });
  return attemptRecord;
});

/**
 * 4. Create Razorpay Order (Authoritative INR minor-unit pricing + optional coupon)
 */
exports.createRazorpayOrder = onCall(
  { secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET] },
  async (request) => {
    const auth = requireAuth(request);
    const { productId, couponCode } = request.data || {};
    if (!productId) throw new HttpsError("invalid-argument", "productId is required.");

    const prodSnap = await db.collection("products").doc(productId).get();
    if (!prodSnap.exists) throw new HttpsError("not-found", "Product not found.");
    const product = { id: prodSnap.id, ...prodSnap.data() };

    if (product.linkedResourceId) {
      const alreadyOwned = await hasActiveEntitlement(auth.uid, product.linkedResourceId);
      if (alreadyOwned) {
        throw new HttpsError("already-exists", "You already own permanent access to this item.");
      }
    }

    let coupon = null;
    if (couponCode && String(couponCode).trim()) {
      const code = String(couponCode).trim().toUpperCase();
      const cSnap = await db.collection("coupons").where("code", "==", code).limit(1).get();
      if (cSnap.empty) throw new HttpsError("not-found", "Invalid coupon code.");
      coupon = { id: cSnap.docs[0].id, ...cSnap.docs[0].data() };
    }

    const { subtotalMinor, discountMinor, payableMinor } = calculateOfficialOrderMinor(
      product,
      coupon
    );

    const provider = getPaymentProvider("razorpay_test", {
      keyId: RAZORPAY_KEY_ID.value(),
      keySecret: RAZORPAY_KEY_SECRET.value(),
    });

    const orderDocRef = db.collection("orders").doc();
    const providerOrder = await provider.createProviderOrder({
      amountMinor: payableMinor,
      currency: "INR",
      receipt: orderDocRef.id,
      notes: {
        userId: auth.uid,
        productId,
        couponId: coupon ? coupon.id : "",
      },
    });

    await orderDocRef.set({
      id: orderDocRef.id,
      userId: auth.uid,
      userEmail: auth.token.email || "",
      productId,
      productTitle: product.title,
      category: product.category,
      productSnapshot: product,
      subtotalMinor,
      discountMinor,
      payableMinor,
      amount: Math.round(payableMinor / 100),
      couponId: coupon ? coupon.id : null,
      couponCode: coupon ? coupon.code : null,
      currency: "INR",
      paymentProvider: provider.providerName,
      status: "PAYMENT_PENDING",
      fulfillmentStatus: "NOT_FULFILLED",
      razorpayOrderId: providerOrder.providerOrderId,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      orderId: orderDocRef.id,
      razorpayOrderId: providerOrder.providerOrderId,
      amountPaise: payableMinor,
      currency: "INR",
      keyId: providerOrder.publicKeyId,
    };
  }
);

/**
 * 5. Verify Razorpay Payment Signature + Provider Captured Status & Grant Bundle Entitlements
 */
exports.verifyRazorpayPayment = onCall(
  { secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET] },
  async (request) => {
    const auth = requireAuth(request);
    const { orderId, razorpayPaymentId, razorpaySignature } = request.data || {};
    if (!orderId || !razorpayPaymentId || !razorpaySignature) {
      throw new HttpsError("invalid-argument", "Missing payment verification fields.");
    }

    const orderRef = db.collection("orders").doc(orderId);
    const orderSnapPre = await orderRef.get();
    if (!orderSnapPre.exists) throw new HttpsError("not-found", "Order not found.");
    const preOrder = orderSnapPre.data();

    if (preOrder.userId !== auth.uid) {
      throw new HttpsError("permission-denied", "Order ownership mismatch.");
    }

    const provider = getPaymentProvider("razorpay_test", {
      keyId: RAZORPAY_KEY_ID.value(),
      keySecret: RAZORPAY_KEY_SECRET.value(),
    });

    // Verify using STORED razorpayOrderId (never client-supplied)
    const sigValid = provider.verifyClientPayment({
      storedProviderOrderId: preOrder.razorpayOrderId,
      providerPaymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });
    if (!sigValid) {
      throw new HttpsError("permission-denied", "Invalid Razorpay payment signature.");
    }

    // Confirm actual captured payment status with Razorpay API
    const rzpPayment = await provider.fetchPaymentStatus(razorpayPaymentId);
    if (!rzpPayment || rzpPayment.status !== "captured" || Number(rzpPayment.amount) !== Number(preOrder.payableMinor)) {
      throw new HttpsError("failed-precondition", "Payment is not captured or amount mismatch.");
    }

    await db.runTransaction(async (tx) => {
      const orderSnap = await tx.get(orderRef);
      const order = orderSnap.data();
      if (order.status === "PAID" || order.status === "paid") {
        return; // Idempotent
      }

      tx.update(orderRef, {
        status: "PAID",
        fulfillmentStatus: "FULFILLED",
        razorpayPaymentId,
        paidAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      const payRef = db.collection("payments").doc(razorpayPaymentId);
      tx.set(payRef, {
        id: razorpayPaymentId,
        orderId,
        userId: auth.uid,
        amount: order.amount,
        amountMinor: order.payableMinor,
        currency: "INR",
        provider: "razorpay",
        status: "captured",
        razorpayOrderId: order.razorpayOrderId,
        razorpayPaymentId,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      const entitlements = buildEntitlementsForProduct(
        auth.uid,
        order.productSnapshot || {
          id: order.productId,
          category: order.category,
          linkedResourceId: order.linkedResourceId,
        },
        orderId
      );

      for (const ent of entitlements) {
        tx.set(db.collection("entitlements").doc(ent.id), ent, { merge: true });
      }
    });

    return { verified: true, orderId };
  }
);

/**
 * 6. Razorpay Webhook Handler (payment.captured, order.paid, payment.failed, refund.processed)
 */
exports.razorpayWebhook = onRequest(
  { secrets: [RAZORPAY_WEBHOOK_SECRET] },
  async (req, res) => {
    const signature = req.headers["x-razorpay-signature"];
    const valid = verifyRazorpayWebhookSignature({
      rawBody: req.rawBody ? req.rawBody.toString("utf8") : req.body,
      signature,
      webhookSecret: RAZORPAY_WEBHOOK_SECRET.value(),
    });

    if (!valid) {
      return res.status(400).json({ error: "Invalid webhook signature" });
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const rzpOrderId = paymentEntity?.order_id;

    if (rzpOrderId) {
      const ordersSnap = await db
        .collection("orders")
        .where("razorpayOrderId", "==", rzpOrderId)
        .limit(1)
        .get();

      if (!ordersSnap.empty) {
        const orderDoc = ordersSnap.docs[0];
        const order = orderDoc.data();

        if ((event === "payment.captured" || event === "order.paid") && order.status !== "PAID" && order.status !== "paid") {
          if (Number(paymentEntity.amount) === Number(order.payableMinor) && paymentEntity.currency === "INR") {
            await orderDoc.ref.update({
              status: "PAID",
              fulfillmentStatus: "FULFILLED",
              razorpayPaymentId: paymentEntity.id,
              paidAt: admin.firestore.FieldValue.serverTimestamp(),
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            });

            const entitlements = buildEntitlementsForProduct(
              order.userId,
              order.productSnapshot || {
                id: order.productId,
                category: order.category,
                linkedResourceId: order.linkedResourceId,
              },
              order.id
            );
            for (const ent of entitlements) {
              await db.collection("entitlements").doc(ent.id).set(ent, { merge: true });
            }
          }
        } else if (event === "payment.failed" && order.status !== "PAID" && order.status !== "paid") {
          await orderDoc.ref.update({
            status: "FAILED",
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        } else if (event === "refund.processed") {
          await orderDoc.ref.update({
            status: "REFUNDED",
            fulfillmentStatus: "REVOKED",
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          const entSnap = await db.collection("entitlements").where("orderId", "==", order.id).get();
          for (const d of entSnap.docs) {
            await d.ref.update({
              status: "revoked",
              revokedAt: new Date().toISOString(),
              revokeReason: "Payment refunded",
            });
          }
        }
      }
    }

    return res.status(200).json({ received: true });
  }
);

/**
 * 7. Admin Transaction Reconciliation (fixes paid orders missing entitlements)
 */
exports.reconcileOrderEntitlement = onCall(async (request) => {
  const adminAuth = requireAdmin(request);
  const { orderId } = request.data || {};
  if (!orderId) throw new HttpsError("invalid-argument", "orderId is required.");

  const orderSnap = await db.collection("orders").doc(orderId).get();
  if (!orderSnap.exists) throw new HttpsError("not-found", "Order not found.");
  const order = orderSnap.data();

  if (order.status !== "paid") {
    throw new HttpsError("failed-precondition", "Only paid orders can be reconciled.");
  }

  if (order.linkedResourceId) {
    const entId = `${order.userId}_${order.linkedResourceId}`;
    await db.collection("entitlements").doc(entId).set({
      id: entId,
      userId: order.userId,
      resourceId: order.linkedResourceId,
      category: order.category,
      orderId: order.id,
      status: "active",
      reconciledBy: adminAuth.uid,
      grantedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  await db.collection("auditLogs").add({
    action: "reconcile_entitlement",
    actorUid: adminAuth.uid,
    orderId,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { reconciled: true, orderId };
});
