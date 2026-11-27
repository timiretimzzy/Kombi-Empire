#!/usr/bin/env bash
# ==============================================================================
# Kombi Empire — KE-BETA6 Native Linux PostgreSQL Backup & Restore Drill
# ==============================================================================
# Executes ALL 14 mandatory steps of KE-BETA6 Section 3 on an isolated Linux
# staging host using native `psql`, `pg_dump --format=custom`, `createdb`,
# `pg_restore --clean --if-exists`, and the frozen compiled `dist-server/index.js`.
#
# SAFETY RULES:
#   - NEVER run against a production database or real tester data!
#   - Requires dedicated staging PostgreSQL URLs via environment variables:
#       export PG_ADMIN_URL="postgres://kombi_staging_admin:<pw>@127.0.0.1:5432/postgres"
#       export BACKUP_DIR="/var/backups/kombi-empire-staging/drills"   # optional
#   - Creates two disposable databases (`ke_drill_src_<ts>` and `ke_drill_restore_<ts>`),
#     runs all 14 checks, records timings & exit codes, and drops both drill DBs on exit.
# ==============================================================================

set -euo pipefail

if [[ -z "${PG_ADMIN_URL:-}" ]]; then
  echo "[ERROR] PG_ADMIN_URL is not set. Point it ONLY at the isolated Linux staging PostgreSQL host." >&2
  echo "Example: PG_ADMIN_URL='postgres://kombi_staging_admin:PASS@127.0.0.1:5432/postgres' $0" >&2
  exit 2
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGRATION_SQL="${REPO_ROOT}/server/migrations/001_initial_schema.sql"
SERVER_ENTRY="${REPO_ROOT}/dist-server/index.js"
HTTP_HELPER="${REPO_ROOT}/scripts/staging/verify_drill_http.mjs"

for bin in psql pg_dump pg_restore node curl; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "[ERROR] Missing required binary: $bin" >&2
    exit 3
  fi
done

if [[ ! -f "$SERVER_ENTRY" ]]; then
  echo "[ERROR] Missing compiled frozen backend at $SERVER_ENTRY. Run 'npm run build' on frozen RC2 first." >&2
  exit 4
fi

STAMP="$(date -u +%Y%m%d_%H%M%S)"
SRC_DB="ke_drill_src_${STAMP}"
RESTORE_DB="ke_drill_restore_${STAMP}"
BACKUP_DIR="${BACKUP_DIR:-/tmp/kombi-empire-staging-drills}"
mkdir -p "$BACKUP_DIR"
DUMP_FILE="${BACKUP_DIR}/${SRC_DB}.dump"
STATE_FILE="${BACKUP_DIR}/${SRC_DB}.state.json"
REPORT_FILE="${BACKUP_DIR}/native_pg_drill_${STAMP}.log"

SRC_PORT="${DRILL_SRC_PORT:-4111}"
RESTORE_PORT="${DRILL_RESTORE_PORT:-4112}"
SRC_PID=""
RESTORE_PID=""

replace_db_url() {
  node -e 'const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2]; console.log(u.toString());' "$1" "$2"
}

ms_now() {
  node -e 'console.log(Date.now())'
}

cleanup() {
  if [[ -n "$SRC_PID" ]]; then kill "$SRC_PID" >/dev/null 2>&1 || true; fi
  if [[ -n "$RESTORE_PID" ]]; then kill "$RESTORE_PID" >/dev/null 2>&1 || true; fi
  psql "$PG_ADMIN_URL" -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('${SRC_DB}','${RESTORE_DB}') AND pid <> pg_backend_pid();" >/dev/null 2>&1 || true
  psql "$PG_ADMIN_URL" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS ${SRC_DB};" >/dev/null 2>&1 || true
  psql "$PG_ADMIN_URL" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS ${RESTORE_DB};" >/dev/null 2>&1 || true
  rm -f "$STATE_FILE"
}
trap cleanup EXIT

wait_for_health() {
  local port="$1"
  for _ in $(seq 1 40); do
    if curl -fsS "http://127.0.0.1:${port}/api/health" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.25
  done
  echo "[ERROR] Server on 127.0.0.1:${port} failed to become healthy within 10s" >&2
  return 1
}

exec > >(tee -a "$REPORT_FILE") 2>&1

echo "========================================================================"
echo "Kombi Empire KE-BETA6 Native PostgreSQL Backup & Restore Drill (${STAMP})"
echo "========================================================================"

# Step 1: Verify PostgreSQL version
echo "[Step 1] Verifying PostgreSQL client & server versions..."
psql --version
pg_dump --version
pg_restore --version
PG_SERVER_VER="$(psql "$PG_ADMIN_URL" -tAc 'SELECT version();')"
echo "Server version: ${PG_SERVER_VER}"

