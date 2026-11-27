# Kombi Empire — `KE-BETA6` Desktop Closed-Beta Activation & First Human Validation Report

**Milestone:** `KE-BETA6: Desktop Closed Beta Activation & First Human Validation`  
**Frozen Release Candidate Under Qualification:** `v0.9.0-rc.2` (`eb36dca74f64f814439a291a6662e808e8652ce6`)  
**Date:** 2026-11-27  
**Formal Stage Gate Status:** **`BLOCKED`** *(External Dependencies Required: Isolated Linux Staging Access & 4–6 Real Desktop Human Testers; Physical Android Hardware Remains a Separate Blocked Track)*  
**Public Production (`https://timire.co.zw/kombi-empire`):** **COMPLETELY UNTOUCHED — STRICTLY ON HOLD**

> **HONESTY & NON-FABRICATION DECLARATION:**  
> Zero remote staging deployments were executed, zero native Linux `pg_dump`/`pg_restore` staging runs were fabricated, zero external human testers were contacted or invited, zero human playtest sessions were completed, and zero physical Android hardware tests were performed. Every operational gap below is reported at its exact blocker.

---

## 1. Baseline and Final Commit

- **Frozen RC2 Baseline Commit:** `eb36dca74f64f814439a291a6662e808e8652ce6` (`eb36dca`, `v0.9.0-rc.2`)
- **Application Code Drift Check (`src/`, `server/`, `public/`, `package.json`, `package-lock.json`, `index.html`, `play/`):** **`0` lines changed** — `v0.9.0-rc.2` remains 100% frozen.
- **Operational Prep Commit:** Recorded on local `main` (adds only staging templates under `ops/staging/`, automated native PostgreSQL drill scripts under `scripts/staging/`, desktop/Android playtest playbooks under `docs/release/`, `CHANGELOG.md` operational note, and this report). Zero new npm dependencies; zero changes to client or backend compiled artifacts.

---

## 2. Release Candidate Version and Hashes (Bit-for-Bit Verified)

Re-executed `npm run build` cleanly on frozen commit `eb36dca` (`git.dirty: false`, Node `v24.19.0`, exit code `0`, `11.32s`), confirming **100% bit-for-bit reproducible SHA-256 hashes** matching `KE-BETA5`:

| Field | Verified Value (`dist/build-manifest.json`) |
| --- | --- |
| **Version** | `0.9.0-rc.2` (`closed-beta-rc`) |
| **Git Commit / Dirty** | `eb36dca` / `false` |
| **Save Schema Version** | `12` (`SAVE_SCHEMA_VERSION = 12`) |
| **Client Build SHA-256 (`dist/`)** | `d94dcd74fafb9c0401bc7fadbc0d1fc2325b8a7388bffd01da447a0d7b82b092` |
| **Backend Build SHA-256 (`dist-server/`)** | `1f9970ab1dfe6e6fcd3eee69af4048282a81d99b6fab8a4012aaa7b6f0a64c34` |
| **Artifacts** | `444` client files (`37,750,558` bytes), `20` server files (`174,173` bytes), `62` GLB models (`8,731,076` bytes), `323` OSM road files (`16,325,075` bytes) |

---

## 3. Staging Infrastructure Details & Exact Blocker

### 3.1 Local Environment Inspection (Safe, Non-Intrusive)
- Checked environment variables (`STAGING*`, `KOMBI*`, `DATABASE_URL`, `PGHOST`, `PGDATABASE`): **NONE configured**.
- Checked local CLI availability: `ssh` present (`C:\Windows\System32\OpenSSH\ssh.exe`), `psql=MISSING`, `pg_dump=MISSING`, `pg_restore=MISSING`, `adb=MISSING`.
- **Credential Boundary Respected:** Did **not** probe `~/.ssh` private keys, scan hosts, guess credentials, or touch `https://timire.co.zw/kombi-empire`.

### 3.2 Exact Blocker
- **BLOCKED:** No isolated Linux staging host, staging domain, or Product Owner-authorized staging SSH/PostgreSQL access is configured in this environment.

