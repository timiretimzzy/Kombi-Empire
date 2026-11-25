# KE-D5 Implementation Guide: Financial Management, Ledger, Loans & Multi-Slot Saves

## 1. Authoritative Cash Ledger (`src/game/economy/ledger.ts`)
- Every cash inflow and outflow in `SimulationEngine` flows through a single protected channel (`applyCashChange`), appending an immutable `TransactionRecord` across 17 typed categories (`fare_revenue`, `passive_revenue`, `fuel`, `payroll`, `maintenance`, `rank_fee`, `route_license`, `vehicle_purchase`, `vehicle_sale`, `upgrade`, `construction`, `demolition`, `staff_recruitment`, `staff_incident`, `loan_disbursement`, `loan_repayment`, `event`).
- `verifyLedgerReconciliation(ledger, currentCash)` guarantees `openingCash + lifetimeInflow - lifetimeOutflow === currentCash` (`diff === 0`) across multi-day operations and save/load cycles.
- `recordDailyStatement()` archives up to 30 days of structured P&L history (`fareRevenue`, `passiveRevenue`, `fuelCost`, `payrollCost`, `maintenanceCost`, `rankFees`, `loanRepayment`, `operatingNet`, `endingCash`, `tripsCompleted`, `passengersServed`).

## 2. Loans, Credit Score & Anti-Softlock Recovery (`src/game/economy/loans.ts`)
- 4 Harare financing facilities: `Mbare Working Capital Note` (`$2,500`), `Fleet Expansion Facility` (`$6,000`), `Terminal Infrastructure Bond` (`$12,000`), and the `Emergency Continuity Bridge` (`$1,800`, unlocked automatically whenever `cash < $500`, zero minimum reputation).
- Dynamic credit limit scales with company reputation, fleet count, rank level, and `creditScore` (`300..850`).
- Daily installments deduct on day rollover; missed payments apply a `$25` late penalty, `-28` credit score, and `-2` reputation without ever producing `NaN` or softlocking the player.
- Active loans support early payoff with a remaining-balance discount and `+22` credit score reward.

## 3. Multi-Slot Save/Load & Save Schema V6 (`src/game/persistence/`)
- Upgraded persistence to `SAVE_SCHEMA_VERSION = 6` (`SaveSnapshotV6`), preserving `financeLedger` and `creditFacility` while seamlessly migrating V1, V2, V3, V4, and V5 saves.
- Extended `storage.ts` with `listSaveSlots()` and `deleteSaveSlot()` across 4 slots (`autosave`, `slot-1`, `slot-2`, `slot-3`), wired into the new `Cashflow → Saves` UI tab.
