import { roundCurrency } from './finance';

export type TransactionCategory =
  | 'fare_revenue'
  | 'passive_revenue'
  | 'fuel'
  | 'payroll'
  | 'maintenance'
  | 'rank_fee'
  | 'route_license'
  | 'vehicle_purchase'
  | 'vehicle_sale'
  | 'upgrade'
  | 'construction'
  | 'demolition'
  | 'staff_recruitment'
  | 'staff_incident'
  | 'loan_disbursement'
  | 'loan_repayment'
  | 'event'
  | 'compliance'
  | 'progression_reward';

export interface TransactionRecord {
  id: string;
  day: number;
  timeText: string;
  category: TransactionCategory;
  /** Positive for cash inflow, negative for cash outflow */
  amount: number;
  balanceAfter: number;
  description: string;
  entityId?: string;
}

export interface DailyFinancialStatement {
  day: number;
  fareRevenue: number;
  passiveRevenue: number;
  fuelCost: number;
  payrollCost: number;
  maintenanceCost: number;
  rankFees: number;
  loanRepayment: number;
  operatingNet: number;
  endingCash: number;
  tripsCompleted: number;
  passengersServed: number;
}

export interface FinanceLedgerState {
  nextTxSeq: number;
  openingCash: number;
  lifetimeInflow: number;
  lifetimeOutflow: number;
  transactions: TransactionRecord[];
  dailyHistory: DailyFinancialStatement[];
}

export const LEDGER_CONFIG = {
  maxStoredTransactions: 180,
  maxStoredDailyStatements: 30,
} as const;

export function createInitialFinanceLedgerState(
  openingCash: number = 11200
): FinanceLedgerState {
  return {
    nextTxSeq: 1,
    openingCash: roundCurrency(openingCash),
    lifetimeInflow: 0,
    lifetimeOutflow: 0,
    transactions: [],
    dailyHistory: [],
  };
}

export function cloneFinanceLedgerState(state: FinanceLedgerState): FinanceLedgerState {
  return {
    nextTxSeq: state.nextTxSeq,
    openingCash: state.openingCash,
    lifetimeInflow: state.lifetimeInflow,
    lifetimeOutflow: state.lifetimeOutflow,
    transactions: state.transactions.map((t) => ({ ...t })),
    dailyHistory: state.dailyHistory.map((d) => ({ ...d })),
  };
}

export function recordLedgerTransaction(params: {
  ledger: FinanceLedgerState;
  day: number;
  timeText: string;
  category: TransactionCategory;
  amount: number;
  balanceAfter: number;
  description: string;
  entityId?: string;
}): TransactionRecord {
  const { ledger, day, timeText, category, amount, balanceAfter, description, entityId } =
    params;
  const roundedAmount = roundCurrency(amount);
  const roundedBalance = roundCurrency(balanceAfter);

  if (roundedAmount >= 0) {
    ledger.lifetimeInflow = roundCurrency(ledger.lifetimeInflow + roundedAmount);
  } else {
    ledger.lifetimeOutflow = roundCurrency(ledger.lifetimeOutflow + Math.abs(roundedAmount));
  }

  const record: TransactionRecord = {
    id: `tx-${ledger.nextTxSeq++}`,
    day,
    timeText,
    category,
    amount: roundedAmount,
    balanceAfter: roundedBalance,
    description,
    entityId,
  };

  ledger.transactions.unshift(record);
  if (ledger.transactions.length > LEDGER_CONFIG.maxStoredTransactions) {
    ledger.transactions.length = LEDGER_CONFIG.maxStoredTransactions;
  }
  return record;
}

export function recordDailyStatement(
  ledger: FinanceLedgerState,
  statement: DailyFinancialStatement
): void {
  ledger.dailyHistory.unshift({ ...statement });
  if (ledger.dailyHistory.length > LEDGER_CONFIG.maxStoredDailyStatements) {
    ledger.dailyHistory.length = LEDGER_CONFIG.maxStoredDailyStatements;
  }
}

/**
 * Verifies authoritative ledger accounting reconciliation:
 * openingCash + lifetimeInflow - lifetimeOutflow === currentCash (within $0.05 rounding tolerance).
 */
export function verifyLedgerReconciliation(
  ledger: FinanceLedgerState,
  currentCash: number
): { valid: boolean; expectedCash: number; actualCash: number; diff: number } {
  const expectedCash = roundCurrency(
    ledger.openingCash + ledger.lifetimeInflow - ledger.lifetimeOutflow
  );
  const actualCash = roundCurrency(currentCash);
  const diff = roundCurrency(actualCash - expectedCash);
  return {
    valid: Math.abs(diff) <= 0.05,
    expectedCash,
    actualCash,
    diff,
  };
}

export function formatCategoryLabel(cat: TransactionCategory): string {
  switch (cat) {
    case 'fare_revenue':
      return 'Fare Revenue';
    case 'passive_revenue':
      return 'Kiosk Rent';
    case 'fuel':
      return 'Fuel';
    case 'payroll':
      return 'Staff Payroll';
    case 'maintenance':
      return 'Maintenance';
    case 'rank_fee':
      return 'Rank Fees';
    case 'route_license':
      return 'Route License';
    case 'vehicle_purchase':
      return 'Kombi Purchase';
    case 'vehicle_sale':
      return 'Kombi Sale';
    case 'upgrade':
      return 'Garage Upgrade';
    case 'construction':
      return 'Construction';
    case 'demolition':
      return 'Salvage Refund';
    case 'staff_recruitment':
      return 'Staff Hiring';
    case 'staff_incident':
      return 'Staff Incident';
    case 'loan_disbursement':
      return 'Loan Credit';
    case 'loan_repayment':
      return 'Loan Payment';
    case 'event':
      return 'City Event';
    case 'compliance':
      return 'VID / ZRP Compliance';
    case 'progression_reward':
      return 'Milestone Grant';
  }
}
