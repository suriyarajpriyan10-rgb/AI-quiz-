import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  cleanText,
  extractTextFromPdfBuffer,
  extractTextFromTxtBuffer,
  validateEducationalText,
} from './server/preprocessing.js';
import { categorizeTopic, extractEntities, extractKeywords } from './server/keywordExtraction.js';
import {
  AI_MODEL_ID,
  generateQuizFromContent,
  isAiEngineConfigured,
} from './server/questionGenerator.js';
import { evaluateQuiz } from './server/quizEvaluator.js';
import {
  QUIZZES_FILE,
  RESULTS_FILE,
  buildExportPayload,
  deleteQuizById,
  getDashboardStats,
  getLatestResultForQuiz,
  getPublicQuizById,
  getStorageCounts,
  getStoredQuizById,
  initStorage,
  listQuizHistory,
  saveQuiz,
  saveQuizResult,
  stripQuizAnswers,
} from './server/quizManager.js';
import type { DifficultyPreference, QuestionType, SubmittedAnswerMap } from './src/types.js';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

// Ensure JSON storage exists at boot
initStorage();

app.use(express.json({ limit: '5mb' }));

// Configure memory-based upload with strict file type & size validation
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isAllowedExt = ext === '.pdf' || ext === '.txt';
    const isAllowedMime =
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'text/plain' ||
      file.mimetype === 'application/octet-stream';
    if (isAllowedExt && isAllowedMime) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Please upload a PDF (.pdf) or plain text (.txt) file.'));
    }
  },
});

function buildPreviewResponse(
  rawText: string,
  sourceType: 'text' | 'pdf' | 'txt',
  filename?: string
) {
  const cleaned = cleanText(rawText);
  const validation = validateEducationalText(cleaned);
  const keywords = extractKeywords(cleaned, 10);
  const entities = extractEntities(cleaned, 8);
  const topic = categorizeTopic(cleaned, keywords);
  const estimatedMax = Math.min(20, Math.max(3, Math.floor(validation.sentence_count * 1.4)));

  return {
    cleaned_text: cleaned,
    preview_text: cleaned.slice(0, 1400),
    word_count: validation.word_count,
    character_count: validation.character_count,
    sentence_count: validation.sentence_count,
    estimated_max_questions: validation.valid ? estimatedMax : 0,
    topic,
    keywords,
    entities,
    valid: validation.valid,
    ...(validation.error ? { validation_error: validation.error } : {}),
    ...(filename ? { filename } : {}),
    source_type: sourceType,
  };
}

// 1. Health check
app.get('/api/health', (_req: Request, res: Response) => {
  const configured = isAiEngineConfigured();
  const counts = getStorageCounts();
  res.json({
    status: 'ok',
    ai_engine: {
      configured,
      provider: 'Gemini Interactions API',
      model: AI_MODEL_ID,
      status: configured ? 'ready' : 'unconfigured',
    },
    storage: {
      type: 'json_files',
      quizzes_file: path.relative(process.cwd(), QUIZZES_FILE),
      results_file: path.relative(process.cwd(), RESULTS_FILE),
      quizzes_count: counts.quizzes_count,
      results_count: counts.results_count,
    },
  });
});

// 2. Upload PDF or TXT and return extracted NLP preview
app.post('/api/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file uploaded. Please attach a .pdf or .txt file.' });
      return;
    }

    const ext = path.extname(file.originalname).toLowerCase();
    let extracted = '';
    let sourceType: 'pdf' | 'txt' = 'txt';

    if (ext === '.pdf') {
      sourceType = 'pdf';
      extracted = await extractTextFromPdfBuffer(file.buffer);
    } else if (ext === '.txt') {
      sourceType = 'txt';
      extracted = extractTextFromTxtBuffer(file.buffer);
    } else {
      res.status(400).json({ error: 'Unsupported file type. Only PDF and TXT files are accepted.' });
      return;
    }

    if (!extracted || extracted.trim().length === 0) {
      res.status(422).json({
        error:
          sourceType === 'pdf'
            ? 'No readable text could be extracted from this PDF. It may be scanned or image-based.'
            : 'The uploaded TXT file is empty.',
      });
      return;
    }

    const preview = buildPreviewResponse(extracted, sourceType, path.basename(file.originalname));
    res.json(preview);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to process uploaded file.';
    res.status(400).json({ error: message });
  }
});

// 3. NLP Preview for pasted text
app.post('/api/preview', (req: Request, res: Response) => {
  const content = typeof req.body?.content === 'string' ? req.body.content : '';
  const sourceType =
    req.body?.source_type === 'pdf' || req.body?.source_type === 'txt'
      ? req.body.source_type
      : 'text';
  const filename = typeof req.body?.filename === 'string' ? req.body.filename : undefined;
  res.json(buildPreviewResponse(content, sourceType, filename));
});

