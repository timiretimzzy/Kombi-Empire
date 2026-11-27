# Kombi Empire — `KE-BETA6` Desktop Closed-Beta Operations & Session Playbook (`v0.9.0-rc.2`)

> **STATUS:** **READY FOR PRODUCT OWNER AUTHORIZATION — ZERO TESTERS CONTACTED · ZERO INVITATIONS ISSUED.**  
> **SCOPE:** Desktop Closed Beta ONLY (`4–6` human testers).  
> **EXCLUSIONS:** Mobile-first / Android testers remain **HELD** on the separate blocked Android track ([KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md)). Public production (`https://timire.co.zw/kombi-empire`) remains **STRICTLY ON HOLD**.

---

## 1. Pre-Invite Activation Checklist (Must All Pass Before First Invite)

1. [ ] Product Owner authorizes isolated Linux staging host & credentials (separate from production).
2. [ ] Frozen `v0.9.0-rc.2` (`eb36dca`) deployed to `/opt/kombi-empire-staging/current` with verified `clientBuildSha256` (`d94dcd74fafb9c0401bc7fadbc0d1fc2325b8a7388bffd01da447a0d7b82b092`) and `backendBuildSha256` (`1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34`).
3. [ ] Staging `.env` verified: `NODE_ENV=production`, `DATABASE_URL=.../kombi_empire_staging`, `TRUST_PROXY=true`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=Lax`, `EXPOSE_DEV_TOKENS=false`, HTTPS TLS valid, reverse-proxy `X-Forwarded-For` overwrite active, `X-Robots-Tag: noindex, nofollow`.
4. [ ] Automated 14-step native PostgreSQL backup & restore drill (`scripts/staging/run_native_pg_backup_restore_drill.sh`) executed and PASSED with recorded `pg_dump` / `pg_restore` timings and exit code `0`.
5. [ ] Product Owner signs off on the 4–6 desktop tester cohort list below.

---

## 2. Target Desktop Cohort (`4–6` Testers — PO Approval Sheet)

| Slot | Profile | Browser / GPU Mix Goal | Approval Status | Tester Pseudonym (Assigned After PO Approval) |
| --- | --- | --- | --- | --- |
| **T1** | First-Time Player (unfamiliar with Kombi Empire) | Desktop Chrome / Edge | Pending PO Approval | — |
| **T2** | Experienced Management / Tycoon Sim Player | Desktop Chrome or Firefox | Pending PO Approval | — |
| **T3** | Driving-Focused Player (ETS2 / racing / open-world) | Desktop Chrome (`Balanced` / `High`) | Pending PO Approval | — |
| **T4** | Management-Focused Strategy Player | Integrated-GPU Laptop (Chrome or Firefox `Low`/`Balanced`) | Pending PO Approval | — |
| **T5** | General Desktop Player *(optional)* | Desktop Firefox (`Balanced` & `Low` comparison) | Pending PO Approval | — |
| **T6** | General Desktop Player *(optional)* | Older Laptop / Integrated GPU | Pending PO Approval | — |

---

## 3. Staging Account Provisioning & Onboarding Instructions

### 3.1 Operator Provisioning Steps (Only After PO Approval)
1. Provision Closed-Beta Nginx access gate (`htpasswd -B /etc/nginx/htpasswd-kombi-staging <tester-id>`) or add tester IPs to staging allowlist.
2. Provide each approved tester:
   - The private staging HTTPS URL (`https://beta-staging.<domain>/`)
   - Staging gate credentials (if Basic Auth enabled)
   - Consent Notice (Section 4) and Onboarding Note (Section 3.2)
3. Each tester creates their own staging game account via `Account → Register` using a test email address (never ask testers to reuse a personal/banking password).

### 3.2 Tester Onboarding Message (Send Verbatim After Approval)
- **What you are testing:** Kombi Empire Closed Beta Staging (`v0.9.0-rc.2`, Desktop). Staging data may be reset before public launch.
- **Recommended Browser & Graphics Preset:** Desktop Chrome/Edge works smoothly on **Balanced**; if you are on Desktop Firefox or an older integrated-GPU laptop and notice stutter while driving in central Harare, open `Cashflow → Saves → Graphics Quality` and switch to **Low**.
- **Privacy Default:** Diagnostics/telemetry are **OFF by default**. You do **not** need to enable diagnostics to participate.
- **Play Naturally:** There is no "correct" playstyle — manage from the city view, jump behind the wheel in Driving Mode, or mix both. Please do not worry about "failing"; tell us honestly whenever something feels confusing, slow, repetitive, or broken.

---

## 4. Informed Consent Notice

- Participation is voluntary and may be ended at any time.
- In-game diagnostic logging is **OFF by default** and never required.
- If a tester voluntarily opts in to diagnostics or attaches an anonymized snapshot to an in-game bug report, only pseudonymous session IDs (`ke_sess_*`), graphics preset, day/chapter/mode, FPS/draw-call counters, and coarse error text are included — zero personal files, passwords, or email addresses.
- Testers may delete their staging account and cloud saves at any time via `Account → Security → Delete Account`.

---

## 5. Uncoached Session Observation Templates

> **Observer Discipline:** Never coach a tester unless they are completely blocked for `> 3 minutes` or encounter a crash/softlock. Explicitly tag every observation as **`USABILITY`** (confusing UI/affordance), **`INTENTIONAL_DIFFICULTY`** (deliberate economy/driving challenge), **`BUG`** (reproducible defect), or **`OPINION`** (subjective preference).

