import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  collection as fsCollection,
  deleteDoc,
  doc as fsDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "../lib/firebase";
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ATTEMPTS,
  INITIAL_CHAPTERS,
  INITIAL_COURSES,
  INITIAL_EXAMS,
  INITIAL_LESSONS,
  INITIAL_ORDERS,
  INITIAL_PAYMENTS,
  INITIAL_PDFS,
  INITIAL_PRODUCTS,
  INITIAL_QUESTIONS,
  INITIAL_SETTINGS,
  INITIAL_STUDENTS,
  INITIAL_SUBJECTS,
  INITIAL_TESTS,
} from "../data/demoData";
import { grantDigitalAccess } from "../lib/checkout";
import type {
  Announcement,
  AppSettings,
  CartItem,
  Chapter,
  Coupon,
  Course,
  Entitlement,
  Exam,
  Lesson,
  MockTest,
  Order,
  OrderStatus,
  PaymentRecord,
  PdfDocument,
  Question,
  ShippingAddress,
  StoreProduct,
  Subject,
  TestAttempt,
  UserProfile,
} from "../types";
import { useAuth } from "./AuthContext";

const DATA_STORAGE_KEY = "bs_platform_data_v1";

interface PlatformState {
  exams: Exam[];
  courses: Course[];
  subjects: Subject[];
  chapters: Chapter[];
  lessons: Lesson[];
  pdfs: PdfDocument[];
  tests: MockTest[];
  questions: Question[];
  products: StoreProduct[];
  coupons: Coupon[];
  announcements: Announcement[];
  students: UserProfile[];
  orders: Order[];
  payments: PaymentRecord[];
  attempts: TestAttempt[];
  entitlements: Entitlement[];
  settings: AppSettings;
}

const DEFAULT_STATE: PlatformState = {
  exams: INITIAL_EXAMS,
  courses: INITIAL_COURSES,
  subjects: INITIAL_SUBJECTS,
  chapters: INITIAL_CHAPTERS,
  lessons: INITIAL_LESSONS,
  pdfs: INITIAL_PDFS,
  tests: INITIAL_TESTS,
  questions: INITIAL_QUESTIONS,
  products: INITIAL_PRODUCTS,
  coupons: [
    {
      id: "cpn-demo-10",
      code: "BINARY10",
      discountType: "PERCENT",
      discountValue: 10,
      usedCount: 0,
      status: "published",
    },
  ],
  announcements: INITIAL_ANNOUNCEMENTS,
  students: INITIAL_STUDENTS,
  orders: INITIAL_ORDERS,
  payments: INITIAL_PAYMENTS,
  attempts: INITIAL_ATTEMPTS,
  entitlements: [],
  settings: { ...INITIAL_SETTINGS, maxPdfSizeMb: 25 },
};

