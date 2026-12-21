import type { DifficultyLevel, QuestionType } from './types';

export function formatQuestionType(type: QuestionType): string {
  switch (type) {
    case 'mcq':
      return 'MCQ';
    case 'true_false':
      return 'True / False';
    case 'fill_blank':
      return 'Fill in the Blank';
    default:
      return type;
  }
}

export function formatDifficulty(level: DifficultyLevel): string {
  switch (level) {
    case 'easy':
      return 'Easy';
    case 'medium':
      return 'Medium';
    case 'hard':
      return 'Hard';
    default:
      return level;
  }
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatAnswerValue(val: string | boolean | null | undefined): string {
  if (val === null || val === undefined || val === '') return 'Unanswered';
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  return String(val);
}

export const SAMPLE_LEARNING_TEXT = `Machine Learning is a subfield of Artificial Intelligence that enables computer systems to learn patterns from data and improve performance without being explicitly programmed for every rule. In supervised learning, algorithms train on labeled datasets containing input features paired with known output targets, making it well suited for tasks such as classification and regression. Common supervised algorithms include linear regression, decision trees, support vector machines, and neural networks.

Unsupervised learning operates on unlabeled data to discover hidden structures, groupings, or compressed representations. Clustering methods like K-Means partition observations into groups based on similarity, while dimensionality reduction techniques such as Principal Component Analysis simplify complex datasets while preserving important variance. Reinforcement learning takes a different approach: an agent interacts with an environment, performs actions, and receives rewards or penalties in order to learn an optimal decision policy over time.

Natural Language Processing combines linguistics and machine learning so computers can analyze, interpret, and generate human language. Key preprocessing steps include tokenization, stopword removal, lemmatization, and named entity recognition. Modern transformer architectures introduced self-attention mechanisms, allowing models to weigh relationships between all tokens in a sequence simultaneously rather than reading strictly word by word. Overfitting occurs when a model memorizes noise in its training data and performs poorly on unseen test data; engineers mitigate overfitting using cross-validation, regularization, dropout, and larger representative datasets.`;
