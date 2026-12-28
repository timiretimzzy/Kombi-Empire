-- KE-MP1: Additive persistent multiplayer social & moderation tables (Save Schema V12 untouched)
-- Ephemeral player movement and active sessions are NEVER persisted to PostgreSQL.

CREATE TABLE IF NOT EXISTS mp_blocks (
  blocker_player_key TEXT NOT NULL,
  blocked_player_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_player_key, blocked_player_key)
);

CREATE TABLE IF NOT EXISTS mp_reports (
  id TEXT PRIMARY KEY,
  reporter_player_key TEXT NOT NULL,
  reported_player_key TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mp_reports_reported ON mp_reports(reported_player_key, created_at DESC);
