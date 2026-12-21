import type { StoredQuestion } from '../src/types.js';

export function normalizeTextAnswer(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/^[.,;:!?"'()[\]]+|[.,;:!?"'()[\]]+$/g, '')
    .replace(/\s+/g, ' ');
}

export function isAnswerEmpty(value: string | boolean | null | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'boolean') return false;
  return value.trim().length === 0;
}

export function parseBooleanAnswer(value: string | boolean | null | undefined): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return null;
  const normalized = normalizeTextAnswer(value);
  if (normalized === 'true' || normalized === 't' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === 'f' || normalized === 'no') return false;
  return null;
}

export function validateAndCompareAnswer(
  question: StoredQuestion,
  rawSubmitted: string | boolean | null | undefined
): { isUnanswered: boolean; isCorrect: boolean; normalizedUserAnswer: string | boolean | null } {
  if (isAnswerEmpty(rawSubmitted)) {
    return { isUnanswered: true, isCorrect: false, normalizedUserAnswer: null };
  }

  if (question.type === 'true_false') {
    const userBool = parseBooleanAnswer(rawSubmitted);
    const correctBool = Boolean(question.correct_answer);
    if (userBool === null) {
      return { isUnanswered: true, isCorrect: false, normalizedUserAnswer: null };
    }
    return {
      isUnanswered: false,
      isCorrect: userBool === correctBool,
      normalizedUserAnswer: userBool,
    };
  }

  const submittedStr = String(rawSubmitted).trim();
  const normalizedSubmitted = normalizeTextAnswer(submittedStr);
  const normalizedExpected = normalizeTextAnswer(String(question.correct_answer));

  if (question.type === 'mcq') {
    return {
      isUnanswered: false,
      isCorrect: normalizedSubmitted === normalizedExpected,
      normalizedUserAnswer: submittedStr,
    };
  }

  // Fill in the blank: exact normalized match or ignoring leading articles ("a", "an", "the")
  const stripArticle = (s: string) => s.replace(/^(a|an|the)\s+/i, '');
  const exactMatch = normalizedSubmitted === normalizedExpected;
  const articleMatch = stripArticle(normalizedSubmitted) === stripArticle(normalizedExpected);

  return {
    isUnanswered: false,
    isCorrect: exactMatch || articleMatch,
    normalizedUserAnswer: submittedStr,
  };
}
