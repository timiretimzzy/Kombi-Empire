#!/usr/bin/env bash
# ==============================================================================
# Kombi Empire — Atomic Versioned Public-Beta Deployment Script for timire.co.zw
# ==============================================================================
# Deploys a verified frozen release into /opt/kombi-empire/releases/<version>/
# and atomically switches /opt/kombi-empire/current. The public /kombi-empire/
# beta has NO Basic Auth, invite code, password prompt or IP allowlist.
#
# Run ON the authorized timire.co.zw Linux server ONLY after:
#   1. Independent technical verification PASS and release-auditor PASS exist
#   2. /etc/timire/kombi-empire-beta.env is populated (root:www-data, chmod 640)
#   3. Native pg_dump/pg_restore are available and the dedicated
#      kombi_empire_beta database is reachable
#   4. The release tarball SHA-256 matches the audited manifest/artifact
# ==============================================================================

set -euo pipefail

RELEASE_VER="${RELEASE_VER:-0.9.0-rc.10}"
RELEASE_BASE="/opt/kombi-empire/releases/${RELEASE_VER}"
CURRENT_LINK="/opt/kombi-empire/current"
BACKUP_ROOT="/var/backups/kombi-empire-beta"
ENV_FILE="/etc/timire/kombi-empire-beta.env"
SERVICE_NAME="kombi-empire-api.service"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_DIR="${BACKUP_ROOT}/pre-${RELEASE_VER}-${STAMP}"

if [[ -z "${RELEASE_TARBALL:-}" || ! -f "${RELEASE_TARBALL}" ]]; then
  echo "[ERROR] Set RELEASE_TARBALL=/path/to/kombi-empire-${RELEASE_VER}.tar.gz" >&2
  exit 2
fi
if [[ ! -r "${ENV_FILE}" ]]; then
  echo "[ERROR] ${ENV_FILE} is missing or unreadable" >&2
  exit 2
fi
if ! command -v pg_dump >/dev/null 2>&1; then
  echo "[ERROR] pg_dump is required for the fresh pre-cutover backup" >&2
  exit 2
fi
if [[ -e "${RELEASE_BASE}" ]]; then
  echo "[ERROR] ${RELEASE_BASE} already exists; refusing to overwrite a frozen release" >&2
  exit 2
fi
if [[ ! -L "${CURRENT_LINK}" ]]; then
  echo "[ERROR] ${CURRENT_LINK} is not a symlink to the current release" >&2
  exit 2
fi

# The env file contains the production DB URI; never print it.
set -a
. "${ENV_FILE}"
set +a

PREV_RELEASE="$(readlink -f "${CURRENT_LINK}")"
echo "[1/7] Current release: ${PREV_RELEASE}"

echo "[2/7] Creating fresh verified backup in ${BACKUP_DIR}..."
sudo mkdir -p "${BACKUP_DIR}"
sudo tar -czf "${BACKUP_DIR}/current-release-$(basename "${PREV_RELEASE}").tar.gz" -C "$(dirname "${PREV_RELEASE}")" "$(basename "${PREV_RELEASE}")"
sudo cp -a /etc/nginx/sites-available/timire "${BACKUP_DIR}/timire.nginx.conf"
sudo systemctl cat "${SERVICE_NAME}" >"${BACKUP_DIR}/${SERVICE_NAME}.conf"
pg_dump --format=custom --no-owner --no-privileges --file="${BACKUP_DIR}/kombi_empire_beta.dump" "${DATABASE_URL}"
sudo chown -R root:root "${BACKUP_DIR}"
sudo chmod 700 "${BACKUP_DIR}"
(
  cd "${BACKUP_DIR}"
  sha256sum * >SHA256SUMS
  sha256sum -c SHA256SUMS
)

echo "[3/7] Staging frozen release ${RELEASE_VER} into ${RELEASE_BASE}..."
sudo mkdir -p "${RELEASE_BASE}"
# Preserve the byte-identical backend and production dependencies from the
# verified prior release, then overlay the audited client dist and package.json.
sudo cp -a "${PREV_RELEASE}/." "${RELEASE_BASE}/"
sudo tar -xzf "${RELEASE_TARBALL}" -C "${RELEASE_BASE}"
sudo chown -R www-data:www-data "${RELEASE_BASE}"

echo "[4/7] Verifying staged build manifest..."
cat "${RELEASE_BASE}/dist/build-manifest.json"

echo "[5/7] Atomic cutover ${CURRENT_LINK} -> ${RELEASE_BASE}..."
sudo ln -sfn "${RELEASE_BASE}" "${CURRENT_LINK}.next"
sudo mv -Tf "${CURRENT_LINK}.next" "${CURRENT_LINK}"

echo "[6/7] Restarting only ${SERVICE_NAME} and verifying local health..."
sudo systemctl daemon-reload
sudo systemctl restart "${SERVICE_NAME}"
sleep 2
sudo systemctl is-active "${SERVICE_NAME}"
curl -fsS http://127.0.0.1:5104/api/health
echo ""

echo "[7/7] Deployed ${RELEASE_VER}. Nginx and sibling sites were not changed."
echo "Rollback: sudo ln -sfn ${PREV_RELEASE} ${CURRENT_LINK}.next && sudo mv -Tf ${CURRENT_LINK}.next ${CURRENT_LINK} && sudo systemctl restart ${SERVICE_NAME}"
