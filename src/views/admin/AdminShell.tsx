import React, { useState } from "react";
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  CreditCard,
  FileText,
  FolderTree,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Users,
  Video,
  X,
} from "lucide-react";
import { BrandLogo } from "../../components/BrandLogo";
import { useAuth } from "../../context/AuthContext";
import { AdminDashboard } from "./AdminDashboard";
import { AdminEntityManager } from "./AdminEntityManager";
import { AdminMockTests } from "./AdminMockTests";
import { AdminOrders, AdminPayments, AdminSettings, AdminStudents } from "./AdminOperations";
import { AdminQuestionBank } from "./AdminQuestionBank";

type AdminSection =
  | "dashboard"
  | "students"
  | "exams"
  | "courses"
  | "subjects"
  | "chapters"
  | "lessons"
  | "pdfs"
  | "tests"
  | "questions"
  | "products"
  | "orders"
  | "payments"
  | "announcements"
  | "settings";

const ADMIN_NAV: { id: AdminSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "students", label: "Students", icon: Users },
  { id: "exams", label: "Exams", icon: GraduationCap },
  { id: "courses", label: "Courses", icon: BookOpen },
  { id: "subjects", label: "Subjects", icon: Layers },
  { id: "chapters", label: "Chapters", icon: FolderTree },
  { id: "lessons", label: "Lessons", icon: Video },
  { id: "pdfs", label: "PDF Library", icon: FileText },
  { id: "tests", label: "Mock Tests", icon: ClipboardCheck },
  { id: "questions", label: "Question Bank", icon: HelpCircle },
  { id: "products", label: "Store", icon: ShoppingBag },
  { id: "orders", label: "Orders", icon: Package },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "announcements", label: "Announcements", icon: Bell },
  { id: "settings", label: "Settings", icon: Settings },
];

export const AdminShell: React.FC = () => {
  const { user, logout, isDemoMode } = useAuth();
  const [section, setSection] = useState<AdminSection>("dashboard");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const renderSection = () => {
    switch (section) {
      case "dashboard": return <AdminDashboard />;
      case "students": return <AdminStudents />;
      case "exams": return <AdminEntityManager entity="exams" />;
      case "courses": return <AdminEntityManager entity="courses" />;
      case "subjects": return <AdminEntityManager entity="subjects" />;
      case "chapters": return <AdminEntityManager entity="chapters" />;
      case "lessons": return <AdminEntityManager entity="lessons" />;
      case "pdfs": return <AdminEntityManager entity="pdfs" />;
      case "tests": return <AdminMockTests />;
      case "questions": return <AdminQuestionBank />;
      case "products": return <AdminEntityManager entity="products" />;
      case "orders": return <AdminOrders />;
      case "payments": return <AdminPayments />;
      case "announcements": return <AdminEntityManager entity="announcements" />;
      case "settings": return <AdminSettings />;
    }
  };

  const navList = (
    <div className="flex flex-col gap-1 p-3">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active = section === item.id;
        return (
          <button
            key={item.id}
            onClick={() => {
              setSection(item.id);
              setDrawerOpen(false);
            }}
            className={`flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 text-xs font-semibold ${
              active
                ? "bg-[#2563EB] text-white"
                : "text-slate-300 hover:bg-slate-800/60"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </button>
        );
      })}
      <button
        onClick={logout}
        className="mt-3 flex min-h-[40px] items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 text-xs font-semibold text-red-300"
      >
        <LogOut className="h-4 w-4" /> Logout
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#060D1A] text-slate-100 md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-800 bg-[#0B1324] md:block">
        <div className="flex h-16 items-center border-b border-slate-800 px-4">
          <BrandLogo />
        </div>
        {navList}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setDrawerOpen(false)} />
          <div className="relative z-10 h-full w-64 overflow-y-auto border-r border-slate-800 bg-[#0B1324]">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <BrandLogo />
              <button onClick={() => setDrawerOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            {navList}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800 bg-[#0B1324] px-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg border border-slate-700 p-2 text-slate-200 md:hidden"
              aria-label="Open Admin Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="text-sm font-bold text-white">Admin Control Panel</div>
              <div className="text-[11px] text-[#D4AF37]">
                {user?.email} {isDemoMode ? "(Demo Admin)" : ""}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 p-4 pb-12">{renderSection()}</main>
      </div>
    </div>
  );
};
