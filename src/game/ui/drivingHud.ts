import type {
  DrivingSessionSummary,
  HarareDrivingSession,
  ActivePassengerTrip,
  DrivingPromptAction,
} from '../driving/drivingSession';
import type { DrivingInputController } from '../driving/drivingInput';
import type { DrivingCameraMode } from '../rendering/three/driving/harareDrivingScene';
import type { SimulationSnapshot } from '../simulation/engine';
import type { DrivingAssistSettings } from '../driving/vehiclePhysics';
import { formatNavDistance } from '../driving/navigationGuidance';
import {
  getActiveOnboardingStep,
  isOnboardingComplete,
  type OnboardingStepPresentation,
  type OnboardingStepId,
} from '../simulation/onboardingGuide';
import {
  getHarareRoadSegmentsInRect,
  HARARE_OPEN_WORLD,
} from '../world/harareOpenWorldMap';
import {
  GREATER_HARARE_DISTRICTS,
  type MetropolitanDistrictId,
} from '../world/metropolitanHarare';
import {
  getMinimapNorthAngleRad,
  projectWorldToMinimap,
} from '../world/minimapMath';
import {
  loadDrivingPreferences,
  saveDrivingPreferences,
  type MinimapMode,
} from './drivingPreferences';

/**
 * Kombi Empire — Immersive Open-World Driving HUD (KE-PLAY1 / FB-001..FB-007)
 * -------------------------------------------------------------------------------
 * KE-LIFE1 road-first hierarchy keeps the 1:1 Greater Harare viewport clear:
 *   Always visible: speed limit + ZRP status, road/GPS, passenger trip,
 *                   turn-by-turn card, minimap, instrument cluster and a single
 *                   contextual control hint that appears only when it applies.
 *   On demand:      MAP, map orientation, ASSIST and MANAGE actions; the drawer
 *                   holds jobs, districts, controls, camera, lights and recovery.
 *
 * The old permanent seven-key hint wall and the driving cash/clock chip are gone.
 * HUD reads only from `DrivingSessionSummary` / `SimulationSnapshot`; it never
 * recomputes simulation, physics, fares, or passenger conservation.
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
  /** Additive KE-PLAY1 hooks — all optional so existing main.ts wiring still compiles. */
  onRestartGuide?: () => void;
  onMarkOnboardingStep?: (stepId: OnboardingStepId) => void;
  onSetOnboardingSkipped?: (skipped: boolean) => void;
  onSetOnboardingMinimized?: (minimized: boolean) => void;
  onSetDrivingAssist?: (settings: Partial<DrivingAssistSettings>) => void;
  onSetMinimapMode?: (mode: MinimapMode) => void;
}

/** Internal OSM class -> ordinary Harare street language. Never leak raw GIS tags. */
function humanRoadClass(osmHighway: string): string {
  const raw = (osmHighway || '').toLowerCase();
  if (raw.includes('motorway') || raw.includes('trunk') || raw.includes('highway')) return 'highway';
  if (raw.includes('primary')) return 'main road';
  if (raw.includes('secondary')) return 'city road';
  if (raw.includes('residential') || raw.includes('rank_access')) return 'street';
  if (raw.includes('service')) return 'lane';
  return 'street';
}

function promptButtonLabel(kind: DrivingPromptAction['kind'] | undefined): string {
  switch (kind) {
    case 'board_passengers':
      return 'BOARD [E]';
    case 'alight_passengers':
      return 'DROP OFF [E]';
    case 'refuel':
      return 'REFUEL [E]';
    case 'repair':
      return 'REPAIR [E]';
    case 'checkpoint':
      return 'STOP [E]';
    case 'wrong_stop':
      return 'NOT THIS STOP';
    default:
      return 'DO THIS [E]';
  }
}

export class DrivingHud {
  private readonly root: HTMLDivElement;
  private readonly callbacks: DrivingHudCallbacks;
  private readonly input: DrivingInputController;

  private readonly elRoadName: HTMLElement;
  private readonly elDistrict: HTMLElement;
  private readonly elSpeedLimit: HTMLElement;
  private readonly elEnforcement: HTMLElement;
  private readonly elNavArrow: HTMLElement;
  private readonly elNavTarget: HTMLElement;
  private readonly elNavDist: HTMLElement;
  private readonly elCash: HTMLElement;
  private readonly elClock: HTMLElement;
  private readonly elCamLabel: HTMLElement;
  private readonly elContract: HTMLElement;
  private readonly elWrongWay: HTMLElement;
  private readonly elToast: HTMLElement;
  private readonly elToastText: HTMLElement;
  private readonly elDrawer: HTMLElement;
  private readonly elDrawerMissions: HTMLElement;
  private readonly elDrawerDistricts: HTMLElement;
  private readonly elExploreCount: HTMLElement;

  private readonly elTripPill: HTMLElement;
  private readonly elTripDestination: HTMLElement;
  private readonly elTripPax: HTMLElement;
  private readonly elTripStatus: HTMLElement;
  private readonly elTurnCard: HTMLElement;
  private readonly elTurnIcon: HTMLElement;
  private readonly elTurnHeadline: HTMLElement;
  private readonly elTurnSubline: HTMLElement;
  private readonly elTurnDistance: HTMLElement;
  private readonly elOffRoute: HTMLElement;
  private readonly elOnboarding: HTMLElement;
  private readonly elMapModeBtn: HTMLButtonElement;
  private readonly elSensitivity: HTMLInputElement;
  private readonly elAssistButtons: HTMLElement;

