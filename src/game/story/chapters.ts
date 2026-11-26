import type { StoryChapterDef } from './types';

/**
 * Six-Month Narrative Arc — "Kombi Empire: The Road to Harare"
 * Every chapter binds to real simulation objectives, meaningful trade-off decisions,
 * character relationships, and physical Greater Harare metropolitan district unlocks.
 */
export const HARARE_STORY_CHAPTERS: readonly StoryChapterDef[] = [
  {
    chapterNumber: 1,
    monthLabel: 'Month 1',
    title: 'The First Load',
    subtitle: 'Prove your name at Harare Central Rank',
    leadSpeakerId: 'mai_rudo',
    openingBrief:
      'Auntie Mai Rudo leans against the Bay 1 rail: "Harare remembers two kinds of operators — the ones who disappear after their first gearbox repair, and the ones commuters trust every morning. Keep your kombis rolling, watch your fares, and earn your right to expand."',
    onboardingTip:
      'Watch your kombis load at Central Rank, inspect a vehicle or route, and let your first commuter runs complete to unlock Inner West & Industrial Harare.',
    decision: {
      id: 'dec_ch1_opening_stance',
      chapterNumber: 1,
      speakerId: 'mai_rudo',
      title: 'Setting Your Rank Reputation',
      dialogue:
        'Morning commuters are eyeing your bays while Mbare Kings crews try to shout over your conductors. How do you establish your brand on Week 1?',
      choices: [
        {
          id: 'ch1_fair_service',
          label: 'Run Clean, Fair-Fare Service (-$120 signage, +3 Rep)',
          tradeoffHint: 'Costs upfront cash, wins Mai Rudo & Tariro’s immediate respect.',
          cashDelta: -120,
          reputationDelta: 3,
          relationshipDeltas: { mai_rudo: 14, tariro: 16, kuda_chari: -6 },
          setFlags: ['ch1_brand_fair'],
          outcomeText: 'Commuters notice your tidy boarding queues and transparent fares.',
          memoryNote: 'Chose commuter trust & clean rank standards on Day 1.',
        },
        {
          id: 'ch1_hustle_margin',
          label: 'Preserve Cash & Hustle Peak Loads (+$150 quick charter)',
          tradeoffHint: 'Immediate working capital boost, but Tariro stays skeptical.',
          cashDelta: 150,
          reputationDelta: -1,
          relationshipDeltas: { chipo_dube: 10, kuda_chari: 8, tariro: -10 },
          setFlags: ['ch1_brand_hustle'],
          outcomeText: 'You pocket an early market charter while keeping every dollar liquid.',
          memoryNote: 'Prioritized early cashflow hustle over rank branding.',
        },
      ],
    },
    objectives: [
      {
        id: 'obj_ch1_journeys',
        label: 'Complete 45 passenger journeys',
        kind: 'journeys_completed',
        target: 45,
      },
      {
        id: 'obj_ch1_reputation',
        label: 'Hold Reputation at 62+',
        kind: 'reputation_min',
        target: 62,
      },
    ],
    rewardCash: 450,
    rewardReputation: 2,
    unlockDistrictIds: ['southerton', 'highfield'],
    completionSummary:
      'Your fleet proved reliable on inner Harare runs. Southerton Industrial & Highfield (Machipisa) are now open on the Greater Harare Metropolitan Map!',
  },
  {
    chapterNumber: 2,
    monthLabel: 'Month 2',
    title: 'People Who Keep You Moving',
    subtitle: 'Recruit mechanics, manage crew fatigue & grow your team',
    leadSpeakerId: 'tee_moyo',
    openingBrief:
      'Tawanda "Tee" Moyo wipes grease from his spanner: "Buying kombis is the easy part, boss. Keeping drivers rested, conductors sharp, and engines healthy is what separates a real business from scrap metal."',
    onboardingTip:
      'Open the Staff tab to recruit a Depot Mechanic (cuts wear & repair bills) and expand your crew.',
    decision: {
      id: 'dec_ch2_big_sam_offer',
      chapterNumber: 2,
      speakerId: 'big_sam',
      title: 'Big Sam’s Crew Standards',
      dialogue:
        'Big Sam pulls you aside after the evening peak: "Kuda Chari is offering quick cash bonuses to drivers who skip rest breaks. If you back proper shifts and a workshop mechanic, our crew will stay loyal for years."',
      choices: [
        {
          id: 'ch2_back_crew',
          label: 'Commit to Rested Shifts & Workshop Gear (-$220, +Crew Ally)',
          tradeoffHint: 'Upfront investment that builds deep loyalty with Big Sam & Tee.',
          cashDelta: -220,
          reputationDelta: 3,
          relationshipDeltas: { big_sam: 22, tee_moyo: 18, officer_makoni: 10 },
          setFlags: ['ch2_crew_first'],
          outcomeText: 'Big Sam nods firmly — word spreads around the rank that you treat crews fairly.',
          memoryNote: 'Backed crew rest standards and workshop safety tools.',
        },
        {
          id: 'ch2_push_targets',
          label: 'Demand Strict Daily Cash Targets (+$180 efficiency bonus)',
          tradeoffHint: 'Boosts short-term cash, strains trust with Big Sam.',
          cashDelta: 180,
          reputationDelta: -1,
          relationshipDeltas: { chipo_dube: 12, big_sam: -14, tee_moyo: -6 },
          setFlags: ['ch2_target_driven'],
          outcomeText: 'Daily discipline tightens, though senior drivers grumble about long hours.',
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
        label: 'Grow roster to 7+ employees',
        kind: 'staff_count',
        target: 7,
      },
    ],
    rewardCash: 650,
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
      'Six-Month Narrative Complete! Endless Metropolitan Endgame is now unlocked — expand across all 16 Greater Harare districts and 14 corridors!',
  },
];

export function getChapterByNumber(num: number): StoryChapterDef {
  return (
    HARARE_STORY_CHAPTERS.find((c) => c.chapterNumber === num) ??
    HARARE_STORY_CHAPTERS[HARARE_STORY_CHAPTERS.length - 1]
  );
}
