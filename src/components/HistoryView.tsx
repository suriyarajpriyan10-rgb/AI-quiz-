import { useMemo, useState } from 'react';
import { Download, FilePlus2, Search, Trash2 } from 'lucide-react';
import { downloadExportJson } from '../api';
import type { QuizHistoryItem } from '../types';
import { formatQuestionType, formatShortDate } from '../utils';

interface HistoryViewProps {
  history: QuizHistoryItem[];
  onOpenQuiz: (quizId: string) => void;
  onViewResults: (quizId: string) => void;
  onDeleteQuiz: (quizId: string) => Promise<void>;
  onCreateNew: () => void;
}

export function HistoryView({
  history,
  onOpenQuiz,
  onViewResults,
  onDeleteQuiz,
  onCreateNew,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        (item.filename && item.filename.toLowerCase().includes(q))
    );
  }, [history, search]);

  const handleDelete = async (quizId: string) => {
    setDeletingId(quizId);
    try {
      await onDeleteQuiz(quizId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Quiz History
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            All generated assessments persisted in JSON storage ({history.length} total).
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <FilePlus2 className="w-4 h-4" />
          New Quiz
        </button>
      </div>

      {history.length > 0 && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title, topic, or filename..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      )}

      {history.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <p className="font-display text-lg font-semibold text-slate-900">
            No quizzes generated yet
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Upload a PDF/TXT document or paste study notes in the Generator to create your first
            AI-powered assessment.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
          >
            Generate Your First Quiz
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No stored quizzes match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3.5 px-5">Assessment</th>
                <th className="py-3.5 px-4">Types</th>
                <th className="py-3.5 px-4 text-right">Items</th>
                <th className="py-3.5 px-4 text-right">Latest Score</th>
                <th className="py-3.5 px-4">Created</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((quiz) => (
                <tr key={quiz.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-4 px-5">
                    <div className="font-semibold text-slate-900">{quiz.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {quiz.topic}
                      {quiz.filename ? ` · ${quiz.filename}` : ` · ${quiz.source_type.toUpperCase()}`}
                    </div>
                  </td>
                  <td className="py-4 px-4 text-xs text-slate-600">
                    {quiz.question_types.map(formatQuestionType).join(', ')}
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-700">
                    {quiz.question_count}
                  </td>
                  <td className="py-4 px-4 text-right">
                    {quiz.latest_score !== null ? (
                      <span className="font-mono font-semibold tabular-nums text-blue-700">
                        {quiz.latest_score}%
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Not taken</span>
                    )}
                  </td>
                  <td className="py-4 px-4 text-xs text-slate-500 whitespace-nowrap">
                    {formatShortDate(quiz.created_at)}
                  </td>
                  <td className="py-4 px-5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenQuiz(quiz.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        {quiz.latest_score !== null ? 'Retry' : 'Start'}
                      </button>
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
                        onClick={() =>
                          void downloadExportJson(
                            quiz.id,
                            quiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)
                          )
                        }
                        title="Export quiz and answer key as JSON"
                        aria-label={`Export ${quiz.title} as JSON`}
                        className="p-1.5 text-slate-500 hover:text-blue-700 border border-slate-200 rounded-lg bg-white cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === quiz.id}
                        onClick={() => void handleDelete(quiz.id)}
                        title="Delete quiz"
                        aria-label={`Delete ${quiz.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 border border-slate-200 rounded-lg bg-white disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
