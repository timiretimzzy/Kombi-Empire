import { estimateRouteProfitability } from '../economy/finance';
import { getStaffDailyWages } from '../employees/roster';
import type { SelectionState3D as SelectionState } from '../rendering/three/selection/raycastSelector';
import type { SimulationSnapshot } from '../simulation/engine';
import type { SimSpeed } from '../simulation/types';
import { getVehicleArchetype } from '../vehicles/catalog';
import { ICONS } from './icons';

export type NavTab = 'city' | 'fleet' | 'routes' | 'rank' | 'finance';

export interface HudCallbacks {
  onTogglePause: () => void;
  onSetSpeed: (speed: SimSpeed) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
  onSelectVehicle: (vehicleId: string, focusCamera?: boolean) => void;
  onSelectRank: (focusCamera?: boolean) => void;
  onClearSelection: () => void;
  onToggleFollowVehicle: (vehicleId: string) => void;
  onSaveGame: () => Promise<void>;
}

export class GameHud {
  private readonly root: HTMLElement;
  private readonly callbacks: HudCallbacks;
  private activeTab: NavTab = 'city';
  private followingVehicleId: string | null = null;
  private saveBannerText = '';
  private saveBannerTimer: number | null = null;

  // Cached DOM references for smooth non-destructive updates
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
  private navButtons!: Map<NavTab, HTMLButtonElement>;
  private saveStatusEl!: HTMLElement;

