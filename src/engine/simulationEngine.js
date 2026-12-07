// Pure deterministic simulation loop engine
import {
  INSTRUMENTS,
  calculateEffectiveSIPs,
  getMonthlyInstrumentReturnRate,
  getEquityCrashProfile,
  calculateLiquidationPenalty,
  isMarketInCorrection,
  processLiquidationFromGoal,
} from './compoundingEngine.js';
import { createPRNG } from './prng.js';
import { calculateVentureMonthlyCashFlow } from './ventureEngine.js';
import { generateSpouseProfile, getInitialAssetMaintenanceState } from './lifeEventsEngine.js';
import { UPSKILLING_COURSES, calculateAnnualAppraisal } from './careerEngine.js';

/**
 * Proportionally distributes a salary hike surplus delta across active, non-zero SIP goals.
 * Goals with ₹0 SIP or completed/launched/locked goals remain untouched.
 */
export function applyProportionalRaiseToGoals(goals, deltaSurplus, currentSurplus) {
  let updatedGoals = goals.map((g) => ({ ...g }));

  const eligibleGoals = updatedGoals.filter((g) => {
    const isCompleted =
      g.status === 'completed' ||
      (g.id !== 'goal_retirement' && (g.currentAmount || 0) >= (g.targetAmount || 1)) ||
      g.isLaunched ||
      g.isLocked;
    if (isCompleted) return false;
    return (g.baseMonthlySIP || 0) > 0 || (g.allocationPercent || 0) > 0;
  });

  const totalDecidedSIP = eligibleGoals.reduce((sum, g) => sum + (g.baseMonthlySIP || 0), 0);
  const totalDecidedPercent = eligibleGoals.reduce((sum, g) => sum + (g.allocationPercent || 0), 0);

  if (eligibleGoals.length === 0 || (totalDecidedSIP <= 0 && totalDecidedPercent <= 0) || deltaSurplus <= 0) {
    return updatedGoals.map((g) => ({
      ...g,
      allocationPercent: currentSurplus > 0 ? Math.round(((g.baseMonthlySIP || 0) / currentSurplus) * 100) : (g.allocationPercent || 0),
    }));
  }

  let allocatedDelta = 0;
  const lastEligibleId = eligibleGoals[eligibleGoals.length - 1]?.id;

  return updatedGoals.map((g) => {
    const isEligible = eligibleGoals.some((eg) => eg.id === g.id);
    if (!isEligible) {
      const actualPercent = currentSurplus > 0
        ? Math.round(((g.baseMonthlySIP || 0) / currentSurplus) * 100)
        : (g.allocationPercent || 0);
      return {
        ...g,
        allocationPercent: actualPercent,
      };
    }

    const isLastEligible = g.id === lastEligibleId;
    const share = totalDecidedSIP > 0
      ? (g.baseMonthlySIP || 0) / totalDecidedSIP
      : (g.allocationPercent || 0) / totalDecidedPercent;

    let hikeDelta = 0;
    if (isLastEligible) {
      hikeDelta = Math.max(0, deltaSurplus - allocatedDelta);
    } else {
      hikeDelta = Math.round(share * deltaSurplus);
      allocatedDelta += hikeDelta;
    }

    const newSIP = (g.baseMonthlySIP || 0) + hikeDelta;
    const actualPercent = currentSurplus > 0
      ? Math.round((newSIP / currentSurplus) * 100)
      : (g.allocationPercent || 0);

    return {
      ...g,
      baseMonthlySIP: newSIP,
      allocationPercent: actualPercent,
    };
  });
}

// ─── Phase 1: Shock resolution helper ───────────────────────────────────────

/**
 * Rolls a deterministic shock event for the current month.
 * Returns a shock payload or null if no shock triggered.
 *
 * Rules:
 *  - No shocks in Year 1 (monthIndex <= 12)
 *  - 18-month minimum cooldown via character.lastShockMonthIndex
 *  - ~3% per-month probability (~35%/year)
 *
 * @param {string} seed - Character seed for PRNG
 * @param {number} monthIndex - Current simulation month
 * @param {Object} character - Full character state
 * @param {Object} insurance - Insurance state
 * @returns {Object|null} Shock payload or null
 */
function rollShockEvent(seed, monthIndex, character, insurance) {
  // No shocks in Year 1
  if (monthIndex <= 12) return null;

  // Enforce 18-month cooldown
  const lastShock = character.lastShockMonthIndex ?? -18;
  if (monthIndex - lastShock < 18) return null;

  // Deterministic PRNG keyed to this specific month tick
  // Use a combined seed so each month is unique
  const rng = createPRNG(`${seed}_shock_${monthIndex}`);

  // ~3% per-month probability
  const triggerRoll = rng();
  if (triggerRoll >= 0.03) return null;

  // Pick shock type
  const typeRoll = rng();
  let shockType;
  const currentAge = character.age + Math.floor(monthIndex / 12);
  const isRenting = !character.assetMaintenanceState?.hasOwnedHome;

  if (currentAge >= 28 && currentAge <= 36 && isRenting) {
    if (typeRoll < 0.25) {
      shockType = 'shock_medical';
    } else if (typeRoll < 0.50) {
      shockType = 'shock_job_loss';
    } else if (typeRoll < 0.75) {
      shockType = 'shock_home_repair';
    } else {
      shockType = 'shock_landlord_eviction';
    }
  } else {
    if (typeRoll < 0.40) {
      shockType = 'shock_medical';
    } else if (typeRoll < 0.70) {
      shockType = 'shock_job_loss';
    } else {
      shockType = 'shock_home_repair';
    }
  }

  const hasHealth = insurance.health?.isPurchased;
  const healthDeductible = insurance.health?.deductible || 5000;

  if (shockType === 'shock_medical') {
    // Gross bill: ₹1,80,000 to ₹3,50,000
    const grossBill = Math.round((180000 + rng() * 170000) / 1000) * 1000;
    const insuranceCoveredAmount = hasHealth ? Math.max(0, grossBill - healthDeductible) : 0;
    const netOutflow = grossBill - insuranceCoveredAmount;

    return {
      type: 'shock_event',
      shockId: 'shock_medical',
      title: 'Medical Emergency!',
      description: 'A sudden hospitalization requires immediate medical attention.',
      grossAmount: grossBill,
      insuranceCoveredAmount,
      netOutflow,
      usedInsurance: hasHealth,
    };
  }

  if (shockType === 'shock_job_loss') {
    // Job loss: 2 to 4 months at ₹0 salary
    const durationMonths = 2 + Math.floor(rng() * 3); // 2, 3, or 4
    const severancePaid = character.monthlyTakeHome; // 1 month severance

    return {
      type: 'shock_event',
      shockId: 'shock_job_loss',
      title: 'Company Layoff!',
      description: 'You have been laid off due to company restructuring. Monthly salary drops to ₹0 until a new job is found.',
      grossAmount: character.monthlyTakeHome * durationMonths,
      insuranceCoveredAmount: 0,
      netOutflow: 0, // Applied as income loss each month; severance credited upfront
      usedInsurance: false,
      unemploymentDuration: durationMonths,
      severancePaid,
    };
  }

  if (shockType === 'shock_landlord_eviction') {
    return {
      type: 'shock_event',
      shockId: 'shock_landlord_eviction',
      title: 'Landlord Eviction & Rent Spike!',
      description: 'Your landlord is selling the flat! You must vacate within 30 days or relocate to a new rental at higher market rates.',
      grossAmount: 60000,
      relocationCost: 60000,
      rentHikeMonthly: 3000,
      netOutflow: 60000,
      usedInsurance: false,
    };
  }

  // shock_home_repair: ₹35,000 to ₹75,000
  const repairCost = Math.round((35000 + rng() * 40000) / 500) * 500;
  return {
    type: 'shock_event',
    shockId: 'shock_home_repair',
    title: 'Home / Vehicle Breakdown!',
    description: 'A critical home repair or vehicle breakdown requires an immediate lump-sum payment.',
    grossAmount: repairCost,
    insuranceCoveredAmount: 0,
    netOutflow: repairCost,
    usedInsurance: false,
  };
}

