# KE-LIFE1 High-Speed Driving Validation Report

- Date: 2026-11-30
- Source commit: `67ed0e20b4e882391b394c257aaff34722723d46`
- Method: real integrated pure-TS physics + real hydrated Harare OSM road surface
- Evidence:
  - `docs/evidence/ke-life1-closeout/high_speed_validation.ts`
  - `docs/evidence/ke-life1-closeout/high_speed_validation.json`
  - `docs/evidence/ke-life1-closeout/logs/high_speed_validation.log`
- Status: **Implemented and author-tested; independent verification pending**

## 1. Objective

Prove that the integrated game genuinely allows a kombi to reach approximately 160 km/h, rather than merely configuring a nominal maximum. The test also checks loaded, wet, worn, H200 and Quantum cases; high-speed braking, steering, obstacles and road-boundary detection; speedometer accuracy; and the existing enforcement path.

## 2. Method and controls

The harness calls `stepVehiclePhysics()` directly with a fixed `0.05 s` timestep and the real `standard` assist setting. It hydrates `public/data/harare-roads/harare-manifest.json` and real OSM sectors, then selects a wide paved arterial. For acceleration and braking, the vehicle pose is reset to the same real road point each step so the measurement is the attainable vehicle speed, not an artifact of leaving a finite OSM segment. No traffic obstacles are injected unless explicitly stated.

Test segment:

| Field | Value |
|---|---|
| Segment | `s_422` — Prince Edward Street, CBD |
| OSM class / surface | `secondary` / `asphalt` |
| Width / length | `13.4 m` / `496 m` |
| OSM speed limit | `60 km/h` |
| Surface wear | `0.44` |
| Start | `x=-1300.7, z=-86.7` |

The nominal maxima come from `src/game/driving/vehiclePhysics.ts:73-160`; the overdrive band modifies high-speed torque only after `58 km/h` (`vehiclePhysics.ts:293-305`), preserving low-speed feel. The controller was not rewritten.

## 3. Achieved acceleration results

All values are measured final speeds, not configured maxima. Every scenario preserved `speedKmh === round(speedMs * 3.6, 1)`.

| Scenario | 20 s speed | Long-run speed | 60 km/h | 100 km/h | 140 km/h | 160 km/h |
|---|---:|---:|---:|---:|---:|---:|
| H100 empty, dry | **164.0** | **164.0** | 8.95 s | 14.55 s | 15.60 s | 16.30 s |
| H100 loaded, dry | **160.2** | **160.2** | 8.50 s | 10.30 s | 10.95 s | 11.30 s |
| H100 empty, wet | **164.0** | **164.0** | 8.40 s | 11.85 s | 12.85 s | 13.45 s |
| H100 loaded, wet | **160.2** | **160.2** | 14.20 s | 16.85 s | 17.70 s | 18.25 s |
| H100 worn, loaded, wet | 51.7 | **156.5** | 22.35 s | 26.15 s | 27.15 s | not reached |
| H200 empty, dry | **174.0** | **174.0** | 5.75 s | 9.00 s | 9.90 s | 10.40 s |
| H200 loaded, wet | **169.6** | **169.6** | 8.60 s | 10.30 s | 10.95 s | 11.30 s |
| Quantum empty, dry | **186.0** | **186.0** | 4.20 s | 6.45 s | 7.15 s | 7.60 s |
| Quantum loaded, wet | **181.3** | **181.3** | 6.35 s | 7.60 s | 8.10 s | 8.40 s |

The original 40 km/h ceiling defect is not present in the measured integrated physics. A player can genuinely exceed 60, 100, 140 and 160 km/h in a suitable open-road scenario. The worn loaded H100 reaches 156.5 km/h given a longer run, which still satisfies “approximately 160 km/h” while retaining a meaningful condition penalty.

## 4. High-speed manoeuvres

| Manoeuvre | H100 empty, dry | H100 loaded, wet |
|---|---|---|
| Entry speed | 164.0 km/h | 160.2 km/h |
| Full braking to near-stop | 164 → 0.6 km/h in 3.35 s / 71.0 m | 160.2 → 0.1 km/h in 4.20 s / 83.2 m |
| Steering | finite states; 93.33° heading change; 43.08 m lateral offset | finite states; 93.48° heading change; 43.06 m lateral offset |
| Injected dynamic obstacle | 1 impact; 18.01% damage; speed 1.5 km/h | 1 impact; 18.01% damage; speed 2.3 km/h |
| 45 m road-boundary offset | `onRoad:false`, reported road Samora Machel Avenue | `onRoad:false`, reported road Samora Machel Avenue |

Braking and steering remain finite and deterministic at highway speeds. Collision and road-boundary detection still respond.

## 5. Speedometer and enforcement

- Speedometer formula held in every acceleration sample: displayed speed is derived from physical velocity, not a fake clamp.
- Enforcement is observation-based, not automatic per-frame punishment: `src/game/driving/speedEnforcement.ts:13-16` defines tolerance and cooldowns; caution/citation decisions are at `speedEnforcement.ts:51-99`.
- Mobile patrol observation is exposed through `DrivingSession.observeMobilePatrolSpeeding()` at `src/game/driving/drivingSession.ts:844-922`.
- Cash debits for citations use the existing engine cash path (`src/game/simulation/engine.ts:4197-4219` per historical audit; independently rechecked in the closeout verification report).

## 6. Limitations

- The harness is a deterministic physics harness, not a human driving session. It proves attainable speed in the integrated implementation; it does not prove player feel.
- The rolling-road pose reset is deliberate for speed measurement. It does not prove that one uninterrupted 496 m segment is long enough to reach 160 km/h.
- High-speed on-screen capture remains historic stage-4 evidence; fresh live browser screenshots are required after deployment.
- Speed-limit enforcement follows OSM/class-derived segment limits. Prince Edward Street is tagged 60 km/h, so the test speeds are deliberately speeding scenarios.

## 7. Conclusion

The high-speed requirement is **implemented and author-tested at the physics layer**. No narrow correction was necessary. Human validation remains pending and must use the deployed build.

Lifecycle: **Implemented: YES · Tested: PASS (author harness) · Verified: PENDING · Human Validated: PENDING**
