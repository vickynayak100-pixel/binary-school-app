import type { CartItem, ShippingAddress, StoreProduct, UserProfile } from "../types";

export interface CartSummary {
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  hasPhysicalItems: boolean;
  resolvedItems: {
    product: StoreProduct;
    quantity: number;
    lineTotal: number;
  }[];
}

export function calculateCartSummary(
  cart: CartItem[],
  products: StoreProduct[]
): CartSummary {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const resolvedItems: CartSummary["resolvedItems"] = [];
  let subtotal = 0;
  let deliveryCharge = 0;
  let hasPhysicalItems = false;

  for (const item of cart) {
    if (item.quantity <= 0) continue;
    const product = productMap.get(item.productId);
    if (!product || product.status !== "published") continue;

    const lineTotal = product.sellingPrice * item.quantity;
    subtotal += lineTotal;

    if (product.productType === "physical") {
      hasPhysicalItems = true;
      deliveryCharge = Math.max(deliveryCharge, product.deliveryCharge || 0);
    }

    resolvedItems.push({
      product,
      quantity: item.quantity,
      lineTotal,
    });
  }

  return {
    subtotal,
    deliveryCharge,
    totalAmount: subtotal + deliveryCharge,
    hasPhysicalItems,
    resolvedItems,
  };
}

export function validateShippingAddress(addr: ShippingAddress): string | null {
  if (!addr.recipientName.trim()) return "Recipient name is required.";
  if (!/^[6-9]\d{9}$/.test(addr.mobile.trim())) return "Enter a valid 10-digit Indian mobile number.";
  if (addr.addressLine.trim().length < 8) return "Enter complete delivery address.";
  if (!/^\d{6}$/.test(addr.pinCode.trim())) return "Enter a valid 6-digit PIN code.";
  return null;
}

/**
 * Grants digital product access idempotently (prevents duplicate access grants).
 */
export function grantDigitalAccess(
  user: UserProfile,
  items: { category: string; linkedResourceId?: string }[]
): UserProfile {
  const courses = new Set(user.purchasedCourseIds);
  const pdfs = new Set(user.purchasedPdfIds);
  const tests = new Set(user.purchasedTestIds);

  for (const item of items) {
    if (!item.linkedResourceId) continue;
    if (item.category === "Course") courses.add(item.linkedResourceId);
    else if (item.category === "PDF" || item.category === "Digital Notes") pdfs.add(item.linkedResourceId);
    else if (item.category === "Test Series") tests.add(item.linkedResourceId);
  }

  return {
    ...user,
    purchasedCourseIds: Array.from(courses),
    purchasedPdfIds: Array.from(pdfs),
    purchasedTestIds: Array.from(tests),
  };
}