  private lastDrawerKey = '';
  private lastInspectorKey = '';
  private lastPausedState: boolean | null = null;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.buildShell();
  }

  public setFollowingVehicle(vehicleId: string | null): void {
    this.followingVehicleId = vehicleId;
    this.lastInspectorKey = '';
  }

  public showToast(message: string): void {
    this.saveBannerText = message;
    this.saveStatusEl.textContent = message;
    this.saveStatusEl.classList.add('visible');
    if (this.saveBannerTimer !== null) {
      window.clearTimeout(this.saveBannerTimer);
    }
    this.saveBannerTimer = window.setTimeout(() => {
      this.saveStatusEl.classList.remove('visible');
      this.saveBannerText = '';
    }, 2600);
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <header class="hud-topbar" role="banner">
        <div class="brand-cluster">
          <div class="brand-emblem" aria-hidden="true">${ICONS.kombi}</div>
          <div class="brand-text">
            <span class="brand-title">KOMBI EMPIRE</span>
            <span class="brand-sub">HARARE · CENTRAL RANK</span>
          </div>
        </div>

        <div class="kpi-strip">
          <div class="kpi-card kpi-cash" data-testid="hud-cash">
            <span class="kpi-label">CASH</span>
            <span class="kpi-value" id="hud-cash-val">$0.00</span>
          </div>
          <div class="kpi-card kpi-rev" data-testid="hud-revenue">
            <span class="kpi-label">TODAY REV</span>
            <span class="kpi-value" id="hud-rev-val">+$0.00</span>
          </div>
          <div class="kpi-card" data-testid="hud-fleet">
            <span class="kpi-label">FLEET</span>
            <span class="kpi-value" id="hud-fleet-val">0</span>
          </div>
          <div class="kpi-card kpi-rep" data-testid="hud-reputation">
            <span class="kpi-label">REPUTATION</span>
            <span class="kpi-value"><span class="rep-star">${ICONS.star}</span><span id="hud-rep-val">0</span></span>
          </div>
        </div>

        <div class="topbar-actions">
          <button class="hud-action-btn" id="btn-save-game" title="Save to Local IndexedDB" data-testid="btn-save">
            <span class="btn-icon">${ICONS.save}</span>
            <span class="btn-label">Save</span>
          </button>
        </div>
      </header>

      <div class="save-toast" id="hud-save-toast" role="status" aria-live="polite"></div>

      <aside class="hud-nav-rail" aria-label="Management Navigation">
        <button class="nav-btn active" data-tab="city" title="Harare City View">
          <span class="nav-icon">${ICONS.city}</span>
          <span class="nav-label">City</span>
        </button>
        <button class="nav-btn" data-tab="fleet" title="Fleet & Kombis" data-testid="nav-fleet">
          <span class="nav-icon">${ICONS.kombi}</span>
          <span class="nav-label">Fleet</span>
        </button>
        <button class="nav-btn" data-tab="routes" title="Harare Routes" data-testid="nav-routes">
          <span class="nav-icon">${ICONS.route}</span>
          <span class="nav-label">Routes</span>
        </button>
        <button class="nav-btn" data-tab="rank" title="Central Commuter Rank" data-testid="nav-rank">
          <span class="nav-icon">${ICONS.rank}</span>
          <span class="nav-label">Rank</span>
        </button>
        <button class="nav-btn" data-tab="finance" title="Daily Finances" data-testid="nav-finance">
          <span class="nav-icon">${ICONS.finance}</span>
          <span class="nav-label">Cashflow</span>
        </button>
      </aside>

      <section class="hud-drawer hidden" id="hud-drawer" aria-label="Management Drawer"></section>
      <aside class="hud-inspector hidden" id="hud-inspector" aria-label="Selection Inspector" data-testid="hud-inspector"></aside>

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

    this.cashEl = this.root.querySelector('#hud-cash-val')!;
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
    this.saveStatusEl = this.root.querySelector('#hud-save-toast')!;

    this.speedBtns = new Map<SimSpeed, HTMLButtonElement>([
      [1, this.root.querySelector('[data-speed="1"]')!],
      [2, this.root.querySelector('[data-speed="2"]')!],
      [4, this.root.querySelector('[data-speed="4"]')!],
    ]);

    this.navButtons = new Map<NavTab, HTMLButtonElement>();
    this.root.querySelectorAll<HTMLButtonElement>('.nav-btn').forEach((btn) => {
      const tab = btn.dataset.tab as NavTab;
      this.navButtons.set(tab, btn);
      btn.addEventListener('click', () => this.handleNavClick(tab));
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
  }

  private handleNavClick(tab: NavTab): void {
    if (tab === 'rank') {
      this.activeTab = 'city';
      this.updateNavStyles();
      this.drawerEl.classList.add('hidden');
      this.callbacks.onSelectRank(true);
      return;
    }

    if (tab === 'city' || this.activeTab === tab) {
      this.activeTab = 'city';
      this.drawerEl.classList.add('hidden');
    } else {
      this.activeTab = tab;
      this.drawerEl.classList.remove('hidden');
      // On narrow mobile viewports, dismiss the inspector so drawer and inspector never overlap
      if (window.innerWidth <= 860) {
        this.callbacks.onClearSelection();
      }
    }
    this.lastDrawerKey = '';
    this.updateNavStyles();
  }

  private updateNavStyles(): void {
    this.navButtons.forEach((btn, tab) => {
      btn.classList.toggle('active', tab === this.activeTab);
    });
  }

  public update(snapshot: SimulationSnapshot, selection: SelectionState): void {
    const fin = snapshot.company.finances;
    this.cashEl.textContent = `$${fin.cash.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    this.revEl.textContent = `+$${fin.dailyRevenue.toFixed(2)}`;
    this.fleetCountEl.textContent = `${snapshot.fleet.length} Kombis`;
    this.repEl.textContent = `${Math.round(snapshot.company.reputation)}`;

    this.dayEl.textContent = `DAY ${snapshot.clock.day}`;
    this.clockEl.textContent = snapshot.formattedTime;
    this.periodEl.textContent = formatPeriodLabel(snapshot.timePeriod);
    this.periodEl.dataset.period = snapshot.timePeriod;

    // Pause / Speed visual states — only mutate innerHTML when pause state actually changes
    // (prevents detaching the SVG click target mid-click in Firefox/Safari)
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

    this.renderDrawerIfNeeded(snapshot, selection);
    this.renderInspectorIfNeeded(snapshot, selection);
  }

  private renderDrawerIfNeeded(
    snapshot: SimulationSnapshot,
    selection: SelectionState
  ): void {
    if (this.activeTab === 'city') {
      this.drawerEl.classList.add('hidden');
      return;
    }

    const key =
      this.activeTab +
      '|' +
      selection.id +
      '|' +
      snapshot.fleet.map((v) => `${v.status}:${v.passengersOnBoard}:${v.tripsCompletedToday}`).join(',') +
      '|' +
      snapshot.company.finances.dailyRevenue;

    if (key === this.lastDrawerKey) return;
    this.lastDrawerKey = key;
    this.drawerEl.classList.remove('hidden');

    if (this.activeTab === 'fleet') {
      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Active Harare Fleet</h3>
            <span class="panel-sub">${snapshot.fleet.length} Operating Kombis · KE-D0</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="drawer-list">
          ${snapshot.fleet
            .map((v) => {
              const route = snapshot.routes.find((r) => r.id === v.assignedRouteId);
              const isSelected = selection.kind === 'vehicle' && selection.id === v.id;
              return `
                <button class="fleet-row ${isSelected ? 'selected' : ''}" data-select-vehicle="${v.id}">
                  <span class="livery-chip" style="background:${v.customization.primaryColor}; border-color:${v.customization.stripeColor}"></span>
                  <div class="fleet-row-main">
                    <div class="fleet-row-top">
                      <strong>${v.name}</strong>
                      <span class="plate-tag">${v.registrationPlate}</span>
                    </div>
                    <div class="fleet-row-meta">
                      <span>${route?.name ?? v.assignedRouteId}</span>
                      <span class="status-pill status-${v.status}">${v.status === 'boarding' ? 'BOARDING' : 'IN TRANSIT'}</span>
                    </div>
                  </div>
                  <div class="fleet-row-right">
                    <span class="pax-mini">${v.passengersOnBoard}/${v.capacity}</span>
                    <span class="rev-mini">+$${v.revenueToday.toFixed(0)}</span>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      `;

      this.drawerEl
        .querySelectorAll<HTMLButtonElement>('[data-select-vehicle]')
        .forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.selectVehicle!;
            if (window.innerWidth <= 860) {
              this.activeTab = 'city';
              this.drawerEl.classList.add('hidden');
              this.updateNavStyles();
            }
            this.callbacks.onSelectVehicle(id, true);
          });
        });
    } else if (this.activeTab === 'routes') {
      const stdArchetype = getVehicleArchetype('standard_hiace');
      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Harare Commuter Corridors</h3>
            <span class="panel-sub">5 KE-01 Routes · Projected HiAce Economics</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="drawer-list">
          ${snapshot.routes
            .map((route) => {
              const est = estimateRouteProfitability({
                route,
                vehicle: stdArchetype,
                driverWage: 28,
                conductorWage: 20,
                companyReputation: snapshot.company.reputation,
              });
              return `
                <div class="route-card ${route.activeInPrototype ? 'route-active' : 'route-planned'}">
                  <div class="route-card-head">
                    <strong>${route.name}</strong>
                    <span class="route-badge">${route.activeInPrototype ? `BAY ${route.assignedBayNumber} LIVE` : 'KE-D2'}</span>
                  </div>
                  <p class="route-desc">${route.corridorCharacter}</p>
                  <div class="route-metrics">
                    <span>Dist: <b>${route.distanceKm} km</b></span>
                    <span>Fare: <b>$${route.baseFare.toFixed(2)}</b></span>
                    <span>Est. Net/Day: <b class="${est.netProfit >= 0 ? 'pos' : 'neg'}">${est.netProfit >= 0 ? '+' : ''}$${est.netProfit.toFixed(0)}</b></span>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    } else if (this.activeTab === 'finance') {
      const fin = snapshot.company.finances;
      const estimatedDailyWages = snapshot.fleet.reduce(
        (sum, v) => sum + getStaffDailyWages(snapshot.employees, v.id).totalWage,
        0
      );
      const netIntraday = fin.dailyRevenue - fin.dailyFuelCost;
      this.drawerEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3>Daily Operating Ledger</h3>
            <span class="panel-sub">${snapshot.company.name} · Day ${snapshot.clock.day}</span>
          </div>
          <button class="close-btn" data-close-drawer aria-label="Close">×</button>
        </div>
        <div class="finance-grid">
          <div class="fin-row"><span>Fare Revenue Today</span><strong class="pos">+$${fin.dailyRevenue.toFixed(2)}</strong></div>
          <div class="fin-row"><span>Fuel Consumed Today</span><strong class="neg">-$${fin.dailyFuelCost.toFixed(2)}</strong></div>
          <div class="fin-row"><span>Intraday Operating Net</span><strong class="${netIntraday >= 0 ? 'pos' : 'neg'}">${netIntraday >= 0 ? '+' : ''}$${netIntraday.toFixed(2)}</strong></div>
          <hr class="fin-divider" />
          <div class="fin-row"><span>Completed Trips</span><strong>${fin.totalTripsToday}</strong></div>
          <div class="fin-row"><span>Passengers Carried</span><strong>${fin.totalPassengersToday}</strong></div>
          <div class="fin-row"><span>Scheduled Daily Wages</span><strong>$${estimatedDailyWages.toFixed(2)}</strong></div>
          <div class="fin-row"><span>Fuel Pump Rate</span><strong>$${fin.fuelPricePerLitre.toFixed(2)} / L</strong></div>
        </div>
      `;
    }

    this.drawerEl
      .querySelector('[data-close-drawer]')
      ?.addEventListener('click', () => {
        this.activeTab = 'city';
        this.drawerEl.classList.add('hidden');
        this.updateNavStyles();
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

      const key = `v|${vehicle.id}|${vehicle.status}|${vehicle.passengersOnBoard}|${Math.round(vehicle.condition)}|${Math.round(vehicle.fuelLevelLitres)}|${vehicle.tripsCompletedToday}|${this.followingVehicleId}`;
      if (key === this.lastInspectorKey) return;
      this.lastInspectorKey = key;

      const archetype = getVehicleArchetype(vehicle.archetypeId);
      const route = snapshot.routes.find((r) => r.id === vehicle.assignedRouteId);
      const driver = snapshot.employees.find((e) => e.id === vehicle.driverId);
      const conductor = snapshot.employees.find((e) => e.id === vehicle.conductorId);
      const isFollowing = this.followingVehicleId === vehicle.id;

      const paxPct = Math.round((vehicle.passengersOnBoard / vehicle.capacity) * 100);
      const condPct = Math.round((vehicle.condition / vehicle.maxCondition) * 100);
      const fuelPct = Math.round(
        (vehicle.fuelLevelLitres / vehicle.fuelCapacityLitres) * 100
      );

      this.inspectorEl.classList.remove('hidden');
      this.inspectorEl.innerHTML = `
        <div class="panel-header">
          <div class="inspector-title-wrap">
            <span class="livery-swatch" style="background:${vehicle.customization.primaryColor}; box-shadow: inset 0 -4px 0 ${vehicle.customization.stripeColor};"></span>
            <div>
              <h3 data-testid="inspector-title">${vehicle.name}</h3>
              <span class="panel-sub">${archetype.displayName} · ${vehicle.registrationPlate}</span>
            </div>
          </div>
          <button class="close-btn" id="btn-close-inspector" aria-label="Close Inspector">×</button>
        </div>

        <div class="inspector-badges">
          <span class="status-pill status-${vehicle.status}">${vehicle.status === 'boarding' ? 'BOARDING AT RANK' : 'IN TRANSIT'}</span>
          <span class="route-tag">${route?.name ?? vehicle.assignedRouteId}</span>
        </div>

        <div class="meter-group">
          <div class="meter-row">
            <div class="meter-labels"><span>Passengers</span><strong>${vehicle.passengersOnBoard} / ${vehicle.capacity}</strong></div>
            <div class="meter-track"><div class="meter-fill fill-ochre" style="width:${paxPct}%"></div></div>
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
            <span class="trait-tag">${driver?.personality ?? ''}</span>
          </div>
          <div class="crew-row">
            <span class="crew-role">Conductor</span>
            <strong>${conductor?.fullName ?? 'Unassigned'}</strong>
            <span class="trait-tag">${conductor?.personality ?? ''}</span>
          </div>
        </div>

        <div class="stats-mini-grid">
          <div class="stat-cell"><span>Trips Today</span><strong>${vehicle.tripsCompletedToday}</strong></div>
          <div class="stat-cell"><span>Revenue</span><strong class="pos">+$${vehicle.revenueToday.toFixed(2)}</strong></div>
          <div class="stat-cell"><span>Fare</span><strong>$${(route?.baseFare ?? 1).toFixed(2)}</strong></div>
          <div class="stat-cell"><span>Heading</span><strong>${vehicle.heading}</strong></div>
        </div>

        <div class="inspector-actions">
          <button class="primary-btn ${isFollowing ? 'following' : ''}" id="btn-follow-kombi" data-testid="btn-follow-kombi">
            ${isFollowing ? 'Stop Following Camera' : 'Follow Kombi'}
          </button>
        </div>
      `;

      this.inspectorEl
        .querySelector('#btn-close-inspector')!
        .addEventListener('click', () => this.callbacks.onClearSelection());
      this.inspectorEl
        .querySelector('#btn-follow-kombi')!
        .addEventListener('click', () =>
          this.callbacks.onToggleFollowVehicle(vehicle.id)
        );
      return;
    }

    if (selection.kind === 'rank') {
      const rank = snapshot.rank;
      const key =
        `r|${rank.dailyDepartures}|` +
        rank.bays
          .map((b) => `${b.bayNumber}:${Math.floor(b.waitingPassengers)}:${b.occupiedByVehicleId ?? ''}`)
          .join(',');
      if (key === this.lastInspectorKey) return;
      this.lastInspectorKey = key;

      const totalWaiting = Math.floor(
        rank.bays.reduce((sum, b) => sum + b.waitingPassengers, 0)
      );

      this.inspectorEl.classList.remove('hidden');
      this.inspectorEl.innerHTML = `
        <div class="panel-header">
          <div>
            <h3 data-testid="inspector-title">${rank.name}</h3>
            <span class="panel-sub">${rank.district} · ${rank.marshalStatus}</span>
          </div>
          <button class="close-btn" id="btn-close-inspector" aria-label="Close Inspector">×</button>
        </div>

        <div class="stats-mini-grid">
          <div class="stat-cell"><span>Waiting Commuters</span><strong>${totalWaiting}</strong></div>
          <div class="stat-cell"><span>Departures Today</span><strong>${rank.dailyDepartures}</strong></div>
        </div>

        <div class="bay-list">
          ${rank.bays
            .map((bay) => {
              const assignedKombi = snapshot.fleet.find(
                (v) => v.assignedBayNumber === bay.bayNumber
              );
              const occupied = Boolean(bay.occupiedByVehicleId);
              return `
                <div class="bay-card ${occupied ? 'bay-occupied' : ''}">
                  <div class="bay-top">
                    <strong>${bay.label}</strong>
                    <span class="bay-queue">${Math.floor(bay.waitingPassengers)} queued</span>
                  </div>
                  <div class="bay-bottom">
                    <span>${occupied ? 'Kombi Boarding Now' : assignedKombi ? `${assignedKombi.name} en route` : 'Open Bay'}</span>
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
      `;

      this.inspectorEl
        .querySelector('#btn-close-inspector')!
        .addEventListener('click', () => this.callbacks.onClearSelection());
      this.inspectorEl
        .querySelectorAll<HTMLButtonElement>('[data-jump-kombi]')
        .forEach((btn) => {
          btn.addEventListener('click', () =>
            this.callbacks.onSelectVehicle(btn.dataset.jumpKombi!, true)
          );
        });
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