/**
 * Applies a shock's financial impact to liquidCash and emergency fund.
 * Returns { liquidCash, updatedGoals, drawnFromCash, drawnFromEmergency, unfundedDeficit, penaltiesPaidFD, marketLossesRealized }.
 */
function applyShockCost(netOutflow, liquidCash, updatedGoals, monthIndex = 0, seed = 'default') {
  let drawnFromCash = 0;
  let drawnFromEmergency = 0;
  let unfundedDeficit = 0;
  let penaltiesPaidFD = 0;
  let marketLossesRealized = 0;
  let lc = liquidCash;
  let goals = updatedGoals.map(g => ({ ...g }));

  if (netOutflow <= 0) {
    return {
      liquidCash: lc,
      updatedGoals: goals,
      drawnFromCash,
      drawnFromEmergency,
      unfundedDeficit,
      penaltiesPaidFD,
      marketLossesRealized,
    };
  }

  // First draw from liquid cash
  if (lc >= netOutflow) {
    drawnFromCash = netOutflow;
    lc -= netOutflow;
  } else {
    drawnFromCash = lc;
    const remaining = netOutflow - lc;
    lc = 0;

    // Draw remainder from emergency fund
    const emgIdx = goals.findIndex(g => g.id === 'goal_emergency');
    if (emgIdx >= 0) {
      const emgGoal = goals[emgIdx];
      const emgBalance = emgGoal.currentAmount || 0;
      if (emgBalance >= remaining) {
        drawnFromEmergency = remaining;
      } else {
        drawnFromEmergency = emgBalance;
        unfundedDeficit = remaining - emgBalance;
      }

      const res = processLiquidationFromGoal(emgGoal, drawnFromEmergency, monthIndex, seed);
      goals[emgIdx] = {
        ...res.updatedGoal,
        status: 'refill_needed',
      };
      penaltiesPaidFD += res.penalty;
      marketLossesRealized += res.realizedLoss;
      if (res.unfundedPenalty > 0) {
        lc = Math.max(0, lc - res.unfundedPenalty);
      }
    } else {
      unfundedDeficit = remaining;
    }
  }

  return {
    liquidCash: lc,
    updatedGoals: goals,
    drawnFromCash,
    drawnFromEmergency,
    unfundedDeficit,
    penaltiesPaidFD,
    marketLossesRealized,
  };
}

/**
 * Calculates current net worth from character assets, goal investments, and debt.
 */
export function calculateNetWorth(character, goals, liquidCash, hasHomeAsset = false) {
  const totalInvestments = goals.reduce((sum, g) => sum + (g.currentAmount || 0), 0);
  const totalDebt = (character.loans || []).reduce(
    (sum, l) => sum + (l.principalRemaining || 0),
    0
  );
  const hasHome = hasHomeAsset || !!character?.assetMaintenanceState?.hasOwnedHome;
  const homeValue = hasHome ? (character.homePropertyAssetValue || 0) : 0;
  return Math.round(liquidCash + totalInvestments + homeValue - totalDebt);
}

/**
 * Advances simulation by 1 month according to specs/mechanics/05-simulation-loop-and-calendar.md.
 * 
 * @param {Object} state - Full game state snapshot
 * @returns {Object} Updated game state snapshot
 */
