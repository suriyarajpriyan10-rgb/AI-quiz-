import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  MinusCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { downloadExportJson } from '../api';
import type { QuizResult } from '../types';
import {
  formatAnswerValue,
  formatDifficulty,
  formatQuestionType,
  formatShortDate,
} from '../utils';

interface ResultsViewProps {
  result: QuizResult;
  onRetry: (quizId: string) => void;
  onNewQuiz: () => void;
}

export function ResultsView({ result, onRetry, onNewQuiz }: ResultsViewProps) {
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'incorrect' | 'correct'>('all');

  const outcomeData = [
    { name: 'Correct', count: result.correct_answers, fill: '#059669' },
    { name: 'Incorrect', count: result.incorrect_answers, fill: '#DC2626' },
    { name: 'Unanswered', count: result.unanswered_questions, fill: '#D97706' },
  ];

  const handleExport = async () => {
    setExportError(null);
    setExporting(true);
    try {
      const slug = result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42);
      await downloadExportJson(result.quiz_id, slug || result.quiz_id);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export answer key.');
    } finally {
      setExporting(false);
    }
  };

  const filteredReviews = result.reviews.filter((item) => {
    if (filter === 'correct') return item.is_correct;
    if (filter === 'incorrect') return !item.is_correct;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">
            {result.topic}
            <span aria-hidden="true"> · </span>
            Evaluated {formatShortDate(result.submitted_at)}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            {result.title}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Performance status:{' '}
            <strong className="text-slate-900">{result.performance_status}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onRetry(result.quiz_id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Retry Quiz
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Exporting...' : 'Export Answer Key'}
          </button>
          <button
            type="button"
            onClick={onNewQuiz}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            New Quiz
          </button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="flex items-center gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{exportError}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Score</p>
          <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1">
            {result.percentage}%
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Marks</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {result.total_marks}/{result.total_questions}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Questions</p>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {result.total_questions}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Correct</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {result.correct_answers}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Incorrect</p>
          <p className="font-mono text-2xl font-bold text-red-700 tabular-nums mt-1">
            {result.incorrect_answers}
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Unanswered</p>
          <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {result.unanswered_questions}
          </p>
        </div>
      </div>

      {/* Charts from Real Evaluation Data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            Answer Outcome Breakdown
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Actual question counts for this submitted attempt.
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {outcomeData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            Accuracy by Type & Difficulty
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Percentage of correct answers within each category.
          </p>
          <div className="space-y-4">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-600">Question Types</p>
              {result.by_type.map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-700">
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums">
                      {item.correct}/{item.total} ({item.accuracy}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${item.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-semibold text-slate-600">Difficulty Levels</p>
              {result.by_difficulty.map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-700">
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums">
                      {item.correct}/{item.total} ({item.accuracy}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${item.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Question-Wise Answer Review */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Answer Review
          </h2>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                { id: 'all', label: `All (${result.reviews.length})` },
                { id: 'incorrect', label: `To Review (${result.incorrect_answers + result.unanswered_questions})` },
                { id: 'correct', label: `Correct (${result.correct_answers})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredReviews.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              No questions match this filter.
            </div>
          ) : (
            filteredReviews.map((review) => {
              const statusLabel = review.is_unanswered
                ? 'Unanswered'
                : review.is_correct
                  ? 'Correct'
                  : 'Incorrect';
              const statusColor = review.is_unanswered
                ? 'text-amber-700'
                : review.is_correct
                  ? 'text-emerald-700'
                  : 'text-red-700';

              return (
                <article
                  key={review.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        Q{review.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatQuestionType(review.type)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDifficulty(review.difficulty)}</span>
                    </div>

                    <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusColor}`}>
                      {review.is_unanswered ? (
                        <MinusCircle className="w-4 h-4" />
                      ) : review.is_correct ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                      <span>{statusLabel}</span>
                    </div>
                  </div>

                  <h3 className="font-display text-lg font-semibold text-slate-900 leading-snug">
                    {review.question}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-sm">
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-1">Your answer</p>
                      <p
                        className={`font-medium ${
                          review.is_unanswered
                            ? 'text-amber-700'
                            : review.is_correct
                              ? 'text-emerald-800'
                              : 'text-red-700'
                        }`}
                      >
                        {formatAnswerValue(review.user_answer)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-1">Correct answer</p>
                      <p className="font-semibold text-slate-900">
                        {formatAnswerValue(review.correct_answer)}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-sm text-slate-600">
                    <p>
                      <strong className="text-slate-800">Explanation: </strong>
                      {review.explanation}
                    </p>
                    <p className="text-xs text-slate-500">
                      Difficulty basis ({formatDifficulty(review.difficulty)}):{' '}
                      {review.difficulty_reason}
                    </p>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
