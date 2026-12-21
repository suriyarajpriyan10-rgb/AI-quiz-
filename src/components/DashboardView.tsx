import { useState } from 'react';
import { ArrowRight, BookOpen, CheckSquare, FileText, ListChecks, PenLine } from 'lucide-react';
import type { DashboardStats, QuizHistoryItem } from '../types';
import { formatShortDate } from '../utils';
import type { ActiveRoute } from './Header';

interface DashboardViewProps {
  stats: DashboardStats | null;
  history: QuizHistoryItem[];
  onNavigate: (route: ActiveRoute) => void;
  onOpenQuiz: (quizId: string) => void;
  onViewResults: (quizId: string) => void;
}

const QUESTION_TYPES = [
  {
    title: 'Multiple Choice Questions',
    meta: '4 options · Shuffled distractors',
    description:
      'Concept-grounded questions with one verified answer and three domain-relevant distractors extracted from your source material.',
    icon: ListChecks,
  },
  {
    title: 'True or False Statements',
    meta: 'Binary verification · Factual checks',
    description:
      'Clear declarative statements validating comprehension through true assertions and targeted factual modifications.',
    icon: CheckSquare,
  },
  {
    title: 'Fill in the Blank Prompts',
    meta: 'Active recall · Normalized grading',
    description:
      'Key terminology and core concepts masked inside context sentences with case-insensitive answer normalization.',
    icon: PenLine,
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Preprocess & Extract',
    description:
      'Upload PDF/TXT files or paste lecture notes to clean text, segment sentences, extract ranked keywords, and identify entities.',
  },
  {
    num: '02',
    title: 'Generate Questions',
    description:
      'Generative AI synthesizes grounded MCQs, True/False statements, and Fill-in-the-Blank items with duplicate filtering.',
  },
  {
    num: '03',
    title: 'Classify Difficulty',
    description:
      'Explainable complexity rules label each question as Easy, Medium, or Hard based on cognitive demand and source context.',
  },
  {
    num: '04',
    title: 'Evaluate & Export',
    description:
      'Take the quiz without seeing answers, receive backend evaluation with charts and explanations, and download JSON answer keys.',
  },
];

export function DashboardView({
  stats,
  history,
  onNavigate,
  onOpenQuiz,
  onViewResults,
}: DashboardViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);

  const recentQuizzes = history.slice(0, 4);

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-6 pt-12 lg:pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-indigo-700 tracking-wide mb-4">
              Project AI-LT-003 · Data Alcott Systems
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] balance-text mb-5">
              Turn learning materials into structured assessments.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
              Upload PDFs, TXT documents, or study notes to automatically preprocess key concepts,
              generate grounded quiz questions with difficulty classification, evaluate responses,
              and export complete answer keys.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('generator')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                Generate Quiz
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(history.length > 0 ? 'history' : 'analytics')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {history.length > 0 ? 'Browse Quiz History' : 'View Analytics'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-white flex items-center justify-center min-h-[280px]">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_quiz_studio_1797861422469.jpg"
                  alt="Structured educational assessment sheets and knowledge nodes"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover aspect-[4/3] lg:aspect-auto"
                />
              ) : (
                <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-blue-50 via-white to-violet-50 flex flex-col items-center justify-center p-8 text-center">
                  <BookOpen className="w-12 h-12 text-blue-600 mb-3" />
                  <p className="font-display font-semibold text-slate-800">
                    NLP & Generative AI Assessment Studio
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    MCQ · True/False · Fill in the Blank
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Real KPI Strip */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
          <div className="bg-white p-6">
            <p className="text-xs font-medium text-slate-500 mb-2">Quizzes Generated</p>
            <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {stats ? stats.total_quizzes : '—'}
            </p>
            <p className="text-xs text-slate-500 mt-1">Stored in JSON repository</p>
          </div>
          <div className="bg-white p-6">
            <p className="text-xs font-medium text-slate-500 mb-2">Questions Created</p>
            <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {stats ? stats.total_questions : '—'}
            </p>
            <p className="text-xs text-slate-500 mt-1">MCQ, True/False & Blanks</p>
          </div>
          <div className="bg-white p-6">
            <p className="text-xs font-medium text-slate-500 mb-2">Average Score</p>
            <p className="font-mono text-3xl font-semibold text-blue-700 tabular-nums">
              {stats && stats.average_score !== null ? `${stats.average_score}%` : '—'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {stats && stats.completed_attempts > 0
                ? `Across ${stats.completed_attempts} evaluated attempt${stats.completed_attempts === 1 ? '' : 's'}`
                : 'No attempts graded yet'}
            </p>
          </div>
          <div className="bg-white p-6">
            <p className="text-xs font-medium text-slate-500 mb-2">Adaptive Next Level</p>
            <p className="font-display text-2xl font-bold text-indigo-700 capitalize mt-1">
              {stats ? stats.recommended_difficulty : 'Medium'}
            </p>
            <p className="text-xs text-slate-500 mt-2">Derived from recent performance</p>
          </div>
        </div>
      </section>

      {/* Supported Question Types */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Supported question types
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Mix formats within a single assessment or focus on one evaluation style.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {QUESTION_TYPES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <Icon className="w-5 h-5 text-blue-600 mb-4" />
                  <h3 className="font-display text-lg font-semibold text-slate-900 mb-1">
                    {item.title}
                  </h3>
                  <p className="text-xs font-medium text-slate-500 mb-3">{item.meta}</p>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 lg:p-10">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              How it works
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Four-stage NLP preprocessing and Generative AI assessment pipeline.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="space-y-2">
                <span className="font-mono text-sm font-semibold text-indigo-700 tabular-nums">
                  {step.num}
                </span>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Stored Quizzes */}
      {recentQuizzes.length > 0 && (
        <section className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Recent quizzes
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
            {recentQuizzes.map((quiz) => (
              <div
                key={quiz.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{quiz.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{quiz.question_count} questions</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(quiz.created_at)}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                    {quiz.title}
                  </h3>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {quiz.latest_score !== null && (
                    <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums mr-1">
                      {quiz.latest_score}%
                    </span>
                  )}
                  {quiz.latest_score !== null && (
                    <button
                      type="button"
                      onClick={() => onViewResults(quiz.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Results
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenQuiz(quiz.id)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    {quiz.latest_score !== null ? 'Retry' : 'Start Quiz'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
