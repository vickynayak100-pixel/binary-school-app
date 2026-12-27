import React, { useState } from "react";
import { useAppData } from "../../context/AppDataContext";
import type { OrderStatus } from "../../types";

export const AdminStudents: React.FC = () => {
  const { students } = useAppData();
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-white">Students ({students.length})</h1>
      <div className="space-y-2.5">
        {students.map((s) => (
          <div key={s.uid} className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs">
            <div className="font-bold text-white">{s.name}</div>
            <div className="text-slate-400">{s.email}</div>
            <div className="mt-1 text-[11px] text-[#D4AF37]">
              Courses: {s.purchasedCourseIds.length} • PDFs: {s.purchasedPdfIds.length} • Lessons Done: {s.completedLessonIds.length}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminOrders: React.FC = () => {
  const { orders, updateOrderStatus } = useAppData();
  const statuses: OrderStatus[] = ["Pending", "Paid", "Processing", "Shipped", "Delivered", "Cancelled", "Refunded"];

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-white">Orders ({orders.length})</h1>
      <div className="space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="rounded-xl border border-slate-800 bg-[#0B1324] p-4 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">{o.id} • ₹{o.totalAmount}</span>
              <select
                value={o.status}
                onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                className="rounded-lg border border-slate-700 bg-[#060D1A] px-2 py-1 text-xs text-white"
              >
                {statuses.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div className="text-slate-400">{o.userEmail}</div>
            <div className="text-slate-300">{o.items.map((i) => `${i.title} (x${i.quantity})`).join(", ")}</div>
            {o.shippingAddress && (
              <div className="rounded-lg bg-[#060D1A] p-2 text-[11px] text-slate-400">
                Ship to: {o.shippingAddress.recipientName}, {o.shippingAddress.addressLine} ({o.shippingAddress.pinCode})
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminPayments: React.FC = () => {
  const { payments } = useAppData();
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-white">Payments Log ({payments.length})</h1>
      <div className="space-y-2.5">
        {payments.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs">
            <div>
              <div className="font-bold text-white">{p.orderId} • ₹{p.amount} {p.currency}</div>
              <div className="text-slate-400">{p.razorpayPaymentId || "Pending"} ({p.mode} mode)</div>
            </div>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-400">
              {p.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminSettings: React.FC = () => {
  const { settings, updateSettings, resetDemoData } = useAppData();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-white">Platform Settings</h1>
      <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3 text-xs">
        <div>
          <label className="mb-1 block text-slate-300">Razorpay Mode</label>
          <select
            value={form.razorpayMode}
            onChange={(e) => setForm({ ...form, razorpayMode: e.target.value as "test" | "live" })}
            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white"
          >
            <option value="test">Test Mode (Recommended during setup)</option>
            <option value="live">Live Mode (Requires verified merchant account)</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-slate-300">Razorpay Public Key ID (Never put Secret Key here)</label>
          <input
            type="text"
            value={form.razorpayKeyId}
            onChange={(e) => setForm({ ...form, razorpayKeyId: e.target.value })}
            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-slate-300">Support Email</label>
          <input
            type="email"
            value={form.supportEmail}
            onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white"
          />
        </div>
        <button
          onClick={() => {
            updateSettings(form);
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
          className="min-h-[42px] w-full rounded-xl bg-[#2563EB] font-semibold text-white"
        >
          {saved ? "Settings Saved" : "Save Settings"}
        </button>

        <button
          onClick={resetDemoData}
          className="min-h-[40px] w-full rounded-xl border border-red-500/30 bg-red-500/10 font-semibold text-red-300"
        >
          Reset Demo Data to Defaults
        </button>
      </div>
    </div>
  );
};
