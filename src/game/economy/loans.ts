import { roundCurrency } from './finance';

export type LoanOfferId =
  | 'micro_working_capital'
  | 'fleet_expansion_facility'
  | 'terminal_growth_bond'
  | 'emergency_bridge_loan';

export interface LoanOffer {
  id: LoanOfferId;
  name: string;
  lenderName: string;
  principal: number;
  /** Total flat interest percentage over term (e.g. 0.14 = 14%) */
  interestRateTotal: number;
  termDays: number;
  dailyInstallment: number;
  minReputation: number;
  description: string;
  isEmergencyBridge?: boolean;
}

export interface ActiveLoan {
  loanId: string;
  offerId: LoanOfferId;
  name: string;
  lenderName: string;
  principal: number;
  totalRepayable: number;
  remainingBalance: number;
  dailyInstallment: number;
  daysRemaining: number;
  takenOnDay: number;
  missedPayments: number;
  status: 'active' | 'paid_off';
}

export type FinancialDistressStatus = 'healthy' | 'tight' | 'distressed';

export interface CreditFacilityState {
  nextLoanSeq: number;
  creditScore: number; // 300..850
  activeLoans: ActiveLoan[];
  totalBorrowedLifetime: number;
  totalInterestPaidLifetime: number;
  missedPaymentCount: number;
  consecutiveNegativeDays: number;
  distressStatus: FinancialDistressStatus;
  /** Anti-exploit cooldown tracking for Emergency Continuity Bridge (KE-D9 hardening) */
  lastEmergencyBridgeDay?: number | null;
  emergencyBridgeUsesLifetime?: number;
}

export interface LoanActionResult<T = undefined> {
  ok: boolean;
  cashDelta: number;
  message: string;
  error?: string;
  data?: T;
}

export const LOAN_CATALOG: readonly LoanOffer[] = [
  {
    id: 'micro_working_capital',
    name: 'Mbare Working Capital Note',
    lenderName: 'Harare Micro-Transport Sacco',
    principal: 2500,
    interestRateTotal: 0.12,
    termDays: 10,
    dailyInstallment: 280,
    minReputation: 30,
    description: 'Short-term liquidity for fuel, route licenses, or crew expansion.',
  },
  {
    id: 'fleet_expansion_facility',
    name: 'Fleet Expansion Facility',
    lenderName: 'First Street Commercial Bank',
    principal: 6000,
    interestRateTotal: 0.16,
    termDays: 29,
    dailyInstallment: 240,
    minReputation: 50,
    description: 'Dedicated kombi acquisition financing for growing Harare fleets.',
  },
  {
    id: 'terminal_growth_bond',
    name: 'Terminal Infrastructure Bond',
    lenderName: 'Zimbabwe Urban Mobility Fund',
    principal: 12000,
    interestRateTotal: 0.20,
    termDays: 40,
    dailyInstallment: 360,
    minReputation: 62,
    description: 'Major capital for Rank Level 3 upgrades and executive Quantum fleet.',
  },
  {
    id: 'emergency_bridge_loan',
    name: 'Emergency Continuity Bridge',
    lenderName: 'Harare Operators Relief Pool',
    principal: 1800,
    interestRateTotal: 0.10,
    termDays: 18,
    dailyInstallment: 110,
    minReputation: 0,
    isEmergencyBridge: true,
    description: 'Anti-bankruptcy bridge facility unlocked when cash drops below US$500.',
  },
];

export const CREDIT_CONFIG = {
  maxConcurrentLoans: 3,
  latePenaltyFeeUsd: 25,
  earlyPayoffInterestDiscountRatio: 0.12,
  distressCashThreshold: 500,
  tightCashThreshold: 1800,
  emergencyBridgeCooldownDays: 7,
  emergencyBridgeCreditPenalty: 18,
} as const;

export function createInitialCreditFacilityState(): CreditFacilityState {
  return {
    nextLoanSeq: 1,
    creditScore: 680,
    activeLoans: [],
    totalBorrowedLifetime: 0,
    totalInterestPaidLifetime: 0,
    missedPaymentCount: 0,
    consecutiveNegativeDays: 0,
    distressStatus: 'healthy',
    lastEmergencyBridgeDay: null,
    emergencyBridgeUsesLifetime: 0,
  };
}

export function cloneCreditFacilityState(state: CreditFacilityState): CreditFacilityState {
  return {
    ...state,
    activeLoans: state.activeLoans.map((l) => ({ ...l })),
  };
}

export function getLoanOfferById(offerId: LoanOfferId): LoanOffer | undefined {
  return LOAN_CATALOG.find((o) => o.id === offerId);
}

export function computeTotalDebt(state: CreditFacilityState): number {
  return roundCurrency(
    state.activeLoans
      .filter((l) => l.status === 'active')
      .reduce((sum, l) => sum + l.remainingBalance, 0)
  );
}

