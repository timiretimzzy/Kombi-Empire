import * as THREE from 'three';

export type WorldPopupTone = 'cash' | 'dispatch' | 'highway' | 'warning' | 'upgrade';

interface ActiveWorldPopup {
  el: HTMLElement;
  worldPos: THREE.Vector3;
  ageSeconds: number;
  durationSeconds: number;
  risePx: number;
}

/**
 * KE-D13 Zero-Draw-Call 3D-to-2D World-Space Floating Feedback Overlay.
 * Projects live Harare operational events (+$18.00 fare collections, DISPATCHED!,
 * SEKE HWY departures, repairs, construction stamps) directly above 3D kombis and Central Rank.
 * Respects `prefers-reduced-motion` and enforces a strict active pool cap for 60 FPS mobile safety.
 */
export class WorldFeedbackOverlay {
  private readonly layer: HTMLElement;
  private readonly popups: ActiveWorldPopup[] = [];
  private readonly tempVec = new THREE.Vector3();
  private readonly maxConcurrentPopups = 14;
  private readonly reducedMotion: boolean;

  constructor(host: HTMLElement) {
    this.layer = document.createElement('div');
    this.layer.className = 'world-feedback-layer';
    this.layer.id = 'world-feedback-layer';
    this.layer.setAttribute('aria-hidden', 'true');
    host.appendChild(this.layer);

    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  public spawnAtWorldPos(params: {
    worldPos: THREE.Vector3;
    text: string;
    tone: WorldPopupTone;
    durationSeconds?: number;
  }): void {
    const { worldPos, text, tone, durationSeconds = 1.65 } = params;

    if (this.popups.length >= this.maxConcurrentPopups) {
      const oldest = this.popups.shift();
      oldest?.el.remove();
    }

    const el = document.createElement('div');
    el.className = `world-popup tone-${tone}`;
    el.textContent = text;
    this.layer.appendChild(el);

    this.popups.push({
      el,
      worldPos: worldPos.clone(),
      ageSeconds: 0,
      durationSeconds: this.reducedMotion ? Math.min(1.1, durationSeconds) : durationSeconds,
      risePx: this.reducedMotion ? 8 : 42,
    });
  }

  public update(
    dtSeconds: number,
    camera: THREE.Camera,
    viewportWidth: number,
    viewportHeight: number
  ): void {
    if (this.popups.length === 0) return;

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const p = this.popups[i];
      p.ageSeconds += dtSeconds;
      const t = p.ageSeconds / p.durationSeconds;

      if (t >= 1) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }

      this.tempVec.copy(p.worldPos).project(camera);
      const visible =
        this.tempVec.z >= -1 &&
        this.tempVec.z <= 1 &&
        this.tempVec.x >= -1.15 &&
        this.tempVec.x <= 1.15 &&
        this.tempVec.y >= -1.15 &&
        this.tempVec.y <= 1.15;

      if (!visible) {
        p.el.style.opacity = '0';
        continue;
      }

      const screenX = (this.tempVec.x * 0.5 + 0.5) * viewportWidth;
      const screenY = (-this.tempVec.y * 0.5 + 0.5) * viewportHeight - t * p.risePx;
      const opacity = t < 0.14 ? t / 0.14 : t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      const scale = this.reducedMotion ? 1 : t < 0.16 ? 0.86 + (t / 0.16) * 0.18 : 1.0;

      p.el.style.opacity = opacity.toFixed(3);
      p.el.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
    }
  }

  public clear(): void {
    for (const p of this.popups) {
      p.el.remove();
    }
    this.popups.length = 0;
  }
}
