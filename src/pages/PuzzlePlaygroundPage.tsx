import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, Puzzle } from 'lucide-react';
import { apiRequest, formatDifficulty, formatPuzzleType, formatTopicName } from '../lib/api.ts';
import { InteractivePuzzleStage } from '../components/InteractivePuzzleStage.tsx';
import type { PageRoute, PuzzleItem } from '../types.ts';

interface PuzzlePlaygroundPageProps {
  initialTopic?: string;
  onNavigate: (route: PageRoute) => void;
}

export function PuzzlePlaygroundPage({
  initialTopic = 'all',
  onNavigate,
}: PuzzlePlaygroundPageProps) {
  const [topicFilter, setTopicFilter] = useState(initialTopic);
  const [typeFilter, setTypeFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [puzzles, setPuzzles] = useState<PuzzleItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTopicFilter(initialTopic);
  }, [initialTopic]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (topicFilter !== 'all') params.set('topic', topicFilter);
    if (typeFilter !== 'all') params.set('type', typeFilter);
    if (difficultyFilter !== 'all') params.set('difficulty', difficultyFilter);

    apiRequest<{ puzzles: PuzzleItem[] }>(`/api/puzzles?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setPuzzles(res.puzzles);
        setActiveIndex(0);
      })
      .catch((err) => {
        if (!active) return;
        setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [topicFilter, typeFilter, difficultyFilter]);

  const activePuzzle = puzzles[activeIndex];

  const handlePuzzleSolved = (puzzleId: string, explanation: string) => {
    setPuzzles((prev) =>
      prev.map((p) => (p.id === puzzleId ? { ...p, solved: true, explanation } : p)),
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Interactive Puzzle Playground
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Solve one hands-on challenge at a time across patterns, logic, words, matching, sequences, and discovery labs.
            </p>
          </div>
          <div className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
            {puzzles.filter((p) => p.solved).length} / {puzzles.length} solved in view
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="filter-topic" className="block text-xs font-medium text-slate-500 mb-1">
              Category
            </label>
            <select
              id="filter-topic"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#5B4FE9]"
            >
              <option value="all">All Categories</option>
              <option value="mathematics">Mathematics</option>
              <option value="science">Science</option>
              <option value="computer-science">Computer Science</option>
              <option value="logical-reasoning">Logical Reasoning</option>
              <option value="general-knowledge">General Knowledge</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="block text-xs font-medium text-slate-500 mb-1">
              Puzzle Format
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#5B4FE9]"
            >
              <option value="all">All 6 Formats</option>
              <option value="pattern">Pattern Recognition</option>
              <option value="logic">Logic Puzzles</option>
              <option value="word">Word Puzzles</option>
              <option value="matching">Matching Puzzles</option>
              <option value="sequence">Sequence Puzzles</option>
              <option value="discovery">Concept Discovery Labs</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-diff" className="block text-xs font-medium text-slate-500 mb-1">
              Difficulty
            </label>
            <select
              id="filter-diff"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:border-[#5B4FE9]"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>
      </div>

      {/* Loading / Error / Empty / Active Puzzle */}
      {loading ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 animate-pulse space-y-4">
          <div className="h-4 w-48 bg-slate-200 rounded" />
          <div className="h-7 w-80 bg-slate-200 rounded" />
          <div className="h-32 w-full bg-slate-100 rounded-xl" />
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
          {error}
        </div>
      ) : !activePuzzle ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <Puzzle className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
            No puzzles match those filters
          </h3>
          <p className="text-sm text-slate-600 mb-4">
            Reset the filters to explore all 30 interactive challenges.
          </p>
          <button
            type="button"
            onClick={() => {
              setTopicFilter('all');
              setTypeFilter('all');
              setDifficultyFilter('all');
            }}
            className="px-4 py-2 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold cursor-pointer"
          >
            Show All Puzzles
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active single challenge */}
          <div className="lg:col-span-8 space-y-4">
            <InteractivePuzzleStage
              puzzle={activePuzzle}
              onSolved={handlePuzzleSolved}
              onRequireAuth={() => onNavigate('auth')}
            />

            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous Puzzle</span>
              </button>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Challenge {activeIndex + 1} of {puzzles.length}
              </span>
              <button
                type="button"
                disabled={activeIndex >= puzzles.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(puzzles.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <span>Next Puzzle</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Challenge Queue Rail */}
          <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-500 px-2 mb-3">
              Filtered Challenges ({puzzles.length})
            </div>
            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
              {puzzles.map((p, idx) => {
                const selected = idx === activeIndex;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                      selected
                        ? 'bg-indigo-50 text-[#5B4FE9]'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{p.title}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {formatTopicName(p.topicSlug)} · {formatPuzzleType(p.type)} ·{' '}
                        {formatDifficulty(p.difficulty)}
                      </div>
                    </div>
                    {p.solved && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
