import { randomUUID } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import type {
  DifficultyPreference,
  QuestionType,
  StoredQuestion,
  StoredQuiz,
} from '../src/types.js';
import { classifyDifficulty } from './difficultyClassifier.js';
import { categorizeTopic, extractEntities, extractKeywords } from './keywordExtraction.js';
import { chunkText, cleanText, segmentSentences, tokenizeWords, validateEducationalText } from './preprocessing.js';
import { getRecommendedDifficulty } from './quizManager.js';

export const AI_MODEL_ID = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'AI model API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export function isAiEngineConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GEMINI_API_KEY');
}

interface RawGeneratedQuestion {
  type: QuestionType;
  question: string;
  options?: string[];
  correct_answer: string;
  difficulty_hint?: string;
  explanation: string;
  source_excerpt?: string;
}

interface RawGeneratedPayload {
  title?: string;
  questions?: RawGeneratedQuestion[];
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(tokenizeWords(a));
  const setB = new Set(tokenizeWords(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return intersection / union;
}

function distributeCounts(total: number, types: QuestionType[]): Record<QuestionType, number> {
  const counts: Record<QuestionType, number> = {
    mcq: 0,
    true_false: 0,
    fill_blank: 0,
  };
  const base = Math.floor(total / types.length);
  let remainder = total % types.length;
  for (const t of types) {
    counts[t] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
  }
  return counts;
}

export interface GenerateQuizInput {
  content: string;
  question_count: number;
  difficulty: DifficultyPreference;
  question_types: QuestionType[];
  source_type?: 'text' | 'pdf' | 'txt';
  filename?: string;
}

export async function generateQuizFromContent(input: GenerateQuizInput): Promise<StoredQuiz> {
  const cleaned = cleanText(input.content);
  const validation = validateEducationalText(cleaned);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid educational content.');
  }

  const questionCount = Math.min(Math.max(Math.round(input.question_count || 5), 1), 20);
  const allowedTypes: QuestionType[] =
    Array.isArray(input.question_types) && input.question_types.length > 0
      ? Array.from(new Set(input.question_types)).filter((t): t is QuestionType =>
          ['mcq', 'true_false', 'fill_blank'].includes(t)
        )
      : ['mcq', 'true_false', 'fill_blank'];

  if (allowedTypes.length === 0) {
    throw new Error('Select at least one question type.');
  }

  const keywords = extractKeywords(cleaned, 14);
  const entities = extractEntities(cleaned, 10);
  const topic = categorizeTopic(cleaned, keywords);
  const chunks = chunkText(cleaned, 4500);
  const sentences = segmentSentences(cleaned);

  // Adaptive difficulty resolves based on actual previous evaluation history
  let targetDifficulty = input.difficulty;
  let adaptiveNote: string | undefined;
  if (input.difficulty === 'adaptive') {
    const rec = getRecommendedDifficulty();
    targetDifficulty = rec.difficulty;
    adaptiveNote = rec.note;
  }

  const typeCounts = distributeCounts(questionCount, allowedTypes);

  const selectedContext =
    chunks.length <= 3
      ? chunks.join('\n\n--- CHUNK ---\n\n')
      : [chunks[0], chunks[Math.floor(chunks.length / 2)], chunks[chunks.length - 1]].join(
          '\n\n--- CHUNK ---\n\n'
        );

  const difficultyInstruction =
    targetDifficulty === 'mixed'
      ? 'Include a balanced mix of easy (recall/definition), medium (conceptual relationships), and hard (application/reasoning) questions.'
      : `Target ${targetDifficulty.toUpperCase()} difficulty: ${
          targetDifficulty === 'easy'
            ? 'direct factual questions, basic definitions, and core terminology.'
            : targetDifficulty === 'medium'
              ? 'conceptual understanding, cause-effect relationships, and interpretation.'
              : 'application, comparison, analytical reasoning, and connecting multiple concepts.'
        }`;

  const systemInstruction = `You are an expert educational assessment engineer and NLP specialist.
Generate strictly grounded, high-quality quiz questions derived exclusively from the provided learning material.

Rules:
1. Never invent facts not supported by the source material.
2. Never create duplicate, ambiguous, trivial, or incomplete questions.
3. For MCQ ("mcq"): provide exactly 4 distinct options including the exact correct_answer string and 3 plausible domain-relevant distractors drawn from related concepts or keywords in the material. Do not use "All of the above" or "None of the above".
4. For True/False ("true_false"): write a clear, unambiguous declarative statement. Set correct_answer strictly to "true" or "false". For false statements, apply a factual modification grounded in the source so it is clearly false (never vague or trick wording).
5. For Fill-in-the-Blank ("fill_blank"): write a complete sentence taken/adapted from the material with exactly ONE key concept replaced by "______" (six underscores). Set correct_answer to the exact concise missing term or short phrase (1-4 words). Ensure only one answer is clearly valid.
6. Include a concise, accurate explanation (1-2 sentences) grounded in the text and a short verbatim source_excerpt from the material.
7. Provide a short, natural title for this quiz (4-7 words, no punctuation clutter).`;

  const prompt = `Educational Topic (auto-detected): ${topic}
Key Extracted Concepts: ${keywords.map((k) => k.term).join(', ')}
Named Entities & Terms: ${entities.length > 0 ? entities.join(', ') : 'None detected'}

Generate EXACTLY ${questionCount} questions with this type distribution:
- MCQ ("mcq"): ${typeCounts.mcq}
- True/False ("true_false"): ${typeCounts.true_false}
- Fill in the Blank ("fill_blank"): ${typeCounts.fill_blank}

Difficulty requirement: ${difficultyInstruction}

SOURCE LEARNING MATERIAL:
"""
${selectedContext}
"""`;

  const ai = getAiClient();

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: AI_MODEL_ID,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Concise educational quiz title (4 to 7 words).',
            },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: ['mcq', 'true_false', 'fill_blank'],
                  },
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correct_answer: { type: 'string' },
                  difficulty_hint: {
                    type: 'string',
                    enum: ['easy', 'medium', 'hard'],
                  },
                  explanation: { type: 'string' },
                  source_excerpt: { type: 'string' },
                },
                required: ['type', 'question', 'correct_answer', 'explanation'],
              },
            },
          },
          required: ['title', 'questions'],
        },
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream AI service error';
    if (message.includes('API_KEY_INVALID') || message.includes('400')) {
      throw new Error('The configured API key is invalid. Please check Settings > Secrets.');
    }
    if (message.includes('PERMISSION_DENIED') || message.includes('403')) {
      throw new Error('Access denied by the AI service. Please verify your API key in Settings > Secrets.');
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      throw new Error('AI rate limit or quota exceeded. Please wait a moment and try again.');
    }
    throw new Error(`Quiz generation failed: ${message}`);
  }

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI model returned an empty response. Please try again.');
  }

  let parsed: RawGeneratedPayload;
  try {
    parsed = JSON.parse(rawText) as RawGeneratedPayload;
  } catch {
    throw new Error('The AI model returned malformed structured output. Please try again.');
  }

  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (rawQuestions.length === 0) {
    throw new Error('No valid questions could be generated from the provided text.');
  }

  const finalized: StoredQuestion[] = [];
  const distractorPool = [
    ...keywords.map((k) => k.term),
    ...entities,
  ].filter((t) => t.length >= 2);

  for (const item of rawQuestions) {
    if (!item.question || item.question.trim().length < 10) continue;
    if (!allowedTypes.includes(item.type)) continue;

    const cleanQ = item.question.trim();

    // Duplicate detection using token Jaccard similarity
    const isDuplicate = finalized.some((existing) => jaccardSimilarity(existing.question, cleanQ) > 0.72);
    if (isDuplicate) continue;

    const classification = classifyDifficulty(
      cleanQ,
      item.type,
      item.source_excerpt || '',
      item.difficulty_hint
    );

    if (item.type === 'mcq') {
      const correctAns = String(item.correct_answer || '').trim();
      if (!correctAns) continue;

      const uniqueOptions: string[] = [correctAns];
      const seen = new Set([correctAns.toLowerCase()]);

      for (const opt of item.options ?? []) {
        const trimmed = String(opt).trim();
        if (!trimmed || seen.has(trimmed.toLowerCase())) continue;
        uniqueOptions.push(trimmed);
        seen.add(trimmed.toLowerCase());
        if (uniqueOptions.length === 4) break;
      }

      // If fewer than 4 distinct options were returned, fill using non-colliding concepts
      for (const candidate of distractorPool) {
        if (uniqueOptions.length === 4) break;
        if (!seen.has(candidate.toLowerCase())) {
          uniqueOptions.push(candidate);
          seen.add(candidate.toLowerCase());
        }
      }

      if (uniqueOptions.length < 4) continue;

      finalized.push({
        id: finalized.length + 1,
        type: 'mcq',
        question: cleanQ,
        options: shuffleArray(uniqueOptions),
        correct_answer: correctAns,
        difficulty: classification.level,
        difficulty_reason: classification.reason,
        explanation: String(item.explanation || '').trim() || `Supported by the source material on ${topic}.`,
        source_excerpt: item.source_excerpt?.trim(),
      });
    } else if (item.type === 'true_false') {
      const rawAns = String(item.correct_answer ?? '').trim().toLowerCase();
      if (rawAns !== 'true' && rawAns !== 'false') continue;

      finalized.push({
        id: finalized.length + 1,
        type: 'true_false',
        question: cleanQ.replace(/\?$/, '.'),
        correct_answer: rawAns === 'true',
        difficulty: classification.level,
        difficulty_reason: classification.reason,
        explanation: String(item.explanation || '').trim() || `Evaluated against the source material on ${topic}.`,
        source_excerpt: item.source_excerpt?.trim(),
      });
    } else if (item.type === 'fill_blank') {
      const missingWord = String(item.correct_answer || '').trim();
      if (!missingWord) continue;

      let blankedQuestion = cleanQ;
      if (!blankedQuestion.includes('______')) {
        if (blankedQuestion.includes('___')) {
          blankedQuestion = blankedQuestion.replace(/_{2,}/g, '______');
        } else {
          const escaped = missingWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp(`\\b${escaped}\\b`, 'i');
          if (regex.test(blankedQuestion)) {
            blankedQuestion = blankedQuestion.replace(regex, '______');
          } else {
            continue;
          }
        }
      }

      finalized.push({
        id: finalized.length + 1,
        type: 'fill_blank',
        question: blankedQuestion,
        correct_answer: missingWord,
        difficulty: classification.level,
        difficulty_reason: classification.reason,
        explanation: String(item.explanation || '').trim() || `The missing term is "${missingWord}" based on the source text.`,
        source_excerpt: item.source_excerpt?.trim(),
      });
    }
  }

  if (finalized.length === 0) {
    throw new Error('Generated questions did not pass structural validation. Please try again with clearer educational content.');
  }

  const quizTitle =
    parsed.title && parsed.title.trim().length > 3
      ? parsed.title.trim()
      : `${topic} Assessment`;

  return {
    id: `qz_${randomUUID().slice(0, 8)}`,
    title: quizTitle,
    topic,
    created_at: new Date().toISOString(),
    question_count: finalized.length,
    questions: finalized,
    metadata: {
      source_type: input.source_type ?? 'text',
      ...(input.filename ? { filename: input.filename } : {}),
      word_count: validation.word_count,
      sentence_count: sentences.length,
      chunk_count: chunks.length,
      keywords: keywords.slice(0, 8).map((k) => k.term),
      entities: entities.slice(0, 6),
      requested_difficulty: input.difficulty,
      ...(adaptiveNote ? { adaptive_note: adaptiveNote } : {}),
      model_used: AI_MODEL_ID,
    },
  };
}
