import React, { useState } from "react";
import { CheckCircle2, Minus, Plus, ShieldCheck, ShoppingBag, ShoppingCart, Trash2 } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";
import { calculateCartSummary, validateShippingAddress } from "../../lib/checkout";
import type { Order, ShippingAddress } from "../../types";

interface StoreViewProps {
  onRequireLogin: () => void;
}

export const StoreView: React.FC<StoreViewProps> = ({ onRequireLogin }) => {
  const { user } = useAuth();
  const { products, cart, orders, addToCart, updateCartQty, removeFromCart, placeDemoOrder, settings } =
    useAppData();

  const [subTab, setSubTab] = useState<"catalog" | "cart" | "orders">("catalog");
  const [address, setAddress] = useState<ShippingAddress>({
    recipientName: user?.name || "",
    mobile: "",
    addressLine: "",
    pinCode: "",
  });
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [razorpayModalOpen, setRazorpayModalOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const publishedProducts = products.filter((p) => p.status === "published");
  const summary = calculateCartSummary(cart, publishedProducts);
  const myOrders = user ? orders.filter((o) => o.userId === user.uid) : [];

  const handleProceedToPay = () => {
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
    setRazorpayModalOpen(true);
  };

  const handleSimulateRazorpaySuccess = () => {
    if (!user) return;
    const { order } = placeDemoOrder(
      user,
      summary.hasPhysicalItems ? address : undefined
    );
    setRazorpayModalOpen(false);
    setConfirmedOrder(order);
    setSubTab("orders");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-[#0B1324] p-1">
        <button
          onClick={() => setSubTab("catalog")}
          className={`min-h-[38px] rounded-lg text-xs font-semibold ${
            subTab === "catalog" ? "bg-[#2563EB] text-white" : "text-slate-400"
          }`}
        >
          Store
        </button>
        <button
          onClick={() => setSubTab("cart")}
          className={`min-h-[38px] rounded-lg text-xs font-semibold ${
            subTab === "cart" ? "bg-[#2563EB] text-white" : "text-slate-400"
          }`}
        >
          Cart ({cart.reduce((s, i) => s + i.quantity, 0)})
        </button>
        <button
          onClick={() => setSubTab("orders")}
          className={`min-h-[38px] rounded-lg text-xs font-semibold ${
            subTab === "orders" ? "bg-[#2563EB] text-white" : "text-slate-400"
          }`}
        >
          Orders ({myOrders.length})
        </button>
      </div>

      {confirmedOrder && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <div className="flex items-center gap-2 font-bold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> Order Confirmed: {confirmedOrder.id}
          </div>
          <p className="mt-1">
            Paid ₹{confirmedOrder.totalAmount} (Razorpay {settings.razorpayMode} mode). Digital items are now unlocked in your profile.
          </p>
        </div>
      )}

      {subTab === "catalog" && (
        <div className="space-y-3">
          {publishedProducts.map((p) => {
            const outOfStock = p.productType === "physical" && p.stockQuantity <= 0;
            const alreadyOwned = Boolean(
              user &&
              p.linkedResourceId &&
              (user.purchasedCourseIds.includes(p.linkedResourceId) ||
                user.purchasedPdfIds.includes(p.linkedResourceId) ||
                user.purchasedTestIds.includes(p.linkedResourceId))
            );
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    {p.category} • {p.productType === "digital" ? "Instant Access" : "Physical Delivery"}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      alreadyOwned ? "text-blue-400" : outOfStock ? "text-red-400" : "text-emerald-400"
                    }`}
                  >
                    {alreadyOwned ? "Owned" : outOfStock ? "Out of Stock" : "In Stock"}
                  </span>
                </div>

                <div className="text-sm font-bold text-white">{p.title}</div>
                <p className="text-xs text-slate-400">{p.description}</p>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-bold text-[#D4AF37]">₹{p.sellingPrice}</span>
                    {p.originalPrice && (
                      <span className="text-xs text-slate-500 line-through">₹{p.originalPrice}</span>
                    )}
                  </div>

                  {alreadyOwned ? (
                    <span className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400">
                      Already Purchased
                    </span>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        disabled={outOfStock}
                        onClick={() => addToCart(p.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:border-[#2563EB] disabled:opacity-40"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> Add
                      </button>
                      <button
                        disabled={outOfStock}
                        onClick={() => {
                          addToCart(p.id);
                          setSubTab("cart");
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        Buy Now
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === "cart" && (
        <div className="space-y-4">
          {summary.resolvedItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-8 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 text-slate-500" />
              <div className="mt-2 text-sm font-semibold text-white">Your cart is empty</div>
              <button
                onClick={() => setSubTab("catalog")}
                className="mt-3 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
              >
                Browse Store
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {summary.resolvedItems.map(({ product, quantity, lineTotal }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="truncate text-xs font-semibold text-white">{product.title}</div>
                      <div className="mt-0.5 text-xs font-bold text-[#D4AF37]">₹{lineTotal}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateCartQty(product.id, quantity - 1)}
                        aria-label="Decrease quantity"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 text-slate-300"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-bold text-white">{quantity}</span>
                      <button
                        onClick={() => updateCartQty(product.id, quantity + 1)}
                        aria-label="Increase quantity"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 text-slate-300"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => removeFromCart(product.id)}
                        className="ml-1 text-red-400"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {summary.hasPhysicalItems && (
                <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
                  <div className="text-xs font-bold text-white">Delivery Address (Physical Items)</div>
                  <input
                    type="text"
                    placeholder="Recipient Full Name"
                    value={address.recipientName}
                    onChange={(e) => setAddress({ ...address, recipientName: e.target.value })}
                    className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white"
                  />
                  <input
                    type="tel"
                    placeholder="10-digit Mobile Number"
                    value={address.mobile}
                    onChange={(e) => setAddress({ ...address, mobile: e.target.value })}
                    className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="House / Street / City / State"
                    value={address.addressLine}
                    onChange={(e) => setAddress({ ...address, addressLine: e.target.value })}
                    className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="6-digit PIN Code"
                    value={address.pinCode}
                    onChange={(e) => setAddress({ ...address, pinCode: e.target.value })}
                    className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white"
                  />
                </div>
              )}

              <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>₹{summary.subtotal}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Delivery Charge</span>
                  <span>₹{summary.deliveryCharge}</span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-white">
                  <span>Total (INR)</span>
                  <span className="text-[#D4AF37]">₹{summary.totalAmount}</span>
                </div>

                {checkoutError && (
                  <div className="rounded-lg bg-red-500/15 p-2.5 text-red-300">{checkoutError}</div>
                )}

                <button
                  onClick={handleProceedToPay}
                  className="mt-2 min-h-[44px] w-full rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
                >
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
              Please login to view your order history.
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
                  {o.items.map((i) => `${i.title} (x${i.quantity})`).join(", ")}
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

      {/* Modular Razorpay Test Mode Modal */}
      {razorpayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0B1324] p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
              Razorpay Checkout (Test Mode)
            </div>
            <p className="text-xs text-slate-400">
              In production, this invokes your Firebase Cloud Function to create a server-side order and verify the Razorpay signature webhook before granting access.
            </p>
            <div className="rounded-xl bg-[#060D1A] p-3 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Payable Amount</span>
                <span className="font-bold text-[#D4AF37]">₹{summary.totalAmount} INR</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setRazorpayModalOpen(false)}
                className="min-h-[42px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSimulateRazorpaySuccess}
                className="min-h-[42px] flex-1 rounded-xl bg-[#00B894] text-xs font-semibold text-slate-950"
              >
                Simulate Test Pay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
