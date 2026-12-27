import React, { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  Lock,
  PlayCircle,
  Search,
} from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";
import { httpsCallable } from "firebase/functions";
import { canAccessCourse, canAccessLesson, canDownloadPdf } from "../../lib/authGuard";
import { functions, isFirebaseConfigured } from "../../lib/firebase";

interface CoursesViewProps {
  selectedCourseId: string | null;
  onSelectCourse: (id: string | null) => void;
  onRequireLogin: () => void;
  onGoToStore: () => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  selectedCourseId,
  onSelectCourse,
  onRequireLogin,
  onGoToStore,
}) => {
  const { user } = useAuth();
  const {
    exams,
    courses,
    subjects,
    chapters,
    lessons,
    pdfs,
    entitlements,
    loadingData,
    dataError,
    refreshData,
    markLessonComplete,
  } = useAppData();

  const [sectionTab, setSectionTab] = useState<"courses" | "pdfs">("courses");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [pdfSearch, setPdfSearch] = useState("");
  const [pdfFilterExam, setPdfFilterExam] = useState("all");
  const [pdfFilterSubject, setPdfFilterSubject] = useState("all");
  const [pdfFilterChapter, setPdfFilterChapter] = useState("all");
  const [pdfFilterType, setPdfFilterType] = useState<"all" | "free" | "paid" | "mine">("all");
  const [previewPdfTitle, setPreviewPdfTitle] = useState<string | null>(null);
  const [pdfAccessError, setPdfAccessError] = useState<string | null>(null);

  const publishedCourses = courses.filter((c) => c.status === "published");
  const publishedSubjects = subjects.filter((s) => s.status === "published");
  const publishedChapters = chapters.filter((ch) => ch.status === "published");
  const publishedPdfs = pdfs.filter((p) => p.status === "published");

  // Course Detail -> Subject -> Chapter -> Lesson view
  if (selectedCourseId) {
    const course = publishedCourses.find((c) => c.id === selectedCourseId);
    if (!course) {
      return (
        <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-6 text-center text-sm text-slate-400">
          Course not found.
        </div>
      );
    }

    const courseSubjects = publishedSubjects
      .filter((s) => s.courseId === course.id)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const activeSubject =
      courseSubjects.find((s) => s.id === selectedSubjectId) || courseSubjects[0] || null;

    const subjectChapters = activeSubject
      ? chapters
          .filter((ch) => ch.status === "published" && ch.subjectId === activeSubject.id)
          .sort((a, b) => a.displayOrder - b.displayOrder)
      : [];

    const activeChapter =
      subjectChapters.find((ch) => ch.id === selectedChapterId) || subjectChapters[0] || null;

    const chapterLessons = activeChapter
      ? lessons
          .filter((l) => l.status === "published" && l.chapterId === activeChapter.id)
          .sort((a, b) => a.displayOrder - b.displayOrder)
      : [];

    const hasCourseAccess = canAccessCourse(user, course);
    const completedCount = chapterLessons.filter((l) =>
      user?.completedLessonIds.includes(l.id)
    ).length;

    return (
      <div className="space-y-4">
        <button
          onClick={() => {
            onSelectCourse(null);
            setSelectedSubjectId(null);
            setSelectedChapterId(null);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Courses
        </button>

        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                course.isFree ? "bg-emerald-500/15 text-emerald-400" : "bg-[#D4AF37]/15 text-[#D4AF37]"
              }`}
            >
              {course.isFree ? "FREE COURSE" : `PAID • ₹${course.price}`}
            </span>
            {!hasCourseAccess && (
              <button
                onClick={user ? onGoToStore : onRequireLogin}
                className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
              >
                {user ? "Unlock in Store" : "Login to Unlock"}
              </button>
            )}
          </div>
          <h1 className="mt-2 text-lg font-bold text-white">{course.title}</h1>
          <p className="mt-1 text-xs text-slate-400">{course.description}</p>
        </div>

        {/* Subject Pills */}
        {courseSubjects.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-400">Subjects</div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {courseSubjects.map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => {
                    setSelectedSubjectId(sub.id);
                    setSelectedChapterId(null);
                  }}
                  className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    activeSubject?.id === sub.id
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-slate-800 bg-[#0B1324] text-slate-300"
                  }`}
                >
                  {sub.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chapter Pills */}
        {subjectChapters.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-400">Chapters</div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {subjectChapters.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => setSelectedChapterId(ch.id)}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                    activeChapter?.id === ch.id
                      ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                      : "border-slate-800 bg-[#0B1324] text-slate-400"
                  }`}
                >
                  {ch.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Lessons List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-white">Video Lessons</span>
            <span>
              {completedCount}/{chapterLessons.length} Completed
            </span>
          </div>

          {chapterLessons.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-5 text-center text-xs text-slate-400">
              No lessons published in this chapter yet.
            </div>
          ) : (
            chapterLessons.map((lesson) => {
              const unlocked = canAccessLesson(user, lesson, course);
              const isDone = user?.completedLessonIds.includes(lesson.id);
              const attachedPdf = publishedPdfs.find((p) => p.id === lesson.attachedPdfId);

              return (
                <div
                  key={lesson.id}
                  className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {unlocked ? (
                        <PlayCircle className="h-5 w-5 shrink-0 text-[#2563EB]" />
                      ) : (
                        <Lock className="h-5 w-5 shrink-0 text-[#D4AF37]" />
                      )}
                      <div>
                        <div className="text-sm font-semibold text-white">{lesson.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {lesson.durationMinutes} mins • {lesson.isFree ? "Free Preview" : "Paid"}
                        </div>
                      </div>
                    </div>

                    {isDone && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#00B894]" />}
                  </div>

                  <p className="text-xs text-slate-400">{lesson.explanation}</p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {unlocked ? (
                      <>
                        <a
                          href={lesson.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white"
                        >
                          Watch Lesson
                        </a>
                        {user && !isDone && (
                          <button
                            onClick={() => markLessonComplete(lesson.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:border-[#00B894]"
                          >
                            Mark Complete
                          </button>
                        )}
                        {attachedPdf && (
                          <button
                            onClick={() => setPreviewPdfTitle(attachedPdf.title)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 px-3 text-xs font-semibold text-[#D4AF37]"
                          >
                            <FileText className="h-3.5 w-3.5" /> Attached Note
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        onClick={user ? onGoToStore : onRequireLogin}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 text-xs font-semibold text-[#D4AF37]"
                      >
                        {user ? "Purchase Course to Watch" : "Login to Access"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {previewPdfTitle && (
          <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-3 text-xs text-blue-200">
            Opened Note Preview: <strong>{previewPdfTitle}</strong>
            <button
              onClick={() => setPreviewPdfTitle(null)}
              className="ml-3 underline"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    );
  }

  // Top-level Courses + PDF Library switcher
  const hasPdfEntitlement = (pdfId: string) =>
    Boolean(
      entitlements.some((e) => e.status === "active" && (e.pdfId === pdfId || e.resourceId === pdfId)) ||
        user?.purchasedPdfIds.includes(pdfId)
    );

  const filteredPdfs = publishedPdfs
    .filter((p) => {
      if (pdfFilterExam !== "all" && p.examId !== pdfFilterExam) return false;
      if (pdfFilterSubject !== "all" && p.subjectId !== pdfFilterSubject) return false;
      if (pdfFilterChapter !== "all" && p.chapterId !== pdfFilterChapter) return false;
      if (pdfFilterType === "free" && !p.isFree) return false;
      if (pdfFilterType === "paid" && p.isFree) return false;
      if (pdfFilterType === "mine" && !hasPdfEntitlement(p.id)) return false;
      if (pdfSearch.trim() && !p.title.toLowerCase().includes(pdfSearch.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleOpenAuthorizedPdf = async (pdf: (typeof publishedPdfs)[number]) => {
    setPdfAccessError(null);
    if (isFirebaseConfigured && functions && !pdf.isFree) {
      try {
        const call = httpsCallable<{ pdfId: string }, { url: string }>(
          functions,
          "getAuthorizedPdfUrl"
        );
        const res = await call({ pdfId: pdf.id });
        window.open(res.data.url, "_blank", "noopener,noreferrer");
        return;
      } catch (err) {
        setPdfAccessError(err instanceof Error ? err.message : "Unauthorized PDF access.");
        return;
      }
    }
    if (pdf.storagePath.startsWith("http")) {
      window.open(pdf.storagePath, "_blank", "noopener,noreferrer");
    } else {
      setPreviewPdfTitle(pdf.title);
    }
  };

  return (
    <div className="space-y-4">
      {loadingData && (
        <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-3 text-center text-xs text-slate-400">
          Loading latest courses and PDFs...
        </div>
      )}
      {dataError && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
          <span>{dataError}</span>
          <button onClick={refreshData} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-[#0B1324] p-1">
        <button
          onClick={() => setSectionTab("courses")}
          className={`min-h-[40px] rounded-lg text-xs font-semibold ${
            sectionTab === "courses" ? "bg-[#2563EB] text-white" : "text-slate-400"
          }`}
        >
          Courses ({publishedCourses.length})
        </button>
        <button
          onClick={() => setSectionTab("pdfs")}
          className={`min-h-[40px] rounded-lg text-xs font-semibold ${
            sectionTab === "pdfs" ? "bg-[#2563EB] text-white" : "text-slate-400"
          }`}
        >
          PDF Library ({publishedPdfs.length})
        </button>
      </div>

      {sectionTab === "courses" ? (
        <div className="space-y-3">
          {publishedCourses.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-6 text-center text-xs text-slate-400">
              No published courses available yet.
            </div>
          ) : (
            publishedCourses.map((c) => {
              const examName = exams.find((e) => e.id === c.examId)?.name || "CS Exam";
              const subCount = publishedSubjects.filter((s) => s.courseId === c.id).length;
              return (
                <button
                  key={c.id}
                  onClick={() => onSelectCourse(c.id)}
                  className="flex w-full flex-col gap-2 rounded-2xl border border-slate-800 bg-[#0B1324] p-4 text-left hover:border-[#2563EB]"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      {examName}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        c.isFree ? "bg-emerald-500/15 text-emerald-400" : "bg-[#D4AF37]/15 text-[#D4AF37]"
                      }`}
                    >
                      {c.isFree ? "FREE" : `₹${c.price}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <span className="text-sm font-bold text-white">{c.title}</span>
                  </div>
                  <p className="text-xs text-slate-400">{c.description}</p>
                  <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-xs text-slate-400">
                    <span>{subCount} Subjects</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-400">
                      Continue Learning <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={pdfSearch}
              onChange={(e) => setPdfSearch(e.target.value)}
              placeholder="Search PDFs by title..."
              className="min-h-[42px] w-full rounded-xl border border-slate-800 bg-[#0B1324] pl-9 pr-3 text-sm text-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={pdfFilterExam}
              onChange={(e) => setPdfFilterExam(e.target.value)}
              className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200"
            >
              <option value="all">All Exams</option>
              {exams.filter((e) => e.status === "published").map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </select>
            <select
              value={pdfFilterSubject}
              onChange={(e) => setPdfFilterSubject(e.target.value)}
              className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200"
            >
              <option value="all">All Subjects</option>
              {publishedSubjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              value={pdfFilterChapter}
              onChange={(e) => setPdfFilterChapter(e.target.value)}
              className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200"
            >
              <option value="all">All Chapters</option>
              {publishedChapters.map((ch) => (
                <option key={ch.id} value={ch.id}>{ch.name}</option>
              ))}
            </select>
            <select
              value={pdfFilterType}
              onChange={(e) => setPdfFilterType(e.target.value as "all" | "free" | "paid" | "mine")}
              className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200"
            >
              <option value="all">All (Free & Paid)</option>
              <option value="free">Free PDFs</option>
              <option value="paid">Paid PDFs</option>
              <option value="mine">My PDFs</option>
            </select>
          </div>

          {pdfAccessError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
              {pdfAccessError}
            </div>
          )}

          {filteredPdfs.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-6 text-center text-xs text-slate-400">
              No PDFs match your selected filters.
            </div>
          ) : (
            filteredPdfs.map((pdf) => {
              const owned = hasPdfEntitlement(pdf.id);
              const authorized = pdf.isFree || owned || canDownloadPdf(user, pdf);
              const examName = exams.find((e) => e.id === pdf.examId)?.name || "Exam";
              const subName = publishedSubjects.find((s) => s.id === pdf.subjectId)?.name || "General";
              const chName = publishedChapters.find((c) => c.id === pdf.chapterId)?.name;

              return (
                <div
                  key={pdf.id}
                  className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      {examName} • {subName}{chName ? ` • ${chName}` : ""}
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        pdf.isFree
                          ? "bg-emerald-500/15 text-emerald-400"
                          : owned
                          ? "bg-blue-500/15 text-blue-400"
                          : "bg-[#D4AF37]/15 text-[#D4AF37]"
                      }`}
                    >
                      {pdf.isFree ? "Free" : owned ? "Purchased" : `₹${pdf.price}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {pdf.thumbnailUrl ? (
                      <img
                        src={pdf.thumbnailUrl}
                        alt={pdf.title}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover border border-slate-700"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#060D1A] border border-slate-800 text-[#D4AF37]">
                        <FileText className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">{pdf.title}</div>
                      <p className="text-xs text-slate-400 line-clamp-2">{pdf.description}</p>
                    </div>
                  </div>

                  {authorized ? (
                    <button
                      onClick={() => handleOpenAuthorizedPdf(pdf)}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
                    >
                      <Download className="h-4 w-4" /> Open / Download PDF
                    </button>
                  ) : (
                    <button
                      onClick={user ? onGoToStore : onRequireLogin}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-xs font-semibold text-[#D4AF37]"
                    >
                      <Lock className="h-4 w-4" /> {user ? `Buy Now (₹${pdf.price})` : "Login to Buy PDF"}
                    </button>
                  )}
                </div>
              );
            })
          )}

          {previewPdfTitle && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              Authorized Access Granted (Demo Mode): <strong>{previewPdfTitle}</strong>
              <button onClick={() => setPreviewPdfTitle(null)} className="ml-2 underline">
                Close
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
