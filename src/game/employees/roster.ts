import type { Employee } from './types';

export function createInitialEmployees(): Employee[] {
  return [
    {
      id: 'emp-drv-1',
      fullName: 'Tendai Moyo',
      role: 'driver',
      personality: 'veteran',
      dailyWage: 34,
      assignedVehicleId: 'kombi-1',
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
      dailyWage: 22,
      assignedVehicleId: 'kombi-1',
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
      dailyWage: 28,
      assignedVehicleId: 'kombi-2',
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
      dailyWage: 20,
      assignedVehicleId: 'kombi-2',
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
      dailyWage: 25,
      assignedVehicleId: 'kombi-3',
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
      dailyWage: 17,
      assignedVehicleId: 'kombi-3',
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
      else conductorWage += emp.dailyWage;
    }
  }
  return {
    driverWage,
    conductorWage,
    totalWage: driverWage + conductorWage,
  };
}
