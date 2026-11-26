import { roundCurrency } from '../economy/finance';
import type { HarareMapData } from '../simulation/harareMap';
import {
  getStructureDefinition,
  getStructureTotalBuildCost,
  RANK_LEVEL_SPECS,
  type StructureDefinition,
} from './catalog';

export type ConstructionState =
  | 'planned'
  | 'under_construction'
  | 'operational'
  | 'damaged'
  | 'under_repair';

export type RotationDeg = 0 | 90 | 180 | 270;

export interface PlacedStructure {
  instanceId: string;
  structureId: string;
  gridX: number;
  gridY: number;
  rotationDeg: RotationDeg;
  level: number;
  state: ConstructionState;
  /** 0..1 progress while in 'under_construction' */
  constructionProgress: number;
  condition: number; // 0..100
}

export interface PlacementValidationResult {
  valid: boolean;
  reason?: string;
  totalCost: number;
  occupiedCells: { x: number; y: number }[];
}

export interface ConstructionAggregateBonuses {
  extraQueueCapacity: number;
  extraBoardingSpeed: number;
  dailyPassiveRevenue: number;
  repairDiscountRatio: number;
  fuelDiscountRatio: number;
  wearReductionRatio: number;
  crewMoraleDailyBonus: number;
  dailyReputationPolish: number;
  extraFleetParking: number;
  totalDailyMaintenance: number;
  hasMaintenanceWorkshop: boolean;
}

export function getRotatedFootprint(
  def: Pick<StructureDefinition, 'footprintWidth' | 'footprintDepth'>,
  rotationDeg: RotationDeg
): { width: number; depth: number } {
  if (rotationDeg === 90 || rotationDeg === 270) {
    return { width: def.footprintDepth, depth: def.footprintWidth };
  }
  return { width: def.footprintWidth, depth: def.footprintDepth };
}

export function getFootprintCells(
  gridX: number,
  gridY: number,
  width: number,
  depth: number
): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  for (let dy = 0; dy < depth; dy += 1) {
    for (let dx = 0; dx < width; dx += 1) {
      cells.push({ x: gridX + dx, y: gridY + dy });
    }
  }
  return cells;
}

/**
 * Computes the static obstacle tiles occupied by existing Harare city buildings and the Central Rank.
 * Trees, lamps, and open civic park/market edges remain available or explicitly checked.
 */
export function buildStaticObstacleSet(map: HarareMapData): Set<string> {
  const blocked = new Set<string>();

  // Reserve Central Kombi Rank footprint (x=5..11, y=6..7) + Rank approach plaza
  for (let y = 6; y <= 7; y += 1) {
    for (let x = 5; x <= 11; x += 1) {
      blocked.add(`${x},${y}`);
    }
  }

  // Reserve existing hero & perimeter buildings
  const blockingKinds = new Set([
    'cbd_tower',
    'commercial_shop',
    'auto_spares',
    'bakery_cafe',
    'mobile_money_kiosk',
    'residential_flat',
    'rank_canopy',
    'marshal_booth',
    'market_stall',
  ]);

  for (const s of map.structures) {
    if (!blockingKinds.has(s.kind)) continue;
    const minX = Math.floor(s.x);
    const minY = Math.floor(s.y);
    const maxX = Math.floor(s.x + s.width - 0.05);
    const maxY = Math.floor(s.y + s.depth - 0.05);
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        blocked.add(`${x},${y}`);
      }
    }
  }

  return blocked;
}

export function buildDynamicOccupancySet(
  placedStructures: readonly PlacedStructure[],
  excludeInstanceId?: string
): Set<string> {
  const occupied = new Set<string>();
  for (const inst of placedStructures) {
    if (excludeInstanceId && inst.instanceId === excludeInstanceId) continue;
    const def = getStructureDefinition(inst.structureId);
    if (!def) continue;
    const { width, depth } = getRotatedFootprint(def, inst.rotationDeg);
    for (const c of getFootprintCells(inst.gridX, inst.gridY, width, depth)) {
      occupied.add(`${c.x},${c.y}`);
    }
  }
  return occupied;
}

/**
 * Pure, rendering-independent placement validation for the World Construction System.
 */