export function computeDailyDebtService(state: CreditFacilityState): number {
  return roundCurrency(
    state.activeLoans
      .filter((l) => l.status === 'active')
      .reduce((sum, l) => sum + Math.min(l.dailyInstallment, l.remainingBalance), 0)
  );
}

export function computeMaxCreditLimit(
  reputation: number,
  fleetCount: number,
  rankLevel: 1 | 2 | 3,
  creditScore: number
): number {
  const base = 6000 + fleetCount * 2200 + (rankLevel - 1) * 3500;
  const repMult = 0.75 + (Math.max(0, Math.min(100, reputation)) / 100) * 0.55;
  const scoreMult = 0.7 + ((Math.max(300, Math.min(850, creditScore)) - 300) / 550) * 0.55;
  return Math.round((base * repMult * scoreMult) / 100) * 100;
}

export function evaluateDistressStatus(
  cash: number,
  state: CreditFacilityState
): FinancialDistressStatus {
  if (cash < CREDIT_CONFIG.distressCashThreshold || state.consecutiveNegativeDays >= 2) {
    return 'distressed';
  }
  if (cash < CREDIT_CONFIG.tightCashThreshold) {
    return 'tight';
  }
  return 'healthy';
}

export function takeLoanOffer(params: {
  state: CreditFacilityState;
  offerId: LoanOfferId;
  currentCash: number;
  reputation: number;
  fleetCount: number;
  rankLevel: 1 | 2 | 3;
  currentDay: number;
  creditScoreBonus?: number;
}): LoanActionResult<{ loan: ActiveLoan }> {
  const {
    state,
    offerId,
    currentCash,
    reputation,
    fleetCount,
    rankLevel,
    currentDay,
    creditScoreBonus = 0,
  } = params;
  const offer = getLoanOfferById(offerId);
  if (!offer) {
    return { ok: false, cashDelta: 0, message: '', error: 'Loan facility not found.' };
  }

  const active = state.activeLoans.filter((l) => l.status === 'active');

  if (offer.isEmergencyBridge) {
    if (currentCash >= CREDIT_CONFIG.distressCashThreshold) {
      return {
        ok: false,
        cashDelta: 0,
        message: '',
        error: `Emergency Bridge is reserved for cash distress (below US$${CREDIT_CONFIG.distressCashThreshold}).`,
      };
    }
    if (active.some((l) => l.offerId === 'emergency_bridge_loan')) {
      return {
        ok: false,
        cashDelta: 0,
        message: '',
        error: 'An Emergency Continuity Bridge is already active.',
      };
    }
    const lastDay = state.lastEmergencyBridgeDay ?? null;
    if (
      lastDay !== null &&
      currentDay - lastDay < CREDIT_CONFIG.emergencyBridgeCooldownDays
    ) {
      const waitDays = CREDIT_CONFIG.emergencyBridgeCooldownDays - (currentDay - lastDay);
      return {
        ok: false,
        cashDelta: 0,
        message: '',
        error: `Emergency Bridge is on regulatory cooldown (${waitDays} day(s) remaining) to prevent credit abuse.`,
      };
    }
  } else {
    if (active.length >= CREDIT_CONFIG.maxConcurrentLoans) {
      return {
        ok: false,
        cashDelta: 0,
        message: '',
        error: `Maximum ${CREDIT_CONFIG.maxConcurrentLoans} concurrent loans reached. Repay an existing loan first.`,
      };
    }
    if (reputation < offer.minReputation) {
      return {
        ok: false,
        cashDelta: 0,
        message: '',
        error: `Requires Reputation ${offer.minReputation}+ (currently ${Math.round(reputation)}).`,
      };
    }
    const effectiveScore = Math.min(850, state.creditScore + creditScoreBonus);
    const maxLimit = computeMaxCreditLimit(reputation, fleetCount, rankLevel, effectiveScore);
    const currentDebt = computeTotalDebt(state);
    if (currentDebt + offer.principal > maxLimit) {
      return {
        ok: false,
        cashDelta: 0,
        message: '',
        error: `Exceeds credit limit US$${maxLimit.toLocaleString()} (current debt US$${currentDebt.toFixed(0)}).`,
      };
    }
  }

  const totalRepayable = roundCurrency(offer.principal * (1 + offer.interestRateTotal));
  const loan: ActiveLoan = {
    loanId: `loan-${state.nextLoanSeq++}`,
    offerId: offer.id,
    name: offer.name,
    lenderName: offer.lenderName,
    principal: offer.principal,
    totalRepayable,
    remainingBalance: totalRepayable,
    dailyInstallment: offer.dailyInstallment,
    daysRemaining: offer.termDays,
    takenOnDay: currentDay,
    missedPayments: 0,
    status: 'active',
  };

  state.activeLoans.unshift(loan);
  state.totalBorrowedLifetime = roundCurrency(state.totalBorrowedLifetime + offer.principal);
  if (offer.isEmergencyBridge) {
    state.lastEmergencyBridgeDay = currentDay;
    state.emergencyBridgeUsesLifetime = (state.emergencyBridgeUsesLifetime ?? 0) + 1;
    state.creditScore = Math.max(300, state.creditScore - CREDIT_CONFIG.emergencyBridgeCreditPenalty);
  }
  state.distressStatus = evaluateDistressStatus(currentCash + offer.principal, state);

  return {
    ok: true,
    cashDelta: offer.principal,
    message: `Disbursed ${offer.name}: +US$${offer.principal.toLocaleString()} (US$${offer.dailyInstallment}/day × ${offer.termDays}d).`,
    data: { loan },
  };
}

