import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../engine/store.js';
import { CHAPTERS } from '../../engine/chapterEngine.js';
import { calculateNetWorth } from '../../engine/simulationEngine.js';
import { formatINR } from '../../utils/format.js';
import { pageTransition, fadeInUp, staggerContainer } from '../../utils/motion.js';

export default function ChapterGameScreen() {
  const {
    character,
    goals,
    simulation,
    chapterProgress,
    playChapterTurn,
    advanceToNextChapter,
    navigateTo,
  } = useGameStore();

  const [selectedChoiceId, setSelectedChoiceId] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const chapterIdx = chapterProgress?.currentChapterIndex || 0;
  const chapter = CHAPTERS[chapterIdx] || CHAPTERS[0];
  const recap = chapterProgress?.lastRecap;

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Pre-select first recommended choice when entering a new chapter
  useEffect(() => {
    if (!recap && chapter?.choices?.length) {
      setSelectedChoiceId(chapter.choices[0].id);
    }
  }, [chapterIdx, recap, chapter]);

  if (!character) return null;

  const netWorth = calculateNetWorth(character, goals, character.liquidCash);
  const progressPercent = Math.round(((chapterIdx + (recap ? 1 : 0)) / CHAPTERS.length) * 100);

  const handleSimulateChapter = () => {
    if (!selectedChoiceId || isSimulating) return;
    setIsSimulating(true);
    setTimeout(() => {
      playChapterTurn(selectedChoiceId);
      setIsSimulating(false);
    }, 450);
  };

  const handleNext = () => {
    advanceToNextChapter();
  };

  const elapsedFormatted = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;

  return (
    <motion.div
      className="min-h-screen bg-mesh-light text-[#141B29] p-3 sm:p-6 flex flex-col items-center font-sans"
      {...pageTransition}
    >
      <motion.div
        className="w-full max-w-2xl space-y-4 sm:space-y-5"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {/* ─── Top Progress Header ─── */}
        <motion.div
          className="card-neopop bg-white p-3.5 sm:p-4 space-y-2.5"
          variants={fadeInUp}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono font-black uppercase tracking-wider text-blue-700 block">
                ⚡ 2-Min Chapters · {chapterIdx + 1} / {CHAPTERS.length}
              </span>
              <h2 className="font-display font-black text-base sm:text-lg text-[#141B29] leading-tight">
                {character.name} · Age {simulation.currentAge}
              </h2>
              <p className="text-[11px] font-mono text-slate-500">
                {character.jobTitle} · {character.city}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="inline-block px-2 py-0.5 bg-amber-100 border border-[#141B29] text-[10px] font-mono font-bold mb-1">
                ⏱ {elapsedFormatted}
              </span>
              <div className="text-[10px] font-mono text-slate-500">
                Target: Age {character.retirementAge || 60}
              </div>
            </div>
          </div>

          <div className="w-full h-2 bg-slate-100 border-2 border-[#141B29] overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Compact Financial Strip */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="bg-slate-50 border border-[#141B29] p-2">
              <span className="text-[9px] font-mono font-bold uppercase text-slate-500 block">
                Net Worth
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-[#141B29]">
                {formatINR(netWorth)}
              </span>
            </div>
            <div className="bg-slate-50 border border-[#141B29] p-2">
              <span className="text-[9px] font-mono font-bold uppercase text-slate-500 block">
                Take-Home
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-emerald-700">
                {formatINR(character.monthlyTakeHome)}/mo
              </span>
            </div>
            <div className="bg-slate-50 border border-[#141B29] p-2">
              <span className="text-[9px] font-mono font-bold uppercase text-slate-500 block">
                Bank Cash
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-blue-700">
                {formatINR(character.liquidCash)}
              </span>
            </div>
          </div>
        </motion.div>

        {/* ─── Chapter Decision OR Recap Card ─── */}
        {!recap ? (
          <motion.div
            key={`decision-${chapter.id}`}
            className="card-neopop bg-white p-4 sm:p-6 space-y-4"
            variants={fadeInUp}
          >
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 bg-[#141B29] text-white text-[10px] font-mono font-bold uppercase tracking-wider">
                {chapter.badge} · Age {simulation.currentAge} → {chapter.ageEnd}
              </span>
              <h1 className="font-display font-black text-xl sm:text-2xl text-[#141B29]">
                {chapter.title}
              </h1>
            </div>

            {/* Why This Matters */}
            <div className="bg-amber-50 border-2 border-[#141B29] p-3 space-y-1">
              <div className="text-[11px] font-mono font-black uppercase text-amber-900">
                💡 Why This Matters: {chapter.lessonTitle}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{chapter.lessonBody}</p>
            </div>

            {/* Choices */}
            <div className="space-y-2.5">
              {chapter.choices.map((choice) => {
                const isSelected = selectedChoiceId === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => setSelectedChoiceId(choice.id)}
                    className={`w-full text-left p-3.5 border-2 border-[#141B29] transition-all cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? 'bg-emerald-50 shadow-[4px_4px_0px_#141B29] -translate-x-0.5 -translate-y-0.5'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-2xl shrink-0 leading-none mt-0.5">{choice.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-display font-bold text-sm sm:text-base text-[#141B29]">
                          {choice.title}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9px] font-mono font-black bg-slate-100 border border-[#141B29] text-slate-800">
                          {choice.tag}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{choice.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSimulateChapter}
              disabled={!selectedChoiceId || isSimulating}
              className="w-full py-3.5 px-6 bg-[#141B29] hover:bg-slate-800 disabled:opacity-60 text-white font-display font-black text-sm sm:text-base uppercase tracking-wider btn-press shadow-[4px_4px_0px_#10b981] cursor-pointer"
            >
              {isSimulating
                ? `⏳ Simulating to Age ${chapter.ageEnd}...`
                : `Simulate Chapter (Age ${simulation.currentAge} → ${chapter.ageEnd}) ▶`}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key={`recap-${chapter.id}`}
            className="card-neopop bg-white p-4 sm:p-6 space-y-4"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 bg-emerald-100 border border-[#141B29] text-emerald-900 text-[10px] font-mono font-black uppercase">
                ✓ Chapter {chapter.number} Complete (+{recap.monthsSimulated} Months)
              </span>
              <span className="text-xs font-mono font-bold text-slate-500">
                Age {recap.endAge}
              </span>
            </div>

            {/* Net Worth Jump */}
            <div className="bg-slate-50 border-2 border-[#141B29] p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-slate-500 block">
                  Net Worth Growth
                </span>
                <div className="text-xl sm:text-2xl font-mono font-black text-[#141B29]">
                  {formatINR(recap.endNetWorth)}
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  From {formatINR(recap.startNetWorth)}
                </span>
              </div>
              <div
                className={`px-3 py-1.5 border-2 border-[#141B29] font-mono font-black text-sm ${
                  recap.netWorthDelta >= 0
                    ? 'bg-emerald-400 text-[#141B29]'
                    : 'bg-rose-200 text-rose-900'
                }`}
              >
                {recap.netWorthDelta >= 0 ? '+' : ''}
                {formatINR(recap.netWorthDelta)}
              </div>
            </div>

            {/* Chapter Events */}
            <div className="space-y-2">
              <span className="text-[10px] font-mono font-black uppercase tracking-wider text-slate-500 block">
                What Happened During These Years
              </span>
              {recap.events.length === 0 ? (
                <div className="p-3 bg-slate-50 border border-slate-200 text-xs font-mono text-slate-600">
                  Steady compounding — no major shocks or disruptions!
                </div>
              ) : (
                recap.events.map((ev, i) => (
                  <div
                    key={i}
                    className="p-2.5 bg-slate-50 border border-[#141B29] flex items-start gap-2.5"
                  >
                    <span className="text-lg leading-none">{ev.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-display font-bold text-[#141B29]">
                        {ev.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-600">{ev.detail}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="w-full py-3.5 px-6 bg-emerald-500 hover:bg-emerald-600 text-[#141B29] font-display font-black text-sm sm:text-base uppercase tracking-wider border-2 border-[#141B29] shadow-[4px_4px_0px_#141B29] btn-press cursor-pointer"
            >
              {chapterIdx + 1 >= CHAPTERS.length
                ? 'View Retirement Scorecard 🏆'
                : `Continue to Chapter ${chapterIdx + 2} →`}
            </button>
          </motion.div>
        )}

        <div className="text-center">
          <button
            type="button"
            onClick={() => navigateTo('landing')}
            className="text-xs font-mono text-slate-300 hover:text-white underline cursor-pointer"
          >
            ← Back to Mode Selection
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
