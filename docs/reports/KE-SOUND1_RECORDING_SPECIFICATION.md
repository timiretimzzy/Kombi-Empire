# KE-SOUND1 — Zimbabwean Voice Recording Specification & Scripts

- **Date:** 2026-11-28
- **Milestone:** `KE-SOUND1`
- **Status:** `PENDING` — no human voice recordings were supplied, recorded or integrated in this workspace
- **Runtime state:** `AudioDirector.voiceAssetsEnabled = false`; the six-bus `voice` channel exists and is controllable, but no voice cue is scheduled
- **Hard rule:** No AI-generated voices, no fake accents, no foreign-language walla presented as Harare dialogue, no stereotypes, no unlicensed audio

## 1. Objective

Prepare a production-safe specification for authentic Zimbabwean voice material that can later be recorded by real Harare speakers and integrated without changing simulation authority, Save V12 or the licensed-audio boundary. The scripts below are **drafting material only**; a Shona-speaking Zimbabwean writer/performer and the Product Owner must approve final wording before recording.

## 2. Why voice is still pending

The supplied Sonniss bundle contains non-dialogue effects and ambience. Some shortlisted folders contain foreign-language walla (`Nigerian Walla`, `South African Walla`), which are explicitly excluded from production. No local recording session, consent form, microphone, DAW, voice actor or Shona-language reviewer was available locally. Therefore:

| Voice cue family | Intended IDs | Current status |
| --- | --- | --- |
| Conductor / rank calls | `voice/conductor/mbare_departure`, `voice/conductor/cbd_board`, `voice/conductor/highfield_route`, `voice/conductor/chitungwiza_route` | `PENDING` — script drafted, no recording |
| Vendor / market calls | `voice/vendor/market_call`, `voice/vendor/drinks_call` | `PENDING` — script drafted, no recording |
| Passenger exchanges | `voice/passenger/fare_question`, `voice/passenger/destination_question` | `PENDING` — script drafted, no recording |
| Background rank walla | none approved | `EXCLUDED` until recorded locally with consent |

`HarareAudioEngine.playVoiceAsset()` exists only as a safe playback path for approved human files. It has no procedural or synthetic fallback. `AudioDirector.updateVoices()` is disabled behind `voiceAssetsEnabled = false`, and the voice bus is silent in the current build.

## 3. Cultural and performance rules

1. Use adult speakers who naturally code-switch between Shona and English in Harare; do not ask actors to perform an accent.
2. Keep lines short, matter-of-fact and specific to real Harare routes, places and fares. No tourist exposition, no catchphrases, no caricature and no internal development jargon.
3. Conductors and vendors may use normal local call patterns, but no line may invent a stereotype or mock a language variety.
4. Record separate takes at a natural conversational level; no shouting competitions and no layered foreign walla.
5. Use real names of places already in the game (`Mbare`, `CBD`, `Highfield`, `Southerton`, `Chitungwiza`, `Avondale`) and keep code-switching natural rather than literal word-for-word translation.
6. Final text, pronunciation and acceptable humour must be approved by a Zimbabwean speaker before integration.

## 4. Technical recording requirements

| Item | Requirement |
| --- | --- |
| Format | WAV, `48 kHz`, `24-bit` preferred (`16-bit` acceptable), mono or stereo |
| File naming | One approved line per file, matching the cue IDs below (e.g. `voice/conductor/mbare_departure.wav`) |
| Level | Clean peak around `-6 to -3 dBFS`; no clipping, no limiting artefact |
| Room | Quiet treated room or outdoor location with low wind; record `10 s` of room tone per session |
| Takes | 3–5 natural takes per line; choose the most ordinary delivery, not the most theatrical |
| Editing | Remove only obvious mouth clicks and silence; preserve natural prosody; no pitch/time voice transformation |
| Consent | Signed recording release covering game synchronisation, editing/trimming, in-game looping where applicable, storage and provenance recording |
| Prohibited use | No AI training, voice cloning, style imitation or sublicensing of the recordings |
| Provenance | Record speaker, writer, recorder, date, location, consent ID, source SHA-256 and final output SHA-256 in `docs/06_ASSET_REGISTER.md` and a voice manifest |

## 5. Draft scripts (Shona / English code-switching)

> **Draft status:** These lines are prepared for review by a local speaker. English glosses are for the reviewer, not player-facing text. Do not record until approved.

### 5.1 Conductor / rank calls

| Cue ID | Draft line | English gloss | Notes |
| --- | --- | --- | --- |
| `voice/conductor/mbare_departure` | “Kwira, kwira — tinoenda kuCBD. Nzvimbo iripo kumashure.” | “Board, board — we’re going to the CBD. There’s space at the back.” | Calm rank departure call. Avoid a shouted chant. |
| `voice/conductor/cbd_board` | “CBD, CBD. Fare imarii? Change iripo, ndapota.” | “CBD, CBD. How much is the fare? I have change, please.” | Natural fare exchange at a busy stop. |
| `voice/conductor/highfield_route` | “Tinoenda kuHighfield, kuburikidza neSoutherton. Musanetseka, tichasvika.” | “We’re going to Highfield via Southerton. Don’t worry, we’ll get there.” | Reassuring route call; no broken English. |
| `voice/conductor/chitungwiza_route` | “Chitungwiza side! Kwira usati wafamba. Tariro, magariro akanaka.” | “Chitungwiza side! Board before we leave. Hope you’re well.” | Warm, ordinary send-off. Local reviewer must confirm phrasing. |

### 5.2 Vendor / market calls

| Cue ID | Draft line | English gloss | Notes |
| --- | --- | --- | --- |
| `voice/vendor/market_call` | “Mangwanani! Zvibereko zviripo — tomato, onion, banana.” | “Good morning! Fruit is available — tomato, onion, banana.” | Low-density Mbare market accent, not a stereo wall. |
| `voice/vendor/drinks_call` | “Tea, coffee, cold drinks — zviripo!” | “Tea, coffee, cold drinks — available!” | Short call for rank/kiosk proximity. |

### 5.3 Passenger exchanges

| Cue ID | Draft line | English gloss | Notes |
| --- | --- | --- | --- |
| `voice/passenger/fare_question` | “Fare imarii kuAvondale? Ndine madhora maviri chete.” | “How much is the fare to Avondale? I only have two dollars.” | Ordinary transaction; no comedic poverty framing. |
| `voice/passenger/destination_question` | “Mabvira here? Unoenda kuMbare Musika here?” | “How are you? Are you going to Mbare Musika?” | Natural short exchange; reviewer may substitute a more common local greeting. |

## 6. Integration gate (only after real recordings)

1. Obtain signed consent and reviewer approval for every line; record provenance and hashes.
2. Place approved files under `public/audio/voice/` and add them to `AUDIO_ASSET_MANIFEST` with `category: 'voice'`.
3. Replace the placeholder `CONDUCTOR_VOICE_IDS`, `VENDOR_VOICE_IDS` and `PASSENGER_VOICE_IDS` IDs with the approved IDs and set `voiceAssetsEnabled = true`.
4. Re-run the audio unit tests, browser demos and human listening pass; verify voice volume/mute controls and that no voice plays in quiet zones or without sufficient crowd level.
5. Update `docs/06_ASSET_REGISTER.md`, `CHANGELOG.md` and this report from `PENDING` to the actual verified state.

Until all five steps are complete with evidence, any claim of “authentic Harare voices” in KE-SOUND1 is false.
