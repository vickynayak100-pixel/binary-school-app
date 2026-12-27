import type { Question } from "../types";

export const MCQ_CSV_TEMPLATE = [
  "question,option_a,option_b,option_c,option_d,correct_option,explanation,exam,subject,chapter,topic,difficulty,marks,negative_marks",
  '"Which data structure follows FIFO?","Stack","Queue","Tree","Graph","B","Queue follows First In First Out, meaning the first element inserted is the first element removed.","BPSC TRE 4 Computer Science","Data Structure","Stacks, Queues & Binary Trees","Queue","Easy","2","0.5"',
  '"What is the time complexity of binary search on a sorted array?","O(n)","O(log n)","O(n^2)","O(1)","B","Binary search halves the search interval each step, giving O(log n).","BPSC TRE 4 Computer Science","Data Structure","Stacks, Queues & Binary Trees","Searching","Moderate","2","0.5"',
].join("\n");

export interface CsvRowError {
  rowNumber: number;
  message: string;
  rawQuestion: string;
}

export interface ParsedCsvQuestion
  extends Omit<Question, "id" | "subjectId" | "status"> {
  examName?: string;
  subjectName?: string;
  chapterName?: string;
}

export interface CsvImportResult {
  totalRows: number;
  validQuestions: ParsedCsvQuestion[];
  errors: string[];
  rowErrors: CsvRowError[];
  duplicatesSkipped: number;
}

/**
 * RFC-4180 compliant state-machine CSV parser.
 * Supports UTF-8, quoted commas, escaped quotes (""), and multiline quoted fields.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const clean = csvText.replace(/^\uFEFF/, ""); // Strip UTF-8 BOM if present

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export function parseMcqCsv(
  csvText: string,
  existingQuestionTexts: string[]
): CsvImportResult {
  const matrix = parseCsvMatrix(csvText);

  if (matrix.length < 2) {
    return {
      totalRows: 0,
      validQuestions: [],
      errors: ["CSV must contain a header row and at least one question row."],
      rowErrors: [],
      duplicatesSkipped: 0,
    };
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const is14Col = headers.includes("option_a") && headers.includes("correct_option");

  const existingSet = new Set(existingQuestionTexts.map((q) => q.trim().toLowerCase()));
  const validQuestions: ParsedCsvQuestion[] = [];
  const errors: string[] = [];
  const rowErrors: CsvRowError[] = [];
  let duplicatesSkipped = 0;

  const totalRows = matrix.length - 1;

  for (let i = 1; i < matrix.length; i++) {
    const cols = matrix[i];
    const rowNum = i + 1;

    const recordError = (msg: string, rawQ = "") => {
      errors.push(`Row ${rowNum}: ${msg}`);
      rowErrors.push({ rowNumber: rowNum, message: msg, rawQuestion: rawQ });
    };

    if (is14Col) {
      if (cols.length < 7) {
        recordError("Expected 14 columns (at least question through explanation).", cols[0] || "");
        continue;
      }
      const [
        questionText = "",
        optionA = "",
        optionB = "",
        optionC = "",
        optionD = "",
        rawCorrect = "",
        explanation = "",
        examName = "",
        subjectName = "",
        chapterName = "",
        topic = "",
        rawDiff = "Moderate",
        rawMarks = "1",
        rawNeg = "0",
      ] = cols;

      if (!questionText.trim()) {
        recordError("Question text is required.");
        continue;
      }
      if (!optionA.trim() || !optionB.trim() || !optionC.trim() || !optionD.trim()) {
        recordError("All four options (A, B, C, D) are required.", questionText);
        continue;
      }

      const correctOption = rawCorrect.trim().toUpperCase();
      if (!["A", "B", "C", "D"].includes(correctOption)) {
        recordError(`Invalid correct_option "${rawCorrect}". Must be A, B, C, or D.`, questionText);
        continue;
      }

      const posMarks = Number(rawMarks.trim() || "1");
      const negMarks = Number(rawNeg.trim() || "0");
      if (!Number.isFinite(posMarks) || posMarks < 0 || !Number.isFinite(negMarks) || negMarks < 0) {
        recordError("Marks and negative_marks must be non-negative numbers.", questionText);
        continue;
      }

      const diffNormalized = rawDiff.trim();
      const validDiffs = ["Easy", "Moderate", "Medium", "Difficult", "Hard"];
      if (diffNormalized && !validDiffs.includes(diffNormalized)) {
        recordError(`Invalid difficulty "${rawDiff}". Use Easy, Moderate, or Difficult.`, questionText);
        continue;
      }

      const normalizedQ = questionText.trim().toLowerCase();
      if (existingSet.has(normalizedQ)) {
        duplicatesSkipped++;
        continue;
      }
      existingSet.add(normalizedQ);

      validQuestions.push({
        questionText: questionText.trim(),
        optionA: optionA.trim(),
        optionB: optionB.trim(),
        optionC: optionC.trim(),
        optionD: optionD.trim(),
        correctOption: correctOption as "A" | "B" | "C" | "D",
        explanation: explanation.trim(),
        examName: examName.trim(),
        subjectName: subjectName.trim(),
        chapterName: chapterName.trim(),
        topic: topic.trim(),
        difficulty: (diffNormalized || "Moderate") as Question["difficulty"],
        positiveMarks: posMarks,
        negativeMarks: negMarks,
        tags: topic.trim() ? [topic.trim()] : [],
      });
    } else {
      // Legacy 9-column support
      if (cols.length < 7) {
        recordError("Expected at least 7 columns.", cols[0] || "");
        continue;
      }
      const [
        questionText = "",
        optionA = "",
        optionB = "",
        optionC = "",
        optionD = "",
        rawCorrect = "",
        explanation = "",
        rawDiff = "Medium",
        rawTags = "",
      ] = cols;

      const correctOption = rawCorrect.trim().toUpperCase();
      if (!questionText.trim() || !optionA.trim() || !optionB.trim() || !optionC.trim() || !optionD.trim()) {
        recordError("Question text and all 4 options are required.", questionText);
        continue;
      }
      if (!["A", "B", "C", "D"].includes(correctOption)) {
        recordError(`Invalid correctOption "${rawCorrect}". Must be A, B, C, or D.`, questionText);
        continue;
      }
      const normalizedQ = questionText.trim().toLowerCase();
      if (existingSet.has(normalizedQ)) {
        duplicatesSkipped++;
        continue;
      }
      existingSet.add(normalizedQ);

      validQuestions.push({
        questionText: questionText.trim(),
        optionA: optionA.trim(),
        optionB: optionB.trim(),
        optionC: optionC.trim(),
        optionD: optionD.trim(),
        correctOption: correctOption as "A" | "B" | "C" | "D",
        explanation: explanation.trim(),
        difficulty: (["Easy", "Medium", "Hard", "Moderate", "Difficult"].includes(rawDiff.trim())
          ? rawDiff.trim()
          : "Medium") as Question["difficulty"],
        tags: rawTags.split(";").map((t) => t.trim()).filter(Boolean),
      });
    }
  }

  return { totalRows, validQuestions, errors, rowErrors, duplicatesSkipped };
}

export function buildCsvErrorReport(rowErrors: CsvRowError[]): string {
  const header = "row_number,error_message,question_preview";
  const lines = rowErrors.map(
    (e) =>
      `${e.rowNumber},"${e.message.replace(/"/g, '""')}","${e.rawQuestion.slice(0, 80).replace(/"/g, '""')}"`
  );
  return [header, ...lines].join("\n");
}
