import type {
  DrivingSessionSummary,
  HarareDrivingSession,
} from '../driving/drivingSession';
import type { DrivingInputController } from '../driving/drivingInput';
import type { DrivingAssistMode } from '../driving/vehiclePhysics';
import type { DrivingCameraMode } from '../rendering/three/driving/harareDrivingScene';
import type { SimulationSnapshot } from '../simulation/engine';
import { getActiveOnboardingStep } from '../simulation/onboardingGuide';
import {
  getHarareRoadSegmentsInRect,
  HARARE_OPEN_WORLD,
} from '../world/harareOpenWorldMap';
import {
  GREATER_HARARE_DISTRICTS,
  type MetropolitanDistrictId,
} from '../world/metropolitanHarare';
import {
  loadDrivingUiPreferences,
  saveDrivingUiPreferences,
  type DrivingUiPreferences,
  type MinimapOrientationMode,
} from './drivingPreferences';

/**
 * Kombi Empire — Clean 3-Tier Open-World Driving HUD (KE-PLAY1 / KE-VD1)
 * ----------------------------------------------------------------------
 * Visual Hierarchy:
 *   1. Always Visible: Compact Turn-by-Turn GPS + Passenger Destination strip,
 *      Heading-Up GPS Minimap (matching windshield left/right), compact speed/gear/fuel/pax cluster.
 *   2. On-Demand: Map & Routes drawer (`[M]`), Controls & Driving Assist drawer (`[?]`), Camera (`[C]`), Manage (`[Tab]`).
 *   3. Hidden Unless Relevant: Wrong-Way alert, Stop/Board/Drop-off prompt, auto-fading toast,
 *      and concise First-Shift Next Objective bar (auto-hidden once completed or skipped).
 */

export interface DrivingHudCallbacks {
  onExitDriving: () => void;
  onCycleCamera: () => void;
  onInteract: () => void;
  onRecover: () => void;
  onToggleLights: () => void;
  onToggleEngine: () => void;
  onSelectMission: (missionId: string) => void;
  onRetryContract?: () => void;
  onJumpDistrict: (districtId: MetropolitanDistrictId) => void;
  onUpdateDrivingAssist?: (prefs: DrivingUiPreferences) => void;
  onSkipOnboarding?: () => void;
  onRestartOnboarding?: () => void;
}

export class DrivingHud {
  private readonly root: HTMLDivElement;
  private readonly callbacks: DrivingHudCallbacks;
  private readonly input: DrivingInputController;
  private prefs: DrivingUiPreferences;

  private readonly elSpeedLimit: HTMLElement;
  private readonly elTurnIcon: HTMLElement;
  private readonly elTurnHeadline: HTMLElement;
  private readonly elTurnSubline: HTMLElement;
  private readonly elRoadPill: HTMLElement;
  private readonly elPaxDestPill: HTMLElement;
  private readonly elCash: HTMLElement;
  private readonly elClock: HTMLElement;
  private readonly elCamLabel: HTMLElement;
  private readonly elContract: HTMLElement;
  private readonly elWrongWay: HTMLElement;
  private readonly elObjectiveStrip: HTMLElement;
  private readonly elObjectiveText: HTMLElement;
  private readonly elToast: HTMLElement;

  private readonly elDrawer: HTMLElement;
  private readonly elDrawerMissions: HTMLElement;
  private readonly elDrawerDistricts: HTMLElement;
  private readonly elControlsDrawer: HTMLElement;
  private readonly elSensValue: HTMLElement;
  private readonly elSensSlider: HTMLInputElement;

  private readonly elPromptWrap: HTMLElement;
  private readonly elPromptTitle: HTMLElement;
  private readonly elPromptDetail: HTMLElement;
  private readonly elPromptBtn: HTMLButtonElement;

  private readonly elSpeedVal: HTMLElement;
  private readonly elGearVal: HTMLElement;
  private readonly elRpmFill: HTMLElement;
  private readonly elFuelFill: HTMLElement;
  private readonly elFuelVal: HTMLElement;
  private readonly elCondFill: HTMLElement;
  private readonly elCondVal: HTMLElement;
  private readonly elPaxVal: HTMLElement;
  private readonly elVehName: HTMLElement;
  private readonly elIndL: HTMLElement;
  private readonly elIndR: HTMLElement;
  private readonly elLightsTag: HTMLElement;
  private readonly elEngineTag: HTMLElement;

  private readonly minimapCanvas: HTMLCanvasElement;
  private readonly minimapCtx: CanvasRenderingContext2D | null;
  private readonly elMinimapModeBtn: HTMLButtonElement;

  private lastToastText = '';
  private toastHideTimer: number | null = null;
  private drawerOpen = false;
  private controlsOpen = false;
  private lastDrawerSignature = '';

