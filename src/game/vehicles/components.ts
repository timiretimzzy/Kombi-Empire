import type { VehicleArchetype, VehicleArchetypeId } from './types';

export type VehicleComponentSlot =
  | 'engine'
  | 'suspension'
  | 'wheels'
  | 'front_bumper'
  | 'headlights'
  | 'roof'
  | 'interior'
  | 'windows'
  | 'sound';

export interface ComponentGameplayEffects {
  speedMultiplier?: number; // additive delta e.g. +0.10 = +10%
  reliabilityBonus?: number; // e.g. +0.05
  comfortBonus?: number; // e.g. +0.12
  fuelEfficiencyDelta?: number; // negative saves fuel e.g. -0.08
  wearReduction?: number; // 0..0.4
  revenueBonus?: number; // e.g. +0.06
  capacityBonus?: number; // e.g. +1
}

export interface VehicleComponentDefinition {
  id: string;
  slot: VehicleComponentSlot;
  displayName: string;
  shortLabel: string;
  description: string;
  compatibleArchetypes: VehicleArchetypeId[];
  acquisitionCost: number;
  installCost: number;
  minReputation: number;
  /** Semantic tag consumed by Three.js modular vehicle assembler */
  visualAssetKey: string;
  effects: ComponentGameplayEffects;
}

export interface PaintLiveryPreset {
  id: string;
  name: string;
  primaryColor: string;
  stripeColor: string;
  accentColor: string;
  cost: number;
}

const ALL_KE01_HIACE: VehicleArchetypeId[] = [
  'old_hiace',
  'standard_hiace',
  'newer_hiace',
];

const MODERN_HIACE: VehicleArchetypeId[] = ['standard_hiace', 'newer_hiace'];