# Create disposable source DB (never touch real tester data)
psql "$PG_ADMIN_URL" -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${SRC_DB};"
SRC_URL="$(replace_db_url "$PG_ADMIN_URL" "$SRC_DB")"

# Step 2: Apply existing migration
echo "[Step 2] Applying ${MIGRATION_SQL} to ${SRC_DB}..."
T0="$(ms_now)"
psql "$SRC_URL" -v ON_ERROR_STOP=1 -f "$MIGRATION_SQL"
T1="$(ms_now)"
echo "[Step 2] Migration applied in $((T1 - T0)) ms (exit 0)"
psql "$SRC_URL" -c "\dt"

# Steps 3-5: Start source app, register disposable account, upload Save V12 & generate save history
echo "[Steps 3-5] Starting source app on 127.0.0.1:${SRC_PORT} & seeding disposable Save V12 + history..."
NODE_ENV=production HOST=127.0.0.1 PORT="$SRC_PORT" PUBLIC_BASE_URL="http://127.0.0.1:${SRC_PORT}" \
  COOKIE_SECURE=false TRUST_PROXY=false EXPOSE_DEV_TOKENS=false DATABASE_URL="$SRC_URL" \
  node "$SERVER_ENTRY" >"${BACKUP_DIR}/src_server_${STAMP}.log" 2>&1 &
SRC_PID=$!
wait_for_health "$SRC_PORT"
node "$HTTP_HELPER" seed "http://127.0.0.1:${SRC_PORT}" "$STATE_FILE"
kill "$SRC_PID" && wait "$SRC_PID" 2>/dev/null || true
SRC_PID=""

# Step 6: Run native pg_dump --format=custom
echo "[Step 6] Running native pg_dump --format=custom -> ${DUMP_FILE}..."
T_DUMP_START="$(ms_now)"
pg_dump --format=custom --no-owner --no-privileges --file="$DUMP_FILE" "$SRC_URL"
T_DUMP_END="$(ms_now)"
DUMP_MS=$((T_DUMP_END - T_DUMP_START))
DUMP_BYTES="$(wc -c < "$DUMP_FILE")"
echo "[Step 6] pg_dump completed in ${DUMP_MS} ms (${DUMP_BYTES} bytes, exit 0)"

# Step 7: Create separate restore database
echo "[Step 7] Creating separate restore database ${RESTORE_DB}..."
psql "$PG_ADMIN_URL" -v ON_ERROR_STOP=1 -c "CREATE DATABASE ${RESTORE_DB};"
RESTORE_URL="$(replace_db_url "$PG_ADMIN_URL" "$RESTORE_DB")"

# Step 8: Restore using native pg_restore --clean --if-exists
echo "[Step 8] Restoring with pg_restore --no-owner --no-privileges --clean --if-exists..."
T_RESTORE_START="$(ms_now)"
pg_restore --no-owner --no-privileges --clean --if-exists --dbname="$RESTORE_URL" "$DUMP_FILE"
T_RESTORE_END="$(ms_now)"
RESTORE_MS=$((T_RESTORE_END - T_RESTORE_START))
echo "[Step 8] pg_restore completed in ${RESTORE_MS} ms (exit 0)"

# Steps 9-13: Boot fresh application instance against restored DB & verify auth, Save V12, financials & isolation
echo "[Steps 9-13] Starting fresh app against ${RESTORE_DB} on 127.0.0.1:${RESTORE_PORT}..."
NODE_ENV=production HOST=127.0.0.1 PORT="$RESTORE_PORT" PUBLIC_BASE_URL="http://127.0.0.1:${RESTORE_PORT}" \
  COOKIE_SECURE=false TRUST_PROXY=false EXPOSE_DEV_TOKENS=false DATABASE_URL="$RESTORE_URL" \
  node "$SERVER_ENTRY" >"${BACKUP_DIR}/restore_server_${STAMP}.log" 2>&1 &
RESTORE_PID=$!
wait_for_health "$RESTORE_PORT"
node "$HTTP_HELPER" verify "http://127.0.0.1:${RESTORE_PORT}" "$STATE_FILE"
kill "$RESTORE_PID" && wait "$RESTORE_PID" 2>/dev/null || true
RESTORE_PID=""

# Step 14: Summary & timings
echo "========================================================================"
echo "[Step 14] NATIVE POSTGRESQL BACKUP & RESTORE DRILL PASSED (exit 0)"
echo "  PostgreSQL:    ${PG_SERVER_VER}"
echo "  Dump File:     ${DUMP_FILE} (${DUMP_BYTES} bytes)"
echo "  pg_dump Time:  ${DUMP_MS} ms"
echo "  pg_restore:    ${RESTORE_MS} ms"
echo "  Report Log:    ${REPORT_FILE}"
echo "========================================================================"
