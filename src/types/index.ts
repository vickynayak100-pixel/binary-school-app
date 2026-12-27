export type UserRole = "student" | "admin";
export type PublishStatus = "draft" | "published" | "unpublished";
export type Language = "en" | "hi";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL?: string;
  emailVerified?: boolean;
  status?: "active" | "suspended";
  role: UserRole;
  createdAt: string;
  purchasedCourseIds: string[];
  purchasedPdfIds: string[];
  purchasedTestIds: string[];
  completedLessonIds: string[];
}

export interface Exam {
  id: string;
  name: string;
  description: string;
  imageUrl?: string;
  displayOrder?: number;
  status: PublishStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Course {
  id: string;
  examId: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  isFree: boolean;
  price: number; // INR
  status: PublishStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface Subject {
  id: string;
  examId?: string;
  courseId: string;
  name: string;
  description: string;
  displayOrder: number;
  status: PublishStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Chapter {
  id: string;
  examId?: string;
  subjectId: string;
  name: string;
  description: string;
  displayOrder: number;
  status: PublishStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Lesson {
  id: string;
  chapterId: string;
  title: string;
  videoUrl: string;
  explanation: string;
  attachedPdfId?: string;
  durationMinutes: number;
  isFree: boolean;
  displayOrder: number;
  status: PublishStatus;
}

export interface PdfDocument {
  id: string;
  examId: string;
  subjectId: string;
  chapterId?: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  storagePath: string; // Private path for paid PDFs; public path/URL for free
  fileName?: string;
  fileSizeBytes?: number;
  isFree: boolean;
  price: number;
  currency?: "INR";
  status: PublishStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface Entitlement {
  id: string;
  userId: string;
  productId?: string;
  pdfId?: string;
  resourceId: string;
  contentType?:
    | "PDF_ACCESS"
    | "MOCK_TEST_ACCESS"
    | "PDF_BUNDLE_ACCESS"
    | "TEST_SERIES_ACCESS"
    | "COMBINED_ACCESS";
  category: string;
  orderId?: string;
  status: "active" | "revoked" | "expired" | "suspended";
  startsAt?: string;
  expiresAt?: string;
  revokedAt?: string;
  revokeReason?: string;
  grantedAt: string;
}

export type MockTestType =
  | "Chapterwise Test"
  | "Subjectwise Test"
  | "Full-Length Mock Test"
  | "Previous Year Practice"
  | "Daily Practice Test"
  | "Custom Test";

export type TestDifficulty = "Easy" | "Moderate" | "Difficult" | "Mixed";

export interface MockTest {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  examId: string;
  subjectId?: string;
  chapterId?: string;
  testType?: MockTestType;
  difficulty?: TestDifficulty;
  thumbnailUrl?: string;
  questionCount?: number;
  durationMinutes: number;
  totalMarks: number;
  marksPerQuestion: number;
  negativeMarking: number;
  unattemptedMarks?: number;
  passingPercentage?: number;
  maxAttempts?: number; // 0 or undefined = unlimited
  randomizeQuestions?: boolean;
  randomizeOptions?: boolean;
  showResultImmediately?: boolean;
  showCorrectAnswers?: boolean;
  showExplanations?: boolean;
  enableQuestionReview?: boolean;
  resultReleaseAt?: string;
  availableFrom?: string;
  availableUntil?: string;
  isFree: boolean;
  price: number;
  originalPrice?: number;
  discountLabel?: string;
  instructions: string;
  status: PublishStatus;
  currentVersionId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Question {
  id: string;
  testId?: string;
  examId?: string;
  subjectId: string;
  chapterId?: string;
  topic?: string;
  questionText: string;
  imageUrl?: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: "A" | "B" | "C" | "D";
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Moderate" | "Difficult";
  positiveMarks?: number;
  negativeMarks?: number;
  tags: string[];
  status: PublishStatus;
  createdAt?: string;
  updatedAt?: string;
}

export type AttemptStatus =
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "AUTO_SUBMITTED"
  | "EXPIRED"
  | "EVALUATED";

export interface GradedSolution {
  questionId: string;
  chosenOption: "A" | "B" | "C" | "D" | null;
  correctOption: "A" | "B" | "C" | "D";
  explanation: string;
  marksAwarded: number;
  isCorrect: boolean;
}

export interface TestAttempt {
  id: string;
  userId: string;
  userName?: string;
  testId: string;
  examId?: string;
  subjectId?: string;
  testTitle: string;
  attemptNumber?: number;
  status?: AttemptStatus;
  testVersionId?: string;
  startedAt?: string;
  deadlineAt?: string;
  timeUsedSeconds?: number;
  score: number;
  totalMarks: number;
  percentage?: number;
  accuracy?: number;
  passed?: boolean;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  markedQuestionIds?: string[];
  answers: Record<string, "A" | "B" | "C" | "D">;
  solutions?: GradedSolution[];
  submittedAt: string;
}

export type ProductType = "digital" | "physical";
export type ProductCategory = "PDF" | "Course" | "Test Series" | "Digital Notes" | "Printed Book" | "Printed Notes";
export type CatalogProductType =
  | "PDF"
  | "MOCK_TEST"
  | "PDF_BUNDLE"
  | "TEST_SERIES"
  | "COMBINED_BUNDLE"
  | "COURSE_RESERVED"
  | "DIGITAL_BOOK_RESERVED"
  | "PHYSICAL_BOOK_RESERVED";

export interface StoreProduct {
  id: string;
  title: string;
  shortDescription?: string;
  productType: ProductType;
  catalogType?: CatalogProductType;
  category: ProductCategory;
  examId?: string;
  subjectId?: string;
  chapterId?: string;
  linkedResourceId?: string; // primary courseId, pdfId, or testId
  includedPdfIds?: string[];
  includedTestIds?: string[];
  accessDurationDays?: number; // 0 or undefined = Lifetime
  featured?: boolean;
  displayOrder?: number;
  imageUrl?: string;
  description: string;
  sellingPrice: number;
  originalPrice?: number;
  stockQuantity: number;
  deliveryCharge: number;
  status: PublishStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: "PERCENT" | "FLAT";
  discountValue: number; // % (1-90) or INR
  minOrderInr?: number;
  maxDiscountInr?: number;
  expiresAt?: string;
  usageLimit?: number;
  usedCount: number;
  status: PublishStatus;
  createdAt?: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type OrderStatus =
  | "Pending"
  | "Paid"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled"
  | "Refunded"
  | "CREATED"
  | "PAYMENT_PENDING"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "REFUND_PENDING"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";

export type FulfillmentStatus =
  | "NOT_FULFILLED"
  | "FULFILLED"
  | "PARTIALLY_FULFILLED"
  | "REVOKED";

export interface ShippingAddress {
  recipientName: string;
  mobile: string;
  addressLine: string;
  pinCode: string;
}

export interface Order {
  id: string;
  userId: string;
  userEmail: string;
  items: {
    productId: string;
    title: string;
    productType: ProductType;
    category: ProductCategory;
    linkedResourceId?: string;
    includedPdfIds?: string[];
    includedTestIds?: string[];
    quantity: number;
    unitPrice: number;
  }[];
  subtotal: number;
  discountAmount?: number;
  subtotalMinor?: number;
  discountMinor?: number;
  payableMinor?: number;
  couponCode?: string;
  deliveryCharge: number;
  totalAmount: number;
  currency?: "INR";
  paymentProvider?: "razorpay_test" | "razorpay_live" | "google_play_billing" | "demo";
  status: OrderStatus;
  fulfillmentStatus?: FulfillmentStatus;
  paymentId?: string;
  razorpayOrderId?: string;
  shippingAddress?: ShippingAddress;
  trackingInfo?: string;
  createdAt: string;
  paidAt?: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  userId: string;
  amount: number;
  amountMinor?: number;
  currency: "INR";
  provider: "razorpay" | "google_play_billing";
  mode: "test" | "live";
  status: "created" | "captured" | "failed" | "refunded";
  razorpayPaymentId?: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  status: PublishStatus;
  createdAt: string;
}

export interface AppSettings {
  appName: string;
  razorpayMode: "test" | "live";
  razorpayKeyId: string;
  supportEmail: string;
  maintenanceMode: boolean;
  maxPdfSizeMb?: number;
}
