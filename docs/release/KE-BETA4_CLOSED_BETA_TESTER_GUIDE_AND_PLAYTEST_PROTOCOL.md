# Kombi Empire — Closed Beta Tester Guide, Playtest Protocol & Triage Process (`v0.9.0-rc.1`)

> **Honest Status Notice:** This document defines the structured human playtest protocol, physical Android device verification checklist, and support/triage process prepared for the upcoming Closed Beta cohort. **No human playtest sessions have been executed yet** — all validation results reported in `KE-BETA4_RELEASE_CANDIDATE_REPORT.md` come strictly from deterministic automated simulation, security, and browser tests.

---

## 1. Closed Beta Tester Quick-Start Guide

### What You Are Testing
**Kombi Empire** combines a Harare public-transport business simulation (fleet management, route fares, staff fatigue, loans, VID compliance, HCOA rank politics, and a 12-chapter Zimbabwean story campaign) with a real 3D open-world **Driving Mode** built on 1:1 Greater Harare streets.

### Recommended Settings Before You Start
1. **Desktop (Chrome / Firefox):** Keep `Graphics Quality: Balanced` (or `High` on a dedicated GPU).
2. **Mobile / Older Laptop:** Open **Cashflow → Saves** and set **Graphics Quality: Low** if you notice stutter or battery drain.
3. **Optional Diagnostics:** Under **Cashflow → Saves**, you may opt in to **Closed Beta Diagnostics**. It is **OFF by default**, collects **zero personal information** (no email/passwords), and lets you export or attach an anonymized snapshot when reporting a bug.

### Essential Controls
- **Management Mode:** Drag to pan, scroll/pinch to zoom, click any kombi/rank/structure to inspect, `Space` pause, `1/2/3` speed, `R` rotate building preview, `Esc` cancel/close.
- **Driving Mode:** `W/A/S/D` or Arrow keys to drive (touch pedals & steer buttons on mobile), `C` cycle camera (Chase / Far Chase / Hood / RHD Cockpit), `E` interact at ranks/stops/fuel/workshops, `L` headlights, `R` recover to nearest Harare road, `Esc` return to Management Mode.

### How to Report a Bug
Click **Account → Feedback** (available even as a guest without creating an account) and fill in:
1. **Category** (`Bug Report`, `Economy & Balance`, `UI & Mobile`, `Zimbabwean Authenticity`, `Suggestion`)
2. **What happened & what you were doing** (mode, screen, chapter/day)
3. **Expected vs Actual**
4. **Reproducible?** (`Yes` / `No` / `Not sure`) & **Progress Lost?** (`Yes` / `No`)
5. Optionally check **Attach anonymized diagnostic snapshot** (or export JSON from `Cashflow → Saves`).

---

## 2. Structured Human Playtest Protocol (Zero-Coaching Observation)

### Session Tiers
| Session Type | Duration | Primary Objective |
| --- | --- | --- |
| **A. First-Session Experience** | `20–30 min` | Fresh device, zero prior coaching. Measure onboarding clarity, first journey, first fare earned, first management action, first Driving Mode entry, and whether the player understands cashflow & Chapter 1 without help. |
| **B. Extended Playtest** | `60–90 min` | Play through Chapters 1–4 (Act I). Evaluate route expansion, buying a 2nd–4th kombi, hiring a Depot Mechanic, loan decisions, VID compliance, and driving contracts. |
| **C. Long-Term Campaign Playtest** | `Multi-session (3–7 days)` | Return across browser restarts and/or second device (cloud sync). Test Acts II–IV (Chapters 5–12), character arcs, mid/late-game economy pacing, Earned Chapter 12 Ending, and Endless Sandbox retention. |

### Target Tester Cohort (`5` Profiles)
1. **First-Time Player:** No prior exposure to Kombi Empire; tests pure first-impression clarity.
2. **Experienced Tycoon / Sim Player:** Stress-tests economy margins, loans, route pricing, and fleet scaling exploits.
3. **Driving-Focused Player:** Spends 60%+ time behind the wheel across CBD, Mbare, Glen View, Borrowdale, and Chitungwiza; tests handling, traffic, GPS ribbon, contracts, and RHD cockpit readability.
4. **Management-Focused Player:** Minimal driving; relies on dispatch, staff scheduling, workshops, HCOA politics, and credit management.
5. **Mobile-First Player (Android):** Plays exclusively on a phone touchscreen (`360–412 px` portrait/landscape) on real mobile data/Wi-Fi; tests touch driving, drawer scrolling, battery/thermal behavior, and `Low` graphics preset.

