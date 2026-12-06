import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, ReferenceLine, Tooltip, Legend } from 'recharts';
import { useGameStore } from '../../engine/store.js';
import {
  INSTRUMENTS,
  calculateProjectedFV,
  evaluateGoalFeasibility,
} from '../../engine/compoundingEngine.js';
import { getActiveAllocatableGoals } from '../../engine/goalsGenerator.js';
import { formatINR } from '../../utils/format.js';

export { getActiveAllocatableGoals };

const INSTRUMENT_OPTIONS = [
  { id: 'savings', label: 'Liquid Savings', rate: '4%', note: 'Zero volatility · Instant access' },
  { id: 'fd', label: 'Fixed Deposit', rate: '7%', note: 'Guaranteed compounding' },
  { id: 'gold', label: 'Gold / SGB', rate: '8.5%', note: 'Inflation hedge' },
  { id: 'equity', label: 'Mutual Funds', rate: '12%', note: 'Long-term wealth compounder' },
];

export default function FinancialSetupScreen({ isModal = false, onClose, initialGoalId = null }) {
  const {
    character,
    goals,
    insurance,
    simulation,
    toggleInsurance,
    setGoalAllocation,
    addCustomGoal,
    transferLumpSumToGoal,
    navigateTo,
    play,
  } = useGameStore();

  const allocatableGoals = useMemo(() => getActiveAllocatableGoals(goals), [goals]);

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (initialGoalId && allocatableGoals.length > 0) {
      const idx = allocatableGoals.findIndex((g) => g.id === initialGoalId);
      return idx >= 0 ? idx : 0;
    }
    return 0;
  });

  useEffect(() => {
    if (initialGoalId && allocatableGoals.length > 0) {
      const idx = allocatableGoals.findIndex((g) => g.id === initialGoalId);
      if (idx >= 0) setCurrentIndex(idx);
    }
  }, [initialGoalId, allocatableGoals]);

  const [skippedGoals, setSkippedGoals] = useState(new Set());
  const [isChartOpen, setIsChartOpen] = useState(false);
  const [chartView, setChartView] = useState('projection'); // 'projection' | 'history'
  const [timeHorizon, setTimeHorizon] = useState('yearly'); // 'monthly' | 'yearly'
  const [seedAmount, setSeedAmount] = useState(10000);
  const [transferSuccessMsg, setTransferSuccessMsg] = useState('');
  const [isSeedOpen, setIsSeedOpen] = useState(false);
  const [showAddGoalModal, setShowAddGoalModal] = useState(false);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('2500000');
  const [newGoalInstrument, setNewGoalInstrument] = useState('equity');

  if (!character || !goals.length) {
    return (
      <div className="min-h-screen bg-[#F7F9F8] text-slate-900 flex flex-col items-center justify-center p-6">
        <p className="text-slate-500 mb-4 font-body text-sm">No character loaded.</p>
        <button
          onClick={() => navigateTo('landing')}
          className="px-6 py-2.5 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
        >
          Return to Start
        </button>
      </div>
    );
  }

  const safeIndex = Math.min(currentIndex, Math.max(0, allocatableGoals.length - 1));
  const currentGoal = allocatableGoals[safeIndex];

  // Insurance premiums
  const healthPremium = insurance.health.isPurchased ? insurance.health.monthlyPremium : 0;
  const termPremium = insurance.termLife.isPurchased ? insurance.termLife.monthlyPremium : 0;
  const totalInsurancePremiums = healthPremium + termPremium;

  // Monthly Surplus & Allocations
  const isMidGame = (simulation.currentMonthIndex || 0) > 0;
  const investableSurplus = isMidGame
    ? character.monthlySurplus
    : Math.max(0, character.monthlySurplus - totalInsurancePremiums);

  const totalAllocated = useMemo(() => {
    return allocatableGoals.reduce((sum, g) => {
      if (skippedGoals.has(g.id)) return sum;
      return sum + (g.baseMonthlySIP || 0);
    }, 0);
  }, [allocatableGoals, skippedGoals]);

  const remainingSurplus = investableSurplus - totalAllocated;
  const totalAllocatedPercent = investableSurplus > 0 ? Math.round((totalAllocated / investableSurplus) * 100) : 0;
  const isOverAllocated = remainingSurplus < -5 && totalAllocatedPercent > 100;
  const isBalanced = !isOverAllocated && (Math.abs(remainingSurplus) <= 5 || totalAllocatedPercent === 100);

  const handleNext = () => {
    if (safeIndex < allocatableGoals.length - 1) setCurrentIndex(safeIndex + 1);
  };

  const handlePrev = () => {
    if (safeIndex > 0) setCurrentIndex(safeIndex - 1);
  };

  const handleSkip = () => {
    if (!currentGoal) return;
    setGoalAllocation(currentGoal.id, { baseMonthlySIP: 0, allocationPercent: 0 });
    setSkippedGoals(new Set([...skippedGoals, currentGoal.id]));
    handleNext();
  };

  const handleSIPChange = (val) => {
    if (!currentGoal) return;
    const num = Math.max(0, Math.round(Number(val) || 0));
    const otherGoalsSIP = allocatableGoals.reduce(
      (sum, g) => (g.id === currentGoal.id || skippedGoals.has(g.id) ? sum : sum + (g.baseMonthlySIP || 0)),
      0
    );
    const otherGoalsPct = allocatableGoals.reduce(
      (sum, g) => (g.id === currentGoal.id || skippedGoals.has(g.id) ? sum : sum + (g.allocationPercent || 0)),
      0
    );

    let percent = 0;
    if (num > 0 && investableSurplus > 0) {
      if (num + otherGoalsSIP === investableSurplus) {
        percent = Math.max(0, 100 - otherGoalsPct);
      } else {
        percent = Math.round((num / investableSurplus) * 100);
      }
    }

    setGoalAllocation(currentGoal.id, {
      baseMonthlySIP: num,
      allocationPercent: percent,
    });
    if (skippedGoals.has(currentGoal.id)) {
      const nextSkipped = new Set(skippedGoals);
      nextSkipped.delete(currentGoal.id);
      setSkippedGoals(nextSkipped);
    }
  };

  const handleFillRemaining = () => {
    if (!currentGoal) return;
    const current = currentGoal.baseMonthlySIP || 0;
    const maxAvailable = current + Math.max(0, remainingSurplus);
    handleSIPChange(maxAvailable);
  };

  const handleCreateCustomGoal = () => {
    if (!newGoalName.trim()) return;
    addCustomGoal({
      name: newGoalName.trim(),
      targetAmount: Number(newGoalTarget) || 2500000,
      instrumentId: newGoalInstrument,
      icon: '💎',
    });
    setShowAddGoalModal(false);
    setNewGoalName('');
    setCurrentIndex(allocatableGoals.length);
  };

  const handleStartGame = () => {
    if (isOverAllocated) return;
    if (isModal && onClose) {
      onClose();
    } else {
      navigateTo('main_game');
    }
    play();
  };

  // Projection math for active goal
  const currentInst = INSTRUMENTS[currentGoal?.instrumentId || 'savings'] || INSTRUMENTS.savings;
  const currentSIP = currentGoal?.baseMonthlySIP || 0;
  const currentAmount = currentGoal?.currentAmount || 0;
  const targetAmount = currentGoal?.targetAmount || 1;
  const monthsAway = currentGoal?.targetMonthsRemaining || (currentGoal?.recurrenceIntervalMonths || 12);

  // Slider max: allow allocating up to remaining surplus + current SIP (or investableSurplus)
  const sliderMax = Math.max(
    5000,
    Math.ceil((currentSIP + Math.max(0, remainingSurplus)) / 500) * 500
  );

  // Bank Cash & Lump-Sum Bounds
  const availableBankCash = Math.max(0, character?.liquidCash || 0);
  const isRetirement = currentGoal?.id === 'goal_retirement';
  const maxLumpSum = isRetirement
    ? availableBankCash
    : Math.min(availableBankCash, Math.max(0, targetAmount - currentAmount));

  useEffect(() => {
    setTransferSuccessMsg('');
    if (currentGoal) {
      const isRet = currentGoal.id === 'goal_retirement';
      const maxL = isRet ? availableBankCash : Math.min(availableBankCash, Math.max(0, (currentGoal.targetAmount || 1) - (currentGoal.currentAmount || 0)));
      setSeedAmount(Math.min(10000, maxL > 0 ? maxL : 10000));
    }
  }, [currentGoal?.id]);

  const handleExecuteTransfer = () => {
    if (!currentGoal) return;
    const amt = Math.min(seedAmount, maxLumpSum);
    if (amt <= 0) return;
    const ok = transferLumpSumToGoal(currentGoal.id, amt);
    if (ok) {
      setTransferSuccessMsg(`Seeded +${formatINR(amt)} from Bank Cash`);
      setTimeout(() => setTransferSuccessMsg(''), 3500);
    }
  };

  // Recommended monthly SIP
  const recommendedSIP = useMemo(() => {
    if (!currentGoal) return 0;
    const r = (currentInst?.annualRate || 0.04) / 12;
    const n = Math.max(1, monthsAway);
    const pv = currentAmount || 0;
    const fv = targetAmount || 0;
    if (r <= 0) {
      return Math.round((Math.max(0, fv - pv) / n) / 500) * 500;
    }
    const compoundPV = pv * Math.pow(1 + r, n);
    const netNeeded = Math.max(0, fv - compoundPV);
    const pmt = netNeeded * (r / (Math.pow(1 + r, n) - 1));
    return Math.max(500, Math.round(pmt / 500) * 500);
  }, [currentGoal, currentInst, monthsAway, currentAmount, targetAmount]);

  const feasibility = evaluateGoalFeasibility(currentGoal, currentSIP, currentInst.id);
  const hasHistory = Boolean(currentGoal?.history && currentGoal.history.length > 1);

  const multiChartData = useMemo(() => {
    if (!currentGoal) return [];

    if (chartView === 'history' && hasHistory) {
      if (timeHorizon === 'yearly') {
        const yearly = currentGoal.history.filter((h) => h.month % 12 === 0);
        const entries = yearly.length > 0 ? yearly : currentGoal.history;
        return entries.map((h) => ({
          label: `Age ${h.age || Math.floor(h.month / 12)}`,
          month: h.month,
          investedPrincipal: Math.round(h.investedPrincipal ?? h.actualBalance),
          fundValue: Math.round(h.actualBalance),
          target: targetAmount,
        }));
      }
      return currentGoal.history.map((h) => ({
        label: `M${h.month}`,
        month: h.month,
        investedPrincipal: Math.round(h.investedPrincipal ?? h.actualBalance),
        fundValue: Math.round(h.actualBalance),
        target: targetAmount,
      }));
    }

    const data = [];
    const totalMonths = Math.max(1, monthsAway);
    const steps = timeHorizon === 'yearly' ? Math.max(1, Math.ceil(totalMonths / 12)) : Math.min(24, Math.max(6, totalMonths));
    const stepMonths = timeHorizon === 'yearly' ? 12 : Math.max(1, Math.round(totalMonths / steps));

    for (let m = 0; m <= totalMonths; m += stepMonths) {
      const principal = currentAmount + (currentSIP * m);
      const fv = calculateProjectedFV(currentAmount, currentSIP, currentInst.annualRate, m);
      const label = m === 0 ? 'Now' : timeHorizon === 'yearly' ? `Yr ${Math.round(m / 12)}` : `M${m}`;
      data.push({
        label,
        month: m,
        investedPrincipal: Math.round(principal),
        fundValue: Math.round(fv),
        target: targetAmount,
      });
    }

    if (data[data.length - 1].month !== totalMonths) {
      const principal = currentAmount + (currentSIP * totalMonths);
      const fv = calculateProjectedFV(currentAmount, currentSIP, currentInst.annualRate, totalMonths);
      data.push({
        label: timeHorizon === 'yearly' ? `Yr ${(totalMonths / 12).toFixed(1)}` : `M${totalMonths}`,
        month: totalMonths,
        investedPrincipal: Math.round(principal),
        fundValue: Math.round(fv),
        target: targetAmount,
      });
    }

    return data;
  }, [currentGoal, currentAmount, currentSIP, currentInst, monthsAway, targetAmount, chartView, timeHorizon, hasHistory]);

  const projectedFinalPrincipal = currentAmount + (currentSIP * monthsAway);
  const projectedFinalFV = calculateProjectedFV(currentAmount, currentSIP, currentInst.annualRate, monthsAway);
  const projectedWealthGain = Math.max(0, projectedFinalFV - projectedFinalPrincipal);
  const gainPercentage = projectedFinalPrincipal > 0 ? Math.round((projectedWealthGain / projectedFinalPrincipal) * 100) : 0;

  const chartColor =
    feasibility.status === 'on_track'
      ? '#059669'
      : feasibility.status === 'borderline'
      ? '#D97706'
      : '#DC2626';

  const selectedInstMeta = INSTRUMENT_OPTIONS.find((i) => i.id === (currentGoal?.instrumentId || 'savings')) || INSTRUMENT_OPTIONS[0];
  const progressPct = Math.min(100, Math.round((currentAmount / targetAmount) * 100));

  return (
    <div
      className={`min-h-screen bg-mesh-light text-[#1B1A2B] flex flex-col font-body overflow-x-hidden ${
        isModal ? 'p-1 min-h-0' : ''
      }`}
    >
      {/* ─── Syluneo Paper Top Bar ─── */}
      <header className="sticky top-0 bg-[#FFFDF6]/95 backdrop-blur-md border-b-[3px] border-[#1B1A2B] z-40 px-4 py-3">
        <div className="max-w-xl mx-auto space-y-3">
          {(isMidGame || isModal) && (
            <div className="flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  if (isModal && onClose) onClose();
                  else navigateTo('main_game');
                }}
                className="text-xs font-bold text-[#1B1A2B] hover:opacity-75 flex items-center gap-1.5 transition-opacity"
              >
                <span>←</span>
                <span>Back to Dashboard</span>
              </button>
              <span className="text-[11px] font-mono text-[#1B1A2B] bg-[#EFEBE0] border-2 border-[#1B1A2B] px-2.5 py-0.5 rounded-full font-semibold">
                Age {simulation.currentAge} · Month {simulation.currentMonthIndex}
              </span>
            </div>
          )}

          {/* 3-Column Surplus Summary */}
          <div className="grid grid-cols-3 gap-3 items-end">
            <div>
              <span className="text-[11px] font-bold text-[#5B5870] block">Monthly Surplus</span>
              <span className="text-base sm:text-lg font-mono font-extrabold tabular-nums text-[#1B1A2B]">
                {formatINR(investableSurplus)}
              </span>
            </div>
            <div className="text-center">
              <span className="text-[11px] font-bold text-[#5B5870] block">Allocated</span>
              <span
                className={`text-base sm:text-lg font-mono font-extrabold tabular-nums ${
                  isOverAllocated ? 'text-rose-600' : 'text-[#1B1A2B]'
                }`}
              >
                {formatINR(totalAllocated)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-bold text-[#5B5870] block">Remaining</span>
              <span
                className={`text-base sm:text-lg font-mono font-extrabold tabular-nums ${
                  remainingSurplus > 0
                    ? 'text-emerald-700'
                    : isOverAllocated
                    ? 'text-rose-600'
                    : 'text-[#1B1A2B]'
                }`}
              >
                {remainingSurplus < 0 ? `-${formatINR(Math.abs(remainingSurplus))}` : formatINR(remainingSurplus)}
              </span>
            </div>
          </div>

          {/* Slim Allocation Bar */}
          <div className="space-y-1">
            <div className="w-full h-2.5 rounded-full bg-[#EFEBE0] border-2 border-[#1B1A2B] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  isOverAllocated
                    ? 'bg-rose-500'
                    : isBalanced
                    ? 'bg-emerald-500'
                    : 'bg-[#F6B23A]'
                }`}
                style={{ width: `${Math.min(100, (totalAllocated / (investableSurplus || 1)) * 100)}%` }}
              />
            </div>
            {isOverAllocated && (
              <p className="text-[11px] font-bold text-rose-600 text-center">
                Over-allocated by {formatINR(Math.abs(remainingSurplus))}/mo — reduce an allocation to continue
              </p>
            )}
          </div>

          {/* Goal Switcher Pills (Syluneo Sticker Chips) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {allocatableGoals.map((g, idx) => {
              const isSelected = idx === safeIndex;
              const isSkipped = skippedGoals.has(g.id);
              const sip = g.baseMonthlySIP || 0;
              const hasSIP = sip > 0;

              const displayName = g.name
                .replace(/Buy First Car/i, 'Car')
                .replace(/Emergency Fund \(6 Months\)/i, 'Emergency')
                .replace(/Annual Vacation \/ Trip/i, 'Vacation')
                .replace(/Home Down Payment/i, 'Home')
                .replace(/Wedding & Celebration/i, 'Wedding')
                .replace(/Child Higher Education/i, 'Child Edu')
                .replace(/Retirement Corpus \(FI\/RE\)/i, 'Retirement');

              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border-2 border-[#1B1A2B] ${
                    isSelected
                      ? 'bg-[#FFD84D] text-[#1B1A2B] shadow-[2.5px_2.5px_0_#1B1A2B]'
                      : isSkipped
                      ? 'bg-[#EFEBE0] text-[#5B5870]'
                      : hasSIP
                      ? 'bg-emerald-100 text-emerald-950 shadow-[2px_2px_0_#1B1A2B]'
                      : 'bg-[#FFFDF6] text-[#1B1A2B] hover:bg-[#FFF6D6]'
                  }`}
                >
                  <span>{g.icon}</span>
                  <span className="truncate max-w-[90px]">{displayName}</span>
                  <span className="text-[11px] font-mono tabular-nums">
                    {isSkipped ? 'Skip' : hasSIP ? (sip >= 1000 ? `₹${(sip / 1000).toFixed(sip % 1000 === 0 ? 0 : 1)}k` : `₹${sip}`) : '₹0'}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowAddGoalModal(true)}
              className="px-3 py-1.5 rounded-full text-xs font-bold border-2 border-dashed border-[#1B1A2B] text-[#1B1A2B] hover:bg-[#FFF6D6] shrink-0 transition-colors"
            >
              + Goal
            </button>
          </div>
        </div>
      </header>

      {/* ─── Main Content Area ─── */}
      <main className={`flex-1 max-w-xl mx-auto w-full px-4 py-4 space-y-4 ${isModal ? 'pb-4' : 'pb-24'}`}>
        {/* Compact Health Insurance Pill (Month 0 only) */}
        {!isMidGame && (
          <div className="card-neopop-sm px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-lg shrink-0">🛡️</span>
              <div className="min-w-0">
                <span className="text-xs font-extrabold text-[#1B1A2B] block truncate">Health Insurance Cover</span>
                <span className="text-[11px] text-[#5B5870] block">Protects savings from medical shocks · ₹800/mo</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleInsurance('health')}
              className={`px-3.5 py-1.5 text-xs font-extrabold btn-press-sm transition-all shrink-0 ${
                insurance.health.isPurchased
                  ? 'bg-[#FFD84D] text-[#1B1A2B]'
                  : 'bg-[#FFFDF6] text-[#1B1A2B] hover:bg-[#FFF6D6]'
              }`}
            >
              {insurance.health.isPurchased ? '✓ Active' : 'Enable'}
            </button>
          </div>
        )}

        {allocatableGoals.length === 0 ? (
          <div className="card-neopop p-8 text-center space-y-2">
            <div className="text-4xl">🎉</div>
            <h3 className="font-extrabold text-lg text-[#1B1A2B]">All Goals Achieved</h3>
            <p className="text-xs text-[#5B5870] max-w-sm mx-auto">
              All milestone goals are complete. Your surplus cash now flows directly into your bank reserves.
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={currentGoal.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="card-neopop p-5 sm:p-6 space-y-5"
            >
              {/* Goal Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-[#EFEBE0] border-2 border-[#1B1A2B] flex items-center justify-center text-2xl shrink-0">
                    {currentGoal.icon}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold text-[#1B1A2B] truncate">{currentGoal.name}</h2>
                    <span className="text-xs text-[#5B5870] font-medium">
                      {currentGoal.isMandatory ? 'Core Mandatory' : currentGoal.kind === 'recurring' ? 'Annual Cycle' : 'Life Milestone'}
                      {' · '}
                      {currentGoal.targetAge ? `Age ${currentGoal.targetAge} (${monthsAway}m)` : `${monthsAway} mos`}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[11px] font-mono uppercase text-[#5B5870] block">Target</span>
                  <span className="text-base font-mono font-extrabold tabular-nums text-[#1B1A2B]">
                    {formatINR(targetAmount)}
                  </span>
                </div>
              </div>

              {/* Corpus Progress */}
              {currentAmount > 0 && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-[#5B5870] font-mono font-semibold">
                    <span>Saved: {formatINR(currentAmount)}</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#EFEBE0] border border-[#1B1A2B] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* ─── Single Streamlined Monthly Allocation Control ─── */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-extrabold text-[#1B1A2B]">Monthly SIP</label>
                  <div className="flex items-center gap-2">
                    {recommendedSIP > 0 && recommendedSIP !== currentSIP && (
                      <button
                        type="button"
                        onClick={() => handleSIPChange(recommendedSIP)}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FFD84D] text-[#1B1A2B] border-2 border-[#1B1A2B] shadow-[2px_2px_0_#1B1A2B] hover:brightness-95 transition-all"
                      >
                        Recommended: {formatINR(recommendedSIP)}
                      </button>
                    )}
                    {remainingSurplus > 0 && (
                      <button
                        type="button"
                        onClick={handleFillRemaining}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-950 border-2 border-[#1B1A2B] shadow-[2px_2px_0_#1B1A2B] hover:bg-emerald-200 transition-all"
                      >
                        Fill {formatINR(remainingSurplus)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSkip}
                      className="text-[11px] font-bold text-[#5B5870] hover:text-[#1B1A2B] underline transition-colors"
                    >
                      Skip
                    </button>
                  </div>
                </div>

                {/* Single Clean Rupee Input */}
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#5B5870] font-mono text-lg font-bold pointer-events-none">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="500"
                    min="0"
                    value={currentSIP || ''}
                    onChange={(e) => handleSIPChange(e.target.value)}
                    placeholder="0"
                    className="w-full bg-[#EFEBE0]/60 focus:bg-[#FFFDF6] border-[2.5px] border-[#1B1A2B] rounded-2xl py-3 pl-9 pr-16 font-mono font-extrabold text-[#1B1A2B] text-xl tabular-nums outline-none transition-all"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[#5B5870] font-semibold pointer-events-none">
                    / month
                  </span>
                </div>

                {/* Single Smooth Slider */}
                <input
                  type="range"
                  min="0"
                  max={sliderMax}
                  step="500"
                  value={Math.min(currentSIP, sliderMax)}
                  onChange={(e) => handleSIPChange(e.target.value)}
                  className="w-full accent-[#1B1A2B] h-2 bg-[#EFEBE0] rounded-full cursor-pointer"
                />
              </div>

              {/* ─── Clean 4-Pill Instrument Selector ─── */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#1B1A2B]">Where to Invest</span>
                  <span className="text-[11px] text-[#5B5870] font-medium">{selectedInstMeta.note}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {INSTRUMENT_OPTIONS.map((inst) => {
                    const isSelected = (currentGoal.instrumentId || 'savings') === inst.id;
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => setGoalAllocation(currentGoal.id, { instrumentId: inst.id })}
                        className={`py-2.5 px-2.5 rounded-2xl border-2 border-[#1B1A2B] text-center transition-all flex flex-col items-center justify-center ${
                          isSelected
                            ? 'bg-[#FFD84D] text-[#1B1A2B] shadow-[3px_3px_0_#1B1A2B]'
                            : 'bg-[#FFFDF6] text-[#1B1A2B] hover:bg-[#FFF6D6]'
                        }`}
                      >
                        <span className="font-bold text-xs truncate max-w-full">{inst.label}</span>
                        <span className="text-[11px] font-mono font-extrabold mt-0.5 text-emerald-800">
                          {inst.rate} p.a.
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ─── Status Line ─── */}
              <div
                className={`px-3.5 py-2.5 rounded-xl border-2 border-[#1B1A2B] text-xs font-bold flex items-center justify-between ${
                  currentSIP === 0
                    ? 'bg-[#EFEBE0] text-[#5B5870]'
                    : feasibility.status === 'on_track'
                    ? 'bg-emerald-100 text-emerald-950'
                    : feasibility.status === 'borderline'
                    ? 'bg-[#FFD84D] text-[#1B1A2B]'
                    : 'bg-rose-100 text-rose-950'
                }`}
              >
                <span>
                  {currentSIP === 0
                    ? 'Unallocated (₹0/mo)'
                    : feasibility.status === 'on_track'
                    ? `On track · Projected ${formatINR(feasibility.projectedAmount)}`
                    : feasibility.status === 'borderline'
                    ? `Borderline · Short by ${formatINR(feasibility.shortfall)}`
                    : `Underfunded · Short by ${formatINR(feasibility.shortfall)}`}
                </span>
                {currentSIP > 0 && (
                  <span className="font-mono text-[11px]">
                    +{gainPercentage}% growth
                  </span>
                )}
              </div>

              {/* ─── Collapsible Growth Chart (Collapsed by Default) ─── */}
              <div className="pt-1 border-t-2 border-dashed border-[#EFEBE0]">
                <button
                  type="button"
                  onClick={() => setIsChartOpen((prev) => !prev)}
                  className="w-full py-2 text-xs font-bold text-[#5B5870] hover:text-[#1B1A2B] flex items-center justify-between transition-colors"
                >
                  <span>{isChartOpen ? 'Hide Growth Projection' : 'View Growth Projection'}</span>
                  <span>{isChartOpen ? '▴' : '▾'}</span>
                </button>

                {isChartOpen && (
                  <div className="pt-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] text-slate-500 font-mono">
                        Projected: <strong className="text-slate-900">{formatINR(projectedFinalFV)}</strong> (Gain +{formatINR(projectedWealthGain)})
                      </div>
                      <div className="inline-flex bg-slate-100 rounded-lg p-0.5 text-[10px] font-medium">
                        {hasHistory && (
                          <button
                            type="button"
                            onClick={() => setChartView(chartView === 'projection' ? 'history' : 'projection')}
                            className="px-2 py-0.5 rounded-md text-slate-600 hover:text-slate-900"
                          >
                            {chartView === 'projection' ? 'History' : 'Projection'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTimeHorizon('monthly')}
                          className={`px-2 py-0.5 rounded-md transition-colors ${
                            timeHorizon === 'monthly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                          }`}
                        >
                          Monthly
                        </button>
                        <button
                          type="button"
                          onClick={() => setTimeHorizon('yearly')}
                          className={`px-2 py-0.5 rounded-md transition-colors ${
                            timeHorizon === 'yearly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                          }`}
                        >
                          Yearly
                        </button>
                      </div>
                    </div>

                    <div className="h-44 w-full min-w-0 overflow-hidden bg-slate-50/60 rounded-xl border border-slate-200/70 p-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={multiChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="fundValueGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={chartColor} stopOpacity={0.28} />
                              <stop offset="95%" stopColor={chartColor} stopOpacity={0.0} />
                            </linearGradient>
                            <linearGradient id="principalGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#94A3B8" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#94A3B8" stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="label" stroke="#64748B" fontSize={10} fontFamily="JetBrains Mono" tickLine={false} axisLine={false} />
                          <YAxis
                            stroke="#64748B"
                            fontSize={10}
                            fontFamily="JetBrains Mono"
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(val) =>
                              val >= 10000000
                                ? `₹${(val / 10000000).toFixed(1)}Cr`
                                : val >= 100000
                                ? `₹${(val / 100000).toFixed(0)}L`
                                : `₹${val}`
                            }
                          />
                          <Tooltip
                            formatter={(val, name) => [formatINR(val), name]}
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              border: 'none',
                              borderRadius: '10px',
                              color: '#fff',
                              fontSize: '11px',
                              fontFamily: 'JetBrains Mono',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '4px' }} />
                          <ReferenceLine y={targetAmount} stroke="#475569" strokeDasharray="4 4" />
                          <Area
                            type="monotone"
                            dataKey="investedPrincipal"
                            name="Principal"
                            stroke="#94A3B8"
                            strokeWidth={1.5}
                            strokeDasharray="3 3"
                            fillOpacity={1}
                            fill="url(#principalGrad)"
                          />
                          <Area
                            type="monotone"
                            dataKey="fundValue"
                            name="Projected Value"
                            stroke={chartColor}
                            strokeWidth={2}
                            fillOpacity={1}
                            fill="url(#fundValueGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>

              {/* ─── Mid-Game Lump-Sum Bank Cash Seeding (Mid-game only) ─── */}
              {isMidGame && (
                <div className="pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsSeedOpen((prev) => !prev)}
                    className="w-full py-2 text-xs font-medium text-emerald-700 hover:text-emerald-900 flex items-center justify-between transition-colors"
                  >
                    <span>Seed from Bank Cash ({formatINR(availableBankCash)} available)</span>
                    <span>{isSeedOpen ? '▴' : '▾'}</span>
                  </button>

                  {isSeedOpen && (
                    <div className="pt-2 space-y-2">
                      {transferSuccessMsg && (
                        <div className="py-1.5 px-3 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-medium">
                          ✓ {transferSuccessMsg}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">₹</span>
                          <input
                            type="number"
                            step="1000"
                            min="0"
                            max={maxLumpSum}
                            value={seedAmount || ''}
                            onChange={(e) => setSeedAmount(Math.max(0, Math.min(maxLumpSum, Number(e.target.value) || 0)))}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-7 pr-3 font-mono font-semibold text-sm outline-none focus:border-slate-900"
                          />
                        </div>
                        {maxLumpSum > 0 && (
                          <button
                            type="button"
                            onClick={() => setSeedAmount(maxLumpSum)}
                            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors"
                          >
                            Max
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={maxLumpSum <= 0 || seedAmount <= 0}
                          onClick={handleExecuteTransfer}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors"
                        >
                          Transfer
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      {/* ─── Syluneo Bottom Navigation Bar ─── */}
      <footer
        className={`${
          isModal ? 'sticky bottom-0 mt-2 bg-[#FFFDF6]' : 'fixed bottom-0 left-0 right-0 bg-[#FFFDF6]/95'
        } backdrop-blur-md border-t-[3px] border-[#1B1A2B] px-4 py-3 z-40`}
      >
        <div className="max-w-xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={handlePrev}
            className="px-4 py-2.5 text-xs font-extrabold bg-[#FFFDF6] hover:bg-[#FFF6D6] text-[#1B1A2B] btn-press disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0"
          >
            ← Prev
          </button>

          <button
            type="button"
            disabled={safeIndex >= allocatableGoals.length - 1}
            onClick={handleNext}
            className="px-4 py-2.5 text-xs font-extrabold bg-[#FFFDF6] hover:bg-[#FFF6D6] text-[#1B1A2B] btn-press disabled:opacity-40 disabled:cursor-not-allowed transition-all shrink-0"
          >
            Next →
          </button>

          <button
            type="button"
            disabled={isOverAllocated}
            onClick={handleStartGame}
            className={`flex-1 py-2.5 px-4 font-extrabold text-sm btn-press transition-all truncate ${
              isOverAllocated
                ? 'bg-[#EFEBE0] text-[#5B5870] cursor-not-allowed'
                : 'bg-[#1B1A2B] hover:bg-[#2E2D45] text-[#FFFDF6] cursor-pointer'
            }`}
          >
            {isMidGame || isModal ? 'Resume Simulation →' : 'Start Life Simulation →'}
          </button>
        </div>
      </footer>

      {/* ─── Add Custom Goal Modal ─── */}
      {showAddGoalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold text-base text-slate-900">Add Custom Goal</h3>
              <button
                type="button"
                onClick={() => setShowAddGoalModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-600 block mb-1">Goal Name</label>
                <input
                  type="text"
                  value={newGoalName}
                  onChange={(e) => setNewGoalName(e.target.value)}
                  placeholder="e.g. Master's Degree, Dream Studio"
                  className="w-full bg-slate-50 border border-slate-200 focus:border-slate-900 rounded-xl px-3 py-2 text-sm outline-none"
                />
              </div>

              <div>
                <label className="font-medium text-slate-600 block mb-1">Target Amount (₹)</label>
                <input
                  type="number"
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-slate-900 rounded-xl px-3 py-2 text-sm font-mono outline-none"
                />
              </div>

              <div>
                <label className="font-medium text-slate-600 block mb-1">Instrument</label>
                <select
                  value={newGoalInstrument}
                  onChange={(e) => setNewGoalInstrument(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-slate-900 rounded-xl px-3 py-2 text-sm outline-none"
                >
                  <option value="equity">Mutual Funds (~12% p.a.)</option>
                  <option value="gold">Gold / SGB (~8.5% p.a.)</option>
                  <option value="fd">Fixed Deposit (~7% p.a.)</option>
                  <option value="savings">Liquid Savings (~4% p.a.)</option>
                </select>
              </div>
            </div>

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddGoalModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateCustomGoal}
                className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
              >
                Create Goal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