// 4. Generate quiz via Generative AI + NLP pipeline
app.post('/api/generate', async (req: Request, res: Response) => {
  try {
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const questionCount = Number(req.body?.question_count ?? 8);
    const difficultyRaw = String(req.body?.difficulty ?? 'mixed').toLowerCase();
    const allowedDiffs: DifficultyPreference[] = ['easy', 'medium', 'hard', 'mixed', 'adaptive'];
    const difficulty: DifficultyPreference = allowedDiffs.includes(
      difficultyRaw as DifficultyPreference
    )
      ? (difficultyRaw as DifficultyPreference)
      : 'mixed';

    const rawTypes = Array.isArray(req.body?.question_types)
      ? req.body.question_types
      : ['mcq', 'true_false', 'fill_blank'];
    const questionTypes = rawTypes.filter((t: unknown): t is QuestionType =>
      t === 'mcq' || t === 'true_false' || t === 'fill_blank'
    );

    if (!Number.isFinite(questionCount) || questionCount < 1 || questionCount > 20) {
      res.status(400).json({ error: 'Question count must be between 1 and 20.' });
      return;
    }

    if (questionTypes.length === 0) {
      res.status(400).json({ error: 'Please select at least one question type.' });
      return;
    }

    const sourceType =
      req.body?.source_type === 'pdf' || req.body?.source_type === 'txt'
        ? req.body.source_type
        : 'text';
    const filename = typeof req.body?.filename === 'string' ? req.body.filename : undefined;

    const storedQuiz = await generateQuizFromContent({
      content,
      question_count: questionCount,
      difficulty,
      question_types: questionTypes,
      source_type: sourceType,
      filename,
    });

    saveQuiz(storedQuiz);
    res.status(201).json(stripQuizAnswers(storedQuiz));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Quiz generation failed.';
    const status = message.includes('at least') || message.includes('exceeds') || message.includes('Please enter') ? 400 : 500;
    res.status(status).json({ error: message });
  }
});

// 5. List quiz history
app.get('/api/quizzes', (_req: Request, res: Response) => {
  res.json({ quizzes: listQuizHistory() });
});

// 6. Get aggregated analytics stats
app.get('/api/stats', (_req: Request, res: Response) => {
  res.json(getDashboardStats());
});

// 7. Retrieve quiz WITHOUT correct answers
app.get('/api/quiz/:quizId', (req: Request, res: Response) => {
  const quizId = String(req.params.quizId || '').trim();
  const publicQuiz = getPublicQuizById(quizId);
  if (!publicQuiz) {
    res.status(404).json({ error: 'Quiz not found.' });
    return;
  }
  res.json(publicQuiz);
});

// 8. Delete quiz & associated results
app.delete('/api/quiz/:quizId', (req: Request, res: Response) => {
  const quizId = String(req.params.quizId || '').trim();
  const deleted = deleteQuizById(quizId);
  if (!deleted) {
    res.status(404).json({ error: 'Quiz not found.' });
    return;
  }
  res.json({ deleted: true, id: quizId });
});

// 9. Submit answers & evaluate on backend
app.post('/api/submit', (req: Request, res: Response) => {
  const quizId = typeof req.body?.quiz_id === 'string' ? req.body.quiz_id.trim() : '';
  const answers =
    req.body?.answers && typeof req.body.answers === 'object' && !Array.isArray(req.body.answers)
      ? (req.body.answers as SubmittedAnswerMap)
      : {};

  if (!quizId) {
    res.status(400).json({ error: 'Missing quiz_id in submission payload.' });
    return;
  }

  const storedQuiz = getStoredQuizById(quizId);
  if (!storedQuiz) {
    res.status(404).json({ error: 'Quiz not found.' });
    return;
  }

  const result = evaluateQuiz(storedQuiz, answers);
  saveQuizResult(result);
  res.json(result);
});

// 10. Retrieve evaluation results for a quiz
app.get('/api/results/:quizId', (req: Request, res: Response) => {
  const quizId = String(req.params.quizId || '').trim();
  const result = getLatestResultForQuiz(quizId);
  if (!result) {
    res.status(404).json({ error: 'No evaluation results found for this quiz yet.' });
    return;
  }
  res.json(result);
});

// 11. Export quiz & answer key as JSON download
app.get('/api/export/:quizId', (req: Request, res: Response) => {
  const quizId = String(req.params.quizId || '').trim();
  const storedQuiz = getStoredQuizById(quizId);
  if (!storedQuiz) {
    res.status(404).json({ error: 'Quiz not found.' });
    return;
  }
  const payload = buildExportPayload(storedQuiz);
  const safeName = storedQuiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName || storedQuiz.id}-answer-key.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

// Error handler for Multer / JSON parsing errors
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'File exceeds the 10 MB upload limit.' });
    return;
  }
  res.status(400).json({ error: err.message || 'Bad request.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Quiz Generator server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
