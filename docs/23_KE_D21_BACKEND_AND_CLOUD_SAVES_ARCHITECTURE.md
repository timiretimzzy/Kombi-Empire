# 23 — `KE-D21` Self-Hosted Accounts, Authentication & Cloud Saves Architecture

## 1. Architecture Assessment
Kombi Empire's frontend (`src/`) is a zero-framework Vite + TypeScript + Three.js application with deterministic simulation state serialized via `SaveSnapshotV10` (`src/game/persistence/serializer.ts`) into browser IndexedDB (`src/game/persistence/storage.ts`).

To deliver self-hosted accounts, multi-device cloud saves, optimistic concurrency, email verification, password reset, and beta feedback storage on a modest Linux VPS **without Supabase, Firebase, Auth0, or heavy frameworks**, we introduce a compact, zero-framework-bloat Node.js 24 TypeScript API server under `server/`:

```text
server/
├── src/
│   ├── config.ts          # Env config (PG, SMTP, cookies, rate limits, CORS, origins)
│   ├── crypto.ts          # Argon2id password hashing, SHA-256 token hashing, CSPRNG tokens
│   ├── db/
│   │   ├── types.ts       # Clean repository interface (User, Session, CloudSave, SaveHistory, Tokens, Feedback)
│   │   ├── postgresStore.ts # Production PostgreSQL pg.Pool adapter + SQL migration runner
│   │   └── memoryStore.ts   # SQL-faithful in-memory store for local Windows dev & fast deterministic Vitest/Playwright E2E
│   ├── email.ts           # Nodemailer SMTP sender + dev/test outbox sink (never claims real SMTP without creds)
│   ├── rateLimiter.ts     # Sliding-window IP + account rate limiter (login, register, reset)
│   ├── validation.ts      # Strict email normalization, password policy, save payload & size validation
│   ├── app.ts             # Pure Node http handler: /api/health, /api/auth/*, /api/saves/*, /api/feedback + static dist/ serving
│   └── index.ts           # Production entry point + graceful shutdown
├── migrations/
│   └── 001_initial_schema.sql # Reproducible PostgreSQL DDL (users, sessions, game_saves, game_save_history, email_verification_tokens, password_reset_tokens, beta_feedback)
└── deploy/
    ├── nginx-kombi-empire.conf # HTTPS reverse proxy + static asset caching + security headers
    ├── kombi-empire.service    # systemd unit with restart policy & env file
    ├── backup-postgres.sh      # Automated compressed pg_dump + retention
    ├── restore-postgres.sh     # Verified restore script
    └── .env.example            # Documented production environment template
```

## 2. Security Design
- **Password Hashing:** Genuine **Argon2id** (`@node-rs/argon2`: `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`) with automatic fallback verification safety; plaintext passwords and hashes are never logged or returned.
- **Sessions & Cookies:** Opaque 256-bit CSPRNG session tokens stored hashed (`SHA-256`) in PostgreSQL `sessions` table; delivered solely via `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (under HTTPS) cookies — **zero tokens in `localStorage`**.
- **CSRF Protection:** Double-submit / session-bound CSRF token issued on `/api/auth/me` and login/register (`X-CSRF-Token` header required on all `POST`/`PUT`/`DELETE` state-changing endpoints).
- **Anti-Enumeration:** Forgot-password and verification-resend endpoints always return generic `200 OK` messages regardless of whether an email exists; login returns generic `Invalid email or password`.
- **Multi-Device & Optimistic Concurrency:**
  - Unlimited simultaneous logged-in devices (`sessions` table tracks `device_label`, `user_agent`, `last_active_at`, `revoked_at`).
  - Every cloud save tracks `revision` (monotonic integer) and `active_writer_session_id`.
  - Uploading a save requires `expectedRevision` matching server `revision` (unless explicit `forceTakeover: true` is confirmed by the player). Stale writes receive `409 Conflict` with the latest server metadata and snapshot so the client renders a clear **Take Over / Load Latest / Read-Only** conflict dialog without silently losing progress.
  - Every overwrite archives the previous revision into `game_save_history` (bounded to last 10 revisions per slot) for safe recovery.
- **Strict Ownership Isolation:** Every `/api/saves/*` query scopes `WHERE owner_id = $sessionUserId`; cross-user access is structurally impossible and tested explicitly in security tests.
