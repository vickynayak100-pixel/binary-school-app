import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Clock,
  Grid,
  Lock,
  Play,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { httpsCallable } from "firebase/functions";
import { useAppData } from "../../context/AppDataContext";
import { useAuth } from "../../context/AuthContext";
import { canStartTest } from "../../lib/authGuard";
import { functions, isFirebaseConfigured } from "../../lib/firebase";
import type { GradedSolution, MockTest, Question, TestAttempt } from "../../types";

interface TestsViewProps {
  onRequireLogin: () => void;
  onGoToStore: () => void;
}

const ACTIVE_ATTEMPT_KEY = "bs_active_attempt_v1";

interface ActiveAttemptSession {
  attemptId: string;
  testId: string;
  startedAt: string;
  deadlineAt: string;
  answers: Record<string, "A" | "B" | "C" | "D">;
  markedIds: string[];
  visitedIds: string[];
}

export const TestsView: React.FC<TestsViewProps> = ({ onRequireLogin, onGoToStore }) => {
  const { user } = useAuth();
  const { exams, subjects, tests, questions, attempts, entitlements, submitTestAttempt } =
    useAppData();

  const [selectedTest, setSelectedTest] = useState<MockTest | null>(null);
  const [phase, setPhase] = useState<"list" | "instructions" | "running" | "result">("list");

  // Filters on Mock Test Home
  const [search, setSearch] = useState("");
  const [filterExam, setFilterExam] = useState("all");
  const [filterAccess, setFilterAccess] = useState<"all" | "free" | "paid">("all");
  const [historyExamFilter, setHistoryExamFilter] = useState("all");

  // Active Attempt State
  const [activeSession, setActiveSession] = useState<ActiveAttemptSession | null>(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_ATTEMPT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [liveQuestions, setLiveQuestions] = useState<Omit<Question, "correctOption" | "explanation">[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showPalette, setShowPalette] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [latestAttempt, setLatestAttempt] = useState<TestAttempt | null>(null);
  const [reviewFilter, setReviewFilter] = useState<"all" | "correct" | "incorrect" | "unattempted" | "marked">("all");
  const [serverError, setServerError] = useState<string | null>(null);

  const publishedTests = tests.filter((t) => t.status === "published");
  const myAttempts = useMemo(
    () => attempts.filter((a) => a.userId === (user?.uid || "guest")),
    [attempts, user]
  );

  const hasTestEntitlement = (test: MockTest) => {
    if (test.isFree) return true;
    if (
      entitlements.some(
        (e) => e.status === "active" && (e.resourceId === test.id)
      )
    ) {
      return true;
    }
    return canStartTest(user, test);
  };

  const getTestQuestions = useCallback(
    (testId: string) =>
      questions.filter((q) => q.status === "published" && q.testId === testId),
    [questions]
  );

  const testQuestions = useMemo(() => {
    if (!selectedTest) return [];
    if (liveQuestions.length > 0) return liveQuestions;
    return getTestQuestions(selectedTest.id);
  }, [selectedTest, liveQuestions, getTestQuestions]);

  // Persist active session for timer & refresh resilience
  useEffect(() => {
    if (activeSession) {
      localStorage.setItem(ACTIVE_ATTEMPT_KEY, JSON.stringify(activeSession));
    } else {
      localStorage.removeItem(ACTIVE_ATTEMPT_KEY);
    }
  }, [activeSession]);

  const handleFinalSubmit = useCallback(
    async (isAuto = false) => {
      if (!selectedTest || !activeSession) return;

      const timeUsedSeconds = Math.max(
        1,
        Math.round((Date.now() - Date.parse(activeSession.startedAt)) / 1000)
      );

      if (isFirebaseConfigured && functions) {
        try {
          const call = httpsCallable<
            { testId: string; attemptId: string; answers: Record<string, string> },
            TestAttempt
          >(functions, "submitMockTest");
          const res = await call({
            testId: selectedTest.id,
            attemptId: activeSession.attemptId,
            answers: activeSession.answers,
          });
          setLatestAttempt(res.data);
          setActiveSession(null);
          setConfirmSubmit(false);
          setPhase("result");
          return;
        } catch (err) {
          setServerError(err instanceof Error ? err.message : "Failed to submit test.");
          return;
        }
      }

      // Demo Mode Grading (mirrors backend gradeMockTestAttempt)
      const fullQs = getTestQuestions(selectedTest.id);
      let correct = 0;
      let wrong = 0;
      let unanswered = 0;
      let totalScore = 0;
      let maxScore = 0;
      const solutions: GradedSolution[] = [];

      const pos = Number(selectedTest.marksPerQuestion || 1);
      const neg = Number(selectedTest.negativeMarking || 0);
      const unatt = Number(selectedTest.unattemptedMarks || 0);

      fullQs.forEach((q) => {
        maxScore += pos;
        const chosen = activeSession.answers[q.id] || null;
        let marksAwarded = unatt;
        let isCorrect = false;

        if (!chosen) {
          unanswered++;
          totalScore += unatt;
        } else if (chosen === q.correctOption) {
          correct++;
          isCorrect = true;
          marksAwarded = pos;
          totalScore += pos;
        } else {
          wrong++;
          marksAwarded = -neg;
          totalScore -= neg;
        }

        solutions.push({
          questionId: q.id,
          chosenOption: chosen,
          correctOption: q.correctOption,
          explanation: q.explanation,
          marksAwarded: Number(marksAwarded.toFixed(2)),
          isCorrect,
        });
      });

      const score = Number(totalScore.toFixed(2));
      const totalMarks = Number(maxScore.toFixed(2));
      const attempted = correct + wrong;
      const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;
      const accuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(2)) : 0;
      const passed = percentage >= Number(selectedTest.passingPercentage ?? 40);

      const prevCount = myAttempts.filter((a) => a.testId === selectedTest.id).length;

      const attempt = submitTestAttempt({
        userId: user?.uid || "guest",
        userName: user?.name || "Guest",
        testId: selectedTest.id,
        examId: selectedTest.examId,
        subjectId: selectedTest.subjectId,
        testTitle: selectedTest.title,
        attemptNumber: prevCount + 1,
        status: isAuto ? "AUTO_SUBMITTED" : "EVALUATED",
        startedAt: activeSession.startedAt,
        deadlineAt: activeSession.deadlineAt,
        timeUsedSeconds,
        score,
        totalMarks,
        percentage,
        accuracy,
        passed,
        correctCount: correct,
        wrongCount: wrong,
        unansweredCount: unanswered,
        markedQuestionIds: activeSession.markedIds,
        answers: activeSession.answers,
        solutions,
      });

      setLatestAttempt(attempt);
      setActiveSession(null);
      setConfirmSubmit(false);
      setPhase("result");
    },
    [selectedTest, activeSession, getTestQuestions, myAttempts, submitTestAttempt, user]
  );

  // Authoritative deadline countdown (immune to page refresh)
  useEffect(() => {
    if (phase !== "running" || !activeSession) return;

    const updateTick = () => {
      const remaining = Math.max(
        0,
        Math.floor((Date.parse(activeSession.deadlineAt) - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        handleFinalSubmit(true);
      }
    };

    updateTick();
    const timer = setInterval(updateTick, 1000);
    return () => clearInterval(timer);
  }, [phase, activeSession, handleFinalSubmit]);

  const beginOrResumeExam = async (test: MockTest) => {
    setServerError(null);

    if (isFirebaseConfigured && functions) {
      try {
        const call = httpsCallable<
          { testId: string },
          { attempt: TestAttempt; questions: Omit<Question, "correctOption" | "explanation">[] }
        >(functions, "startMockTest");
        const res = await call({ testId: test.id });
        setLiveQuestions(res.data.questions);
        setActiveSession({
          attemptId: res.data.attempt.id,
          testId: test.id,
          startedAt: res.data.attempt.startedAt || new Date().toISOString(),
          deadlineAt: res.data.attempt.deadlineAt || new Date(Date.now() + test.durationMinutes * 60000).toISOString(),
          answers: res.data.attempt.answers || {},
          markedIds: res.data.attempt.markedQuestionIds || [],
          visitedIds: [res.data.questions[0]?.id].filter(Boolean) as string[],
        });
        setCurrentIdx(0);
        setPhase("running");
        return;
      } catch (err) {
        setServerError(err instanceof Error ? err.message : "Could not start test.");
        return;
      }
    }

    const qs = getTestQuestions(test.id);
    if (qs.length === 0) return;

    if (activeSession && activeSession.testId === test.id && Date.parse(activeSession.deadlineAt) > Date.now()) {
      setLiveQuestions([]);
      setCurrentIdx(0);
      setPhase("running");
      return;
    }

    const nowMs = Date.now();
    setLiveQuestions([]);
    setActiveSession({
      attemptId: `att-${nowMs}`,
      testId: test.id,
      startedAt: new Date(nowMs).toISOString(),
      deadlineAt: new Date(nowMs + test.durationMinutes * 60 * 1000).toISOString(),
      answers: {},
      markedIds: [],
      visitedIds: [qs[0].id],
    });
    setCurrentIdx(0);
    setConfirmSubmit(false);
    setPhase("running");
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  /* ---------------------------------------------------------
     INSTRUCTIONS SCREEN
     --------------------------------------------------------- */
  if (phase === "instructions" && selectedTest) {
    const qs = getTestQuestions(selectedTest.id);
    const prevCount = myAttempts.filter((a) => a.testId === selectedTest.id).length;
    const maxAtt = selectedTest.maxAttempts || 0;
    const remainingAttempts = maxAtt > 0 ? Math.max(0, maxAtt - prevCount) : null;
    const isResumable = Boolean(
      activeSession && activeSession.testId === selectedTest.id && Date.parse(activeSession.deadlineAt) > Date.now()
    );

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 space-y-3">
          <span className="rounded-md bg-[#2563EB]/20 px-2.5 py-1 text-[11px] font-semibold text-blue-400">
            Test Instructions
          </span>
          <h1 className="text-lg font-bold text-white">{selectedTest.title}</h1>
          <p className="text-xs leading-relaxed text-slate-300">{selectedTest.instructions}</p>

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#060D1A] p-3 text-xs sm:grid-cols-4">
            <div><span className="text-slate-400 block">Questions</span><strong className="text-white">{qs.length}</strong></div>
            <div><span className="text-slate-400 block">Duration</span><strong className="text-white">{selectedTest.durationMinutes} mins</strong></div>
            <div><span className="text-slate-400 block">Marking</span><strong className="text-emerald-400">+{selectedTest.marksPerQuestion} / -{selectedTest.negativeMarking}</strong></div>
            <div><span className="text-slate-400 block">Passing</span><strong className="text-[#D4AF37]">{selectedTest.passingPercentage ?? 40}%</strong></div>
          </div>

          {remainingAttempts !== null && (
            <div className="text-xs text-slate-400">
              Attempts remaining: <strong className="text-white">{remainingAttempts}</strong> of {maxAtt}
            </div>
          )}

          {serverError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
              {serverError}
            </div>
          )}

          {qs.length === 0 && !isFirebaseConfigured && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              No published questions assigned to this test yet. Add questions in Admin → Question Bank.
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button onClick={() => setPhase("list")} className="min-h-[44px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-200">
              Back
            </button>
            <button
              disabled={(qs.length === 0 && !isFirebaseConfigured) || remainingAttempts === 0}
              onClick={() => beginOrResumeExam(selectedTest)}
              className="min-h-[44px] flex-1 rounded-xl bg-[#2563EB] text-xs font-semibold text-white disabled:opacity-40"
            >
              {isResumable ? "Resume Test" : "Start Test"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------
     RUNNING TEST INTERFACE
     --------------------------------------------------------- */
  if (phase === "running" && selectedTest && activeSession && testQuestions.length > 0) {
    const q = testQuestions[currentIdx];
    const chosen = activeSession.answers[q.id];
    const isMarked = activeSession.markedIds.includes(q.id);
    const nearExpiry = secondsLeft <= 300;
    const criticalExpiry = secondsLeft <= 60;

    const answeredCount = Object.keys(activeSession.answers).length;
    const markedCount = activeSession.markedIds.length;
    const unansweredCount = testQuestions.length - answeredCount;

    const selectOption = (opt: "A" | "B" | "C" | "D") => {
      setActiveSession((prev) =>
        prev
          ? {
              ...prev,
              answers: { ...prev.answers, [q.id]: opt },
              visitedIds: prev.visitedIds.includes(q.id) ? prev.visitedIds : [...prev.visitedIds, q.id],
            }
          : prev
      );
    };

    const clearResponse = () => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        const next = { ...prev.answers };
        delete next[q.id];
        return { ...prev, answers: next };
      });
    };

    const toggleMark = () => {
      setActiveSession((prev) => {
        if (!prev) return prev;
        const exists = prev.markedIds.includes(q.id);
        return {
          ...prev,
          markedIds: exists ? prev.markedIds.filter((id) => id !== q.id) : [...prev.markedIds, q.id],
        };
      });
    };

    const goToQuestion = (idx: number) => {
      const targetQ = testQuestions[idx];
      if (targetQ) {
        setActiveSession((prev) =>
          prev && !prev.visitedIds.includes(targetQ.id)
            ? { ...prev, visitedIds: [...prev.visitedIds, targetQ.id] }
            : prev
        );
      }
      setCurrentIdx(idx);
      setShowPalette(false);
    };

    return (
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] px-3.5 py-2.5">
          <div className="min-w-0 pr-2">
            <div className="truncate text-xs font-bold text-white">{selectedTest.title}</div>
            <div className="text-[11px] text-slate-400">Question {currentIdx + 1} of {testQuestions.length}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                criticalExpiry
                  ? "bg-red-500/20 text-red-300"
                  : nearExpiry
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-[#2563EB]/20 text-blue-300"
              }`}
            >
              <Clock className="h-3.5 w-3.5" /> {formatTime(secondsLeft)}
            </span>
            <button
              onClick={() => setShowPalette(!showPalette)}
              aria-label="Toggle Question Palette"
              className="rounded-lg border border-slate-700 p-1.5 text-slate-200"
            >
              <Grid className="h-4 w-4" />
            </button>
          </div>
        </div>

        {nearExpiry && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            {criticalExpiry ? "Less than 1 minute remaining! Test will auto-submit." : "Less than 5 minutes remaining."}
          </div>
        )}

        {/* Question Palette Drawer */}
        {showPalette && (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3 text-xs">
            <div className="flex justify-between font-bold text-white">
              <span>Question Palette</span>
              <span className="text-slate-400">Ans: {answeredCount} • Marked: {markedCount} • Left: {unansweredCount}</span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {testQuestions.map((item, idx) => {
                const ans = Boolean(activeSession.answers[item.id]);
                const mrk = activeSession.markedIds.includes(item.id);
                const visited = activeSession.visitedIds.includes(item.id);
                let style = "border-slate-700 bg-slate-800/60 text-slate-400"; // Not Visited (Gray)
                let stateLabel = "Not Visited";
                if (mrk && ans) { style = "border-purple-400 bg-purple-500/30 text-purple-200"; stateLabel = "Answered & Marked"; }
                else if (mrk) { style = "border-purple-500 bg-purple-500/20 text-purple-300"; stateLabel = "Marked"; }
                else if (ans) { style = "border-emerald-500 bg-emerald-500/20 text-emerald-300"; stateLabel = "Answered"; }
                else if (visited) { style = "border-red-500/60 bg-red-500/15 text-red-300"; stateLabel = "Not Answered"; }
                if (idx === currentIdx) style += " ring-2 ring-[#2563EB]";
                return (
                  <button
                    key={item.id}
                    onClick={() => goToQuestion(idx)}
                    title={`Q${idx + 1}: ${stateLabel}`}
                    className={`min-h-[36px] rounded-lg border text-xs font-bold ${style}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
              <span>Gray: Not Visited</span>
              <span className="text-red-300">Red: Not Answered</span>
              <span className="text-emerald-300">Green: Answered</span>
              <span className="text-purple-300">Purple: Marked</span>
            </div>
          </div>
        )}

        {/* Question Card */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
              {q.difficulty}
            </span>
            <button
              onClick={toggleMark}
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                isMarked ? "text-purple-300" : "text-slate-400"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              {isMarked ? "Marked for Review" : "Mark for Review"}
            </button>
          </div>

          <div className="whitespace-pre-wrap text-sm font-semibold leading-relaxed text-white">
            {q.questionText}
          </div>

          <div className="space-y-2.5">
            {(["A", "B", "C", "D"] as const).map((opt) => {
              const text = q[`option${opt}` as keyof typeof q] as string;
              const isSelected = chosen === opt;
              return (
                <button
                  key={opt}
                  onClick={() => selectOption(opt)}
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

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              disabled={currentIdx === 0}
              onClick={() => goToQuestion(currentIdx - 1)}
              className="min-h-[40px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={clearResponse}
              className="min-h-[40px] rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-300"
            >
              Clear
            </button>
            {currentIdx < testQuestions.length - 1 ? (
              <button
                onClick={() => goToQuestion(currentIdx + 1)}
                className="min-h-[40px] flex-1 rounded-xl bg-[#2563EB] text-xs font-semibold text-white"
              >
                Save & Next
              </button>
            ) : (
              <button
                onClick={() => setConfirmSubmit(true)}
                className="min-h-[40px] flex-1 rounded-xl bg-[#00B894] text-xs font-semibold text-slate-950"
              >
                Submit Test
              </button>
            )}
          </div>
        </div>

        {confirmSubmit && (
          <div className="rounded-2xl border border-[#D4AF37]/40 bg-[#0B1324] p-4 space-y-3 text-xs">
            <div className="text-sm font-bold text-white">Submit your test?</div>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#060D1A] p-2.5 text-center">
              <div><span className="text-emerald-400 font-bold block">{answeredCount}</span>Answered</div>
              <div><span className="text-red-400 font-bold block">{unansweredCount}</span>Unanswered</div>
              <div><span className="text-purple-300 font-bold block">{markedCount}</span>Marked</div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setConfirmSubmit(false)} className="min-h-[40px] flex-1 rounded-xl border border-slate-700 font-semibold text-slate-200">
                Continue Test
              </button>
              <button onClick={() => handleFinalSubmit(false)} className="min-h-[40px] flex-1 rounded-xl bg-[#2563EB] font-semibold text-white">
                Submit Now
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------------------------------------------------------
     RESULT SCREEN
     --------------------------------------------------------- */
  if (phase === "result" && latestAttempt && selectedTest) {
    const fullQs = getTestQuestions(selectedTest.id);
    const sols = latestAttempt.solutions || [];
    const filteredSols = sols.filter((s) => {
      if (reviewFilter === "correct") return s.isCorrect;
      if (reviewFilter === "incorrect") return !s.isCorrect && s.chosenOption !== null;
      if (reviewFilter === "unattempted") return s.chosenOption === null;
      if (reviewFilter === "marked") return latestAttempt.markedQuestionIds?.includes(s.questionId);
      return true;
    });

    const prevCount = myAttempts.filter((a) => a.testId === selectedTest.id).length;
    const canRetake =
      !selectedTest.maxAttempts || prevCount < selectedTest.maxAttempts;

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-5 text-center space-y-3">
          <span
            className={`inline-block rounded-md px-2.5 py-1 text-[11px] font-semibold ${
              latestAttempt.passed ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-300"
            }`}
          >
            {latestAttempt.passed ? "PASSED" : "NEEDS IMPROVEMENT"} • {latestAttempt.status || "EVALUATED"}
          </span>
          <div className="text-3xl font-bold text-white">
            {latestAttempt.score} / {latestAttempt.totalMarks}
          </div>
          <div className="text-xs text-slate-400">
            Percentage: <strong className="text-white">{latestAttempt.percentage ?? 0}%</strong> • Accuracy:{" "}
            <strong className="text-[#D4AF37]">{latestAttempt.accuracy ?? 0}%</strong>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#060D1A] p-3 text-xs">
            <div><div className="font-bold text-emerald-400">{latestAttempt.correctCount}</div><div className="text-slate-400">Correct</div></div>
            <div><div className="font-bold text-red-400">{latestAttempt.wrongCount}</div><div className="text-slate-400">Incorrect</div></div>
            <div><div className="font-bold text-slate-300">{latestAttempt.unansweredCount}</div><div className="text-slate-400">Unattempted</div></div>
          </div>

          <div className="flex gap-2">
            <button onClick={() => setPhase("list")} className="min-h-[42px] flex-1 rounded-xl border border-slate-700 text-xs font-semibold text-slate-200">
              All Tests
            </button>
            {canRetake && (
              <button onClick={() => setPhase("instructions")} className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] text-xs font-semibold text-white">
                <RotateCcw className="h-3.5 w-3.5" /> Retake Test
              </button>
            )}
          </div>
        </div>

        {(selectedTest.showCorrectAnswers ?? true) && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Question Review</h3>
              <select
                value={reviewFilter}
                onChange={(e) => setReviewFilter(e.target.value as typeof reviewFilter)}
                className="rounded-lg border border-slate-800 bg-[#0B1324] px-2.5 py-1 text-xs text-slate-200"
              >
                <option value="all">All ({sols.length})</option>
                <option value="correct">Correct</option>
                <option value="incorrect">Incorrect</option>
                <option value="unattempted">Unattempted</option>
                <option value="marked">Marked</option>
              </select>
            </div>

            {filteredSols.map((sol, idx) => {
              const qObj = fullQs.find((fq) => fq.id === sol.questionId);
              return (
                <div key={sol.questionId} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-300">Q{idx + 1} • Marks: {sol.marksAwarded}</span>
                    {sol.isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle2 className="h-3.5 w-3.5" /> Correct</span>
                    ) : sol.chosenOption ? (
                      <span className="inline-flex items-center gap-1 text-red-400 font-semibold"><XCircle className="h-3.5 w-3.5" /> Your Answer: {sol.chosenOption}</span>
                    ) : (
                      <span className="text-slate-400 font-semibold">Unattempted</span>
                    )}
                  </div>
                  {qObj && <div className="whitespace-pre-wrap font-semibold text-white">{qObj.questionText}</div>}
                  <div className="rounded-lg bg-[#060D1A] p-2.5 text-slate-300">
                    <strong className="text-emerald-400">Correct Option {sol.correctOption}:</strong>{" "}
                    {(selectedTest.showExplanations ?? true) ? sol.explanation : "Explanations hidden by test settings."}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* ---------------------------------------------------------
     MOCK TEST HOME + HISTORY
     --------------------------------------------------------- */
  const filteredTests = publishedTests.filter((t) => {
    if (filterExam !== "all" && t.examId !== filterExam) return false;
    if (filterAccess === "free" && !t.isFree) return false;
    if (filterAccess === "paid" && t.isFree) return false;
    if (search.trim() && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const filteredHistory = myAttempts.filter((a) => {
    if (historyExamFilter !== "all" && a.examId !== historyExamFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h1 className="text-base font-bold text-white">Mock Tests</h1>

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

        <div className="grid grid-cols-2 gap-2">
          <select value={filterExam} onChange={(e) => setFilterExam(e.target.value)} className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200">
            <option value="all">All Exams</option>
            {exams.filter((e) => e.status === "published").map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
          </select>
          <select value={filterAccess} onChange={(e) => setFilterAccess(e.target.value as "all" | "free" | "paid")} className="min-h-[38px] rounded-xl border border-slate-800 bg-[#0B1324] px-2.5 text-xs text-slate-200">
            <option value="all">All (Free & Paid)</option>
            <option value="free">Free Tests</option>
            <option value="paid">Premium Tests</option>
          </select>
        </div>

        {filteredTests.map((t) => {
          const allowed = hasTestEntitlement(t);
          const qCount = getTestQuestions(t.id).length;
          const examName = exams.find((e) => e.id === t.examId)?.name || "Exam";
          const subName = subjects.find((s) => s.id === t.subjectId)?.name;
          const isResumable = Boolean(
            activeSession && activeSession.testId === t.id && Date.parse(activeSession.deadlineAt) > Date.now()
          );

          return (
            <div key={t.id} className="rounded-2xl border border-slate-800 bg-[#0B1324] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                  {examName}{subName ? ` • ${subName}` : ""}
                </span>
                <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${t.isFree ? "bg-emerald-500/15 text-emerald-400" : "bg-[#D4AF37]/15 text-[#D4AF37]"}`}>
                  {t.isFree ? "FREE" : `₹${t.price}`}
                </span>
              </div>

              <div className="text-sm font-bold text-white">{t.title}</div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#060D1A] p-2.5 text-center text-[11px]">
                <div><span className="text-slate-400 block">Questions</span><span className="font-semibold text-white">{qCount}</span></div>
                <div><span className="text-slate-400 block">Duration</span><span className="font-semibold text-white">{t.durationMinutes}m</span></div>
                <div><span className="text-slate-400 block">Marks</span><span className="font-semibold text-white">{t.totalMarks}</span></div>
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
                  <Play className="h-4 w-4" /> {isResumable ? "Resume Test" : "Start Test"}
                </button>
              ) : (
                <button
                  onClick={user ? onGoToStore : onRequireLogin}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-xs font-semibold text-[#D4AF37]"
                >
                  <Lock className="h-4 w-4" /> {user ? `Buy Test (₹${t.price})` : "Login to Unlock Paid Test"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* My Test History */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">My Test History</h2>
          <select value={historyExamFilter} onChange={(e) => setHistoryExamFilter(e.target.value)} className="rounded-lg border border-slate-800 bg-[#0B1324] px-2 py-1 text-[11px] text-slate-300">
            <option value="all">All Exams</option>
            {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
          </select>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0B1324] p-4 text-center text-xs text-slate-400">
            No completed test attempts yet.
          </div>
        ) : (
          filteredHistory.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                const t = tests.find((x) => x.id === a.testId);
                if (t) {
                  setSelectedTest(t);
                  setLatestAttempt(a);
                  setPhase("result");
                }
              }}
              className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#0B1324] p-3.5 text-left text-xs hover:border-[#2563EB]"
            >
              <div>
                <div className="font-semibold text-white">{a.testTitle}</div>
                <div className="text-slate-400">
                  Attempt #{a.attemptNumber || 1} • {new Date(a.submittedAt).toLocaleDateString()} • {a.accuracy ?? 0}% Acc
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-[#D4AF37]">{a.score}/{a.totalMarks}</div>
                <div className="text-[10px] text-blue-400">View Result →</div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
