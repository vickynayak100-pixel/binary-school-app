import React, { useState } from "react";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { MCQ_CSV_TEMPLATE, parseMcqCsv } from "../../lib/csv";
import type { Question } from "../../types";

export const AdminQuestionBank: React.FC = () => {
  const { questions, subjects, tests, upsertItem, deleteItem } = useAppData();

  const [mode, setMode] = useState<"list" | "manual" | "csv">("list");
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id || "sub-01");
  const [selectedTestId, setSelectedTestId] = useState(tests[0]?.id || "test-01");
  const [csvText, setCsvText] = useState("");
  const [csvPreview, setCsvPreview] = useState<ReturnType<typeof parseMcqCsv> | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState<Omit<Question, "id">>({
    testId: tests[0]?.id || "test-01",
    subjectId: subjects[0]?.id || "sub-01",
    questionText: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctOption: "A",
    explanation: "",
    difficulty: "Medium",
    tags: [],
    status: "published",
  });

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.questionText.trim()) return;
    upsertItem("questions", { ...form, id: `q-${Date.now()}` } as never);
    setForm({ ...form, questionText: "", optionA: "", optionB: "", optionC: "", optionD: "", explanation: "" });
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

  const handlePreviewCsv = () => {
    const existingTexts = questions.map((q) => q.questionText);
    setCsvPreview(parseMcqCsv(csvText, existingTexts));
  };

  const handlePublishCsv = () => {
    if (!csvPreview) return;
    csvPreview.validQuestions.forEach((vq, idx) => {
      upsertItem("questions", {
        ...vq,
        id: `q-csv-${Date.now()}-${idx}`,
        subjectId: selectedSubjectId,
        testId: selectedTestId,
        status: "published",
      } as never);
    });
    setCsvText("");
    setCsvPreview(null);
    setMode("list");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-white">Question Bank ({questions.length})</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setMode("manual")}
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
          <div className="font-bold text-white">Add Question Manually</div>
          <div className="grid grid-cols-2 gap-2">
            <select value={form.testId || ""} onChange={(e) => setForm({ ...form, testId: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              {tests.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Question text..."
            value={form.questionText}
            onChange={(e) => setForm({ ...form, questionText: e.target.value })}
            className="w-full rounded-xl border border-slate-700 bg-[#060D1A] p-2.5 text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Option A" value={form.optionA} onChange={(e) => setForm({ ...form, optionA: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
            <input placeholder="Option B" value={form.optionB} onChange={(e) => setForm({ ...form, optionB: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
            <input placeholder="Option C" value={form.optionC} onChange={(e) => setForm({ ...form, optionC: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
            <input placeholder="Option D" value={form.optionD} onChange={(e) => setForm({ ...form, optionD: e.target.value })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={form.correctOption} onChange={(e) => setForm({ ...form, correctOption: e.target.value as "A" | "B" | "C" | "D" })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              <option value="A">Correct: A</option>
              <option value="B">Correct: B</option>
              <option value="C">Correct: C</option>
              <option value="D">Correct: D</option>
            </select>
            <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as "Easy" | "Medium" | "Hard" })} className="min-h-[38px] rounded-xl border border-slate-700 bg-[#060D1A] px-2.5 text-white">
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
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
            <span className="font-bold text-white">Bulk CSV Import</span>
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

          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Paste CSV content here..."
            className="w-full rounded-xl border border-slate-700 bg-[#060D1A] p-2.5 font-mono text-[11px] text-white"
          />

          <div className="flex gap-2">
            <button onClick={() => setMode("list")} className="min-h-[38px] flex-1 rounded-xl border border-slate-700 text-slate-300">Cancel</button>
            <button onClick={handlePreviewCsv} className="min-h-[38px] flex-1 rounded-xl bg-[#2563EB] font-semibold text-white">Preview Import</button>
          </div>

          {csvPreview && (
            <div className="rounded-xl bg-[#060D1A] p-3 space-y-2">
              <div className="text-emerald-400 font-semibold">Valid: {csvPreview.validQuestions.length} • Duplicates Skipped: {csvPreview.duplicatesSkipped}</div>
              {csvPreview.errors.length > 0 && (
                <div className="text-red-400">{csvPreview.errors.join(" | ")}</div>
              )}
              {csvPreview.validQuestions.length > 0 && (
                <button onClick={handlePublishCsv} className="min-h-[38px] w-full rounded-xl bg-[#00B894] font-semibold text-slate-950">
                  Publish {csvPreview.validQuestions.length} Questions
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {mode === "list" && (
        <div className="space-y-2.5">
          {questions.map((q, idx) => (
            <div key={q.id} className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-white">Q{idx + 1}. {q.questionText}</span>
                <button onClick={() => setConfirmDeleteId(q.id)} className="text-red-400 shrink-0"><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="text-slate-400">Correct: <strong className="text-emerald-400">{q.correctOption}</strong> • {q.difficulty}</div>
            </div>
          ))}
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