export function validateStructurePlacement(params: {
  map: HarareMapData;
  placedStructures: readonly PlacedStructure[];
  structureId: string;
  gridX: number;
  gridY: number;
  rotationDeg: RotationDeg;
  availableCash: number;
}): PlacementValidationResult {
  const {
    map,
    placedStructures,
    structureId,
    gridX,
    gridY,
    rotationDeg,
    availableCash,
  } = params;

  const def = getStructureDefinition(structureId);
  if (!def) {
    return { valid: false, reason: 'Unknown structure.', totalCost: 0, occupiedCells: [] };
  }

  const totalCost = getStructureTotalBuildCost(def);
  const { width, depth } = getRotatedFootprint(def, rotationDeg);
  const cells = getFootprintCells(Math.floor(gridX), Math.floor(gridY), width, depth);

  // 1. Map bounds check
  for (const c of cells) {
    if (c.x < 1 || c.y < 1 || c.x >= map.gridSize - 1 || c.y >= map.gridSize - 1) {
      return {
        valid: false,
        reason: 'Outside buildable Harare district boundary.',
        totalCost,
        occupiedCells: cells,
      };
    }
  }

  // 2. Ground compatibility check (forbid roads & rank apron)
  for (const c of cells) {
    const ground = map.tiles[c.y]?.[c.x];
    if (!ground || !def.allowedGroundTypes.includes(ground)) {
      const isRoad =
        ground === 'road_h' ||
        ground === 'road_v' ||
        ground === 'road_minor_h' ||
        ground === 'road_minor_v' ||
        ground === 'road_cross' ||
        ground === 'rank_apron';
      return {
        valid: false,
        reason: `Cannot build on ${isRoad ? 'roadway or rank apron' : ground}.`,
        totalCost,
        occupiedCells: cells,
      };
    }
  }

  // 3. Static obstacle & existing building collision
  const staticBlocked = buildStaticObstacleSet(map);
  for (const c of cells) {
    if (staticBlocked.has(`${c.x},${c.y}`)) {
      return {
        valid: false,
        reason: 'Footprint overlaps an existing building or rank structure.',
        totalCost,
        occupiedCells: cells,
      };
    }
  }

  // 4. Dynamic player structure collision
  const dynamicBlocked = buildDynamicOccupancySet(placedStructures);
  for (const c of cells) {
    if (dynamicBlocked.has(`${c.x},${c.y}`)) {
      return {
        valid: false,
        reason: 'Space is already occupied by another player structure.',
        totalCost,
        occupiedCells: cells,
      };
    }
  }

  // 5. Available funds check
  if (availableCash < totalCost) {
    return {
      valid: false,
      reason: `Insufficient funds: need $${totalCost}, have $${availableCash.toFixed(0)}.`,
      totalCost,
      occupiedCells: cells,
    };
  }

  return { valid: true, totalCost, occupiedCells: cells };
}

export function tickStructuresConstruction(
  placedStructures: PlacedStructure[],
  dtSimMinutes: number
): PlacedStructure[] {
  const newlyCompleted: PlacedStructure[] = [];
  if (dtSimMinutes <= 0) return newlyCompleted;

  for (const inst of placedStructures) {
    if (inst.state !== 'under_construction') continue;
    const def = getStructureDefinition(inst.structureId);
    const duration = Math.max(1, def?.buildDurationSimMinutes ?? 15);
    inst.constructionProgress = Math.min(
      1,
      inst.constructionProgress + dtSimMinutes / duration
    );
    if (inst.constructionProgress >= 1) {
      inst.constructionProgress = 1;
      inst.state = 'operational';
      newlyCompleted.push(inst);
    }
  }
  return newlyCompleted;
}

export function computeConstructionBonuses(
  placedStructures: readonly PlacedStructure[]
): ConstructionAggregateBonuses {
  let extraQueueCapacity = 0;
  let extraBoardingSpeed = 0;
  let dailyPassiveRevenue = 0;
  let repairDiscountRatio = 0;
  let fuelDiscountRatio = 0;
  let wearReductionRatio = 0;
  let crewMoraleDailyBonus = 0;
  let dailyReputationPolish = 0;
  let extraFleetParking = 0;
  let totalDailyMaintenance = 0;
  let hasMaintenanceWorkshop = false;

  for (const inst of placedStructures) {
    if (inst.state !== 'operational') continue;
    const def = getStructureDefinition(inst.structureId);
    if (!def) continue;
    const lvlSpec =
      def.levels.find((l) => l.level === inst.level) ?? def.levels[0];
    if (!lvlSpec) continue;

    extraQueueCapacity += lvlSpec.queueCapacityBonus ?? 0;
    extraBoardingSpeed += lvlSpec.boardingSpeedBonus ?? 0;
    dailyPassiveRevenue += lvlSpec.dailyPassiveRevenue ?? 0;
    repairDiscountRatio = Math.max(
      repairDiscountRatio,
      lvlSpec.repairDiscountRatio ?? 0
    );
    fuelDiscountRatio = Math.max(
      fuelDiscountRatio,
      lvlSpec.fuelDiscountRatio ?? 0
    );
    wearReductionRatio = Math.max(
      wearReductionRatio,
      lvlSpec.wearReductionRatio ?? 0
    );
    crewMoraleDailyBonus += lvlSpec.crewMoraleDailyBonus ?? 0;
    dailyReputationPolish += lvlSpec.dailyReputationPolish ?? 0;
    extraFleetParking += lvlSpec.fleetParkingBonus ?? 0;
    totalDailyMaintenance += lvlSpec.dailyMaintenance;

    if (inst.structureId === 'maintenance_workshop' || inst.structureId === 'depot_hub') {
      hasMaintenanceWorkshop = true;
    }
  }

  return {
    extraQueueCapacity,
    extraBoardingSpeed: Number(extraBoardingSpeed.toFixed(3)),
    dailyPassiveRevenue: roundCurrency(dailyPassiveRevenue),
    repairDiscountRatio: Math.min(0.5, repairDiscountRatio),
    fuelDiscountRatio: Math.min(0.35, fuelDiscountRatio),
    wearReductionRatio: Math.min(0.3, wearReductionRatio),
    crewMoraleDailyBonus: Math.min(12, crewMoraleDailyBonus),
    dailyReputationPolish: Number(Math.min(4, dailyReputationPolish).toFixed(2)),
    extraFleetParking,
    totalDailyMaintenance: roundCurrency(totalDailyMaintenance),
    hasMaintenanceWorkshop,
  };
}

export function getNextRankUpgradeSpec(currentLevel: 1 | 2 | 3) {
  if (currentLevel === 1) return RANK_LEVEL_SPECS[2];
  if (currentLevel === 2) return RANK_LEVEL_SPECS[3];
  return null;
}
