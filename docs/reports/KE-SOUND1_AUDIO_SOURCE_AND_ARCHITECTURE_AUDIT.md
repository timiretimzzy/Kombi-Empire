# KE-SOUND1 — Audio Source, Licence & Architecture Audit

- **Date:** 2026-11-28
- **Baseline audited:** `v0.9.0-rc.5` @ `c9d1811` (isolated `ke-sound1` worktree; public beta untouched)
- **Mode:** Strictly read-only Phase 0 audit (`0` repo/source files modified by the auditors)
- **Auditors:** `project-orchestrator` (coordinator), `world-integrity-auditor` (source/licence lane), `technical-qa-verifier` (architecture lane)
- **Source library (only approved source):** `C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle`
- **Runtime baseline:** `src/game/audio/harareAudio.ts`, `src/main.ts`, `src/game/ui/hud.ts`, `src/game/driving/drivingSession.ts`

## 1. Executive Summary

| Area | Verdict | Key evidence |
| --- | --- | --- |
| Supplied bundle completeness | **PASS** | `350` files = `347` WAV + XLSX + PDF + README; WAV bytes `8,024,641,900` (`7.474 GiB`) |
| Filelist ↔ disk reconciliation | **PASS** | XLSX sheet `GDC Bundle 2026 Filelist`, `347` data rows, `0` missing/unexpected, `0` empty cells |
| WAV structural integrity | **PASS** | RIFF chunk parser validated `347 / 347`; `0` size mismatches, `0` corrupt/oversize data chunks |
| Commercial game-use licence | **PASS** | PDF p.1–2 grants royalty-free commercial use and modification; README `Readme.txt:25` |
| Attribution requirement | **PASS (none)** | PDF p.1 `RIGHTS GRANTED (b)`; README `Readme.txt:25` |
| Raw-asset standalone resale | **PROHIBITED** | PDF p.2 `RESTRICTIONS (b)`; incorporation into the game project is expressly allowed |
| AI training / style development | **PROHIBITED** | PDF p.3 `NO AI TRAINING OR USAGE`; no sublicensing without written permission |
| Full sample decode / audition tooling | **NOT TESTED** | `ffmpeg`, `ffprobe`, `sox`, Audacity/DAW absent; only RIFF header/chunk validation possible |
| Existing audio architecture | **GAP** | Procedural-only Web Audio engine; no external assets, gesture unlock, dispose, zone/rain/camera/traffic integration, or independent category mix |

The bundle is internally complete and licence-compatible with normal in-game use. It does **not** authorise raw redistribution, AI training, or sublicensing. No asset is approved by filename alone: all candidates remain technical candidates until a human listening pass is performed.

The existing game audio system is safe but minimal: `HarareAudioEngine` is a procedural-browser layer with Master/SFX/Engine sliders and a handful of one-shot cues. The data needed for a simulation-driven soundscape already exists in authoritative presentation-adjacent structures; the gap is an audio-only translation layer, not new simulation state.

---

## 2. Source, README and Licence Findings

### 2.1 Exact source tree

Raw audit output:

```text
TOTAL FILES 350
EXTENSIONS [('.wav', 347), ('.xlsx', 1), ('.pdf', 1), ('.txt', 1)]
WAV COUNT 347
TOTAL WAV BYTES 8024641900
TOP-LEVEL DIRS 122
TOP-LEVEL FILES ['Game Audio GDC Bundle 2026 (Part 9) Filelist.xlsx',
                 'License - GDC Game Audio.pdf', 'Readme.txt']
```

All `347` WAVs sit directly inside their supplier/library folder (`nested_extra = 0` for every folder). The filelist names `17` suppliers: `344 Audio (82)`, `Epic Stock Media (72)`, `InMotionAudio (45)`, `Cinematic Sound Design (36)`, `SoundBits (24)`, `Sonic Bat (16)`, `The Noisery (11)`, `Jake Fielding (9)`, `TheWorkRoom (9)`, `Alexander Kopeikin (8)`, `Sonik Sound Library (8)`, `Ivo Vicic (7)`, `Federico Soler (6)`, `CB_Sounddesign (4)`, `David Dumais Audio (4)`, `Just Sound Effects (4)`, `Victor Ermakov (2)`.

### 2.2 README terms

Path: `C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle\Readme.txt`

```text
24: (347 WAV files) 7.47GB+ of high-quality sound effects from many of the best sound recordists and designers in the
25: World. Use them personally or commercially without attribution. Everything that we send out is just a small sample
30: LICENSE: ROYALTY-FREE
37-39: 344 Audio, Alexander Kopeikin, CB_Sounddesign, Cinematic Sound Design, David Dumais Audio, Epic Stock Media,
       Federico Soler, InMotionAudio, Ivo Vicic, Jake Fielding, Just Sound Effects, Sonic Bat, Sonik Sound Library,
       SoundBits, The Noisery, TheWorkRoom, Victor Ermakov.
```

