import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Play,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';
import {
  apiRequest,
  formatDifficulty,
  formatTopicName,
  getLocalDateKey,
} from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { PageRoute, QuizQuestionClient, QuizSubmissionResult } from '../types.ts';

interface QuizArenaPageProps {
  initialTopic?: string;
  onNavigate: (route: PageRoute) => void;
}

interface QuestionFeedback {
  isCorrect: boolean;
  correctAnswer: string;
  explanation: string;
}

export function QuizArenaPage({ initialTopic = 'all', onNavigate }: QuizArenaPageProps) {
  const { user, loginDemo, applyProgressUpdate, triggerCelebration } = useAuth();

  const [phase, setPhase] = useState<'setup' | 'active' | 'results'>('setup');
  const [topic, setTopic] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState('all');
  const [questionCount, setQuestionCount] = useState(5);
  const [timedMode, setTimedMode] = useState(true);

  const [questions, setQuestions] = useState<QuizQuestionClient[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedFeedback, setCheckedFeedback] = useState<Record<string, QuestionFeedback>>({});

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(120);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<QuizSubmissionResult | null>(null);

  useEffect(() => {
    setTopic(initialTopic);
  }, [initialTopic]);

  // Active quiz timer
  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      if (timedMode) {
        setTimeRemaining((r) => (r > 0 ? r - 1 : 0));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, timedMode]);

  // Auto-submit when countdown hits 0
  useEffect(() => {
    if (phase === 'active' && timedMode && timeRemaining === 0 && !submitting) {
      handleFinishQuiz();
    }
  }, [phase, timedMode, timeRemaining]);

  const handleStartQuiz = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        topic,
        difficulty,
        limit: String(questionCount),
      });
      const res = await apiRequest<{ questions: QuizQuestionClient[] }>(
        `/api/quizzes?${params.toString()}`,
      );
      if (res.questions.length === 0) {
        setError('No quiz questions match that filter. Try selecting All Difficulties.');
        return;
      }
      setQuestions(res.questions);
      setCurrentIdx(0);
      setAnswers({});
      setCheckedFeedback({});
      setElapsedSeconds(0);
      setTimeRemaining(res.questions.length * 30);
      setResults(null);
      setPhase('active');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckCurrent = async (q: QuizQuestionClient) => {
    const userAns = (answers[q.id] ?? '').trim();
    if (!userAns) return;
    try {
      const fb = await apiRequest<QuestionFeedback>('/api/quizzes/check-question', {
        method: 'POST',
        body: JSON.stringify({ questionId: q.id, answer: userAns }),
      });
      setCheckedFeedback((prev) => ({ ...prev, [q.id]: fb }));
    } catch {
      // Non-blocking fallback
    }
  };

  const handleFinishQuiz = async () => {
    if (!user) {
      onNavigate('auth');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        topicSlug: topic === 'all' ? 'mixed' : topic,
        difficulty,
        answers: questions.map((q) => ({
          questionId: q.id,
          answer: answers[q.id] ?? '',
        })),
        timeSpentSeconds: Math.max(1, elapsedSeconds),
        timedMode,
        dateKey: getLocalDateKey(),
      };
      const res = await apiRequest<QuizSubmissionResult>('/api/quizzes/submit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setResults(res);
      setPhase('results');
      applyProgressUpdate(res.progress);
      if (res.unlockedAchievements.length > 0 || res.newStreakMilestones.length > 0) {
        triggerCelebration({
          title:
            res.newStreakMilestones.length > 0
              ? 'Streak Milestone Reached!'
              : 'Quiz Achievement Unlocked!',
          subtitle: `You scored ${res.scorePercent}% (${res.correctCount}/${res.totalQuestions}).`,
          xpAwarded: res.pointsAwarded,
          unlockedAchievements: res.unlockedAchievements,
          newStreakMilestones: res.newStreakMilestones,
        });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (phase === 'setup') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0284C7] flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">Quiz Arena</h2>
              <p className="text-sm text-slate-600">
                Test understanding across multiple-choice, true/false, and fill-in-the-blank challenges.
              </p>
            </div>
          </div>

          {error && (
            <div className="my-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
            <div>
              <label htmlFor="quiz-topic" className="block text-xs font-medium text-slate-600 mb-1.5">
                Subject Category
              </label>
              <select
                id="quiz-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#5B4FE9]"
              >
                <option value="all">Mixed (All 5 Topics)</option>
                <option value="mathematics">Mathematics</option>
                <option value="science">Science</option>
                <option value="computer-science">Computer Science</option>
                <option value="logical-reasoning">Logical Reasoning</option>
                <option value="general-knowledge">General Knowledge</option>
              </select>
            </div>

            <div>
              <label htmlFor="quiz-diff" className="block text-xs font-medium text-slate-600 mb-1.5">
                Difficulty Level
              </label>
              <select
                id="quiz-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#5B4FE9]"
              >
                <option value="all">Balanced Mix</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div>
              <label htmlFor="quiz-count" className="block text-xs font-medium text-slate-600 mb-1.5">
                Number of Questions
              </label>
              <select
                id="quiz-count"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#5B4FE9]"
              >
                <option value={3}>3 Questions (Quick Sprint)</option>
                <option value={5}>5 Questions (Standard)</option>
                <option value={6}>6 Questions (Full Topic)</option>
              </select>
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-slate-200 bg-[#F7F8FC] cursor-pointer">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
                  <Clock className="w-4 h-4 text-orange-500" />
                  <span>Countdown Timer (+20 XP)</span>
                </span>
                <input
                  type="checkbox"
                  checked={timedMode}
                  onChange={(e) => setTimedMode(e.target.checked)}
                  className="w-4 h-4 accent-[#5B4FE9]"
                />
              </label>
            </div>
          </div>

          <div className="mt-7 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500">
              Instant answer check + full explanations at the end of every round.
            </div>
            <button
              type="button"
              onClick={handleStartQuiz}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Play className="w-4 h-4" />
              <span>{loading ? 'Preparing Quiz...' : 'Start Quiz'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'results' && results) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-[#5B4FE9] mb-1">Quiz Complete</p>
              <h2 className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                {results.scorePercent}% Score ({results.correctCount} / {results.totalQuestions})
              </h2>
              <p className="text-sm text-slate-600 mt-1 tabular-nums">
                Completed in {formatTimer(results.timeSpentSeconds)} · +{results.pointsAwarded} XP earned
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Another Quiz</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                View Analytics
              </button>
            </div>
          </div>

          {/* Answer Review */}
          <div className="mt-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              Question-by-Question Review
            </h3>
            {results.reviews.map((rev, idx) => (
              <div
                key={rev.questionId}
                className={`rounded-xl border p-4 ${
                  rev.isCorrect
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : 'bg-red-50/50 border-red-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="text-sm font-semibold text-slate-900">
                    <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                      Q{idx + 1}.
                    </span>
                    {rev.prompt}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                      rev.isCorrect ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {rev.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Correct</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" />
                        <span>Incorrect</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="text-xs text-slate-700 space-y-1 mb-2">
                  <div>
                    <span className="text-slate-500">Your answer: </span>
                    <span className="font-semibold">{rev.userAnswer}</span>
                  </div>
                  {!rev.isCorrect && (
                    <div>
                      <span className="text-slate-500">Correct answer: </span>
                      <span className="font-semibold text-emerald-800">{rev.correctAnswer}</span>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Explanation: </span>
                  {rev.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Active Quiz Phase
  const currentQ = questions[currentIdx];
  const currentAnswer = answers[currentQ.id] ?? '';
  const instantFb = checkedFeedback[currentQ.id];
  const answeredCount = questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="text-xs text-slate-500 tabular-nums">
            Question {currentIdx + 1} of {questions.length} · {formatTopicName(currentQ.topicSlug)} ·{' '}
            {formatDifficulty(currentQ.difficulty)}
          </div>
          <div className="font-mono text-sm font-semibold tabular-nums flex items-center gap-1.5 text-slate-700">
            <Clock className={`w-4 h-4 ${timedMode && timeRemaining <= 20 ? 'text-red-600' : 'text-orange-500'}`} />
            <span>
              {timedMode ? formatTimer(timeRemaining) : formatTimer(elapsedSeconds)}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-6">
          <div
            className="h-full bg-[#5B4FE9] transition-all duration-200"
            style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
          />
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mb-6">
          {currentQ.prompt}
        </h2>

        {/* Answer Inputs */}
        {currentQ.questionType === 'fill_blank' ? (
          <div className="mb-6">
            <label htmlFor="quiz-blank-input" className="block text-xs font-medium text-slate-500 mb-2">
              Type your answer in the blank:
            </label>
            <input
              id="quiz-blank-input"
              type="text"
              disabled={Boolean(instantFb)}
              value={currentAnswer}
              onChange={(e) =>
                setAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
              }
              placeholder="Enter exact word or number..."
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-base font-medium focus:outline-none focus:border-[#5B4FE9] disabled:bg-slate-50"
            />
          </div>
        ) : (
          <div className="space-y-2.5 mb-6">
            {currentQ.options.map((opt) => {
              const picked = currentAnswer === opt;
              let style =
                'bg-white border-slate-200 text-slate-800 hover:border-[#5B4FE9] hover:bg-indigo-50/40';
              if (instantFb) {
                if (opt === instantFb.correctAnswer) {
                  style = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                } else if (picked && !instantFb.isCorrect) {
                  style = 'bg-red-50 border-red-400 text-red-900';
                } else {
                  style = 'bg-slate-50 border-slate-200 text-slate-500';
                }
              } else if (picked) {
                style = 'bg-indigo-50 border-[#5B4FE9] text-[#5B4FE9] font-semibold';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(instantFb)}
                  onClick={() =>
                    setAnswers((prev) => ({ ...prev, [currentQ.id]: opt }))
                  }
                  className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-colors cursor-pointer disabled:cursor-default ${style}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        )}

        {/* Instant Feedback Panel */}
        {instantFb && (
          <div
            className={`mb-6 rounded-xl border px-4 py-3.5 text-sm ${
              instantFb.isCorrect
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-red-50 border-red-200 text-red-950'
            }`}
          >
            <div className="font-semibold flex items-center gap-2 mb-1">
              {instantFb.isCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Correct!</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-red-600" />
                  <span>Incorrect — Answer: {instantFb.correctAnswer}</span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{instantFb.explanation}</p>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            {!instantFb && (
              <button
                type="button"
                disabled={!currentAnswer.trim()}
                onClick={() => handleCheckCurrent(currentQ)}
                className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-semibold text-[#5B4FE9] hover:bg-indigo-100 disabled:opacity-40 cursor-pointer"
              >
                Check Answer
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <span>Next Question</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : user ? (
              <button
                type="button"
                onClick={handleFinishQuiz}
                disabled={submitting || answeredCount === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <span>{submitting ? 'Grading Quiz...' : 'Submit & View Results'}</span>
                <CheckCircle2 className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await loginDemo();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Demo Sign-In to Grade</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('auth')}
                  className="px-4 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-xs font-semibold cursor-pointer"
                >
                  Log In
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