  constructor(
    container: HTMLElement,
    input: DrivingInputController,
    callbacks: DrivingHudCallbacks
  ) {
    this.input = input;
    this.callbacks = callbacks;
    this.prefs = loadDrivingUiPreferences();

    this.root = document.createElement('div');
    this.root.id = 'driving-hud';
    this.root.className = 'driving-hud hidden';
    this.root.innerHTML = `
      <div class="drv-top-stack">
        <div class="drv-topbar">
          <div class="drv-nav-card" data-testid="drv-nav-card">
            <div class="drv-speed-limit" data-drv="speed-limit">50</div>
            <div class="drv-turn-badge" data-drv="turn-icon" aria-hidden="true">↑</div>
            <div class="drv-gps-meta">
              <div class="drv-turn-headline" data-drv="turn-headline" data-testid="drv-turn-headline">Follow the amber GPS route</div>
              <div class="drv-turn-subline" data-drv="turn-subline">Harare CBD</div>
            </div>
            <div class="drv-gps-divider"></div>
            <div class="drv-road-col">
              <div class="drv-road-pill" data-drv="road-pill">Nelson Mandela Ave · Harare CBD</div>
              <div class="drv-pax-dest hidden" data-drv="pax-dest" data-testid="drv-pax-dest"></div>
            </div>
          </div>

          <div class="drv-top-actions">
            <div class="drv-money-chip">
              <span data-drv="cash">US$0</span>
              <small data-drv="clock">DAY 1 · 06:00</small>
            </div>
            <button type="button" class="drv-btn" data-testid="btn-drv-missions" data-action="missions" title="Harare Map & Routes [M]">
              MAP
            </button>
            <button type="button" class="drv-btn" data-testid="btn-drv-camera" data-action="camera" title="Switch Camera [C]">
              <span data-drv="cam-label">CHASE</span>
            </button>
            <button type="button" class="drv-btn" data-testid="btn-drv-controls" data-action="controls" title="Controls & Driving Assist [?]">
              CONTROLS
            </button>
            <button type="button" class="drv-btn drv-btn-amber" data-testid="btn-exit-driving" data-action="exit" title="Return to Management Mode [Tab]">
              MANAGE
            </button>
          </div>
        </div>

        <div class="drv-status-strip">
          <div class="drv-objective-strip hidden" data-drv="objective-strip" data-testid="drv-objective-strip">
            <span class="drv-obj-dot" aria-hidden="true"></span>
            <span class="drv-obj-text" data-drv="objective-text"></span>
            <button type="button" class="drv-obj-hide" data-action="skip-onboarding" title="Hide first-shift guide">Hide</button>
          </div>
          <div class="drv-contract-pill hidden" data-drv="contract"></div>
          <div class="drv-wrong-way hidden" data-drv="wrong-way">
            ⚠ WRONG WAY — ONE-WAY STREET · TURN AROUND
          </div>
        </div>
      </div>

      <div class="drv-toast" data-drv="toast" role="status" aria-live="polite"></div>

      <div class="drv-drawer hidden" data-drv="drawer" data-testid="drv-map-drawer">
        <div class="drv-drawer-head">
          <strong>HARARE MAP &amp; ROUTES</strong>
          <button type="button" class="drv-btn" data-action="close-drawer">CLOSE</button>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">DRIVER SKILLS</div>
          <div class="drv-mastery-strip" data-drv="drawer-mastery"></div>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">AVAILABLE HARARE RUNS</div>
          <div class="drv-drawer-list" data-drv="drawer-missions"></div>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">QUICK DISPATCH TO DISTRICT</div>
          <div class="drv-district-grid" data-drv="drawer-districts"></div>
        </div>
      </div>

      <div class="drv-drawer drv-controls-drawer hidden" data-drv="controls-drawer" data-testid="drv-controls-drawer">
        <div class="drv-drawer-head">
          <strong>CONTROLS &amp; DRIVING ASSIST</strong>
          <button type="button" class="drv-btn" data-action="close-controls">CLOSE</button>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">DRIVING ASSIST</div>
          <div class="drv-assist-row">
            <button type="button" class="drv-btn ${this.prefs.assistMode === 'assisted' ? 'drv-btn-amber' : ''}" data-action="assist-mode" data-assist-mode="assisted" data-testid="btn-assist-assisted">
              Assisted (Recommended)
            </button>
            <button type="button" class="drv-btn ${this.prefs.assistMode === 'standard' ? 'drv-btn-amber' : ''}" data-action="assist-mode" data-assist-mode="standard" data-testid="btn-assist-standard">
              Standard
            </button>
          </div>
          <p class="drv-assist-note">Assisted smooths keyboard steering, stabilizes straight avenues, and cushions curbs while keeping H100, H200, and Quantum handling distinct.</p>
          <label class="drv-sens-row">
            <span>Steering Sensitivity</span>
            <input type="range" min="60" max="140" step="5" value="${Math.round(this.prefs.steeringSensitivity * 100)}" data-drv="sens-slider" data-testid="slider-steer-sensitivity" />
            <b data-drv="sens-value">${Math.round(this.prefs.steeringSensitivity * 100)}%</b>
          </label>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">VEHICLE TOOLS</div>
          <div class="drv-assist-row">
            <button type="button" class="drv-btn" data-testid="btn-drv-lights" data-action="lights">Headlights [L]</button>
            <button type="button" class="drv-btn" data-testid="btn-drv-recover" data-action="recover">Recover to Road [R]</button>
            <button type="button" class="drv-btn" data-action="restart-onboarding">Show First-Shift Guide</button>
          </div>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">KEYBOARD &amp; TOUCH CONTROLS</div>
          <div class="drv-controls-grid">
            <span><b>W / S or ↑ / ↓</b> Accelerate, Brake &amp; Reverse</span>
            <span><b>A / D or ← / →</b> Steer Left / Right</span>
            <span><b>Space</b> Handbrake</span>
            <span><b>E / Enter</b> Board, Drop Off, Refuel or Repair</span>
            <span><b>C</b> Switch Camera View</span>
            <span><b>M</b> Harare Map &amp; Runs</span>
            <span><b>R</b> Recover onto Nearest Lane</span>
            <span><b>L / H / F</b> Lights / Horn / Engine</span>
            <span><b>Q / X / Z</b> Left / Right / Hazard Indicators</span>
            <span><b>Tab / Esc</b> Return to Management Mode</span>
          </div>
        </div>
      </div>

      <div class="drv-bottom-stack">
        <div class="drv-prompt hidden" data-drv="prompt-wrap" data-testid="drv-prompt">
          <div class="drv-prompt-text">
            <strong data-drv="prompt-title">Harare Central Rank</strong>
            <span data-drv="prompt-detail">Press [E] to board passengers</span>
          </div>
          <button type="button" class="drv-btn drv-btn-amber" data-testid="btn-drv-interact" data-drv="prompt-btn">
            BOARD / DROP OFF [E]
          </button>
        </div>

        <div class="drv-bottom-row">
          <div class="drv-minimap-wrap" data-testid="drv-minimap-wrap">
            <canvas width="168" height="168" data-drv="minimap"></canvas>
            <div class="drv-minimap-foot">
              <span>KEEP LEFT</span>
              <button type="button" class="drv-minimap-toggle" data-action="toggle-minimap-mode" data-drv="minimap-mode-btn" data-testid="btn-minimap-mode">
                ${this.prefs.minimapMode === 'heading_up' ? 'HDG UP' : 'NORTH UP'}
              </button>
            </div>
          </div>

          <div class="drv-cluster">
            <div class="drv-cluster-head">
              <span class="drv-veh-name" data-drv="veh-name">First Light</span>
              <div class="drv-flags">
                <span class="drv-ind" data-drv="ind-l">◄</span>
                <span class="drv-tag" data-drv="lights-tag" title="Headlights [L]">LIGHTS</span>
                <span class="drv-tag active" data-drv="engine-tag" title="Engine [F]">ENG</span>
                <span class="drv-ind" data-drv="ind-r">►</span>
              </div>
            </div>
            <div class="drv-speed-row">
              <div class="drv-speed-num" data-drv="speed-val">0</div>
              <div class="drv-speed-unit">KM/H</div>
              <div class="drv-gear-badge" data-drv="gear-val">N</div>
            </div>
            <div class="drv-rpm-track"><div class="drv-rpm-fill" data-drv="rpm-fill"></div></div>
            <div class="drv-gauges">
              <div class="drv-gauge">
                <div class="drv-gauge-lbl"><span>FUEL</span><b data-drv="fuel-val">0L</b></div>
                <div class="drv-bar"><div class="drv-bar-fill fuel" data-drv="fuel-fill"></div></div>
              </div>
              <div class="drv-gauge">
                <div class="drv-gauge-lbl"><span>COND</span><b data-drv="cond-val">100%</b></div>
                <div class="drv-bar"><div class="drv-bar-fill cond" data-drv="cond-fill"></div></div>
              </div>
              <div class="drv-pax-pill">
                <span>PAX</span>
                <b data-drv="pax-val">0/15</b>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="drv-touch-controls" data-testid="driving-touch-controls">
        <div class="drv-touch-steer">
          <button type="button" class="drv-touch-btn" data-touch="left" aria-label="Steer Left">◄</button>
          <button type="button" class="drv-touch-btn" data-touch="right" aria-label="Steer Right">►</button>
        </div>
        <div class="drv-touch-pedals">
          <button type="button" class="drv-touch-btn drv-touch-horn" data-touch="horn" aria-label="Horn">HORN</button>
          <button type="button" class="drv-touch-btn drv-touch-hb" data-touch="handbrake" aria-label="Handbrake">PARK</button>
          <button type="button" class="drv-touch-btn drv-touch-brake" data-touch="brake" aria-label="Brake or Reverse">BRAKE</button>
          <button type="button" class="drv-touch-btn drv-touch-gas" data-touch="gas" aria-label="Accelerate">GAS</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    const q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
    this.elSpeedLimit = q('[data-drv="speed-limit"]');
    this.elTurnIcon = q('[data-drv="turn-icon"]');
    this.elTurnHeadline = q('[data-drv="turn-headline"]');
    this.elTurnSubline = q('[data-drv="turn-subline"]');
    this.elRoadPill = q('[data-drv="road-pill"]');
    this.elPaxDestPill = q('[data-drv="pax-dest"]');
    this.elCash = q('[data-drv="cash"]');
    this.elClock = q('[data-drv="clock"]');
    this.elCamLabel = q('[data-drv="cam-label"]');
    this.elContract = q('[data-drv="contract"]');
    this.elWrongWay = q('[data-drv="wrong-way"]');
    this.elObjectiveStrip = q('[data-drv="objective-strip"]');
    this.elObjectiveText = q('[data-drv="objective-text"]');
    this.elToast = q('[data-drv="toast"]');

    this.elDrawer = q('[data-drv="drawer"]');
    this.elDrawerMissions = q('[data-drv="drawer-missions"]');
    this.elDrawerDistricts = q('[data-drv="drawer-districts"]');
    this.elControlsDrawer = q('[data-drv="controls-drawer"]');
    this.elSensValue = q('[data-drv="sens-value"]');
    this.elSensSlider = q<HTMLInputElement>('[data-drv="sens-slider"]');

    this.elPromptWrap = q('[data-drv="prompt-wrap"]');
    this.elPromptTitle = q('[data-drv="prompt-title"]');
    this.elPromptDetail = q('[data-drv="prompt-detail"]');
    this.elPromptBtn = q<HTMLButtonElement>('[data-drv="prompt-btn"]');

    this.elSpeedVal = q('[data-drv="speed-val"]');
    this.elGearVal = q('[data-drv="gear-val"]');
    this.elRpmFill = q('[data-drv="rpm-fill"]');
    this.elFuelFill = q('[data-drv="fuel-fill"]');
    this.elFuelVal = q('[data-drv="fuel-val"]');
    this.elCondFill = q('[data-drv="cond-fill"]');
    this.elCondVal = q('[data-drv="cond-val"]');
    this.elPaxVal = q('[data-drv="pax-val"]');
    this.elVehName = q('[data-drv="veh-name"]');
    this.elIndL = q('[data-drv="ind-l"]');
    this.elIndR = q('[data-drv="ind-r"]');
    this.elLightsTag = q('[data-drv="lights-tag"]');
    this.elEngineTag = q('[data-drv="engine-tag"]');

    this.minimapCanvas = q<HTMLCanvasElement>('[data-drv="minimap"]');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.elMinimapModeBtn = q<HTMLButtonElement>('[data-drv="minimap-mode-btn"]');

    this.wireActions();
  }

  public getPreferences(): DrivingUiPreferences {
    return { ...this.prefs };
  }

  public toggleMapDrawer(): void {
    this.controlsOpen = false;
    this.elControlsDrawer.classList.add('hidden');
    this.drawerOpen = !this.drawerOpen;
    this.elDrawer.classList.toggle('hidden', !this.drawerOpen);
    this.lastDrawerSignature = '';
  }

  public toggleControlsDrawer(): void {
    this.drawerOpen = false;
    this.elDrawer.classList.add('hidden');
    this.controlsOpen = !this.controlsOpen;
    this.elControlsDrawer.classList.toggle('hidden', !this.controlsOpen);
  }

  public closeOpenDrawersIfAny(): boolean {
    if (!this.drawerOpen && !this.controlsOpen) return false;
    this.drawerOpen = false;
    this.controlsOpen = false;
    this.elDrawer.classList.add('hidden');
    this.elControlsDrawer.classList.add('hidden');
    return true;
  }

  private applyAssistButtons(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-assist-mode]').forEach((b) => {
      const m = b.dataset.assistMode as DrivingAssistMode;
      b.classList.toggle('drv-btn-amber', m === this.prefs.assistMode);
    });
  }

  private wireActions(): void {
    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!btn) return;
      switch (btn.dataset.action) {
        case 'exit':
          this.closeOpenDrawersIfAny();
          this.callbacks.onExitDriving();
          break;
        case 'camera':
          this.callbacks.onCycleCamera();
          break;
        case 'lights':
          this.callbacks.onToggleLights();
          break;
        case 'recover':
          this.callbacks.onRecover();
          break;
        case 'missions':
          this.toggleMapDrawer();
          break;
        case 'controls':
          this.toggleControlsDrawer();
          break;
        case 'close-drawer':
          this.drawerOpen = false;
          this.elDrawer.classList.add('hidden');
          break;
        case 'close-controls':
          this.controlsOpen = false;
          this.elControlsDrawer.classList.add('hidden');
          break;
        case 'assist-mode': {
          const mode = btn.dataset.assistMode as DrivingAssistMode | undefined;
          if (mode === 'assisted' || mode === 'standard') {
            this.prefs = { ...this.prefs, assistMode: mode };
            saveDrivingUiPreferences(this.prefs);
            this.applyAssistButtons();
            this.callbacks.onUpdateDrivingAssist?.({ ...this.prefs });
          }
          break;
        }
        case 'toggle-minimap-mode': {
          const nextMode: MinimapOrientationMode =
            this.prefs.minimapMode === 'heading_up' ? 'north_up' : 'heading_up';
          this.prefs = { ...this.prefs, minimapMode: nextMode };
          saveDrivingUiPreferences(this.prefs);
          this.elMinimapModeBtn.textContent = nextMode === 'heading_up' ? 'HDG UP' : 'NORTH UP';
          this.lastMinimapUpdateMs = 0;
          break;
        }
        case 'skip-onboarding':
          this.callbacks.onSkipOnboarding?.();
          break;
        case 'restart-onboarding':
          this.callbacks.onRestartOnboarding?.();
          this.controlsOpen = false;
          this.elControlsDrawer.classList.add('hidden');
          break;
        case 'select-mission': {
          const mid = btn.dataset.missionId;
          if (mid) {
            this.callbacks.onSelectMission(mid);
            this.drawerOpen = false;
            this.elDrawer.classList.add('hidden');
          }
          break;
        }
        case 'retry-contract': {
          this.callbacks.onRetryContract?.();
          break;
        }
        case 'jump-district': {
          const did = btn.dataset.districtId as MetropolitanDistrictId | undefined;
          if (did) {
            this.callbacks.onJumpDistrict(did);
            this.drawerOpen = false;
            this.elDrawer.classList.add('hidden');
          }
          break;
        }
      }
    });

    this.elSensSlider.addEventListener('input', () => {
      const pct = Number(this.elSensSlider.value);
      const sens = Math.max(0.6, Math.min(1.4, pct / 100));
      this.elSensValue.textContent = `${Math.round(sens * 100)}%`;
      this.prefs = { ...this.prefs, steeringSensitivity: Number(sens.toFixed(2)) };
      saveDrivingUiPreferences(this.prefs);
      this.callbacks.onUpdateDrivingAssist?.({ ...this.prefs });
    });

    this.elPromptBtn.addEventListener('click', () => this.callbacks.onInteract());
    this.elEngineTag.addEventListener('click', () => this.callbacks.onToggleEngine());
    this.elLightsTag.addEventListener('click', () => this.callbacks.onToggleLights());

    const bindHold = (selector: string, onDown: () => void, onUp: () => void) => {
      const el = this.root.querySelector<HTMLElement>(selector);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.classList.add('pressed');
        onDown();
      });
      const release = () => {
        el.classList.remove('pressed');
        onUp();
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    };

    bindHold('[data-touch="left"]', () => this.input.setTouchSteer(1), () => this.input.setTouchSteer(0));
    bindHold('[data-touch="right"]', () => this.input.setTouchSteer(-1), () => this.input.setTouchSteer(0));
    bindHold('[data-touch="gas"]', () => this.input.setTouchThrottle(1), () => this.input.setTouchThrottle(0));
    bindHold('[data-touch="brake"]', () => this.input.setTouchBrake(1), () => this.input.setTouchBrake(0));
    bindHold('[data-touch="handbrake"]', () => this.input.setTouchHandbrake(true), () => this.input.setTouchHandbrake(false));
    bindHold('[data-touch="horn"]', () => this.input.setTouchHorn(true), () => this.input.setTouchHorn(false));
  }

  public setVisible(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
    if (!visible) {
      this.closeOpenDrawersIfAny();
    } else {
      this.lastHudSignature = '';
      this.lastMinimapUpdateMs = 0;
    }
  }

  private lastHudUpdateMs = 0;
  private lastMinimapUpdateMs = 0;
  private lastHudSignature = '';

  public update(
    session: HarareDrivingSession,
    snapshot: SimulationSnapshot,
    cameraMode: DrivingCameraMode
  ): void {
    const now = performance.now();
    // Throttle DOM cluster mutations to ~12 Hz (80 ms) so Driving Mode never triggers 60 Hz DOM reflows!
    if (now - this.lastHudUpdateMs >= 80) {
      this.lastHudUpdateMs = now;
      this.updateDomElements(session, snapshot, cameraMode);
    }
    // Throttle 2D canvas minimap redraw to ~8 Hz (125 ms) — smooth Heading-Up rotation with tiny CPU cost
    if (now - this.lastMinimapUpdateMs >= 125) {
      this.lastMinimapUpdateMs = now;
      this.drawMinimap(session);
    }
  }

  private showAutoFadingToast(text: string): void {
    this.elToast.textContent = text;
    this.elToast.classList.add('visible');
    if (this.toastHideTimer !== null) {
      window.clearTimeout(this.toastHideTimer);
    }
    this.toastHideTimer = window.setTimeout(() => {
      this.elToast.classList.remove('visible');
    }, 3600);
  }

  private updateDomElements(
    session: HarareDrivingSession,
    snapshot: SimulationSnapshot,
    cameraMode: DrivingCameraMode
  ): void {
    const summary: DrivingSessionSummary = session.getSummary();
    const phys = session.physics;
    const veh = session.getVehicle();
    const g = summary.guidance;
    const trip = summary.activePassengerTrip;
    const nextStep = getActiveOnboardingStep(snapshot.onboardingGuide, {
      pickupName: 'Harare Central Rank',
      destinationName: trip?.destinationName ?? summary.navTargetName,
      inDrivingMode: true,
    });

    const sig = `${Math.round(phys.speedKmh)}|${phys.gear}|${Math.round(phys.rpm / 120)}|${Math.round(veh.fuelLevelLitres)}|${Math.round(veh.condition)}|${veh.passengersOnBoard}|${Math.round(snapshot.company.finances.cash)}|${Math.floor(snapshot.clock.minuteOfDay)}|${cameraMode}|${summary.roadName}|${g.headline}|${g.subline}|${trip?.destinationPoiId ?? ''}:${trip?.passengerCount ?? 0}|${summary.wrongWay}|${summary.nearbyPrompt?.label ?? ''}:${summary.nearbyPrompt?.canExecute ?? false}|${summary.activeContract?.id ?? ''}:${summary.activeContract?.failedReason ?? ''}|${summary.lastNotification ?? ''}|${this.drawerOpen}|${this.controlsOpen}|${phys.headlightsOn}|${phys.engineRunning}|${phys.indicatorLeft}|${phys.indicatorRight}|${phys.hazardsOn}|${nextStep?.id ?? 'done'}`;
    if (sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    // 1. Always-visible Turn-by-Turn GPS & Road header
    this.elSpeedLimit.textContent = String(phys.speedLimitKmh);
    this.elSpeedLimit.classList.toggle('overspeed', phys.speedKmh > phys.speedLimitKmh + 8);
    this.elTurnIcon.textContent = g.icon;
    this.elTurnHeadline.textContent = g.headline;
    this.elTurnSubline.textContent = g.subline || summary.navTargetName;

    const onewayTag = summary.oneway ? ' · One-Way' : '';
    this.elRoadPill.textContent = `${summary.roadName} · ${summary.districtName}${onewayTag}`;

    if (trip) {
      this.elPaxDestPill.textContent = `${trip.passengerCount} pax → ${trip.destinationName}`;
      this.elPaxDestPill.classList.remove('hidden');
    } else {
      this.elPaxDestPill.classList.add('hidden');
    }

    this.elWrongWay.classList.toggle('hidden', !summary.wrongWay);

    // Compact single-line Next Objective guide (hidden once completed or skipped)
    if (nextStep && !snapshot.onboardingGuide.minimized) {
      this.elObjectiveText.textContent = `Step ${nextStep.stepNumber}/${nextStep.totalSteps}: ${nextStep.title} — ${nextStep.hint}`;
      this.elObjectiveStrip.classList.remove('hidden');
    } else {
      this.elObjectiveStrip.classList.add('hidden');
    }

    // Only surface contract pill when a contract has failed (needs Retry/Switch) OR is timed/special
    if (summary.activeContract && !summary.activeContract.completed) {
      const c = summary.activeContract;
      if (c.failedReason) {
        this.elContract.className = 'drv-contract-pill drv-contract-failed';
        this.elContract.innerHTML = `
          <span>Run Failed: ${c.failedReason}</span>
          <button type="button" class="drv-pill-retry" data-action="retry-contract">RETRY</button>
          <button type="button" class="drv-pill-retry" data-action="missions">SWITCH</button>
        `;
        this.elContract.classList.remove('hidden');
      } else if (c.constraints?.timeLimitSeconds || c.constraints?.zeroDamageRequired || c.constraints?.maxSpeedKmh) {
        this.elContract.className = 'drv-contract-pill';
        const limit = c.constraints?.timeLimitSeconds;
        const timerTxt = limit
          ? ` · ${Math.max(0, Math.ceil(limit - c.elapsedSeconds))}s`
          : '';
        this.elContract.textContent = `${c.title}${timerTxt} · +US$${c.rewardCash}`;
        this.elContract.classList.remove('hidden');
      } else {
        this.elContract.classList.add('hidden');
      }
    } else {
      this.elContract.classList.add('hidden');
    }

    this.elCash.textContent = `US$${Math.round(snapshot.company.finances.cash).toLocaleString()}`;
    const h = String(Math.floor(snapshot.clock.minuteOfDay / 60)).padStart(2, '0');
    const m = String(Math.floor(snapshot.clock.minuteOfDay % 60)).padStart(2, '0');
    this.elClock.textContent = `DAY ${snapshot.clock.day} · ${h}:${m}`;
    this.elCamLabel.textContent = cameraMode === 'far_chase' ? 'WIDE' : cameraMode.toUpperCase();

    if (summary.lastNotification && summary.lastNotification !== this.lastToastText) {
      this.lastToastText = summary.lastNotification;
      this.showAutoFadingToast(summary.lastNotification);
    }

    if (summary.nearbyPrompt) {
      this.elPromptWrap.classList.remove('hidden');
      this.elPromptTitle.textContent = summary.nearbyPrompt.label;
      this.elPromptDetail.textContent = summary.nearbyPrompt.detail;
      const isWrongStop = summary.nearbyPrompt.kind === 'wrong_stop';
      this.elPromptBtn.classList.toggle('hidden', isWrongStop);
      this.elPromptBtn.disabled = !summary.nearbyPrompt.canExecute;
      this.elPromptBtn.textContent =
        summary.nearbyPrompt.kind === 'board_passengers'
          ? 'BOARD [E]'
          : summary.nearbyPrompt.kind === 'alight_passengers'
            ? 'DROP OFF [E]'
            : summary.nearbyPrompt.kind === 'refuel'
              ? 'REFUEL [E]'
              : summary.nearbyPrompt.kind === 'repair'
                ? 'REPAIR [E]'
                : 'INTERACT [E]';
    } else {
      this.elPromptWrap.classList.add('hidden');
    }

    if (this.drawerOpen) {
      this.syncMissionDrawer(session, snapshot);
    }

    // Automotive instrument cluster
    this.elVehName.textContent = veh.name;
    this.elSpeedVal.textContent = String(Math.round(phys.speedKmh));
    this.elGearVal.textContent = phys.gear;
    this.elGearVal.classList.toggle('reverse', phys.gear === 'R');
    const rpmPct = Math.min(100, Math.max(0, ((phys.rpm - 700) / 3800) * 100));
    this.elRpmFill.style.width = `${rpmPct.toFixed(0)}%`;

    const fuelPct = Math.max(
      0,
      Math.min(100, (veh.fuelLevelLitres / Math.max(1, veh.fuelCapacityLitres)) * 100)
    );
    this.elFuelFill.style.width = `${fuelPct.toFixed(0)}%`;
    this.elFuelVal.textContent = `${Math.round(veh.fuelLevelLitres)}L`;

    const condPct = Math.max(0, Math.min(100, veh.condition));
    this.elCondFill.style.width = `${condPct.toFixed(0)}%`;
    this.elCondVal.textContent = `${Math.round(condPct)}%`;
    this.elPaxVal.textContent = `${veh.passengersOnBoard}/${veh.capacity}`;

    this.elIndL.classList.toggle('on', phys.indicatorLeft || phys.hazardsOn);
    this.elIndR.classList.toggle('on', phys.indicatorRight || phys.hazardsOn);
    this.elLightsTag.classList.toggle('active', phys.headlightsOn);
    this.elEngineTag.classList.toggle('active', phys.engineRunning);
  }

  private syncMissionDrawer(session: HarareDrivingSession, snapshot: SimulationSnapshot): void {
    const discovered = snapshot.drivingStats.discoveredDistrictIds ?? ['cbd'];
    const sig = `${session.activeContract?.id ?? ''}_${discovered.length}_${session.physics.districtId}`;
    if (sig === this.lastDrawerSignature) return;
    this.lastDrawerSignature = sig;

    const missions = session.getAvailableMissions();
    const mastery = session.getSummary().mastery;
    const elMastery = this.root.querySelector<HTMLElement>('[data-drv="drawer-mastery"]');
    if (elMastery && mastery) {
      elMastery.innerHTML = `
        <div class="drv-mastery-rank">${mastery.overallRankTitle} · ${discovered.length}/16 Districts Visited</div>
        <div class="drv-mastery-grid">
          <span>Smooth <b>Lv.${mastery.smoothOperatorLevel}</b></span>
          <span>Navigator <b>Lv.${mastery.harareNavigatorLevel}</b></span>
          <span>Diesel Saver <b>Lv.${mastery.dieselSaverLevel}</b></span>
          <span>Lawful Pro <b>Lv.${mastery.lawfulProLevel}</b></span>
        </div>
      `;
    }
    this.elDrawerMissions.innerHTML = missions
      .map((m) => {
        const active = session.activeContract?.id === m.id;
        const cdTag = m.onCooldownToday ? ' · DONE TODAY' : '';
        return `
          <button type="button" class="drv-mission-item ${active ? 'active' : ''} ${m.onCooldownToday ? 'cooldown' : ''}" data-action="select-mission" data-mission-id="${m.id}">
            <div>
              <strong>${m.title}${cdTag}</strong>
              <small>${m.description}</small>
              <em class="drv-mission-rule">${m.ruleSummary}</em>
            </div>
            <span>+US$${m.rewardCash}</span>
          </button>
        `;
      })
      .join('');

    this.elDrawerDistricts.innerHTML = GREATER_HARARE_DISTRICTS.map((d) => {
      const scouted = discovered.includes(d.id);
      const current = session.physics.districtId === d.id;
      return `
        <button type="button" class="drv-dist-chip ${scouted ? 'scouted' : ''} ${current ? 'current' : ''}" data-action="jump-district" data-district-id="${d.id}">
          ${d.name}
        </button>
      `;
    }).join('');
  }

  /**
   * Draws a crisp, windshield-aligned Harare GPS minimap.
   * - Heading-Up mode (default): rotates the map so STRAIGHT AHEAD is always UP and LEFT is always LEFT!
   * - Radius = 280 m (well inside the 420 m minimum 3D road chunk radius so every road on the
   *   minimap is guaranteed present in 3D!).
   */
  private drawMinimap(session: HarareDrivingSession): void {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radiusM = 280;
    const scale = (w * 0.5) / radiusM;
    const px = session.physics.x;
    const pz = session.physics.z;
    const heading = session.physics.headingRad;
    const headingUp = this.prefs.minimapMode === 'heading_up';
    // In canvas (+X right, +Y down), world forward=(sin h, cos h) maps to UP (0, -1)
    // when rotated by (heading - PI):
    //   check: h=0 (South +Z) -> rot=-PI -> (0,+1) rotates to (0,-1) UP, (+1,0) Left rotates to (-1,0) LEFT!
    //   check: h=PI/2 (East +X) -> rot=-PI/2 -> (+1,0) rotates to (0,-1) UP, (0,-1) North/Left rotates to (-1,0) LEFT!
    const mapRot = headingUp ? heading - Math.PI : 0;

    ctx.fillStyle = '#181E24';
    ctx.fillRect(0, 0, w, h);

    // Query slightly larger square (radiusM * 1.45) so rotated corners stay filled with real roads!
    const queryR = radiusM * 1.45;
    const localSegs = getHarareRoadSegmentsInRect(
      px - queryR,
      px + queryR,
      pz - queryR,
      pz + queryR
    );

    ctx.save();
    ctx.translate(cx, cy);
    if (mapRot !== 0) ctx.rotate(mapRot);

    ctx.lineCap = 'round';
    // Pass 1: Residential & local streets (1 batched stroke)
    ctx.strokeStyle = '#384350';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const seg of localSegs) {
      if (seg.roadClass !== 'residential' && seg.roadClass !== 'rank_access') continue;
      for (let i = 0; i < seg.points.length; i += 1) {
        const sx = (seg.points[i].x - px) * scale;
        const sy = (seg.points[i].z - pz) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();

    // Pass 2a: Arterials & CBD avenues
    ctx.strokeStyle = '#627080';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (const seg of localSegs) {
      if (seg.roadClass === 'residential' || seg.roadClass === 'rank_access' || seg.roadClass === 'highway') continue;
      for (let i = 0; i < seg.points.length; i += 1) {
        const sx = (seg.points[i].x - px) * scale;
        const sy = (seg.points[i].z - pz) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();

    // Pass 2b: Highways
    ctx.strokeStyle = '#8996A5';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    for (const seg of localSegs) {
      if (seg.roadClass !== 'highway') continue;
      for (let i = 0; i < seg.points.length; i += 1) {
        const sx = (seg.points[i].x - px) * scale;
        const sy = (seg.points[i].z - pz) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();

    // Pass 3: Active Amber GPS Route Line
    if (session.navRoute.reachable && session.navRoute.points.length >= 2) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      let started = false;
      for (const pt of session.navRoute.points) {
        const sx = (pt.x - px) * scale;
        const sy = (pt.z - pz) * scale;
        if (!started) {
          ctx.moveTo(sx, sy);
          started = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      }
      ctx.stroke();
    }

    // POIs (ranks, bus stops, fuel stations, workshops, ZRP checkpoints)
    for (const poi of HARARE_OPEN_WORLD.pois) {
      const sx = (poi.x - px) * scale;
      const sy = (poi.z - pz) * scale;
      if (Math.abs(sx) > w * 0.75 || Math.abs(sy) > h * 0.75) continue;
      ctx.fillStyle =
        poi.kind === 'fuel_station'
          ? '#22C55E'
          : poi.kind === 'workshop'
            ? '#3B82F6'
            : poi.kind === 'zrp_checkpoint'
              ? '#EF4444'
              : '#E9A13B';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nearby civilian traffic dots
    ctx.fillStyle = '#CBD5E1';
    for (const car of session.traffic.agents) {
      const sx = (car.x - px) * scale;
      const sy = (car.z - pz) * scale;
      if (Math.abs(sx) > w * 0.6 || Math.abs(sy) > h * 0.6) continue;
      ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
    }

    // Destination ring (transformed cleanly into rotated canvas space, clamped inside rim)
    const nav = session.getNavigationTarget();
    let nx = (nav.x - px) * scale;
    let ny = (nav.z - pz) * scale;
    const nd = Math.hypot(nx, ny);
    const maxR = cx - 10;
    if (nd > maxR) {
      nx = (nx / nd) * maxR;
      ny = (ny / nd) * maxR;
    }
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(nx, ny, 5.4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // Rotating North ("N") compass badge on the minimap edge so orientation is ALWAYS unmistakable!
    const northWorldX = 0;
    const northWorldY = -1; // -Z is North
    const cosR = Math.cos(mapRot);
    const sinR = Math.sin(mapRot);
    const nScreenX = northWorldX * cosR - northWorldY * sinR;
    const nScreenY = northWorldX * sinR + northWorldY * cosR;
    const badgeR = cx - 12;
    const bx = cx + nScreenX * badgeR;
    const by = cy + nScreenY * badgeR;
    ctx.fillStyle = 'rgba(20, 26, 32, 0.9)';
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.font = '700 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', bx, by + 0.5);

    // Player Kombi heading chevron at center (always UP in Heading-Up mode!)
    ctx.save();
    ctx.translate(cx, cy);
    if (!headingUp) {
      ctx.rotate(Math.PI - heading);
    }
    ctx.fillStyle = '#E9A13B';
    ctx.strokeStyle = '#141A20';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -7.2);
    ctx.lineTo(5.2, 5.8);
    ctx.lineTo(0, 3.2);
    ctx.lineTo(-5.2, 5.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  public dispose(): void {
    if (this.toastHideTimer !== null) {
      window.clearTimeout(this.toastHideTimer);
    }
    this.root.remove();
  }
}