export function computeEarlyPayoffAmount(loan: ActiveLoan): number {
  if (loan.status !== 'active') return 0;
  // Offer a small early-settlement discount on remaining balance (never below remaining principal floor)
  const discounted = roundCurrency(
    loan.remainingBalance * (1 - CREDIT_CONFIG.earlyPayoffInterestDiscountRatio * 0.5)
  );
  return Math.max(1, discounted);
}

export function payOffLoanEarly(params: {
  state: CreditFacilityState;
  loanId: string;
  availableCash: number;
}): LoanActionResult<{ loan: ActiveLoan; paidAmount: number }> {
  const { state, loanId, availableCash } = params;
  const loan = state.activeLoans.find((l) => l.loanId === loanId && l.status === 'active');
  if (!loan) {
    return { ok: false, cashDelta: 0, message: '', error: 'Active loan not found.' };
  }
  const payoffAmount = computeEarlyPayoffAmount(loan);
  if (availableCash < payoffAmount) {
    return {
      ok: false,
      cashDelta: 0,
      message: '',
      error: `Need US$${payoffAmount.toFixed(2)} to settle ${loan.name} early.`,
    };
  }

  loan.remainingBalance = 0;
  loan.daysRemaining = 0;
  loan.status = 'paid_off';
  state.creditScore = Math.min(850, state.creditScore + 22);
  state.distressStatus = evaluateDistressStatus(availableCash - payoffAmount, state);

  return {
    ok: true,
    cashDelta: -payoffAmount,
    message: `Settled ${loan.name} early for US$${payoffAmount.toFixed(2)} (+22 Credit Score).`,
    data: { loan, paidAmount: payoffAmount },
  };
}

/**
 * Processes daily installment collections across active loans on day rollover.
 * Never throws or produces NaN; tracks missed payments cleanly if cash is insufficient.
 */
export function processDailyLoanInstallments(params: {
  state: CreditFacilityState;
  availableCash: number;
}): {
  totalPaid: number;
  missedCount: number;
  paidOffLoans: ActiveLoan[];
  reputationDelta: number;
} {
  const { state } = params;
  let cash = params.availableCash;
  let totalPaid = 0;
  let missedCount = 0;
  let reputationDelta = 0;
  const paidOffLoans: ActiveLoan[] = [];

  for (const loan of state.activeLoans) {
    if (loan.status !== 'active') continue;
    const due = roundCurrency(Math.min(loan.dailyInstallment, loan.remainingBalance));

    if (cash >= due) {
      cash = roundCurrency(cash - due);
      totalPaid = roundCurrency(totalPaid + due);
      loan.remainingBalance = roundCurrency(Math.max(0, loan.remainingBalance - due));
      loan.daysRemaining = Math.max(0, loan.daysRemaining - 1);
      const interestShare = roundCurrency(
        due * ((loan.totalRepayable - loan.principal) / Math.max(1, loan.totalRepayable))
      );
      state.totalInterestPaidLifetime = roundCurrency(
        state.totalInterestPaidLifetime + interestShare
      );

      if (loan.remainingBalance <= 0.01) {
        loan.remainingBalance = 0;
        loan.status = 'paid_off';
        state.creditScore = Math.min(850, state.creditScore + 15);
        paidOffLoans.push(loan);
      } else {
        state.creditScore = Math.min(850, state.creditScore + 2);
      }
    } else {
      missedCount += 1;
      loan.missedPayments += 1;
      loan.remainingBalance = roundCurrency(loan.remainingBalance + CREDIT_CONFIG.latePenaltyFeeUsd);
      state.missedPaymentCount += 1;
      state.creditScore = Math.max(300, state.creditScore - 28);
      reputationDelta -= 2;
    }
  }

  return { totalPaid, missedCount, paidOffLoans, reputationDelta };
}
