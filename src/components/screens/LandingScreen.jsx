import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../engine/store.js';
import { hasActiveGameSession, loadActiveGameSession } from '../../engine/storageEngine.js';
import { calculateNetWorth } from '../../engine/simulationEngine.js';
import { formatINR } from '../../utils/format.js';
import {
  pageTransition,
  staggerContainer,
  fadeInUp,
  springPress,
  hardPress,
} from '../../utils/motion.js';

const CITY_TIERS = [
  {
    id: 'tier1',
    title: 'Tier 1',
    subtitle: 'Metro',
    cities: 'Mumbai, Bangalore, Delhi NCR',
    description: 'High starting salary, higher living costs & rent',
    badge: 'HIGH STAKES',
    accent: 'emerald',
  },
  {
    id: 'tier2',
    title: 'Tier 2',
    subtitle: 'Growth City',
    cities: 'Pune, Hyderabad, Ahmedabad',
    description: 'Balanced pay with moderate living expenses',
    badge: 'BALANCED',
    accent: 'blue',
  },
  {
    id: 'tier3',
    title: 'Tier 3',
    subtitle: 'Emerging',
    cities: 'Tier-3 Cities & Towns',
    description: 'Lower living expenses, steady starting pay',
    badge: 'LOW COST',
    accent: 'amber',
  },
];

const CAREER_FIELDS = [
  {
    id: 'science',
    title: 'Science / Tech',
    roles: 'Software, Data, Biotech, Engineering',
    tag: 'HIGH GROWTH',
    icon: '⚡',
  },
  {
    id: 'commerce',
    title: 'Commerce / Finance',
    roles: 'Financial Analyst, Auditing, Consulting',
    tag: 'STRUCTURED',
    icon: '📊',
  },
  {
    id: 'arts',
    title: 'Arts / Creative',
    roles: 'UI/UX, Content, Production, Architecture',
    tag: 'DYNAMIC',
    icon: '🎨',
  },
];

