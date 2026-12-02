# KE-UI1 — Release Preparation Evidence (RC7)

- **Date:** 2026-11-30
- **Purpose:** Close the three blocking gaps recorded by the initial RC7 release audit before requesting re-audit.
- **Live state during preparation:** `0.9.0-rc.6 @ 87c0294`, `/opt/kombi-empire/current` → `/opt/kombi-empire/releases/0.9.0-rc.6`, API `active`.
- **Deployment state:** not deployed. No Nginx, application symlink, service unit or database state was changed by this preparation.

---

> **Historical snapshot, not current deployment status:** This document records the state during RC7 preparation before cutover. RC7 was subsequently deployed on 2026-11-30 and the live application was verified on 2026-12-01. The statements below that deployment was pending or blocked apply only to the end of this preparation phase. See `docs/reports/KE-UI1_DEPLOYMENT_REPORT.md` for the current server and browser evidence.

## 1. Baseline tag restored

The initial audit found no local `v0.9.0-rc.3` tag. An annotated local tag was created at the final KE-WEB1 baseline evidence commit:

```text
$ git tag -a v0.9.0-rc.3 30a11726a279256c4a414b6c2577b0a55ca450ed -m "v0.9.0-rc.3 baseline (KE-WEB1 final verification evidence)"
$ git cat-file -t v0.9.0-rc.3
tag
$ git rev-parse 'v0.9.0-rc.3^{commit}'
30a11726a279256c4a414b6c2577b0a55ca450ed
```

`30a1172` is the final RC3 evidence commit and is a direct descendant of the RC3 implementation commit `b768c83`, matching the baseline pair recorded in `AGENTS.md`. No worktree file was changed by creating the tag.

## 2. Deployment script corrected

`ops/timire-beta/deploy_timire_beta.sh` was rewritten to remove the stale closed-beta instructions and to match the verified public-beta procedure:

- Explicitly states that `/kombi-empire/` has **no Basic Auth, invite code, password prompt or IP allowlist** (`ops/timire-beta/deploy_timire_beta.sh:6-7`).
- Defaults to `RELEASE_VER=0.9.0-rc.7` (`:19`).
- Requires a release tarball, readable production env file and `pg_dump`; refuses to overwrite an existing frozen release (`:28-47`).
- Sources the protected env file without printing the database URI (`:49-52`).
- Creates a fresh release/config/native-PG-dump backup with `SHA256SUMS` verification before staging (`:57-69`).
- Stages into `current.next` parent directory and switches with an atomic `mv -Tf` (`:71-84`).
- Restarts only `kombi-empire-api.service`, checks the service and the correct local health path `/api/health` (`:86-91`).
- Prints the RC6 rollback symlink command and leaves Nginx/sibling sites untouched (`:94-95`).

A grep for `htpasswd|Basic Auth|0\.9\.0-rc\.2|IP allow|password prompt` returns only the explicit negative statement at `:7`. No credential or Basic Auth mechanism was introduced.

## 3. Fresh pre-RC7 RC6 + PostgreSQL backup

A fresh backup was created on the authorized host before any cutover. Remote backup script output is preserved in `docs/evidence/ke-ui1/logs/rc7_precutover_backup.txt`; the clean verification rerun is in `docs/evidence/ke-ui1/logs/rc7_precutover_backup_verify.txt`.

| Item | Evidence |
| --- | --- |
| Backup directory | `/var/backups/kombi-empire-beta/ke-rc7-precutover-20261130T101325Z` |
| Pre-cutover release | `/opt/kombi-empire/releases/0.9.0-rc.6` |
| Live manifest during backup | `0.9.0-rc.6 @ 87c0294`, client `42094779abc01b26686db07a77a8975c8794513273eebf0192f28502cc32e615`, schema `12` |
| Release snapshot | `current-release-rc6.tar.gz`, 34,520,601 bytes |
| Native DB dump | `kombi_empire_beta.dump`, 3,584,768 bytes, custom format |
| Restore verification | `pg_restore --list` succeeded; 60 archive entries |
| Configs | `timire.nginx.conf`, `kombi-empire-api.service.conf` |
| Integrity | `sha256sum -c SHA256SUMS` returned `OK` for all five artifacts |
| Post-backup live state | symlink still RC6; API `active` |

Recorded artifact hashes:

```text
fee22ba23173311902e454229b694a5070aa9b7912d18b44674d0d0c00e21b4b  current-release-rc6.tar.gz
920eb69525b4582e8dced10af8662ecf9af8f3f32e7573de36b616338955be03  timire.nginx.conf
308b96b33a12cef668b503b7f2602a02a1d93f5bade21fff3e818189071e0adb  kombi-empire-api.service.conf
f8742065800c1f866f10c718bfa005e32073b98f51f2aabc052ce481f15dd4d5  kombi_empire_beta.dump
3a11aeca0b2f935a62212a3fbe33a83cc13fe56e79d55bf75119b080b8e3e909  pg_restore_list.txt
```

The first piped SSH invocation completed all remote backup and hash-verification steps but returned shell exit `127` because PowerShell appended one stray CR byte after the remote script. This is a transport artifact, not a remote command failure: all five `sha256sum -c` checks printed `OK` in that same log. A clean verification-only rerun returned `PRE_RC7_BACKUP_VERIFY_EXIT=0` and `VERIFY_RESULT=PASS`, confirming the backup, unchanged RC6 symlink, active service and manifest identity. No secret or database URI was printed in either log.

## 4. Gate status after preparation

- Technical verification: **PASS** (round 4, recorded in `docs/reports/KE-UI1_VERIFICATION_REPORT.md`).
- PO visual acceptance: **Approved** 2026-11-30; not re-asked.
- Broader G10 unaided five-session validation: **PENDING**, honestly unchanged.
- Baseline tag: **present**.
- Deployment script: **remediated and pending re-audit**.
- Fresh RC6 + native DB backup: **created and hash-verified**.
- Deployment (historical end-of-preparation state, before the RC7 cutover): **BLOCKED** pending a clean RC7 commit, reconciled release manifest with `git.dirty:false`, and release-auditor `PASS` / `PROCEED WITH CUTOVER: YES`.

These were the gates at the end of preparation and were superseded by the later RC7 cutover. The live `/opt/kombi-empire/current` symlink now resolves to `0.9.0-rc.7`; no RC8 was required after direct browser verification confirmed the deployed KE-UI1 HUD.
