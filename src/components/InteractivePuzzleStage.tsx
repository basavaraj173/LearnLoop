import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  apiRequest,
  formatDifficulty,
  formatPuzzleType,
  formatTopicName,
  getLocalDateKey,
} from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import type { AchievementItem, PuzzleItem, StreakMilestone, UserProgressSummary } from '../types.ts';

interface AttemptResponse {
  correct: boolean;
  alreadySolved?: boolean;
  attemptsCount: number;
  pointsAwarded: number;
  message?: string;
  hint?: string;
  explanation?: string;
  unlockedAchievements?: AchievementItem[];
  newStreakMilestones?: StreakMilestone[];
  progress?: UserProgressSummary;
}

interface InteractivePuzzleStageProps {
  puzzle: PuzzleItem;
  isDailyChallenge?: boolean;
  onSolved?: (puzzleId: string, explanation: string) => void;
  onRequireAuth?: () => void;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 33 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function InteractivePuzzleStage({
  puzzle,
  isDailyChallenge = false,
  onSolved,
  onRequireAuth,
}: InteractivePuzzleStageProps) {
  const { user, loginDemo, applyProgressUpdate, triggerCelebration } = useAuth();

  const [showHint, setShowHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    explanation?: string;
    pointsAwarded?: number;
  } | null>(
    puzzle.solved && puzzle.explanation
      ? {
          type: 'success',
          message: 'Solved! Review the discovery below or replay for practice.',
          explanation: puzzle.explanation,
        }
      : null,
  );
  const [attemptsCount, setAttemptsCount] = useState(puzzle.attemptsCount || 0);

  // Type-specific interactive states
  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [wordBankIndices, setWordBankIndices] = useState<number[]>([]);
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null);
  const [matchingMap, setMatchingMap] = useState<Record<string, string>>({});
  const [sequenceOrder, setSequenceOrder] = useState<Array<{ id: string; label: string; detail?: string }>>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [discoveryValues, setDiscoveryValues] = useState<Record<string, number>>({});
  const [binaryBits, setBinaryBits] = useState<number[]>([0, 0, 0, 0, 0, 0]);

  const data = puzzle.interactiveData || {};

  // Reset interactive state whenever puzzle.id changes
  useEffect(() => {
    setShowHint(false);
    setSelectedChoice('');
    setWordBankIndices([]);
    setActiveLeftId(null);
    setMatchingMap({});
    setAttemptsCount(puzzle.attemptsCount || 0);
    setFeedback(
      puzzle.solved && puzzle.explanation
        ? {
            type: 'success',
            message: 'Solved! Review the discovery below or replay for practice.',
            explanation: puzzle.explanation,
          }
        : null,
    );

    if (puzzle.type === 'sequence' && Array.isArray(data.items)) {
      const items = data.items as Array<{ id: string; label: string; detail?: string }>;
      setSequenceOrder(deterministicShuffle(items, `${puzzle.id}-seq`));
    }

    if (puzzle.type === 'discovery') {
      if (Array.isArray(data.controls)) {
        const init: Record<string, number> = {};
        for (const c of data.controls as Array<{ key: string; initial: number }>) {
          init[c.key] = c.initial;
        }
        setDiscoveryValues(init);
      }
      if (data.labType === 'binary_weights' && Array.isArray(data.weights)) {
        setBinaryBits(new Array((data.weights as number[]).length).fill(0));
      }
    }
  }, [puzzle.id]);

  const shuffledMatchingRight = useMemo(() => {
    if (puzzle.type !== 'matching' || !Array.isArray(data.pairs)) return [];
    const pairs = data.pairs as Array<{ id: string; left: string; right: string }>;
    return deterministicShuffle(
      pairs.map((p) => p.right),
      `${puzzle.id}-match`,
    );
  }, [puzzle.id, puzzle.type, data.pairs]);

  const handleReset = () => {
    setSelectedChoice('');
    setWordBankIndices([]);
    setActiveLeftId(null);
    setMatchingMap({});
    if (puzzle.type === 'sequence' && Array.isArray(data.items)) {
      setSequenceOrder(
        deterministicShuffle(
          data.items as Array<{ id: string; label: string; detail?: string }>,
          `${puzzle.id}-seq`,
        ),
      );
    }
    if (puzzle.type === 'discovery') {
      if (Array.isArray(data.controls)) {
        const init: Record<string, number> = {};
        for (const c of data.controls as Array<{ key: string; initial: number }>) {
          init[c.key] = c.initial;
        }
        setDiscoveryValues(init);
      }
      if (data.labType === 'binary_weights' && Array.isArray(data.weights)) {
        setBinaryBits(new Array((data.weights as number[]).length).fill(0));
      }
    }
    setFeedback(null);
  };

