import type {
  DrivingSessionSummary,
  HarareDrivingSession,
} from '../driving/drivingSession';
import type { DrivingInputController } from '../driving/drivingInput';
import type { DrivingCameraMode } from '../rendering/three/driving/harareDrivingScene';
import type { SimulationSnapshot } from '../simulation/engine';
import { HARARE_OPEN_WORLD } from '../world/harareOpenWorldMap';

/**
 * Kombi Empire — Immersive Open-World Driving HUD (`KE-VD1` Compliant)
 * ---------------------------------------------------------------------
 * Unobtrusive automotive presentation keeping 85%+ of the Harare 3D world clear:
 *   - Top navigation bar: Road name, district, Zimbabwean speed-limit circle,
 *     GPS bearing arrow + distance, active contract pill, cash & quick Manage/Camera buttons
 *   - Bottom-left: Live rotating Harare GPS radar minimap (roads, POIs, traffic, destination)
 *   - Bottom-right: Compact automotive speedometer, gear, RPM bar, fuel, condition & passengers
 *   - Center-bottom: Contextual POI prompt pill (Board/Unload, Refuel, Repair)
 *   - Mobile touch controls: Left/Right steering + Gas/Brake/Handbrake/Horn buttons
 */

export interface DrivingHudCallbacks {
  onExitDriving: () => void;
  onCycleCamera: () => void;
  onInteract: () => void;
  onRecover: () => void;
  onToggleLights: () => void;
  onToggleEngine: () => void;
}

export class DrivingHud {
  private readonly root: HTMLDivElement;
  private readonly callbacks: DrivingHudCallbacks;
  private readonly input: DrivingInputController;

  private readonly elRoadName: HTMLElement;
  private readonly elDistrict: HTMLElement;
  private readonly elSpeedLimit: HTMLElement;
  private readonly elNavArrow: HTMLElement;
  private readonly elNavTarget: HTMLElement;
  private readonly elNavDist: HTMLElement;
  private readonly elCash: HTMLElement;
  private readonly elClock: HTMLElement;
  private readonly elCamLabel: HTMLElement;
  private readonly elContract: HTMLElement;
  private readonly elToast: HTMLElement;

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
  private lastToastText = '';

