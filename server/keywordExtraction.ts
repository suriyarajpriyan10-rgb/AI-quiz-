import { lemmatizeToken, removeStopwords, segmentSentences, tokenizeWords } from './preprocessing.js';

export interface RankedKeyword {
  term: string;
  frequency: number;
  score: number;
}

const TOPIC_LEXICON: Array<{ topic: string; terms: string[] }> = [
  {
    topic: 'Machine Learning & AI',
    terms: [
      'machine learning', 'artificial intelligence', 'neural network', 'deep learning',
      'algorithm', 'supervised', 'unsupervised', 'reinforcement', 'transformer', 'model',
      'training', 'dataset', 'classification', 'regression', 'nlp', 'token', 'embedding',
      'gradient', 'overfitting', 'llm', 'generative', 'inference',
    ],
  },
  {
    topic: 'Data Science & Statistics',
    terms: [
      'statistics', 'probability', 'variance', 'deviation', 'distribution', 'correlation',
      'hypothesis', 'regression', 'pandas', 'numpy', 'visualization', 'feature', 'data',
      'analytics', 'sample', 'mean', 'median', 'outlier', 'p-value', 'bayesian',
    ],
  },
  {
    topic: 'Computer Science & Software',
    terms: [
      'compiler', 'operating system', 'database', 'sql', 'api', 'protocol', 'encryption',
      'cybersecurity', 'network', 'tcp', 'http', 'thread', 'memory', 'algorithm', 'pointer',
      'architecture', 'microservices', 'cloud', 'docker', 'git', 'javascript', 'python',
    ],
  },
  {
    topic: 'Biology & Life Sciences',
    terms: [
      'cell', 'dna', 'rna', 'protein', 'photosynthesis', 'mitosis', 'meiosis', 'ecosystem',
      'organism', 'enzyme', 'membrane', 'genetics', 'evolution', 'chromosome', 'respiration',
      'bacteria', 'virus', 'neuron', 'metabolism', 'hemoglobin', 'oxygen',
    ],
  },
  {
    topic: 'Physics & Engineering',
    terms: [
      'velocity', 'acceleration', 'momentum', 'force', 'energy', 'thermodynamics', 'entropy',
      'quantum', 'wavelength', 'frequency', 'electromagnetic', 'voltage', 'current', 'circuit',
      'gravity', 'relativity', 'optics', 'torque', 'pressure', 'mass',
    ],
  },
  {
    topic: 'Chemistry & Materials',
    terms: [
      'molecule', 'atom', 'electron', 'proton', 'covalent', 'ionic', 'reaction', 'catalyst',
      'acid', 'base', 'oxidation', 'reduction', 'molar', 'periodic', 'compound', 'polymer',
      'bond', 'isotope', 'ph', 'solvent',
    ],
  },
  {
    topic: 'History & Social Studies',
    terms: [
      'century', 'empire', 'revolution', 'treaty', 'constitution', 'democracy', 'parliament',
      'colonial', 'dynasty', 'renaissance', 'industrial', 'war', 'independence', 'civilization',
      'economy', 'trade', 'republic',
    ],
  },
  {
    topic: 'Economics & Business',
    terms: [
      'inflation', 'gdp', 'monetary', 'fiscal', 'supply', 'demand', 'market', 'revenue',
      'profit', 'equity', 'investment', 'interest rate', 'balance sheet', 'strategy',
      'marketing', 'tariff', 'elasticity', 'capital',
    ],
  },
  {
    topic: 'Mathematics',
    terms: [
      'theorem', 'equation', 'derivative', 'integral', 'matrix', 'vector', 'polynomial',
      'logarithm', 'geometry', 'triangle', 'probability', 'prime', 'function', 'limit',
      'calculus', 'algebra', 'eigenvalue',
    ],
  },
];

