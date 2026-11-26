const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
const assetUrl = (rel: string): string => `${BASE}${rel.replace(/^\/+/, '')}`;

export const MODEL_PATHS = {
  // Hero Modular Toyota HiAce Fleet (3 distinct Southern African generations)
  hiaceOldH100: assetUrl('assets/models/vehicles/hiace_old_h100.glb'),
  hiaceStandardH200: assetUrl('assets/models/vehicles/hiace_standard_h200.glb'),
  hiaceNewerQuantum: assetUrl('assets/models/vehicles/hiace_newer_quantum.glb'),

  // Modular 3D Vehicle Components (real mesh swaps/attachments)
  wheelSteel: assetUrl('assets/models/components/wheel_steel.glb'),
  wheelAlloy: assetUrl('assets/models/components/wheel_alloy.glb'),
  wheelPremium: assetUrl('assets/models/components/wheel_premium.glb'),
  roofRack: assetUrl('assets/models/components/roof_rack.glb'),
  roofExpedition: assetUrl('assets/models/components/roof_expedition.glb'),
  bumperNudge: assetUrl('assets/models/components/bumper_nudge.glb'),
  bumperGuard: assetUrl('assets/models/components/bumper_guard.glb'),

  // Modular Central Rank Visual Progression (Level 1 -> Level 2 -> Level 3)
  rankLvl1Basic: assetUrl('assets/models/rank/rank_lvl1_basic.glb'),
  harareCentralRank: assetUrl('assets/models/rank/harare_central_rank.glb'),
  rankLvl3Terminal: assetUrl('assets/models/rank/rank_lvl3_terminal.glb'),

  // Buildable Player Structures & Construction Site
  constructionSite: assetUrl('assets/models/structures/construction_site.glb'),
  structWorkshop: assetUrl('assets/models/structures/struct_workshop.glb'),
  structShelter: assetUrl('assets/models/structures/struct_shelter.glb'),
  structKiosk: assetUrl('assets/models/structures/struct_kiosk.glb'),
  structOffice: assetUrl('assets/models/structures/struct_office.glb'),
  structSecurityGate: assetUrl('assets/models/structures/struct_security_gate.glb'),
  structParkingBay: assetUrl('assets/models/structures/struct_parking_bay.glb'),

  // Harare Commercial Architecture
  bldgZambeziHouse: assetUrl('assets/models/buildings/bldg_zambezi_house.glb'),
  bldgChinhoyiHardware: assetUrl('assets/models/buildings/bldg_chinhoyi_hardware.glb'),
  bldgSunriseBakery: assetUrl('assets/models/buildings/bldg_sunrise_bakery.glb'),

  // Harare Streetscape Props & Vegetation
  propJacarandaTree: assetUrl('assets/models/props/prop_jacaranda_tree.glb'),
  propAcaciaTree: assetUrl('assets/models/props/prop_acacia_tree.glb'),
  propMarketStall: assetUrl('assets/models/props/prop_market_stall.glb'),
  propVendorUmbrella: assetUrl('assets/models/props/prop_vendor_umbrella.glb'),
  propStreetLamp: assetUrl('assets/models/props/prop_street_lamp.glb'),
  propBillboardHarare: assetUrl('assets/models/props/prop_billboard_harare.glb'),
  propRoadSign: assetUrl('assets/models/props/prop_road_sign.glb'),

  // Rigged Animated Commuter Character
  charCommuterRigged: assetUrl('assets/models/characters/char_commuter_rigged.glb'),
} as const;

export type ModelAssetKey = keyof typeof MODEL_PATHS;

export const TEXTURE_PATHS = {
  asphalt: assetUrl('assets/textures/environment/harare_asphalt_albedo.png'),
  sidewalk: assetUrl('assets/textures/environment/sidewalk_pavers_albedo.png'),
  rankPlaza: assetUrl('assets/textures/environment/rank_plaza_albedo.png'),
  marketEarth: assetUrl('assets/textures/environment/market_earth_albedo.png'),
} as const;

export type TextureAssetKey = keyof typeof TEXTURE_PATHS;