export const VEHICLE_COMPONENT_CATALOG: VehicleComponentDefinition[] = [
  // --- ENGINE ---
  {
    id: 'eng_stock',
    slot: 'engine',
    displayName: 'Original 2.4L Diesel',
    shortLabel: 'Stock',
    description: 'Factory-fitted commuter diesel engine.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'engine_stock',
    effects: {},
  },
  {
    id: 'eng_rebuilt',
    slot: 'engine',
    displayName: 'Rebuilt High-Torque Diesel',
    shortLabel: 'Rebuilt',
    description: 'Fresh rings, injectors, and tuned pump for stronger acceleration.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 550,
    installCost: 120,
    minReputation: 0,
    visualAssetKey: 'engine_rebuilt',
    effects: { speedMultiplier: 0.10, reliabilityBonus: 0.05, fuelEfficiencyDelta: -0.05 },
  },
  {
    id: 'eng_turbo_diesel',
    slot: 'engine',
    displayName: 'D-4D Turbo Intercooler',
    shortLabel: 'Turbo D-4D',
    description: 'Modern turbocharged powertrain for rapid corridor turnaround.',
    compatibleArchetypes: MODERN_HIACE,
    acquisitionCost: 1150,
    installCost: 220,
    minReputation: 45,
    visualAssetKey: 'engine_turbo',
    effects: { speedMultiplier: 0.20, reliabilityBonus: 0.08, fuelEfficiencyDelta: -0.10 },
  },

  // --- SUSPENSION ---
  {
    id: 'susp_standard',
    slot: 'suspension',
    displayName: 'Standard Leaf Springs',
    shortLabel: 'Standard',
    description: 'Factory commuter suspension.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'susp_standard',
    effects: {},
  },
  {
    id: 'susp_reinforced',
    slot: 'suspension',
    displayName: 'Heavy-Duty Harare Leaf Pack',
    shortLabel: 'Reinforced',
    description: 'Built for potholed urban avenues; cuts daily wear significantly.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 420,
    installCost: 90,
    minReputation: 0,
    visualAssetKey: 'susp_reinforced',
    effects: { wearReduction: 0.22, reliabilityBonus: 0.04, comfortBonus: 0.05 },
  },
  {
    id: 'susp_comfort_air',
    slot: 'suspension',
    displayName: 'Comfort Gas-Shock Kit',
    shortLabel: 'Comfort Kit',
    description: 'Smooth executive damping for higher-paying suburban corridors.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 780,
    installCost: 140,
    minReputation: 35,
    visualAssetKey: 'susp_comfort',
    effects: { wearReduction: 0.28, comfortBonus: 0.16, reliabilityBonus: 0.05 },
  },

  // --- WHEELS (REAL 3D MESH SWAPS!) ---
  {
    id: 'wheel_steel',
    slot: 'wheels',
    displayName: 'Pressed Steel Rims',
    shortLabel: 'Steel',
    description: 'Durable factory steel wheels with utility tyres.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'wheel_steel',
    effects: {},
  },
  {
    id: 'wheel_alloy_5spoke',
    slot: 'wheels',
    displayName: 'Deep-Dish Chrome Alloys',
    shortLabel: 'Chrome Alloy',
    description: 'Iconic Southern African taxi deep-dish alloys with whitewall rings.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 380,
    installCost: 60,
    minReputation: 0,
    visualAssetKey: 'wheel_alloy',
    effects: { comfortBonus: 0.05, reliabilityBonus: 0.02 },
  },
  {
    id: 'wheel_premium_bitone',
    slot: 'wheels',
    displayName: 'Machined Bi-Tone Executive Alloys',
    shortLabel: 'Bi-Tone Pro',
    description: 'Heavy-duty reinforced tyres on sculpted bi-tone alloy rims.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 720,
    installCost: 80,
    minReputation: 30,
    visualAssetKey: 'wheel_premium',
    effects: { comfortBonus: 0.09, reliabilityBonus: 0.04, wearReduction: 0.08 },
  },

  // --- FRONT BUMPER & PROTECTION (REAL 3D MESH ATTACHMENTS!) ---
  {
    id: 'bumper_stock',
    slot: 'front_bumper',
    displayName: 'Factory Front Fascia',
    shortLabel: 'Stock',
    description: 'Clean original bumper contour.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'bumper_stock',
    effects: {},
  },
  {
    id: 'bumper_nudge_bar',
    slot: 'front_bumper',
    displayName: 'Polished Chrome Nudge Bar',
    shortLabel: 'Nudge Bar',
    description: 'Tubular stainless front guard protecting the grille in tight ranks.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 340,
    installCost: 70,
    minReputation: 0,
    visualAssetKey: 'bumper_nudge',
    effects: { wearReduction: 0.14, reliabilityBonus: 0.02 },
  },
  {
    id: 'bumper_offroad_guard',
    slot: 'front_bumper',
    displayName: 'Matte-Black Bullbar & LED Pods',
    shortLabel: 'OE Guard',
    description: 'Heavy-duty front bumper guard with twin auxiliary LED spotlights.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 640,
    installCost: 110,
    minReputation: 25,
    visualAssetKey: 'bumper_guard',
    effects: { wearReduction: 0.24, reliabilityBonus: 0.04, comfortBonus: 0.03 },
  },

  // --- HEADLIGHTS (3D MATERIAL + EMISSIVE COLOR SWAP!) ---
  {
    id: 'light_halogen',
    slot: 'headlights',
    displayName: 'Standard Warm Halogen',
    shortLabel: 'Halogen',
    description: 'Original incandescent commuter lamps.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'light_halogen',
    effects: {},
  },
  {
    id: 'light_warm_led',
    slot: 'headlights',
    displayName: 'High-Output LED Projectors',
    shortLabel: 'LED Beam',
    description: 'Crisp bright-white beams for safe dawn & evening shifts.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 260,
    installCost: 50,
    minReputation: 0,
    visualAssetKey: 'light_warm_led',
    effects: { reliabilityBonus: 0.03 },
  },
  {
    id: 'light_drl_xenon',
    slot: 'headlights',
    displayName: 'Signature DRL Xenon Array',
    shortLabel: 'Xenon DRL',
    description: 'Ice-white daytime running signature lights and crisp night illumination.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 480,
    installCost: 75,
    minReputation: 25,
    visualAssetKey: 'light_xenon',
    effects: { reliabilityBonus: 0.05, comfortBonus: 0.03 },
  },

  // --- ROOF ACCESSORIES (REAL 3D MESH ATTACHMENTS!) ---
  {
    id: 'roof_clean',
    slot: 'roof',
    displayName: 'Clean Aerodynamic Roof',
    shortLabel: 'Clean',
    description: 'Uncluttered factory roof line.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'roof_clean',
    effects: {},
  },
  {
    id: 'roof_rack_utility',
    slot: 'roof',
    displayName: 'Harare Utility Rack & Spare',
    shortLabel: 'Utility Rack',
    description: 'Steel luggage carrier with spare tyre & cargo straps for market commuters.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 310,
    installCost: 55,
    minReputation: 0,
    visualAssetKey: 'roof_rack',
    effects: { revenueBonus: 0.06 },
  },
  {
    id: 'roof_expedition_rack',
    slot: 'roof',
    displayName: 'Heavy Expedition Basket & Lightbar',
    shortLabel: 'Expedition',
    description: 'Full-length matte black basket rack with forward LED bar & luggage load.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 620,
    installCost: 95,
    minReputation: 20,
    visualAssetKey: 'roof_expedition',
    effects: { revenueBonus: 0.11, reliabilityBonus: 0.02 },
  },

  // --- INTERIOR SEATING (VISIBLE 3D CABIN MATERIAL & STYLE SWAP!) ---
  {
    id: 'int_vinyl_bench',
    slot: 'interior',
    displayName: 'Utility Vinyl Benches',
    shortLabel: 'Vinyl',
    description: 'Hard-wearing wipe-clean brown commuter benches.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'interior_vinyl',
    effects: {},
  },
  {
    id: 'int_comfort_cloth',
    slot: 'interior',
    displayName: 'Padded Commuter Cloth Seats',
    shortLabel: 'Comfort Cloth',
    description: 'Cushioned blue/navy fabric seating with headrests.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 460,
    installCost: 90,
    minReputation: 0,
    visualAssetKey: 'interior_cloth',
    effects: { comfortBonus: 0.12, revenueBonus: 0.03 },
  },
  {
    id: 'int_executive_leather',
    slot: 'interior',
    displayName: 'Executive Black & Tan Leather',
    shortLabel: 'Exec Leather',
    description: 'Plush bolstered charcoal & warm-tan leather seats visible through cabin glass.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 920,
    installCost: 150,
    minReputation: 30,
    visualAssetKey: 'interior_leather',
    effects: { comfortBonus: 0.24, revenueBonus: 0.08, capacityBonus: 1 },
  },

  // --- WINDOWS (3D GLASS TINT & OPACITY SWAP!) ---
  {
    id: 'win_clear',
    slot: 'windows',
    displayName: 'Factory Clear Glass',
    shortLabel: 'Clear',
    description: 'High-visibility clear safety glass showing full cabin interior.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'win_clear',
    effects: {},
  },
  {
    id: 'win_commuter_tint',
    slot: 'windows',
    displayName: 'Harare Sun-Shield Tint',
    shortLabel: 'Sun Tint',
    description: 'Heat-rejecting cool smoke tint for sunny Zimbabwean afternoons.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 220,
    installCost: 45,
    minReputation: 0,
    visualAssetKey: 'win_tint',
    effects: { comfortBonus: 0.06 },
  },
  {
    id: 'win_executive_privacy',
    slot: 'windows',
    displayName: 'Executive Deep Privacy Glass',
    shortLabel: 'Privacy',
    description: 'Deep UV-blocking charcoal glass for premium corridors.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 390,
    installCost: 65,
    minReputation: 20,
    visualAssetKey: 'win_privacy',
    effects: { comfortBonus: 0.10 },
  },

  // --- SOUND SYSTEM ---
  {
    id: 'snd_radio',
    slot: 'sound',
    displayName: 'Basic FM Dash Radio',
    shortLabel: 'Basic FM',
    description: 'Standard cab radio.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 0,
    installCost: 0,
    minReputation: 0,
    visualAssetKey: 'sound_basic',
    effects: {},
  },
  {
    id: 'snd_street_bass',
    slot: 'sound',
    displayName: 'ZimDancehall Dual-Sub Audio',
    shortLabel: 'Street Bass',
    description: 'Crisp speaker array popular with Mbare & Glen View commuters.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 280,
    installCost: 60,
    minReputation: 0,
    visualAssetKey: 'sound_bass',
    effects: { comfortBonus: 0.06, revenueBonus: 0.03 },
  },
  {
    id: 'snd_hi_fi_system',
    slot: 'sound',
    displayName: 'Executive Bluetooth & Cabin Audio',
    shortLabel: 'Hi-Fi Pro',
    description: 'Balanced surround speakers with clean overhead console accents.',
    compatibleArchetypes: ALL_KE01_HIACE,
    acquisitionCost: 540,
    installCost: 90,
    minReputation: 30,
    visualAssetKey: 'sound_hifi',
    effects: { comfortBonus: 0.11, revenueBonus: 0.05 },
  },
];

