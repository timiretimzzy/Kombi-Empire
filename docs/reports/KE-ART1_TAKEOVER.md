# KE-ART1 Takeover — RC8 Deployment and Beta Testing

## Product Owner Action

Open the public beta after RC8 deployment:

- Landing: `https://timire.co.zw/kombi-empire/`
- Play: `https://timire.co.zw/kombi-empire/play/`
- Health: `https://timire.co.zw/kombi-empire/api/health`
- Manifest: `https://timire.co.zw/kombi-empire/build-manifest.json`

Use a fresh browser profile/session for the first check. At desktop and mobile viewports, enter a campaign, enter Open-World Driving Mode, and confirm the loading kombi, brand typography, and mobile touch controls.

## Completed

- Licensed display identity and original Canvas 2D brand mark implemented.
- Blender-authored loading kombi implemented.
- Loading preview uses the existing game renderer and a temporary render target, with no second `THREE.WebGLRenderer`.
- Optional loading GLB requests are aborted after the one-second grace period and preview teardown.
- Late successful GLB responses dispose loaded model resources defensively.
- SVG game UI/assets guard passed.
- TypeScript client/server typecheck passed.
- Production subpath build produced successfully.
- Targeted Chromium loading cancellation and late-response disposal tests passed.
- Public live RC7 was verified as anonymously accessible without Basic Auth.
- RC7 rollback backup and RC6/RC7 release evidence remain preserved.

## Remaining / Not Claimed

- The latest recorded full Vitest suite remains failed and is not a green gate; the exact prior result was 9 failed, 214 passed, 8 skipped across 49 files.
- The latest combined desktop/mobile KE-ART1 Chromium flow had harness/assertion failures; it is not claimed as a clean pass.
- Browser/Firefox parity and uncoached human testing remain pending.
- Full PostgreSQL restore-drill history remains pending.
- Deployment and live-browser evidence will be recorded only after the RC8 cutover succeeds.

## Rollback

The deployment script preserves the active RC7 release and creates a fresh pre-cutover release/NGINX/service/PostgreSQL backup. If RC8 fails:

```bash
sudo ln -sfn /opt/kombi-empire/releases/0.9.0-rc.7 /opt/kombi-empire/current.next
sudo mv -Tf /opt/kombi-empire/current.next /opt/kombi-empire/current
sudo systemctl restart kombi-empire-api.service
```
