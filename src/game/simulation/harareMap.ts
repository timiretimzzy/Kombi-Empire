import type { GridPoint, PedestrianAgent } from './types';

export type TileGroundType =
  | 'grass'
  | 'red_earth'
  | 'sidewalk'
  | 'road_h'
  | 'road_v'
  | 'road_minor_h'
  | 'road_minor_v'
  | 'road_cross'
  | 'rank_apron'
  | 'plaza'
  | 'market_ground';

export type BuildingKind =
  | 'cbd_tower'
  | 'commercial_shop'
  | 'auto_spares'
  | 'bakery_cafe'
  | 'mobile_money_kiosk'
  | 'residential_flat'
  | 'rank_canopy'
  | 'marshal_booth'
  | 'market_stall'
  | 'vendor_umbrella'
  | 'bus_shelter'
  | 'billboard'
  | 'jacaranda_tree'
  | 'acacia_tree'
  | 'street_lamp';

export interface WorldStructure {
  id: string;
  kind: BuildingKind;
  x: number;
  y: number;
  width: number;
  depth: number;
  heightPx: number;
  label?: string;
  sublabel?: string;
  wallColor?: string;
  roofColor?: string;
  accentColor?: string;
  selectable?: boolean;
  rankId?: string;
}

export interface RoadFeature {
  kind:
    | 'zebra_h'
    | 'zebra_v'
    | 'speed_hump_h'
    | 'speed_hump_v'
    | 'road_sign'
    | 'terminal_stop';
  x: number;
  y: number;
  label?: string;
}

export interface HarareMapData {
  gridSize: number;
  tiles: TileGroundType[][];
  structures: WorldStructure[];
  roadFeatures: RoadFeature[];
}

export const HARARE_GRID_SIZE = 18;

