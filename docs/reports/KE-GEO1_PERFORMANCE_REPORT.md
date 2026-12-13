# KE-GEO1 — Performance Report

## 1. Measured WebGL Draw Calls & Bundle Metrics (`2026-12-13` Build)
- **Management Mode Draw Calls (`tests/browser/perf_drawcalls.spec.ts`, Chromium):**
  - Initial Scene: **`97` steady DC** (budget `< 120` — **PASS**, `202,453` tris, `90` geos, `52` tex)
  - Developed Rank L3 + 4 Operational Structures + Route Overlay: **`114` steady DC** (budget `< 120` — **PASS**, `206,185` tris, `104` geos, `60` tex)
- **Driving Mode Architectural Budgets Preserved:**
  - `420 m` road chunk streaming (`<= 1` chunk/frame steady driving, GPU-instanced static buildings/props/commuters via `DrivingStaticInstancedRenderer`, 2D view-cone frustum culling).
  - Stop bars, zebra crossings, and bridge parapets merge directly into existing per-chunk `whiteLineGeos` / `sidewalkGeos` (**`0` extra draw calls**).
  - Highveld terrain heightfield uses 1 subdivided `PlaneGeometry(2400, 2400, 48, 48)` (**`0` extra draw calls**).
  - Geographic Inspector wireframe renders **`0` draw calls** when disabled (default).
- **Runtime Data Footprint:**
  - `harare-manifest.json`: `2.46 MB` (`2.35 MiB`) uncompressed (`~480 KB` gzipped over HTTPS).
  - `328` streaming sectors (`2 km × 2 km` each, fetched on demand around the player, never bundled in `play-*.js`): `14.36 MB` uncompressed on disk (`3.0 MB` gzipped total) across all `59,486` segments + building footprint anchors.
  - Production `dist/` total: `472` files, `57.63 MB`; existing Vite large-chunk advisory (`play-*.js` `1,082 kB` / `296 kB` gzip, `three-vendor-*.js` `628 kB` / `157 kB` gzip) recorded.
