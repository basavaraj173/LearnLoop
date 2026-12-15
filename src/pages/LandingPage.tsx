import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Compass,
  Flame,
  Lightbulb,
  Puzzle,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { apiRequest } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { PageRoute, TopicItem } from '../types.ts';

interface LandingPageProps {
  onNavigate: (route: PageRoute, opts?: { topic?: string; authTab?: 'login' | 'register' }) => void;
}

const MINI_CHALLENGE_STEPS = [
  {
    prompt: 'Fibonacci Spiral Tiles: What number completes the sequence?',
    tiles: ['2', '3', '5', '8', '13', '?'],
    options: ['18', '20', '21', '26'],
    answer: '21',
    insight: 'Each tile sums the previous two: 8 + 13 = 21. Nature uses this ratio in sunflower spirals and shells.',
  },
  {
    prompt: 'Binary Switch Puzzle: Which value equals binary 10110₂?',
    tiles: ['16', '0', '4', '2', '0'],
    options: ['18', '20', '22', '26'],
    answer: '22',
    insight: 'Active bits at weights 16, 4, and 2 add up: 16 + 4 + 2 = 22.',
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { user, loginDemo } = useAuth();
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [demoLoading, setDemoLoading] = useState(false);

  // Interactive Hero Mini-Puzzle state
  const [miniIndex, setMiniIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ topics: TopicItem[] }>('/api/topics')
      .then((res) => setTopics(res.topics))
      .catch(() => {});
  }, []);

  const currentMini = MINI_CHALLENGE_STEPS[miniIndex];
  const isMiniCorrect = selectedOption === currentMini.answer;

  const handleDemoStart = async () => {
    setDemoLoading(true);
    try {
      await loginDemo();
      onNavigate('dashboard');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#5B4FE9] mb-3">
              Explore. Solve. Discover. Repeat.
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-slate-900 leading-[1.08] text-balance mb-5">
              Don’t just learn the answer. Discover it through play.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
              LearnLoop replaces passive memorization with hands-on pattern puzzles, logic labs,
              interactive quizzes, and daily learning streaks that turn curiosity into a habit.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-8">
              <button
                type="button"
                onClick={() => onNavigate(user ? 'puzzles' : 'auth', { authTab: 'register' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Start Learning</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {!user && (
                <>
                  <button
                    type="button"
                    onClick={handleDemoStart}
                    disabled={demoLoading}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <Compass className="w-4 h-4" />
                    <span>{demoLoading ? 'Opening Demo...' : 'Try Demo Account'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('auth', { authTab: 'login' })}
                    className="px-4 py-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('auth', { authTab: 'register' })}
                    className="px-4 py-3 rounded-xl text-slate-700 text-sm font-semibold hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200 max-w-lg">
              <div>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">30+</div>
                <div className="text-xs text-slate-500 mt-0.5">Interactive puzzles</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">6</div>
                <div className="text-xs text-slate-500 mt-0.5">Discovery puzzle modes</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">5</div>
                <div className="text-xs text-slate-500 mt-0.5">Core subject tracks</div>
              </div>
            </div>
          </div>

          {/* Right Column: Editorial Learning Illustration + Live Playable Hero Puzzle */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
              <img
                src="/src/assets/images/hero_learnloop_discovery_1797333028985.jpg"
                alt="Tactile geometric wooden blocks, brass compass, numbered tiles, and design notebook"
                referrerPolicy="no-referrer"
                className="w-full h-56 sm:h-64 object-cover"
              />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 flex-1 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-4 mb-3">
                  <span className="text-xs font-medium text-slate-500">
                    Interactive Preview · Pattern Lab
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMiniIndex((prev) => (prev + 1) % MINI_CHALLENGE_STEPS.length);
                      setSelectedOption(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B4FE9] hover:text-indigo-800 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Next Puzzle</span>
                  </button>
                </div>

                <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 mb-4">
                  {currentMini.prompt}
                </h2>

                <div className="flex flex-wrap items-center gap-2 mb-4">
                  {currentMini.tiles.map((tile, idx) => (
                    <span
                      key={`${tile}-${idx}`}
                      className={`min-w-[44px] h-11 px-3 rounded-xl flex items-center justify-center font-mono text-sm font-semibold tabular-nums ${
                        tile === '?'
                          ? 'bg-indigo-50 border-2 border-dashed border-[#5B4FE9] text-[#5B4FE9]'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      {tile}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {currentMini.options.map((opt) => {
                    const isPicked = selectedOption === opt;
                    const isRight = opt === currentMini.answer;
                    let btnClass =
                      'bg-slate-50 border-slate-200 text-slate-800 hover:border-[#5B4FE9] hover:bg-indigo-50/50';
                    if (isPicked && isRight) {
                      btnClass = 'bg-emerald-50 border-emerald-500 text-emerald-800';
                    } else if (isPicked && !isRight) {
                      btnClass = 'bg-red-50 border-red-400 text-red-800';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedOption(opt)}
                        className={`py-2.5 rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors cursor-pointer ${btnClass}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedOption && (
                <div
                  className={`mt-4 rounded-xl px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 ${
                    isMiniCorrect
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}
                >
                  {isMiniCorrect ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-semibold">
                      {isMiniCorrect ? 'Pattern Discovered! ' : 'Try again — '}
                    </span>
                    {isMiniCorrect
                      ? currentMini.insight
                      : 'Compare how adjacent tiles combine to produce the next step.'}
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Featured Learning Categories */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-medium text-[#0284C7] mb-1.5">Curated Domains</p>
              <h2 className="font-display text-3xl font-bold text-slate-900 text-balance">
                Five playgrounds built for curiosity
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('topics')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5B4FE9] hover:text-indigo-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Explore all topics</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {topics.map((topic, idx) => (
              <div
                key={topic.slug}
                className={`group rounded-2xl bg-[#F7F8FC] border border-slate-200 overflow-hidden flex flex-col ${
                  idx === 0 ? 'lg:col-span-2 lg:flex-row' : ''
                }`}
              >
                <div
                  className={`${
                    idx === 0 ? 'lg:w-1/2 h-56 lg:h-auto' : 'h-44'
                  } overflow-hidden bg-white shrink-0`}
                >
                  <img
                    src={topic.imageUrl}
                    alt={topic.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
                <div className="p-6 flex flex-col justify-between flex-1">
                  <div>
                    <div className="text-xs text-slate-500 mb-2 tabular-nums">
                      {topic.totalPuzzles} puzzles · {topic.totalQuestions} quiz questions
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                      {topic.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {topic.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 pt-3 border-t border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => onNavigate('puzzles', { topic: topic.slug })}
                      className="text-sm font-semibold text-[#5B4FE9] hover:text-indigo-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Play Puzzles</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('quizzes', { topic: topic.slug })}
                      className="text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Take Quiz
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-medium text-orange-600 mb-1.5">The Learning Loop</p>
          <h2 className="font-display text-3xl font-bold text-slate-900 text-balance">
            How active discovery replaces passive reading
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01. Explore',
              title: 'Pick a curiosity track',
              body: 'Choose from Mathematics, Science, Computer Science, Logic, or General Knowledge.',
              icon: Compass,
              color: 'text-[#5B4FE9] bg-indigo-50',
            },
            {
              step: '02. Solve',
              title: 'Experiment hands-on',
              body: 'Manipulate binary switches, balance levers, match pairs, or deduce hidden constraints.',
              icon: Puzzle,
              color: 'text-[#0284C7] bg-sky-50',
            },
            {
              step: '03. Discover',
              title: 'Uncover the principle',
              body: 'Get instant feedback and concise explanations revealing why a solution works.',
              icon: Lightbulb,
              color: 'text-orange-600 bg-orange-50',
            },
            {
              step: '04. Repeat',
              title: 'Build your daily streak',
              body: 'Earn XP, unlock badges, track quiz accuracy, and extend your consecutive day streak.',
              icon: Flame,
              color: 'text-emerald-600 bg-emerald-50',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="font-mono text-xs font-medium text-slate-500 mb-1">
                  {item.step}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Benefits of Interactive Learning */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-[#5B4FE9] mb-1.5">Why Playful Paradox</p>
              <h2 className="font-display text-3xl font-bold text-slate-900 text-balance mb-4">
                Struggling productively builds stronger recall than watching lectures
              </h2>
              <p className="text-slate-600 leading-relaxed mb-6">
                When you test hypotheses inside a puzzle before seeing the explanation, your brain
                forms durable mental models instead of memorizing surface trivia.
              </p>
              <button
                type="button"
                onClick={() => (user ? onNavigate('dashboard') : handleDemoStart())}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span>{user ? 'Go to Dashboard' : 'Explore Demo Workspace'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                {
                  icon: Brain,
                  title: 'Six Tactile Puzzle Formats',
                  desc: 'Pattern grids, logical deduction boards, word assembly, concept pairing, sequencing, and interactive parameter labs.',
                },
                {
                  icon: Target,
                  title: 'Timed & Untimed Quiz Arena',
                  desc: 'Mix multiple choice, true/false, and fill-in-the-blank questions with full answer explanations.',
                },
                {
                  icon: Flame,
                  title: 'Milestone Streak Calendar',
                  desc: 'Calendar-accurate daily streak tracking with bonus XP milestones at 3, 7, 14, and 30 days.',
                },
                {
                  icon: TrendingUp,
                  title: 'Real Learning Analytics',
                  desc: 'Visual charts track weekly activity, quiz accuracy trends, and category mastery over time.',
                },
              ].map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="rounded-2xl bg-[#F7F8FC] border border-slate-200 p-5"
                  >
                    <Icon className="w-5 h-5 text-[#5B4FE9] mb-3" />
                    <h3 className="font-display text-base font-bold text-slate-900 mb-1.5">
                      {benefit.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{benefit.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-[#F7F8FC] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div>LearnLoop — Explore. Solve. Discover. Repeat.</div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('topics')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Topics
            </button>
            <button
              type="button"
              onClick={() => onNavigate('puzzles')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Puzzle Playground
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Quiz Arena
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
