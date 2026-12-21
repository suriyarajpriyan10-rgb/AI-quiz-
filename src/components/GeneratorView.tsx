import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { generateQuiz, previewText, uploadDocument } from '../api';
import type {
  DifficultyPreference,
  PublicQuiz,
  QuestionType,
  TextPreviewResponse,
} from '../types';
import { SAMPLE_LEARNING_TEXT } from '../utils';

interface GeneratorViewProps {
  recommendedDifficulty: 'easy' | 'medium' | 'hard';
  onQuizGenerated: (quiz: PublicQuiz) => void;
}

type QuestionTypeChoice = 'all' | QuestionType;

export function GeneratorView({ recommendedDifficulty, onQuizGenerated }: GeneratorViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [content, setContent] = useState('');
  const [sourceType, setSourceType] = useState<'text' | 'pdf' | 'txt'>('text');
  const [filename, setFilename] = useState<string | undefined>(undefined);
  const [questionCount, setQuestionCount] = useState(8);
  const [difficulty, setDifficulty] = useState<DifficultyPreference>('mixed');
  const [questionTypeChoice, setQuestionTypeChoice] = useState<QuestionTypeChoice>('all');

  const [preview, setPreview] = useState<TextPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Debounced NLP preview for pasted or edited text
  useEffect(() => {
    const trimmed = content.trim();
    if (!trimmed) {
      setPreview(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await previewText(trimmed, sourceType, filename);
        setPreview(res);
      } catch {
        // Silent preview failure — surfaced on generate
      } finally {
        setPreviewLoading(false);
      }
    }, 380);
    return () => window.clearTimeout(timer);
  }, [content, sourceType, filename]);

  const handleFile = async (file: File) => {
    setError(null);
    setSuccessMsg(null);
    const ext = file.name.toLowerCase().split('.').pop();
    if (ext !== 'pdf' && ext !== 'txt') {
      setError('Unsupported file format. Please upload a .pdf or .txt file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File is larger than the 10 MB limit.');
      return;
    }

    setUploadLoading(true);
    try {
      const result = await uploadDocument(file);
      setContent(result.cleaned_text);
      setSourceType(result.source_type);
      setFilename(result.filename);
      setPreview(result);
      setSuccessMsg(`Extracted ${result.word_count} words from ${result.filename || file.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read uploaded file.');
    } finally {
      setUploadLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleClear = () => {
    setContent('');
    setSourceType('text');
    setFilename(undefined);
    setPreview(null);
    setError(null);
    setSuccessMsg(null);
  };

  const handleGenerate = async () => {
    setError(null);
    setSuccessMsg(null);

    if (!content.trim()) {
      setError('Please enter educational content or upload a PDF/TXT file first.');
      return;
    }
    if (preview && !preview.valid) {
      setError(preview.validation_error || 'Please provide longer educational material.');
      return;
    }

    const questionTypes: QuestionType[] =
      questionTypeChoice === 'all'
        ? ['mcq', 'true_false', 'fill_blank']
        : [questionTypeChoice];

    setGenerating(true);
    try {
      const quiz = await generateQuiz({
        content,
        question_count: questionCount,
        difficulty,
        question_types: questionTypes,
        source_type: sourceType,
        filename,
      });
      onQuizGenerated(quiz);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate quiz. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
          Generate a quiz
        </h1>
        <p className="text-sm sm:text-base text-slate-600 mt-1.5 max-w-2xl">
          Paste lecture notes or upload a PDF/TXT document. The NLP pipeline extracts key concepts
          before Generative AI builds grounded questions.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="flex-1">{error}</div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && !error && (
        <div className="mb-6 flex items-center gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Input + Upload + Preview */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="study-material"
                className="font-display text-base font-semibold text-slate-900"
              >
                Educational Content
              </label>
              <div className="flex items-center gap-4 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setContent(SAMPLE_LEARNING_TEXT);
                    setSourceType('text');
                    setFilename(undefined);
                    setError(null);
                    setSuccessMsg('Loaded sample Machine Learning & NLP study notes.');
                  }}
                  className="text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Load sample passage
                </button>
                {content && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Clear text
                  </button>
                )}
              </div>
            </div>

            {/* File Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-lg border border-dashed p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <Upload className="w-5 h-5 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">
                    Upload PDF or TXT learning material
                  </p>
                  <p className="text-xs text-slate-500">
                    Drag and drop a file here, or browse (max 10 MB)
                    {filename ? ` · Active: ${filename}` : ''}
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,application/pdf,text/plain"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                />
                <button
                  type="button"
                  disabled={uploadLoading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {uploadLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Extracting...
                    </>
                  ) : (
                    'Choose File'
                  )}
                </button>
              </div>
            </div>

            <textarea
              id="study-material"
              rows={11}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (sourceType !== 'text' && e.target.value.trim().length === 0) {
                  setSourceType('text');
                  setFilename(undefined);
                }
              }}
              placeholder="Paste textbook excerpts, lecture summaries, documentation, or notes here (at least 30 words / 2 sentences)..."
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 resize-y"
            />
          </div>

          {/* Extracted Text & NLP Preview */}
          {(preview || previewLoading) && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-700" />
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Extracted Text Preview & NLP Analysis
                  </h2>
                </div>
                {previewLoading ? (
                  <span className="text-xs text-slate-500">Analyzing content...</span>
                ) : preview ? (
                  <span
                    className={`text-xs font-semibold ${
                      preview.valid ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {preview.valid ? 'Ready to generate' : 'Needs more content'}
                  </span>
                ) : null}
              </div>

              {preview && (
                <>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pb-3 border-b border-slate-100">
                    <span>
                      Topic: <strong className="text-slate-900">{preview.topic}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{preview.word_count} words</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{preview.sentence_count} sentences</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{preview.character_count} characters</span>
                  </div>

                  {!preview.valid && preview.validation_error && (
                    <p className="text-xs font-medium text-amber-800">{preview.validation_error}</p>
                  )}

                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1.5">Cleaned preview</p>
                    <p className="text-sm text-slate-700 leading-relaxed max-h-36 overflow-y-auto pr-2 whitespace-pre-line">
                      {preview.preview_text}
                      {preview.character_count > preview.preview_text.length ? '...' : ''}
                    </p>
                  </div>

                  {preview.keywords.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs">
                      <p className="text-slate-600">
                        <span className="font-semibold text-slate-800">Top keywords: </span>
                        {preview.keywords.slice(0, 8).map((k) => k.term).join(' · ')}
                      </p>
                      {preview.entities.length > 0 && (
                        <p className="text-slate-600">
                          <span className="font-semibold text-slate-800">Detected entities: </span>
                          {preview.entities.slice(0, 6).join(' · ')}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Quiz Settings */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-6 lg:sticky lg:top-24">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Assessment Settings
          </h2>

          {/* Number of Questions */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="question-count" className="text-sm font-medium text-slate-800">
                Number of questions
              </label>
              <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                {questionCount}
              </span>
            </div>
            <input
              id="question-count"
              type="range"
              min={3}
              max={20}
              step={1}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-xs text-slate-400 tabular-nums">
              <span>3</span>
              <span>10</span>
              <span>20</span>
            </div>
          </div>

          {/* Difficulty Selector */}
          <div className="space-y-2.5">
            <p className="text-sm font-medium text-slate-800">Difficulty</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'easy', label: 'Easy' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'hard', label: 'Hard' },
                  { id: 'mixed', label: 'Mixed' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDifficulty(opt.id)}
                  className={`py-2 px-3 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                    difficulty === opt.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setDifficulty('adaptive')}
              className={`w-full py-2 px-3 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                difficulty === 'adaptive'
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              Adaptive ({recommendedDifficulty[0].toUpperCase() + recommendedDifficulty.slice(1)} recommended)
            </button>
          </div>

          {/* Question Type Selector */}
          <div className="space-y-2.5">
            <p className="text-sm font-medium text-slate-800">Question type</p>
            <div className="space-y-2">
              {(
                [
                  { id: 'all', label: 'All Types (Balanced mix)' },
                  { id: 'mcq', label: 'Multiple Choice (MCQ)' },
                  { id: 'true_false', label: 'True or False' },
                  { id: 'fill_blank', label: 'Fill in the Blank' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuestionTypeChoice(opt.id)}
                  className={`w-full text-left py-2.5 px-3.5 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                    questionTypeChoice === opt.id
                      ? 'bg-blue-50 text-blue-800 border-blue-500'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={generating || uploadLoading}
            onClick={() => void handleGenerate()}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Quiz...
              </>
            ) : (
              'Generate Quiz'
            )}
          </button>

          {generating && (
            <p className="text-xs text-slate-500 text-center leading-relaxed">
              Analyzing chunks, generating grounded questions, validating distractors, and
              classifying difficulty.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
