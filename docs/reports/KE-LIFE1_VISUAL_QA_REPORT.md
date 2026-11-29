# KE-LIFE1 — Visual QA Report

- **Date:** 2026-11-29
- **Milestone:** `KE-LIFE1` — Living 1:1 Harare Open World
- **Integration baseline:** `v0.9.0-rc.6 @ 50d2a93` plus local Stage 4/5 wiring
- **Gate:** `G3 Visual Quality` / `G9 Accessibility`
- **Status:** **Automated visual QA PASS across Chromium, Firefox and mobile-viewport Chrome; human visual and player validation `PENDING`**

> This report records real in-game captures and command-backed checks. It does **not** claim human visual sign-off: no uncoached player or Product Owner review has been performed. The public beta remains `v0.9.0-rc.6`.

---

## 1. Five-State Lifecycle Position

| State | Status |
| --- | --- |
| **Implemented** | `YES` — district decor, rank NPCs, traffic profiles, patrols and HUD changes are wired. |
| **Tested** | `PASS` — Stage 4 spec passed on all 3 configured Playwright projects; Chromium regression set passed `6/6`; HUD/mobile suites are recorded in `KE-LIFE1_SESSION_REPORT.md`. |
| **Verified** | See `KE-LIFE1_VERIFICATION_REPORT.md`. |
| **Human Validated** | **`PENDING`** — see `KE-LIFE1_HUMAN_VALIDATION_REPORT.md`. |
| **Deployed** | **`NO`** — public beta untouched. |

---

## 2. Captured Evidence

The integrated living-world spec was run on every configured Playwright project:

```text
$ npx playwright test tests/browser/keLife1Stage4World.spec.ts --project=chromium --project=firefox --project=mobile-viewport-chrome

ok 1 [chromium] › KE-LIFE1 Stage 4 — integrated living Harare (35.8s)
ok 2 [firefox] › KE-LIFE1 Stage 4 — integrated living Harare (44.1s)
ok 3 [mobile-viewport-chrome] › KE-LIFE1 Stage 4 — integrated living Harare (42.3s)

3 passed (2.2m)
Exit code: 0
```

Raw log: `docs/evidence/ke-life1-integration/logs/playwright-stage4-all-projects.log`.
Earlier single-project Chromium log: `docs/evidence/ke-life1-integration/logs/playwright-stage4-chromium.log`.

Each project writes to its own directory so evidence cannot be overwritten by another browser engine:

| Project | Captures | Summary |
| --- | --- | --- |
| Chromium | `docs/reports/screenshots/ke-life1/stage4/*.png` | `docs/evidence/ke-life1-integration/logs/stage4-browser-summary.json` |
| Firefox | `docs/reports/screenshots/ke-life1/stage4/firefox/*.png` | `docs/evidence/ke-life1-integration/logs/stage4-browser-summary-firefox.json` |
| Mobile viewport Chrome | `docs/reports/screenshots/ke-life1/stage4/mobile-viewport-chrome/*.png` | `docs/evidence/ke-life1-integration/logs/stage4-browser-summary-mobile-viewport-chrome.json` |

### 2.1 Chromium Frames

| # | File | Location / purpose | Observed automated evidence |
| --- | --- | --- | --- |
| 01 | `01_cbd_rank.png` | Harare Central Rank, morning peak | `rankNpcCount=10`, `npcVisible=3`, `npcDrawCalls=2`; visible decor placements `8`; min sampled draw calls `101`. |
| 02 | `02_cbd_rank_wide.png` | Wider CBD/rank framing | Same live session; no console/page errors. |
| 03 | `03_mbare.png` | Mbare arterial / rank corridor | Activity district `mbare`; min sampled draw calls `85`. |
| 04 | `04_southerton.png` | Southerton industrial corridor | Activity district `southerton`; min sampled draw calls `73`. |
| 05 | `05_highfield.png` | Highfield township | Activity district `highfield`; min sampled draw calls `81`. |
| 06 | `06_glen_view_residential.png` | Glen View residential district | Activity district `glen_view`; min sampled draw calls `92`. |
| 07 | `07_borrowdale_high_speed_road.png` | Borrowdale higher-speed road context | Activity district `borrowdale`; min sampled draw calls `66`; used for visual context, not a physics-speed assertion. |

### 2.2 Cross-Project Draw Calls and Runtime Consistency

All three summaries report `maxAgents=57`, `targetAgents=54`, `speedFactor=0.798`, `patrolCount=3`, and the same deterministic rank role distribution at the rank anchor (`mahwindi=2`, `vendor=1`, `pedestrian=4`, `zrp_officer=1`, `council_officer=0`).

| District | Chromium min DC | Firefox min DC | Mobile-viewport Chrome min DC |
| --- | ---: | ---: | ---: |
| CBD | 101 | 98 | 101 |
| Mbare | 85 | 87 | 85 |
| Southerton | 73 | 76 | 78 |
| Highfield | 81 | 82 | 84 |
| Glen View | 92 | 92 | 92 |
| Borrowdale | 66 | 65 | 64 |

