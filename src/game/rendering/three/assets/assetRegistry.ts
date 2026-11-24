export const MODEL_PATHS = {
  kombiHiace: '/assets/models/vehicles/kombi_hiace.glb',
  harareCentralRank: '/assets/models/rank/harare_central_rank.glb',
  bldgZambeziHouse: '/assets/models/buildings/bldg_zambezi_house.glb',
  bldgChinhoyiHardware: '/assets/models/buildings/bldg_chinhoyi_hardware.glb',
  bldgSunriseBakery: '/assets/models/buildings/bldg_sunrise_bakery.glb',
  propJacarandaTree: '/assets/models/props/prop_jacaranda_tree.glb',
  propAcaciaTree: '/assets/models/props/prop_acacia_tree.glb',
  propMarketStall: '/assets/models/props/prop_market_stall.glb',
  propVendorUmbrella: '/assets/models/props/prop_vendor_umbrella.glb',
  propStreetLamp: '/assets/models/props/prop_street_lamp.glb',
  propBillboardHarare: '/assets/models/props/prop_billboard_harare.glb',
  propRoadSign: '/assets/models/props/prop_road_sign.glb',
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
