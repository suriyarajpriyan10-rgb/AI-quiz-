import { extractText } from 'unpdf';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'while', 'with', 'without', 'about', 'against',
  'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'from',
  'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'then', 'once',
  'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more',
  'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than',
  'too', 'very', 's', 't', 'can', 'will', 'just', 'don', 'should', 'now', 'is', 'am', 'are',
  'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'having', 'do', 'does', 'did',
  'doing', 'would', 'could', 'ought', 'it', 'its', 'itself', 'they', 'them', 'their', 'theirs',
  'themselves', 'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself', 'we', 'us',
  'our', 'ours', 'ourselves', 'you', 'your', 'yours', 'yourself', 'yourselves', 'i', 'me',
  'my', 'mine', 'myself', 'this', 'that', 'these', 'those', 'which', 'who', 'whom', 'whose',
  'what', 'also', 'as', 'at', 'by', 'for', 'of', 'may', 'might', 'must', 'shall', 'however',
  'therefore', 'thus', 'hence', 'moreover', 'furthermore', 'because', 'since', 'although',
  'though', 'even', 'many', 'much', 'several', 'often', 'usually', 'always', 'never', 'well',
  'still', 'already', 'yet', 'per', 'via', 'using', 'used', 'use', 'make', 'makes', 'made',
  'including', 'include', 'includes', 'within', 'across', 'along', 'among', 'around', 'become',
  'becomes', 'became', 'one', 'two', 'three', 'first', 'second', 'third', 'new', 'based',
  'like', 'called', 'known', 'refers', 'refer', 'example', 'examples', 'given', 'form', 'forms',
]);

export const MIN_WORD_COUNT = 30;
export const MIN_CHAR_COUNT = 180;
export const MAX_CHAR_COUNT = 120000;

export function cleanText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00A0/g, ' ')
    // Strip non-printable control characters while keeping newlines and tabs
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    // Remove decorative bullets/symbols while preserving standard sentence punctuation
    .replace(/[^\w\s.,;:!?'"()[\]{}%$/+\-=&@#*]/g, ' ')
    // Collapse repeated spaces/tabs on a line
    .replace(/[ \t]+/g, ' ')
    // Normalize excessive blank lines
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

export function segmentSentences(text: string): string[] {
  if (!text) return [];
  const protectedText = text
    .replace(/\b(e\.g|i\.e|vs|Dr|Mr|Mrs|Ms|Prof|Inc|Ltd|Fig|No|Eq)\./gi, '$1<DOT>')
    .replace(/(\d)\.(\d)/g, '$1<DEC>$2');

  const rawSentences = protectedText
    .split(/(?<=[.!?])\s+|\n{2,}/)
    .map((s) => s.replace(/<DOT>/g, '.').replace(/<DEC>/g, '.').trim())
    .filter((s) => s.length >= 18 && /[a-zA-Z]/.test(s));

  return rawSentences;
}

export function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'-]+/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^['-]+|['-]+$/g, ''))
    .filter((token) => token.length > 1);
}

export function removeStopwords(tokens: string[]): string[] {
  return tokens.filter((token) => !STOPWORDS.has(token) && !/^\d+$/.test(token));
}

export function lemmatizeToken(token: string): string {
  const w = token.toLowerCase();
  if (w.length <= 4) return w;
  if (w.endsWith('ies') && w.length > 5) return `${w.slice(0, -3)}y`;
  if (w.endsWith('ing') && w.length > 6) {
    const stem = w.slice(0, -3);
    if (stem.endsWith(stem[stem.length - 1] + stem[stem.length - 1])) {
      return stem.slice(0, -1);
    }
    return stem;
  }
  if (w.endsWith('ed') && w.length > 5) {
    const stem = w.slice(0, -2);
    return stem;
  }
  if (w.endsWith('es') && /(ches|shes|sses|xes|zes)$/.test(w)) {
    return w.slice(0, -2);
  }
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('is') && !w.endsWith('us')) {
    return w.slice(0, -1);
  }
  return w;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  word_count: number;
  character_count: number;
  sentence_count: number;
}

export function validateEducationalText(cleaned: string): ValidationResult {
  const tokens = tokenizeWords(cleaned);
  const sentences = segmentSentences(cleaned);
  const wordCount = tokens.length;
  const charCount = cleaned.length;
  const sentenceCount = sentences.length;

  if (!cleaned) {
    return {
      valid: false,
      error: 'Please enter educational content or upload a PDF/TXT file.',
      word_count: 0,
      character_count: 0,
      sentence_count: 0,
    };
  }

  if (charCount > MAX_CHAR_COUNT) {
    return {
      valid: false,
      error: `Content exceeds the ${MAX_CHAR_COUNT.toLocaleString()} character limit. Please upload a shorter section.`,
      word_count: wordCount,
      character_count: charCount,
      sentence_count: sentenceCount,
    };
  }

  if (wordCount < MIN_WORD_COUNT || charCount < MIN_CHAR_COUNT) {
    return {
      valid: false,
      error: `Insufficient educational content. Please provide at least ${MIN_WORD_COUNT} words (currently ${wordCount} words) so meaningful questions can be generated.`,
      word_count: wordCount,
      character_count: charCount,
      sentence_count: sentenceCount,
    };
  }

  if (sentenceCount < 2) {
    return {
      valid: false,
      error: 'Please provide at least two complete sentences of learning material.',
      word_count: wordCount,
      character_count: charCount,
      sentence_count: sentenceCount,
    };
  }

  return {
    valid: true,
    word_count: wordCount,
    character_count: charCount,
    sentence_count: sentenceCount,
  };
}

export function chunkText(text: string, maxChunkChars = 4200): string[] {
  const sentences = segmentSentences(text);
  if (sentences.length === 0) return [text.slice(0, maxChunkChars)];

  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (current.length + sentence.length + 1 > maxChunkChars && current.length > 0) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current.trim().length > 0) {
    chunks.push(current.trim());
  }

  return chunks;
}

export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  const uint8 = new Uint8Array(buffer);
  const { text } = await extractText(uint8, { mergePages: true });
  return typeof text === 'string' ? text : '';
}

export function extractTextFromTxtBuffer(buffer: Buffer): string {
  return buffer.toString('utf-8').replace(/^\uFEFF/, '');
}
