# KE-PLAY1 — Human Validation Report

- **Date:** 2026-11-28
- **Milestone:** `KE-PLAY1` — Gameplay Usability, Navigation & World Consistency
- **Baseline:** `v0.9.0-rc.3` (`b768c83` app / `d2e4770` governance) · **Integration HEAD at verification:** `84c66bb`
- **Gate:** `G10` — Human Player Validation
- **Status:** **`PENDING`** — no uncoached human tester or Product Owner session has been executed as of this report.

> Automated tests are not a substitute for human validation. This report deliberately does **not** claim player confirmation. All `Critical`/`High` feedback items remain `FIXED — AWAITING HUMAN RETEST` in `docs/ops/BETA_FEEDBACK_REGISTER.md`.

---

## 1. Five-State Lifecycle Position

| State | KE-PLAY1 Status |
| --- | --- |
| **Implemented** | `YES` — all four specialist lanes merged and Phase 3 integration wired. |
| **Tested** | `YES` — `npm run typecheck` exit `0`; `npm run build` exit `0`; full Vitest `42 passed / 1 skipped` files and `176 passed / 1 skipped` tests; Playwright `12 passed` functional/draw-call suite and `3 passed` KE-BETA5 benchmark/soak suite. |
| **Verified** | `PASS` — fresh independent read-only `technical-qa-verifier`; see [KE-PLAY1_VERIFICATION_REPORT.md](./KE-PLAY1_VERIFICATION_REPORT.md). |
| **Human Validated** | **`PENDING`** — this report. Required threshold is **4 of 5** first-time testers completing the journey unaided. |
| **Deployed** | **`NO`** — no live cutover, no Product Owner release authorization, no release-auditor gate. |

---

## 2. Required Uncoached Validation Protocol

### 2.1 Test Build & Environment
- Use the **local KE-PLAY1 integration commit only**. Do not point testers at `https://timire.co.zw/kombi-empire/`; that build remains the untouched `v0.9.0-rc.3` public beta baseline.
- Each tester gets a fresh browser profile or explicitly cleared `localStorage`, `sessionStorage`, and IndexedDB (`kombi-empire-db`) before launch.
- Device mix target: **5 testers** — at least 2 desktop (Chrome/Firefox/Edge, `1366×820` or larger) and at least 2 mobile-viewport Chrome devices or Pixel-class emulation (`390×844`). The fifth may be either desktop or mobile.
- No developer, author, or facilitator may explain controls, routes, or UI location during the session. The observer may only say the neutral opening prompt below and record what happens.

### 2.2 Neutral Opening Prompt (read verbatim)
> “Start a new campaign from Day 1. Your kombi is at Harare Central Rank. Pick up the commuters there, take them to the drop-off the game shows you, and then return to Management. Please say what you are thinking as you go; I will not coach you.”

### 2.3 Success Criteria
- **Primary:** At least **4 of 5** testers complete all of: fresh campaign → enter Driving Mode → board commuters at Harare Central Rank → follow GPS to the displayed drop-off → alight passengers and collect fare → return to Management Mode, **without verbal coaching or corrective hints**.
- **Secondary:** No tester reports a `Critical` or `High` issue matching `FB-001`–`FB-007`; no tester is stuck for more than `60 s` without making progress; no console/page errors on desktop or mobile.
- If fewer than 4 of 5 complete unaided, `G10` remains `FAIL`/`PENDING`, the affected feedback items remain open for triage, and no local release may be promoted to an RC tag.

---

## 3. Observation Checklist (mapped to feedback IDs)

| ID | What the observer records | Pass condition |
| --- | --- | --- |
| `FB-002` | Does the player state the next objective after launch without prompting? | `Step 1/5` objective is noticed and acted on. |
| `FB-003` | Can the player steer, brake to a stop, and find driving help/assist without instruction? | Vehicle is controllable; assist drawer is discoverable. |
| `FB-001` | After boarding, can the player name the destination and identify the valid drop-off? | Destination and passenger count are visible; wrong stop is refused; fare is paid only at valid drop-off. |
| `FB-005` | Does the map direction agree with what the player sees out of the windscreen? | Player follows GPS without reversing direction due to map confusion. |
| `FB-006` | On mobile, are destination, next turn, and interact button readable and tappable? | No overlay covers controls; no horizontal clipping; touch target is usable. |
| `FB-004` | Any report of shimmering/moving road markings? | No spontaneous report of unstable markings. |
| `FB-007` | Any verbatim repetition of developer/meta terms from the UI? | None; player language stays in ordinary Harare/transport terms. |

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
- A `Critical` or `High` item cannot be closed on automated evidence alone: it needs reproduction, read-only root cause, regression test, independent engineering verification, and a human retest.
- If a tester is coached, mark that session `COACHED — EXCLUDED FROM G10 COUNT`; do not silently count it as a pass.
- After 4/5 unaided passes, update this report from `PENDING` to `PASS`, record exact dates/quotes/screenshots, and only then propose RC promotion to the Product Owner.
- Deployment remains a separate `G11` gate requiring explicit Product Owner authorization and a `release-auditor` check. This report never authorizes deployment.

---

## 6. Limitations

- No human sessions were run for this milestone; the ledger is intentionally empty.
- The independent verifier also recorded `NOT TESTED` for direct pixel-level screenshot inspection in its own environment. Generated before/after screenshots exist under `docs/reports/screenshots/ke-play1/`, but this report does not claim human visual sign-off from them.
- Live PostgreSQL remains `NOT TESTED` for `KE-PLAY1` (backend untouched; existing `keBeta5LivePostgres` test remains pre-existing-skipped).
