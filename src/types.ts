export type QuestionType = 'mcq' | 'true_false' | 'fill_blank';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type DifficultyPreference = DifficultyLevel | 'mixed' | 'adaptive';

export interface StoredQuestion {
  id: number;
  type: QuestionType;
  question: string;
  options?: string[];
  correct_answer: string | boolean;
  difficulty: DifficultyLevel;
  difficulty_reason: string;
  explanation: string;
  source_excerpt?: string;
}

export interface PublicQuestion {
  id: number;
  type: QuestionType;
  question: string;
  options?: string[];
  difficulty: DifficultyLevel;
}

export interface QuizMetadata {
  source_type: 'text' | 'pdf' | 'txt';
  filename?: string;
  word_count: number;
  sentence_count: number;
  chunk_count: number;
  keywords: string[];
  entities: string[];
  requested_difficulty: DifficultyPreference;
  adaptive_note?: string;
  model_used: string;
}

export interface StoredQuiz {
  id: string;
  title: string;
  topic: string;
  created_at: string;
  question_count: number;
  questions: StoredQuestion[];
  metadata: QuizMetadata;
}

export interface PublicQuiz {
  id: string;
  title: string;
  topic: string;
  created_at: string;
  question_count: number;
  questions: PublicQuestion[];
  metadata: QuizMetadata;
}

export interface TextPreviewResponse {
  cleaned_text: string;
  preview_text: string;
  word_count: number;
  character_count: number;
  sentence_count: number;
  estimated_max_questions: number;
  topic: string;
  keywords: Array<{ term: string; score: number; frequency: number }>;
  entities: string[];
  valid: boolean;
  validation_error?: string;
  filename?: string;
  source_type: 'text' | 'pdf' | 'txt';
}

export interface SubmittedAnswerMap {
  [questionId: string]: string | boolean | null | undefined;
}

export interface QuestionEvaluation {
  id: number;
  type: QuestionType;
  question: string;
  options?: string[];
  difficulty: DifficultyLevel;
  difficulty_reason: string;
  user_answer: string | boolean | null;
  correct_answer: string | boolean;
  is_correct: boolean;
  is_unanswered: boolean;
  explanation: string;
  source_excerpt?: string;
}

export interface BreakdownStat {
  label: string;
  key: string;
  total: number;
  correct: number;
  accuracy: number;
}

export interface QuizResult {
  quiz_id: string;
  attempt_id: string;
  title: string;
  topic: string;
  submitted_at: string;
  total_questions: number;
  correct_answers: number;
  incorrect_answers: number;
  unanswered_questions: number;
  total_marks: number;
  percentage: number;
  performance_status: string;
  by_type: BreakdownStat[];
  by_difficulty: BreakdownStat[];
  reviews: QuestionEvaluation[];
}

export interface QuizHistoryItem {
  id: string;
  title: string;
  topic: string;
  created_at: string;
  question_count: number;
  question_types: QuestionType[];
  difficulties: DifficultyLevel[];
  source_type: 'text' | 'pdf' | 'txt';
  filename?: string;
  latest_score: number | null;
  latest_status: string | null;
  attempts: number;
}

export interface DashboardStats {
  total_quizzes: number;
  total_questions: number;
  completed_attempts: number;
  average_score: number | null;
  best_score: number | null;
  recommended_difficulty: DifficultyLevel;
  score_distribution: Array<{ range: string; count: number }>;
  question_type_performance: BreakdownStat[];
  difficulty_performance: BreakdownStat[];
  question_type_counts: Array<{ name: string; count: number }>;
  difficulty_counts: Array<{ name: string; count: number }>;
  recent_scores: Array<{ label: string; percentage: number; topic: string }>;
}

export interface HealthResponse {
  status: string;
  ai_engine: {
    configured: boolean;
    provider: string;
    model: string;
    status: 'ready' | 'unconfigured';
  };
  storage: {
    type: string;
    quizzes_file: string;
    results_file: string;
    quizzes_count: number;
    results_count: number;
  };
}