export const PAINT_LIVERY_PRESETS: PaintLiveryPreset[] = [
  {
    id: 'livery_harare_sun',
    name: 'Harare Sun Classic',
    primaryColor: '#F5EFE0',
    stripeColor: '#D98A2B',
    accentColor: '#2D6A4F',
    cost: 120,
  },
  {
    id: 'livery_siyaya_lime',
    name: 'Siyaya Lime Metallic',
    primaryColor: '#5DA62A',
    stripeColor: '#E8A824',
    accentColor: '#172840',
    cost: 180,
  },
  {
    id: 'livery_terracotta_express',
    name: 'Mbare Terracotta',
    primaryColor: '#F7F3EA',
    stripeColor: '#B84A32',
    accentColor: '#132036',
    cost: 150,
  },
  {
    id: 'livery_silver_quantum',
    name: 'Executive Silver',
    primaryColor: '#D7DFE8',
    stripeColor: '#1F3B63',
    accentColor: '#D98A2B',
    cost: 220,
  },
  {
    id: 'livery_emerald_fleet',
    name: 'Avondale Emerald',
    primaryColor: '#EEF2F6',
    stripeColor: '#2D6A4F',
    accentColor: '#D98A2B',
    cost: 180,
  },
  {
    id: 'livery_midnight_vip',
    name: 'Midnight Navy VIP',
    primaryColor: '#1E2F4A',
    stripeColor: '#E8A838',
    accentColor: '#F5EFE0',
    cost: 260,
  },
];

