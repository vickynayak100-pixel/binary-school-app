import React from "react";
import { BookOpen, ClipboardCheck, CreditCard, FileText, IndianRupee, Package, ShoppingBag, Users } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";

export const AdminDashboard: React.FC = () => {
  const { students, courses, pdfs, tests, products, orders } = useAppData();

  const publishedCourses = courses.filter((c) => c.status === "published").length;
  const pendingOrders = orders.filter((o) => o.status === "Pending").length;
  const revenue = orders
    .filter((o) => o.status !== "Cancelled" && o.status !== "Refunded")
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const stats = [
    { label: "Total Students", value: students.length, icon: Users, color: "text-blue-400" },
    { label: "Published Courses", value: publishedCourses, icon: BookOpen, color: "text-emerald-400" },
    { label: "Total PDFs", value: pdfs.length, icon: FileText, color: "text-[#D4AF37]" },
    { label: "Mock Tests", value: tests.length, icon: ClipboardCheck, color: "text-blue-400" },
    { label: "Store Products", value: products.length, icon: ShoppingBag, color: "text-[#D4AF37]" },
    { label: "Total Orders", value: orders.length, icon: Package, color: "text-emerald-400" },
    { label: "Revenue (INR)", value: `₹${revenue}`, icon: IndianRupee, color: "text-[#D4AF37]" },
    { label: "Pending Orders", value: pendingOrders, icon: CreditCard, color: "text-amber-400" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-bold text-white">Admin Overview</h1>
        <p className="text-xs text-slate-400">
          Real-time summary of students, content catalog, and store operations.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4">
              <Icon className={`h-4 w-4 ${s.color}`} />
              <div className="mt-2 text-xl font-bold text-white">{s.value}</div>
              <div className="text-[11px] text-slate-400">{s.label}</div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4">
        <h2 className="mb-3 text-sm font-bold text-white">Recent Registrations</h2>
        <div className="space-y-2">
          {students.slice(0, 5).map((stu) => (
            <div
              key={stu.uid}
              className="flex items-center justify-between rounded-xl bg-[#060D1A] px-3.5 py-2.5 text-xs"
            >
              <div>
                <div className="font-semibold text-white">{stu.name}</div>
                <div className="text-slate-400">{stu.email}</div>
              </div>
              <span className="text-[11px] text-slate-500">
                {new Date(stu.createdAt).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
