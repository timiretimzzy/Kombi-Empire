# Kombi Empire — `KE-D21` Session Report: Self-Hosted Accounts, Authentication & Cloud Saves

- **Assignment:** `KE-D21` — Accounts, Authentication & Cloud Saves *(Beta Release Blocker)*
- **Date:** 2026-11-26
- **Status:** **ACCEPTED WITH DEPLOYMENT NOTE (All Application, Security & Cross-Device E2E Tests Pass; Live Linux VPS PostgreSQL + SMTP Execution Pending Target Server Provisioning)**

---

## 1. Executive Summary
Implemented a complete, self-hosted, zero-third-party-auth Node.js + PostgreSQL backend (`server/`) and game-native browser cloud-save integration (`src/game/cloud/cloudSyncClient.ts`, `src/game/ui/accountModal.ts`). Players can register/sign in with email and password, stay logged in across unlimited devices, automatically migrate local guest progress on sign-up, continue the exact same Harare empire seamlessly across **Phone → Desktop** and **Desktop → Phone**, and resolve multi-device conflicts safely via optimistic revision concurrency and write-session takeover.

---

## 2. Architecture & Security Implemented
- **Database Schema & Migrations ([001_initial_schema.sql](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/migrations/001_initial_schema.sql)):** Reproducible PostgreSQL DDL creating `users`, `sessions`, `game_saves` (JSONB payload + monotonic `revision` + `active_writer_session_id`), `game_save_history` (last 10 revisions per slot for recovery), `email_verification_tokens`, `password_reset_tokens`, and `beta_feedback`.
- **Dual Store Architecture:** Production [postgresStore.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/db/postgresStore.ts) (`pg.Pool`, parameterized queries, transactional `SELECT ... FOR UPDATE` save upserts, automatic SQL migrations) paired with SQL-faithful [memoryStore.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/db/memoryStore.ts) for fast deterministic local/CI verification.
- **Cryptography & Cookies ([crypto.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/crypto.ts), [app.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/app.ts)):**
  - **Argon2id** password hashing (`@node-rs/argon2`, `19 MiB` memory cost, `timeCost: 2`, `parallelism: 1`).
  - Opaque 256-bit CSPRNG session tokens stored hashed (`SHA-256`) in DB and issued solely in `HttpOnly; SameSite=Lax; Path=/` (`Secure` under HTTPS) cookies — **zero auth tokens in `localStorage`**.
  - Automatic session token rotation after `24h`, session-bound `X-CSRF-Token` enforcement on all mutating routes, sliding-window rate limiting ([rateLimiter.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/rateLimiter.ts)), anti-enumeration on password reset, and strict `owner_id` query isolation.
- **Configurable SMTP ([email.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/server/src/email.ts)):** Nodemailer SMTP transport with Harare-branded verification & reset HTML/text emails + safe dev outbox sink when SMTP credentials are absent (never claims real SMTP delivery without credentials).
- **Self-Hosted Linux Deployment Package ([24_LINUX_SELF_HOSTED_DEPLOYMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/24_LINUX_SELF_HOSTED_DEPLOYMENT.md)):** Production `.env.example`, Nginx HTTPS reverse proxy, `systemd` unit, and automated PostgreSQL backup & restore scripts (`server/deploy/`).

---

## 3. Verification Evidence
- **Build (`npm run build`):** PASS (`tsc --noEmit && vite build && tsc -p tsconfig.server.json`, `0` errors).
- **Security & Concurrency Integration Suite ([accountCloudSecurity.test.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/integration/accountCloudSecurity.test.ts)):** **4 / 4 PASS (`1.27s`)** verifying:
  - Email normalization, Argon2id `$argon2id$` storage, duplicate email rejection, `HttpOnly`/`SameSite` cookies, `403` CSRF protection, single-use email verification, `24h+` session rotation invalidating old cookies, anti-enumeration password reset + session revocation.
  - Strict User A vs User B save isolation (`401` unauth, `400` malformed payloads, User B receives `0` saves / `404` / `deleted: false` on User A's slot).
  - 3 simultaneous logged-in devices (no 2-device cap), `409 writer_lock`, explicit takeover (`Rev 2`), stale-write `409 revision_mismatch`, revision history restoration (`Rev 1 → Rev 3`), beta feedback storage, and `429` login rate limiting.
- **Cross-Device Browser E2E ([ke_d21_cross_device_cloud.spec.ts](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/tests/browser/ke_d21_cross_device_cloud.spec.ts)):** **1 / 1 PASS (`25.6s`)** on live Node server serving `dist/` + `/api/*`:
  - **Mobile Phone (`390×844`)** plays as Guest (buys `'Mbare Rocket'`, acquires `warren-park-cbd`, earns revenue), registers account, auto-migrates empire to cloud (`Rev 1`), closes browser.
  - **Desktop (`1280×720`)** logs into the same account → automatically restores exact fleet, cash, and route ownership; renames vehicle → sees safe `cloud-conflict-card` writer lock → confirms `Take Over & Save Local` (`Rev 2`).
  - **Mobile Phone 2 (`390×844`)** logs in → automatically receives Desktop's renamed `'Harare Express Flagship'` (**Desktop → Mobile** verified).
- **Visual QA:** Inspected [01_mobile_account_cloud_synced.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d21/01_mobile_account_cloud_synced.png) and [02_desktop_cloud_restored.png](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/reports/screenshots/ke-d21/02_desktop_cloud_restored.png).

---

## 4. Honest Limitations & Assessment
- **Pending Target Infrastructure:** Live PostgreSQL daemon execution (`001_initial_schema.sql`), real SMTP email delivery, and backup/restore drill require provisioning on the Product Owner's Linux VPS (documented step-by-step in [24_LINUX_SELF_HOSTED_DEPLOYMENT.md](file:///c:/Users/TIMIRE/Desktop/KOMBI%20EMPIRE/docs/24_LINUX_SELF_HOSTED_DEPLOYMENT.md)).
- **Verdict:** **ACCEPTED WITH DEPLOYMENT NOTE** — ready to proceed immediately to **`KE-D22` (Zimbabwean Compliance, Police & Enforcement)**.
