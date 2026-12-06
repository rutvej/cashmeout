import React from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../engine/store.js';
import { formatINR } from '../../utils/format.js';
import {
  pageTransition,
  staggerContainer,
  fadeInUp,
} from '../../utils/motion.js';

export default function GoalSetupScreen() {
  const { character, goals, updateGoal, navigateTo, startInstantSimulation, pause } = useGameStore();

  if (!character || !goals.length) {
    return (
      <div className="min-h-screen bg-surface-0 flex flex-col items-center justify-center p-6 text-slate-900">
        <p className="text-slate-600 mb-4 font-bold">No goals loaded.</p>
        <button
          onClick={() => navigateTo('landing')}
          className="px-6 py-3 bg-slate-900 text-white font-bold btn-press"
        >
          Return to Start
        </button>
      </div>
    );
  }

  const recurringGoals = goals.filter((g) => g.kind === 'recurring');
  const milestoneGoals = goals.filter((g) => g.kind === 'milestone');

  const handleTripOption = (option) => {
    const isDomestic = option === 'domestic';
    const amount = isDomestic ? 50000 : 150000;
    updateGoal('goal_vacation', {
      selectedTierOption: option,
      targetAmount: amount,
    });
  };

  return (
    <motion.div
      className="min-h-screen bg-mesh-light text-slate-900 relative flex flex-col justify-center items-center p-3 sm:p-6 lg:p-8 font-sans overflow-x-hidden"
      {...pageTransition}
    >
      <motion.div
        className="w-full max-w-3xl space-y-4 sm:space-y-6"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {/* ─── Header ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b-[2.5px] border-[#141B29] gap-2 sm:gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#141B29]" />
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#141B29]">
                Life Goals Roadmap
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#141B29]">
              Your Milestones &amp; Targets
            </h1>
          </div>

          <div className="bg-[#FFFDF9] px-4 py-2 rounded-2xl border-[2.5px] border-[#141B29] shadow-[4px_4px_0_#141B29] flex justify-between sm:block sm:text-right items-center">
            <span className="text-[10px] font-mono uppercase font-bold text-[#526075] block">
              Monthly Surplus
            </span>
            <span className="text-base sm:text-lg font-mono font-extrabold text-emerald-700 tabular-nums">
              {formatINR(character.monthlySurplus)}
              <span className="text-xs font-normal text-[#526075] ml-1">/ mo</span>
            </span>
          </div>
        </div>

        {/* ─── Recurring & Dynamic Goals ─── */}
        <div className="space-y-2.5 sm:space-y-3">
          <div className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-slate-700 flex items-center gap-2">
            <span>🔄</span> Recurring & Dynamic Goals
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
            {recurringGoals.map((goal) => {
              const isVacation = goal.id === 'goal_vacation';

              return (
                <div
                  key={goal.id}
                  className="card-neopop-sm p-3.5 sm:p-4 space-y-2.5 sm:space-y-3 bg-white"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <span className="text-2xl sm:text-3xl p-1.5 sm:p-2 bg-slate-100 border border-slate-900 shrink-0">
                        {goal.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="font-display font-black text-base sm:text-lg text-slate-900 truncate">
                            {goal.name}
                          </span>
                          {goal.isMandatory ? (
                            <span className="text-[8px] sm:text-[9px] font-mono font-bold px-1.5 sm:px-2 py-0.5 bg-emerald-100 text-emerald-900 border border-slate-900">
                              MANDATORY
                            </span>
                          ) : (
                            <span className="text-[8px] sm:text-[9px] font-mono font-bold px-1.5 sm:px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-900">
                              ANNUAL CYCLE
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col justify-between sm:justify-start items-center sm:items-end pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                      <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-500 block">
                        Target Corpus
                      </span>
                      <span className="text-base sm:text-lg font-mono font-black text-slate-900">
                        {formatINR(goal.targetAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Vacation Package Switcher */}
                  {isVacation && (
                    <div className="pt-2 sm:pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 font-bold">Select Trip Package:</span>
                      <div className="grid grid-cols-2 sm:flex gap-1.5 sm:gap-2 font-mono w-full sm:w-auto">
                        {[
                          { id: 'domestic', label: 'Domestic (~₹50k)' },
                          { id: 'international', label: 'Global (~₹1.5L)' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleTripOption(opt.id)}
                            className={`px-2.5 py-1.5 text-xs font-bold border-2 border-slate-900 transition-all btn-press-sm text-center ${
                              goal.selectedTierOption === opt.id
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── One-Time Milestones ─── */}
        <div className="space-y-2.5 sm:space-y-3">
          <div className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-slate-700 flex items-center gap-2">
            <span>🎯</span> One-Time Milestones (Target Dates)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {milestoneGoals.map((goal) => {
              const yearsAway = (goal.targetAge || 60) - character.age;

              return (
                <div
                  key={goal.id}
                  className="card-neopop-sm p-3.5 sm:p-4 flex flex-col justify-between bg-white space-y-2.5 sm:space-y-3"
                >
                  <div className="space-y-1.5 sm:space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xl sm:text-2xl">{goal.icon}</span>
                      <span className="text-[9px] sm:text-[10px] font-mono font-bold px-2 py-0.5 bg-slate-100 border border-slate-900 text-slate-800">
                        Target: Age {goal.targetAge} ({yearsAway} yrs)
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-black text-sm sm:text-base text-slate-900 truncate">{goal.name}</span>
                        {goal.isMandatory && (
                          <span className="text-[8px] font-mono font-bold px-1.5 py-0.5 bg-emerald-100 text-emerald-900 border border-slate-900 shrink-0">
                            CORE
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 sm:pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-[9px] sm:text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                      Target Corpus
                    </span>
                    <span className="text-sm sm:text-base font-mono font-black text-slate-900">
                      {formatINR(goal.targetAmount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── Action Footer: Two-Way Onboarding Flow Choice ─── */}
        <div className="pt-2 sm:pt-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Option 1: Instant Start (Default to Bank Cash) */}
            <button
              type="button"
              onClick={() => startInstantSimulation()}
              className="p-4 bg-[#141B29] hover:bg-[#283347] text-[#FFFDF9] text-left btn-press transition-all cursor-pointer group flex items-center justify-between"
            >
              <span className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                <span>⚡</span> Start Simulation Instantly
              </span>
              <span className="text-sm font-bold group-hover:translate-x-1 transition-transform">→</span>
            </button>

            {/* Option 2: Pause & Plan Allocations First */}
            <button
              type="button"
              onClick={() => {
                pause();
                navigateTo('financial_setup');
              }}
              className="p-4 bg-[#FFFDF9] hover:bg-[#FEF9C3] text-[#141B29] text-left btn-press transition-all cursor-pointer group flex items-center justify-between"
            >
              <span className="font-extrabold text-sm sm:text-base flex items-center gap-2 text-[#141B29]">
                <span>⏸️</span> Plan Monthly Allocations
              </span>
              <span className="text-sm font-bold group-hover:translate-x-1 transition-transform">→</span>
            </button>
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => navigateTo('spawn_reveal')}
              className="px-4 py-2 bg-transparent text-[#141B29]/80 hover:text-[#141B29] font-bold text-xs transition-colors"
            >
              ← Back to Profile
            </button>
          </div>
        </div>

      </motion.div>
    </motion.div>
  );
}
