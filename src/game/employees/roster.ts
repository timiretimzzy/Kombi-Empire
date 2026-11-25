import type { Employee } from './types';

export function createInitialEmployees(): Employee[] {
  return [
    {
      id: 'emp-drv-1',
      fullName: 'Tendai Moyo',
      role: 'driver',
      personality: 'veteran',
      traits: ['veteran', 'fuel_efficient', 'punctual'],
      dailyWage: 34,
      assignedVehicleId: 'kombi-1',
      shift: 'full_day',
      status: 'working',
      fatigue: 12,
      morale: 80,
      hoursWorkedToday: 1.5,
      overtimeHoursToday: 0,
      hiredOnDay: 1,
      attributes: {
        experience: 84,
        reliability: 88,
        drivingSkill: 82,
        discipline: 79,
        customerService: 74,
        loyalty: 81,
      },
    },
    {
      id: 'emp-cnd-1',
      fullName: 'Farai Chikwanda',
      role: 'conductor',
      personality: 'hustler',
      traits: ['hustler', 'peak_performer'],
      dailyWage: 22,
      assignedVehicleId: 'kombi-1',
      shift: 'full_day',
      status: 'working',
      fatigue: 14,
      morale: 74,
      hoursWorkedToday: 1.5,
      overtimeHoursToday: 0,
      hiredOnDay: 1,
      attributes: {
        experience: 68,
        reliability: 74,
        drivingSkill: 20,
        discipline: 58,
        customerService: 86,
        loyalty: 64,
      },
    },
    {
      id: 'emp-drv-2',
      fullName: 'Tatenda Ndlovu',
      role: 'driver',
      personality: 'loyal',
      traits: ['careful_driver', 'punctual'],
      dailyWage: 28,
      assignedVehicleId: 'kombi-2',
      shift: 'full_day',
      status: 'working',
      fatigue: 10,
      morale: 86,
      hoursWorkedToday: 1.5,
      overtimeHoursToday: 0,
      hiredOnDay: 1,
      attributes: {
        experience: 71,
        reliability: 85,
        drivingSkill: 77,
        discipline: 84,
        customerService: 79,
        loyalty: 92,
      },
    },
    {
      id: 'emp-cnd-2',
      fullName: 'Rudo Mapfumo',
      role: 'conductor',
      personality: 'loyal',
      traits: ['passenger_favorite', 'punctual'],
      dailyWage: 20,
      assignedVehicleId: 'kombi-2',
      shift: 'full_day',
      status: 'working',
      fatigue: 10,
      morale: 88,
      hoursWorkedToday: 1.5,
      overtimeHoursToday: 0,
      hiredOnDay: 1,
      attributes: {
        experience: 62,
        reliability: 83,
        drivingSkill: 18,
        discipline: 88,
        customerService: 89,
        loyalty: 90,
      },
    },
    {
      id: 'emp-drv-3',
      fullName: 'Blessing Sibanda',
      role: 'driver',
      personality: 'reckless',
      traits: ['reckless', 'peak_performer'],
      dailyWage: 25,
      assignedVehicleId: 'kombi-3',
      shift: 'full_day',
      status: 'working',
      fatigue: 16,
      morale: 68,
      hoursWorkedToday: 1.5,
      overtimeHoursToday: 0,
      hiredOnDay: 1,
      attributes: {
        experience: 64,
        reliability: 72,
        drivingSkill: 61,
        discipline: 52,
        customerService: 68,
        loyalty: 66,
      },
    },
    {
      id: 'emp-cnd-3',
      fullName: 'Nyasha Gondo',
      role: 'conductor',
      personality: 'newcomer',
      traits: ['punctual'],
      dailyWage: 17,
      assignedVehicleId: 'kombi-3',
      shift: 'full_day',
      status: 'working',
      fatigue: 11,
      morale: 76,
      hoursWorkedToday: 1.5,
      overtimeHoursToday: 0,
      hiredOnDay: 1,
      attributes: {
        experience: 42,
        reliability: 76,
        drivingSkill: 15,
        discipline: 80,
        customerService: 82,
        loyalty: 75,
      },
    },
  ];
}

export function getStaffDailyWages(
  employees: readonly Employee[],
  vehicleId: string
): { driverWage: number; conductorWage: number; totalWage: number } {
  let driverWage = 0;
  let conductorWage = 0;
  for (const emp of employees) {
    if (emp.assignedVehicleId === vehicleId) {
      if (emp.role === 'driver') driverWage += emp.dailyWage;
      else if (emp.role === 'conductor') conductorWage += emp.dailyWage;
    }
  }
  return {
    driverWage,
    conductorWage,
    totalWage: driverWage + conductorWage,
  };
}