interface AppDataContextValue extends PlatformState {
  cart: CartItem[];
  loadingData: boolean;
  dataError: string | null;
  refreshData: () => Promise<void>;
  addToCart: (productId: string) => void;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  markLessonComplete: (lessonId: string) => void;
  submitTestAttempt: (attempt: Omit<TestAttempt, "id" | "submittedAt">) => TestAttempt;
  placeDemoOrder: (
    user: UserProfile,
    shippingAddress?: ShippingAddress
  ) => { order: Order; payment: PaymentRecord };
  upsertItem: <K extends keyof PlatformState>(
    collection: K,
    item: PlatformState[K] extends (infer U)[] ? U : never
  ) => void;
  deleteItem: <K extends keyof PlatformState>(collection: K, id: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingInfo?: string) => void;
  updateSettings: (settings: AppSettings) => void;
  resetDemoData: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user: authUser, updateCurrentUser } = useAuth();

  const [data, setData] = useState<PlatformState>(() => {
    if (isFirebaseConfigured) {
      return {
        exams: [],
        courses: [],
        subjects: [],
        chapters: [],
        lessons: [],
        pdfs: [],
        tests: [],
        questions: [],
        products: [],
        coupons: [],
        announcements: [],
        students: [],
        orders: [],
        payments: [],
        attempts: [],
        entitlements: [],
        settings: { ...INITIAL_SETTINGS, maxPdfSizeMb: 25 },
      };
    }
    try {
      const saved = localStorage.getItem(DATA_STORAGE_KEY);
      if (saved) return { ...DEFAULT_STATE, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_STATE;
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(isFirebaseConfigured);
  const [dataError, setDataError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    if (!isFirebaseConfigured || !db) return;
    setLoadingData(true);
    setDataError(null);
    const isAdm = authUser?.role === "admin";
    const publicCols = [
      "exams",
      "courses",
      "subjects",
      "chapters",
      "lessons",
      "pdfs",
      "tests",
      "products",
      "announcements",
    ] as const;

    try {
      const nextState: Partial<PlatformState> = {};

      await Promise.all(
        publicCols.map(async (colName) => {
          const colRef = fsCollection(db!, colName);
          const q = isAdm ? colRef : query(colRef, where("status", "==", "published"));
          const snap = await getDocs(q);
          (nextState as Record<string, unknown>)[colName] = snap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          }));
        })
      );

      if (isAdm) {
        const [qSnap, uSnap, oSnap, pSnap, aSnap, eSnap] = await Promise.all([
          getDocs(fsCollection(db!, "questions")),
          getDocs(fsCollection(db!, "users")),
          getDocs(fsCollection(db!, "orders")),
          getDocs(fsCollection(db!, "payments")),
          getDocs(fsCollection(db!, "testAttempts")),
          getDocs(fsCollection(db!, "entitlements")),
        ]);
        nextState.questions = qSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Question[];
        nextState.students = uSnap.docs.map((d) => d.data() as UserProfile);
        nextState.orders = oSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Order[];
        nextState.payments = pSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as PaymentRecord[];
        nextState.attempts = aSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as TestAttempt[];
        nextState.entitlements = eSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Entitlement[];
      } else if (authUser) {
        const [oSnap, aSnap, eSnap] = await Promise.all([
          getDocs(query(fsCollection(db!, "orders"), where("userId", "==", authUser.uid))),
          getDocs(query(fsCollection(db!, "testAttempts"), where("userId", "==", authUser.uid))),
          getDocs(
            query(
              fsCollection(db!, "entitlements"),
              where("userId", "==", authUser.uid),
              where("status", "==", "active")
            )
          ),
        ]);
        nextState.orders = oSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Order[];
        nextState.attempts = aSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as TestAttempt[];
        nextState.entitlements = eSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Entitlement[];
      }

      setData((prev) => ({ ...prev, ...nextState }));
    } catch (err) {
      setDataError(err instanceof Error ? err.message : "Failed to load data from Firestore.");
    } finally {
      setLoadingData(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (isFirebaseConfigured && db) {
      refreshData();
    }
  }, [refreshData]);

  useEffect(() => {
    if (!isFirebaseConfigured && authUser && authUser.role === "student") {
      setData((prev) => {
        if (prev.students.some((s) => s.uid === authUser.uid)) return prev;
        return { ...prev, students: [authUser, ...prev.students] };
      });
    }
  }, [authUser]);

  useEffect(() => {
    if (isFirebaseConfigured) return;
    try {
      localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }, [data]);

  const addToCart = (productId: string) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { productId, quantity: 1 }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const updateCartQty = (productId: string, qty: number) => {
    if (qty <= 0) return removeFromCart(productId);
    setCart((prev) => prev.map((i) => (i.productId === productId ? { ...i, quantity: qty } : i)));
  };

  const clearCart = () => setCart([]);

  const markLessonComplete = (lessonId: string) => {
    updateCurrentUser((prev) => {
      if (prev.completedLessonIds.includes(lessonId)) return prev;
      const updatedIds = [...prev.completedLessonIds, lessonId];
      if (isFirebaseConfigured && db) {
        updateDoc(fsDoc(db, "users", prev.uid), { completedLessonIds: updatedIds }).catch(console.error);
      }
      return { ...prev, completedLessonIds: updatedIds };
    });
  };

  const submitTestAttempt = (attemptInput: Omit<TestAttempt, "id" | "submittedAt">) => {
    const attempt: TestAttempt = {
      ...attemptInput,
      id: `att-${Date.now()}`,
      submittedAt: new Date().toISOString(),
    };
    setData((prev) => ({ ...prev, attempts: [attempt, ...prev.attempts] }));
    return attempt;
  };

  const placeDemoOrder = (user: UserProfile, shippingAddress?: ShippingAddress) => {
    const productMap = new Map(data.products.map((p) => [p.id, p]));
    const items = cart
      .map((c) => {
        const p = productMap.get(c.productId);
        if (!p) return null;
        return {
          productId: p.id,
          title: p.title,
          productType: p.productType,
          category: p.category,
          linkedResourceId: p.linkedResourceId,
          quantity: c.quantity,
          unitPrice: p.sellingPrice,
        };
      })
      .filter(Boolean) as Order["items"];

    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const deliveryCharge = items.some((i) => i.productType === "physical")
      ? Math.max(...items.map((i) => productMap.get(i.productId)?.deliveryCharge || 0), 0)
      : 0;
    const totalAmount = subtotal + deliveryCharge;

    const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    const rzpOrderId = `order_test_${Date.now()}`;
    const rzpPaymentId = `pay_test_${Date.now()}`;

    const order: Order = {
      id: orderId,
      userId: user.uid,
      userEmail: user.email,
      items,
      subtotal,
      deliveryCharge,
      totalAmount,
      status: "Paid",
      paymentId: rzpPaymentId,
      razorpayOrderId: rzpOrderId,
      shippingAddress,
      createdAt: new Date().toISOString(),
    };

    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      orderId,
      userId: user.uid,
      amount: totalAmount,
      currency: "INR",
      provider: "razorpay",
      mode: data.settings.razorpayMode,
      status: "captured",
      razorpayPaymentId: rzpPaymentId,
      createdAt: new Date().toISOString(),
    };

    setData((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
      payments: [payment, ...prev.payments],
      products: prev.products.map((prod) => {
        const bought = items.find((i) => i.productId === prod.id);
        if (!bought || prod.productType !== "physical") return prod;
        return { ...prod, stockQuantity: Math.max(0, prod.stockQuantity - bought.quantity) };
      }),
    }));

    updateCurrentUser((prev) => grantDigitalAccess(prev, items));
    clearCart();
    return { order, payment };
  };

  const upsertItem = <K extends keyof PlatformState>(
    collection: K,
    item: PlatformState[K] extends (infer U)[] ? U : never
  ) => {
    const nowIso = new Date().toISOString();
    const rawItem = item as unknown as Record<string, unknown>;
    const typedItem = {
      ...rawItem,
      updatedAt: nowIso,
      createdAt: (rawItem.createdAt as string) || nowIso,
    } as unknown as { id: string };

    if (isFirebaseConfigured && db) {
      setDoc(
        fsDoc(db, String(collection), typedItem.id),
        { ...typedItem, updatedAtServer: serverTimestamp() },
        { merge: true }
      ).catch((err) => {
        setDataError(err instanceof Error ? err.message : "Failed to save to Firestore.");
      });
    }
    setData((prev) => {
      const list = prev[collection] as unknown as { id: string }[];
      const exists = list.some((x) => x.id === typedItem.id);
      const nextList = exists
        ? list.map((x) => (x.id === typedItem.id ? typedItem : x))
        : [typedItem, ...list];
      return { ...prev, [collection]: nextList };
    });
  };

  const deleteItem = <K extends keyof PlatformState>(collection: K, id: string) => {
    if (isFirebaseConfigured && db) {
      deleteDoc(fsDoc(db, String(collection), id)).catch((err) => {
        setDataError(err instanceof Error ? err.message : "Failed to delete from Firestore.");
      });
    }
    setData((prev) => {
      const list = prev[collection] as unknown as { id: string }[];
      return { ...prev, [collection]: list.filter((x) => x.id !== id) };
    });
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus, trackingInfo?: string) => {
    if (isFirebaseConfigured && db) {
      updateDoc(fsDoc(db, "orders", orderId), {
        status,
        ...(trackingInfo !== undefined ? { trackingInfo } : {}),
      }).catch(console.error);
    }
    setData((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, status, trackingInfo: trackingInfo ?? o.trackingInfo } : o
      ),
    }));
  };

  const updateSettings = (settings: AppSettings) => {
    setData((prev) => ({ ...prev, settings }));
  };

  const resetDemoData = () => {
    setData(DEFAULT_STATE);
    localStorage.removeItem(DATA_STORAGE_KEY);
  };

  return (
    <AppDataContext.Provider
      value={{
        ...data,
        cart,
        loadingData,
        dataError,
        refreshData,
        addToCart,
        removeFromCart,
        updateCartQty,
        clearCart,
        markLessonComplete,
        submitTestAttempt,
        placeDemoOrder,
        upsertItem,
        deleteItem,
        updateOrderStatus,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
};

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used inside AppDataProvider");
  return ctx;
}
