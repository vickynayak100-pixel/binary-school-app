import React, { useState } from "react";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { Edit2, Plus, Search, Trash2 } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { isFirebaseConfigured, storage } from "../../lib/firebase";
import type { PublishStatus } from "../../types";

export type ManagedEntityType =
  | "exams"
  | "courses"
  | "subjects"
  | "chapters"
  | "lessons"
  | "pdfs"
  | "tests"
  | "products"
  | "announcements";

interface FieldDef {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "boolean" | "select";
  options?: { value: string; label: string }[];
}

export const AdminEntityManager: React.FC<{ entity: ManagedEntityType }> = ({ entity }) => {
  const data = useAppData();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [editingItem, setEditingItem] = useState<Record<string, unknown> | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const items = (data[entity] as unknown as Record<string, unknown>[]) || [];

  const getFields = (): FieldDef[] => {
    switch (entity) {
      case "exams":
        return [
          { key: "name", label: "Exam Name", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
          { key: "imageUrl", label: "Thumbnail URL (optional)", type: "text" },
          { key: "displayOrder", label: "Display Order", type: "number" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "courses":
        return [
          { key: "title", label: "Course Title", type: "text" },
          { key: "examId", label: "Exam Category", type: "select", options: data.exams.map((e) => ({ value: e.id, label: e.name })) },
          { key: "description", label: "Description", type: "textarea" },
          { key: "isFree", label: "Free Course?", type: "boolean" },
          { key: "price", label: "Price (INR)", type: "number" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "subjects":
        return [
          { key: "name", label: "Subject Name", type: "text" },
          { key: "examId", label: "Parent Exam", type: "select", options: data.exams.map((e) => ({ value: e.id, label: e.name })) },
          { key: "courseId", label: "Parent Course", type: "select", options: data.courses.map((c) => ({ value: c.id, label: c.title })) },
          { key: "description", label: "Description", type: "textarea" },
          { key: "displayOrder", label: "Display Order", type: "number" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "chapters":
        return [
          { key: "name", label: "Chapter Name", type: "text" },
          { key: "examId", label: "Exam", type: "select", options: data.exams.map((e) => ({ value: e.id, label: e.name })) },
          { key: "subjectId", label: "Parent Subject", type: "select", options: data.subjects.map((s) => ({ value: s.id, label: s.name })) },
          { key: "description", label: "Description", type: "textarea" },
          { key: "displayOrder", label: "Display Order", type: "number" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "lessons":
        return [
          { key: "title", label: "Lesson Title", type: "text" },
          { key: "chapterId", label: "Chapter", type: "select", options: data.chapters.map((c) => ({ value: c.id, label: c.name })) },
          { key: "videoUrl", label: "Video URL", type: "text" },
          { key: "explanation", label: "Explanation", type: "textarea" },
          { key: "durationMinutes", label: "Duration (mins)", type: "number" },
          { key: "isFree", label: "Free Lesson?", type: "boolean" },
          { key: "displayOrder", label: "Display Order", type: "number" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "pdfs":
        return [
          { key: "title", label: "PDF Title", type: "text" },
          { key: "examId", label: "Exam", type: "select", options: data.exams.map((e) => ({ value: e.id, label: e.name })) },
          { key: "subjectId", label: "Subject", type: "select", options: data.subjects.map((s) => ({ value: s.id, label: s.name })) },
          { key: "chapterId", label: "Chapter", type: "select", options: data.chapters.map((c) => ({ value: c.id, label: c.name })) },
          { key: "storagePath", label: "Storage Path / Public URL (Private for paid)", type: "text" },
          { key: "thumbnailUrl", label: "Thumbnail URL (optional)", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
          { key: "isFree", label: "Free PDF?", type: "boolean" },
          { key: "price", label: "Price (INR)", type: "number" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "tests":
        return [
          { key: "title", label: "Test Title", type: "text" },
          { key: "examId", label: "Exam", type: "select", options: data.exams.map((e) => ({ value: e.id, label: e.name })) },
          { key: "durationMinutes", label: "Duration (mins)", type: "number" },
          { key: "totalMarks", label: "Total Marks", type: "number" },
          { key: "marksPerQuestion", label: "Marks / Question", type: "number" },
          { key: "negativeMarking", label: "Negative Marking", type: "number" },
          { key: "isFree", label: "Free Test?", type: "boolean" },
          { key: "price", label: "Price (INR)", type: "number" },
          { key: "instructions", label: "Instructions", type: "textarea" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "products":
        return [
          { key: "title", label: "Product Title", type: "text" },
          { key: "productType", label: "Type", type: "select", options: [{ value: "digital", label: "Digital" }, { value: "physical", label: "Physical" }] },
          { key: "category", label: "Category", type: "select", options: ["PDF", "Course", "Test Series", "Digital Notes", "Printed Book", "Printed Notes"].map((v) => ({ value: v, label: v })) },
          { key: "linkedResourceId", label: "Linked Resource ID (for Digital Unlock, optional)", type: "text" },
          { key: "description", label: "Description", type: "textarea" },
          { key: "sellingPrice", label: "Selling Price (INR)", type: "number" },
          { key: "stockQuantity", label: "Stock Qty", type: "number" },
          { key: "deliveryCharge", label: "Delivery Charge (INR)", type: "number" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
      case "announcements":
        return [
          { key: "title", label: "Announcement Title", type: "text" },
          { key: "message", label: "Message", type: "textarea" },
          { key: "status", label: "Status", type: "select", options: statusOpts() },
        ];
    }
  };

  const fields = getFields();

  const filtered = items.filter((item) => {
    const label = String(item.title || item.name || "").toLowerCase();
    if (search.trim() && !label.includes(search.toLowerCase())) return false;
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    return true;
  });

  const startNew = () => {
    setFormError(null);
    setUploadProgress(null);
    setUploadStatus(null);
    const blank: Record<string, unknown> = {
      id: `${entity.slice(0, 3)}-${Date.now()}`,
      status: "draft",
      createdAt: new Date().toISOString(),
    };
    fields.forEach((f) => {
      if (f.key === "status") blank[f.key] = "draft";
      else if (f.type === "boolean") blank[f.key] = true;
      else if (f.type === "number") blank[f.key] = 0;
      else if (f.type === "select" && f.options?.length) blank[f.key] = f.options[0].value;
      else blank[f.key] = "";
    });
    setEditingItem(blank);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const primaryLabel = String(editingItem.title || editingItem.name || "").trim();
    if (!primaryLabel) {
      setFormError("Please enter a valid title or name before saving.");
      return;
    }
    if ((entity === "pdfs" || entity === "courses" || entity === "tests") && editingItem.isFree === false) {
      const price = Number(editingItem.price);
      if (!Number.isFinite(price) || price <= 0) {
        setFormError("Paid items must have a valid price greater than ₹0.");
        return;
      }
    }
    if (entity === "pdfs" && !String(editingItem.storagePath || "").trim()) {
      setFormError("Please upload a PDF file or provide a valid storage path.");
      return;
    }
    setFormError(null);
    data.upsertItem(entity, editingItem as never);
    setEditingItem(null);
  };

  const toggleStatus = (item: Record<string, unknown>, status: PublishStatus) => {
    data.upsertItem(entity, { ...item, status } as never);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold capitalize text-white">{entity} Manager</h1>
        <button
          onClick={startNew}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add New
        </button>
      </div>

      {/* Search & Filter */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${entity}...`}
            className="min-h-[40px] w-full rounded-xl border border-slate-800 bg-[#0B1324] pl-9 pr-3 text-xs text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-slate-800 bg-[#0B1324] px-3 text-xs text-slate-200"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="unpublished">Unpublished</option>
        </select>
      </div>

      {/* Add / Edit Form */}
      {editingItem && (
        <form onSubmit={handleSave} className="rounded-2xl border border-[#2563EB]/50 bg-[#0B1324] p-4 space-y-3">
          <div className="text-sm font-bold text-white">Edit / Create {entity.slice(0, -1)}</div>
          {formError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">
              {formError}
            </div>
          )}
          {entity === "pdfs" && (
            <div className="space-y-3 rounded-xl border border-slate-800 bg-[#060D1A] p-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Select PDF File (Max {data.settings.maxPdfSizeMb || 25} MB)
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setFormError(null);

                    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
                      setFormError("Only valid PDF files (.pdf) are allowed.");
                      return;
                    }
                    const maxBytes = (data.settings.maxPdfSizeMb || 25) * 1024 * 1024;
                    if (file.size > maxBytes) {
                      setFormError(`PDF exceeds ${data.settings.maxPdfSizeMb || 25} MB limit.`);
                      return;
                    }

                    const folder = editingItem.isFree ? "public/pdfs" : "private/pdfs";
                    const path = `${folder}/${Date.now()}_${file.name}`;

                    if (!isFirebaseConfigured || !storage) {
                      setUploadProgress(null);
                      setUploadStatus("Demo Mode: Firebase Storage not configured — saved local path only.");
                      setEditingItem({
                        ...editingItem,
                        storagePath: path,
                        fileName: file.name,
                        fileSizeBytes: file.size,
                      });
                      return;
                    }

                    setUploadProgress(0);
                    setUploadStatus(`Uploading ${file.name}...`);
                    const task = uploadBytesResumable(ref(storage, path), file, {
                      contentType: "application/pdf",
                    });
                    task.on(
                      "state_changed",
                      (snap) => {
                        const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
                        setUploadProgress(pct);
                      },
                      (err) => {
                        setUploadProgress(null);
                        setUploadStatus("Upload failed.");
                        setFormError(err.message || "Firebase Storage upload failed.");
                      },
                      async () => {
                        setUploadProgress(100);
                        setUploadStatus("Uploaded to Firebase Storage.");
                        const finalPath = editingItem.isFree
                          ? await getDownloadURL(task.snapshot.ref)
                          : path;
                        setEditingItem((prev) =>
                          prev
                            ? {
                                ...prev,
                                storagePath: finalPath,
                                fileName: file.name,
                                fileSizeBytes: file.size,
                              }
                            : prev
                        );
                      }
                    );
                  }}
                  className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#2563EB] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                />
              </div>

              {editingItem.fileName ? (
                <div className="text-[11px] text-slate-400">
                  File: <strong className="text-white">{String(editingItem.fileName)}</strong>{" "}
                  ({((Number(editingItem.fileSizeBytes || 0)) / 1024).toFixed(1)} KB)
                </div>
              ) : null}

              {uploadProgress !== null && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-[#2563EB] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              {uploadStatus && (
                <div className="text-[11px] font-medium text-amber-300">{uploadStatus}</div>
              )}
            </div>
          )}
          {fields.map((f) => (
            <div key={f.key}>
              <label className="mb-1 block text-xs font-medium text-slate-300">{f.label}</label>
              {f.type === "textarea" ? (
                <textarea
                  rows={2}
                  value={String(editingItem[f.key] ?? "")}
                  onChange={(e) => setEditingItem({ ...editingItem, [f.key]: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#060D1A] p-2.5 text-xs text-white"
                />
              ) : f.type === "boolean" ? (
                <input
                  type="checkbox"
                  checked={Boolean(editingItem[f.key])}
                  onChange={(e) => setEditingItem({ ...editingItem, [f.key]: e.target.checked })}
                  className="h-4 w-4 accent-[#2563EB]"
                />
              ) : f.type === "select" ? (
                <select
                  value={String(editingItem[f.key] ?? "")}
                  onChange={(e) => setEditingItem({ ...editingItem, [f.key]: e.target.value })}
                  className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white"
                >
                  {(f.options || []).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type}
                  value={String(editingItem[f.key] ?? "")}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value,
                    })
                  }
                  className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#060D1A] px-3 text-xs text-white"
                />
              )}
            </div>
          ))}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="min-h-[40px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] flex-1 rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
            >
              Save Item
            </button>
          </div>
        </form>
      )}

      {/* List */}
      <div className="space-y-2.5">
        {filtered.map((item) => {
          const id = String(item.id);
          const title = String(item.title || item.name || id);
          const status = String(item.status || "draft") as PublishStatus;

          return (
            <div key={id} className="rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white">{title}</div>
                  <div className="text-[11px] text-slate-400">ID: {id}</div>
                </div>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    status === "published"
                      ? "bg-emerald-500/15 text-emerald-400"
                      : status === "draft"
                      ? "bg-amber-500/15 text-amber-300"
                      : "bg-slate-700 text-slate-300"
                  }`}
                >
                  {status}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {status !== "published" ? (
                  <button
                    onClick={() => toggleStatus(item, "published")}
                    className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-400"
                  >
                    Publish
                  </button>
                ) : (
                  <button
                    onClick={() => toggleStatus(item, "unpublished")}
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                  >
                    Unpublish
                  </button>
                )}
                <button
                  onClick={() => setEditingItem(item)}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-500/15 px-2.5 py-1 text-[11px] font-semibold text-blue-400"
                >
                  <Edit2 className="h-3 w-3" /> Edit
                </button>
                <button
                  onClick={() => setConfirmDeleteId(id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-400"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirmation Dialog before deletion */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-[#0B1324] p-5 space-y-3">
            <div className="text-sm font-bold text-white">Confirm Deletion</div>
            <p className="text-xs text-slate-400">
              Are you sure you want to permanently delete item <strong>{confirmDeleteId}</strong>?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[38px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  data.deleteItem(entity, confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="min-h-[38px] flex-1 rounded-xl bg-red-600 text-xs font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function statusOpts() {
  return [
    { value: "published", label: "Published" },
    { value: "draft", label: "Draft" },
    { value: "unpublished", label: "Unpublished" },
  ];
}
