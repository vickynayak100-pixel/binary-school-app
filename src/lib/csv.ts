import type { Question } from "../types";

export const MCQ_CSV_TEMPLATE = [
  "questionText,optionA,optionB,optionC,optionD,correctOption,explanation,difficulty,tags",
  '"Which number system uses only digits 0 and 1?","Decimal","Octal","Binary","Hexadecimal","C","Binary is a base-2 number system using 0 and 1.","Easy","Number System;Basics"',
  '"What is the time complexity of binary search on a sorted array?","O(n)","O(log n)","O(n^2)","O(1)","B","Binary search halves the search interval each step, giving O(log n).","Medium","Data Structure;Algorithms"',
].join("\n");

export interface CsvImportResult {
  validQuestions: Omit<Question, "id" | "subjectId" | "status">[];
  errors: string[];
  duplicatesSkipped: number;
}

export function parseMcqCsv(
  csvText: string,
  existingQuestionTexts: string[]
): CsvImportResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { validQuestions: [], errors: ["CSV must contain a header row and at least one question row."], duplicatesSkipped: 0 };
  }

  const existingSet = new Set(existingQuestionTexts.map((q) => q.trim().toLowerCase()));
  const validQuestions: Omit<Question, "id" | "subjectId" | "status">[] = [];
  const errors: string[] = [];
  let duplicatesSkipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 7) {
      errors.push(`Row ${i + 1}: Expected at least 7 columns.`);
      continue;
    }

    const [questionText, optionA, optionB, optionC, optionD, rawCorrect, explanation, rawDiff = "Medium", rawTags = ""] = cols;
    const correctOption = rawCorrect.trim().toUpperCase();

    if (!questionText.trim()) {
      errors.push(`Row ${i + 1}: Question text is empty.`);
      continue;
    }

    if (!["A", "B", "C", "D"].includes(correctOption)) {
      errors.push(`Row ${i + 1}: Invalid correctOption "${rawCorrect}". Must be A, B, C, or D.`);
      continue;
    }

    const normalized = questionText.trim().toLowerCase();
    if (existingSet.has(normalized)) {
      duplicatesSkipped++;
      continue;
    }
    existingSet.add(normalized);

    const diff = ["Easy", "Medium", "Hard"].includes(rawDiff.trim())
      ? (rawDiff.trim() as "Easy" | "Medium" | "Hard")
      : "Medium";

    validQuestions.push({
      questionText: questionText.trim(),
      optionA: optionA.trim(),
      optionB: optionB.trim(),
      optionC: optionC.trim(),
      optionD: optionD.trim(),
      correctOption: correctOption as "A" | "B" | "C" | "D",
      explanation: explanation.trim(),
      difficulty: diff,
      tags: rawTags
        .split(";")
        .map((t) => t.trim())
        .filter(Boolean),
    });
  }

  return { validQuestions, errors, duplicatesSkipped };
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}
