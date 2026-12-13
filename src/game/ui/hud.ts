import {
  getBuildableStructures,
  getStructureDefinition,
  getStructureTotalBuildCost,
  RANK_LEVEL_SPECS,
} from '../construction/catalog';
import {
  computeConstructionBonuses,
  getNextRankUpgradeSpec,
  type RotationDeg,
} from '../construction/manager';
import { formatCategoryLabel } from '../economy/ledger';
import {
  computeEarlyPayoffAmount,
  CREDIT_CONFIG,
  LOAN_CATALOG,
  type LoanOfferId,
} from '../economy/loans';
import {
  computeVehicleCrewEffects,
  STAFF_CONFIG,
  TRAIT_LABELS,
} from '../employees/staffManager';
import type { ShiftPattern } from '../employees/types';
import {
  ENTREPRENEUR_TIERS,
  getTierSpecById,
} from '../progression/progressionEngine';
import { PLAYSTYLE_BADGES } from '../progression/playstylePerks';
import {
  COMPETITIVE_ACTION_SPECS,
  type CompetitiveActionId,
} from '../competitors/competitorEngine';
import {
  COMPLIANCE_COSTS,
  DRIVER_COMPLIANCE_COSTS,
  type ComplianceItemKey,
  type DriverComplianceItemKey,
} from '../compliance/complianceEngine';
import type { FuelMarketSnapshot } from '../operations/zimbabweChaosEngine';
import {
  getAssociationModifiers,
  HCOA_TIER_SPECS,
  type AssociationActionId,
} from '../politics/associationEngine';
import type { AudioMixPatch, AudioMixSettings } from '../audio/audioTypes';
import { DEFAULT_AUDIO_MIX } from '../audio/audioSettings';
import {
  GRAPHICS_QUALITY_PRESETS,
  type GraphicsQualityPreset,
} from '../rendering/graphicsQuality';
import type { SaveSlotId, SaveSlotSummary } from '../persistence/storage';
import type { SelectionState3D as SelectionState } from '../rendering/three/selection/raycastSelector';
import type { SimulationSnapshot } from '../simulation/engine';
import {
  getActiveOnboardingStep,
  isOnboardingComplete,
  type OnboardingStepId,
} from '../simulation/onboardingGuide';
import {
  countManifestAlighting,
  countManifestBoarding,
  getManifestDestinationBreakdown,
  makeQueueKey,
} from '../simulation/passengerSystem';
import type { SimSpeed } from '../simulation/types';
import {
  getRouteById,
  resolveRouteDirectionalPath,
} from '../routes/harareRoutes';
import { CAMPAIGN_STAGES } from '../missions/campaignMissions';
import type { MissionBoardEntry } from '../missions/types';
import { getChapterByNumber, HARARE_STORY_CHAPTERS } from '../story/chapters';
import {
  getCharacterById,
  getRelationshipStandingLabel,
  HARARE_STORY_CAST,
} from '../story/characters';
import {
  getAvailableChoicesForDecision,
  resolveDynamicChapterBrief,
  resolveDynamicDecisionDialogue,
} from '../story/storyEngine';
import {
  computeOffscreenLegDistanceKm,
  getDistrictById,
  GREATER_HARARE_DISTRICTS,
  isDistrictUnlocked,
  type MetropolitanDistrictId,
} from '../world/metropolitanHarare';
import { getVehicleArchetype } from '../vehicles/catalog';
import { getComponentById } from '../vehicles/components';
import { computeRefuelCost, computeRepairCost } from '../vehicles/garage';
import { ICONS } from './icons';
import { drawBrandCanvases } from './brand';

function drawMetropolitanNetwork(
  canvas: HTMLCanvasElement,
  unlockedDistrictIds: readonly string[],
  fleet: SimulationSnapshot['fleet']
): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const sx = canvas.width / 320;
  const sy = canvas.height / 255;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#232a31';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const cbd = getDistrictById('cbd')!;
  const cx = cbd.mapX * 3.2;
  const cy = cbd.mapY * 2.5;
  for (const district of GREATER_HARARE_DISTRICTS) {
    if (district.id === 'cbd') continue;
    const unlocked = unlockedDistrictIds.includes(district.id);
    context.beginPath();
    context.setLineDash(unlocked ? [] : [8, 6]);
    context.strokeStyle = unlocked ? `${district.color}c8` : '#8e98a16b';
    context.lineWidth = unlocked ? 4 : 2;
    context.moveTo(cx * sx, cy * sy);
    context.lineTo(district.mapX * 3.2 * sx, district.mapY * 2.5 * sy);
    context.stroke();
  }
  context.setLineDash([]);

  for (const vehicle of fleet) {
    const route = getRouteById(vehicle.assignedRouteId);
    const district = route ? getDistrictById(route.district) : undefined;
    if (!district || district.id === 'cbd') continue;
    const progress = Math.max(0.06, Math.min(0.96, vehicle.metropolitan?.corridorProgress01 ?? 0.08));
    const x = cx + (district.mapX * 3.2 - cx) * progress;
    const y = cy + (district.mapY * 2.5 - cy) * progress;
    context.beginPath();
    context.fillStyle = vehicle.metropolitan?.simTier === 'offscreen_corridor' ? '#f59e0b' : '#579b4b';
    context.strokeStyle = '#1f252b';
    context.lineWidth = 3;
    context.arc(x * sx, y * sy, 5.5, 0, Math.PI * 2);
    context.fill();
    context.stroke();
  }
}

export type NavTab =
  | 'city'
  | 'story'
  | 'fleet'
  | 'routes'
  | 'staff'
  | 'market'
  | 'empire'
  | 'rank'
  | 'finance'
  | 'build';
export type StaffSubTab = 'roster' | 'recruit' | 'incidents';
export type FinanceSubTab = 'overview' | 'ledger' | 'loans' | 'saves';
export type MarketSubTab =
  | 'rivals'
  | 'compliance'
  | 'ops'
  | 'events'
  | 'association'
  | 'reputation';
export type RoutesSubTab = 'corridors' | 'map';
export type FleetFilter = 'all' | 'local' | 'offscreen' | 'alerts';
export type StorySubTab = 'chapter' | 'missions' | 'cast' | 'chronicle';

export interface ActiveBuildBannerState {
  active: boolean;
  definitionId: string | null;
  rotationDeg: RotationDeg;
  valid: boolean;
  reason?: string;
}

export interface HudCallbacks {
  onTogglePause: () => void;
  onSetSpeed: (speed: SimSpeed) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
  onSelectVehicle: (vehicleId: string, focusCamera?: boolean) => void;
  onSelectRank: (focusCamera?: boolean) => void;
  onSelectRoute: (routeId: string, focusCamera?: boolean) => void;
  onAcquireRoute: (routeId: string) => void;
  onAssignVehicleToRoute: (vehicleId: string, routeId: string) => void;
  onDispatchVehicle: (vehicleId: string) => void;
  onAdjustRouteFare: (routeId: string, direction: 'up' | 'down') => void;
  onToggleRouteOverlay: () => void;
  onClearSelection: () => void;
  onToggleFollowVehicle: (vehicleId: string) => void;
  onOpenGarage: (vehicleId?: string) => void;
  onStartBuildStructure: (definitionId: string) => void;
  onRotateBuildPreview: () => void;
  onCancelBuildMode: () => void;
  onUpgradeRank: () => void;
  onUpgradeStructure: (structureId: string) => void;
  onDemolishStructure: (structureId: string) => void;
  onHireCandidate: (candidateId: string) => void;
  onRejectCandidate: (candidateId: string) => void;
  onRefreshCandidates: () => void;
  onDismissEmployee: (employeeId: string) => void;
  onAssignEmployee: (employeeId: string, vehicleId: string | null) => void;
  onSetEmployeeShift: (employeeId: string, shift: ShiftPattern) => void;
  onRestEmployee: (employeeId: string) => void;
  onResolveIncident: (incidentId: string, optionId: string) => void;
  onTakeLoan: (offerId: LoanOfferId) => void;
  onPayOffLoan: (loanId: string) => void;
  onSaveToSlot: (slotId: SaveSlotId) => Promise<void>;
  onLoadFromSlot: (slotId: SaveSlotId) => Promise<void>;
  onDeleteSlot: (slotId: SaveSlotId) => Promise<void>;
  onRefreshSaveSlots: () => Promise<void>;
  onRespondToEvent: (optionId: string) => void;
  onToggleAudioMute: () => boolean;
  onUnlockDistrict: (districtId: MetropolitanDistrictId) => void;
  onMakeStoryDecision: (decisionId: string, choiceId: string) => void;
  onDismissOnboarding: () => void;
  onStartCampaignMission?: (missionId: string) => void;
  onRetryCampaignMission?: () => void;
  onAbandonCampaignMission?: () => void;
  onEnterDrivingFromMission?: () => void;
  /** Progressive first-shift guide — additive optional hooks (story dismissal above is separate). */
  onMarkOnboardingStep?: (stepId: OnboardingStepId) => void;
  onSetOnboardingSkipped?: (skipped: boolean) => void;
  onSetOnboardingMinimized?: (minimized: boolean) => void;
  onRestartGuide?: () => void;
  onRepairVehicle: (vehicleId: string) => void;
  onRefuelVehicle: (vehicleId: string) => void;
  onAssociationAction: (actionId: AssociationActionId) => void;
  onRenewVehicleCompliance: (vehicleId: string, item: ComplianceItemKey) => void;
  onRenewDriverCompliance: (employeeId: string, item: DriverComplianceItemKey) => void;
  onReleaseImpoundedVehicle: (vehicleId: string) => void;
  onReleaseDetainedDriver: (employeeId: string) => void;
  onResolveRoadsideEncounter: (choiceId: string) => void;
  onCompetitiveAction: (routeId: string, actionId: CompetitiveActionId) => void;
  onRestockChangeFloat: () => void;
  onSetFuelSource: (source: FuelMarketSnapshot['selectedSource']) => void;
  onResolveZimbabweIncident: (choiceId: string) => void;
  onOpenAccount: (tab?: 'account' | 'feedback') => void;
  onEnterDrivingMode: (vehicleId?: string) => void;
  onReturnWelcome: () => Promise<void>;
  onSaveGame: () => Promise<void>;
  onOpenNewCampaign?: () => void;
  onRestoreBackupSlot?: (slotId: SaveSlotId) => Promise<void>;
  getAudioMix?: () => AudioMixSettings;
  onUpdateAudioMix?: (patch: AudioMixPatch) => void;
  getGraphicsQuality?: () => GraphicsQualityPreset;
  onSetGraphicsQuality?: (preset: GraphicsQualityPreset) => void;
  getTelemetryConsent?: () => boolean;
  getTelemetryEventCount?: () => number;
  onSetTelemetryConsent?: (granted: boolean) => void;
  onExportDiagnostics?: () => void;
  onClearTelemetry?: () => void;
}

export interface CelebrationPayload {
  kicker: string;
  title: string;
  detail: string;
  rewardText?: string;
  tone?: 'amber' | 'green';
}

export class GameHud {
  private readonly root: HTMLElement;
  private readonly callbacks: HudCallbacks;
  private activeTab: NavTab = 'city';
  private activeStaffSubTab: StaffSubTab = 'roster';
  private activeFinanceSubTab: FinanceSubTab = 'overview';
  private activeMarketSubTab: MarketSubTab = 'rivals';
  private activeRoutesSubTab: RoutesSubTab = 'corridors';
  private activeFleetFilter: FleetFilter = 'all';
  private activeStorySubTab: StorySubTab = 'chapter';
  private selectedDistrictId: MetropolitanDistrictId = 'southerton';
  private saveSlots: SaveSlotSummary[] = [];
  private followingVehicleId: string | null = null;
  private routeOverlayEnabled = true;
  private saveBannerText = '';
  private saveBannerTimer: number | null = null;
  private deferredSaveBannerText = '';
  private buildBannerState: ActiveBuildBannerState = {
    active: false,
    definitionId: null,
    rotationDeg: 0,
    valid: false,
  };

  // Cached DOM references
  private cashEl!: HTMLElement;
  private revEl!: HTMLElement;
  private fleetCountEl!: HTMLElement;
  private repEl!: HTMLElement;
  private dayEl!: HTMLElement;
  private clockEl!: HTMLElement;
  private periodEl!: HTMLElement;
  private pauseBtn!: HTMLButtonElement;
  private speedBtns!: Map<SimSpeed, HTMLButtonElement>;
  private tickerEl!: HTMLElement;
  private drawerEl!: HTMLElement;
  private inspectorEl!: HTMLElement;
  private buildBannerEl!: HTMLElement;
  private storyPillEl!: HTMLElement;
  private onboardingStripEl!: HTMLElement;
  private celebrationEl!: HTMLElement;
  private cashDeltaSlotEl!: HTMLElement;
  private navButtons!: Map<NavTab, HTMLButtonElement>;
  private saveStatusEl!: HTMLElement;
  private perfOverlayEl!: HTMLElement;
  private perfOverlayVisible = false;
  private hudFocusMode = false;
  private celebrationTimer: number | null = null;