export const DEFAULT_INSTALLED_COMPONENTS: Record<VehicleComponentSlot, string> = {
  engine: 'eng_stock',
  suspension: 'susp_standard',
  wheels: 'wheel_steel',
  front_bumper: 'bumper_stock',
  headlights: 'light_halogen',
  roof: 'roof_clean',
  interior: 'int_vinyl_bench',
  windows: 'win_clear',
  sound: 'snd_radio',
};

export function getComponentById(id: string): VehicleComponentDefinition | undefined {
  return VEHICLE_COMPONENT_CATALOG.find((c) => c.id === id);
}

export function getComponentsBySlot(
  slot: VehicleComponentSlot,
  archetypeId?: VehicleArchetypeId
): VehicleComponentDefinition[] {
  return VEHICLE_COMPONENT_CATALOG.filter(
    (c) =>
      c.slot === slot &&
      (!archetypeId || c.compatibleArchetypes.includes(archetypeId))
  );
}

export function isComponentCompatible(
  componentId: string,
  archetypeId: VehicleArchetypeId
): boolean {
  const def = getComponentById(componentId);
  if (!def) return false;
  return def.compatibleArchetypes.includes(archetypeId);
}

export function getComponentTotalCost(def: VehicleComponentDefinition): number {
  return def.acquisitionCost + def.installCost;
}

export interface ComputedVehicleStats {
  capacity: number;
  speedTilesPerSimMin: number;
  reliability: number;
  comfort: number;
  fuelConsumptionLPerKm: number;
  wearMultiplier: number;
  revenueMultiplier: number;
}

/**
 * Pure simulation helper computing derived vehicle performance from base archetype + installed modular parts.
 */
export function computeEffectiveVehicleStats(
  archetype: VehicleArchetype,
  installed: Record<VehicleComponentSlot, string>
): ComputedVehicleStats {
  let speedMult = 1.0;
  let reliability = archetype.reliability;
  let comfort = archetype.comfort;
  let fuelMult = 1.0;
  let wearReduction = 0;
  let revenueMult = 1.0;
  let capacity = archetype.passengerCapacity;

  for (const compId of Object.values(installed)) {
    const def = getComponentById(compId);
    if (!def) continue;
    const fx = def.effects;
    if (fx.speedMultiplier) speedMult += fx.speedMultiplier;
    if (fx.reliabilityBonus) reliability += fx.reliabilityBonus;
    if (fx.comfortBonus) comfort += fx.comfortBonus;
    if (fx.fuelEfficiencyDelta) fuelMult += fx.fuelEfficiencyDelta;
    if (fx.wearReduction) wearReduction += fx.wearReduction;
    if (fx.revenueBonus) revenueMult += fx.revenueBonus;
    if (fx.capacityBonus) capacity += fx.capacityBonus;
  }

  return {
    capacity,
    speedTilesPerSimMin: Number((archetype.speedTilesPerSimMin * speedMult).toFixed(4)),
    reliability: Math.max(0.2, Math.min(0.99, Number(reliability.toFixed(3)))),
    comfort: Math.max(0.1, Math.min(1.0, Number(comfort.toFixed(3)))),
    fuelConsumptionLPerKm: Number(
      (archetype.fuelConsumptionLPerKm * Math.max(0.65, fuelMult)).toFixed(4)
    ),
    wearMultiplier: Math.max(0.35, Number((1 - Math.min(0.65, wearReduction)).toFixed(3))),
    revenueMultiplier: Number(revenueMult.toFixed(3)),
  };
}
