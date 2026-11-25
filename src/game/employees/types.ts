import type { SeededRngState } from '../simulation/prng';

export type EmployeeRole = 'driver' | 'conductor' | 'mechanic';

export type EmployeePersonality =
  | 'veteran'
  | 'hustler'
  | 'reckless'
  | 'newcomer'
  | 'loyal';

export type EmployeeTrait =
  | 'veteran'
  | 'hustler'
  | 'careful_driver'
  | 'reckless'
  | 'punctual'
  | 'lazy'
  | 'mechanic_ace'
  | 'passenger_favorite'
  | 'fuel_efficient'
  | 'unreliable'
  | 'night_owl'
  | 'peak_performer';

export type ShiftPattern = 'morning' | 'afternoon' | 'full_day' | 'night';

export type EmployeeStatus =
  | 'working'
  | 'available'
  | 'resting'
  | 'fatigued'
  | 'off_shift'
  | 'suspended';

export interface EmployeeAttributes {
  experience: number; // 0..100
  reliability: number; // 0..100
  drivingSkill: number; // 0..100
  discipline: number; // 0..100
  customerService: number; // 0..100
  loyalty: number; // 0..100
}

export interface Employee {
  id: string;
  fullName: string;
  role: EmployeeRole;
  personality: EmployeePersonality;
  traits: EmployeeTrait[];
  dailyWage: number;
  assignedVehicleId: string | null;
  shift: ShiftPattern;
  status: EmployeeStatus;
  fatigue: number; // 0..100
  morale: number; // 0..100
  hoursWorkedToday: number;
  overtimeHoursToday: number;
  hiredOnDay: number;
  attributes: EmployeeAttributes;
}

export interface StaffCandidate {
  candidateId: string;
  fullName: string;
  role: EmployeeRole;
  personality: EmployeePersonality;
  traits: EmployeeTrait[];
  dailyWage: number;
  recruitmentFee: number;
  preferredShift: ShiftPattern;
  attributes: EmployeeAttributes;
}

export type StaffIncidentKind =
  | 'fatigue_warning'
  | 'wage_dispute'
  | 'passenger_complaint'
  | 'late_arrival'
  | 'reckless_driving'
  | 'overtime_burnout';

export type IncidentSeverity = 'low' | 'medium' | 'high';

export interface StaffIncidentOption {
  id: string;
  label: string;
  cashCost: number;
  moraleDelta: number;
  fatigueDelta: number;
  reputationDelta: number;
  suspendShift?: boolean;
  wageRaiseDelta?: number;
}

export interface StaffIncident {
  id: string;
  employeeId: string;
  employeeName: string;
  vehicleId: string | null;
  kind: StaffIncidentKind;
  severity: IncidentSeverity;
  title: string;
  description: string;
  createdDay: number;
  createdTimeText: string;
  status: 'open' | 'resolved';
  resolutionNote?: string;
  options: StaffIncidentOption[];
}

export interface StaffSystemState {
  rngState: SeededRngState;
  nextEmployeeSeq: number;
  nextCandidateSeq: number;
  nextIncidentSeq: number;
  candidates: StaffCandidate[];
  incidents: StaffIncident[];
  lastCandidateRefreshDay: number;
  overtimePayAccruedToday: number;
  unpaidWageLiability: number;
  lastDailyPayrollTotal: number;
}

export interface VehicleCrewEffects {
  hasActiveDriver: boolean;
  hasActiveConductor: boolean;
  driverFatigued: boolean;
  speedMultiplier: number;
  fuelMultiplier: number;
  wearMultiplier: number;
  boardingSpeedMultiplier: number;
  fareCollectionMultiplier: number;
  depotRepairDiscountBonus: number;
  statusWarning: string | null;
}
