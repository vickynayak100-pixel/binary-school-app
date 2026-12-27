import crypto from "crypto";
import { createRequire } from "module";
import { describe, expect, it } from "vitest";
import {
  canAccessAdminPanel,
  canAccessCourse,
  canDownloadPdf,
  canStartTest,
  requiresLoginForAction,
} from "../src/lib/authGuard";
import {
  calculateCartSummary,
  grantDigitalAccess,
  validateShippingAddress,
} from "../src/lib/checkout";
import { parseMcqCsv } from "../src/lib/csv";
import type { Course, MockTest, PdfDocument, StoreProduct, UserProfile } from "../src/types";

const require = createRequire(import.meta.url);
const {
  calculateOfficialOrderMinor,
  computeAuthoritativeAmountPaise,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  shouldGrantEntitlement,
  buildEntitlementsForProduct,
} = require("../functions/lib/paymentLogic.js");
const {
  sanitizeQuestionsForStudent,
  gradeMockTestAttempt,
} = require("../functions/lib/testGrading.js");

const studentUser: UserProfile = {
  uid: "stu-1",
  name: "Student",
  email: "stu@example.com",
  role: "student",
  createdAt: "2026-12-01T00:00:00Z",
  purchasedCourseIds: ["crs-paid"],
  purchasedPdfIds: [],
  purchasedTestIds: [],
  completedLessonIds: [],
};

const adminUser: UserProfile = {
  ...studentUser,
  uid: "adm-1",
  role: "admin",
};

describe("Role-Based Access & Authorization", () => {
  it("restricts admin panel strictly to admin role", () => {
    expect(canAccessAdminPanel(null)).toBe(false);
    expect(canAccessAdminPanel(studentUser)).toBe(false);
    expect(canAccessAdminPanel(adminUser)).toBe(true);
  });

  it("allows guest browsing of free published courses but blocks paid courses", () => {
    const freeCourse: Pick<Course, "id" | "isFree" | "status"> = { id: "crs-free", isFree: true, status: "published" };
    const paidCourse: Pick<Course, "id" | "isFree" | "status"> = { id: "crs-paid", isFree: false, status: "published" };
    const draftCourse: Pick<Course, "id" | "isFree" | "status"> = { id: "crs-draft", isFree: true, status: "draft" };

    expect(canAccessCourse(null, freeCourse)).toBe(true);
    expect(canAccessCourse(null, paidCourse)).toBe(false);
    expect(canAccessCourse(studentUser, paidCourse)).toBe(true);
    expect(canAccessCourse(studentUser, draftCourse)).toBe(false);
    expect(canAccessCourse(adminUser, draftCourse)).toBe(true);
  });

  it("protects paid PDFs and paid Mock Tests unless purchased", () => {
    const paidPdf: Pick<PdfDocument, "id" | "isFree" | "status"> = { id: "pdf-paid", isFree: false, status: "published" };
    const paidTest: Pick<MockTest, "id" | "isFree" | "status"> = { id: "test-paid", isFree: false, status: "published" };

    expect(canDownloadPdf(studentUser, paidPdf)).toBe(false);
    expect(canStartTest(studentUser, paidTest)).toBe(false);
    expect(requiresLoginForAction(null, "purchase")).toBe(true);
    expect(requiresLoginForAction(null, "browse_free")).toBe(false);
  });
});