### 3.3 Turnkey Isolated Staging Templates Prepared (Zero Production Overlap)
All deployment manifests match the exact environment keys parsed by frozen [server/src/config.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/config.ts):
- [kombi-empire-staging.env.example](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/staging/kombi-empire-staging.env.example) — Dedicated `kombi_empire_staging` DB, `HOST=127.0.0.1`, `PORT=4010`, `NODE_ENV=production`, `TRUST_PROXY=true`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=Lax`, `SESSION_COOKIE_NAME=ke_staging_session`, `EXPOSE_DEV_TOKENS=false`.
- [nginx-kombi-empire-staging.conf.template](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/staging/nginx-kombi-empire-staging.conf.template) — HTTPS TLS 1.2/1.3, HSTS, `X-Robots-Tag: noindex, nofollow`, Closed-Beta Basic Auth gate hook, `X-Forwarded-For $remote_addr` overwrite (preventing IP spoofing), immutable `/assets/` caching, `no-store` on `/build-manifest.json`, and dedicated staging logs.
- [kombi-empire-staging.service.template](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/staging/kombi-empire-staging.service.template) — Sandboxed systemd unit running `/usr/bin/node /opt/kombi-empire-staging/current/dist-server/index.js` with `journald` logging and `/api/health` verification.
- **Rollback Mechanism:** Documented in [KE-BETA5_RC2_RELEASE_PACKAGE.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA5_RC2_RELEASE_PACKAGE.md) Section 4 (atomic symlink switch + `pg_restore` fallback; Save V12 preserved).

---

## 4. PostgreSQL Version

- **Isolated Linux Staging Host PostgreSQL Version:** **NOT YET EXECUTED (BLOCKED — awaiting staging host access).**
- **Prior Local Workstation Live Validation Reference (`KE-BETA5`):** `PostgreSQL 17.2 on x86_64-windows, compiled by msvc-19.41.34123, 64-bit` (does **not** substitute for the staging-host native `pg_dump`/`pg_restore` drill).

---

## 5. Native Backup and Restoration Commands (Automated & Reproducible)

Authored a complete, reproducible **14-step automated Linux staging drill** covering every requirement of Section 3:
- [run_native_pg_backup_restore_drill.sh](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/scripts/staging/run_native_pg_backup_restore_drill.sh)
- [verify_drill_http.mjs](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/scripts/staging/verify_drill_http.mjs) *(syntax-checked via `node --check`: exit code `0`)*

Exact command to execute once isolated Linux staging PostgreSQL access is granted:
```bash
export PG_ADMIN_URL="postgres://kombi_staging_admin:<STRONG_STAGING_PW>@127.0.0.1:5432/postgres"
export BACKUP_DIR="/var/backups/kombi-empire-staging/drills"
bash scripts/staging/run_native_pg_backup_restore_drill.sh
```

Core native commands orchestrated inside the script (all against disposable `ke_drill_src_<ts>` and `ke_drill_restore_<ts>` databases — never real tester data):
1. `psql --version`, `pg_dump --version`, `pg_restore --version`, `psql "$PG_ADMIN_URL" -tAc 'SELECT version();'`
2. `psql "$SRC_URL" -v ON_ERROR_STOP=1 -f server/migrations/001_initial_schema.sql`
3. Boot frozen `dist-server/index.js` against `$SRC_URL` → `verify_drill_http.mjs seed` (registers disposable account, uploads Save V12 rev 1 & rev 2 with `$9,145` cash / Day 14 / Ch.4, verifies `game_save_history >= 1`)
4. `pg_dump --format=custom --no-owner --no-privileges --file="$DUMP_FILE" "$SRC_URL"`
5. `psql "$PG_ADMIN_URL" -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${RESTORE_DB};"`
6. `pg_restore --no-owner --no-privileges --clean --if-exists --dbname="$RESTORE_URL" "$DUMP_FILE"`
7. Boot fresh frozen `dist-server/index.js` against `$RESTORE_URL` → `verify_drill_http.mjs verify` (login, retrieve Save V12, assert revision `2`, cash `9145`, day `14`, chapter `4`, history parity, and second-user `404` isolation)
8. Record exact millisecond timings, byte size, exit codes, and drop both temporary drill databases on `EXIT` trap.

---

## 6. Backup and Restore Evidence

- **Staging Native `pg_dump` / `pg_restore` Execution Status:** **NOT EXECUTED (BLOCKED — no isolated Linux staging host accessible and `pg_dump`/`pg_restore` unavailable locally).**
- **Prepared Artifact Validation:** `node --check scripts/staging/verify_drill_http.mjs` exited with code `0`. Real timings and exit codes will be recorded in this section as soon as the script runs on the authorized Linux staging host.

---

## 7. Security Configuration (Verified Against Frozen `server/src/config.ts`)

