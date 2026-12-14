# `KE-GEO2` — Performance & Scalability Report

> **Telemetry Source:** `docs/reports/screenshots/ke-geo2/perf_metrics.json` & `tests/browser/perf_drawcalls.spec.ts`

## 1. Runtime Metrics (Desktop Chromium `1366×820` + Mobile `390×844`)

| Metric | Measured Result | Target / Budget | Status |
| --- | --- | --- | :---: |
| **Driving Average FPS** (active Rezende CBD traffic, `11 full / 18 reduced` LOD) | **`60.9 FPS`** | `>= 30 FPS` | **PASS** |
| **Driving Average Frame Time** | **`16.43 ms`** | `<= 33.3 ms` | **PASS** |
| **Driving 99th Percentile Frame Time (`p99`)** | **`17.10 ms`** | `<= 40.0 ms` | **PASS** |
| **Active Traffic Entities (Rezende CBD)** | **`29`** (`11 full / 18 reduced`, `5` queued, `1` turning) | Bounded (`<= 42`) | **PASS** |
| **Active Rank NPCs** | **`6`** (pooled, `<= 2` DC) | Bounded (`<= 48`) | **PASS** |
| **JS Heap Usage (Driving Mode)** | **`97.8 MB`** | Bounded (`< 250 MB`) | **PASS** |
| **Management Mode Initial Draw Calls** | **`97`** | `< 120` (ADR-007) | **PASS** |
| **Management Mode Developed Rank L3 Draw Calls** | **`114`** | `< 120` (ADR-007) | **PASS** |
| **Traffic Signal Robots Overhead** | **`<= 2` DC** (GPU `InstancedMesh`) | Minimal | **PASS** |
| **F8 Debug Inspector Overhead (when off)** | **`0` DC** (`geoInspectorRoot.visible = false`) | `0` DC | **PASS** |
| **Mobile `390×844` Horizontal Overflow** | **`0 px`** | `<= 2 px` | **PASS** |
| **Cross-Browser Parity** | **Chromium PASS + Firefox PASS** | Zero page errors | **PASS** |

## 2. Scalability Architecture Preserved

- **Spatial Partitioning:** `60 m × 60 m` spatial hash grid in `HarareOpenWorldTrafficAI` keeps neighbor car-following and roundabout queries `O(1)` amortized per agent.
- **Simulation LOD:** `Full` (`<= 220 m`), `Reduced` (`220–560 m`), and clean sightline-safe recycling (`> 760 m`).
- **Zero Per-Frame Material/Mesh Allocations:** Signal robots and all 7 civilian vehicle classes render via pre-allocated GPU `InstancedMesh` pools.
