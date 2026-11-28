# KE-SOUND1 — Demonstration Scenarios A–H

- **Date:** 2026-11-28
- **Branch / workspace:** isolated `ke-sound1` worktree; baseline `c9d1811` (`0.9.0-rc.5`)
- **Evidence type:** automated browser assertions against the real `/play/` presentation app
- **Human listening claim:** **NONE.** These demonstrations prove state mapping, routing, switching, persistence and zero WebAudio console errors. They do **not** prove that any bed or cue sounds subjectively good in Harare.

## 1. Command and result

```text
$ npx playwright test tests/browser/ke_sound1_audio_demos.spec.ts
Running 24 tests using 1 worker
  8 demos × 3 projects (chromium, firefox, mobile-viewport-chrome)
  24 passed (5.1m)
Exit code: 0
```

The suite starts a real fresh campaign at `/play/`, waits for `window.__KOMBI_APP__.isReady()`, uses a real pointer gesture to satisfy browser autoplay policy, enters Open-World Driving Mode, waits for the real Geofabrik OSM sectors, and asserts against `window.__KOMBI_APP__.getAudioDiagnostics()`.

`tests/browser/ke_sound1_audio_demos.spec.ts` is the executable source of truth for the eight scenarios below.

## 2. Scenario matrix

| Demo | Scenario asserted | Concrete evidence | Human audition |
| --- | --- | --- | --- |
| **A** | Distinct H100 / H200 / Quantum engine identities | The driven vehicle's `archetypeId` is translated to `old_hiace`, `standard_hiace`, `newer_hiace`; diagnostics report three distinct `vehicleBaseFrequencyHz` values (`38`, `44`, `50`). All 13 curated assets are expected by the manifest. | `PENDING` |
| **B** | Engine/road layers follow throttle and remain bounded | AudioContext is `running`; after full-throttle input the active WebAudio voice count remains `<= 28` and active curated loops `<= 13`; `bed/cabin_city_drive` is active; no console/page errors. | `PENDING` |
| **C** | Harare zone profiles switch without stacking district beds | `mbare` yields `zoneKind=rank`; `southerton` yields `zoneKind=industrial`. `bed/urban_courtyard` is replaced by `bed/industrial_street`; the former is absent from `activeAssetLoopIds`. | `PENDING` |
| **D** | Traffic pass-by cues are panned and anti-repeat guarded | Two immediate identical `traffic_passby` emits increment `cueCount` once; after the `750 ms` minimum gap a third emit is accepted. `lastCueId=traffic_passby`; voice cap remains `<= 28`. | `PENDING` |
| **E** | Cockpit / exterior camera changes audio perspective | `setDrivingCamera('cockpit')` yields `perspective=interior`; `setDrivingCamera('chase')` yields `perspective=exterior`. The cabin city bed remains active as the perspective-specific layer. | `PENDING` |
| **F** | Rain beds swap with perspective | With simulated seasonal rain on, `bed/rain_interior` is active in cockpit view; after switching to chase view, `bed/rain_exterior` is active and `bed/rain_interior` is no longer active. Voices remain `<= 28`. | `PENDING` |
| **G** | Gameplay cues are routed through the director | `passenger_board`, `passenger_alight`, `refuel`, `repair`, `checkpoint` each increment the cue count exactly once; `lastCueId=checkpoint`. `voiceAssetsEnabled=false` and the voice bus is independently controllable. | `PENDING` |
| **H** | Six mix controls persist, mute stops loops, mobile HUD remains clean | Six category volumes set through `setAudioMix()` survive a full reload; slider input updates traffic bus; mute sets `activeAssetLoops=0`; restore returns all six defaults; `390×844` horizontal overflow `<= 2 px`; no console/page errors. | `PENDING` |

## 3. Screenshots

- `docs/reports/screenshots/ke-sound1/H_audio_mix_desktop.png` — desktop `Cashflow → Saves` mix card with all six sliders and restore control.
- `docs/reports/screenshots/ke-sound1/H_audio_mix_mobile.png` — `390×844` mix card, checked for zero meaningful horizontal overflow.

These are UI evidence only. They do not display waveform or spectrum analysis.

## 4. Genuine defect found by Demo A

Demo A initially failed because `src/main.ts` translated `session.vehicleId` (a fleet instance ID such as `kombi-1`) into the audio profile ID instead of `session.getVehicle().archetypeId`. This was a real production bug, not a test-only issue: every kombi would have used the default `old_hiace` engine character. The adapter was corrected and the demo now asserts three different archetype profiles.

- Fix location: `src/main.ts:1796-1799`
- Session accessor: `src/game/driving/drivingSession.ts:767-773`
- Profile table: `src/game/audio/audioProfiles.ts:5-96`

## 5. Explicit limitations

- No authentic Shona/English human voice recording is integrated; `AudioDirector.voiceAssetsEnabled` is `false` (`src/game/audio/audioDirector.ts:119-120`).
- All 13 curated Sonniss files remain `PENDING — technical candidate only; no human audition performed`.
- No `ffmpeg`, `ffprobe`, `sox`, DAW or audio-analysis Python package was available, so spectral analysis, objective loop-seam scoring and human listening review were not performed.
- Full-suite browser harness status is documented separately in `KE-SOUND1_AUDIO_PRODUCTION_AND_IMPLEMENTATION_REPORT.md`; it is not replaced by these focused demonstrations.
