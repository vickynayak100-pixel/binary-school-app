import type {
  Course,
  Lesson,
  MockTest,
  PdfDocument,
  UserProfile,
} from "../types";

export function isAdmin(user: UserProfile | null): boolean {
  return Boolean(user && user.role === "admin");
}

export function canAccessAdminPanel(user: UserProfile | null): boolean {
  return isAdmin(user);
}

export function canAccessCourse(
  user: UserProfile | null,
  course: Pick<Course, "id" | "isFree" | "status">
): boolean {
  if (isAdmin(user)) return true;
  if (course.status !== "published") return false;
  if (course.isFree) return true;
  if (!user) return false;
  return user.purchasedCourseIds.includes(course.id);
}

export function canAccessLesson(
  user: UserProfile | null,
  lesson: Pick<Lesson, "isFree" | "status">,
  parentCourse?: Pick<Course, "id" | "isFree" | "status">
): boolean {
  if (isAdmin(user)) return true;
  if (lesson.status !== "published") return false;
  if (lesson.isFree) return true;
  if (parentCourse && canAccessCourse(user, parentCourse)) return true;
  return false;
}

export function canDownloadPdf(
  user: UserProfile | null,
  pdf: Pick<PdfDocument, "id" | "isFree" | "status">
): boolean {
  if (isAdmin(user)) return true;
  if (pdf.status !== "published") return false;
  if (pdf.isFree) return true;
  if (!user) return false;
  return user.purchasedPdfIds.includes(pdf.id);
}

export function canStartTest(
  user: UserProfile | null,
  test: Pick<MockTest, "id" | "isFree" | "status">
): boolean {
  if (isAdmin(user)) return true;
  if (test.status !== "published") return false;
  if (test.isFree) return true;
  if (!user) return false;
  return user.purchasedTestIds.includes(test.id);
}

export function requiresLoginForAction(
  user: UserProfile | null,
  action: "purchase" | "save_test" | "save_progress" | "profile" | "browse_free"
): boolean {
  if (action === "browse_free") return false;
  return !user;
}
