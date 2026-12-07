// 7-Chapter 2-Minute Game Engine
// Powers the progressive "2-Min Chapters" mode using the core monthly simulation engine under the hood.

import { tickMonthlySimulation, calculateNetWorth, applyProportionalRaiseToGoals } from './simulationEngine.js';
import { UPSKILLING_COURSES, calculateTakeHomeFromGross } from './careerEngine.js';
import { VENTURE_CATALOG, createVentureGoal } from './ventureEngine.js';
import {
  getPropertyTierData,
  calculateMortgageDetails,
} from './realEstateEngine.js';
import {
  applyHomeOwnership,
  applyCarOwnership,
  applyMarriageEconomics,
  generateSpouseProfile,
} from './lifeEventsEngine.js';
import { createPRNG } from './prng.js';

export const CHAPTERS = [
  {
    id: 'ch1_buffer',
    number: 1,
    title: 'First Paycheck & Safety Net',
    ageStart: 23,
    ageEnd: 25,
    badge: 'CHAPTER 1 · FOUNDATION',
    lessonTitle: 'Why you need a buffer before investing',
    lessonBody:
      'Unexpected medical bills or layoffs hit hardest when you have ₹0 saved. Building a 6-month Emergency Fund keeps you out of high-interest debt.',
    choices: [
      {
        id: 'build_buffer',
        icon: '🛡️',
        title: 'Build Emergency Buffer (50% Surplus)',
        subtitle: 'Aggressive safety net first, rest stays in bank',
        tag: 'RECOMMENDED',
        accent: 'emerald',
      },
      {
        id: 'balanced_start',
        icon: '⚖️',
        title: 'Balanced Start (25% Buffer + 25% Retirement)',
        subtitle: 'Split between safety net and early compounding',
        tag: 'BALANCED',
        accent: 'blue',
      },
      {
        id: 'yolo_spend',
        icon: '🎉',
        title: 'YOLO Mode (0% SIP)',
        subtitle: 'Keep everything liquid in bank — no forced saving',
        tag: 'HIGH RISK',
        accent: 'amber',
      },
    ],
  },
  {
    id: 'ch2_investing',
    number: 2,
    title: 'Start Investing & Compounding',
    ageStart: 25,
    ageEnd: 28,
    badge: 'CHAPTER 2 · COMPOUNDING',
    lessonTitle: 'Time in the market beats timing the market',
    lessonBody:
      'Equity Mutual Funds average ~12%/yr over decades (with occasional crashes), while Fixed Deposits give steady ~7% returns. Starting in your 20s multiplies wealth.',
    choices: [
      {
        id: 'growth_equity',
        icon: '🚀',
        title: 'Growth Focus (60% Surplus → Equity MF)',
        subtitle: 'Maximize long-term retirement & car corpus',
        tag: 'HIGH GROWTH',
        accent: 'emerald',
      },
      {
        id: 'balanced_mix',
        icon: '📊',
        title: 'Balanced Mix (50% Surplus → Equity + FD)',
        subtitle: 'Smooth ride across market ups and downs',
        tag: 'BALANCED',
        accent: 'blue',
      },
      {
        id: 'safe_fd',
        icon: '🏦',
        title: 'Play It Safe (40% Surplus → Fixed Deposit)',
        subtitle: 'Guaranteed ~7% returns, zero market crash stress',
        tag: 'CONSERVATIVE',
        accent: 'amber',
      },
    ],
  },
  {
    id: 'ch3_protection',
    number: 3,
    title: 'Protection & Life Milestones',
    ageStart: 28,
    ageEnd: 31,
    badge: 'CHAPTER 3 · RISK SHIELD',
    lessonTitle: 'One hospital bill can wipe out 3 years of savings',
    lessonBody:
      'Health Insurance covers 80%+ of sudden medical shocks for a small monthly premium, protecting your compounding investments from forced liquidation.',
    choices: [
      {
        id: 'full_shield',
        icon: '🏥',
        title: 'Full Shield (Health + Term Insurance)',
        subtitle: 'Covers 80%+ of medical shocks & protects family',
        tag: 'RECOMMENDED',
        accent: 'emerald',
      },
      {
        id: 'health_only',
        icon: '🩺',
        title: 'Health Insurance Only',
        subtitle: 'Medical protection at lower monthly cost',
        tag: 'MODERATE',
        accent: 'blue',
      },
      {
        id: 'no_insurance',
        icon: '🎲',
        title: 'Skip Insurance',
        subtitle: 'Save the monthly premium, self-insure with cash',
        tag: 'RISKY',
        accent: 'amber',
      },
    ],
  },
  {
    id: 'ch4_career',
    number: 4,
    title: 'Career Acceleration',
    ageStart: 31,
    ageEnd: 36,
    badge: 'CHAPTER 4 · INCOME ENGINE',
    lessonTitle: 'Your salary is your biggest wealth engine',
    lessonBody:
      'Staying at one company 3+ years triggers salary stagnation. Upskilling and switching jobs can boost your take-home pay by 25–40%.',
    choices: [
      {
        id: 'upskill_switch',
        icon: '🎓',
        title: 'Upskill & Switch Jobs',
        subtitle: 'Invest ₹45K in certification + jump for +35% hike',
        tag: 'MAX INCOME',
        accent: 'emerald',
      },
      {
        id: 'job_hop',
        icon: '💼',
        title: 'Switch Jobs Now',
        subtitle: 'Beat stagnation with a +22% market jump',
        tag: 'SOLID MOVE',
        accent: 'blue',
      },
      {
        id: 'stay_put',
        icon: '🪑',
        title: 'Stay & Coast',
        subtitle: 'Avoid job-hunt stress, rely on annual appraisals',
        tag: 'STAGNATION RISK',
        accent: 'amber',
      },
    ],
  },
  {
    id: 'ch5_realestate',
    number: 5,
    title: 'Real Estate & Housing',
    ageStart: 36,
    ageEnd: 42,
    badge: 'CHAPTER 5 · REAL ESTATE',
    lessonTitle: 'Good debt builds assets; heavy EMI locks cashflow',
    lessonBody:
      'Buying a home stops rent inflation and builds equity, or you can rent it out for passive income. Or keep renting and compound in equity!',
    choices: [
      {
        id: 'buy_self',
        icon: '🏠',
        title: 'Buy Home (Self-Occupy)',
        subtitle: 'Stop paying rent, lock in a 20-yr mortgage EMI',
        tag: 'OWNERSHIP',
        accent: 'emerald',
      },
      {
        id: 'buy_rent_out',
        icon: '🔑',
        title: 'Buy & Rent to Tenants',
        subtitle: 'Collect monthly rental yield to offset EMI',
        tag: 'CASHFLOW',
        accent: 'blue',
      },
      {
        id: 'keep_renting',
        icon: '📈',
        title: 'Keep Renting & Invest Surplus',
        subtitle: 'Stay liquid and funnel surplus into Equity SIPs',
        tag: 'FLEXIBLE',
        accent: 'amber',
      },
    ],
  },
  {
    id: 'ch6_ventures',
    number: 6,
    title: 'Ventures & Passive Income',
    ageStart: 42,
    ageEnd: 50,
    badge: 'CHAPTER 6 · CASHFLOW ASSETS',
    lessonTitle: 'Make money work for you',
    lessonBody:
      'Building a side venture (like Micro-SaaS or E-Commerce) creates monthly cashflow independent of your day job, accelerating financial freedom.',
    choices: [
      {
        id: 'launch_saas',
        icon: '💻',
        title: 'Launch a Side Venture',
        subtitle: 'Seed a Micro-SaaS / E-Com asset for monthly dividends',
        tag: 'PASSIVE INCOME',
        accent: 'emerald',
      },
      {
        id: 'max_sip',
        icon: '💎',
        title: 'Double Down on Retirement SIPs',
        subtitle: 'Channel 70% of surplus into compounding funds',
        tag: 'STEADY WEALTH',
        accent: 'blue',
      },
    ],
  },
  {
    id: 'ch7_endgame',
    number: 7,
    title: 'The Endgame & Debt-Free Finish',
    ageStart: 50,
    ageEnd: 60,
    badge: 'CHAPTER 7 · RETIREMENT',
    lessonTitle: 'Protect your corpus & cross the finish line',
    lessonBody:
      'In your final decade before 60, clearing remaining debt and locking gains protects you from late-career market crashes.',
    choices: [
      {
        id: 'debt_free_safe',
        icon: '🏁',
        title: 'Clear Debt & De-Risk Portfolio',
        subtitle: 'Prepay loans from cash & shift new SIPs to FD',
        tag: 'RECOMMENDED',
        accent: 'emerald',
      },
      {
        id: 'stay_aggressive',
        icon: '🔥',
        title: 'Stay 100% Growth to Age 60',
        subtitle: 'Maximize final decade equity compounding',
        tag: 'AGGRESSIVE',
        accent: 'amber',
      },
    ],
  },
];