All sampled steady-frame values remain strictly below the `< 120` draw-call budget.

---

## 3. Automated Visual / Layout Checks

| Check | Evidence | Verdict |
| --- | --- | --- |
| Rank anchors activate deterministic NPCs instead of duplicated static commuters | Spec waits for `rankNpcCount > 0`, asserts role counts sum to the live NPC count, `keLife1NpcVisible > 0`, `keLife1NpcDrawCalls <= 2`, and `keLife1StaticCommutersGated === true`. | `PASS` on all 3 projects |
| District activity and traffic profile follow the actual player district | `activity.districtId` and `trafficProfile.districtId` asserted equal to each jumped district; CBD morning peak asserted `morning_peak`. | `PASS` on all 3 projects |
| Bounded traffic profile | CBD `maxAgents=57`, `targetAgents=54`, `speedFactor=0.798`; `targetAgents <= maxAgents`; profile max never exceeds the existing base cap. | `PASS` on all 3 projects |
| Mobile patrols are observation sources only | `patrolCount=3` at morning peak; all sources reported as `mobile_patrol`; no automatic per-frame fine is created by the renderer. | `PASS` on all 3 projects |
| OSM-derived infrastructure is active | `crossings=1014`, `trafficSignals=448`, `turnRestrictions=2321`, `speedSigns=2436`, `rejectedRecords=0`, `districtsCovered=16`; decor placements `> 0` at every captured district. | `PASS` on all 3 projects |
| Instancing / draw-call ceiling | Balanced CBD decor reports `placementCount=8`, `visiblePlacements=8`, `drawnPoolLayers=5`, `estimatedVisibleInstancerLayers=11`, exported ceiling `maxIncrementalDrawCalls=32`; every sampled district stays below `120` steady draw calls. | `PASS` on all 3 projects |
| Player-facing copy hygiene | Spec asserts no forbidden developer terms (`traffic profile`, `rank npc`, `real harare osm`, `schema v12`, dev tokens) in the visible body text for each district. | `PASS` on all 3 projects |
| Road-first HUD hierarchy | `keLife1HudLayout.spec.ts` preserves the 10 Playwright-referenced testids, removes `.drv-keyhints`, keeps speed/nav/passenger/enforcement cues visible, and checks desktop + `390×844` overflow. | `PASS` (Chromium regression set) |
| Browser console/page errors | Stage 4 spec collects and asserts empty `consoleErrors` and `pageErrors`. | `PASS` on all 3 projects |
| Management Mode draw-call budget | `perf_drawcalls.spec.ts` recorded initial `97` and developed rank L3 `114` steady draw calls, both `< 120`. | `PASS` (Chromium regression set) |

---

## 4. Source / Asset Integrity

- No new runtime or dev dependency was added; no package manifest changed in Stage 4/5.
- No new asset was introduced for Stage 4/5 wiring; the decor and NPC renderers reuse the already-registered first-party GLBs from Lanes C and F.
- The authored commuter GLB skin-index guard in `src/game/rendering/three/driving/keLife1NpcScene.ts:94-125` prevents a runtime `matrixWorld` exception and falls back to the authored rest pose when the cloned skeleton lacks an authored bone index. This is a presentation-only guard; no gameplay state is derived from it.
- The road/terrain depth tiers, GPU static instancer, frustum culling and throttled HUD/minimap updates were not replaced.

---

## 5. Known Limitations / Honest Observations

- `docs/evidence/ke-life1-integration/logs/stage4-browser-summary*.json` reports `geographyHydrated: false`. This is expected and honest: Lane D records `osmHydrated: false` because building footprints and land use still require a full PBF tag pass. Derived crossings, signals, turn restrictions and speed signs are hydrated and do drive decor placement.
- The Stage 4 spec explicitly sets a `1366×820` viewport even under the `mobile-viewport-chrome` project; that run proves mobile-browser-context runtime consistency, **not** a `390×844` visual layout. The `390×844` layout is covered by `keLife1HudLayout.spec.ts` and `ke_vd1_ui_qa.spec.ts`.
- Automated tests can prove no captured page throws or leaks developer terms; they cannot prove that a human finds the city attractive, readable, or culturally convincing. `G10` remains `PENDING`.
- This model could not directly inspect the PNG pixels; visual inspection is limited to automated DOM/copy/diagnostic assertions and saved captures. Human visual review is required before any RC promotion.
- No deployment was performed and no live player has experienced this build.

---

## 6. Verdict

- **Automated G3/G9 evidence:** `PASS` for captured desktop and mobile-browser contexts, HUD testids, copy hygiene, bounded draw calls and zero browser errors.
- **Human visual confirmation:** `PENDING`.
- **Deployed:** `NO`.
