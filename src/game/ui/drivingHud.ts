import type {
  DrivingSessionSummary,
  HarareDrivingSession,
  ActivePassengerTrip,
  DrivingPromptAction,
} from '../driving/drivingSession';
import type { DrivingInputController } from '../driving/drivingInput';
import type { DrivingCameraMode } from '../rendering/three/driving/harareDrivingScene';
import type { SimulationSnapshot } from '../simulation/engine';
import type {
  DrivingAssistSettings,
  DrivingPhysicsState,
} from '../driving/vehiclePhysics';
import type { FleetVehicle } from '../vehicles/types';
import { formatNavDistance, type TurnManeuverKind } from '../driving/navigationGuidance';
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
 * Kombi Empire — KE-UI1 road-first open-world driving HUD.
 * -------------------------------------------------------------------------------
 * The HUD is edge-mounted and derives every visible cue from the existing
 * `DrivingSessionSummary` / `SimulationSnapshot`. It never recomputes simulation,
 * physics, fares, passenger conservation or cash.
 *
 * One authoritative display per category:
 *   top strip  — street, speed limit, destination, remaining distance, passengers
 *   nav cue    — next maneuver only
 *   cluster    — speed, gear, fuel, condition
 *   prompt     — one available interaction
 *   alert      — one edge-aligned critical warning
 *   toast      — one short-lived notification
 *   drawer     — on-demand jobs, controls, assist and settings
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
  onRetryCampaignMission?: () => void;
  onAbandonCampaignMission?: () => void;
  onJumpDistrict: (districtId: MetropolitanDistrictId) => void;
  onRestartGuide?: () => void;
  onMarkOnboardingStep?: (stepId: OnboardingStepId) => void;
  onSetOnboardingSkipped?: (skipped: boolean) => void;
  onSetOnboardingMinimized?: (minimized: boolean) => void;
  onSetDrivingAssist?: (settings: Partial<DrivingAssistSettings>) => void;
  onSetMinimapMode?: (mode: MinimapMode) => void;
}

type IconName =
  | 'map'
  | 'camera'
  | 'light'
  | 'compass'
  | 'assist'
  | 'exit'
  | 'users'
  | 'alert'
  | 'chevron'
  | 'engine'
  | 'close'
  | 'minus'
  | 'restart'
  | 'steer-left'
  | 'steer-right';

const ICON_GLYPHS: Record<IconName, string> = {
  map: '▧', camera: '◉', light: '✦', compass: '⊙', assist: '✣', exit: '⇥',
  users: '♙', alert: '!', chevron: '⌃', engine: '⚙', close: '×', minus: '−',
  restart: '↻', 'steer-left': '‹', 'steer-right': '›',
};

function icon(name: IconName, className = ''): string {
  return `<span class="drv-icon ${className}" aria-hidden="true">${ICON_GLYPHS[name]}</span>`;
}

const TURN_ICONS: Record<TurnManeuverKind, IconName> = {
  straight: 'chevron',
  slight_left: 'steer-left',
  turn_left: 'steer-left',
  sharp_left: 'steer-left',
  slight_right: 'steer-right',
  turn_right: 'steer-right',
  sharp_right: 'steer-right',
  u_turn: 'steer-left',
  arrive: 'map',
};

/** Maneuver copy only: no destination or total-distance text is repeated here. */
function visibleTurnHeadline(maneuver: TurnManeuverKind): string {
  switch (maneuver) {
    case 'slight_left':
    case 'turn_left':
    case 'sharp_left':
      return 'Turn left';
    case 'slight_right':
    case 'turn_right':
    case 'sharp_right':
      return 'Turn right';
    case 'u_turn':
      return 'U-turn';
    case 'arrive':
      return 'Arrive at destination';
    case 'straight':
    default:
      return 'Continue straight';
  }
}

function visibleTurnSubline(guidance: DrivingSessionSummary['guidance']): string {
  if (guidance.maneuver === 'arrive') return 'Trip complete';
  return guidance.nextRoadName ? `Onto ${guidance.nextRoadName}` : 'Keep to the left';
}