export default function LandingScreen() {
  const {
    config,
    setConfig,
    randomizeSeed,
    generateAndSetCharacter,
    resumeSavedGame,
    clearSavedGame,
  } = useGameStore();

  const [activeSession, setActiveSession] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isOverwriteModalOpen, setIsOverwriteModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function checkSession() {
      try {
        const hasSession = await hasActiveGameSession();
        if (hasSession && isMounted) {
          const session = await loadActiveGameSession();
          if (isMounted && session && session.character && session.status === 'in_progress') {
            setActiveSession(session);
          }
        }
      } catch (err) {
        console.warn('Failed checking active session:', err);
      } finally {
        if (isMounted) setIsCheckingSession(false);
      }
    }
    checkSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSeedChange = (e) => {
    setConfig({ seed: e.target.value.trim() });
  };

  const isSeedValid = config.seed.trim().length > 0;

  const handleGenerate = () => {
    if (!isSeedValid) return;
    if (activeSession) {
      setIsOverwriteModalOpen(true);
      return;
    }
    generateAndSetCharacter();
  };

  const handleResume = async () => {
    await resumeSavedGame();
  };

  const handleConfirmOverwrite = async () => {
    await clearSavedGame();
    setActiveSession(null);
    setIsOverwriteModalOpen(false);
    generateAndSetCharacter();
  };

  // Calculated session attributes if active session exists
  const sessionAge = activeSession?.simulation?.currentAge || activeSession?.character?.age || 23;
  const sessionMonth = activeSession?.simulation?.currentMonthIndex || 0;
  const sessionNetWorth = activeSession
    ? calculateNetWorth(
        activeSession.character,
        activeSession.goals || [],
        activeSession.character?.liquidCash || 0
      )
    : 0;
  const sessionCompany =
    activeSession?.character?.company ||
    activeSession?.character?.companyName ||
    activeSession?.character?.city ||
    'TechCorp';

  return (
    <motion.div
      className="min-h-screen bg-mesh-light text-slate-900 relative flex flex-col justify-center items-center p-3 sm:p-6 lg:p-8 overflow-x-hidden font-sans"
      {...pageTransition}
    >
      <motion.div
        className="w-full max-w-2xl relative z-10 space-y-4 sm:space-y-6"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {/* ─── Hero Title (Dark + Yellow Sticker) ─── */}
        <motion.div className="text-center space-y-3 sm:space-y-4" variants={fadeInUp}>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-[#FDE68A] font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#6EE7B7] animate-pulse" />
            CashMeOut · Life & Cashflow Simulator
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#FFFDF9] tracking-tight leading-[1.02]">
            Master your{' '}
            <span className="sticker-highlight mt-1 sm:mt-0">financial life</span>
          </h1>

          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <span className="sticker-pill text-xs -rotate-2">⚡ 2-Min Game</span>
            <span className="sticker-pill text-xs rotate-1">No finance jargon</span>
            <span className="sticker-pill text-xs -rotate-1">Real Indian ₹ math</span>
            <span className="sticker-pill text-xs rotate-2">Zero sign-up</span>
          </div>
        </motion.div>

        {/* ─── Resume Active Life Card ─── */}
        {activeSession && (
          <motion.div
            className="card-neopop p-5 sm:p-6 bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 space-y-4"
            variants={fadeInUp}
            data-testid="resume-active-life-card"
          >
            {/* Header Badge */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-100/80 text-[11px] font-medium text-emerald-900">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Active Life in Progress
              </div>
              <span className="text-xs font-mono text-slate-500">
                Month {sessionMonth} · Year {Math.floor(sessionMonth / 12) + 1}
              </span>
            </div>

            {/* Character & Career Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-xl sm:text-2xl text-slate-900 leading-tight">
                  {activeSession.character?.name}
                </h2>
                <div className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  {activeSession.character?.jobTitle}{' '}
                  <span className="text-slate-400">at</span>{' '}
                  <span className="text-emerald-700 font-medium">{sessionCompany}</span>
                </div>
              </div>

              {/* Net Worth & Age Badges */}
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-right">
                  <span className="text-[10px] font-medium text-slate-400 block">
                    Net Worth
                  </span>
                  <span className="text-sm sm:text-base font-mono font-bold text-slate-900 tabular-nums">
                    {formatINR(sessionNetWorth)}
                  </span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                  <span className="text-[10px] font-medium text-slate-400 block">
                    Age
                  </span>
                  <span className="text-sm sm:text-base font-mono font-bold text-emerald-700 tabular-nums">
                    {sessionAge}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleResume}
                className="w-full py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm sm:text-base btn-press flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                ▶ Resume Life (Age {sessionAge}, Month {sessionMonth})
              </button>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-mono text-slate-400">
                  Seed: <strong className="font-medium text-slate-600">{activeSession.config?.seed || activeSession.character?.seed}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setIsOverwriteModalOpen(true)}
                  className="text-xs font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  Start New Life
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ─── Game Mode Selector (2-Min Chapters vs Classic Simulator) ─── */}
        <motion.div className="space-y-2" variants={fadeInUp}>
          <label className="block text-xs font-bold text-[#FDE68A] px-1">
            Choose Game Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setConfig({ gameMode: 'chapters' })}
              className={`text-left p-3.5 sm:p-4 rounded-2xl border-[2.5px] border-[#141B29] transition-all flex flex-col justify-between cursor-pointer ${
                (config.gameMode || 'chapters') === 'chapters'
                  ? 'bg-[#6EE7B7] text-[#141B29] shadow-[5px_5px_0_#141B29] -translate-y-0.5'
                  : 'bg-[#FFFDF9] text-[#141B29] shadow-[4px_4px_0_#141B29] hover:bg-emerald-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm sm:text-base">⚡ 2-Min Chapters</span>
                <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border border-[#141B29] bg-[#141B29] text-[#FFFDF9]">
                  NEW · 2 MIN
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#141B29]/80 font-medium mt-1">
                7 guided life chapters (Age 23 → 60). Make 1–2 key decisions per phase, see instant compounding &amp; shocks.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setConfig({ gameMode: 'classic' })}
              className={`text-left p-3.5 sm:p-4 rounded-2xl border-[2.5px] border-[#141B29] transition-all flex flex-col justify-between cursor-pointer ${
                config.gameMode === 'classic'
                  ? 'bg-[#FDE68A] text-[#141B29] shadow-[5px_5px_0_#141B29] -translate-y-0.5'
                  : 'bg-[#FFFDF9] text-[#141B29] shadow-[4px_4px_0_#141B29] hover:bg-[#FEF9C3]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm sm:text-base">📊 Classic Simulator</span>
                <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border border-[#141B29] bg-slate-100 text-[#141B29]">
                  FULL · 1X–5X
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#141B29]/80 font-medium mt-1">
                Original live monthly ticker with full SIP sliders, goal setup, and manual modals.
              </p>
            </button>
          </div>
        </motion.div>

        {/* ─── Seed Input ─── */}
        <motion.div className="space-y-2 card-neopop p-4 sm:p-5 bg-white" variants={fadeInUp}>
          <label className="block text-xs font-semibold text-slate-600">
            1. World Seed <span className="text-slate-400 font-normal">(Reproducible Runs)</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={config.seed}
              onChange={handleSeedChange}
              maxLength={24}
              placeholder="Enter seed or roll random..."
              className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-mono font-semibold text-slate-900 text-xs sm:text-sm outline-none focus:bg-white focus:border-slate-900 transition-colors"
            />
            <button
              type="button"
              onClick={randomizeSeed}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 shrink-0 transition-colors"
            >
              🎲 Roll
            </button>
          </div>
        </motion.div>

        {/* ─── City Tier ─── */}
        <motion.div className="space-y-2" variants={fadeInUp}>
          <label className="block text-xs font-bold text-[#FDE68A] px-1">
            2. Select City Tier
          </label>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {CITY_TIERS.map((tier) => {
              const isSelected = config.cityTier === tier.id;

              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setConfig({ cityTier: tier.id })}
                  className={`text-left p-3 sm:p-4 rounded-2xl border-[2.5px] border-[#141B29] transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#FDE68A] text-[#141B29] shadow-[5px_5px_0_#141B29] -translate-y-0.5'
                      : 'bg-[#FFFDF9] text-[#141B29] shadow-[4px_4px_0_#141B29] hover:bg-[#FEF9C3]'
                  }`}
                >
                  <div className="space-y-0.5 sm:space-y-1">
                    <div className="font-extrabold text-sm sm:text-base leading-tight">{tier.title}</div>
                    <div className="text-[11px] sm:text-xs text-[#526075] font-medium">
                      {tier.subtitle}
                    </div>
                  </div>
                  <div className="pt-2.5 sm:pt-3">
                    <span
                      className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border border-[#141B29] ${
                        isSelected
                          ? 'bg-[#141B29] text-[#FFFDF9]'
                          : 'bg-[#EEF7F2] text-[#141B29]'
                      }`}
                    >
                      {tier.badge}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* ─── Career Field ─── */}
        <motion.div className="space-y-2" variants={fadeInUp}>
          <label className="block text-xs font-bold text-[#FDE68A] px-1">
            3. Career Field
          </label>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {CAREER_FIELDS.map((field) => {
              const isSelected = config.careerField === field.id;

              return (
                <button
                  key={field.id}
                  type="button"
                  onClick={() => setConfig({ careerField: field.id })}
                  className={`text-left p-3 sm:p-4 rounded-2xl border-[2.5px] border-[#141B29] transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#FDE68A] text-[#141B29] shadow-[5px_5px_0_#141B29] -translate-y-0.5'
                      : 'bg-[#FFFDF9] text-[#141B29] shadow-[4px_4px_0_#141B29] hover:bg-[#FEF9C3]'
                  }`}
                >
                  <div className="space-y-0.5 sm:space-y-1">
                    <span className="text-xl sm:text-2xl">{field.icon}</span>
                    <div className="font-extrabold text-xs sm:text-sm pt-0.5 sm:pt-1 leading-tight">{field.title}</div>
                  </div>
                  <div className="pt-2.5 sm:pt-3">
                    <span
                      className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border border-[#141B29] ${
                        isSelected
                          ? 'bg-[#141B29] text-[#FFFDF9]'
                          : 'bg-[#EEF7F2] text-[#141B29]'
                      }`}
                    >
                      {field.tag}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* ─── CTA Button ─── */}
        <motion.div variants={fadeInUp} className="pt-1">
          <button
            type="button"
            disabled={!isSeedValid}
            onClick={handleGenerate}
            className={`w-full py-4 px-6 sm:px-8 rounded-2xl font-extrabold text-base sm:text-lg btn-press transition-all ${
              isSeedValid
                ? 'bg-[#F6B23A] hover:bg-[#FDE68A] text-[#141B29] cursor-pointer'
                : 'bg-[#1C2236] text-slate-500 cursor-not-allowed'
            }`}
          >
            Let&apos;s play →
          </button>
        </motion.div>

      </motion.div>

      {/* ─── Overwrite Confirmation Modal ─── */}
      {isOverwriteModalOpen && activeSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
          data-testid="overwrite-confirmation-modal"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-hard-lg max-w-md w-full p-5 sm:p-6 space-y-4">
            <h3 className="font-semibold text-lg text-slate-900">
              Overwrite Saved Life?
            </h3>

            <p className="text-xs text-slate-600">
              Overwrite saved life for <strong className="font-semibold text-slate-900">{activeSession.character?.name}</strong> (Age {sessionAge})?
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsOverwriteModalOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-xs text-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmOverwrite}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors"
              >
                Overwrite & Start Fresh
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
