# Changelog

All notable changes to **Kombi Empire** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.9.0-rc.10] — `KE-DRIVE1`: Deliberate, Physical Kombi Handling

### Fixed (2026-12-06)
- **Root cause (`src/game/driving/vehiclePhysics.ts`):** The `KE-LIFE1` commit `55138e4` introduced a synthetic "overdrive" band from `58–94 km/h` with `OVERDRIVE_TORQUE_MULTIPLIER = 3.1`, a `LOADED_CRUISE_TORQUE_MULTIPLIER = 1.65` assist, sharply reduced rolling/aero drag, archetype ceilings raised to `164–186 km/h`, `HIGH_SPEED_GRIP_LOSS_MAX = 0.32`, and gear thresholds of `[22, 42, 72, 108, 168]`. That produced roughly `0–100 km/h` in `14.6 s`, `0–160 km/h` in `16.3 s`, a `164 km/h` top speed, and full-lock yaw above `140°/s` at highway speed. The last known-good physics commit was `4b8c55a`, whose top speed was only ~`54 km/h` because linear rolling drag dominated.
- **Correction:** Replaced the piecewise overdrive with a physical longitudinal model — `drive force = min(low-speed traction limit, engine power / speed)` and `resistance = constant rolling resistance + quadratic aerodynamic drag`. The stock H100 is now modelled with its documented `58 kW` 2.4 diesel (`eng_stock`), so it reaches ~`130–135 km/h` only after a long open-road run instead of exploding past `160`. H200 `75 kW`, Quantum `120 kW`, Caravan `80 kW`, and Coaster `96 kW` keep distinct ceilings.
- **Stability:** Removed the high-speed grip tax and mechanical stress overlay. Full-lock steering now uses a yaw-rate bound (`ASSISTED_MAX_YAW_RATE = 1.15`, `STANDARD_MAX_YAW_RATE = 1.35`) so a full-lock input holds a predictable ~`60–73°/s` from `20–130 km/h` instead of spinning the kombi. Gear thresholds follow the physical ceiling (`[20, 40, 65, 95, 140]`).
- **Measured H100 (empty, dry):** 0–40 `4.1 s`, 0–60 `7.65 s`, 0–100 `22.65 s`, 0–120 `41.9 s`, top ~`133.6 km/h` in 5th. Loaded dry top ~`119.8 km/h`; empty wet ~`131.7`; loaded wet ~`117`. Braking `60–0` `11 m`, `100–0` `31 m`, `130–0` `52 m`. 30/60/144 fps produce identical acceleration and ≤`1 m` braking variance.
- **Tests:** Added `tests/unit/keDrive1Handling.test.ts` (7 objective tests: progressive acceleration, mass/rain penalties, progressive braking without abrupt reverse, yaw consistency, coast-down, frame-rate stability, and 1×/4× SimSpeed invariance). Updated the explosive-overdrive expectations in `tests/unit/keLife1SpeedAndEnforcement.test.ts` to assert the new physical behaviour and extended the `tests/unit/openWorldDriving.test.ts` odometer window rather than weakening its threshold. Reproducible evidence in `docs/evidence/ke-drive1/`.
- **Known unrelated failure:** `tests/integration/keBeta4SaveCloudSecurity.test.ts:302` (writer lock expected `409`, got `200`) also fails at clean RC9 HEAD and is not caused by this change.
- **Deployment:** Promoted from `0.9.0-rc.9` to `0.9.0-rc.10`; `0.9.0-rc.9` is preserved for rollback.

## [0.9.0-rc.9] — `KE-UX1`: Text Hell Elimination & Game-First UX Overhaul

### Added & Changed (2026-12-05)
- **30-Second Visual Onboarding (`src/game/ui/campaignLaunchModal.ts`, `src/style.css`):** Removed the opening narrative wall, character backstory paragraphs, and 4-bullet summary from launch. Replaced with compact visual background cards (`Rank Connections`, `Workshop Trained`, `Saved Capital`) using real Harare 3D art thumbnails, Cash/Kombi bars, single-row save slot pills, and one primary `START SHIFT →` CTA that fits cleanly in a single viewport on desktop (`1366×820`) and mobile (`390×844`) with zero scrolling and zero SVGs.
- **Whole-Game Text Reduction (`hud.ts`, `drivingHud.ts`, `accountModal.ts`, `garageModal.ts`, `onboardingGuide.ts`):** Moved long chapter opening prose into a collapsed-by-default `Story Journal` toggle so players see actionable decisions and objectives immediately; shortened onboarding hints, empty-state notes, account/cloud callouts, quick tips, and drawer labels to crisp 1-sentence cues while preserving all Harare characters, lore, and `data-testid` hooks.
- **Automated Desktop & Mobile UX QA (`tests/browser/ke_ux1_onboarding_and_text_qa.spec.ts`):** Added Playwright checks verifying zero `<p>` narrative walls on onboarding, `<= 70` total words, zero horizontal/vertical card overflow on desktop and mobile (`390×844`), `< 30s` time-to-play, collapsed Story Journal lore, and road-first driving HUD.
- **Deployment:** Promoted from `0.9.0-rc.8` to `0.9.0-rc.9` and deployed atomically to `https://timire.co.zw/kombi-empire/` with `0.9.0-rc.8` + fresh PostgreSQL backup preserved for rollback.

## [0.9.0-rc.7] — `KE-LIFE1`: Living 1:1 Harare Open World (Release Candidate)

### Release Preparation (2026-11-30)
- Version promoted from `0.9.0-rc.6` to `0.9.0-rc.7`. RC6 remains preserved as the immediate rollback release.
- Closeout source commit is `67ed0e20b4e882391b394c257aaff34722723d46`; the release build must be generated from the clean RC7 commit containing closeout evidence and scoped Playwright route corrections.
- Product Owner explicitly authorized deployment to the existing public beta at `https://timire.co.zw/kombi-empire/`; independent verification and release-auditor approval both passed before the atomic cutover.

### Added & Implemented
- Restored genuine high-speed kombi performance through rebalanced pure-TS physics while preserving the protected low-speed rank/traffic/parking/reversing controls, steering assist and collision response.
- Added deterministic caution→citation speeding enforcement with fixed ZRP and visible mobile patrol sources, cooldowns, graduated fines and every debit routed through `SimulationEngine.applyCashChange()`.
- Rebuilt the Driving HUD as a road-first hierarchy: key-hint wall removed, top actions reduced, essential speed/navigation/passenger/enforcement cues preserved, and desktop/mobile overflow checks retained.
- Replaced the rejected KE-LIFE1 HUD with the `KE-UI1` road-first edge composition: one top strip, one navigation cue, one instrument cluster, one contextual prompt, one edge alert, one transient toast, a compact coachmark and an on-demand drawer. Duplicate destination/distance/passenger copy was removed, icon-only actions gained accessible labels/tooltips, and mobile `390×844` geometry/touch-target gates were strengthened. No driving physics, passenger, cash, save-schema, backend, dependency or asset changes are included.
- Added deterministic district/hour/weather traffic profiles, bounded police patrol lifecycles, OSM-derived crossing/signal/restriction/speed-sign metadata, district-specific instanced roadside decor, and bounded rank NPC roles (mahwindi, vendors, pedestrians, ZRP and council officers).
- Wired these runtime-only systems in `src/main.ts` and the driving renderer with explicit frame ordering: traffic profile before `session.step()`, patrol observation after `step()` and before audio pulses; no Save V12 schema field was added.

### Safeguards & Honest Status
- Closeout evidence is recorded in `docs/reports/KE-LIFE1_CLOSEOUT_GIT_STATE_REPORT.md`, `KE-LIFE1_HIGH_SPEED_VALIDATION_REPORT.md`, `KE-LIFE1_WORLD_RUNTIME_AUDIT.md`, `KE-LIFE1_HARARE_AUTHENTICITY_GAP_REPORT.md` and `KE-LIFE1_HUD_AND_BROWSER_HARNESS_REPORT.md`.
- The rejected KE-LIFE1 HUD was replaced by `KE-UI1`; evidence is in `docs/reports/KE-UI1_{INVESTIGATION,IMPLEMENTATION_PLAN,IMPLEMENTATION,VISUAL_QA,VERIFICATION,DEPLOYMENT,SESSION}_REPORT.md`. PO visual acceptance was confirmed on 2026-11-30; independent technical verification returned `PASS` in round 4 after D1–D9 remediation, and the release audit passed before cutover.
- Real integrated physics reached `164 km/h` empty and `160.2 km/h` loaded H100 speeds; worn loaded H100 reached `156.5 km/h`. Human feel validation remains `PENDING`.
- OSM road geometry is real (`59,600` segments / `7,559.2 km`), but building footprints and land-use polygons remain absent; mobile patrols are simulation-only and council officers were not visually sampled. These beta limitations are documented in `docs/reports/KE-LIFE1_HARARE_AUTHENTICITY_GAP_REPORT.md` and `KE-LIFE1_WORLD_RUNTIME_AUDIT.md`.
- PO visual acceptance of `KE-UI1` was confirmed on 2026-11-30; the broader `G10 Human Validation` gate remains `PENDING` (`0/5` unaided sessions).
- **Deployed:** **YES** — clean `258a837` build cut over atomically on 2026-11-30; live `/kombi-empire/build-manifest.json` reports `0.9.0-rc.7 @ 258a837` with client `577356c16519…` and backend `1f9970ab1dfe…`. RC6 remains preserved for rollback. Evidence: `docs/reports/KE-UI1_DEPLOYMENT_REPORT.md`.

---

## [Unreleased]

### Added & Implemented
- Added a licensed Bungee display role, original Canvas 2D Kombi Empire brand mark, and canvas-rendered PNG favicon while retaining readable Inter body text and tabular IBM Plex Mono telemetry.
- Reworked the existing loading overlay to show actual asset/scene progress and the Blender-authored `ke-art1-loading-kombi.glb` in the existing Three.js renderer; the preview advances with progress, is disposed at completion, and transitions to a ready state.
- Replaced the driving/management SVG icon family and metropolitan SVG map with non-SVG glyphs, Canvas 2D roads, and accessible HTML district controls; replaced mobile steering arrows and text pedals with a rendered wheel and distinct gas/brake pedals.
- Added a repeatable zero-SVG source/entry/public asset guard and focused unit/browser assertions. Loading-vehicle preview failures no longer block game boot; the optional request has a bounded wait and late model resources are disposed.
- No simulation, driving physics/input authority, persistence, backend, or dependency changes. Deployment is authorized but remains blocked on the failing/incomplete full-suite and independent release-verification gates; no release was built or deployed.

## [0.9.0-rc.8] — `KE-ART1`: Licensed Identity and Loading Preview (Release Candidate)

### Release State
- RC8 packages the licensed Bungee/Inter/IBM Plex Mono identity, original Canvas 2D Kombi Empire brand, Blender-authored loading kombi, and shared-renderer loading preview.
- The optional GLB request is bounded and aborted through a dedicated Three.js loading manager on timeout or preview teardown; late GLB completion disposes the model defensively.
- Production asset references must use `/kombi-empire/`; deploy artifacts must be built with `VITE_BASE_PATH=/kombi-empire/`.
- Deployment authorization is explicit. This release preserves RC7 for rollback and makes no Nginx, database, backend, Save V12, or sibling-site changes.

---

## [0.9.0-rc.6] — `KE-SOUND1`: Simulation-Driven Harare Soundscape (Release Candidate)

### Release Preparation (2026-11-28)
- Product Owner explicitly authorized deployment to the existing public beta URLs with the instruction "push to my site and let's test" (session of 2026-11-28). This is written release authorization for this exact `ke-sound1` integration (code commit `212bfe5`).
- Version promoted from `0.9.0-rc.5` to `0.9.0-rc.6` before the clean release build; RC5 remains intact as the immediate rollback release at `/opt/kombi-empire/releases/0.9.0-rc.5/`.
- Build target is `VITE_BASE_PATH=/kombi-empire/ npm run build` so all bundled HTML/asset URLs stay under the live `/kombi-empire/` subpath; no server, Nginx, PostgreSQL, DNS, dependency or Save V12 schema change is included.

### Added & Implemented
- Added a presentation-only `AudioDirector` facade (`src/game/audio/audioDirector.ts`, `audioTypes.ts`, `audioProfiles.ts`) that translates live simulation, driving physics, rank/POI, civilian traffic, weather and camera state into engine, road, traffic, crowd/environment and weather layers with anti-repeat cue routing. No authoritative simulation state, cash ledger, passenger conservation logic or Save V12 schema was changed.
- Extended `HarareAudioEngine` (`src/game/audio/harareAudio.ts`) with six buses (`master`, `engine`, `traffic`, `crowdEnvironment`, `effects`, `voice`), gesture unlock, optional stereo panning, bounded active voices (`28`), asset-loop replacement, diagnostics and deterministic cleanup; procedural layers remain the fallback for every curated asset.
- Added five vehicle archetype profiles with distinct H100/H200/Quantum engine character and six Harare zone profiles mapped across all 16 districts. Fixed a real integration bug where the engine profile had been selected by fleet instance ID instead of `archetypeId` (`src/main.ts:1796-1799`).
- Replaced the three legacy Saves sliders with six labelled, keyboard-accessible mix controls plus mute and `Restore default mix` (`src/game/ui/hud.ts:3062-3073`). Settings persist in device-level `kombi_empire_audio_settings_v2` with RC5 key migration and rollback coherence (`src/game/audio/audioSettings.ts:11-127`); campaign saves are untouched.
- Catalogued and hashed the complete local Sonniss GDC 2026 source bundle (`347/347` WAVs, `8,024,641,900` source bytes, XLSX `1:1` reconciliation) and processed `13` licensed, traceable candidates to `48 kHz / 16-bit` (`18,912,572` bytes) as optional enhancements. No raw bundle redistribution, alternate library, AI voice, fake accent or foreign-language walla was shipped.
- Documented Shona/English code-switching scripts, consent requirements and the exact prohibition on synthetic voices in `docs/reports/KE-SOUND1_RECORDING_SPECIFICATION.md`. The `voice` bus exists, but `voiceAssetsEnabled = false` and no voice asset is active.