describe("Server-Side Razorpay Security & Entitlements", () => {
  it("computes authoritative paise from Firestore product and rejects unpublished/zero-price items", () => {
    expect(computeAuthoritativeAmountPaise({ status: "published", sellingPrice: 149 })).toBe(14900);
    expect(() => computeAuthoritativeAmountPaise({ status: "draft", sellingPrice: 149 })).toThrow();
    expect(() => computeAuthoritativeAmountPaise({ status: "published", sellingPrice: 0 })).toThrow();
  });

  it("verifies valid Razorpay payment signature and rejects tampered/invalid signatures", () => {
    const secret = "rzp_test_secret_12345";
    const orderId = "order_abc";
    const paymentId = "pay_xyz";
    const validSig = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
        keySecret: secret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: "tampered_signature_00000000000000000000000000000000000000000000000000",
        keySecret: secret,
      })
    ).toBe(false);
  });

  it("verifies Razorpay webhook HMAC signature and rejects invalid webhook signatures", () => {
    const webhookSecret = "whsec_test_98765";
    const rawBody = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1" } } } });
    const validSig = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

    expect(verifyRazorpayWebhookSignature({ rawBody, signature: validSig, webhookSecret })).toBe(true);
    expect(verifyRazorpayWebhookSignature({ rawBody, signature: "invalid_sig", webhookSecret })).toBe(false);
  });

  it("prevents duplicate entitlement grants on duplicate callbacks/webhooks", () => {
    const existing = [{ userId: "stu-1", resourceId: "pdf-03", status: "active" }];
    expect(shouldGrantEntitlement(existing, "stu-1", "pdf-03")).toBe(false);
    expect(shouldGrantEntitlement(existing, "stu-1", "pdf-04")).toBe(true);
  });

  it("calculates integer minor-unit coupon discounts and blocks reserved product types", () => {
    const prod = { id: "prod-1", status: "published", sellingPrice: 100 };
    const coupon = { status: "published", discountType: "PERCENT", discountValue: 20, usedCount: 0 };
    const res = calculateOfficialOrderMinor(prod, coupon);
    expect(res.subtotalMinor).toBe(10000);
    expect(res.discountMinor).toBe(2000);
    expect(res.payableMinor).toBe(8000);

    expect(() =>
      calculateOfficialOrderMinor({ status: "published", catalogType: "COURSE_RESERVED", sellingPrice: 499 }, null)
    ).toThrow();
  });

  it("expands combined PDF + Mock Test bundle into individual active entitlements", () => {
    const bundle = {
      id: "prod-bundle",
      category: "PDF",
      includedPdfIds: ["pdf-01", "pdf-02"],
      includedTestIds: ["test-01"],
      accessDurationDays: 30,
    };
    const ents = buildEntitlementsForProduct("stu-1", bundle, "ORD-500");
    expect(ents.length).toBe(3);
    expect(ents.map((e: { resourceId: string }) => e.resourceId)).toEqual(["pdf-01", "pdf-02", "test-01"]);
    expect(ents[0].status).toBe("active");
    expect(ents[0].expiresAt).not.toBeNull();
  });
});

describe("Server-Side Mock Test Answer Protection & Grading", () => {
  const rawQuestions = [
    {
      id: "q1",
      testId: "t1",
      subjectId: "s1",
      questionText: "Base of binary?",
      optionA: "2",
      optionB: "8",
      optionC: "10",
      optionD: "16",
      correctOption: "A",
      explanation: "Binary is base 2.",
      difficulty: "Easy",
    },
    {
      id: "q2",
      testId: "t1",
      subjectId: "s1",
      questionText: "Base of octal?",
      optionA: "2",
      optionB: "8",
      optionC: "10",
      optionD: "16",
      correctOption: "B",
      explanation: "Octal is base 8.",
      difficulty: "Easy",
    },
  ];

  it("strips correctOption and explanation before sending questions to students", () => {
    const sanitized = sanitizeQuestionsForStudent(rawQuestions);
    expect(sanitized.length).toBe(2);
    expect(sanitized[0]).not.toHaveProperty("correctOption");
    expect(sanitized[0]).not.toHaveProperty("explanation");
  });

  it("calculates official score with negative marking, accuracy, percentage, and passing status on the server", () => {
    const result = gradeMockTestAttempt(
      { marksPerQuestion: 2, negativeMarking: 0.5, unattemptedMarks: 0, passingPercentage: 40 },
      rawQuestions,
      { q1: "A", q2: "C" }
    );
    expect(result.correctCount).toBe(1);
    expect(result.wrongCount).toBe(1);
    expect(result.score).toBe(1.5);
    expect(result.totalMarks).toBe(4);
    expect(result.percentage).toBe(37.5);
    expect(result.accuracy).toBe(50);
    expect(result.passed).toBe(false);
  });

  it("handles zero attempted answers safely without NaN", () => {
    const result = gradeMockTestAttempt(
      { marksPerQuestion: 2, negativeMarking: 0.5, unattemptedMarks: 0, passingPercentage: 40 },
      rawQuestions,
      {}
    );
    expect(result.score).toBe(0);
    expect(result.accuracy).toBe(0);
    expect(result.unansweredCount).toBe(2);
    expect(result.passed).toBe(false);
  });
});