export function createHarareMap(): HarareMapData {
  const size = HARARE_GRID_SIZE;
  const tiles: TileGroundType[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 'grass' as TileGroundType)
  );

  // 1. Subtle Harare red-earth verges around outer blocks
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (x <= 1 || x >= 16 || y <= 1 || y >= 16) {
        tiles[y][x] = (x + y) % 3 === 0 ? 'red_earth' : 'grass';
      } else {
        tiles[y][x] = 'sidewalk';
      }
    }
  }

  // 2. Central Civic Park (jacaranda grove & grass)
  for (let y = 10; y <= 12; y += 1) {
    for (let x = 9; x <= 12; x += 1) {
      tiles[y][x] = 'grass';
    }
  }

  // 3. Mbare Musika Open-Air Market Courtyard
  for (let y = 9; y <= 12; y += 1) {
    for (let x = 4; x <= 8; x += 1) {
      tiles[y][x] = 'market_ground';
    }
  }

  // 4. Central Commuter Rank Platform Plaza
  for (let y = 6; y <= 7; y += 1) {
    for (let x = 6; x <= 11; x += 1) {
      tiles[y][x] = 'plaza';
    }
  }

  // 5. Interconnected 5-Corridor Harare Asphalt Road Network (KE-D2)
  // Major Horizontal Arterials:
  //  - y=3: Samora Machel Ave (x=3..14)
  //  - y=8: Bulawayo Rd -> Jason Moyo / Central Rank Apron -> Seke Link (x=1..16)
  //  - y=14: Willowvale Rd -> Simon Mazorodze (Mbare) -> Chitungwiza Rd (x=1..16)
  for (let x = 3; x <= 14; x += 1) {
    tiles[3][x] = 'road_h';
  }
  for (let x = 1; x <= 16; x += 1) {
    tiles[8][x] = x >= 6 && x <= 11 ? 'rank_apron' : 'road_h';
    tiles[14][x] = 'road_h';
  }

  // Major Vertical Arterials:
  //  - x=3: Chinhoyi St (y=3..14)
  //  - x=14: Julius Nyerere Way (y=3..14)
  //  - x=16: Seke Highway (y=8..14, Chitungwiza arterial)
  for (let y = 3; y <= 14; y += 1) {
    tiles[y][3] = 'road_v';
    tiles[y][14] = 'road_v';
  }
  for (let y = 8; y <= 14; y += 1) {
    tiles[y][16] = 'road_v';
  }

  // Minor District Connector Streets (visually distinct road class):
  //  - Avondale North Collector: x=9 (y=1..3), y=1 (x=9..14), x=14 (y=1..3)
  for (let y = 1; y <= 3; y += 1) {
    tiles[y][9] = 'road_minor_v';
    tiles[y][14] = 'road_minor_v';
  }
  for (let x = 9; x <= 14; x += 1) {
    tiles[1][x] = 'road_minor_h';
  }

  //  - Warren Park West Collector: y=3 (x=1..3), x=1 (y=3..8)
  for (let x = 1; x <= 3; x += 1) {
    tiles[3][x] = 'road_minor_h';
  }
  for (let y = 3; y <= 8; y += 1) {
    tiles[y][1] = 'road_minor_v';
  }

  //  - Glen View South-West Collector & Turnaround Loop: x=1 (y=8..16), y=16 (x=1..3), x=3 (y=14..16)
  for (let y = 8; y <= 16; y += 1) {
    tiles[y][1] = 'road_minor_v';
  }
  for (let x = 1; x <= 3; x += 1) {
    tiles[16][x] = 'road_minor_h';
  }
  for (let y = 14; y <= 16; y += 1) {
    tiles[y][3] = 'road_minor_v';
  }

  //  - Chitungwiza South-East Makoni Turnaround Loop: x=16 (y=14..16), y=16 (x=14..16), x=14 (y=14..16)
  for (let y = 14; y <= 16; y += 1) {
    tiles[y][16] = 'road_minor_v';
    tiles[y][14] = 'road_minor_v';
  }
  for (let x = 14; x <= 16; x += 1) {
    tiles[16][x] = 'road_minor_h';
  }

  // All Connected Intersections & Corner Junctions
  const intersections: GridPoint[] = [
    { x: 1, y: 3 },
    { x: 3, y: 3 },
    { x: 9, y: 3 },
    { x: 14, y: 3 },
    { x: 9, y: 1 },
    { x: 14, y: 1 },
    { x: 1, y: 8 },
    { x: 3, y: 8 },
    { x: 14, y: 8 },
    { x: 16, y: 8 },
    { x: 1, y: 14 },
    { x: 3, y: 14 },
    { x: 14, y: 14 },
    { x: 16, y: 14 },
    { x: 1, y: 16 },
    { x: 3, y: 16 },
    { x: 14, y: 16 },
    { x: 16, y: 16 },
  ];
  for (const pt of intersections) {
    tiles[pt.y][pt.x] = 'road_cross';
  }

  // 6. Contemporary Harare Buildings, Rank Canopy, Market Stalls, Foliage & Street Furniture
  const structures: WorldStructure[] = [
    // --- CBD Skyline & North-Central Commercial Block (y = 4..7) ---
    {
      id: 'bldg-cbd-tower',
      kind: 'cbd_tower',
      x: 7,
      y: 4,
      width: 3,
      depth: 2,
      heightPx: 118,
      label: 'ZAMBEZI HOUSE',
      sublabel: 'Harare CBD',
      wallColor: '#DEC9A6',
      roofColor: '#2A3B54',
      accentColor: '#B84A32',
    },
    {
      id: 'bldg-shop-west',
      kind: 'commercial_shop',
      x: 4,
      y: 4,
      width: 2,
      depth: 2,
      heightPx: 54,
      label: 'CHINHOYI HARDWARE',
      wallColor: '#C45B3E',
      roofColor: '#3A4658',
      accentColor: '#D98A2B',
    },
    {
      id: 'bldg-bakery',
      kind: 'bakery_cafe',
      x: 4,
      y: 6,
      width: 1.5,
      depth: 1.5,
      heightPx: 38,
      label: 'SUNRISE BAKERY',
      wallColor: '#E5CFA8',
      roofColor: '#2D6A4F',
      accentColor: '#D98A2B',
    },
    {
      id: 'bldg-spares',
      kind: 'auto_spares',
      x: 11.4,
      y: 4,
      width: 2,
      depth: 2,
      heightPx: 46,
      label: 'HIACE SPARES & TYRES',
      wallColor: '#D5C4A1',
      roofColor: '#B84A32',
      accentColor: '#132036',
    },
    {
      id: 'bldg-kiosk-ecocash',
      kind: 'mobile_money_kiosk',
      x: 12.1,
      y: 6.2,
      width: 1.1,
      depth: 1.1,
      heightPx: 26,
      label: 'AIRTIME & CASH',
      wallColor: '#F5EFE0',
      roofColor: '#2D6A4F',
      accentColor: '#D98A2B',
    },

    // --- THE CENTERPIECE: Mbare–CBD Central Commuter Rank (selectable!) ---
    {
      id: 'rank-central-canopy',
      kind: 'rank_canopy',
      x: 6.2,
      y: 6.1,
      width: 5.2,
      depth: 1.4,
      heightPx: 44,
      label: 'CENTRAL KOMBI RANK',
      sublabel: 'BAYS 1 · 2 · 3',
      wallColor: '#23344F',
      roofColor: '#B84A32',
      accentColor: '#D98A2B',
      selectable: true,
      rankId: 'rank-harare-central',
    },
    {
      id: 'rank-marshal-booth',
      kind: 'marshal_booth',
      x: 5.3,
      y: 6.6,
      width: 0.75,
      depth: 0.75,
      heightPx: 24,
      label: 'MARSHAL',
      wallColor: '#F2E7CF',
      roofColor: '#132036',
      accentColor: '#D98A2B',
      selectable: true,
      rankId: 'rank-harare-central',
    },

    // --- Mbare Musika Open-Air Market (South-West Inner Block, y = 9..12) ---
    {
      id: 'mkt-stall-1',
      kind: 'market_stall',
      x: 4.5,
      y: 9.6,
      width: 1.4,
      depth: 0.9,
      heightPx: 20,
      roofColor: '#D98A2B',
      accentColor: '#2D6A4F',
    },
    {
      id: 'mkt-stall-2',
      kind: 'market_stall',
      x: 6.4,
      y: 9.6,
      width: 1.4,
      depth: 0.9,
      heightPx: 20,
      roofColor: '#B84A32',
      accentColor: '#F9F5EB',
    },
    {
      id: 'mkt-stall-3',
      kind: 'market_stall',
      x: 4.5,
      y: 11.4,
      width: 1.4,
      depth: 0.9,
      heightPx: 20,
      roofColor: '#2D6A4F',
      accentColor: '#E8D8B9',
    },
    {
      id: 'mkt-stall-4',
      kind: 'market_stall',
      x: 6.4,
      y: 11.4,
      width: 1.4,
      depth: 0.9,
      heightPx: 20,
      roofColor: '#D98A2B',
      accentColor: '#132036',
    },
    {
      id: 'umb-1',
      kind: 'vendor_umbrella',
      x: 5.7,
      y: 10.6,
      width: 0.7,
      depth: 0.7,
      heightPx: 18,
      roofColor: '#D98A2B',
      accentColor: '#F9F5EB',
    },
    {
      id: 'umb-2',
      kind: 'vendor_umbrella',
      x: 7.7,
      y: 10.7,
      width: 0.7,
      depth: 0.7,
      heightPx: 18,
      roofColor: '#2D6A4F',
      accentColor: '#F9F5EB',
    },
    {
      id: 'umb-3',
      kind: 'vendor_umbrella',
      x: 4.6,
      y: 12.6,
      width: 0.7,
      depth: 0.7,
      heightPx: 18,
      roofColor: '#B84A32',
      accentColor: '#E8D8B9',
    },
    {
      id: 'bus-shelter-south',
      kind: 'bus_shelter',
      x: 8.6,
      y: 13.05,
      width: 1.4,
      depth: 0.6,
      heightPx: 22,
      label: 'MBARE STOP',
      roofColor: '#132036',
      accentColor: '#D98A2B',
    },

    // --- Billboards & Harare Street Signage ---
    {
      id: 'billboard-cbd',
      kind: 'billboard',
      x: 10.9,
      y: 10.1,
      width: 1.5,
      depth: 0.4,
      heightPx: 36,
      label: 'KOMBI EMPIRE',
      sublabel: 'HARARE EXPRESS',
      wallColor: '#132036',
      accentColor: '#D98A2B',
    },
    {
      id: 'billboard-north',
      kind: 'billboard',
      x: 10.4,
      y: 2.0,
      width: 1.4,
      depth: 0.4,
      heightPx: 34,
      label: 'SAMORA AVE',
      sublabel: 'CBD CORRIDOR',
      wallColor: '#2D6A4F',
      accentColor: '#F9F5EB',
    },

    // --- Outer Harare Framing Buildings (North, West, East, South Perimeters) ---
    {
      id: 'bldg-north-flat-1',
      kind: 'residential_flat',
      x: 4.2,
      y: 0.8,
      width: 2.2,
      depth: 1.6,
      heightPx: 62,
      wallColor: '#E3D0AE',
      roofColor: '#B84A32',
      accentColor: '#2D6A4F',
    },
    {
      id: 'bldg-north-flat-2',
      kind: 'commercial_shop',
      x: 7.4,
      y: 0.9,
      width: 2.3,
      depth: 1.5,
      heightPx: 50,
      label: 'AVONDALE PLAZA',
      wallColor: '#D7C09E',
      roofColor: '#2C3E55',
      accentColor: '#D98A2B',
    },
    {
      id: 'bldg-north-flat-3',
      kind: 'residential_flat',
      x: 12.6,
      y: 0.9,
      width: 2.1,
      depth: 1.5,
      heightPx: 58,
      wallColor: '#C86043',
      roofColor: '#293950',
      accentColor: '#E8D8B9',
    },
    {
      id: 'bldg-west-1',
      kind: 'commercial_shop',
      x: 0.7,
      y: 4.5,
      width: 1.6,
      depth: 2.1,
      heightPx: 46,
      label: 'KOPJE TRADERS',
      wallColor: '#DFC9A4',
      roofColor: '#B84A32',
      accentColor: '#2D6A4F',
    },
    {
      id: 'bldg-west-2',
      kind: 'residential_flat',
      x: 0.7,
      y: 9.6,
      width: 1.6,
      depth: 2.4,
      heightPx: 56,
      wallColor: '#C55A3E',
      roofColor: '#36465C',
      accentColor: '#D98A2B',
    },
    {
      id: 'bldg-east-1',
      kind: 'cbd_tower',
      x: 15.2,
      y: 4.6,
      width: 1.8,
      depth: 2.1,
      heightPx: 86,
      label: 'NYERERE PLAZA',
      wallColor: '#DFD2BA',
      roofColor: '#1E2E47',
      accentColor: '#2D6A4F',
    },
    {
      id: 'bldg-east-2',
      kind: 'commercial_shop',
      x: 15.2,
      y: 10.2,
      width: 1.7,
      depth: 2.1,
      heightPx: 44,
      label: 'EASTGATE CAFE',
      wallColor: '#E4CFA8',
      roofColor: '#B84A32',
      accentColor: '#D98A2B',
    },
    {
      id: 'bldg-south-1',
      kind: 'commercial_shop',
      x: 5.5,
      y: 15.3,
      width: 2.2,
      depth: 1.6,
      heightPx: 42,
      label: 'MBARE WHOLESALE',
      wallColor: '#C96344',
      roofColor: '#2E3D52',
      accentColor: '#D98A2B',
    },
    {
      id: 'bldg-south-2',
      kind: 'residential_flat',
      x: 10.2,
      y: 15.3,
      width: 2.2,
      depth: 1.6,
      heightPx: 48,
      wallColor: '#E1CCA8',
      roofColor: '#2D6A4F',
      accentColor: '#B84A32',
    },

    // --- Signature Harare Jacaranda (Purple Bloom) & Acacia / Msasa Trees ---
    { id: 'tree-jac-1', kind: 'jacaranda_tree', x: 9.5, y: 10.3, width: 0.9, depth: 0.9, heightPx: 34 },
    { id: 'tree-jac-2', kind: 'jacaranda_tree', x: 11.7, y: 10.7, width: 0.9, depth: 0.9, heightPx: 36 },
    { id: 'tree-jac-3', kind: 'jacaranda_tree', x: 10.3, y: 12.1, width: 0.9, depth: 0.9, heightPx: 32 },
    { id: 'tree-jac-4', kind: 'jacaranda_tree', x: 1.8, y: 1.8, width: 0.9, depth: 0.9, heightPx: 34 },
    { id: 'tree-jac-5', kind: 'jacaranda_tree', x: 15.7, y: 1.8, width: 0.9, depth: 0.9, heightPx: 35 },
    { id: 'tree-jac-6', kind: 'jacaranda_tree', x: 1.5, y: 15.4, width: 0.9, depth: 0.9, heightPx: 33 },
    { id: 'tree-aca-1', kind: 'acacia_tree', x: 12.4, y: 12.2, width: 0.9, depth: 0.9, heightPx: 30 },
    { id: 'tree-aca-2', kind: 'acacia_tree', x: 6.3, y: 4.5, width: 0.85, depth: 0.85, heightPx: 28 },
    { id: 'tree-aca-3', kind: 'acacia_tree', x: 10.6, y: 4.6, width: 0.85, depth: 0.85, heightPx: 28 },
    { id: 'tree-aca-4', kind: 'acacia_tree', x: 15.6, y: 15.5, width: 0.9, depth: 0.9, heightPx: 31 },
    { id: 'tree-aca-5', kind: 'acacia_tree', x: 8.6, y: 15.6, width: 0.85, depth: 0.85, heightPx: 29 },

    // --- Street Lamps ---
    { id: 'lamp-1', kind: 'street_lamp', x: 5.5, y: 7.45, width: 0.25, depth: 0.25, heightPx: 28 },
    { id: 'lamp-2', kind: 'street_lamp', x: 12.2, y: 7.45, width: 0.25, depth: 0.25, heightPx: 28 },
    { id: 'lamp-3', kind: 'street_lamp', x: 3.6, y: 3.6, width: 0.25, depth: 0.25, heightPx: 28 },
    { id: 'lamp-4', kind: 'street_lamp', x: 13.5, y: 3.6, width: 0.25, depth: 0.25, heightPx: 28 },
    { id: 'lamp-5', kind: 'street_lamp', x: 3.6, y: 13.5, width: 0.25, depth: 0.25, heightPx: 28 },
    { id: 'lamp-6', kind: 'street_lamp', x: 13.5, y: 13.5, width: 0.25, depth: 0.25, heightPx: 28 },
  ];

  const roadFeatures: RoadFeature[] = [
    { kind: 'zebra_h', x: 4.4, y: 8 },
    { kind: 'zebra_h', x: 12.7, y: 8 },
    { kind: 'zebra_h', x: 6.5, y: 3 },
    { kind: 'zebra_h', x: 11.8, y: 3 },
    { kind: 'zebra_h', x: 6.2, y: 14 },
    { kind: 'zebra_h', x: 11.4, y: 14 },
    { kind: 'zebra_v', x: 3, y: 5.6 },
    { kind: 'zebra_v', x: 3, y: 11.2 },
    { kind: 'zebra_v', x: 14, y: 5.6 },
    { kind: 'zebra_v', x: 14, y: 11.2 },
    { kind: 'zebra_v', x: 16, y: 11.2 },
    { kind: 'speed_hump_h', x: 5.3, y: 8 },
    { kind: 'speed_hump_h', x: 11.9, y: 8 },
    { kind: 'road_sign', x: 5.8, y: 8.65, label: 'RANK ENTRY' },
    { kind: 'road_sign', x: 12.2, y: 8.65, label: 'CBD EXIT' },
    // 5 Corridor District Terminal Stops (KE-D2)
    { kind: 'terminal_stop', x: 8.5, y: 14.5, label: 'MBARE MUSIKA' },
    { kind: 'terminal_stop', x: 1.5, y: 14.5, label: 'GLEN VIEW' },
    { kind: 'terminal_stop', x: 16.5, y: 14.5, label: 'CHITUNGWIZA' },
    { kind: 'terminal_stop', x: 1.5, y: 6.0, label: 'WARREN PARK' },
    { kind: 'terminal_stop', x: 9.5, y: 1.5, label: 'AVONDALE' },
  ];

  return {
    gridSize: size,
    tiles,
    structures,
    roadFeatures,
  };
}

