import './style.css';
import { HarareAudioEngine } from './game/audio/harareAudio';
import { AudioDirector } from './game/audio/audioDirector';
import { zoneKindForDistrict } from './game/audio/audioProfiles';
import type {
  AudioFrameState,
  AudioSurfaceClass,
  AudioTrafficSample,
  AudioVehicleId,
  AudioZoneSample,
} from './game/audio/audioTypes';
import type { RotationDeg } from './game/construction/manager';
import { createSaveSnapshot } from './game/persistence/serializer';
import {
  deleteSaveSlot,
  getActiveSaveSlotId,
  hasAnyLocalSave,
  listSaveSlots,
  loadGameFromLocalStore,
  restoreBackupForSlot,
  saveGameToLocalStore,
  setActiveSaveSlotId,
  type SaveSlotId,
} from './game/persistence/storage';
import { gridToWorld3D } from './game/rendering/three/coords';
import { HarareThreeScene } from './game/rendering/three/scene/harareThreeScene';
import type { SelectionState3D } from './game/rendering/three/selection/raycastSelector';
import type { InspectorCameraPreset } from './game/rendering/three/vehicles/vehicleInspector3d';
import type { AssociationActionId } from './game/politics/associationEngine';
import type { MetropolitanDistrictId } from './game/world/metropolitanHarare';
import { getRouteById } from './game/routes/harareRoutes';
import { SimulationEngine } from './game/simulation/engine';
import type { SimSpeed } from './game/simulation/types';
import type { SimulationSnapshot } from './game/simulation/engine';
import { GarageModal, type GarageSlotTab } from './game/ui/garageModal';
import { GameHud } from './game/ui/hud';
import { WorldFeedbackOverlay } from './game/ui/worldFeedbackOverlay';
import { CloudSyncClient } from './game/cloud/cloudSyncClient';
import { HarareMultiplayerClient } from './game/multiplayer/mpClient';
import type { MpVehicleActionKind, MpVehicleModel } from './game/multiplayer/mpProtocol';
import { MultiplayerHud } from './game/ui/multiplayerHud';
import { DrivingInputController } from './game/driving/drivingInput';
import { HarareDrivingSession } from './game/driving/drivingSession';
import { PolicePatrolSimulation, deterministicPatrolSeed } from './game/driving/policePatrolSimulation';
import { RankNpcSimulation, RANK_NPC_ROLES, type RankNpcRole } from './game/driving/rankNpcSimulation';
import {
  createWorldActivityProfile,
  resolveTrafficProfile,
  type TrafficProfile,
} from './game/driving/trafficProfiles';
import type { WorldActivityProfile } from './game/driving/worldActivityTypes';
import type { DrivingControlInput } from './game/driving/vehiclePhysics';
import {
  ensureHarareOsmManifestLoaded,
  HARARE_OSM_DATASET_VERSION,
  HarareDrivingScene,
  streamHarareOsmSectorsAround,
  type DrivingCameraMode,
} from './game/rendering/three/driving/harareDrivingScene';
import {
  findNearbyHararePoi,
  getHarareRoadSegmentsInRect,
  HARARE_OPEN_WORLD,
} from './game/world/harareOpenWorldMap';
import {
  getHarareInfrastructureSummary,
  hydrateHarareRoadInfrastructure,
  type HarareRoadInfrastructureJson,
} from './game/world/harareRoadInfrastructure';
import { AccountModal } from './game/ui/accountModal';
import {
  CampaignLaunchModal,
  type NewCampaignConfig,
} from './game/ui/campaignLaunchModal';
import { DrivingHud } from './game/ui/drivingHud';
import {
  getGraphicsQualityConfig,
  loadGraphicsQualityPreset,
  saveGraphicsQualityPreset,
  type GraphicsQualityPreset,
} from './game/rendering/graphicsQuality';
import { BetaTelemetryManager } from './game/telemetry/betaTelemetry';

export interface KombiPerfMetrics {
  fps: number;
  avgFrameMs: number;
  frameCount: number;
  lastTickMs: number;
  lastDrivingUpdateMs: number;
  lastRenderMs: number;
  drawCalls: number;
  steadyDrawCalls: number;
  shadowPassDrawCalls: number;
  lastFrameRanShadowPass: boolean;
  triangles: number;
  geometries: number;
  textures: number;
  activeChunks: number;
  instancedBuildings: number;
  instancedProps: number;
}

export interface KeLife1RuntimeDiagnostics {
  active: boolean;
  activity: WorldActivityProfile | null;
  trafficProfile: TrafficProfile | null;
  patrolCount: number;
  patrolSources: ReadonlyArray<{ id: string; name: string; kind: string }>;
  rankNpcCount: number;
  rankNpcRoleCounts: Readonly<Record<RankNpcRole, number>>;
  infrastructureSummary: Readonly<Record<string, number>>;
  drivingDiagnostics: Record<string, unknown> | null;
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
      selectStructure: (id: string, focusCamera?: boolean) => void;
      clearSelection: () => void;
      getSelection: () => SelectionState3D;
      saveNow: () => Promise<void>;
      setCameraView: (x: number, y: number, z: number, zoom: number, azimuthDeg?: number) => void;
      focusKombiCloseUp: (vehicleId: string, zoom?: number, azimuthDeg?: number) => void;
      setTimeMinutes: (minuteOfDay: number) => void;
      // KE-D1 Garage, Construction & Rank Progression hooks
      openGarage: (vehicleId?: string, mode?: 'inspect' | 'dealership') => void;
      closeGarage: () => void;
      setGarageSlot: (slot: GarageSlotTab) => void;
      setInspectorAngle: (preset: InspectorCameraPreset, immediate?: boolean) => void;
      showStudioComparison: (layout?: 'abreast' | 'tandem') => void;
      enterBuildMode: (definitionId: string) => void;
      setBuildPreview: (gx: number, gy: number, rotationDeg?: RotationDeg) => void;
      confirmBuildAt: (gx: number, gy: number, rotationDeg?: RotationDeg) => boolean;
      cancelBuildMode: () => void;
      upgradeRank: () => boolean;
      // KE-D2 Road Network & Route Management hooks
      selectRoute: (routeId: string, focusCamera?: boolean) => void;
      acquireRoute: (routeId: string) => boolean;
      assignVehicleToRoute: (vehicleId: string, routeId: string, dispatch?: boolean) => boolean;
      dispatchVehicle: (vehicleId: string) => boolean;
      setRouteFare: (routeId: string, fare: number) => boolean;
      adjustRouteFare: (routeId: string, direction: 'up' | 'down') => boolean;
      setRouteOverlayEnabled: (enabled: boolean) => void;
      setPerfOverlayVisible: (visible: boolean) => void;
      getRenderDiagnostics: () => ReturnType<HarareThreeScene['getRenderDiagnostics']>;
      // KE-D10 / KE-D11 Metropolitan & Story hooks
      unlockDistrict: (districtId: MetropolitanDistrictId) => boolean;
      makeStoryDecision: (decisionId: string, choiceId: string) => boolean;
      dismissStoryOnboarding: () => void;
      performAssociationAction: (actionId: AssociationActionId) => boolean;
      openAccountModal: (tab?: 'account' | 'feedback' | 'register' | 'login') => void;
      cloudSync: CloudSyncClient;
      // ADR-013 / KE-VD2 Open-World Real Harare OSM Driving hooks
      enterDrivingMode: (vehicleId?: string) => boolean;
      exitDrivingMode: () => void;
      isDrivingMode: () => boolean;
      getDrivingSession: () => HarareDrivingSession | null;
      setGeoInspectorEnabled?: (enabled: boolean) => boolean;
      getGeoInspectorSnapshot?: () => unknown;
      setTrafficPaused?: (paused: boolean) => boolean;
      stepTrafficOnce?: (dtSeconds?: number) => unknown;
      reseedTraffic?: (seed: number) => unknown;
      getTrafficDiagnostics?: () => unknown;
      getDrivingPoi: (id: string) => {
        id: string;
        name: string;
        x: number;
        z: number;
        kind: string;
      } | null;
      setDrivingCamera: (mode: DrivingCameraMode) => void;
      triggerDrivingInteract: () => { ok: boolean; message: string };
      setDrivingTestInput: (input: Partial<DrivingControlInput> | null) => void;
      ensureDrivingOsmReady: () => Promise<{ osmHydrated: boolean; loadedSegments: number; loadedSectors: number }>;
      jumpToDrivingDistrict: (districtId: MetropolitanDistrictId) => Promise<void>;
      jumpToDrivingCoords?: (x: number, z: number, headingRad?: number) => Promise<void>;
      setDrivingCameraOverride?: (
        pos: { x: number; y: number; z: number },
        lookAt: { x: number; y: number; z: number },
        fov?: number
      ) => void;
      clearDrivingCameraOverride?: () => void;
      // KE-MP1 Live Multiplayer QA & inspection hooks
      setMultiplayerWsUrl?: (url: string) => void;
      getMultiplayerSnapshot?: () => ReturnType<HarareMultiplayerClient['getSnapshot']>;
      getMultiplayerPeers?: () => ReturnType<HarareMultiplayerClient['getInterpolatedPeers']>;
      getRenderedRemotePlayerCount?: () => number;
      sendMultiplayerAction?: (action: MpVehicleActionKind, targetId?: string) => void;
      sendMultiplayerChat?: (text: string) => void;
      inviteMultiplayerConvoy?: (targetId: string) => void;
      acceptMultiplayerConvoy?: (convoyId: string) => void;
      disconnectMultiplayer?: () => void;
      reconnectMultiplayer?: () => void;
      selectDrivingMission: (missionId: string) => boolean;
      // KE-LIFE1 Stage 4 living-world runtime diagnostics (read-only presentation/sim view)
      getKeLife1Diagnostics: () => KeLife1RuntimeDiagnostics;
      // KE-BETA1 Fresh-Device & Campaign Launch hooks
      isCampaignLaunchOpen: () => boolean;
      openNewCampaignModal: () => Promise<void>;
      startFreshCampaign: (config: Partial<NewCampaignConfig>) => Promise<void>;
      dismissCampaignLaunchForBenchmark: () => void;
      // KE-BETA4 Graphics Quality & Opt-In Beta Diagnostics hooks
      getGraphicsQuality: () => GraphicsQualityPreset;
      setGraphicsQuality: (preset: GraphicsQualityPreset) => void;
      getTelemetryConsent: () => boolean;
      setTelemetryConsent: (granted: boolean) => void;
      getDiagnosticBundle: () => ReturnType<BetaTelemetryManager['buildDiagnosticBundle']>;
      // KE-SOUND1 audio hooks (presentation-only; never mutate simulation state)
      getAudioMix: () => ReturnType<AudioDirector['getMixSettings']>;
      setAudioMix: (patch: Parameters<AudioDirector['updateMixSettings']>[0]) => ReturnType<AudioDirector['updateMixSettings']>;
      getAudioDiagnostics: () => ReturnType<AudioDirector['getDiagnostics']>;
      /** Presentation-only test hook: emit one cue through the real anti-repeat path. */
      emitAudioCue: (event: Parameters<AudioDirector['emit']>[0]) => void;
    };
  }
}

class KombiEmpireApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: SimulationEngine;
  private readonly threeScene: HarareThreeScene;
  private readonly hud: GameHud;
  private readonly garageModal: GarageModal;
  private readonly accountModal: AccountModal;
  private readonly campaignLaunchModal: CampaignLaunchModal;
  private readonly cloudSync: CloudSyncClient;
  private activeSaveSlotId: SaveSlotId = getActiveSaveSlotId();
  private readonly audio: AudioDirector;
  private readonly worldFeedback: WorldFeedbackOverlay;
  private readonly telemetry = new BetaTelemetryManager();
  private graphicsQuality: GraphicsQualityPreset = loadGraphicsQualityPreset();

  // ADR-013 Open-World Driving subsystems (lazy 3D scene sharing WebGLRenderer & assets)
  private readonly drivingInput: DrivingInputController;
  private readonly drivingHud: DrivingHud;
  private drivingScene: HarareDrivingScene | null = null;
  private drivingSession: HarareDrivingSession | null = null;
  private geoInspectorEl: HTMLDivElement | null = null;
  private geoInspectTimer = 0;
  private drivingTestInputOverride: Partial<DrivingControlInput> | null = null;
  private lastHornInput = false;
  private readonly multiplayerClient = new HarareMultiplayerClient();
  private readonly multiplayerHud: MultiplayerHud;
  private mpFlashUntilMs = 0;

  // KE-LIFE1 Stage 4 runtime-only living-world systems. Never serialised into Save V12.
  private keLife1Patrols = new PolicePatrolSimulation();
  private keLife1RankNpcs = new RankNpcSimulation({ maxAgents: 48 });
  private currentWorldActivity: WorldActivityProfile | null = null;
  private infrastructureLoadPromise: Promise<void> | null = null;

  // KE-D13 Live Operational Feedback Diff Trackers (purely visual, never mutate simulation)
  private lastVehicleRevById = new Map<string, number>();
  private lastVehicleTierById = new Map<string, string>();
  private lastStoryChapterSeen = 1;
  private lastTierIdSeen = 'the_operator';

  private selection: SelectionState3D = { kind: null, id: null };
  private followingVehicleId: string | null = null;

  // KE-D1 Interactive 3D Construction Mode State
  private buildModeDefId: string | null = null;
  private buildRotation: RotationDeg = 0;
  private buildHoverTile: { x: number; y: number } = { x: 10, y: 10 };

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
    this.audio = new AudioDirector(new HarareAudioEngine());
    this.audio.attachGestureUnlock([window, document]);
    this.threeScene = new HarareThreeScene(canvas);
    this.worldFeedback = new WorldFeedbackOverlay(hudRoot);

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
      onSelectRoute: (routeId, focusCamera = false) => {
        this.selectRoute(routeId, focusCamera);
      },
      onAcquireRoute: (routeId) => {
        const res = this.engine.acquireRoute(routeId);
        if (res.ok) {
          this.audio.playMilestone();
          this.telemetry.recordEvent('first_route_unlocked', { routeId }, 'first_route_unlocked');
          this.hud.showCelebration({
            kicker: 'NEW HARARE CORRIDOR LICENSED',
            title: res.data?.route.name ?? routeId,
            detail: `Operating rights secured for ${res.data?.route.originName ?? 'CBD'} ↔ ${res.data?.route.destinationName ?? 'Suburb'}.`,
            rewardText: 'Assign a kombi to begin dispatching!',
            tone: 'green',
          });
        }
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to acquire route'));
        this.forceHudUpdate();
      },
      onAssignVehicleToRoute: (vehicleId, routeId) => {
        const res = this.engine.assignVehicleToRoute(vehicleId, routeId, false);
        if (res.ok) this.audio.playClick();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to assign vehicle'));
        this.forceHudUpdate();
      },
      onDispatchVehicle: (vehicleId) => {
        const res = this.engine.dispatchVehicle(vehicleId);
        if (res.ok) {
          this.audio.playDispatchHorn();
          const pos = this.threeScene.getKombiWorldPosition(vehicleId);
          if (pos) {
            pos.y += 2.6;
            this.worldFeedback.spawnAtWorldPos({
              worldPos: pos,
              text: 'DISPATCHED!',
              tone: 'dispatch',
            });
          }
        }
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to dispatch vehicle'));
        this.forceHudUpdate();
      },
      onAdjustRouteFare: (routeId, direction) => {
        const res = this.engine.adjustRouteFareByStep(routeId, direction);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to adjust fare'));
        this.forceHudUpdate();
      },
      onToggleRouteOverlay: () => {
        const next = !this.threeScene.isRouteOverlayEnabled();
        this.threeScene.setRouteOverlayEnabled(next);
        this.hud.setRouteOverlayEnabled(next);
        this.hud.showToast(next ? '3D Route Corridor Overlay enabled' : '3D Route Corridor Overlay hidden');
        this.forceHudUpdate();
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
      onOpenGarage: (vehicleId) => {
        this.cancelBuildMode();
        const targetId =
          vehicleId ??
          (this.selection.kind === 'vehicle' && this.selection.id
            ? this.selection.id
            : undefined);
        this.garageModal.open(targetId, 'inspect');
      },
      onStartBuildStructure: (definitionId) => {
        this.enterBuildMode(definitionId);
      },
      onRotateBuildPreview: () => {
        this.rotateBuildMode();
      },
      onCancelBuildMode: () => {
        this.cancelBuildMode();
      },
      onUpgradeRank: () => {
        const res = this.engine.upgradeCentralRank();
        if (res.ok) {
          this.audio.playMilestone();
          const rk = this.engine.getRank();
          this.worldFeedback.spawnAtWorldPos({
            worldPos: gridToWorld3D(rk.centerTile.x, rk.centerTile.y, 4.2),
            text: `RANK LEVEL ${rk.level}!`,
            tone: 'upgrade',
            durationSeconds: 2.2,
          });
          this.hud.showCelebration({
            kicker: 'CENTRAL RANK UPGRADED',
            title: `Harare Terminal Level ${rk.level}`,
            detail: rk.marshalStatus,
            rewardText: `Boarding ${rk.boardingSpeedMultiplier.toFixed(2)}× · Bay Cap ${rk.maxQueuePerBay * 3} pax`,
            tone: 'amber',
          });
        }
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onUpgradeStructure: (structureId) => {
        const res = this.engine.upgradePlacedStructure(structureId);
        if (res.ok) this.audio.playConstruction();
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onDemolishStructure: (structureId) => {
        const res = this.engine.demolishStructure(structureId);
        this.hud.showToast(res.ok ? res.message : res.error);
        if (res.ok && this.selection.kind === 'structure' && this.selection.id === structureId) {
          this.selection = { kind: null, id: null };
        }
        this.forceHudUpdate();
      },
      onHireCandidate: (candidateId) => {
        const res = this.engine.hireStaffCandidate(candidateId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to hire candidate'));
        this.forceHudUpdate();
      },
      onRejectCandidate: (candidateId) => {
        const res = this.engine.rejectStaffCandidate(candidateId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to pass candidate'));
        this.forceHudUpdate();
      },
      onRefreshCandidates: () => {
        const res = this.engine.refreshStaffCandidates();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to refresh pool'));
        this.forceHudUpdate();
      },
      onDismissEmployee: (employeeId) => {
        const res = this.engine.dismissStaffMember(employeeId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to dismiss staff'));
        this.forceHudUpdate();
      },
      onAssignEmployee: (employeeId, vehicleId) => {
        const res = this.engine.assignStaffToVehicle(employeeId, vehicleId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to assign staff'));
        this.forceHudUpdate();
      },
      onSetEmployeeShift: (employeeId, shift) => {
        const res = this.engine.setStaffShift(employeeId, shift);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to update shift'));
        this.forceHudUpdate();
      },
      onRestEmployee: (employeeId) => {
        const res = this.engine.restStaffMember(employeeId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to rest staff'));
        this.forceHudUpdate();
      },
      onResolveIncident: (incidentId, optionId) => {
        const res = this.engine.resolveStaffIncident(incidentId, optionId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to resolve incident'));
        this.forceHudUpdate();
      },
      onTakeLoan: (offerId) => {
        const res = this.engine.takeLoan(offerId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to disburse loan'));
        this.forceHudUpdate();
      },
      onPayOffLoan: (loanId) => {
        const res = this.engine.payOffLoan(loanId);
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to settle loan'));
        this.forceHudUpdate();
      },
      onSaveToSlot: async (slotId: SaveSlotId) => {
        await this.saveGameToSlot(slotId, true);
      },
      onLoadFromSlot: async (slotId: SaveSlotId) => {
        await this.loadGameFromSlot(slotId);
      },
      onDeleteSlot: async (slotId: SaveSlotId) => {
        await deleteSaveSlot(slotId);
        this.hud.showToast(`Cleared ${slotId}`);
        await this.refreshSaveSlots();
      },
      onRefreshSaveSlots: () => this.refreshSaveSlots(),
      onRespondToEvent: (optionId) => {
        const res = this.engine.respondToEvent(optionId);
        if (res.ok) this.audio.playAlert();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to respond to event'));
        this.forceHudUpdate();
      },
      onToggleAudioMute: () => {
        const muted = this.audio.toggleMuted();
        this.hud.showToast(muted ? 'Audio muted' : 'Harare soundscape enabled');
        return muted;
      },
      onUnlockDistrict: (districtId) => {
        const res = this.engine.unlockDistrict(districtId);
        if (res.ok) {
          this.audio.playMilestone();
          this.hud.showCelebration({
            kicker: 'GREATER HARARE EXPANSION',
            title: res.message.replace('Unlocked Greater Harare District: ', ''),
            detail: 'New metropolitan commuter corridors are now open for licensing!',
            rewardText: '+1.5 Reputation',
            tone: 'green',
          });
        }
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to unlock district'));
        this.forceHudUpdate();
      },
      onMakeStoryDecision: (decisionId, choiceId) => {
        const res = this.engine.makeStoryDecision(decisionId, choiceId);
        if (res.ok) {
          this.audio.playMilestone();
          this.telemetry.recordEvent('story_choice_selected', {
            decisionId,
            choiceId,
            chapter: this.engine.getStoryState().currentChapterNumber,
          });
        }
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to record decision'));
        this.forceHudUpdate();
      },
      onDismissOnboarding: () => {
        this.engine.dismissStoryOnboarding();
        this.forceHudUpdate();
      },
      onStartCampaignMission: (missionId) => {
        const res = this.engine.startCampaignMission(missionId);
        this.hud.showToast(res.ok ? (res.message ?? 'Mission started.') : (res.error ?? 'Mission locked.'));
        this.forceHudUpdate();
      },
      onRetryCampaignMission: () => {
        const res = this.engine.retryCampaignMission();
        this.hud.showToast(res.ok ? (res.message ?? 'Retrying mission.') : (res.error ?? 'Could not retry.'));
        this.forceHudUpdate();
      },
      onAbandonCampaignMission: () => {
        if (this.engine.abandonCampaignMission()) {
          this.hud.showToast('Mission paused. Operate freely and resume from Missions anytime.');
          this.forceHudUpdate();
        }
      },
      onEnterDrivingFromMission: () => {
        this.enterDrivingMode();
      },
      onMarkOnboardingStep: (stepId) => {
        this.engine.markOnboardingStep(stepId);
        this.forceHudUpdate();
      },
      onSetOnboardingSkipped: (skipped) => {
        this.engine.setOnboardingSkipped(skipped);
        this.forceHudUpdate();
      },
      onSetOnboardingMinimized: (minimized) => {
        this.engine.setOnboardingMinimized(minimized);
        this.forceHudUpdate();
      },
      onRestartGuide: () => {
        this.engine.restartOnboardingGuide();
        this.forceHudUpdate();
      },
      onRepairVehicle: (vehicleId) => {
        const res = this.engine.repairVehicle(vehicleId);
        if (res.ok) {
          this.audio.playConstruction();
          const pos = this.threeScene.getKombiWorldPosition(vehicleId);
          if (pos) {
            pos.y += 2.5;
            this.worldFeedback.spawnAtWorldPos({
              worldPos: pos,
              text: 'REPAIRED 100%',
              tone: 'upgrade',
            });
          }
        }
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onRefuelVehicle: (vehicleId) => {
        const res = this.engine.refuelVehicle(vehicleId);
        if (res.ok) {
          this.audio.playClick();
          const pos = this.threeScene.getKombiWorldPosition(vehicleId);
          if (pos) {
            pos.y += 2.5;
            this.worldFeedback.spawnAtWorldPos({
              worldPos: pos,
              text: 'TANK FULL',
              tone: 'dispatch',
            });
          }
        }
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onAssociationAction: (actionId) => {
        const res = this.engine.performAssociationAction(actionId);
        if (res.ok) {
          this.audio.playMilestone();
          this.hud.showCelebration({
            kicker: 'HARARE OPERATORS ASSOCIATION',
            title: actionId.replace(/_/g, ' ').toUpperCase(),
            detail: res.message,
            rewardText: `+${res.standingDelta} HCOA Standing · +${res.reputationDelta} Rep`,
            tone: 'green',
          });
        }
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Action unavailable'));
        this.forceHudUpdate();
      },
      onRenewVehicleCompliance: (vehicleId, item) => {
        const res = this.engine.renewVehicleCompliance(vehicleId, item);
        if (res.ok) this.audio.playConstruction();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Renewal unavailable'));
        this.forceHudUpdate();
      },
      onRenewDriverCompliance: (employeeId, item) => {
        const res = this.engine.renewDriverCompliance(employeeId, item);
        if (res.ok) this.audio.playClick();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Renewal unavailable'));
        this.forceHudUpdate();
      },
      onReleaseImpoundedVehicle: (vehicleId) => {
        const res = this.engine.releaseImpoundedVehicle(vehicleId);
        if (res.ok) this.audio.playMilestone();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to release'));
        this.forceHudUpdate();
      },
      onReleaseDetainedDriver: (employeeId) => {
        const res = this.engine.releaseDetainedDriver(employeeId);
        if (res.ok) this.audio.playMilestone();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to release driver'));
        this.forceHudUpdate();
      },
      onResolveRoadsideEncounter: (choiceId) => {
        const res = this.engine.resolveRoadsideEncounter(choiceId);
        if (res.ok) this.audio.playClick();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to resolve encounter'));
        this.forceHudUpdate();
      },
      onCompetitiveAction: (routeId, actionId) => {
        const res = this.engine.performCompetitiveAction(routeId, actionId);
        if (res.ok) this.audio.playMilestone();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Action unavailable'));
        this.forceHudUpdate();
      },
      onRestockChangeFloat: () => {
        const res = this.engine.restockCurrencyChangeFloat();
        if (res.ok) this.audio.playCoin();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Unable to restock float'));
        this.forceHudUpdate();
      },
      onSetFuelSource: (source) => {
        const res = this.engine.setFuelSource(source);
        if (res.ok) this.audio.playClick();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Fuel source unavailable'));
        this.forceHudUpdate();
      },
      onResolveZimbabweIncident: (choiceId) => {
        const res = this.engine.resolveZimbabweIncident(choiceId);
        if (res.ok) this.audio.playMilestone();
        this.hud.showToast(res.ok ? res.message : (res.error ?? 'Decision unavailable'));
        this.forceHudUpdate();
      },
      onOpenAccount: (tab) => {
        this.accountModal.open(tab ?? 'account');
      },
      onEnterDrivingMode: (vehicleId) => {
        this.enterDrivingMode(vehicleId);
      },
      onReturnWelcome: async () => {
        await this.saveGame(false);
        const homeUrl = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
        window.location.href = homeUrl;
      },
      onSaveGame: () => this.saveGame(true),
      onOpenNewCampaign: () => {
        void this.openNewCampaignModal(false);
      },
      onRestoreBackupSlot: async (slotId: SaveSlotId) => {
        const restored = await restoreBackupForSlot(slotId);
        if (restored) {
          this.engine.restoreFromState(restored);
          this.hud.showToast(`Restored backup for ${slotId} (Day ${restored.clock.day}).`);
          await this.refreshSaveSlots();
          this.forceHudUpdate();
        } else {
          this.hud.showToast(`No backup available for ${slotId}.`);
        }
      },
      getAudioMix: () => this.audio.getMixSettings(),
      onUpdateAudioMix: (patch) => {
        this.audio.updateMixSettings(patch);
      },
      getGraphicsQuality: () => this.graphicsQuality,
      onSetGraphicsQuality: (preset) => {
        this.applyGraphicsQuality(preset);
        this.hud.showToast(`Graphics Quality set to ${preset.toUpperCase()}.`);
      },
      getTelemetryConsent: () => this.telemetry.isConsentGranted(),
      getTelemetryEventCount: () => this.telemetry.getEventCount(),
      onSetTelemetryConsent: (granted) => {
        this.telemetry.setConsent(granted);
        this.hud.showToast(
          granted
            ? 'Thanks — trip insights stay on this device.'
            : 'Trip insights switched off; local notes cleared.'
        );
      },
      onExportDiagnostics: () => {
        this.downloadDiagnosticJson();
      },
      onClearTelemetry: () => {
        this.telemetry.clearAllData();
        this.hud.showToast('Cleared local diagnostic events.');
      },
    });

    const apiBase = (import.meta.env?.BASE_URL ?? '/').replace(/\/+$/, '');
    this.cloudSync = new CloudSyncClient(apiBase);
    this.cloudSync.subscribe((cs) => {
      const visualState =
        cs.syncState === 'conflict'
          ? 'conflict'
          : cs.syncState === 'syncing'
            ? 'syncing'
            : cs.syncState === 'offline' || cs.syncState === 'pending_sync'
              ? 'offline'
              : cs.authenticated
                ? 'synced'
                : 'guest';
      const label =
        cs.syncState === 'conflict'
          ? 'Conflict!'
          : cs.authenticated
            ? cs.user?.displayName.split(' ')[0].slice(0, 11) || 'Cloud'
            : 'Account';
      this.hud.setAccountStatusVisual({
        label,
        state: visualState,
        tooltip: cs.statusLabel,
      });
    });

    this.accountModal = new AccountModal(hudRoot, this.cloudSync, {
      getLocalSnapshot: () => createSaveSnapshot(this.engine, 'autosave'),
      hasMeaningfulLocalProgress: () => {
        const s = this.engine.getSnapshot();
        return s.clock.day > 1 || s.fleet.length > 3 || s.company.finances.lifetimeRevenue > 0;
      },
      onApplyCloudSnapshot: async (snapshot) => {
        this.engine.restoreFromState(snapshot);
        await saveGameToLocalStore(snapshot);
        await this.refreshSaveSlots();
        this.selection = { kind: null, id: null };
        this.followingVehicleId = null;
        this.hud.setFollowingVehicle(null);
        this.forceHudUpdate();
      },
      onSyncNow: async (forceTakeover = false) => {
        const snap = createSaveSnapshot(this.engine, 'autosave');
        await saveGameToLocalStore(snap);
        const res = await this.cloudSync.uploadCloudSave(snap, { forceTakeover });
        if (res.ok) {
          this.hud.showToast(`Cloud save synced (Rev ${res.save.revision})`);
        } else if (res.conflict) {
          this.hud.showToast('Cloud save conflict detected — choose how to resolve.');
        }
      },
      onShowToast: (msg) => this.hud.showToast(msg),
      getFeedbackContext: () => {
        const s = this.engine.getSnapshot();
        return {
          day: s.clock.day,
          fleetCount: s.fleet.length,
          cash: Math.round(s.company.finances.cash),
          reputation: Math.round(s.company.reputation),
          ownedRoutes: s.routeStates.filter((r) => r.owned).length,
          graphicsPreset: this.graphicsQuality,
          storyChapter: s.storyState.currentChapterNumber,
        };
      },
      getDiagnosticSnapshot: () => this.buildDiagnosticBundle() as unknown as Record<string, unknown>,
    });

    this.garageModal = new GarageModal(hudRoot, {
      getSnapshot: () => this.engine.getSnapshot(),
      getAssets: () => this.threeScene.getAssets(),
      onBuyVehicle: (archetypeId, routeId, customName) => {
        const res = this.engine.buyVehicle(archetypeId, routeId, customName);
        if (res.ok && res.data) {
          this.audio.playMilestone();
          this.telemetry.recordEvent(
            'first_vehicle_purchased',
            { archetypeId, fleetCount: this.engine.getFleet().length },
            'first_vehicle_purchased'
          );
          this.hud.showCelebration({
            kicker: 'NEW KOMBI ADDED TO FLEET',
            title: res.data.name,
            detail: `Plate ${res.data.registrationPlate} · ${res.data.capacity} seats assigned to corridor.`,
            rewardText: `Fleet Size: ${this.engine.getFleet().length} Kombis`,
            tone: 'amber',
          });
        }
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onRenameVehicle: (vehicleId, newName) => {
        const res = this.engine.renameVehicle(vehicleId, newName);
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onSellVehicle: (vehicleId) => {
        const res = this.engine.sellVehicle(vehicleId);
        this.hud.showToast(res.ok ? res.message : res.error);
        if (res.ok && this.selection.id === vehicleId) {
          this.selection = { kind: null, id: null };
        }
        this.forceHudUpdate();
      },
      onInstallComponent: (vehicleId, componentId) => {
        const res = this.engine.buyAndInstallVehicleComponent(vehicleId, componentId);
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onApplyPaint: (vehicleId, preset) => {
        const res = this.engine.customizeVehiclePaint(
          vehicleId,
          preset.primaryColor,
          preset.stripeColor,
          preset.accentColor,
          preset.id
        );
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onRepairVehicle: (vehicleId) => {
        const res = this.engine.repairVehicle(vehicleId);
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onRefuelVehicle: (vehicleId) => {
        const res = this.engine.refuelVehicle(vehicleId);
        this.hud.showToast(res.ok ? res.message : res.error);
        this.forceHudUpdate();
      },
      onClose: () => {
        this.forceHudUpdate();
      },
    });

    this.drivingInput = new DrivingInputController({
      onCycleCamera: () => {
        if (!this.drivingScene) return;
        this.drivingScene.cycleCameraMode();
        this.audio.playClick();
      },
      onInteract: () => {
        this.triggerDrivingInteraction();
      },
      onToggleEngine: () => {
        this.drivingSession?.toggleEngine();
        if (this.drivingSession?.physics.engineRunning) this.audio.playEngineStart();
        else this.audio.playEngineStop();
      },
      onToggleHeadlights: () => {
        this.drivingSession?.toggleHeadlights();
        this.audio.playClick();
      },
      onIndicator: (side) => {
        this.drivingSession?.toggleIndicator(side);
        this.audio.playClick();
      },
      onRecover: () => {
        this.drivingSession?.recoverToRoad();
        this.audio.playAlert();
      },
      onHornStart: () => {
        // Horn is emitted from the polled input edge in the frame loop so
        // keyboard, touch and automated test overrides share one source.
      },
      onExitDriving: () => {
        this.exitDrivingMode();
      },
    });
    const appRoot = document.getElementById('app') ?? document.body;
    this.campaignLaunchModal = new CampaignLaunchModal(appRoot, {
      onStartFreshCampaign: async (config) => {
        await this.startFreshCampaign(config);
      },
      onLoadExistingSlot: async (slotId) => {
        await this.loadGameFromSlot(slotId);
        this.activeSaveSlotId = slotId;
        setActiveSaveSlotId(slotId);
        this.engine.setPaused(false);
      },
      onOpenCloudSignIn: () => {
        this.accountModal.open('login');
      },
      onClose: () => {
        this.engine.setPaused(false);
      },
    });
    this.drivingHud = new DrivingHud(appRoot, this.drivingInput, {
      onExitDriving: () => this.exitDrivingMode(),
      onCycleCamera: () => {
        this.drivingScene?.cycleCameraMode();
        this.audio.playClick();
      },
      onInteract: () => this.triggerDrivingInteraction(),
      onRecover: () => {
        this.drivingSession?.recoverToRoad();
        this.audio.playAlert();
      },
      onToggleLights: () => {
        this.drivingSession?.toggleHeadlights();
        this.audio.playClick();
      },
      onToggleEngine: () => {
        this.drivingSession?.toggleEngine();
        if (this.drivingSession?.physics.engineRunning) this.audio.playEngineStart();
        else this.audio.playEngineStop();
      },
      onSelectMission: (missionId) => {
        if (this.drivingSession?.selectMission(missionId)) {
          this.audio.playClick();
        }
      },
      onRetryContract: () => {
        if (this.drivingSession?.retryActiveContract()) {
          this.audio.playClick();
        }
      },
      onRetryCampaignMission: () => {
        const res = this.engine.retryCampaignMission();
        if (res.ok) this.audio.playClick();
        if (res.message || res.error) this.hud.showToast(res.message ?? res.error!);
      },
      onAbandonCampaignMission: () => {
        if (this.engine.abandonCampaignMission()) {
          this.audio.playClick();
          this.hud.showToast('Mission paused — Free Play active.');
        }
      },
      onJumpDistrict: (districtId) => {
        if (!this.drivingSession) return;
        this.drivingSession.jumpToDistrict(districtId);
        void streamHarareOsmSectorsAround(
          this.drivingSession.physics.x,
          this.drivingSession.physics.z,
          2400
        );
        this.audio.playDispatchHorn();
      },
      onRestartGuide: () => {
        this.engine.restartOnboardingGuide();
        this.forceHudUpdate();
      },
      onMarkOnboardingStep: (stepId) => {
        this.engine.markOnboardingStep(stepId);
        this.forceHudUpdate();
      },
      onSetOnboardingSkipped: (skipped) => {
        this.engine.setOnboardingSkipped(skipped);
        this.forceHudUpdate();
      },
      onSetOnboardingMinimized: (minimized) => {
        this.engine.setOnboardingMinimized(minimized);
        this.forceHudUpdate();
      },
      onSetDrivingAssist: () => {
        this.forceHudUpdate();
      },
      onSetMinimapMode: () => {
        // Orientation is a UI-local preference persisted by DrivingHud; no simulation state to mutate.
      },
    });
    this.multiplayerHud = new MultiplayerHud(appRoot, this.multiplayerClient, () => ({
      x: this.drivingSession?.physics.x ?? 0,
      z: this.drivingSession?.physics.z ?? 0,
    }));

    this.bindEvents();
    this.exposeTestHooks();
    this.hud.setAudioMutedVisual(this.audio.isMuted());
    this.forceHudUpdate();
    void this.bootAsync();
  }

  private async bootAsync(): Promise<void> {
    // Runtime-only OSM-derived road metadata; fetch is non-blocking and never touches Save V12.
    void this.loadHarareRoadInfrastructure();
    const anySaved = await hasAnyLocalSave();
    const restored = anySaved ? await this.tryRestoreAutosave() : false;
    await this.refreshSaveSlots();
    const loadingProgress = document.querySelector<HTMLElement>('[data-testid="loading-progress"]');
    const loadingFill = document.querySelector<HTMLElement>('.loading-progress-fill');
    const loadingLabel = document.querySelector<HTMLElement>('[data-testid="loading-progress-label"]');
    const loadingStatus = document.querySelector<HTMLElement>('[data-testid="loading-status"]');
    const updateLoadingProgress = (progress: number, label: string) => {
      const boundedProgress = Math.max(0, Math.min(100, Math.round(progress)));
      this.threeScene.setLoadingProgress(boundedProgress);
      loadingProgress?.setAttribute('aria-valuenow', String(boundedProgress));
      if (loadingFill) loadingFill.style.width = `${boundedProgress}%`;
      if (loadingLabel) loadingLabel.textContent = `${boundedProgress}%`;
      if (loadingStatus) loadingStatus.textContent = label;
    };
    await this.threeScene.initialize(
      this.engine.map,
      this.engine.getSnapshot(),
      updateLoadingProgress
    );
    updateLoadingProgress(100, 'Harare is ready. Your first shift awaits.');
    await this.threeScene.finishLoadingPreview();
    this.threeScene.stopLoadingPreview();
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    document.getElementById('loading-overlay')?.classList.add('done');

    // Genuine Fresh-Device Flow: Zero local saves -> pause cleanly and open the Harare First-Launch Experience!
    if (!restored && !anySaved) {
      this.engine.setPaused(true);
      const slots = await listSaveSlots();
      this.campaignLaunchModal.open(slots, true);
    }

    this.forceHudUpdate();
    this.lastFrameTime = performance.now();
    requestAnimationFrame(this.frameLoop);
    void this.initCloudAccountAsync();
    // Eagerly preload real 1:1 KE-GEO1 Harare OSM manifest + Rezende sectors during boot
    // so entering Driving Mode immediately renders real OSM streets instead of bootstrap fallback.
    void ensureHarareOsmManifestLoaded().then(() => streamHarareOsmSectorsAround(0, 0, 2600));
  }

  private loadHarareRoadInfrastructure(): Promise<void> {
    if (!this.infrastructureLoadPromise) {
      const baseUrl = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
      this.infrastructureLoadPromise = fetch(
        `${baseUrl}data/harare-roads/harare-infrastructure.json?v=${HARARE_OSM_DATASET_VERSION}`,
        { cache: 'no-cache' }
      )
        .then((response) => (response.ok ? response.json() : null))
        .then((data: unknown) => {
          if (!data) return;
          hydrateHarareRoadInfrastructure(data as HarareRoadInfrastructureJson);
          this.drivingScene?.setKeLife1Geography();
        })
        .catch(() => {
          // Optional additive metadata: a failed fetch leaves the deterministic fallback untouched.
        });
    }
    return this.infrastructureLoadPromise;
  }

  private async openNewCampaignModal(isFreshDevice = false): Promise<void> {
    this.engine.setPaused(true);
    const slots = await listSaveSlots();
    this.campaignLaunchModal.open(slots, isFreshDevice);
  }

  private syncLiveFeedbackTrackers(snapshot: ReturnType<SimulationEngine['getSnapshot']>): void {
    this.lastTierIdSeen = snapshot.progression.currentTierId;
    this.lastStoryChapterSeen = snapshot.storyState.currentChapterNumber;
    this.lastVehicleRevById.clear();
    this.lastVehicleTierById.clear();
    for (const v of snapshot.fleet) {
      this.lastVehicleRevById.set(v.id, v.revenueToday);
      this.lastVehicleTierById.set(v.id, v.metropolitan?.simTier ?? 'local_3d');
    }
    this.hud.resetVisualDiffTrackers(snapshot);
  }

  private async startFreshCampaign(config: NewCampaignConfig): Promise<void> {
    if (this.drivingSession) {
      this.exitDrivingMode();
    }
    this.cancelBuildMode();
    if (this.garageModal.getIsOpen()) this.garageModal.close();

    this.engine.resetToFreshCampaign({
      campaignMode: 'fresh_beta',
      companyName: config.companyName,
      operatorOriginId: config.originId,
      seed: Date.now() % 1_000_000,
    });
    this.engine.setPaused(false);
    this.activeSaveSlotId = config.slotId;
    setActiveSaveSlotId(config.slotId);
    this.selection = { kind: null, id: null };
    this.followingVehicleId = null;
    this.hud.setFollowingVehicle(null);
    this.syncLiveFeedbackTrackers(this.engine.getSnapshot());

    await this.saveGameToSlot(config.slotId, false);
    await this.saveGameToSlot('autosave', false);
    await this.refreshSaveSlots();
    this.telemetry.recordEvent('campaign_started', {
      originId: config.originId,
      slotId: config.slotId,
    });
    this.audio.playMilestone();
    this.hud.showToast(
      `Welcome to Harare, ${config.companyName}! "First Light" is loading at Bay 1.`
    );
    this.forceHudUpdate();
  }

  private async initCloudAccountAsync(): Promise<void> {
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get('verifyEmailToken');
    const resetToken = params.get('resetPasswordToken');
    if (verifyToken) {
      const res = await this.cloudSync.verifyEmail(verifyToken);
      this.hud.showToast(res.ok ? res.message : res.error);
    }
    const acct = await this.cloudSync.initialize();
    if (resetToken && !acct.authenticated) {
      this.accountModal.open('reset');
    }
    if (acct.authenticated && acct.cloudSaves.length > 0) {
      const cloudAuto = acct.cloudSaves.find((s) => s.slotId === 'autosave');
      if (cloudAuto) {
        const localSnap = createSaveSnapshot(this.engine, 'autosave');
        const localFresh = localSnap.clock.day === 1 && localSnap.company.finances.lifetimeRevenue === 0;
        if (localFresh || cloudAuto.gameDay > localSnap.clock.day) {
          const downloaded = await this.cloudSync.downloadCloudSave('autosave');
          if (downloaded.ok) {
            this.engine.restoreFromState(downloaded.snapshot);
            await saveGameToLocalStore(downloaded.snapshot);
            this.syncLiveFeedbackTrackers(this.engine.getSnapshot());
            if (this.campaignLaunchModal.isOpen()) {
              this.campaignLaunchModal.close();
              this.engine.setPaused(false);
            }
            this.forceHudUpdate();
          }
        }
      }
    }
  }

  private async refreshSaveSlots(): Promise<void> {
    const slots = await listSaveSlots();
    this.hud.setSaveSlots(slots);
    this.forceHudUpdate();
  }

  private async tryRestoreAutosave(): Promise<boolean> {
    try {
      const preferred = await loadGameFromLocalStore(this.activeSaveSlotId);
      const saved = preferred ?? (await loadGameFromLocalStore('autosave'));
      if (saved) {
        this.engine.restoreFromState(saved);
        this.syncLiveFeedbackTrackers(this.engine.getSnapshot());
        this.forceHudUpdate();
        return true;
      }
    } catch {
      // Fresh state remains active
    }
    return false;
  }

  private async saveGameToSlot(slotId: SaveSlotId, showFeedback: boolean): Promise<void> {
    try {
      const snapshot = createSaveSnapshot(this.engine, slotId);
      const backend = await saveGameToLocalStore(snapshot);
      this.telemetry.recordEvent('save_created', { slotId, day: snapshot.clock.day, backend });
      await this.refreshSaveSlots();

      const cloudState = this.cloudSync.getState();
      if (cloudState.authenticated && !cloudState.readOnlyMode) {
        const cloudRes = await this.cloudSync.uploadCloudSave(snapshot, { forceTakeover: false });
        if (cloudRes.ok) {
          if (showFeedback) {
            this.hud.showToast(
              `Saved ${slotId} · Day ${snapshot.clock.day} (Local + Cloud Rev ${cloudRes.save.revision})`
            );
          }
          return;
        }
        this.telemetry.recordEvent('sync_failed', {
          slotId,
          conflict: Boolean(cloudRes.conflict),
          offline: Boolean(cloudRes.offline),
        });
        if (cloudRes.conflict) {
          this.hud.showToast('Cloud conflict detected — open Account to resolve safely.');
          return;
        }
      }

      if (showFeedback) {
        this.hud.showToast(
          `Saved ${slotId} · Day ${snapshot.clock.day} (${backend === 'indexeddb' ? 'IndexedDB' : 'Local Storage'})`
        );
      }
    } catch (err) {
      if (showFeedback) {
        const msg = err instanceof Error ? err.message : 'Unable to save in this browser context';
        this.hud.showToast(msg);
      }
    }
  }

  private async loadGameFromSlot(slotId: SaveSlotId): Promise<void> {
    try {
      const saved = await loadGameFromLocalStore(slotId);
      if (!saved) {
        this.hud.showToast(`No save found in ${slotId}`);
        return;
      }
      this.engine.restoreFromState(saved);
      this.selection = { kind: null, id: null };
      this.followingVehicleId = null;
      this.hud.setFollowingVehicle(null);
      this.syncLiveFeedbackTrackers(this.engine.getSnapshot());
      this.hud.showToast(`Loaded ${slotId} · Day ${saved.clock.day} (US$${saved.company.finances.cash.toFixed(0)})`);
      this.forceHudUpdate();
    } catch {
      this.hud.showToast(`Failed to load ${slotId}`);
    }
  }

  private async saveGame(showFeedback: boolean): Promise<void> {
    if (this.activeSaveSlotId && this.activeSaveSlotId !== 'autosave') {
      await this.saveGameToSlot(this.activeSaveSlotId, false);
    }
    await this.saveGameToSlot('autosave', showFeedback);
  }

  private enterBuildMode(definitionId: string): void {
    this.buildModeDefId = definitionId;
    this.buildRotation = 0;
    this.selection = { kind: null, id: null };
    this.followingVehicleId = null;
    this.hud.setFollowingVehicle(null);
    this.syncBuildPreview();
    this.forceHudUpdate();
  }

  private rotateBuildMode(): void {
    if (!this.buildModeDefId) return;
    this.buildRotation = (((this.buildRotation + 90) % 360) as RotationDeg);
    this.syncBuildPreview();
  }

  private cancelBuildMode(): void {
    if (!this.buildModeDefId) return;
    this.buildModeDefId = null;
    this.threeScene.updateBuildPreview(null);
    this.hud.setBuildBanner({
      active: false,
      definitionId: null,
      rotationDeg: 0,
      valid: false,
    });
    this.forceHudUpdate();
  }

  private syncBuildPreview(): void {
    if (!this.buildModeDefId) {
      this.threeScene.updateBuildPreview(null);
      return;
    }
    const validation = this.engine.validatePlacement(
      this.buildModeDefId,
      this.buildHoverTile.x,
      this.buildHoverTile.y,
      this.buildRotation
    );
    this.threeScene.updateBuildPreview({
      active: true,
      definitionId: this.buildModeDefId,
      originX: this.buildHoverTile.x,
      originY: this.buildHoverTile.y,
      rotationDeg: this.buildRotation,
      valid: validation.valid,
    });
    this.hud.setBuildBanner({
      active: true,
      definitionId: this.buildModeDefId,
      rotationDeg: this.buildRotation,
      valid: validation.valid,
      reason: validation.reason,
    });
  }

  private confirmBuildAt(
    gx: number,
    gy: number,
    rotationDeg: RotationDeg = this.buildRotation
  ): boolean {
    if (!this.buildModeDefId) return false;
    const res = this.engine.constructStructure(
      this.buildModeDefId,
      gx,
      gy,
      rotationDeg
    );
    this.hud.showToast(res.ok ? res.message : res.error);
    if (res.ok && res.data) {
      this.cancelBuildMode();
      this.hud.closeDrawer();
      this.selection = { kind: 'structure', id: res.data.instanceId };
      this.forceHudUpdate();
      return true;
    }
    this.syncBuildPreview();
    return false;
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

  private selectStructure(structureId: string, focusCamera: boolean): void {
    const struct = this.engine
      .getSnapshot()
      .placedStructures.find((s) => s.instanceId === structureId);
    if (!struct) return;
    this.selection = { kind: 'structure', id: structureId };
    this.followingVehicleId = null;
    this.hud.setFollowingVehicle(null);
    if (focusCamera) {
      this.threeScene.cameraController.focusOnGrid(
        struct.gridX + 1,
        struct.gridY + 1,
        false,
        1.85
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
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.buildModeDefId) {
        this.cancelBuildMode();
      }
    });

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
        if (this.buildModeDefId) {
          const tile = this.threeScene.pickGroundTileAt(e.clientX, e.clientY);
          if (tile) {
            this.buildHoverTile = tile;
            this.syncBuildPreview();
          }
          this.canvas.classList.add('pointer-hover');
        } else {
          const hover = this.threeScene.pickAt(e.clientX, e.clientY);
          this.canvas.classList.toggle('pointer-hover', Boolean(hover.kind));
        }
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
          if (this.buildModeDefId) {
            const tile = this.threeScene.pickGroundTileAt(e.clientX, e.clientY);
            if (tile) {
              this.buildHoverTile = tile;
              this.confirmBuildAt(tile.x, tile.y, this.buildRotation);
            }
            return;
          }

          const hit = this.threeScene.pickAt(e.clientX, e.clientY);
          if (hit.kind === 'vehicle' && hit.id) {
            this.selectVehicle(hit.id, false);
          } else if (hit.kind === 'rank') {
            this.selectRank(false);
          } else if (hit.kind === 'structure' && hit.id) {
            this.selectStructure(hit.id, false);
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
      if (e.code === 'F8' && this.drivingSession && this.drivingScene) {
        e.preventDefault();
        const next = !this.drivingScene.isGeoInspectorEnabled();
        this.drivingScene.setGeoInspectorEnabled(next);
        this.syncGeoInspectorOverlay();
        return;
      }
      if (this.drivingSession && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        if (e.code === 'KeyM') {
          e.preventDefault();
          this.multiplayerHud.toggleDrawer();
          return;
        }
        if (e.code === 'KeyF') {
          this.mpFlashUntilMs = performance.now() + 900;
          this.multiplayerClient.sendVehicleAction('flash_lights');
          return;
        }
      }
      if (this.drivingSession) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      this.pressedKeys.add(e.code);

      if (e.code === 'Escape') {
        if (this.garageModal.getIsOpen()) {
          this.garageModal.close();
          return;
        }
        if (this.buildModeDefId) {
          this.cancelBuildMode();
          return;
        }
      }

      if (this.garageModal.getIsOpen()) return;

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
      } else if (e.code === 'KeyH') {
        this.hud.toggleHudFocusMode();
      } else if (e.code === 'KeyR') {
        if (this.buildModeDefId) {
          this.rotateBuildMode();
        } else {
          this.followingVehicleId = null;
          this.hud.setFollowingVehicle(null);
          this.threeScene.cameraController.resetView(window.innerWidth);
        }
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
      lastDrivingUpdateMs: 0,
      lastRenderMs: 0,
      drawCalls: 0,
      steadyDrawCalls: 0,
      shadowPassDrawCalls: 0,
      lastFrameRanShadowPass: false,
      triangles: 0,
      geometries: 0,
      textures: 0,
      activeChunks: 0,
      instancedBuildings: 0,
      instancedProps: 0,
    };

    window.__KOMBI_APP__ = {
      engine: this.engine,
      threeScene: this.threeScene,
      isReady: () => this.threeScene.getReadyState(),
      selectVehicle: (id: string, focusCamera = true) =>
        this.selectVehicle(id, focusCamera),
      selectRank: (focusCamera = true) => this.selectRank(focusCamera),
      selectStructure: (id: string, focusCamera = true) =>
        this.selectStructure(id, focusCamera),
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
        const veh = this.engine.getVehicleById(vehicleId);
        const pos = veh
          ? gridToWorld3D(veh.position.x, veh.position.y, 1.1)
          : this.threeScene.getKombiWorldPosition(vehicleId);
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
        this.threeScene.renderer.shadowMap.needsUpdate = true;
        this.forceHudUpdate();
      },
      openGarage: (vehicleId, mode = 'inspect') => {
        this.cancelBuildMode();
        this.garageModal.open(vehicleId, mode);
      },
      closeGarage: () => this.garageModal.close(),
      setGarageSlot: (slot) => this.garageModal.setSlot(slot),
      setInspectorAngle: (preset, immediate = true) =>
        this.garageModal.setCameraPreset(preset, immediate),
      showStudioComparison: (layout = 'abreast') =>
        this.garageModal.showComparisonLineup(layout),
      enterBuildMode: (definitionId) => {
        this.hud.openBuildDrawer();
        this.enterBuildMode(definitionId);
      },
      setBuildPreview: (gx, gy, rotationDeg = 0) => {
        this.buildHoverTile = { x: gx, y: gy };
        this.buildRotation = rotationDeg;
        this.syncBuildPreview();
      },
      confirmBuildAt: (gx, gy, rotationDeg = 0) =>
        this.confirmBuildAt(gx, gy, rotationDeg),
      cancelBuildMode: () => this.cancelBuildMode(),
      upgradeRank: () => {
        const res = this.engine.upgradeCentralRank();
        this.forceHudUpdate();
        return res.ok;
      },
      selectRoute: (routeId, focusCamera = false) => {
        this.selectRoute(routeId, focusCamera);
      },
      acquireRoute: (routeId) => {
        const res = this.engine.acquireRoute(routeId);
        this.forceHudUpdate();
        return res.ok;
      },
      assignVehicleToRoute: (vehicleId, routeId, dispatch = false) => {
        const res = this.engine.assignVehicleToRoute(vehicleId, routeId, dispatch);
        this.forceHudUpdate();
        return res.ok;
      },
      dispatchVehicle: (vehicleId) => {
        const res = this.engine.dispatchVehicle(vehicleId);
        this.forceHudUpdate();
        return res.ok;
      },
      setRouteFare: (routeId, fare) => {
        const res = this.engine.setRouteFare(routeId, fare);
        this.forceHudUpdate();
        return res.ok;
      },
      adjustRouteFare: (routeId, direction) => {
        const res = this.engine.adjustRouteFareByStep(routeId, direction);
        this.forceHudUpdate();
        return res.ok;
      },
      setRouteOverlayEnabled: (enabled) => {
        this.threeScene.setRouteOverlayEnabled(enabled);
        this.hud.setRouteOverlayEnabled(enabled);
        this.forceHudUpdate();
      },
      setPerfOverlayVisible: (visible) => {
        this.hud.setPerfOverlayVisible(visible);
        if (visible && window.__KOMBI_PERF__) {
          const snap = this.engine.getSnapshot();
          this.hud.updatePerfOverlay({
            steadyDrawCalls: window.__KOMBI_PERF__.steadyDrawCalls,
            drawCalls: window.__KOMBI_PERF__.drawCalls,
            triangles: window.__KOMBI_PERF__.triangles,
            geometries: window.__KOMBI_PERF__.geometries,
            fps: window.__KOMBI_PERF__.fps,
            rankLevel: snap.rank.level,
            operationalStructures: snap.placedStructures.filter((s) => s.state === 'operational').length,
            fleetCount: snap.fleet.length,
            routeOverlayActive: this.threeScene.isRouteOverlayEnabled(),
          });
        }
      },
      getRenderDiagnostics: () => this.threeScene.getRenderDiagnostics(),
      unlockDistrict: (districtId) => {
        const res = this.engine.unlockDistrict(districtId);
        this.forceHudUpdate();
        return res.ok;
      },
      makeStoryDecision: (decisionId, choiceId) => {
        const res = this.engine.makeStoryDecision(decisionId, choiceId);
        this.forceHudUpdate();
        return res.ok;
      },
      dismissStoryOnboarding: () => {
        this.engine.dismissStoryOnboarding();
        this.forceHudUpdate();
      },
      performAssociationAction: (actionId) => {
        const res = this.engine.performAssociationAction(actionId);
        this.forceHudUpdate();
        return res.ok;
      },
      openAccountModal: (tab) => {
        this.accountModal.open(tab ?? 'account');
      },
      cloudSync: this.cloudSync,
      enterDrivingMode: (vehicleId) => this.enterDrivingMode(vehicleId),
      exitDrivingMode: () => this.exitDrivingMode(),
      isDrivingMode: () => this.drivingSession !== null,
      getDrivingSession: () => this.drivingSession,
      setGeoInspectorEnabled: (enabled: boolean) => {
        if (!this.drivingScene) return false;
        this.drivingScene.setGeoInspectorEnabled(enabled);
        this.syncGeoInspectorOverlay();
        return this.drivingScene.isGeoInspectorEnabled();
      },
      getGeoInspectorSnapshot: () => {
        if (!this.drivingScene || !this.drivingSession) return null;
        return this.drivingScene.getGeoInspectorSnapshot(this.drivingSession);
      },
      setTrafficPaused: (paused: boolean) => {
        if (!this.drivingSession) return false;
        this.drivingSession.traffic.setPaused(paused);
        return this.drivingSession.traffic.isPaused();
      },
      stepTrafficOnce: (dtSeconds = 0.05) => {
        if (!this.drivingSession) return null;
        this.drivingSession.traffic.stepOnce(
          dtSeconds,
          this.drivingSession.physics.x,
          this.drivingSession.physics.z,
          this.engine.getCongestionFactor(),
          {
            playerHeadingRad: this.drivingSession.physics.headingRad,
            pedestrians: this.keLife1RankNpcs.active,
          }
        );
        return this.drivingSession.traffic.getDiagnostics();
      },
      reseedTraffic: (seed: number) => {
        if (!this.drivingSession) return null;
        this.drivingSession.traffic.reseed(
          seed,
          this.drivingSession.physics.x,
          this.drivingSession.physics.z
        );
        return this.drivingSession.traffic.getDiagnostics();
      },
      getTrafficDiagnostics: () => {
        if (!this.drivingSession) return null;
        return this.drivingSession.traffic.getDiagnostics();
      },
      getDrivingPoi: (id) => {
        const poi = HARARE_OPEN_WORLD.pois.find((candidate) => candidate.id === id);
        return poi
          ? { id: poi.id, name: poi.name, x: poi.x, z: poi.z, kind: poi.kind }
          : null;
      },
      setDrivingCamera: (mode) => {
        this.drivingScene?.setCameraMode(mode);
      },
      triggerDrivingInteract: () => this.triggerDrivingInteraction(),
      setDrivingTestInput: (input) => {
        this.drivingTestInputOverride = input;
      },
      ensureDrivingOsmReady: async () => {
        await ensureHarareOsmManifestLoaded();
        if (this.drivingSession) {
          await streamHarareOsmSectorsAround(
            this.drivingSession.physics.x,
            this.drivingSession.physics.z,
            2400
          );
          this.drivingSession.recoverToRoad();
          this.drivingSession.traffic.seedInitialTraffic(
            this.drivingSession.physics.x,
            this.drivingSession.physics.z
          );
        }
        return {
          osmHydrated: HARARE_OPEN_WORLD.osmHydrated,
          loadedSegments: HARARE_OPEN_WORLD.segments.length,
          loadedSectors: HARARE_OPEN_WORLD.loadedSectorKeys.size,
        };
      },
      jumpToDrivingDistrict: async (districtId) => {
        await ensureHarareOsmManifestLoaded();
        if (!this.drivingSession) return;
        this.drivingSession.jumpToDistrict(districtId);
        await streamHarareOsmSectorsAround(
          this.drivingSession.physics.x,
          this.drivingSession.physics.z,
          2400
        );
        // Re-snap cleanly onto arterial after new sector streams in (never onto a service alley!)
        this.drivingSession.jumpToDistrict(districtId);
      },
      jumpToDrivingCoords: async (x: number, z: number, headingRad?: number) => {
        await ensureHarareOsmManifestLoaded();
        if (!this.drivingSession) return;
        await streamHarareOsmSectorsAround(x, z, 2400);
        this.drivingSession.physics.x = x;
        this.drivingSession.physics.z = z;
        this.drivingSession.physics.speedMs = 0;
        this.drivingSession.physics.speedKmh = 0;
        if (typeof headingRad === 'number' && Number.isFinite(headingRad)) {
          this.drivingSession.physics.headingRad = headingRad;
        }
        this.drivingScene?.resetElevationTierTracking();
        this.drivingSession.traffic.seedInitialTraffic(x, z);
        if (this.drivingScene) {
          const py = this.drivingScene.getPlayerWorldY(x, z);
          this.multiplayerClient.sendKinematicState({
            x,
            y: py,
            z,
            h: this.drivingSession.physics.headingRad,
            spd: 0,
            pitch: 0,
            steer: 0,
            brk: false,
            lights: this.drivingSession.physics.headlightsOn,
            ind: 'none',
            parked: true,
            road: this.drivingSession.physics.roadName,
            district: this.drivingSession.physics.districtId,
            teleported: true,
          });
        }
      },
      setDrivingCameraOverride: (pos, lookAt, fov = 52) => {
        this.drivingScene?.setCameraOverride(pos, lookAt, fov);
      },
      clearDrivingCameraOverride: () => {
        this.drivingScene?.clearCameraOverride();
      },
      setMultiplayerWsUrl: (url: string) => {
        this.multiplayerClient.setWsUrl(url);
      },
      getMultiplayerSnapshot: () => this.multiplayerClient.getSnapshot(),
      getMultiplayerPeers: () => this.multiplayerClient.getInterpolatedPeers(),
      getRenderedRemotePlayerCount: () => this.drivingScene?.getRenderedRemotePlayerCount() ?? 0,
      sendMultiplayerAction: (action, targetId) => {
        this.multiplayerClient.sendVehicleAction(action, targetId);
      },
      sendMultiplayerChat: (text) => {
        this.multiplayerClient.sendChat('local', text);
      },
      inviteMultiplayerConvoy: (targetId) => {
        this.multiplayerClient.inviteToConvoy(targetId);
      },
      acceptMultiplayerConvoy: (convoyId) => {
        this.multiplayerClient.acceptConvoy(convoyId);
      },
      disconnectMultiplayer: () => {
        this.multiplayerClient.disconnect();
      },
      reconnectMultiplayer: () => {
        if (!this.drivingSession || !this.drivingScene) return;
        const p = this.drivingSession.physics;
        const snap = this.engine.getSnapshot();
        const veh = this.engine.getVehicleById(this.drivingSession.vehicleId) ?? snap.fleet[0];
        this.multiplayerClient.connect({
          displayName: snap.company.name || 'Harare Operator',
          vehicleModel: (veh?.archetypeId as MpVehicleModel) ?? 'h100',
          colorHex: '#F4F1EA',
          plateText: veh?.registrationPlate ?? 'HRE 101',
          x: p.x,
          y: this.drivingScene.getPlayerWorldY(p.x, p.z),
          z: p.z,
          h: p.headingRad,
          district: p.districtId,
          road: p.roadName,
        });
      },
      selectDrivingMission: (missionId) => {
        return this.drivingSession ? this.drivingSession.selectMission(missionId) : false;
      },
      getKeLife1Diagnostics: () => {
        const rankNpcRoleCounts = Object.fromEntries(
          RANK_NPC_ROLES.map((role) => [role, 0])
        ) as Record<RankNpcRole, number>;
        for (const npc of this.keLife1RankNpcs.active) {
          rankNpcRoleCounts[npc.role] = (rankNpcRoleCounts[npc.role] ?? 0) + 1;
        }
        return {
          active: this.drivingSession !== null,
          activity: this.currentWorldActivity,
          trafficProfile: this.drivingSession?.traffic.getActiveProfile() ?? null,
          patrolCount: this.keLife1Patrols.getActivePatrols().length,
          patrolSources: this.keLife1Patrols
            .getActivePatrols()
            .map((patrol) => ({ id: patrol.source.id, name: patrol.source.name, kind: patrol.source.kind })),
          rankNpcCount: this.keLife1RankNpcs.activeCount,
          rankNpcRoleCounts,
          infrastructureSummary: getHarareInfrastructureSummary(),
          drivingDiagnostics:
            (this.drivingScene?.getDrivingDiagnostics() as Record<string, unknown> | undefined) ?? null,
        };
      },
      isCampaignLaunchOpen: () => this.campaignLaunchModal.isOpen(),
      openNewCampaignModal: () => this.openNewCampaignModal(false),
      startFreshCampaign: async (cfg) => {
        this.campaignLaunchModal.close();
        await this.startFreshCampaign({
          companyName: cfg.companyName ?? 'Sunbeam Commuters',
          originId: cfg.originId ?? 'rank_protege',
          slotId: cfg.slotId ?? 'slot-1',
        });
      },
      dismissCampaignLaunchForBenchmark: () => {
        this.campaignLaunchModal.close();
        this.engine.setPaused(false);
        this.forceHudUpdate();
      },
      getGraphicsQuality: () => this.graphicsQuality,
      setGraphicsQuality: (preset) => this.applyGraphicsQuality(preset),
      getTelemetryConsent: () => this.telemetry.isConsentGranted(),
      setTelemetryConsent: (granted) => this.telemetry.setConsent(granted),
      getDiagnosticBundle: () => this.buildDiagnosticBundle(),
      getAudioMix: () => this.audio.getMixSettings(),
      setAudioMix: (patch) => this.audio.updateMixSettings(patch),
      getAudioDiagnostics: () => this.audio.getDiagnostics(),
      emitAudioCue: (event) => this.audio.emit(event),
    };
  }

  private syncRendererShadowsForActiveMode(): void {
    const gfx = getGraphicsQualityConfig(this.graphicsQuality);
    const enableShadows = this.drivingSession
      ? gfx.shadowsEnabled && gfx.drivingShadowRefreshStride > 0
      : gfx.shadowsEnabled;
    if (this.threeScene.renderer.shadowMap.enabled !== enableShadows) {
      this.threeScene.renderer.shadowMap.enabled = enableShadows;
      this.threeScene.renderer.shadowMap.needsUpdate = enableShadows;
    }
  }

  private applyGraphicsQuality(preset: GraphicsQualityPreset): void {
    this.graphicsQuality = preset;
    saveGraphicsQualityPreset(preset);
    this.threeScene.applyGraphicsQuality(preset);
    this.drivingScene?.applyGraphicsQuality(preset, true);
    this.syncRendererShadowsForActiveMode();
    this.telemetry.recordEvent('graphics_quality_changed', { preset });
  }

  private buildDiagnosticBundle() {
    const s = this.engine.getSnapshot();
    return this.telemetry.buildDiagnosticBundle({
      graphicsPreset: this.graphicsQuality,
      companyDay: s.clock.day,
      fleetCount: s.fleet.length,
      reputation: Math.round(s.company.reputation),
      storyChapter: s.storyState.currentChapterNumber,
      activeMode: this.drivingSession ? 'driving' : 'management',
    });
  }

  private downloadDiagnosticJson(): void {
    const bundle = this.buildDiagnosticBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kombi-empire-diagnostics-d${bundle.summary.companyDay ?? 1}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    this.hud.showToast('Downloaded anonymized diagnostic JSON snapshot.');
  }

  /**
   * KE-SOUND1 presentation adapter: translate live simulation/world/camera state
   * into audio-only data. Never mutates simulation state.
   */
  private buildAudioFrame(
    snapshot: SimulationSnapshot,
    input: DrivingControlInput
  ): AudioFrameState {
    const session = this.drivingSession!;
    const physics = session.physics;
    const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
    const perspective =
      this.drivingScene &&
      (this.drivingScene.cameraMode === 'cockpit' || this.drivingScene.cameraMode === 'hood')
        ? 'interior'
        : 'exterior';

    let nearestRankDistance = Number.POSITIVE_INFINITY;
    for (const poi of HARARE_OPEN_WORLD.pois) {
      if (poi.kind !== 'rank_bay' && poi.kind !== 'bus_stop') continue;
      const distance = Math.hypot(physics.x - poi.x, physics.z - poi.z);
      if (distance < nearestRankDistance) nearestRankDistance = distance;
    }
    const rankProximity = Number.isFinite(nearestRankDistance)
      ? clamp(1 - nearestRankDistance / 170)
      : 0;
    const nearbyPoi = findNearbyHararePoi(physics.x, physics.z, 150);
    const waitingPassengers =
      snapshot.rank?.bays?.reduce((sum, bay) => sum + bay.waitingPassengers, 0) ?? 0;

    let surfaceClass: AudioSurfaceClass = 'asphalt';
    if (!physics.onRoad) surfaceClass = 'offroad';
    else if (physics.surfaceFriction < 0.55) surfaceClass = 'rough';
    else if (physics.surfaceFriction < 0.78) surfaceClass = 'gravel';

    const nearbyTraffic: AudioTrafficSample[] = session.traffic.agents
      .map((car) => ({
        id: car.id,
        x: car.x,
        z: car.z,
        headingRad: car.headingRad,
        speedKmh: car.speedMs * 3.6,
        distanceMeters: Math.hypot(physics.x - car.x, physics.z - car.z),
      }))
      .filter((car) => car.distanceMeters <= 110)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, 12);

    const zone: AudioZoneSample = {
      districtId: physics.districtId,
      districtName: physics.districtId,
      zoneKind:
        nearbyPoi?.kind === 'rank_bay' ? 'rank' : zoneKindForDistrict(physics.districtId),
      roadClass: physics.osmHighway,
      surfaceClass,
      surfaceFriction: physics.surfaceFriction,
      onRoad: physics.onRoad,
      rankProximity,
      rankWaitingPassengers: waitingPassengers,
      nearbyPoiKind: nearbyPoi?.kind,
    };

    return {
      active: true,
      // Audio profiles are keyed by vehicle archetype, not fleet instance id.
      vehicleId: (session.getVehicle().archetypeId as AudioVehicleId) ?? 'old_hiace',
      engineRunning: physics.engineRunning,
      rpm: physics.rpm,
      throttle: clamp(input.throttle),
      speedKmh: physics.speedKmh,
      gear: physics.gear,
      braking: physics.braking,
      handbrakeEngaged: physics.handbrakeEngaged,
      reversing: physics.reversing,
      perspective,
      isRaining: Boolean(snapshot.zimbabweChaos?.season?.rainyWeather),
      minuteOfDay: snapshot.clock.minuteOfDay,
      position: { x: physics.x, z: physics.z, headingRad: physics.headingRad },
      passengersOnBoard:
        snapshot.fleet.find((vehicle) => vehicle.id === session.vehicleId)?.passengersOnBoard ?? 0,
      chassisBounceVel: physics.chassisBounceVel,
      zone,
      nearbyTraffic,
    };
  }

  private keLife1RoadAnchors(x: number, z: number): Array<{ x: number; z: number; headingRad: number }> {
    const anchors: Array<{ x: number; z: number; headingRad: number }> = [];
    const segments = getHarareRoadSegmentsInRect(x - 260, x + 260, z - 260, z + 260);
    for (const segment of segments) {
      const points = segment.points;
      if (points.length === 0) continue;
      const first = points[0];
      const next = points.length > 1 ? points[1] : first;
      const headingRad = Math.atan2(next.x - first.x, next.z - first.z);
      const samples = points.length > 2 ? [first, points[Math.floor(points.length * 0.5)]] : [first];
      for (const point of samples) {
        const distance = Math.hypot(point.x - x, point.z - z);
        if (distance < 70 || distance > 260) continue;
        anchors.push({ x: point.x, z: point.z, headingRad });
        if (anchors.length >= 64) return anchors;
      }
    }
    return anchors;
  }

  private createKeLife1Activity(
    snapshot: SimulationSnapshot,
    x: number,
    z: number
  ): WorldActivityProfile {
    const waitingPassengers =
      snapshot.rank?.bays?.reduce((sum, bay) => sum + bay.waitingPassengers, 0) ?? 0;
    const roadAnchors = this.keLife1RoadAnchors(x, z);
    return createWorldActivityProfile({
      districtId: this.drivingSession!.physics.districtId,
      minuteOfDay: snapshot.clock.minuteOfDay,
      isRaining: Boolean(snapshot.zimbabweChaos?.season?.rainyWeather),
      rainIntensity01: snapshot.zimbabweChaos?.season?.rainyWeather ? 0.72 : 0,
      congestionFactor: this.engine.getCongestionFactor(),
      rankActivity: 0.32 + Math.min(0.55, waitingPassengers / 120),
      streetActivity: 0.3 + Math.min(0.55, roadAnchors.length / 90),
    });
  }

  /** Must run before `session.step()` because stepping already updates traffic once. */
  private prepareKeLife1DrivingStep(snapshot: SimulationSnapshot): void {
    const session = this.drivingSession;
    if (!session) return;
    const activity = this.createKeLife1Activity(
      snapshot,
      session.physics.x,
      session.physics.z
    );
    this.currentWorldActivity = activity;
    session.traffic.setTrafficProfile(resolveTrafficProfile(activity));
    session.setExternalPedestrians(this.keLife1RankNpcs.active);
  }

  /** Must run after `session.step()` and before per-frame audio pulses are consumed. */
  private advanceKeLife1DrivingStep(snapshot: SimulationSnapshot, dtSeconds: number): void {
    const session = this.drivingSession;
    if (!session) return;
    const phys = session.physics;
    const activity =
      this.currentWorldActivity ?? this.createKeLife1Activity(snapshot, phys.x, phys.z);

    this.keLife1Patrols.update({
      dt: dtSeconds,
      playerX: phys.x,
      playerZ: phys.z,
      districtId: phys.districtId,
      activity,
      roadAnchors: this.keLife1RoadAnchors(phys.x, phys.z),
    });
    const nearest = this.keLife1Patrols.getObservationCandidates(phys.x, phys.z, activity)[0];
    if (nearest) {
      session.observeMobilePatrolSpeeding({
        sourceId: nearest.source.id,
        sourceName: nearest.source.name,
        activity: nearest.activity,
      });
    }

    this.keLife1RankNpcs.update(
      dtSeconds,
      { x: phys.x, z: phys.z, headingRad: phys.headingRad },
      activity
    );
    this.drivingScene?.setKeLife1RankNpcAgents(this.keLife1RankNpcs.active);
  }

  private enterDrivingMode(vehicleId?: string): boolean {
    const assets = this.threeScene.getAssets();
    if (!assets) return false;
    const fleet = this.engine.getFleet();
    if (fleet.length === 0) return false;

    const preferredId =
      vehicleId ??
      (this.selection.kind === 'vehicle' && this.selection.id ? this.selection.id : fleet[0].id);
    const targetVehicle = this.engine.getVehicleById(preferredId) ?? fleet[0];

    this.cancelBuildMode();
    if (this.garageModal.getIsOpen()) this.garageModal.close();

    if (this.drivingSession) {
      this.drivingSession.dispose();
    }
    this.drivingSession = new HarareDrivingSession(this.engine, targetVehicle.id);
    this.keLife1Patrols.reset(
      deterministicPatrolSeed(
        this.drivingSession.physics.districtId,
        this.engine.getSnapshot().clock.minuteOfDay
      )
    );
    this.keLife1RankNpcs.dispose();
    this.keLife1RankNpcs = new RankNpcSimulation({ maxAgents: 48 });
    this.currentWorldActivity = null;
    if (!this.drivingScene) {
      this.drivingScene = new HarareDrivingScene(
        assets,
        this.threeScene.getEnvTexture(),
        window.innerWidth / Math.max(1, window.innerHeight)
      );
    }
    this.drivingScene.applyGraphicsQuality(this.graphicsQuality, false);
    this.drivingScene.setKeLife1Geography();
    this.syncRendererShadowsForActiveMode();
    this.drivingScene.bindSession(this.drivingSession);
    this.drivingScene.setKeLife1RankNpcAgents([]);
    this.drivingScene.setAspect(window.innerWidth, window.innerHeight);

    if (this.engine.isPaused()) {
      this.engine.setPaused(false);
    }
    this.hud.setHidden(true);
    this.drivingHud.setVisible(true);
    this.multiplayerHud.setVisible(true);
    this.drivingInput.setActive(true);
    const snapNow = this.engine.getSnapshot();
    const pInit = this.drivingSession.physics;
    this.multiplayerClient.connect({
      displayName: snapNow.company.name || 'Harare Operator',
      vehicleModel: (targetVehicle.archetypeId as MpVehicleModel) ?? 'h100',
      colorHex: '#F4F1EA',
      plateText: targetVehicle.registrationPlate ?? 'HRE 101',
      x: pInit.x,
      y: this.drivingScene.getPlayerWorldY(pInit.x, pInit.z),
      z: pInit.z,
      h: pInit.headingRad,
      district: pInit.districtId,
      road: pInit.roadName,
    });
    this.audio.enterDrivingMode(targetVehicle.archetypeId as AudioVehicleId);
    this.telemetry.recordEvent('mode_switched', { mode: 'driving', vehicleId: targetVehicle.id });
    return true;
  }

  private syncGeoInspectorOverlay(): void {
    const enabled = Boolean(this.drivingScene?.isGeoInspectorEnabled() && this.drivingSession);
    if (!enabled) {
      if (this.geoInspectorEl) {
        this.geoInspectorEl.remove();
        this.geoInspectorEl = null;
      }
      return;
    }
    if (!this.geoInspectorEl) {
      const el = document.createElement('div');
      el.id = 'geo-inspector-panel';
      el.setAttribute('data-testid', 'geo-inspector-panel');
      el.style.cssText =
        'position:fixed;top:64px;right:12px;z-index:9999;max-width:340px;padding:10px 12px;' +
        'background:rgba(15,18,24,0.9);color:#e6f7ff;border:1px solid #00e5ff;border-radius:6px;' +
        'font:11px/1.45 "IBM Plex Mono",monospace;pointer-events:none;white-space:pre-wrap;';
      document.body.appendChild(el);
      this.geoInspectorEl = el;
    }
    const snap = this.drivingScene!.getGeoInspectorSnapshot(this.drivingSession!);
    const seg = snap.segment;
    const lane = snap.lane;
    const sig = snap.aheadSignal;
    const trf = snap.traffic;
    this.geoInspectorEl.textContent =
      `KE-GEO1 INSPECTOR · KE-GEO2 TRAFFIC [F8]\n` +
      `GPS: ${snap.gps.lat.toFixed(6)}, ${snap.gps.lon.toFixed(6)}\n` +
      `XYZ: (${snap.world.x}m, ${snap.world.y}m, ${snap.world.z}m) | ${snap.world.aslMeters}m ASL\n` +
      `District: ${snap.districtId} | Restrictions: ${snap.turnRestrictionCount}\n` +
      `Road: ${seg.name}${seg.ref ? ` [${seg.ref}]` : ''}\n` +
      `OSM Way: ${seg.osmWayId ?? 'n/a'} (${seg.id}) | ${seg.osmHighway}\n` +
      `Structure: ${snap.elevated.kind} (${snap.elevated.provenance}, +${snap.elevated.deckLiftMeters}m${snap.elevated.clearHeadroomMeters > 0 ? `, clr ${snap.elevated.clearHeadroomMeters}m` : ''})\n` +
      `Lane: L${lane.laneIndex + 1}/${lane.laneCount} (${lane.status}, ${lane.laneSource})\n` +
      `Signal: ${sig.aspect.toUpperCase()} (${sig.controlSource}${sig.timeRemainingSec > 0 ? ` ${sig.timeRemainingSec}s` : ''})\n` +
      `Traffic: ${trf.activeAgents} (${trf.fullLodCount} full / ${trf.reducedLodCount} red) | ${trf.averageSpeedKmh} km/h\n` +
      `Queues: sig=${trf.queuedAtSignalCount} rbt=${trf.yieldingRoundaboutCount} turn=${trf.turningCount} rank=${trf.rankBoardingCount}\n` +
      `Seed: ${trf.seed}${trf.paused ? ' [PAUSED]' : ''} | Hour: ${trf.hourBucket}\n` +
      `Nav: ${snap.activeNav.reachable ? `${(snap.activeNav.distanceMeters / 1000).toFixed(2)}km (${snap.activeNav.segmentCount} segs)` : 'none'}`;
  }

  private exitDrivingMode(): void {
    if (!this.drivingSession) return;
    if (this.drivingScene?.isGeoInspectorEnabled()) {
      this.drivingScene.setGeoInspectorEnabled(false);
    }
    this.syncGeoInspectorOverlay();
    this.audio.exitDrivingMode();
    this.drivingSession.dispose();
    this.drivingSession = null;
    this.currentWorldActivity = null;
    this.keLife1RankNpcs.dispose();
    this.keLife1Patrols.reset();
    this.drivingScene?.setKeLife1RankNpcAgents(null);
    this.drivingScene?.releaseStreamedChunks();
    this.syncRendererShadowsForActiveMode();
    this.drivingTestInputOverride = null;
    this.drivingInput.setActive(false);
    this.drivingHud.setVisible(false);
    this.multiplayerClient.disconnect();
    this.multiplayerHud.setVisible(false);
    this.hud.setHidden(false);
    this.telemetry.recordEvent('mode_switched', { mode: 'management' });
    this.forceHudUpdate();
    void this.saveGameToSlot('autosave', false);
  }

  private triggerDrivingInteraction(): { ok: boolean; message: string } {
    if (!this.drivingSession) {
      return { ok: false, message: 'Not in driving mode.' };
    }
    const promptKind = this.drivingSession.getNearbyPrompt()?.kind ?? null;
    const res = this.drivingSession.executeNearbyInteraction();
    if (res.ok) {
      switch (promptKind) {
        case 'board_passengers': this.audio.emit({ id: 'passenger_board' }); break;
        case 'alight_passengers': this.audio.emit({ id: 'passenger_alight' }); break;
        case 'refuel': this.audio.emit({ id: 'refuel' }); break;
        case 'repair': this.audio.emit({ id: 'repair' }); break;
        case 'checkpoint': this.audio.emit({ id: 'checkpoint' }); break;
        default: this.audio.playCoin(); break;
      }
    }
    return res;
  }

  private selectRoute(routeId: string, focusCamera = false): void {
    const route = getRouteById(routeId);
    if (!route) return;
    this.cancelBuildMode();
    this.followingVehicleId = null;
    this.hud.setFollowingVehicle(null);
    this.selection = { kind: 'route', id: routeId };
    if (focusCamera) {
      const origin = this.engine.roadGraph.nodeById.get(route.originNodeId);
      const dest = this.engine.roadGraph.nodeById.get(route.destinationNodeId);
      if (origin && dest) {
        const midX = (origin.x + dest.x) * 0.5;
        const midY = (origin.y + dest.y) * 0.5;
        this.threeScene.cameraController.focusOnGrid(midX, midY, false, 0.72);
      }
    }
    this.forceHudUpdate();
  }

  private frameLoop = (now: number): void => {
    const rawDtMs = now - this.lastFrameTime;
    this.lastFrameTime = now;
    const dtSeconds = Math.max(0, Math.min(0.1, rawDtMs / 1000));
    this.elapsedSeconds += dtSeconds;

    if (!this.garageModal.getIsOpen()) {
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
    }

    // 1. Tick authoritative pure TypeScript simulation (all non-driven company kombis stay live!)
    const simStart = performance.now();
    this.engine.tick(dtSeconds);
    const simElapsedMs = performance.now() - simStart;

    const snapshot = this.engine.getSnapshot();

    // 2. Branch cleanly between Open-World Driving Mode & Management Mode (single WebGLRenderer!)
    let drivingUpdateMs = 0;
    let renderMs = 0;
    if (this.drivingSession && this.drivingScene) {
      const drvStart = performance.now();
      const polled = this.drivingInput.poll();
      const mergedInput: DrivingControlInput = this.drivingTestInputOverride
        ? { ...polled, ...this.drivingTestInputOverride }
        : polled;
      // KE-LIFE1 ordering contract: profile before step, patrol/NPC observation after step.
      this.prepareKeLife1DrivingStep(snapshot);
      this.drivingSession.step(mergedInput, dtSeconds);
      this.advanceKeLife1DrivingStep(snapshot, dtSeconds);
      const pulses = this.drivingSession.lastAudioPulses;
      if (pulses.gearChanged) this.audio.emit({ id: 'gear_shift' });
      if (pulses.potholeHit) this.audio.emit({ id: 'pothole_hit' });
      if (pulses.collisionHit) this.audio.emit({ id: 'collision_impact' });
      if (pulses.wrongWayAlert) this.audio.emit({ id: 'wrong_way' });
      if (pulses.checkpointReached) this.audio.emit({ id: 'checkpoint' });
      if (mergedInput.horn && !this.lastHornInput) {
        this.audio.emit({ id: 'horn', intensity: 1 });
        this.multiplayerClient.sendVehicleAction('horn');
      }
      this.lastHornInput = mergedInput.horn;
      this.audio.update(this.buildAudioFrame(snapshot, mergedInput), dtSeconds);
      this.drivingScene.setAspect(window.innerWidth, window.innerHeight);
      this.drivingScene.update(this.drivingSession, snapshot, dtSeconds);
      // KE-MP1: Publish compact 10 Hz kinematics & render 60 FPS interpolated human peers
      const mpPhys = this.drivingSession.physics;
      const mpWorldY = this.drivingScene.getPlayerWorldY(mpPhys.x, mpPhys.z);
      const mpInd = mpPhys.hazardsOn
        ? 'hazard'
        : mpPhys.indicatorLeft
          ? 'left'
          : mpPhys.indicatorRight
            ? 'right'
            : 'none';
      this.multiplayerClient.sendKinematicState({
        x: mpPhys.x,
        y: mpWorldY,
        z: mpPhys.z,
        h: mpPhys.headingRad,
        spd: mpPhys.speedMs,
        pitch: mpPhys.chassisPitchRad,
        steer: mpPhys.steerAngleRad,
        brk: mpPhys.braking,
        lights: mpPhys.headlightsOn || performance.now() < this.mpFlashUntilMs,
        ind: mpInd,
        parked: Math.abs(mpPhys.speedMs) < 0.35,
        road: mpPhys.roadName,
        district: mpPhys.districtId,
      });
      const mpSnap = this.multiplayerClient.getSnapshot();
      const mpPeers = this.multiplayerClient.getInterpolatedPeers();
      this.drivingScene.syncRemotePlayers(
        mpPeers,
        mpPhys.x,
        mpPhys.z,
        mpSnap.convoy?.id ?? null,
        dtSeconds
      );
      this.multiplayerHud.render(mpSnap, mpPeers);
      if (this.drivingScene.isGeoInspectorEnabled()) {
        this.geoInspectTimer += dtSeconds;
        if (this.geoInspectTimer >= 0.25) {
          this.geoInspectTimer = 0;
          this.syncGeoInspectorOverlay();
        }
      }
      drivingUpdateMs = performance.now() - drvStart;

      if (this.drivingScene.shouldRefreshShadowThisFrame()) {
        this.threeScene.renderer.shadowMap.needsUpdate = true;
      }
      const renStart = performance.now();
      this.threeScene.renderer.render(this.drivingScene.scene, this.drivingScene.camera);
      renderMs = performance.now() - renStart;
      this.drivingHud.update(this.drivingSession, snapshot, this.drivingScene.cameraMode);
    } else {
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

      // Render Three.js Stylized 3D Management World & Live Popups
      this.threeScene.renderFrame(snapshot, this.selection, dtSeconds, this.elapsedSeconds);
      this.emitLiveWorldFeedback(snapshot);
      this.worldFeedback.update(
        dtSeconds,
        this.threeScene.cameraController.camera,
        window.innerWidth,
        window.innerHeight
      );

      // Throttled Management HUD sync (~8 Hz)
      this.hudSyncAccumulator += dtSeconds;
      if (this.hudSyncAccumulator >= 0.12) {
        this.hudSyncAccumulator = 0;
        this.hud.update(snapshot, this.selection);
        if (this.hud.isPerfOverlayVisible() && window.__KOMBI_PERF__) {
          this.hud.updatePerfOverlay({
            steadyDrawCalls: window.__KOMBI_PERF__.steadyDrawCalls,
            drawCalls: window.__KOMBI_PERF__.drawCalls,
            triangles: window.__KOMBI_PERF__.triangles,
            geometries: window.__KOMBI_PERF__.geometries,
            fps: window.__KOMBI_PERF__.fps,
            rankLevel: snapshot.rank.level,
            operationalStructures: snapshot.placedStructures.filter((s) => s.state === 'operational').length,
            fleetCount: snapshot.fleet.length,
            routeOverlayActive: this.threeScene.isRouteOverlayEnabled(),
          });
        }
      }
    }

    // 4. Periodic autosave (every 20s)
    this.autosaveAccumulator += dtSeconds;
    if (this.autosaveAccumulator >= 20) {
      this.autosaveAccumulator = 0;
      void this.saveGame(false);
    }

    // 5. Real WebGL Performance & Memory Telemetry
    this.totalFrames += 1;
    if (rawDtMs > 0 && rawDtMs < 2000) {
      this.frameTimesMs.push(rawDtMs);
      if (this.frameTimesMs.length > 60) {
        this.frameTimesMs.shift();
      }
    }
    const avgMs =
      this.frameTimesMs.length > 0
        ? this.frameTimesMs.reduce((a, b) => a + b, 0) / this.frameTimesMs.length
        : Math.max(16.6, rawDtMs);
    const info = this.threeScene.renderer.info;
    const callStats = this.threeScene.getFrameCallStats();
    const drvDiag = this.drivingScene?.getDrivingDiagnostics();
    window.__KOMBI_PERF__ = {
      fps: Math.round(1000 / Math.max(1, avgMs)),
      avgFrameMs: Number(avgMs.toFixed(2)),
      frameCount: this.totalFrames,
      lastTickMs: Number(simElapsedMs.toFixed(3)),
      lastDrivingUpdateMs: Number(drivingUpdateMs.toFixed(3)),
      lastRenderMs: Number(renderMs.toFixed(3)),
      drawCalls: info.render.calls,
      steadyDrawCalls: callStats.steadyDrawCalls,
      shadowPassDrawCalls: callStats.shadowPassDrawCalls,
      lastFrameRanShadowPass: callStats.lastFrameRanShadowPass,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      activeChunks: drvDiag?.activeChunks ?? 0,
      instancedBuildings: drvDiag?.instancedBuildings ?? 0,
      instancedProps: drvDiag?.instancedProps ?? 0,
    };

    requestAnimationFrame(this.frameLoop);
  };

  private emitLiveWorldFeedback(snapshot: ReturnType<SimulationEngine['getSnapshot']>): void {
    // 1. Floating +$XX fare collection popups & off-screen highway departure stamps
    for (const v of snapshot.fleet) {
      const prevRev = this.lastVehicleRevById.get(v.id);
      if (prevRev !== undefined && v.revenueToday > prevRev + 0.5) {
        const earned = v.revenueToday - prevRev;
        const pos =
          v.metropolitan?.simTier === 'offscreen_corridor'
            ? gridToWorld3D(snapshot.rank.centerTile.x, snapshot.rank.centerTile.y, 3.2)
            : gridToWorld3D(v.position.x, v.position.y, 2.5);
        this.worldFeedback.spawnAtWorldPos({
          worldPos: pos,
          text: `+$${earned.toFixed(0)}`,
          tone: 'cash',
        });
        this.audio.playCoin();
        this.telemetry.recordEvent('first_income', { day: snapshot.clock.day }, 'first_income');
      }
      this.lastVehicleRevById.set(v.id, v.revenueToday);

      const curTier = v.metropolitan?.simTier ?? 'local_3d';
      const prevTier = this.lastVehicleTierById.get(v.id);
      if (prevTier === 'local_3d' && curTier === 'offscreen_corridor') {
        const pos = gridToWorld3D(v.position.x, v.position.y, 2.6);
        this.worldFeedback.spawnAtWorldPos({
          worldPos: pos,
          text: 'HIGHWAY EXIT',
          tone: 'highway',
        });
      }
      this.lastVehicleTierById.set(v.id, curTier);
    }

    // 2. Story Chapter & Tier Promotion Celebration Ribbons
    const curCh = snapshot.storyState.currentChapterNumber;
    if (curCh > this.lastStoryChapterSeen) {
      this.audio.playMilestone();
      this.hud.showCelebration({
        kicker: `STORY CHAPTER ${this.lastStoryChapterSeen} COMPLETE`,
        title: `Chapter ${curCh} Unlocked!`,
        detail: 'New Harare districts & objectives are ready in the Story & Metro Map panels.',
        rewardText: 'Check Story & Greater Harare Map!',
        tone: 'amber',
      });
    }
    this.lastStoryChapterSeen = curCh;

    const curTierId = snapshot.progression.currentTierId;
    if (curTierId !== this.lastTierIdSeen && snapshot.company.tierTitle) {
      this.audio.playMilestone();
      this.hud.showCelebration({
        kicker: 'ENTREPRENEURIAL PROMOTION',
        title: snapshot.company.tierTitle,
        detail: 'Your Harare transport brand has climbed to a higher commercial tier.',
        rewardText: 'Higher Credit Limit & Empire Prestige',
        tone: 'green',
      });
    }
    this.lastTierIdSeen = curTierId;
  }
}

new KombiEmpireApp();
