# Kombi Empire — Physical Android Device Qualification Checklist (`KE-BETA6` Separate Track)

> **GATE STATUS:** **`BLOCKED`** — Zero physical Android devices have been attached or tested (`adb=MISSING`).  
> **POLICY:** Desktop `mobile-viewport-chrome` (`412×839`) emulation is **NOT** accepted as physical Android qualification. Mobile-first tester invitations remain strictly **HELD** until both a **mid-range** and a **budget** physical Android phone pass this manual checklist on real hardware. Do **not** block desktop-only closed-beta testing on this track.

---

## 1. Required Physical Test Devices

| Tier | Target Hardware Profile | Actual Device Tested | Android OS & Chrome Version | Status |
| --- | --- | --- | --- | --- |
| **Device A (Mid-Range)** | 6–8 GB RAM, Snapdragon 6/7-series or MediaTek Dimensity/Helio G9x | *Not yet available* | *Pending hardware* | **BLOCKED** |
| **Device B (Budget)** | 3–4 GB RAM, entry-level Mali / Adreno integrated GPU | *Not yet available* | *Pending hardware* | **BLOCKED** |

---

## 2. Manual Qualification Protocol (Execute Only on Real Hardware)

Record exact measured results per device — never extrapolate from desktop viewport emulation:

### 2.1 Cold Load, Onboarding & Layout Ergonomics
- [ ] Staging HTTPS URL loads cleanly over real Wi-Fi and 4G/LTE (`< 12s` to interactive First-Launch modal).
- [ ] Zero clipped buttons, overlapping KPI chips, or off-screen modals in both portrait and landscape orientations.
- [ ] All primary touch controls and drawer tabs meet comfortable tap ergonomics (`>= 44px` hit areas, zero accidental double-taps).
- [ ] Fresh campaign creation (company name via Android soft keyboard without viewport lock/zoom bugs, origin selection, slot 1) succeeds cleanly.

### 2.2 Management Mode Responsiveness
- [ ] Pinch-to-zoom, single-finger pan, and kombi/structure tap selection work accurately on real touchscreen.
- [ ] Opening `Fleet`, `Routes`, `Cashflow`, `Story`, and `Empire` drawers scrolls smoothly with zero jank or WebGL context loss.

### 2.3 Driving Mode — 10-Minute Continuous Dense CBD Run (`Low` Preset Default)
- [ ] Default Graphics Quality preset auto-selects `Low` (or player switches cleanly to `Low`).
- [ ] Multi-touch steering + throttle/brake + handbrake + horn respond with low latency and zero stuck pedals when lifting fingers.
- [ ] Sustained visual smoothness over `10` continuous minutes driving through Dense CBD & Mbare (record subjective FPS feel + Chrome DevTools USB remote-inspected FPS/1% low if `adb` is connected).
- [ ] Device thermal throttling & battery behavior noted at `5 min` and `10 min` marks (flag severe overheating or FPS collapse).
- [ ] Night + Rain driving remains legible and responsive on phone screen.

### 2.4 Memory Stability, Backgrounding & Save Continuity
- [ ] Execute `5` consecutive `Driving ↔ Management` switches across `cbd`, `mbare`, and `borrowdale` without WebGL `contextlost` or Chrome tab reload/OOM kill.
- [ ] Background Chrome (switch to another Android app for `60 seconds`), return to tab, and verify game resumes or reloads cleanly without losing saved progress.
- [ ] Reload page and verify exact cash, fleet, story state, and Save V12 continuity.

---

## 3. Actual Device Test Results Log

| Date | Device Model & RAM | Browser | Preset | Cold Load | 10-Min CBD Driving Feel / FPS | Thermal & Memory Outcome | Touch Ergonomics | Pass / Fail | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| *(None — hardware unavailable)* | — | — | — | — | — | — | — | **BLOCKED** | Awaiting physical mid-range & budget Android phones |