const SHIRT_PALETTE = [
  '#D98A2B',
  '#2D6A4F',
  '#B84A32',
  '#F5EFE0',
  '#3A6B9F',
  '#E0A43B',
  '#7F4F8C',
  '#C95B48',
];
const PANTS_PALETTE = ['#1C2B42', '#3B3632', '#26394D', '#4A433B'];
const SKIN_PALETTE = ['#5A3825', '#6E452C', '#4B2E1E', '#7D5136'];

export function createInitialPedestrians(): PedestrianAgent[] {
  const paths: { role: PedestrianAgent['role']; path: GridPoint[] }[] = [
    // Rank commuter queues & platform walkers
    {
      role: 'commuter',
      path: [
        { x: 6.4, y: 7.35 },
        { x: 10.9, y: 7.35 },
        { x: 10.9, y: 7.1 },
        { x: 6.4, y: 7.1 },
      ],
    },
    {
      role: 'commuter',
      path: [
        { x: 4.4, y: 7.5 },
        { x: 7.2, y: 7.3 },
        { x: 9.2, y: 7.3 },
        { x: 12.4, y: 7.5 },
      ],
    },
    {
      role: 'commuter',
      path: [
        { x: 7.1, y: 7.4 },
        { x: 7.4, y: 7.2 },
        { x: 7.0, y: 7.15 },
      ],
    },
    {
      role: 'commuter',
      path: [
        { x: 8.7, y: 7.4 },
        { x: 9.0, y: 7.2 },
        { x: 8.6, y: 7.15 },
      ],
    },
    {
      role: 'commuter',
      path: [
        { x: 10.3, y: 7.4 },
        { x: 10.6, y: 7.2 },
        { x: 10.2, y: 7.15 },
      ],
    },
    // Mbare Market shoppers & vendors
    {
      role: 'shopper',
      path: [
        { x: 4.1, y: 9.1 },
        { x: 8.3, y: 9.1 },
        { x: 8.3, y: 12.8 },
        { x: 4.1, y: 12.8 },
      ],
    },
    {
      role: 'vendor',
      path: [
        { x: 5.5, y: 10.2 },
        { x: 6.2, y: 10.8 },
        { x: 5.2, y: 11.1 },
      ],
    },
    {
      role: 'vendor',
      path: [
        { x: 7.5, y: 10.1 },
        { x: 7.9, y: 11.2 },
        { x: 7.1, y: 10.9 },
      ],
    },
    {
      role: 'shopper',
      path: [
        { x: 8.9, y: 9.3 },
        { x: 12.9, y: 9.3 },
        { x: 12.9, y: 13.1 },
        { x: 8.9, y: 13.1 },
      ],
    },
    // Sidewalk commuters along Chinhoyi & Samora Machel
    {
      role: 'commuter',
      path: [
        { x: 3.65, y: 4.0 },
        { x: 3.65, y: 13.2 },
      ],
    },
    {
      role: 'commuter',
      path: [
        { x: 13.35, y: 13.2 },
        { x: 13.35, y: 4.0 },
      ],
    },
    {
      role: 'commuter',
      path: [
        { x: 4.2, y: 3.65 },
        { x: 13.1, y: 3.65 },
      ],
    },
    {
      role: 'commuter',
      path: [
        { x: 13.1, y: 13.35 },
        { x: 4.2, y: 13.35 },
      ],
    },
  ];

  const agents: PedestrianAgent[] = [];
  let idx = 0;
  for (const spec of paths) {
    const count = spec.role === 'commuter' ? 2 : 1;
    for (let c = 0; c < count; c += 1) {
      const startWp = spec.path[c % spec.path.length];
      const nextWp = spec.path[(c + 1) % spec.path.length];
      agents.push({
        id: `ped-${idx + 1}`,
        x: startWp.x + (c === 1 ? 0.25 : 0),
        y: startWp.y + (c === 1 ? 0.1 : 0),
        targetX: nextWp.x,
        targetY: nextWp.y,
        speed: spec.role === 'vendor' ? 0.25 : 0.45 + (idx % 4) * 0.08,
        walkPhase: (idx * 1.1) % (Math.PI * 2),
        shirtColor: SHIRT_PALETTE[idx % SHIRT_PALETTE.length],
        pantsColor: PANTS_PALETTE[idx % PANTS_PALETTE.length],
        skinTone: SKIN_PALETTE[idx % SKIN_PALETTE.length],
        role: spec.role,
        waitTimer: 0,
        waypointPath: spec.path,
        waypointIndex: (c + 1) % spec.path.length,
      });
      idx += 1;
    }
  }
  return agents;
}
