# Kombi Empire — Closed-Beta Human Playtest Preparation Kit (`KE-BETA5` / `v0.9.0-rc.2`)

> **OPERATIONAL STATUS:** **PREPARATION PACKAGE FOR PRODUCT OWNER APPROVAL ONLY.**  
> Zero external testers have been contacted, zero invitations have been issued, and zero human playtest sessions have been executed during `KE-BETA5`.  
> **Mobile/Android Invites Hold:** Profile #5 (*Mobile-First Android Player*) MUST remain **HELD** until physical Android device testing is completed on real hardware.

---

## 1. Cohort Composition (5 Distinct Tester Profiles)

Recruit **5–8 real human testers** across five distinct backgrounds so findings expose onboarding, driving feel, economy clarity, narrative pacing, and hardware friction without author bias:

| Profile # | Archetype | Target Hardware & Browser | Recruitment Eligibility | Primary Lens |
| --- | --- | --- | --- | --- |
| **P1** | **First-Time Player** (unfamiliar with Kombi Empire & casual tycoon player) | Mid-range desktop/laptop, Chrome/Edge | Ready after Staging PG Deploy | Fresh-device onboarding, UI readability, early Day 1–3 clarity without hand-holding |
| **P2** | **Experienced Management / Tycoon Sim Player** (plays Cities: Skylines, Transport Fever, Football Manager) | Desktop Chrome or Firefox | Ready after Staging PG Deploy | Economy balance, loan/maintenance trade-offs, route pricing, reputation conduct, long-term depth |
| **P3** | **Driving-Focused Player** (plays ETS2, Forza, GTA driving) | Desktop Chrome (`Balanced`/`High`) | Ready after Staging PG Deploy | Kombi handling, chase/cockpit cameras, Harare OSM road navigation, contracts, traffic & collisions |
| **P4** | **Management-Focused Strategy Player** (avoids twitch driving unless rewarded) | Integrated-GPU laptop (Chrome or Firefox `Low`/`Balanced`) | Ready after Staging PG Deploy | Can the player build an empire primarily from Management Mode, plus integrated-GPU comfort? |
| **P5** | **Mobile-First Android Player** (mid-range Android phone, 4–6 GB RAM) | Physical Android phone (Chrome) | **HELD — BLOCKED until Physical Android Hardware Gate Passes** | Touch steering/pedals, legibility, thermal throttling, battery & mobile memory stability |

---

## 2. Informed Consent & Privacy Notice (Give Before Session)

Present to every tester prior to creating a staging account:

- **What this test is:** A closed beta evaluation of Kombi Empire (`v0.9.0-rc.2`) hosted on a temporary staging server. Staging saves may be wiped before public launch.
- **Privacy & Telemetry Default:** In-game diagnostic logging is **OFF by default**. You may play the entire beta with diagnostics turned OFF.
- **Optional Diagnostics:** If you choose to toggle diagnostics ON in `Cashflow → Saves` (or tick *"Attach anonymized diagnostic snapshot"* when submitting a bug), Kombi Empire records only pseudonymous session IDs (`ke_sess_*`), graphics preset, day/chapter/mode, FPS/draw-call counters, and coarse error messages — **never** your email, password, or personal files. You may clear local diagnostics or delete your staging account (`Account → Security → Delete Account`) at any time.
- **Voluntary Participation:** You may stop at any point; honest criticism ("I got bored", "I didn't understand what to click") is far more valuable than politeness.

---

## 3. Uncoached Playtest Session Protocols

> **Golden Observer Rule:** Do **NOT** explain buttons, mechanics, or optimal strategies unless the tester is genuinely stuck for `> 3 minutes` or hits a crash/softlock. Record *where* they hesitated before intervening.

### Session Type A — First-Time Session (`20–30 minutes`)
- **Goal:** Evaluate cold-start onboarding, first fare, first driving run, and first story choice.
- **Uncoached Prompt given to tester:**
  1. Open the staging URL on a clean browser profile (no prior saves).
  2. Start a brand-new Harare transport company, choose any Operator Background you like, and play naturally for 25 minutes.
  3. At some point, try **both** managing your kombi from the city overview AND taking the wheel yourself in Driving Mode.
  4. Before closing, save your game and note the single most confusing thing and the single most enjoyable moment.
