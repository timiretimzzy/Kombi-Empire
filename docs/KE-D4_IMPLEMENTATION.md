# KE-D4 Implementation Guide: Staff Management, Shifts, Fatigue, Payroll & Incidents

## 1. Architecture Summary
All authoritative staff logic lives in pure TypeScript under `src/game/employees/` with zero DOM, Three.js, or browser dependencies:
- `src/game/employees/types.ts`: Defines `EmployeeRole` (`driver | conductor | mechanic`), 12 `EmployeeTrait`s, 4 `ShiftPattern`s (`morning | afternoon | full_day | night`), `EmployeeStatus`, `StaffCandidate`, `StaffIncident`, `StaffIncidentOption`, `StaffSystemState`, and `VehicleCrewEffects`.
- `src/game/employees/roster.ts`: Enriched 6-person Harare starter crew (`emp-drv-1..3`, `emp-con-1..3`) with traits, shifts, fatigue, and morale.
- `src/game/employees/staffManager.ts`: Deterministic recruitment pool generation via `SeededRng`, hiring/rejection/dismissal validation, single-vehicle assignment rules, shift schedules with midnight-wrapping night shift, fatigue accumulation/overtime/recovery, real vehicle crew gameplay multipliers, condition-driven incidents with player resolutions, and company daily payroll settlement.

## 2. Gameplay Effects & Economic Integration
- **Drivers**: Required for vehicle departure/transit; driving skill + traits (`veteran`, `careful_driver`, `fuel_efficient`, `reckless`, `peak_performer`, `night_owl`) modify speed, fuel consumption, and mechanical wear. Fatigued drivers (`>= 76%`) suffer speed penalties and accelerated wear.
- **Conductors**: Customer service, discipline, and traits (`hustler`, `passenger_favorite`, `lazy`, `peak_performer`) govern boarding speed and fare collection efficiency. Operating without a conductor reduces boarding speed (`0.78×`) and introduces mild fare leakage (`0.95×`).
- **Depot Mechanics**: Automatically support the entire fleet from the Harare depot, reducing fleet mechanical wear (`-8%` per active mechanic score) and adding up to `22%` additional repair cost discount stacking with the Maintenance Workshop.
- **Payroll & Overtime**: Shifts past `8.5h/day` accrue overtime pay (`14%` of daily wage per overtime hour) and faster fatigue (`7.2/hr` vs `4.4/hr`). Full company payroll settles automatically on daily rollover into `SimulationEngine.settleOperatingDay()`.

## 3. Save Schema V5 Migration
`src/game/persistence/serializer.ts` upgraded to `SAVE_SCHEMA_VERSION = 5` (`SaveSnapshotV5`), preserving `staffState` and enriched `employees` while migrating V1, V2, V3, and V4 saves seamlessly.

## 4. KE-VD1 UI & Responsive Mobile Controls
- Added `Staff` nav tab (`data-testid="nav-staff"`) with live open-incident alert badge.
- Staff drawer features 3 sub-tabs (`Roster`, `Recruit`, `Incidents`) plus a 4-cell Payroll Summary strip.
- Vehicle Inspector displays live driver/conductor fatigue, crew performance multipliers, and missing-crew warnings.
- Mobile navigation rail upgraded to clean horizontal scrolling (`390×844` and `360×800`) with zero horizontal page overflow.