  constructor(
    container: HTMLElement,
    input: DrivingInputController,
    callbacks: DrivingHudCallbacks
  ) {
    this.input = input;
    this.callbacks = callbacks;

    this.root = document.createElement('div');
    this.root.id = 'driving-hud';
    this.root.className = 'driving-hud hidden';
    this.root.innerHTML = `
      <div class="drv-topbar">
        <div class="drv-nav-card">
          <div class="drv-speed-limit" data-drv="speed-limit">50</div>
          <div class="drv-road-meta">
            <div class="drv-road-name" data-drv="road-name">Jason Moyo Ave</div>
            <div class="drv-district" data-drv="district">Harare CBD</div>
          </div>
          <div class="drv-gps-divider"></div>
          <div class="drv-gps-arrow" data-drv="nav-arrow">▲</div>
          <div class="drv-gps-meta">
            <div class="drv-gps-target" data-drv="nav-target">Mbare Musika</div>
            <div class="drv-gps-dist" data-drv="nav-dist">940 m</div>
          </div>
        </div>

        <div class="drv-contract-pill" data-drv="contract"></div>

        <div class="drv-top-actions">
          <div class="drv-money-chip">
            <span data-drv="cash">US$11,200</span>
            <small data-drv="clock">DAY 1 · 07:15</small>
          </div>
          <button type="button" class="drv-btn" data-testid="btn-drv-camera" data-action="camera">
            CAM: <span data-drv="cam-label">CHASE</span>
          </button>
          <button type="button" class="drv-btn" data-testid="btn-drv-lights" data-action="lights" title="Toggle Headlights [L]">
            LIGHTS
          </button>
          <button type="button" class="drv-btn" data-testid="btn-drv-recover" data-action="recover" title="Recover onto Road [R]">
            RECOVER
          </button>
          <button type="button" class="drv-btn drv-btn-amber" data-testid="btn-exit-driving" data-action="exit">
            MANAGE EMPIRE
          </button>
        </div>
      </div>

      <div class="drv-toast" data-drv="toast"></div>

      <div class="drv-prompt hidden" data-drv="prompt-wrap">
        <div class="drv-prompt-text">
          <strong data-drv="prompt-title">Harare Central Rank</strong>
          <span data-drv="prompt-detail">Press [E] to board commuters</span>
        </div>
        <button type="button" class="drv-btn drv-btn-amber" data-testid="btn-drv-interact" data-drv="prompt-btn">
          INTERACT [E]
        </button>
      </div>

      <div class="drv-bottom-row">
        <div class="drv-minimap-wrap">
          <canvas width="156" height="156" data-drv="minimap"></canvas>
          <div class="drv-minimap-label">HARARE GPS · KEEP LEFT</div>
        </div>

        <div class="drv-keyhints">
          <span><b>WASD / Arrows</b> Drive</span>
          <span><b>Space</b> Handbrake</span>
          <span><b>E</b> Board/Fuel/Repair</span>
          <span><b>C</b> Camera</span>
          <span><b>L</b> Lights</span>
          <span><b>H</b> Horn</span>
          <span><b>Tab</b> Manage</span>
        </div>

        <div class="drv-cluster">
          <div class="drv-cluster-head">
            <span class="drv-veh-name" data-drv="veh-name">Mbare Runner</span>
            <div class="drv-flags">
              <span class="drv-ind" data-drv="ind-l">◄</span>
              <span class="drv-tag" data-drv="lights-tag">LIGHTS</span>
              <span class="drv-tag active" data-drv="engine-tag">ENG</span>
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
              <div class="drv-gauge-lbl"><span>COND</span><b data-drv="cond-val">92%</b></div>
              <div class="drv-bar"><div class="drv-bar-fill cond" data-drv="cond-fill"></div></div>
            </div>
            <div class="drv-pax-pill">
              <span>PAX</span>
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
    this.elNavArrow = q('[data-drv="nav-arrow"]');
    this.elNavTarget = q('[data-drv="nav-target"]');
    this.elNavDist = q('[data-drv="nav-dist"]');
    this.elCash = q('[data-drv="cash"]');
    this.elClock = q('[data-drv="clock"]');
    this.elCamLabel = q('[data-drv="cam-label"]');
    this.elContract = q('[data-drv="contract"]');
    this.elToast = q('[data-drv="toast"]');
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

    this.wireActions();
  }

  private wireActions(): void {
    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!btn) return;
      switch (btn.dataset.action) {
        case 'exit':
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
      }
    });
    this.elPromptBtn.addEventListener('click', () => this.callbacks.onInteract());
    this.elEngineTag.addEventListener('click', () => this.callbacks.onToggleEngine());

    // Mobile touch pedal & steering bindings (pointer events support multi-touch cleanly!)
    const bindHold = (
      selector: string,
      onDown: () => void,
      onUp: () => void
    ) => {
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
  }

  public update(
    session: HarareDrivingSession,
    snapshot: SimulationSnapshot,
    cameraMode: DrivingCameraMode
  ): void {
    const summary: DrivingSessionSummary = session.getSummary();
    const phys = session.physics;
    const veh = session.getVehicle();

    this.elRoadName.textContent = summary.roadName;
    this.elDistrict.textContent = `${summary.districtName} · ${summary.routeName}`;
    this.elSpeedLimit.textContent = String(phys.speedLimitKmh);
    this.elSpeedLimit.classList.toggle('overspeed', phys.speedKmh > phys.speedLimitKmh + 8);

    // Compass bearing rotation
    const deg = Math.round((-summary.navBearingDeltaRad * 180) / Math.PI);
    this.elNavArrow.style.transform = `rotate(${deg}deg)`;
    this.elNavTarget.textContent = summary.navTargetName;
    this.elNavDist.textContent =
      summary.navDistanceMeters >= 1000
        ? `${(summary.navDistanceMeters / 1000).toFixed(2)} km`
        : `${summary.navDistanceMeters} m`;

    this.elCash.textContent = `US$${Math.round(snapshot.company.finances.cash).toLocaleString()}`;
    const h = String(Math.floor(snapshot.clock.minuteOfDay / 60)).padStart(2, '0');
    const m = String(Math.floor(snapshot.clock.minuteOfDay % 60)).padStart(2, '0');
    this.elClock.textContent = `DAY ${snapshot.clock.day} · ${h}:${m}`;
    this.elCamLabel.textContent = cameraMode.replace('_', ' ').toUpperCase();

    if (summary.activeContract && !summary.activeContract.completed) {
      this.elContract.textContent = `${summary.activeContract.title} · +US$${summary.activeContract.rewardCash}`;
      this.elContract.classList.remove('hidden');
    } else {
      this.elContract.classList.add('hidden');
    }

    if (summary.lastNotification && summary.lastNotification !== this.lastToastText) {
      this.lastToastText = summary.lastNotification;
      this.elToast.textContent = summary.lastNotification;
      this.elToast.classList.add('visible');
    }

    if (summary.nearbyPrompt) {
      this.elPromptWrap.classList.remove('hidden');
      this.elPromptTitle.textContent = summary.nearbyPrompt.label;
      this.elPromptDetail.textContent = summary.nearbyPrompt.detail;
      this.elPromptBtn.disabled = !summary.nearbyPrompt.canExecute;
    } else {
      this.elPromptWrap.classList.add('hidden');
    }

    // Automotive instrument cluster
    this.elVehName.textContent = veh.name;
    this.elSpeedVal.textContent = String(Math.round(phys.speedKmh));
    this.elGearVal.textContent = phys.gear;
    this.elGearVal.classList.toggle('reverse', phys.gear === 'R');
    const rpmPct = Math.min(100, Math.max(0, ((phys.rpm - 700) / 3800) * 100));
    this.elRpmFill.style.width = `${rpmPct.toFixed(0)}%`;

    const fuelPct = Math.max(0, Math.min(100, (veh.fuelLevelLitres / Math.max(1, veh.fuelCapacityLitres)) * 100));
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

    this.drawMinimap(session);
  }

  private drawMinimap(session: HarareDrivingSession): void {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.095; // ~820m visible radius on radar
    const px = session.physics.x;
    const pz = session.physics.z;

    ctx.fillStyle = '#181E24';
    ctx.fillRect(0, 0, w, h);

    // Draw real Harare roads relative to player
    ctx.lineCap = 'round';
    for (const seg of HARARE_OPEN_WORLD.segments) {
      ctx.strokeStyle = seg.roadClass === 'highway' ? '#6D7682' : '#4E5763';
      ctx.lineWidth = seg.roadClass === 'highway' ? 3.2 : 2.2;
      ctx.beginPath();
      for (let i = 0; i < seg.points.length; i += 1) {
        const sx = cx + (seg.points[i].x - px) * scale;
        const sy = cy + (seg.points[i].z - pz) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // POIs
    for (const poi of HARARE_OPEN_WORLD.pois) {
      const sx = cx + (poi.x - px) * scale;
      const sy = cy + (poi.z - pz) * scale;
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

    // Active nav waypoint pulsing dot (clamped to radar edge if far)
    const nav = session.getNavigationTarget();
    let nx = (nav.x - px) * scale;
    let ny = (nav.z - pz) * scale;
    const nd = Math.hypot(nx, ny);
    if (nd > cx - 8) {
      nx = (nx / nd) * (cx - 8);
      ny = (ny / nd) * (cy - 8);
    }
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + nx, cy + ny, 5.2, 0, Math.PI * 2);
    ctx.stroke();

    // Nearby civilian traffic dots
    ctx.fillStyle = '#CBD5E1';
    for (const car of session.traffic.agents) {
      const sx = cx + (car.x - px) * scale;
      const sy = cy + (car.z - pz) * scale;
      if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
      ctx.fillRect(sx - 1.4, sy - 1.4, 2.8, 2.8);
    }

    // Player Kombi heading triangle at center
    ctx.save();
    ctx.translate(cx, cy);
    // headingRad: 0 = +Z (down on map), PI/2 = +X (right on map) -> canvas angle = PI - headingRad
    ctx.rotate(Math.PI - session.physics.headingRad);
    ctx.fillStyle = '#E9A13B';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.6, 5.5);
    ctx.lineTo(-4.6, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  public dispose(): void {
    this.root.remove();
  }
}
