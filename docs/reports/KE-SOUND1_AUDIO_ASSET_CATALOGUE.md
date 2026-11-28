# KE-SOUND1 — Audio Asset Catalogue & Processing Provenance

- **Date:** 2026-11-28
- **Milestone:** `KE-SOUND1` — Professional Audio Production, Vehicle Sound and Harare World Ambience
- **Branch / workspace:** isolated `ke-sound1` worktree; public RC5 beta untouched
- **Only approved source:** `C:\Users\TIMIRE\Downloads\Sonniss.com-GDC2026-GameAudioBundle`
- **Status:** `Implemented` catalogue + `Implemented` curated production subset; `Audition: PENDING — technical candidates only`

## 1. Purpose

This catalogue is the searchable, reproducible record of the supplied Sonniss bundle and of the small curated subset processed into `public/audio/`. It exists to make every shipped audio byte traceable to an exact source WAV, licence term and transformation. It deliberately does **not** claim that a file sounds good or is culturally correct: no human listening pass was possible in this workspace.

Authoritative machine-readable records:

- `docs/reports/KE-SOUND1_AUDIO_INVENTORY.csv` — all **347** source WAVs.
- `docs/reports/KE-SOUND1_PROCESSED_ASSET_PROVENANCE.csv` — the **13** curated production files with source/output SHA-256, trim, format and audition status.

## 2. Source & licence boundary

| Item | Verified fact | Evidence |
| --- | --- | --- |
| Bundle files | `350` total: `347` WAV + `1` XLSX + `1` PDF + `1` TXT | `KE-SOUND1_AUDIO_SOURCE_AND_ARCHITECTURE_AUDIT.md §2.1` |
| Source WAV bytes | `8,024,641,900` bytes (`7.474 GiB`) | Direct filesystem census |
| Filelist | Sheet `GDC Bundle 2026 Filelist`; headers `FILENAME,LIBRARY NAME,SUPPLIER,URL`; `347` data rows; `0` missing / unexpected files | Audit `§2.4` |
| Licence | Royalty-free personal/commercial use and modification without attribution; game synchronisation expressly granted | PDF p.1–2; `Readme.txt:25` |
| Hard restrictions | No standalone raw sound sale/redistribution, no AI training/style development, no sublicensing, no authorship claim over original recordings | PDF p.2–3 |
| Repository exposure | Only 13 processed WAVs are inside Git; the source bundle stays outside the repository and is never copied wholesale | This report + `public/audio/` |

Attribution is not legally required, but contributor, library, URL and hashes are recorded anyway for traceability and rollback.

## 3. Catalogue census

`scripts/audio_catalogue.py` reads the XLSX and walks the exact supplied directory. It parses RIFF/WAVE headers directly rather than relying only on Python `wave`, because `9` valid float32 files are rejected by the stdlib module (`unknown format: 3`).

| Metric | Result |
| --- | --- |
| Inventory rows | `347` |
| Suppliers in XLSX | `17` |
| Top-level source folders | `122` |
| Structurally valid WAVs | `347 / 347` |
| Corrupt / size-mismatched WAVs | `0` |
| Quality status: unreviewed | `302` |
| Quality status: shortlisted, technical review only | `45` |
| Shortlisted contributor spread | `344 Audio 3`, `Cinematic Sound Design 3`, `Epic Stock Media 11`, `InMotionAudio 4`, `Jake Fielding 3`, `Sonic Bat 2`, `Sonik Sound Library 2`, `SoundBits 8`, `The Noisery 4`, `TheWorkRoom 5` |
| Full bundle format tags | `308` PCM, `30` WAVE_FORMAT_EXTENSIBLE (24-bit PCM subformat), `9` IEEE float32 |
| Full bundle sample rates | `96 kHz × 280`, `192 kHz × 40`, `48 kHz × 27` |
| Full bundle bit depths | `24-bit × 338`, `32-bit float × 9` |
| Full bundle channel counts | `2ch × 303`, `1ch × 39`, `4ch × 2`, `6ch × 2`, `10ch × 1` |

The CSV columns are: `Asset ID`, `Source contributor`, `Source library`, `Source directory`, `Original filename`, `Category`, `Duration seconds`, `Sample rate Hz`, `Bit depth`, `Channels`, `Loop suitability`, `Intended use`, `Quality status`, `License reference`, `Production filename`, `Shortlist reason`, `Source URL`.

### 3.1 Explicit exclusions

- The `45` shortlisted rows are **technical candidates** only. None was approved by filename, library reputation or metadata alone.
- `5` shortlisted walla rows (`Nigerian Walla × 3`, `South African Walla × 2`) are **excluded from production**. Foreign-language stock walla must not be presented as Harare dialogue.
- `9` float32 WAVs are valid source files but are not processed by the stdlib-only pipeline.
- Multichannel files (`4ch`, `6ch`, `10ch`) are not used in the current 2-channel browser mix.
- Remaining unreviewed rows are deliberately left untouched; no blanket “whole bundle imported” action occurred.

## 4. Curated production subset

`13` assets were processed from the shortlist. All are `48 kHz / 16-bit`, stereo except the mono car-door Foley, with `0.25 s` cosine edge fades. `6` are loop beds and `7` are one-shot cues. Total production WAV bytes: **18,912,572**.

