# `KE-GEO4` — Flyover & Bridge Structural Geometry QA Report

> **Modules:** `src/game/world/harareElevatedStructures.ts`, `src/game/rendering/three/driving/harareDrivingScene.ts`, `src/game/world/harareLaneGeometry.ts`  
> **Unit Verification:** `tests/unit/keGeo4ElevatedStructures.test.ts` (`4/4` PASS)

## 1. Physical Structure Components Built

| Component | Engineering Spec | Grounding & Visual Check |
| --- | --- | --- |
| **Flyover Deck Height** | **`+5.80 m`** above Highveld terrain (`+3.60 m` on river/rail bridges) | Unmistakable height separation from chase, far-chase, side, and underneath cameras |
| **Box-Girder Thickness & Soffit** | `0.85 m` flyover / `0.75 m` bridge concrete fascia walls + darker `#5A5E66` underside soffit | **`4.95 m` clear vertical headroom** beneath flyovers for ZUPCO buses & trucks |
| **Concrete Parapets & Guardrails** | `+1.02 m` tall × `0.42 m` thick concrete walls with horizontal cap slabs along both deck edges | Follows exact smooth vertical curve; zero road/terrain bleed |
| **Supporting Piers & Portal Bents** | Concrete columns (`16–18 m` spacing) with hammerhead pier caps; automatically switches to twin-column portal bents straddling lower carriageways | Embedded `-0.65 m` into Highveld terrain (`baseY < terrainY - 0.4 m` verified in unit tests); zero floating supports and zero piers obstructing lower lanes |
| **Smooth $C^1$ Approach Ramps & Retaining Walls** | Cubic Hermite `3u^2 - 2u^3` vertical profile over `min(length, 58 m)` with solid concrete retaining walls embedded `-0.55 m` into terrain | Zero vertical step discontinuity at bridge abutments (`|Δy| < 0.85 m` per `2 m`, bounded pitch) |
| **Under-Bridge Ground Shadow** | Translucent dark shadow ribbon (`y = terrainY + 0.045`) projected onto lower road/terrain beneath every elevated span | Clearly communicates overhead bridge structure when driving underneath |
