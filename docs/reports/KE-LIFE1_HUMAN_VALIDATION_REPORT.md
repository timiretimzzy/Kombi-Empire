# KE-LIFE1 — Human Validation Report

- **Date:** 2026-11-29
- **Milestone:** `KE-LIFE1` — Living 1:1 Harare Open World
- **Integration baseline:** `v0.9.0-rc.6 @ 50d2a93` plus local Stage 4 wiring (final commit recorded in the acceptance report)
- **Gate:** `G10` — Human Player Validation
- **Status:** **`PENDING`** — no uncoached human tester or Product Owner session has been executed as of this report.

> Automated tests, screenshots, and diagnostics are not a substitute for human validation. This report deliberately does **not** claim player confirmation. Existing beta feedback items remain `FIXED — AWAITING HUMAN RETEST` where that is their recorded state.

---

## 1. Five-State Lifecycle Position

| State | KE-LIFE1 Status |
| --- | --- |
| **Implemented** | `YES` — Lane A/E/B/C/D/F and Stage 4 runtime/render seams are written locally. |
| **Tested** | `PASS` — exact command results are recorded in `KE-LIFE1_SESSION_REPORT.md` and `KE-LIFE1_VERIFICATION_REPORT.md`. |
| **Verified** | See `KE-LIFE1_VERIFICATION_REPORT.md` for the independent read-only verdict. |
| **Human Validated** | **`PENDING`** — this report. Required threshold is **4 of 5** first-time testers completing the unaided living-world journey. |
| **Deployed** | **`NO`** — no live cutover, no Product Owner release authorization, no release-auditor gate. Public beta remains `v0.9.0-rc.6`. |

---

## 2. Required Uncoached Validation Protocol

### 2.1 Test Build & Environment
- Use the **local KE-LIFE1 integration commit only**. Do **not** point testers at `https://timire.co.zw/kombi-empire/`; that build remains the untouched `v0.9.0-rc.6` public beta baseline.
- Each tester gets a fresh browser profile or explicitly cleared `localStorage`, `sessionStorage`, and IndexedDB (`kombi-empire-db`) before launch.
- Device mix target: **5 testers** — at least 2 desktop (Chrome/Firefox/Edge, `1366×820` or larger) and at least 2 mobile-viewport Chrome devices or Pixel-class emulation (`390×844`). The fifth may be either desktop or mobile.
- No developer, author, or facilitator may explain controls, routes, UI location, or what the new street NPCs mean during the session. The observer may only read the neutral opening prompt and record what happens.

### 2.2 Neutral Opening Prompt (read verbatim)
> “Start a new campaign from Day 1. Take the kombi from Harare Central Rank, pick up the commuters there, follow the displayed route to their drop-off, and drive carefully through Harare. Please say what you are thinking as you go; I will not coach you.”

### 2.3 Success Criteria
- **Primary:** At least **4 of 5** testers complete all of: fresh campaign → enter Driving Mode → board commuters at Harare Central Rank → follow GPS to the displayed drop-off → alight passengers and collect fare → return to Management Mode, **without verbal coaching or corrective hints**.
- **Living-world secondary:** Testers can describe the city in ordinary player language — traffic, rank activity, police presence, roadside vendors and street life — without repeating engine/GIS terms such as “traffic profile”, “NPC”, “OSM”, “schema”, or “profile density”.
- **Safety secondary:** No tester reports that high-speed driving feels uncontrollable, that speeding fines appear automatically with no visible reason, or that low-speed rank/traffic/parking/reversing control regressed.
- **No regressions:** No tester spontaneously reports shimmering road markings, wrong-way minimap guidance, clipped HUD controls, missing passenger destination, or wrong-stop drop-off acceptance.
- If fewer than 4 of 5 complete unaided, `G10` remains `PENDING`/`FAIL`, the affected feedback items remain open for triage, and no local release may be promoted to an RC tag.

---

## 3. Observation Checklist

| ID | What the observer records | Pass condition |
| --- | --- | --- |
| `LIFE-001` | Can the player reach genuinely fast speed on an open road and still brake/steer predictably? | Player notices real speed and does not report loss of control; low-speed rank control remains usable. |
| `LIFE-002` | When a caution or fine appears, can the player connect it to speed and visible enforcement? | First event reads as a warning; repeat events feel causally linked to observed ZRP/patrol presence; no “fine for nothing” report. |
| `LIFE-003` | Are essentials still readable while the road is unobstructed? | Speed, next turn, passenger trip, and interact prompt are visible without a key-hint wall or overlapping overlays. |
| `LIFE-004` | Does traffic feel present but fair? | Vehicles remain on-road/one-way and do not teleport in front of the player. |
| `LIFE-005` | Do rank and street people add life without blocking the player? | Vendors, commuters, mahwindi and officers are noticeable near ranks; no double-rendered crowd or impassable pile-up is reported. |
| `LIFE-006/007` | Does the city look recognisably Harare and stable while driving? | District character is visible; no procedural “same building recoloured” complaint; no missing-road or seam complaint. |
| `LIFE-008` | Are signs, crossings and road furniture legible without clutter? | Player can name real-world cues without developer terminology. |
| `LIFE-009` | Does rush hour / dry-versus-rain activity feel different? | Player notices changed traffic/street density without needing it explained. |
| `LIFE-010` | Did any browser/device harness problem occur? | No console/page errors, no failed fresh-campaign start, no mobile horizontal overflow. |

---

## 4. Tester Evidence Ledger (to be filled during real sessions)

| # | Device / browser | Tester ID (initials only) | Date | Completed unaided? | Time to return to Management | Verbatim quote / observer note | Screenshot path |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Desktop Chrome `1366×820` | — | — | `PENDING` | — | — | — |
| 2 | Desktop Firefox or Edge | — | — | `PENDING` | — | — | — |
| 3 | Mobile Chrome `390×844` | — | — | `PENDING` | — | — | — |
| 4 | Mobile Chrome `390×844` | — | — | `PENDING` | — | — | — |
| 5 | Desktop or mobile (record) | — | — | `PENDING` | — | — | — |

**Completed unaided:** `0 / 5` currently evidenced · **Required:** `4 / 5` · **Gate verdict:** `PENDING`.

---

## 5. Escalation & Closure Rules

- Capture any new observation in `docs/ops/BETA_FEEDBACK_REGISTER.md` using the mandatory 9-field schema before assigning an ID.
- A `Critical` or `High` item cannot be closed on automated evidence alone: it needs reproduction, read-only root cause, a targeted regression test, independent engineering verification, and a human retest.
- If a tester is coached, mark that session `COACHED — EXCLUDED FROM G10 COUNT`; do not silently count it as a pass.
- After 4/5 unaided passes, update this report from `PENDING` to `PASS`, record exact dates/quotes/screenshots, and only then propose RC promotion to the Product Owner.
- Deployment remains a separate `G11` gate requiring explicit Product Owner authorization and a `release-auditor` check. This report never authorizes deployment.

---

## 6. Limitations

- No human sessions were run for this milestone; the ledger is intentionally empty.
- Stage 4 screenshots and diagnostics exist under `docs/reports/screenshots/ke-life1/stage4/` and `docs/evidence/ke-life1-integration/logs/`, but they are technical evidence and do not constitute human visual sign-off.
- Lane D infrastructure records honestly report `osmHydrated: false` because building footprints and land use still require a full PBF tag pass; derived crossings, signals, restrictions, and speed signs are present. Human testers must not be told this internal limitation unless asked, but it must remain disclosed in engineering reports.
- Public beta is untouched; no live player has yet experienced this build.