  private readonly elPromptWrap: HTMLElement;
  private readonly elPromptTitle: HTMLElement;
  private readonly elPromptDetail: HTMLElement;
  private readonly elPromptBtn: HTMLButtonElement;
  private readonly elContextHint: HTMLElement;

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
  private readonly elMinimapCompass: HTMLElement;

  private lastToastText = '';
  private toastTimer: number | null = null;
  private drawerOpen = false;
  private lastDrawerSignature = '';
  private minimapMode: MinimapMode = 'heading_up';
  private currentAssist: DrivingAssistSettings = {
    assistMode: 'assisted',
    steeringSensitivity: 1.0,
  };
  private currentSession: HarareDrivingSession | null = null;
  private lastPromptKind: DrivingPromptAction['kind'] | undefined;
  private lastOnboardingStepId = '';

  constructor(
    container: HTMLElement,
    input: DrivingInputController,
    callbacks: DrivingHudCallbacks
  ) {
    this.input = input;
    this.callbacks = callbacks;

    const prefs = loadDrivingPreferences();
    this.minimapMode = prefs.minimapMode;
    this.currentAssist = {
      assistMode: prefs.assistMode,
      steeringSensitivity: prefs.steeringSensitivity,
    };

    this.root = document.createElement('div');
    this.root.id = 'driving-hud';
    this.root.className = 'driving-hud hidden';
    this.root.innerHTML = `
      <div class="drv-topbar">
        <div class="drv-nav-card drv-tier-1">
          <div class="drv-nav-signal">
            <div class="drv-speed-limit" data-drv="speed-limit">50</div>
            <span class="drv-enforcement clear" data-drv="enforcement" data-testid="drv-enforcement-status">ZRP CLEAR</span>
          </div>
          <div class="drv-road-meta">
            <div class="drv-road-name" data-drv="road-name">Samora Machel Ave</div>
            <div class="drv-district" data-drv="district">Harare CBD · main road</div>
          </div>
          <div class="drv-gps-divider"></div>
          <div class="drv-gps-arrow" data-drv="nav-arrow">▲</div>
          <div class="drv-gps-meta">
            <div class="drv-gps-target" data-drv="nav-target">Mbare Musika</div>
            <div class="drv-gps-dist" data-drv="nav-dist">5.04 km</div>
          </div>
        </div>

        <div class="drv-trip-pill drv-tier-1 hidden" data-testid="drv-passenger-trip">
          <span class="drv-trip-label">COMMUTERS</span>
          <strong data-drv="trip-destination">—</strong>
          <span class="drv-trip-pax" data-drv="trip-pax">0 on board</span>
          <span class="drv-trip-status" data-drv="trip-status" data-testid="drv-stop-status">—</span>
        </div>

        <div class="drv-contract-pill" data-drv="contract"></div>

        <div class="drv-top-actions">
          <button type="button" class="drv-btn drv-road-action" data-testid="btn-drv-missions" data-action="missions" title="Jobs, districts and road controls" aria-label="Open jobs and controls drawer">
            MAP · <span data-drv="explore-count">1/16</span>
          </button>
          <button type="button" class="drv-btn drv-road-action" data-testid="btn-drv-map-mode" data-action="map-mode" aria-label="Toggle map orientation">
            HDG UP
          </button>
          <button type="button" class="drv-btn drv-road-action" data-testid="btn-drv-assist" data-action="assist" aria-label="Open controls and driver assist">
            ASSIST
          </button>
          <button type="button" class="drv-btn drv-btn-amber drv-road-action" data-testid="btn-exit-driving" data-action="exit">
            MANAGE
          </button>
        </div>
      </div>

      <div class="drv-turn-card drv-tier-1 hidden" data-testid="drv-turn-guidance">
        <span class="drv-turn-icon" data-drv="turn-icon">↑</span>
        <div class="drv-turn-copy">
          <strong data-drv="turn-headline">Follow the amber route</strong>
          <small data-drv="turn-subline"></small>
        </div>
        <b class="drv-turn-distance" data-drv="turn-distance">—</b>
        <span class="drv-off-route hidden" data-drv="turn-off-route" data-testid="drv-off-route">OFF ROUTE — RETURN TO THE AMBER LINE</span>
      </div>

      <div class="drv-wrong-way hidden" data-drv="wrong-way">
        ⚠ WRONG WAY — TURN AROUND! THIS LANE RUNS ONE WAY.
      </div>

      <div class="drv-toast" data-drv="toast" role="status" aria-live="polite">
        <span data-drv="toast-text"></span>
        <button type="button" class="drv-toast-dismiss" data-action="dismiss-toast" data-testid="btn-drv-dismiss-toast" aria-label="Dismiss message">×</button>
      </div>

      <div class="drv-driving-onboarding hidden" data-testid="drv-driving-onboarding" role="status" aria-live="polite">
        <span class="drv-guide-step" data-drv="guide-step">Step 1/5</span>
        <strong data-drv="guide-title">Take the wheel</strong>
        <span data-drv="guide-hint"></span>
        <button type="button" class="drv-guide-btn" data-action="guide-minimize" data-testid="btn-drv-guide-minimize" aria-label="Minimize driving guide">−</button>
        <button type="button" class="drv-guide-btn" data-action="guide-skip" data-testid="btn-drv-guide-skip" aria-label="Skip driving guide">×</button>
        <button type="button" class="drv-guide-btn hidden" data-action="guide-restart" data-testid="btn-drv-guide-restart" aria-label="Restart driving guide">↺</button>
      </div>

      <div class="drv-drawer hidden" data-drv="drawer">
        <div class="drv-drawer-head">
          <strong>HARARE DISPATCH &amp; DRIVER SKILLS</strong>
          <button type="button" class="drv-btn" data-action="close-drawer">CLOSE</button>
        </div>
        <div class="drv-drawer-status">
          <span data-drv="cash">US$11,200</span>
          <small data-drv="clock">DAY 1 · 07:15</small>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">DRIVER SKILLS (EARNED ON THE ROAD)</div>
          <div class="drv-mastery-strip" data-drv="drawer-mastery"></div>
        </div>
        <div class="drv-drawer-section" data-drv="drawer-assist">
          <div class="drv-drawer-label">CONTROLS &amp; DRIVER ASSIST</div>
          <div class="drv-controls-grid">
            <span><b>WASD / Arrows</b> Steer &amp; drive</span>
            <span><b>Space</b> Handbrake</span>
            <span><b>E / Enter</b> Board, drop off, fuel or repair</span>
            <span><b>F</b> Engine on/off</span>
            <span><b>L</b> Headlights</span>
            <span><b>Q / Z / X</b> Left indicator, hazards, right indicator</span>
            <span><b>H</b> Horn</span>
            <span><b>C</b> Change camera</span>
            <span><b>R</b> Recover onto the road</span>
            <span><b>M</b> Map / back to management</span>
            <span><b>F1 or /</b> Controls reference</span>
            <span><b>Tab / Esc</b> Back to management</span>
          </div>
          <div class="drv-assist-row" data-drv="drawer-assist-buttons">
            <button type="button" class="drv-assist-btn" data-action="assist-mode" data-assist-mode="assisted">ASSISTED</button>
            <button type="button" class="drv-assist-btn" data-action="assist-mode" data-assist-mode="standard">STANDARD</button>
          </div>
          <label class="drv-sensitivity-row">
            <span>Steering sensitivity</span>
            <input type="range" min="0.6" max="1.4" step="0.05" data-drv="assist-sensitivity" data-testid="input-drv-sensitivity" />
            <b data-drv="assist-sensitivity-value">1.00</b>
          </label>
          <div class="drv-assist-actions">
            <button type="button" class="drv-btn" data-action="camera" data-testid="btn-drv-camera">CAMERA: <span data-drv="cam-label">CHASE</span></button>
            <button type="button" class="drv-btn" data-action="lights">LIGHTS</button>
            <button type="button" class="drv-btn" data-action="recover">RECOVER</button>
            <button type="button" class="drv-btn" data-action="restart-guide" data-testid="btn-drv-restart-guide">RESTART GUIDE</button>
          </div>
          <p class="drv-touch-note">On a phone, use the steering and pedal buttons. Tap LIGHTS for headlights and RECOVER to get back on the road.</p>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">AVAILABLE JOBS</div>
          <div class="drv-drawer-list" data-drv="drawer-missions"></div>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">HARARE DISTRICTS (TAP TO SET YOUR BASE)</div>
          <div class="drv-district-grid" data-drv="drawer-districts"></div>
        </div>
      </div>

      <div class="drv-prompt hidden" data-drv="prompt-wrap">
        <div class="drv-prompt-text">
          <strong data-drv="prompt-title">Harare Central Rank</strong>
          <span data-drv="prompt-detail">Pull up and press E to load commuters</span>
        </div>
        <button type="button" class="drv-btn drv-btn-amber" data-testid="btn-drv-interact" data-drv="prompt-btn">
          DO THIS [E]
        </button>
      </div>

      <div class="drv-bottom-row">
        <div class="drv-minimap-wrap drv-tier-1">
          <div class="drv-minimap-canvas-wrap">
            <canvas width="164" height="164" data-drv="minimap"></canvas>
            <div class="drv-minimap-compass" data-drv="minimap-compass">N</div>
          </div>
          <div class="drv-minimap-label">HARARE STREETS · KEEP LEFT</div>
        </div>

        <div class="drv-context-hint hidden" data-drv="context-hint" data-testid="drv-context-hint" role="status" aria-live="polite"></div>

        <div class="drv-cluster drv-tier-1">
          <div class="drv-cluster-head">
            <span class="drv-veh-name" data-drv="veh-name">Mbare Runner</span>
            <div class="drv-flags">
              <span class="drv-ind" data-drv="ind-l">◄</span>
              <span class="drv-tag" data-drv="lights-tag">LIGHTS</span>
              <span class="drv-tag active" data-drv="engine-tag">ENGINE</span>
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
              <div class="drv-gauge-lbl"><span>FUEL</span><b data-drv="fuel-val">62L</b></div>
              <div class="drv-bar"><div class="drv-bar-fill fuel" data-drv="fuel-fill"></div></div>
            </div>
            <div class="drv-gauge">
              <div class="drv-gauge-lbl"><span>CONDITION</span><b data-drv="cond-val">92%</b></div>
              <div class="drv-bar"><div class="drv-bar-fill cond" data-drv="cond-fill"></div></div>
            </div>
            <div class="drv-pax-pill">
              <span>ON BOARD</span>
              <b data-drv="pax-val">0/18</b>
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
    this.elRoadName = q('[data-drv="road-name"]');
    this.elDistrict = q('[data-drv="district"]');
    this.elSpeedLimit = q('[data-drv="speed-limit"]');
    this.elEnforcement = q('[data-testid="drv-enforcement-status"]');
    this.elNavArrow = q('[data-drv="nav-arrow"]');
    this.elNavTarget = q('[data-drv="nav-target"]');
    this.elNavDist = q('[data-drv="nav-dist"]');
    this.elCash = q('[data-drv="cash"]');
    this.elClock = q('[data-drv="clock"]');
    this.elCamLabel = q('[data-drv="cam-label"]');
    this.elContract = q('[data-drv="contract"]');
    this.elWrongWay = q('[data-drv="wrong-way"]');
    this.elToast = q('[data-drv="toast"]');
    this.elToastText = q('[data-drv="toast-text"]');
    this.elDrawer = q('[data-drv="drawer"]');
    this.elDrawerMissions = q('[data-drv="drawer-missions"]');
    this.elDrawerDistricts = q('[data-drv="drawer-districts"]');
    this.elExploreCount = q('[data-drv="explore-count"]');

    this.elTripPill = q('[data-testid="drv-passenger-trip"]');
    this.elTripDestination = q('[data-drv="trip-destination"]');
    this.elTripPax = q('[data-drv="trip-pax"]');
    this.elTripStatus = q('[data-drv="trip-status"]');
    this.elTurnCard = q('[data-testid="drv-turn-guidance"]');
    this.elTurnIcon = q('[data-drv="turn-icon"]');
    this.elTurnHeadline = q('[data-drv="turn-headline"]');
    this.elTurnSubline = q('[data-drv="turn-subline"]');
    this.elTurnDistance = q('[data-drv="turn-distance"]');
    this.elOffRoute = q('[data-drv="turn-off-route"]');
    this.elOnboarding = q('[data-testid="drv-driving-onboarding"]');
    this.elMapModeBtn = q<HTMLButtonElement>('[data-testid="btn-drv-map-mode"]');
    this.elSensitivity = q<HTMLInputElement>('[data-drv="assist-sensitivity"]');
    this.elAssistButtons = q('[data-drv="drawer-assist-buttons"]');

    this.elPromptWrap = q('[data-drv="prompt-wrap"]');
    this.elPromptTitle = q('[data-drv="prompt-title"]');
    this.elPromptDetail = q('[data-drv="prompt-detail"]');
    this.elPromptBtn = q<HTMLButtonElement>('[data-drv="prompt-btn"]');
    this.elContextHint = q('[data-testid="drv-context-hint"]');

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
    this.elMinimapCompass = q('[data-drv="minimap-compass"]');

    this.elMapModeBtn.textContent = this.minimapMode === 'heading_up' ? 'HDG UP' : 'NORTH UP';
    this.wireActions();
  }

  private applyAssist(patch: Partial<DrivingAssistSettings>): void {
    this.currentSession?.setDrivingAssist(patch);
    const prefs = saveDrivingPreferences({
      assistMode: patch.assistMode ?? this.currentAssist.assistMode,
      steeringSensitivity:
        patch.steeringSensitivity ?? this.currentAssist.steeringSensitivity,
    });
    this.currentAssist = {
      assistMode: prefs.assistMode,
      steeringSensitivity: prefs.steeringSensitivity,
    };
    this.callbacks.onSetDrivingAssist?.(patch);
    this.lastDrawerSignature = '';
    this.lastHudSignature = '';
  }

  private toggleMinimapMode(): void {
    const next: MinimapMode = this.minimapMode === 'heading_up' ? 'north_up' : 'heading_up';
    this.minimapMode = saveDrivingPreferences({ minimapMode: next }).minimapMode;
    this.elMapModeBtn.textContent = this.minimapMode === 'heading_up' ? 'HDG UP' : 'NORTH UP';
    this.callbacks.onSetMinimapMode?.(this.minimapMode);
    this.lastHudSignature = '';
    this.lastMinimapUpdateMs = 0;
  }

  private hideToast(): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.elToast.classList.remove('visible');
    this.lastToastText = '';
    this.lastHudSignature = '';
  }

  private wireActions(): void {
    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!btn) return;
      switch (btn.dataset.action) {
        case 'exit':
          this.hideToast();
          this.callbacks.onMarkOnboardingStep?.('return_manage');
          this.drawerOpen = false;
          this.elDrawer.classList.add('hidden');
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
        case 'assist': {
          this.drawerOpen = !this.drawerOpen;
          this.elDrawer.classList.toggle('hidden', !this.drawerOpen);
          this.lastDrawerSignature = '';
          if (btn.dataset.action === 'assist' && this.drawerOpen) {
            this.drawerOpen = true;
            this.root.querySelector('[data-drv="drawer-assist"]')?.scrollIntoView({
              block: 'nearest',
            });
          }
          break;
        }
        case 'map-mode':
          this.toggleMinimapMode();
          break;
        case 'assist-mode':
          if (btn.dataset.assistMode === 'assisted' || btn.dataset.assistMode === 'standard') {
            this.applyAssist({ assistMode: btn.dataset.assistMode });
          }
          break;
        case 'restart-guide':
          this.callbacks.onSetOnboardingSkipped?.(false);
          this.callbacks.onSetOnboardingMinimized?.(false);
          this.callbacks.onRestartGuide?.();
          this.lastOnboardingStepId = '';
          this.lastHudSignature = '';
          break;
        case 'guide-skip':
          this.callbacks.onSetOnboardingSkipped?.(true);
          this.lastOnboardingStepId = '';
          this.lastHudSignature = '';
          break;
        case 'guide-minimize':
          this.callbacks.onSetOnboardingMinimized?.(true);
          this.lastHudSignature = '';
          break;
        case 'guide-restart':
          this.callbacks.onSetOnboardingSkipped?.(false);
          this.callbacks.onSetOnboardingMinimized?.(false);
          this.callbacks.onRestartGuide?.();
          this.lastOnboardingStepId = '';
          this.lastHudSignature = '';
          break;
        case 'dismiss-toast':
          this.hideToast();
          break;
        case 'close-drawer':
          this.drawerOpen = false;
          this.elDrawer.classList.add('hidden');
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
    this.elPromptBtn.addEventListener('click', () => {
      if (this.lastPromptKind === 'board_passengers') {
        this.callbacks.onMarkOnboardingStep?.('board_passengers');
      } else if (this.lastPromptKind === 'alight_passengers') {
        this.callbacks.onMarkOnboardingStep?.('deliver_passengers');
      }
      this.callbacks.onInteract();
    });
    this.elEngineTag.addEventListener('click', () => this.callbacks.onToggleEngine());
    this.elSensitivity.addEventListener('input', () => {
      const raw = Number(this.elSensitivity.value);
      if (Number.isFinite(raw)) {
        this.applyAssist({ steeringSensitivity: raw });
      }
    });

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
    if (visible) {
      this.callbacks.onMarkOnboardingStep?.('enter_driving');
    } else {
      this.hideToast();
      this.drawerOpen = false;
      this.elDrawer.classList.add('hidden');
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
    // Throttle 2D canvas minimap redraw to ~7 Hz (140 ms) — slashes CPU & compositor overhead by 85%!
    if (now - this.lastMinimapUpdateMs >= 140) {
      this.lastMinimapUpdateMs = now;
      this.drawMinimap(session);
    }
  }

  private syncDrivingOnboarding(
    snapshot: SimulationSnapshot,
    trip: ActivePassengerTrip | null,
    summary: DrivingSessionSummary
  ): OnboardingStepPresentation | null {
    const guide = snapshot.onboardingGuide;
    const step = getActiveOnboardingStep(guide, {
      inDrivingMode: true,
      pickupName: trip?.originName,
      destinationName: trip?.destinationName,
    });
    const visible =
      Boolean(step) && !guide.skipped && !guide.minimized && !isOnboardingComplete(guide);
    this.elOnboarding.classList.toggle('hidden', !visible);
    if (!step || !visible) {
      this.lastOnboardingStepId = '';
      return null;
    }
    const key = `${step.id}|${step.title}|${step.hint}`;
    if (key === this.lastOnboardingStepId) return step;
    this.lastOnboardingStepId = key;
    this.elOnboarding.querySelector('[data-drv="guide-step"]')!.textContent =
      `Step ${step.stepNumber}/${step.totalSteps}`;
    this.elOnboarding.querySelector('[data-drv="guide-title"]')!.textContent = step.title;
    this.elOnboarding.querySelector('[data-drv="guide-hint"]')!.textContent = step.hint;
    if (step.id === 'follow_gps' && summary.guidance.totalRemainingMeters > 0) {
      this.callbacks.onMarkOnboardingStep?.('follow_gps');
    }
    return step;
  }

  private updateTripPill(summary: DrivingSessionSummary): void {
    const trip = summary.activePassengerTrip;
    if (!trip) {
      this.elTripPill.classList.add('hidden');
      return;
    }
    this.elTripPill.classList.remove('hidden');
    this.elTripDestination.textContent = trip.destinationName;
    this.elTripPax.textContent = `${trip.passengerCount} on board`;
    this.elTripStatus.classList.remove('correct-stop', 'wrong-stop');

    const prompt = summary.nearbyPrompt;
    const atDestination =
      prompt?.kind === 'alight_passengers' &&
      prompt.poi.id === trip.destinationPoiId &&
      prompt.canExecute;
    const atOrigin = prompt?.poi.id === trip.originPoiId;
    const wrongStop =
      (prompt?.kind === 'wrong_stop' && !atOrigin) ||
      (prompt?.kind === 'alight_passengers' && !prompt.canExecute && !atOrigin);
    if (wrongStop) {
      this.elTripStatus.textContent = `Wrong stop — ${trip.destinationName} is your drop-off`;
      this.elTripStatus.classList.add('wrong-stop');
    } else if (atDestination) {
      this.elTripStatus.textContent = `At ${trip.destinationName} — press E to drop off`;
      this.elTripStatus.classList.add('correct-stop');
    } else if (atOrigin) {
      this.elTripStatus.textContent = `Boarded at ${trip.originName} · headed to ${trip.destinationName}`;
      this.elTripStatus.classList.add('correct-stop');
    } else {
      this.elTripStatus.textContent = `Drop-off at ${trip.destinationName}`;
    }
  }

  private updateGuidance(summary: DrivingSessionSummary): void {
    const g = summary.guidance;
    this.elTurnCard.classList.remove('hidden');
    this.elTurnIcon.textContent = g.icon || '↑';
    this.elTurnHeadline.textContent = g.headline || 'Follow the amber route';
    this.elTurnSubline.textContent = `${g.subline || 'Keep to the left'}${g.totalRemainingMeters > 0 ? ` · ${formatNavDistance(g.totalRemainingMeters)} to go` : ''}`;
    this.elTurnDistance.textContent = `${formatNavDistance(g.distanceToTurnMeters)}${g.nextRoadName ? ` · onto ${g.nextRoadName}` : ''}`;
    this.elOffRoute.classList.toggle('hidden', !g.offRoute);
  }

  /**
   * KE-LIFE1 enforcement readout. Counts are session-only telemetry from the
   * deterministic observer; the HUD never invents a caution or a fine.
   */
  private updateEnforcementStatus(
    summary: DrivingSessionSummary,
    phys: HarareDrivingSession['physics']
  ): void {
    const cautions = summary.speedingCautionsThisSession;
    const citations = summary.speedingCitationsThisSession;
    const overspeed = phys.speedKmh > phys.speedLimitKmh + 8;
    this.elEnforcement.classList.remove('clear', 'caution', 'citation');

    if (citations > 0) {
      this.elEnforcement.textContent = `ZRP FINED ×${citations}`;
      this.elEnforcement.classList.add('citation');
    } else if (cautions > 0) {
      this.elEnforcement.textContent = `ZRP CAUTION ×${cautions}`;
      this.elEnforcement.classList.add('caution');
    } else if (overspeed) {
      this.elEnforcement.textContent = `SLOW TO ${Math.round(phys.speedLimitKmh)}`;
      this.elEnforcement.classList.add('caution');
    } else {
      this.elEnforcement.textContent = 'ZRP CLEAR';
      this.elEnforcement.classList.add('clear');
    }
  }

  /** One contextual control at a time replaces the old permanent key-hint wall. */
  private updateContextHint(
    summary: DrivingSessionSummary,
    phys: HarareDrivingSession['physics']
  ): void {
    let hint = '';
    if (summary.wrongWay) {
      hint = 'TURN AROUND — THIS LANE RUNS ONE WAY';
    } else if (summary.guidance.offRoute) {
      hint = 'R — RECOVER TO THE AMBER ROUTE';
    } else if (summary.nearbyPrompt?.canExecute) {
      const label = summary.nearbyPrompt.label.toUpperCase();
      hint = `E — ${label}`;
    } else if (phys.speedKmh > phys.speedLimitKmh + 8) {
      hint = `BRAKE — ${Math.round(phys.speedLimitKmh)} KM/H LIMIT`;
    } else if (phys.speedKmh < 1 && phys.gear === 'N' && phys.engineRunning) {
      hint = 'GAS — PULL AWAY';
    }
    this.elContextHint.textContent = hint;
    this.elContextHint.classList.toggle('hidden', !hint);
  }

  private updateDomElements(
    session: HarareDrivingSession,
    snapshot: SimulationSnapshot,
    cameraMode: DrivingCameraMode
  ): void {
    this.currentSession = session;
    const summary: DrivingSessionSummary = session.getSummary();
    const phys = session.physics;
    const veh = session.getVehicle();
    this.currentAssist = summary.assistSettings;

    const step = this.syncDrivingOnboarding(snapshot, summary.activePassengerTrip, summary);
    const toastVisible = this.elToast.classList.contains('visible');
    const sig = [
      Math.round(phys.speedKmh), phys.gear, Math.round(phys.rpm / 120),
      Math.round(veh.fuelLevelLitres), Math.round(veh.condition), veh.passengersOnBoard,
      Math.round(snapshot.company.finances.cash), Math.floor(snapshot.clock.minuteOfDay),
      summary.speedingCautionsThisSession, summary.speedingCitationsThisSession,
      cameraMode, summary.roadName, summary.osmHighway, summary.navRoadDistanceMeters,
      summary.wrongWay, summary.nearbyPrompt?.label ?? '', summary.nearbyPrompt?.kind ?? '',
      summary.nearbyPrompt?.canExecute ?? false, summary.nearbyPrompt?.poi.id ?? '',
      summary.activeContract?.id ?? '', summary.activeContract?.failedReason ?? '',
      summary.lastNotification ?? '', toastVisible, this.drawerOpen,
      phys.headlightsOn, phys.engineRunning, phys.indicatorLeft, phys.indicatorRight,
      phys.hazardsOn,
      summary.activePassengerTrip?.destinationName ?? '',
      summary.activePassengerTrip?.originName ?? '',
      summary.activePassengerTrip?.passengerCount ?? 0,
      summary.activePassengerTrip?.destinationPoiId ?? '',
      summary.guidance.icon, summary.guidance.headline, summary.guidance.subline,
      summary.guidance.distanceToTurnMeters, summary.guidance.totalRemainingMeters,
      summary.guidance.nextRoadName ?? '', summary.guidance.offRoute,
      this.currentAssist.assistMode, this.currentAssist.steeringSensitivity,
      step?.id ?? '', snapshot.onboardingGuide.skipped,
      snapshot.onboardingGuide.minimized, snapshot.onboardingGuide.completedSteps.length,
      this.minimapMode,
    ].join('|');
    if (sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    this.elRoadName.textContent = summary.roadName;
    this.elDistrict.textContent = `${summary.districtName} · ${humanRoadClass(summary.osmHighway)}`;
    this.elSpeedLimit.textContent = String(phys.speedLimitKmh);
    this.elSpeedLimit.classList.toggle('overspeed', phys.speedKmh > phys.speedLimitKmh + 8);
    this.elWrongWay.classList.toggle('hidden', !summary.wrongWay);
    this.updateEnforcementStatus(summary, phys);
    this.updateContextHint(summary, phys);

    const deg = Math.round((-summary.navBearingDeltaRad * 180) / Math.PI);
    this.elNavArrow.style.transform = `rotate(${deg}deg)`;
    this.elNavTarget.textContent = summary.navTargetName;
    const roadDist = summary.navRoadDistanceMeters;
    const distStr = roadDist >= 1000 ? `${(roadDist / 1000).toFixed(2)} km` : `${roadDist} m`;
    this.elNavDist.textContent = summary.navNextRoadName
      ? `${distStr} · via ${summary.navNextRoadName}`
      : distStr;

    this.updateTripPill(summary);
    this.updateGuidance(summary);

    this.elCash.textContent = `US$${Math.round(snapshot.company.finances.cash).toLocaleString()}`;
    const h = String(Math.floor(snapshot.clock.minuteOfDay / 60)).padStart(2, '0');
    const m = String(Math.floor(snapshot.clock.minuteOfDay % 60)).padStart(2, '0');
    this.elClock.textContent = `DAY ${snapshot.clock.day} · ${h}:${m}`;
    this.elCamLabel.textContent = cameraMode.replace('_', ' ').toUpperCase();
    this.elExploreCount.textContent = `${summary.discoveredDistrictCount}/16`;

    if (summary.activeContract && !summary.activeContract.completed) {
      const c = summary.activeContract;
      if (c.failedReason) {
        this.elContract.className = 'drv-contract-pill drv-contract-failed';
        this.elContract.innerHTML = `
          <span>FAILED: ${c.failedReason}</span>
          <button type="button" class="drv-pill-retry" data-action="retry-contract">TRY AGAIN</button>
          <button type="button" class="drv-pill-retry" data-action="missions">SWITCH</button>
        `;
      } else {
        this.elContract.className = 'drv-contract-pill';
        const limit = c.constraints?.timeLimitSeconds;
        const timerTxt = limit
          ? ` · ${Math.max(0, Math.ceil(limit - c.elapsedSeconds))}s`
          : '';
        this.elContract.textContent = `${c.title}${timerTxt} · +US$${c.rewardCash}`;
      }
      this.elContract.classList.remove('hidden');
    } else {
      this.elContract.classList.add('hidden');
    }

    if (summary.lastNotification && summary.lastNotification !== this.lastToastText) {
      this.lastToastText = summary.lastNotification;
      this.elToastText.textContent = summary.lastNotification;
      this.elToast.classList.add('visible');
      if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
      this.toastTimer = window.setTimeout(() => {
        this.toastTimer = null;
        this.elToast.classList.remove('visible');
        this.lastHudSignature = '';
      }, 3600);
    }

    if (summary.nearbyPrompt) {
      this.lastPromptKind = summary.nearbyPrompt.kind;
      this.elPromptWrap.classList.remove('hidden');
      this.elPromptTitle.textContent = summary.nearbyPrompt.label;
      this.elPromptDetail.textContent = summary.nearbyPrompt.detail;
      this.elPromptBtn.disabled = !summary.nearbyPrompt.canExecute;
      this.elPromptBtn.textContent = promptButtonLabel(summary.nearbyPrompt.kind);
      const trip = summary.activePassengerTrip;
      const correct =
        summary.nearbyPrompt.kind === 'alight_passengers' &&
        trip?.destinationPoiId === summary.nearbyPrompt.poi.id &&
        summary.nearbyPrompt.canExecute;
      this.elPromptWrap.classList.toggle('correct-stop', correct);
      this.elPromptWrap.classList.toggle(
        'wrong-stop',
        summary.nearbyPrompt.kind === 'wrong_stop'
      );
    } else {
      this.lastPromptKind = undefined;
      this.elPromptWrap.classList.add('hidden');
      this.elPromptWrap.classList.remove('correct-stop', 'wrong-stop');
    }

    for (const btn of this.elAssistButtons.querySelectorAll<HTMLButtonElement>('[data-assist-mode]')) {
      btn.classList.toggle(
        'active',
        btn.dataset.assistMode === this.currentAssist.assistMode
      );
    }
    if (document.activeElement !== this.elSensitivity) {
      this.elSensitivity.value = String(this.currentAssist.steeringSensitivity);
    }
    const sensitivityValue = this.elSensitivity.parentElement?.querySelector<HTMLElement>(
      '[data-drv="assist-sensitivity-value"]'
    );
    if (sensitivityValue) sensitivityValue.textContent = this.currentAssist.steeringSensitivity.toFixed(2);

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
    const sig = `${session.activeContract?.id ?? ''}_${discovered.length}_${session.physics.districtId}_${this.currentAssist.assistMode}_${this.currentAssist.steeringSensitivity}`;
    if (sig === this.lastDrawerSignature) return;
    this.lastDrawerSignature = sig;

    const missions = session.getAvailableMissions();
    const mastery = session.getSummary().mastery;
    const elMastery = this.root.querySelector<HTMLElement>('[data-drv="drawer-mastery"]');
    if (elMastery && mastery) {
      elMastery.innerHTML = `
        <div class="drv-mastery-rank">${mastery.overallRankTitle}</div>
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
    const headingRad = session.physics.headingRad;
    const headingUp = this.minimapMode === 'heading_up';
    const project = (x: number, z: number) => {
      const p = projectWorldToMinimap(x - px, z - pz, headingRad, scale, headingUp);
      return { sx: cx + p.x, sy: cy + p.y };
    };

    ctx.fillStyle = '#181E24';
    ctx.fillRect(0, 0, w, h);

    const localSegs = getHarareRoadSegmentsInRect(
      px - radiusM,
      px + radiusM,
      pz - radiusM,
      pz + radiusM
    );

    ctx.lineCap = 'round';
    // Residential streets (1 batched stroke)
    ctx.strokeStyle = '#333C47';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const seg of localSegs) {
      if (seg.roadClass !== 'residential' && seg.roadClass !== 'rank_access') continue;
      for (let i = 0; i < seg.points.length; i += 1) {
        const { sx, sy } = project(seg.points[i].x, seg.points[i].z);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();

    // Arterials & avenues
    ctx.strokeStyle = '#586370';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (const seg of localSegs) {
      if (seg.roadClass === 'residential' || seg.roadClass === 'rank_access' || seg.roadClass === 'highway') continue;
      for (let i = 0; i < seg.points.length; i += 1) {
        const { sx, sy } = project(seg.points[i].x, seg.points[i].z);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();

    // Highways
    ctx.strokeStyle = '#7D8794';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (const seg of localSegs) {
      if (seg.roadClass !== 'highway') continue;
      for (let i = 0; i < seg.points.length; i += 1) {
        const { sx, sy } = project(seg.points[i].x, seg.points[i].z);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();

    // Amber route line
    if (session.navRoute.reachable && session.navRoute.points.length >= 2) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      let started = false;
      for (const pt of session.navRoute.points) {
        const { sx, sy } = project(pt.x, pt.z);
        if (!started) {
          ctx.moveTo(sx, sy);
          started = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      }
      ctx.stroke();
    }

    // POIs
    for (const poi of HARARE_OPEN_WORLD.pois) {
      const { sx, sy } = project(poi.x, poi.z);
      if (sx < -6 || sx > w + 6 || sy < -6 || sy > h + 6) continue;
      ctx.fillStyle =
        poi.kind === 'fuel_station'
          ? '#22C55E'
          : poi.kind === 'workshop'
            ? '#3B82F6'
            : poi.kind === 'zrp_checkpoint'
              ? '#EF4444'
              : '#E9A13B';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active nav waypoint ring, clamped to the radar edge
    const nav = session.getNavigationTarget();
    let { sx: nx, sy: ny } = project(nav.x, nav.z);
    nx -= cx;
    ny -= cy;
    const nd = Math.hypot(nx, ny);
    if (nd > cx - 8 && nd > 0) {
      nx = (nx / nd) * (cx - 8);
      ny = (ny / nd) * (cy - 8);
    }
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + nx, cy + ny, 5.2, 0, Math.PI * 2);
    ctx.stroke();

    // Nearby traffic
    ctx.fillStyle = '#CBD5E1';
    for (const car of session.traffic.agents) {
      const { sx, sy } = project(car.x, car.z);
      if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
      ctx.fillRect(sx - 1.4, sy - 1.4, 2.8, 2.8);
    }

    // Player kombi — always points up in Heading-Up, follows heading in North-Up
    ctx.save();
    ctx.translate(cx, cy);
    if (!headingUp) ctx.rotate(Math.PI - headingRad);
    ctx.fillStyle = '#E9A13B';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.6, 5.5);
    ctx.lineTo(-4.6, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Compass badge angle comes from Lane C's pure-TS math. Scale its ring with the
    // CSS display size so the compact mobile minimap keeps the same north bearing.
    const compassAngle = getMinimapNorthAngleRad(headingRad, headingUp);
    const displayScale = this.minimapCanvas.clientWidth > 0 ? this.minimapCanvas.clientWidth / w : 1;
    const ringR = 66 * displayScale;
    this.elMinimapCompass.style.left = `${(cx + Math.cos(compassAngle) * ringR) * displayScale}px`;
    this.elMinimapCompass.style.top = `${(cy + Math.sin(compassAngle) * ringR) * displayScale}px`;
  }

  public dispose(): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.root.remove();
  }
}
