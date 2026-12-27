import React, { useEffect, useState } from "react";
import { Bookmark, CheckCircle2, Clock, Lock, Play, XCircle } from "lucide-react";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";
import { canStartTest } from "../../lib/authGuard";
import type { MockTest, TestAttempt } from "../../types";

interface TestsViewProps {
  onRequireLogin: () => void;
  onGoToStore: () => void;
}

export const TestsView: React.FC<TestsViewProps> = ({ onRequireLogin, onGoToStore }) => {
  const { user } = useAuth();
  const { tests, questions, attempts, submitTestAttempt } = useAppData();

  const [selectedTest, setSelectedTest] = useState<MockTest | null>(null);
  const [phase, setPhase] = useState<"list" | "instructions" | "running" | "result">("list");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, "A" | "B" | "C" | "D">>({});
  const [markedReview, setMarkedReview] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [latestAttempt, setLatestAttempt] = useState<TestAttempt | null>(null);

  const publishedTests = tests.filter((t) => t.status === "published");
  const testQuestions = selectedTest
    ? questions.filter(
        (q) => q.status === "published" && (q.testId === selectedTest.id || !q.testId)
      )
    : [];

  const handleFinalSubmit = React.useCallback(() => {
    if (!selectedTest) return;
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;

    testQuestions.forEach((q) => {
      const chosen = answers[q.id];
      if (!chosen) unanswered++;
      else if (chosen === q.correctOption) correct++;
      else wrong++;
    });

    const rawScore =
      correct * selectedTest.marksPerQuestion - wrong * selectedTest.negativeMarking;
    const score = Math.max(0, Number(rawScore.toFixed(2)));

    const attempt = submitTestAttempt({
      userId: user?.uid || "guest",
      testId: selectedTest.id,
      testTitle: selectedTest.title,
      score,
      totalMarks: testQuestions.length * selectedTest.marksPerQuestion,
      correctCount: correct,
      wrongCount: wrong,
      unansweredCount: unanswered,
      answers,
    });

    setLatestAttempt(attempt);
    setConfirmSubmit(false);
    setPhase("result");
  }, [selectedTest, testQuestions, answers, submitTestAttempt, user]);

  useEffect(() => {
    if (phase !== "running") return;
    if (secondsLeft <= 0) {
      handleFinalSubmit();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, secondsLeft, handleFinalSubmit]);

  const beginExam = () => {
    if (!selectedTest || testQuestions.length === 0) return;
    setAnswers({});
    setMarkedReview({});
    setCurrentIdx(0);
    setConfirmSubmit(false);
    setSecondsLeft(selectedTest.durationMinutes * 60);
    setPhase("running");
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (phase === "instructions" && selectedTest) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
          <span className="rounded-md bg-[#2563EB]/20 px-2.5 py-1 text-[11px] font-semibold text-blue-400">
            Test Instructions
          </span>
          <h1 className="text-lg font-bold text-white">{selectedTest.title}</h1>
          <p className="text-xs leading-relaxed text-slate-300">{selectedTest.instructions}</p>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#060D1A] p-3 text-center text-xs">
            <div>
              <div className="text-slate-400">Questions</div>
              <div className="font-bold text-white">{testQuestions.length}</div>
            </div>
            <div>
              <div className="text-slate-400">Duration</div>
              <div className="font-bold text-white">{selectedTest.durationMinutes}m</div>
            </div>
            <div>
              <div className="text-slate-400">Negative</div>
              <div className="font-bold text-[#D4AF37]">-{selectedTest.negativeMarking}</div>
            </div>
          </div>

          {testQuestions.length === 0 && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              No published questions are assigned to this test yet. Add questions in Admin → Question Bank.
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              onClick={() => setPhase("list")}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-200"
            >
              Cancel
            </button>
            <button
              disabled={testQuestions.length === 0}
              onClick={beginExam}
              className="min-h-[44px] flex-1 rounded-xl bg-[#2563EB] text-xs font-semibold text-white disabled:opacity-40"
            >
              Start Test Now
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "running" && selectedTest && testQuestions.length > 0) {
    const q = testQuestions[currentIdx];
    const chosen = answers[q.id];
    const isMarked = Boolean(markedReview[q.id]);

    return (
      <div className="space-y-4">
        {/* Timer & Progress Header */}
        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] px-4 py-3">
          <span className="text-xs font-bold text-white">
            Q {currentIdx + 1} / {testQuestions.length}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB]/20 px-2.5 py-1 text-xs font-bold text-blue-300">
            <Clock className="h-3.5 w-3.5" /> {formatTime(secondsLeft)}
          </span>
        </div>

        {/* Question Palette */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {testQuestions.map((item, idx) => {
            const ans = answers[item.id];
            const mrk = markedReview[item.id];
            let cls = "border-slate-800 bg-[#0B1324] text-slate-400";
            if (idx === currentIdx) cls = "border-[#2563EB] bg-[#2563EB] text-white";
            else if (mrk) cls = "border-[#D4AF37] bg-[#D4AF37]/20 text-[#D4AF37]";
            else if (ans) cls = "border-emerald-500/50 bg-emerald-500/15 text-emerald-300";

            return (
              <button
                key={item.id}
                onClick={() => setCurrentIdx(idx)}
                className={`h-8 w-8 shrink-0 rounded-lg border text-xs font-bold ${cls}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
              {q.difficulty}
            </span>
            <button
              onClick={() =>
                setMarkedReview((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
              }
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                isMarked ? "text-[#D4AF37]" : "text-slate-400"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              {isMarked ? "Marked" : "Mark for Review"}
            </button>
          </div>

          <div className="text-sm font-semibold leading-relaxed text-white">
            {q.questionText}
          </div>

          <div className="space-y-2.5">
            {(["A", "B", "C", "D"] as const).map((opt) => {
              const text = q[`option${opt}` as keyof typeof q] as string;
              const isSelected = chosen === opt;
              return (
                <button
                  key={opt}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                  className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium ${
                    isSelected
                      ? "border-[#2563EB] bg-[#2563EB]/20 text-white"
                      : "border-slate-800 bg-[#060D1A] text-slate-200 hover:border-slate-600"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                      isSelected ? "bg-[#2563EB] text-white" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {opt}
                  </span>
                  <span>{text}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="min-h-[42px] rounded-xl border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setConfirmSubmit(true)}
              className="min-h-[42px] rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 text-xs font-semibold text-[#D4AF37]"
            >
              Submit
            </button>
            <button
              disabled={currentIdx === testQuestions.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(testQuestions.length - 1, i + 1))}
              className="min-h-[42px] rounded-xl bg-[#2563EB] text-xs font-semibold text-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        {confirmSubmit && (
          <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#0B1324] p-4 space-y-3">
            <div className="text-sm font-bold text-white">Submit Mock Test?</div>
            <p className="text-xs text-slate-400">
              Answered: {Object.keys(answers).length} / {testQuestions.length}. You cannot change answers after submission.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmSubmit(false)}
                className="min-h-[40px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-200"
              >
                Continue Test
              </button>
              <button
                onClick={handleFinalSubmit}
                className="min-h-[40px] flex-1 rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === "result" && latestAttempt && selectedTest) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            Scorecard
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            {latestAttempt.score} / {latestAttempt.totalMarks}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#060D1A] p-3 text-xs">
            <div>
              <div className="text-emerald-400 font-bold">{latestAttempt.correctCount}</div>
              <div className="text-slate-400">Correct</div>
            </div>
            <div>
              <div className="text-red-400 font-bold">{latestAttempt.wrongCount}</div>
              <div className="text-slate-400">Wrong</div>
            </div>
            <div>
              <div className="text-slate-300 font-bold">{latestAttempt.unansweredCount}</div>
              <div className="text-slate-400">Skipped</div>
            </div>
          </div>

          <button
            onClick={() => setPhase("list")}
            className="mt-4 min-h-[44px] w-full rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
          >
            Back to All Tests
          </button>
        </div>

        {/* Detailed Solutions */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white">Answer Key & Explanations</h3>
          {testQuestions.map((q, idx) => {
            const chosen = latestAttempt.answers[q.id];
            const isCorrect = chosen === q.correctOption;
            return (
              <div key={q.id} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">Question {idx + 1}</span>
                  {isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-red-400 font-semibold">
                      <XCircle className="h-3.5 w-3.5" /> {chosen ? `Your Answer: ${chosen}` : "Skipped"}
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-white">{q.questionText}</div>
                <div className="rounded-lg bg-[#060D1A] p-2.5 text-xs text-slate-300">
                  <span className="font-semibold text-emerald-400">
                    Correct Option {q.correctOption}:
                  </span>{" "}
                  {q.explanation}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Test Series List + History
  const myAttempts = attempts.filter((a) => a.userId === (user?.uid || "guest"));

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-base font-bold text-white">Mock Test Series</h1>
        {publishedTests.map((t) => {
          const allowed = canStartTest(user, t);
          return (
            <div
              key={t.id}
              className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    t.isFree ? "bg-emerald-500/15 text-emerald-400" : "bg-[#D4AF37]/15 text-[#D4AF37]"
                  }`}
                >
                  {t.isFree ? "FREE TEST" : `PAID • ₹${t.price}`}
                </span>
                <span className="text-xs text-slate-400">{t.durationMinutes} mins</span>
              </div>

              <div className="text-sm font-bold text-white">{t.title}</div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#060D1A] p-2.5 text-center text-[11px]">
                <div>
                  <span className="text-slate-400 block">Marks</span>
                  <span className="font-semibold text-white">{t.totalMarks}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Duration</span>
                  <span className="font-semibold text-white">{t.durationMinutes}m</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Negative</span>
                  <span className="font-semibold text-white">-{t.negativeMarking}</span>
                </div>
              </div>

              {allowed ? (
                <button
                  onClick={() => {
                    if (!user && !t.isFree) return onRequireLogin();
                    setSelectedTest(t);
                    setPhase("instructions");
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
                >
                  <Play className="h-4 w-4" /> Start Mock Test
                </button>
              ) : (
                <button
                  onClick={user ? onGoToStore : onRequireLogin}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-xs font-semibold text-[#D4AF37]"
                >
                  <Lock className="h-4 w-4" /> {user ? "Unlock in Store" : "Login to Attempt Paid Test"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {myAttempts.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-sm font-bold text-white">Performance History</h2>
          {myAttempts.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-xs"
            >
              <div>
                <div className="font-semibold text-white">{a.testTitle}</div>
                <div className="text-slate-400">
                  {new Date(a.submittedAt).toLocaleDateString()} • {a.correctCount} Correct
                </div>
              </div>
              <div className="font-bold text-[#D4AF37]">
                {a.score}/{a.totalMarks}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
