/**
 * Strips correctOption and explanation before sending questions to a student.
 */
function sanitizeQuestionsForStudent(questions) {
  return questions.map((q) => ({
    id: q.id,
    testId: q.testId,
    subjectId: q.subjectId,
    chapterId: q.chapterId,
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
 * Calculates official mock test score and solution breakdown on the server.
 */
function gradeMockTestAttempt(test, questions, studentAnswers) {
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const solutions = [];

  for (const q of questions) {
    const chosen = studentAnswers && studentAnswers[q.id] ? String(studentAnswers[q.id]).toUpperCase() : null;
    if (!chosen) {
      unansweredCount++;
    } else if (chosen === q.correctOption) {
      correctCount++;
    } else {
      wrongCount++;
    }

    solutions.push({
      questionId: q.id,
      chosenOption: chosen,
      correctOption: q.correctOption,
      explanation: q.explanation || "",
      isCorrect: chosen === q.correctOption,
    });
  }

  const marksPerQ = Number(test.marksPerQuestion || 1);
  const negMark = Number(test.negativeMarking || 0);
  const rawScore = correctCount * marksPerQ - wrongCount * negMark;
  const score = Math.max(0, Number(rawScore.toFixed(2)));
  const totalMarks = questions.length * marksPerQ;

  return {
    score,
    totalMarks,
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
