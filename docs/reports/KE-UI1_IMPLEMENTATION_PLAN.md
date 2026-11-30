# KE-UI1 — Implementation Plan (Driving HUD Redesign)

**Status:** Pre-implementation gate declaration, written before code changes.
**Baseline under review:** working tree at `67ed0e2` (dirty with uncommitted RC7 closeout work); live beta still `0.9.0-rc.6`.
**Directive:** Product Owner rejection of KE-LIFE1 HUD — “the HUD is competing with the game for attention” and “when I look at the screen, I should see Harare and the road first.”

---

## 1. Orchestration

`KE-OPS1` primitive: **Single-Agent Orchestrator** because the change is tightly coupled across one presentation class, one stylesheet, and its Playwright contract. Read-only discovery was split into two independent investigations; implementation stays in one writer lane. After implementation, a separate read-only `technical-qa-verifier` must inspect the real diff and re-run the prescribed commands before any release work.

### Worker brief

- **Objective:** Replace the current multi-card driving HUD with one road-first, edge-mounted composition on desktop `1366×820` and a separate mobile composition at `390×844`.
- **Scope:** `src/game/ui/drivingHud.ts`, `src/style.css`, driving-HUD Playwright specs, KE-UI1 reports and screenshots.
- **Dependencies:** `tests/browser/keLife1HudLayout.spec.ts` contract audit; `docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md`; `docs/ops/03_PRODUCT_QUALITY_GATES.md`.
- **Writer ownership:** One implementation agent (this session).
- **Allowed files:** listed scope only, plus `docs/reports/KE-UI1_*.md`, `docs/reports/screenshots/ke-ui1/**`, and `docs/evidence/ke-ui1/**`.
- **Prohibited files:** `src/game/driving/**`, `src/game/simulation/**`, `src/game/economy/**`, `src/game/persistence/serializer.ts`, `server/**`, `package.json` dependencies, `public/**`, deployment configuration.
- **Definition of done:** implementation matches the approved PO brief; applicable gates have command-backed evidence; real browser screenshots exist; independent verification returns `PASS`; report distinguishes Implemented / Tested / Verified / Human Validated / Deployed.
- **Required evidence:** `npm run typecheck`, focused Vitest, focused Playwright, pure-TS isolation scan, DOM geometry report, screenshots, verifier report, release-auditor report before deployment.

---

## 2. Quality-gate applicability

| Gate | Status | Basis / evidence plan |
| --- | --- | --- |
| G1 Functional Correctness | **Applicable** | `npm run typecheck`, focused Vitest, pure-TS scan; no simulation/passenger/cash logic changes. |
| G2 Gameplay Usability | **Applicable** | Fresh-campaign Playwright journey, one cue per category, no developer copy, PO acceptance still required. |
| G3 Visual Quality | **Applicable** | Real in-game before/after screenshots at `1366×820`, `1440×900`, `390×844`; DOM geometry gates; PO visual review because this model cannot decode PNGs. |
| G4 Audio Quality | **N/A** | `KE-SOUND1` remains suspended; no audio assets or code are touched. |
| G5 Performance | **Applicable** | Preserve 12 Hz DOM / 7 Hz minimap throttles, GPU instancing, frustum culling; re-run draw-call/browser performance checks. |
| G6 Map & World Integrity | **Applicable (presentation check)** | Minimap, north indicator, route ribbon and district state are presentation-only; map/routing modules untouched. |
| G7 Security | **Applicable (release check)** | No auth/backend change; verify no Basic Auth/IP gate introduced and live anonymous URLs respond. |
| G8 Data & Save Compatibility | **Applicable (preservation check)** | Save V12, onboarding persistence and driving preferences must still round-trip; serializer untouched. |
| G9 Accessibility | **Applicable** | Icon buttons get labels/tooltips/focus; mobile overflow `<= 2 px`; touch targets `>= 44×44`; no narrow wrapping. |
| G10 Human Player Validation | **Applicable — PO VISUAL ACCEPTED; broader gate PENDING** | PO approved the before/after screenshots on 2026-11-30; the broader `0/5` unaided player sessions remain pending. |
| G11 Deployment & Release Integrity | **Applicable — blocked until gates pass** | PO has authorized the next verified beta build, but deployment requires clean commit, reconciled manifest, verifier + release-auditor PASS, backup, rollback release and anonymous live smoke. |

---

## 3. Preservation and replacement strategy

### Protected contracts

Keep all current Playwright-referenced identifiers: `drv-passenger-trip`, `btn-drv-missions`, `btn-drv-map-mode`, `btn-drv-assist`, `btn-exit-driving`, `drv-turn-guidance`, `drv-driving-onboarding`, `btn-drv-interact`, `driving-touch-controls`, `input-drv-sensitivity`, `drv-enforcement-status`, `drv-stop-status`, `drv-context-hint`, `[data-drv="minimap"]`, `[data-drv="speed-val"]`, `[data-drv="prompt-wrap"]`, `[data-drv="prompt-title"]`, and `[data-drv="cam-label"]`.

Keep `btn-drv-map-mode` text contract (`HDG UP` / `NORTH UP`) via an accessible text span inside the icon button. Keep prompt button text matching `/board/i` and `/drop off/i`. Keep the full passenger-trip and stop-status strings in DOM for existing assertions while showing only one compact visual destination/count.

### Assertion changes (equal or stronger)

- Replace `.drv-nav-card` geometry with `.drv-topstrip` geometry and add a hard `height <= 64 px` gate.
- Replace `.drv-top-actions > .drv-btn` count `4` with presence, visibility and accessible-name checks for six named icon actions.
- Replace the desktop `drv-context-hint` visibility check with an explicit no-duplicate gate: interaction button/prompt visible; duplicate key hint not visible; compact help available in drawer.
- Add duplication gates: one visible destination string, one visible total-distance string, one visible passenger count, no persistent center-screen panel, no overlap among top strip / nav cue / minimap / cluster / touch controls.
- Add mobile geometry gates: combined top section `<= 100 px`, no horizontal overflow, no clipped bottom controls, touch targets `>= 44×44`.

No assertion will be deleted, skipped, commented out, or loosened without an equal-or-stronger replacement recorded in the verification report.

---

## 4. Implementation sequence

1. Rewrite `src/game/ui/drivingHud.ts` template and update adapters around one summary-derived presentation state: top strip, navigation cue, quick actions, minimap, instrument cluster, contextual prompt, alert, toast, drawer and coachmark.
2. Replace the `.drv-*` presentation CSS with edge-mounted desktop and mobile compositions using KE-VD1 tokens; retain drawer/minimap drawing and touch bindings.
3. Update driving Playwright specs with the stronger geometry and duplication gates; capture KE-UI1 screenshots for all required states.
4. Run typecheck, focused Vitest, pure-TS scan and focused browser suites; write raw logs under `docs/evidence/ke-ui1/`.
5. Hand the complete diff to independent read-only verification. Only after `PASS`, prepare the clean RC7 release candidate and invoke release audit/deployment per the authorized process.

---

## 5. Explicit non-goals

- No driving physics, navigation graph, passenger accounting, cash mutation, save schema, backend, or dependency changes.
- No new icon library, font download, decorative asset, Basic Auth, invite code or IP restriction.
- No claim of human/visual acceptance from automated checks or from this model’s PNG decoding.
