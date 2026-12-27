import React, { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  Library,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  XCircle,
} from "lucide-react";
import { httpsCallable } from "firebase/functions";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";
import { calculateCartSummary, validateShippingAddress } from "../../lib/checkout";
import { functions, isFirebaseConfigured } from "../../lib/firebase";
import type { Order, ShippingAddress, StoreProduct } from "../../types";

interface StoreViewProps {
  onRequireLogin: () => void;
}

export const StoreView: React.FC<StoreViewProps> = ({ onRequireLogin }) => {
  const { user } = useAuth();
  const {
    exams,
    pdfs,
    tests,
    products,
    coupons,
    entitlements,
    cart,
    orders,
    addToCart,
    updateCartQty,
    removeFromCart,
    placeDemoOrder,
    refreshData,
    settings,
  } = useAppData();

  const [subTab, setSubTab] = useState<"catalog" | "library" | "cart" | "orders">("catalog");
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [search, setSearch] = useState("");
  const [filterExam, setFilterExam] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"latest" | "price_asc" | "price_desc">("latest");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  const [address, setAddress] = useState<ShippingAddress>({
    recipientName: user?.name || "",
    mobile: "",
    addressLine: "",
    pinCode: "",
  });
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paymentStatusMsg, setPaymentStatusMsg] = useState<string | null>(null);
  const [razorpayModalProduct, setRazorpayModalProduct] = useState<StoreProduct | null>(null);
  const [razorpayCartModalOpen, setRazorpayCartModalOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const publishedProducts = products.filter(
    (p) =>
      p.status === "published" &&
      (!p.catalogType || !p.catalogType.endsWith("_RESERVED"))
  );
  const summary = calculateCartSummary(cart, publishedProducts);
  const myOrders = user ? orders.filter((o) => o.userId === user.uid) : [];

  const isOwned = (p: StoreProduct) =>
    Boolean(
      user &&
        ((p.linkedResourceId &&
          (user.purchasedCourseIds.includes(p.linkedResourceId) ||
            user.purchasedPdfIds.includes(p.linkedResourceId) ||
            user.purchasedTestIds.includes(p.linkedResourceId) ||
            entitlements.some(
              (e) => e.status === "active" && e.resourceId === p.linkedResourceId
            ))) ||
          entitlements.some((e) => e.status === "active" && e.productId === p.id))
    );

  const discountPct = (p: StoreProduct) => {
    if (!p.originalPrice || p.originalPrice <= p.sellingPrice) return 0;
    return Math.round(((p.originalPrice - p.sellingPrice) / p.originalPrice) * 100);
  };

  const applyCoupon = () => {
    setCouponMsg(null);
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = coupons.find((c) => c.code.toUpperCase() === code && c.status === "published");
    if (!found) {
      setAppliedCouponCode(null);
      setCouponMsg("Invalid or expired coupon code.");
      return;
    }
    setAppliedCouponCode(found.code);
    setCouponMsg(`Coupon ${found.code} applied!`);
  };

  // Single-product secure checkout (calls Cloud Function when Firebase configured, or Demo Test modal)
  const startSingleProductBuy = async (product: StoreProduct) => {
    setCheckoutError(null);
    setPaymentStatusMsg(null);
    if (!user) {
      onRequireLogin();
      return;
    }
    if (isOwned(product)) {
      setSubTab("library");
      return;
    }

    if (isFirebaseConfigured && functions) {
      try {
        const createOrder = httpsCallable<
          { productId: string; couponCode?: string },
          { orderId: string; razorpayOrderId: string; amountPaise: number; currency: string; keyId: string }
        >(functions, "createRazorpayOrder");

        const res = await createOrder({
          productId: product.id,
          couponCode: appliedCouponCode || undefined,
        });

        const win = window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } };
        if (!win.Razorpay) {
          setCheckoutError("Razorpay Checkout SDK not loaded. Check internet connection.");
          return;
        }

        const rzp = new win.Razorpay({
          key: res.data.keyId,
          amount: res.data.amountPaise,
          currency: res.data.currency,
          name: "Binary School",
          description: product.title,
          order_id: res.data.razorpayOrderId,
          handler: async (response: { razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              const verify = httpsCallable(functions!, "verifyRazorpayPayment");
              await verify({
                orderId: res.data.orderId,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              });
              await refreshData();
              setSelectedProduct(null);
              setSubTab("library");
            } catch (err) {
              setCheckoutError(err instanceof Error ? err.message : "Payment verification failed.");
            }
          },
          modal: {
            ondismiss: () => setPaymentStatusMsg("Checkout cancelled. No charges were made."),
          },
        });
        rzp.open();
        return;
      } catch (err) {
        setCheckoutError(err instanceof Error ? err.message : "Could not initiate payment.");
        return;
      }
    }

    setRazorpayModalProduct(product);
  };

  const handleProceedCartPay = () => {
    setCheckoutError(null);
    if (!user) {
      onRequireLogin();
      return;
    }
    if (summary.resolvedItems.length === 0) {
      setCheckoutError("Your cart is empty.");
      return;
    }
    if (summary.hasPhysicalItems) {
      const err = validateShippingAddress(address);
      if (err) {
        setCheckoutError(err);
        return;
      }
    }
    setRazorpayCartModalOpen(true);
  };

  const handleSimulateRazorpaySuccess = () => {
    if (!user) return;
    if (razorpayModalProduct) {
      addToCart(razorpayModalProduct.id);
    }
    const { order } = placeDemoOrder(
      user,
      summary.hasPhysicalItems ? address : undefined
    );
    setRazorpayModalProduct(null);
    setRazorpayCartModalOpen(false);
    setSelectedProduct(null);
    setConfirmedOrder(order);
    setSubTab("orders");
  };

  const filteredProducts = publishedProducts
    .filter((p) => {
      if (filterExam !== "all" && p.examId !== filterExam) return false;
      if (filterCategory !== "all" && p.category !== filterCategory) return false;
      if (search.trim() && !p.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "price_asc") return a.sellingPrice - b.sellingPrice;
      if (sortBy === "price_desc") return b.sellingPrice - a.sellingPrice;
      return (a.displayOrder ?? 99) - (b.displayOrder ?? 99);
    });

  // Product Details Page
  if (selectedProduct) {
    const owned = isOwned(selectedProduct);
    const pct = discountPct(selectedProduct);
    const examName = exams.find((e) => e.id === selectedProduct.examId)?.name || "CS Exam";
    const incPdfs = (selectedProduct.includedPdfIds || []).map((id) => pdfs.find((x) => x.id === id)).filter(Boolean);
    const incTests = (selectedProduct.includedTestIds || []).map((id) => tests.find((x) => x.id === id)).filter(Boolean);

    return (
      <div className="space-y-4">
        <button
          onClick={() => { setSelectedProduct(null); setCheckoutError(null); setPaymentStatusMsg(null); }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Store
        </button>

        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
              {examName} • {selectedProduct.category}
            </span>
            {pct > 0 && (
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                {pct}% OFF
              </span>
            )}
          </div>

          <h1 className="text-lg font-bold text-white">{selectedProduct.title}</h1>
          <p className="text-slate-300 leading-relaxed">{selectedProduct.description}</p>

          {(incPdfs.length > 0 || incTests.length > 0) && (
            <div className="rounded-xl bg-[#060D1A] p-3 space-y-1.5">
              <div className="font-semibold text-[#D4AF37]">Included Content</div>
              {incPdfs.map((p) => p && <div key={p.id} className="text-slate-300">• PDF: {p.title}</div>)}
              {incTests.map((t) => t && <div key={t.id} className="text-slate-300">• Test: {t.title} ({t.durationMinutes}m)</div>)}
            </div>
          )}

          <div className="flex items-baseline gap-2.5 pt-1">
            <span className="text-2xl font-bold text-[#D4AF37]">₹{selectedProduct.sellingPrice}</span>
            {selectedProduct.originalPrice && selectedProduct.originalPrice > selectedProduct.sellingPrice && (
              <span className="text-sm text-slate-500 line-through">₹{selectedProduct.originalPrice}</span>
            )}
            <span className="text-[11px] text-slate-400">
              • {selectedProduct.accessDurationDays ? `${selectedProduct.accessDurationDays} Days Access` : "Lifetime Access"}
            </span>
          </div>

          {!owned && (
            <div className="flex gap-2 pt-1">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon (e.g. BINARY10)"
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-[#060D1A] pl-8 pr-2 text-xs text-white"
                />
              </div>
              <button onClick={applyCoupon} className="rounded-xl border border-slate-700 px-3 text-xs font-semibold text-white">
                Apply
              </button>
            </div>
          )}

          {couponMsg && <div className="text-[11px] text-emerald-400">{couponMsg}</div>}
          {checkoutError && <div className="rounded-xl bg-red-500/15 p-2.5 text-red-300">{checkoutError}</div>}
          {paymentStatusMsg && <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-200">{paymentStatusMsg}</div>}

          {owned ? (
            <button onClick={() => { setSelectedProduct(null); setSubTab("library"); }} className="min-h-[44px] w-full rounded-xl bg-emerald-600 font-semibold text-white">
              Open in My Library
            </button>
          ) : (
            <button onClick={() => startSingleProductBuy(selectedProduct)} className="min-h-[44px] w-full rounded-xl bg-[#2563EB] font-semibold text-white">
              {user ? `Buy Now • ₹${selectedProduct.sellingPrice}` : "Login to Purchase"}
            </button>
          )}

          <p className="text-[10px] text-slate-500">
            Digital purchases unlock automatically after verified payment. Refunds are governed by Binary School policy.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#0B1324] p-1">
        {(
          [
            { id: "catalog", label: "Store" },
            { id: "library", label: "Library" },
            { id: "cart", label: `Cart (${cart.reduce((s, i) => s + i.quantity, 0)})` },
            { id: "orders", label: `Orders (${myOrders.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`min-h-[38px] rounded-lg text-[11px] font-semibold ${
              subTab === t.id ? "bg-[#2563EB] text-white" : "text-slate-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {confirmedOrder && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <div className="flex items-center gap-2 font-bold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> Order Confirmed: {confirmedOrder.id}
          </div>
          <p className="mt-1">
            Paid ₹{confirmedOrder.totalAmount} (Razorpay {settings.razorpayMode} mode). Digital items unlocked in My Library.
          </p>
        </div>
      )}

      {subTab === "catalog" && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search study packages, PDFs, tests..."
              className="min-h-[40px] w-full rounded-xl border border-slate-800 bg-[#0B1324] pl-9 pr-3 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <select value={filterExam} onChange={(e) => setFilterExam(e.target.value)} className="min-h-[36px] rounded-xl border border-slate-800 bg-[#0B1324] px-2 text-[11px] text-slate-200">
              <option value="all">All Exams</option>
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
            <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="min-h-[36px] rounded-xl border border-slate-800 bg-[#0B1324] px-2 text-[11px] text-slate-200">
              <option value="all">All Types</option>
              <option value="PDF">PDF</option>
              <option value="Test Series">Test Series</option>
              <option value="Printed Book">Books</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="min-h-[36px] rounded-xl border border-slate-800 bg-[#0B1324] px-2 text-[11px] text-slate-200">
              <option value="latest">Featured</option>
              <option value="price_asc">Price: Low</option>
              <option value="price_desc">Price: High</option>
            </select>
          </div>

          {filteredProducts.map((p) => {
            const outOfStock = p.productType === "physical" && p.stockQuantity <= 0;
            const owned = isOwned(p);
            const pct = discountPct(p);

            return (
              <div key={p.id} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    {p.category} • {p.productType === "digital" ? "Instant Access" : "Physical"}
                  </span>
                  <span className={`text-[11px] font-semibold ${owned ? "text-blue-400" : outOfStock ? "text-red-400" : "text-emerald-400"}`}>
                    {owned ? "Purchased" : pct > 0 ? `${pct}% OFF` : outOfStock ? "Out of Stock" : "Available"}
                  </span>
                </div>

                <div className="text-sm font-bold text-white">{p.title}</div>
                <p className="text-xs text-slate-400 line-clamp-2">{p.description}</p>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-bold text-[#D4AF37]">₹{p.sellingPrice}</span>
                    {p.originalPrice && p.originalPrice > p.sellingPrice && (
                      <span className="text-xs text-slate-500 line-through">₹{p.originalPrice}</span>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedProduct(p)}
                      className="min-h-[36px] rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200"
                    >
                      Details
                    </button>
                    {owned ? (
                      <button
                        onClick={() => setSubTab("library")}
                        className="min-h-[36px] rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white"
                      >
                        Open
                      </button>
                    ) : (
                      <button
                        disabled={outOfStock}
                        onClick={() => setSelectedProduct(p)}
                        className="min-h-[36px] rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        Buy Now
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === "library" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Library className="h-4 w-4 text-[#D4AF37]" /> My Library
          </div>
          {!user ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-center text-xs text-slate-400">
              Login to view your purchased PDFs, Mock Tests, and Bundles.
            </div>
          ) : entitlements.length === 0 && user.purchasedPdfIds.length === 0 && user.purchasedTestIds.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-center text-xs text-slate-400">
              You have not purchased any premium content yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pdfs.filter((p) => user.purchasedPdfIds.includes(p.id) || entitlements.some((e) => e.status === "active" && e.resourceId === p.id)).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-[#D4AF37]" />
                    <div>
                      <div className="font-bold text-white">{p.title}</div>
                      <div className="text-[11px] text-emerald-400">PDF Access Active</div>
                    </div>
                  </div>
                </div>
              ))}
              {tests.filter((t) => user.purchasedTestIds.includes(t.id) || entitlements.some((e) => e.status === "active" && e.resourceId === t.id)).map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="h-4 w-4 text-[#2563EB]" />
                    <div>
                      <div className="font-bold text-white">{t.title}</div>
                      <div className="text-[11px] text-emerald-400">Mock Test Active</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === "cart" && (
        <div className="space-y-4">
          {summary.resolvedItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-8 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 text-slate-500" />
              <div className="mt-2 text-sm font-semibold text-white">Your cart is empty</div>
              <button onClick={() => setSubTab("catalog")} className="mt-3 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">
                Browse Store
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {summary.resolvedItems.map(({ product, quantity, lineTotal }) => (
                  <div key={product.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5">
                    <div className="min-w-0 pr-3">
                      <div className="truncate text-xs font-semibold text-white">{product.title}</div>
                      <div className="mt-0.5 text-xs font-bold text-[#D4AF37]">₹{lineTotal}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateCartQty(product.id, quantity - 1)} aria-label="Decrease quantity" className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 text-slate-300">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-bold text-white">{quantity}</span>
                      <button onClick={() => updateCartQty(product.id, quantity + 1)} aria-label="Increase quantity" className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 text-slate-300">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => removeFromCart(product.id)} className="ml-1 text-red-400" aria-label="Remove item">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {summary.hasPhysicalItems && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
                  <div className="text-xs font-bold text-white">Delivery Address</div>
                  <input type="text" placeholder="Recipient Name" value={address.recipientName} onChange={(e) => setAddress({ ...address, recipientName: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white" />
                  <input type="tel" placeholder="10-digit Mobile" value={address.mobile} onChange={(e) => setAddress({ ...address, mobile: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white" />
                  <input type="text" placeholder="Address Line" value={address.addressLine} onChange={(e) => setAddress({ ...address, addressLine: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white" />
                  <input type="text" placeholder="6-digit PIN Code" value={address.pinCode} onChange={(e) => setAddress({ ...address, pinCode: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white" />
                </div>
              )}

              <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-400"><span>Subtotal</span><span>₹{summary.subtotal}</span></div>
                <div className="flex justify-between text-slate-400"><span>Delivery</span><span>₹{summary.deliveryCharge}</span></div>
                <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-white"><span>Total (INR)</span><span className="text-[#D4AF37]">₹{summary.totalAmount}</span></div>
                {checkoutError && <div className="rounded-lg bg-red-500/15 p-2.5 text-red-300">{checkoutError}</div>}
                <button onClick={handleProceedCartPay} className="mt-2 min-h-[44px] w-full rounded-xl bg-[#2563EB] text-xs font-semibold text-white">
                  {user ? `Pay ₹${summary.totalAmount} (Razorpay Test Mode)` : "Login to Checkout"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === "orders" && (
        <div className="space-y-3">
          {!user ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-center text-xs text-slate-400">
              Please login to view your purchase history.
            </div>
          ) : myOrders.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-center text-xs text-slate-400">
              No orders placed yet.
            </div>
          ) : (
            myOrders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{o.id}</span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                    {o.status}
                  </span>
                </div>
                <div className="text-slate-400">
                  {o.items?.map((i) => `${i.title} (x${i.quantity})`).join(", ")}
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-2 font-semibold">
                  <span className="text-slate-400">{new Date(o.createdAt).toLocaleDateString()}</span>
                  <span className="text-[#D4AF37]">₹{o.totalAmount}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Demo Mode Razorpay Test Simulation Modal */}
      {(razorpayModalProduct || razorpayCartModalOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0B1324] p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
              Razorpay Test Mode (Demo Preview)
            </div>
            <p className="text-xs text-slate-400">
              Firebase Cloud Functions are not configured yet. In production, Razorpay Checkout opens and verifies the HMAC signature on the server before granting access.
            </p>
            <div className="rounded-xl bg-[#060D1A] p-3 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Payable Amount</span>
                <span className="font-bold text-[#D4AF37]">
                  ₹{razorpayModalProduct ? razorpayModalProduct.sellingPrice : summary.totalAmount} INR
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => {
                  setRazorpayModalProduct(null);
                  setRazorpayCartModalOpen(false);
                  setPaymentStatusMsg("Checkout cancelled. No charges made.");
                }}
                className="min-h-[40px] rounded-xl border border-slate-700 text-[11px] font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setRazorpayModalProduct(null);
                  setRazorpayCartModalOpen(false);
                  setCheckoutError("Simulated Payment Failed. Please retry safely.");
                }}
                className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-red-500/40 bg-red-500/10 text-[11px] font-semibold text-red-300"
              >
                <XCircle className="h-3.5 w-3.5" /> Fail
              </button>
              <button
                onClick={handleSimulateRazorpaySuccess}
                className="min-h-[40px] rounded-xl bg-[#00B894] text-[11px] font-semibold text-slate-950"
              >
                Pay Success
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
