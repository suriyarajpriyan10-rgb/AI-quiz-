import type { DifficultyLevel, QuestionType } from '../src/types.js';

const HARD_CUES = [
  'why', 'compare', 'contrast', 'evaluate', 'implication', 'consequence', 'synthesize',
  'distinguish', 'relationship between', 'trade-off', 'tradeoff', 'cause', 'result in',
  'infer', 'scenario', 'apply', 'exception', 'difference between', 'rather than',
  'most likely', 'best explains', 'would happen if', 'limitation', 'advantage over',
];

const MEDIUM_CUES = [
  'how', 'purpose', 'function', 'process', 'role', 'mechanism', 'describe', 'explain',
  'effect', 'impact', 'primary reason', 'according to', 'characteristic', 'component',
  'category', 'used to', 'responsible for', 'helps', 'prevents', 'enables',
];

export interface DifficultyClassification {
  level: DifficultyLevel;
  reason: string;
}

export function classifyDifficulty(
  questionText: string,
  type: QuestionType,
  sourceExcerpt = '',
  modelHint?: string
): DifficultyClassification {
  const qLower = questionText.toLowerCase();
  const wordCount = qLower.split(/\s+/).filter(Boolean).length;
  const excerptWords = sourceExcerpt.split(/\s+/).filter(Boolean).length;

  let score = 0;
  const reasons: string[] = [];

  const matchedHard = HARD_CUES.filter((cue) => qLower.includes(cue));
  const matchedMedium = MEDIUM_CUES.filter((cue) => qLower.includes(cue));

  if (matchedHard.length > 0) {
    score += 3;
    reasons.push(`Requires reasoning or comparison ("${matchedHard[0]}")`);
  } else if (matchedMedium.length > 0) {
    score += 1.5;
    reasons.push(`Tests conceptual understanding ("${matchedMedium[0]}")`);
  }

  if (wordCount >= 18) {
    score += 1.5;
    reasons.push('Longer multi-clause prompt');
  } else if (wordCount >= 12) {
    score += 0.75;
  }

  if (excerptWords >= 30) {
    score += 1;
    reasons.push('Draws from dense context');
  }

  if (type === 'true_false') {
    score -= 0.4;
  } else if (type === 'mcq' && qLower.includes('except')) {
    score += 1.2;
    reasons.push('Negative-constraint evaluation');
  }

  // Incorporate model hint lightly only when score sits near a boundary
  if (modelHint === 'hard' && score >= 2.2) score += 0.8;
  if (modelHint === 'easy' && score <= 1.8) score -= 0.6;

  if (score >= 3.0) {
    return {
      level: 'hard',
      reason: reasons[0] || 'Multi-concept analysis and application-level reasoning.',
    };
  }

  if (score >= 1.35) {
    return {
      level: 'medium',
      reason: reasons[0] || 'Interprets key relationships and conceptual mechanisms.',
    };
  }

  return {
    level: 'easy',
    reason: reasons[0] || 'Direct factual recall or foundational definition check.',
  };
}
