import { useEffect, useState } from 'react';
import { ArrowRight, Puzzle, Target } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import type { PageRoute, TopicItem } from '../types.ts';

interface TopicsPageProps {
  onNavigate: (route: PageRoute, opts?: { topic?: string }) => void;
}

export function TopicsPage({ onNavigate }: TopicsPageProps) {
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ topics: TopicItem[] }>('/api/topics')
      .then((res) => setTopics(res.topics))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="h-80 rounded-2xl bg-white border border-slate-200" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">Explore Topics</h2>
        <p className="text-sm text-slate-600 mt-1">
          Choose a curiosity domain to solve interactive puzzles or test yourself in the Quiz Arena.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {topics.map((topic) => {
          const pct =
            topic.totalPuzzles > 0
              ? Math.round((topic.solvedPuzzles / topic.totalPuzzles) * 100)
              : 0;
          return (
            <div
              key={topic.slug}
              className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col"
            >
              <div className="h-44 overflow-hidden bg-[#F7F8FC]">
                <img
                  src={topic.imageUrl}
                  alt={topic.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-500 mb-1.5 tabular-nums">
                    {topic.totalPuzzles} puzzles · {topic.totalQuestions} quiz questions
                    {topic.bestQuizScore !== null ? ` · Best quiz ${topic.bestQuizScore}%` : ''}
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 mb-1.5">
                    {topic.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-5">
                    {topic.description}
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs text-slate-600 mb-1 tabular-nums">
                      <span>Puzzle Mastery</span>
                      <span className="font-mono font-semibold">
                        {topic.solvedPuzzles}/{topic.totalPuzzles} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: topic.accentColor }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onNavigate('puzzles', { topic: topic.slug })}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
                    >
                      <Puzzle className="w-3.5 h-3.5" />
                      <span>Play Puzzles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('quizzes', { topic: topic.slug })}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <Target className="w-3.5 h-3.5" />
                      <span>Quiz</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