### Tested Locally
- `npm run typecheck` exit `0`; focused audio Vitest `15/15` including the `sfxVolume` patch-alias regression. Pre-remediation full Vitest passed `189 / 1 skipped`; post-remediation full rerun was environment-limited by host CPU saturation (`100%` across five samples) and is recorded as `NOT TESTED` as a clean gate, not hidden or asserted away.
- `VITE_BASE_PATH=/kombi-empire/ npm run build` exit `0`; clean release manifest `0.9.0-rc.6 @ 87c0294` (`git.dirty:false`), client SHA-256 `42094779abc0…`, backend SHA-256 `1f9970ab1dfe…`, `461` files / `57,504,396` bytes; both HTML entrypoints reference `/kombi-empire/assets/`. Windows `core.autocrlf=true` had injected CRLF into two compiled backend template literals; normalising build output to Git's committed LF restored byte-for-byte identity with the deployed RC5 backend (`1f9970ab…`) and zero backend source changes.
- `npx playwright test tests/browser/ke_sound1_audio_demos.spec.ts`: `24 passed (5.1m)` across Chromium, Firefox and mobile-viewport Chrome for demos A–H (vehicle identities, engine/road, zones, traffic pass-by, cockpit/exterior, rain, gameplay cues, mix/persistence/mobile).
- Focused regression subset passed all Chromium cases with Management Mode `97/114` desktop and `95/96` mobile steady draw calls; five long-running Firefox/mobile legacy cases timed out and are recorded honestly as `NOT TESTED`, not hidden or asserted away. Full `npm run test:browser` remains not green as a single harness because legacy specs open the game at `/` while the current landing page occupies `/` (`/play/` is the game route).

### Safeguards & Honest Status
- **Verified:** `PASS` from the independent read-only `technical-qa-verifier` re-review after both CONDITIONAL findings were closed (`sfxVolume` alias normalisation and ADR lifecycle wording). Model separation was unavailable (same Big Pickle model), and full-suite/browser items remain `NOT TESTED`. Evidence: `docs/reports/KE-SOUND1_VERIFICATION_REPORT.md`.
- **Human Validated:** `PENDING` — no human listening pass, no loop-seam/spectral review and no uncoached Product Owner playtest. All 13 curated assets remain `PENDING — technical candidate only`.
- **Deployed:** `YES` (2026-11-28). Product Owner authorized cutover; independent `release-auditor` verdict `PASS` with `PROCEED WITH CUTOVER: YES` (plus a re-audit after CRLF manifest correction). Fresh RC5 release + `kombi_empire_beta` PostgreSQL backups verified at `/var/backups/kombi-empire-beta/ke-rc6-cutover-20261128T100732Z/`; `/opt/kombi-empire/current` switched atomically to `0.9.0-rc.6` at `10:14:43Z`; service active; anonymous HTTPS manifest/health/asset/browser checks passed with zero console errors. Full evidence and honest caveats: `docs/reports/KE-SOUND1_DEPLOYMENT_REPORT.md`. Pre-cutover milestone detail: `docs/reports/KE-SOUND1_AUDIO_PRODUCTION_AND_IMPLEMENTATION_REPORT.md`.

## [0.9.0-rc.5] — `KE-PLAY1`: Driving HUD Button Layout Hotfix

### Fixed (Live RC4 Regression)
- Restored `.drv-top-actions` wrapping and made `.drv-btn` size to its label with centred, non-shrinking text. RC4 had changed the top action row to `flex-wrap: nowrap`, compressing buttons such as MAP, Camera, Lights, Recover, Map Mode and Assist below their text width and visibly misaligning labels.
- RC4 remains preserved as the immediate rollback release; no simulation, save, backend, asset, or dependency changes are included in this hotfix. `G10 Human Validation` remains `PENDING`.

### Deployed (2026-11-28)
- Product Owner authorized immediate correction of the live HUD regression. Independent `release-auditor` verdict `PASS` with `PROCEED WITH CUTOVER: YES`; clean build `30225f8` (`clientBuildSha256=77dad783…`, save schema `V12`).
- Fresh RC4 + `kombi_empire_beta` PostgreSQL backups were verified at `/var/backups/kombi-empire-beta/ke-rc5-cutover-20261128T044104Z/`; RC3 and RC4 release directories remain intact.
- `/opt/kombi-empire/current` now points atomically to `0.9.0-rc.5`; `kombi-empire-api.service` is active; live anonymous HTTPS manifest reports `0.9.0-rc.5` with no Basic Auth and preserved `noindex`/HSTS/security headers.
- Live full asset/browser load was slowed by the local route to the host (≈90 s for a 300 KB texture), so geometry was verified against the hash-matched deployed artifact via route mirroring at `1366×820` and `412×839`: all seven HUD buttons fit their labels with `overflowPx=0` and zero console errors. `G10 Human Validation` remains `PENDING`.

## [0.9.0-rc.4] — `KE-PLAY1`: Authorized Public Beta Release Candidate

### Release Preparation (Clean Build from Verified Integration)
- Product Owner explicitly authorized deployment of the completed KE-PLAY1 build to the existing public beta URLs; `G10 Human Validation` remains `PENDING` because real tester sessions are the purpose of the release.
- Reconstructed Git state: latest complete integration is `a49abf3` (`fix(KE-PLAY1): complete first-shift journey and Harare world consistency`), which supersedes the historical `84c66bb` reference and contains all four lanes plus later integration fixes.
- Audited local and external worktrees: Codex Lane D `24c6a33` is an older pre-integration snapshot; the uncommitted Gemini Lane B `vehiclePhysics.ts`/`navigationGuidance.ts` files are a superseded experimental variant whose verified equivalents (including off-route reroute handling in `drivingSession.ts` and assisted driving settings) are present in `a49abf3`. No useful approved work is stranded.
- Removed the stale nested `.worktrees/lane-b` worktree; its branch commit `102daa0` remains in history as an ancestor of `a49abf3`, and the main working tree is clean before the release build.
- Bumped package version from `0.9.0-rc.3` to `0.9.0-rc.4`; RC3 is preserved as the rollback release.

## [Unreleased] — `KE-OPS1`: Kombi Empire Multi-Agent Engineering Operating System (`v0.9.0-rc.3` Baseline Preserved)

### Process & Governance Infrastructure (Zero Application Source Code Changes · Not Deployed)
- Reconciled root `AGENTS.md` (`10,222` bytes) to the actual `v0.9.0-rc.3` dual-mode architecture (Harare Transport Tycoon × 1:1 Open-World 3D Driving Simulator, 21 `src/game/` domains, `server/` backend, Save V12, `< 120` Management DC, GPU instancing Driving baseline, 5-state lifecycle discipline).
- Added 7 native Antigravity specialist agent definitions under `.agents/agents/` (`project-orchestrator`, `gameplay-designer`, `driving-engineer`, `world-integrity-auditor`, `ui-ux-auditor`, `technical-qa-verifier`, `release-auditor`) and runbook skill `.agents/skills/kombi-engineering-os/SKILL.md`.
- Established `docs/ops/` policies: `01_ORCHESTRATION_POLICY.md`, `02_INDEPENDENT_VERIFICATION_PROTOCOL.md`, `03_PRODUCT_QUALITY_GATES.md` (11 gates), `04_MILESTONE_REPORT_TEMPLATES.md` (5 templates & 5 distinct lifecycle states), `05_BETA_FEEDBACK_LOOP.md`, `BETA_FEEDBACK_REGISTER.md` (`FB-001`–`FB-007`), and `06_DOC_RECONCILIATION_AUDIT.md` (`R1`–`R9`).
- Demonstrated the operating system live via a 3-lane read-only specialist audit of outstanding `KE-PLAY1` RC3 defects (`docs/reports/KE-PLAY1_INVESTIGATION_REPORT.md`) and a two-pass independent read-only `pro`-model verification review (`Pass 1: FAIL` catching 3 defects → remediated → `Pass 2: PASS`, logged in `docs/reports/KE-OPS1_VERIFICATION_REPORT.md` and `docs/reports/KE-OPS1_ENGINEERING_OPERATING_SYSTEM_REPORT.md`).

## [Unreleased] — `KE-PLAY1`: First-Shift Gameplay Usability, Turn-by-Turn Navigation & Harare World Consistency (Verified Locally · Not Deployed)

### Fixed (`FB-001`–`FB-007`)
- **Passenger destinations & conservation (`FB-001`):** Boarding at a rank/bus stop now creates an explicit `ActivePassengerTrip` with origin/destination POIs; GPS follows onboard passengers, wrong stops are refused with `canExecute: false`, fares are paid only on valid drop-off, and `passengerState.accounting` reconciles with `verifyPassengerConservation().diff === 0` across board/top-up/alight/orphaned-queue paths.
- **First-shift clarity (`FB-002`):** Added pure-TS 5-step `onboardingGuide`, persistent Management/Driving objective strip, skip/minimize/restart controls, and save-safe completion for veteran Day 1+ profiles.
- **Driving confidence (`FB-003`):** Progressive keyboard steering, `Assisted`/`Standard` modes with steering sensitivity `0.60–1.40`, `0.28 s` brake-to-stop cushion before Reverse, forgiving tangent guardrail slide, persisted local preferences, and an on-demand Controls/Assist drawer.
- **Road stability (`FB-004`):** Depth/precision tiers, opposing `polygonOffset`, junction-trimmed yellow lines, continuous world-arc-length white dashes, sunken intersections, and world-locked terrain UV eliminate shimmer and the scrolling-ground artifact without changing `graphicsQuality.ts` budgets.
- **Map correspondence (`FB-005`):** Heading-Up/North-Up minimap with rotating compass, `280 m` map radius inside a `420 m` minimum road-chunk radius, deterministic long-segment clipping, and shared `+X East / -Z North / +Z South` chirality across minimap, 3D scene, and route guidance.
- **HUD clarity & mobile (`FB-006`):** 3-tier visibility hierarchy, auto-fading toasts (`3.6 s`), docked prompt clear of the kombi, compact minimap, and coarse-pointer drawer offset that no longer covers top controls on `390×844`.
- **Copy hygiene (`FB-007`):** Rewrote player-facing story, contract, HUD, account, launch-modal, transit, and telemetry strings so internal terms (`Off-Screen`, `TERTIARY`, `Local 3D`, `Sim Tier`, `Schema V12`, `Route Recon`, `Story Contract`, `zero PII`, etc.) no longer leak into gameplay.

### Added & Verified
- Pure-TS `navigationGuidance.ts` with `TurnManeuverKind`, off-route detection `> 38 m`, `1.8 s` reroute cooldown, and U-turn handling; `tests/browser/ke_play1_usability_qa.spec.ts` covers the entire fresh-campaign passenger journey on Chromium, Firefox, and mobile.
- Four isolated lane sessions (`gameplay-designer`, `driving-engineer`, `world-integrity-auditor`, `ui-ux-auditor`) merged through a single integration owner into `src/main.ts`, with independent read-only verification.
- `npm run typecheck` exit `0`; `npm run build` exit `0`; full Vitest `42 passed / 1 skipped` files and `176 passed / 1 skipped` tests; Playwright `12 passed` functional/draw-call suite and `3 passed` KE-BETA5 sustained benchmark/soak suite.
- Management Mode steady draw calls remain `< 120` (Chromium `97/114`, Firefox `97/114`, mobile `95/96`). KE-BETA5 Chromium Balanced improved to `93 DC / 55.9 FPS` and Low to `76 DC / 56.3 FPS` versus `98 DC / 52 FPS` baseline.
- Independent `technical-qa-verifier` verdict: **`PASS`** with zero deleted/skipped/weakened assertions, zero pure-TS code leaks, Save V12 + legacy `V1..V12` compatibility intact, and no `server/`, dependency, telemetry, audio, or `graphicsQuality.ts` changes. See `docs/reports/KE-PLAY1_VERIFICATION_REPORT.md`.

### Safeguards & Honest Status
- **Human Validated:** `PENDING` — [KE-PLAY1_HUMAN_VALIDATION_REPORT.md](docs/reports/KE-PLAY1_HUMAN_VALIDATION_REPORT.md) requires `4/5` unaided first-time testers; `0/5` evidenced so far. Feedback items are `FIXED — AWAITING HUMAN RETEST`, not closed.
- **Deployed:** `NO` at the time this KE-PLAY1 report was written — no live cutover, no RC tag, no Product Owner authorization, and no release-auditor gate. This status is historical and is superseded by the `0.9.0-rc.4` section above and the final deployment report. `G4` audio remains N/A (`KE-SOUND1` suspended).
- Final consistency report: `docs/reports/KE-PLAY1_GAMEPLAY_USABILITY_AND_WORLD_CONSISTENCY_REPORT.md`.

## [0.9.0-rc.3] — `KE-WEB1`: Public Landing Page Rewrite, Build Identity Reconciliation & `/play/` Route Hardening

### Changed & Deployed Live (`https://timire.co.zw/kombi-empire/`)
- Rewrote [index.html](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/index.html) for ordinary players (Hero, Management + Driving overview, Business, Driving, Campaign, Public Beta & FAQ), removing all developer jargon (`PostgreSQL`, `IndexedDB`, `WebGL draw calls`, `Blender-authored`) and adding 4 real in-engine driving & campaign screenshots (`public/media/harare-driving-cbd.jpg`, `harare-cockpit-rhd.jpg`, `harare-sunset-mbare.jpg`, `harare-campaign-story.jpg`).
- Reconciled release identity by committing cleanly at `b768c83` before building `v0.9.0-rc.3` (`git.dirty: false`, `clientBuildSha256=f667a5849bde...`, `backendBuildSha256=1f9970ab1dfe...` unchanged) and deploying atomically to `/opt/kombi-empire/releases/0.9.0-rc.3/` (keeping `0.9.0-rc.2` intact for rollback).
- Hardened `/kombi-empire/` and `/kombi-empire/play/` Nginx blocks with `Cache-Control: no-cache, must-revalidate` and clean `try_files $uri $uri/ =404;` (zero `auth_basic`).
- Verified live anonymous `HTTP 200` (`0` 401s) in fresh, returning-profile, and mobile Chrome browsers (`play-Csg5BXds.js`), plus `welcome_and_launch.spec.ts` and `fresh_device_beta_qa.spec.ts` passing (`0` console errors). Documented in `docs/reports/KE-WEB1_PUBLIC_WEBSITE_AND_PLAY_ROUTE_REPORT.md`.

## [Unreleased] — `KE-DEPLOY3`: Remove Nginx Basic Auth Gate & Restore Public Beta Link Access (`https://timire.co.zw/kombi-empire/`)

