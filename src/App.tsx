import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  deleteQuiz,
  fetchQuizById,
  fetchQuizHistory,
  fetchResultsByQuizId,
  fetchStats,
  submitQuizAnswers,
} from './api';
import { AnalyticsView } from './components/AnalyticsView';
import { DashboardView } from './components/DashboardView';
import { GeneratorView } from './components/GeneratorView';
import { Header, type ActiveRoute } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { QuizView } from './components/QuizView';
import { ResultsView } from './components/ResultsView';
import type {
  DashboardStats,
  PublicQuiz,
  QuizHistoryItem,
  QuizResult,
  SubmittedAnswerMap,
} from './types';

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>('dashboard');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [history, setHistory] = useState<QuizHistoryItem[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<PublicQuiz | null>(null);
  const [activeResult, setActiveResult] = useState<QuizResult | null>(null);
  const [loadingOverlay, setLoadingOverlay] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const [statsRes, historyRes] = await Promise.all([fetchStats(), fetchQuizHistory()]);
      setStats(statsRes);
      setHistory(historyRes);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const navigate = (nextRoute: ActiveRoute) => {
    setGlobalError(null);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenQuiz = async (quizId: string) => {
    setGlobalError(null);
    setLoadingOverlay(true);
    try {
      const quiz = await fetchQuizById(quizId);
      setActiveQuiz(quiz);
      setRoute('quiz');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to load quiz.');
    } finally {
      setLoadingOverlay(false);
    }
  };

  const handleViewResults = async (quizId: string) => {
    setGlobalError(null);
    setLoadingOverlay(true);
    try {
      const result = await fetchResultsByQuizId(quizId);
      setActiveResult(result);
      setRoute('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'No evaluation results found.');
    } finally {
      setLoadingOverlay(false);
    }
  };

  const handleQuizGenerated = async (quiz: PublicQuiz) => {
    setActiveQuiz(quiz);
    setActiveResult(null);
    setRoute('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await refreshData();
  };

  const handleSubmitQuiz = async (answers: SubmittedAnswerMap) => {
    if (!activeQuiz) return;
    const result = await submitQuizAnswers(activeQuiz.id, answers);
    setActiveResult(result);
    setRoute('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await refreshData();
  };

  const handleDeleteQuiz = async (quizId: string) => {
    setGlobalError(null);
    try {
      await deleteQuiz(quizId);
      if (activeQuiz?.id === quizId) setActiveQuiz(null);
      if (activeResult?.quiz_id === quizId) setActiveResult(null);
      await refreshData();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to delete quiz.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FC] text-slate-900">
      <Header activeRoute={route} onNavigate={navigate} />

      {globalError && (
        <div className="max-w-7xl w-full mx-auto px-6 pt-5">
          <div
            role="alert"
            className="flex items-center justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{globalError}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalError(null)}
              className="text-xs font-semibold text-red-700 hover:text-red-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {loadingOverlay ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <span className="text-sm font-medium">Loading assessment...</span>
          </div>
        ) : route === 'dashboard' ? (
          <DashboardView
            stats={stats}
            history={history}
            onNavigate={navigate}
            onOpenQuiz={(id) => void handleOpenQuiz(id)}
            onViewResults={(id) => void handleViewResults(id)}
          />
        ) : route === 'generator' ? (
          <GeneratorView
            recommendedDifficulty={stats?.recommended_difficulty ?? 'medium'}
            onQuizGenerated={(quiz) => void handleQuizGenerated(quiz)}
          />
        ) : route === 'quiz' && activeQuiz ? (
          <QuizView
            quiz={activeQuiz}
            onSubmit={handleSubmitQuiz}
            onExit={() => navigate('history')}
          />
        ) : route === 'results' && activeResult ? (
          <ResultsView
            result={activeResult}
            onRetry={(id) => void handleOpenQuiz(id)}
            onNewQuiz={() => navigate('generator')}
          />
        ) : route === 'history' ? (
          <HistoryView
            history={history}
            onOpenQuiz={(id) => void handleOpenQuiz(id)}
            onViewResults={(id) => void handleViewResults(id)}
            onDeleteQuiz={handleDeleteQuiz}
            onCreateNew={() => navigate('generator')}
          />
        ) : route === 'analytics' ? (
          <AnalyticsView stats={stats} onGenerateClick={() => navigate('generator')} />
        ) : (
          <DashboardView
            stats={stats}
            history={history}
            onNavigate={navigate}
            onOpenQuiz={(id) => void handleOpenQuiz(id)}
            onViewResults={(id) => void handleViewResults(id)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>AI Quiz Generator · Project AI-LT-003 · Data Alcott Systems</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('generator')}
              className="hover:text-slate-800 cursor-pointer"
            >
              Generator
            </button>
            <button
              type="button"
              onClick={() => navigate('history')}
              className="hover:text-slate-800 cursor-pointer"
            >
              History
            </button>
            <button
              type="button"
              onClick={() => navigate('analytics')}
              className="hover:text-slate-800 cursor-pointer"
            >
              Analytics
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
