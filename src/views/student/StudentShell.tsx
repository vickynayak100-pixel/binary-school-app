import React, { useState } from "react";
import { BookOpen, ClipboardCheck, Home, ShoppingBag, User } from "lucide-react";
import { BrandLogo } from "../../components/BrandLogo";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";
import { CoursesView } from "./CoursesView";
import { HomeView } from "./HomeView";
import { ProfileView } from "./ProfileView";
import { StoreView } from "./StoreView";
import { TestsView } from "./TestsView";

type StudentTab = "home" | "courses" | "tests" | "store" | "profile";

interface StudentShellProps {
  onRequireLogin: () => void;
}

export const StudentShell: React.FC<StudentShellProps> = ({ onRequireLogin }) => {
  const { isDemoMode, isGuest, language, setLanguage } = useAuth();
  const { cart } = useAppData();

  const [activeTab, setActiveTab] = useState<StudentTab>("home");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const handleOpenCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setActiveTab("courses");
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col border-x border-slate-800/80 bg-[#060D1A] text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800 bg-[#0B1324]/95 px-4 backdrop-blur">
        <BrandLogo />
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLanguage(language === "en" ? "hi" : "en")}
            className="rounded-lg border border-slate-700 bg-[#060D1A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200"
          >
            {language === "en" ? "HI" : "EN"}
          </button>
          {isGuest && (
            <button
              onClick={onRequireLogin}
              className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
            >
              Login
            </button>
          )}
        </div>
      </header>

      {isDemoMode && (
        <div className="border-b border-[#D4AF37]/30 bg-[#D4AF37]/10 px-4 py-1.5 text-[11px] font-medium text-amber-200">
          Demo Preview Mode • Local browser storage active
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-4 pb-24 pt-4">
        {activeTab === "home" && (
          <HomeView
            onOpenCourse={handleOpenCourse}
            onNavigateTab={(t) => {
              setSelectedCourseId(null);
              setActiveTab(t);
            }}
          />
        )}
        {activeTab === "courses" && (
          <CoursesView
            selectedCourseId={selectedCourseId}
            onSelectCourse={setSelectedCourseId}
            onRequireLogin={onRequireLogin}
            onGoToStore={() => setActiveTab("store")}
          />
        )}
        {activeTab === "tests" && (
          <TestsView
            onRequireLogin={onRequireLogin}
            onGoToStore={() => setActiveTab("store")}
          />
        )}
        {activeTab === "store" && <StoreView onRequireLogin={onRequireLogin} />}
        {activeTab === "profile" && <ProfileView onRequireLogin={onRequireLogin} />}
      </main>

      {/* Bottom Navigation: Home | Courses | Tests | Store | Profile */}
      <nav
        aria-label="Student Navigation"
        className="fixed bottom-0 left-1/2 z-30 grid h-16 w-full max-w-md -translate-x-1/2 grid-cols-5 border-t border-slate-800 bg-[#0B1324]"
      >
        {(
          [
            { id: "home", label: "Home", icon: Home },
            { id: "courses", label: "Courses", icon: BookOpen },
            { id: "tests", label: "Tests", icon: ClipboardCheck },
            { id: "store", label: "Store", icon: ShoppingBag, badge: cartCount },
            { id: "profile", label: "Profile", icon: User },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                if (item.id !== "courses") setSelectedCourseId(null);
                setActiveTab(item.id);
                window.scrollTo(0, 0);
              }}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                isActive ? "text-[#2563EB]" : "text-slate-400"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {"badge" in item && item.badge && item.badge > 0 ? (
                <span className="absolute right-3 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[9px] font-bold text-slate-950">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
