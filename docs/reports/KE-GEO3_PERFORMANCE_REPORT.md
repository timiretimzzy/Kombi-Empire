# `KE-GEO3` — Performance Report

> **Telemetry Source:** `docs/reports/screenshots/ke-geo3/perf_metrics.json` & `tests/browser/perf_drawcalls.spec.ts`

| Metric | Measured Result | Budget / Target | Status |
| --- | --- | --- | :---: |
| **Driving Average FPS** (Rezende CBD, `13 full / 16 reduced` LOD) | **`61.1 FPS`** | `>= 30 FPS` | **PASS** |
| **Driving Average Frame Time** | **`16.38 ms`** | `<= 33.3 ms` | **PASS** |
| **Driving 99th Percentile Frame Time (`p99`)** | **`16.90 ms`** | `<= 40.0 ms` | **PASS** |
| **JS Heap Usage (Driving Mode)** | **`104.6 MB`** | `< 250 MB` | **PASS** |
| **Management Mode Initial Draw Calls** | **`97`** | `< 120` (ADR-007) | **PASS** |
| **Management Mode Developed Rank L3 Draw Calls** | **`114`** | `< 120` (ADR-007) | **PASS** |
| **3-Aspect Traffic Robots GPU Cost** | **`5` DC** (`InstancedMesh` poles/housings/R/A/G) | Minimal | **PASS** |
| **Mobile `390×844` Horizontal Overflow (with & without signal pill)** | **`0 px` (`mobileSignalOverflow: 0`)** | `<= 2 px` | **PASS** |
| **Cross-Browser Parity** | **Chromium PASS + Firefox PASS** | `0` page errors | **PASS** |
