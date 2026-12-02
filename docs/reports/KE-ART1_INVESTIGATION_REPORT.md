# KE-ART1 — Read-Only Investigation Report

- **Date:** 2026-12-01
- **Baseline:** `v0.9.0-rc.7 @ c5ffb7f` (working tree also contains unrelated KE-UI1 report/evidence edits)
- **Mode:** Read-only source/art-direction audit before implementation
- **Investigation:** broad UI/rendering/SVG audit with exact source excerpts and citations

## 1. Executive Summary

KE-ART1 requires a product-level identity pass, not just CSS. The current system already has a documented visual standard, but the live code still renders inline SVG brand/icon elements, and the loading overlay is a static text card. The game has an existing Three.js asset pipeline and loading-progress reporting that can support the requested brand and animated vehicle without changing simulation or persistence.

The current visual standard and architecture decision explicitly authorize inline SVGs and the existing Barlow/Inter/IBM Plex Mono stack. Those decisions are superseded for the requested game UI scope by the Product Owner's explicit KE-ART1 restrictions; the new implementation must document this change and preserve the existing readable body/telemetry roles.

## 2. Findings

| ID | Severity | Finding | Evidence |
| --- | --- | --- | --- |
| A1 | High | Display typography is currently Barlow Condensed, while UI/body/telemetry are Inter and IBM Plex Mono. The user explicitly rejects the current display identity, so simply restating the existing design-system selection would not satisfy the request. | `src/styles/tokens.css:71-80`; `docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md:15-35` |
| A2 | High | Inline SVG is used for the landing brand mark and encoded SVG favicons; the Play entry also contains an SVG data-URI favicon. KE-ART1 prohibits these in game UI/assets. | `index.html:30-45`; `play/index.html:1-29`; `docs/15_VISUAL_IDENTITY_AND_UI_DESIGN_SYSTEM.md:71-77` |
| A3 | High | The driving HUD constructs its custom icon family as inline SVG. This is explicitly called out by the existing KE-UI1 record and must be replaced with rendered non-SVG artwork. | `src/game/ui/drivingHud.ts:92-120`; `docs/reports/KE-UI1_VISUAL_QA_REPORT.md:91-95` |
| A4 | Medium | The loading overlay contains only a static title and subtitle; it has no visible progress track or moving vehicle. | `play/index.html:17-24`; `src/style.css:54-79` |
| A5 | Medium | The asynchronous game startup waits for `threeScene.initialize()` before hiding the loading overlay. Asset loading already has bounded progress reporting, which can drive a determinate presentation rather than an unrelated timer. | `src/main.ts:950-975`; `docs/reports/PUBLIC_BETA_LAUNCH_REPORT.md:40-45` |
| A6 | Medium | KE-UI1's ADR says inline SVG is the icon family and that no model or texture was introduced. A new Blender-authored loading vehicle and a non-SVG UI rendering strategy therefore require an ADR update. | `docs/08_ARCHITECTURE_DECISIONS.md:225-232` |

The read-only source scan identified the above SVG surfaces. A repository-wide automated SVG audit is required after replacement; the final acceptance report must report the actual scan result rather than infer zero use from the initial findings.

## 3. Applicable Quality Gates

- **Applicable:** G1 functional correctness; G2 gameplay usability; G3 visual quality; G5 performance; G9 accessibility/readability; G10 human validation (must remain `PENDING` until a human review is actually recorded); G11 deployment/release (the Product Owner explicitly authorized deployment of the completed change).
- **Not applicable:** G4 audio is suspended and untouched; G6 map/world data and routing are untouched; G7 backend/security is untouched; G8 saves/serialization are untouched.

## 4. Open Constraints

- Keep application work in presentation/rendering and assets; do not change simulation, driving physics/input semantics, Save V12, backend, or deployment configuration.
- No SVG, including inline markup, `data:image/svg+xml`, CSS-generated SVG, or an SVG-producing icon dependency.
- The new loading vehicle must be a Blender-authored editable `.blend` plus an exported runtime `.glb`; a raster still or CSS approximation is not acceptable.
- Preserve the current KE-UI1 live deployment and unrelated pending report edits. Deployment is authorized but remains gated on a passing full suite, final independent technical QA, a clean release artifact, and release-auditor sign-off; do not claim deployment before live verification.
