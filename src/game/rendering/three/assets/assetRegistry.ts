export const MODEL_PATHS = {
  // Hero Modular Toyota HiAce Fleet (3 distinct Southern African generations)
  hiaceOldH100: '/assets/models/vehicles/hiace_old_h100.glb',
  hiaceStandardH200: '/assets/models/vehicles/hiace_standard_h200.glb',
  hiaceNewerQuantum: '/assets/models/vehicles/hiace_newer_quantum.glb',

  // Modular 3D Vehicle Components (real mesh swaps/attachments)
  wheelSteel: '/assets/models/components/wheel_steel.glb',
  wheelAlloy: '/assets/models/components/wheel_alloy.glb',
  wheelPremium: '/assets/models/components/wheel_premium.glb',
  roofRack: '/assets/models/components/roof_rack.glb',
  roofExpedition: '/assets/models/components/roof_expedition.glb',
  bumperNudge: '/assets/models/components/bumper_nudge.glb',
  bumperGuard: '/assets/models/components/bumper_guard.glb',

  // Modular Central Rank Visual Progression (Level 1 -> Level 2 -> Level 3)
  rankLvl1Basic: '/assets/models/rank/rank_lvl1_basic.glb',
  harareCentralRank: '/assets/models/rank/harare_central_rank.glb',
  rankLvl3Terminal: '/assets/models/rank/rank_lvl3_terminal.glb',

  // Buildable Player Structures & Construction Site
  constructionSite: '/assets/models/structures/construction_site.glb',
  structWorkshop: '/assets/models/structures/struct_workshop.glb',
  structShelter: '/assets/models/structures/struct_shelter.glb',
  structKiosk: '/assets/models/structures/struct_kiosk.glb',
  structOffice: '/assets/models/structures/struct_office.glb',
  structSecurityGate: '/assets/models/structures/struct_security_gate.glb',
  structParkingBay: '/assets/models/structures/struct_parking_bay.glb',

  // Harare Commercial Architecture
  bldgZambeziHouse: '/assets/models/buildings/bldg_zambezi_house.glb',
  bldgChinhoyiHardware: '/assets/models/buildings/bldg_chinhoyi_hardware.glb',
  bldgSunriseBakery: '/assets/models/buildings/bldg_sunrise_bakery.glb',

  // Harare Streetscape Props & Vegetation
  propJacarandaTree: '/assets/models/props/prop_jacaranda_tree.glb',
  propAcaciaTree: '/assets/models/props/prop_acacia_tree.glb',
  propMarketStall: '/assets/models/props/prop_market_stall.glb',
  propVendorUmbrella: '/assets/models/props/prop_vendor_umbrella.glb',
  propStreetLamp: '/assets/models/props/prop_street_lamp.glb',
  propBillboardHarare: '/assets/models/props/prop_billboard_harare.glb',
  propRoadSign: '/assets/models/props/prop_road_sign.glb',

  // Rigged Animated Commuter Character
  charCommuterRigged: '/assets/models/characters/char_commuter_rigged.glb',
} as const;

export type ModelAssetKey = keyof typeof MODEL_PATHS;

export const TEXTURE_PATHS = {
  asphalt: '/assets/textures/environment/harare_asphalt_albedo.png',
  sidewalk: '/assets/textures/environment/sidewalk_pavers_albedo.png',
  rankPlaza: '/assets/textures/environment/rank_plaza_albedo.png',
  marketEarth: '/assets/textures/environment/market_earth_albedo.png',
} as const;

export type TextureAssetKey = keyof typeof TEXTURE_PATHS;
