import type { StoryChapterDef } from './types';

/**
 * Six-Month Narrative Arc — "Kombi Empire: The Road to Harare"
 * Every chapter binds to real simulation objectives, meaningful trade-off decisions,
 * character relationships, and physical Greater Harare metropolitan district unlocks.
 */
export const HARARE_STORY_CHAPTERS: readonly StoryChapterDef[] = [
  {
    chapterNumber: 1,
    seasonNumber: 1,
    seasonTitle: 'Season 1 · The Hustle',
    monthLabel: 'Month 1',
    title: 'One Key, One Bay',
    subtitle: 'Turn Uncle Tendai’s battered H100 into a trusted Harare runner',
    leadSpeakerId: 'mai_rudo',
    openingBrief:
      '06:00 AM at Bay 1. Auntie Mai Rudo presses the brass key to "First Light" into your palm: "Your uncle kept Mbare commuters moving for fifteen years with honest fares and a clean windscreen. Tee Moyo still holds a repair tab on that cylinder head, and Kuda Chari’s touts are already eyeing your bay. Prove you belong here."',
    onboardingTip:
      'Run Mbare commuters — or click Drive to take the wheel yourself on real Harare streets — to complete 22 journeys, settle your opening stance, and unlock Southerton Industrial & Highfield!',
    decision: {
      id: 'dec_ch1_opening_stance',
      chapterNumber: 1,
      speakerId: 'mai_rudo',
      title: 'Uncle Tendai’s Bay & Tee’s Spanner Tab',
      dialogue:
        'Morning rain clouds are gathering over Mbare Musika. Tee Moyo walks over wiping oil from his hands: "Your uncle owed me $120 for the last brake and head-gasket job. Settle it cleanly and keep fair fares, or run a sharp rush-hour charter first to pad your float?"',
      choices: [
        {
          id: 'ch1_fair_service',
          label: 'Honor Tee’s Tab & Run Clean Fair Fares (-$120, +3 Rep, +Mai & Tee Trust)',
          tradeoffHint: 'Cuts early cash float, accelerates Tee Moyo (-10% repairs) & Mai Rudo (+6% boarding) ally perks!',
          cashDelta: -120,
          reputationDelta: 3,
          relationshipDeltas: { mai_rudo: 14, tee_moyo: 22, tariro: 16, kuda_chari: -6 },
          setFlags: ['ch1_brand_fair'],
          outcomeText: 'Tee shakes your hand firmly and checks your fan belt free of charge; commuters queue calmly at Bay 1.',
          memoryNote: 'Settled Tee Moyo’s overhaul tab on Day 1 and promised fair fares.',
        },
        {
          id: 'ch1_hustle_margin',
          label: 'Defer the Tab & Grab an Early Market Charter (+$150 float, Tighter Trust)',
          tradeoffHint: 'Immediate working capital cushion for fuel & licenses, but Tee & Tariro stay skeptical.',
          cashDelta: 150,
          reputationDelta: -1,
          relationshipDeltas: { chipo_dube: 12, kuda_chari: 8, tee_moyo: -10, tariro: -10 },
          setFlags: ['ch1_brand_hustle'],
          outcomeText: 'You pocket $150 from an early Mbare wholesale produce run while telling Tee to wait for Month 2.',
          memoryNote: 'Deferred Tee’s repair tab to protect Day 1 liquidity.',
        },
      ],
    },
    objectives: [
      {
        id: 'obj_ch1_journeys',
        label: 'Complete 22 commuter passenger journeys',
        kind: 'journeys_completed',
        target: 22,
      },
      {
        id: 'obj_ch1_reputation',
        label: 'Build Operator Reputation to 42+',
        kind: 'reputation_min',
        target: 42,
      },
    ],
    rewardCash: 380,
    rewardReputation: 2,
    unlockDistrictIds: ['southerton', 'highfield'],
    completionSummary:
      'Your first week held firm! Word spreads down Simon Mazorodze Rd — Southerton Industrial & Highfield (Machipisa) are now open on your Greater Harare Map!',
  },
  {
    chapterNumber: 2,
    seasonNumber: 1,
    seasonTitle: 'Season 1 · The Hustle',
    monthLabel: 'Month 2',
    title: 'Two Kombis, Half the Sleep',
    subtitle: 'Hire a Depot Mechanic, protect crew rest & break past one bay',
    leadSpeakerId: 'tee_moyo',
    openingBrief:
      'Tawanda "Tee" Moyo taps the rocker cover of your H100: "One breakdown on Simon Mazorodze wipes out three days of fares. Recruit a proper Depot Mechanic and build a reliable crew — Kuda Chari’s drivers are burning out while yours can run like clockwork."',
    onboardingTip:
      'Open the Staff tab to hire a Depot Mechanic (cuts daily wear & repair bills) and expand your roster to 4+ staff.',
    decision: {
      id: 'dec_ch2_big_sam_offer',
      chapterNumber: 2,
      speakerId: 'big_sam',
      title: 'Big Sam’s Crew Standards',
      dialogue:
        'Big Sam leans by the wash tap after evening peak: "Kuda Chari is dangling quick cash to any driver willing to run double shifts with worn brake pads. Back proper rest rotations and workshop tools, and Harare’s best crews will line up at your gate."',
      choices: [
        {
          id: 'ch2_back_crew',
          label: 'Commit to Rested Shifts & Workshop Gear (-$220, +Big Sam & Tee Trust)',
          tradeoffHint: 'Upfront spend that unlocks Big Sam (-8% fatigue) & Tee Moyo ally perks faster.',
          cashDelta: -220,
          reputationDelta: 3,
          relationshipDeltas: { big_sam: 24, tee_moyo: 18, officer_makoni: 12 },
          setFlags: ['ch2_crew_first'],
          outcomeText: 'Big Sam grins — word travels fast around Mbare that your crews aren’t treated like disposable spares.',
          memoryNote: 'Backed crew rest standards and preventative workshop gear.',
        },
        {
          id: 'ch2_push_targets',
          label: 'Enforce Strict Daily Cash Targets (+$180 efficiency push)',
          tradeoffHint: 'Lifts short-term working cash, cools loyalty with Big Sam & Tee.',
          cashDelta: 180,
          reputationDelta: -1,
          relationshipDeltas: { chipo_dube: 14, big_sam: -14, tee_moyo: -6 },
          setFlags: ['ch2_target_driven'],
          outcomeText: 'Daily cash collection tightens immediately, though drivers mutter about relentless targets.',
          memoryNote: 'Enforced strict daily cash targets over crew flexibility.',
        },
      ],
    },
    objectives: [
      {
        id: 'obj_ch2_mechanic',
        label: 'Recruit at least 1 Depot Mechanic',
        kind: 'mechanic_hired',
        target: 1,
      },
      {
        id: 'obj_ch2_staff',
        label: 'Grow company roster to 4+ employees',
        kind: 'staff_count',
        target: 4,
      },
    ],
    rewardCash: 550,
    rewardReputation: 3,
    unlockDistrictIds: ['westgate'],
    completionSummary:
      'Your technical & driving team is taking shape. Westgate commercial corridor along Lomagundi Road is now unlocked!',
  },
  {
    chapterNumber: 3,
    monthLabel: 'Month 3',
    title: 'There Is a Price for Every Route',
    subtitle: 'Acquire corridors, face Kuda Chari & upgrade Central Rank',
    leadSpeakerId: 'kuda_chari',
    openingBrief:
      'Kuda Chari steps out of a gleaming Quantum near Bay 1: "You’re not invisible anymore. Every profitable corridor in Harare has an owner, an association chair, and a price. Let’s see if your fleet can handle real competition."',
    onboardingTip:
      'Acquire a 4th commuter corridor in Routes & upgrade Harare Central Rank to Level 2.',
    decision: {
      id: 'dec_ch3_gondo_association',
      chapterNumber: 3,
      speakerId: 'chairman_gondo',
      title: 'Association Charter & Rival Pressure',
      dialogue:
        'Chairman Gondo invites you to the rank office: "Mbare Kings wants exclusive morning slots on the southern arterials. Pay the formal Association Charter for guaranteed bay order, or challenge Kuda head-on in the open market."',
      choices: [
        {
          id: 'ch3_pay_charter',
          label: 'Sign Formal Association Charter (-$350, +Gondo Ally, +4 Rep)',
          tradeoffHint: 'Secures diplomatic support across outer Harare ranks.',
          cashDelta: -350,
          reputationDelta: 4,
          relationshipDeltas: { chairman_gondo: 24, officer_makoni: 12, kuda_chari: -10 },
          setFlags: ['ch3_charter_signed'],
          outcomeText: 'Chairman Gondo stamps your operator charter — outer suburban doors open.',
          memoryNote: 'Joined the formal Harare Operators Association charter.',
        },
        {
          id: 'ch3_independent_rival',
          label: 'Stay Independent & Compete Head-On (+$0, Tougher Rivalry)',
          tradeoffHint: 'Saves capital now; Kuda respects your nerve, Gondo stays cautious.',
          cashDelta: 0,
          reputationDelta: 1,
          relationshipDeltas: { kuda_chari: 14, chairman_gondo: -12, mai_rudo: 8 },
          setFlags: ['ch3_independent_operator'],
          outcomeText: 'You refuse association politics and bet on pure fleet execution.',
          memoryNote: 'Chose independent operation against association pressure.',
        },
      ],
    },
    objectives: [
      {
        id: 'obj_ch3_routes',
        label: 'Own 4+ commercial Harare routes',
        kind: 'routes_owned',
        target: 4,
      },
      {
        id: 'obj_ch3_rank',
        label: 'Upgrade Harare Central Rank to Level 2+',
        kind: 'rank_level',
        target: 2,
      },
    ],
    rewardCash: 900,
    rewardReputation: 3,
    unlockDistrictIds: ['budiriro', 'kuwadzana', 'dzivarasekwa', 'mount_pleasant'],
    completionSummary:
      'Your Rank L2 hub commands respect across the city. Zone 3 Greater Suburbs (Budiriro, Kuwadzana, Dzivarasekwa & Mount Pleasant UZ) are now unlocked!',
  },
  {
    chapterNumber: 4,
    monthLabel: 'Month 4',
    title: 'The Fleet That Almost Broke You',
    subtitle: 'Scale responsibly with infrastructure, credit & off-screen highway runs',
    leadSpeakerId: 'chipo_dube',
    openingBrief:
      'Chipo Dube spreads your ledger across the desk: "Growth always sends a bill. More kombis mean heavier fuel burn, mechanic workloads, and loan installments. Build real depot infrastructure before stretching across Greater Harare."',
    onboardingTip:
      'Build an operational depot structure (Workshop, Shelter, or Kiosk), expand to 4+ kombis, and run off-screen highway trips.',
    decision: {
      id: 'dec_ch4_growth_crisis',
      chapterNumber: 4,
      speakerId: 'chipo_dube',
      title: 'Municipal Safety Audit & Expansion Financing',
      dialogue:
        'Inspector Makoni announces a city-wide roadworthiness audit just as diesel costs fluctuate. Chipo asks how you want to weather the growth crunch:',
      choices: [
        {
          id: 'ch4_preventative_audit',
          label: 'Fund Full Preventative Safety Overhaul (-$420, +5 Rep)',
          tradeoffHint: 'Heavy upfront spend, wins Inspector Makoni & Tariro’s public endorsement.',
          cashDelta: -420,
          reputationDelta: 5,
          relationshipDeltas: { officer_makoni: 26, tee_moyo: 18, tariro: 14, chipo_dube: 8 },
          setFlags: ['ch4_gold_safety'],
          outcomeText: 'Your fleet passes inspection with top marks, drawing loyal riders away from rivals.',
          memoryNote: 'Passed the Harare municipal audit with top preventative safety standards.',
        },
        {
          id: 'ch4_lean_survival',
          label: 'Run Lean Cash Preservation (+$200 supplier rebate)',
          tradeoffHint: 'Protects balance sheet liquidity during tight cashflow.',
          cashDelta: 200,
          reputationDelta: -2,
          relationshipDeltas: { chipo_dube: 14, officer_makoni: -10, tariro: -6 },
          setFlags: ['ch4_lean_balance_sheet'],
          outcomeText: 'You negotiate bulk spare-parts terms and keep working capital cushioned.',
          memoryNote: 'Prioritized lean balance-sheet survival during the Month 4 squeeze.',
        },
      ],
    },
    objectives: [
      {
        id: 'obj_ch4_fleet',
        label: 'Operate 4+ kombis in your fleet',
        kind: 'fleet_count',
        target: 4,
      },
      {
        id: 'obj_ch4_struct',
        label: 'Complete 1+ operational Harare depot structure',
        kind: 'operational_structures',
        target: 1,
      },
      {
        id: 'obj_ch4_offscreen',
        label: 'Complete 2+ Greater Harare off-screen highway legs',
        kind: 'offscreen_trips',
        target: 2,
      },
    ],
    rewardCash: 1300,
    rewardReputation: 4,
    unlockDistrictIds: ['mabvuku', 'tafara', 'borrowdale'],
    completionSummary:
      'You survived the growth crucible! Zone 4 Outer Metropolitan Harare (Mabvuku, Tafara & Borrowdale Village) is now open on your Metropolitan Map!',
  },
  {
    chapterNumber: 5,
    monthLabel: 'Month 5',
    title: 'Harare Is Bigger Than You',
    subtitle: 'Command long-distance metropolitan corridors & a Level 3 Major Terminal',
    leadSpeakerId: 'tariro',
    openingBrief:
      'Tariro points toward the eastern Mutare Rd and northern Borrowdale highways: "From Mabvuku to Kuwadzana and Borrowdale, thousands of families now depend on whether your kombis show up on time. Your decisions shape whole neighborhoods."',
    onboardingTip:
      'Acquire a 5th route, upgrade Central Rank to Level 3 Major Terminal, and serve 250+ total commuter journeys.',
    decision: {
      id: 'dec_ch5_kuda_truce',
      chapterNumber: 5,
      speakerId: 'kuda_chari',
      title: 'Kuda Chari’s Metropolitan Proposal',
      dialogue:
        'Kuda arrives without his usual swagger: "Seke Highway and Mutare Road fuel bills are crushing smaller operators. Split the outer corridors with me in a joint timetable — or push me out of CBD altogether."',
      choices: [
        {
          id: 'ch5_strategic_truce',
          label: 'Sign Corridor Timetable Pact (+$600 shared depot savings)',
          tradeoffHint: 'Turns Kuda into an ally and unlocks steady metropolitan synergy.',
          cashDelta: 600,
          reputationDelta: 3,
          relationshipDeltas: { kuda_chari: 30, chairman_gondo: 14, mai_rudo: 10 },
          setFlags: ['ch5_kuda_alliance'],
          outcomeText: 'A historic Harare timetable pact stabilizes outer-suburb turnarounds.',
          memoryNote: 'Forged a strategic timetable pact with Kuda Chari.',
        },
        {
          id: 'ch5_outcompete_kuda',
          label: 'Reject Pact & Claim Full Network Leadership (+5 Rep, Intense Rivalry)',
          tradeoffHint: 'Maximum public prestige as Harare’s undisputed independent flagship.',
          cashDelta: -250,
          reputationDelta: 5,
          relationshipDeltas: { tariro: 18, big_sam: 14, kuda_chari: -22 },
          setFlags: ['ch5_solo_dominance'],
          outcomeText: 'Commuters rally behind your independent brand across every corridor.',
          memoryNote: 'Declined Kuda’s pact to build an independent metropolitan flagship.',
        },
      ],
    },
    objectives: [
      {
        id: 'obj_ch5_routes',
        label: 'Own 5+ Greater Harare corridors',
        kind: 'routes_owned',
        target: 5,
      },
      {
        id: 'obj_ch5_rank3',
        label: 'Upgrade Harare Central Rank to Level 3',
        kind: 'rank_level',
        target: 3,
      },
      {
        id: 'obj_ch5_journeys',
        label: 'Complete 250+ lifetime passenger journeys',
        kind: 'journeys_completed',
        target: 250,
      },
    ],
    rewardCash: 2200,
    rewardReputation: 5,
    unlockDistrictIds: [],
    completionSummary:
      'Your Major Terminal and metropolitan routes anchor Greater Harare mobility. Enter the Month 6 Finale to define your Empire’s lasting legacy!',
  },
  {
    chapterNumber: 6,
    monthLabel: 'Month 6',
    title: 'The Empire You Built',
    subtitle: 'Define your legacy across Greater Harare & unlock Endless Endgame',
    leadSpeakerId: 'mai_rudo',
    openingBrief:
      'Auntie Mai Rudo, Tee, Chipo, Big Sam, and Tariro gather overlooking the bustling Level 3 Central Rank: "You started with a handful of kombis and a dream. Now the whole city watches what kind of transport empire you choose to be."',
    onboardingTip:
      'Choose your permanent company philosophy, grow to 5+ kombis & 72+ reputation to complete the 6-Month Story Arc and enter Endless Metropolitan Play.',
    decision: {
      id: 'dec_ch6_empire_legacy',
      chapterNumber: 6,
      speakerId: 'tariro',
      title: 'The Soul of Your Harare Empire',
      dialogue:
        'Harare City Council and community representatives invite you to announce your permanent operating charter for the next decade:',
      choices: [
        {
          id: 'ch6_commuter_champion',
          label: 'Commuter Champion Charter (+8 Rep, Community Prestige)',
          tradeoffHint: 'Permanent reputation leadership & Tariro’s lifelong partnership.',
          cashDelta: 1000,
          reputationDelta: 8,
          relationshipDeltas: { tariro: 30, mai_rudo: 25, officer_makoni: 18 },
          setFlags: ['legacy_commuter_champion'],
          setPhilosophy: 'commuter_champion',
          outcomeText: 'Harare hails your fleet as the gold standard for dignified public transport!',
          memoryNote: 'Established the Commuter Champion Charter for Greater Harare.',
        },
        {
          id: 'ch6_fleet_industrialist',
          label: 'Metropolitan Industrialist Charter (+$3,500 Expansion Bond)',
          tradeoffHint: 'Massive capital injection for 14-corridor metropolitan dominance.',
          cashDelta: 3500,
          reputationDelta: 3,
          relationshipDeltas: { chipo_dube: 28, chairman_gondo: 20, kuda_chari: 12 },
          setFlags: ['legacy_fleet_industrialist'],
          setPhilosophy: 'fleet_industrialist',
          outcomeText: 'Institutional investors back your metropolitan expansion across all 16 districts!',
          memoryNote: 'Established the Metropolitan Industrialist Expansion Charter.',
        },
        {
          id: 'ch6_crew_cooperative',
          label: 'Crew Profit-Share Cooperative (+$1,500, +Big Sam & Tee Allies)',
          tradeoffHint: 'Unlocks deep crew devotion & industry-leading mechanical pride.',
          cashDelta: 1500,
          reputationDelta: 6,
          relationshipDeltas: { big_sam: 32, tee_moyo: 32, mai_rudo: 20 },
          setFlags: ['legacy_crew_cooperative'],
          setPhilosophy: 'crew_cooperative',
          outcomeText: 'Tee leads your flagship technical academy while Big Sam mentors the next generation of drivers!',
          memoryNote: 'Established Zimbabwe’s premier Crew Profit-Share Cooperative.',
        },
      ],
    },
    objectives: [
      {
        id: 'obj_ch6_fleet',
        label: 'Operate 5+ kombis across Greater Harare',
        kind: 'fleet_count',
        target: 5,
      },
      {
        id: 'obj_ch6_rep',
        label: 'Achieve 72+ Operator Reputation',
        kind: 'reputation_min',
        target: 72,
      },
      {
        id: 'obj_ch6_districts',
        label: 'Operate in 10+ unlocked Greater Harare districts',
        kind: 'districts_unlocked',
        target: 10,
      },
    ],
    rewardCash: 4000,
    rewardReputation: 6,
    unlockDistrictIds: [],
    completionSummary:
      'Season 2 Complete! You have forged a formidable Harare company — Season 3 (The City) now opens metropolitan contracts, high-capacity expansion & council negotiations!',
  },
  // =========================================================================
  // SEASON 3: THE CITY (Months 7–9)
  // =========================================================================
  {
    chapterNumber: 7,
    seasonNumber: 3,
    seasonTitle: 'Season 3 · The City',
    monthLabel: 'Month 7',
    title: 'Citywide Corridors',
    subtitle: 'Prove your fleet personally across Greater Harare’s arterial roads',
    leadSpeakerId: 'chairman_gondo',
    openingBrief:
      'Chairman Gondo spreads a Greater Harare arterial map over the rank table: "Running inner-city loops is one thing. Mastering Seke Highway, Bulawayo Road, and Mutare Road in person is how you earn citywide municipal contracts."',
    onboardingTip:
      'Enter Driving Mode on any owned kombi, expand into 11+ districts, and grow your licensed corridor network.',
    decision: {
      id: 'dec_ch7_municipal_tender',
      chapterNumber: 7,
      speakerId: 'chairman_gondo',
      title: 'Greater Harare Municipal Feeder Tender',
      dialogue:
        'Harare City Council is awarding a high-visibility suburban feeder contract linking industrial shifts with CBD interchanges. How do you pitch?',
      choices: [
        {
          id: 'ch7_compliance_bid',
          label: 'Zero-Defect VID Compliance Bid (-$600 audit, +5 Rep)',
          tradeoffHint: 'High upfront safety investment wins Officer Makoni & Tariro.',
          cashDelta: -600,
          reputationDelta: 5,
          relationshipDeltas: { officer_makoni: 22, tariro: 16, chairman_gondo: 14 },
          setFlags: ['ch7_compliance_bid'],
          outcomeText: 'Your immaculate VID & ZINARA ledger impresses council inspectors.',
          memoryNote: 'Won municipal feeder tender on strict VID compliance standards.',
        },
        {
          id: 'ch7_rapid_capacity_bid',
          label: 'High-Frequency Capacity Bid (+$900 mobilisation advance)',
          tradeoffHint: 'Immediate cash advance for aggressive fleet acquisition.',
          cashDelta: 900,
          reputationDelta: 2,
          relationshipDeltas: { chipo_dube: 18, chairman_gondo: 12, kuda_chari: -8 },
          setFlags: ['ch7_capacity_bid'],
          outcomeText: 'Council advances mobilisation funds to rush new kombis onto peak shifts.',
          memoryNote: 'Backed high-frequency fleet volume to capture municipal tenders.',
        },
      ],
    },
    objectives: [
      { id: 'obj_ch7_routes', label: 'Own 7+ Greater Harare corridors', kind: 'routes_owned', target: 7 },
      { id: 'obj_ch7_fleet', label: 'Operate 6+ active kombis', kind: 'fleet_count', target: 6 },
    ],
    rewardCash: 2600,
    rewardReputation: 4,
    unlockDistrictIds: ['mabvuku', 'tafara'],
    completionSummary:
      'Your kombis now serve East & South-West corridors reliably. Month 8 brings infrastructure & depot scale.',
  },
  {
    chapterNumber: 8,
    seasonNumber: 3,
    seasonTitle: 'Season 3 · The City',
    monthLabel: 'Month 8',
    title: 'Depots & Dominance',
    subtitle: 'Build industrial-grade facilities and fend off rival alliances',
    leadSpeakerId: 'tee_moyo',
    openingBrief:
      'Tee Moyo points toward Southerton’s smoke stacks: "With this many kombis running daily kilometres, roadside fixes won’t cut it anymore. Build out your depot infrastructure — bulk diesel, wash bays, and workshops."',
    onboardingTip:
      'Construct 3+ operational depot facilities and maintain Reputation 74+ across all districts.',
    decision: {
      id: 'dec_ch8_depot_strategy',
      chapterNumber: 8,
      speakerId: 'tee_moyo',
      title: 'Southerton Central Depot Expansion',
      dialogue:
        'A former industrial haulage yard in Southerton is available for lease. How do you configure your heavy support hub?',
      choices: [
        {
          id: 'ch8_inhouse_academy',
          label: 'In-House Mechanic & Driver Academy (-$900, +Big Sam & Tee)',
          tradeoffHint: 'Builds unmatched long-term fleet reliability and crew pride.',
          cashDelta: -900,
          reputationDelta: 5,
          relationshipDeltas: { tee_moyo: 24, big_sam: 22, mai_rudo: 12 },
          setFlags: ['ch8_academy'],
          outcomeText: 'Your mechanics train drivers on defensive Harare roadcraft and preventative care.',
          memoryNote: 'Built Harare’s premier driver & mechanic training depot in Southerton.',
        },
        {
          id: 'ch8_fuel_wholesaler',
          label: 'Bulk Diesel Trading Hub (+$1,200 syndicate rebate)',
          tradeoffHint: 'Strengthens cash reserves and finance ties with Chipo Dube.',
          cashDelta: 1200,
          reputationDelta: 2,
          relationshipDeltas: { chipo_dube: 24, chairman_gondo: 10 },
          setFlags: ['ch8_bulk_diesel'],
          outcomeText: 'Wholesalers grant your fleet priority diesel allocations during peak crunches.',
          memoryNote: 'Turned Southerton depot into a high-margin bulk fuel hub.',
        },
      ],
    },
    objectives: [
      { id: 'obj_ch8_structs', label: 'Operate 3+ depot facilities', kind: 'operational_structures', target: 3 },
      { id: 'obj_ch8_rep', label: 'Hold Reputation 74+', kind: 'reputation_min', target: 74 },
    ],
    rewardCash: 3200,
    rewardReputation: 4,
    unlockDistrictIds: ['borrowdale'],
    completionSummary:
      'Your Southerton & CBD infrastructure now rivals national bus fleets. Borrowdale executive runs await!',
  },
  {
    chapterNumber: 9,
    seasonNumber: 3,
    seasonTitle: 'Season 3 · The City',
    monthLabel: 'Month 9',
    title: 'Association Summit',
    subtitle: 'Command all 16 districts and lead Harare transport politics',
    leadSpeakerId: 'kuda_chari',
    openingBrief:
      'Kuda Chari meets you outside Harare Central Rank: "Every rank marshal from Mbare to Borrowdale knows your colours now. The question is whether we fight a fare war — or set the rules for the entire city."',
    onboardingTip:
      'Unlock 12+ Greater Harare districts and expand to 7+ kombis to enter Season 4: The Legacy.',
    decision: {
      id: 'dec_ch9_rival_summit',
      chapterNumber: 9,
      speakerId: 'kuda_chari',
      title: 'The Great Harare Operators Summit',
      dialogue:
        'Rival syndicates propose carving up Harare’s outer corridors. Do you strike a peace pact or compete head-to-head?',
      choices: [
        {
          id: 'ch9_fair_accord',
          label: 'Broker Transparent Fare & Safety Accord (+5 Rep, +HCOA)',
          tradeoffHint: 'Stabilises commuter fares and raises citywide respect.',
          cashDelta: -400,
          reputationDelta: 5,
          relationshipDeltas: { chairman_gondo: 24, tariro: 20, kuda_chari: 14 },
          setFlags: ['ch9_accord'],
          outcomeText: 'Commuters celebrate predictable fares and safer driving across major ranks.',
          memoryNote: 'Brokered the Harare Fare & Safety Accord at the Operators Summit.',
        },
        {
          id: 'ch9_open_competition',
          label: 'Reject Cartels & Dominate Open Routes (+$1,400 expansion)',
          tradeoffHint: 'Keeps aggressive route freedom and attracts investment.',
          cashDelta: 1400,
          reputationDelta: 2,
          relationshipDeltas: { chipo_dube: 20, kuda_chari: -18, mai_rudo: 10 },
          setFlags: ['ch9_open_market'],
          outcomeText: 'You refuse to split routes — your fleet will win every suburb on performance.',
          memoryNote: 'Rejected route cartels in favour of open citywide competition.',
        },
      ],
    },
    objectives: [
      { id: 'obj_ch9_districts', label: 'Unlock 12+ Greater Harare districts', kind: 'districts_unlocked', target: 12 },
      { id: 'obj_ch9_fleet', label: 'Operate 7+ kombis', kind: 'fleet_count', target: 7 },
    ],
    rewardCash: 3800,
    rewardReputation: 5,
    unlockDistrictIds: [],
    completionSummary:
      'Season 3 Complete! You are now a major metropolitan power — brace for Season 4: The Legacy!',
  },
  // =========================================================================
  // SEASON 4: THE LEGACY (Months 10–12 · 5 Strategic Endings + Endless Sandbox)
  // =========================================================================
  {
    chapterNumber: 10,
    seasonNumber: 4,
    seasonTitle: 'Season 4 · The Legacy',
    monthLabel: 'Month 10',
    title: 'The Great Fuel Crunch',
    subtitle: 'Keep Harare moving when diesel queues stretch for kilometres',
    leadSpeakerId: 'chipo_dube',
    openingBrief:
      'Chipo Dube calls from Samora Machel Ave: "National diesel deliveries are delayed and three rival fleets have parked their vans. Every commuter in Chitungwiza and Glen View is counting on whoever can keep wheels turning."',
    onboardingTip:
      'Maintain fleet condition, operate 8+ routes, and complete 500+ cumulative passenger journeys.',
    decision: {
      id: 'dec_ch10_crisis_response',
      chapterNumber: 10,
      speakerId: 'chipo_dube',
      title: 'Harare Transport Crisis Response',
      dialogue:
        'With rival kombis stranded in queues, fares are spiking across town. How does your company respond?',
      choices: [
        {
          id: 'ch10_hold_fares',
          label: 'Hold Standard Fares & Run Relief Shuttles (-$1,000, +8 Rep)',
          tradeoffHint: 'Cements legendary public loyalty across Harare.',
          cashDelta: -1000,
          reputationDelta: 8,
          relationshipDeltas: { tariro: 28, mai_rudo: 25, officer_makoni: 18 },
          setFlags: ['ch10_relief_hero'],
          outcomeText: 'Radio stations praise your fleet for refusing to gouge stranded workers.',
          memoryNote: 'Held fair fares during the Month 10 Harare Fuel Crunch.',
        },
        {
          id: 'ch10_premium_express',
          label: 'Launch Priority Express Fuel Surcharge (+$2,200 revenue)',
          tradeoffHint: 'Maximises war chest to buy out struggling competitors.',
          cashDelta: 2200,
          reputationDelta: -2,
          relationshipDeltas: { chipo_dube: 24, tariro: -16, kuda_chari: 12 },
          setFlags: ['ch10_express_margin'],
          outcomeText: 'Corporate commuters gladly pay express fares while your cash reserves surge.',
          memoryNote: 'Captured peak crisis margins with express diesel surcharges.',
        },
      ],
    },
    objectives: [
      { id: 'obj_ch10_routes', label: 'Own 8+ Greater Harare corridors', kind: 'routes_owned', target: 8 },
      { id: 'obj_ch10_journeys', label: 'Complete 500+ total passenger journeys', kind: 'journeys_completed', target: 500 },
    ],
    rewardCash: 4500,
    rewardReputation: 5,
    unlockDistrictIds: [],
    completionSummary:
      'Your empire weathered the fuel storm while rivals folded. Month 11 tests metropolitan leadership!',
  },
  {
    chapterNumber: 11,
    seasonNumber: 4,
    seasonTitle: 'Season 4 · The Legacy',
    monthLabel: 'Month 11',
    title: 'Metropolitan Reckoning',
    subtitle: 'Command a full modern fleet & Level 3 Central Rank hub',
    leadSpeakerId: 'officer_makoni',
    openingBrief:
      'Officer Makoni inspects your gleaming Quantum line-up: "Next month the Ministry announces Harare’s long-term urban mobility partners. Show the city a Level 3 hub, disciplined crews, and 80+ reputation."',
    onboardingTip:
      'Upgrade Central Rank to Level 3, grow your team to 12+ staff, and reach Reputation 78+.',
    decision: {
      id: 'dec_ch11_modernization',
      chapterNumber: 11,
      speakerId: 'officer_makoni',
      title: 'Digital Ticketing & Fleet Modernisation',
      dialogue:
        'Harare’s transport board wants operators to pilot cashless tap cards alongside USD/ZiG cash. Where do you invest?',
      choices: [
        {
          id: 'ch11_cashless_pilot',
          label: 'Roll Out Hybrid Tap-Card & Cash Terminals (-$1,200, +6 Rep)',
          tradeoffHint: 'Positions your company as Zimbabwe’s modern mobility pioneer.',
          cashDelta: -1200,
          reputationDelta: 6,
          relationshipDeltas: { officer_makoni: 26, tariro: 20, chipo_dube: 14 },
          setFlags: ['ch11_modern_pioneer'],
          outcomeText: 'Boarding times drop and commuters applaud transparent digital receipts.',
          memoryNote: 'Pioneered hybrid cashless commuter ticketing in Harare.',
        },
        {
          id: 'ch11_quantum_fleet_grant',
          label: 'Channel Funds into Flagship Quantum Expansion (+$1,800 grant)',
          tradeoffHint: 'Accelerates physical vehicle ownership across outer suburbs.',
          cashDelta: 1800,
          reputationDelta: 3,
          relationshipDeltas: { tee_moyo: 18, big_sam: 14, chairman_gondo: 16 },
          setFlags: ['ch11_hardware_first'],
          outcomeText: 'Fresh Quantum kombis roll onto Borrowdale, Westgate, and Chitungwiza lines.',
          memoryNote: 'Prioritised flagship Quantum fleet expansion across Greater Harare.',
        },
      ],
    },
    objectives: [
      { id: 'obj_ch11_rank', label: 'Upgrade Harare Central Rank to Level 3', kind: 'rank_level', target: 3 },
      { id: 'obj_ch11_rep', label: 'Achieve 78+ Operator Reputation', kind: 'reputation_min', target: 78 },
    ],
    rewardCash: 5500,
    rewardReputation: 6,
    unlockDistrictIds: [],
    completionSummary:
      'Every institution in Harare recognises your fleet. Month 12 is the final legacy vote!',
  },
  {
    chapterNumber: 12,
    seasonNumber: 4,
    seasonTitle: 'Season 4 · The Legacy',
    monthLabel: 'Month 12',
    title: 'The Legacy of Harare',
    subtitle: 'Choose your permanent 12-Month Empire Ending & unlock Endless Sandbox',
    leadSpeakerId: 'mai_rudo',
    openingBrief:
      'Auntie Mai Rudo smiles across a bustling Level 3 Central Rank: "Twelve months ago you started with a few kombis and a dream. Every street from Mbare to Borrowdale knows your horn. Now declare what your empire will stand for forever."',
    onboardingTip:
      'Choose one of 5 Legacy Endings, operate 8+ kombis across 14+ districts, and unlock Endless Harare Sandbox.',
    decision: {
      id: 'dec_ch12_final_legacy',
      chapterNumber: 12,
      speakerId: 'mai_rudo',
      title: 'Your Permanent Harare Transport Legacy',
      dialogue:
        'A full year of grit, driving, and strategy culminates today. Which of the five legacy charters defines your company?',
      choices: [
        {
          id: 'ch12_dominant_private',
          label: '1. Dominant Private Operator (+$6,000, Fleet Supremacy)',
          tradeoffHint: 'Unrivalled private transport powerhouse ruling Harare corridors.',
          cashDelta: 6000,
          reputationDelta: 5,
          relationshipDeltas: { chipo_dube: 30, chairman_gondo: 22, kuda_chari: 15 },
          setFlags: ['ending_dominant_private'],
          setPhilosophy: 'fleet_industrialist',
          outcomeText: 'Ending Unlocked: Dominant Private Operator — your brand owns the Harare skyline!',
          memoryNote: 'Crowned Harare’s Dominant Private Transport Operator.',
        },
        {
          id: 'ch12_commuter_first',
          label: '2. Commuter-First Operator (+10 Rep, Public Icon)',
          tradeoffHint: 'Beloved across every suburb for fair fares, safety & dignity.',
          cashDelta: 2500,
          reputationDelta: 10,
          relationshipDeltas: { tariro: 35, mai_rudo: 32, officer_makoni: 25 },
          setFlags: ['ending_commuter_first'],
          setPhilosophy: 'commuter_champion',
          outcomeText: 'Ending Unlocked: Commuter-First Operator — the people’s champion of Zimbabwean transit!',
          memoryNote: 'Crowned Harare’s Commuter-First Operator.',
        },
        {
          id: 'ch12_cooperative_empire',
          label: '3. Cooperative Transport Empire (+$3,500, Crew Owned)',
          tradeoffHint: 'Drivers, conductors, and mechanics share ownership of the empire.',
          cashDelta: 3500,
          reputationDelta: 8,
          relationshipDeltas: { big_sam: 35, tee_moyo: 35, mai_rudo: 26 },
          setFlags: ['ending_cooperative_empire'],
          setPhilosophy: 'crew_cooperative',
          outcomeText: 'Ending Unlocked: Cooperative Transport Empire — built by crews, owned by crews!',
          memoryNote: 'Founded Zimbabwe’s Cooperative Transport Empire.',
        },
        {
          id: 'ch12_contract_specialist',
          label: '4. Metropolitan Contract Specialist (+$4,500, Council Partner)',
          tradeoffHint: 'Premier municipal, university & corporate shuttle operator.',
          cashDelta: 4500,
          reputationDelta: 7,
          relationshipDeltas: { officer_makoni: 30, chairman_gondo: 28, chipo_dube: 22 },
          setFlags: ['ending_contract_specialist'],
          setPhilosophy: 'contract_specialist',
          outcomeText: 'Ending Unlocked: Metropolitan Contract Specialist — Harare’s official institutional partner!',
          memoryNote: 'Became Harare’s Metropolitan Contract Specialist.',
        },
        {
          id: 'ch12_diversified_company',
          label: '5. Highly Diversified Transport Company (+$5,000, Multi-Sector)',
          tradeoffHint: 'Kombis, workshops, bulk fuel & rank retail under one holding group.',
          cashDelta: 5000,
          reputationDelta: 6,
          relationshipDeltas: { chipo_dube: 28, tee_moyo: 26, mai_rudo: 24 },
          setFlags: ['ending_diversified_company'],
          setPhilosophy: 'diversified_empire',
          outcomeText: 'Ending Unlocked: Highly Diversified Transport Company — an enduring Zimbabwean conglomerate!',
          memoryNote: 'Built a Highly Diversified Zimbabwean Transport Conglomerate.',
        },
      ],
    },
    objectives: [
      { id: 'obj_ch12_fleet', label: 'Operate 8+ kombis across Greater Harare', kind: 'fleet_count', target: 8 },
      { id: 'obj_ch12_districts', label: 'Operate in 14+ Greater Harare districts', kind: 'districts_unlocked', target: 14 },
      { id: 'obj_ch12_rep', label: 'Achieve 80+ Operator Reputation', kind: 'reputation_min', target: 80 },
    ],
    rewardCash: 8000,
    rewardReputation: 10,
    unlockDistrictIds: [],
    completionSummary:
      '12-Month 4-Season Harare Campaign Complete! Endless Open-World Driving & Empire Sandbox is now permanently unlocked.',
  },
];

export function getChapterByNumber(num: number): StoryChapterDef {
  return (
    HARARE_STORY_CHAPTERS.find((c) => c.chapterNumber === num) ??
    HARARE_STORY_CHAPTERS[HARARE_STORY_CHAPTERS.length - 1]
  );
}
