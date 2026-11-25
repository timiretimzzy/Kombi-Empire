import { describe, expect, it } from 'vitest';
import {
  createInitialFinanceLedgerState,
  recordLedgerTransaction,
  verifyLedgerReconciliation,
} from '../../src/game/economy/ledger';
import {
  computeEarlyPayoffAmount,
  computeTotalDebt,
  createInitialCreditFacilityState,
  CREDIT_CONFIG,
  payOffLoanEarly,
  processDailyLoanInstallments,
  takeLoanOffer,
} from '../../src/game/economy/loans';

describe('KE-D5 Finance Ledger & Credit Facility Unit Tests', () => {
  it('reconciles opening cash + inflows - outflows === current cash with zero drift', () => {
    const ledger = createInitialFinanceLedgerState(11200);
    let cash = 11200;

    cash += 450.25;
    recordLedgerTransaction({
      ledger,
      day: 1,
      timeText: '09:00',
      category: 'fare_revenue',
      amount: 450.25,
      balanceAfter: cash,
      description: 'Morning fares',
    });

    cash -= 185.75;
    recordLedgerTransaction({
      ledger,
      day: 1,
      timeText: '12:00',
      category: 'fuel',
      amount: -185.75,
      balanceAfter: cash,
      description: 'Diesel top-up',
    });

    const check = verifyLedgerReconciliation(ledger, cash);
    expect(check.valid).toBe(true);
    expect(check.diff).toBe(0);
    expect(ledger.transactions).toHaveLength(2);
  });

  it('disburses loans, enforces credit limits & concurrent caps, processes daily installments, and supports early payoff', () => {
    const credit = createInitialCreditFacilityState();

    // Emergency bridge locked while cash is healthy
    const lockedBridge = takeLoanOffer({
      state: credit,
      offerId: 'emergency_bridge_loan',
      currentCash: 5000,
      reputation: 64,
      fleetCount: 3,
      rankLevel: 1,
      currentDay: 1,
    });
    expect(lockedBridge.ok).toBe(false);

    // Borrow working capital note
    const loan1 = takeLoanOffer({
      state: credit,
      offerId: 'micro_working_capital',
      currentCash: 5000,
      reputation: 64,
      fleetCount: 3,
      rankLevel: 1,
      currentDay: 1,
    });
    expect(loan1.ok).toBe(true);
    expect(loan1.cashDelta).toBe(2500);
    expect(computeTotalDebt(credit)).toBe(2800);

    // Process 1 day of normal installments
    const day1 = processDailyLoanInstallments({ state: credit, availableCash: 7500 });
    expect(day1.totalPaid).toBe(280);
    expect(day1.missedCount).toBe(0);
    expect(computeTotalDebt(credit)).toBe(2520);

    // Early payoff settles loan with discount and boosts credit score
    const loanId = loan1.data!.loan.loanId;
    const payoffAmt = computeEarlyPayoffAmount(loan1.data!.loan);
    expect(payoffAmt).toBeLessThan(2520);
    const early = payOffLoanEarly({
      state: credit,
      loanId,
      availableCash: 7000,
    });
    expect(early.ok).toBe(true);
    expect(computeTotalDebt(credit)).toBe(0);
    expect(credit.creditScore).toBeGreaterThan(680);
  });

  it('unlocks Emergency Continuity Bridge in financial distress to prevent bankruptcy softlock', () => {
    const credit = createInitialCreditFacilityState();
    const distressedCash = CREDIT_CONFIG.distressCashThreshold - 220; // $280

    const bridge = takeLoanOffer({
      state: credit,
      offerId: 'emergency_bridge_loan',
      currentCash: distressedCash,
      reputation: 15, // works even at very low reputation!
      fleetCount: 1,
      rankLevel: 1,
      currentDay: 4,
    });
    expect(bridge.ok).toBe(true);
    expect(bridge.cashDelta).toBe(1800);

    // Missed payment applies late fee & credit score hit cleanly without NaN
    const missed = processDailyLoanInstallments({ state: credit, availableCash: 10 });
    expect(missed.missedCount).toBe(1);
    expect(missed.reputationDelta).toBe(-2);
    expect(credit.missedPaymentCount).toBe(1);
    expect(credit.creditScore).toBeLessThan(680);
  });
});
