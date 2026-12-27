import React, { useState } from "react";
import { Archive, BarChart3, CheckCircle2, ClipboardCheck, Download, Edit2, Plus, Search, Trash2 } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import type { MockTest, MockTestType, PublishStatus, TestDifficulty } from "../../types";

const TEST_TYPES: MockTestType[] = [
  "Chapterwise Test",
  "Subjectwise Test",
  "Full-Length Mock Test",
  "Previous Year Practice",
  "Daily Practice Test",
  "Custom Test",
];

const DIFFICULTIES: TestDifficulty[] = ["Easy", "Moderate", "Difficult", "Mixed"];

export const AdminMockTests: React.FC = () => {
  const { exams, subjects, chapters, tests, questions, attempts, upsertItem, deleteItem } = useAppData();

  const [tab, setTab] = useState<"list" | "form" | "reports">("list");
  const [search, setSearch] = useState("");
  const [filterExam, setFilterExam] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: "delete" | "archive"; id: string; title: string } | null>(null);
  const [reportFilterTest, setReportFilterTest] = useState("all");
  const [reportSearch, setReportSearch] = useState("");

  const [form, setForm] = useState<MockTest | null>(null);

  const publishedTestsCount = tests.filter((t) => t.status === "published").length;
  const draftTestsCount = tests.filter((t) => t.status === "draft").length;
  const freeTestsCount = tests.filter((t) => t.isFree).length;
  const paidTestsCount = tests.filter((t) => !t.isFree).length;
  const completedAttempts = attempts.filter((a) => a.status !== "IN_PROGRESS");

  const startCreate = () => {
    setFormError(null);
    setForm({
      id: `test-${Date.now()}`,
      title: "",
      subtitle: "",
      description: "",
      examId: exams[0]?.id || "",
      subjectId: "",
      chapterId: "",
      testType: "Full-Length Mock Test",
      difficulty: "Moderate",
      questionCount: 10,
      durationMinutes: 30,
      totalMarks: 20,
      marksPerQuestion: 2,
      negativeMarking: 0.5,
      unattemptedMarks: 0,
      passingPercentage: 40,
      maxAttempts: 0,
      randomizeQuestions: false,
      randomizeOptions: false,
      showResultImmediately: true,
      showCorrectAnswers: true,
      showExplanations: true,
      enableQuestionReview: true,
      isFree: true,
      price: 0,
      originalPrice: 0,
      discountLabel: "",
      instructions: "Read every question carefully before answering.",
      status: "draft",
      currentVersionId: `v1-${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
    setTab("form");
  };

  const handleSave = (targetStatus: PublishStatus) => {
    if (!form) return;
    setFormError(null);

    if (!form.title.trim()) {
      setFormError("Test Title is required.");
      return;
    }
    if (!form.examId) {
      setFormError("Please select an Exam.");
      return;
    }
    if (form.durationMinutes <= 0 || form.marksPerQuestion <= 0 || form.negativeMarking < 0) {
      setFormError("Duration and Positive Marks must be > 0, and Negative Marks must be >= 0.");
      return;
    }
    if (!form.isFree && (form.price <= 0 || !Number.isFinite(form.price))) {
      setFormError("Paid tests must have a selling price greater than ₹0.");
      return;
    }

    const assignedQuestions = questions.filter(
      (q) => q.status === "published" && q.testId === form.id
    );
    if (targetStatus === "published" && assignedQuestions.length === 0) {
      setFormError(
        "Cannot publish a test with 0 published questions. Save as Draft first, add questions in Question Bank, then Publish."
      );
      return;
    }

    upsertItem("tests", {
      ...form,
      status: targetStatus,
      totalMarks: Number(((assignedQuestions.length || form.questionCount || 10) * form.marksPerQuestion).toFixed(2)),
      currentVersionId: form.currentVersionId || `v-${Date.now()}`,
    });
    setForm(null);
    setTab("list");
  };

  const filteredTests = tests.filter((t) => {
    if (filterExam !== "all" && t.examId !== filterExam) return false;
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (search.trim() && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const exportReportsCsv = () => {
    const rows = [
      "student_name,test_title,attempt_number,score,total_marks,percentage,accuracy,status,submitted_at",
      ...completedAttempts.map(
        (a) =>
          `"${(a.userName || a.userId).replace(/"/g, '""')}","${a.testTitle.replace(/"/g, '""')}",${a.attemptNumber || 1},${a.score},${a.totalMarks},${a.percentage ?? ""},${a.accuracy ?? ""},${a.status || "EVALUATED"},${a.submittedAt}`
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "binary_school_mock_test_reports.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-white">Mock Test Management</h1>
        <button
          onClick={startCreate}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Create New Test
        </button>
      </div>

      {/* Dashboard Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: "Total Tests", val: tests.length },
          { label: "Published", val: publishedTestsCount },
          { label: "Drafts", val: draftTestsCount },
          { label: "Free / Paid", val: `${freeTestsCount} / ${paidTestsCount}` },
          { label: "Total Questions", val: questions.length },
          { label: "Total Attempts", val: attempts.length },
          { label: "Completed", val: completedAttempts.length },
          { label: "Exams", val: exams.length },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-800 bg-[#0B1324] p-3">
            <div className="text-lg font-bold text-white">{c.val}</div>
            <div className="text-[11px] text-slate-400">{c.label}</div>
          </div>
        ))}
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-[#0B1324] p-1">
        <button
          onClick={() => setTab("list")}
          className={`min-h-[38px] rounded-lg text-xs font-semibold ${
            tab === "list" ? "bg-[#2563EB] text-white" : "text-slate-400"
          }`}
        >
          All Mock Tests ({tests.length})
        </button>
        <button
          onClick={() => setTab("reports")}
          className={`min-h-[38px] rounded-lg text-xs font-semibold ${
            tab === "reports" ? "bg-[#2563EB] text-white" : "text-slate-400"
          }`}
        >
          Attempt Reports ({attempts.length})
        </button>
      </div>

      {tab === "list" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search mock tests..."
                className="min-h-[40px] w-full rounded-xl border border-slate-800 bg-[#0B1324] pl-9 pr-3 text-xs text-white"
              />
            </div>
            <select
              value={filterExam}
              onChange={(e) => setFilterExam(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-800 bg-[#0B1324] px-3 text-xs text-slate-200"
            >
              <option value="all">All Exams</option>
              {exams.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-800 bg-[#0B1324] px-3 text-xs text-slate-200"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="unpublished">Archived / Unpublished</option>
            </select>
          </div>

          {filteredTests.map((t) => {
            const qCount = questions.filter((q) => q.testId === t.id && q.status === "published").length;
            return (
              <div key={t.id} className="rounded-xl border border-slate-800 bg-[#0B1324] p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{t.title}</div>
                    <div className="text-slate-400">
                      {t.testType || "Mock Test"} • {qCount} Questions • {t.durationMinutes}m • +{t.marksPerQuestion} / -{t.negativeMarking}
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      t.status === "published"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : t.status === "draft"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setForm(t);
                      setFormError(null);
                      setTab("form");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-500/15 px-2.5 py-1 text-[11px] font-semibold text-blue-400"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                  {t.status !== "published" ? (
                    <button
                      onClick={() => {
                        if (qCount === 0) {
                          setForm(t);
                          setFormError("Add at least 1 published question in Question Bank before publishing.");
                          setTab("form");
                          return;
                        }
                        upsertItem("tests", { ...t, status: "published" });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-400"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Publish
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmAction({ type: "archive", id: t.id, title: t.title })}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                    >
                      <Archive className="h-3 w-3" /> Unpublish / Archive
                    </button>
                  )}
                  <button
                    onClick={() => setConfirmAction({ type: "delete", id: t.id, title: t.title })}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-400"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "form" && form && (
        <div className="rounded-2xl border border-[#2563EB]/40 bg-[#0B1324] p-4 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#2563EB]" /> Configure Mock Test
            </h2>
            <button onClick={() => setTab("list")} className="text-slate-400 underline">Cancel</button>
          </div>

          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-red-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-slate-300">Test Title *</label>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white" />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Exam *</label>
              <select value={form.examId} onChange={(e) => setForm({ ...form, examId: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white">
                {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Subject (Optional)</label>
              <select value={form.subjectId || ""} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white">
                <option value="">All Subjects</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Chapter (Optional)</label>
              <select value={form.chapterId || ""} onChange={(e) => setForm({ ...form, chapterId: e.target.value })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white">
                <option value="">All Chapters</option>
                {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Test Type</label>
              <select value={form.testType || "Full-Length Mock Test"} onChange={(e) => setForm({ ...form, testType: e.target.value as MockTestType })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white">
                {TEST_TYPES.map((tt) => <option key={tt} value={tt}>{tt}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Difficulty</label>
              <select value={form.difficulty || "Moderate"} onChange={(e) => setForm({ ...form, difficulty: e.target.value as TestDifficulty })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white">
                {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Duration (Minutes)</label>
              <input type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white" />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Positive Marks / Question</label>
              <input type="number" step="0.25" value={form.marksPerQuestion} onChange={(e) => setForm({ ...form, marksPerQuestion: Number(e.target.value) })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white" />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Negative Marks / Wrong</label>
              <input type="number" step="0.25" value={form.negativeMarking} onChange={(e) => setForm({ ...form, negativeMarking: Number(e.target.value) })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white" />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Passing Percentage (%)</label>
              <input type="number" value={form.passingPercentage ?? 40} onChange={(e) => setForm({ ...form, passingPercentage: Number(e.target.value) })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white" />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Max Attempts (0 = Unlimited)</label>
              <input type="number" value={form.maxAttempts ?? 0} onChange={(e) => setForm({ ...form, maxAttempts: Number(e.target.value) })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white" />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">Access Type</label>
              <select value={form.isFree ? "free" : "paid"} onChange={(e) => setForm({ ...form, isFree: e.target.value === "free", price: e.target.value === "free" ? 0 : form.price })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white">
                <option value="free">Free (₹0)</option>
                <option value="paid">Paid</option>
              </select>
            </div>
            {!form.isFree && (
              <div>
                <label className="mb-1 block text-slate-300">Selling Price (INR)</label>
                <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-white" />
              </div>
            )}
            <div className="sm:col-span-2 grid grid-cols-2 gap-2 rounded-xl bg-[#060D1A] p-3">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.randomizeQuestions)} onChange={(e) => setForm({ ...form, randomizeQuestions: e.target.checked })} /> Randomize Questions</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.showResultImmediately ?? true)} onChange={(e) => setForm({ ...form, showResultImmediately: e.target.checked })} /> Show Result Immediately</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.showCorrectAnswers ?? true)} onChange={(e) => setForm({ ...form, showCorrectAnswers: e.target.checked })} /> Show Correct Answers</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.showExplanations ?? true)} onChange={(e) => setForm({ ...form, showExplanations: e.target.checked })} /> Show Explanations</label>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-slate-300">Instructions</label>
              <textarea rows={2} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className="w-full rounded-xl border border-slate-700 bg-[#060D1A] p-2.5 text-white" />
            </div>
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={() => handleSave("draft")} className="min-h-[42px] flex-1 rounded-xl border border-slate-700 font-semibold text-slate-200">
              Save as Draft
            </button>
            <button type="button" onClick={() => handleSave("published")} className="min-h-[42px] flex-1 rounded-xl bg-[#2563EB] font-semibold text-white">
              Publish Test
            </button>
          </div>
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <BarChart3 className="h-4 w-4 text-[#D4AF37]" /> Performance & Attempt Reports
            </h2>
            {completedAttempts.length > 0 && (
              <button onClick={exportReportsCsv} className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 font-semibold text-white">
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Search student or test..."
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-3 text-white"
            />
            <select
              value={reportFilterTest}
              onChange={(e) => setReportFilterTest(e.target.value)}
              className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-3 text-slate-200"
            >
              <option value="all">All Tests</option>
              {tests.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>

          {/* Per-test real analytics */}
          <div className="space-y-2.5">
            {tests.map((t) => {
              const tAtts = attempts.filter((a) => a.testId === t.id && a.status !== "IN_PROGRESS");
              const avgScore = tAtts.length
                ? (tAtts.reduce((s, a) => s + a.score, 0) / tAtts.length).toFixed(2)
                : "0";
              const highScore = tAtts.length ? Math.max(...tAtts.map((a) => a.score)) : 0;
              return (
                <div key={t.id} className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5">
                  <div className="font-bold text-white">{t.title}</div>
                  <div className="mt-1 text-slate-400">
                    Completed: <strong className="text-white">{tAtts.length}</strong> • Avg Score:{" "}
                    <strong className="text-[#D4AF37]">{avgScore}</strong> • Highest:{" "}
                    <strong className="text-emerald-400">{highScore}</strong>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Attempt list */}
          {attempts.filter((a) => {
            if (reportFilterTest !== "all" && a.testId !== reportFilterTest) return false;
            if (reportSearch.trim()) {
              const q = reportSearch.toLowerCase();
              return (
                a.testTitle.toLowerCase().includes(q) ||
                (a.userName || a.userId).toLowerCase().includes(q)
              );
            }
            return true;
          }).length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-5 text-center text-slate-400">
              No student attempts recorded yet.
            </div>
          ) : (
            <div className="space-y-2">
              {attempts.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3">
                  <div>
                    <div className="font-semibold text-white">{a.userName || a.userId}</div>
                    <div className="text-slate-400">{a.testTitle} • {new Date(a.submittedAt).toLocaleDateString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#D4AF37]">{a.score}/{a.totalMarks}</div>
                    <div className="text-[10px] text-slate-400">{a.accuracy ?? 0}% Acc</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-[#0B1324] p-5 space-y-3 text-xs">
            <div className="text-sm font-bold text-white">
              {confirmAction.type === "delete" ? "Delete Mock Test?" : "Unpublish / Archive Test?"}
            </div>
            <p className="text-slate-400">
              Confirm action for <strong>{confirmAction.title}</strong>. Existing student attempt history will be preserved.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmAction(null)} className="min-h-[38px] flex-1 rounded-xl border border-slate-700 text-slate-300">Cancel</button>
              <button
                onClick={() => {
                  if (confirmAction.type === "delete") {
                    deleteItem("tests", confirmAction.id);
                  } else {
                    const target = tests.find((x) => x.id === confirmAction.id);
                    if (target) upsertItem("tests", { ...target, status: "unpublished" });
                  }
                  setConfirmAction(null);
                }}
                className="min-h-[38px] flex-1 rounded-xl bg-red-600 font-semibold text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
