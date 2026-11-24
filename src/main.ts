import './style.css';
import { createSaveSnapshot } from './game/persistence/serializer';
import {
  loadGameFromLocalStore,
  saveGameToLocalStore,
} from './game/persistence/storage';
import { HarareThreeScene } from './game/rendering/three/scene/harareThreeScene';
import type { SelectionState3D } from './game/rendering/three/selection/raycastSelector';
import { SimulationEngine } from './game/simulation/engine';
import type { SimSpeed } from './game/simulation/types';
import { GameHud } from './game/ui/hud';

export interface KombiPerfMetrics {
  fps: number;
  avgFrameMs: number;
  frameCount: number;
  lastTickMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

declare global {
  interface Window {
    __KOMBI_PERF__?: KombiPerfMetrics;
    __KOMBI_APP__?: {
      engine: SimulationEngine;
      threeScene: HarareThreeScene;
      isReady: () => boolean;
      selectVehicle: (id: string, focusCamera?: boolean) => void;
      selectRank: (focusCamera?: boolean) => void;
      clearSelection: () => void;
      getSelection: () => SelectionState3D;
      saveNow: () => Promise<void>;
      setCameraView: (x: number, y: number, z: number, zoom: number, azimuthDeg?: number) => void;
      focusKombiCloseUp: (vehicleId: string, zoom?: number, azimuthDeg?: number) => void;
      setTimeMinutes: (minuteOfDay: number) => void;
    };
  }
}

class KombiEmpireApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: SimulationEngine;
  private readonly threeScene: HarareThreeScene;
  private readonly hud: GameHud;

  private selection: SelectionState3D = { kind: null, id: null };
  private followingVehicleId: string | null = null;

  // Pointer & keyboard state
  private isDragging = false;
  private isRotating = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDistance: number | null = null;
  private pressedKeys = new Set<string>();

  // Loop & performance telemetry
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

