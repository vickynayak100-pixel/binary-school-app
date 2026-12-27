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

describe("Bulk MCQ CSV Importer", () => {
  it("parses valid rows and skips duplicates", () => {
    const csv = [
      "questionText,optionA,optionB,optionC,optionD,correctOption,explanation,difficulty,tags",
      '"What is 1+1 in binary?","1","10","11","0","B","1+1=2 which is 10 in binary.","Easy","Binary"',
      '"What is 1+1 in binary?","1","10","11","0","B","Duplicate","Easy","Binary"',
    ].join("\n");

    const res = parseMcqCsv(csv, []);
    expect(res.validQuestions.length).toBe(1);
    expect(res.duplicatesSkipped).toBe(1);
    expect(res.errors.length).toBe(0);
  });
});