### 2.3 PDF licence terms

Path: `C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle\License - GDC Game Audio.pdf`

PDF metadata: `4` pages, `encrypted = false`, text layer extractable on all pages, `0` attachments.

| Section | Exact meaning | Project consequence |
| --- | --- | --- |
| p.1 `GRANT OF LICENSE` | Worldwide, non-exclusive, royalty-free licence to use all/any effects under the agreement. | Commercial game use permitted. |
| p.1 `RIGHTS GRANTED (a)` | Unlimited projects for their lifetime. | No per-project cap. |
| p.1 `RIGHTS GRANTED (b)` | Use and modify for personal/commercial projects **without attribution**. | Attribution not required, but provenance is still recorded for traceability. |
| p.1 `RIGHTS GRANTED (c)` | Public performance over any medium. | In-game playback permitted. |
| p.2 `RIGHTS GRANTED (d)` | Synchronisation with games, films, TV and interactive projects. | Explicit game synchronisation right. |
| p.2 `COPYRIGHT` | All ungranted rights remain with respective copyright holders. | No ownership claim over source recordings. |
| p.2 `RESTRICTIONS (a)` | May not modify with intent to claim authorship of the original recording. | Processing must be documented as technical adaptation, not authorship. |
| p.2 `RESTRICTIONS (b)` | May not sell sounds as they come; incorporation into the licensee project is allowed. | No raw-bundle redistribution or standalone sound pack. |
| p.3 `NO AI TRAINING OR USAGE` | No AI training, style development, reproduction or sublicensing for AI without written permission. | No ML use, no AI-imitation dataset, no sublicensing. |
| p.3 `LIABILITY / JURISDICTION` | English law, exclusive English courts, no business-loss liability. | Recorded as-is; no additional warranty inferred. |
| p.4 `WARRANTY` | Sonniss warrants authority to license/distribute and no third-party infringement. | Relied upon for the supplied bundle only. |

No contributor-specific EULA exists inside the bundle: the only non-WAV files are the three documents above. External supplier terms were not consulted because the brief forbids downloads/external sourcing.

### 2.4 XLSX filelist reconciliation

Path: `C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle\Game Audio GDC Bundle 2026 (Part 9) Filelist.xlsx`

```text
sheets ['GDC Bundle 2026 Filelist']
HEADER ('FILENAME', 'LIBRARY NAME', 'SUPPLIER', 'URL')
DATA ROWS 347          NONEMPTY ROWS 347          EMPTY CELLS 0
UNIQUE FILELIST NAMES 347                         DUPLICATES []
MISSING ON DISK 0      ON DISK NOT IN FILELIST 0
```

The XLSX is therefore the authoritative `FILENAME → LIBRARY NAME, SUPPLIER, URL` mapping used by `scripts/audio_catalogue.py`.

### 2.5 WAV format census

Measured with a direct RIFF chunk parser (needed because Python `wave` rejects `WAVE_FORMAT_IEEE_FLOAT`):

```text
FORMAT TAGS  {1: 308, 65534: 30, 3: 9}
SAMPLE RATES {96000: 280, 192000: 40, 48000: 27}
CHANNELS     {2: 303, 1: 39, 4: 2, 6: 2, 10: 1}
BIT DEPTHS   {24: 338, 32: 9}
EXTENSIBLE   30 (all 24-bit PCM subformat)
DURATION     12,877.51 s (3.5771 h)
```

- `tag = 1`: PCM (`308`).
- `tag = 65534`: `WAVE_FORMAT_EXTENSIBLE` (`30`), all valid 24-bit PCM subformat.
- `tag = 3`: IEEE float32 (`9`); valid RIFF/WAVE, but Python stdlib `wave` reports `unknown format: 3`. These are **not corrupt** and were excluded from the stdlib-only production processor.
- Metadata chunks (`bext`, `iXML`, `umid`, `DGDA`, `ID3`, `_PMX`, `cue`, `LIST`, etc.) were skipped by chunk length; `fmt ` and `data` were parsed directly.
- Integrity assertions passed for all `347`: declared RIFF size `+ 8 == file size`, `data` end `<= file size`, no trailing bytes after the final chunk.

### 2.6 Tooling reality

| Tool | Status | Consequence |
| --- | --- | --- |
| `py` / Python 3.14 | PASS | `wave`, `openpyxl`, `zipfile`, `xml.etree`, `hashlib` available |
| `ffmpeg`, `ffprobe`, `sox` | ABSENT | No compressed OGG/Opus/MP3 conversion; no full sample decode validation |
| Audacity / DAW | ABSENT | No human audition or waveform editing inside this environment |
| `numpy`, `scipy`, `soundfile`, `librosa`, `pydub`, `pandas`, `matplotlib` | ABSENT | No spectral analysis or advanced DSP; processing uses stdlib PCM only |