### 5.1 Session A — First Session Observation Sheet (`20–30 min`, Uncoached)

| Metadata | Value |
| --- | --- |
| Tester ID / Profile / Date | `T__` / `Profile` / `YYYY-MM-DD` |
| OS / CPU / GPU / RAM | |
| Browser & Version / Initial Graphics Preset | |
| RC Build Verified (`/build-manifest.json`) | `0.9.0-rc.2` (`eb36dca`) |

| Milestone Checkpoint | Outcome (`Pass / Hesitation / Failed / Skipped`) | Time to Complete | Classification (`Usability / Difficulty / Bug / N/A`) | Observer Notes |
| --- | --- | --- | --- | --- |
| 1. Start a fresh campaign (origin, company name, slot) | | | | |
| 2. Understand opening Harare story & characters | | | | |
| 3. Operate first battered kombi (`First Light`) | | | | |
| 4. Earn first fare income & notice cashflow delta | | | | |
| 5. Understand operating expenses (fuel, crew, repair) | | | | |
| 6. Find core management drawers (Fleet, Routes, Cashflow, Story) | | | | |
| 7. Discover & enter Driving Mode without prompting | | | | |
| 8. Complete an initial driving/story objective | | | | |
| 9. Save progress cleanly (local & optional cloud) | | | | |

### 5.2 Session B — Extended Session Observation Sheet (`60–90 min`, Uncoached)

Track exact timestamps of mode switches, repetitive waiting, and voluntary engagement:
- **Voluntary Mode Switching:** Did the tester switch between Management Mode and Driving Mode unprompted? (`Yes / No`, count: `___`, trigger: `___`)
- **Ratings (1 = Poor, 5 = Excellent) + Evidence:**
  - Driving enjoyment (`1–5`):
  - Management enjoyment (`1–5`):
  - Mission / contract variety (`1–5`):
  - Story engagement & cast relationships (`1–5`):
  - Economy clarity & difficulty curve (`1–5`):
  - Progression feel & reasons to continue (`1–5`):
  - UI clarity & layout quality (`1–5`):
  - Sustained performance over 60–90 min (`1–5`):
- **Repetitive Activities / Unexplained Waiting Observed:** `___`
- **Sustained Memory / Thermal / Stutter Observations (30+ min continuous play):** `___`

### 5.3 Session C — Day-Two & Save-Continuity Verification Sheet (Consenting Returning Testers)

| Verification Step | Result (`PASS / FAIL`) | Exact Evidence / Numbers |
| --- | --- | --- |
| 1. Returning login with existing staging account | | |
| 2. Restore previous campaign from cloud save | | |
| 3. Exact cash, loans, lifetime revenue & expenses preserved | | `Cash: $___ | Rev: #___` |
| 4. Narrative choices, flags & chapter progress preserved | | `Chapter ___/12` |
| 5. Character relationship standings & ally perks preserved | | |
| 6. Driving mastery levels & discovered districts preserved | | `Districts: ___/16` |
| 7. Interrupted network save test (offline toggle → save locally → reconnect → cloud sync) | | |
| 8. Concurrent two-device / two-tab conflict test (`409 Conflict` prompt shown; newer campaign NEVER silently lost!) | | |

---

## 6. Driving Performance Feedback Capture Card

Complete for every performance complaint (never dismiss a complaint solely because average FPS looks acceptable):

| Field | Captured Detail |
| --- | --- |
| Tester ID / Date | |
| Browser & Exact Version | (e.g. Firefox 133, Chrome 131) |
| CPU / GPU / RAM | (explicitly flag integrated GPUs!) |
| Graphics Quality Preset | `Low` / `Balanced` / `High` |
| Location & Scenario | (e.g. Dense CBD Nelson Mandela Ave, Mbare, Borrowdale, Night + Rain, District Streaming transition, 45+ min session) |
| Symptom | (e.g. periodic hitch every ~20s, low sustained FPS, chunk-load freeze, memory growth, visual difference across presets) |
| Reproducible Locally? | `Yes / No / Needs Hardware Match` |

---

## 7. Bug-Report Instructions & P0–P3 Triage Ledger

### Tester Bug-Report Instructions
Use `Account → Feedback` in-game (or tell the observer) with:
1. What you were trying to do
2. What you expected vs what actually happened
3. Whether you can reproduce it (`Always / Sometimes / Once`)
4. Whether any progress was lost
5. *(Optional)* Tick *"Attach anonymized diagnostic snapshot"* ONLY if you consent

### Severity Classification & Live-Staging Freeze Policy
- **P0 (Blocker):** Security flaw, data/save loss, silent overwrite, or complete game-breaking crash/blank screen.
- **P1 (Critical):** Core functionality unusable or serious progression/story/economy blocker.
- **P2 (Major):** Significant gameplay, performance, or usability friction.
- **P3 (Minor):** Cosmetic polish or minor annoyance.
- **Strict Freeze Rule:** NEVER hot-patch `v0.9.0-rc.2` live on staging without a clean commit, full regression run, and version bump to **`v0.9.0-rc.3`** (preserving Save V12 compatibility).

### Triage Ledger Template

| ID | Reporter | Type (`Bug / Usability / Difficulty / Opinion`) | Severity (`P0–P3`) | Affected System | Repro Steps & Root Cause | Proposed Fix / Target RC | Verification & Regression | Disposition |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| *(No human sessions executed yet)* | — | — | — | — | — | — | — | — |