| Production ID | File | Source ID / contributor | Source duration → output | Loop | Intended use |
| --- | --- | --- | --- | --- | --- |
| `bed/cabin_city_drive` | `public/audio/beds/cabin_city_drive_loop.wav` | `SON-0218` / InMotionAudio | `51.462 s` → `12.000 s` | yes | Generic in-cabin city driving bed; **not** an H100/H200/Quantum engine recording |
| `bed/urban_courtyard` | `public/audio/beds/urban_courtyard_loop.wav` | `SON-0189` / Epic Stock Media | `172.459 s` → `14.000 s` | yes | Distant traffic/activity bed for rank, CBD and residential zones; non-dialogue |
| `bed/industrial_street` | `public/audio/beds/industrial_street_loop.wav` | `SON-0188` / Epic Stock Media | `109.835 s` → `12.000 s` | yes | Southerton industrial machinery/traffic bed |
| `bed/rain_exterior` | `public/audio/beds/rain_exterior_loop.wav` | `SON-0326` / The Noisery | `157.497 s` → `16.000 s` | yes | Exterior seasonal rain with distant city traffic |
| `bed/rain_interior` | `public/audio/beds/rain_interior_loop.wav` | `SON-0272` / Jake Fielding | `30.720 s` → `12.000 s` | yes | Interior rain-on-window bed for cockpit perspective |
| `bed/wind_rattle` | `public/audio/beds/wind_rattle_loop.wav` | `SON-0328` / The Noisery | `53.931 s` → `10.000 s` | yes | Wind/metal rattle for storm and industrial zones |
| `cue/traffic_passby` | `public/audio/cues/traffic_passby.wav` | `SON-0314` / SoundBits | `18.282 s` → `7.000 s` | no | Civilian multi-car pass-by one-shot |
| `cue/truck_passby` | `public/audio/cues/truck_passby.wav` | `SON-0317` / SoundBits | `5.210 s` → `4.000 s` | no | Heavy goods vehicle pass-by one-shot |
| `cue/car_door` | `public/audio/cues/car_door.wav` | `SON-0303` / SoundBits | `2.951 s` → `2.800 s` | no | Kombi door Foley for boarding/alighting |
| `cue/pedal_brake` | `public/audio/cues/pedal_brake.wav` | `SON-0304` / SoundBits | `2.243 s` → `2.100 s` | no | Generic pedal/brake mechanical Foley; not vehicle-specific |
| `cue/thunder` | `public/audio/cues/thunder.wav` | `SON-0273` / Jake Fielding | `18.624 s` → `6.000 s` | no | Interior thunder rumble one-shot |
| `cue/dial_click` | `public/audio/cues/dial_click.wav` | `SON-0044` / 344 Audio | `1.710 s` → `1.500 s` | no | Cabin dial/climate interaction accent |
| `cue/switch_click` | `public/audio/cues/switch_click.wav` | `SON-0046` / 344 Audio | `0.526 s` → `0.500 s` | no | Lighting/headlight switch Foley |

Full source and output SHA-256 digests, trim offsets, URLs and licence references are in `KE-SOUND1_PROCESSED_ASSET_PROVENANCE.csv`. No value in that CSV is inferred from a filename: each row is written from the parsed XLSX record and measured file bytes.

### 4.1 Runtime use

`src/game/audio/audioAssets.ts` is the allow-list. It contains exactly these 13 IDs and relative URLs. `AudioDirector` prefers decoded curated beds/cues where appropriate; `HarareAudioEngine` falls back to procedural synthesis on fetch/decode failure or when an asset is absent. Vehicle identities remain distinct **procedural** profiles in `audioProfiles.ts`; the cabin bed is explicitly not claimed to be an H100/H200/Quantum recording.

## 5. Processing pipeline

Script: `scripts/process_audio_assets.py` (Python 3.14 stdlib only).

1. Read `KE-SOUND1_AUDIO_INVENTORY.csv` and resolve each selected `SON-*` row to its exact source path.
2. Open with `wave`, verify `1–2` channels and 16/24-bit PCM, seek to the recorded trim start and read the recorded trim duration.
3. Convert 24-bit samples to signed 16-bit by arithmetic right shift `>> 8`; decimate `96 kHz → 48 kHz` by an integer factor of `2`.
4. Apply a `0.25 s` raised-cosine fade at both edges. Loop candidates are **not** claimed seamless.
5. Write deterministic 48 kHz/16-bit WAV files under `public/audio/{beds,cues}/`.
6. Reopen each output, verify rate/width/channels/duration, and write source/output hashes and intent to the provenance CSV.

No compressed conversion was attempted: `ffmpeg`, `ffprobe`, `sox`, Audacity/DAW and audio-analysis Python packages are unavailable in this environment. No source file was modified.

## 6. Command evidence (abridged)

```text
$ py scripts/audio_catalogue.py
WROTE ...\docs\reports\KE-SOUND1_AUDIO_INVENTORY.csv
ROWS 347
BLOCKED 0
STATUSES {'Unreviewed': 302, 'Shortlisted (technical review only; human audition pending)': 45}
MISSING_SOURCE 0

$ py scripts/process_audio_assets.py
bed/cabin_city_drive: ... -> public/audio/beds/cabin_city_drive_loop.wav (12.00s, 2304044 bytes)
...
PROCESSED 13 assets
PROVENANCE ...\docs\reports\KE-SOUND1_PROCESSED_ASSET_PROVENANCE.csv

$ py -c "<provenance CSV summary>"
ROWS 13
TOTAL_BYTES 18912572
AUDITION {'PENDING — technical candidate only; no human audition performed'}
```

## 7. Limits & honest status

| Check | Status |
| --- | --- |
| Source/licence/provenance reconciliation | `PASS` |
| Structural WAV validation of all source files | `PASS` |
| Searchable 347-row catalogue | `PASS` |
| 13 curated outputs at target format with hashes | `PASS` |
| Full sample decode / spectral analysis | `NOT TESTED` — tools unavailable |
| Human audition, loop seam quality, cultural fit | `PENDING` |
| Vehicle-recording accuracy for H100/H200/Quantum | `NOT CLAIMED` — procedural identities only |
| Raw bundle redistribution | `PROHIBITED` — never performed |
