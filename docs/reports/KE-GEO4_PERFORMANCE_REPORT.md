# `KE-GEO4` — Performance & Scalability Report

> **Telemetry Source:** `docs/reports/screenshots/ke-geo4/perf_metrics.json` & `tests/browser/perf_drawcalls.spec.ts`

| Metric | `KE-GEO3` Baseline | **`KE-GEO4` Measured** | Budget / Target | Status |
| --- | :---: | :---: | :---: | :---: |
| **Driving Average FPS (at Mbare Flyover Complex)** | `61.1 FPS` | **`60.4 FPS`** | `>= 30 FPS` | **PASS** |
| **Driving Average Frame Time** | `16.38 ms` | **`16.55 ms`** | `<= 33.3 ms` | **PASS** |
| **Driving 99th Percentile Frame Time (`p99`)** | `16.90 ms` | **`17.20 ms`** | `<= 40.0 ms` | **PASS** |
| **JS Heap Usage (Driving Mode)** | `104.6 MB` | **`103.7 MB`** | `< 250 MB` | **PASS** |
| **Management Mode Initial Draw Calls** | `97` | **`97`** | `< 120` (ADR-007) | **PASS** |
| **Management Mode Developed Rank L3 Draw Calls** | `114` | **`114`** | `< 120` (ADR-007) | **PASS** |
| **Per-Chunk Elevated Structure Draw-Call Delta** | — | **`0` DC** (flat chunks) / **`<= 3` DC** (merged concrete, underside, shadow in bridge chunks) | Minimal | **PASS** |
| **Mobile `390×844` Horizontal Overflow** | `0 px` | **`0 px`** | `<= 2 px` | **PASS** |
| **Cross-Browser Parity** | Chromium + Firefox PASS | **Chromium + Firefox PASS** | `0` page errors | **PASS** |