    this.canvas = canvas;
    this.engine = new SimulationEngine();
    this.threeScene = new HarareThreeScene(canvas);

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
      onZoomIn: () => this.threeScene.cameraController.zoomByFactor(1.22),
      onZoomOut: () => this.threeScene.cameraController.zoomByFactor(1 / 1.22),
      onResetCamera: () => {
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
        this.threeScene.cameraController.resetView(window.innerWidth);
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
        this.followingVehicleId =
          this.followingVehicleId === vehicleId ? null : vehicleId;
        this.hud.setFollowingVehicle(this.followingVehicleId);
        this.forceHudUpdate();
      },
      onSaveGame: () => this.saveGame(true),
    });

    this.bindEvents();
    this.exposeTestHooks();
    this.forceHudUpdate();
    void this.bootAsync();
  }

  private async bootAsync(): Promise<void> {
    await this.tryRestoreAutosave();
    await this.threeScene.initialize(this.engine.map, this.engine.getSnapshot());
    document.getElementById('loading-overlay')?.classList.add('done');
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
      // Fresh state remains active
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
      this.threeScene.cameraController.focusOnGrid(
        vehicle.position.x,
        vehicle.position.y,
        false,
        Math.max(this.threeScene.cameraController.getTargetZoom(), 1.65)
      );
    }
    this.forceHudUpdate();
  }

  private selectRank(focusCamera: boolean): void {
    const rank = this.engine.getRank();
    this.selection = { kind: 'rank', id: rank.id };
    this.followingVehicleId = null;
    this.hud.setFollowingVehicle(null);
    if (focusCamera) {
      this.threeScene.cameraController.focusOnGrid(
        rank.centerTile.x,
        rank.centerTile.y,
        false,
        1.55
      );
    }
    this.forceHudUpdate();
  }

  private forceHudUpdate(): void {
    this.hud.update(this.engine.getSnapshot(), this.selection);
  }

  private handleResize = (): void => {
    this.threeScene.resize(window.innerWidth, window.innerHeight);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.isRotating = e.button === 2 || e.shiftKey;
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
          this.threeScene.cameraController.zoomByFactor(dist / this.lastPinchDistance);
        }
        this.lastPinchDistance = dist;
        return;
      }

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 6) {
          this.dragMoved = true;
          this.canvas.classList.add('dragging');
          if (this.followingVehicleId) {
            this.followingVehicleId = null;
            this.hud.setFollowingVehicle(null);
          }
        }
        if (this.dragMoved) {
          if (this.isRotating) {
            this.threeScene.cameraController.rotateByDegrees(-dx * 0.25);
          } else {
            this.threeScene.cameraController.panByScreenDelta(
              dx,
              dy,
              window.innerHeight
            );
          }
        }
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else if (this.threeScene.getReadyState()) {
        const hover = this.threeScene.pickAt(e.clientX, e.clientY);
        this.canvas.classList.toggle('pointer-hover', Boolean(hover.kind));
      }
    });

    const handlePointerEnd = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDistance = null;
      }

      if (this.isDragging) {
        const wasClick = !this.dragMoved && !this.isRotating;
        this.isDragging = false;
        this.isRotating = false;
        this.canvas.classList.remove('dragging');
        if (wasClick) {
          const hit = this.threeScene.pickAt(e.clientX, e.clientY);
          if (hit.kind === 'vehicle' && hit.id) {
            this.selectVehicle(hit.id, false);
          } else if (hit.kind === 'rank') {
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

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
        this.threeScene.cameraController.zoomByFactor(factor);
      },
      { passive: false }
    );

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
      } else if (e.code === 'KeyQ') {
        this.threeScene.cameraController.rotateByDegrees(-45);
      } else if (e.code === 'KeyE') {
        this.threeScene.cameraController.rotateByDegrees(45);
      } else if (e.code === 'KeyR') {
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
        this.threeScene.cameraController.resetView(window.innerWidth);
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

  private exposeTestHooks(): void {
    window.__KOMBI_PERF__ = {
      fps: 60,
      avgFrameMs: 16.6,
      frameCount: 0,
      lastTickMs: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
    };

    window.__KOMBI_APP__ = {
      engine: this.engine,
      threeScene: this.threeScene,
      isReady: () => this.threeScene.getReadyState(),
      selectVehicle: (id: string, focusCamera = true) =>
        this.selectVehicle(id, focusCamera),
      selectRank: (focusCamera = true) => this.selectRank(focusCamera),
      clearSelection: () => {
        this.selection = { kind: null, id: null };
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
        this.forceHudUpdate();
      },
      getSelection: () => ({ ...this.selection }),
      saveNow: () => this.saveGame(false),
      setCameraView: (x, y, z, zoom, azimuthDeg) => {
        this.followingVehicleId = null;
        this.threeScene.cameraController.focusOnWorld(x, y, z, zoom, azimuthDeg, true);
      },
      focusKombiCloseUp: (vehicleId, zoom = 3.6, azimuthDeg = 38) => {
        const pos = this.threeScene.getKombiWorldPosition(vehicleId);
        if (pos) {
          this.threeScene.cameraController.focusOnWorld(
            pos.x,
            1.1,
            pos.z,
            zoom,
            azimuthDeg,
            true
          );
        }
      },
      setTimeMinutes: (minuteOfDay: number) => {
        const cur = this.engine.getClock().getState();
        this.engine.getClock().setState({ ...cur, minuteOfDay });
        this.forceHudUpdate();
      },
    };
  }

  private frameLoop = (now: number): void => {
    const rawDtMs = now - this.lastFrameTime;
    this.lastFrameTime = now;
    const dtSeconds = Math.max(0, Math.min(0.1, rawDtMs / 1000));
    this.elapsedSeconds += dtSeconds;

    // Keyboard WASD / Arrow smooth pan
    const panRate = 24 * dtSeconds;
    let rightDelta = 0;
    let forwardDelta = 0;
    if (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft')) rightDelta -= panRate;
    if (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight')) rightDelta += panRate;
    if (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp')) forwardDelta += panRate;
    if (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown')) forwardDelta -= panRate;
    if (rightDelta !== 0 || forwardDelta !== 0) {
      if (this.followingVehicleId) {
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
      }
      this.threeScene.cameraController.panByAxes(rightDelta, forwardDelta);
    }

    // 1. Tick authoritative pure TypeScript simulation
    const simStart = performance.now();
    this.engine.tick(dtSeconds);
    const simElapsedMs = performance.now() - simStart;

    if (this.followingVehicleId) {
      const target = this.engine.getVehicleById(this.followingVehicleId);
      if (target) {
        this.threeScene.cameraController.focusOnGrid(
          target.position.x,
          target.position.y,
          false
        );
      }
    }

    // 2. Render Three.js Stylized 3D World
    const snapshot = this.engine.getSnapshot();
    this.threeScene.renderFrame(snapshot, this.selection, dtSeconds, this.elapsedSeconds);

    // 3. Throttled HUD sync (~8 Hz)
    this.hudSyncAccumulator += dtSeconds;
    if (this.hudSyncAccumulator >= 0.12) {
      this.hudSyncAccumulator = 0;
      this.hud.update(snapshot, this.selection);
    }

    // 4. Periodic autosave (every 20s)
    this.autosaveAccumulator += dtSeconds;
    if (this.autosaveAccumulator >= 20) {
      this.autosaveAccumulator = 0;
      void this.saveGame(false);
    }

    // 5. Real WebGL Performance & Memory Telemetry
    this.totalFrames += 1;
    if (rawDtMs > 0 && rawDtMs < 250) {
      this.frameTimesMs.push(rawDtMs);
      if (this.frameTimesMs.length > 60) {
        this.frameTimesMs.shift();
      }
      const avgMs =
        this.frameTimesMs.reduce((a, b) => a + b, 0) / this.frameTimesMs.length;
      const info = this.threeScene.renderer.info;
      window.__KOMBI_PERF__ = {
        fps: Math.round(1000 / Math.max(1, avgMs)),
        avgFrameMs: Number(avgMs.toFixed(2)),
        frameCount: this.totalFrames,
        lastTickMs: Number(simElapsedMs.toFixed(3)),
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      };
    }

    requestAnimationFrame(this.frameLoop);
  };
}

new KombiEmpireApp();
