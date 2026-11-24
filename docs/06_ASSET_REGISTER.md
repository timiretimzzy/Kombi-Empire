# 06 — Asset & Dependency Register

Every runtime dependency, dev dependency, font, icon, graphic, and code asset used in **Kombi Empire** is tracked here with its license and provenance.

## 1. Visual & Audio Assets
| Asset / System | Location | Source / Author | License | Notes |
| --- | --- | --- | --- | --- |
| Harare 2.5D Isometric Environment (roads, commuter rank canopy, CBD towers, shopfronts, market stalls, jacaranda & acacia trees, street furniture, signage) | `src/game/rendering/harareRenderer.ts` | Original procedural Canvas 2D vector art authored for Kombi Empire | Project Proprietary / Original | Zero external copyrighted textures; crisp at all zoom levels and HiDPI scales |
| Directional Modular Kombi Renderer (HiAce commuter omnibus variants, paint liveries, stripes, roof racks, headlights, brake lights, destination boards) | `src/game/rendering/kombiRenderer.ts` | Original procedural Canvas 2D renderer authored for Kombi Empire | Project Proprietary / Original | Data-driven from `VehicleCustomization` so `KE-D1` garage customization plugs in directly |
| Animated Commuter Pedestrians | `src/game/rendering/harareRenderer.ts` | Original procedural Canvas 2D art | Project Proprietary / Original | Distinct clothing palettes, shadow ellipses, walk cycles, rank queuing |
| HUD Vector Icons (SVG) | `src/game/ui/icons.ts` | Original minimal inline SVGs authored for Kombi Empire | Project Proprietary / Original | Zero icon-font network dependency |
| Typography | `src/style.css` | System UI / geometric sans + tabular monospace fallback stack (`'Outfit', 'Segoe UI', system-ui, sans-serif` + `'JetBrains Mono', ui-monospace, monospace`) | System-native (offline safe, zero third-party font tracking) | Works identically offline in Chrome, Firefox, and Mobile Safari |

## 2. Runtime Dependencies
| Package | Purpose | License | Justification |
| --- | --- | --- | --- |
| *(None in KE-D0)* | Zero third-party runtime packages required for `KE-D0` | N/A | Keeps production bundle tiny, load time instantaneous, and eliminates supply-chain/framework bloat |

## 3. Development & Testing Dependencies
| Package | Purpose | License | Justification |
| --- | --- | --- | --- |
| `typescript` | Static type checking & compilation | Apache-2.0 | Required by ADR-001 |
| `vite` | Fast dev server, HMR, and production ES bundler | MIT | Required by ADR-001 |
| `vitest` | Headless Node unit & integration test runner | MIT | Required by ADR-004 |
| `playwright` | Automated multi-browser smoke testing, screenshots, and FPS telemetry | Apache-2.0 | Required by ADR-004 |

## 4. Audited Reference Repositories (Not Bundled)
| Repository | URL | License Verified | Status |
| --- | --- | --- | --- |
| IsoCity | https://github.com/amilich/isometric-city | MIT | Audited only; no files copied |
| 3d.city | https://github.com/lo-th/3d.city | **GPLv3 (MicropolisJS) — conflicts with package.json MIT** | Audited & rejected for code reuse |
| Kenney Starter Kit City Builder | https://github.com/KenneyNL/Starter-Kit-City-Builder | MIT (code) / CC0 (assets) | Audited only; Godot rejected for browser target |
| GdUnit4 | https://github.com/godot-gdunit-labs/gdUnit4 | MIT | Audited only; superseded by Vitest + Playwright |