  const buildAnswerPayload = (): { answer: unknown; ready: boolean; reason?: string } => {
    switch (puzzle.type) {
      case 'pattern':
      case 'logic':
        if (!selectedChoice) return { answer: null, ready: false, reason: 'Select an option first.' };
        return { answer: selectedChoice, ready: true };
      case 'word': {
        const bank = (data.letterBank as string[]) || [];
        const targetLen = Number(data.targetLength || bank.length);
        if (wordBankIndices.length < targetLen) {
          return {
            answer: null,
            ready: false,
            reason: `Place all ${targetLen} letter tiles to form the word.`,
          };
        }
        return {
          answer: wordBankIndices.map((idx) => bank[idx]).join(''),
          ready: true,
        };
      }
      case 'matching': {
        const pairs = (data.pairs as Array<{ id: string }>) || [];
        if (Object.keys(matchingMap).length < pairs.length) {
          return {
            answer: null,
            ready: false,
            reason: 'Match all pairs before checking your solution.',
          };
        }
        return { answer: matchingMap, ready: true };
      }
      case 'sequence':
        return { answer: sequenceOrder.map((i) => i.id), ready: true };
      case 'discovery':
        if (data.labType === 'binary_weights') {
          return { answer: binaryBits, ready: true };
        }
        return { answer: discoveryValues, ready: true };
      default:
        return { answer: null, ready: false };
    }
  };

