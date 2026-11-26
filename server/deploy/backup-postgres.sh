#!/usr/bin/env bash
# Kombi Empire — Automated PostgreSQL Backup Script
# Recommended cron (daily at 03:15 UTC): 15 3 * * * /var/www/kombi-empire/server/deploy/backup-postgres.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/kombi-empire}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
DB_NAME="${DB_NAME:-kombi_empire}"
DB_USER="${DB_USER:-kombi_app}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/kombi_empire_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

pg_dump --username="${DB_USER}" --host=127.0.0.1 --no-owner --format=plain "${DB_NAME}" | gzip -9 > "${OUT_FILE}"
chmod 600 "${OUT_FILE}"

# Verify archive integrity immediately
gzip -t "${OUT_FILE}"

# Prune backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -type f -name 'kombi_empire_*.sql.gz' -mtime "+${RETENTION_DAYS}" -delete

echo "[backup-postgres] Verified backup created: ${OUT_FILE}"