### Consent-Based Observation Metrics (Recorded with Explicit Tester Consent)
- Time to first passenger boarded & first fare collected
- Time to first Driving Mode entry & first completed driving contract
- Drop-off / confusion points (unprompted pauses > 45s or repeated failed clicks)
- Frequency of switching between Management & Driving modes
- Voluntary Day-2 return rate & tester Net Promoter / "Would you play again tomorrow?" qualitative rating
- Authentic Zimbabwean resonance notes (slang, place names, pricing feel, rank atmosphere)

---

## 3. Manual Physical Android Device Verification Plan (Mandatory Before Public Beta)

Because no physical Android device (`adb`) was connected to the build workstation during `KE-BETA4`, execute this checklist on **at least 2 real Android devices** (1 mid-range e.g. Samsung Galaxy A34/A54 or Pixel 6a, 1 budget/lower-tier e.g. 4 GB RAM Snapdragon 680 / Helio G85 device) using Chrome for Android:

| # | Check | Pass Criteria |
| :-: | --- | --- |
| 1 | Cold load over 4G / Wi-Fi | Loads playable screen cleanly without WebGL context loss or blank canvas; record actual load time (s). |
| 2 | Fresh-device launch & tutorial | Campaign Launch modal fits viewport cleanly without clipped CTA; virtual keyboard does not trap inputs. |
| 3 | Management Mode touch & UI | Pinch-zoom, pan, bottom nav tabs, Cashflow/Story/Fleet drawers, and Account/Feedback modal have zero clipped buttons or overlapping pills. |
| 4 | Graphics Quality `Low` vs `Balanced` | Switching to `Low` in `Cashflow → Saves` measurably improves smoothness & lowers device heat without breaking visual readability. |
| 5 | Driving Mode touch controls | Left/Right steer, Accelerate, Brake/Reverse, Camera cycle, and Interact buttons respond accurately in landscape & portrait with zero stuck inputs. |
| 6 | District streaming & memory stability | Drive / jump across CBD → Mbare → Borrowdale → Chitungwiza over 15+ minutes without Chrome tab crash, WebGL context loss, or severe thermal throttling. |
| 7 | Background / Tab Switch & Reload | Minimize Chrome for 60s, return, refresh tab — local IndexedDB autosave restores exact day, cash, and story chapter cleanly. |

---

## 4. Closed Beta Bug Triage & Support Process

### Severity Classification & Response SLA

| Severity | Definition | Examples | Target Action |
| :-: | --- | --- | --- |
| **P0 · Critical** | Blocks play, corrupts/loses player saves, security/auth breach, or crashes browser/server. | Save wipe on reload, cloud save overwriting newer progress silently, auth bypass, campaign softlock, WebGL hard crash on launch. | **Release Blocker** — freeze beta invites, hotfix immediately, verify regression test. |
| **P1 · High** | Major broken feature, severe performance drop (< 20 FPS on balanced desktop or unusable mobile), or broken economy exploit/bankruptcy spiral. | Driving contract cannot complete, stuck UI modal on mobile, duplicate story rewards, runaway repair cost. | Fix in current RC patch (`rc.2`) before expanding tester cohort. |
| **P2 · Medium** | Noticeable UX annoyance, minor visual clipping, non-blocking dialogue typo, or secondary balance rough edge. | Minor text truncation on 360px screen, slightly misaligned street prop, small fare-balance tweak. | Schedule for next RC / beta polish pass. |
| **P3 · Low** | Polish suggestion, cosmetic preference, or future post-beta feature request. | Extra radio tracks, additional Harare suburbs, custom decal requests. | Log in post-beta backlog; do not expand RC scope. |

### Internal Bug Triage Record Template
```markdown
- **Issue ID:** KE-BUG-XXXX
- **Severity:** Critical / High / Medium / Low
- **Build Version:** 0.9.0-rc.1 (from dist/build-manifest.json)
- **Device & Browser:** e.g. Android 14 / Chrome 131 / 390x844 (Graphics: Low)
- **Account / Save Mode:** Guest Local / Signed-In Cloud (Schema V12)
- **Steps to Reproduce:** 1. ... 2. ... 3. ...
- **Expected vs Actual:** ...
- **Progress Lost:** Yes / No
- **Diagnostic JSON Attached:** Yes / No (Session ID: ke_sess_...)
- **Root Cause & Fix PR / Regression Test:** ...
```