  const handleSubmit = async () => {
    if (!user) {
      if (onRequireAuth) onRequireAuth();
      return;
    }

    const built = buildAnswerPayload();
    if (!built.ready) {
      setFeedback({
        type: 'error',
        message: built.reason || 'Complete the puzzle interaction before checking.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<AttemptResponse>(`/api/puzzles/${puzzle.id}/attempt`, {
        method: 'POST',
        body: JSON.stringify({
          answer: built.answer,
          usedHint: showHint,
          dateKey: getLocalDateKey(),
          isDailyChallenge,
        }),
      });

      setAttemptsCount(res.attemptsCount);

      if (res.correct) {
        setFeedback({
          type: 'success',
          message: res.alreadySolved
            ? 'Correct! You already collected XP for this puzzle.'
            : `Discovery complete! +${res.pointsAwarded} XP earned.`,
          explanation: res.explanation,
          pointsAwarded: res.pointsAwarded,
        });
        if (res.progress) {
          applyProgressUpdate(res.progress);
        }
        if (
          (res.unlockedAchievements && res.unlockedAchievements.length > 0) ||
          (res.newStreakMilestones && res.newStreakMilestones.length > 0)
        ) {
          triggerCelebration({
            title:
              res.newStreakMilestones && res.newStreakMilestones.length > 0
                ? 'Streak Milestone Reached!'
                : 'Achievement Unlocked!',
            subtitle: `Great work solving "${puzzle.title}".`,
            xpAwarded: res.pointsAwarded,
            unlockedAchievements: res.unlockedAchievements || [],
            newStreakMilestones: res.newStreakMilestones || [],
          });
        }
        if (onSolved && res.explanation) {
          onSolved(puzzle.id, res.explanation);
        }
      } else {
        setFeedback({
          type: 'error',
          message: res.message || 'Not quite right — adjust your answer and try again.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: (err as Error).message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const moveSequenceItem = (from: number, to: number) => {
    if (to < 0 || to >= sequenceOrder.length) return;
    const copy = [...sequenceOrder];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    setSequenceOrder(copy);
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8">
      {/* Unboxed Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium text-[#5B4FE9]">{formatTopicName(puzzle.topicSlug)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatPuzzleType(puzzle.type)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDifficulty(puzzle.difficulty)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-700 font-medium">
            +{puzzle.points} XP
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 tabular-nums">
          <span>Attempts: {attemptsCount}</span>
          {puzzle.solved && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Completed</span>
            </span>
          )}
        </div>
      </div>

      <h2 className="font-display text-2xl font-bold text-slate-900 mb-2">{puzzle.title}</h2>
      <p className="text-slate-600 text-base leading-relaxed mb-6">{puzzle.prompt}</p>

      {/* Interactive Stage per Puzzle Type */}
      <div className="mb-6">
        {puzzle.type === 'pattern' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3 p-5 rounded-2xl bg-[#F7F8FC] border border-slate-200">
              {((data.sequence as string[]) || []).map((item, idx) => {
                const isMissing = idx === Number(data.missingIndex);
                return (
                  <div
                    key={`${item}-${idx}`}
                    className={`min-w-[56px] h-14 px-4 rounded-xl flex items-center justify-center font-mono text-base font-bold tabular-nums ${
                      isMissing
                        ? 'bg-indigo-50 border-2 border-dashed border-[#5B4FE9] text-[#5B4FE9]'
                        : 'bg-white border border-slate-200 text-slate-900'
                    }`}
                  >
                    {isMissing ? selectedChoice || '?' : item}
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {((data.options as string[]) || []).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedChoice(opt)}
                  className={`py-3 px-4 rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                    selectedChoice === opt
                      ? 'bg-[#5B4FE9] border-[#5B4FE9] text-white'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-[#5B4FE9] hover:bg-indigo-50/40'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {puzzle.type === 'logic' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#F7F8FC] border border-slate-200 p-5 space-y-2.5">
              <div className="text-xs font-semibold text-slate-500 mb-1">Clue Board</div>
              {((data.clues as string[]) || []).map((clue, idx) => (
                <div key={idx} className="flex items-start gap-3 text-sm text-slate-800">
                  <span className="font-mono text-xs font-semibold text-[#5B4FE9] mt-0.5 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{clue}</span>
                </div>
              ))}
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 mb-3">
                {String(data.question || 'Select your deduction:')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {((data.options as string[]) || []).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedChoice(opt)}
                    className={`text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                      selectedChoice === opt
                        ? 'bg-indigo-50 border-[#5B4FE9] text-[#5B4FE9] font-semibold'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {puzzle.type === 'word' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#F7F8FC] border border-slate-200 p-5">
              <div className="text-xs text-slate-500 mb-3">
                Clue: {String(data.promptClue || '')}
              </div>
              <div className="flex flex-wrap items-center gap-2 mb-5">
                {Array.from({ length: Number(data.targetLength || 0) }).map((_, slotIdx) => {
                  const bankIdx = wordBankIndices[slotIdx];
                  const bank = (data.letterBank as string[]) || [];
                  const char = bankIdx !== undefined ? bank[bankIdx] : '';
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      disabled={bankIdx === undefined}
                      onClick={() => {
                        setWordBankIndices((prev) => prev.filter((_, i) => i !== slotIdx));
                      }}
                      className={`w-11 h-12 rounded-xl font-mono text-lg font-bold flex items-center justify-center transition-colors ${
                        char
                          ? 'bg-[#5B4FE9] text-white cursor-pointer hover:bg-indigo-700'
                          : 'bg-white border-2 border-dashed border-slate-300 text-slate-300'
                      }`}
                      title={char ? 'Click to remove letter' : 'Empty slot'}
                    >
                      {char || '_'}
                    </button>
                  );
                })}
              </div>

              <div className="text-xs font-medium text-slate-500 mb-2">
                Click letter tiles below to assemble the word:
              </div>
              <div className="flex flex-wrap gap-2">
                {((data.letterBank as string[]) || []).map((letter, idx) => {
                  const used = wordBankIndices.includes(idx);
                  return (
                    <button
                      key={`${letter}-${idx}`}
                      type="button"
                      disabled={used}
                      onClick={() => setWordBankIndices((prev) => [...prev, idx])}
                      className={`w-10 h-11 rounded-xl border font-mono text-sm font-bold transition-colors ${
                        used
                          ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                          : 'bg-white border-slate-300 text-slate-900 hover:border-[#5B4FE9] hover:text-[#5B4FE9] cursor-pointer'
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {puzzle.type === 'matching' && (
          <div className="space-y-4">
            <div className="text-xs text-slate-500">
              Click an item on the left, then click its matching definition on the right.
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500">
                  {String(data.leftLabel || 'Concepts')}
                </div>
                {((data.pairs as Array<{ id: string; left: string; right: string }>) || []).map(
                  (pair, idx) => {
                    const matchedRight = matchingMap[pair.id];
                    const isSelected = activeLeftId === pair.id;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        onClick={() => {
                          if (matchedRight && !isSelected) {
                            const copy = { ...matchingMap };
                            delete copy[pair.id];
                            setMatchingMap(copy);
                          }
                          setActiveLeftId(isSelected ? null : pair.id);
                        }}
                        className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-indigo-50 border-[#5B4FE9] text-[#5B4FE9] font-semibold'
                            : matchedRight
                              ? 'bg-sky-50/70 border-sky-300 text-slate-900'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300'
                        }`}
                      >
                        <span className="font-medium">
                          <span className="font-mono text-xs text-slate-400 mr-2">
                            {idx + 1}.
                          </span>
                          {pair.left}
                        </span>
                        {matchedRight && (
                          <span className="text-xs font-mono text-sky-700 truncate max-w-[140px]">
                            → {matchedRight}
                          </span>
                        )}
                      </button>
                    );
                  },
                )}
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500">
                  {String(data.rightLabel || 'Matches')}
                </div>
                {shuffledMatchingRight.map((rightText) => {
                  const pairedLeftEntry = Object.entries(matchingMap).find(
                    ([, val]) => val === rightText,
                  );
                  const pairs = (data.pairs as Array<{ id: string }>) || [];
                  const pairedIndex = pairedLeftEntry
                    ? pairs.findIndex((p) => p.id === pairedLeftEntry[0]) + 1
                    : null;

                  return (
                    <button
                      key={rightText}
                      type="button"
                      onClick={() => {
                        if (!activeLeftId) return;
                        const copy = { ...matchingMap };
                        // Remove if rightText already assigned elsewhere
                        for (const [k, v] of Object.entries(copy)) {
                          if (v === rightText) delete copy[k];
                        }
                        copy[activeLeftId] = rightText;
                        setMatchingMap(copy);
                        setActiveLeftId(null);
                      }}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors flex items-center justify-between gap-2 ${
                        activeLeftId
                          ? 'cursor-pointer hover:border-[#5B4FE9] hover:bg-indigo-50/30'
                          : 'cursor-default'
                      } ${
                        pairedIndex
                          ? 'bg-sky-50/70 border-sky-300 text-slate-900'
                          : 'bg-[#F7F8FC] border-slate-200 text-slate-800'
                      }`}
                    >
                      <span>{rightText}</span>
                      {pairedIndex && (
                        <span className="font-mono text-xs font-semibold text-sky-700 shrink-0">
                          Pair #{pairedIndex}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {puzzle.type === 'sequence' && (
          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-500">
              {String(data.instruction || 'Drag or use arrows to arrange in order:')}
            </div>
            <div className="space-y-2.5">
              {sequenceOrder.map((item, idx) => (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      moveSequenceItem(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  className="flex items-center justify-between gap-4 rounded-xl bg-[#F7F8FC] border border-slate-200 px-4 py-3 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 font-mono text-xs font-bold text-[#5B4FE9] flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {item.label}
                      </div>
                      {item.detail && (
                        <div className="text-xs text-slate-500 truncate">{item.detail}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSequenceItem(idx, idx - 1)}
                      aria-label={`Move ${item.label} up`}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sequenceOrder.length - 1}
                      onClick={() => moveSequenceItem(idx, idx + 1)}
                      aria-label={`Move ${item.label} down`}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {puzzle.type === 'discovery' && (
          <div className="rounded-2xl bg-[#F7F8FC] border border-slate-200 p-5 space-y-5">
            {data.labType === 'binary_weights' ? (
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="text-sm font-semibold text-slate-800">
                    Binary Bit Switches
                  </span>
                  <span className="font-mono text-sm font-bold text-[#5B4FE9] tabular-nums">
                    Current Sum:{' '}
                    {((data.weights as number[]) || []).reduce(
                      (acc, w, idx) => acc + (binaryBits[idx] ? w : 0),
                      0,
                    )}{' '}
                    / Target: {String(data.targetDecimal)}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                  {((data.weights as number[]) || []).map((weight, idx) => {
                    const active = binaryBits[idx] === 1;
                    return (
                      <button
                        key={weight}
                        type="button"
                        onClick={() => {
                          setBinaryBits((prev) =>
                            prev.map((v, i) => (i === idx ? (v === 1 ? 0 : 1) : v)),
                          );
                        }}
                        className={`rounded-xl border p-3 flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#5B4FE9] border-[#5B4FE9] text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-[#5B4FE9]'
                        }`}
                      >
                        <span className="text-xs opacity-75 font-mono">2^{5 - idx}</span>
                        <span className="font-mono text-lg font-bold tabular-nums">{weight}</span>
                        <span className="font-mono text-xs font-semibold">
                          {active ? 'ON (1)' : 'OFF (0)'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {data.labType === 'scale_balance' && (
                  <div className="rounded-xl bg-white border border-slate-200 p-4">
                    {(() => {
                      const leftTorque = Number(data.leftMass || 6) * Number(data.leftDistance || 4);
                      const rightTorque =
                        (discoveryValues.mass ?? 2) * (discoveryValues.distance ?? 5);
                      const diff = rightTorque - leftTorque;
                      const tiltDeg = Math.max(-14, Math.min(14, diff * 0.7));
                      const balanced = leftTorque === rightTorque;
                      return (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                            <span>Left Torque: {leftTorque} kg·m</span>
                            <span className={balanced ? 'text-emerald-700 font-bold' : 'text-orange-600 font-bold'}>
                              {balanced ? 'BALANCED' : diff > 0 ? 'RIGHT HEAVY' : 'LEFT HEAVY'}
                            </span>
                            <span>Right Torque: {rightTorque} kg·m</span>
                          </div>
                          <div className="h-20 flex flex-col items-center justify-center relative">
                            <motion.div
                              animate={{ rotate: tiltDeg }}
                              transition={{ type: 'spring', stiffness: 200, damping: 18 }}
                              className="w-64 h-2.5 rounded-full bg-slate-800 relative flex items-center justify-between px-3"
                            >
                              <span className="w-5 h-5 -mt-6 rounded-md bg-indigo-600 text-white text-[10px] font-mono flex items-center justify-center">
                                {String(data.leftMass)}
                              </span>
                              <span className="w-5 h-5 -mt-6 rounded-md bg-orange-500 text-white text-[10px] font-mono flex items-center justify-center">
                                {discoveryValues.mass ?? 2}
                              </span>
                            </motion.div>
                            <div className="w-0 h-0 border-l-[10px] border-r-[10px] border-b-[14px] border-l-transparent border-r-transparent border-b-slate-400 mt-0.5" />
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {data.labType === 'circuit_ohm' && (
                  <div className="rounded-xl bg-white border border-slate-200 p-4">
                    {(() => {
                      const v = discoveryValues.voltage ?? 6;
                      const r = discoveryValues.resistance ?? 6;
                      const current = v / r;
                      const isTarget = Math.abs(current - Number(data.targetCurrent || 3)) < 0.01;
                      return (
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <div className="text-xs text-slate-500">Live Circuit Current (I = V / R)</div>
                            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                              {current.toFixed(2)} A
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-slate-500">Target Current</div>
                            <div
                              className={`font-mono text-sm font-bold tabular-nums ${
                                isTarget ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {Number(data.targetCurrent || 3).toFixed(2)} A ·{' '}
                              {isTarget ? 'TARGET MATCHED' : 'ADJUSTING'}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {data.labType === 'ratio_mixer' && Boolean(data.goalText) && (
                  <div className="rounded-xl bg-white border border-slate-200 p-4 text-sm text-slate-700">
                    {String(data.goalText)}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {((data.controls as Array<{
                    key: string;
                    label: string;
                    min: number;
                    max: number;
                    step: number;
                    unit: string;
                  }>) || []).map((ctrl) => (
                    <div key={ctrl.key} className="rounded-xl bg-white border border-slate-200 p-4">
                      <div className="flex items-center justify-between text-sm mb-2">
                        <label htmlFor={`ctrl-${ctrl.key}`} className="font-medium text-slate-800">
                          {ctrl.label}
                        </label>
                        <span className="font-mono font-bold text-[#5B4FE9] tabular-nums">
                          {discoveryValues[ctrl.key] ?? ctrl.min} {ctrl.unit}
                        </span>
                      </div>
                      <input
                        id={`ctrl-${ctrl.key}`}
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={discoveryValues[ctrl.key] ?? ctrl.min}
                        onChange={(e) =>
                          setDiscoveryValues((prev) => ({
                            ...prev,
                            [ctrl.key]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#5B4FE9] cursor-pointer"
                      />
                      <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                        <span>
                          {ctrl.min} {ctrl.unit}
                        </span>
                        <span>
                          {ctrl.max} {ctrl.unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hint Reveal */}
      {showHint && (
        <div className="mb-5 rounded-xl bg-amber-50/80 border border-amber-200 px-4 py-3 text-sm text-amber-950 flex items-start gap-2.5">
          <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Hint: </span>
            {puzzle.hint}
          </div>
        </div>
      )}

      {/* Feedback & Concept Explanation */}
      {feedback && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className={`mb-5 rounded-xl border px-4 py-4 ${
            feedback.type === 'success'
              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
              : 'bg-red-50/80 border-red-200 text-red-950'
          }`}
        >
          <div className="flex items-start gap-2.5 text-sm font-semibold">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
          {feedback.explanation && (
            <p className="mt-2 pl-7 text-sm text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">Why it works: </span>
              {feedback.explanation}
            </p>
          )}
        </motion.div>
      )}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {user ? (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {submitting
                ? 'Verifying...'
                : puzzle.type === 'discovery'
                  ? 'Lock In Discovery'
                  : 'Check Solution'}
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={async () => {
                await loginDemo();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Demo Sign-In to Check</span>
            </button>
            {onRequireAuth && (
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-4 py-2.5 rounded-xl bg-[#5B4FE9] text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                Log In / Sign Up
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
