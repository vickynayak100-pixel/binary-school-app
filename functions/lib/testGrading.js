/**
 * Strips correctOption and explanation before sending questions to a student.
 * Never exposes answer keys in network responses.
 */
function sanitizeQuestionsForStudent(questions) {
  return questions.map((q) => ({
    id: q.id,
    testId: q.testId || null,
    examId: q.examId || null,
    subjectId: q.subjectId,
    chapterId: q.chapterId || null,
    topic: q.topic || null,
    questionText: q.questionText,
    imageUrl: q.imageUrl || null,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    difficulty: q.difficulty,
    tags: q.tags || [],
  }));
}

/**
 * Calculates official mock test score, percentage, accuracy, passing status,
 * and per-question solution breakdown on the trusted backend.
 */
function gradeMockTestAttempt(test, questions, studentAnswers) {
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let totalScore = 0;
  let maxPossibleScore = 0;
  const solutions = [];

  const defaultPos = Number(test.marksPerQuestion ?? 1);
  const defaultNeg = Number(test.negativeMarking ?? 0);
  const defaultUnattempted = Number(test.unattemptedMarks ?? 0);

  for (const q of questions) {
    const pos = Number(q.positiveMarks !== undefined && q.positiveMarks !== null ? q.positiveMarks : defaultPos);
    const neg = Number(q.negativeMarks !== undefined && q.negativeMarks !== null ? q.negativeMarks : defaultNeg);
    maxPossibleScore += pos;

    const chosenRaw = studentAnswers && studentAnswers[q.id];
    const chosen = chosenRaw ? String(chosenRaw).trim().toUpperCase() : null;
    let marksAwarded = defaultUnattempted;
    let isCorrect = false;

    if (!chosen) {
      unansweredCount++;
      totalScore += defaultUnattempted;
    } else if (chosen === q.correctOption) {
      correctCount++;
      isCorrect = true;
      marksAwarded = pos;
      totalScore += pos;
    } else {
      wrongCount++;
      marksAwarded = -neg;
      totalScore -= neg;
    }

    solutions.push({
      questionId: q.id,
      chosenOption: chosen,
      correctOption: q.correctOption,
      explanation: q.explanation || "",
      marksAwarded: Number(marksAwarded.toFixed(2)),
      isCorrect,
    });
  }

  const score = Number(totalScore.toFixed(2));
  const totalMarks = Number(maxPossibleScore.toFixed(2));
  const attemptedCount = correctCount + wrongCount;
  const percentage = totalMarks > 0 ? Number(((score / totalMarks) * 100).toFixed(2)) : 0;
  const accuracy = attemptedCount > 0 ? Number(((correctCount / attemptedCount) * 100).toFixed(2)) : 0;
  const passingPct = Number(test.passingPercentage ?? 40);
  const passed = percentage >= passingPct;

  return {
    score,
    totalMarks,
    percentage,
    accuracy,
    passed,
    correctCount,
    wrongCount,
    unansweredCount,
    solutions,
  };
}

module.exports = {
  sanitizeQuestionsForStudent,
  gradeMockTestAttempt,
};
