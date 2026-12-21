import { randomUUID } from 'node:crypto';
import type {
  BreakdownStat,
  QuestionEvaluation,
  QuizResult,
  StoredQuiz,
  SubmittedAnswerMap,
} from '../src/types.js';
import { validateAndCompareAnswer } from './answerValidator.js';

function getPerformanceStatus(percentage: number): string {
  if (percentage >= 90) return 'Excellent';
  if (percentage >= 75) return 'Proficient';
  if (percentage >= 60) return 'Satisfactory';
  if (percentage >= 40) return 'Needs Review';
  return 'Requires Practice';
}

function buildBreakdown(
  reviews: QuestionEvaluation[],
  field: 'type' | 'difficulty',
  labelMap: Record<string, string>
): BreakdownStat[] {
  const buckets = new Map<string, { total: number; correct: number }>();

  for (const item of reviews) {
    const key = item[field];
    const current = buckets.get(key) ?? { total: 0, correct: 0 };
    current.total += 1;
    if (item.is_correct) current.correct += 1;
    buckets.set(key, current);
  }

  return Array.from(buckets.entries()).map(([key, counts]) => ({
    key,
    label: labelMap[key] ?? key,
    total: counts.total,
    correct: counts.correct,
    accuracy: counts.total > 0 ? Math.round((counts.correct / counts.total) * 100) : 0,
  }));
}

export function evaluateQuiz(quiz: StoredQuiz, answers: SubmittedAnswerMap): QuizResult {
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const reviews: QuestionEvaluation[] = quiz.questions.map((question) => {
    const rawSubmitted = answers[String(question.id)];
    const { isUnanswered, isCorrect, normalizedUserAnswer } = validateAndCompareAnswer(
      question,
      rawSubmitted
    );

    if (isUnanswered) {
      unansweredCount += 1;
    } else if (isCorrect) {
      correctCount += 1;
    } else {
      incorrectCount += 1;
    }

    return {
      id: question.id,
      type: question.type,
      question: question.question,
      options: question.options,
      difficulty: question.difficulty,
      difficulty_reason: question.difficulty_reason,
      user_answer: normalizedUserAnswer,
      correct_answer: question.correct_answer,
      is_correct: isCorrect,
      is_unanswered: isUnanswered,
      explanation: question.explanation,
      source_excerpt: question.source_excerpt,
    };
  });

  const totalQuestions = quiz.questions.length;
  const percentage =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(1)) : 0;

  const byType = buildBreakdown(reviews, 'type', {
    mcq: 'MCQ',
    true_false: 'True / False',
    fill_blank: 'Fill in the Blank',
  });

  const byDifficulty = buildBreakdown(reviews, 'difficulty', {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
  });

  return {
    quiz_id: quiz.id,
    attempt_id: randomUUID().slice(0, 8),
    title: quiz.title,
    topic: quiz.topic,
    submitted_at: new Date().toISOString(),
    total_questions: totalQuestions,
    correct_answers: correctCount,
    incorrect_answers: incorrectCount,
    unanswered_questions: unansweredCount,
    total_marks: correctCount,
    percentage,
    performance_status: getPerformanceStatus(percentage),
    by_type: byType,
    by_difficulty: byDifficulty,
    reviews,
  };
}
