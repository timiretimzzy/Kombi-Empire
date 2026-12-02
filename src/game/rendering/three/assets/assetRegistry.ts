const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
const assetUrl = (rel: string): string => `${BASE}${rel.replace(/^\/+/, '')}`;

export const MODEL_PATHS = {
  // Hero Modular Toyota HiAce Fleet (3 distinct Southern African generations) + RHD Cockpit
  hiaceOldH100: assetUrl('assets/models/vehicles/hiace_old_h100.glb'),
  hiaceStandardH200: assetUrl('assets/models/vehicles/hiace_standard_h200.glb'),
  hiaceNewerQuantum: assetUrl('assets/models/vehicles/hiace_newer_quantum.glb'),
  kombiCockpitRhd: assetUrl('assets/models/vehicles/kombi_cockpit_rhd.glb'),

  // Blender 4.5 Sculpted Zimbabwean Civilian Traffic Vehicles (7 distinct models, zero primitive boxes)
  civHondaFit: assetUrl('assets/models/vehicles/civ_honda_fit.glb'),
  civCorollaSedan: assetUrl('assets/models/vehicles/civ_corolla_sedan.glb'),
  civHiluxBakkie: assetUrl('assets/models/vehicles/civ_hilux_bakkie.glb'),
  civIsuzuTruck: assetUrl('assets/models/vehicles/civ_isuzu_truck.glb'),
  civToyotaVitz: assetUrl('assets/models/vehicles/civ_toyota_vitz.glb'),
  civToyotaWish: assetUrl('assets/models/vehicles/civ_toyota_wish.glb'),
  civZupcoBus: assetUrl('assets/models/vehicles/civ_zupco_bus.glb'),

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

  // Harare Commercial, Residential, Industrial & Civic Architecture (Blender 4.5 — 14 families)
  bldgZambeziHouse: assetUrl('assets/models/buildings/bldg_zambezi_house.glb'),
  bldgChinhoyiHardware: assetUrl('assets/models/buildings/bldg_chinhoyi_hardware.glb'),
  bldgSunriseBakery: assetUrl('assets/models/buildings/bldg_sunrise_bakery.glb'),
  bldgCbdTower: assetUrl('assets/models/buildings/bldg_cbd_tower.glb'),
  bldgHighDensityHouse: assetUrl('assets/models/buildings/bldg_high_density_house.glb'),
  bldgSuburbanVilla: assetUrl('assets/models/buildings/bldg_suburban_villa.glb'),
  bldgSouthertonWarehouse: assetUrl('assets/models/buildings/bldg_southerton_warehouse.glb'),
  bldgFuelStation: assetUrl('assets/models/buildings/bldg_fuel_station.glb'),
  bldgHarareFlats: assetUrl('assets/models/buildings/bldg_harare_flats.glb'),
  bldgShoppingCentre: assetUrl('assets/models/buildings/bldg_shopping_centre.glb'),
  bldgMbareMarketHall: assetUrl('assets/models/buildings/bldg_mbare_market_hall.glb'),
  bldgHarareSchool: assetUrl('assets/models/buildings/bldg_harare_school.glb'),
  bldgHarareChurch: assetUrl('assets/models/buildings/bldg_harare_church.glb'),
  bldgCornerTuckshop: assetUrl('assets/models/buildings/bldg_corner_tuckshop.glb'),
  bldgHarareArcadedShops: assetUrl('assets/models/buildings/bldg_harare_arcaded_shops.glb'),
  bldgHighveldCompound: assetUrl('assets/models/buildings/bldg_highveld_compound.glb'),

  // Iconic Harare Hero Landmarks (KE-BETA1 Blender 4.5)
  landmarkReserveBank: assetUrl('assets/models/buildings/landmark_reserve_bank.glb'),
  landmarkEastgateCentre: assetUrl('assets/models/buildings/landmark_eastgate_centre.glb'),
  landmarkMbareWaterTower: assetUrl('assets/models/buildings/landmark_mbare_water_tower.glb'),
  landmarkBorrowdaleArch: assetUrl('assets/models/buildings/landmark_borrowdale_arch.glb'),

  // Harare Streetscape Props, Traffic Robots, ZRP Checkpoints & Vegetation
  propJacarandaTree: assetUrl('assets/models/props/prop_jacaranda_tree.glb'),
  propAcaciaTree: assetUrl('assets/models/props/prop_acacia_tree.glb'),
  propMarketStall: assetUrl('assets/models/props/prop_market_stall.glb'),
  propVendorUmbrella: assetUrl('assets/models/props/prop_vendor_umbrella.glb'),
  propStreetLamp: assetUrl('assets/models/props/prop_street_lamp.glb'),
  propBillboardHarare: assetUrl('assets/models/props/prop_billboard_harare.glb'),
  propRoadSign: assetUrl('assets/models/props/prop_road_sign.glb'),
  propTrafficLight: assetUrl('assets/models/props/prop_traffic_light.glb'),
  propZrpCheckpoint: assetUrl('assets/models/props/prop_zrp_checkpoint.glb'),
  propBusStopShelter: assetUrl('assets/models/props/prop_bus_stop_shelter.glb'),
  propRoadworksBarrier: assetUrl('assets/models/props/prop_roadworks_barrier.glb'),
  propUtilityPole: assetUrl('assets/models/props/prop_utility_pole.glb'),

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
export const LOADING_KOMBI_MODEL_PATH = assetUrl(
  'assets/models/vehicles/ke-art1-loading-kombi.glb'
);