### Corrective Operational Change (Zero Changes to Frozen `v0.9.0-rc.2` Application Code)
- Removed all 12 `auth_basic` and `auth_basic_user_file` directives across the `/kombi-empire*` Nginx location blocks in `/etc/nginx/sites-available/timire`, deleted `/etc/nginx/htpasswd-kombi-beta` and `/root/.kombi-beta-gate-credentials`, validated with `nginx -t`, and reloaded Nginx cleanly while preserving HTTPS, HSTS (`max-age=31536000`), `X-Robots-Tag: noindex`, security headers, `kombi_empire_beta`, and all sibling websites (`/` `/stacked/` `/crazy-eights/` `/site/`).
- Verified anonymous live HTTPS access (`HTTP 200`, `WWW-Authenticate: NONE`, `auth401Count: 0` in clean Chrome browser) across `/kombi-empire/`, `/kombi-empire/play/`, `/kombi-empire/api/health`, `/kombi-empire/build-manifest.json`, GLBs, PNG textures, and OSM road data. Documented in `docs/reports/KE-DEPLOY3_PUBLIC_BETA_ACCESS_REPORT.md`.

## [Unreleased] — `KE-DEPLOY2`: Authorized Controlled-Beta Cutover to `https://timire.co.zw/kombi-empire/` (`v0.9.0-rc.2` Frozen @ `eb36dca`)

### Deployed & Verified Live (Zero Changes to Frozen `v0.9.0-rc.2` Application Code)
- Deployed frozen `kombi-empire@0.9.0-rc.2` (`VITE_BASE_PATH=/kombi-empire/`, `clientBuildSha256=ec4177f9afab...`, `backendBuildSha256=1f9970ab1dfe...`) to `timire.co.zw` (`161.97.115.59`, `vmi3038632`) via atomic release `/opt/kombi-empire/releases/0.9.0-rc.2/` (`current` symlink).
- Backed up prior `/var/www/kombi-empire*`, `/etc/nginx/sites-available/timire`, `kombi-empire-api.service`, and native `pg_dump --format=custom` of existing `kombi_empire` (preserved untouched) to `/var/backups/kombi-empire-beta/pre-cutover-20261127T131909Z/`.
- Provisioned dedicated `kombi_empire_beta` PostgreSQL 16.15 database (`kombi_empire_beta_app`, `8` tables, `21` indexes), daily `03:35 UTC` custom-format backup cron (`/etc/cron.d/kombi-empire-beta-backup`), and passed the 14-step native `pg_dump` (`324 ms`) / `pg_restore` (`538 ms`) drill (`exit code 0`).
- Enabled scoped Nginx Closed-Beta Basic Auth gate (`/etc/nginx/htpasswd-kombi-beta`, `401` unauthenticated, `200` authenticated), `X-Robots-Tag: noindex`, and explicit `Strict-Transport-Security` on all `/kombi-empire*` blocks while keeping `timire.co.zw/` and all sibling routes (`200 OK`) intact.
- Verified live HTTPS API E2E (register `201` with `smtpConfigured=false` & `devVerificationTokenExposed=false`, `HttpOnly; Secure; Path=/kombi-empire` cookie, Save V12 upload, `409` stale conflict, logout/login restore, `404` cross-user isolation, `DELETE /api/auth/account` cleanup) and `102/102` live HTTPS asset sweep (`62/62` GLBs, `24/24` PNGs, OSM manifest & sectors). Recorded full evidence in `docs/reports/KE-DEPLOY2_TIMIRE_BETA_CUTOVER_REPORT.md`.

## [Unreleased] — `KE-BETA6`: Desktop Closed-Beta Staging Templates, Native PostgreSQL Drill Automation & Operations Pack (`v0.9.0-rc.2` Frozen @ `eb36dca`)

### Operational Readiness (Zero Changes to Frozen `v0.9.0-rc.2` Application Code)
- Verified bit-for-bit reproducibility of frozen **`v0.9.0-rc.2` (`eb36dca`, `dirty=false`)** (`clientBuildSha256=d94dcd74fafb...`, `backendBuildSha256=1f9970ab1dfe...`).
- Added isolated Linux staging deployment templates under `ops/staging/` (`kombi-empire-staging.env.example`, `nginx-kombi-empire-staging.conf.template`, `kombi-empire-staging.service.template`) aligned strictly to `server/src/config.ts` (`TRUST_PROXY=true`, `COOKIE_SECURE=true`, `EXPOSE_DEV_TOKENS=false`, `kombi_empire_staging` DB isolation).
- Added reproducible 14-step native Linux PostgreSQL `pg_dump --format=custom` / `pg_restore --clean --if-exists` drill automation (`scripts/staging/run_native_pg_backup_restore_drill.sh` + `scripts/staging/verify_drill_http.mjs`, syntax-verified via `node --check`).
- Added turnkey Desktop Closed-Beta Operations & Session Playbook (`docs/release/KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md`) and standalone Physical Android Manual Qualification Checklist (`docs/release/KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md`).
- Published `docs/reports/KE-BETA6_DESKTOP_CLOSED_BETA_ACTIVATION_REPORT.md` — **Status: `BLOCKED`** strictly on external resources (isolated Linux staging host authorization, 4–6 desktop human testers, and separate physical Android hardware track). Public production (`https://timire.co.zw/kombi-empire`) remains untouched and strictly **ON HOLD**.

## [0.9.0-rc.2] — `KE-BETA5`: Driving Mode GPU Instancing, Live PostgreSQL 17.2 Validation & External Beta Qualification (`ADR-022`)

### Added & Optimized
- **Scene-Wide Driving Mode GPU Instancing, Frustum Culling & Pipeline Optimization (`drivingStaticInstancer.ts`, `harareDrivingScene.ts`, `drivingHud.ts`, `graphicsQuality.ts`, `style.css`, `main.ts`):**
  - Replaced per-chunk `gltf.scene.clone(true)` building/prop/commuter meshes (`~2,035` draw calls in Dense CBD) with `DrivingStaticInstancedRenderer`: bakes each Blender 4.5 static GLB prototype once into 1–3 vertex-colored layers and instances across all active 420 m chunks with 2D camera view-cone frustum culling and zero material cloning leaks.
  - Added 2D camera frustum culling to the 7-class civilian traffic pool, 720 m distance culling per Harare Hero Landmark, and collapsed ~40 individual POI ground beacon rings into 1 `InstancedMesh`.
  - Switched matte roads, sidewalks, lot pads, buildings, and Highveld terrain to `MeshLambertMaterial` (with `#C6CBD2` neutral multiplier restoring authentic charcoal-grey Harare tarmac), replaced Low/Balanced Driving Mode shadow FBO passes with a zero-FBO grounded contact shadow plane while syncing `renderer.shadowMap.enabled`, replaced Low/Balanced night `SpotLight` toggling with an additive ground-projected headlight beam mesh (eliminating 750 ms dusk shader recompiles), removed `backdrop-filter: blur(8px)` from `.drv-nav-card` over the WebGL canvas, and throttled Driving HUD DOM updates (`12 Hz` diffed) and 2D OSM minimap redraws (`7 Hz`, 3 batched strokes).
  - **Measured 60-second warmed-up Dense CBD results (`Intel Core i5-6300U` / `Intel HD Graphics 520`):** Desktop Chromium Balanced `26.0` → **`52.0 FPS`** (`98` DC, `-95.2%`), Desktop Chromium Low `26.8` → **`53.4 FPS`** (`86` DC, `-89.4%`), Desktop Firefox Balanced `15.7` → **`25.2 FPS`** (`98` DC), Desktop Firefox Low `16.4` → **`41.9 FPS`** (`81` DC).
- **Live PostgreSQL 17.2 Validation & Real Production Bug Fix (`server/src/db/postgresStore.ts`, `tests/integration/keBeta5LivePostgres.test.ts`, `scripts/run_live_postgres_validation.mjs`):**
  - Caught and fixed a genuine PostgreSQL bug in `PostgresDatabaseStore.deleteUserAndData()`: replaced non-existent `DELETE FROM user_sessions` with `DELETE FROM sessions` matching `server/migrations/001_initial_schema.sql`.
  - Provisioned a real disposable **PostgreSQL 17.2** server locally and validated empty-DB schema migration (`8` tables), broken-migration atomic rollback, `/api/health`, register/verify/login/Argon2id, real concurrent `Promise.all` save locking (`200`/`409`), takeover + `game_save_history`, 24h session rotation preserving CSRF, cross-user isolation, `DELETE /api/auth/account` + feedback anonymization, password reset revocation, session expiry, and a full 2-database logical backup & restore drill (`dumpMs=79`, `restoreMs=1283`).
- **Dual-Digest RC2 Packaging & Human Closed-Beta Playtest Kit (`package.json`, `scripts/generate_build_manifest.mjs`, `docs/release/KE-BETA5_*`):**
  - Bumped release candidate to `0.9.0-rc.2`, updated `npm run build` to compile both client (`dist/`) and backend (`dist-server/`) before emitting `dist/build-manifest.json` with deterministic `clientBuildSha256` and `backendBuildSha256` hashes.
  - Published `docs/release/KE-BETA5_RC2_RELEASE_PACKAGE.md` and `docs/release/KE-BETA5_HUMAN_PLAYTEST_KIT.md` (5 tester profiles, consent template, uncoached Session A/B/C protocols, P0–P3 triage SLA — zero invitations sent).

### Verification (`docs/reports/KE-BETA5_EXTERNAL_BETA_QUALIFICATION_REPORT.md`)
- Verified `npm run build` (`0` errors), **44 pure-TS domain files · 0 leaks**, **`40/40` Vitest files (`152/152` tests)** including standalone 180-day economy (`4/4`), 100-kombi scalability (`4/4`), and live PostgreSQL 17.2 (`1/1`), plus **`15/15` cross-browser Playwright QA tests** (including 60s sustained CBD benchmarks, 6-cycle memory soak, and Management Mode `< 120` DC parity: `97/114` Chromium, `97/114` Firefox, `95/96` Mobile Viewport Chrome).
- **Status:** `ACCEPTED WITH CONDITIONS` — Desktop Closed Beta staging ready upon isolated staging PostgreSQL deploy; Physical Android gate explicitly **BLOCKED** (no physical device attached); public production (`https://timire.co.zw/kombi-empire`) strictly **ON HOLD**.

## [0.9.0-rc.1] — `KE-BETA4`: Release Candidate, Real-World Validation & Closed Beta Hardening (`ADR-021`)

### Added & Hardened
- **Exhaustive 12-Chapter Campaign Branch & Continuity Audit (`docs/28_KE_BETA4_CAMPAIGN_DECISION_INVENTORY.md`, `tests/integration/keBeta4CampaignValidation.test.ts`, `storyEngine.ts`):**
  - Inventoried and machine-verified all `12` chapters (`24` decision nodes, `68` choice branches, `0` duplicate IDs, `0` orphan flags) across `8` deterministic full-campaign playthrough archetypes (Community-First, Commercially Aggressive, Independent Operator with Ch.2 Tee Tab Settlement, HCOA-Aligned, Financially Conservative, Financially Reckless fallback test, Safety/Compliance-Focused, and Driving-Focused) plus `8` Save V12 round-trip campaign boundaries.
  - Caught and fixed a genuine Chapter 12 continuity bug in `storyEngine.ts` where `secondaryDecisionPending` was gated by `!state.storyCompleted`, hiding Chapter 12's Epilogue (`evt_ch12_harare_epilogue`) whenever Ch.12 objectives were already satisfied before picking the Ending choice.
- **Graphics Quality Profiles & Driving Memory Cleanup (`src/game/rendering/graphicsQuality.ts`, `harareThreeScene.ts`, `harareDrivingScene.ts`, `hud.ts`, `main.ts`):**
  - Added persisted **`Low` / `Balanced` / `High`** Graphics Quality selector inside `Cashflow → Saves` scaling pixel ratio, shadow map enabled state, driving chunk streaming radius (`460m / 600m / 720m`), streetscape caps, fog range, and rain particle density while preserving Harare art direction (`+68%` driving FPS and `-60%` driving draw calls on `Low` preset in Desktop Chromium).
  - Caught and fixed a post-driving memory retention issue via `HarareDrivingScene.releaseStreamedChunks()` on `exitDrivingMode()`, reducing post-driving Chromium JS heap growth by `-74%` (`+135.23 MB` → `+35.60 MB`).
- **Privacy-Respectful Opt-In Beta Diagnostics & Structured Bug Reporting (`src/game/telemetry/betaTelemetry.ts`, `hud.ts`, `accountModal.ts`):**
  - Added strictly opt-in (`OFF` by default) local gameplay diagnostics with rotating pseudonymous session IDs (`ke_sess_*`), PII/secret stripping, 250-event offline queue, 1-click JSON diagnostic export, and instant clear-on-opt-out — completely decoupled from authoritative simulation state.
  - Upgraded the in-game Beta Feedback form with structured fields (*Category*, *What happened & what you were doing*, *Expected vs Actual*, *Reproducible?*, *Progress Lost?*, and opt-in *Anonymized Diagnostic Snapshot* checkbox) and fixed light-on-Warm-Ivory text contrast caught during visual QA.
- **Backend Security, Privacy Erasure & Save Quota Hardening (`server/src/{config,app}.ts`, `server/src/db/*`, `cloudSyncClient.ts`, `storage.ts`):**
  - Added `TRUST_PROXY` guard blocking `X-Forwarded-For` IP rate-limit spoofing by default, added rate limiting to `/api/auth/reset-password` and `/api/auth/verify-email`, tightened static serving path-traversal prefix checking with `path.sep`, added CSP/HSTS/X-Frame-Options headers, and fixed a real 24-hour session-rotation CSRF invalidation bug in `resolveAuth()`.
  - Added password-confirmed, CSRF-protected `DELETE /api/auth/account` erasure endpoint (purging sessions, saves, history, and tokens while anonymizing submitted feedback) across `InMemoryDatabaseStore`, `PostgresDatabaseStore`, `CloudSyncClient`, and `AccountModal → Security`.
  - Added graceful `QuotaExceededError` handling in `storage.ts` (pruning rolling backups once on retry and surfacing an actionable message when storage is full).
- **Release Candidate Packaging & Closed Beta Kit (`package.json`, `scripts/generate_build_manifest.mjs`, `.env.example`, `docs/release/`):**
  - Versioned release candidate `0.9.0-rc.1` emitting `dist/build-manifest.json` on every `npm run build` (`444` files, `35.94 MB`, `62` GLBs, `323` OSM road files).
  - Published `.env.example`, `docs/release/KE-BETA4_RC1_RELEASE_PACKAGE.md`, and `docs/release/KE-BETA4_CLOSED_BETA_TESTER_GUIDE_AND_PLAYTEST_PROTOCOL.md`.

