# 13 — Reusable World Construction System (`KE-D1`)

## 1. Architectural Mandate
**Kombi Empire** is a 3D transport & property-development tycoon. Everything the player builds or upgrades—from a passenger shelter or maintenance workshop to a Level 3 Harare Transport Terminal—must run on a single **reusable, rendering-independent construction framework** (`src/game/construction/`).

## 2. Core Data Model (`src/game/construction/`)
- **Structure Definition (`StructureDefinition`):** Stored in the central catalog (`src/game/construction/catalog.ts`), defining:
  - `id`, `name`, `category` (`transport`, `business`, `operations`, `passenger`, `security`, `decoration`)
  - `footprintWidth`, `footprintDepth` (in grid tiles; swaps cleanly on `90° / 270°` rotation)
  - `acquisitionCost`, `constructionCost`, `dailyMaintenanceCost`, `buildDurationSimMinutes`
  - `allowedGroundTypes` (e.g., `sidewalk`, `plaza`, `grass`, `market_ground` — strictly forbidding roads & rank aprons!)
  - `maxLevel`, `upgradeLevels[]` (cost, model reference, visual modules, gameplay effects)
  - `canRelocate`, `canDemolish`, `demolishRefundRatio`
- **Placed Structure Instance (`PlacedStructure`):**
  - `instanceId`, `structureId`, `gridX`, `gridY`, `rotationDeg` (`0 | 90 | 180 | 270`)
  - `level` (`1..maxLevel`)
  - `state`: `'planned' | 'under_construction' | 'operational' | 'damaged' | 'under_repair'`
  - `constructionProgress` (`0..1`)
  - `condition` (`0..100`)

## 3. Placement Validation Rules (Pure Simulation — Zero Three.js)
`validateStructurePlacement(state, structureId, gridX, gridY, rotationDeg)` deterministically checks:
1. **Map Bounds:** Entire rotated footprint lies within `[1 .. gridSize-2]`.
2. **Ground Compatibility:** Every covered tile matches `allowedGroundTypes` (never overlaps asphalt roads `road_h`, `road_v`, `road_cross`, or `rank_apron`).
3. **Static Map Obstacles:** Never overlaps existing static city buildings or landmark footprints.
4. **Dynamic Structure Occupancy:** Never overlaps any already-placed player structure footprint.
5. **Financial Check:** Available company cash covers `acquisitionCost + constructionCost`.

## 4. Construction Lifecycle & Visual States
```mermaid
flowchart LR
    P["Placement Preview<br/>3D Ghost (Green Valid / Red Invalid)<br/>Rotate R · Cost Readout"] -->|Confirm & Deduct Cash| UC["Under Construction<br/>3D Scaffolding, Orange Safety Cones & Barricades"]
    UC -->|Sim Clock Advances| OP["Operational<br/>Full 3D Structure GLB Appears<br/>Gameplay Effects Active"]
    OP -->|Upgrade Cash Deducted| UP["Upgraded Level (L2 / L3)<br/>Modular 3D Additions Appear"]
    OP -->|Demolish| DEM["Removed & Partial Refund Credited"]
```

## 5. Central Kombi Rank 3-Level Modular Progression
The Harare Central Commuter Rank uses the exact same modular upgrade architecture:
- **Level 1 — Basic Informal Rank (Starter):** Raised concrete loading strip, painted bays, basic marshal kiosk, minimal wooden shelter post, `maxQueueCapacity = 30`, `boardingSpeedMultiplier = 1.0×`.
- **Level 2 — Established Covered Rank (`$1,200`):** Adds full bolted steel-truss corrugated terracotta canopy over all 3 bays, overhead `HARARE CENTRAL KOMBI RANK` gantry signage, tubular steel passenger queue railings, commuter benches, and municipal waste bins (`maxQueueCapacity = 54`, `boardingSpeedMultiplier = 1.35×`, `+5` reputation).
- **Level 3 — Major Harare Transport Terminal (`$2,800`):** Physically transforms and expands the hub—adding architectural curved/white terminal wing canopies, extended bay lighting towers, expanded modern terminal administration building, security gatehouse & barriers, commercial commuter kiosks, and landscaped waiting plaza (`maxQueueCapacity = 88`, `boardingSpeedMultiplier = 1.75×`, `+10` reputation).
