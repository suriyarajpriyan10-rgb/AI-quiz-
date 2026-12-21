import fs from 'node:fs';
import path from 'node:path';
import type {
  BreakdownStat,
  DashboardStats,
  DifficultyLevel,
  PublicQuiz,
  QuestionType,
  QuizHistoryItem,
  QuizResult,
  StoredQuiz,
} from '../src/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const QUIZZES_FILE = path.join(DATA_DIR, 'quizzes.json');
export const RESULTS_FILE = path.join(DATA_DIR, 'results.json');

function ensureStorageFiles(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(QUIZZES_FILE)) {
    atomicWriteJson(QUIZZES_FILE, []);
  }
  if (!fs.existsSync(RESULTS_FILE)) {
    atomicWriteJson(RESULTS_FILE, []);
  }
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonArray<T>(filePath: string): T[] {
  ensureStorageFiles();
  try {
    const raw = fs.readFileSync(filePath, 'utf-8').trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function initStorage(): void {
  ensureStorageFiles();
}

export function saveQuiz(quiz: StoredQuiz): StoredQuiz {
  const quizzes = readJsonArray<StoredQuiz>(QUIZZES_FILE);
  quizzes.unshift(quiz);
  atomicWriteJson(QUIZZES_FILE, quizzes);
  return quiz;
}

export function getStoredQuizById(quizId: string): StoredQuiz | null {
  const quizzes = readJsonArray<StoredQuiz>(QUIZZES_FILE);
  return quizzes.find((q) => q.id === quizId) ?? null;
}

/**
 * Returns a quiz with correct answers, difficulty reasoning, and explanations
 * strictly removed so answers are never exposed before submission.
 */
export function stripQuizAnswers(quiz: StoredQuiz): PublicQuiz {
  return {
    id: quiz.id,
    title: quiz.title,
    topic: quiz.topic,
    created_at: quiz.created_at,
    question_count: quiz.question_count,
    metadata: quiz.metadata,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      type: q.type,
      question: q.question,
      ...(q.options ? { options: q.options } : {}),
      difficulty: q.difficulty,
    })),
  };
}

export function getPublicQuizById(quizId: string): PublicQuiz | null {
  const stored = getStoredQuizById(quizId);
  if (!stored) return null;
  return stripQuizAnswers(stored);
}

export function deleteQuizById(quizId: string): boolean {
  const quizzes = readJsonArray<StoredQuiz>(QUIZZES_FILE);
  const nextQuizzes = quizzes.filter((q) => q.id !== quizId);
  if (nextQuizzes.length === quizzes.length) return false;
  atomicWriteJson(QUIZZES_FILE, nextQuizzes);

  const results = readJsonArray<QuizResult>(RESULTS_FILE);
  const nextResults = results.filter((r) => r.quiz_id !== quizId);
  atomicWriteJson(RESULTS_FILE, nextResults);
  return true;
}

export function saveQuizResult(result: QuizResult): QuizResult {
  const results = readJsonArray<QuizResult>(RESULTS_FILE);
  results.unshift(result);
  atomicWriteJson(RESULTS_FILE, results);
  return result;
}

export function getLatestResultForQuiz(quizId: string): QuizResult | null {
  const results = readJsonArray<QuizResult>(RESULTS_FILE);
  return results.find((r) => r.quiz_id === quizId) ?? null;
}

export function listQuizHistory(): QuizHistoryItem[] {
  const quizzes = readJsonArray<StoredQuiz>(QUIZZES_FILE);
  const results = readJsonArray<QuizResult>(RESULTS_FILE);

  const resultsByQuiz = new Map<string, QuizResult[]>();
  for (const r of results) {
    const arr = resultsByQuiz.get(r.quiz_id) ?? [];
    arr.push(r);
    resultsByQuiz.set(r.quiz_id, arr);
  }

  return quizzes.map((q) => {
    const attempts = resultsByQuiz.get(q.id) ?? [];
    const latest = attempts[0] ?? null;
    const typeSet = new Set<QuestionType>(q.questions.map((item) => item.type));
    const diffSet = new Set<DifficultyLevel>(q.questions.map((item) => item.difficulty));

    return {
      id: q.id,
      title: q.title,
      topic: q.topic,
      created_at: q.created_at,
      question_count: q.question_count,
      question_types: Array.from(typeSet),
      difficulties: Array.from(diffSet),
      source_type: q.metadata.source_type,
      filename: q.metadata.filename,
      latest_score: latest ? latest.percentage : null,
      latest_status: latest ? latest.performance_status : null,
      attempts: attempts.length,
    };
  });
}

export function buildExportPayload(quiz: StoredQuiz) {
  const latestResult = getLatestResultForQuiz(quiz.id);
  return {
    exported_at: new Date().toISOString(),
    quiz_id: quiz.id,
    title: quiz.title,
    topic: quiz.topic,
    created_at: quiz.created_at,
    metadata: quiz.metadata,
    total_questions: quiz.question_count,
    questions: quiz.questions,
    answer_key: quiz.questions.map((q) => ({
      id: q.id,
      type: q.type,
      correct_answer: q.correct_answer,
      difficulty: q.difficulty,
      explanation: q.explanation,
    })),
    latest_evaluation: latestResult
      ? {
          submitted_at: latestResult.submitted_at,
          correct_answers: latestResult.correct_answers,
          incorrect_answers: latestResult.incorrect_answers,
          unanswered_questions: latestResult.unanswered_questions,
          percentage: latestResult.percentage,
          performance_status: latestResult.performance_status,
        }
      : null,
  };
}

