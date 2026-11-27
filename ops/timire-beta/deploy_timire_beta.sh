#!/usr/bin/env bash
# ==============================================================================
# Kombi Empire — Atomic Versioned Beta Deployment Script for timire.co.zw
# ==============================================================================
# Deploys frozen `v0.9.0-rc.2` into `/opt/kombi-empire/releases/0.9.0-rc.2/`
# with atomic symlink `/opt/kombi-empire/current` while backing up existing
# `/var/www/kombi-empire` and `/etc/nginx/sites-available/timire` intact.
#
# Run ON the authorized `timire.co.zw` Linux server ONLY after:
#   1. Dedicated DB `kombi_empire_beta` & role `kombi_empire_beta_app` exist
#   2. `/etc/timire/kombi-empire-beta.env` is populated (`chmod 640`)
#   3. `/etc/nginx/htpasswd-kombi-beta` is created for the closed-beta gate
#   4. Native `pg_dump`/`pg_restore` drill has PASSED!
# ==============================================================================

set -euo pipefail

RELEASE_VER="${RELEASE_VER:-0.9.0-rc.2}"
RELEASE_BASE="/opt/kombi-empire/releases/${RELEASE_VER}"
CURRENT_LINK="/opt/kombi-empire/current"
BACKUP_ROOT="/var/backups/kombi-empire-beta"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

if [[ -z "${RELEASE_TARBALL:-}" || ! -f "${RELEASE_TARBALL}" ]]; then
  echo "[ERROR] Set RELEASE_TARBALL=/path/to/kombi-empire-${RELEASE_VER}.tar.gz" >&2
  exit 2
fi

echo "[1/6] Backing up existing site configs & prior /var/www/kombi-empire (if present)..."
sudo mkdir -p "$BACKUP_ROOT" /opt/kombi-empire/releases
if [[ -f /etc/nginx/sites-available/timire ]]; then
  sudo cp -a /etc/nginx/sites-available/timire "${BACKUP_ROOT}/timire.nginx.${STAMP}.bak"
fi
if [[ -d /var/www/kombi-empire ]]; then
  sudo tar -czf "${BACKUP_ROOT}/prev_var_www_kombi_empire_${STAMP}.tar.gz" -C /var/www kombi-empire
fi
if [[ -L "$CURRENT_LINK" ]]; then
  readlink -f "$CURRENT_LINK" | sudo tee "${BACKUP_ROOT}/prev_current_target_${STAMP}.txt" >/dev/null
fi

echo "[2/6] Extracting frozen release ${RELEASE_VER} into ${RELEASE_BASE}..."
sudo mkdir -p "$RELEASE_BASE"
sudo tar -xzf "$RELEASE_TARBALL" -C "$RELEASE_BASE"
sudo chown -R www-data:www-data "$RELEASE_BASE"

echo "[3/6] Installing production backend dependencies only (if node_modules absent)..."
if [[ ! -d "${RELEASE_BASE}/node_modules" ]]; then
  (cd "$RELEASE_BASE" && sudo -u www-data npm ci --omit=dev)
fi

echo "[4/6] Verifying build manifest inside ${RELEASE_BASE}/dist/build-manifest.json..."
cat "${RELEASE_BASE}/dist/build-manifest.json"

echo "[5/6] Switching atomic release pointer ${CURRENT_LINK} -> ${RELEASE_BASE}..."
sudo ln -sfn "$RELEASE_BASE" "$CURRENT_LINK"

echo "[6/6] Restarting kombi-empire-api.service & verifying local health..."
sudo systemctl daemon-reload
sudo systemctl restart kombi-empire-api.service
sleep 2
sudo systemctl is-active kombi-empire-api.service
curl -fsS http://127.0.0.1:5104/kombi-empire/api/health
echo ""
echo "[OK] Deployed ${RELEASE_VER} to ${RELEASE_BASE} (previous releases preserved for rollback)."
