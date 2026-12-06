import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../engine/store.js';
import { formatINR, formatPercent } from '../../utils/format.js';
import {
  pageSlideUp,
  staggerContainer,
  fadeInUp,
  scaleIn,
} from '../../utils/motion.js';

/* ─── Animated Counter Hook ─── */
function useAnimatedCounter(target, duration = 1200) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const startTime = performance.now();
    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration]);
  return value;
}

function StatRow({ label, value, color = 'text-slate-900' }) {
  return (
    <div className="flex justify-between items-baseline py-1 sm:py-1.5 border-b border-slate-200 text-xs gap-2">
      <span className="text-slate-600 font-sans truncate">{label}</span>
      <span className={`font-mono font-bold shrink-0 ${color}`}>{value}</span>
    </div>
  );
}

export default function SpawnRevealScreen() {
  const { character, navigateTo, resetGame } = useGameStore();

  if (!character) {
    return (
      <div className="min-h-screen bg-surface-0 flex flex-col items-center justify-center p-6">
        <p className="text-slate-600 mb-4 font-bold">No character generated yet.</p>
        <button
          onClick={resetGame}
          className="px-6 py-3 bg-slate-900 text-white font-bold btn-press"
        >
          Go to Landing
        </button>
      </div>
    );
  }

  const {
    name,
    age,
    city,
    jobTitle,
    primaryDream,
    grossMonthlySalary,
    taxAndPFDeductions,
    monthlyTakeHome,
    expenses,
    loans,
    totalFixedExpenses,
    totalLoanEMIs,
    totalMonthlyOutflow,
    monthlySurplus,
    liquidCash,
    seed,
  } = character;

  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('');

  const animatedSurplus = useAnimatedCounter(monthlySurplus);
  const animatedTakeHome = useAnimatedCounter(monthlyTakeHome);

  return (
    <motion.div
      className="min-h-screen bg-mesh-light text-slate-900 relative flex flex-col justify-center items-center p-3 sm:p-6 lg:p-8 overflow-x-hidden"
      {...pageSlideUp}
    >
      <motion.div
        className="w-full max-w-3xl space-y-3.5 sm:space-y-6"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {/* ─── Header ─── */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-medium text-slate-500">
              Character Profile Revealed
            </span>
          </div>
          <div className="text-xs font-mono text-slate-500 bg-white px-2.5 py-1 rounded-full border border-slate-200/80">
            Seed <span className="text-emerald-700 font-semibold">#{seed}</span>
          </div>
        </div>

        {/* ─── Identity Card ─── */}
        <motion.div
          className="card-neopop p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 bg-white"
          variants={scaleIn}
        >
          <div className="w-14 h-14 sm:w-18 sm:h-18 rounded-2xl bg-slate-900 flex items-center justify-center text-white font-display font-bold text-2xl sm:text-3xl shadow-hard-sm shrink-0">
            {initials}
          </div>

          <div className="flex-1 space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-xl sm:text-2xl text-slate-900">{name}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-700">
                Age {age}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-700">
                📍 {city}
              </span>
            </div>
            <div className="text-emerald-700 font-medium text-xs sm:text-sm">{jobTitle}</div>
          </div>
        </motion.div>

        {/* ─── Inflow vs Outflow Columns ─── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          
          {/* Monthly Inflow */}
          <div className="card-neopop-sm p-4 sm:p-5 space-y-2 bg-white">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-semibold text-slate-700">
                Monthly Inflow
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                Earnings
              </span>
            </div>

            <StatRow label="Gross Monthly CTC" value={formatINR(grossMonthlySalary)} />
            <StatRow label="Taxes & PF Deductions" value={`- ${formatINR(taxAndPFDeductions)}`} color="text-rose-600" />

            <div className="pt-2.5 flex justify-between items-baseline border-t border-slate-100">
              <span className="font-semibold text-slate-900 text-xs sm:text-sm">Take-Home Pay</span>
              <span className="text-xl sm:text-2xl font-mono font-bold text-emerald-600 tabular-nums">
                {formatINR(animatedTakeHome)}
              </span>
            </div>
          </div>

          {/* Monthly Outflow */}
          <div className="card-neopop-sm p-4 sm:p-5 space-y-2 bg-white">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-semibold text-slate-700">
                Monthly Outflow
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                Expenses
              </span>
            </div>

            <StatRow label="Housing / Rent" value={formatINR(expenses.rent)} />
            <StatRow label="Utilities & Bills" value={formatINR(expenses.utilities)} />
            <StatRow label="Groceries & Food" value={formatINR(expenses.groceries)} />
            <StatRow label="Lifestyle & Dining" value={formatINR(expenses.lifestyle)} />
            {expenses.dependantSupport > 0 && (
              <StatRow label="Family Support" value={formatINR(expenses.dependantSupport)} color="text-amber-700" />
            )}
            {totalLoanEMIs > 0 && (
              <StatRow label="Loan EMIs" value={formatINR(totalLoanEMIs)} color="text-rose-600" />
            )}

            <div className="pt-2.5 flex justify-between items-baseline border-t border-slate-100">
              <span className="font-semibold text-slate-900 text-xs sm:text-sm">Total Outflow</span>
              <span className="text-base sm:text-lg font-mono font-bold text-slate-900 tabular-nums">
                {formatINR(totalMonthlyOutflow)}
              </span>
            </div>
          </div>

        </div>

        {/* ─── Loan Notice ─── */}
        {loans.length > 0 && (
          <div className="card-neopop-sm p-3 bg-amber-50/70 border border-amber-200/80 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-medium text-amber-900">
              <span>🎓</span>
              <span>{loans[0].name}</span>
            </div>
            <div className="text-amber-800 font-mono font-semibold">
              EMI {formatINR(loans[0].emi)}/mo · {loans[0].tenureMonthsRemaining}m left
            </div>
          </div>
        )}

        {/* ─── Cashflow Surplus Banner (Syluneo Dark Callout Card) ─── */}
        <motion.div
          className="bg-[#1B1A2B] text-[#FFFDF6] border-[3px] border-[#1B1A2B] rounded-[22px] shadow-[7px_7px_0_rgba(27,26,43,0.35)] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
          variants={scaleIn}
        >
          <div className="space-y-1 text-left">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#F6B23A] block">
              Net Monthly Surplus (Investable)
            </span>
            <div className="text-3xl sm:text-4xl font-mono font-extrabold text-[#FFD84D] tabular-nums">
              {formatINR(animatedSurplus)}
              <span className="text-xs sm:text-sm font-normal text-slate-300 ml-1.5 font-body">/ mo</span>
            </div>
          </div>

          <div className="w-full sm:w-auto text-left sm:text-right bg-white/10 rounded-xl border border-white/20 p-3 sm:p-4 shrink-0 flex sm:flex-col justify-between items-center sm:items-end">
            <div>
              <span className="text-[11px] font-medium text-slate-300 block">Liquid Buffer</span>
              <div className="text-lg sm:text-xl font-mono font-bold text-white tabular-nums">{formatINR(liquidCash)}</div>
            </div>
          </div>
        </motion.div>

        {/* ─── Action Buttons ─── */}
        <div className="pt-1 sm:pt-2 flex flex-col sm:flex-row gap-3 items-center">
          <button
            type="button"
            onClick={resetGame}
            className="w-full sm:w-auto px-5 py-3.5 bg-[#FFFDF6] text-[#1B1A2B] font-bold text-sm btn-press hover:bg-[#FFF6D6] transition-colors"
          >
            ← Back / Reroll
          </button>
          <button
            type="button"
            onClick={() => navigateTo('goal_setup')}
            className="w-full flex-1 py-3.5 px-6 sm:px-8 bg-[#1B1A2B] text-[#FFFDF6] font-extrabold text-sm sm:text-base btn-press hover:bg-[#2E2D45] transition-colors cursor-pointer"
          >
            <span>Continue to Financial Goals</span>
            <span className="ml-2">→</span>
          </button>
        </div>

      </motion.div>
    </motion.div>
  );
}
