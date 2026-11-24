export type EmployeeRole = 'driver' | 'conductor';

export type EmployeePersonality =
  | 'veteran'
  | 'hustler'
  | 'reckless'
  | 'newcomer'
  | 'loyal';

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
  dailyWage: number;
  assignedVehicleId: string | null;
  attributes: EmployeeAttributes;
}