describe("Checkout, Shipping & Idempotent Digital Access", () => {
  const products: StoreProduct[] = [
    {
      id: "p-dig",
      title: "DSA PDF",
      productType: "digital",
      category: "PDF",
      linkedResourceId: "pdf-paid",
      description: "",
      sellingPrice: 149,
      stockQuantity: 99,
      deliveryCharge: 0,
      status: "published",
    },
    {
      id: "p-phy",
      title: "Printed Book",
      productType: "physical",
      category: "Printed Book",
      description: "",
      sellingPrice: 399,
      stockQuantity: 10,
      deliveryCharge: 50,
      status: "published",
    },
  ];

  it("calculates cart subtotal, delivery charge, and total correctly", () => {
    const summary = calculateCartSummary(
      [
        { productId: "p-dig", quantity: 1 },
        { productId: "p-phy", quantity: 2 },
      ],
      products
    );
    expect(summary.subtotal).toBe(149 + 798);
    expect(summary.deliveryCharge).toBe(50);
    expect(summary.totalAmount).toBe(997);
    expect(summary.hasPhysicalItems).toBe(true);
  });

  it("validates Indian mobile numbers and 6-digit PIN codes", () => {
    expect(
      validateShippingAddress({
        recipientName: "Aarav",
        mobile: "9876543210",
        addressLine: "Kankarbagh, Patna, Bihar",
        pinCode: "800020",
      })
    ).toBeNull();

    expect(
      validateShippingAddress({
        recipientName: "Aarav",
        mobile: "12345",
        addressLine: "Patna, Bihar",
        pinCode: "800020",
      })
    ).not.toBeNull();
  });

  it("prevents duplicate digital access grants", () => {
    const updated = grantDigitalAccess(studentUser, [
      { category: "PDF", linkedResourceId: "pdf-paid" },
      { category: "PDF", linkedResourceId: "pdf-paid" },
    ]);
    expect(updated.purchasedPdfIds).toEqual(["pdf-paid"]);
  });
});

describe("Bulk MCQ CSV Importer (14-Column RFC-4180)", () => {
  it("parses quoted commas, multiline fields, 14 columns, and skips duplicates", () => {
    const csv = [
      "question,option_a,option_b,option_c,option_d,correct_option,explanation,exam,subject,chapter,topic,difficulty,marks,negative_marks",
      '"Which data structure, commonly used in BFS, follows FIFO?","Stack","Queue","Tree","Graph","B","Queue follows First In First Out.","BPSC TRE","CS","Data Structures","Queue","Easy","2","0.5"',
      '"Which data structure, commonly used in BFS, follows FIFO?","Stack","Queue","Tree","Graph","B","Duplicate","BPSC TRE","CS","Data Structures","Queue","Easy","2","0.5"',
      '"Bad row","A","B","C","D","Z","Invalid option","BPSC TRE","CS","Data Structures","Queue","Easy","2","0.5"',
    ].join("\n");

    const res = parseMcqCsv(csv, []);
    expect(res.totalRows).toBe(3);
    expect(res.validQuestions.length).toBe(1);
    expect(res.validQuestions[0].positiveMarks).toBe(2);
    expect(res.validQuestions[0].negativeMarks).toBe(0.5);
    expect(res.duplicatesSkipped).toBe(1);
    expect(res.rowErrors.length).toBe(1);
  });
});