function applyChapterChoice(state, chapter, choiceId) {
  let character = { ...state.character };
  let goals = state.goals.map((g) => ({ ...g }));
  let insurance = { ...state.insurance };
  const decisionJournal = [...(state.simulation?.decisionJournal || [])];
  const surplus = Math.max(0, character.monthlySurplus || 0);
  const currentMonth = state.simulation?.currentMonthIndex || 0;
  const currentAge = state.simulation?.currentAge || character.age;

  const setGoalSIP = (goalId, amount, instrumentId = null, mode = 'fixed') => {
    goals = goals.map((g) => {
      if (g.id !== goalId) return g;
      const sip = Math.max(0, Math.round(amount / 500) * 500);
      return {
        ...g,
        instrumentId: instrumentId || g.instrumentId,
        baseMonthlySIP: sip,
        effectiveMonthlySIP: sip,
        allocationMode: mode,
        allocationPercent: surplus > 0 ? Math.round((sip / surplus) * 100) : 0,
      };
    });
  };

  if (chapter.id === 'ch1_buffer') {
    if (choiceId === 'build_buffer') {
      setGoalSIP('goal_emergency', surplus * 0.5, 'savings');
      setGoalSIP('goal_retirement', surplus * 0.15, 'mutual_funds');
    } else if (choiceId === 'balanced_start') {
      setGoalSIP('goal_emergency', surplus * 0.25, 'savings');
      setGoalSIP('goal_retirement', surplus * 0.25, 'mutual_funds');
    } else {
      setGoalSIP('goal_emergency', 0, 'savings');
      setGoalSIP('goal_retirement', 0, 'mutual_funds');
    }
  } else if (chapter.id === 'ch2_investing') {
    if (choiceId === 'growth_equity') {
      setGoalSIP('goal_retirement', surplus * 0.45, 'mutual_funds');
      setGoalSIP('goal_car', surplus * 0.15, 'mutual_funds');
    } else if (choiceId === 'balanced_mix') {
      setGoalSIP('goal_retirement', surplus * 0.35, 'mutual_funds');
      setGoalSIP('goal_car', surplus * 0.15, 'fd');
    } else {
      setGoalSIP('goal_retirement', surplus * 0.3, 'fd');
      setGoalSIP('goal_car', surplus * 0.1, 'fd');
    }
  } else if (chapter.id === 'ch3_protection') {
    let addedPremium = 0;
    if (choiceId === 'full_shield' || choiceId === 'health_only') {
      if (!insurance.health?.isPurchased) {
        insurance.health = { ...insurance.health, isPurchased: true };
        addedPremium += insurance.health.monthlyPremium || 800;
      }
    }
    if (choiceId === 'full_shield') {
      if (!insurance.termLife?.isPurchased) {
        insurance.termLife = { ...insurance.termLife, isPurchased: true };
        addedPremium += insurance.termLife.monthlyPremium || 700;
      }
    }
    if (addedPremium > 0) {
      character.totalMonthlyOutflow = (character.totalMonthlyOutflow || 0) + addedPremium;
      character.monthlySurplus = Math.max(0, (character.monthlyTakeHome || 0) - character.totalMonthlyOutflow);
    }
  } else if (chapter.id === 'ch4_career') {
    if (choiceId === 'upskill_switch' || choiceId === 'job_hop') {
      const hike = choiceId === 'upskill_switch' ? 0.35 : 0.22;
      if (choiceId === 'upskill_switch') {
        const course = UPSKILLING_COURSES[0];
        const fee = Math.min(character.liquidCash || 0, course?.upfrontCost || 45000);
        character.liquidCash = Math.max(0, (character.liquidCash || 0) - fee);
        character.skillLevel = (character.skillLevel || 1.2) + 0.35;
        character.monthsSinceLastCourseCompletion = 0;
      }
      const newGross = Math.round(((character.grossMonthlySalary || 50000) * (1 + hike)) / 500) * 500;
      const newTakeHome = calculateTakeHomeFromGross(newGross);
      const deltaSurplus = Math.max(0, newTakeHome - (character.monthlyTakeHome || 0));
      character.grossMonthlySalary = newGross;
      character.monthlyTakeHome = newTakeHome;
      character.monthlySurplus = Math.max(0, newTakeHome - (character.totalMonthlyOutflow || 0));
      character.tenureYearsAtCurrentCompany = 0;
      character.jobTitle = `Senior ${character.jobTitle || 'Specialist'}`.replace('Senior Senior ', 'Lead ');
      goals = applyProportionalRaiseToGoals(goals, deltaSurplus, character.monthlySurplus);
    }
  } else if (chapter.id === 'ch5_realestate') {
    if ((choiceId === 'buy_self' || choiceId === 'buy_rent_out') && !character.assetMaintenanceState?.hasHome) {
      const tierData = getPropertyTierData(character.cityTier || 'tier1');
      const downPayment = Math.min(
        tierData.targetDownPayment,
        Math.max(200000, Math.round((character.liquidCash || 0) * 0.6))
      );
      if ((character.liquidCash || 0) >= downPayment) {
        character.liquidCash -= downPayment;
        const mortgage = calculateMortgageDetails({
          propertyCost: tierData.propertyCost,
          downPayment,
          tenureMonths: 240,
        });
        const mortgageLoan = {
          id: `loan_home_${currentMonth}`,
          name: 'Home Mortgage',
          principalRemaining: mortgage.loanAmount,
          emi: mortgage.emi,
          interestRate: 0.085,
          remainingMonths: 240,
        };
        const rentOut = choiceId === 'buy_rent_out';
        const res = applyHomeOwnership(character, goals, insurance, mortgageLoan, {
          occupancyMode: rentOut ? 'rent_out' : 'self_occupy',
          rentalYield: rentOut ? Math.round(tierData.propertyCost * 0.0028) : 0,
          propertyValue: tierData.propertyCost,
        });
        character = res.character;
        goals = res.goals;
      }
    } else if (choiceId === 'keep_renting') {
      setGoalSIP('goal_retirement', surplus * 0.55, 'mutual_funds');
    }
  } else if (chapter.id === 'ch6_ventures') {
    if (choiceId === 'launch_saas') {
      const template = VENTURE_CATALOG[0];
      const seedCost = Math.min(character.liquidCash || 0, template?.totalCost || 250000);
      if (seedCost >= 50000) {
        character.liquidCash -= seedCost;
        const venture = {
          ...createVentureGoal(template, currentAge),
          currentAmount: template.totalCost,
          isLaunched: true,
          status: 'launched',
          launchMonthIndex: currentMonth,
        };
        goals.push(venture);
      }
    } else {
      setGoalSIP('goal_retirement', surplus * 0.7, 'mutual_funds');
    }
  } else if (chapter.id === 'ch7_endgame') {
    if (choiceId === 'debt_free_safe') {
      // Prepay smallest/remaining loans if cash allows
      const remainingLoans = [];
      for (const loan of character.loans || []) {
        if (character.liquidCash >= loan.principalRemaining) {
          character.liquidCash -= loan.principalRemaining;
        } else {
          remainingLoans.push(loan);
        }
      }
      character.loans = remainingLoans;
      goals = goals.map((g) => (g.id === 'goal_retirement' ? { ...g, instrumentId: 'fd' } : g));
    } else {
      goals = goals.map((g) => (g.id === 'goal_retirement' ? { ...g, instrumentId: 'mutual_funds' } : g));
    }
  }

  const chosenObj = chapter.choices.find((c) => c.id === choiceId);
  decisionJournal.push({
    id: `chapter_${chapter.id}`,
    month: currentMonth,
    age: currentAge,
    type: 'chapter',
    title: `${chapter.title}: ${chosenObj?.title || choiceId}`,
    outcome: chosenObj?.subtitle || '',
    impact: 0,
  });

  return {
    ...state,
    character,
    goals,
    insurance,
    simulation: {
      ...state.simulation,
      isPaused: false,
      autoVacation: true,
      activeModal: null,
      modalQueue: [],
      decisionJournal,
    },
    surplusAllocation: {
      ...state.surplusAllocation,
      autoSplitOnRaise: true,
      raiseRoutingStrategy: 'proportional_split',
    },
  };
}