/** Compact coachmark wording; the full engine-authored copy stays in sr-only nodes. */
function compactOnboardingCopy(id: OnboardingStepId): { title: string; hint: string } {
  switch (id) {
    case 'enter_driving':
      return { title: 'Take the wheel', hint: 'Start your first Harare shift' };
    case 'board_passengers':
      return { title: 'Board commuters', hint: 'Stop at the rank and press [E]' };
    case 'follow_gps':
      return { title: 'Follow GPS', hint: 'Keep to the amber route' };
    case 'deliver_passengers':
      return { title: 'Drop off commuters', hint: 'Stop at the drop-off and press [E]' };
    case 'return_manage':
      return { title: 'Return to Management', hint: 'Review cashflow and grow the fleet' };
  }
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
  private readonly elSignalPill: HTMLElement;
  private readonly elNavTarget: HTMLElement;
  private readonly elNavDist: HTMLElement;
  private readonly elContract: HTMLElement;
  private readonly elCash: HTMLElement;
  private readonly elClock: HTMLElement;
  private readonly elCamLabel: HTMLElement;
  private readonly elExploreCount: HTMLElement;

  private readonly elTripPill: HTMLElement;
  private readonly elTripDestination: HTMLElement;
  private readonly elTripPax: HTMLElement;
  private readonly elTripStatus: HTMLElement;
  private readonly elTurnCard: HTMLElement;
  private readonly elTurnIcon: HTMLElement;
  private readonly elTurnHeadline: HTMLElement;
  private readonly elTurnSubline: HTMLElement;
  private readonly elTurnFullGuidance: HTMLElement;
  private readonly elTurnDistance: HTMLElement;
  private readonly elOffRoute: HTMLElement;
  private readonly elAlert: HTMLElement;
  private readonly elAlertText: HTMLElement;
  private readonly elAlertDetail: HTMLElement;
  private readonly elToast: HTMLElement;
  private readonly elToastText: HTMLElement;
  private readonly elOnboarding: HTMLElement;
  private readonly elDrawer: HTMLElement;
  private readonly elDrawerMissions: HTMLElement;
  private readonly elDrawerDistricts: HTMLElement;

  private readonly elMapModeBtn: HTMLButtonElement;
  private readonly elMapModeLabel: HTMLElement;
  private readonly elSensitivity: HTMLInputElement;
  private readonly elAssistButtons: HTMLElement;

  private readonly elPromptWrap: HTMLElement;
  private readonly elPromptTitle: HTMLElement;
  private readonly elPromptDetail: HTMLElement;
  private readonly elPromptBtn: HTMLButtonElement;
  private readonly elContextHint: HTMLElement;

  private readonly elSpeedVal: HTMLElement;
  private readonly elGearVal: HTMLElement;
  private readonly elFuelFill: HTMLElement;
  private readonly elFuelVal: HTMLElement;
  private readonly elCondFill: HTMLElement;
  private readonly elCondVal: HTMLElement;
  private readonly elPaxVal: HTMLElement;
  private readonly elIndL: HTMLElement;
  private readonly elIndR: HTMLElement;
  private readonly elLightsTag: HTMLElement;
  private readonly elEngineTag: HTMLElement;

  private readonly minimapCanvas: HTMLCanvasElement;
  private readonly minimapCtx: CanvasRenderingContext2D | null;
  private readonly elMinimapCompass: HTMLElement;
  private readonly elMinimapWrap: HTMLElement;
  private readonly elMinimapToggle: HTMLButtonElement;

  private lastToastText = '';
  private toastTimer: number | null = null;
  private toastRemainingMs = 3600;
  private toastDeadlineMs = 0;
  private drawerOpen = false;
  private minimapCollapsed = false;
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
      <div class="drv-topbar" data-drv="topbar">
        <div class="drv-topstrip drv-tier-1">
          <span class="drv-speed-limit" data-drv="speed-limit" aria-label="Speed limit">50</span>
          <div class="drv-top-copy">
            <div class="drv-road-line">
              <strong class="drv-road-name" data-drv="road-name" title="Current street">Samora Machel Ave</strong>
              <span class="drv-district" data-drv="district">Harare CBD</span>
            </div>
            <div class="drv-dest-line">
              <span class="drv-dest-label">Destination</span>
              <span class="drv-dest-value" data-drv="nav-target">Mbare Musika</span>
              <span class="drv-dest-dot" aria-hidden="true">·</span>
              <span class="drv-dest-dist" data-drv="nav-dist">5.1 km</span>
            </div>
          </div>
          <div class="drv-trip-pill" data-testid="drv-passenger-trip" aria-label="Passengers on board">
            ${icon('users')}
            <span class="drv-sr-only" data-drv="trip-pax">0 on board</span>
            <span class="drv-sr-only" data-drv="trip-destination">—</span>
            <span class="drv-sr-only" data-drv="trip-status" data-testid="drv-stop-status">—</span>
          </div>
        </div>

        <div class="drv-top-actions" role="group" aria-label="Driving controls">
          <button type="button" class="drv-btn drv-icon-btn" data-testid="btn-drv-missions" data-action="missions" aria-label="Open map, jobs and controls" title="Map, jobs and controls">
            ${icon('map')}<span class="drv-action-badge" data-drv="explore-count">1/${GREATER_HARARE_DISTRICTS.length}</span>
          </button>
          <button type="button" class="drv-btn drv-icon-btn" data-testid="btn-drv-quick-camera" data-action="camera" aria-label="Change camera" title="Change camera">${icon('camera')}</button>
          <button type="button" class="drv-btn drv-icon-btn" data-testid="btn-drv-quick-lights" data-action="lights" aria-label="Toggle headlights" title="Toggle headlights">${icon('light')}</button>
          <button type="button" class="drv-btn drv-icon-btn drv-action-optional" data-testid="btn-drv-map-mode" data-action="map-mode" aria-label="Toggle map orientation" title="Toggle map orientation">
            ${icon('compass')}<span class="drv-sr-only" data-drv="map-mode-label">HDG UP</span>
          </button>
          <button type="button" class="drv-btn drv-icon-btn" data-testid="btn-drv-assist" data-action="assist" aria-label="Controls and driver assist" title="Controls and driver assist">${icon('assist')}</button>
          <button type="button" class="drv-btn drv-icon-btn drv-btn-amber drv-action-exit" data-testid="btn-exit-driving" data-action="exit" aria-label="Return to management" title="Return to management">${icon('exit')}</button>
        </div>
      </div>

      <div class="drv-nav-cue drv-tier-1" data-testid="drv-turn-guidance" role="status" aria-live="polite">
        <span class="drv-turn-icon" data-drv="turn-icon">${icon('chevron')}</span>
        <div class="drv-nav-copy">
          <strong class="drv-turn-headline" data-drv="turn-headline">Continue straight</strong>
          <span class="drv-turn-subline" data-drv="turn-subline">Keep to the left</span>
          <span class="drv-sr-only" data-drv="turn-full-guidance"></span>
          <span class="drv-sr-only" data-drv="turn-off-route" data-testid="drv-off-route"></span>
        </div>
        <b class="drv-turn-distance" data-drv="turn-distance">—</b>
        <span class="drv-signal-pill hidden" data-drv="signal-pill" data-testid="drv-signal-status"></span>
        <span class="drv-enforcement clear" data-drv="enforcement" data-testid="drv-enforcement-status">ZRP CLEAR</span>
      </div>

      <div class="drv-view-spacer"></div>

      <div class="drv-alert hidden" data-drv="alert" role="alert" aria-live="assertive">
        ${icon('alert')}
        <span data-drv="alert-text" aria-hidden="true"></span>
        <span class="drv-sr-only" data-drv="alert-detail"></span>
      </div>

      <div class="drv-toast" data-drv="toast" role="status" aria-live="polite">
        <span data-drv="toast-text"></span>
        <button type="button" class="drv-toast-dismiss" data-action="dismiss-toast" data-testid="btn-drv-dismiss-toast" aria-label="Dismiss message" title="Dismiss message">${icon('close')}</button>
      </div>

      <div class="drv-driving-onboarding hidden" data-testid="drv-driving-onboarding" role="status" aria-live="polite">
        <span class="drv-guide-step" data-drv="guide-step" aria-hidden="true">Step 1/5</span>
        <strong data-drv="guide-title" aria-hidden="true">Take the wheel</strong>
        <span data-drv="guide-hint" aria-hidden="true"></span>
        <span class="drv-sr-only" data-drv="guide-full-title"></span>
        <span class="drv-sr-only" data-drv="guide-full-hint"></span>
        <button type="button" class="drv-guide-btn" data-action="guide-minimize" data-testid="btn-drv-guide-minimize" aria-label="Minimize driving guide" title="Minimize guide">${icon('minus')}</button>
        <button type="button" class="drv-guide-btn" data-action="guide-skip" data-testid="btn-drv-guide-skip" aria-label="Skip driving guide" title="Skip guide">${icon('close')}</button>
        <button type="button" class="drv-guide-btn hidden" data-action="guide-restart" data-testid="btn-drv-guide-restart" aria-label="Restart driving guide" title="Restart guide">${icon('restart')}</button>
      </div>

      <div class="drv-drawer hidden" data-drv="drawer">
        <div class="drv-drawer-head">
          <strong>Dispatch &amp; Controls</strong>
          <button type="button" class="drv-btn drv-drawer-close" data-action="close-drawer" aria-label="Close drawer" title="Close drawer">${icon('close')}</button>
        </div>
        <div class="drv-drawer-status">
          <span data-drv="cash">US$11,200</span>
          <small data-drv="clock">Day 1 · 07:15</small>
        </div>
        <div class="drv-contract-pill hidden" data-drv="contract"></div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">Driver skills</div>
          <div class="drv-mastery-strip" data-drv="drawer-mastery"></div>
        </div>
        <div class="drv-drawer-section" data-drv="drawer-assist">
          <div class="drv-drawer-label">Controls &amp; assist</div>
          <div class="drv-controls-grid">
            <span><b>WASD / Arrows</b> Steer and drive</span>
            <span><b>Space</b> Handbrake</span>
            <span><b>E / Enter</b> Board, drop off, fuel or repair</span>
            <span><b>F</b> Engine on/off</span>
            <span><b>L</b> Headlights</span>
            <span><b>Q / Z / X</b> Indicators and hazards</span>
            <span><b>H</b> Horn</span>
            <span><b>C</b> Change camera</span>
            <span><b>R</b> Recover onto the road</span>
            <span><b>M</b> Map / back to management</span>
            <span><b>F1 or /</b> Controls reference</span>
            <span><b>Tab / Esc</b> Back to management</span>
          </div>
          <div class="drv-assist-row" data-drv="drawer-assist-buttons">
            <button type="button" class="drv-assist-btn" data-action="assist-mode" data-assist-mode="assisted">Assisted</button>
            <button type="button" class="drv-assist-btn" data-action="assist-mode" data-assist-mode="standard">Standard</button>
          </div>
          <label class="drv-sensitivity-row">
            <span>Steering sensitivity</span>
            <input type="range" min="0.6" max="1.4" step="0.05" data-drv="assist-sensitivity" data-testid="input-drv-sensitivity" aria-label="Steering sensitivity" />
            <b data-drv="assist-sensitivity-value">1.00</b>
          </label>
          <div class="drv-assist-actions">
            <button type="button" class="drv-btn" data-action="camera" data-testid="btn-drv-camera">Camera: <span data-drv="cam-label">Chase</span></button>
            <button type="button" class="drv-btn" data-action="lights" aria-label="Toggle headlights">Lights</button>
            <button type="button" class="drv-btn" data-action="map-mode" aria-label="Toggle map orientation">Map orientation</button>
            <button type="button" class="drv-btn" data-action="recover">Recover</button>
            <button type="button" class="drv-btn" data-action="restart-guide" data-testid="btn-drv-restart-guide">Restart guide</button>
          </div>
          <div class="drv-drawer-touch-actions">
            <button type="button" class="drv-btn" data-touch="horn" aria-label="Hold to sound horn">Hold horn</button>
            <button type="button" class="drv-btn" data-touch="handbrake" aria-label="Hold handbrake">Hold handbrake</button>
          </div>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">Available jobs</div>
          <div class="drv-drawer-list" data-drv="drawer-missions"></div>
        </div>
        <div class="drv-drawer-section">
          <div class="drv-drawer-label">Districts (tap to jump)</div>
          <div class="drv-district-grid" data-drv="drawer-districts"></div>
        </div>
      </div>

      <div class="drv-prompt hidden" data-drv="prompt-wrap">
        <span class="drv-prompt-key" aria-hidden="true">E</span>
        <span class="drv-prompt-text">
          <strong data-drv="prompt-title">Harare Central Rank</strong>
          <span class="drv-sr-only" data-drv="prompt-detail">Pull up and press E to load commuters</span>
        </span>
        <button type="button" class="drv-btn drv-btn-amber" data-testid="btn-drv-interact" data-drv="prompt-btn" aria-label="Interact" title="Interact">DO THIS [E]</button>
      </div>

      <div class="drv-bottom-row">
        <div class="drv-minimap-wrap drv-tier-1" data-drv="minimap-wrap">
          <button type="button" class="drv-minimap-toggle" data-action="toggle-minimap" aria-label="Collapse minimap" aria-expanded="true" title="Collapse minimap">${icon('chevron')}</button>
          <div class="drv-minimap-canvas-wrap">
            <canvas width="164" height="164" data-drv="minimap" aria-label="Harare minimap"></canvas>
            <div class="drv-minimap-compass" data-drv="minimap-compass">N</div>
          </div>
          <span class="drv-minimap-collapsed" aria-hidden="true">Map</span>
        </div>

        <div class="drv-sr-only" data-drv="context-hint" data-testid="drv-context-hint" role="status" aria-live="polite"></div>

        <div class="drv-cluster drv-tier-1">
          <div class="drv-speed-row">
            <span class="drv-speed-num" data-drv="speed-val">0</span>
            <span class="drv-speed-unit">km/h</span>
            <span class="drv-gear-badge" data-drv="gear-val" aria-label="Gear">N</span>
          </div>
          <div class="drv-gauges">
            <div class="drv-gauge">
              <div class="drv-gauge-lbl"><span>Fuel</span><b data-drv="fuel-val">62L</b></div>
              <div class="drv-bar"><div class="drv-bar-fill fuel" data-drv="fuel-fill"></div></div>
            </div>
            <div class="drv-gauge">
              <div class="drv-gauge-lbl"><span>Condition</span><b data-drv="cond-val">92%</b></div>
              <div class="drv-bar"><div class="drv-bar-fill cond" data-drv="cond-fill"></div></div>
            </div>
            <div class="drv-pax-compact" aria-label="Passengers on board"><span>Pax</span><b data-drv="pax-val">0/18</b></div>
          </div>
          <div class="drv-cluster-flags">
            <span class="drv-ind" data-drv="ind-l" aria-label="Left indicator">${icon('steer-left')}</span>
            <button type="button" class="drv-tag" data-drv="engine-tag" data-action="toggle-engine" aria-label="Toggle engine" title="Toggle engine">${icon('engine')}</button>
            <span class="drv-tag" data-drv="lights-tag" aria-label="Headlights">${icon('light')}</span>
            <span class="drv-ind" data-drv="ind-r" aria-label="Right indicator">${icon('steer-right')}</span>
          </div>
        </div>
      </div>

      <div class="drv-touch-controls" data-testid="driving-touch-controls" role="group" aria-label="Touch driving controls">
        <div class="drv-touch-steer">
          <div class="drv-wheel-control" data-testid="touch-steering-wheel" role="group" aria-label="Rendered steering wheel">
            <div class="drv-wheel-illustration" aria-hidden="true"><span class="drv-wheel-spoke"></span><span class="drv-wheel-spoke"></span><span class="drv-wheel-spoke"></span><span class="drv-wheel-hub"></span></div>
            <button type="button" class="drv-wheel-hit drv-wheel-hit--left" data-touch="left" aria-label="Steer left" title="Steer left"></button>
            <button type="button" class="drv-wheel-hit drv-wheel-hit--right" data-touch="right" aria-label="Steer right" title="Steer right"></button>
          </div>
        </div>
        <div class="drv-touch-pedals">
          <button type="button" class="drv-touch-btn drv-touch-brake" data-touch="brake" aria-label="Brake or reverse" title="Brake or reverse"><span class="drv-pedal-tread" aria-hidden="true"></span><span class="drv-pedal-label">BRAKE</span><span class="drv-pedal-sub">REVERSE</span></button>
          <button type="button" class="drv-touch-btn drv-touch-gas" data-touch="gas" aria-label="Accelerate" title="Accelerate"><span class="drv-pedal-tread" aria-hidden="true"></span><span class="drv-pedal-label">GAS</span><span class="drv-pedal-sub">ACCELERATE</span></button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    const q = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
    this.elRoadName = q('[data-drv="road-name"]');
    this.elDistrict = q('[data-drv="district"]');
    this.elSpeedLimit = q('[data-drv="speed-limit"]');
    this.elEnforcement = q('[data-testid="drv-enforcement-status"]');
    this.elNavTarget = q('[data-drv="nav-target"]');
    this.elNavDist = q('[data-drv="nav-dist"]');
    this.elCash = q('[data-drv="cash"]');
    this.elClock = q('[data-drv="clock"]');
    this.elCamLabel = q('[data-drv="cam-label"]');
    this.elContract = q('[data-drv="contract"]');
    this.elExploreCount = q('[data-drv="explore-count"]');

    this.elTripPill = q('[data-testid="drv-passenger-trip"]');
    this.elTripDestination = q('[data-drv="trip-destination"]');
    this.elTripPax = q('[data-drv="trip-pax"]');
    this.elTripStatus = q('[data-testid="drv-stop-status"]');
    this.elTurnCard = q('[data-testid="drv-turn-guidance"]');
    this.elTurnIcon = q('[data-drv="turn-icon"]');
    this.elTurnHeadline = q('[data-drv="turn-headline"]');
    this.elTurnSubline = q('[data-drv="turn-subline"]');
    this.elTurnFullGuidance = q('[data-drv="turn-full-guidance"]');
    this.elTurnDistance = q('[data-drv="turn-distance"]');
    this.elOffRoute = q('[data-drv="turn-off-route"]');
    this.elSignalPill = q('[data-drv="signal-pill"]');
    this.elAlert = q('[data-drv="alert"]');
    this.elAlertText = q('[data-drv="alert-text"]');
    this.elAlertDetail = q('[data-drv="alert-detail"]');
    this.elToast = q('[data-drv="toast"]');
    this.elToastText = q('[data-drv="toast-text"]');
    this.elOnboarding = q('[data-testid="drv-driving-onboarding"]');
    this.elDrawer = q('[data-drv="drawer"]');
    this.elDrawerMissions = q('[data-drv="drawer-missions"]');
    this.elDrawerDistricts = q('[data-drv="drawer-districts"]');

    this.elMapModeBtn = q<HTMLButtonElement>('[data-testid="btn-drv-map-mode"]');
    this.elMapModeLabel = q('[data-drv="map-mode-label"]');
    this.elSensitivity = q<HTMLInputElement>('[data-drv="assist-sensitivity"]');
    this.elAssistButtons = q('[data-drv="drawer-assist-buttons"]');

    this.elPromptWrap = q('[data-drv="prompt-wrap"]');
    this.elPromptTitle = q('[data-drv="prompt-title"]');
    this.elPromptDetail = q('[data-drv="prompt-detail"]');
    this.elPromptBtn = q<HTMLButtonElement>('[data-drv="prompt-btn"]');
    this.elContextHint = q('[data-drv="context-hint"]');

    this.elSpeedVal = q('[data-drv="speed-val"]');
    this.elGearVal = q('[data-drv="gear-val"]');
    this.elFuelFill = q('[data-drv="fuel-fill"]');
    this.elFuelVal = q('[data-drv="fuel-val"]');
    this.elCondFill = q('[data-drv="cond-fill"]');
    this.elCondVal = q('[data-drv="cond-val"]');
    this.elPaxVal = q('[data-drv="pax-val"]');
    this.elIndL = q('[data-drv="ind-l"]');
    this.elIndR = q('[data-drv="ind-r"]');
    this.elLightsTag = q('[data-drv="lights-tag"]');
    this.elEngineTag = q('[data-drv="engine-tag"]');

    this.minimapCanvas = q<HTMLCanvasElement>('[data-drv="minimap"]');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.elMinimapCompass = q('[data-drv="minimap-compass"]');
    this.elMinimapWrap = q('[data-drv="minimap-wrap"]');
    this.elMinimapToggle = q<HTMLButtonElement>('[data-action="toggle-minimap"]');

    this.syncMapModeLabel();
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

  private syncMapModeLabel(): void {
    const label = this.minimapMode === 'heading_up' ? 'HDG UP' : 'NORTH UP';
    this.elMapModeLabel.textContent = label;
    this.elMapModeBtn.setAttribute(
      'aria-label',
      `Map orientation: ${label}. Toggle orientation`
    );
    this.elMapModeBtn.title = `Map orientation: ${label}`;
  }

  private toggleMinimapMode(): void {
    const next: MinimapMode = this.minimapMode === 'heading_up' ? 'north_up' : 'heading_up';
    this.minimapMode = saveDrivingPreferences({ minimapMode: next }).minimapMode;
    this.syncMapModeLabel();
    this.callbacks.onSetMinimapMode?.(this.minimapMode);
    this.lastHudSignature = '';
    this.lastMinimapUpdateMs = 0;
  }

  private toggleMinimapCollapsed(): void {
    this.minimapCollapsed = !this.minimapCollapsed;
    this.elMinimapWrap.classList.toggle('collapsed', this.minimapCollapsed);
    this.elMinimapToggle.setAttribute('aria-expanded', String(!this.minimapCollapsed));
    this.elMinimapToggle.setAttribute(
      'aria-label',
      this.minimapCollapsed ? 'Expand minimap' : 'Collapse minimap'
    );
    this.elMinimapToggle.title = this.minimapCollapsed ? 'Expand minimap' : 'Collapse minimap';
    this.lastHudSignature = '';
  }

  private hideToast(): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.elToast.classList.remove('visible', 'suppressed');
    this.lastToastText = '';
    this.toastRemainingMs = 3600;
    this.toastDeadlineMs = 0;
    this.lastHudSignature = '';
  }

  private closeDrawer(): void {
    this.drawerOpen = false;
    this.elDrawer.classList.add('hidden');
    this.root.classList.remove('drawer-open');
  }

  private wireActions(): void {
    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!btn) return;
      switch (btn.dataset.action) {
        case 'exit':
          this.hideToast();
          this.callbacks.onMarkOnboardingStep?.('return_manage');
          this.closeDrawer();
          this.callbacks.onExitDriving();
          break;
        case 'camera':
          this.callbacks.onCycleCamera();
          break;
        case 'lights':
          this.callbacks.onToggleLights();
          break;
        case 'toggle-engine':
          this.callbacks.onToggleEngine();
          break;
        case 'recover':
          this.callbacks.onRecover();
          break;
        case 'missions':
        case 'assist': {
          this.drawerOpen = !this.drawerOpen;
          this.elDrawer.classList.toggle('hidden', !this.drawerOpen);
          this.root.classList.toggle('drawer-open', this.drawerOpen);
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
        case 'toggle-minimap':
          this.toggleMinimapCollapsed();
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
          this.closeDrawer();
          break;
        case 'retry-campaign-mission':
          this.callbacks.onRetryCampaignMission?.();
          this.lastHudSignature = '';
          break;
        case 'abandon-campaign-mission':
          this.callbacks.onAbandonCampaignMission?.();
          this.lastHudSignature = '';
          break;
        case 'select-mission': {
          const mid = btn.dataset.missionId;
          if (mid) {
            this.callbacks.onSelectMission(mid);
            this.closeDrawer();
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
            this.closeDrawer();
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
    this.elSensitivity.addEventListener('input', () => {
      const raw = Number(this.elSensitivity.value);
      if (Number.isFinite(raw)) {
        this.applyAssist({ steeringSensitivity: raw });
      }
    });

    const bindHold = (selector: string, onDown: () => void, onUp: () => void) => {
      for (const el of this.root.querySelectorAll<HTMLElement>(selector)) {
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          el.classList.add('pressed');
          const wheel = this.root.querySelector<HTMLElement>('.drv-wheel-control');
          if (wheel && (el.dataset.touch === 'left' || el.dataset.touch === 'right')) {
            wheel.style.setProperty('--wheel-turn', el.dataset.touch === 'left' ? '-32deg' : '32deg');
          }
          onDown();
        });
        const release = () => {
          el.classList.remove('pressed');
          this.root.querySelector<HTMLElement>('.drv-wheel-control')?.style.setProperty('--wheel-turn', '0deg');
          onUp();
        };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', release);
      }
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
      this.closeDrawer();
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
    // Throttle DOM cluster mutations to ~12 Hz (80 ms) so Driving Mode never triggers 60 Hz DOM reflows.
    if (now - this.lastHudUpdateMs >= 80) {
      this.lastHudUpdateMs = now;
      this.updateDomElements(session, snapshot, cameraMode);
    }
    // Throttle 2D canvas minimap redraw to ~7 Hz (140 ms).
    if (now - this.lastMinimapUpdateMs >= 140) {
      this.lastMinimapUpdateMs = now;
      this.drawMinimap(session);
    }
  }

  private syncDrivingOnboarding(
    snapshot: SimulationSnapshot,
    trip: ActivePassengerTrip | null,
    summary: DrivingSessionSummary,
    speedKmh: number
  ): OnboardingStepPresentation | null {
    const guide = snapshot.onboardingGuide;
    const step = getActiveOnboardingStep(guide, {
      inDrivingMode: true,
      pickupName: trip?.originName,
      destinationName: trip?.destinationName,
    });
    // KE-UI1: compact coachmark only while the player is not actively moving;
    // it is dismissible and remains available from the help/controls drawer.
    const visible =
      Boolean(step) &&
      snapshot.missionSummary.activeEntry?.mission.id !== 'm1_01_first_fare' &&
      !guide.skipped &&
      !guide.minimized &&
      !isOnboardingComplete(guide) &&
      speedKmh < 8;
    this.elOnboarding.classList.toggle('hidden', !visible);
    if (step?.id === 'follow_gps' && summary.guidance.totalRemainingMeters > 0) {
      this.callbacks.onMarkOnboardingStep?.('follow_gps');
    }
    if (!step || !visible) {
      this.lastOnboardingStepId = '';
      return null;
    }
    const key = `${step.id}|${step.title}|${step.hint}`;
    if (key === this.lastOnboardingStepId) return step;
    this.lastOnboardingStepId = key;
    const compact = compactOnboardingCopy(step.id);
    this.elOnboarding.querySelector('[data-drv="guide-step"]')!.textContent =
      `Step ${step.stepNumber}/${step.totalSteps}`;
    this.elOnboarding.querySelector('[data-drv="guide-title"]')!.textContent = compact.title;
    this.elOnboarding.querySelector('[data-drv="guide-hint"]')!.textContent = compact.hint;
    this.elOnboarding.querySelector('[data-drv="guide-full-title"]')!.textContent = step.title;
    this.elOnboarding.querySelector('[data-drv="guide-full-hint"]')!.textContent = step.hint;
    return step;
  }

  /** One authoritative destination, distance and passenger indicator. */
  private updateTripPresentation(summary: DrivingSessionSummary): void {
    const trip = summary.activePassengerTrip;
    this.elNavTarget.textContent = trip?.destinationName ?? summary.navTargetName;
    this.elNavDist.textContent = formatNavDistance(summary.navRoadDistanceMeters);
    this.elRoadName.title = summary.roadName;
    this.elNavTarget.title = this.elNavTarget.textContent;

    if (!trip) {
      this.elTripPill.classList.add('hidden');
      this.elTripPill.setAttribute('aria-label', 'No passengers on board');
      return;
    }
    this.elTripPill.classList.remove('hidden');
    this.elTripDestination.textContent = trip.destinationName;
    this.elTripPax.textContent = `${trip.passengerCount} on board`;
    this.elTripPill.setAttribute('aria-label', `${trip.passengerCount} passengers on board`);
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

  /** One compact maneuver cue — no total-distance paragraph. */
  private updateGuidance(summary: DrivingSessionSummary): void {
    const g = summary.guidance;
    this.elTurnCard.classList.remove('hidden');
    if (TURN_ICONS[g.maneuver]) {
      this.elTurnIcon.innerHTML = icon(TURN_ICONS[g.maneuver]);
    }
    this.elTurnHeadline.textContent = visibleTurnHeadline(g.maneuver);
    this.elTurnSubline.textContent = visibleTurnSubline(g);
    // Preserve the full engine-authored guidance for assistive technology only;
    // the visible cue never repeats destination or total-remaining distance.
    this.elTurnFullGuidance.textContent = [g.headline, g.subline].filter(Boolean).join(' · ');
    const cueDistance = g.distanceToTurnMeters > 0
      ? g.distanceToTurnMeters
      : g.totalRemainingMeters;
    this.elTurnDistance.textContent = `IN ${formatNavDistance(cueDistance)}`;
    this.elOffRoute.textContent = g.offRoute ? 'Off route — return to the amber line' : '';
  }

  private updateEnforcementStatus(summary: DrivingSessionSummary, phys: DrivingPhysicsState): void {
    const cautions = summary.speedingCautionsThisSession;
    const citations = summary.speedingCitationsThisSession;
    const overspeed = phys.speedKmh > phys.speedLimitKmh + 8;
    this.elEnforcement.classList.remove('clear', 'caution', 'citation');
    if (citations > 0) {
      this.elEnforcement.textContent = `ZRP FINED (${citations})`;
      this.elEnforcement.classList.add('citation');
    } else if (cautions > 0) {
      this.elEnforcement.textContent = `ZRP CAUTION (${cautions})`;
      this.elEnforcement.classList.add('caution');
    } else if (overspeed) {
      this.elEnforcement.textContent = `SLOW TO ${Math.round(phys.speedLimitKmh)}`;
      this.elEnforcement.classList.add('caution');
    } else {
      this.elEnforcement.textContent = 'ZRP CLEAR';
      this.elEnforcement.classList.add('clear');
    }

    // KE-GEO3: Functional Traffic Robot HUD indicator (distinguishes OSM vs EST provenance)
    const sig = summary.aheadSignal;
    if (sig) {
      const tag = sig.controlSource === 'osm_mapped_signal' ? 'OSM' : 'EST';
      const compact = typeof window !== 'undefined' && window.innerWidth <= 520;
      const label = compact
        ? sig.aspect === 'red'
          ? `RED ${sig.distanceMeters}m`
          : sig.aspect === 'amber'
            ? `AMB ${sig.distanceMeters}m`
            : `GRN ${sig.distanceMeters}m`
        : sig.aspect === 'red'
          ? `RED · STOP (${sig.distanceMeters}m · ${tag})`
          : sig.aspect === 'amber'
            ? `AMBER · SLOW (${sig.distanceMeters}m · ${tag})`
            : `GREEN (${sig.distanceMeters}m · ${tag})`;
      this.elSignalPill.textContent = label;
      this.elSignalPill.classList.remove('hidden');
      this.elSignalPill.style.cssText =
        sig.aspect === 'red'
          ? 'display:inline-flex;align-items:center;padding:2px 6px;border-radius:4px;font:700 10px/1.2 "IBM Plex Mono",monospace;background:#7f1d1d;color:#fecaca;border:1px solid #ef4444;white-space:nowrap;flex-shrink:0;'
          : sig.aspect === 'amber'
            ? 'display:inline-flex;align-items:center;padding:2px 6px;border-radius:4px;font:700 10px/1.2 "IBM Plex Mono",monospace;background:#78350f;color:#fde68a;border:1px solid #f59e0b;white-space:nowrap;flex-shrink:0;'
            : 'display:inline-flex;align-items:center;padding:2px 6px;border-radius:4px;font:700 10px/1.2 "IBM Plex Mono",monospace;background:#14532d;color:#bbf7d0;border:1px solid #22c55e;white-space:nowrap;flex-shrink:0;';
    } else {
      this.elSignalPill.classList.add('hidden');
      this.elSignalPill.textContent = '';
    }
  }

  /** Retained for compatibility; the visual cue is the single prompt/action. */
  private updateContextHint(summary: DrivingSessionSummary, phys: DrivingPhysicsState): void {
    let hint = '';
    if (summary.nearbyPrompt?.canExecute) {
      // The contextual action button already names the exact interaction; do not
      // repeat it in a second edge hint while the player is lining up to stop.
      hint = '';
    } else if (summary.wrongWay) {
      hint = 'TURN AROUND — THIS LANE RUNS ONE WAY';
    } else if (summary.guidance.offRoute) {
      hint = 'R — RECOVER TO THE AMBER ROUTE';
    } else if (phys.speedKmh > phys.speedLimitKmh + 8) {
      hint = `BRAKE — ${Math.round(phys.speedLimitKmh)} KM/H LIMIT`;
    } else if (phys.speedKmh < 1 && phys.gear === 'N' && phys.engineRunning) {
      hint = 'GAS — PULL AWAY';
    }
    this.elContextHint.textContent = hint;
  }

  /** One edge-aligned critical warning; no centre-screen card. */
  private updateAlert(summary: DrivingSessionSummary, phys: DrivingPhysicsState): boolean {
    let fullText = '';
    const trip = summary.activePassengerTrip;
    if (summary.nearbyPrompt?.kind === 'wrong_stop' && trip) {
      fullText = `Wrong stop · Continue to ${trip.destinationName}`;
    } else if (summary.wrongWay) {
      fullText = 'Wrong way · Turn around — this lane runs one way';
    } else if (summary.guidance.offRoute) {
      fullText = 'Off route · Return to the amber line';
    } else if (phys.speedKmh > phys.speedLimitKmh + 8) {
      fullText = `Speeding · ${Math.round(phys.speedLimitKmh)} km/h limit`;
    }
    const destination = trip?.destinationName;
    const destinationIndex = destination ? fullText.indexOf(destination) : -1;
    const visibleText =
      destinationIndex >= 0 ? fullText.split('·')[0]!.trim() : fullText;
    this.elAlertText.textContent = visibleText;
    this.elAlertDetail.textContent = fullText;
    this.elAlert.classList.toggle('hidden', !fullText);
    return Boolean(fullText);
  }

  /** Only an available, executable interaction creates a prompt. */
  private updatePrompt(summary: DrivingSessionSummary): boolean {
    const prompt = summary.nearbyPrompt;
    const show = Boolean(prompt && prompt.canExecute && prompt.kind !== 'wrong_stop');
    if (!show) {
      this.lastPromptKind = undefined;
      this.elPromptWrap.classList.add('hidden');
      this.elPromptWrap.classList.remove('correct-stop', 'wrong-stop');
      this.elPromptBtn.disabled = true;
      return false;
    }
    const activePrompt = prompt!;
    this.lastPromptKind = activePrompt.kind;
    this.elPromptWrap.classList.remove('hidden');
    // The top strip already owns the destination display. Keep the full engine
    // label for assistive technology, but show only the action in the prompt.
    const destination = summary.activePassengerTrip?.destinationName;
    const destinationIndex = destination ? activePrompt.label.indexOf(destination) : -1;
    const actionOnly =
      destinationIndex >= 0
        ? activePrompt.label
          .slice(0, destinationIndex)
          .replace(/[^\p{L}\p{N}\s]+$/u, '')
          .trim()
        : '';
    this.elPromptTitle.textContent =
      actionOnly.length >= 3 ? actionOnly : promptButtonLabel(activePrompt.kind).replace(/\s*\[E\]$/, '').trim();
    this.elPromptDetail.textContent = `${activePrompt.label} — ${activePrompt.detail}`;
    this.elPromptBtn.disabled = false;
    this.elPromptBtn.textContent = promptButtonLabel(activePrompt.kind);
    this.elPromptBtn.setAttribute('aria-label', activePrompt.label);
    const trip = summary.activePassengerTrip;
    const correct =
      activePrompt.kind === 'alight_passengers' &&
      trip?.destinationPoiId === activePrompt.poi.id;
    this.elPromptWrap.classList.toggle('correct-stop', correct);
    this.elPromptWrap.classList.toggle('wrong-stop', false);
    return true;
  }

  private updateToast(summary: DrivingSessionSummary, suppressed: boolean): void {
    if (summary.lastNotification && summary.lastNotification !== this.lastToastText) {
      this.lastToastText = summary.lastNotification;
      this.elToastText.textContent = summary.lastNotification;
      this.toastRemainingMs = 3600;
      this.elToast.classList.add('visible');
      if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
      this.toastDeadlineMs = 0;
    }

    this.elToast.classList.toggle('suppressed', suppressed);
    if (suppressed) {
      if (this.toastTimer !== null) {
        this.toastRemainingMs = Math.max(0, this.toastDeadlineMs - performance.now());
        window.clearTimeout(this.toastTimer);
        this.toastTimer = null;
      }
      return;
    }

    if (this.lastToastText && this.toastTimer === null && this.toastRemainingMs > 0) {
      this.elToast.classList.add('visible');
      this.toastDeadlineMs = performance.now() + this.toastRemainingMs;
      this.toastTimer = window.setTimeout(() => {
        this.toastTimer = null;
        this.toastRemainingMs = 0;
        this.elToast.classList.remove('visible');
        this.lastHudSignature = '';
      }, this.toastRemainingMs);
    }
  }

  private updateCluster(phys: DrivingPhysicsState, veh: FleetVehicle): void {
    this.elSpeedVal.textContent = String(Math.round(phys.speedKmh));
    this.elGearVal.textContent = phys.gear;
    this.elGearVal.classList.toggle('reverse', phys.gear === 'R');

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

    const step = this.syncDrivingOnboarding(
      snapshot,
      summary.activePassengerTrip,
      summary,
      phys.speedKmh
    );
    const toastVisible = this.elToast.classList.contains('visible');
    const sig = [
      Math.round(phys.speedKmh), phys.gear, Math.round(veh.fuelLevelLitres),
      Math.round(veh.condition), veh.passengersOnBoard,
      Math.round(snapshot.company.finances.cash), Math.floor(snapshot.clock.minuteOfDay),
      summary.speedingCautionsThisSession, summary.speedingCitationsThisSession,
      cameraMode, summary.roadName, summary.osmHighway, summary.navRoadDistanceMeters,
      summary.wrongWay, summary.nearbyPrompt?.label ?? '', summary.nearbyPrompt?.kind ?? '',
      summary.nearbyPrompt?.canExecute ?? false, summary.nearbyPrompt?.poi.id ?? '',
      summary.activeContract?.id ?? '', summary.activeContract?.failedReason ?? '',
      summary.lastNotification ?? '', toastVisible, this.drawerOpen,
      phys.headlightsOn, phys.engineRunning, phys.indicatorLeft, phys.indicatorRight,
      phys.hazardsOn, summary.activePassengerTrip?.destinationName ?? '',
      summary.activePassengerTrip?.originName ?? '', summary.activePassengerTrip?.passengerCount ?? 0,
      summary.activePassengerTrip?.destinationPoiId ?? '',
      summary.guidance.icon, summary.guidance.headline, summary.guidance.subline,
      summary.guidance.distanceToTurnMeters, summary.guidance.totalRemainingMeters,
      summary.guidance.nextRoadName ?? '', summary.guidance.offRoute,
      this.currentAssist.assistMode, this.currentAssist.steeringSensitivity,
      step?.id ?? '', snapshot.onboardingGuide.skipped,
      snapshot.onboardingGuide.minimized, snapshot.onboardingGuide.completedSteps.length,
      snapshot.missionSummary.activeEntry?.mission.id ?? '',
      snapshot.missionSummary.activeEntry?.availability ?? '',
      snapshot.missionSummary.activeEntry?.remainingTimeSec ?? '',
      snapshot.missionSummary.activeEntry?.primaryProgress.map((o) => `${o.current}/${o.target}`).join(',') ?? '',
      this.minimapMode,
    ].join('|');
    if (sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    this.elRoadName.textContent = summary.roadName;
    this.elDistrict.textContent = summary.districtName;
    this.elSpeedLimit.textContent = String(phys.speedLimitKmh);
    this.elSpeedLimit.setAttribute('aria-label', `Speed limit ${Math.round(phys.speedLimitKmh)} km/h`);
    this.elSpeedLimit.classList.toggle('overspeed', phys.speedKmh > phys.speedLimitKmh + 8);
    this.updateEnforcementStatus(summary, phys);
    this.updateTripPresentation(summary);
    this.updateGuidance(summary);
    this.updateContextHint(summary, phys);

    this.elCash.textContent = `US$${Math.round(snapshot.company.finances.cash).toLocaleString()}`;
    const h = String(Math.floor(snapshot.clock.minuteOfDay / 60)).padStart(2, '0');
    const m = String(Math.floor(snapshot.clock.minuteOfDay % 60)).padStart(2, '0');
    this.elClock.textContent = `Day ${snapshot.clock.day} · ${h}:${m}`;
    this.elCamLabel.textContent = cameraMode.replace('_', ' ').toUpperCase();
    this.elExploreCount.textContent = `${summary.discoveredDistrictCount}/${GREATER_HARARE_DISTRICTS.length}`;

    const activeCampaignMission = snapshot.missionSummary.activeEntry;
    if (activeCampaignMission) {
      const m = activeCampaignMission.mission;
      if (activeCampaignMission.availability === 'failed') {
        this.elContract.className = 'drv-contract-pill drv-contract-failed';
        this.elContract.innerHTML = `
          <span>Mission Failed: ${activeCampaignMission.failedReason ?? m.title}</span>
          <button type="button" class="drv-pill-retry" data-action="retry-campaign-mission" data-testid="btn-drv-retry-mission">Retry</button>
          <button type="button" class="drv-pill-retry" data-action="abandon-campaign-mission">Free Play</button>
        `;
      } else {
        const nextObj = activeCampaignMission.primaryProgress.find((o) => !o.completed);
        const timerTxt =
          activeCampaignMission.remainingTimeSec !== null
            ? ` · ${activeCampaignMission.remainingTimeSec}s`
            : '';
        this.elContract.className = 'drv-contract-pill';
        this.elContract.textContent = `M${m.chapterNumber}.${m.sequenceIndex} ${m.title}${timerTxt} · ${nextObj ? `${nextObj.label} (${nextObj.current}/${nextObj.target})` : 'Ready'}`;
      }
      this.elContract.classList.remove('hidden');
    } else if (summary.activeContract && !summary.activeContract.completed) {
      const c = summary.activeContract;
      if (c.failedReason) {
        this.elContract.className = 'drv-contract-pill drv-contract-failed';
        this.elContract.innerHTML = `
          <span>Failed: ${c.failedReason}</span>
          <button type="button" class="drv-pill-retry" data-action="retry-contract">Try again</button>
          <button type="button" class="drv-pill-retry" data-action="missions">Switch</button>
        `;
      } else {
        this.elContract.className = 'drv-contract-pill';
        const limit = c.constraints?.timeLimitSeconds;
        const timerTxt = limit ? ` · ${Math.max(0, Math.ceil(limit - c.elapsedSeconds))}s` : '';
        this.elContract.textContent = `${c.title}${timerTxt} · +US$${c.rewardCash}`;
      }
      this.elContract.classList.remove('hidden');
    } else {
      this.elContract.classList.add('hidden');
    }

    const promptVisible = this.updatePrompt(summary);
    const alertVisible = this.updateAlert(summary, phys);
    const coachmarkVisible = !this.elOnboarding.classList.contains('hidden');
    this.updateToast(summary, alertVisible || promptVisible || this.drawerOpen || coachmarkVisible);

    for (const btn of this.elAssistButtons.querySelectorAll<HTMLButtonElement>('[data-assist-mode]')) {
      btn.classList.toggle('active', btn.dataset.assistMode === this.currentAssist.assistMode);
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
    this.updateCluster(phys, veh);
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
        const cdTag = m.onCooldownToday ? ' · Done today' : '';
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

    ctx.fillStyle = '#202830';
    ctx.fillRect(0, 0, w, h);

    const localSegs = getHarareRoadSegmentsInRect(
      px - radiusM,
      px + radiusM,
      pz - radiusM,
      pz + radiusM
    );

    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3A4550';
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

    ctx.strokeStyle = '#6B7783';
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

    ctx.strokeStyle = '#9AA5B0';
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

    if (session.navRoute.reachable && session.navRoute.points.length >= 2) {
      ctx.strokeStyle = '#E9A33A';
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

    for (const poi of HARARE_OPEN_WORLD.pois) {
      const { sx, sy } = project(poi.x, poi.z);
      if (sx < -6 || sx > w + 6 || sy < -6 || sy > h + 6) continue;
      ctx.fillStyle =
        poi.kind === 'fuel_station'
          ? '#7FB08A'
          : poi.kind === 'workshop'
            ? '#7C96B8'
            : poi.kind === 'zrp_checkpoint'
              ? '#DC5A52'
              : '#E9A33A';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const nav = session.getNavigationTarget();
    let { sx: nx, sy: ny } = project(nav.x, nav.z);
    nx -= cx;
    ny -= cy;
    const nd = Math.hypot(nx, ny);
    if (nd > cx - 8 && nd > 0) {
      nx = (nx / nd) * (cx - 8);
      ny = (ny / nd) * (cy - 8);
    }
    ctx.strokeStyle = '#E9A33A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + nx, cy + ny, 5.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#AEB8C1';
    for (const car of session.traffic.agents) {
      const { sx, sy } = project(car.x, car.z);
      if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
      ctx.fillRect(sx - 1.4, sy - 1.4, 2.8, 2.8);
    }

    ctx.save();
    ctx.translate(cx, cy);
    if (!headingUp) ctx.rotate(Math.PI - headingRad);
    ctx.fillStyle = '#E9A33A';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.6, 5.5);
    ctx.lineTo(-4.6, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const compassAngle = getMinimapNorthAngleRad(headingRad, headingUp);
    const displayScale = this.minimapCanvas.clientWidth > 0
      ? this.minimapCanvas.clientWidth / w
      : 1;
    const ringR = 66 * displayScale;
    this.elMinimapCompass.style.left = `${(cx + Math.cos(compassAngle) * ringR) * displayScale}px`;
    this.elMinimapCompass.style.top = `${(cy + Math.sin(compassAngle) * ringR) * displayScale}px`;
  }

  public dispose(): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.root.remove();
  }
}