export function tickMonthlySimulation(state) {
  const { character, goals, insurance, simulation } = state;

  if (simulation.isPaused) {
    return state;
  }

  const nextMonthIndex = simulation.currentMonthIndex + 1;
  const currentAge = character.age + Math.floor(nextMonthIndex / 12);
  const initialExp = character.initialExperienceYears ?? Math.max(0, character.age - 22);
  const yearsOfExperience = initialExp + Math.floor(nextMonthIndex / 12);
  const monthOfYear = (nextMonthIndex % 12) === 0 ? 12 : (nextMonthIndex % 12);
  const isAnnualAnniversary = nextMonthIndex > 0 && nextMonthIndex % 12 === 0;
  const isRetirementReached = currentAge >= (character.retirementAge || 60);

  let updatedGoals = goals.map((g) => ({ ...g }));
  let activeModal = simulation.activeModal;
  let isPaused = simulation.isPaused;
  let modalQueue = [...(simulation.modalQueue || [])];
  let decisionJournal = [...(simulation.decisionJournal || [])];
  let liquidCash = character.liquidCash;
  let penaltiesPaidFD = character.penaltiesPaidFD || 0;
  let marketLossesRealized = character.marketLossesRealized || 0;

  // Phase 3 & 9: Active Course & Career Ladder tracking
  let activeCourse = character.activeCourse ? { ...character.activeCourse } : null;
  let skillLevel = character.skillLevel ?? 1.2;
  let completedCourses = [...(character.completedCourses || [])];
  let tenureYearsAtCurrentCompany = character.tenureYearsAtCurrentCompany || 0;
  let monthsSinceLastCourseCompletion = character.monthsSinceLastCourseCompletion ?? 999;
  let jobTitle = character.jobTitle;
  let jobTier = character.jobTier || 1;
  const courseFee = activeCourse ? activeCourse.monthlyFee : 0;

  // ─── 1. Unemployment State Tracking (No Automatic Rehire) ────────────────
  let employmentStatus = character.employmentStatus || 'employed';
  let unemploymentDurationMonths = character.unemploymentDurationMonths || 0;
  let preLayoffTakeHome = character.preLayoffTakeHome ?? null;
  let lastShockMonthIndex = character.lastShockMonthIndex ?? -18;
  let lastJobLossMonthIndex = character.lastJobLossMonthIndex ?? null;

  if (employmentStatus === 'unemployed') {
    unemploymentDurationMonths += 1;
    // Player remains unhired until they actively accept a job from the Job Board!
  }

  // ─── 2. Annual Boundary: Inflation, Appraisal Hike, Vacation ─────────────
  let fixedExpenses = character.totalFixedExpenses;
  let grossSalary = character.grossMonthlySalary;
  let baseTakeHome = employmentStatus === 'unemployed' ? (preLayoffTakeHome ?? character.monthlyTakeHome) : character.monthlyTakeHome;

  if (isAnnualAnniversary) {
    // A. Annual Inflation (+5% to +7%, deterministic, rounded to nearest 500)
    const inflationRng = createPRNG(`${character.seed}_inflation_${nextMonthIndex}`);
    const inflationRate = 0.05 + inflationRng() * 0.02; // 5–7%
    fixedExpenses = Math.round((character.totalFixedExpenses * (1 + inflationRate)) / 500) * 500;
    if (character.expenses) {
      const expFactor = 1 + inflationRate;
      character.expenses = {
        rent: Math.round((character.expenses.rent * expFactor) / 100) * 100,
        utilities: Math.round((character.expenses.utilities * expFactor) / 100) * 100,
        groceries: Math.round((character.expenses.groceries * expFactor) / 100) * 100,
        lifestyle: Math.round((character.expenses.lifestyle * expFactor) / 100) * 100,
        dependantSupport: character.expenses.dependantSupport > 0
          ? Math.round((character.expenses.dependantSupport * expFactor) / 100) * 100
          : 0,
      };
    }

    // C. Annual Vacation Cycle
    const vacIndex = updatedGoals.findIndex((g) => g.id === 'goal_vacation');
    if (vacIndex >= 0) {
      const vac = updatedGoals[vacIndex];
      const isSuccess = (vac.currentAmount || 0) >= (vac.targetAmount || 1);
      const shortfall = isSuccess ? 0 : Math.max(0, vac.targetAmount - (vac.currentAmount || 0));

      if (simulation.autoVacation) {
        // Automated mode: reset vacation corpus without pausing
        updatedGoals[vacIndex].currentAmount = 0;
      } else {
        isPaused = true;
        const vacationModal = {
          type: 'vacation',
          data: {
            wasSuccessful: isSuccess,
            savedAmount: vac.currentAmount || 0,
            targetAmount: vac.targetAmount,
            shortfall,
            currentYear: Math.floor(nextMonthIndex / 12),
            selectedTierOption: vac.selectedTierOption || 'domestic',
          },
        };
        if (!activeModal) {
          activeModal = vacationModal;
        } else {
          modalQueue.push(vacationModal);
        }
      }
    }
  }

  // ─── 3. Outflows & Dynamic Emergency Fund Recalculation ───────────────────
  const healthPremium = insurance.health?.isPurchased ? insurance.health.monthlyPremium : 0;
  const termPremium = insurance.termLife?.isPurchased ? insurance.termLife.monthlyPremium : 0;
  const totalInsurance = healthPremium + termPremium;
  const totalLoanEMIs = (character.loans || []).reduce((sum, l) => sum + (l.emi || 0), 0);
  const totalMonthlyOutflow = fixedExpenses + totalInsurance + totalLoanEMIs + courseFee;

  // Dynamic Emergency Fund Target = 6 × core living outflows (excluding temporary course fees)
  const dynamicEmergencyTarget = Math.round(6 * (fixedExpenses + totalInsurance + totalLoanEMIs));
  updatedGoals = updatedGoals.map((g) => {
    if (g.id !== 'goal_emergency') return g;
    const current = g.currentAmount || 0;
    const newStatus = current >= dynamicEmergencyTarget ? 'buffer_full' : (current > 0 ? 'refill_needed' : 'in_progress');
    return {
      ...g,
      targetAmount: dynamicEmergencyTarget,
      status: newStatus,
    };
  });

  // ─── 4. Difficulty Shock Event Roll (PRNG) ────────────────────────────────
  if (employmentStatus === 'employed' && !isRetirementReached) {
    const shockPayload = rollShockEvent(character.seed, nextMonthIndex, {
      ...character,
      lastShockMonthIndex,
    }, insurance);

    if (shockPayload) {
      lastShockMonthIndex = nextMonthIndex;
      let modalData = { ...shockPayload };

      if (shockPayload.shockId === 'shock_job_loss') {
        liquidCash += shockPayload.severancePaid || 0;
        employmentStatus = 'unemployed';
        unemploymentDurationMonths = 1;
        preLayoffTakeHome = baseTakeHome;
        lastJobLossMonthIndex = nextMonthIndex;

        const emgGoal = updatedGoals.find(g => g.id === 'goal_emergency');
        modalData = {
          ...modalData,
          drawnFromCash: 0,
          drawnFromEmergency: 0,
          unfundedDeficit: 0,
          emergencyFundBefore: emgGoal?.currentAmount || 0,
          emergencyFundTarget: emgGoal?.targetAmount || 0,
        };
      } else {
        const shockResult = applyShockCost(shockPayload.netOutflow, liquidCash, updatedGoals, nextMonthIndex, character.seed);
        liquidCash = shockResult.liquidCash;
        updatedGoals = shockResult.updatedGoals;
        penaltiesPaidFD += (shockResult.penaltiesPaidFD || 0);
        marketLossesRealized += (shockResult.marketLossesRealized || 0);
        modalData = {
          ...modalData,
          drawnFromCash: shockResult.drawnFromCash,
          drawnFromEmergency: shockResult.drawnFromEmergency,
          unfundedDeficit: shockResult.unfundedDeficit,
          penaltiesPaidFD: shockResult.penaltiesPaidFD || 0,
          marketLossesRealized: shockResult.marketLossesRealized || 0,
        };
      }

      isPaused = true;
      if (!activeModal) {
        activeModal = modalData;
      } else {
        modalQueue.push(modalData);
      }

      decisionJournal.push({
        type: 'shock',
        shockId: shockPayload.shockId,
        netLoss: shockPayload.shockId === 'shock_job_loss'
          ? Math.max(0, (shockPayload.grossAmount || 0) - (shockPayload.severancePaid || 0))
          : (shockPayload.netOutflow || 0),
        usedInsurance: !!shockPayload.usedInsurance,
        age: currentAge,
      });
    }
  }

  // ─── 5. Annual Salary Appraisal Check (Evaluated after shock roll) ────────
  // CRITICAL RULE: If currently unemployed or experienced a job loss within the past 12 months, NO HIKE!
  if (isAnnualAnniversary) {
    // Phase 9: Increment tenure years at current firm and months since last completed course
    tenureYearsAtCurrentCompany = (tenureYearsAtCurrentCompany || 0) + 1;
    monthsSinceLastCourseCompletion = (monthsSinceLastCourseCompletion || 0) + 12;

    // Passive on-the-job skill growth with experience
    if (employmentStatus === 'employed') {
      skillLevel = Math.min(5.0, Number((skillLevel + 0.12).toFixed(2)));
    }

    const isUnemployedOrRecentlyLaidOff =
      employmentStatus === 'unemployed' ||
      (lastJobLossMonthIndex !== null && (nextMonthIndex - lastJobLossMonthIndex) < 12);

    if (!isUnemployedOrRecentlyLaidOff) {
      // Check for internal company title promotion (loyalty progression at same company)
      let isInternalPromotion = false;
      if (jobTier === 1 && tenureYearsAtCurrentCompany >= 3 && yearsOfExperience >= 3) {
        jobTier = 2;
        if (jobTitle.startsWith('Junior ')) {
          jobTitle = jobTitle.replace('Junior ', 'Senior ');
        } else if (jobTitle.startsWith('Associate ')) {
          jobTitle = jobTitle.replace('Associate ', 'Senior ');
        } else if (!jobTitle.startsWith('Senior ')) {
          jobTitle = 'Senior ' + jobTitle;
        }
        isInternalPromotion = true;
      } else if (jobTier === 2 && tenureYearsAtCurrentCompany >= 6 && yearsOfExperience >= 6) {
        jobTier = 3;
        if (jobTitle.startsWith('Senior ')) {
          jobTitle = jobTitle.replace('Senior ', 'Lead ');
        } else if (!jobTitle.startsWith('Lead ')) {
          jobTitle = 'Lead ' + jobTitle;
        }
        isInternalPromotion = true;
      }

      const appraisal = calculateAnnualAppraisal(
        {
          ...character,
          tenureYearsAtCurrentCompany,
          monthsSinceLastCourseCompletion,
          jobTier,
          jobTitle,
        },
        nextMonthIndex,
        character.seed
      );
      // Internal promotions guarantee a healthy promotion hike (minimum 12%)
      const hikeRate = isInternalPromotion ? Math.max(appraisal.hikeRate, 0.12) : appraisal.hikeRate;
      grossSalary = Math.round((character.grossMonthlySalary * (1 + hikeRate)) / 500) * 500;
      const annualGrossSalary = grossSalary * 12;
      const monthlyPF = Math.round(grossSalary * 0.05);
      const taxableExcess = Math.max(0, annualGrossSalary - 700000);
      const monthlyTax = Math.round((taxableExcess * 0.15) / 12);
      const taxAndPF = monthlyPF + monthlyTax;
      const newRaisedTakeHome = grossSalary - taxAndPF;
      const deltaSurplus = newRaisedTakeHome - baseTakeHome;
      baseTakeHome = newRaisedTakeHome;

      const autoSplitEnabled = Boolean(state.surplusAllocation?.autoSplitOnRaise);
      const shouldPauseForRaise =
        !autoSplitEnabled ||
        nextMonthIndex === 12 ||
        isInternalPromotion ||
        (appraisal.isStagnated && (tenureYearsAtCurrentCompany === 3 || tenureYearsAtCurrentCompany % 5 === 0));

      if (shouldPauseForRaise) {
        isPaused = true;
        const raiseModal = {
          type: 'raise',
          hikeRate,
          category: isInternalPromotion ? 'boom' : appraisal.category,
          headline: isInternalPromotion ? `Internal Promotion: ${jobTitle}` : appraisal.headline,
          reason: isInternalPromotion ? `Promoted internally to Tier ${jobTier} at ${character.companyName || 'your current company'} with an upgraded title!` : appraisal.reason,
          isStagnated: isInternalPromotion ? false : appraisal.isStagnated,
          oldTakeHome: character.monthlyTakeHome,
          newTakeHome: newRaisedTakeHome,
          deltaSurplus,
        };
        if (!activeModal) {
          activeModal = raiseModal;
        } else {
          modalQueue.push(raiseModal);
        }
      } else {
        const estimatedNewSurplus = Math.max(0, (character.monthlySurplus || 0) + deltaSurplus);
        updatedGoals = applyProportionalRaiseToGoals(updatedGoals, deltaSurplus, estimatedNewSurplus);
        decisionJournal.push({
          id: `auto_raise_${nextMonthIndex}`,
          month: nextMonthIndex,
          age: currentAge,
          type: 'raise',
          title: `Auto-Split Appraisal (+${Math.round(hikeRate * 100)}%)`,
          outcome: `Take-home +₹${deltaSurplus.toLocaleString('en-IN')}/mo split across active SIPs`,
          impact: deltaSurplus,
        });
      }
    }
  }

  // ─── 5. Milestone Checks by Age (Deferred to Step 9b to allow Month's SIP & Compounding to credit first) ──
  // (Moved after Loan Servicing & Compounding per specs/mechanics/05-simulation-loop-and-calendar.md)


  // ─── 6. Cash Inflows, Monthly Surplus & Deficit Resolution ────────────────
  // Process cash flows from active launched ventures
  let totalVentureInflow = 0;
  updatedGoals = updatedGoals.map((g) => {
    if (g.category === 'venture' && g.isLaunched) {
      const { grossRevenue, operationalCost, netCashFlow } = calculateVentureMonthlyCashFlow(
        g,
        character.seed,
        nextMonthIndex
      );
      totalVentureInflow += netCashFlow;
      const lifetimeEarnings = (g.lifetimeEarnings || 0) + netCashFlow;

      return {
        ...g,
        currentMonthlyRevenue: grossRevenue,
        currentMonthlyCost: operationalCost,
        netMonthlyCashFlow: netCashFlow,
        lastMonthNetCashFlow: netCashFlow,
        lifetimeEarnings,
      };
    }
    return g;
  });

  const assetMaintenance = character.assetMaintenanceState || getInitialAssetMaintenanceState();
  const spouseTakeHome = (assetMaintenance.isMarried && assetMaintenance.spouse) ? (assetMaintenance.spouse.monthlyTakeHome || 0) : 0;
  const actualSalaryTakeHome = employmentStatus === 'unemployed' ? 0 : baseTakeHome;
  const totalMonthlyInflow = actualSalaryTakeHome + spouseTakeHome + totalVentureInflow;
  let monthlySurplus = totalMonthlyInflow - totalMonthlyOutflow;

  if (monthlySurplus < 0) {
    const deficit = Math.abs(monthlySurplus);
    if (liquidCash >= deficit) {
      liquidCash -= deficit;
    } else {
      const remainingDeficit = deficit - liquidCash;
      liquidCash = 0;
      // Draw from Emergency Fund
      const emgIndex = updatedGoals.findIndex((g) => g.id === 'goal_emergency');
      if (emgIndex >= 0) {
        const emgGoal = updatedGoals[emgIndex];
        const emgBal = emgGoal.currentAmount || 0;
        const drawn = Math.min(emgBal, remainingDeficit);
        const res = processLiquidationFromGoal(emgGoal, drawn, nextMonthIndex, character.seed);
        updatedGoals[emgIndex] = {
          ...res.updatedGoal,
          status: 'refill_needed',
        };
        penaltiesPaidFD += (res.penalty || 0);
        marketLossesRealized += (res.realizedLoss || 0);
        if (res.unfundedPenalty > 0) {
          liquidCash = Math.max(0, liquidCash - res.unfundedPenalty);
        }
      }
    }
    monthlySurplus = 0;
  }

  // ─── 6b. Percentage-Mode Recalculation & Downward Auto-Contraction ────────
  // Recompute baseMonthlySIP from allocationPercent × monthlySurplus for percentage-mode goals
  const pctGoals = updatedGoals.filter((g) => g.allocationMode === 'percentage');
  const totalPct = pctGoals.reduce((sum, g) => sum + (g.allocationPercent || 0), 0);
  let allocatedPctSIP = 0;

  updatedGoals = updatedGoals.map((g) => {
    if (g.allocationMode === 'percentage') {
      const isLastPct = g.id === pctGoals[pctGoals.length - 1]?.id;
      let computed = 0;
      if (isLastPct && totalPct === 100) {
        computed = Math.max(0, monthlySurplus - allocatedPctSIP);
      } else {
        computed = Math.round(((g.allocationPercent || 0) / 100) * monthlySurplus);
        allocatedPctSIP += computed;
      }
      return {
        ...g,
        baseMonthlySIP: computed,
      };
    }
    return g;
  });

  // If all non-completed goals have ₹0 SIP (e.g. following unemployment contraction) but have allocationPercent, restore them when surplus returns
  const activeUnfundedSIPGoals = updatedGoals.filter(
    (g) =>
      g.id === 'goal_retirement' ||
      (g.status !== 'completed' && !g.isLaunched && !g.isLocked && (g.currentAmount || 0) < (g.targetAmount || 1))
  );
  const totalCurrentActiveSIP = activeUnfundedSIPGoals.reduce((sum, g) => sum + (g.baseMonthlySIP || 0), 0);
  if (totalCurrentActiveSIP === 0 && monthlySurplus > 0 && employmentStatus === 'employed') {
    updatedGoals = updatedGoals.map((g) => {
      const isEligible = activeUnfundedSIPGoals.some((eg) => eg.id === g.id);
      if (isEligible && (g.allocationPercent || 0) > 0) {
        return {
          ...g,
          baseMonthlySIP: Math.round(((g.allocationPercent || 0) / 100) * monthlySurplus),
        };
      }
      return g;
    });
  }

  // Downward auto-contraction: When surplus shrinks, contract percentage-mode SIPs proportionally.
  // Mandatory goals (Emergency Fund) maintain priority; lifestyle goals shrink first via minPriority ordering.
  const totalDemandedSIP = updatedGoals.reduce((sum, g) => sum + (g.baseMonthlySIP || 0), 0);
  if (totalDemandedSIP > monthlySurplus && monthlySurplus >= 0) {
    let excess = totalDemandedSIP - monthlySurplus;

    // Lifestyle/non-mandatory shrink first: priority tiers descending (4 = Lifestyle, 3 = Assets/Education, 2 = Debt/Milestones)
    const priorityTiers = [4, 3, 2];

    for (const priorityLevel of priorityTiers) {
      if (excess <= 0) break;

      const tierGoals = updatedGoals.filter(
        (g) => (g.minPriority || g.priority || 3) === priorityLevel && (g.baseMonthlySIP || 0) > 0
      );

      const tierPercentageGoals = tierGoals.filter((g) => g.allocationMode === 'percentage');
      const targetGoals = tierPercentageGoals.length > 0 ? tierPercentageGoals : tierGoals;
      const tierTotalSIP = targetGoals.reduce((sum, g) => sum + (g.baseMonthlySIP || 0), 0);

      if (tierTotalSIP > 0) {
        if (tierTotalSIP <= excess) {
          const goalIds = new Set(targetGoals.map((g) => g.id));
          updatedGoals = updatedGoals.map((g) =>
            goalIds.has(g.id) ? { ...g, baseMonthlySIP: 0 } : g
          );
          excess -= tierTotalSIP;
        } else {
          let tierReduced = 0;
          const goalIds = new Set(targetGoals.map((g) => g.id));
          updatedGoals = updatedGoals.map((g) => {
            if (!goalIds.has(g.id)) return g;
            const sip = g.baseMonthlySIP || 0;
            const reduction = Math.round(excess * (sip / tierTotalSIP));
            const newSIP = Math.max(0, sip - reduction);
            tierReduced += (sip - newSIP);
            return {
              ...g,
              baseMonthlySIP: newSIP,
            };
          });
          excess = Math.max(0, excess - tierReduced);
        }
      }
    }

    // Non-emergency priority 1 goals contract next if excess still remains
    if (excess > 0) {
      const otherP1Goals = updatedGoals.filter(
        (g) => g.id !== 'goal_emergency' && (g.baseMonthlySIP || 0) > 0
      );
      const otherP1Total = otherP1Goals.reduce((sum, g) => sum + (g.baseMonthlySIP || 0), 0);
      if (otherP1Total > 0) {
        if (otherP1Total <= excess) {
          const ids = new Set(otherP1Goals.map((g) => g.id));
          updatedGoals = updatedGoals.map((g) =>
            ids.has(g.id) ? { ...g, baseMonthlySIP: 0 } : g
          );
          excess -= otherP1Total;
        } else {
          const ids = new Set(otherP1Goals.map((g) => g.id));
          updatedGoals = updatedGoals.map((g) => {
            if (!ids.has(g.id)) return g;
            const sip = g.baseMonthlySIP || 0;
            const reduction = Math.round(excess * (sip / otherP1Total));
            return { ...g, baseMonthlySIP: Math.max(0, sip - reduction) };
          });
          excess = 0;
        }
      }
    }

    // Emergency Fund is strictly Priority 1 and must never be contracted below its baseMonthlySIP
    // unless monthlySurplus itself cannot fund it
    if (excess > 0) {
      const emg = updatedGoals.find((g) => g.id === 'goal_emergency');
      if (emg && emg.baseMonthlySIP > monthlySurplus) {
        updatedGoals = updatedGoals.map((g) =>
          g.id === 'goal_emergency' ? { ...g, baseMonthlySIP: monthlySurplus } : g
        );
      }
    }
  }

  // ─── 7. Distribute Waterfall SIPs & Strict Cashflow Invariant ───────────
  const effectiveSIPs = calculateEffectiveSIPs(updatedGoals);
  let totalSIPDeductions = 0;

  if (monthlySurplus > 0) {
    updatedGoals = updatedGoals.map((g) => {
      // Active launched ventures are operational assets that do not consume SIPs
      if (g.isLaunched) {
        return {
          ...g,
          effectiveMonthlySIP: 0,
          baseMonthlySIP: 0,
          allocationPercent: 0,
        };
      }

      const sip = effectiveSIPs[g.id] || 0;
      let current = g.currentAmount || 0;
      const target = g.targetAmount || 1;
      const isRetirement = g.id === 'goal_retirement';

      // Strict cap: For non-retirement milestone goals, ensure currentAmount does not exceed target
      if (current >= target && !isRetirement) {
        return {
          ...g,
          currentAmount: target,
          effectiveMonthlySIP: 0,
        };
      }

      const needed = isRetirement ? sip : Math.max(0, target - current);
      // Total SIP contributions strictly funded from monthlySurplus
      const availableForThisSIP = Math.max(0, monthlySurplus - totalSIPDeductions);
      const actualContribution = Math.min(sip, Math.min(needed, availableForThisSIP));
      totalSIPDeductions += actualContribution;

      return {
        ...g,
        effectiveMonthlySIP: actualContribution,
        currentAmount: current + actualContribution,
        totalPrincipalDeposited: (g.totalPrincipalDeposited || current) + actualContribution,
      };
    });

    // Zero Free Money Leak Invariant: Only residual unallocated surplus deposits into Bank Cash
    const leftoverSurplus = Math.max(0, monthlySurplus - totalSIPDeductions);
    liquidCash += leftoverSurplus;
  } else {
    // monthlySurplus <= 0: All SIP contributions are strictly 0. Zero phantom cash deposited to bank.
    // (Deficit has already been drawn from Liquid Cash first, then Emergency Fund in Step 4)
    updatedGoals = updatedGoals.map((g) => ({
      ...g,
      effectiveMonthlySIP: 0,
    }));
  }

  // ─── 8. Compound Investments with Monthly Rates ──────────────────────────
  updatedGoals = updatedGoals.map((g) => {
    // Active launched ventures
    if (g.isLaunched) {
      if (g.ventureType === 'rental_property') {
        // Equity growth: rental property value compounds at 6.5% p.a.
        const annualRate = g.propertyAppreciationRate || 0.065;
        const monthlyRate = annualRate / 12;
        const currentVal = g.currentAmount || g.propertyInitialValue || 5000000;
        const growth = Math.round(currentVal * monthlyRate);
        const newBalance = currentVal + growth;
        return {
          ...g,
          currentAmount: newBalance,
          propertyAssetValue: newBalance,
          status: 'active_asset',
        };
      }
      // Digital agency / franchise: equity remains preserved while producing recurring cash flow
      return {
        ...g,
        status: 'active_asset',
      };
    }

    const inst = INSTRUMENTS[g.instrumentId] || INSTRUMENTS.savings;
    const monthlyRate = getMonthlyInstrumentReturnRate(g.instrumentId, nextMonthIndex, character.seed, character.age);
    const balance = g.currentAmount || 0;
    const target = g.targetAmount || 1;
    const growth = Math.round(balance * monthlyRate);

    let newBalance = Math.max(0, balance + growth);
    let excessGrowth = 0;
    let status = g.status;

    const isFixedCap =
      g.id === 'goal_emergency' ||
      g.id === 'goal_vacation' ||
      (g.kind === 'milestone' && g.id !== 'goal_retirement' && balance >= target && !g.isScalingDownPayment) ||
      (g.category === 'venture' && balance >= target);

    if (isFixedCap) {
      if (balance >= target) {
        excessGrowth = growth;
        newBalance = target;
      } else if (newBalance > target) {
        excessGrowth = newBalance - target;
        newBalance = target;
      }
    }

    let filledEarlyMonths = g.filledEarlyMonths;
    if (g.id === 'goal_emergency') {
      status = newBalance >= target ? 'buffer_full' : (newBalance > 0 ? 'refill_needed' : 'in_progress');
    } else if (newBalance >= target) {
      if (g.id === 'goal_home' && g.isScalingDownPayment) {
        status = 'in_progress';
      } else {
        status = g.category === 'venture' ? 'launch_ready' : 'completed';
      }
      if (g.kind === 'milestone' && currentAge < g.targetAge && !filledEarlyMonths) {
        filledEarlyMonths = Math.max(1, (g.targetAge - currentAge) * 12 - (monthOfYear - 1));
        if (!decisionJournal.some((d) => d.type === 'milestone_early' && d.goalId === g.id)) {
          decisionJournal.push({
            type: 'milestone_early',
            goalId: g.id,
            goalName: g.name,
            monthsEarly: filledEarlyMonths,
            age: currentAge,
          });
        }
      }
    }

    if (excessGrowth > 0) {
      liquidCash += excessGrowth;
    }

    // Per-Goal Ledger Snapshot for Interactive Dual-Curve Analytics
    const historyEntry = {
      month: nextMonthIndex,
      age: currentAge,
      investedPrincipal: Math.round(g.totalPrincipalDeposited || newBalance),
      actualBalance: newBalance,
      monthlyReturnRate: Number(monthlyRate.toFixed(6)),
    };

    return {
      ...g,
      currentAmount: newBalance,
      totalPrincipalDeposited: g.totalPrincipalDeposited || newBalance,
      history: [...(g.history || []), historyEntry],
      status,
      filledEarlyMonths,
    };
  });

  // ─── 8b. Check for Venture Goals Reaching 100% Target (Launch Ready) ─────
  const launchReadyVentures = updatedGoals.filter(
    (g) =>
      g.category === 'venture' &&
      !g.isLaunched &&
      !g.launchModalTriggered &&
      (g.currentAmount || 0) >= (g.targetAmount || 1)
  );

  if (launchReadyVentures.length > 0) {
    launchReadyVentures.forEach((v) => {
      isPaused = true;
      const launchModal = {
        type: 'launch_venture',
        goal: v,
      };
      if (!activeModal) {
        activeModal = launchModal;
      } else {
        modalQueue.push(launchModal);
      }
      updatedGoals = updatedGoals.map((g) =>
        g.id === v.id ? { ...g, launchModalTriggered: true, status: 'launch_ready' } : g
      );
    });
  }

  // ─── 8c. Phase 6: Check for Early Down Payment Completion ─────────────────
  const earlyHomeGoal = updatedGoals.find(
    (g) =>
      g.id === 'goal_home' &&
      !character.assetMaintenanceState?.hasOwnedHome &&
      !g.earlyDecisionMade &&
      !g.earlyPromptTriggered &&
      !g.milestoneTriggered &&
      currentAge < g.targetAge &&
      (g.currentAmount || 0) >= (g.targetAmount || 1)
  );

  if (earlyHomeGoal) {
    isPaused = true;
    const earlyModal = {
      type: 'early_home_decision',
      goal: earlyHomeGoal,
      currentAge,
    };
    if (!activeModal) {
      activeModal = earlyModal;
    } else {
      modalQueue.push(earlyModal);
    }
    updatedGoals = updatedGoals.map((g) =>
      g.id === earlyHomeGoal.id ? { ...g, earlyPromptTriggered: true } : g
    );
  }

  // ─── 9. Service Loans ────────────────────────────────────────────────────
  let updatedLoans = (character.loans || []).map((l) => {
    const nextTenure = Math.max(0, l.tenureMonthsRemaining - 1);
    const monthlyInterest = (l.principalRemaining * (l.interestRateAnnual / 12));
    const principalPaid = Math.max(0, l.emi - monthlyInterest);
    const nextPrincipal = nextTenure === 0 ? 0 : Math.max(0, Math.round(l.principalRemaining - principalPaid));

    return {
      ...l,
      tenureMonthsRemaining: nextTenure,
      principalRemaining: nextPrincipal,
    };
  }).filter((l) => l.principalRemaining > 0 && l.tenureMonthsRemaining > 0);

  const nextTotalLoanEMIs = updatedLoans.reduce((sum, l) => sum + l.emi, 0);

  // ─── 9b. Advance Active Course Progress (Phase 3) ─────────────────────────
  if (activeCourse) {
    activeCourse.monthsCompleted = (activeCourse.monthsCompleted || 0) + 1;
    if (activeCourse.monthsCompleted >= activeCourse.totalDurationMonths) {
      const boost = activeCourse.skillBoostReward || 0.4;
      skillLevel = Math.min(5.0, Number((skillLevel + boost).toFixed(2)));
      completedCourses.push(activeCourse.courseId);
      monthsSinceLastCourseCompletion = 0; // Phase 9: Course completed resets months to 0!

      const courseDef = (UPSKILLING_COURSES || []).find((c) => c.id === activeCourse.courseId);
      const fee = courseDef?.totalCost || ((activeCourse.monthlyFee || 0) * (activeCourse.totalDurationMonths || 1));
      decisionJournal.push({
        type: 'course_completed',
        courseId: activeCourse.courseId,
        fee,
        age: currentAge,
      });

      const courseCompletedModal = {
        type: 'course_completed',
        courseName: activeCourse.courseName,
        courseId: activeCourse.courseId,
        skillBoost: boost,
        newSkillLevel: skillLevel,
      };

      isPaused = true;
      if (!activeModal) {
        activeModal = courseCompletedModal;
      } else {
        modalQueue.push(courseCompletedModal);
      }

      activeCourse = null;
    }
  }

  // Clean up any job application cooldowns that have expired
  let jobApplicationCooldowns = { ...(character.jobApplicationCooldowns || {}) };
  Object.keys(jobApplicationCooldowns).forEach((jobId) => {
    if (jobApplicationCooldowns[jobId] <= nextMonthIndex) {
      delete jobApplicationCooldowns[jobId];
    }
  });

  // ─── 9c. Milestone Checks by Age (Per specs/mechanics/05-simulation-loop-and-calendar.md) ──
  // Evaluated after this month's SIP credit and compounding so target balances include Month t contributions.
  const reachedMilestones = updatedGoals.filter(
    (g) => g.kind === 'milestone' && !g.milestoneTriggered && currentAge >= g.targetAge
  );
  if (reachedMilestones.length > 0) {
    reachedMilestones.forEach((pendingMilestone) => {
      isPaused = true;
      if (pendingMilestone.id === 'goal_marriage') {
        const spouseProfile = generateSpouseProfile(character.seed, character.gender);
        const isFunded = (pendingMilestone.currentAmount || 0) >= (pendingMilestone.targetAmount || 1);
        if (isFunded) {
          const weddingModal = {
            type: 'wedding',
            goal: pendingMilestone,
            spouseProfile,
          };
          if (!activeModal) {
            activeModal = weddingModal;
          } else {
            modalQueue.push(weddingModal);
          }
        } else {
          const milestoneModal = {
            type: 'milestone',
            goal: pendingMilestone,
            spouseProfile,
          };
          if (!activeModal) {
            activeModal = milestoneModal;
          } else {
            modalQueue.push(milestoneModal);
          }
        }
      } else if (pendingMilestone.id === 'goal_home') {
        const isOwned = !!(character.assetMaintenanceState?.hasOwnedHome);
        if (isOwned) {
          // Already bought early
          updatedGoals = updatedGoals.map((g) =>
            g.id === pendingMilestone.id ? { ...g, milestoneTriggered: true, status: 'completed' } : g
          );
          return;
        }
        const homeModal = {
          type: 'home_purchase',
          goal: pendingMilestone,
          character: {
            ...character,
            loans: updatedLoans,
            totalLoanEMIs: nextTotalLoanEMIs,
            liquidCash,
          },
        };
        if (!activeModal) {
          activeModal = homeModal;
        } else {
          modalQueue.push(homeModal);
        }
      } else {
        const milestoneModal = {
          type: 'milestone',
          goal: pendingMilestone,
        };
        if (!activeModal) {
          activeModal = milestoneModal;
        } else {
          modalQueue.push(milestoneModal);
        }
      }
      updatedGoals = updatedGoals.map((g) =>
        g.id === pendingMilestone.id ? { ...g, milestoneTriggered: true } : g
      );
    });
  }

  // ─── 9d. Guaranteed Macro Market Crash Alert (Between Age 34 and 45) ──────
  const crashProfile = getEquityCrashProfile(character.seed, character.age);
  let hasTriggeredMacroCrash = simulation.hasTriggeredMacroCrash || false;
  if (!hasTriggeredMacroCrash && nextMonthIndex === crashProfile.triggerMonthIndex) {
    hasTriggeredMacroCrash = true;
    const depthPct = Math.round(Math.abs(crashProfile.depthPercent) * 100);
    const crashModal = {
      type: 'market_crash',
      crashAge: crashProfile.crashAge,
      tier: crashProfile.tier,
      depthPercent: crashProfile.depthPercent,
      headline: `SENSEX PLUNGES ${depthPct}% AMID GLOBAL MACROECONOMIC CRISIS`,
      contextText: `Equity Mutual Funds face severe drawdown across the next ${crashProfile.plungeMonths} months. Fixed Deposits and Liquid Savings remain completely unaffected (0% drop). Gold holds steady as a safe-haven asset.`,
    };

    isPaused = true;
    if (!activeModal) {
      activeModal = crashModal;
    } else {
      modalQueue.push(crashModal);
    }
  }

  // ─── 10. Check Retirement ────────────────────────────────────────────────
  if (isRetirementReached) {
    isPaused = true;
    activeModal = null;
    modalQueue = [];
  }

  // ─── 11. Net Worth Snapshot & Character State ────────────────────────────
  let currentHomeValue = character.homePropertyAssetValue;
  if (assetMaintenance?.hasOwnedHome) {
    const baseHomeVal = currentHomeValue || 7500000;
    const monthlyAppreciation = Math.round(baseHomeVal * (0.065 / 12));
    currentHomeValue = baseHomeVal + monthlyAppreciation;
  }

  const netWorth = calculateNetWorth(
    { ...character, loans: updatedLoans, homePropertyAssetValue: currentHomeValue },
    updatedGoals,
    liquidCash
  );

  const newHistoryEntry = {
    month: nextMonthIndex,
    age: currentAge,
    netWorth,
    liquidCash,
    totalInvestments: updatedGoals.reduce((sum, g) => sum + (g.currentAmount || 0), 0),
    totalDebt: updatedLoans.reduce((sum, l) => sum + l.principalRemaining, 0),
    jobTier: character.jobTier || 1,
    monthlyTakeHome: baseTakeHome,
  };

  const finalCourseFee = activeCourse ? activeCourse.monthlyFee : 0;
  const finalTotalOutflow = fixedExpenses + nextTotalLoanEMIs + totalInsurance + finalCourseFee;

  const emgGoal = updatedGoals.find((g) => g.id === 'goal_emergency');
  const totalReserves = liquidCash + (emgGoal?.currentAmount || 0);
  const runwayMonths = finalTotalOutflow > 0 ? Number((totalReserves / finalTotalOutflow).toFixed(1)) : 0;

  const unemploymentReminder = employmentStatus === 'unemployed' ? {
    id: `unemp_remind_${nextMonthIndex}_${unemploymentDurationMonths}`,
    monthIndex: nextMonthIndex,
    unemploymentMonth: unemploymentDurationMonths,
    monthlyBurn: finalTotalOutflow,
    remainingReserves: totalReserves,
    runwayMonths,
  } : null;

  const effectiveTakeHome = (employmentStatus === 'unemployed' ? 0 : baseTakeHome) + totalVentureInflow;
  const householdTakeHome = (employmentStatus === 'unemployed' ? 0 : baseTakeHome) + spouseTakeHome + totalVentureInflow;
  const effectiveSurplus = Math.max(0, householdTakeHome - finalTotalOutflow);

  const updatedCharacter = {
    ...character,
    jobTitle,
    jobTier,
    assetMaintenanceState: assetMaintenance,
    yearsOfExperience,
    tenureYearsAtCurrentCompany,
    monthsSinceLastCourseCompletion,
    skillLevel,
    activeCourse,
    completedCourses,
    jobApplicationCooldowns,
    grossMonthlySalary: grossSalary,
    salaryTakeHome: baseTakeHome,
    ventureIncome: totalVentureInflow,
    spouseTakeHome,
    householdTakeHome,
    monthlyTakeHome: effectiveTakeHome,
    loans: updatedLoans,
    liquidCash,
    totalFixedExpenses: fixedExpenses,
    totalLoanEMIs: nextTotalLoanEMIs,
    totalMonthlyOutflow: finalTotalOutflow,
    monthlySurplus: effectiveSurplus,
    employmentStatus,
    unemploymentDurationMonths,
    preLayoffTakeHome: employmentStatus === 'unemployed' ? preLayoffTakeHome : null,
    homePropertyAssetValue: currentHomeValue,
    lastShockMonthIndex,
    lastJobLossMonthIndex,
    penaltiesPaidFD,
    marketLossesRealized,
  };

  return {
    ...state,
    currentScreen: isRetirementReached ? 'scorecard' : state.currentScreen,
    character: updatedCharacter,
    goals: updatedGoals,
    simulation: {
      ...simulation,
      currentMonthIndex: nextMonthIndex,
      currentAge,
      currentMonthOfYear: monthOfYear,
      isPaused: isRetirementReached ? true : isPaused,
      activeModal: isRetirementReached ? null : activeModal,
      modalQueue: isRetirementReached ? [] : modalQueue,
      unemploymentReminder,
      hasTriggeredMacroCrash,
      history: [...(simulation.history || []), newHistoryEntry],
      decisionJournal,
    },
  };
}
