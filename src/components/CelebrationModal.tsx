import { Award, Flame, Sparkles, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { CelebrationPayload } from '../types.ts';

interface CelebrationModalProps {
  celebration: CelebrationPayload | null;
  onClose: () => void;
}

export function CelebrationModal({ celebration, onClose }: CelebrationModalProps) {
  return (
    <AnimatePresence>
      {celebration && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebration-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close celebration"
              className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600 shrink-0">
                {celebration.newStreakMilestones.length > 0 ? (
                  <Flame className="w-6 h-6" />
                ) : (
                  <Award className="w-6 h-6" />
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-orange-600 tabular-nums">
                  +{celebration.xpAwarded} Total XP Earned
                </p>
                <h2 id="celebration-title" className="text-xl font-bold text-slate-900">
                  {celebration.title}
                </h2>
              </div>
            </div>

            <p className="text-sm text-slate-600 mb-5">{celebration.subtitle}</p>

            <div className="space-y-3 mb-6">
              {celebration.newStreakMilestones.map((m) => (
                <div
                  key={m.days}
                  className="flex items-center justify-between rounded-xl bg-orange-50/70 border border-orange-200 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Flame className="w-5 h-5 text-orange-600 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{m.title}</div>
                      <div className="text-xs text-slate-600">
                        Reached {m.days} consecutive days
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-orange-700 tabular-nums">
                    +{m.bonusXp} XP
                  </span>
                </div>
              ))}

              {celebration.unlockedAchievements.map((ach) => (
                <div
                  key={ach.slug}
                  className="flex items-center justify-between rounded-xl bg-indigo-50/70 border border-indigo-200 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-5 h-5 text-indigo-600 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{ach.title}</div>
                      <div className="text-xs text-slate-600">{ach.description}</div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-indigo-700 tabular-nums">
                    +{ach.xpBonus} XP
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#5B4FE9] px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              Keep Exploring
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
