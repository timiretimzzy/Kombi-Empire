# `KE-GEO4R` — Performance & Scalability Report

> **Telemetry Source:** `docs/reports/screenshots/ke-geo4r/ke_geo4r_metrics.json` & `tests/browser/perf_drawcalls.spec.ts`

| Metric | `KE-GEO4` Baseline | **`KE-GEO4R` Measured** | Budget / Target | Status |
| --- | :---: | :---: | :---: | :---: |
| **Driving Average FPS (at Mbudzi / Mbare Interchanges)** | `60.4 FPS` | **`57.2 FPS`** | `>= 30 FPS` | **PASS** |
| **Driving Average Frame Time** | `16.55 ms` | **`17.48 ms`** | `<= 33.3 ms` | **PASS** |
| **Driving 99th Percentile Frame Time (`p99`)** | `17.20 ms` | **`18.40 ms`** | `<= 40.0 ms` | **PASS** |
| **JS Heap Usage (Driving Mode)** | `103.7 MB` | **`115.1 MB`** | `< 250 MB` | **PASS** |
| **Management Mode Initial Draw Calls** | `97` | **`97`** | `< 120` (ADR-007) | **PASS** |
| **Management Mode Developed Rank L3 Draw Calls** | `114` | **`114`** | `< 120` (ADR-007) | **PASS** |
| **Elevated Chunk Draw-Call Overhead** | `0` flat / `<= 3` bridge | **`0` flat / `<= 6` merged material buckets in flagship bridge chunks** | Merged per-chunk, disposed cleanly | **PASS** |
| **Mobile `390×844` Horizontal Overflow** | `0 px` | **`0 px`** | `<= 2 px` | **PASS** |
| **SVG Audit (`check-no-svg-game-ui.mjs`)** | `0/449` | **`0/450`** | `0` SVG | **PASS** |
