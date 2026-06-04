function gradeMCQ(questions, mcqAnswers) {
  let score = 0;

  const mcqQuestions = questions.filter((q) => q.type === 'mcq');

  for (const q of mcqQuestions) {
    const studentAnswer = mcqAnswers.find((a) => a.questionId.toString() === q._id.toString());

    if (studentAnswer && studentAnswer.selected === q.correctAnswer) {
      score += q.marks;
    }
  }

  return score;
}

module.exports = { gradeMCQ };
