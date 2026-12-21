import { useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';
import type { PublicQuiz, SubmittedAnswerMap } from '../types';
import { formatDifficulty, formatQuestionType } from '../utils';

interface QuizViewProps {
  quiz: PublicQuiz;
  onSubmit: (answers: SubmittedAnswerMap) => Promise<void>;
  onExit: () => void;
}

export function QuizView({ quiz, onSubmit, onExit }: QuizViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<SubmittedAnswerMap>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmUnanswered, setConfirmUnanswered] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const questions = quiz.questions;
  const total = questions.length;
  const current = questions[currentIndex];

  const isQuestionAnswered = (qId: number): boolean => {
    const val = answers[String(qId)];
    if (val === undefined || val === null) return false;
    if (typeof val === 'boolean') return true;
    return String(val).trim().length > 0;
  };

  const answeredCount = questions.filter((q) => isQuestionAnswered(q.id)).length;
  const unansweredCount = total - answeredCount;
  const progressPercent = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

  const setAnswer = (qId: number, value: string | boolean) => {
    setAnswers((prev) => ({
      ...prev,
      [String(qId)]: value,
    }));
    if (confirmUnanswered) setConfirmUnanswered(false);
  };

  const triggerSubmit = async (force = false) => {
    if (!force && unansweredCount > 0) {
      setConfirmUnanswered(true);
      return;
    }
    setError(null);
    setConfirmUnanswered(false);
    setSubmitting(true);
    try {
      await onSubmit(answers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
      setSubmitting(false);
    }
  };

  if (!current) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 text-center">
        <p className="text-slate-600">This quiz has no questions.</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const currentVal = answers[String(current.id)];

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      {/* Quiz Heading & Progress */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <p className="text-xs font-medium text-slate-500">
            {quiz.topic}
            {quiz.metadata.adaptive_note ? ` · ${quiz.metadata.adaptive_note}` : ''}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {quiz.title}
          </h1>
          <span className="font-mono text-sm font-medium text-slate-600 tabular-nums shrink-0">
            {answeredCount}/{total} answered ({progressPercent}%)
          </span>
        </div>

        <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-transform origin-left duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Question Navigator */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          {questions.map((q, idx) => {
            const answered = isQuestionAnswered(q.id);
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Question ${idx + 1}${answered ? ', answered' : ', unanswered'}`}
                className={`w-9 h-9 rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer border flex items-center justify-center ${
                  isCurrent
                    ? 'bg-blue-600 text-white border-blue-600'
                    : answered
                      ? 'bg-blue-50 text-blue-800 border-blue-200 hover:border-blue-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Active Question Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
          <span className="font-mono font-semibold text-blue-700 tabular-nums">
            Question {currentIndex + 1} of {total}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatQuestionType(current.type)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDifficulty(current.difficulty)}</span>
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 leading-snug">
          {current.question}
        </h2>

        {/* MCQ Options */}
        {current.type === 'mcq' && current.options && (
          <div className="space-y-3">
            {current.options.map((option, idx) => {
              const selected = currentVal === option;
              const letter = String.fromCharCode(65 + idx);
              return (
                <button
                  key={`${current.id}-${option}`}
                  type="button"
                  onClick={() => setAnswer(current.id, option)}
                  className={`w-full text-left p-4 rounded-lg border transition-colors flex items-center gap-3.5 cursor-pointer ${
                    selected
                      ? 'bg-blue-50 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-md font-mono text-xs font-semibold flex items-center justify-center shrink-0 border ${
                      selected
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {selected ? <Check className="w-4 h-4" /> : letter}
                  </span>
                  <span className="text-sm sm:text-base leading-snug">{option}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* True / False Choices */}
        {current.type === 'true_false' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { value: true, label: 'True' },
              { value: false, label: 'False' },
            ].map((choice) => {
              const selected = currentVal === choice.value;
              return (
                <button
                  key={choice.label}
                  type="button"
                  onClick={() => setAnswer(current.id, choice.value)}
                  className={`py-5 px-6 rounded-lg border text-base font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    selected
                      ? 'bg-blue-50 border-blue-600 text-blue-900'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  {selected && <Check className="w-4 h-4 text-blue-700" />}
                  {choice.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Fill in the Blank Input */}
        {current.type === 'fill_blank' && (
          <div className="space-y-2">
            <label htmlFor={`blank-${current.id}`} className="text-sm font-medium text-slate-700">
              Type the missing term or phrase
            </label>
            <input
              id={`blank-${current.id}`}
              type="text"
              value={typeof currentVal === 'string' ? currentVal : ''}
              onChange={(e) => setAnswer(current.id, e.target.value)}
              placeholder="Enter your answer..."
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
            <p className="text-xs text-slate-500">
              Evaluation ignores capitalization and extra whitespace.
            </p>
          </div>
        )}
      </div>

      {/* Confirmation Banner for Unanswered Items */}
      {confirmUnanswered && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-amber-900">
            You have <strong className="tabular-nums">{unansweredCount}</strong> unanswered{' '}
            {unansweredCount === 1 ? 'question' : 'questions'}. Submit anyway?
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmUnanswered(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
            >
              Keep Reviewing
            </button>
            <button
              type="button"
              onClick={() => void triggerSubmit(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Submit Quiz
            </button>
          </div>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="flex items-center justify-between gap-4 pt-2">
        <button
          type="button"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Previous
        </button>

        <div className="flex items-center gap-3">
          {currentIndex < total - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => Math.min(total - 1, prev + 1))}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void triggerSubmit(false)}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Evaluating...
                </>
              ) : (
                'Submit Quiz'
              )}
            </button>
          )}

          {currentIndex < total - 1 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void triggerSubmit(false)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Evaluating...' : 'Submit Quiz'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