- **Observer Checklist (Mark Pass / Friction / Fail + Timestamp):**
  - [ ] Completed First-Launch modal without asking how slots or backgrounds work
  - [ ] Understood starting cash, 1 battered H100 condition (`68%`), and Mbare–CBD corridor within 3 minutes
  - [ ] Collected first commuter fare and understood cashflow delta
  - [ ] Entered Driving Mode, drove on Harare streets, interacted (`[E]` or button) at a rank/fuel/workshop, and returned to Management Mode cleanly
  - [ ] Made Chapter 1 story choice and noticed its consequence
  - [ ] Encountered zero console crashes, zero UI overlaps, zero lost progress on page refresh

### Session Type B — Extended Session (`60–90 minutes`)
- **Goal:** Evaluate medium-term economy tension, maintenance/fuel/VID pressure, fleet expansion, Acts I–II narrative hooks, and sustained 30+ minute Driving/Management stability (serves as real-world human memory & thermal soak).
- **Uncoached Prompt given to tester:**
  1. Continue your company (or start fresh) for 60–90 minutes across multiple in-game days.
  2. Try to expand beyond your starter kombi (save up or take a loan), hire/manage staff, customize or repair a vehicle, open a second corridor or facility, and complete at least 2 Driving Mode contracts.
  3. Play through at least Chapters 1–3 and inspect the `Story` and `Empire` drawers.
- **Observer Checklist:**
  - [ ] Felt genuine financial tension (neither starved into hopelessness nor drowned in free cash)
  - [ ] Understood *why* reputation moved (checked `Reputation Conduct` breakdown)
  - [ ] Switched Graphics Quality preset (`Low` / `Balanced` / `High`) if needed and found frame rate comfortable
  - [ ] Experienced no progressive FPS drop, memory freeze, or chunk corruption after 30+ minutes of switching modes and districts
  - [ ] Found story characters (Mai Rudo, Tee Moyo, Chipo, Big Sam, Tariro) distinct and memorable

### Session Type C — Multi-Session Return (`Day 2 / Second Browser or Device`)
- **Goal:** Verify save reliability, cloud sync, multi-device conflict handling, and "want to come back tomorrow" pull.
- **Uncoached Prompt given to tester:**
  1. Return at least 12–24 hours later.
  2. Sign in to your staging account, sync/load your cloud save (ideally on a second browser or after clearing local cache), play 20+ minutes, and test creating a second save slot or resolving a save sync conflict if prompted.
  3. Submit one in-game feedback/bug report via `Account → Feedback`.
- **Observer Checklist:**
  - [ ] Cloud restore returned exact cash, fleet, story chapter, flags, and driving mastery with zero rollback
  - [ ] Remembered their company goals immediately upon returning ("clear next objective")
  - [ ] Successfully submitted structured in-game feedback report (verify arrival in staging `beta_feedback` table)

---

## 4. Structured Tester Feedback & Post-Session Questionnaire

Collect after each session (1–5 scale plus open text):

1. **First 10 Minutes Clarity (1–5):** How clear was it what to do first?
2. **Driving Feel & Visuals (1–5):** How enjoyable did driving the HiAce through Harare feel? Which camera did you prefer (`Chase`, `Far Chase`, `Hood`, `RHD Cockpit`)?
3. **Business & Economy Tension (1–5):** Did money, repairs, fuel, loans, and routes feel fair and meaningful?
4. **Harare Story & Cast (1–5):** Did the characters and choices feel grounded and impactful?
5. **Performance & Comfort (1–5):** Did frame rate, stuttering, or UI clutter ever pull you out of the game? (Record CPU/GPU/Browser/Preset.)
6. **Three Required Free-Text Answers:**
   - *Moment you felt most hooked:*
   - *Moment you felt most frustrated or confused:*
   - *Would you return to play again tomorrow without being asked? (Yes / Maybe / No — why?)*

---

## 5. Bug Triage & Severity SLA Workflow (Staging Beta)

All reports (in-game `beta_feedback` + observer notes) are triaged daily into four buckets:

| Severity | Definition | Required Action |
| --- | --- | --- |
| **P0 — Critical / Blocker** | Save loss/corruption, account/auth leak, unrecoverable softlock, crash/blank WebGL screen | Freeze invitations, reproduce immediately, hotfix & re-verify before resuming cohort |
| **P1 — Major Gameplay / Perf** | Severe FPS drop (`< 25 FPS` on supported preset), broken contract/story progression, economy exploit or unfair bankruptcy | Fix in next RC (`v0.9.0-rc.3`) before expanding cohort |
| **P2 — Polish / UX Friction** | Confusing label, minor HUD overlap, camera clipping, minor audio annoyance | Batch into weekly beta polish pass |
| **P3 — Feature / Wishlist** | New districts, new vehicle models, multiplayer ideas | Log to post-beta backlog — **do NOT scope-creep closed beta** |
