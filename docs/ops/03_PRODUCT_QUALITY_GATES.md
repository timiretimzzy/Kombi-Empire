# 03 — Formal Product Quality Gates (`KE-OPS1`)

Every Kombi Empire milestone must declare which of these **11 Product Quality Gates** apply **before** implementation starts. A gate marked **Applicable** requires command-backed or visual evidence and independent verification; a gate marked **N/A** must record a one-line justification in the Implementation Plan.

---

## 1. The 11 Product Quality Gates

| # | Gate | Core Requirement & Pass Criteria | Primary Evidence Required |
| --- | --- | --- | --- |
| **G1** | **Functional Correctness** | Features behave strictly as specified across core paths and edge cases; pure-TS simulation isolation holds (`0` DOM/Three imports, `0` `Math.random()`); passenger conservation & cash ledger reconciliation hold (`diff === 0`). | `npm run typecheck`, `npm run test` (Vitest pass counts), pure-TS import scan, verifier diff check. |
| **G2** | **Gameplay Usability** | A new uncoached player knows what to do next, can control vehicles predictably, knows where passengers are picked up and delivered, receives clear turn-by-turn feedback, and sees zero internal developer jargon or AI filler. | End-to-end fresh-campaign Playwright journey, Copy Audit Table, uncluttered HUD screenshots, uncoached playtest script. |
| **G3** | **Visual Quality** | Conforms to `KE-VD1` (`docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md`) and Blender 4.5 visual bible (`docs/27_KE_BETA3_ART_DIRECTION_AND_VISUAL_BIBLE.md`); zero Z-fighting/flickering road markings, zero terrain UV sliding, zero placeholder primitive boxes, zero clipping HUD elements. | Inspected desktop (`1366×820` / `1440×900`) and mobile (`390×844`) before/after screenshots across daytime, dusk/night, chase & cockpit cameras. |
| **G4** | **Audio Quality** | *(Applies only when audio milestones such as `KE-SOUND1` are active; currently **SUSPENDED** during `KE-PLAY1` / `KE-OPS1`.)* Authentic, non-fatiguing mixes, verified licenses in `docs/06_ASSET_REGISTER.md`, mute & volume sliders persisted, zero WebAudio console errors. | Audio asset license table, mix-slider persistence test, zero console errors, human listening sign-off. |
| **G5** | **Performance** | Management Mode stays strictly **`< 120` steady WebGL draw calls** (ADR-007); Driving Mode preserves `KE-BETA5` GPU instancing & frustum culling baselines (`<= 110` DC Balanced CBD, no FPS regression vs RC2/RC3 on benchmark hardware, bounded post-driving heap retention). | `tests/browser/perf_drawcalls.spec.ts` and `tests/browser/ke_beta5_perf_and_soak.spec.ts` raw JSON metrics compared against baseline. |
| **G6** | **Map & World Integrity** | Real 1:1 Greater Harare OSM network (`59,600` segments, 16 districts) matches 3D rendered roads, minimap orientation/radius, GPS Dijkstra route ribbon, POI snapping, and chunk seams without vanishing roads or mirrored axes. | Pure-TS map/routing unit tests, multi-heading minimap ↔ 3D visual checks, chunk-boundary traversal verification. |
| **G7** | **Security** | Auth, Argon2id hashing, HttpOnly/SameSite session cookies, CSRF rotation, rate limits, `TRUST_PROXY` guard, `owner_id` save isolation, `DELETE /api/auth/account` erasure, safe path traversal checks, CSP/HSTS headers, and zero leaked secrets in Git. | `tests/integration/accountCloudSecurity.test.ts`, `keBeta4SaveCloudSecurity.test.ts`, live PostgreSQL check (when backend touched), secret scan. |
| **G8** | **Data & Save Compatibility** | Save Schema `V12` (`serializer.ts`) round-trips losslessly; legacy `V1..V12` saves migrate without errors or data loss; rolling backup & overwrite guards protect player campaigns; zero destructive DB schema changes. | `tests/unit/serialization.test.ts`, `keBeta4CampaignValidation.test.ts`, legacy-save fixture test, PG `pg_dump`/`pg_restore` drill (when DB touched). |
| **G9** | **Accessibility** | Readable typography (`KE-VD1` minimums on desktop & mobile), high contrast on HUD overlays, zero horizontal overflow on `390×844` mobile, configurable driving assist & steering sensitivity, keyboard-accessible controls & accurate Controls reference. | Mobile `390×844` overflow check (`<= 2 px`), contrast/readability screenshot review, keyboard & touch control verification. |
| **G10** | **Human Player Validation** | Real uncoached human testers (or Product Owner) confirm the fix resolves the lived player pain point. **Automated tests NEVER substitute for G10.** If not yet executed, status must be reported honestly as `PENDING HUMAN VALIDATION`. | Uncoached retest script + recorded human tester observations logged in `docs/ops/BETA_FEEDBACK_REGISTER.md` (or honest `PENDING`). |
| **G11** | **Deployment & Release Integrity** | Clean Git commit before build (`git.dirty: false`), reconciled `dist/build-manifest.json` (`version`, `git.commit`, client/backend SHA-256), preserved prior release & pre-upgrade DB dump for rollback, anonymous public HTTP 200 verification on `/kombi-empire/` and `/kombi-empire/play/`, sibling apps untouched, and **explicit Product Owner release approval**. | `release-auditor` sign-off, external anonymous curl/browser checks, live manifest comparison, rollback proof. |

---

## 2. Pre-Implementation Gate Applicability Matrix (Examples)

| Milestone Type | G1 Func | G2 Usability | G3 Visual | G4 Audio | G5 Perf | G6 World | G7 Sec | G8 Saves | G9 A11y | G10 Human | G11 Deploy |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Process / Ops (`KE-OPS1`)** | N/A* | N/A | N/A | N/A | N/A | N/A | N/A | N/A | N/A | PO Review | Blocked (No Deploy) |
| **Gameplay / World Fix (`KE-PLAY1`)** | **REQ** | **REQ** | **REQ** | N/A (Susp.) | **REQ** | **REQ** | Check | **REQ** | **REQ** | **REQ** | Only w/ PO Auth |
| **Audio Milestone (`KE-SOUND1`)** | **REQ** | **REQ** | Check | **REQ** | **REQ** | N/A | N/A | Check | **REQ** | **REQ** | Only w/ PO Auth |
| **Backend / Cloud Change** | **REQ** | Check | N/A | N/A | Check | N/A | **REQ** | **REQ** | N/A | Check | Only w/ PO Auth |
| **Public Release Cutover** | **REQ** | **REQ** | **REQ** | If active | **REQ** | **REQ** | **REQ** | **REQ** | **REQ** | **REQ** | **REQ** |

*\*For `KE-OPS1`, functional verification consists of zero-code-diff verification, YAML/tool-name validation, architectural consistency review, and live read-only demonstration audit.*