### Verification (`docs/reports/KE-BETA4_RELEASE_CANDIDATE_REPORT.md`)
- Verified `npm run build` (`0` errors), **49 pure-TS domain files · 0 leaks**, **`11/11` `keBeta4CampaignValidation`**, **`3/3` `keBeta4SaveCloudSecurity`**, **`4/4` `accountCloudSecurity`**, **`4/4` `metropolitanScalability`**, and **`12/12` cross-browser Playwright QA tests PASS** across Chromium, Firefox, and Mobile Viewport Chrome (`68–114` steady Management Mode DC `< 120`, `0` console/page errors, `6` inspected screenshots).
- **Status:** `ACCEPTED WITH CONDITIONS` — public deployment to `https://timire.co.zw/kombi-empire` remains **ON HOLD** pending staging PostgreSQL verification, physical Android hardware pass, and Product Owner release sign-off.

## [Unreleased]

### Added & Verified — `KE-BETA3`: Complete 12-Chapter Campaign, Conduct-Driven Reputation & Blender 4.5 Visual Transformation (`ADR-020`)
- **Complete Playable 12-Chapter Campaign, All 8 Character Arcs & Earned Ending Eligibility (`chapters.ts`, `consequences.ts`, `endings.ts`, `storyEngine.ts`, `drivingSession.ts`):**
  - Authored Chapters 5–12 across Act II (*Growing Pains*), Act III (*The Business Behind the Empire*), and Act IV (*The Harare Reckoning*) as `playable_complete` with 3-choice trade-offs, reactive chapter briefs & dialogues referencing earlier acts, and 8 new mid-chapter Character Relationship Events completing every cast member's personal storyline (Mai Rudo, Tee Moyo, Chipo Dube, Big Sam, Kuda Chari, Tariro, Chairman Gondo, Inspector Makoni).
  - Wired all Chapters 5–12 persistent flags live into `computeCampaignConsequences()` and added 3 new late-game story-unlocked Driving Mode contracts (`Seke Peak Commuter Relief`, `Southerton Diesel Relief Convoy`, `Ministry Tap-Card Inspection Tour`).
  - Added earned Chapter 12 Ending Eligibility (`evaluateEndingChoicesEligibility`) enforced live inside `SimulationEngine.makeStoryDecision()` with transparent `EARNED` / `LOCKED` badges in the Story drawer and a best-fit track-record fallback guaranteeing zero softlocks.
- **Conduct-Driven Reputation Rework — Eliminating `100` Saturation (`src/game/simulation/reputationEngine.ts`, `engine.ts`, `hud.ts`):**
  - Replaced unbounded linear reputation clamping with diminishing marginal gains above `62/76/86/93` Rep, heightened public accountability at `Rep >= 80/90`, and a transparent daily conduct evaluator (`evaluateDailyReputationConduct`) based strictly on real fleet condition, crew fatigue, fare fairness, VID/ZRP compliance, queue abandonment, and infrastructure — with zero arbitrary passive decay.
  - Added the `Reputation Conduct` breakdown card to the Empire drawer so players see exactly why standing rose or slipped.
- **Blender 4.5 Visual Transformation & Open-World Atmospheric Overhaul (`build_ke_beta3_visual_overhaul.py`, `build_character.py`, `common_utils.py`, `harareDrivingScene.ts`, `harareLighting.ts`, `assetRegistry.ts`):**
  - Fixed static GLB batch join-origin grounding (`transform_apply` in `common_utils.py`) and authored `docs/27_KE_BETA3_ART_DIRECTION_AND_VISUAL_BIBLE.md`.
  - Authored, Blender-studio inspected, and integrated: sculpted RHD Toyota HiAce Cockpit interior (`kombi_cockpit_rhd.glb` with procedural 512×256 gauge dial texture, A-pillars, sun visors, rearview mirror, wipers, exterior mirrors, center radio, and gearstick), Harare Arcaded Verandah Shops (`bldg_harare_arcaded_shops.glb`), Highveld Precast-Wall Residential Compound (`bldg_highveld_compound.glb`), and upgraded Rigged Commuters (`char_commuter_rigged.glb`).
  - Replaced flat green driving terrain with a world-locked tiled Mashonaland Highveld ground texture, merged urban concrete lot pads under commercial/CBD/Mbare blocks, a vertex-colored atmospheric Highveld Sky Dome synced to dawn/day/sunset/night/rain, denser CBD/Mbare architecture (`64` buildings / `44` props per chunk), and commuter crowds around Driving Mode ranks & bus stops — while keeping Management Mode strictly `< 120` WebGL draw calls (`95–114` DC).
- **UI/UX Precision Fixes (`src/styles/components.css`, `src/style.css`, `src/game/ui/hud.ts`):**
  - Fixed the `1280×720` topbar cash-delta overlap by setting `.kpi-cash-wrap { position: static }` and anchoring `#hud-cash-delta-slot` cleanly to `.kpi-cash`, moved desktop `.hud-celebration-banner` and `.save-toast` clear of open drawers and mobile topbars, and added a collapsible Harare Operator Quick Guide.
- **Verification (`docs/reports/KE-BETA3_COMPLETE_CAMPAIGN_AND_VISUAL_REPORT.md`):**
  - Verified `npm run build` (`0` errors), **49 pure-TS domain files · 0 leaks**, **36/36 core Vitest suites (`133/133` tests)**, **180-day 10-archetype + 3-seed economy & reputation suite** (0/10 saturating at `100`, healthy operators `74–79`, poor operators `11`), and **9/9 cross-browser Playwright tests PASS** across Chromium (`97/114` DC), Firefox (`97/114` DC), and Mobile Chrome (`95/96` DC) with direct visual inspection of 3 Blender studio sheets and 13 in-game desktop/mobile screenshots; public deployment remains ON HOLD.

### Added & Verified — `KE-BETA2`: Campaign Depth, Persistent Consequences, Unified Progression & 180-Day Economy Balance (`ADR-019`)
- **Persistent Choice & Consequence Engine (`src/game/story/consequences.ts`, `engine.ts`, `loans.ts`):**
  - Replaced dead story flags and display-only character perks with live, deterministic `computeCampaignConsequences()` wired directly into `SimulationEngine` and `takeLoanOffer()` — modifying boarding speed, workshop repairs, daily maintenance, rank fees, leg fuel burn, commuter demand, queue patience, daily crew fatigue, effective credit limits, routine VID inspection shields, and choice-unlocked Driving Mode contracts.
