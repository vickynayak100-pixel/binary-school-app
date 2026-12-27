import React, { useState } from "react";
import { Copy, Download, Edit2, Eye, Plus, Search, Trash2, Upload } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { buildCsvErrorReport, MCQ_CSV_TEMPLATE, parseMcqCsv } from "../../lib/csv";
import type { Question } from "../../types";

const PAGE_SIZE = 10;

export const AdminQuestionBank: React.FC = () => {
  const { questions, exams, subjects, chapters, tests, upsertItem, deleteItem } = useAppData();

  const [mode, setMode] = useState<"list" | "manual" | "csv">("list");
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState("all");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [page, setPage] = useState(1);

  const [previewQ, setPreviewQ] = useState<Question | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id || "sub-01");
  const [selectedTestId, setSelectedTestId] = useState(tests[0]?.id || "test-01");
  const [csvText, setCsvText] = useState("");
  const [csvPreview, setCsvPreview] = useState<ReturnType<typeof parseMcqCsv> | null>(null);

  const blankForm = (): Omit<Question, "id"> => ({
    testId: tests[0]?.id || "test-01",
    examId: exams[0]?.id || "",
    subjectId: subjects[0]?.id || "sub-01",
    chapterId: "",
    topic: "",
    questionText: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctOption: "A",
    explanation: "",
    difficulty: "Moderate",
    positiveMarks: 2,
    negativeMarks: 0.5,
    tags: [],
    status: "published",
  });

  const [form, setForm] = useState<Omit<Question, "id">>(blankForm);

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.questionText.trim() || !form.optionA.trim() || !form.optionB.trim() || !form.optionC.trim() || !form.optionD.trim()) {
      return;
    }
    upsertItem("questions", {
      ...form,
      id: editingId || `q-${Date.now()}`,
    } as never);
    setEditingId(null);
    setForm(blankForm());
    setMode("list");
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([MCQ_CSV_TEMPLATE], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "binary_school_mcq_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadErrorReport = () => {
    if (!csvPreview || csvPreview.rowErrors.length === 0) return;
    const csv = buildCsvErrorReport(csvPreview.rowErrors);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mcq_import_errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePreviewCsv = () => {
    const existingTexts = questions.map((q) => q.questionText);
    setCsvPreview(parseMcqCsv(csvText, existingTexts));
  };

  const handlePublishCsv = () => {
    if (!csvPreview) return;
    csvPreview.validQuestions.forEach((vq, idx) => {
      const matchedSub = subjects.find(
        (s) => s.name.toLowerCase() === (vq.subjectName || "").toLowerCase()
      );
      const matchedExam = exams.find(
        (e) => e.name.toLowerCase() === (vq.examName || "").toLowerCase()
      );
      upsertItem("questions", {
        ...vq,
        id: `q-csv-${Date.now()}-${idx}`,
        examId: matchedExam?.id || exams[0]?.id || "",
        subjectId: matchedSub?.id || selectedSubjectId,
        testId: selectedTestId,
        status: "published",
      } as never);
    });
    setCsvText("");
    setCsvPreview(null);
    setMode("list");
  };

  const filtered = questions.filter((q) => {
    if (filterSubject !== "all" && q.subjectId !== filterSubject) return false;
    if (filterDifficulty !== "all" && q.difficulty !== filterDifficulty) return false;
    if (search.trim() && !q.questionText.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-white">Question Bank ({questions.length})</h1>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setEditingId(null);
              setForm(blankForm());
              setMode("manual");
            }}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#2563EB] px-3 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add MCQ
          </button>
          <button
            onClick={() => setMode("csv")}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 text-xs font-semibold text-[#D4AF37]"
          >
            <Upload className="h-3.5 w-3.5" /> Bulk CSV
          </button>
        </div>
      </div>

      {mode === "manual" && (
        <form onSubmit={handleManualSave} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3 text-xs">
          <div className="font-bold text-white">{editingId ? "Edit Question" : "Add Question Manually"}</div>
          <div className="grid grid-cols-2 gap-2">
            <select value={form.testId || ""} onChange={(e) => setForm({ ...form, testId: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              {tests.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={form.chapterId || ""} onChange={(e) => setForm({ ...form, chapterId: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              <option value="">Optional Chapter</option>
              {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input placeholder="Topic (optional)" value={form.topic || ""} onChange={(e) => setForm({ ...form, topic: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
          </div>
          <textarea
            rows={3}
            placeholder="Question text (plain text / code)..."
            value={form.questionText}
            onChange={(e) => setForm({ ...form, questionText: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-[#060D1A] p-2.5 text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Option A *" value={form.optionA} onChange={(e) => setForm({ ...form, optionA: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
            <input placeholder="Option B *" value={form.optionB} onChange={(e) => setForm({ ...form, optionB: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
            <input placeholder="Option C *" value={form.optionC} onChange={(e) => setForm({ ...form, optionC: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
            <input placeholder="Option D *" value={form.optionD} onChange={(e) => setForm({ ...form, optionD: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select value={form.correctOption} onChange={(e) => setForm({ ...form, correctOption: e.target.value as "A" | "B" | "C" | "D" })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              <option value="A">Correct: A</option>
              <option value="B">Correct: B</option>
              <option value="C">Correct: C</option>
              <option value="D">Correct: D</option>
            </select>
            <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as Question["difficulty"] })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              <option value="Easy">Easy</option>
              <option value="Moderate">Moderate</option>
              <option value="Difficult">Difficult</option>
            </select>
            <input type="number" step="0.25" placeholder="Marks" value={form.positiveMarks ?? 2} onChange={(e) => setForm({ ...form, positiveMarks: Number(e.target.value) })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
            <input type="number" step="0.25" placeholder="Neg Marks" value={form.negativeMarks ?? 0} onChange={(e) => setForm({ ...form, negativeMarks: Number(e.target.value) })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
          </div>
          <textarea
            rows={2}
            placeholder="Detailed explanation..."
            value={form.explanation}
            onChange={(e) => setForm({ ...form, explanation: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-[#060D1A] p-2.5 text-white"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setMode("list")} className="min-h-[38px] flex-1 rounded-xl border border-slate-700 text-slate-300">Cancel</button>
            <button type="submit" className="min-h-[38px] flex-1 rounded-xl bg-[#2563EB] font-semibold text-white">Save Question</button>
          </div>
        </form>
      )}

      {mode === "csv" && (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Bulk CSV Import (14 Columns)</span>
            <button onClick={handleDownloadTemplate} className="inline-flex items-center gap-1 text-blue-400 underline">
              <Download className="h-3.5 w-3.5" /> Download Template
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select value={selectedSubjectId} onChange={(e) => setSelectedSubjectId(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={selectedTestId} onChange={(e) => setSelectedTestId(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              {tests.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>

          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              setCsvText(text);
            }}
            className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#2563EB] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          />

          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Or paste CSV content here..."
            className="w-full rounded-xl border border-slate-700 bg-[#060D1A] p-2.5 font-mono text-[11px] text-white"
          />

          <div className="flex gap-2">
            <button onClick={() => setMode("list")} className="min-h-[38px] flex-1 rounded-xl border border-slate-700 text-slate-300">Cancel</button>
            <button onClick={handlePreviewCsv} className="min-h-[38px] flex-1 rounded-xl bg-[#2563EB] font-semibold text-white">Preview Import</button>
          </div>

          {csvPreview && (
            <div className="rounded-xl bg-[#060D1A] p-3 space-y-2">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-center">
                <div><span className="text-slate-400 block">Total</span><strong className="text-white">{csvPreview.totalRows}</strong></div>
                <div><span className="text-slate-400 block">Valid</span><strong className="text-emerald-400">{csvPreview.validQuestions.length}</strong></div>
                <div><span className="text-slate-400 block">Invalid</span><strong className="text-red-400">{csvPreview.rowErrors.length}</strong></div>
                <div><span className="text-slate-400 block">Duplicates</span><strong className="text-amber-300">{csvPreview.duplicatesSkipped}</strong></div>
              </div>
              {csvPreview.errors.length > 0 && (
                <div className="space-y-1 text-red-400">
                  <div>{csvPreview.errors.slice(0, 3).join(" | ")}</div>
                  <button onClick={handleDownloadErrorReport} className="underline text-amber-300">
                    Download Error Report CSV
                  </button>
                </div>
              )}
              {csvPreview.validQuestions.length > 0 && (
                <button onClick={handlePublishCsv} className="min-h-[38px] w-full rounded-xl bg-[#00B894] font-semibold text-slate-950">
                  Confirm & Import {csvPreview.validQuestions.length} Questions
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {mode === "list" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search questions..."
                className="min-h-[38px] w-full rounded-xl border border-slate-800 bg-[#0B1324] pl-9 pr-3 text-xs text-white"
              />
            </div>
            <select value={filterSubject} onChange={(e) => { setFilterSubject(e.target.value); setPage(1); }} className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200">
              <option value="all">All Subjects</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={filterDifficulty} onChange={(e) => { setFilterDifficulty(e.target.value); setPage(1); }} className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200">
              <option value="all">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Moderate">Moderate</option>
              <option value="Hard">Hard</option>
              <option value="Difficult">Difficult</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {paged.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs space-y-2">
                <div className="font-bold text-white whitespace-pre-wrap">
                  Q{(page - 1) * PAGE_SIZE + idx + 1}. {q.questionText}
                </div>
                <div className="text-slate-400">
                  Correct: <strong className="text-emerald-400">{q.correctOption}</strong> • {q.difficulty}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setPreviewQ(q)} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                    <Eye className="h-3 w-3" /> Preview
                  </button>
                  <button
                    onClick={() => {
                      setEditingId(q.id);
                      setForm({ ...q });
                      setMode("manual");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-500/15 px-2.5 py-1 text-[11px] font-semibold text-blue-400"
                  >
                    <Edit2 className="h-3 w-3" /> Edit
                  </button>
                  <button
                    onClick={() => {
                      upsertItem("questions", {
                        ...q,
                        id: `q-dup-${Date.now()}`,
                        questionText: `${q.questionText} (Copy)`,
                      } as never);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
                  >
                    <Copy className="h-3 w-3" /> Duplicate
                  </button>
                  <button onClick={() => setConfirmDeleteId(q.id)} className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-400">
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-400">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-800 px-3 py-1.5 disabled:opacity-40">Prev</button>
              <span>Page {page} of {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-800 px-3 py-1.5 disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      )}

      {previewQ && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0B1324] p-5 space-y-3 text-xs">
            <div className="text-sm font-bold text-white">Question Preview</div>
            <div className="whitespace-pre-wrap font-semibold text-white">{previewQ.questionText}</div>
            <div className="space-y-1.5 text-slate-300">
              <div>A. {previewQ.optionA}</div>
              <div>B. {previewQ.optionB}</div>
              <div>C. {previewQ.optionC}</div>
              <div>D. {previewQ.optionD}</div>
            </div>
            <div className="rounded-xl bg-[#060D1A] p-3">
              <div className="font-bold text-emerald-400">Correct Answer: {previewQ.correctOption}</div>
              <div className="mt-1 text-slate-300">{previewQ.explanation}</div>
            </div>
            <button onClick={() => setPreviewQ(null)} className="min-h-[38px] w-full rounded-xl bg-[#2563EB] font-semibold text-white">
              Close Preview
            </button>
          </div>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-[#0B1324] p-5 space-y-3">
            <div className="text-sm font-bold text-white">Delete Question?</div>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDeleteId(null)} className="min-h-[38px] flex-1 rounded-xl border border-slate-700 text-xs text-slate-300">Cancel</button>
              <button onClick={() => { deleteItem("questions", confirmDeleteId); setConfirmDeleteId(null); }} className="min-h-[38px] flex-1 rounded-xl bg-red-600 text-xs font-semibold text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
