import React, { useState } from "react";
import { Bell, BookOpen, ChevronRight, ClipboardCheck, FileText, Search, ShoppingBag } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";

interface HomeViewProps {
  onOpenCourse: (courseId: string) => void;
  onNavigateTab: (tab: "home" | "courses" | "tests" | "store" | "profile") => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onOpenCourse, onNavigateTab }) => {
  const { user, language } = useAuth();
  const { exams, courses, pdfs, tests, products, announcements } = useAppData();

  const [search, setSearch] = useState("");
  const [selectedExamId, setSelectedExamId] = useState<string>("all");

  const publishedExams = exams.filter((e) => e.status === "published");
  const publishedAnnouncements = announcements.filter((a) => a.status === "published");

  const filteredCourses = courses.filter((c) => {
    if (c.status !== "published") return false;
    if (selectedExamId !== "all" && c.examId !== selectedExamId) return false;
    if (search.trim() && !c.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const latestPdfs = pdfs.filter((p) => p.status === "published").slice(0, 3);
  const upcomingTests = tests.filter((t) => t.status === "published").slice(0, 2);
  const recommendedProducts = products.filter((p) => p.status === "published").slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0B1324] to-[#111E38] p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
          {language === "hi" ? "स्वागत है" : "Welcome back"}
        </p>
        <h1 className="mt-1 text-xl font-bold text-white">
          {user ? user.name : language === "hi" ? "अतिथि छात्र (Guest)" : "Guest Learner"}
        </h1>
        <p className="mt-1 text-xs text-slate-300">
          {language === "hi"
            ? "BPSC TRE 4 और स्कूल कंप्यूटर साइंस परीक्षा की व्यवस्थित तैयारी।"
            : "Structured preparation for BPSC TRE 4 & School Computer Science exams."}
        </p>

        {/* Search Bar */}
        <div className="relative mt-4">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === "hi" ? "कोर्स या विषय खोजें..." : "Search courses or topics..."}
            className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-[#060D1A] pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </section>

      {/* Announcements */}
      {publishedAnnouncements.length > 0 && (
        <section className="rounded-2xl border border-[#D4AF37]/30 bg-[#0B1324] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
            <Bell className="h-4 w-4" />
            <span>{language === "hi" ? "महत्वपूर्ण सूचनाएं" : "Announcements"}</span>
          </div>
          <div className="space-y-2">
            {publishedAnnouncements.slice(0, 2).map((a) => (
              <div key={a.id} className="rounded-xl bg-[#060D1A] p-3 text-xs">
                <div className="font-semibold text-white">{a.title}</div>
                <div className="mt-0.5 text-slate-400">{a.message}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Exam Category Selector */}
      <section>
        <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          {language === "hi" ? "परीक्षा श्रेणी चुनें" : "Exam Category"}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedExamId("all")}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold border ${
              selectedExamId === "all"
                ? "border-[#2563EB] bg-[#2563EB] text-white"
                : "border-slate-800 bg-[#0B1324] text-slate-300"
            }`}
          >
            All Exams
          </button>
          {publishedExams.map((ex) => (
            <button
              key={ex.id}
              onClick={() => setSelectedExamId(ex.id)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold border ${
                selectedExamId === ex.id
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-slate-800 bg-[#0B1324] text-slate-300"
              }`}
            >
              {ex.name}
            </button>
          ))}
        </div>
      </section>

      {/* Featured Courses */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <BookOpen className="h-4 w-4 text-[#2563EB]" />
            {language === "hi" ? "प्रमुख कोर्सेस" : "Featured Courses"}
          </h2>
          <button onClick={() => onNavigateTab("courses")} className="text-xs font-semibold text-blue-400">
            View All
          </button>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-5 text-center text-xs text-slate-400">
            No matching courses found.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCourses.map((c) => (
              <button
                key={c.id}
                onClick={() => onOpenCourse(c.id)}
                className="flex w-full flex-col gap-2 rounded-2xl border border-slate-800 bg-[#0B1324] p-4 text-left hover:border-[#2563EB]"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      c.isFree
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-[#D4AF37]/15 text-[#D4AF37]"
                    }`}
                  >
                    {c.isFree ? "FREE" : `₹${c.price}`}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </div>
                <div className="text-sm font-bold text-white">{c.title}</div>
                <div className="line-clamp-2 text-xs text-slate-400">{c.description}</div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Latest PDFs */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <FileText className="h-4 w-4 text-[#D4AF37]" />
            {language === "hi" ? "नवीनतम PDF नोट्स" : "Latest PDFs"}
          </h2>
          <button onClick={() => onNavigateTab("courses")} className="text-xs font-semibold text-blue-400">
            PDF Library
          </button>
        </div>
        <div className="space-y-2.5">
          {latestPdfs.map((pdf) => (
            <div
              key={pdf.id}
              onClick={() => onNavigateTab("courses")}
              className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 hover:border-slate-700"
            >
              <div className="min-w-0 pr-3">
                <div className="truncate text-xs font-semibold text-white">{pdf.title}</div>
                <div className="mt-0.5 truncate text-[11px] text-slate-400">{pdf.description}</div>
              </div>
              <span
                className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold ${
                  pdf.isFree ? "bg-emerald-500/15 text-emerald-400" : "bg-[#D4AF37]/15 text-[#D4AF37]"
                }`}
              >
                {pdf.isFree ? "Free" : `₹${pdf.price}`}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Upcoming Tests */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <ClipboardCheck className="h-4 w-4 text-[#2563EB]" />
            {language === "hi" ? "आगामी मॉक टेस्ट" : "Upcoming Mock Tests"}
          </h2>
          <button onClick={() => onNavigateTab("tests")} className="text-xs font-semibold text-blue-400">
            All Tests
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          {upcomingTests.map((t) => (
            <button
              key={t.id}
              onClick={() => onNavigateTab("tests")}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-left hover:border-[#2563EB]"
            >
              <div className="min-w-0 pr-3">
                <div className="truncate text-xs font-semibold text-white">{t.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {t.durationMinutes} mins • {t.totalMarks} Marks
                </div>
              </div>
              <span className="shrink-0 rounded-lg bg-[#2563EB]/20 px-2.5 py-1 text-[11px] font-semibold text-blue-400">
                {t.isFree ? "Free" : `₹${t.price}`}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Recommended Store Products */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <ShoppingBag className="h-4 w-4 text-[#D4AF37]" />
            {language === "hi" ? "स्टडी स्टोर" : "Recommended Products"}
          </h2>
          <button onClick={() => onNavigateTab("store")} className="text-xs font-semibold text-blue-400">
            Visit Store
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {recommendedProducts.map((p) => (
            <button
              key={p.id}
              onClick={() => onNavigateTab("store")}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-left hover:border-[#D4AF37]/50"
            >
              <div>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                  {p.category}
                </span>
                <div className="mt-2 line-clamp-2 text-xs font-semibold text-white">{p.title}</div>
              </div>
              <div className="mt-3 text-sm font-bold text-[#D4AF37]">₹{p.sellingPrice}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