  private lastDrawerKey = '';
  private lastInspectorKey = '';
  private lastStoryPillKey = '';
  private lastOnboardingStripKey = '';
  private lastSnapshotForOnboarding: SimulationSnapshot | null = null;
  private onboardingLocalOverride: { skipped?: boolean; minimized?: boolean } = {};
  private lastPausedState: boolean | null = null;
  private lastCashWhole: number | null = null;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.buildShell();
  }

  public setHidden(hidden: boolean): void {
    this.root.classList.toggle('hidden', hidden);
  }

  public setFollowingVehicle(vehicleId: string | null): void {
    this.followingVehicleId = vehicleId;
    this.lastInspectorKey = '';
  }

  public setRouteOverlayEnabled(enabled: boolean): void {
    this.routeOverlayEnabled = enabled;
    this.lastDrawerKey = '';
    this.lastInspectorKey = '';
  }

  public openRoutesDrawer(): void {
    this.activeTab = 'routes';
    this.lastDrawerKey = '';
    this.drawerEl.classList.remove('hidden');
    this.updateNavStyles();
  }

  public setPerfOverlayVisible(visible: boolean): void {
    this.perfOverlayVisible = visible;
    this.perfOverlayEl.classList.toggle('hidden', !visible);
  }

  public isPerfOverlayVisible(): boolean {
    return this.perfOverlayVisible;
  }

  public updatePerfOverlay(stats: {
    steadyDrawCalls: number;
    drawCalls: number;
    triangles: number;
    geometries: number;
    fps: number;
    rankLevel: 1 | 2 | 3;
    operationalStructures: number;
    fleetCount: number;
    routeOverlayActive: boolean;
  }): void {
    if (!this.perfOverlayVisible) return;
    const withinBudget = stats.steadyDrawCalls < 120;
    this.perfOverlayEl.innerHTML = `
      <div class="perf-overlay-head">
        <span class="perf-overlay-title">DISPLAY DIAGNOSTICS</span>
        <span class="perf-budget-pill ${withinBudget ? 'pass' : 'fail'}">${withinBudget ? 'WITHIN BUDGET' : 'OVER BUDGET'}</span>
      </div>
      <div class="perf-overlay-grid">
        <div class="perf-cell">
          <span>Draw Calls</span>
          <strong data-testid="perf-draw-calls">${stats.steadyDrawCalls} DC</strong>
        </div>
        <div class="perf-cell">
          <span>Triangles</span>
          <strong>${stats.triangles.toLocaleString()}</strong>
        </div>
        <div class="perf-cell">
          <span>Geometries</span>
          <strong>${stats.geometries}</strong>
        </div>
        <div class="perf-cell">
          <span>Frame Rate</span>
          <strong>${stats.fps} FPS</strong>
        </div>
      </div>
      <div class="perf-overlay-foot">
        <span>Rank L${stats.rankLevel}</span>
        <span>${stats.operationalStructures} Structures</span>
        <span>${stats.fleetCount} Kombis</span>
        <span>Overlay ${stats.routeOverlayActive ? 'ON' : 'OFF'}</span>
      </div>
    `;
  }

  public setBuildBanner(state: ActiveBuildBannerState): void {
    this.buildBannerState = state;
    if (!state.active || !state.definitionId) {
      this.buildBannerEl.classList.add('hidden');
      this.buildBannerEl.innerHTML = '';
      return;
    }

    const def = getStructureDefinition(state.definitionId);
    if (!def) return;
    const cost = getStructureTotalBuildCost(def);

    this.buildBannerEl.classList.remove('hidden');
    this.buildBannerEl.innerHTML = `
      <div class="build-banner-info">
        <span class="build-tag">BUILD MODE</span>
        <strong>${def.displayName}</strong>
        <span class="build-cost">$${cost.toLocaleString()}</span>
        <span class="build-valid-pill ${state.valid ? 'valid' : 'invalid'}" data-testid="build-validity-pill">
          ${state.valid ? 'Click plot to construct' : (state.reason ?? 'Invalid location')}
        </span>
      </div>
      <div class="build-banner-actions">
        <button class="mini-jump-btn" id="btn-build-rotate" data-testid="btn-build-rotate">
          Rotate (${state.rotationDeg}°) [R]
        </button>
        <button class="mini-jump-btn danger-outline" id="btn-build-cancel" data-testid="btn-build-cancel">
          Cancel [Esc]
        </button>
      </div>
    `;

    this.buildBannerEl
      .querySelector('#btn-build-rotate')
      ?.addEventListener('click', () => this.callbacks.onRotateBuildPreview());
    this.buildBannerEl
      .querySelector('#btn-build-cancel')
      ?.addEventListener('click', () => this.callbacks.onCancelBuildMode());
  }

  public openBuildDrawer(): void {
    this.activeTab = 'build';
    this.lastDrawerKey = '';
    this.drawerEl.classList.remove('hidden');
    this.syncToastWithDrawer();
    this.updateNavStyles();
  }

  public closeDrawer(): void {
    this.activeTab = 'city';
    this.drawerEl.classList.add('hidden');
    this.syncToastWithDrawer();
    this.updateNavStyles();
  }

  public showToast(message: string): void {
    if (this.activeTab !== 'city') {
      this.deferredSaveBannerText = message;
      this.saveBannerText = '';
      this.saveStatusEl.classList.remove('visible');
      if (this.saveBannerTimer !== null) {
        window.clearTimeout(this.saveBannerTimer);
        this.saveBannerTimer = null;
      }
      return;
    }
    this.displayToast(message);
  }

  private displayToast(message: string): void {
    this.saveBannerText = message;
    this.saveStatusEl.textContent = message;
    this.saveStatusEl.classList.add('visible');
    if (this.saveBannerTimer !== null) {
      window.clearTimeout(this.saveBannerTimer);
    }
    this.saveBannerTimer = window.setTimeout(() => {
      this.saveStatusEl.classList.remove('visible');
      this.saveBannerText = '';
    }, 2800);
  }

  private syncToastWithDrawer(): void {
    if (this.activeTab !== 'city') {
      if (this.saveBannerText) this.deferredSaveBannerText = this.saveBannerText;
      this.saveBannerText = '';
      this.saveStatusEl.classList.remove('visible');
      if (this.saveBannerTimer !== null) {
        window.clearTimeout(this.saveBannerTimer);
        this.saveBannerTimer = null;
      }
      return;
    }
    if (this.deferredSaveBannerText) {
      const message = this.deferredSaveBannerText;
      this.deferredSaveBannerText = '';
      this.displayToast(message);
    }
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <header class="hud-topbar" role="banner">
        <button class="brand-cluster brand-home-btn" id="btn-return-welcome" title="Save & Return to Welcome Page" data-testid="btn-return-welcome">
          <canvas class="ke-brand-canvas ke-brand-canvas--hud" data-ke-brand aria-label="Kombi Empire — Harare Central Rank"></canvas>
        </button>

        <div class="kpi-strip">
          <div class="kpi-card kpi-cash" data-testid="hud-cash">
            <span class="kpi-label">Company Cash</span>
            <span class="kpi-cash-wrap">
              <span class="kpi-value" id="hud-cash-val">US$0.00</span>
              <span id="hud-cash-delta-slot"></span>
            </span>
          </div>
          <div class="kpi-card kpi-rev" data-testid="hud-revenue">
            <span class="kpi-label">Today Revenue</span>
            <span class="kpi-value" id="hud-rev-val">+US$0.00</span>
          </div>
          <div class="kpi-card kpi-fleet" data-testid="hud-fleet">
            <span class="kpi-label">Active Fleet</span>
            <span class="kpi-value" id="hud-fleet-val">0</span>
          </div>
          <div class="kpi-card kpi-rep" data-testid="hud-reputation">
            <span class="kpi-label">Reputation</span>
            <span class="kpi-value"><span class="rep-star">${ICONS.star}</span><span id="hud-rep-val">0</span></span>
          </div>
        </div>

        <div class="topbar-actions">
          <button class="hud-action-btn hud-action-drive" id="btn-drive-top" title="Drive a Kombi in Open-World Harare" data-testid="btn-drive-top">
            <span class="btn-icon">${ICONS.kombi}</span>
            <span class="btn-label">Drive</span>
          </button>
          <button class="hud-action-btn hud-action-primary" id="btn-open-garage-top" title="Open 3D Kombi Garage & Dealership" data-testid="btn-garage-top">
            <span class="btn-icon">${ICONS.garage}</span>
            <span class="btn-label">Garage</span>
          </button>
          <button class="hud-action-btn" id="btn-save-game" title="Save Empire (Local + Cloud)" data-testid="btn-save">
            <span class="btn-icon">${ICONS.save}</span>
            <span class="btn-label">Save</span>
          </button>
          <button class="hud-action-btn" id="btn-open-account" title="Harare Operator Account, Cloud Saves & Feedback" data-testid="btn-open-account">
            <span class="acct-sync-dot sync-guest" id="hud-acct-dot" aria-hidden="true"></span>
            <span class="btn-label" id="hud-acct-label">Account</span>
          </button>
          <button class="hud-action-btn hud-icon-only" id="btn-toggle-hud-focus" title="City Focus Mode [H]" aria-label="Toggle City Focus Mode" data-testid="btn-toggle-hud-focus">
            <span class="btn-icon">${ICONS.focus}</span>
          </button>
          <button class="hud-action-btn hud-icon-only" id="btn-toggle-audio" title="Toggle Harare Audio" aria-label="Toggle Audio" data-testid="btn-toggle-audio">
            <span class="btn-icon" id="audio-icon-slot">${ICONS.audioOn}</span>
          </button>
        </div>
      </header>

      <div class="build-mode-banner hidden" id="hud-build-banner" data-testid="hud-build-banner"></div>
      <div class="hud-celebration-banner hidden" id="hud-celebration-banner" data-testid="hud-celebration-banner" role="status" aria-live="polite"></div>
      <div class="hud-story-pill hidden" id="hud-story-pill" data-testid="hud-story-pill"></div>
      <div class="hud-onboarding-strip hidden" id="hud-onboarding-strip" data-testid="hud-onboarding-strip" role="status" aria-live="polite"></div>
      <div class="save-toast" id="hud-save-toast" role="status" aria-live="polite"></div>

      <aside class="hud-nav-rail" aria-label="Management Navigation">
        <button class="nav-btn active" data-tab="city" title="Harare City View">
          <span class="nav-icon">${ICONS.city}</span>
          <span class="nav-label">City</span>
        </button>
        <button class="nav-btn" data-tab="story" title="Six-Month Harare Story &amp; Cast" data-testid="nav-story">
          <span class="nav-icon">${ICONS.story}</span>
          <span class="nav-label">Story</span>
          <span class="nav-alert-badge hidden" id="nav-story-badge" data-testid="nav-story-badge">!</span>
        </button>
        <div class="nav-rail-sep" aria-hidden="true"></div>
        <button class="nav-btn" data-tab="fleet" title="Fleet &amp; Kombis" data-testid="nav-fleet">
          <span class="nav-icon">${ICONS.kombi}</span>
          <span class="nav-label">Fleet</span>
        </button>
        <button class="nav-btn" id="nav-btn-garage" title="3D Garage &amp; Dealership" data-testid="nav-garage">
          <span class="nav-icon">${ICONS.garage}</span>
          <span class="nav-label">Garage</span>
        </button>
        <button class="nav-btn" data-tab="routes" title="Greater Harare Routes &amp; Map" data-testid="nav-routes">
          <span class="nav-icon">${ICONS.route}</span>
          <span class="nav-label">Routes</span>
        </button>
        <button class="nav-btn" data-tab="build" title="Construct Structures" data-testid="nav-build">
          <span class="nav-icon">${ICONS.build}</span>
          <span class="nav-label">Build</span>
        </button>
        <button class="nav-btn" data-tab="rank" title="Central Commuter Rank" data-testid="nav-rank">
          <span class="nav-icon">${ICONS.rank}</span>
          <span class="nav-label">Rank</span>
        </button>
        <div class="nav-rail-sep" aria-hidden="true"></div>
        <button class="nav-btn" data-tab="staff" title="Staff, Shifts &amp; Payroll" data-testid="nav-staff">
          <span class="nav-icon">${ICONS.staff}</span>
          <span class="nav-label">Staff</span>
          <span class="nav-alert-badge hidden" id="nav-staff-badge" data-testid="nav-staff-badge">0</span>
        </button>
        <button class="nav-btn" data-tab="market" title="Competitors, City Events &amp; Reputation" data-testid="nav-market">
          <span class="nav-icon">${ICONS.market}</span>
          <span class="nav-label">Market</span>
          <span class="nav-alert-badge hidden" id="nav-market-badge" data-testid="nav-market-badge">!</span>
        </button>
        <button class="nav-btn" data-tab="empire" title="Entrepreneurial Tiers &amp; Milestones" data-testid="nav-empire">
          <span class="nav-icon">${ICONS.empire}</span>
          <span class="nav-label">Empire</span>
        </button>
        <button class="nav-btn" data-tab="finance" title="Daily Finances, Loans &amp; Saves" data-testid="nav-finance">
          <span class="nav-icon">${ICONS.finance}</span>
          <span class="nav-label">Cashflow</span>
        </button>
      </aside>

      <section class="hud-drawer hidden" id="hud-drawer" aria-label="Management Drawer"></section>
      <aside class="hud-inspector hidden" id="hud-inspector" aria-label="Selection Inspector" data-testid="hud-inspector"></aside>
      <aside class="hud-perf-overlay hidden" id="hud-perf-overlay" data-testid="hud-perf-overlay" aria-label="Render Performance Telemetry"></aside>

      <footer class="hud-bottom-dock" role="contentinfo">
        <div class="clock-cluster">
          <div class="clock-readout">
            <span class="clock-day" id="hud-day-val" data-testid="hud-day">DAY 1</span>
            <span class="clock-time" id="hud-clock-val" data-testid="hud-clock">07:15</span>
          </div>
          <span class="period-badge" id="hud-period-val">MORNING PEAK</span>
        </div>

        <div class="time-controls" role="group" aria-label="Simulation Speed Controls">
          <button class="speed-btn" id="btn-pause" title="Pause / Resume (Space)" data-testid="btn-pause">
            ${ICONS.pause}
          </button>
          <button class="speed-btn active" data-speed="1" title="1x Speed (1)" data-testid="btn-speed-1">1x</button>
          <button class="speed-btn" data-speed="2" title="2x Speed (2)" data-testid="btn-speed-2">2x</button>
          <button class="speed-btn" data-speed="4" title="4x Speed (4)" data-testid="btn-speed-4">4x</button>
        </div>

        <div class="ticker-box" title="Live Harare Operations Log">
          <span class="ticker-dot"></span>
          <span class="ticker-text" id="hud-ticker-val">Morning peak underway at Mbare–CBD Central Rank.</span>
        </div>

        <div class="camera-controls" role="group" aria-label="Camera Controls">
          <button class="cam-btn" id="btn-zoom-out" title="Zoom Out" data-testid="btn-zoom-out">−</button>
          <button class="cam-btn" id="btn-zoom-in" title="Zoom In" data-testid="btn-zoom-in">+</button>
          <button class="cam-btn" id="btn-cam-reset" title="Recenter on Harare Rank (R)" data-testid="btn-cam-reset">
            ${ICONS.target}
          </button>
        </div>
      </footer>
    `;
    drawBrandCanvases(this.root);

    this.cashEl = this.root.querySelector('#hud-cash-val')!;
    this.cashDeltaSlotEl = this.root.querySelector('#hud-cash-delta-slot')!;
    this.revEl = this.root.querySelector('#hud-rev-val')!;
    this.fleetCountEl = this.root.querySelector('#hud-fleet-val')!;
    this.repEl = this.root.querySelector('#hud-rep-val')!;
    this.dayEl = this.root.querySelector('#hud-day-val')!;
    this.clockEl = this.root.querySelector('#hud-clock-val')!;
    this.periodEl = this.root.querySelector('#hud-period-val')!;
    this.pauseBtn = this.root.querySelector('#btn-pause')!;
    this.tickerEl = this.root.querySelector('#hud-ticker-val')!;
    this.drawerEl = this.root.querySelector('#hud-drawer')!;
    this.inspectorEl = this.root.querySelector('#hud-inspector')!;
    this.buildBannerEl = this.root.querySelector('#hud-build-banner')!;
    this.celebrationEl = this.root.querySelector('#hud-celebration-banner')!;
    this.storyPillEl = this.root.querySelector('#hud-story-pill')!;
    this.onboardingStripEl = this.root.querySelector('#hud-onboarding-strip')!;
    this.saveStatusEl = this.root.querySelector('#hud-save-toast')!;
    this.perfOverlayEl = this.root.querySelector('#hud-perf-overlay')!;

    this.speedBtns = new Map<SimSpeed, HTMLButtonElement>([
      [1, this.root.querySelector('[data-speed="1"]')!],
      [2, this.root.querySelector('[data-speed="2"]')!],
      [4, this.root.querySelector('[data-speed="4"]')!],
    ]);

    this.navButtons = new Map<NavTab, HTMLButtonElement>();
    this.root.querySelectorAll<HTMLButtonElement>('.nav-btn[data-tab]').forEach((btn) => {
      const tab = btn.dataset.tab as NavTab;
      this.navButtons.set(tab, btn);
      btn.addEventListener('click', () => this.handleNavClick(tab));
    });

    this.root.querySelector('#nav-btn-garage')!.addEventListener('click', () => {
      this.callbacks.onOpenGarage();
    });
    this.root.querySelector('#btn-drive-top')!.addEventListener('click', () => {
      this.callbacks.onMarkOnboardingStep?.('enter_driving');
      this.callbacks.onEnterDrivingMode();
    });
    this.root.querySelector('#btn-open-garage-top')!.addEventListener('click', () => {
      this.callbacks.onOpenGarage();
    });

    this.pauseBtn.addEventListener('click', () => this.callbacks.onTogglePause());
    this.speedBtns.forEach((btn, spd) => {
      btn.addEventListener('click', () => this.callbacks.onSetSpeed(spd));
    });

    this.root.querySelector('#btn-zoom-in')!.addEventListener('click', () =>
      this.callbacks.onZoomIn()
    );
    this.root.querySelector('#btn-zoom-out')!.addEventListener('click', () =>
      this.callbacks.onZoomOut()
    );
    this.root.querySelector('#btn-cam-reset')!.addEventListener('click', () =>
      this.callbacks.onResetCamera()
    );
    this.root.querySelector('#btn-save-game')!.addEventListener('click', () => {
      void this.callbacks.onSaveGame();
    });
    this.root.querySelector('#btn-open-account')!.addEventListener('click', () => {
      this.callbacks.onOpenAccount('account');
    });
    this.root.querySelector('#btn-return-welcome')?.addEventListener('click', () => {
      void this.callbacks.onReturnWelcome();
    });
    const focusBtn = this.root.querySelector<HTMLButtonElement>('#btn-toggle-hud-focus')!;
    focusBtn.addEventListener('click', () => {
      this.toggleHudFocusMode();
    });
    const audioBtn = this.root.querySelector<HTMLButtonElement>('#btn-toggle-audio')!;
    audioBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleAudioMute();
      this.setAudioMutedVisual(muted);
    });

    // Delegated guide actions survive strip re-renders and keep main.ts wiring optional.
    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-onboarding-action]');
      if (!btn) return;
      switch (btn.dataset.onboardingAction) {
        case 'skip':
          this.onboardingLocalOverride.skipped = true;
          this.callbacks.onSetOnboardingSkipped?.(true);
          break;
        case 'minimize':
          this.onboardingLocalOverride.minimized = true;
          this.callbacks.onSetOnboardingMinimized?.(true);
          break;
        case 'reopen':
          this.onboardingLocalOverride.skipped = false;
          this.onboardingLocalOverride.minimized = false;
          this.callbacks.onSetOnboardingSkipped?.(false);
          this.callbacks.onSetOnboardingMinimized?.(false);
          break;
        case 'restart':
          this.onboardingLocalOverride.skipped = false;
          this.onboardingLocalOverride.minimized = false;
          this.callbacks.onSetOnboardingSkipped?.(false);
          this.callbacks.onSetOnboardingMinimized?.(false);
          this.callbacks.onRestartGuide?.();
          break;
        default:
          return;
      }
      this.lastOnboardingStripKey = '';
      if (this.lastSnapshotForOnboarding) {
        this.renderOnboardingStripIfNeeded(this.lastSnapshotForOnboarding);
      }
    });
  }

  public setAccountStatusVisual(params: {
    label: string;
    state: 'guest' | 'synced' | 'syncing' | 'offline' | 'conflict';
    tooltip: string;
  }): void {
    const labelEl = this.root.querySelector('#hud-acct-label');
    const dotEl = this.root.querySelector('#hud-acct-dot');
    const btnEl = this.root.querySelector('#btn-open-account');
    if (labelEl) labelEl.textContent = params.label;
    if (dotEl) dotEl.className = `acct-sync-dot sync-${params.state}`;
    if (btnEl) btnEl.setAttribute('title', params.tooltip);
  }

  public toggleHudFocusMode(): boolean {
    this.hudFocusMode = !this.hudFocusMode;
    this.root.classList.toggle('hud-focus-mode', this.hudFocusMode);
    const btn = this.root.querySelector('#btn-toggle-hud-focus');
    btn?.classList.toggle('is-active-focus', this.hudFocusMode);
    btn?.setAttribute('aria-pressed', String(this.hudFocusMode));
    if (this.hudFocusMode) {
      this.closeDrawer();
    }
    return this.hudFocusMode;
  }

  public resetVisualDiffTrackers(snapshot: SimulationSnapshot): void {
    this.lastCashWhole = Math.round(snapshot.company.finances.cash);
    this.cashDeltaSlotEl.innerHTML = '';
    this.celebrationEl.classList.add('hidden');
    if (this.celebrationTimer !== null) {
      window.clearTimeout(this.celebrationTimer);
      this.celebrationTimer = null;
    }
    this.lastDrawerKey = '';
    this.lastInspectorKey = '';
    this.lastStoryPillKey = '';
  }

  public showCelebration(payload: CelebrationPayload): void {
    const toneClass = payload.tone === 'green' ? 'tone-green' : 'tone-amber';
    this.celebrationEl.className = `hud-celebration-banner ${toneClass}`;
    this.celebrationEl.innerHTML = `
      <span class="celebration-stamp" aria-hidden="true">${ICONS.empire}</span>
      <div class="celebration-body">
        <span class="celebration-kicker">${payload.kicker}</span>
        <strong class="celebration-title">${payload.title}</strong>
        <span class="celebration-detail">${payload.detail}</span>
        ${payload.rewardText ? `<span class="celebration-reward">${payload.rewardText}</span>` : ''}
      </div>
      <button class="close-btn" id="btn-close-celebration" aria-label="Dismiss celebration">×</button>
    `;
    this.celebrationEl
      .querySelector('#btn-close-celebration')
      ?.addEventListener('click', () => {
        this.celebrationEl.classList.add('hidden');
      });

    if (this.celebrationTimer !== null) {
      window.clearTimeout(this.celebrationTimer);
    }
    this.celebrationTimer = window.setTimeout(() => {
      this.celebrationEl.classList.add('hidden');
    }, 4200);
  }

  public setAudioMutedVisual(muted: boolean): void {
    const slot = this.root.querySelector('#audio-icon-slot');
    if (slot) {
      slot.innerHTML = muted ? ICONS.audioOff : ICONS.audioOn;
    }
    const btn = this.root.querySelector('#btn-toggle-audio');
    btn?.classList.toggle('is-muted', muted);
    btn?.setAttribute('aria-pressed', String(muted));
  }

  private handleNavClick(tab: NavTab): void {
    if (tab !== 'build' && this.buildBannerState.active) {
      this.callbacks.onCancelBuildMode();
    }

    if (tab === 'rank') {
      this.activeTab = 'city';
      this.updateNavStyles();
      this.drawerEl.classList.add('hidden');
      this.syncToastWithDrawer();
      this.callbacks.onSelectRank(true);
      return;
    }

    if (tab === 'city' || this.activeTab === tab) {
      this.activeTab = 'city';
      this.drawerEl.classList.add('hidden');
    } else {
      this.activeTab = tab;
      this.drawerEl.classList.remove('hidden');
      if (window.innerWidth <= 860) {
        this.callbacks.onClearSelection();
      }
    }
    this.lastDrawerKey = '';
    this.syncToastWithDrawer();
    this.updateNavStyles();
  }

  private updateNavStyles(): void {
    this.navButtons.forEach((btn, tab) => {
      btn.classList.toggle('active', tab === this.activeTab);
    });
  }

  public update(snapshot: SimulationSnapshot, selection: SelectionState): void {
    this.syncToastWithDrawer();
    const fin = snapshot.company.finances;
    const cashWhole = Math.round(fin.cash);
    this.cashEl.textContent = `US$${fin.cash.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    if (this.lastCashWhole !== null && this.lastCashWhole !== cashWhole) {
      const diff = cashWhole - this.lastCashWhole;
      this.cashEl.classList.remove('ke-pulse');
      void this.cashEl.offsetWidth;
      this.cashEl.classList.add('ke-pulse');
      if (Math.abs(diff) >= 1) {
        this.cashDeltaSlotEl.innerHTML = `<span class="kpi-cash-delta ${diff > 0 ? 'pos' : 'neg'}">${diff > 0 ? '+' : '-'}$${Math.abs(diff).toLocaleString()}</span>`;
      }
    }
    this.lastCashWhole = cashWhole;

    this.revEl.textContent = `+US$${fin.dailyRevenue.toFixed(2)}`;
    this.revEl.classList.toggle('is-flat', fin.dailyRevenue <= 0);
    this.fleetCountEl.textContent = `${snapshot.fleet.length} ${snapshot.fleet.length === 1 ? 'Kombi' : 'Kombis'}`;
    this.repEl.textContent = `${Math.round(snapshot.company.reputation)}`;

    this.dayEl.textContent = `DAY ${snapshot.clock.day}`;
    this.clockEl.textContent = snapshot.formattedTime;
    this.periodEl.textContent = formatPeriodLabel(snapshot.timePeriod);
    this.periodEl.dataset.period = snapshot.timePeriod;

    const paused = snapshot.clock.paused;
    if (this.lastPausedState !== paused) {
      this.lastPausedState = paused;
      this.pauseBtn.innerHTML = paused ? ICONS.play : ICONS.pause;
      this.pauseBtn.classList.toggle('paused', paused);
      this.pauseBtn.setAttribute('aria-pressed', String(paused));
    }
    this.speedBtns.forEach((btn, spd) => {
      btn.classList.toggle('active', !paused && snapshot.clock.speed === spd);
    });

    if (snapshot.notifications.length > 0) {
      const latest = snapshot.notifications[0];
      this.tickerEl.textContent = `[${latest.timeText}] ${latest.message}`;
    }

    if (this.saveBannerText) {
      this.saveStatusEl.textContent = this.saveBannerText;
    }

    const staffBadgeEl = this.root.querySelector('#nav-staff-badge');
    if (staffBadgeEl) {
      const openCount = snapshot.openIncidentCount;
      staffBadgeEl.textContent = String(openCount);
      staffBadgeEl.classList.toggle('hidden', openCount <= 0);
    }

    const marketBadgeEl = this.root.querySelector('#nav-market-badge');
    if (marketBadgeEl) {
      const hasUnansweredEvent = Boolean(
        (snapshot.eventState.activeEvent && !snapshot.eventState.activeEvent.chosenOptionId) ||
          (snapshot.compliance.activeEncounter && !snapshot.compliance.activeEncounter.resolved) ||
          (snapshot.zimbabweChaos.activeIncident && !snapshot.zimbabweChaos.activeIncident.resolved)
      );
      marketBadgeEl.classList.toggle('hidden', !hasUnansweredEvent);
    }

    const storyBadgeEl = this.root.querySelector('#nav-story-badge');
    if (storyBadgeEl) {
      storyBadgeEl.classList.toggle(
        'hidden',
        !snapshot.storyDecisionPending && !snapshot.storySecondaryDecisionPending
      );
    }

    this.renderStoryPillIfNeeded(snapshot, selection);
    this.renderOnboardingStripIfNeeded(snapshot);
    this.renderDrawerIfNeeded(snapshot, selection);
    this.renderInspectorIfNeeded(snapshot, selection);
  }

  /** Compact five-step first-shift guide. Never touches engine state directly. */
  private renderOnboardingStripIfNeeded(snapshot: SimulationSnapshot): void {
    this.lastSnapshotForOnboarding = snapshot;
    const guide = snapshot.onboardingGuide;
    const complete = isOnboardingComplete(guide);
    const skipped = this.onboardingLocalOverride.skipped ?? guide.skipped;
    const minimized = this.onboardingLocalOverride.minimized ?? guide.minimized;
    const step = getActiveOnboardingStep(guide, {
      inDrivingMode: false,
      pickupName: 'Harare Central Rank',
      destinationName: snapshot.routes[0]?.name ?? 'Mbare Musika Terminus',
    });
    const campaignOwnsFirstShift =
      snapshot.missionSummary.activeEntry?.mission.id === 'm1_01_first_fare';
    const paused = skipped || minimized;
    const drawerOpen = this.activeTab !== 'city';
    const visible = !campaignOwnsFirstShift && !drawerOpen && !complete && (Boolean(step) || paused);
    this.onboardingStripEl.classList.toggle('hidden', !visible);
    if (!visible) {
      this.lastOnboardingStripKey = '';
      return;
    }

    const key = `${complete}|${skipped}|${minimized}|${step?.id ?? ''}|${step?.title ?? ''}|${step?.hint ?? ''}`;
    if (key === this.lastOnboardingStripKey) return;
    this.lastOnboardingStripKey = key;

    if (paused || !step) {
      this.onboardingStripEl.classList.add('paused');
      this.onboardingStripEl.innerHTML = `
        <span class="onboarding-kicker">FIRST SHIFT GUIDE</span>
        <strong>Your guide is tucked away</strong>
        <button class="onboarding-mini-btn" data-onboarding-action="reopen" data-testid="btn-onboarding-reopen">Reopen guide</button>
        <button class="onboarding-mini-btn" data-onboarding-action="restart" data-testid="btn-onboarding-restart">Start again</button>
      `;
      return;
    }

    this.onboardingStripEl.classList.remove('paused');
    this.onboardingStripEl.innerHTML = `
      <span class="onboarding-step-label" data-testid="onboarding-step-label">Step ${step.stepNumber}/${step.totalSteps}</span>
      <strong>${step.title}</strong>
      <span class="onboarding-step-hint" data-testid="onboarding-step-hint">${step.hint}</span>
      <button class="onboarding-mini-btn" data-onboarding-action="minimize" data-testid="btn-onboarding-minimize" aria-label="Minimize guide">Minimize</button>
      <button class="onboarding-mini-btn" data-onboarding-action="skip" data-testid="btn-onboarding-skip" aria-label="Skip guide">Skip</button>
    `;
  }

  public openStoryDrawer(subTab: StorySubTab = 'chapter'): void {
    this.activeTab = 'story';
    this.activeStorySubTab = subTab;
    this.lastDrawerKey = '';
    this.drawerEl.classList.remove('hidden');
    this.syncToastWithDrawer();
    this.updateNavStyles();
  }

  public openMetroMapDrawer(districtId?: MetropolitanDistrictId): void {
    this.activeTab = 'routes';
    this.activeRoutesSubTab = 'map';
    if (districtId) this.selectedDistrictId = districtId;
    this.lastDrawerKey = '';
    this.drawerEl.classList.remove('hidden');
    this.syncToastWithDrawer();
    this.updateNavStyles();
  }

  private renderStoryPillIfNeeded(
    snapshot: SimulationSnapshot,
    selection: SelectionState
  ): void {
    const story = snapshot.storyState;
    const hideForOverlay =
      this.activeTab !== 'city' ||
      this.buildBannerState.active ||
      story.onboardingDismissed ||
      story.storyCompleted ||
      (window.innerWidth <= 860 && Boolean(selection.kind));

    if (hideForOverlay) {
      this.storyPillEl.classList.remove('is-first-shift-result');
      if (!this.storyPillEl.classList.contains('hidden')) {
        this.storyPillEl.classList.add('hidden');
      }
      this.lastStoryPillKey = 'hidden';
      return;
    }

    const chapter = getChapterByNumber(story.currentChapterNumber);
    const nextObj = snapshot.activeStoryObjectives.find((o) => !o.completed);
    const activeMission = snapshot.missionSummary.activeEntry;
    const nextMissionObj = activeMission?.primaryProgress.find((o) => !o.completed);
    const firstShiftComplete = snapshot.missionBoard.some(
      (entry) => entry.mission.id === 'm1_01_first_fare' && entry.availability === 'completed'
    );
    const nextAvailableMission = firstShiftComplete
      ? snapshot.missionBoard.find((entry) => entry.availability === 'available')
      : undefined;
    const missionRewardIndex = snapshot.financeLedger.transactions.findIndex(
      (tx) => tx.category === 'progression_reward' && tx.entityId === 'm1_01_first_fare'
    );
    // The fare and campaign reward are distinct authoritative ledger entries.
    // M1.1 records the fare immediately before its once-only mission reward.
    const firstFare = missionRewardIndex >= 0
      ? snapshot.financeLedger.transactions
          .slice(missionRewardIndex + 1)
          .find((tx) => tx.category === 'fare_revenue')
      : undefined;
    const firstShiftReward = missionRewardIndex >= 0
      ? snapshot.financeLedger.transactions[missionRewardIndex]
      : undefined;
    const key =
      `${chapter.chapterNumber}|${snapshot.storyDecisionPending ? 1 : 0}|${snapshot.storySecondaryDecisionPending ? 1 : 0}|` +
      `${nextObj ? `${nextObj.id}:${nextObj.current}/${nextObj.target}` : 'done'}|` +
      `${activeMission ? `${activeMission.mission.id}:${activeMission.availability}:${nextMissionObj ? `${nextMissionObj.current}/${nextMissionObj.target}` : 'ok'}` : `none:${snapshot.missionSummary.completedCount}`}|` +
      `${firstShiftComplete}:${nextAvailableMission?.mission.id ?? ''}:${firstFare?.id ?? ''}:${firstShiftReward?.id ?? ''}`;
    if (key === this.lastStoryPillKey) return;
    this.lastStoryPillKey = key;

    const speaker = activeMission
      ? getCharacterById(activeMission.mission.giverId)
      : firstShiftComplete && nextAvailableMission
        ? getCharacterById(nextAvailableMission.mission.giverId)
      : getCharacterById(chapter.leadSpeakerId);
    const secSpeaker = chapter.secondaryDecision
      ? getCharacterById(chapter.secondaryDecision.speakerId)
      : speaker;
    const kickerText = activeMission
      ? `Stage ${snapshot.missionSummary.stage.stageIndex} · M${activeMission.mission.chapterNumber}.${activeMission.mission.sequenceIndex} ${activeMission.mission.title}`
      : firstShiftComplete
        ? 'FIRST SHIFT COMPLETE · NEXT OPPORTUNITY'
        : `${chapter.monthLabel} · Ch.${chapter.chapterNumber} ${chapter.title}`;
    const summaryText = activeMission
      ? activeMission.availability === 'failed'
        ? `Failed — tap to retry`
        : nextMissionObj
          ? `${nextMissionObj.label} (${nextMissionObj.current}/${nextMissionObj.target})`
          : 'Completing mission...'
      : firstShiftComplete
        ? `Fare +US$${firstFare?.amount.toFixed(2) ?? '—'} · Mission +US$${firstShiftReward?.amount.toFixed(2) ?? '—'} · Next: ${nextAvailableMission ? `M${nextAvailableMission.mission.chapterNumber}.${nextAvailableMission.mission.sequenceIndex} ${nextAvailableMission.mission.title}` : 'Open Missions'}`
      : snapshot.storyDecisionPending
        ? `${speaker.name}: Decision ready`
        : snapshot.storySecondaryDecisionPending
          ? `${secSpeaker.name}: Character event ready`
          : nextObj
            ? `${nextObj.label} (${nextObj.current}/${nextObj.target})`
            : 'All chapter goals ready';

    this.storyPillEl.classList.toggle('is-first-shift-result', firstShiftComplete);
    this.storyPillEl.classList.remove('hidden');
    this.storyPillEl.innerHTML = `
      <span class="story-pill-avatar" style="background:${speaker.accentColor}">${speaker.monogram}</span>
      <button class="story-pill-main" id="btn-story-pill-open" data-testid="btn-story-pill-open">
        <span class="story-pill-kicker">${kickerText}</span>
        <strong class="story-pill-task">${summaryText}</strong>
      </button>
      <button class="story-pill-close" id="btn-story-pill-dismiss" data-testid="btn-story-pill-dismiss" title="Dismiss Guide" aria-label="Dismiss Guide">×</button>
    `;

    this.storyPillEl
      .querySelector('#btn-story-pill-open')
      ?.addEventListener('click', () => {
        this.openStoryDrawer(firstShiftComplete ? 'missions' : 'chapter');
        this.renderDrawerIfNeeded(snapshot, selection);
      });
    this.storyPillEl
      .querySelector('#btn-story-pill-dismiss')
      ?.addEventListener('click', () => {
        this.callbacks.onDismissOnboarding();
      });
  }

  public openStaffDrawer(subTab: StaffSubTab = 'roster'): void {
    this.activeTab = 'staff';
    this.activeStaffSubTab = subTab;
    this.lastDrawerKey = '';
    this.drawerEl.classList.remove('hidden');
    this.syncToastWithDrawer();
    this.updateNavStyles();
  }

  public setSaveSlots(slots: SaveSlotSummary[]): void {
    this.saveSlots = slots;
    if (this.activeTab === 'finance' && this.activeFinanceSubTab === 'saves') {
      this.lastDrawerKey = '';
    }
  }

  private renderDrawerIfNeeded(
    snapshot: SimulationSnapshot,
    selection: SelectionState
  ): void {
    if (this.activeTab === 'city') {
      this.drawerEl.classList.add('hidden');
      return;
    }

    let key = `${this.activeTab}|`;
    if (this.activeTab === 'story') {
      const st = snapshot.storyState;
      const ms = snapshot.missionSummary;
      const activeMsKey = ms.activeEntry
        ? `${ms.activeEntry.mission.id}:${ms.activeEntry.availability}:${ms.activeEntry.primaryProgress.map((o) => `${o.current}/${o.target}`).join(',')}:${ms.activeEntry.remainingTimeSec ?? ''}`
        : `none:${ms.nextRecommendedMissionId ?? ''}`;
      key +=
        `${this.activeStorySubTab}|${st.currentChapterNumber}|${st.storyCompleted ? 1 : 0}|` +
        `${st.resolvedDecisionIds.length}|${st.history.length}|${Math.floor(snapshot.company.finances.cash / 20)}|` +
        `${ms.stage.id}:${ms.completedCount}:${ms.operatorXp}:${activeMsKey}|` +
        snapshot.activeStoryObjectives.map((o) => `${o.id}:${o.current}`).join(',');
    } else if (this.activeTab === 'fleet') {
      key +=
        `${this.activeFleetFilter}|${selection.kind}:${selection.id}|` +
        snapshot.fleet
          .map(
            (v) =>
              `${v.id}:${v.assignedRouteId}:${v.status}:${v.awaitingDispatch ? 1 : 0}:${v.passengersOnBoard}:${Math.floor(v.revenueToday)}:${v.metropolitan?.simTier ?? 'local_3d'}:${Math.round(v.metropolitan?.etaSimMinutes ?? 0)}`
          )
          .join(',');
    } else if (this.activeTab === 'build') {
      key += `${Math.floor(snapshot.company.finances.cash / 50)}|${snapshot.placedStructures.length}|${this.buildBannerState.definitionId ?? ''}`;
    } else if (this.activeTab === 'routes') {
      const metro = snapshot.metropolitanWorld;
      key +=
        `${this.activeRoutesSubTab}|${this.selectedDistrictId}|${selection.kind}:${selection.id}|${this.routeOverlayEnabled}|` +
        `${metro.unlockedDistrictIds.length}:${metro.totalOffscreenTripsCompleted}:${Math.floor(metro.totalOffscreenKmLogged)}|` +
        `${Math.floor(snapshot.cityTransportStats.totalWaitingPassengers / 5)}:${Math.floor(snapshot.cityTransportStats.totalCompletedJourneys / 5)}:${snapshot.cityTransportStats.cityCongestionSeverity}|` +
        (this.activeRoutesSubTab === 'map'
          ? `${Math.floor(snapshot.company.finances.cash / 50)}|` +
            snapshot.fleet
              .map(
                (v) =>
                  `${v.id}:${v.assignedRouteId}:${v.metropolitan?.simTier ?? 'local'}:${Math.round((v.metropolitan?.corridorProgress01 ?? 0) * 20)}`
              )
              .join(',')
          : snapshot.routeStates
              .map(
                (r) =>
                  `${r.routeId}:${r.owned ? 1 : 0}:${r.currentFare.toFixed(2)}:${r.tripsCompleted}:${r.passengersServedToday}`
              )
              .join(','));
    } else if (this.activeTab === 'staff') {
      key +=
        `${this.activeStaffSubTab}|${Math.floor(snapshot.company.finances.cash / 20)}|` +
        `${Math.round(snapshot.dailyPayrollEstimate.totalPayroll)}|` +
        snapshot.employees
          .map(
            (e) =>
              `${e.id}:${e.assignedVehicleId ?? ''}:${e.shift}:${e.status}:${Math.floor(e.fatigue / 10)}:${Math.floor(e.morale / 5)}:${e.dailyWage}`
          )
          .join(',') +
        '|' +
        snapshot.staffState.candidates.map((c) => c.candidateId).join(',') +
        '|' +
        snapshot.staffState.incidents.map((i) => `${i.id}:${i.status}`).join(',');
    } else if (this.activeTab === 'market') {
      const ev = snapshot.eventState.activeEvent;
      const enc = snapshot.compliance.activeEncounter;
      const zim = snapshot.zimbabweChaos.activeIncident;
      key +=
        `${this.activeMarketSubTab}|${Math.floor(snapshot.company.finances.cash / 20)}|` +
        `${ev?.instanceId ?? 'none'}:${ev?.chosenOptionId ?? ''}:${Math.floor((ev?.remainingSimMinutes ?? 0) / 10)}:` +
        `${enc?.id ?? 'none'}:${enc?.resolved ? 1 : 0}:${snapshot.compliance.totalInspections}:${snapshot.compliance.totalFinesPaid}|` +
        `${zim?.id ?? 'none'}:${zim?.resolved ? 1 : 0}:${snapshot.zimbabweChaos.currency.changeFloatRemaining}:${snapshot.zimbabweChaos.fuelMarket.selectedSource}:${snapshot.zimbabweChaos.season.id}|` +
        `${snapshot.eventState.history.length}|${snapshot.association.tier}:${Math.round(snapshot.association.standing)}:${snapshot.association.actionsTakenCount}|` +
        `${snapshot.reputationBreakdown.overallScore}:${snapshot.reputationBreakdown.marketShareAvgPct}:${snapshot.competitorState.lastEvaluatedDay}:${snapshot.competitorState.disputes.length}`;
    } else if (this.activeTab === 'empire') {
      const ownedCount = snapshot.routeStates.filter((r) => r.owned).length;
      const doneMs = snapshot.progression.milestones.filter((m) => m.completed).length;
      const dcKey = snapshot.dailyOps.challenges.map((c) => `${c.id}:${Math.floor(c.current / 3)}:${c.completed ? 1 : 0}`).join(',');
      key += `${snapshot.progression.currentTierId}|${doneMs}|${snapshot.fleet.length}|${ownedCount}|${snapshot.rank.level}|${Math.round(snapshot.company.reputation)}|${snapshot.playstyle.unlockedBadgeIds.length}|${dcKey}|${snapshot.dailyOps.lastDayReview?.day ?? 0}`;
    } else if (this.activeTab === 'finance') {
      key +=
        `${this.activeFinanceSubTab}|${Math.floor(snapshot.company.finances.cash / 10)}|` +
        `${snapshot.financeLedger.dailyHistory.length}:${snapshot.creditSummary.totalDebt.toFixed(0)}:${snapshot.creditFacility.creditScore}|` +
        (this.activeFinanceSubTab === 'ledger'
          ? String(snapshot.financeLedger.nextTxSeq)
          : this.activeFinanceSubTab === 'saves'
            ? this.saveSlots.map((s) => `${s.slotId}:${s.exists ? (s.savedAtIso ?? '1') : '0'}`).join(',')
            : `${Math.floor(snapshot.company.finances.dailyRevenue / 10)}:${Math.floor(snapshot.company.finances.dailyFuelCost / 10)}`);
    }

    if (key === this.lastDrawerKey) return;
    this.lastDrawerKey = key;
    this.drawerEl.classList.remove('hidden');

    if (this.activeTab === 'story') {
      const st = snapshot.storyState;
      const chapter = getChapterByNumber(st.currentChapterNumber);
      const speaker = getCharacterById(chapter.leadSpeakerId);
      const decisionSpeaker = getCharacterById(chapter.decision.speakerId);
      const decisionResolved = st.resolvedDecisionIds.includes(chapter.decision.id);
      const secDecision = chapter.secondaryDecision ?? null;
      const secSpeaker = secDecision ? getCharacterById(secDecision.speakerId) : null;
      const secResolved = secDecision ? st.resolvedDecisionIds.includes(secDecision.id) : true;
      const cash = snapshot.company.finances.cash;
      const dynamicBrief = resolveDynamicChapterBrief(chapter, st);
      const dynamicPrimaryDialogue = resolveDynamicDecisionDialogue(chapter.decision, st);
      const primaryChoices = getAvailableChoicesForDecision(chapter.decision, st);
      const secChoices = secDecision ? getAvailableChoicesForDecision(secDecision, st) : [];
      const conseq = snapshot.campaignConsequences;
      const totalChapters = HARARE_STORY_CHAPTERS.length;
      const msSum = snapshot.missionSummary;
      const renderActiveMissionCard = (entry: MissionBoardEntry | null): string => {
        if (!entry) {
          const nextEntry = msSum.nextRecommendedMissionId
            ? snapshot.missionBoard.find((b) => b.mission.id === msSum.nextRecommendedMissionId) ?? null
            : null;
          return `
            <div class="staff-card mission-card-compact" data-testid="active-campaign-mission-card">
              <div class="staff-card-head">
                <strong>${nextEntry ? `Next: ${nextEntry.mission.title}` : 'Free Operations Mode'}</strong>
                <span class="status-pill status-boarding">Stage ${msSum.stage.stageIndex}/6 · ${msSum.stage.title}</span>
              </div>
              <p class="route-desc">${nextEntry ? nextEntry.mission.briefing : 'Run your Harare fleet freely or check Chapter 2 goals.'}</p>
              ${
                nextEntry
                  ? `<div class="staff-controls-row">
                       <button class="mini-dispatch-btn" data-mission-start="${nextEntry.mission.id}" data-testid="btn-start-mission-${nextEntry.mission.id}">Start Mission (+$${nextEntry.mission.reward.cash})</button>
                       <button class="mini-jump-btn" data-story-subtab="missions" data-testid="btn-open-mission-board">All Missions (${msSum.completedCount}/${snapshot.missionBoard.length})</button>
                     </div>`
                  : ''
              }
            </div>
          `;
        }
        const giver = getCharacterById(entry.mission.giverId);
        const isFailed = entry.availability === 'failed';
        const timerBadge =
          entry.remainingTimeSec !== null
            ? `<span class="status-pill status-staff-fatigued">${entry.remainingTimeSec}s left</span>`
            : `<span class="status-pill ${isFailed ? 'status-staff-fatigued' : 'status-boarding'}">${isFailed ? 'Failed' : `M${entry.mission.chapterNumber}.${entry.mission.sequenceIndex}`}</span>`;
        return `
          <div class="staff-card mission-card-compact ${isFailed ? 'incident-open' : ''}" data-testid="active-campaign-mission-card">
            <div class="staff-card-head">
              <div class="story-inline-speaker">
                <span class="story-avatar-sm" style="background:${giver.accentColor}">${giver.monogram}</span>
                <strong>${entry.mission.title}</strong>
              </div>
              ${timerBadge}
            </div>
            <p class="route-desc">${entry.mission.briefing}</p>
            ${
              isFailed
                ? `<div class="mission-fail-box" data-testid="mission-fail-box">
                     <strong>${entry.failedReason ?? 'Mission failed.'}</strong>
                     <span>${entry.failedRecoveryHint ?? 'Retry when ready.'}</span>
                   </div>`
                : `<div class="mission-obj-list">
                     ${entry.primaryProgress
                       .map(
                         (o) => `<div class="mission-obj-item ${o.completed ? 'is-done' : ''}">
                           <span>${o.completed ? '✓' : '○'} ${o.label}</span>
                           <b>${o.current}/${o.target}</b>
                         </div>`
                       )
                       .join('')}
                     ${entry.optionalProgress
                       .map(
                         (o) => `<div class="mission-obj-item is-opt ${o.failed ? 'is-missed' : ''}">
                           <span>★ Bonus: ${o.label}</span>
                           <b>${o.failed ? 'Missed' : `+$${entry.mission.optionalBonusReward.cash}`}</b>
                         </div>`
                       )
                       .join('')}
                   </div>`
            }
            <div class="mission-reward-line">Reward: <b>+$${entry.mission.reward.cash}</b> · <b>+${entry.mission.reward.reputation} Rep</b> · <b>+${entry.mission.reward.xp} XP</b></div>
            <div class="staff-controls-row">
              ${
                isFailed
                  ? `<button class="mini-dispatch-btn" data-mission-retry="1" data-testid="btn-retry-campaign-mission">Retry Mission</button>`
                  : entry.mission.destinationPoiId
                    ? `<button class="mini-dispatch-btn" data-mission-drive="1" data-testid="btn-mission-drive-now">Drive Now →</button>`
                    : ''
              }
              <button class="mini-jump-btn" data-mission-abandon="1" data-testid="btn-abandon-campaign-mission">Pause (Free Play)</button>
              <button class="mini-jump-btn" data-story-subtab="missions">All Missions</button>
            </div>
          </div>
        `;
      };

      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Harare Campaign &amp; Cast</h3>
            <span class="panel-sub">Stage ${msSum.stage.stageIndex}/6 · ${msSum.stage.title} · Ch.${chapter.chapterNumber}/${totalChapters}</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <div class="drawer-subtabs subtabs-4" role="tablist">
            <button class="subtab-btn ${this.activeStorySubTab === 'chapter' ? 'active' : ''}" data-story-subtab="chapter" data-testid="story-subtab-chapter">
              Ch.${chapter.chapterNumber}
            </button>
            <button class="subtab-btn ${this.activeStorySubTab === 'missions' ? 'active' : ''}" data-story-subtab="missions" data-testid="story-subtab-missions">
              Missions (${msSum.completedCount}/${snapshot.missionBoard.length})
            </button>
            <button class="subtab-btn ${this.activeStorySubTab === 'cast' ? 'active' : ''}" data-story-subtab="cast" data-testid="story-subtab-cast">
              Cast
            </button>
            <button class="subtab-btn ${this.activeStorySubTab === 'chronicle' ? 'active' : ''}" data-story-subtab="chronicle" data-testid="story-subtab-chronicle">
              Log (${conseq.activeTags.length})
            </button>
          </div>

          ${
            this.activeStorySubTab === 'missions'
              ? `
                <div class="story-panel" data-testid="story-missions-panel">
                  <div class="ledger-summary-banner is-profit" data-testid="campaign-stage-banner">
                    <div>
                      <span class="ledger-banner-label">Empire Progression · ${msSum.operatorXp} XP</span>
                      <strong class="ledger-banner-val">Stage ${msSum.stage.stageIndex}/6 · ${msSum.stage.title}</strong>
                    </div>
                    <span class="status-pill status-boarding">Ch.1 ${msSum.chapter1Completed}/${msSum.chapter1Total}</span>
                  </div>
                  <div class="mission-stage-strip" data-testid="campaign-stage-ladder">
                    ${CAMPAIGN_STAGES.map(
                      (stSpec) => `
                        <span class="mission-stage-pip ${stSpec.stageIndex < msSum.stage.stageIndex ? 'is-done' : stSpec.stageIndex === msSum.stage.stageIndex ? 'is-current' : ''}" title="${stSpec.title}: ${stSpec.shortGoal}">
                          ${stSpec.stageIndex}. ${stSpec.title.split(' ')[0]}
                        </span>
                      `
                    ).join('')}
                  </div>
                  ${renderActiveMissionCard(msSum.activeEntry)}
                  <div class="staff-resolved-section" data-testid="mission-board-list">
                    <h4>Campaign Missions</h4>
                    ${snapshot.missionBoard
                      .map((entry) => {
                        const giver = getCharacterById(entry.mission.giverId);
                        const pill =
                          entry.availability === 'completed'
                            ? '<span class="status-pill status-boarding">Done</span>'
                            : entry.availability === 'active'
                              ? '<span class="status-pill status-boarding">Active</span>'
                              : entry.availability === 'failed'
                                ? '<span class="status-pill status-staff-fatigued">Failed</span>'
                                : entry.availability === 'available'
                                  ? '<span class="status-pill">Ready</span>'
                                  : '<span class="status-pill">Locked</span>';
                        return `
                          <div class="staff-card mission-row-card is-${entry.availability}" data-testid="mission-row-${entry.mission.id}">
                            <div class="staff-card-head">
                              <strong>M${entry.mission.chapterNumber}.${entry.mission.sequenceIndex} · ${entry.mission.title}</strong>
                              ${pill}
                            </div>
                            <div class="mission-row-meta">${giver.name} · +$${entry.mission.reward.cash} · +${entry.mission.reward.reputation} Rep · ★${entry.mission.difficulty}/5</div>
                            ${
                              entry.availability === 'locked'
                                ? `<div class="mission-lock-note">Locked: ${entry.lockReasons.join(' · ')}</div>`
                                : entry.availability === 'available'
                                  ? `<button class="mini-dispatch-btn" style="margin-top:5px" data-mission-start="${entry.mission.id}" data-testid="btn-start-mission-${entry.mission.id}">Accept Mission</button>`
                                  : entry.availability === 'completed'
                                    ? `<div class="mission-done-note">${entry.mission.reward.unlockSummary}${entry.optionalBonusClaimed ? ' · ★ Bonus Earned' : ''}</div>`
                                    : ''
                            }
                          </div>
                        `;
                      })
                      .join('')}
                  </div>
                </div>
              `
              : this.activeStorySubTab === 'chapter'
              ? `
                <div class="story-panel" data-testid="story-chapter-panel">
                  ${renderActiveMissionCard(msSum.activeEntry)}
                  <div class="story-chapter-banner">
                    <span class="story-avatar-lg" style="background:${speaker.accentColor}">${speaker.monogram}</span>
                    <div class="story-chapter-head-text">
                      <span class="story-kicker">${chapter.seasonTitle ?? chapter.monthLabel} · ${chapter.subtitle}</span>
                      <strong>${chapter.title}</strong>
                      <small>${speaker.name} · ${speaker.roleTitle}</small>
                    </div>
                  </div>
                  <details class="story-lore-toggle" data-testid="story-lore-toggle">
                    <summary>Story Journal · ${speaker.name}</summary>
                    <p class="story-brief-text">"${dynamicBrief}"</p>
                  </details>

                  <div class="staff-card ${decisionResolved ? '' : 'incident-open'}" data-testid="story-decision-card">
                    <div class="staff-card-head">
                      <div class="story-inline-speaker">
                        <span class="story-avatar-sm" style="background:${decisionSpeaker.accentColor}">${decisionSpeaker.monogram}</span>
                        <strong>${chapter.decision.title}</strong>
                      </div>
                      <span class="status-pill ${decisionResolved ? 'status-boarding' : 'status-staff-fatigued'}">
                        ${decisionResolved ? 'Decided' : 'Decision Needed'}
                      </span>
                    </div>
                    <p class="route-desc">"${dynamicPrimaryDialogue}"</p>
                    ${
                      decisionResolved
                        ? `<p class="staff-depot-note">Recorded in Chronicle.</p>`
                        : `<div class="inspector-actions-stack">
                            ${primaryChoices
                              .map((choice) => {
                                const cantAfford =
                                  choice.cashDelta < 0 && cash < Math.abs(choice.cashDelta);
                                const elig = snapshot.endingEligibilities?.[choice.id];
                                const lockedByEnding = Boolean(elig && !elig.eligible);
                                const eligBadge = elig
                                  ? elig.eligible
                                    ? `<span class="story-elig-badge is-earned">${elig.viaFallback ? 'EARNED · TRACK-RECORD LEGACY' : 'EARNED LEGACY'}</span>`
                                    : `<span class="story-elig-badge is-locked">LOCKED · ${elig.missingReasons.slice(0, 2).join(' · ')}</span>`
                                  : '';
                                return `
                                  <button class="story-choice-btn"
                                    data-story-decision="${chapter.decision.id}"
                                    data-story-choice="${choice.id}"
                                    data-testid="story-choice-${choice.id}"
                                    ${cantAfford || lockedByEnding ? 'disabled' : ''}>
                                    <strong>${choice.label}</strong>
                                    <span>${choice.tradeoffHint}</span>
                                    ${choice.consequenceSummary ? `<em class="story-conseq-line">${choice.consequenceSummary}</em>` : ''}
                                    ${eligBadge}
                                  </button>
                                `;
                              })
                              .join('')}
                          </div>`
                    }
                  </div>

                  ${
                    secDecision && secSpeaker && decisionResolved
                      ? `
                        <div class="staff-card ${secResolved ? '' : 'incident-open'}" data-testid="story-secondary-decision-card">
                          <div class="staff-card-head">
                            <div class="story-inline-speaker">
                              <span class="story-avatar-sm" style="background:${secSpeaker.accentColor}">${secSpeaker.monogram}</span>
                              <strong>${secDecision.title}</strong>
                            </div>
                            <span class="status-pill ${secResolved ? 'status-boarding' : 'status-staff-fatigued'}">
                              ${secResolved ? 'Resolved' : 'Character Event'}
                            </span>
                          </div>
                          <p class="route-desc">"${resolveDynamicDecisionDialogue(secDecision, st)}"</p>
                          ${
                            secResolved
                              ? `<p class="staff-depot-note">Resolved.</p>`
                              : `<div class="inspector-actions-stack">
                                  ${secChoices
                                    .map((choice) => {
                                      const cantAfford =
                                        choice.cashDelta < 0 && cash < Math.abs(choice.cashDelta);
                                      return `
                                        <button class="story-choice-btn"
                                          data-story-decision="${secDecision.id}"
                                          data-story-choice="${choice.id}"
                                          data-testid="story-choice-${choice.id}"
                                          ${cantAfford ? 'disabled' : ''}>
                                          <strong>${choice.label}</strong>
                                          <span>${choice.tradeoffHint}</span>
                                          ${choice.consequenceSummary ? `<em class="story-conseq-line">${choice.consequenceSummary}</em>` : ''}
                                        </button>
                                      `;
                                    })
                                    .join('')}
                                </div>`
                          }
                        </div>
                      `
                      : ''
                  }

                  <div class="staff-resolved-section" data-testid="story-objectives-list">
                    <h4>Chapter ${chapter.chapterNumber} Objectives</h4>
                    ${snapshot.activeStoryObjectives
                      .map((obj) => {
                        const pct = Math.min(100, Math.round((obj.current / Math.max(1, obj.target)) * 100));
                        const defObj = chapter.objectives.find((o) => o.id === obj.id);
                        const jumpTarget = !obj.completed && defObj ? resolveStoryObjectiveJump(defObj.kind) : null;
                        return `
                          <div class="story-obj-row ${obj.completed ? 'is-done' : ''}" data-testid="story-obj-${obj.id}">
                            <div class="story-obj-top">
                              <span>${obj.completed ? '✓ ' : ''}${obj.label}</span>
                              <div class="story-obj-right">
                                <strong>${obj.current} / ${obj.target}</strong>
                                ${jumpTarget ? `<button class="story-obj-jump-btn" data-story-jump="${jumpTarget.target}" data-testid="story-jump-${obj.id}">${jumpTarget.label} →</button>` : ''}
                              </div>
                            </div>
                            <div class="meter-track"><div class="meter-fill ${obj.completed ? 'fill-green' : 'fill-ochre'}" style="width:${pct}%"></div></div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>

                  <div class="story-reward-footer">
                    <span>Chapter Reward: <b>+US$${chapter.rewardCash.toLocaleString()}</b> · <b>+${chapter.rewardReputation} Rep</b></span>
                    ${
                      chapter.unlockDistrictIds.length > 0
                        ? `<span>Unlocks Districts: <b>${chapter.unlockDistrictIds.map((id) => getDistrictById(id)?.name ?? id).join(', ')}</b></span>`
                        : `<span>Unlocks: <b>Endless Metropolitan Mastery</b></span>`
                    }
                  </div>

                  <details class="beta-quick-guide" data-testid="beta-quick-guide">
                    <summary>Quick Tips</summary>
                    <ul>
                      <li><strong>Drive or Manage:</strong> Tap <b>Drive</b> anytime to run routes yourself.</li>
                      <li><strong>Reputation:</strong> Keep vehicles above 75%, crews rested, and discs valid.</li>
                      <li><strong>Decisions:</strong> Choices shape costs, allies, and endings.</li>
                      <li><strong>Cash Buffer:</strong> Keep $500+ before buying a second kombi.</li>
                    </ul>
                  </details>
                </div>
              `
              : this.activeStorySubTab === 'cast'
                ? `
                  <div class="drawer-list" data-testid="story-cast-panel">
                    ${HARARE_STORY_CAST.map((char) => {
                      const rel = st.relationships[char.id];
                      const score = rel?.score ?? char.initialRelationship;
                      const standing = getRelationshipStandingLabel(score);
                      const isAlly = score >= 50;
                      const barPct = Math.round(((score + 100) / 200) * 100);
                      const notes = rel?.rememberedNotes ?? [];
                      return `
                        <div class="staff-card" style="border-left-color:${char.accentColor}" data-testid="story-char-${char.id}">
                          <div class="staff-card-head">
                            <div class="story-inline-speaker">
                              <span class="story-avatar-sm" style="background:${char.accentColor}">${char.monogram}</span>
                              <div>
                                <strong>${char.name}</strong>
                                <div class="story-role-sub">${char.roleTitle}</div>
                              </div>
                            </div>
                            <span class="status-pill ${isAlly ? 'status-boarding' : score <= -15 ? 'status-staff-fatigued' : ''}">
                              ${standing} (${score >= 0 ? '+' : ''}${score})
                            </span>
                          </div>
                          <div class="meter-track"><div class="meter-fill ${score >= 25 ? 'fill-green' : score <= -15 ? 'fill-terracotta' : 'fill-ochre'}" style="width:${barPct}%"></div></div>
                          <p class="route-desc" style="margin:0">${char.bio}</p>
                          <div class="story-conseq-line">${isAlly ? '✓ ALLY PERK ACTIVE: ' : 'At 50+ Trust: '}${char.ambition}</div>
                          ${
                            notes.length > 0
                              ? `<div class="story-memory-note">Remembers: ${notes.slice(0, 2).join(' · ')}</div>`
                              : ''
                          }
                        </div>
                      `;
                    }).join('')}
                  </div>
                `
                : `
                  <div class="story-chronicle" data-testid="story-chronicle-panel">
                    <div class="ledger-summary-banner is-profit">
                      <div>
                        <span class="ledger-banner-label">Legacy Trajectory · ${formatPhilosophyLabel(st.companyPhilosophy)}</span>
                        <strong class="ledger-banner-val">${snapshot.empireLegacy.recommendedArchetypeTitle}</strong>
                      </div>
                      <span class="status-pill status-boarding">${st.claimedChapterIds.length}/${totalChapters} Ch.</span>
                    </div>

                    <div class="staff-resolved-section" data-testid="active-consequences-list">
                      <h4>Active Persistent Consequences (${conseq.activeTags.length})</h4>
                      ${
                        conseq.activeTags.length === 0
                          ? `<p class="route-desc" style="margin:0">Make a Chapter 1 decision to start your Chronicle.</p>`
                          : conseq.activeTags
                              .map(
                                (tag) => `
                                  <div class="conseq-tag-row tone-${tag.tone}">
                                    <strong>Ch.${tag.sourceChapter} · ${tag.label}</strong>
                                    <span>${tag.effect}</span>
                                  </div>
                                `
                              )
                              .join('')
                      }
                    </div>

                    <div class="staff-resolved-section" data-testid="campaign-arc-roadmap">
                      <h4>A twelve-chapter Harare story</h4>
                      ${HARARE_STORY_CHAPTERS.map((ch) => {
                        const done = st.claimedChapterIds.includes(ch.chapterNumber);
                        const active = !st.storyCompleted && st.currentChapterNumber === ch.chapterNumber;
                        const actBadge =
                          ch.chapterNumber <= 4
                            ? 'Act I'
                            : ch.chapterNumber <= 6
                              ? 'Act II'
                              : ch.chapterNumber <= 9
                                ? 'Act III'
                                : 'Act IV';
                        return `
                          <div class="fin-row">
                            <span>${ch.chapterNumber}. ${ch.title} <small>(${actBadge})</small></span>
                            <strong class="${done ? 'pos' : active ? '' : ''}">${done ? 'Done' : active ? 'Active' : 'Upcoming'}</strong>
                          </div>
                        `;
                      }).join('')}
                    </div>

                    <div class="drawer-list">
                      ${st.history
                        .map((h) => {
                          const sp = getCharacterById(h.speakerId);
                          return `
                            <div class="staff-card" style="border-left-color:${sp.accentColor}">
                              <div class="staff-card-head">
                                <strong>Day ${h.day} · ${h.title}</strong>
                                <span class="plate-tag">Ch.${h.chapterNumber}</span>
                              </div>
                              <p class="route-desc" style="margin:0">${h.summary}</p>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>
                  </div>
                `
          }
        </div>
      `;

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-story-subtab]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.activeStorySubTab = btn.dataset.storySubtab as StorySubTab;
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-mission-start]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const mid = btn.dataset.missionStart;
            if (mid) this.callbacks.onStartCampaignMission?.(mid);
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-mission-retry]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.callbacks.onRetryCampaignMission?.();
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-mission-abandon]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.callbacks.onAbandonCampaignMission?.();
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-mission-drive]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.callbacks.onEnterDrivingFromMission?.();
          });
        });

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-story-choice]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.callbacks.onMakeStoryDecision(
              btn.dataset.storyDecision!,
              btn.dataset.storyChoice!
            );
          });
        });

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-story-jump]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const target = btn.dataset.storyJump!;
            if (target === 'garage') {
              this.callbacks.onOpenGarage();
            } else if (target === 'map') {
              this.openMetroMapDrawer();
              this.renderDrawerIfNeeded(snapshot, selection);
            } else if (target === 'rank') {
              this.closeDrawer();
              this.callbacks.onSelectRank(true);
            } else if (target === 'staff') {
              this.openStaffDrawer('recruit');
              this.renderDrawerIfNeeded(snapshot, selection);
            } else if (target === 'build') {
              this.openBuildDrawer();
              this.renderDrawerIfNeeded(snapshot, selection);
            } else if (target === 'routes') {
              this.openRoutesDrawer();
              this.renderDrawerIfNeeded(snapshot, selection);
            }
          });
        });
    } else if (this.activeTab === 'fleet') {
      const localCount = snapshot.fleet.filter(
        (v) => (v.metropolitan?.simTier ?? 'local_3d') !== 'offscreen_corridor'
      ).length;
      const offscreenCount = snapshot.fleet.length - localCount;
      const alertsCount = snapshot.fleet.filter(
        (v) =>
          v.condition < 45 ||
          v.fuelLevelLitres < 15 ||
          v.status === 'broken_down' ||
          v.status === 'maintenance'
      ).length;

      const filteredFleet = snapshot.fleet.filter((v) => {
        if (this.activeFleetFilter === 'local') {
          return (v.metropolitan?.simTier ?? 'local_3d') !== 'offscreen_corridor';
        }
        if (this.activeFleetFilter === 'offscreen') {
          return v.metropolitan?.simTier === 'offscreen_corridor';
        }
        if (this.activeFleetFilter === 'alerts') {
          return (
            v.condition < 45 ||
            v.fuelLevelLitres < 15 ||
            v.status === 'broken_down' ||
            v.status === 'maintenance'
          );
        }
        return true;
      });

      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Active Harare Fleet</h3>
            <span class="panel-sub">${snapshot.fleet.length} kombis · ${localCount} on Harare streets · ${offscreenCount} out on the highway</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <button class="primary-btn drawer-cta" id="btn-drawer-garage" data-testid="btn-drawer-garage">
            Open 3D Garage &amp; Dealership
          </button>

          <div class="drawer-subtabs subtabs-4" role="tablist" data-testid="fleet-filter-tabs">
            <button class="subtab-btn ${this.activeFleetFilter === 'all' ? 'active' : ''}" data-fleet-filter="all" data-testid="fleet-filter-all">All (${snapshot.fleet.length})</button>
            <button class="subtab-btn ${this.activeFleetFilter === 'local' ? 'active' : ''}" data-fleet-filter="local" data-testid="fleet-filter-local">In town (${localCount})</button>
            <button class="subtab-btn ${this.activeFleetFilter === 'offscreen' ? 'active' : ''}" data-fleet-filter="offscreen" data-testid="fleet-filter-offscreen">Highway (${offscreenCount})</button>
            <button class="subtab-btn ${this.activeFleetFilter === 'alerts' ? 'active' : ''}" data-fleet-filter="alerts" data-testid="fleet-filter-alerts">Alerts (${alertsCount})</button>
          </div>

          <div class="drawer-list" data-testid="fleet-list">
            ${
              filteredFleet.length === 0
                ? `<p class="route-empty-note">No vehicles match this filter right now.</p>`
                : filteredFleet
                    .map((v) => {
                      const route = snapshot.routes.find((r) => r.id === v.assignedRouteId);
                      const arch = getVehicleArchetype(v.archetypeId);
                      const isSelected = selection.kind === 'vehicle' && selection.id === v.id;
                      const isOffscreen = v.metropolitan?.simTier === 'offscreen_corridor';
                      const tierText = isOffscreen
                        ? `Highway · back in ${Math.max(1, Math.round(v.metropolitan?.etaSimMinutes ?? 1))} min`
                        : 'In Harare';
                      return `
                        <button class="fleet-row ${isSelected ? 'selected' : ''}" data-select-vehicle="${v.id}" data-testid="fleet-row-${v.id}">
                          <span class="livery-chip" style="background:${v.customization.primaryColor}; border-color:${v.customization.stripeColor}"></span>
                          <div class="fleet-row-main">
                            <div class="fleet-row-top">
                              <strong>${v.name}</strong>
                              <span class="plate-tag">${arch.generationTag}</span>
                            </div>
                            <div class="fleet-row-meta">
                              <span>${route?.name ?? v.assignedRouteId}</span>
                              <span class="status-pill ${isOffscreen ? 'status-offscreen' : `status-${v.status}`}">${isOffscreen ? tierText : formatVehicleShortStatus(v.status, v.awaitingDispatch)}</span>
                            </div>
                            ${
                              v.metropolitan?.currentLocationLabel
                                ? `<div class="fleet-row-loc">${v.metropolitan.currentLocationLabel} · ${Math.round(v.condition)}% cond</div>`
                                : ''
                            }
                          </div>
                          <div class="fleet-row-right">
                            <span class="pax-mini">${v.passengersOnBoard}/${v.capacity}</span>
                            <span class="rev-mini">+$${v.revenueToday.toFixed(0)}</span>
                          </div>
                        </button>
                      `;
                    })
                    .join('')
            }
          </div>
        </div>
      `;

      this.drawerEl
        .querySelector('#btn-drawer-garage')
        ?.addEventListener('click', () => this.callbacks.onOpenGarage());

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-fleet-filter]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.activeFleetFilter = btn.dataset.fleetFilter as FleetFilter;
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-select-vehicle]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.selectVehicle!;
            if (window.innerWidth <= 860) {
              this.closeDrawer();
            }
            this.callbacks.onSelectVehicle(id, true);
          });
        });
    } else if (this.activeTab === 'build') {
      const structures = getBuildableStructures();
      const cash = snapshot.company.finances.cash;
      const bBonuses = computeConstructionBonuses(snapshot.placedStructures);
      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Harare Empire Construction</h3>
            <span class="panel-sub">${snapshot.placedStructures.length} Built · Fuel -${Math.round(bBonuses.fuelDiscountRatio * 100)}% · Repair -${Math.round(bBonuses.repairDiscountRatio * 100)}%</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <div class="city-transport-strip" data-testid="empire-build-bonuses">
            <div><span>Fuel Save</span><strong class="pos">-${Math.round(bBonuses.fuelDiscountRatio * 100)}%</strong></div>
            <div><span>Repair Save</span><strong class="pos">-${Math.round(bBonuses.repairDiscountRatio * 100)}%</strong></div>
            <div><span>Wear Cut</span><strong class="pos">-${Math.round(bBonuses.wearReductionRatio * 100)}%</strong></div>
            <div><span>Kiosk Rent</span><strong class="pos">+$${bBonuses.dailyPassiveRevenue}/d</strong></div>
          </div>
          <div class="drawer-list">
            ${structures
              .map((def) => {
                const cost = getStructureTotalBuildCost(def);
                const canAfford = cash >= cost;
                const isPlacing =
                  this.buildBannerState.active &&
                  this.buildBannerState.definitionId === def.id;
                return `
                  <button class="build-item-card ${isPlacing ? 'selected' : ''}"
                    data-build-def="${def.id}"
                    data-testid="build-card-${def.id}"
                    ${!canAfford ? 'disabled' : ''}>
                    <div class="build-item-head">
                      <strong>${def.displayName}</strong>
                      <span class="build-item-cost ${canAfford ? '' : 'neg'}">$${cost.toLocaleString()}</span>
                    </div>
                    <p class="route-desc">${def.description}</p>
                    <div class="build-item-meta">
                      <span>Footprint: <b>${def.footprintWidth}×${def.footprintDepth}</b></span>
                      <span>${def.levels[0]?.description ?? ''}</span>
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-build-def]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.callbacks.onStartBuildStructure(btn.dataset.buildDef!);
          });
        });
    } else if (this.activeTab === 'routes') {
      const cov = snapshot.routeCoverage;
      const stats = snapshot.cityTransportStats;
      const metro = snapshot.metropolitanWorld;
      const queueByKey = new Map(snapshot.queueSummaries.map((q) => [q.queueKey, q]));
      const offscreenNow = snapshot.fleet.filter(
        (v) => v.metropolitan?.simTier === 'offscreen_corridor'
      ).length;
      const selectedDist =
        getDistrictById(this.selectedDistrictId) ?? GREATER_HARARE_DISTRICTS[1];
      const selectedUnlocked = isDistrictUnlocked(metro, selectedDist.id);
      const selectedRoutes = snapshot.routes.filter((r) => r.district === selectedDist.id);
      const cash = snapshot.company.finances.cash;
      const curChapter = snapshot.storyState.currentChapterNumber;
      const rep = snapshot.company.reputation;
      const canUnlockSelected =
        !selectedUnlocked &&
        curChapter >= selectedDist.minChapter &&
        rep >= selectedDist.minReputation &&
        cash >= selectedDist.unlockCostUsd;

      const metroNodes = GREATER_HARARE_DISTRICTS.map((d) => {
        const unlocked = isDistrictUnlocked(metro, d.id);
        const isSelected = d.id === selectedDist.id;
        const radius = d.id === 'cbd' ? 8.5 : d.hasRankHub ? 6.5 : 5.2;
        return `<button type="button" class="metro-node ${unlocked ? 'is-unlocked' : 'is-locked'} ${isSelected ? 'is-selected' : ''}"
             style="--map-x:${(d.mapX * 3.2 / 320) * 100}%;--map-y:${(d.mapY * 2.5 / 255) * 100}%;--node-color:${unlocked ? d.color : '#475569'};--node-size:${radius * 2}px"
             data-map-district="${d.id}" data-testid="map-district-${d.id}"
             aria-label="${d.name}${unlocked ? ', unlocked' : ', locked'}" aria-pressed="${isSelected}">
             <span>${d.name.split(' ')[0]}</span></button>`;
      }).join('');

      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Greater Harare Network</h3>
            <span class="panel-sub">${metro.unlockedDistrictIds.length}/16 Districts · ${cov.ownedRoutes}/${cov.totalRoutes} Corridors</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <div class="drawer-subtabs subtabs-2" role="tablist">
            <button class="subtab-btn ${this.activeRoutesSubTab === 'corridors' ? 'active' : ''}" data-routes-subtab="corridors" data-testid="routes-subtab-corridors">
              Corridors (${cov.totalRoutes})
            </button>
            <button class="subtab-btn ${this.activeRoutesSubTab === 'map' ? 'active' : ''}" data-routes-subtab="map" data-testid="routes-subtab-map">
              Metro Map (${metro.unlockedDistrictIds.length}/16)
            </button>
          </div>

          ${
            this.activeRoutesSubTab === 'map'
              ? `
                <div class="metro-map-panel" data-testid="metropolitan-map-panel">
                  <div class="city-transport-strip">
                    <div><span>Districts</span><strong>${metro.unlockedDistrictIds.length}/16</strong></div>
                    <div><span>On Highway</span><strong>${offscreenNow} live</strong></div>
                    <div><span>Highway trips</span><strong>${metro.totalOffscreenTripsCompleted} completed</strong></div>
                    <div><span>Logged</span><strong>${Math.round(metro.totalOffscreenKmLogged)} km</strong></div>
                  </div>

                  <div class="metro-map-frame">
                    <div class="metro-network" role="group" aria-label="Greater Harare Metropolitan Transit Map">
                      <canvas class="metro-network-canvas" width="640" height="510" aria-hidden="true"></canvas>
                      ${metroNodes}
                      <span class="metro-compass metro-compass--north">N · BORROWDALE / MOUNT PLEASANT</span>
                      <span class="metro-compass metro-compass--south">S · GLEN VIEW / CHITUNGWIZA</span>
                    </div>
                    <div class="metro-legend-row">
                      <span><i class="legend-dot" style="background:#579B4B"></i>Driving in Harare</span>
                      <span><i class="legend-dot" style="background:#F59E0B"></i>Out on the highway</span>
                      <span><i class="legend-dot" style="background:#475569"></i>Locked</span>
                    </div>
                  </div>

                  <div class="staff-card" style="border-left-color:${selectedDist.color}" data-testid="district-detail-card">
                    <div class="staff-card-head">
                      <div>
                        <strong>${selectedDist.name}</strong>
                        <span class="staff-role-pill">Zone ${selectedDist.zone}</span>
                      </div>
                      <span class="status-pill ${selectedUnlocked ? 'status-boarding' : 'status-staff-off_shift'}">
                        ${selectedUnlocked ? 'Unlocked' : `US$${selectedDist.unlockCostUsd.toLocaleString()}`}
                      </span>
                    </div>
                    <div class="staff-status-line">
                      <span><b>${selectedDist.distanceFromCbdKm} km</b> via ${selectedDist.arterialHighway}</span>
                      <span>${selectedDist.populationLabel}</span>
                    </div>
                    <p class="route-desc" style="margin:0">${selectedDist.description}</p>
                    ${
                      !selectedUnlocked
                        ? `
                          <div class="staff-status-line">
                            <span>Req: <b>Ch.${selectedDist.minChapter}+</b> · <b>Rep ${selectedDist.minReputation}+</b></span>
                          </div>
                          <button class="primary-btn" id="btn-unlock-district" data-testid="btn-unlock-district" ${!canUnlockSelected ? 'disabled' : ''}>
                            ${canUnlockSelected ? `Unlock ${selectedDist.name} Charter ($${selectedDist.unlockCostUsd.toLocaleString()})` : `Requires Ch.${selectedDist.minChapter}, Rep ${selectedDist.minReputation} & $${selectedDist.unlockCostUsd.toLocaleString()}`}
                          </button>
                        `
                        : selectedRoutes.length > 0
                          ? `<div class="staff-controls-row">
                              ${selectedRoutes
                                .map(
                                  (r) =>
                                    `<button class="mini-jump-btn" data-select-route="${r.id}">Inspect ${r.name} →</button>`
                                )
                                .join('')}
                            </div>`
                          : `<p class="staff-depot-note">Central interchange active across all owned Harare corridors.</p>`
                    }
                  </div>
                </div>
              `
              : `
                <div class="network-summary-strip" data-testid="routes-network-summary">
                  <div><span>Owned</span><strong>${cov.ownedRoutes} / ${cov.totalRoutes}</strong></div>
                  <div><span>Operating</span><strong>${cov.operatingVehicles}</strong></div>
                  <div><span>Fleet Cap</span><strong>${cov.totalAssignedCapacity} pax</strong></div>
                </div>

                <div class="city-transport-strip" data-testid="city-transport-summary">
                  <div><span>Waiting</span><strong>${stats.totalWaitingPassengers} pax</strong></div>
                  <div><span>Completed</span><strong>${stats.totalCompletedJourneys}</strong></div>
                  <div><span>Avg Wait</span><strong>${stats.averageWaitSimMinutes.toFixed(1)}m</strong></div>
                  <div><span>Traffic</span><strong class="cong-${stats.cityCongestionSeverity}">${formatCongestionLabel(stats.cityCongestionSeverity)}</strong></div>
                </div>

                <div class="route-overlay-bar">
                  <span class="route-legend-inline">
                    <i class="legend-dot" style="background:#E9A13B"></i>Outbound
                    <i class="legend-dot" style="background:#579B4B"></i>Return
                  </span>
                  <button class="mini-jump-btn ${this.routeOverlayEnabled ? 'overlay-on' : ''}" id="btn-toggle-route-overlay" data-testid="btn-toggle-route-overlay">
                    3D Overlay: ${this.routeOverlayEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div class="drawer-list">
                  ${snapshot.routes
                    .map((route) => {
                      const rs = snapshot.routeStates.find((s) => s.routeId === route.id);
                      const owned = Boolean(rs?.owned);
                      const distUnlocked = isDistrictUnlocked(metro, route.district);
                      const activeFare = rs?.currentFare ?? route.baseFare;
                      const routeCov = cov.perRoute[route.id];
                      const assignedCount = routeCov?.assignedVehicleIds.length ?? 0;
                      const outQ = queueByKey.get(makeQueueKey(route.id, 'outbound'));
                      const retQ = queueByKey.get(makeQueueKey(route.id, 'return'));
                      const totalWaiting = (outQ?.waitingPassengers ?? 0) + (retQ?.waitingPassengers ?? 0);
                      const cong = snapshot.congestion.corridors[route.id];
                      const offKm = computeOffscreenLegDistanceKm(route.distanceKm);
                      const isSelected = selection.kind === 'route' && selection.id === route.id;
                      return `
                        <button class="route-card route-selectable ${owned ? 'route-active' : distUnlocked ? 'route-available' : 'route-locked'} ${isSelected ? 'selected' : ''}"
                          style="border-left-color: ${route.corridorColor}"
                          data-select-route="${route.id}"
                          data-testid="route-row-${route.id}">
                          <div class="route-card-head">
                            <strong>${route.name}</strong>
                            <span class="route-badge ${owned ? 'badge-owned' : distUnlocked ? 'badge-available' : 'badge-locked'}">
                              ${owned ? 'Owned' : distUnlocked ? `US$${route.acquisitionCost.toLocaleString()}` : 'District Locked'}
                            </span>
                          </div>
                          <div class="route-endpoints">${route.originName} → ${route.destinationName}${offKm > 0 ? ` · ${offKm} km Hwy` : ''}</div>
                          <div class="route-metrics">
                            <span><b>${route.distanceKm} km</b> · <b class="cong-${cong?.severity ?? 'free'}">${formatCongestionLabel(cong?.severity ?? 'free')}</b></span>
                            <span>Fare <b>$${activeFare.toFixed(2)}</b></span>
                            <span>Queue <b>${totalWaiting} pax</b></span>
                          </div>
                          <div class="route-foot-meta">
                            <span>${assignedCount} ${assignedCount === 1 ? 'Kombi' : 'Kombis'} · ${rs?.passengersServedToday ?? 0} served</span>
                            <span class="route-inspect-hint">${owned ? 'Inspect & Price →' : distUnlocked ? 'Inspect & Acquire →' : 'Unlock on Map →'}</span>
                          </div>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
              `
          }
        </div>
      `;

      const metroCanvas = this.drawerEl.querySelector<HTMLCanvasElement>('.metro-network-canvas');
      if (metroCanvas) {
        drawMetropolitanNetwork(metroCanvas, metro.unlockedDistrictIds, snapshot.fleet);
      }

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-routes-subtab]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.activeRoutesSubTab = btn.dataset.routesSubtab as RoutesSubTab;
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-map-district]')
        .forEach((node) => {
          node.addEventListener('click', () => {
            this.selectedDistrictId = node.dataset.mapDistrict as MetropolitanDistrictId;
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });

      this.drawerEl
        .querySelector('#btn-unlock-district')
        ?.addEventListener('click', () => {
          this.callbacks.onUnlockDistrict(selectedDist.id);
        });

      this.drawerEl
        .querySelector('#btn-toggle-route-overlay')
        ?.addEventListener('click', () => this.callbacks.onToggleRouteOverlay());

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-select-route]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const rid = btn.dataset.selectRoute!;
            if (window.innerWidth <= 860) {
              this.closeDrawer();
            }
            this.callbacks.onSelectRoute(rid, true);
          });
        });
    } else if (this.activeTab === 'staff') {
      const payroll = snapshot.dailyPayrollEstimate;
      const openIncidents = snapshot.staffState.incidents.filter((i) => i.status === 'open');
      const resolvedIncidents = snapshot.staffState.incidents.filter((i) => i.status === 'resolved');
      const driversCount = snapshot.employees.filter((e) => e.role === 'driver').length;
      const conductorsCount = snapshot.employees.filter((e) => e.role === 'conductor').length;
      const mechanicsCount = snapshot.employees.filter((e) => e.role === 'mechanic').length;
      const cash = snapshot.company.finances.cash;

      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Harare Staff &amp; Crew</h3>
            <span class="panel-sub">${snapshot.employees.length} Staff · ${driversCount}D / ${conductorsCount}C / ${mechanicsCount}M</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <div class="city-transport-strip" data-testid="staff-payroll-summary">
            <div><span>Base Pay</span><strong>US$${payroll.baseWages.toFixed(0)}/d</strong></div>
            <div><span>Overtime</span><strong>US$${payroll.overtimePay.toFixed(2)}</strong></div>
            <div><span>Total Due</span><strong>US$${payroll.totalPayroll.toFixed(0)}</strong></div>
            <div><span>Incidents</span><strong class="${openIncidents.length > 0 ? 'cong-heavy' : 'cong-free'}">${openIncidents.length} Open</strong></div>
          </div>

          <div class="drawer-subtabs" role="tablist">
            <button class="subtab-btn ${this.activeStaffSubTab === 'roster' ? 'active' : ''}" data-staff-subtab="roster" data-testid="staff-subtab-roster">
              Roster (${snapshot.employees.length})
            </button>
            <button class="subtab-btn ${this.activeStaffSubTab === 'recruit' ? 'active' : ''}" data-staff-subtab="recruit" data-testid="staff-subtab-recruit">
              Recruit (${snapshot.staffState.candidates.length})
            </button>
            <button class="subtab-btn ${this.activeStaffSubTab === 'incidents' ? 'active' : ''}" data-staff-subtab="incidents" data-testid="staff-subtab-incidents">
              Incidents (${openIncidents.length})
            </button>
          </div>

          ${
            this.activeStaffSubTab === 'roster'
              ? `
                <div class="drawer-list" data-testid="staff-roster-list">
                  ${snapshot.employees
                    .map((emp) => {
                      const fatPct = Math.round(emp.fatigue);
                      const fatClass =
                        fatPct >= STAFF_CONFIG.fatigueWarningThreshold
                          ? 'fill-terracotta'
                          : fatPct >= 50
                            ? 'fill-ochre'
                            : 'fill-green';
                      const shiftChoices: ShiftPattern[] = ['morning', 'afternoon', 'full_day', 'night'];
                      const nextShift =
                        shiftChoices[(shiftChoices.indexOf(emp.shift) + 1) % shiftChoices.length];
                      const traitBadges = emp.traits
                        .map((t) => `<span class="staff-trait-chip">${TRAIT_LABELS[t]}</span>`)
                        .join('');
                      return `
                        <div class="staff-card" data-testid="staff-card-${emp.id}">
                          <div class="staff-card-head">
                            <div>
                              <strong>${emp.fullName}</strong>
                              <span class="staff-role-pill role-${emp.role}">${emp.role}</span>
                            </div>
                            <span class="staff-wage-tag">US$${emp.dailyWage}/d</span>
                          </div>
                          <div class="staff-status-line">
                            <span class="status-pill status-staff-${emp.status}">${emp.status.replace('_', ' ')}</span>
                            <span>Shift: <b>${emp.shift.replace('_', ' ')}</b> · ${emp.hoursWorkedToday.toFixed(1)}h</span>
                            <span>Morale <b>${Math.round(emp.morale)}%</b></span>
                          </div>
                          ${traitBadges ? `<div class="staff-traits-row">${traitBadges}</div>` : ''}
                          <div class="staff-fatigue-row">
                            <span>Fatigue</span>
                            <div class="meter-track"><div class="meter-fill ${fatClass}" style="width:${fatPct}%"></div></div>
                            <strong>${fatPct}%</strong>
                          </div>
                          <div class="staff-controls-row">
                            ${
                              emp.role === 'mechanic'
                                ? `<span class="staff-depot-note">Depot-wide maintenance &amp; repair savings</span>`
                                : `<select class="staff-assign-select" data-assign-emp="${emp.id}" data-testid="assign-select-${emp.id}" aria-label="Assign ${emp.fullName}">
                                    <option value="">Standby Pool</option>
                                    ${snapshot.fleet
                                      .map(
                                        (v) =>
                                          `<option value="${v.id}" ${emp.assignedVehicleId === v.id ? 'selected' : ''}>${v.name}</option>`
                                      )
                                      .join('')}
                                  </select>`
                            }
                            <button class="mini-jump-btn" data-shift-emp="${emp.id}" data-next-shift="${nextShift}" data-testid="btn-shift-${emp.id}">
                              Shift → ${nextShift.replace('_', ' ')}
                            </button>
                            <button class="mini-jump-btn" data-rest-emp="${emp.id}" data-testid="btn-rest-${emp.id}">
                              Rest
                            </button>
                            <button class="mini-jump-btn danger-outline" data-dismiss-emp="${emp.id}" data-testid="btn-dismiss-${emp.id}">
                              Dismiss
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
              : this.activeStaffSubTab === 'recruit'
                ? `
                  <div class="route-overlay-bar">
                    <span class="route-desc" style="margin:0">Harare Recruitment Pool</span>
                    <button class="mini-jump-btn" id="btn-refresh-candidates" data-testid="btn-refresh-candidates" ${cash < STAFF_CONFIG.candidateRefreshCost ? 'disabled' : ''}>
                      Refresh Pool ($${STAFF_CONFIG.candidateRefreshCost})
                    </button>
                  </div>
                  <div class="drawer-list" data-testid="staff-candidates-list">
                    ${
                      snapshot.staffState.candidates.length === 0
                        ? `<p class="route-empty-note">All current candidates reviewed. Refresh pool or wait for tomorrow's intake.</p>`
                        : snapshot.staffState.candidates
                            .map((cand) => {
                              const canAfford = cash >= cand.recruitmentFee;
                              const traitBadges = cand.traits
                                .map((t) => `<span class="staff-trait-chip">${TRAIT_LABELS[t]}</span>`)
                                .join('');
                              return `
                                <div class="staff-card" data-testid="candidate-card-${cand.candidateId}">
                                  <div class="staff-card-head">
                                    <div>
                                      <strong>${cand.fullName}</strong>
                                      <span class="staff-role-pill role-${cand.role}">${cand.role}</span>
                                    </div>
                                    <span class="staff-wage-tag">US$${cand.dailyWage}/d</span>
                                  </div>
                                  <div class="staff-attrs-grid">
                                    <span>Exp <b>${cand.attributes.experience}</b></span>
                                    <span>Rel <b>${cand.attributes.reliability}</b></span>
                                    <span>${cand.role === 'driver' ? 'Drive' : cand.role === 'conductor' ? 'Service' : 'Disc'} <b>${cand.role === 'driver' ? cand.attributes.drivingSkill : cand.role === 'conductor' ? cand.attributes.customerService : cand.attributes.discipline}</b></span>
                                    <span>Shift <b>${cand.preferredShift.replace('_', ' ')}</b></span>
                                  </div>
                                  ${traitBadges ? `<div class="staff-traits-row">${traitBadges}</div>` : ''}
                                  <div class="staff-controls-row">
                                    <button class="mini-dispatch-btn" data-hire-cand="${cand.candidateId}" data-testid="btn-hire-${cand.candidateId}" ${!canAfford ? 'disabled' : ''}>
                                      Hire (Fee $${cand.recruitmentFee})
                                    </button>
                                    <button class="mini-jump-btn" data-reject-cand="${cand.candidateId}" data-testid="btn-reject-${cand.candidateId}">
                                      Pass
                                    </button>
                                  </div>
                                </div>
                              `;
                            })
                            .join('')
                    }
                  </div>
                `
                : `
                  <div class="drawer-list" data-testid="staff-incidents-list">
                    ${
                      openIncidents.length === 0
                        ? `<p class="route-empty-note">No active staff disputes or burnout alerts. Keep shifts balanced and morale high.</p>`
                        : openIncidents
                            .map(
                              (inc) => `
                                <div class="staff-card incident-open" data-testid="incident-card-${inc.id}">
                                  <div class="staff-card-head">
                                    <strong>${inc.title}</strong>
                                    <span class="status-pill status-staff-fatigued">${inc.severity}</span>
                                  </div>
                                  <p class="route-desc">${inc.description}</p>
                                  <div class="inspector-actions-stack">
                                    ${inc.options
                                      .map(
                                        (opt) => `
                                          <button class="mini-dispatch-btn"
                                            data-resolve-inc="${inc.id}"
                                            data-resolve-opt="${opt.id}"
                                            data-testid="btn-resolve-${inc.id}-${opt.id}"
                                            ${opt.cashCost > cash ? 'disabled' : ''}>
                                            ${opt.label}
                                          </button>
                                        `
                                      )
                                      .join('')}
                                  </div>
                                </div>
                              `
                            )
                            .join('')
                    }
                    ${
                      resolvedIncidents.length > 0
                        ? `<div class="staff-resolved-section">
                            <h4>Recently Resolved (${resolvedIncidents.length})</h4>
                            ${resolvedIncidents
                              .slice(0, 5)
                              .map(
                                (inc) => `
                                  <div class="staff-resolved-row">
                                    <strong>${inc.title}</strong> (${inc.employeeName}) — <span>${inc.resolutionNote ?? 'Resolved'}</span>
                                  </div>
                                `
                              )
                              .join('')}
                          </div>`
                        : ''
                    }
                  </div>
                `
          }
        </div>
      `;

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-staff-subtab]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.activeStaffSubTab = btn.dataset.staffSubtab as StaffSubTab;
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });

      this.drawerEl
        .querySelector('#btn-refresh-candidates')
        ?.addEventListener('click', () => this.callbacks.onRefreshCandidates());

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-hire-cand]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onHireCandidate(btn.dataset.hireCand!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-reject-cand]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onRejectCandidate(btn.dataset.rejectCand!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLSelectElement>('[data-assign-emp]')
        .forEach((sel) => {
          sel.addEventListener('change', () => {
            const vid = sel.value.trim() ? sel.value : null;
            this.callbacks.onAssignEmployee(sel.dataset.assignEmp!, vid);
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-shift-emp]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onSetEmployeeShift(
              btn.dataset.shiftEmp!,
              btn.dataset.nextShift as ShiftPattern
            )
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-rest-emp]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onRestEmployee(btn.dataset.restEmp!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-dismiss-emp]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onDismissEmployee(btn.dataset.dismissEmp!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-resolve-inc]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onResolveIncident(
              btn.dataset.resolveInc!,
              btn.dataset.resolveOpt!
            )
          );
        });
    } else if (this.activeTab === 'market') {
      const comp = snapshot.competitorState;
      const evt = snapshot.eventState;
      const rep = snapshot.reputationBreakdown;
      const compliance = snapshot.compliance;
      const zim = snapshot.zimbabweChaos;
      const activeEv = evt.activeEvent;
      const activeEnc = compliance.activeEncounter && !compliance.activeEncounter.resolved ? compliance.activeEncounter : null;
      const activeZim = zim.activeIncident && !zim.activeIncident.resolved ? zim.activeIncident : null;
      const cash = snapshot.company.finances.cash;
      const ownedRoutes = snapshot.routeStates.filter((r) => r.owned);

      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Harare Market, VID &amp; Ops</h3>
            <span class="panel-sub">${comp.operators.length} Rivals · ${zim.season.label} · Rep ${rep.overallScore}/100</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <div class="drawer-subtabs subtabs-wrap" role="tablist">
            <button class="subtab-btn ${this.activeMarketSubTab === 'rivals' ? 'active' : ''}" data-mkt-subtab="rivals" data-testid="mkt-subtab-rivals">Rivals</button>
            <button class="subtab-btn ${this.activeMarketSubTab === 'compliance' ? 'active' : ''}" data-mkt-subtab="compliance" data-testid="mkt-subtab-compliance">VID/ZRP${activeEnc ? ' (!)' : ''}</button>
            <button class="subtab-btn ${this.activeMarketSubTab === 'ops' ? 'active' : ''}" data-mkt-subtab="ops" data-testid="mkt-subtab-ops">Harare${activeZim ? ' (!)' : ''}</button>
            <button class="subtab-btn ${this.activeMarketSubTab === 'events' ? 'active' : ''}" data-mkt-subtab="events" data-testid="mkt-subtab-events">Events${activeEv ? ' (!)' : ''}</button>
            <button class="subtab-btn ${this.activeMarketSubTab === 'association' ? 'active' : ''}" data-mkt-subtab="association" data-testid="mkt-subtab-association">HCOA</button>
            <button class="subtab-btn ${this.activeMarketSubTab === 'reputation' ? 'active' : ''}" data-mkt-subtab="reputation" data-testid="mkt-subtab-reputation">Rep</button>
          </div>

          ${
            this.activeMarketSubTab === 'rivals'
              ? `
                ${
                  comp.disputes.some((d) => !d.resolved)
                    ? `
                      <div class="staff-card incident-open" data-testid="active-route-disputes">
                        <div class="staff-card-head">
                          <strong>Active Route Territory Dispute</strong>
                          <span class="status-pill status-staff-fatigued">LIVE</span>
                        </div>
                        ${comp.disputes
                          .filter((d) => !d.resolved)
                          .slice(0, 2)
                          .map((d) => `<p class="route-desc" style="margin:4px 0"><b>${d.routeName}:</b> ${d.summary}</p>`)
                          .join('')}
                      </div>
                    `
                    : ''
                }
                <div class="drawer-list" data-testid="market-rivals-list">
                  ${comp.operators
                    .map(
                      (op) => `
                        <div class="staff-card" style="border-left-color:${op.liveryColor}" data-testid="competitor-card-${op.id}">
                          <div class="staff-card-head">
                            <div>
                              <strong>${op.name}</strong>
                              <span class="staff-role-pill">${op.insolvent ? 'insolvent' : op.strategy}</span>
                            </div>
                            <span class="staff-wage-tag">${op.fleetCount} Kombis</span>
                          </div>
                          <div class="staff-status-line">
                            <span>Rep <b>${Math.round(op.reputation)}</b></span>
                            <span>Quality <b>${Math.round(op.fleetQuality ?? 70)}%</b></span>
                            <span>Strength <b>${Math.round(op.financialStrength ?? 70)}</b></span>
                            <span>Rel <b>${op.relationship ?? 'neutral'}</b></span>
                          </div>
                          <p class="route-desc">${op.lastActionNote}</p>
                        </div>
                      `
                    )
                    .join('')}
                </div>
                <div class="staff-resolved-section" data-testid="corridor-market-shares">
                  <h4>Corridor Competition &amp; Tactical Actions</h4>
                  ${ownedRoutes
                    .map((rs) => {
                      const r = snapshot.routes.find((rt) => rt.id === rs.routeId);
                      if (!r) return '';
                      const m = comp.corridorMarkets[r.id];
                      const share = m?.playerSharePct ?? 0;
                      const pressPct = Math.round((m?.demandPressureMultiplier ?? 1) * 100);
                      return `
                        <div class="staff-card" style="margin-bottom:8px" data-testid="corridor-comp-${r.id}">
                          <div class="staff-card-head">
                            <strong>${r.name}</strong>
                            <span class="status-pill ${share >= 50 ? 'status-boarding' : ''}">${share}% Share · ${pressPct}% Dem</span>
                          </div>
                          <p class="route-desc" style="margin:2px 0 6px">Rivals: ${m?.activeRivalNames.length ? m.activeRivalNames.join(', ') : 'Uncontested'} ${m?.lowestRivalFare ? `· Lowest $${m.lowestRivalFare.toFixed(2)}` : ''}</p>
                          <div class="comp-actions-grid">
                            <button class="mini-jump-btn" data-comp-route="${r.id}" data-comp-action="service_blitz" data-testid="btn-comp-service-${r.id}" ${cash < COMPETITIVE_ACTION_SPECS.service_blitz.cost ? 'disabled' : ''}>Service Push ($110)</button>
                            <button class="mini-jump-btn" data-comp-route="${r.id}" data-comp-action="rank_access_invest" ${cash < COMPETITIVE_ACTION_SPECS.rank_access_invest.cost ? 'disabled' : ''}>Prime Bay ($160)</button>
                            <button class="mini-jump-btn" data-comp-route="${r.id}" data-comp-action="fare_match" ${m?.lowestRivalFare === null ? 'disabled' : ''}>Match Fare</button>
                            <button class="mini-jump-btn" data-comp-route="${r.id}" data-comp-action="negotiate_truce" data-testid="btn-comp-truce-${r.id}" ${cash < COMPETITIVE_ACTION_SPECS.negotiate_truce.cost || !m?.activeRivalNames.length ? 'disabled' : ''}>Truce ($95)</button>
                            <button class="mini-jump-btn" data-comp-route="${r.id}" data-comp-action="invade_rival_corridor" ${cash < COMPETITIVE_ACTION_SPECS.invade_rival_corridor.cost ? 'disabled' : ''}>Blitz ($140)</button>
                            <button class="mini-jump-btn" data-comp-route="${r.id}" data-comp-action="hcoa_territory_petition" ${snapshot.association.tier === 'independent' || cash < COMPETITIVE_ACTION_SPECS.hcoa_territory_petition.cost || !m?.activeRivalNames.length ? 'disabled' : ''}>HCOA Petition ($120)</button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
              : this.activeMarketSubTab === 'compliance'
                ? `
                  <div class="ledger-summary-banner ${compliance.enforcementLevel === 'blitz' ? 'is-loss' : 'is-profit'}" data-testid="compliance-overview-card">
                    <div>
                      <span class="ledger-banner-label">ZRP &amp; VID Enforcement Activity</span>
                      <strong class="ledger-banner-val">${compliance.enforcementLevel === 'blitz' ? 'Harare Blitz Active' : compliance.enforcementLevel === 'low' ? 'Light Patrols' : 'Standard Checks'}</strong>
                    </div>
                    <span class="status-pill status-boarding">${compliance.totalCleanPasses}/${compliance.totalInspections} Clean</span>
                  </div>
                  ${
                    activeEnc
                      ? `
                        <div class="staff-card incident-open" data-testid="active-encounter-card">
                          <div class="staff-card-head">
                            <strong>ZRP/VID: ${activeEnc.vehicleName}</strong>
                            <span class="status-pill status-staff-fatigued">${activeEnc.outcome.replace(/_/g, ' ')}</span>
                          </div>
                          <p class="route-desc">${activeEnc.summary}</p>
                          <div class="inspector-actions-stack">
                            ${activeEnc.choices
                              .map(
                                (c) => `
                                  <button class="mini-dispatch-btn" data-enc-choice="${c.id}" data-testid="btn-enc-choice-${c.id}" ${cash < c.cashCost ? 'disabled' : ''}>
                                    ${c.label}
                                  </button>
                                `
                              )
                              .join('')}
                          </div>
                        </div>
                      `
                      : `<p class="route-empty-note">Valid discs &amp; brakes pass roadblocks (+0.5 Rep).</p>`
                  }
                  <div class="staff-resolved-section" data-testid="fleet-compliance-list">
                    <h4>Fleet Compliance Profiles (${snapshot.fleet.length})</h4>
                    ${snapshot.fleet
                      .map((v) => {
                        const sum = snapshot.complianceSummaries[v.id];
                        const vp = compliance.vehicles[v.id];
                        if (!sum || !vp) return '';
                        return `
                          <div class="staff-card" style="border-left-color:${sum.status === 'compliant' ? 'var(--ke-green)' : sum.status === 'due_soon' ? 'var(--ke-amber)' : '#c74638'}" data-testid="comp-veh-${v.id}">
                            <div class="staff-card-head">
                              <strong>${v.name}</strong>
                              <span class="status-pill ${sum.status === 'compliant' ? 'status-boarding' : 'status-staff-fatigued'}">${sum.score}% · ${sum.estimatedTripRiskPct}% stop</span>
                            </div>
                            <div class="staff-status-line">
                              <span>VID <b>D${vp.vidCofExpiryDay}</b></span>
                              <span>ZINARA <b>D${vp.zinaraExpiryDay}</b></span>
                              <span>PSV Ins <b>D${vp.psvInsuranceExpiryDay}</b></span>
                              <span>Tyres <b>${Math.round(vp.tyresCondition)}%</b></span>
                              <span>Brakes <b>${Math.round(vp.brakesCondition)}%</b></span>
                            </div>
                            ${
                              vp.impounded
                                ? `<button class="primary-btn" style="margin-top:6px" data-release-impound="${v.id}" data-testid="btn-release-impound-${v.id}">Release From VID Yard ($${Math.max(95, vp.impoundReleaseFee)})</button>`
                                : `
                                  <div class="comp-actions-grid" style="margin-top:6px">
                                    <button class="mini-jump-btn" data-renew-veh="${v.id}" data-renew-item="zinara" data-testid="btn-renew-zinara-${v.id}" ${cash < COMPLIANCE_COSTS.zinara.cost ? 'disabled' : ''}>ZINARA ($${COMPLIANCE_COSTS.zinara.cost})</button>
                                    <button class="mini-jump-btn" data-renew-veh="${v.id}" data-renew-item="vid_cof" ${cash < COMPLIANCE_COSTS.vid_cof.cost ? 'disabled' : ''}>VID CoF ($${COMPLIANCE_COSTS.vid_cof.cost})</button>
                                    <button class="mini-jump-btn" data-renew-veh="${v.id}" data-renew-item="psv_insurance" ${cash < COMPLIANCE_COSTS.psv_insurance.cost ? 'disabled' : ''}>PSV Ins ($${COMPLIANCE_COSTS.psv_insurance.cost})</button>
                                    <button class="mini-jump-btn" data-renew-veh="${v.id}" data-renew-item="tyres" ${cash < COMPLIANCE_COSTS.tyres.cost ? 'disabled' : ''}>Tyres ($${COMPLIANCE_COSTS.tyres.cost})</button>
                                    <button class="mini-jump-btn" data-renew-veh="${v.id}" data-renew-item="brakes" ${cash < COMPLIANCE_COSTS.brakes.cost ? 'disabled' : ''}>Brakes ($${COMPLIANCE_COSTS.brakes.cost})</button>
                                    <button class="mini-jump-btn" data-renew-veh="${v.id}" data-renew-item="lights" ${cash < COMPLIANCE_COSTS.lights.cost ? 'disabled' : ''}>Lights ($${COMPLIANCE_COSTS.lights.cost})</button>
                                  </div>
                                `
                            }
                          </div>
                        `;
                      })
                      .join('')}
                  </div>
                  <div class="staff-resolved-section" data-testid="driver-compliance-list">
                    <h4>Driver PSV Credentials</h4>
                    ${snapshot.employees
                      .filter((e) => e.role === 'driver')
                      .map((drv) => {
                        const dp = compliance.drivers[drv.id];
                        if (!dp) return '';
                        return `
                          <div class="staff-card" style="margin-bottom:6px">
                            <div class="staff-card-head">
                              <strong>${drv.fullName}</strong>
                              <span class="status-pill ${dp.detained ? 'status-staff-fatigued' : 'status-boarding'}">${dp.detained ? 'DETAINED' : dp.psvLicenceValid ? 'Class 1/2 OK' : 'Licence Due'}</span>
                            </div>
                            <div class="staff-status-line">
                              <span>TSCZ DDC <b>D${dp.ddcExpiryDay}</b></span>
                              <span>Medical <b>D${dp.medicalExpiryDay}</b></span>
                              <span>Violations <b>${dp.violationsCount}</b></span>
                            </div>
                            ${
                              dp.detained
                                ? `<button class="primary-btn" style="margin-top:6px" data-release-driver="${drv.id}" data-testid="btn-release-driver-${drv.id}">Pay Fine &amp; Release Driver ($${Math.max(85, dp.detentionFine)})</button>`
                                : `<div class="comp-actions-grid" style="margin-top:6px">
                                     <button class="mini-jump-btn" data-renew-drv="${drv.id}" data-renew-ditem="tscz_ddc" ${cash < DRIVER_COMPLIANCE_COSTS.tscz_ddc.cost ? 'disabled' : ''}>TSCZ DDC ($${DRIVER_COMPLIANCE_COSTS.tscz_ddc.cost})</button>
                                     <button class="mini-jump-btn" data-renew-drv="${drv.id}" data-renew-ditem="medical" ${cash < DRIVER_COMPLIANCE_COSTS.medical.cost ? 'disabled' : ''}>Medical ($${DRIVER_COMPLIANCE_COSTS.medical.cost})</button>
                                   </div>`
                            }
                          </div>
                        `;
                      })
                      .join('')}
                  </div>
                `
                : this.activeMarketSubTab === 'ops'
                  ? `
                    <div class="ledger-summary-banner is-profit" data-testid="harare-season-card">
                      <div>
                        <span class="ledger-banner-label">Harare Seasonal Calendar · Day ${snapshot.clock.day}</span>
                        <strong class="ledger-banner-val">${zim.season.label}</strong>
                      </div>
                      <span class="status-pill status-boarding">${Math.round(zim.season.demandMultiplier * 100)}% Demand</span>
                    </div>
                    <p class="route-desc">${zim.season.description}</p>
                    ${
                      activeZim
                        ? `
                          <div class="staff-card ${activeZim.isPositive ? '' : 'incident-open'}" style="${activeZim.isPositive ? 'border-left-color:var(--ke-green)' : ''}" data-testid="active-zim-incident-card">
                            <div class="staff-card-head">
                              <strong>${activeZim.title}</strong>
                              <span class="status-pill ${activeZim.isPositive ? 'status-boarding' : 'status-staff-fatigued'}">${activeZim.isPositive ? 'Opportunity' : 'Harare Decision'}</span>
                            </div>
                            <p class="route-desc">${activeZim.description}</p>
                            <div class="inspector-actions-stack">
                              ${activeZim.choices
                                .map(
                                  (c) => `
                                    <button class="mini-dispatch-btn" data-zim-choice="${c.id}" data-testid="btn-zim-choice-${c.id}" ${c.cashDelta < 0 && cash < Math.abs(c.cashDelta) ? 'disabled' : ''}>
                                      ${c.label}
                                    </button>
                                  `
                                )
                                .join('')}
                            </div>
                          </div>
                        `
                        : `<p class="route-empty-note">No active rank issues.</p>`
                    }
                    <div class="staff-resolved-section" data-testid="currency-and-fuel-panel">
                      <h4>USD / ZiG Small-Change Float &amp; Fuel Source</h4>
                      <div class="fin-row"><span>Conductor Change Float (${zim.currency.usdMixPct}% USD)</span><strong>${zim.currency.changeFloatRemaining}%</strong></div>
                      <p class="route-desc" style="margin:2px 0 8px">${zim.currency.note}</p>
                      <button class="secondary-btn" data-action="restock-change-float" data-testid="btn-restock-change-float" ${cash < 35 ? 'disabled' : ''}>Issue Fresh USD/ZiG Change Float ($35)</button>
                      <div class="fin-row" style="margin-top:10px"><span>Fuel Pump Index</span><strong>${Math.round(zim.fuelMarket.retailPriceMultiplier * 100)}% ${zim.fuelMarket.shortageActive ? '(Queue!)' : '(Steady)'}</strong></div>
                      <div class="comp-actions-grid" style="margin-top:6px">
                        <button class="mini-jump-btn ${zim.fuelMarket.selectedSource === 'formal_forecourt' ? 'active-pill' : ''}" data-fuel-source="formal_forecourt">Forecourt</button>
                        <button class="mini-jump-btn ${zim.fuelMarket.selectedSource === 'depot_bowser' ? 'active-pill' : ''}" data-fuel-source="depot_bowser">Depot Bowser</button>
                        <button class="mini-jump-btn ${zim.fuelMarket.selectedSource === 'express_vendor' ? 'active-pill' : ''}" data-fuel-source="express_vendor" data-testid="btn-fuel-express">Express (+12%)</button>
                      </div>
                    </div>
                    <div class="staff-resolved-section" data-testid="harare-roads-report">
                      <h4>Corridor Road Surfaces &amp; Potholes</h4>
                      ${ownedRoutes
                        .map((rs) => {
                          const r = snapshot.routes.find((rt) => rt.id === rs.routeId);
                          const rc = zim.roadConditions[rs.routeId];
                          if (!r || !rc) return '';
                          return `<div class="fin-row"><span>${r.name}</span><strong>${rc.surface.replace(/_/g, ' ')} (${Math.round(rc.wearMultiplier * 100)}% wear)</strong></div>`;
                        })
                        .join('')}
                    </div>
                  `
                  : this.activeMarketSubTab === 'events'
                ? `
                  <div class="drawer-list" data-testid="market-events-list">
                    ${
                      activeEv
                        ? `
                          <div class="staff-card incident-open" data-testid="active-event-card">
                            <div class="staff-card-head">
                              <strong>${activeEv.title}</strong>
                              <span class="status-pill status-staff-fatigued">${Math.ceil(activeEv.remainingSimMinutes)}m left</span>
                            </div>
                            <p class="route-desc">${activeEv.description}</p>
                            <div class="staff-status-line">
                              ${activeEv.demandMultiplier !== 1 ? `<span>Demand <b>${Math.round(activeEv.demandMultiplier * 100)}%</b></span>` : ''}
                              ${activeEv.fuelPriceMultiplier !== 1 ? `<span>Fuel <b>${Math.round(activeEv.fuelPriceMultiplier * 100)}%</b></span>` : ''}
                              ${activeEv.trafficSpeedMultiplier !== 1 ? `<span>Traffic <b>${Math.round(activeEv.trafficSpeedMultiplier * 100)}%</b></span>` : ''}
                              ${activeEv.disruptedSegmentIds.length > 0 ? `<span><b>Road Detour Active</b></span>` : ''}
                            </div>
                            ${
                              activeEv.chosenOptionId
                                ? `<p class="staff-depot-note">Response: ${activeEv.chosenSummary}</p>`
                                : `<div class="inspector-actions-stack">
                                    ${activeEv.choices
                                      .map(
                                        (opt) => `
                                          <button class="mini-dispatch-btn"
                                            data-event-choice="${opt.id}"
                                            data-testid="btn-event-choice-${opt.id}"
                                            ${opt.cashDelta < 0 && cash < Math.abs(opt.cashDelta) ? 'disabled' : ''}>
                                            ${opt.label}
                                          </button>
                                        `
                                      )
                                      .join('')}
                                  </div>`
                            }
                          </div>
                        `
                        : `<p class="route-empty-note">Corridors clear.</p>`
                    }
                    ${
                      evt.history.length > 0
                        ? `
                          <div class="staff-resolved-section">
                            <h4>Recent Harare Events (${evt.history.length})</h4>
                            ${evt.history
                              .slice(0, 6)
                              .map(
                                (h) => `
                                  <div class="staff-resolved-row">
                                    <strong>Day ${h.startedDay} · ${h.title}</strong> — <span>${h.outcome}</span>
                                  </div>
                                `
                              )
                              .join('')}
                          </div>
                        `
                        : ''
                    }
                  </div>
                `
                : this.activeMarketSubTab === 'association'
                  ? (() => {
                      const assoc = snapshot.association;
                      const tierSpec = HCOA_TIER_SPECS[assoc.tier];
                      const mods = getAssociationModifiers(assoc, snapshot.clock.day);
                      return `
                        <div class="ledger-summary-banner is-profit" data-testid="hcoa-summary-card">
                          <div>
                            <span class="ledger-banner-label">Harare Commuter Operators Assoc.</span>
                            <strong class="ledger-banner-val">${tierSpec.title}</strong>
                          </div>
                          <span class="status-pill status-boarding">Standing ${Math.round(assoc.standing)}</span>
                        </div>
                        <p class="route-desc">${tierSpec.summary}</p>
                        <div class="finance-grid">
                          <div class="fin-row"><span>Rank Fee Discount</span><strong class="pos">-${Math.round(mods.rankFeeDiscountRatio * 100)}%</strong></div>
                          <div class="fin-row"><span>Demand Shield</span><strong class="pos">+${Math.round(mods.demandStabilityBonus * 100)}%</strong></div>
                          <div class="fin-row"><span>Daily HCOA Dues</span><strong>US$${mods.dailyDuesUsd}/d</strong></div>
                          <div class="fin-row"><span>Fare Truce Status</span><strong>${mods.fareTruceActive ? `Active (→ Day ${assoc.fareTruceUntilDay})` : 'Inactive'}</strong></div>
                        </div>
                        <div class="inspector-actions-stack" style="margin-top:10px">
                          ${
                            assoc.tier === 'independent'
                              ? `<button class="primary-btn" data-assoc-action="join_member" data-testid="btn-assoc-join_member" ${cash < HCOA_TIER_SPECS.member.joinFeeUsd ? 'disabled' : ''}>Join HCOA Member ($${HCOA_TIER_SPECS.member.joinFeeUsd} · -15% Rank Fees)</button>`
                              : assoc.tier === 'member'
                                ? `<button class="primary-btn" data-assoc-action="join_council" data-testid="btn-assoc-join_council" ${cash < HCOA_TIER_SPECS.council_seat.joinFeeUsd || assoc.standing < HCOA_TIER_SPECS.council_seat.minStanding ? 'disabled' : ''}>Run for Executive Council ($${HCOA_TIER_SPECS.council_seat.joinFeeUsd} · Rep/Std 72+)</button>`
                                : `<div class="rank-max-badge">Seated on HCOA Executive Council</div>`
                          }
                          <button class="secondary-btn" data-assoc-action="negotiate_fare_truce" data-testid="btn-assoc-negotiate_fare_truce" ${assoc.tier === 'independent' || cash < 180 ? 'disabled' : ''}>
                            Broker Corridor Fare Truce ($180 · +8% Demand 3d)
                          </button>
                          <button class="secondary-btn" data-assoc-action="safety_audit_cert" data-testid="btn-assoc-safety_audit_cert" ${cash < 140 ? 'disabled' : ''}>
                            Municipal Roadworthiness Audit ($140 · +4 Rep, +10 Std)
                          </button>
                          <button class="secondary-btn" data-assoc-action="crew_retention_pact" data-testid="btn-assoc-crew_retention_pact" ${cash < 160 ? 'disabled' : ''}>
                            Sign Crew Retention Pact ($160 · +10 Morale, -10 Fatigue)
                          </button>
                        </div>
                      `;
                    })()
                  : `
                  <div class="ledger-summary-banner is-profit" data-testid="reputation-breakdown-card">
                    <div>
                      <span class="ledger-banner-label">Harare Operator Reputation</span>
                      <strong class="ledger-banner-val">${rep.overallScore} / 100</strong>
                    </div>
                    <span class="status-pill status-boarding">${rep.overallScore >= 75 ? 'Trusted Brand' : rep.overallScore >= 55 ? 'Growing Name' : 'Under Pressure'}</span>
                  </div>
                  <div class="finance-grid">
                    <div class="fin-row"><span>Service Completion Rate</span><strong class="pos">${rep.serviceReliabilityPct}%</strong></div>
                    <div class="fin-row"><span>Avg Fleet Condition</span><strong>${rep.fleetConditionAvgPct}%</strong></div>
                    <div class="fin-row"><span>Avg Staff Morale</span><strong>${rep.staffMoraleAvgPct}%</strong></div>
                    <div class="fin-row"><span>Rank &amp; Infrastructure Score</span><strong>${rep.infrastructureScore}/100</strong></div>
                    <div class="fin-row"><span>Avg Owned Corridor Share</span><strong>${rep.marketShareAvgPct}%</strong></div>
                  </div>
                `
          }
        </div>
      `;

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-mkt-subtab]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.activeMarketSubTab = btn.dataset.mktSubtab as MarketSubTab;
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-event-choice]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onRespondToEvent(btn.dataset.eventChoice!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-assoc-action]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onAssociationAction(btn.dataset.assocAction as AssociationActionId)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-comp-action]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onCompetitiveAction(
              btn.dataset.compRoute!,
              btn.dataset.compAction as CompetitiveActionId
            )
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-enc-choice]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onResolveRoadsideEncounter(btn.dataset.encChoice!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-renew-veh]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onRenewVehicleCompliance(
              btn.dataset.renewVeh!,
              btn.dataset.renewItem as ComplianceItemKey
            )
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-release-impound]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onReleaseImpoundedVehicle(btn.dataset.releaseImpound!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-renew-drv]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onRenewDriverCompliance(
              btn.dataset.renewDrv!,
              btn.dataset.renewDitem as DriverComplianceItemKey
            )
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-release-driver]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onReleaseDetainedDriver(btn.dataset.releaseDriver!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-zim-choice]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onResolveZimbabweIncident(btn.dataset.zimChoice!)
          );
        });
      this.drawerEl
        .querySelector('[data-action="restock-change-float"]')
        ?.addEventListener('click', () => this.callbacks.onRestockChangeFloat());
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-fuel-source]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onSetFuelSource(
              btn.dataset.fuelSource as FuelMarketSnapshot['selectedSource']
            )
          );
        });
    } else if (this.activeTab === 'empire') {
      const prog = snapshot.progression;
      const curTier = getTierSpecById(prog.currentTierId);
      const nextTier = ENTREPRENEUR_TIERS.find((t) => t.rankIndex === curTier.rankIndex + 1);
      const ownedRoutes = snapshot.routeStates.filter((r) => r.owned).length;
      const completedCount = prog.milestones.filter((m) => m.completed).length;

      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Empire Progression</h3>
            <span class="panel-sub">Tier ${curTier.rankIndex}/5 · ${completedCount}/${prog.milestones.length} Goals Done</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <div class="ledger-summary-banner is-profit" data-testid="empire-tier-banner">
            <div>
              <span class="ledger-banner-label">Current Title</span>
              <strong class="ledger-banner-val">${curTier.title}</strong>
            </div>
            <span class="status-pill status-boarding">+${curTier.creditLimitBonusPct}% Credit</span>
          </div>
          <p class="route-desc">${curTier.tagline}</p>

          <div class="unified-prog-grid" data-testid="empire-unified-overview">
            <div class="uprog-cell"><span>Campaign</span><strong>Ch.${snapshot.storyState.currentChapterNumber}/${HARARE_STORY_CHAPTERS.length}</strong></div>
            <div class="uprog-cell"><span>Driving Rank</span><strong>${snapshot.drivingMasterySummary.overallRankTitle}</strong></div>
            <div class="uprog-cell"><span>Trusted Allies</span><strong>${snapshot.storyRelationshipPerks.activeAllyNames.length}/6 Active</strong></div>
            <div class="uprog-cell"><span>Harare Map</span><strong>${snapshot.drivingStats.discoveredDistrictIds.length}/16 Driven</strong></div>
          </div>

          ${
            snapshot.reputationConductSummary
              ? `
                <div class="staff-resolved-section" data-testid="empire-reputation-conduct">
                  <h4>Reputation Conduct (${snapshot.reputationConductSummary.conductTier})</h4>
                  <p class="route-desc" style="margin:0 0 6px">
                    Standing <strong>${Math.round(snapshot.company.reputation)}/100</strong> (${snapshot.reputationConductSummary.netDelta >= 0 ? '+' : ''}${snapshot.reputationConductSummary.netDelta.toFixed(1)} last day · earned through conduct, zero arbitrary decay)
                  </p>
                  ${snapshot.reputationConductSummary.factors
                    .map(
                      (f) => `
                        <div class="conduct-factor-row">
                          <span>${f.label}</span>
                          <strong class="${f.tone === 'pos' ? 'pos' : f.tone === 'neg' ? 'neg' : ''}">${f.delta >= 0 ? '+' : ''}${f.delta.toFixed(2)}</strong>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
              : ''
          }

          <div class="staff-resolved-section" data-testid="empire-legacy-panel">
            <h4>Empire Legacy Assessment (${snapshot.empireLegacy.overallLegacyScore}/100)</h4>
            <p class="route-desc" style="margin:0 0 8px"><strong>${snapshot.empireLegacy.recommendedArchetypeTitle}:</strong> ${snapshot.empireLegacy.recommendedArchetypeSummary}</p>
            ${snapshot.empireLegacy.dimensions
              .map(
                (dim) => `
                  <div class="legacy-dim-row">
                    <div class="story-obj-top"><span>${dim.label}</span><strong>${dim.score}/100</strong></div>
                    <div class="meter-track"><div class="meter-fill ${dim.score >= 70 ? 'fill-green' : 'fill-ochre'}" style="width:${dim.score}%"></div></div>
                    <small>${dim.summary}</small>
                  </div>
                `
              )
              .join('')}
          </div>

          <div class="staff-resolved-section" data-testid="empire-post-campaign-challenges">
            <h4>Long-Term &amp; Endless Mastery (${snapshot.postCampaignChallenges.filter((c) => c.completed).length}/${snapshot.postCampaignChallenges.length})</h4>
            ${snapshot.postCampaignChallenges
              .map(
                (ch) => `
                  <div class="fin-row">
                    <span>${ch.completed ? '✓ ' : ''}${ch.title}</span>
                    <strong class="${ch.completed ? 'pos' : ''}">${ch.current}/${ch.target}</strong>
                  </div>
                `
              )
              .join('')}
          </div>

          ${
            nextTier
              ? `
                <div class="rank-upgrade-box" data-testid="empire-next-tier-box">
                  <div class="rank-upgrade-head">
                    <strong>Next: ${nextTier.title}</strong>
                    <span>+$${nextTier.cashBonusOnReach.toLocaleString()}</span>
                  </div>
                  <div class="staff-attrs-grid" style="margin-top:6px">
                    <span>Fleet <b>${snapshot.fleet.length}/${nextTier.minFleetCount}</b></span>
                    <span>Routes <b>${ownedRoutes}/${nextTier.minOwnedRoutes}</b></span>
                    <span>Rep <b>${Math.round(snapshot.company.reputation)}/${nextTier.minReputation}</b></span>
                    <span>Rank <b>L${snapshot.rank.level}/L${nextTier.minRankLevel}</b></span>
                  </div>
                </div>
              `
              : `<div class="rank-max-badge">Harare Transport Magnate Achieved!</div>`
          }

          <div class="staff-resolved-section" data-testid="empire-daily-challenges">
            <h4>Day ${snapshot.dailyOps.activeDay} Operating Challenges</h4>
            ${snapshot.dailyOps.challenges
              .map((ch) => {
                const pct = Math.min(100, Math.round((ch.current / Math.max(1, ch.target)) * 100));
                return `
                  <div class="staff-card" style="border-left-color:${ch.completed ? 'var(--ke-green)' : 'var(--ke-amber)'}" data-testid="daily-challenge-${ch.id}">
                    <div class="staff-card-head">
                      <strong>${ch.title}</strong>
                      <span class="status-pill ${ch.completed ? 'status-boarding' : ''}">${ch.completed ? 'Paid!' : `+$${ch.rewardCash}`}</span>
                    </div>
                    <p class="route-desc" style="margin:0">${ch.description}</p>
                    <div class="story-obj-top"><span>Progress</span><strong>${ch.current} / ${ch.target}</strong></div>
                    <div class="meter-track"><div class="meter-fill ${ch.completed ? 'fill-green' : 'fill-ochre'}" style="width:${pct}%"></div></div>
                  </div>
                `;
              })
              .join('')}
          </div>

          ${
            snapshot.dailyOps.lastDayReview
              ? `
                <div class="staff-resolved-section" data-testid="empire-day-review">
                  <h4>Day ${snapshot.dailyOps.lastDayReview.day} Operating Review</h4>
                  <div class="finance-grid">
                    <div class="fin-row"><span>Operating Net</span><strong class="${snapshot.dailyOps.lastDayReview.operatingNet >= 0 ? 'pos' : 'neg'}">${snapshot.dailyOps.lastDayReview.operatingNet >= 0 ? '+' : ''}US$${snapshot.dailyOps.lastDayReview.operatingNet.toFixed(2)}</strong></div>
                    <div class="fin-row"><span>Top Kombi</span><strong>${snapshot.dailyOps.lastDayReview.topKombiName} (+$${snapshot.dailyOps.lastDayReview.topKombiRevenue.toFixed(0)})</strong></div>
                    <div class="fin-row"><span>Pax / Trips</span><strong>${snapshot.dailyOps.lastDayReview.passengersServed}p · ${snapshot.dailyOps.lastDayReview.tripsCompleted}t</strong></div>
                  </div>
                </div>
              `
              : ''
          }

          <div class="staff-resolved-section" data-testid="empire-playstyle-badges">
            <h4>Playstyle Mastery (${snapshot.playstyle.unlockedBadgeIds.length}/${PLAYSTYLE_BADGES.length})</h4>
            ${PLAYSTYLE_BADGES.map((b) => {
              const unlocked = snapshot.playstyle.unlockedBadgeIds.includes(b.id);
              return `
                <div class="staff-card" style="border-left-color:${unlocked ? 'var(--ke-green)' : 'var(--ke-concrete)'}" data-testid="playstyle-${b.id}">
                  <div class="staff-card-head">
                    <strong>${b.title}</strong>
                    <span class="status-pill ${unlocked ? 'status-boarding' : ''}">${unlocked ? 'Active' : b.playstyleLabel}</span>
                  </div>
                  <p class="route-desc" style="margin:0">${b.requirementText} · <b>${b.perkSummary}</b></p>
                </div>
              `;
            }).join('')}
          </div>

          <div class="staff-resolved-section" data-testid="empire-milestones-list">
            <h4>Harare Empire Goals (${completedCount}/${prog.milestones.length})</h4>
            ${prog.milestones
              .map(
                (ms) => `
                  <div class="staff-card ${ms.completed ? '' : ''}" style="border-left-color:${ms.completed ? 'var(--ke-green)' : 'var(--ke-amber)'}" data-testid="milestone-${ms.id}">
                    <div class="staff-card-head">
                      <strong>${ms.title}</strong>
                      <span class="status-pill ${ms.completed ? 'status-boarding' : ''}">${ms.completed ? `Done D${ms.completedOnDay}` : `+$${ms.rewardCash}`}</span>
                    </div>
                    <p class="route-desc" style="margin:0">${ms.description}</p>
                  </div>
                `
              )
              .join('')}
          </div>

          <div class="staff-resolved-section" data-testid="empire-tiers-roadmap">
            <h4>5 Entrepreneurial Tiers</h4>
            ${ENTREPRENEUR_TIERS.map((t) => {
              const reached = prog.highestTierReachedIndex >= t.rankIndex;
              return `
                <div class="fin-row">
                  <span>${t.rankIndex}. ${t.title} <small>(+${t.creditLimitBonusPct}% credit)</small></span>
                  <strong class="${reached ? 'pos' : ''}">${reached ? 'Unlocked' : 'Locked'}</strong>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if (this.activeTab === 'finance') {
      const fin = snapshot.company.finances;
      const bonuses = computeConstructionBonuses(snapshot.placedStructures);
      const estimatedDailyWages = snapshot.dailyPayrollEstimate.totalPayroll;
      const credit = snapshot.creditFacility;
      const creditSum = snapshot.creditSummary;
      const ledger = snapshot.financeLedger;
      const activeLoans = credit.activeLoans.filter((l) => l.status === 'active');

      const netIntraday = fin.dailyRevenue - fin.dailyFuelCost;
      const revMax = Math.max(100, fin.dailyRevenue, fin.dailyFuelCost + estimatedDailyWages);
      const revPct = Math.min(100, Math.round((fin.dailyRevenue / revMax) * 100));
      const costPct = Math.min(100, Math.round((fin.dailyFuelCost / revMax) * 100));
      const profitable = netIntraday >= 0;

      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Finance, Loans &amp; Saves</h3>
            <span class="panel-sub">${snapshot.company.name} · Day ${snapshot.clock.day} · Credit ${credit.creditScore}</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="panel-body">
          <div class="drawer-subtabs subtabs-4" role="tablist">
            <button class="subtab-btn ${this.activeFinanceSubTab === 'overview' ? 'active' : ''}" data-fin-subtab="overview" data-testid="fin-subtab-overview">P&amp;L</button>
            <button class="subtab-btn ${this.activeFinanceSubTab === 'ledger' ? 'active' : ''}" data-fin-subtab="ledger" data-testid="fin-subtab-ledger">Ledger</button>
            <button class="subtab-btn ${this.activeFinanceSubTab === 'loans' ? 'active' : ''}" data-fin-subtab="loans" data-testid="fin-subtab-loans">Loans (${activeLoans.length})</button>
            <button class="subtab-btn ${this.activeFinanceSubTab === 'saves' ? 'active' : ''}" data-fin-subtab="saves" data-testid="fin-subtab-saves">Saves</button>
          </div>

          ${
            this.activeFinanceSubTab === 'overview'
              ? `
                <div class="ledger-summary-banner ${profitable ? 'is-profit' : 'is-loss'}">
                  <div>
                    <span class="ledger-banner-label">Intraday Operating Net</span>
                    <strong class="ledger-banner-val">${profitable ? '+' : ''}US$${netIntraday.toFixed(2)}</strong>
                  </div>
                  <span class="status-pill ${credit.distressStatus === 'distressed' ? 'status-staff-fatigued' : profitable ? 'status-boarding' : ''}">
                    ${credit.distressStatus === 'distressed' ? 'Cash Distress' : profitable ? 'Profitable Day' : 'Running Deficit'}
                  </span>
                </div>

                <div class="ledger-chart">
                  <div class="ledger-bar-row">
                    <div class="ledger-bar-head"><span>Fare Revenue</span><strong class="pos">+US$${fin.dailyRevenue.toFixed(2)}</strong></div>
                    <div class="meter-track"><div class="meter-fill fill-green" style="width:${revPct}%"></div></div>
                  </div>
                  <div class="ledger-bar-row">
                    <div class="ledger-bar-head"><span>Fuel Burn</span><strong class="neg">-US$${fin.dailyFuelCost.toFixed(2)}</strong></div>
                    <div class="meter-track"><div class="meter-fill fill-terracotta" style="width:${costPct}%"></div></div>
                  </div>
                </div>

                <div class="finance-grid" data-testid="finance-overview-grid">
                  <div class="fin-row"><span>Completed Journeys</span><strong class="pos">${snapshot.cityTransportStats.totalCompletedJourneys} pax</strong></div>
                  <div class="fin-row"><span>Scheduled Daily Payroll</span><strong>US$${estimatedDailyWages.toFixed(2)}</strong></div>
                  <div class="fin-row"><span>Daily Loan Service</span><strong>US$${creditSum.dailyDebtService.toFixed(2)}/d</strong></div>
                  <div class="fin-row"><span>Total Outstanding Debt</span><strong>US$${creditSum.totalDebt.toFixed(2)}</strong></div>
                  <div class="fin-row"><span>Passive Kiosk Rent / Day</span><strong class="pos">+US$${bonuses.dailyPassiveRevenue.toFixed(0)}</strong></div>
                  <div class="fin-row"><span>Lifetime Inflow / Outflow</span><strong>+$${ledger.lifetimeInflow.toFixed(0)} / -$${ledger.lifetimeOutflow.toFixed(0)}</strong></div>
                </div>

                ${
                  ledger.dailyHistory.length > 0
                    ? `
                      <div class="staff-resolved-section" data-testid="finance-daily-history">
                        <h4>Daily P&amp;L History</h4>
                        ${ledger.dailyHistory
                          .slice(0, 7)
                          .map(
                            (d) => `
                              <div class="fin-row">
                                <span>Day ${d.day} (${d.passengersServed} pax · ${d.tripsCompleted}t)</span>
                                <strong class="${d.operatingNet >= 0 ? 'pos' : 'neg'}">${d.operatingNet >= 0 ? '+' : ''}US$${d.operatingNet.toFixed(2)}</strong>
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    `
                    : ''
                }
              `
              : this.activeFinanceSubTab === 'ledger'
                ? `
                  <div class="drawer-list" data-testid="finance-ledger-list">
                    ${
                      ledger.transactions.length === 0
                        ? `<p class="route-empty-note">No transactions yet.</p>`
                        : ledger.transactions
                            .slice(0, 28)
                            .map(
                              (tx) => `
                                <div class="ledger-tx-row" data-testid="ledger-tx-${tx.id}">
                                  <div class="ledger-tx-main">
                                    <strong>${formatCategoryLabel(tx.category)}</strong>
                                    <span>D${tx.day} ${tx.timeText} · ${tx.description}</span>
                                  </div>
                                  <div class="ledger-tx-amt">
                                    <strong class="${tx.amount >= 0 ? 'pos' : 'neg'}">${tx.amount >= 0 ? '+' : ''}US$${tx.amount.toFixed(2)}</strong>
                                    <span>Bal $${tx.balanceAfter.toFixed(0)}</span>
                                  </div>
                                </div>
                              `
                            )
                            .join('')
                    }
                  </div>
                `
                : this.activeFinanceSubTab === 'loans'
                  ? `
                    <div class="city-transport-strip" data-testid="credit-summary-strip">
                      <div><span>Credit Score</span><strong>${credit.creditScore}</strong></div>
                      <div><span>Credit Limit</span><strong>$${creditSum.maxCreditLimit.toLocaleString()}</strong></div>
                      <div><span>Total Debt</span><strong>$${creditSum.totalDebt.toFixed(0)}</strong></div>
                      <div><span>Daily Due</span><strong>$${creditSum.dailyDebtService.toFixed(0)}/d</strong></div>
                    </div>

                    ${
                      activeLoans.length > 0
                        ? `
                          <div class="staff-resolved-section" style="margin-top:0;border-top:none;padding-top:0" data-testid="active-loans-list">
                            <h4>Active Loans (${activeLoans.length})</h4>
                            ${activeLoans
                              .map((loan) => {
                                const payoff = computeEarlyPayoffAmount(loan);
                                const canPayOff = fin.cash >= payoff;
                                return `
                                  <div class="staff-card" data-testid="active-loan-${loan.loanId}">
                                    <div class="staff-card-head">
                                      <strong>${loan.name}</strong>
                                      <span class="staff-wage-tag">$${loan.dailyInstallment}/d</span>
                                    </div>
                                    <div class="staff-status-line">
                                      <span>Balance: <b>US$${loan.remainingBalance.toFixed(2)}</b></span>
                                      <span>${loan.daysRemaining}d left</span>
                                    </div>
                                    <button class="mini-jump-btn" data-payoff-loan="${loan.loanId}" data-testid="btn-payoff-${loan.loanId}" ${!canPayOff ? 'disabled' : ''}>
                                      Pay Off Early (US$${payoff.toFixed(0)})
                                    </button>
                                  </div>
                                `;
                              })
                              .join('')}
                          </div>
                        `
                        : ''
                    }

                    <div class="drawer-list" data-testid="loan-offers-list">
                      ${LOAN_CATALOG.map((offer) => {
                        const isEmergencyLocked =
                          Boolean(offer.isEmergencyBridge) &&
                          fin.cash >= CREDIT_CONFIG.distressCashThreshold;
                        const repLocked = snapshot.company.reputation < offer.minReputation;
                        const overLimit =
                          !offer.isEmergencyBridge &&
                          creditSum.totalDebt + offer.principal > creditSum.maxCreditLimit;
                        const maxLoansHit =
                          !offer.isEmergencyBridge &&
                          activeLoans.length >= CREDIT_CONFIG.maxConcurrentLoans;
                        const disabled = isEmergencyLocked || repLocked || overLimit || maxLoansHit;
                        const blockNote = isEmergencyLocked
                          ? `Unlocks if cash < $${CREDIT_CONFIG.distressCashThreshold}`
                          : repLocked
                            ? `Requires Rep ${offer.minReputation}+`
                            : overLimit
                              ? 'Exceeds Credit Limit'
                              : maxLoansHit
                                ? 'Max 3 Loans Active'
                                : '';
                        return `
                          <div class="staff-card ${offer.isEmergencyBridge ? 'incident-open' : ''}" data-testid="loan-offer-${offer.id}">
                            <div class="staff-card-head">
                              <strong>${offer.name}</strong>
                              <span class="staff-wage-tag">+US$${offer.principal.toLocaleString()}</span>
                            </div>
                            <p class="route-desc">${offer.lenderName} · ${Math.round(offer.interestRateTotal * 100)}% interest · US$${offer.dailyInstallment}/d × ${offer.termDays}d</p>
                            <button class="mini-dispatch-btn" data-take-loan="${offer.id}" data-testid="btn-take-loan-${offer.id}" ${disabled ? 'disabled' : ''}>
                              ${disabled ? blockNote : `Borrow US$${offer.principal.toLocaleString()}`}
                            </button>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  `
                  : `
                    <div class="drawer-list" data-testid="save-slots-list">
                      <div class="staff-card">
                        <div class="staff-card-head">
                          <strong>${snapshot.company.name}</strong>
                          <span class="staff-role-pill role-conductor">${snapshot.company.tierTitle}</span>
                        </div>
                        <p class="route-desc">
                          Campaign: ${snapshot.company.campaignMode === 'fresh_beta' ? 'Story campaign' : 'Free play'} · Driving rank: ${snapshot.drivingMasterySummary.overallRankTitle}
                        </p>
                        <div class="staff-controls-row">
                          <button class="mini-dispatch-btn" data-open-new-campaign="1" data-testid="btn-open-new-campaign">New Campaign / Switch Slot</button>
                        </div>
                      </div>
                      ${this.saveSlots
                        .map(
                          (slot) => `
                            <div class="staff-card" data-testid="save-slot-${slot.slotId}">
                              <div class="staff-card-head">
                                <strong>${slot.label}${slot.companyName ? ` · ${slot.companyName}` : ''}</strong>
                                <span class="staff-role-pill ${slot.exists ? 'role-conductor' : ''}">${slot.exists ? `Day ${slot.day ?? 1}` : 'Empty'}</span>
                              </div>
                              <p class="route-desc">
                                ${
                                  slot.exists
                                    ? `Cash US$${Math.round(slot.cash ?? 0).toLocaleString()} · ${slot.fleetCount ?? 0} kombi(s) · ${slot.tierTitle ?? 'Operator'}`
                                    : 'No saved empire in this slot yet.'
                                }
                              </p>
                              <div class="staff-controls-row">
                                <button class="mini-dispatch-btn" data-save-slot="${slot.slotId}" data-testid="btn-save-slot-${slot.slotId}">Save Here</button>
                                <button class="mini-jump-btn" data-load-slot="${slot.slotId}" data-testid="btn-load-slot-${slot.slotId}" ${!slot.exists ? 'disabled' : ''}>Load</button>
                                ${
                                  slot.hasBackup
                                    ? `<button class="mini-jump-btn" data-restore-backup="${slot.slotId}" data-testid="btn-backup-slot-${slot.slotId}">Restore Backup</button>`
                                    : ''
                                }
                                ${
                                  slot.slotId !== 'autosave' && slot.exists
                                    ? `<button class="mini-jump-btn danger-outline" data-delete-slot="${slot.slotId}" data-testid="btn-delete-slot-${slot.slotId}">Clear</button>`
                                    : ''
                                }
                              </div>
                            </div>
                          `
                        )
                        .join('')}
                      ${(() => {
                        const mix = this.callbacks.getAudioMix?.();
                        if (!mix) return '';
                        return `
                          <div class="staff-card audio-mix-card" data-testid="audio-mix-controls">
                            <div class="staff-card-head">
                              <strong>Harare Soundscape &amp; Audio Mix</strong>
                              <span class="staff-role-pill">${mix.muted ? 'Muted' : 'Active'}</span>
                            </div>
                            <label class="audio-slider-row"><span>Master</span><input type="range" min="0" max="100" value="${Math.round(mix.masterVolume * 100)}" data-audio-slider="masterVolume" /></label>
                            <label class="audio-slider-row"><span>Engine &amp; Vehicle</span><input type="range" min="0" max="100" value="${Math.round(mix.engineVolume * 100)}" data-audio-slider="engineVolume" /></label>
                            <label class="audio-slider-row"><span>Traffic &amp; Pass-bys</span><input type="range" min="0" max="100" value="${Math.round(mix.trafficVolume * 100)}" data-audio-slider="trafficVolume" /></label>
                            <label class="audio-slider-row"><span>Crowd &amp; Environment</span><input type="range" min="0" max="100" value="${Math.round(mix.crowdEnvironmentVolume * 100)}" data-audio-slider="crowdEnvironmentVolume" /></label>
                            <label class="audio-slider-row"><span>Effects &amp; Foley</span><input type="range" min="0" max="100" value="${Math.round(mix.effectsVolume * 100)}" data-audio-slider="effectsVolume" /></label>
                            <label class="audio-slider-row"><span>Voices</span><input type="range" min="0" max="100" value="${Math.round(mix.voiceVolume * 100)}" data-audio-slider="voiceVolume" /></label>
                            <button class="mini-dispatch-btn" data-audio-reset data-testid="btn-audio-reset">Restore default mix</button>
                          </div>
                        `;
                      })()}
                      ${(() => {
                        const gfx = this.callbacks.getGraphicsQuality?.();
                        if (!gfx) return '';
                        const cfg = GRAPHICS_QUALITY_PRESETS[gfx];
                        return `
                          <div class="staff-card" data-testid="graphics-quality-controls">
                            <div class="staff-card-head">
                              <strong>Graphics Quality Profile</strong>
                              <span class="staff-role-pill role-conductor" data-testid="graphics-quality-current">${gfx.toUpperCase()}</span>
                            </div>
                            <p class="route-desc">${cfg.description}</p>
                            <div class="staff-controls-row">
                              <button class="${gfx === 'low' ? 'mini-dispatch-btn' : 'mini-jump-btn'}" data-graphics-preset="low" data-testid="btn-gfx-low">Low</button>
                              <button class="${gfx === 'balanced' ? 'mini-dispatch-btn' : 'mini-jump-btn'}" data-graphics-preset="balanced" data-testid="btn-gfx-balanced">Balanced</button>
                              <button class="${gfx === 'high' ? 'mini-dispatch-btn' : 'mini-jump-btn'}" data-graphics-preset="high" data-testid="btn-gfx-high">High</button>
                            </div>
                          </div>
                        `;
                      })()}
                      ${(() => {
                        if (!this.callbacks.getTelemetryConsent) return '';
                        const consent = this.callbacks.getTelemetryConsent();
                        const count = this.callbacks.getTelemetryEventCount?.() ?? 0;
                        return `
                          <div class="staff-card" data-testid="beta-telemetry-controls">
                            <div class="staff-card-head">
                              <strong>Share Diagnostics (Optional)</strong>
                              <span class="staff-role-pill ${consent ? 'role-conductor' : ''}" data-testid="telemetry-consent-badge">${consent ? `ON · ${count} events` : 'OFF'}</span>
                            </div>
                            <p class="route-desc">Optional local milestone log. No personal data.</p>
                            <div class="staff-controls-row">
                              <button class="${consent ? 'mini-jump-btn' : 'mini-dispatch-btn'}" data-toggle-telemetry="1" data-testid="btn-toggle-telemetry">${consent ? 'Disable & Clear' : 'Opt In to Diagnostics'}</button>
                              <button class="mini-jump-btn" data-export-diagnostics="1" data-testid="btn-export-diagnostics">Export JSON</button>
                            </div>
                          </div>
                        `;
                      })()}
                    </div>
                  `
          }
        </div>
      `;

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-fin-subtab]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.activeFinanceSubTab = btn.dataset.finSubtab as FinanceSubTab;
            if (this.activeFinanceSubTab === 'saves') {
              void this.callbacks.onRefreshSaveSlots();
            }
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-open-new-campaign]')
        .forEach((btn) => {
          btn.addEventListener('click', () => this.callbacks.onOpenNewCampaign?.());
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-restore-backup]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            void this.callbacks.onRestoreBackupSlot?.(btn.dataset.restoreBackup as SaveSlotId);
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLInputElement>('[data-audio-slider]')
        .forEach((slider) => {
          slider.addEventListener('input', () => {
            const key = slider.dataset.audioSlider as Exclude<keyof AudioMixSettings, 'muted' | 'sfxVolume'>;
            const val = Number(slider.value) / 100;
            this.callbacks.onUpdateAudioMix?.({ [key]: val });
          });
        });
      this.drawerEl.querySelector<HTMLButtonElement>('[data-audio-reset]')?.addEventListener('click', () => {
        this.callbacks.onUpdateAudioMix?.({
          masterVolume: DEFAULT_AUDIO_MIX.masterVolume,
          engineVolume: DEFAULT_AUDIO_MIX.engineVolume,
          trafficVolume: DEFAULT_AUDIO_MIX.trafficVolume,
          crowdEnvironmentVolume: DEFAULT_AUDIO_MIX.crowdEnvironmentVolume,
          effectsVolume: DEFAULT_AUDIO_MIX.effectsVolume,
          voiceVolume: DEFAULT_AUDIO_MIX.voiceVolume,
        });
        this.lastDrawerKey = '';
        this.renderDrawerIfNeeded(snapshot, selection);
      });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-graphics-preset]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const preset = btn.dataset.graphicsPreset as GraphicsQualityPreset;
            this.callbacks.onSetGraphicsQuality?.(preset);
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-toggle-telemetry]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const cur = Boolean(this.callbacks.getTelemetryConsent?.());
            this.callbacks.onSetTelemetryConsent?.(!cur);
            this.lastDrawerKey = '';
            this.renderDrawerIfNeeded(snapshot, selection);
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-export-diagnostics]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            this.callbacks.onExportDiagnostics?.();
          });
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-take-loan]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onTakeLoan(btn.dataset.takeLoan as LoanOfferId)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-payoff-loan]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onPayOffLoan(btn.dataset.payoffLoan!)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-save-slot]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            void this.callbacks.onSaveToSlot(btn.dataset.saveSlot as SaveSlotId)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-load-slot]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            void this.callbacks.onLoadFromSlot(btn.dataset.loadSlot as SaveSlotId)
          );
        });
      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-delete-slot]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            void this.callbacks.onDeleteSlot(btn.dataset.deleteSlot as SaveSlotId)
          );
        });
    }

    this.drawerEl
      .querySelector('[data-close-drawer]')
      ?.addEventListener('click', () => {
        if (this.activeTab === 'build') {
          this.callbacks.onCancelBuildMode();
        }
        this.closeDrawer();
      });
  }

  private renderInspectorIfNeeded(
    snapshot: SimulationSnapshot,
    selection: SelectionState
  ): void {
    if (!selection.kind || !selection.id) {
      this.inspectorEl.classList.add('hidden');
      this.lastInspectorKey = '';
      return;
    }

    if (selection.kind === 'vehicle') {
      const vehicle = snapshot.fleet.find((v) => v.id === selection.id);
      if (!vehicle) {
        this.inspectorEl.classList.add('hidden');
        return;
      }

      const boardingNow = countManifestBoarding(vehicle.manifest);
      const alightingNow = countManifestAlighting(vehicle.manifest);
      const drv = snapshot.employees.find((e) => e.id === vehicle.driverId);
      const cond = snapshot.employees.find((e) => e.id === vehicle.conductorId);
      const key = `v|${vehicle.id}|${vehicle.assignedRouteId}|${vehicle.status}|${vehicle.routeDirection}|${vehicle.awaitingDispatch}|${vehicle.currentRoadName}|${vehicle.metropolitan?.simTier ?? 'local'}|${Math.round(vehicle.metropolitan?.etaSimMinutes ?? 0)}|${vehicle.passengersOnBoard}|${boardingNow}|${alightingNow}|${vehicle.manifest.tripRevenueEarned.toFixed(2)}|${vehicle.manifest.leftBehindLastDeparture}|${Math.round(vehicle.condition)}|${Math.round(vehicle.fuelLevelLitres)}|${vehicle.tripsCompletedToday}|${vehicle.driverId ?? ''}:${Math.round(drv?.fatigue ?? 0)}|${vehicle.conductorId ?? ''}:${Math.round(cond?.fatigue ?? 0)}|${this.followingVehicleId}|${Object.values(vehicle.installedComponents).join(',')}`;
      if (key === this.lastInspectorKey) return;
      this.lastInspectorKey = key;

      const archetype = getVehicleArchetype(vehicle.archetypeId);
      const route = snapshot.routes.find((r) => r.id === vehicle.assignedRouteId);
      const driver = snapshot.employees.find((e) => e.id === vehicle.driverId);
      const conductor = snapshot.employees.find((e) => e.id === vehicle.conductorId);
      const crewEffects = computeVehicleCrewEffects({
        vehicle,
        employees: snapshot.employees,
        period: snapshot.timePeriod,
      });
      const isFollowing = this.followingVehicleId === vehicle.id;

      const wheelsLabel = getComponentById(vehicle.installedComponents.wheels)?.shortLabel ?? 'Steel';
      const roofLabel = getComponentById(vehicle.installedComponents.roof)?.shortLabel ?? 'Clean';
      const bumperLabel = getComponentById(vehicle.installedComponents.front_bumper)?.shortLabel ?? 'Stock';

      const paxPct = Math.round((vehicle.passengersOnBoard / vehicle.capacity) * 100);
      const condPct = Math.round((vehicle.condition / vehicle.maxCondition) * 100);
      const fuelPct = Math.round(
        (vehicle.fuelLevelLitres / vehicle.fuelCapacityLitres) * 100
      );

      const destBreakdown = getManifestDestinationBreakdown(vehicle.manifest);
      const destEntries = Object.entries(destBreakdown).map(([nodeId, count]) => {
        const nodeName = snapshot.roadGraph.nodeById.get(nodeId)?.name ?? nodeId;
        return `${count} → ${nodeName}`;
      });
      const transferTag =
        boardingNow > 0
          ? `<span class="transfer-pill boarding">+${boardingNow} boarding</span>`
          : alightingNow > 0
            ? `<span class="transfer-pill alighting">-${alightingNow} alighting</span>`
            : '';

      const statusLabel =
        vehicle.status === 'boarding'
          ? vehicle.routeDirection === 'return'
            ? `Boarding Return (${route?.destinationName.split(' ')[0] ?? 'Term'})`
            : `Boarding at Bay ${vehicle.assignedBayNumber}`
          : vehicle.status === 'alighting'
            ? vehicle.routeDirection === 'return'
              ? 'Alighting at CBD'
              : 'Alighting & Turnaround'
            : vehicle.status === 'maintenance'
              ? 'Workshop Maintenance'
              : vehicle.awaitingDispatch || vehicle.status === 'idle'
                ? 'Awaiting Dispatch'
                : vehicle.routeDirection === 'return'
                  ? 'Return → CBD'
                  : `Outbound → ${route?.destinationName.split(' ')[0] ?? 'Dest'}`;

      this.inspectorEl.classList.remove('hidden');
      this.inspectorEl.innerHTML = `
        <div class="panel-header">
          <div class="inspector-title-wrap">
            <span class="livery-swatch" style="background:${vehicle.customization.primaryColor}; box-shadow: inset 0 -5px 0 ${vehicle.customization.stripeColor};"></span>
            <div>
              <h3 data-testid="inspector-title">${vehicle.name}</h3>
              <span class="panel-sub">${archetype.displayName} · ${vehicle.registrationPlate}</span>
            </div>
          </div>
          <button class="close-btn" id="btn-close-inspector" aria-label="Close Inspector">×</button>
        </div>

        <div class="panel-body">
          <div class="inspector-badges">
            <span class="status-pill status-${vehicle.status}">${statusLabel}</span>
            <span class="route-tag">${route?.name ?? vehicle.assignedRouteId}</span>
          </div>

          <div class="installed-summary">
            <span>Location: <b>${vehicle.metropolitan?.currentLocationLabel ?? vehicle.currentRoadName}</b></span>
            <span>Running: <b>${vehicle.metropolitan?.simTier === 'offscreen_corridor' ? `out on the highway (back in ${Math.max(1, Math.round(vehicle.metropolitan.etaSimMinutes))} min)` : 'on Harare streets'}</b></span>
            <span>Wheels: <b>${wheelsLabel}</b></span>
            <span>Roof: <b>${roofLabel}</b> · <b>${bumperLabel}</b></span>
          </div>

          <div class="meter-group">
            <div class="meter-row">
              <div class="meter-labels">
                <span>Passengers ${transferTag}</span>
                <strong data-testid="vehicle-pax-count">${vehicle.passengersOnBoard} / ${vehicle.capacity}</strong>
              </div>
              <div class="meter-track"><div class="meter-fill fill-ochre" style="width:${paxPct}%"></div></div>
            </div>
            <div class="manifest-breakdown" data-testid="vehicle-manifest-box">
              <span>Manifest: <b>${destEntries.length > 0 ? destEntries.join(' · ') : 'No passengers onboard'}</b></span>
              ${
                vehicle.manifest.leftBehindLastDeparture > 0
                  ? `<span class="manifest-left-behind">${vehicle.manifest.leftBehindLastDeparture} left waiting at last departure</span>`
                  : ''
              }
            </div>
            <div class="meter-row">
              <div class="meter-labels"><span>Condition</span><strong>${Math.round(vehicle.condition)}%</strong></div>
              <div class="meter-track"><div class="meter-fill fill-green" style="width:${condPct}%"></div></div>
            </div>
            <div class="meter-row">
              <div class="meter-labels"><span>Fuel Tank</span><strong>${vehicle.fuelLevelLitres.toFixed(0)} / ${vehicle.fuelCapacityLitres} L</strong></div>
              <div class="meter-track"><div class="meter-fill fill-terracotta" style="width:${fuelPct}%"></div></div>
            </div>
          </div>

          <div class="crew-card">
            <div class="crew-row">
              <span class="crew-role">Driver</span>
              <strong>${driver?.fullName ?? 'Unassigned'}</strong>
              <span class="trait-tag">${driver ? `${Math.round(driver.fatigue)}% fat` : 'Needed'}</span>
            </div>
            <div class="crew-row">
              <span class="crew-role">Conductor</span>
              <strong>${conductor?.fullName ?? 'Unassigned'}</strong>
              <span class="trait-tag">${conductor ? `${Math.round(conductor.fatigue)}% fat` : 'Solo'}</span>
            </div>
            ${
              crewEffects.statusWarning
                ? `<div class="crew-warning-note" data-testid="vehicle-crew-warning">${crewEffects.statusWarning}</div>`
                : `<div class="crew-effect-note">Speed ${Math.round(crewEffects.speedMultiplier * 100)}% · Board ${Math.round(crewEffects.boardingSpeedMultiplier * 100)}% · Fuel ${Math.round(crewEffects.fuelMultiplier * 100)}%</div>`
            }
          </div>

          <div class="stats-mini-grid">
            <div class="stat-cell"><span>Trips / Pax Today</span><strong>${vehicle.tripsCompletedToday} · ${vehicle.passengersToday}p</strong></div>
            <div class="stat-cell"><span>Revenue Today</span><strong class="pos">+US$${vehicle.revenueToday.toFixed(2)}</strong></div>
            <div class="stat-cell"><span>Current Leg Fare</span><strong class="pos">+US$${vehicle.manifest.tripRevenueEarned.toFixed(2)}</strong></div>
            <div class="stat-cell"><span>Left Behind</span><strong>${vehicle.manifest.leftBehindLastDeparture} pax</strong></div>
          </div>

          ${(() => {
            const compSum = snapshot.complianceSummaries[vehicle.id];
            if (!compSum) return '';
            return `
              <div class="crew-card" data-testid="vehicle-compliance-box">
                <div class="crew-row">
                  <span class="crew-role">VID/ZRP</span>
                  <strong>${compSum.score}% · ${compSum.status.replace(/_/g, ' ').toUpperCase()}</strong>
                  <span class="trait-tag">${compSum.estimatedTripRiskPct}% stop</span>
                </div>
                <div class="crew-effect-note">${compSum.violations.length > 0 ? compSum.violations.map((v) => v.label).join(' · ') : 'All Zimbabwe PSV discs, tyres, brakes & lights legal.'}</div>
              </div>
            `;
          })()}

          <div class="inspector-actions-stack">
            ${
              vehicle.awaitingDispatch || vehicle.status === 'idle'
                ? `<button class="primary-btn" id="btn-dispatch-selected" data-testid="btn-dispatch-selected">Dispatch onto ${route?.name ?? 'Route'}</button>`
                : ''
            }
            ${(() => {
              const bonuses = computeConstructionBonuses(snapshot.placedStructures);
              const repairCost = computeRepairCost(vehicle, bonuses.hasMaintenanceWorkshop);
              const refuelCost = computeRefuelCost(
                vehicle,
                snapshot.company.finances.fuelPricePerLitre
              );
              const cashNow = snapshot.company.finances.cash;
              return `
                <div class="inspector-service-row">
                  <button class="secondary-btn" id="btn-inspector-repair" data-testid="btn-inspector-repair" ${repairCost <= 0 || cashNow < repairCost ? 'disabled' : ''}>
                    ${repairCost > 0 ? `Repair ($${repairCost.toFixed(0)})` : '100% Cond'}
                  </button>
                  <button class="secondary-btn" id="btn-inspector-refuel" data-testid="btn-inspector-refuel" ${refuelCost <= 0 || cashNow < refuelCost ? 'disabled' : ''}>
                    ${refuelCost > 0 ? `Refuel ($${refuelCost.toFixed(0)})` : 'Full Tank'}
                  </button>
                </div>
              `;
            })()}
            <button class="primary-btn" id="btn-inspect-3d" data-testid="btn-inspect-3d">
              Inspect &amp; Customize in 3D Garage
            </button>
            <button class="secondary-btn ${isFollowing ? 'following' : ''}" id="btn-follow-kombi" data-testid="btn-follow-kombi">
              ${isFollowing ? 'Stop Following Camera' : 'Follow Kombi'}
            </button>
          </div>
        </div>
      `;

      this.inspectorEl
        .querySelector('#btn-close-inspector')!
        .addEventListener('click', () => this.callbacks.onClearSelection());
      this.inspectorEl
        .querySelector('#btn-dispatch-selected')
        ?.addEventListener('click', () => this.callbacks.onDispatchVehicle(vehicle.id));
      this.inspectorEl
        .querySelector('#btn-inspector-repair')
        ?.addEventListener('click', () => this.callbacks.onRepairVehicle(vehicle.id));
      this.inspectorEl
        .querySelector('#btn-inspector-refuel')
        ?.addEventListener('click', () => this.callbacks.onRefuelVehicle(vehicle.id));
      this.inspectorEl
        .querySelector('#btn-inspect-3d')!
        .addEventListener('click', () => this.callbacks.onOpenGarage(vehicle.id));
      this.inspectorEl
        .querySelector('#btn-follow-kombi')!
        .addEventListener('click', () =>
          this.callbacks.onToggleFollowVehicle(vehicle.id)
        );
      return;
    }

    if (selection.kind === 'route') {
      const route = getRouteById(selection.id);
      if (!route) {
        this.inspectorEl.classList.add('hidden');
        return;
      }

      const rs = snapshot.routeStates.find((item) => item.routeId === route.id);
      const owned = Boolean(rs?.owned);
      const activeFare = rs?.currentFare ?? route.baseFare;
      const pricing = snapshot.passengerState.pricing[route.id];
      const demandMultPct = Math.round((pricing?.demandMultiplier ?? 1) * 100);
      const outQueue = snapshot.queueSummaries.find(
        (q) => q.queueKey === makeQueueKey(route.id, 'outbound')
      );
      const retQueue = snapshot.queueSummaries.find(
        (q) => q.queueKey === makeQueueKey(route.id, 'return')
      );
      const cong = snapshot.congestion.corridors[route.id];
      const combinedDemandHr = Math.round(
        (outQueue?.hourlyDemandRate ?? 0) + (retQueue?.hourlyDemandRate ?? 0)
      );
      const avgCorridorWait = Number(
        (
          ((outQueue?.averageWaitSimMin ?? 0) + (retQueue?.averageWaitSimMin ?? 0)) /
          2
        ).toFixed(1)
      );

      const cash = snapshot.company.finances.cash;
      const canAfford = cash >= route.acquisitionCost;
      const assignedVehicles = snapshot.fleet.filter((v) => v.assignedRouteId === route.id);
      const reassignableVehicles = snapshot.fleet.filter((v) => v.assignedRouteId !== route.id);
      const totalAssignedCap = assignedVehicles.reduce((sum, v) => sum + v.capacity, 0);

      const key =
        `rt|${route.id}|${owned ? 1 : 0}|${activeFare.toFixed(2)}|${demandMultPct}|${outQueue?.waitingPassengers ?? 0}|${retQueue?.waitingPassengers ?? 0}|${rs?.passengersServedToday ?? 0}|${rs?.abandonedToday ?? 0}|${cong?.severity ?? 'free'}|${Math.floor(cash)}|${this.routeOverlayEnabled}|` +
        snapshot.fleet
          .map((v) => `${v.id}:${v.assignedRouteId}:${v.status}:${v.routeDirection}:${v.awaitingDispatch ? 1 : 0}:${v.passengersOnBoard}`)
          .join(',');
      if (key === this.lastInspectorKey) return;
      this.lastInspectorKey = key;

      const outPath = resolveRouteDirectionalPath(route, 'outbound', snapshot.roadGraph);
      const retPath = resolveRouteDirectionalPath(route, 'return', snapshot.roadGraph);
      const streetChain = Array.from(
        new Set([
          ...outPath.edges.map((e) => e.roadName),
          ...retPath.edges.map((e) => e.roadName),
        ])
      ).slice(0, 5);

      const canLowerFare = activeFare > route.minFare + 0.01;
      const canRaiseFare = activeFare < route.maxFare - 0.01;

      this.inspectorEl.classList.remove('hidden');
      this.inspectorEl.innerHTML = `
        <div class="panel-header">
          <div class="inspector-title-wrap">
            <span class="livery-swatch" style="background:${route.corridorColor};"></span>
            <div>
              <h3 data-testid="inspector-title">${route.name}</h3>
              <span class="panel-sub">${route.originName} ↔ ${route.destinationName}</span>
            </div>
          </div>
          <button class="close-btn" id="btn-close-inspector" aria-label="Close Inspector">×</button>
        </div>

        <div class="panel-body">
          <div class="inspector-badges">
            <span class="status-pill ${owned ? 'status-boarding' : ''}" data-testid="route-ownership-badge">
              ${owned ? 'Owned Corridor' : 'Available to Acquire'}
            </span>
            <span class="route-tag cong-${cong?.severity ?? 'free'}" data-testid="route-congestion-badge">
              ${formatCongestionLabel(cong?.severity ?? 'free')} (${Math.round((cong?.congestionIndex ?? 0) * 100)}%)
            </span>
          </div>

          <p class="route-desc">${route.corridorCharacter}</p>

          <div class="corridor-streets-box">
            <span class="corridor-streets-label">Road Network Connections (${outPath.nodeIds.length - 1} out / ${retPath.nodeIds.length - 1} return legs)</span>
            <div class="corridor-streets-list">${streetChain.join(' · ')}</div>
          </div>

          <div class="route-specs-grid" data-testid="route-transport-metrics">
            <div class="stat-cell"><span>Demand Rate</span><strong>${combinedDemandHr} pax/hr</strong></div>
            <div class="stat-cell"><span>Queues (CBD / Sub)</span><strong>${outQueue?.waitingPassengers ?? 0} / ${retQueue?.waitingPassengers ?? 0}</strong></div>
            <div class="stat-cell"><span>Travel Time</span><strong>${(cong?.estimatedOneWaySimMinutes ?? 0).toFixed(1)}m <small>(base ${(cong?.baselineOneWaySimMinutes ?? 0).toFixed(1)}m)</small></strong></div>
            <div class="stat-cell"><span>Avg Wait / Aband.</span><strong>${avgCorridorWait}m · ${rs?.abandonedToday ?? 0}</strong></div>
            <div class="stat-cell"><span>Served / Trips</span><strong>${rs?.passengersServedToday ?? 0}p · ${rs?.tripsCompleted ?? 0}t</strong></div>
            <div class="stat-cell"><span>Revenue Today</span><strong class="pos">+US$${(rs?.revenueToday ?? 0).toFixed(2)}</strong></div>
          </div>

          ${
            owned
              ? `
                <div class="fare-control-box" data-testid="route-fare-controls">
                  <div class="fare-control-head">
                    <span>Corridor Fare <small>(Band $${route.minFare.toFixed(2)}–$${route.maxFare.toFixed(2)})</small></span>
                    <span class="fare-elasticity-pill" data-testid="route-demand-mult">Demand ${demandMultPct}%</span>
                  </div>
                  <div class="fare-control-row">
                    <button class="mini-jump-btn" id="btn-fare-down" data-testid="btn-fare-down" ${!canLowerFare ? 'disabled' : ''}>−$0.25</button>
                    <strong class="fare-current-val" data-testid="route-active-fare">US$${activeFare.toFixed(2)}</strong>
                    <button class="mini-jump-btn" id="btn-fare-up" data-testid="btn-fare-up" ${!canRaiseFare ? 'disabled' : ''}>+$0.25</button>
                  </div>
                </div>
              `
              : `
                <div class="route-specs-grid">
                  <div class="stat-cell"><span>Distance</span><strong>${route.distanceKm} km</strong></div>
                  <div class="stat-cell"><span>Base Fare</span><strong>US$${route.baseFare.toFixed(2)}</strong></div>
                  <div class="stat-cell"><span>Fare Band</span><strong>$${route.minFare.toFixed(2)}–$${route.maxFare.toFixed(2)}</strong></div>
                  <div class="stat-cell"><span>Daily Fee</span><strong>US$${route.rankFeePerDay}/d</strong></div>
                </div>
              `
          }

          ${
            !owned
              ? (() => {
                  const distUnlocked = isDistrictUnlocked(snapshot.metropolitanWorld, route.district);
                  const dist = getDistrictById(route.district);
                  if (!distUnlocked) {
                    return `
                      <div class="rank-upgrade-box" data-testid="route-acquire-box">
                        <div class="rank-upgrade-head">
                          <strong>District Locked · ${dist?.name ?? route.district}</strong>
                          <span>Zone ${dist?.zone ?? 2}</span>
                        </div>
                        <p class="route-desc">Open the Greater Harare Metro Map to unlock ${dist?.name ?? route.district} (Chapter ${dist?.minChapter ?? 2}+) before licensing this route.</p>
                        <button class="primary-btn" id="btn-open-district-map" data-testid="btn-open-district-map">
                          Open Greater Harare Metro Map
                        </button>
                      </div>
                    `;
                  }
                  return `
                    <div class="rank-upgrade-box" data-testid="route-acquire-box">
                      <div class="rank-upgrade-head">
                        <strong>Commercial Route License</strong>
                        <span>US$${route.acquisitionCost.toLocaleString()}</span>
                      </div>
                      <p class="route-desc">Acquire operating rights to assign kombis and dispatch bidirectional service between ${route.originName} and ${route.destinationName}.</p>
                      <button class="primary-btn" id="btn-acquire-route" data-testid="btn-acquire-route" ${!canAfford ? 'disabled' : ''}>
                        ${canAfford ? `Acquire Route · US$${route.acquisitionCost.toLocaleString()}` : `Need US$${route.acquisitionCost.toLocaleString()} to Acquire`}
                      </button>
                    </div>
                  `;
                })()
              : `
                <div class="route-fleet-section">
                  <div class="route-section-head">
                    <h4>Assigned Kombis (${assignedVehicles.length})</h4>
                    <span>${totalAssignedCap} pax cap</span>
                  </div>
                  ${
                    assignedVehicles.length === 0
                      ? `<p class="route-empty-note">No kombis assigned yet. Assign a vehicle below to start corridor operations.</p>`
                      : `<div class="route-fleet-list">
                          ${assignedVehicles
                            .map((v) => {
                              const arch = getVehicleArchetype(v.archetypeId);
                              const canDispatch =
                                (v.awaitingDispatch || v.status === 'idle' || v.status === 'boarding') &&
                                v.status !== 'maintenance';
                              const legLabel =
                                v.status === 'maintenance'
                                  ? 'Maintenance'
                                  : v.awaitingDispatch || v.status === 'idle'
                                    ? 'Awaiting Dispatch'
                                    : v.status === 'alighting'
                                      ? 'Turning Around'
                                      : v.routeDirection === 'return'
                                        ? 'Return → CBD'
                                        : 'Outbound';
                              return `
                                <div class="route-vehicle-row" data-testid="assigned-vehicle-${v.id}">
                                  <div class="rv-main">
                                    <strong>${v.name}</strong>
                                    <span>${arch.generationTag} · ${v.capacity} pax · <b>${legLabel}</b></span>
                                  </div>
                                  <div class="rv-actions">
                                    ${
                                      canDispatch
                                        ? `<button class="mini-dispatch-btn" data-dispatch-vehicle="${v.id}" data-testid="btn-dispatch-${v.id}">Dispatch</button>`
                                        : ''
                                    }
                                    <button class="mini-jump-btn" data-jump-kombi="${v.id}">Track</button>
                                  </div>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>`
                  }
                </div>

                ${
                  reassignableVehicles.length > 0
                    ? `
                      <div class="route-fleet-section">
                        <div class="route-section-head">
                          <h4>Assign Fleet Kombi</h4>
                          <span>${reassignableVehicles.length} available</span>
                        </div>
                        <div class="route-fleet-list">
                          ${reassignableVehicles
                            .map((v) => {
                              const arch = getVehicleArchetype(v.archetypeId);
                              const curRoute = getRouteById(v.assignedRouteId);
                              const blocked = v.status === 'maintenance' || v.status === 'broken_down';
                              return `
                                <div class="route-vehicle-row">
                                  <div class="rv-main">
                                    <strong>${v.name}</strong>
                                    <span>${arch.generationTag} (${v.capacity} pax) · On ${curRoute?.name ?? 'Unassigned'}</span>
                                  </div>
                                  <button class="mini-dispatch-btn"
                                    data-assign-vehicle="${v.id}"
                                    data-testid="btn-assign-${v.id}"
                                    ${blocked ? 'disabled' : ''}>
                                    ${blocked ? 'Maint.' : 'Assign'}
                                  </button>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>
                      </div>
                    `
                    : ''
                }
              `
          }

          <div class="inspector-actions-stack">
            <button class="secondary-btn" id="btn-inspector-toggle-overlay" data-testid="btn-inspector-toggle-overlay">
              ${this.routeOverlayEnabled ? 'Hide 3D Corridor Overlay' : 'Show 3D Corridor Overlay'}
            </button>
          </div>
        </div>
      `;

      this.inspectorEl
        .querySelector('#btn-close-inspector')!
        .addEventListener('click', () => this.callbacks.onClearSelection());
      this.inspectorEl
        .querySelector('#btn-acquire-route')
        ?.addEventListener('click', () => this.callbacks.onAcquireRoute(route.id));
      this.inspectorEl
        .querySelector('#btn-open-district-map')
        ?.addEventListener('click', () => {
          this.openMetroMapDrawer(route.district);
          this.renderDrawerIfNeeded(snapshot, selection);
        });
      this.inspectorEl
        .querySelector('#btn-fare-down')
        ?.addEventListener('click', () => this.callbacks.onAdjustRouteFare(route.id, 'down'));
      this.inspectorEl
        .querySelector('#btn-fare-up')
        ?.addEventListener('click', () => this.callbacks.onAdjustRouteFare(route.id, 'up'));
      this.inspectorEl
        .querySelector('#btn-inspector-toggle-overlay')
        ?.addEventListener('click', () => this.callbacks.onToggleRouteOverlay());
      this.inspectorEl
        .querySelectorAll<HTMLButtonElement>('[data-assign-vehicle]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onAssignVehicleToRoute(btn.dataset.assignVehicle!, route.id)
          );
        });
      this.inspectorEl
        .querySelectorAll<HTMLButtonElement>('[data-dispatch-vehicle]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onDispatchVehicle(btn.dataset.dispatchVehicle!)
          );
        });
      this.inspectorEl
        .querySelectorAll<HTMLButtonElement>('[data-jump-kombi]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onSelectVehicle(btn.dataset.jumpKombi!, true)
          );
        });
      return;
    }

    if (selection.kind === 'rank') {
      const rank = snapshot.rank;
      const spec = RANK_LEVEL_SPECS[rank.level];
      const nextSpec = getNextRankUpgradeSpec(rank.level);
      const canAfford = nextSpec ? snapshot.company.finances.cash >= nextSpec.upgradeCost : false;

      const stats = snapshot.cityTransportStats;
      const rankCongPct = Math.round(snapshot.congestion.rankCongestionIndex * 100);
      const key =
        `r|L${rank.level}|${rank.dailyDepartures}|${Math.floor(snapshot.company.finances.cash)}|${stats.rankWaitingPassengers}|${stats.totalAbandonedPassengers}|${rankCongPct}|` +
        rank.bays
          .map((b) => `${b.bayNumber}:${Math.floor(b.waitingPassengers)}:${b.occupiedByVehicleId ?? ''}`)
          .join(',');
      if (key === this.lastInspectorKey) return;
      this.lastInspectorKey = key;

      const totalWaiting = stats.rankWaitingPassengers;
      const rankAbandoned = snapshot.queueSummaries
        .filter((q) => q.direction === 'outbound')
        .reduce((sum, q) => sum + q.abandonedToday, 0);

      this.inspectorEl.classList.remove('hidden');
      this.inspectorEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3 data-testid="inspector-title">${rank.name}</h3>
            <span class="panel-sub">${spec.title}</span>
          </div>
          <button class="close-btn" id="btn-close-inspector" aria-label="Close Inspector">×</button>
        </div>

        <div class="panel-body">
          <div class="rank-level-strip">
            <span class="rank-lvl-badge" data-testid="rank-level-badge">LEVEL ${rank.level} / 3</span>
            <span class="rank-bonus-tag">Boarding ${spec.boardingSpeedMultiplier.toFixed(2)}× · Cap ${spec.maxQueuePerBay * 3}</span>
          </div>

          <ul class="rank-features-list">
            ${spec.featuresSummary.map((f) => `<li>${f}</li>`).join('')}
          </ul>

          ${
            nextSpec
              ? `
              <div class="rank-upgrade-box">
                <div class="rank-upgrade-head">
                  <strong>Next: ${nextSpec.title}</strong>
                  <span>US$${nextSpec.upgradeCost.toLocaleString()}</span>
                </div>
                <p class="route-desc">Expands capacity to ${nextSpec.maxQueuePerBay * 3} pax &amp; ${nextSpec.boardingSpeedMultiplier.toFixed(2)}× boarding speed.</p>
                <button class="primary-btn" id="btn-upgrade-rank" data-testid="btn-upgrade-rank" ${!canAfford ? 'disabled' : ''}>
                  ${canAfford ? `Upgrade Central Rank ($${nextSpec.upgradeCost.toLocaleString()})` : `Need $${nextSpec.upgradeCost.toLocaleString()} to Upgrade`}
                </button>
              </div>
            `
              : `<div class="rank-max-badge">Major Harare Terminal Fully Upgraded (Level 3)</div>`
          }

          <div class="stats-mini-grid" data-testid="rank-queue-metrics">
            <div class="stat-cell"><span>Waiting at Rank</span><strong>${totalWaiting} pax</strong></div>
            <div class="stat-cell"><span>Avg / Max Wait</span><strong>${stats.averageWaitSimMinutes.toFixed(1)}m / ${stats.longestRankWaitSimMinutes.toFixed(1)}m</strong></div>
            <div class="stat-cell"><span>Departures / Aband.</span><strong>${rank.dailyDepartures} · ${rankAbandoned}</strong></div>
            <div class="stat-cell"><span>Rank Load</span><strong>${rankCongPct}%</strong></div>
          </div>

          <div class="bay-list">
            ${rank.bays
              .map((bay) => {
                const bayNodeId = `cbd_bay_${bay.bayNumber}`;
                const bayQueues = snapshot.queueSummaries.filter(
                  (q) => q.direction === 'outbound' && q.originNodeId === bayNodeId
                );
                const bayBreakdown = bayQueues
                  .filter((q) => snapshot.routeStates.some((rs) => rs.routeId === q.routeId && rs.owned))
                  .map((q) => {
                    const r = getRouteById(q.routeId);
                    const destShort = r?.destinationName.split(' ')[0] ?? q.routeId;
                    return `${destShort}: ${q.waitingPassengers} (${q.averageWaitSimMin.toFixed(0)}m)`;
                  });
                const boardingKombi = bay.occupiedByVehicleId
                  ? snapshot.fleet.find((v) => v.id === bay.occupiedByVehicleId)
                  : undefined;
                const assignedKombi =
                  boardingKombi ??
                  snapshot.fleet.find((v) => v.assignedBayNumber === bay.bayNumber);
                const occupied = Boolean(boardingKombi);
                return `
                  <div class="bay-card ${occupied ? 'bay-occupied' : ''}">
                    <div class="bay-top">
                      <strong>${bay.label}</strong>
                      <span class="bay-queue">${Math.floor(bay.waitingPassengers)} queued</span>
                    </div>
                    ${
                      bayBreakdown.length > 0
                        ? `<div class="bay-dest-breakdown">${bayBreakdown.join(' · ')}</div>`
                        : ''
                    }
                    <div class="bay-bottom">
                      <span>${occupied ? `${boardingKombi!.name} boarding (${boardingKombi!.passengersOnBoard}/${boardingKombi!.capacity})` : assignedKombi ? `${assignedKombi.name} en route` : 'Open Bay'}</span>
                      ${
                        assignedKombi
                          ? `<button class="mini-jump-btn" data-jump-kombi="${assignedKombi.id}">Inspect</button>`
                          : ''
                      }
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `;

      this.inspectorEl
        .querySelector('#btn-close-inspector')!
        .addEventListener('click', () => this.callbacks.onClearSelection());
      this.inspectorEl
        .querySelector('#btn-upgrade-rank')
        ?.addEventListener('click', () => this.callbacks.onUpgradeRank());
      this.inspectorEl
        .querySelectorAll<HTMLButtonElement>('[data-jump-kombi]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onSelectVehicle(btn.dataset.jumpKombi!, true)
          );
        });
      return;
    }

    if (selection.kind === 'structure') {
      const s = snapshot.placedStructures.find((item) => item.instanceId === selection.id);
      if (!s) {
        this.inspectorEl.classList.add('hidden');
        return;
      }
      const def = getStructureDefinition(s.structureId);
      if (!def) return;

      const key = `s|${s.instanceId}|${s.state}|${s.level}|${Math.round(s.constructionProgress * 100)}|${Math.floor(snapshot.company.finances.cash)}`;
      if (key === this.lastInspectorKey) return;
      this.lastInspectorKey = key;

      const curLevelSpec = def.levels.find((l) => l.level === s.level) ?? def.levels[0];
      const nextLevelSpec = def.levels.find((l) => l.level === s.level + 1);
      const canUpgrade =
        s.state === 'operational' &&
        Boolean(nextLevelSpec) &&
        snapshot.company.finances.cash >= (nextLevelSpec?.upgradeCost ?? Infinity);
      const refund = Math.round(getStructureTotalBuildCost(def) * def.demolishRefundRatio);

      this.inspectorEl.classList.remove('hidden');
      this.inspectorEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3 data-testid="inspector-title">${def.displayName}</h3>
            <span class="panel-sub">${curLevelSpec.title} · Level ${s.level}/${def.maxLevel}</span>
          </div>
          <button class="close-btn" id="btn-close-inspector" aria-label="Close Inspector">×</button>
        </div>

        <div class="panel-body">
          <div class="inspector-badges">
            <span class="status-pill ${s.state === 'operational' ? 'status-boarding' : ''}">
              ${s.state === 'operational' ? 'Operational' : `Building ${Math.round(s.constructionProgress * 100)}%`}
            </span>
            <span class="route-tag">Plot (${s.gridX}, ${s.gridY}) · ${def.footprintWidth}×${def.footprintDepth}</span>
          </div>

          <p class="route-desc">${curLevelSpec.description}</p>

          <div class="stats-mini-grid">
            <div class="stat-cell"><span>Daily Maint.</span><strong>US$${curLevelSpec.dailyMaintenance}/day</strong></div>
            <div class="stat-cell"><span>Category</span><strong style="text-transform:capitalize">${def.category}</strong></div>
          </div>

          <div class="inspector-actions-stack">
            ${
              nextLevelSpec
                ? `<button class="primary-btn" id="btn-upgrade-struct" data-testid="btn-upgrade-struct" ${!canUpgrade ? 'disabled' : ''}>
                    Upgrade to L${nextLevelSpec.level}: ${nextLevelSpec.title} ($${nextLevelSpec.upgradeCost})
                  </button>`
                : ''
            }
            ${
              def.canDemolish
                ? `<button class="secondary-btn danger-outline" id="btn-demolish-struct" data-testid="btn-demolish-struct">
                    Demolish Structure (+$${refund} Refund)
                  </button>`
                : ''
            }
          </div>
        </div>
      `;

      this.inspectorEl
        .querySelector('#btn-close-inspector')!
        .addEventListener('click', () => this.callbacks.onClearSelection());
      this.inspectorEl
        .querySelector('#btn-upgrade-struct')
        ?.addEventListener('click', () => this.callbacks.onUpgradeStructure(s.instanceId));
      this.inspectorEl
        .querySelector('#btn-demolish-struct')
        ?.addEventListener('click', () => this.callbacks.onDemolishStructure(s.instanceId));
    }
  }
}

function formatPeriodLabel(period: SimulationSnapshot['timePeriod']): string {
  switch (period) {
    case 'dawn':
      return 'DAWN RUSH';
    case 'morning_peak':
      return 'MORNING PEAK';
    case 'midday':
      return 'MIDDAY FLOW';
    case 'evening_peak':
      return 'EVENING PEAK';
    case 'night':
      return 'NIGHT SHIFT';
  }
}

function formatCongestionLabel(
  severity: SimulationSnapshot['congestion']['citySeverity']
): string {
  switch (severity) {
    case 'severe':
      return 'Severe';
    case 'heavy':
      return 'Heavy';
    case 'moderate':
      return 'Moderate';
    default:
      return 'Free Flow';
  }
}

function formatVehicleShortStatus(status: string, awaitingDispatch: boolean): string {
  if (status === 'maintenance') return 'Maintenance';
  if (status === 'broken_down') return 'Breakdown';
  if (awaitingDispatch || status === 'idle') return 'Awaiting';
  if (status === 'boarding') return 'Boarding';
  if (status === 'alighting') return 'Alighting';
  return 'In Transit';
}

function formatPhilosophyLabel(philosophy: SimulationSnapshot['storyState']['companyPhilosophy']): string {
  switch (philosophy) {
    case 'commuter_champion':
      return 'Commuter Champion';
    case 'fleet_industrialist':
      return 'Fleet Industrialist';
    case 'crew_cooperative':
      return 'Crew Cooperative';
    default:
      return 'Emerging Operator';
  }
}

function resolveStoryObjectiveJump(
  kind: string
): { target: 'routes' | 'build' | 'garage' | 'staff' | 'map' | 'rank'; label: string } | null {
  switch (kind) {
    case 'routes_owned':
    case 'offscreen_trips':
    case 'journeys_completed':
      return { target: 'routes', label: 'Routes' };
    case 'fleet_count':
      return { target: 'garage', label: 'Dealership' };
    case 'rank_level':
      return { target: 'rank', label: 'Rank' };
    case 'operational_structures':
      return { target: 'build', label: 'Build' };
    case 'mechanic_hired':
    case 'staff_count':
      return { target: 'staff', label: 'Recruit' };
    case 'districts_unlocked':
      return { target: 'map', label: 'Metro Map' };
    default:
      return null;
  }
}
