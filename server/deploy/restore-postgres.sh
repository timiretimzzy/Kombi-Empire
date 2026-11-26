#!/usr/bin/env bash
# Kombi Empire — PostgreSQL Backup Restoration Procedure
# Usage: ./restore-postgres.sh /var/backups/kombi-empire/kombi_empire_YYYYMMDDTHHMMSSZ.sql.gz [target_db]
set -euo pipefail

BACKUP_FILE="${1:?Provide path to .sql.gz backup archive}"
TARGET_DB="${2:-kombi_empire}"
DB_USER="${DB_USER:-kombi_app}"

if [[ ! -f "${BACKUP_FILE}" ]]; then
  echo "[restore-postgres] ERROR: Backup file not found: ${BACKUP_FILE}" >&2
  exit 1
fi

gzip -t "${BACKUP_FILE}"
echo "[restore-postgres] Archive integrity verified. Restoring into database '${TARGET_DB}'..."
gunzip -c "${BACKUP_FILE}" | psql --username="${DB_USER}" --host=127.0.0.1 --set ON_ERROR_STOP=1 --dbname="${TARGET_DB}"
echo "[restore-postgres] Restore complete into '${TARGET_DB}'."
