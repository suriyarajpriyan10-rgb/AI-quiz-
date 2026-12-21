import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardStats } from '../types';

interface AnalyticsViewProps {
  stats: DashboardStats | null;
  onGenerateClick: () => void;
}

export function AnalyticsView({ stats, onGenerateClick }: AnalyticsViewProps) {
  if (!stats || (stats.total_quizzes === 0 && stats.completed_attempts === 0)) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Analytics will appear here
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Charts strictly visualize real stored quizzes and submitted evaluation results. Generate
            and complete a quiz to see score distributions and accuracy breakdowns.
          </p>
          <button
            type="button"
            onClick={onGenerateClick}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
          >
            Generate Quiz
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
          Assessment Analytics
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Computed live from stored quizzes and submitted quiz evaluations.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-white p-6">
          <p className="text-xs font-medium text-slate-500">Total Quizzes</p>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums mt-1">
            {stats.total_quizzes}
          </p>
        </div>
        <div className="bg-white p-6">
          <p className="text-xs font-medium text-slate-500">Evaluated Attempts</p>
          <p className="font-mono text-3xl font-semibold text-slate-900 tabular-nums mt-1">
            {stats.completed_attempts}
          </p>
        </div>
        <div className="bg-white p-6">
          <p className="text-xs font-medium text-slate-500">Average Score</p>
          <p className="font-mono text-3xl font-semibold text-blue-700 tabular-nums mt-1">
            {stats.average_score !== null ? `${stats.average_score}%` : '—'}
          </p>
        </div>
        <div className="bg-white p-6">
          <p className="text-xs font-medium text-slate-500">Best Score</p>
          <p className="font-mono text-3xl font-semibold text-indigo-700 tabular-nums mt-1">
            {stats.best_score !== null ? `${stats.best_score}%` : '—'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Question Type Distribution */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            Generated Question Types
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Total questions created across all saved quizzes.
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.question_type_counts} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Difficulty Distribution */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            Difficulty Distribution
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Questions classified by explainable complexity rules.
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.difficulty_counts} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#6D28D9" radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Score Distribution */}
        {stats.completed_attempts > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
              Score Distribution
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Frequency of quiz evaluation attempts by percentage band.
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.score_distribution} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="range" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Recent Score Trend */}
        {stats.recent_scores.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
              Recent Evaluation Scores
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Percentage progression across your latest quiz attempts.
            </p>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.recent_scores} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value: unknown) => [`${value}%`, 'Score']}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="percentage"
                    stroke="#6D28D9"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#6D28D9' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Accuracy Tables */}
      {stats.completed_attempts > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Accuracy by Question Type
            </h2>
            <div className="space-y-3">
              {stats.question_type_performance.map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex justify-between text-sm text-slate-700">
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums text-xs">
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
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Accuracy by Difficulty
            </h2>
            <div className="space-y-3">
              {stats.difficulty_performance.map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex justify-between text-sm text-slate-700">
                    <span>{item.label}</span>
                    <span className="font-mono tabular-nums text-xs">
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
      )}
    </div>
  );
}