export function extractKeywords(text: string, limit = 12): RankedKeyword[] {
  const sentences = segmentSentences(text);
  const allTokens = removeStopwords(tokenizeWords(text));
  if (allTokens.length === 0) return [];

  const lemmaCounts = new Map<string, number>();
  const surfaceForm = new Map<string, Map<string, number>>();
  const firstSeen = new Map<string, number>();

  allTokens.forEach((token, index) => {
    const lemma = lemmatizeToken(token);
    if (lemma.length < 3) return;
    lemmaCounts.set(lemma, (lemmaCounts.get(lemma) ?? 0) + 1);
    if (!firstSeen.has(lemma)) firstSeen.set(lemma, index);

    const forms = surfaceForm.get(lemma) ?? new Map<string, number>();
    forms.set(token, (forms.get(token) ?? 0) + 1);
    surfaceForm.set(lemma, forms);
  });

  // Extract repeated informative bigrams for domain concepts
  const bigramCounts = new Map<string, number>();
  for (const sentence of sentences) {
    const tokens = tokenizeWords(sentence);
    for (let i = 0; i < tokens.length - 1; i++) {
      const a = tokens[i];
      const b = tokens[i + 1];
      if (a.length < 3 || b.length < 3) continue;
      if (removeStopwords([a]).length === 0 || removeStopwords([b]).length === 0) continue;
      const bigram = `${a} ${b}`;
      bigramCounts.set(bigram, (bigramCounts.get(bigram) ?? 0) + 1);
    }
  }

  const results: RankedKeyword[] = [];
  const usedTerms = new Set<string>();

  // Prioritize recurring multi-word concepts
  for (const [bigram, freq] of bigramCounts.entries()) {
    if (freq >= 2) {
      results.push({
        term: toTitleCase(bigram),
        frequency: freq,
        score: Number((freq * 1.9 + 1.2).toFixed(2)),
      });
      usedTerms.add(bigram.toLowerCase());
    }
  }

  const maxFreq = Math.max(...Array.from(lemmaCounts.values()), 1);

  for (const [lemma, freq] of lemmaCounts.entries()) {
    const forms = surfaceForm.get(lemma)!;
    const bestSurface = Array.from(forms.entries()).sort((a, b) => b[1] - a[1])[0][0];
    if (usedTerms.has(bestSurface.toLowerCase())) continue;

    // Positional boost for terms introduced early in the material
    const position = firstSeen.get(lemma) ?? allTokens.length;
    const positionBoost = Math.max(0, 1 - position / Math.max(allTokens.length, 1)) * 0.6;
    const lengthBoost = Math.min(bestSurface.length / 12, 0.7);
    const normalizedTf = freq / maxFreq;
    const score = Number((normalizedTf * 2.5 + freq * 0.45 + positionBoost + lengthBoost).toFixed(2));

    results.push({
      term: toTitleCase(bestSurface),
      frequency: freq,
      score,
    });
    usedTerms.add(bestSurface.toLowerCase());
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function extractEntities(text: string, limit = 10): string[] {
  const entityMap = new Map<string, number>();

  // Multi-word capitalized proper nouns & named concepts
  const properNounPattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\b/g;
  let match: RegExpExecArray | null;
  while ((match = properNounPattern.exec(text)) !== null) {
    const phrase = match[1].trim();
    if (phrase.length < 4) continue;
    const firstWord = phrase.split(' ')[0].toLowerCase();
    if (['the', 'this', 'that', 'these', 'those', 'when', 'while', 'however', 'in', 'for'].includes(firstWord)) {
      continue;
    }
    entityMap.set(phrase, (entityMap.get(phrase) ?? 0) + 2);
  }

  // Technical acronyms (e.g. NLP, HTTP, DNA, CPU, LLM)
  const acronymPattern = /\b([A-Z]{2,6})\b/g;
  while ((match = acronymPattern.exec(text)) !== null) {
    const acr = match[1];
    if (['THE', 'AND', 'FOR', 'NOT', 'BUT', 'ARE', 'ALL', 'ONE', 'TWO', 'PDF', 'TXT', 'FAQ'].includes(acr)) {
      continue;
    }
    entityMap.set(acr, (entityMap.get(acr) ?? 0) + 1.5);
  }

  // Significant historical years or quantitative anchors
  const yearPattern = /\b(1[5-9]\d{2}|20[0-2]\d)\b/g;
  while ((match = yearPattern.exec(text)) !== null) {
    entityMap.set(match[1], (entityMap.get(match[1]) ?? 0) + 1);
  }

  return Array.from(entityMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([term]) => term)
    .slice(0, limit);
}

export function categorizeTopic(text: string, keywords: RankedKeyword[]): string {
  const lower = text.toLowerCase();
  let bestTopic = '';
  let bestScore = 0;

  for (const entry of TOPIC_LEXICON) {
    let score = 0;
    for (const term of entry.terms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
      const matches = lower.match(regex);
      if (matches) {
        score += Math.min(matches.length, 4) * (term.includes(' ') ? 2.2 : 1.2);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = entry.topic;
    }
  }

  if (bestTopic && bestScore >= 2.5) {
    return bestTopic;
  }

  if (keywords.length >= 2) {
    return `${keywords[0].term} & ${keywords[1].term}`;
  }
  return keywords[0]?.term || 'General Education';
}

function toTitleCase(input: string): string {
  return input
    .split(/\s+/)
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}