export function getRecommendedDifficulty(): {
  difficulty: DifficultyLevel;
  note: string;
} {
  const results = readJsonArray<QuizResult>(RESULTS_FILE);
  if (results.length === 0) {
    return {
      difficulty: 'medium',
      note: 'No previous evaluations found; defaulting to medium difficulty.',
    };
  }
  const recent = results.slice(0, 3);
  const avg = recent.reduce((sum, r) => sum + r.percentage, 0) / recent.length;
  if (avg >= 80) {
    return {
      difficulty: 'hard',
      note: `Recent average is ${avg.toFixed(0)}%; adapted upward to Hard.`,
    };
  }
  if (avg >= 55) {
    return {
      difficulty: 'medium',
      note: `Recent average is ${avg.toFixed(0)}%; maintained at Medium.`,
    };
  }
  return {
    difficulty: 'easy',
    note: `Recent average is ${avg.toFixed(0)}%; adapted to Easy to reinforce fundamentals.`,
  };
}

export function getDashboardStats(): DashboardStats {
  const quizzes = readJsonArray<StoredQuiz>(QUIZZES_FILE);
  const results = readJsonArray<QuizResult>(RESULTS_FILE);

  const totalQuizzes = quizzes.length;
  const totalQuestions = quizzes.reduce((acc, q) => acc + q.question_count, 0);
  const completedAttempts = results.length;

  const averageScore =
    completedAttempts > 0
      ? Number(
          (results.reduce((acc, r) => acc + r.percentage, 0) / completedAttempts).toFixed(1)
        )
      : null;

  const bestScore =
    completedAttempts > 0
      ? Number(Math.max(...results.map((r) => r.percentage)).toFixed(1))
      : null;

  // Score distribution buckets
  const distBuckets = [
    { range: '0-39%', min: 0, max: 39.99, count: 0 },
    { range: '40-59%', min: 40, max: 59.99, count: 0 },
    { range: '60-74%', min: 60, max: 74.99, count: 0 },
    { range: '75-89%', min: 75, max: 89.99, count: 0 },
    { range: '90-100%', min: 90, max: 100, count: 0 },
  ];
  for (const r of results) {
    const bucket = distBuckets.find((b) => r.percentage >= b.min && r.percentage <= b.max);
    if (bucket) bucket.count += 1;
  }

  // Performance by question type & difficulty across all attempts
  const typePerf = new Map<string, { label: string; total: number; correct: number }>();
  const diffPerf = new Map<string, { label: string; total: number; correct: number }>();
  const typeLabels: Record<string, string> = {
    mcq: 'MCQ',
    true_false: 'True / False',
    fill_blank: 'Fill in the Blank',
  };
  const diffLabels: Record<string, string> = {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
  };

  for (const r of results) {
    for (const review of r.reviews) {
      const t = typePerf.get(review.type) ?? {
        label: typeLabels[review.type] ?? review.type,
        total: 0,
        correct: 0,
      };
      t.total += 1;
      if (review.is_correct) t.correct += 1;
      typePerf.set(review.type, t);

      const d = diffPerf.get(review.difficulty) ?? {
        label: diffLabels[review.difficulty] ?? review.difficulty,
        total: 0,
        correct: 0,
      };
      d.total += 1;
      if (review.is_correct) d.correct += 1;
      diffPerf.set(review.difficulty, d);
    }
  }

  // Inventory counts across generated quizzes
  const typeCounts = new Map<string, number>([
    ['MCQ', 0],
    ['True / False', 0],
    ['Fill in the Blank', 0],
  ]);
  const diffCounts = new Map<string, number>([
    ['Easy', 0],
    ['Medium', 0],
    ['Hard', 0],
  ]);

  for (const q of quizzes) {
    for (const item of q.questions) {
      const tl = typeLabels[item.type] ?? item.type;
      typeCounts.set(tl, (typeCounts.get(tl) ?? 0) + 1);
      const dl = diffLabels[item.difficulty] ?? item.difficulty;
      diffCounts.set(dl, (diffCounts.get(dl) ?? 0) + 1);
    }
  }

  const toBreakdown = (
    map: Map<string, { label: string; total: number; correct: number }>
  ): BreakdownStat[] =>
    Array.from(map.entries()).map(([key, v]) => ({
      key,
      label: v.label,
      total: v.total,
      correct: v.correct,
      accuracy: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
    }));

  const recentScores = results
    .slice(0, 8)
    .reverse()
    .map((r, idx) => ({
      label: `#${idx + 1}`,
      percentage: r.percentage,
      topic: r.topic,
    }));

  return {
    total_quizzes: totalQuizzes,
    total_questions: totalQuestions,
    completed_attempts: completedAttempts,
    average_score: averageScore,
    best_score: bestScore,
    recommended_difficulty: getRecommendedDifficulty().difficulty,
    score_distribution: distBuckets.map(({ range, count }) => ({ range, count })),
    question_type_performance: toBreakdown(typePerf),
    difficulty_performance: toBreakdown(diffPerf),
    question_type_counts: Array.from(typeCounts.entries()).map(([name, count]) => ({
      name,
      count,
    })),
    difficulty_counts: Array.from(diffCounts.entries()).map(([name, count]) => ({
      name,
      count,
    })),
    recent_scores: recentScores,
  };
}

export function getStorageCounts(): { quizzes_count: number; results_count: number } {
  return {
    quizzes_count: readJsonArray<StoredQuiz>(QUIZZES_FILE).length,
    results_count: readJsonArray<QuizResult>(RESULTS_FILE).length,
  };
}
