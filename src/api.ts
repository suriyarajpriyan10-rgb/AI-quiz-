import type {
  DashboardStats,
  DifficultyPreference,
  HealthResponse,
  PublicQuiz,
  QuestionType,
  QuizHistoryItem,
  QuizResult,
  SubmittedAnswerMap,
  TextPreviewResponse,
} from './types';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw new Error(`Request failed (${response.status}).`);
    }
    throw new Error('Server returned an invalid JSON response.');
  }

  if (!response.ok) {
    const errMsg =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (${response.status}).`;
    throw new Error(errMsg);
  }

  return payload as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  return parseJsonOrThrow<HealthResponse>(res);
}

export async function fetchStats(): Promise<DashboardStats> {
  const res = await fetch('/api/stats');
  return parseJsonOrThrow<DashboardStats>(res);
}

export async function fetchQuizHistory(): Promise<QuizHistoryItem[]> {
  const res = await fetch('/api/quizzes');
  const data = await parseJsonOrThrow<{ quizzes: QuizHistoryItem[] }>(res);
  return data.quizzes;
}

export async function uploadDocument(file: File): Promise<TextPreviewResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });
  return parseJsonOrThrow<TextPreviewResponse>(res);
}

export async function previewText(
  content: string,
  sourceType: 'text' | 'pdf' | 'txt' = 'text',
  filename?: string
): Promise<TextPreviewResponse> {
  const res = await fetch('/api/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, source_type: sourceType, filename }),
  });
  return parseJsonOrThrow<TextPreviewResponse>(res);
}

export interface GenerateRequest {
  content: string;
  question_count: number;
  difficulty: DifficultyPreference;
  question_types: QuestionType[];
  source_type?: 'text' | 'pdf' | 'txt';
  filename?: string;
}

export async function generateQuiz(payload: GenerateRequest): Promise<PublicQuiz> {
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<PublicQuiz>(res);
}

export async function fetchQuizById(quizId: string): Promise<PublicQuiz> {
  const res = await fetch(`/api/quiz/${encodeURIComponent(quizId)}`);
  return parseJsonOrThrow<PublicQuiz>(res);
}

export async function submitQuizAnswers(
  quizId: string,
  answers: SubmittedAnswerMap
): Promise<QuizResult> {
  const res = await fetch('/api/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quiz_id: quizId, answers }),
  });
  return parseJsonOrThrow<QuizResult>(res);
}

export async function fetchResultsByQuizId(quizId: string): Promise<QuizResult> {
  const res = await fetch(`/api/results/${encodeURIComponent(quizId)}`);
  return parseJsonOrThrow<QuizResult>(res);
}

export async function deleteQuiz(quizId: string): Promise<void> {
  const res = await fetch(`/api/quiz/${encodeURIComponent(quizId)}`, {
    method: 'DELETE',
  });
  await parseJsonOrThrow<{ deleted: boolean }>(res);
}

export async function downloadExportJson(quizId: string, fallbackName?: string): Promise<void> {
  const res = await fetch(`/api/export/${encodeURIComponent(quizId)}`);
  if (!res.ok) {
    let message = 'Export failed.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore parse errors
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${fallbackName || quizId}-answer-key.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