/**
 * Applies a player's chapter choice and simulates all months until chapter.ageEnd.
 * Auto-resolves modal pauses cleanly while collecting key life events for the Chapter Recap.
 */
export function runChapterSimulation(state, chapterIndex, choiceId) {
  const chapter = CHAPTERS[chapterIndex];
  if (!chapter) return { nextState: state, recap: null };

  const startNetWorth = calculateNetWorth(state.character, state.goals, state.character?.liquidCash || 0);
  const startTakeHome = state.character?.monthlyTakeHome || 0;
  const startMonth = state.simulation?.currentMonthIndex || 0;

  let simState = applyChapterChoice(state, chapter, choiceId);
  const targetAge = Math.min(chapter.ageEnd, simState.character?.retirementAge || 60);
  const events = [];
  let safetyCounter = 0;

  while ((simState.simulation?.currentAge || 0) < targetAge && safetyCounter < 160) {
    safetyCounter++;
    simState = tickMonthlySimulation({
      ...simState,
      simulation: {
        ...simState.simulation,
        isPaused: false,
        autoVacation: true,
      },
    });

    // Collect & auto-resolve any modal triggered during this month
    const pendingModals = [];
    if (simState.simulation?.activeModal) pendingModals.push(simState.simulation.activeModal);
    if (simState.simulation?.modalQueue?.length) pendingModals.push(...simState.simulation.modalQueue);

    if (pendingModals.length > 0) {
      let goals = [...simState.goals];
      let character = { ...simState.character };

      for (const modal of pendingModals) {
        if (modal.type === 'shock') {
          events.push({
            icon: '⚡',
            title: modal.title || 'Unexpected Shock',
            detail: modal.netCashOutflow
              ? `Net impact: -₹${Math.round(modal.netCashOutflow).toLocaleString('en-IN')}`
              : 'Weathering an unexpected life expense',
            tone: 'rose',
          });
        } else if (modal.type === 'market_crash') {
          events.push({
            icon: '📉',
            title: 'Macro Market Crash',
            detail: `Markets dropped ~${modal.depthPercent || 20}%. Stayed invested for recovery!`,
            tone: 'amber',
          });
        } else if (modal.type === 'raise') {
          const delta = modal.deltaSurplus || 0;
          if (delta > 0) {
            goals = applyProportionalRaiseToGoals(goals, delta, character.monthlySurplus || 0);
          }
          events.push({
            icon: modal.isStagnated ? '🧊' : '📈',
            title: modal.headline || 'Career Appraisal',
            detail: `Take-home ${delta >= 0 ? '+' : ''}₹${Math.round(delta).toLocaleString('en-IN')}/mo`,
            tone: modal.isStagnated ? 'amber' : 'emerald',
          });
        } else if (modal.type === 'wedding') {
          const spouse = generateSpouseProfile(character.seed, character.gender || 'male');
          const res = applyMarriageEconomics(character, spouse, goals, simState.insurance);
          character = res.character;
          goals = res.goals;
          events.push({
            icon: '💍',
            title: 'Married!',
            detail: `Partner: ${spouse.name} (${spouse.occupation})`,
            tone: 'emerald',
          });
        } else if (modal.type === 'milestone' && modal.goal?.id === 'goal_car') {
          const carGoal = goals.find((g) => g.id === 'goal_car');
          if (carGoal && (carGoal.currentAmount || 0) >= (carGoal.targetAmount || 800000) * 0.7) {
            const res = applyCarOwnership(character, goals, simState.insurance);
            character = res.character;
            goals = res.goals;
            events.push({
              icon: '🚗',
              title: 'Bought First Car',
              detail: 'Funded from your Car Goal corpus',
              tone: 'blue',
            });
          }
        } else if (modal.type === 'course_completed') {
          events.push({
            icon: '🎓',
            title: 'Course Completed',
            detail: modal.course?.title || 'Skill upgraded for higher appraisals',
            tone: 'emerald',
          });
        } else if (modal.type === 'launch_venture') {
          events.push({
            icon: '🚀',
            title: 'Venture Launched',
            detail: modal.goal?.name || 'Generating monthly passive cashflow',
            tone: 'emerald',
          });
        }
      }

      simState = {
        ...simState,
        character,
        goals,
        simulation: {
          ...simState.simulation,
          activeModal: null,
          modalQueue: [],
          isPaused: false,
        },
      };
    }
  }

  // Ensure simulation stays paused between chapters
  simState = {
    ...simState,
    simulation: {
      ...simState.simulation,
      isPaused: true,
      activeModal: null,
      modalQueue: [],
    },
  };

  const endNetWorth = calculateNetWorth(simState.character, simState.goals, simState.character?.liquidCash || 0);
  const endTakeHome = simState.character?.monthlyTakeHome || 0;
  const passiveIncome = (simState.goals || [])
    .filter((g) => g.category === 'venture' && g.isLaunched)
    .reduce((sum, g) => sum + (g.lastMonthNetCashFlow || 0), 0);

  // Keep up to 4 most impactful unique events
  const uniqueEvents = [];
  const seenTitles = new Set();
  for (const ev of events) {
    if (!seenTitles.has(ev.title)) {
      seenTitles.add(ev.title);
      uniqueEvents.push(ev);
    }
    if (uniqueEvents.length >= 4) break;
  }

  return {
    nextState: simState,
    recap: {
      chapter,
      choiceId,
      startNetWorth,
      endNetWorth,
      netWorthDelta: endNetWorth - startNetWorth,
      startTakeHome,
      endTakeHome,
      passiveIncome,
      monthsSimulated: (simState.simulation?.currentMonthIndex || 0) - startMonth,
      endAge: simState.simulation?.currentAge || targetAge,
      events: uniqueEvents,
    },
  };
}