Production processing is therefore limited to deterministic 96 kHz/48 kHz 24-bit PCM → 48 kHz 16-bit PCM trimming + downsampling + short cosine edge fades. Any claim of seamless looping, subjective quality or vehicle-model accuracy remains `NOT TESTED` until listening validation.

---

## 3. Existing Architecture Findings (baseline `c9d1811`)

| ID | Finding | Exact baseline citation | Verdict |
| --- | --- | --- | --- |
| A1 | Audio is a single procedural Web Audio class with `Master / SFX / Engine` settings only. | `src/game/audio/harareAudio.ts:9-14`, `:22-23`, `:16-370` | GAP |
| A2 | No external audio files, no asset loader, and no attribution/provenance surface. | `src/game/audio/harareAudio.ts:1-7` | GAP |
| A3 | No gesture unlock; browser autoplay policy can leave the context suspended. | `src/game/audio/harareAudio.ts:16-370` (no listener/unlock path) | GAP |
| A4 | No `dispose()`; continuous oscillators/noise sources can outlive Driving Mode. | `src/game/audio/harareAudio.ts:16-370` | GAP |
| A5 | Main wiring exposes only mute/slider callbacks and 3 driving pulses. | `src/main.ts:611-614`, `src/game/driving/drivingSession.ts:113-118` | GAP |
| A6 | HUD exposes 3 sliders (`master`, `sfx`, `engine`) and no reset control. | `src/game/ui/hud.ts:3058-3068` | GAP |
| A7 | No zone/POI, rank queue, camera perspective, traffic proximity, weather, gear/brake, door, vendor or passenger-specific cues. | `src/game/audio/harareAudio.ts:16-370` | GAP |
| A8 | Simulation already exposes all needed read-only data. | `src/game/simulation/engine.ts:307-341` (`SimulationSnapshot`), `src/game/simulation/types.ts:41-62` (`rank.bays.waitingPassengers`) | PASS |
| A9 | Driving telemetry includes RPM, gear, braking, suspension bounce, road surface, district, oneway/wrong-way. | `src/game/driving/vehiclePhysics.ts:175-213` | PASS |
| A10 | Harare POIs and road-surface sampling are available without new simulation state. | `src/game/world/harareOpenWorldMap.ts:94-104`, `:1013-1019` | PASS |
| A11 | Civilian traffic agents expose id/position/heading/speed for pass-by panning. | `src/game/driving/openWorldTraffic.ts:35-49`, `:146-147` | PASS |
| A12 | Camera modes allow interior vs exterior muffling. | `src/game/rendering/three/driving/harareDrivingScene.ts:66`, `:170` | PASS |
| A13 | District IDs map cleanly to zone audio profiles. | `src/game/world/metropolitanHarare.ts:459`, `src/game/world/harareOpenWorldMap.ts:88-92` | PASS |

### Integration contract decisions

1. Keep all audio code in the browser presentation layer. No pure-TS simulation domain imports audio, and no simulation state is mutated by audio.
2. Use raw Web Audio with a six-bus mix (`master`, `engine`, `traffic`, `crowdEnvironment`, `effects`, `voice`) and optional `StereoPannerNode`; do not couple to `THREE.AudioListener`.
3. Extend `HarareAudioEngine` as the backend behind a new `AudioDirector` facade rather than replacing it. This preserves existing UI call sites and headless safety.
4. Translate `SimulationSnapshot`, `DrivingSession` physics/POI/traffic and camera mode into a data-only `AudioFrameState` inside `src/main.ts`.
5. Keep audio settings outside Save V12 as device-level localStorage settings with versioned migration from the RC5 keys.
6. Add data-only `checkpointReached` to `DrivingAudioPulseEvents`; no economy/passenger/ledger logic changes.
7. Use curated processed Sonniss assets only as optional enhancements; procedural layers remain the fallback when decode fails or assets are absent.
8. Do not integrate foreign-language walla or synthetic voices. Voice pools are disabled until authentic Zimbabwean human recordings are supplied.

---

## 4. Verdict

- **Source/licence:** `PASS` with hard restrictions recorded (no raw sale/redistribution, no AI training, no sublicensing, no ownership claim).
- **Catalogue method:** `PASS` — XLSX + RIFF header parser gives a reproducible `347`-row inventory.
- **Full decode/audition:** `NOT TESTED` — tooling unavailable; no subjective claim is made.
- **Architecture seam:** `PASS` for available authoritative data; `GAP` in RC5 audio implementation, closed by the KE-SOUND1 facade/adapter work recorded in later reports.
- **Human validation and deployment:** `PENDING` / `NO DEPLOY` respectively.
