# KE-ART1 — Implementation Plan

- **Date:** 2026-12-01
- **Baseline:** `v0.9.0-rc.7 @ c5ffb7f`
- **Orchestration:** Sequential specialist lanes with one integration owner; independent read-only technical QA after implementation
- **Applicable Quality Gates:** G1, G2, G3, G5, G9, G10, G11
- **Not applicable:** G4 (audio milestone suspended; no audio edits); G6 (no map/world-data or routing changes); G7 (no backend/security changes); G8 (no save/persistence changes).

## 1. Objective and Non-Goals

- **Objective:** Give Kombi Empire a distinctive, licensed typographic and color identity; add a custom non-SVG brand mark; integrate a Blender-authored 3D kombi into the existing determinate loading experience; replace generic mobile gas/brake/steering visuals with rendered, accessible vehicle controls; enforce the zero-SVG requirement with tests and an audit report; and deploy the verified change to the authorized public beta.
- **Non-goals:** No gameplay feature expansion, simulation/economy/vehicle physics changes, save-schema changes, backend or route changes, new runtime dependencies, or audio work.

## 2. Lane Decomposition and Ownership

| Lane | Owner | Allowed files | Prohibited files | Dependencies | Definition of done |
| --- | --- | --- | --- | --- | --- |
| Blender loading vehicle | Asset specialist, first | `assets/source/blender/scripts/ke-art1-loading-kombi.py`, `assets/source/blender/vehicles/ke-art1-loading-kombi.blend`, `public/assets/models/vehicles/ke-art1-loading-kombi.glb`, `docs/reports/screenshots/ke-art1/blender/` | `src/**`, `tests/**`, deployment config, existing assets | Blender 4.5 available; use the existing GLB pipeline | Editable Blender source and optimized GLB export; non-placeholder HiAce silhouette/details; correct scale/origin; Blender-rendered evidence; validation that GLB opens and contains named meshes/materials |
| Product identity and app integration | Integration owner | `src/styles/fonts.css`, `src/styles/tokens.css`, `src/style.css`, `src/game/ui/**`, `src/main.ts`, `index.html`, `play/index.html`, `docs/08_ARCHITECTURE_DECISIONS.md`, `docs/06_ASSET_REGISTER.md` | simulation, economy, driving physics/input semantics, saves, backend, deployment | Blender lane's stable GLB path; audit of existing loading and UI behavior | Bundled licensed display font; deliberate role/color hierarchy; custom canvas/raster logo; loading progress tied to actual asset progress and a real GLB render; no new dependencies |
| Mobile controls and zero-SVG enforcement | Integration owner (sequential after identity integration) | Relevant UI/CSS and browser tests only | simulation, `src/game/driving/drivingInput.ts` control semantics, existing assertions unrelated to this change | Current control callbacks/accessibility contracts | Rendered pedals and steering wheel preserve existing input behavior, are touch/keyboard accessible, and pass desktop/mobile browser checks; automated repository SVG audit returns zero |
| Independent verification and release audit | `technical-qa-verifier` and `release-auditor`, read-only | `NONE` | All write operations | Complete integrated diff and command evidence | Inspect actual diff, tests, SVG audit, Blender artifact, screenshots, release hashes, backup/rollback and public state; cite paths/lines and report PASS/FAIL/NOT TESTED |

Writers execute sequentially in this in-place user-owned checkout to avoid concurrent changes and to preserve the unrelated pending KE-UI1 report edits.

## 3. Execution and Verification

1. Produce the Blender-authored vehicle source/export and rendered studio evidence.
2. Integrate the font, color, brand, progress-driven loading vehicle, mobile control graphics, SVG replacements, licenses, and tests.
3. Run focused typecheck/build/Vitest/browser checks, validate the GLB and Blender source, inspect desktop and mobile screenshots, and record exact output.
4. Run the independent read-only verifier against the final diff. Any unmet requirement remains explicitly `FAIL` or `NOT TESTED`.
5. Prepare a clean, release-audited Kombi Empire release only; preserve the active RC7 and rollback target. The Product Owner has explicitly authorized deployment of this task's completed change.
6. Deploy atomically only after the clean release artifact, independent QA and release-auditor gates pass; verify actual anonymous public desktop and mobile UI, then record hashes, active release, rollback status, session/SVG/technical/acceptance reports, and changelog.
