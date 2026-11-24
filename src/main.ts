import './style.css';
import { createSaveSnapshot } from './game/persistence/serializer';
import {
  loadGameFromLocalStore,
  saveGameToLocalStore,
} from './game/persistence/storage';
import { IsometricCamera } from './game/rendering/camera';
import {
  HarareCityRenderer,
  type SelectionState,
} from './game/rendering/harareRenderer';
import { SimulationEngine } from './game/simulation/engine';
import type { SimSpeed } from './game/simulation/types';
import { GameHud } from './game/ui/hud';

export interface KombiPerfMetrics {
  fps: number;
  avgFrameMs: number;
  frameCount: number;
  lastTickMs: number;
}

declare global {
  interface Window {
    __KOMBI_PERF__?: KombiPerfMetrics;
    __KOMBI_APP__?: {
      engine: SimulationEngine;
      camera: IsometricCamera;
      selectVehicle: (id: string) => void;
      selectRank: () => void;
      getSelection: () => SelectionState;
      saveNow: () => Promise<void>;
    };
  }
}

class KombiEmpireApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly engine: SimulationEngine;
  private readonly camera: IsometricCamera;
  private readonly renderer: HarareCityRenderer;
  private readonly hud: GameHud;

  private selection: SelectionState = { kind: null, id: null };
  private hovered: SelectionState = { kind: null, id: null };
  private followingVehicleId: string | null = null;

  // Input tracking
  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDistance: number | null = null;
  private pressedKeys = new Set<string>();

  // Loop & performance tracking
  private lastFrameTime = performance.now();
  private elapsedSeconds = 0;
  private hudSyncAccumulator = 0;
  private frameTimesMs: number[] = [];
  private totalFrames = 0;
  private autosaveAccumulator = 0;

  constructor() {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    const hudRoot = document.getElementById('hud-root');
    if (!canvas || !hudRoot) {
      throw new Error('Required Kombi Empire DOM containers not found.');
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas rendering context.');
    }

    this.canvas = canvas;
    this.ctx = ctx;
    this.engine = new SimulationEngine();
    this.camera = new IsometricCamera(
      8.8,
      8.3,
      window.innerWidth < 768 ? 0.78 : 1.05
    );
    this.renderer = new HarareCityRenderer();

    this.hud = new GameHud(hudRoot, {
      onTogglePause: () => {
        this.engine.togglePause();
        this.forceHudUpdate();
      },
      onSetSpeed: (speed: SimSpeed) => {
        this.engine.setPaused(false);
        this.engine.setSpeed(speed);
        this.forceHudUpdate();
      },
      onZoomIn: () => this.camera.zoomByFactor(1.18),
      onZoomOut: () => this.camera.zoomByFactor(1 / 1.18),
      onResetCamera: () => {
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
        this.camera.resetView();
      },
      onSelectVehicle: (vehicleId, focusCamera = false) => {
        this.selectVehicle(vehicleId, focusCamera);
      },
      onSelectRank: (focusCamera = false) => {
        this.selectRank(focusCamera);
      },
      onClearSelection: () => {
        this.selection = { kind: null, id: null };
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
        this.forceHudUpdate();
      },
      onToggleFollowVehicle: (vehicleId) => {
        if (this.followingVehicleId === vehicleId) {
          this.followingVehicleId = null;
        } else {
          this.followingVehicleId = vehicleId;
        }
        this.hud.setFollowingVehicle(this.followingVehicleId);
        this.forceHudUpdate();
      },
      onSaveGame: () => this.saveGame(true),
    });

    this.handleResize();
    this.bindEvents();
    this.exposeTestHooks();
    void this.tryRestoreAutosave();
    this.forceHudUpdate();
    requestAnimationFrame(this.frameLoop);
  }

  private async tryRestoreAutosave(): Promise<void> {
    try {
      const saved = await loadGameFromLocalStore('autosave');
      if (saved) {
        this.engine.restoreFromState(saved);
        this.forceHudUpdate();
      }
    } catch {
      // Fresh state remains active if storage is empty or unavailable
    }
  }

  private async saveGame(showFeedback: boolean): Promise<void> {
    try {
      const snapshot = createSaveSnapshot(this.engine, 'autosave');
      const backend = await saveGameToLocalStore(snapshot);
      if (showFeedback) {
        this.hud.showToast(
          `Saved Day ${snapshot.clock.day} (${backend === 'indexeddb' ? 'IndexedDB' : 'Local Storage'})`
        );
      }
    } catch {
      if (showFeedback) {
        this.hud.showToast('Unable to save in this browser context');
      }
    }
  }

  private selectVehicle(vehicleId: string, focusCamera: boolean): void {
    const vehicle = this.engine.getVehicleById(vehicleId);
    if (!vehicle) return;
    this.selection = { kind: 'vehicle', id: vehicleId };
    if (focusCamera) {
      this.camera.focusOnGrid(vehicle.position.x, vehicle.position.y);
    }
    this.forceHudUpdate();
  }

  private selectRank(focusCamera: boolean): void {
    const rank = this.engine.getRank();
    this.selection = { kind: 'rank', id: rank.id };
    this.followingVehicleId = null;
    this.hud.setFollowingVehicle(null);
    if (focusCamera) {
      this.camera.focusOnGrid(rank.centerTile.x, rank.centerTile.y);
    }
    this.forceHudUpdate();
  }

  private forceHudUpdate(): void {
    this.hud.update(this.engine.getSnapshot(), this.selection);
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.setViewport(width, height);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);

    // Prevent browser context menu on right-drag pan
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Pointer pan, pinch-zoom, hover & object selection
    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else if (this.activePointers.size === 2) {
        this.isDragging = false;
        this.lastPinchDistance = this.getPinchDistance();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size === 2) {
        const dist = this.getPinchDistance();
        if (this.lastPinchDistance && dist > 10) {
          const factor = dist / this.lastPinchDistance;
          const mid = this.getPinchMidpoint();
          this.camera.zoomByFactor(factor, mid.x, mid.y);
        }
        this.lastPinchDistance = dist;
        return;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        if (
          Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 6
        ) {
          this.dragMoved = true;
          this.canvas.classList.add('dragging');
          if (this.followingVehicleId) {
            this.followingVehicleId = null;
            this.hud.setFollowingVehicle(null);
          }
        }
        if (this.dragMoved) {
          this.camera.panByScreenDelta(dx, dy);
        }
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else {
        const hit = this.renderer.hitTest(e.clientX, e.clientY);
        this.hovered = hit
          ? { kind: hit.kind, id: hit.id }
          : { kind: null, id: null };
        this.canvas.classList.toggle('pointer-hover', Boolean(hit));
      }
    });

    const handlePointerEnd = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDistance = null;
      }

      if (this.isDragging) {
        const wasClick = !this.dragMoved;
        this.isDragging = false;
        this.canvas.classList.remove('dragging');
        if (wasClick) {
          const hit = this.renderer.hitTest(e.clientX, e.clientY);
          if (hit?.kind === 'vehicle') {
            this.selectVehicle(hit.id, false);
          } else if (hit?.kind === 'rank') {
            this.selectRank(false);
          } else {
            this.selection = { kind: null, id: null };
            this.followingVehicleId = null;
            this.hud.setFollowingVehicle(null);
            this.forceHudUpdate();
          }
        }
      }
    };

    this.canvas.addEventListener('pointerup', handlePointerEnd);
    this.canvas.addEventListener('pointercancel', handlePointerEnd);

    // Smooth cursor-anchored mouse wheel zoom
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        this.camera.zoomByFactor(factor, e.clientX, e.clientY);
      },
      { passive: false }
    );

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      this.pressedKeys.add(e.code);

      if (e.code === 'Space') {
        e.preventDefault();
        this.engine.togglePause();
        this.forceHudUpdate();
      } else if (e.code === 'Digit1') {
        this.engine.setPaused(false);
        this.engine.setSpeed(1);
        this.forceHudUpdate();
      } else if (e.code === 'Digit2') {
        this.engine.setPaused(false);
        this.engine.setSpeed(2);
        this.forceHudUpdate();
      } else if (e.code === 'Digit3' || e.code === 'Digit4') {
        this.engine.setPaused(false);
        this.engine.setSpeed(4);
        this.forceHudUpdate();
      } else if (e.code === 'KeyR') {
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
        this.camera.resetView();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.pressedKeys.delete(e.code);
    });
  }

  private getPinchDistance(): number {
    const pts = [...this.activePointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  }

  private getPinchMidpoint(): { x: number; y: number } {
    const pts = [...this.activePointers.values()];
    return {
      x: (pts[0].x + pts[1].x) / 2,
      y: (pts[0].y + pts[1].y) / 2,
    };
  }

  private exposeTestHooks(): void {
    window.__KOMBI_PERF__ = {
      fps: 60,
      avgFrameMs: 16.6,
      frameCount: 0,
      lastTickMs: 0,
    };
    window.__KOMBI_APP__ = {
      engine: this.engine,
      camera: this.camera,
      selectVehicle: (id: string) => this.selectVehicle(id, true),
      selectRank: () => this.selectRank(true),
      getSelection: () => ({ ...this.selection }),
      saveNow: () => this.saveGame(false),
    };
  }

  private frameLoop = (now: number): void => {
    const rawDtMs = now - this.lastFrameTime;
    this.lastFrameTime = now;
    const dtSeconds = Math.max(0, Math.min(0.1, rawDtMs / 1000));
    this.elapsedSeconds += dtSeconds;

    // Keyboard WASD / Arrow smooth pan
    const panRate = 380 * dtSeconds;
    let panDx = 0;
    let panDy = 0;
    if (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft')) panDx -= panRate;
    if (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight')) panDx += panRate;
    if (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp')) panDy -= panRate;
    if (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown')) panDy += panRate;
    if (panDx !== 0 || panDy !== 0) {
      if (this.followingVehicleId) {
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
      }
      this.camera.panByVelocity(panDx, panDy);
    }

    // 1. Tick authoritative simulation
    const simStart = performance.now();
    this.engine.tick(dtSeconds);
    const simElapsedMs = performance.now() - simStart;

    // Optional follow-kombi camera lock
    if (this.followingVehicleId) {
      const target = this.engine.getVehicleById(this.followingVehicleId);
      if (target) {
        this.camera.focusOnGrid(target.position.x, target.position.y, false);
      }
    }

    this.camera.update(dtSeconds);

    // 2. Render Harare 2.5D Isometric Scene
    const snapshot = this.engine.getSnapshot();
    this.renderer.render(
      this.ctx,
      this.engine.map,
      snapshot,
      this.camera.getTransform(),
      this.selection,
      this.hovered,
      this.elapsedSeconds
    );

    // 3. Throttled HUD sync (~8 Hz) for zero DOM thrash
    this.hudSyncAccumulator += dtSeconds;
    if (this.hudSyncAccumulator >= 0.12) {
      this.hudSyncAccumulator = 0;
      this.hud.update(snapshot, this.selection);
    }

    // 4. Periodic background autosave (every 20s)
    this.autosaveAccumulator += dtSeconds;
    if (this.autosaveAccumulator >= 20) {
      this.autosaveAccumulator = 0;
      void this.saveGame(false);
    }

    // 5. Performance telemetry update
    this.totalFrames += 1;
    if (rawDtMs > 0 && rawDtMs < 250) {
      this.frameTimesMs.push(rawDtMs);
      if (this.frameTimesMs.length > 60) {
        this.frameTimesMs.shift();
      }
      const avgMs =
        this.frameTimesMs.reduce((a, b) => a + b, 0) / this.frameTimesMs.length;
      window.__KOMBI_PERF__ = {
        fps: Math.round(1000 / Math.max(1, avgMs)),
        avgFrameMs: Number(avgMs.toFixed(2)),
        frameCount: this.totalFrames,
        lastTickMs: Number(simElapsedMs.toFixed(3)),
      };
    }

    requestAnimationFrame(this.frameLoop);
  };
}

new KombiEmpireApp();
