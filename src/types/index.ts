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
  category: string;
  orderId?: string;
  status: "active" | "revoked" | "expired";
  grantedAt: string;
}

export interface MockTest {
  id: string;
  title: string;
  examId: string;
  subjectId?: string;
  chapterId?: string;
  durationMinutes: number;
  totalMarks: number;
  marksPerQuestion: number;
  negativeMarking: number;
  isFree: boolean;
  price: number;
  instructions: string;
  status: PublishStatus;
  createdAt: string;
}

export interface Question {
  id: string;
  testId?: string;
  subjectId: string;
  chapterId?: string;
  questionText: string;
  imageUrl?: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: "A" | "B" | "C" | "D";
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
  tags: string[];
  status: PublishStatus;
}

export interface TestAttempt {
  id: string;
  userId: string;
  testId: string;
  testTitle: string;
  score: number;
  totalMarks: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  answers: Record<string, "A" | "B" | "C" | "D">;
  submittedAt: string;
}

export type ProductType = "digital" | "physical";
export type ProductCategory = "PDF" | "Course" | "Test Series" | "Digital Notes" | "Printed Book" | "Printed Notes";

export interface StoreProduct {
  id: string;
  title: string;
  productType: ProductType;
  category: ProductCategory;
  linkedResourceId?: string; // courseId, pdfId, or testId for digital access grant
  imageUrl?: string;
  description: string;
  sellingPrice: number;
  originalPrice?: number;
  stockQuantity: number;
  deliveryCharge: number;
  status: PublishStatus;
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
  | "Refunded";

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
    quantity: number;
    unitPrice: number;
  }[];
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  status: OrderStatus;
  paymentId?: string;
  razorpayOrderId?: string;
  shippingAddress?: ShippingAddress;
  trackingInfo?: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  userId: string;
  amount: number;
  currency: "INR";
  provider: "razorpay";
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