- **Playable Act I Campaign (Chapters 1–4) & Transparent Chapters 5–12 Arc (`chapters.ts`, `storyEngine.ts`):**
  - Upgraded Chapters 1–4 with 3-choice trade-off dilemmas, reactive chapter briefs & dialogues reacting to earlier decisions (including Month 2 reconciliation if Tee Moyo's Month 1 tab was deferred), and 4 mid-chapter Character Relationship Events (`Tariro's 05:30 Clinic Shift`, `Kuda Chari's Driver Poaching`, `Tee's Southerton Hydraulic Lift`, and `Act I Payoff: Harare Tribune & Corridor Reckoning`).
  - Added duplicate-submission guards, `requiresFlag` / `clearFlags` support, and transparent `Act I Playable Arc` vs `Act II–IV Structured Framework` framing across all 12 chapters.
- **Multi-Dimensional Empire Legacy & Unified Progression UX (`src/game/story/endings.ts`, `hud.ts`, `style.css`):**
  - Added `evaluateEmpireLegacy()` (6-dimension score across Financial Discipline, Commuter Trust, Harare Relationships, Fleet & Depot Scale, Safety & Compliance, and Harare Road Mastery) and 6 optional Post-Campaign Endless Mastery Challenges.
  - Upgraded the `Story` drawer (`Ch.X/12`, reactive dialogue, mid-chapter character events, explicit consequence previews, Cast Ally Perk badges, Chronicle active-consequences ledger + 12-chapter arc) and unified the `Empire` progression overview.
- **Story-Gated Driving Contracts & Fair Failure Recovery (`drivingSession.ts`, `drivingHud.ts`, `main.ts`):**
  - Added 4 story-choice-unlocked driving contracts (`Tariro's 05:30 Clinic Express`, `HCOA Delegate Transfer`, `Kuda's Highfield Turnaround Duel`, `VID Gold Safety Showcase`) plus `Emergency Limp-Home Recovery` (`condition < 55%`, max `45 km/h`), time-limit and condition constraints, and a live `Contract Failed` HUD pill with 1-click `RETRY` and `SWITCH` actions.
- **180-Day 10-Archetype Long-Term Economy Calibration & Hot-Path Optimization (`dailyChallengeEngine.ts`, `complianceEngine.ts`, `transportConfig.ts`, `loans.ts`, `catalog.ts`, `engine.ts`, `harareRoutes.ts`):**
  - Built and executed a 180-in-game-day simulation across 10 player archetypes + 3 deterministic seeds (`tests/integration/keBeta2LongTermEconomy.test.ts`), uncovering and fixing 5 real long-term balance defects: daily-challenge cash inflation (`~$400/day` -> `~$80–$120/day`), 5-day bald-tyre wear (`-1.15` -> `-0.38/trip`), unserved-corridor abandonment reputation collapse (`0.008` -> `0.003` & `0.38` -> `0.14`), repayable commercial loan terms (`29d @ $240/day` & `40d @ $360/day`), and realistic HiAce maintenance trade-offs (`H100 $18`, `H200 Siyaya $16`, `2018 Quantum $26/day`).
  - Hoisted per-tick invariants out of the 6× substep loop in `engine.ts` and cached disrupted route paths in `harareRoutes.ts`, cutting 100-kombi scalability tick times cleanly.
- **Verification (`docs/reports/KE-BETA2_CAMPAIGN_AND_BALANCE_REPORT.md`):**
  - Verified `npm run build` (`0` errors), **48 pure-TS domain files · 0 leaks**, **35/35 core Vitest suites (`128/128` tests) + 180-day 10-archetype economy suite**, and **9/9 cross-browser Playwright tests PASS** across Chromium (`97/114` DC), Firefox (`97/114` DC), and Mobile Chrome (`95/96` DC) — strictly `< 120` DC with `0` console errors; public deployment remains ON HOLD.

### Added & Verified — `KE-BETA1`: Beta Readiness, Fresh-Device Launch, New Campaign, Economy Balance & Iconic Harare Landmarks (`ADR-018`)
- **Genuine Fresh-Device Opening Experience & From-Zero `fresh_beta` Mode (`campaignLaunchModal.ts`, `engine.ts`, `catalog.ts`, `roster.ts`, `progressionEngine.ts`):**
  - Fresh devices with zero local saves now pause cleanly at 06:00 AM and open a full `KE-VD1` Harare First-Launch Opening Experience with company naming, 3 Operator Backgrounds (*Mbare Rank Protégé* `$1,250`, *Tee's Apprentice* `$1,450`, *Diaspora Savings Hustler* `$1,950`), Campaign Slot 1–3 selection, and returning-player Cloud Sign-In restore.
  - Replaced preloaded mid-game wealth on new campaigns with a genuine from-zero start: **1 battered 1998 H100 (`"First Light"`, `68%` condition, `0` pax, `0` trips)**, **1 Mbare–CBD corridor**, **2 starter crew (`$36/day` payroll)**, **Tier 1 *Hustler***, and **`$0` lifetime revenue**, plus early stepping-stone milestones (*Second Corridor* and *Two-Kombi Fleet*).
  - Reset live visual diff trackers (`syncLiveFeedbackTrackers` / `hud.resetVisualDiffTrackers`) across fresh campaign starts, slot loads, and cloud restores so Day 1 displays clean cash/tier state with zero phantom delta chips or false promotion banners.
- **Rolling-Backup Save Slot Protection & Audio Mix Controls (`storage.ts`, `hud.ts`, `harareAudio.ts`):**
  - Added automatic pre-overwrite rolling safety backups (`backup_<slotId>`), automatic corrupted-save backup fallback, two-step overwrite confirmation guard when starting a new campaign in an occupied slot, `Restore Backup` recovery button, active-slot dual autosaving, and persisted **Audio Mix Sliders** (`Master`, `UI & World SFX`, `Diesel Engine`) inside `Cashflow → Saves`.
  - Expanded WebAudio synthesis with `playEngineStart()`, `playGearShift()`, `playPotholeThump()`, `playCollisionImpact()`, `playWrongWayBeep()`, `playPassengerChime()`, and procedural pink-noise `updateRainAmbience()`.
- **Re-Authored Harare Campaign & Tangible Relationship Perks (`characters.ts`, `chapters.ts`, `storyEngine.ts`):**
  - Deepened all 8 Harare characters with authentic motives, flaws, secrets, and real mechanical `Trusted Ally` (`>= 50` standing) perks (`computeStoryRelationshipPerks()` — including Tee Moyo `-10%` repair discount wired directly into `engine.repairVehicle()`, Mai Rudo `+6%` boarding, Chipo `+35` credit, Big Sam `-8%` fatigue, Tariro `+5%` patience, and Makoni fast VID clearance).
  - Re-authored Chapters 1–2 (*One Key, One Bay* and *Two Kombis, Half the Sleep*) for the from-zero 1-kombi journey.
- **Earned Driving Mastery, 7 Constrained Harare Contracts & Anti-Softlock Protection (`drivingMastery.ts`, `drivingSession.ts`, `drivingHud.ts`):**
  - Added 4 earned Driving Mastery skills (`Smooth Operator`, `Harare Navigator`, `Diesel Saver`, `Lawful Pro`, Lv.1–5) leveled strictly through clean driving, real contracts, and compliant ZRP checks, persisted losslessly in `SaveSnapshotV12`.
  - Upgraded Driving Mode to **7 constrained Harare contracts** (Route Recon, Peak Commuter Express `>= 8` pax, Tee's Urgent Spares Run `<= 65 km/h` + `+10` Tee trust, Zero-Damage Borrowdale VIP Charter, Tariro Glen View Survey, Seke 22 km Endurance, and anti-softlock `Hustler Cashflow Shuttle` available when cash `< $900`) with anti-farming daily cooldowns (`contractCooldownByDay`).
  - Positioned mobile `.drv-drawer` below wrapped driving topbar buttons so touch users can always reach `MANAGE EMPIRE` and `Close`.
- **4 Iconic Blender 4.5 Harare Landmarks (`build_harare_landmarks_beta1.py`, `harareDrivingScene.ts`, `assetRegistry.ts`):**
  - Authored, studio-rendered, visually approved (`qa_harare_landmarks_beta1.png`), and mounted 4 signature Harare landmarks at real 1:1 GPS coordinates: **Reserve Bank of Zimbabwe Tower** (`Samora Machel Ave`), **Eastgate Centre** (`Robert Mugabe Rd`), **Mbare Musika Water Tower & Arch** (`Mbare`), and **Borrowdale Village Gateway Arch** (`Borrowdale Rd`).
- **Closed Beta Verification & Documentation (`docs/26_KE_BETA1_DESIGN_AND_AUDIT.md`, `docs/reports/KE-BETA1_BETA_READINESS_REPORT.md`):**
  - Verified `npm run build` (`0` errors), **34 / 34 Vitest suites · 126 / 126 tests PASS**, **46 pure-TS domain files · 0 leaks**, and **10 / 10 executed Playwright tests PASS** across Desktop Chrome (`97/103` DC), Desktop Firefox (`97/103` DC), and Mobile Chrome (`95/101` DC) — strictly `< 120` DC everywhere; public deployment kept on hold pending Product Owner approval.

### Added & Verified — `KE-VD2`: The Real 1:1 Harare OpenStreetMap World & Blender 4.5 Wave-2 Expansion (`ADR-014`)
- **Genuine 1:1 Greater Harare OpenStreetMap Road Network (`scripts/extract_harare_osm.mjs`, `public/data/harare-roads/`):**
  - Replaced the 1:4 arterial prototype with real OpenStreetMap geometry extracted locally from the MD5-verified Geofabrik Zimbabwe PBF (`zimbabwe-latest.osm.pbf`, ODbL 1.0, MD5 `8b7d8f7177d77204f94e1ddb11330504`): **`59,600` connected road segments**, **`45,242` nodes**, **`7,559.2 km`** of real streets (`99.55%` connected main component) covering **all 16 Greater Harare districts** across `trunk`, `primary`, `secondary`, `tertiary`, `residential` (`39,477`), `unclassified` (`2,758`), `service` (`9,811`), and `living_street` (`23`) classes, `2,974` real one-way segments, and `261` roundabout segments.
  - Partitioned the 36 km × 36 km 1:1 world into `harare-manifest.json` (`7,801` arterial segments + real directed Dijkstra distances from CBD to every outer district: Avondale `4.77 km`, Mbare `5.04 km`, Southerton `7.00 km`, Borrowdale `12.16 km`, Chitungwiza `22.64 km`) plus **`322` streamable `2 km × 2 km` spatial sectors** (`sectors/s_<sx>_<sz>.json`).
- **O(1) Pure-TS Spatial Indexing, Directed Dijkstra GPS & Dynamic `420 m × 420 m` GPU Streaming (`harareOpenWorldMap.ts`, `harareDrivingScene.ts`):**
  - Built `250 m` spatial hashing for sub-millisecond road-surface, pothole, and one-way wrong-way queries across tens of thousands of real streets while keeping `0` DOM/Three/fs leaks across all 37 pure-TS domain modules.
  - Replaced static road geometry with dynamic `420 m × 420 m` merged road + architecture chunks supporting PBR asphalt, Mashonaland red-earth unpaved roads, kerbs, yellow shoulders, dashed dividers, one-way markings, roundabouts, live 3D amber Dijkstra GPS route ribbons, animated RHD cockpit steering wheel, and dynamic day/night `environmentIntensity`.
- **Blender 4.5 Wave-2 Asset Library (11 New Assets, Visually Inspected in Blender Studio & Live Game):**
  - Expanded sculpted Blender civilian traffic from 4 to **7 models** (`civ_toyota_vitz.glb`, `civ_toyota_wish.glb`, `civ_zupco_bus.glb`, 14 GPU-instanced draw calls in Driving Mode while preserving Management Mode's `97–103` DC `< 120` budget).
  - Authored **6 new Harare architectural families** (`bldg_harare_flats.glb`, `bldg_shopping_centre.glb`, `bldg_mbare_market_hall.glb`, `bldg_harare_school.glb`, `bldg_harare_church.glb`, `bldg_corner_tuckshop.glb`) and **2 streetscape props** (`prop_roadworks_barrier.glb`, `prop_utility_pole.glb`).
- **Deeper Driving Gameplay, Audio & Persistence:**
  - Added interactive **Driving Mission Selector** (5 Harare missions), **16-District Exploration Tracker** (`discoveredDistrictIds` persisted losslessly in Save Schema V12), one-way **Wrong-Way Warning Banner** + ZRP enforcement, real OSM minimap with live Dijkstra GPS route line, procedural WebAudio **RPM-modulated diesel engine sound** (`harareAudio.ts`), and fixed `toFixed(5)` idle fuel burn precision in `engine.ts`.
  - Verified `npm run build`, **33 / 33 Vitest suites · 123 / 123 tests PASS**, **0 domain leaks**, and **7 / 7 Playwright tests PASS** across Desktop Chrome, Desktop Firefox, and Mobile Chrome, plus full multi-district screenshot QA (`docs/reports/KE-VD2_REAL_HARARE_WORLD_REPORT.md`).

### Added & Verified — Open-World Driving Transformation & Blender 4.5 Visual Overhaul (`ADR-013`)
- **Repository Research, License Audit & Architecture (`docs/25_OPEN_WORLD_DRIVING_ARCHITECTURE.md`, `ADR-013`):**
  - Inspected 9 open-source driving repositories via GitHub API, file trees, `package.json`, and `LICENSE` files; rejected unlicensed repositories (`terrain-editor`, `ToTheHorizon`, `drive-sim`, `Bus-Simulator`, `apex-drive`) for code reuse and rejected Godot migration (`opencity`). Selectively adapted verified MIT concepts from `appleweiping/overdrive-city` and `lianeheidemann/mini-driving-simulator-3d`.
- **Blender 4.5 First-Class Asset Production & Visual QA (`assets/source/blender/scripts/`):**
  - Permanently replaced all rejected box-like civilian traffic cars with 4 sculpted Blender 4.5 Zimbabwean civilian vehicles (`civ_honda_fit.glb`, `civ_corolla_sedan.glb`, `civ_hilux_bakkie.glb`, `civ_isuzu_truck.glb`) rendered via 8-draw-call GPU `InstancedMesh` vertex-color batching (`ambientTraffic3d.ts`).
  - Authored 5 district-specific Harare architectural families (`bldg_cbd_tower.glb`, `bldg_high_density_house.glb`, `bldg_suburban_villa.glb`, `bldg_southerton_warehouse.glb`, `bldg_fuel_station.glb`) and 3 Zimbabwean road infrastructure props (`prop_traffic_light.glb`, `prop_zrp_checkpoint.glb`, `prop_bus_stop_shelter.glb`), inspected in Blender EEVEE studio renders and refined via iterative Visual QA.
- **Open-World Greater Harare Road Network & Physical Driving (`src/game/world/harareOpenWorldMap.ts`, `src/game/driving/`):**
  - Built a geographically authentic `~6.0 km × 5.2 km` (1:4 GPS-projected) Greater Harare road network covering all 16 districts, CBD street grid (Samora Machel, Jason Moyo, Robert Mugabe, Julius Nyerere, Chinhoyi, 2nd St, 4th St), radiating arterial highways, roundabouts, left-hand lanes, potholes, fuel stations, workshops, commuter stops, and ZRP/VID checkpoints.
  - Built pure-TS fixed-timestep vehicle physics (`vehiclePhysics.ts`), left-hand civilian traffic AI (`openWorldTraffic.ts`), chunk-streamed 3D driving scene (`harareDrivingScene.ts`) with Chase/Far-Chase/Hood/Cockpit cameras, dynamic day/night headlights & rain weather, unified keyboard/gamepad/mobile touch controls (`drivingInput.ts`), and unobtrusive `KE-VD1` Driving HUD (`drivingHud.ts`).
- **Single-Source-of-Truth Business Integration, 12-Month Campaign & Save Schema V12:**
  - Connected `HarareDrivingSession` directly to `SimulationEngine` so driving burns real fuel, applies real condition wear, boards/alights real passengers, books real fares/fuel/repairs/fines into `FinancialLedger`, and keeps all other owned kombis operating autonomously in the background.
  - Extended Harare campaign from 6 to **12 monthly chapters across 4 Seasons** (*The Hustle*, *The Empire*, *The City*, *The Legacy* with 5 strategic endings & endless sandbox) and upgraded persistence losslessly to **`SAVE_SCHEMA_VERSION = 12`**.

### Added & Deployed — Public Beta Launch (`https://timire.co.zw/kombi-empire`)
- **Public Welcome Page & Subpath Multi-Page Build:**
  - Built an editorial `KE-VD1` public landing page (`index.html`, `src/landing.ts`, `src/styles/landing.css`) with self-hosted Barlow Condensed / Inter / IBM Plex Mono fonts, Blender-rendered HiAce trio & real in-engine Harare screenshots (compressed to `580 KB` total JPEG with lazy loading below the fold), OpenGraph / Twitter `summary_large_image` social preview metadata, FAQ accordion, Beta Cloud Saves section, and direct launch CTAs into `/kombi-empire/play/`.
  - Configured multi-page Vite subpath routing (`VITE_BASE_PATH=/kombi-empire/`), `BASE_URL`-prefixed 3D GLB/texture registry (`assetRegistry.ts`), relative Vite-bundled WOFF2 fonts (`src/styles/fonts.css`), autosave-and-return topbar brand button (`hud.ts`), and subpath-aware backend routing & scoped session cookies (`API_BASE_PATH`, `COOKIE_PATH` in `server/src/{config,app,email}.ts`).
- **Production 3D Asset Loader Hardening (`src/game/rendering/three/loaders/assetLoader.ts`):**
  - Replaced unthrottled 35-request `Promise.all` burst with a 4-worker bounded concurrency pool, exponential-backoff retry (up to 4 attempts per asset), and live `(completed/35)` loading progress so real mobile/international networks never suffer HTTP/2 `ERR_CONNECTION_RESET` boot failures.
- **Live Production Deployment & Verification (`timire.co.zw/kombi-empire`):**
  - Deployed isolated `/kombi-empire`, `/kombi-empire/play`, `/kombi-empire/assets/` (gzip + `immutable` caching, cutting GLB transfer size ~78%), and `/kombi-empire/api/` (`127.0.0.1:5104`) under `/etc/nginx/sites-available/timire` without disrupting existing `timire.co.zw` sibling sites.
  - Provisioned PostgreSQL 17 database `kombi_empire` (8 tables), verified live `pg_dump` backup + restore drill into a temporary database, installed daily `03:20 UTC` backup cron (`/etc/cron.d/kombi-empire-backup`), and verified `kombi-empire-api.service` restart survival.
  - Verified full end-to-end live Playwright QA (`tests/browser/live_production_qa.spec.ts`) against `https://timire.co.zw/kombi-empire` (`1 passed`, `0` console/network errors, `89` DC desktop / `73` DC mobile, verified HTTPS `ke_session` cookie flags, guest-to-PostgreSQL auto-migration, beta feedback persistence, cross-device cloud restore, and clean return to welcome page).
  - Published [PUBLIC_BETA_LAUNCH_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/PUBLIC_BETA_LAUNCH_REPORT.md) and updated [24_LINUX_SELF_HOSTED_DEPLOYMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/24_LINUX_SELF_HOSTED_DEPLOYMENT.md).

### Added & Verified — Assignments KE-D21 through KE-D26 (Self-Hosted Accounts & Cloud Saves, Zimbabwean Compliance & Enforcement, Active Rival Competition, Harare Operating Chaos & Beta Release Candidate)
- **Self-Hosted Accounts, Auth & Multi-Device Cloud Saves (`KE-D21`):**
  - Built compact self-hosted Node.js + PostgreSQL API server (`server/`) with reproducible DDL migration (`server/migrations/001_initial_schema.sql`), Argon2id password hashing (`@node-rs/argon2`), HttpOnly/SameSite/Secure session cookies with `24h` rotation, session-bound CSRF headers, sliding-window rate limiting, configurable Nodemailer SMTP + dev outbox, unlimited device sessions, optimistic revision concurrency + active-writer session takeover, 10-revision recovery history, and Linux VPS deployment/backup scripts (`server/deploy/`, [24_LINUX_SELF_HOSTED_DEPLOYMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/24_LINUX_SELF_HOSTED_DEPLOYMENT.md)).
  - Added browser [cloudSyncClient.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/cloud/cloudSyncClient.ts) and game-native Harare Operator Passbook [accountModal.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/ui/accountModal.ts) with automatic guest-to-account migration, conflict resolution UI, and self-hosted Beta Feedback submission (`POST /api/feedback`).
- **Zimbabwean Compliance, Police & Enforcement (`KE-D22`):**
  - Implemented [complianceEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/compliance/complianceEngine.ts) tracking 7 vehicle compliance dimensions (VID Certificate of Fitness, ZINARA disc, PSV Passenger Insurance, Route Authority/Rank Disk, tyres, brakes, lights) and driver PSV/TSCZ DDC/medical credentials, with calibrated non-punishing roadside checks (`routine_pass` guaranteed for compliant vehicles/drivers; proportional warnings, fines, defect restrictions, VID impoundment, and driver detention for real violations).
- **Active Rival Operators & Route Competition (`KE-D23`):**
  - Upgraded [competitorEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/competitors/competitorEngine.ts) to 5 named fictional Harare operators with dynamic route invasions, active territory disputes, transparent market-share drivers, insolvency dynamics, and 6 tactical competitive actions in `Market → Rivals`.
- **Zimbabwean Operating Chaos, Seasonality, Roads, Fuel & USD/ZiG Reality (`KE-D24`):**
  - Implemented [zimbabweChaosEngine.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/src/game/operations/zimbabweChaosEngine.ts) covering Harare seasonal demand cycles, corridor pothole/flooded road surfaces, refueling source choices, USD/ZiG conductor small-change float, and 9 balanced contextual Harare operating decisions surfaced in `Market → Harare`.
  - Upgraded persistence to **`SAVE_SCHEMA_VERSION = 11`** (`SaveSnapshotV11`) with lossless `V1..V10 → V11` migrations and grounded design in [22_ZIMBABWE_TRANSPORT_AUTHENTICITY_RESEARCH.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/22_ZIMBABWE_TRANSPORT_AUTHENTICITY_RESEARCH.md).
- **Beta Release Candidate Verification (`KE-D25` / `KE-D26`):**
  - Verified `npm run build` (`0` errors across frontend + `dist-server/`), **32 / 32 Vitest suites · 119 / 119 tests PASS**, **0 code leaks across all 41 pure-TS domain files**, clean static-preview `/api/auth/me` fallback (`0` browser console errors), and cross-browser Playwright verification across Chrome (`108` DC), Firefox (`108` DC), and Mobile Chrome (`95` DC) plus Phone ↔ Desktop cloud sync.
  - Published [KE-D21_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D21_SESSION_REPORT.md), [KE-D22_TO_D24_ZIMBABWE_GAMEPLAY_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D22_TO_D24_ZIMBABWE_GAMEPLAY_REPORT.md), and [KE-D25_D26_BETA_RELEASE_CANDIDATE_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D25_D26_BETA_RELEASE_CANDIDATE_REPORT.md).

### Added & Verified — Assignments KE-D13 through KE-D20 (Game-Feel Overhaul, Living Harare World, Kombi Dealership, Empire Facilities, Daily Ops, HCOA Politics, Playstyles & Release Candidate QA)
- **Game Experience & Visual Identity Overhaul (`KE-D13`):**
  - Published [docs/20_KE_D13_PRODUCT_AUDIT_AND_GAME_UX.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/20_KE_D13_PRODUCT_AUDIT_AND_GAME_UX.md), added zero-DC 3D-to-2D projected floating world popups (`src/game/ui/worldFeedbackOverlay.ts`), Harare Celebration Ribbons, topbar cash delta chips, unclipped 11-item desktop rail (`1280×720`), City Focus Mode (`[H]`), 1-click inspector Repair/Refuel, Story Objective `Go →` jumps, and `prefers-reduced-motion` support (`KE-D13_SESSION_REPORT.md`).
- **The Living Harare World (`KE-D14`):**
  - Added 2-DC GPU-instanced 14-car animated Zimbabwean left-hand ambient traffic (`src/game/rendering/three/animation/ambientTraffic3d.ts`) and 0-extra-DC statically batched district dressing across Mbare, Avondale, Seke, Warren Park, and CBD (`harareSliceBuilder.ts`), holding Developed Rank L3 + active route overlay + traffic at **`108` DC** on Chrome/Firefox and **`99` DC** on Mobile Chrome (`KE-D14_SESSION_REPORT.md`).
- **Kombi Dealership, Ownership & Garage (`KE-D15`):**
  - Added lifetime `VehicleOwnershipHistory` & ROI ledger (`revenue`, `fuel`, `repair`, `upgrades`, `netProfit`, `roiPercent`), custom fleet naming (`engine.renameVehicle()`), and a reputation-tiered Harare Kombi Dealership Showroom (`0`/`48`/`62` rep) with class badges and visual spec bars (`tests/unit/vehicleOwnership.test.ts`, `KE-D15_SESSION_REPORT.md`).
- **Empire Construction Expansion (`KE-D16`):**
  - Added 4 mechanically meaningful buildable facilities in `src/game/construction/catalog.ts` & `engine.ts`: **Depot Bulk Fuel Bowser** (`-14%/-24%` fuel), **Kombi Wash & Valet Bay** (`-10%/-16%` wear, `+1.2/+2.4` daily rep), **Driver & Conductor Rest Lounge** (`+4/+8` daily morale + fatigue relief), and **Regional Fleet Depot** (`+6` staging, `-30%` repair), plus live Empire Facility Bonuses strip in `Build` drawer (`KE-D16_SESSION_REPORT.md`).
- **Daily Operating Loop, HCOA Association Politics, Playstyle Mastery & Save Schema V10 (`KE-D17`–`KE-D19`):**
  - Added deterministic 2/day Operating Challenges & archived End-of-Day Operating Reviews (`src/game/operations/dailyChallengeEngine.ts`).
  - Added Harare Commuter Operators Association (`src/game/politics/associationEngine.ts`) with 3 membership tiers, standing `0..100`, rank fee discounts, and 3 cooldown-gated political actions (`Broker Fare Truce`, `Municipal Safety Audit`, `Crew Retention Pact`) surfaced under `Market → HCOA`.
  - Added 5 Playstyle Mastery Badges & active Story Philosophy Perks (`src/game/progression/playstylePerks.ts`) and upgraded persistence to **`SAVE_SCHEMA_VERSION = 10`** (`SaveSnapshotV10` with lossless `V1..V9 → V10` migration).
- **Release Candidate Verification (`KE-D20`):**
  - Verified `npm run build` (`0` errors), **28 / 28 Vitest suites · 105 / 105 tests PASS**, **0 static leaks / 0 `Math.random()` across all 39 domain files**, and **6 / 6 cross-browser Playwright RC & draw-call parity tests PASS** across Desktop Chrome (`108` DC), Desktop Firefox (`108` DC), and Mobile Chrome (`99` DC).
  - Published [KE-D17_TO_D19_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D17_TO_D19_SESSION_REPORT.md) and [KE-D20_RELEASE_CANDIDATE_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D20_RELEASE_CANDIDATE_REPORT.md).

### Added & Verified — Assignments KE-D10, KE-D11 & KE-D12 (Greater Harare Metropolitan World, Six-Month Story Engine, City-Scale Stress Testing & 5-Viewport QA)
- **Greater Harare Metropolitan World & 3-Tier Off-Screen Simulation (`KE-D10`):**
  - Expanded Harare into **16 geographically coherent districts** across **4 progressive expansion zones** (`src/game/world/metropolitanHarare.ts`) and **14 commuter corridors** (`src/game/routes/harareRoutes.ts`, preserving all 5 original Zone-1 route IDs).
  - Implemented the **3-tier off-screen highway transit state machine** (`local_3d | district_lod | offscreen_corridor`) in `engine.ts` and `harareThreeScene.ts` (`offscreen_corridor` culling + `MAX_VISIBLE_LOCAL_3D_KOMBIS = 5` LOD cap), allowing kombis on corridors `> 5 km` to physically exit and re-enter 3D Harare CBD with real highway fuel/wear/ETA and `diff === 0` passenger conservation.
  - Added the interactive **SVG Greater Harare Metropolitan Map** (`Routes → Metro Map`) with clickable district unlock charters and live moving kombi markers, plus upgraded **City-Scale Fleet Operations** (`All | 3D | Hwy | Alerts`) in `hud.ts`.
- **Six-Month Harare Story Engine, Cast & Save Schema V9 (`KE-D11`):**
  - Built pure-TS narrative domain (`src/game/story/{types,characters,chapters,storyEngine}.ts`) with **8 original Harare characters**, `-100..+100` persistent relationships, remembered decision notes, **6 monthly story chapters** bound to real simulation objectives, meaningful trade-off decisions, and **Track C story-driven district unlocks**.
  - Added non-blocking dismissible **Onboarding / Chapter Tracker Pill** (`#hud-story-pill`), dedicated **`Story` drawer (`Chapter | Cast | Chronicle`)**, and **Save Schema V9** (`V1..V8 → V9` lossless migration in `serializer.ts` & `storage.ts`).
- **City-Scale Scalability, Hot-Path Optimization & 5-Viewport Visual QA (`KE-D12`):**
  - Added `metropolitanScalability.test.ts` stress-testing **10, 25, 50, and 100 active kombis** simultaneously (`diff === 0` passenger conservation & ledger reconciliation, `~19 ms/tick` at 100 vehicles after O(V) `Map`-indexed crew optimization in `staffManager.ts` & `engine.ts`).
  - Fixed mobile/tablet `.save-toast` pointer-event interception (`style.css`), `purchaseNewVehicle()` metropolitan initialization (`garage.ts`), and responsive `360×800` / `820×1180` layout polish.
  - Verified **102 / 102 Vitest tests passing across 26 files**, **0 renderer/DOM leaks and 0 `Math.random()` across 36 domain files**, and cross-browser Playwright verification across Desktop Chrome, Desktop Firefox & Mobile Chrome (**`103 DC`** at 25 active kombis — strictly `< 120` DC) across all 5 viewports (`1280×720`, `1920×1080`, `820×1180`, `390×844`, `360×800`).
  - Published [KE-D10_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D10_SESSION_REPORT.md), [KE-D11_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D11_SESSION_REPORT.md), [KE-D12_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D12_SESSION_REPORT.md), and [MASTER_REVIEW_REPORT_KE_D9_TO_D12.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/MASTER_REVIEW_REPORT_KE_D9_TO_D12.md).

### Verified & Fixed — Assignment KE-D9 (Final QA, 6-Scenario Economic Audit & Cross-Browser Stabilization)
- **6-Scenario Economic Balance & Recovery Suite (`tests/integration/economicScenarios.test.ts`):**
  - Verified Conservative Starter, Aggressive Leveraged Expansion, Financial Distress & Emergency Bridge Recovery, Strong Active Management, Poor Management, and Crisis Recovery (`83/83` Vitest tests passing across `20/20` files; `0` simulation-independence leaks; `0` `Math.random()` calls).
- **Cross-Browser HUD Drawer Stability Fix (`src/game/ui/hud.ts`):**
  - Refactored `GameHud.renderDrawerIfNeeded()` from a monolithic shared dirty-key to minimal tab-scoped dirty-keys, eliminating mid-click DOM detaches under `4×` simulation speed across Firefox and Mobile Chrome (`12/12` KE-D4 & KE-D6 cross-browser verification passing).
- **Full Performance & Visual QA Sign-Off:**
  - Confirmed `< 120` WebGL steady draw calls across Desktop Chrome (`89`/`96`/`104` DC), Desktop Firefox (`87`/`96`/`105` DC), and Mobile Chrome (`87`/`77`/`92` DC), `0` horizontal overflow at `390×844` and `360×800`, and `KE-VD1` typography compliance.
  - Published [docs/reports/KE-D9_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D9_SESSION_REPORT.md) and [docs/reports/OVERNIGHT_AUTONOMOUS_DEVELOPMENT_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/OVERNIGHT_AUTONOMOUS_DEVELOPMENT_REPORT.md).

### Added — Assignment KE-D8 (Procedural Harare Audio Soundscape & Responsive Polish)
- **Zero-Asset Web Audio Engine (`src/game/audio/harareAudio.ts`):**
  - Added pure procedural Web Audio API sound effects (UI clicks, fare coins, dual-tone kombi dispatch horn, construction mallet, alert chime, and marimba-inspired milestone triad) with zero external audio assets and safe headless fallback.
  - Added persistent topbar audio mute toggle (`data-testid="btn-toggle-audio"`) and responsive desktop/mobile dispatch rail polish.
  - Added `tests/unit/audioEngine.test.ts` and published [docs/reports/KE-D8_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D8_SESSION_REPORT.md).

### Added — Assignment KE-D7 (Progression, 5 Entrepreneurial Tiers, Unlocks & Save Schema V8)
- **Entrepreneurial Progression (`src/game/progression/progressionEngine.ts`, `engine.ts`):**
  - Implemented 5 Entrepreneurial Tiers (`Hustler`, `The Operator`, `Fleet Boss`, `Harare Baron`, `Transport Magnate`) with real credit-limit scaling (`+5%` to `+30%`) and tier grants, plus 7 playable Harare Empire Milestones reconciled through `FinanceLedgerState` (`progression_reward`).
- **Save Schema V8 & `Empire` Drawer (`serializer.ts`, `storage.ts`, `hud.ts`, `style.css`):**
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 8` (`SaveSnapshotV8`) with seamless V1–V7 → V8 migrations and added the `Empire` navigation tab and progression roadmap drawer.
- **Verification & Documentation:**
  - Added `tests/unit/progression.test.ts`, extended `serialization.test.ts` (**76/76 Vitest tests passing across 18 files**), and added `tests/browser/ke_d7_progression.spec.ts` (desktop + mobile `360×800`, `< 120` DC, screenshots in `docs/reports/screenshots/ke-d7/`).
  - Published [docs/KE-D7_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D7_IMPLEMENTATION.md), [ADR-012](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-012_KE_D7_PROGRESSION_SYSTEM.md), and [docs/reports/KE-D7_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D7_SESSION_REPORT.md).

### Added — Assignment KE-D6 (AI Competitors, Harare Random Events, Road Rerouting & Reputation)
- **3 Deterministic AI Competitors (`src/game/competitors/competitorEngine.ts`):**
  - Activated `Mbare Kings Transport` (volume), `ZimDollar Express` (discount), and `Jacaranda Executive Shuttles` (premium) with per-corridor market share, daily strategic adaptation, and real competitive demand pressure (`0.78×–1.20×`) feeding directly into `passengerSystem.ts`.
- **10 Interactive Harare Events & Real Road-Graph Rerouting (`src/game/events/eventEngine.ts`, `pathfinding.ts`, `harareRoutes.ts`):**
  - Implemented all 10 `KE01_EVENT_CATALOG` events with deterministic cooldowns, active modifiers (fuel, demand, traffic speed, boarding), and clickable player response choices.
  - Added weighted road-disruption detouring (`4.5×` segment penalty) so kombis reroute onto alternate connected Harare streets during roadworks or scrapes without stranding.
- **Transparent Reputation Breakdown, `Market` Drawer & Save Schema V7 (`hud.ts`, `serializer.ts`, `storage.ts`):**
  - Added `Market` nav tab (`Rivals | Events | Reputation`) with live unanswered-event badge and upgraded persistence to `SAVE_SCHEMA_VERSION = 7` with V1–V6 → V7 migrations.
- **Verification & Documentation:**
  - Added `tests/unit/competitorsAndEvents.test.ts`, extended `serialization.test.ts` (**73/73 Vitest tests passing across 17 files**), and added `tests/browser/ke_d6_market_events.spec.ts` (desktop + mobile `390×844` & `360×800`, `< 120` DC, screenshots in `docs/reports/screenshots/ke-d6/`).
  - Published [docs/KE-D6_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D6_IMPLEMENTATION.md), [ADR-011](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-011_KE_D6_COMPETITORS_EVENTS.md), and [docs/reports/KE-D6_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D6_SESSION_REPORT.md).

### Added — Assignment KE-D5 (Financial Management, Authoritative Ledger, Loans & Multi-Slot Saves)
- **Authoritative Transaction Ledger & Daily P&L History (`src/game/economy/ledger.ts`, `engine.ts`):**
  - Routed every cash inflow/outflow through `SimulationEngine.applyCashChange()`, enforcing exact accounting reconciliation (`openingCash + lifetimeInflow - lifetimeOutflow === cash`, `diff === 0`) and archiving structured 30-day P&L statements.
- **Loans, Credit Score & Anti-Softlock Bridge (`src/game/economy/loans.ts`):**
  - Implemented 4 Harare credit facilities (Working Capital Note, Fleet Expansion Facility, Terminal Growth Bond, Emergency Continuity Bridge unlocked below `US$500`), dynamic credit limits, credit score (`300..850`), daily installment deductions, missed-payment handling, and early payoff discounts.
- **Save Schema V6 & Multi-Slot Save/Load (`serializer.ts`, `storage.ts`, `hud.ts`, `main.ts`):**
  - Upgraded to `SAVE_SCHEMA_VERSION = 6` (`SaveSnapshotV6`) with V1–V5 → V6 migrations and added 4-slot Save/Load/Clear management (`autosave`, `slot-1..3`) inside the upgraded `P&L | Ledger | Loans | Saves` Finance drawer.
- **Verification & Documentation:**
  - Added `tests/unit/financeLedgerAndLoans.test.ts`, `tests/integration/financeOperations.test.ts`, extended `serialization.test.ts` (**69/69 Vitest tests passing across 16 files**), and added `tests/browser/ke_d5_finance.spec.ts` (desktop + mobile `390×844` & `360×800`, `< 120` DC, screenshots in `docs/reports/screenshots/ke-d5/`).
  - Published [docs/KE-D5_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D5_IMPLEMENTATION.md), [ADR-010](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-010_KE_D5_FINANCE_LOANS_SAVES.md), and [docs/reports/KE-D5_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D5_SESSION_REPORT.md).

### Added — Assignment KE-D4 (Staff Recruitment, Shifts, Fatigue, Payroll & Incidents)
- **Deterministic Staff Simulation (`src/game/employees/types.ts`, `roster.ts`, `staffManager.ts`):**
  - Expanded staff roles (`driver`, `conductor`, `mechanic`), 12 traits, 4 shift windows (`morning`, `afternoon`, `full_day`, `night` with midnight wrap), fatigue accumulation/recovery, overtime accrual past `8.5h/day`, and `SeededRng` candidate pool generation.
  - Wired real operational crew effects (`computeVehicleCrewEffects`) into `SimulationEngine`: driver skill/traits/fatigue govern transit speed, fuel burn, and wear (missing/suspended drivers hold departures cleanly); conductors govern boarding speed and fare collection efficiency; depot mechanics reduce fleet wear and discount repair costs.
  - Added condition-driven staff incidents (burnout alerts, reckless driving complaints, wage disputes) with player-selectable resolutions affecting cash, morale, fatigue, wages, and reputation.
  - Integrated full company payroll settlement (base wages + overtime) and daily candidate pool refresh into `settleOperatingDay()`.
- **Save Schema V5 & `KE-VD1` Staff Interface (`serializer.ts`, `storage.ts`, `hud.ts`, `main.ts`, `style.css`):**
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 5` (`SaveSnapshotV5`) with seamless V1/V2/V3/V4 → V5 migrations.
  - Added `Staff` navigation tab with live open-incident alert badge, 3-tab drawer (`Roster`, `Recruit`, `Incidents`), payroll summary strip, live crew telemetry in Vehicle Inspector, and horizontally scrollable mobile nav rail (`390×844` and `360×800`, zero overflow).
- **Verification & Documentation:**
  - Added `tests/unit/staffManagement.test.ts`, `tests/integration/staffOperations.test.ts`, extended `serialization.test.ts` (**64/64 Vitest tests passing across 14 files**), and added `tests/browser/ke_d4_staff.spec.ts` (desktop + mobile `390×844` & `360×800`, `< 120` draw calls, fresh screenshots in `docs/reports/screenshots/ke-d4/`).
  - Published [docs/KE-D4_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D4_IMPLEMENTATION.md), [ADR-009](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-009_KE_D4_STAFF_SYSTEM.md), and [docs/reports/KE-D4_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D4_SESSION_REPORT.md).

### Added — Assignment KE-D3 (Passenger Demand, Rank Queues & Transport Simulation)
- **Deterministic Seeded Demand & Centralized Balancing Config (`src/game/simulation/prng.ts`, `src/game/simulation/transportConfig.ts`):**
  - Replaced uncontrolled random/counter stubs with a serializable `Mulberry32` seeded PRNG (`SeededRng`) and centralized corridor-specific demand profiles for all 5 Harare corridors (`mbare-cbd`, `glen-view-cbd`, `chitungwiza-cbd`, `warren-park-cbd`, `avondale-cbd`) featuring distinct morning inbound / evening outbound / midday / night curves, fare elasticity exponents, patience thresholds, cohort size weights, and willingness-to-pay ceilings.
- **Entity-Based Passenger Cohorts, 10 Directional Queues, Progressive Boarding/Alighting & Exact Conservation (`src/game/simulation/passengerSystem.ts`, `src/game/simulation/engine.ts`):**
  - Implemented `PassengerCohort` entities (`waiting → boarding → onboard → alighting → completed | abandoned`) across all 10 directional station queues (5 CBD outbound queues + 5 suburban return queues), FIFO ordering with exact partial cohort splitting, strict destination compatibility, patience-based abandonment tracking, progressive time-based boarding & alighting transfers, return-leg boarding at suburban terminals, and per-vehicle `VehiclePassengerManifest` enforcing `0 <= onboard <= capacity` and `verifyPassengerConservation()` (`diff === 0`).
- **Single-Charge Fare Revenue Attribution & Smoothed Fare Elasticity (`passengerSystem.ts`, `engine.ts`, `routeManager.ts`):**
  - Locked each boarding cohort's fare and credited fare revenue (`fareLockedPerPax * vehicleRevenueMultiplier`) exactly once upon alighting completion to vehicle, route, daily revenue, lifetime revenue, and company cash.
  - Added player-controlled corridor fare adjustments (`setRouteFare` / `adjustRouteFareByStep`, clamped to `[minFare, maxFare]` in `$0.25` steps) with smooth exponential elasticity response (`τ = 24` sim min).
- **Deterministic Road-Network Congestion (`src/game/simulation/congestion.ts`):**
  - Implemented bounded per-segment and per-corridor congestion (`[0..1]` index → `[0.42..1.0]` speed multiplier) driven by active segment occupancy, peak-hour ambient Harare arterial load, corridor `trafficFactor`, and CBD Rank saturation — visibly affecting travel times, turnarounds, waits, and profitability.
- **1-Draw-Call Instanced 3D Commuter Crowds & `KE-VD1` Transport UI (`pedestrianSystem3d.ts`, `hud.ts`, `main.ts`, `style.css`):**
  - Connected the 6 skeletal rank-bay commuters directly to live bay queues/boarding and added a single `1`-draw-call `THREE.InstancedMesh` rendering up to 72 live waiting, suburban-terminal, boarding, and alighting commuters (`96` steady DC Developed Rank L3, `106` steady DC worst-case with active route overlay across Desktop Chrome & Firefox; `93` / `106` DC Mobile Chrome — strictly `< 120` DC).
  - Extended Routes Drawer, Route Inspector (interactive fare controls, elasticity indicator, demand rate, directional queues, congestion & travel time), Vehicle Inspector (manifest destination breakdown, `+boarding`/`-alighting` pills, leg fare, left-behind count), Rank Inspector (destination-specific bay breakdown, avg/max wait, abandonment & rank load), and Daily Operating Ledger with full `390×844` mobile support.
- **Save Schema V4 & Backward-Compatible Migrations (`src/game/persistence/serializer.ts`, `storage.ts`):**
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 4` (`SaveSnapshotV4`) persisting `passengerState` (PRNG state, all 10 queues/cohorts, pricing, accounting), vehicle `manifest`s, and route revenue/served/abandoned counters, with seamless non-destructive V1→V4, V2→V4, and V3→V4 migrations.
- **Verification & Documentation:**
  - Added `tests/unit/passengerDemandAndQueues.test.ts` (5 suites), `tests/integration/passengerTransportLoop.test.ts` (4 end-to-end suites), extended `serialization.test.ts` (**53/53 Vitest tests passing across 12 files**), and added `tests/browser/ke_d3_transport.spec.ts` (**12/12 active Playwright suites passing** across Chrome, Firefox & Mobile Chrome, 11 fresh live-simulation screenshots in `docs/reports/screenshots/ke-d3/`).
  - Published [docs/KE-D3_IMPLEMENTATION.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/KE-D3_IMPLEMENTATION.md), [ADR-008](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/architecture/ADR-008_KE_D3_PASSENGER_TRANSPORT_SIMULATION.md), updated `docs/08_ARCHITECTURE_DECISIONS.md` & `docs/09_ROADMAP.md`, and published [docs/reports/KE-D3_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D3_SESSION_REPORT.md).

### Fixed & Optimized — Assignment KE-D2 Project Manager Review Closure (Draw-Call Budget & Cross-Browser Parity)
- **Root-Cause Diagnosis & Cross-Browser Parity (`tests/browser/prototype.spec.ts`, `tests/browser/perf_drawcalls.spec.ts`, `harareThreeScene.ts`):**
  - Proven that the prior `131` (Chrome) vs `110` (Firefox) draw-call difference was caused by test-path asymmetry in `prototype.spec.ts` (Chromium built Rank L3 + 4 operational structures + 6 kombi upgrades while Firefox/Mobile ran Rank L2 + 1 uncompleted kiosk), combined with unbatched per-structure meshes (`26` DC for Rank L3 + 4 structures) and per-slot kombi meshes (`53` DC for 3 kombis). Under identical Developed Rank L3 + active route overlay state, Chrome and Firefox were identically `143` steady DC (`209` shadow-pass DC) prior to optimization.
- **Legitimate Zero-Visual-Loss Rendering Optimizations (ADR-007):**
  - **Unified Infrastructure Batching (`constructionRenderer3d.ts`, `staticEnvironmentBatcher.ts`, `raycastSelector.ts`, `harareThreeScene.ts`):** Batched Central Rank (`L1/L2/L3`) and all player structures into a single static material-batched group (`PlayerInfrastructureBatched3D`, cutting `26` → `14` meshes and `25` → `13` shadow casters), added untextured translucent glass bucketing, added clean GPU geometry disposal on rebuild, and preserved exact distance-sorted click selection via transformed 3D `Box3` hit volumes.
  - **Per-Configuration Kombi Consolidation (`modularKombiAssembler.ts`):** Consolidated clearcoat primary + stripe paint, matte trim + interior seats, and rigid roof rack / front bumper guard attachments + self-lit DRL/LED accents into unified per-config meshes (`53` → `33` meshes across 3 kombis, `11` DC per kombi even with expedition rack & bullbar), with zero visual degradation to the frozen V1 3D vehicles and full per-assembly geometry disposal.
  - **Unified Route Overlay Chevrons (`routeOverlay3d.ts`):** Merged outbound and return directional chevrons into a single `InstancedMesh` (`8` → `7` DC).
- **Live WebGL Telemetry & Hard Automated Budget Enforcement (`hud.ts`, `main.ts`, `style.css`, `perf_drawcalls.spec.ts`, `prototype.spec.ts`, `ke_d2_routes.spec.ts`):**
  - Added read-only `HarareThreeScene.getRenderDiagnostics()` and a toggleable `KE-VD1` WebGL Performance Telemetry overlay (`#hud-perf-overlay`).
  - Aligned Desktop Chrome, Desktop Firefox, and Mobile Chrome to build and assert the identical Developed Rank L3 + 4 operational structures + 6 upgrades state (`< 120` draw calls enforced via hard Playwright assertions):
    - **Desktop Chrome & Firefox (100% parity):** Initial **`88` DC**, Developed Rank L3 **`95` DC** (down from `131`, `-36 DC`), Developed Rank L3 + Active Route Overlay **`105` DC** (down from `143`, `-38 DC`).
    - **Mobile Chrome (`390×844`):** Initial **`79–86` DC**, Developed Rank L3 **`82` DC**, Developed Rank L3 + Active Route Overlay **`96` DC**.
  - Re-captured and visually verified all fresh `KE-D2` screenshots (14 shots including `09b_dispatch_state.png` and `13_developed_rank_l3_perf_verified.png`) with `10/10` active Playwright suites and `43/43` Vitest tests passing.

### Added — Assignment KE-D2 (Road Network & Route Management — "The Roads of Harare")
- **Interconnected Harare Road Graph (`src/game/routes/roadGraph.ts`):**
  - Replaced isolated hardcoded route loops with a unified, validated 25-node / 32-segment bidirectional road graph (`HARARE_ROAD_GRAPH`) linking the CBD Central Rank interchange to all 5 Harare corridors (**Mbare–CBD**, **Glen View–CBD**, **Chitungwiza–CBD**, **Warren Park–CBD**, **Avondale–CBD**) across 14 named intersections and distinct major/minor road classes.
- **Deterministic Road Pathfinding & Bidirectional Movement (`src/game/routes/pathfinding.ts`, `src/game/routes/harareRoutes.ts`, `src/game/simulation/engine.ts`):**
  - Implemented zero-GC preallocated typed-array BFS (`findShortestNodePathBFS`) and weighted multi-leg Dijkstra (`findOptimalRoadPath`) with Zimbabwean left-hand-traffic lane separation, 3-point intersection corner fillets, automatic intersection deceleration (`0.65×`), destination terminal turnaround dwell (`alighting`), and deterministic reverse return legs back to CBD.
- **Commercial Route Acquisition, Fleet Assignment & Dispatch (`src/game/routes/routeManager.ts`, `engine.ts`):**
  - Added authoritative per-route ownership (`RouteRuntimeState`), defensible corridor acquisition pricing (`US$1,200–US$2,800`, with Warren Park & Chitungwiza initially available to acquire), affordability & duplicate checks, fleet-to-route assignment rules (blocking unowned routes and maintenance vehicles), explicit vehicle dispatch, and live route coverage & fleet capacity summaries.
- **Extended 3D Harare Road Network & Toggleable Corridor Overlay (`harareMap.ts`, `groundBuilder.ts`, `harareSliceBuilder.ts`, `routeOverlay3d.ts`):**
  - Rendered connected asphalt roadways, narrower concrete-curbed minor streets, intersection stop lines, zebra crossings, 5 district terminal stop bays, and distinct surroundings for all 5 corridors within the `< 120` draw-call budget (**`107`** DC Desktop Chrome/Firefox, **`93`** DC Mobile Chrome).
  - Built `RouteOverlay3D` displaying toggleable outbound & return directional ribbons, instanced chevrons, and pulsing Origin/Destination terminal beacons.
- **`KE-VD1` Routes Management Interface & Save Schema V3 (`hud.ts`, `garageModal.ts`, `style.css`, `serializer.ts`):**
  - Built Warm Ivory Routes drawer (5 corridors, coverage summary, overlay toggle) and Contextual Route Inspector (road connections, commercial specs, route acquisition CTA, assigned kombis, reassignment & dispatch controls) with full mobile (`390×844`) support.
  - Upgraded persistence to `SAVE_SCHEMA_VERSION = 3` (`SaveSnapshotV3`) retaining acquired routes and directional vehicle route state while seamlessly migrating legacy V1 & V2 saves.
- **Verification & Documentation:**
  - Added `tests/unit/roadNetworkAndRoutes.test.ts` (8 tests), `tests/integration/routeOperations.test.ts` (1 end-to-end test), extended `serialization.test.ts` (**43/43 Vitest tests passing**), and added `tests/browser/ke_d2_routes.spec.ts` (**6/6 active Playwright suites passing**, 12-shot visual review package).
  - Added [docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/16_ROAD_NETWORK_AND_ROUTE_MANAGEMENT.md), ADR-006, and [docs/reports/KE-D2_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-D2_SESSION_REPORT.md).

### Added & Refactored — Directive KE-VD1 (Global Visual Identity & UI Design System)
- **Self-Hosted Typography (`public/fonts/`, `src/styles/fonts.css`):**
  - Bundled verified SIL OFL 1.1 WOFF2 files for **Barlow Condensed** (`600/700/800`), **Inter** (`400–700` variable), and **IBM Plex Mono** (`400/500/600/700`) with zero external runtime CDN dependencies and zero new npm dependencies.
- **Centralized Design Tokens & Reusable Game UI Primitives (`src/styles/tokens.css`, `src/styles/components.css`):**
  - Replaced dark-navy/orange SaaS dashboard styling with the controlled Harare palette (**Asphalt Charcoal** `#252B30`, **Warm Ivory** `#F1E8D7`, **Transport Amber** `#E9A13B`, **Terracotta** `#A95637`, **Kombi Green** `#579B4B`, **Road Concrete** `#B9B3A7`), semantic light/dark surface tokens, `4px` spacing grid, tactile beveled buttons, mechanical gauges, and minimum desktop type sizes (`26–28px` titles, `22px` panel headings, `20–22px` financial KPIs, `14px` body, `12px` metadata floor).
- **Applied Across Main HUD, Navigation, Garage & Management Panels (`src/style.css`, `src/game/ui/hud.ts`, `src/game/ui/garageModal.ts`, `src/game/ui/icons.ts`):**
  - Top status bar rebuilt as a Harare transport fascia with Terracotta brand pennant, concrete-divided tabular KPIs (`US$` cash pulse), and tactile Transport Amber `GARAGE` button.
  - Left navigation rail upgraded with custom weighted transport iconography and Warm Ivory active folder tab connecting into Warm Ivory (`#F1E8D7`) management sheets (Fleet, Construction, Routes, Daily Operating Ledger with intraday revenue/fuel bar chart, and Vehicle/Rank/Structure inspectors).
  - Garage & Dealership transformed into a two-tone Asphalt Charcoal 3D showroom + Warm Ivory workshop order sheet with live Kombi Green upgrade/acquisition confirmation banners and Warm Ivory dealership spec brochures.
  - Deliberate responsive mobile layout (`390×844`): 2-row non-clipping top bar, bottom-docked 7-tab dispatch nav, `44vh` bottom inspector sheet preserving 3D city visibility, and clean stacked mobile Garage.
- **Visual QA Regression Suite & Documentation:**
  - Added [tests/browser/ke_vd1_ui_qa.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_vd1_ui_qa.spec.ts) enforcing loaded font families, minimum computed font sizes, and desktop/mobile overflow checks alongside 9 Before + 9 After browser screenshots.
  - Created [docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md), updated `docs/06_ASSET_REGISTER.md` & `AGENTS.md`, and published [docs/reports/KE-VD1_SESSION_REPORT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/KE-VD1_SESSION_REPORT.md).

### Refined — Assignment KE-D1-VR (Hero Vehicle Visual Refinement)
- **Full Sculpted Re-authoring of All 3 Toyota HiAce Generations in Blender 4.2.16 LTS (`build_kombis_modular.py`):**
  - Replaced blocky low-poly shells with Catmull-Clark subdivided automotive bodies featuring compound tumblehome curvature, boolean-carved semicircular wheel wells with inner arch liners & sculpted eyebrow lips, recessed flush windshields & side windows with rubber gaskets/mullions, detailed visible RHD interiors (multi-tier dashboard, 3-spoke steering wheel, gear shifter, door trim cards, sculpted seats with twin chrome headrest posts), and properly oriented front & rear `AEK 4821` registration plates.
  - `hiace_old_h100.glb` (`10,362` tris, `593.6 KB`): bulbous cab-over H100 High-Roof with chrome slatted grille, square halogens + wrap-around amber corners, deep black bumper, twin roof brow lamps, twin upper skylights, vertical B-pillar vent, and 2 large rounded side windows.
  - `hiace_standard_h200.glb` (`10,943` tris, `622.5 KB`): long-wheelbase `5.32 m` H200 Siyaya with stepped nose, 2-bar chrome grille, tall crystal headlights, stepped cab door glass, swept leading passenger glass across 4 sliding bays, stainless side step rail, chrome mirrors, and realistic metallic-satin lime paint (`#5DA62A`).
  - `hiace_newer_quantum.glb` (`12,070` tris, `710.5 KB`): true semi-bonnet modern Quantum (`5.26 m L × 1.92 m W × 2.02 m H`) with forward front axle, swept angular LED DRL headlights, two-tier chrome wing bar + wide gloss-black trapezoid grille, tall vertical fog/DRL cheek bezels, 3-pane executive glasshouse, roof antenna, and rear roof spoiler with red third brake light.
- **Revolved 32-Segment Automotive Wheels & Accessory Refinement:**
  - Re-authored `wheel_steel.glb` (`2,084` tris), `wheel_alloy.glb` (`2,484` tris, deep-dish chrome + whitewall ring), and `wheel_premium.glb` (`2,412` tris, 10-spoke bi-tone machined executive alloy + ventilated brake disc & caliper) with contoured bulging sidewalls, tread grooves, concave rim dishes, hubs, and lug nuts.
- **Automotive PBR Shading, Studio IBL & Wheel Instancing (`modularKombiAssembler.ts`, `vehicleInspector3d.ts`, `harareThreeScene.ts`):**
  - Upgraded body paint (`Kombi_PrimaryPaint`, `Kombi_StripePaint`) and cabin glass (`Kombi_Glass`) to `MeshPhysicalMaterial` with automotive clearcoat & studio/city `RoomEnvironment` PMREM reflections, and separated static/component meshes into Matte Rubber vs Gleaming Chrome (`metalness: 0.96`) vs true Emissive buckets (fixing glTF default `emissiveIntensity = 1` on black-emissive materials).
  - Mounted all 4 wheels per kombi via `THREE.InstancedMesh` (2 draw calls total per kombi instead of 8), maintaining **103 draw calls** on Desktop Chrome & Firefox and **87 draw calls** on Mobile Viewport Chrome (well below the `< 120` performance budget).
  - Extended 3D Inspection Studio camera presets to 6 angles (`Front | Front 3/4 | Side | Rear 3/4 | Rear | Interior`, Perspective + Orthographic) and added a 3-van side-by-side comparison showcase mode without redesigning the Garage UI.
- **Visual Verification & Session Report:**
  - Added Blender Cycles 3-generation comparison harness (`render_ke_d1_vr_previews.py` → 4 source comparison renders) and Playwright live-WebGL evidence capture (`tests/browser/ke_d1_vr_vehicles.spec.ts` → 22 browser screenshots across all 6 views × 3 generations + comparison sheets + city close-up), documented in `docs/reports/KE-D1-VR_SESSION_REPORT.md`.

### Added & Optimized — Assignment KE-D1 (Modular Vehicles, 3D Inspection, World Construction & Draw-Call Optimization)
- **Three Distinct Blender-Modeled Toyota HiAce Generations (`build_kombis_modular.py`):**
  - `hiace_old_h100.glb` (1998 H100 High-Roof — flat nose, matte bumper, amber corners, domed roof + twin brow lamps).
  - `hiace_standard_h200.glb` (2007 H200 Siyaya — chrome twin-bar grille, tall clear headlights, stepped cab door window, chrome mirrors, side step rails).
  - `hiace_newer_quantum.glb` (2018+ H200 Facelift Quantum — sweeping facelift grille, angular LED DRL headlights, gloss-black lower air dam, arch flares, rear aero spoiler, executive seats).
- **Modular Vehicle Customization & Garage System (`src/game/vehicles/components.ts`, `garage.ts`, `modularKombiAssembler.ts`):**
  - 27 data-driven upgrades across 9 slots (`engine`, `suspension`, `wheels`, `front_bumper`, `headlights`, `roof`, `interior`, `windows`, `sound`) + 6 `PAINT_LIVERY_PRESETS`, compatibility checks, free owned-part re-equip, derived stat recalculation, buy/sell dealership, refuel, and repair with `-25%`/`-40%` Maintenance Workshop discount.
  - 7 swappable 3D attachment `.glb` assets (`wheel_steel`, `wheel_alloy`, `wheel_premium`, `roof_rack`, `roof_expedition`, `bumper_nudge`, `bumper_guard`) dynamically mounted in BOTH the Harare city scene and the interactive **3D Vehicle Inspection Studio** (`vehicleInspector3d.ts` & `garageModal.ts` with 360° orbit, zoom, 5 camera angle presets, and Stock vs Upgraded comparison).
- **World Construction & Central Rank Visual Progression (`src/game/construction/`, `constructionRenderer3d.ts`):**
  - 7 player-buildable Harare structures (`passenger_shelter`, `maintenance_workshop`, `commuter_kiosk`, `dispatch_office`, `security_gate`, `parking_bay`, `jacaranda_planter`) with 3D translucent valid/invalid placement ghost, `0°/90°/180°/270°` rotation, collision validation, active `construction_site.glb` → operational model transition, level upgrades, and salvage demolition.
  - Physical **Central Rank Progression (Level 1 → Level 2 → Level 3)** dynamically swapping `rank_lvl1_basic.glb` → `harare_central_rank.glb` → `rank_lvl3_terminal.glb` (white tensile wing canopies + 2-story Terminal Administration Building) with matching queue capacity (42 → 72 → 108) and boarding speed boosts (1.00× → 1.35× → 1.75×).
  - Refined `prop_jacaranda_tree.glb` with 18 finer dappled blossom sprays replacing oversized spheres.
- **Performance Optimization (`556` → `104` Draw Calls, `-81.3%`):**
  - Added `staticEnvironmentBatcher.ts` (vertex-colored PBR & per-texture mesh merging for static buildings, props, ranks, and structures), instanced ground markings in `groundBuilder.ts`, cached batched modular kombi templates in `modularKombiAssembler.ts`, and 1-draw-call merged vertex-colored `SkinnedMesh` pedestrians in `pedestrianSystem3d.ts`.
- **Persistence & Testing:**
  - Upgraded to `SAVE_SCHEMA_VERSION = 2` (`SaveSnapshotV2`) with backward-compatible **V1 → V2 schema migration**.
  - Added `vehicleCustomization.test.ts`, `constructionAndRank.test.ts`, and extended `serialization.test.ts` (**33/33 Vitest tests passing**) plus full cross-browser Playwright verification across Desktop Chrome, Desktop Firefox, and Mobile Viewport Chrome with 12-shot KE-D1 visual review package (`docs/reports/KE-D1_SESSION_REPORT.md`).
- **Documentation:** Created `docs/12_VEHICLE_CUSTOMIZATION.md`, `docs/13_WORLD_CONSTRUCTION_SYSTEM.md`, `docs/14_STRUCTURE_CATALOG.md`, and updated `docs/03`, `05`, `06`, `09`, `10`, `11`, and `AGENTS.md`.

### Changed — Assignment KE-D0-VR Gate A (Visual Recovery & Stylized 3D Art Pipeline)
- **ADR-005:** Replaced the programmatic HTML5 2D Canvas renderer with an asset-based **Blender 4.2 LTS → glTF 2.0 (`.glb`) → Three.js (`0.187.0`)** stylized 3D WebGL presentation layer while keeping 100% of pure TypeScript simulation modules (`clock`, `vehicles`, `routes`, `passengers`, `economy`, `employees`, `persistence`) untouched and rendering-independent.
- Established reproducible Blender 4.2 LTS asset-production pipeline (`assets/source/blender/scripts/`) generating editable `.blend` source files, 21 authored PNG PBR/signage textures, and 13 game-ready `.glb` 3D models:
  - Hero **Toyota HiAce Kombi** (`kombi_hiace.glb`) with modeled body, sloped nose, chrome grille, bumpers, 4 beveled wheels & 5-spoke rims, wing mirrors, visible interior dashboard/steering wheel/commuter seats, roof luggage rack + spare tyre, Zimbabwean registration plates, destination board, and material-driven paint/stripe customization slots.
  - Landmark **Harare Central Commuter Rank** (`harare_central_rank.glb`) with raised concrete boarding deck, safety-yellow curb, steel H-beam columns & roof trusses, corrugated terracotta canopy, overhead gantry & bay signage, steel queue barriers, brick Rank Marshal Office with AC unit, slat benches, and waste bins.
  - 3 visually distinct Harare commercial buildings (`bldg_zambezi_house.glb`, `bldg_chinhoyi_hardware.glb`, `bldg_sunrise_bakery.glb`) featuring recessed framed windows, sun-breakers, balconies, corrugated & striped awnings, roll-up shutters, exterior AC units, drainpipes, rooftop water tank/chimney, and painted Harare signage.
  - 7 distinct environmental props (`prop_jacaranda_tree`, `prop_acacia_tree`, `prop_market_stall` with 3D produce crates & plastic stools, `prop_vendor_umbrella`, `prop_street_lamp`, `prop_billboard_harare`, `prop_road_sign`).
  - Rigged & animated 3D commuter character (`char_commuter_rigged.glb`) with hierarchical armature and `Walk` + `Idle` animation clips driven by `THREE.AnimationMixer` with varied Zimbabwean clothing/skin palettes.
- Implemented Three.js orthographic isometric camera (pan, zoom to 4.2x close-up, Q/E & right-drag orbit rotation, vehicle follow), dynamic Harare daytime/evening lighting with PCFSoftShadowMap and dusk streetlamp pools, 3D Raycaster picking, and animated 3D route ribbons.
- Added `docs/10_3D_ART_PIPELINE.md`, `docs/11_VISUAL_ASSET_SPECIFICATION.md`, and the Gate A 9-shot Visual Review Package (`docs/reports/KE-D0-VR_SESSION_REPORT.md`).

### Added — Assignment KE-D0 (Engineering Foundation)
- Established full project documentation suite (`AGENTS.md`, `README.md`, `docs/00` through `docs/09`), hands-on audit of 4 GitHub repositories, ADRs 001–004, decoupled simulation core, IndexedDB persistence, commercial tycoon HUD, 24 Vitest tests, and Playwright browser smoke tests.