| Security Control | Frozen RC2 Implementation & Staging Template Setting | Staging Live Verification |
| --- | --- | --- |
| **Database Isolation** | `DATABASE_URL=.../kombi_empire_staging` (dedicated user & DB; never production) | Pending staging deploy |
| **Reverse-Proxy IP Integrity** | `TRUST_PROXY=true` paired with Nginx `proxy_set_header X-Forwarded-For $remote_addr` | Pending staging deploy |
| **Cookie Security** | `COOKIE_SECURE=true`, `HttpOnly`, `COOKIE_SAMESITE=Lax`, `SESSION_COOKIE_NAME=ke_staging_session` | Pending staging deploy |
| **Dev Token Lockdown** | `NODE_ENV=production` + `EXPOSE_DEV_TOKENS=false` (hard-gated in `config.ts:98`) | Pending staging deploy |
| **HTTPS & Headers** | TLS 1.2/1.3, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex, nofollow` | Pending staging deploy |
| **Telemetry Default** | Strictly **`OFF` by default** (`betaTelemetry.ts`); zero requirement to enable diagnostics | Verified in frozen RC2 |

---

## 8. Number of Testers Invited, With Explicit Authorization

- **Testers Invited:** **`0`** (zero external contacts made; awaiting Product Owner approval of cohort & staging URL).
- **Prepared Operations Pack:** [KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md) (4–6 desktop cohort roster sheet, provisioning steps, onboarding message, consent notice, uncoached Session A/B/C observation templates, driving performance capture card, bug-report instructions, and P0–P3 triage ledger).

---

## 9. Number of Actual Sessions Completed

- **Actual First-Session Playtests (20–30 min):** **`0`** *(BLOCKED — awaiting staging deployment & PO cohort approval)*
- **Actual Extended Playtests (60–90 min):** **`0`** *(BLOCKED)*
- **Actual Day-Two / Save-Continuity Sessions:** **`0`** *(BLOCKED)*

---

## 10. Tester Profile Coverage

| Target Profile | Planned Count | Completed | Status |
| --- | --- | --- | --- |
| First-Time Player | 1 | `0` | Pending PO cohort approval & staging |
| Experienced Simulation Player | 1 | `0` | Pending PO cohort approval & staging |
| Driving-Focused Player | 1 | `0` | Pending PO cohort approval & staging |
| Management-Focused Player | 1 | `0` | Pending PO cohort approval & staging |
| Additional General Desktop Players | 0–2 | `0` | Pending PO cohort approval & staging |
| Mobile-First Android Player | Excluded from Desktop Cohort | `0` | **HELD on Separate Blocked Android Track** |

---

## 11. Session Findings

- **Actual Human Findings:** **None yet (`0` human sessions executed).**
- **Automated / Internal Baseline Reference (Distinct from Human Feedback):** Automated `KE-BETA5` verification remains the baseline (`152/152` Vitest tests + `15/15` Playwright tests on frozen `v0.9.0-rc.2`). No automated check is misrepresented as human playtesting.

---

## 12. Confirmed Bugs

- **New Bugs Found in `KE-BETA6`:** **`0`** (`0` live staging/human sessions executed; frozen `v0.9.0-rc.2` code untouched).

---

## 13. P0–P3 Triage

- **Open Human-Reported P0 / P1 / P2 / P3 Items:** `0 / 0 / 0 / 0` (triage ledger initialized in [KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md) Section 7; live staging freeze rule enforced so any future fix produces a clean versioned `v0.9.0-rc.3`).

---

## 14. Save Continuity Results

- **Human Returning-Tester Day-Two Continuity:** **Not yet executed (`0` returning testers).**
- **Automated Baseline Reference (Separate from Human Results):** Save V12 integrity, multi-device `409 Conflict` detection, takeover, `game_save_history`, and 24-hour session rotation remain verified in frozen `v0.9.0-rc.2` (`keBeta4SaveCloudSecurity`, `accountCloudSecurity`, `keBeta5LivePostgres`).

---

## 15. Performance Complaints

- **Human Performance Complaints:** **None collected yet (`0` sessions).**
- **Baseline Risks Monitored for Cohort Observation (from `KE-BETA5` on `i5-6300U` / `Intel HD 520`):**
  - Firefox Balanced Dense CBD `25.2 FPS` (`1% low: 5.5 FPS`) vs Firefox Low `41.9 FPS` (`1% low: 12.7 FPS`) — tester onboarding explicitly documents switching Firefox / integrated GPUs to `Low` if stutter occurs, while the performance capture card records exact browser, GPU, preset, district, and spike behavior without dismissing complaints.
  - Chromium Balanced/Low `1% low` (`19.7–20.0 FPS`) on dual-core laptops during 20-second autosave serialization.
  - Per Section 8 policy, **no speculative renderer edits were made** in `KE-BETA6` without human cohort evidence.

---

## 16. Physical Android Gate Status

- **Status:** **`BLOCKED`** (Separate Track — does **not** block desktop-only closed beta).
- **Hardware Available:** `0` mid-range Android phones, `0` budget Android phones (`adb=MISSING`).
- **Prepared Manual Checklist:** [KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md) (cold load, layout ergonomics, touch responsiveness, 10-minute continuous CBD `Low` driving feel/thermals, 5× Driving↔Management memory/context stability, and backgrounding persistence). Mobile-first tester invites remain strictly **HELD**.

---

## 17. Changes Made and Any New RC

- **New Release Candidate Issued?** **NO.** `v0.9.0-rc.2` (`eb36dca`) remains **100% frozen** with zero changes to `src/`, `server/`, `public/`, or `package.json`, and bit-for-bit identical client (`d94dcd74fafb...`) and backend (`1f9970ab1dfe...`) SHA-256 digests.
- **Operational Assets Added (Non-Application):**
  - [kombi-empire-staging.env.example](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/staging/kombi-empire-staging.env.example)
  - [nginx-kombi-empire-staging.conf.template](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/staging/nginx-kombi-empire-staging.conf.template)
  - [kombi-empire-staging.service.template](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/ops/staging/kombi-empire-staging.service.template)
  - [run_native_pg_backup_restore_drill.sh](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/scripts/staging/run_native_pg_backup_restore_drill.sh)
  - [verify_drill_http.mjs](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/scripts/staging/verify_drill_http.mjs)
  - [KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md)
  - [KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md)
  - [CHANGELOG.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/CHANGELOG.md) & this report.

---

## 18. Remaining Blockers (Exact External Dependencies)

| # | Blocker | Why Blocked Here | Exact Action to Unblock |
| --- | --- | --- | --- |
| **B1** | **Isolated Linux Staging Host & Authorized Access** | No staging host, domain, TLS cert, or authorized credentials exist in this environment | Product Owner provisions/authorizes an isolated Linux staging host with PostgreSQL (`kombi_empire_staging`) and grants staging deployment access via secure mechanism |
| **B2** | **Native Linux `pg_dump` / `pg_restore` Drill Execution** | Depends on B1 (`pg_dump`/`pg_restore` absent on local Windows host) | Run `bash scripts/staging/run_native_pg_backup_restore_drill.sh` on the authorized Linux staging host and attach log output |
| **B3** | **4–6 Real Human Desktop Testers & PO Cohort Approval** | Requires real external human players and explicit PO authorization | Product Owner approves the 4–6 desktop cohort in [KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_DESKTOP_BETA_OPERATIONS_PACK.md), then execute uncoached Sessions A, B, and C |
| **B4** | **Mid-Range & Budget Physical Android Phones** *(Separate Track)* | No physical Android hardware attached (`adb=MISSING`) | Run [KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/release/KE-BETA6_PHYSICAL_ANDROID_CHECKLIST.md) on real hardware before inviting mobile-first testers |

---

## 19. Recommendation for the Next Release Decision

1. **Keep `v0.9.0-rc.2` (`eb36dca`) strictly frozen** — do **not** start another coding or feature sprint before real players touch the game.
2. **Keep public production (`https://timire.co.zw/kombi-empire`) strictly ON HOLD.**
3. **Unblock `KE-BETA6` in this exact sequence:**
   - **Step A:** Provide authorized access to an isolated Linux staging host (separate from production) so we can deploy frozen `v0.9.0-rc.2`, verify HTTPS/cookies/`TRUST_PROXY`, and run `scripts/staging/run_native_pg_backup_restore_drill.sh` live.
   - **Step B:** Approve the 4–6 desktop-only tester cohort and conduct real uncoached First Sessions (20–30 min), Extended Sessions (60–90 min), and Day-Two Save-Continuity tests.
   - **Step C:** Triage real human feedback and bug reports into P0–P3; only if evidence exposes a P0/P1 or meaningful usability/stutter defect, cut a clean **`v0.9.0-rc.3`**.
   - **Step D (Parallel Track):** Execute the physical Android checklist on real mid-range and budget phones before unlocking mobile tester invitations.
