# 24 — Self-Hosted Linux VPS Deployment & Operations Guide (`KE-D21` / `KE-D26`)

> **Honest Verification Note:** The deployment scripts, systemd service, Nginx reverse proxy config, and PostgreSQL schema migration (`server/migrations/001_initial_schema.sql`) have been authored and validated for syntax and API contract compliance in automated tests, while **actual Linux VPS + live PostgreSQL + production SMTP execution remains to be run on the target Linux host** (no local PostgreSQL daemon or Linux host is installed in the Windows development environment).

---

## 1. Minimum Server Requirements
- **OS:** Ubuntu 24.04 LTS / Debian 12 (1 vCPU, 1–2 GB RAM, 20 GB SSD handles hundreds of concurrent players comfortably because the 3D simulation runs client-side).
- **Runtime:** Node.js `22+` or `24 LTS`, PostgreSQL `15+`, Nginx, Certbot (Let's Encrypt), `ufw`.

## 2. Server Provisioning & Firewall
```bash
sudo apt update && sudo apt install -y postgresql postgresql-contrib nginx certbot python3-certbot-nginx ufw
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo useradd --system --create-home --shell /usr/sbin/nologin kombi
```

## 3. PostgreSQL Database Creation
```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE kombi_app WITH LOGIN PASSWORD 'REPLACE_WITH_LONG_RANDOM_PASSWORD';
CREATE DATABASE kombi_empire OWNER kombi_app;
REVOKE ALL ON DATABASE kombi_empire FROM PUBLIC;
SQL
```

## 4. Application Build, Secrets & Migrations
```bash
sudo mkdir -p /var/www/kombi-empire /etc/kombi-empire /var/log/kombi-empire
# Clone or rsync repository into /var/www/kombi-empire
cd /var/www/kombi-empire
npm ci
npm run build   # Builds dist/ (frontend) + dist-server/ (backend)

# Configure secrets (never commit /etc/kombi-empire/env)
sudo cp server/deploy/.env.example /etc/kombi-empire/env
sudo chmod 600 /etc/kombi-empire/env
sudo chown kombi:kombi /etc/kombi-empire/env
# Edit /etc/kombi-empire/env with real DATABASE_URL, PUBLIC_BASE_URL, and SMTP credentials.
```
Migrations in `server/migrations/*.sql` run **automatically and transactionally** on server boot (`PostgresDatabaseStore.init()`) and are tracked in `schema_migrations`.

## 5. Systemd Service & Nginx HTTPS
```bash
sudo cp server/deploy/kombi-empire.service /etc/systemd/system/kombi-empire.service
sudo systemctl daemon-reload
sudo systemctl enable --now kombi-empire
sudo systemctl status kombi-empire
curl -fsS http://127.0.0.1:8787/api/health

sudo cp server/deploy/nginx-kombi-empire.conf /etc/nginx/sites-available/kombi-empire
sudo ln -sf /etc/nginx/sites-available/kombi-empire /etc/nginx/sites-enabled/kombi-empire
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d kombiempire.example.com
```

## 6. Automated Backups & Verified Restore Drill
```bash
sudo chmod +x /var/www/kombi-empire/server/deploy/backup-postgres.sh /var/www/kombi-empire/server/deploy/restore-postgres.sh
# Add daily 03:15 UTC cron job for user kombi (using ~/.pgpass with 0600 permissions)
# Test restoration into a staging database before launching beta:
sudo -u postgres createdb -O kombi_app kombi_empire_restore_test
/var/www/kombi-empire/server/deploy/restore-postgres.sh /var/backups/kombi-empire/kombi_empire_<timestamp>.sql.gz kombi_empire_restore_test
sudo -u postgres dropdb kombi_empire_restore_test
```

## 7. Zero-Downtime Updates & Rollback
- **Update:** `git pull && npm ci && npm run build && sudo systemctl restart kombi-empire` (check `journalctl -u kombi-empire -n 50` and `GET /api/health`).
- **Rollback:** Check out previous Git tag, `npm ci && npm run build`, restore pre-upgrade database backup if a destructive migration occurred, and `sudo systemctl restart kombi-empire`.
