import { computeConstructionBonuses } from '../construction/manager';
import type { LoadedAssetBundle } from '../rendering/three/loaders/assetLoader';
import {
  VehicleInspectorStudio3D,
  type InspectorCameraPreset,
} from '../rendering/three/vehicles/vehicleInspector3d';
import type { SimulationSnapshot } from '../simulation/engine';
import { getVehicleArchetype, getPurchasableArchetypes } from '../vehicles/catalog';
import {
  DEFAULT_INSTALLED_COMPONENTS,
  getComponentsBySlot,
  getComponentTotalCost,
  PAINT_LIVERY_PRESETS,
  type ComponentGameplayEffects,
  type PaintLiveryPreset,
  type VehicleComponentSlot,
} from '../vehicles/components';
import {
  computeRefuelCost,
  computeRepairCost,
  computeVehicleResaleValue,
} from '../vehicles/garage';
import type { FleetVehicle, VehicleArchetypeId } from '../vehicles/types';

export type GarageSlotTab = VehicleComponentSlot | 'paint';

export interface GarageModalCallbacks {
  getSnapshot: () => SimulationSnapshot;
  getAssets: () => LoadedAssetBundle | null;
  onBuyVehicle: (archetypeId: VehicleArchetypeId, routeId: string, customName?: string) => void;
  onRenameVehicle: (vehicleId: string, newName: string) => void;
  onSellVehicle: (vehicleId: string) => void;
  onInstallComponent: (vehicleId: string, componentId: string) => void;
  onApplyPaint: (vehicleId: string, preset: PaintLiveryPreset) => void;
  onRepairVehicle: (vehicleId: string) => void;
  onRefuelVehicle: (vehicleId: string) => void;
  onClose: () => void;
}

const SLOT_TABS: { key: GarageSlotTab; label: string }[] = [
  { key: 'wheels', label: 'Wheels' },
  { key: 'roof', label: 'Roof' },
  { key: 'front_bumper', label: 'Bumper' },
  { key: 'headlights', label: 'Lights' },
  { key: 'interior', label: 'Interior' },
  { key: 'windows', label: 'Windows' },
  { key: 'paint', label: 'Paint' },
  { key: 'engine', label: 'Engine' },
  { key: 'suspension', label: 'Susp.' },
  { key: 'sound', label: 'Sound' },
];

const CAMERA_ANGLES: { key: InspectorCameraPreset; label: string }[] = [
  { key: 'frontOrtho', label: 'Front' },
  { key: 'front34', label: 'Front 3/4' },
  { key: 'side', label: 'Side' },
  { key: 'rear34', label: 'Rear 3/4' },
  { key: 'rearOrtho', label: 'Rear' },
  { key: 'cabin', label: 'Interior' },
];

/**
 * Full interactive 3D Vehicle Garage, Dealership & Modular Inspection Studio (KE-D1).
 * Mounts an independent Three.js turntable viewport sharing the loaded GLB bundle,
 * letting players orbit/zoom 360°, compare Stock vs Upgraded, preview & install real 3D parts,
 * repaint liveries, repair/refuel, and buy/sell HiAce kombis.
 */
export class GarageModal {
  private readonly host: HTMLElement;
  private readonly callbacks: GarageModalCallbacks;
  private overlayEl: HTMLElement;
  private studio3d: VehicleInspectorStudio3D | null = null;

  private isOpen = false;
  private mode: 'inspect' | 'dealership' = 'inspect';
  private selectedVehicleId: string | null = null;
  private activeSlot: GarageSlotTab = 'wheels';
  private activeAngle: InspectorCameraPreset = 'front34';
  private previewStockComparison = false;
  private autoRotate = false;
  private hoveredComponentId: string | null = null;
  private hoveredPaintPreset: PaintLiveryPreset | null = null;
  private feedbackMessage: string | null = null;
  private feedbackTimer: number | null = null;

  constructor(host: HTMLElement, callbacks: GarageModalCallbacks) {
    this.host = host;
    this.callbacks = callbacks;

    this.overlayEl = document.createElement('div');
    this.overlayEl.className = 'garage-overlay hidden';
    this.overlayEl.id = 'garage-modal';
    this.overlayEl.setAttribute('data-testid', 'garage-modal');
    this.host.appendChild(this.overlayEl);
  }

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  public open(vehicleId?: string, initialMode: 'inspect' | 'dealership' = 'inspect'): void {
    const snap = this.callbacks.getSnapshot();
    this.mode = initialMode;
    this.selectedVehicleId =
      vehicleId && snap.fleet.some((v) => v.id === vehicleId)
        ? vehicleId
        : (snap.fleet[0]?.id ?? null);
    this.previewStockComparison = false;
    this.hoveredComponentId = null;
    this.hoveredPaintPreset = null;
    this.isOpen = true;
    this.overlayEl.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.destroyStudio();
    this.overlayEl.classList.add('hidden');
    this.overlayEl.innerHTML = '';
    this.callbacks.onClose();
  }

  public setMode(mode: 'inspect' | 'dealership'): void {
    if (!this.isOpen) return;
    this.mode = mode;
    this.render();
  }

  public setSlot(slot: GarageSlotTab): void {
    if (!this.isOpen) return;
    this.activeSlot = slot;
    this.hoveredComponentId = null;
    this.hoveredPaintPreset = null;
    this.renderRightPanel();
    this.syncStudioVehicle();
  }

  public setCameraPreset(preset: InspectorCameraPreset, immediate = false): void {
    this.activeAngle = preset;
    this.studio3d?.setPreset(preset, immediate);
    this.overlayEl.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach((b) => {
      b.classList.toggle('active', b.dataset.angle === preset);
    });
  }

  public showComparisonLineup(layout: 'abreast' | 'tandem' = 'abreast'): void {
    const snap = this.callbacks.getSnapshot();
    this.studio3d?.setComparisonLineup(snap.fleet.slice(0, 3), layout);
  }

  public refresh(): void {
    if (!this.isOpen) return;
    const snap = this.callbacks.getSnapshot();
    if (
      this.selectedVehicleId &&
      !snap.fleet.some((v) => v.id === this.selectedVehicleId)
    ) {
      this.selectedVehicleId = snap.fleet[0]?.id ?? null;
    }
    this.renderHeaderStats();
    if (this.mode === 'inspect') {
      this.renderRightPanel();
      this.renderStudioStatsBar();
      this.syncStudioVehicle();
    } else {
      this.render();
    }
  }

  private destroyStudio(): void {
    if (this.studio3d) {
      this.studio3d.dispose();
      this.studio3d = null;
    }
  }

  private getSelectedVehicle(snap: SimulationSnapshot): FleetVehicle | null {
    if (!this.selectedVehicleId) return snap.fleet[0] ?? null;
    return snap.fleet.find((v) => v.id === this.selectedVehicleId) ?? snap.fleet[0] ?? null;
  }

  private render(): void {
    this.destroyStudio();
    const snap = this.callbacks.getSnapshot();
    const vehicle = this.getSelectedVehicle(snap);
    const cash = snap.company.finances.cash;

    this.overlayEl.innerHTML = `
      <div class="garage-shell">
        <header class="garage-header">
          <div class="garage-title-group">
            <h2>HARARE KOMBI GARAGE &amp; DEALERSHIP</h2>
            <span class="garage-sub">Workshop Upgrades · Live 360° Inspection · Fleet Showroom</span>
          </div>

          <div class="garage-mode-tabs">
            <button class="g-tab-btn ${this.mode === 'inspect' ? 'active' : ''}" data-gmode="inspect" data-testid="garage-tab-inspect">
              Workshop &amp; 3D Studio
            </button>
            <button class="g-tab-btn ${this.mode === 'dealership' ? 'active' : ''}" data-gmode="dealership" data-testid="garage-tab-dealership">
              Kombi Dealership
            </button>
          </div>

          <div class="garage-header-right">
            <div class="garage-cash-pill" id="garage-cash-readout">US$${cash.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <button class="close-btn" id="garage-close-btn" data-testid="garage-close" aria-label="Close Garage">×</button>
          </div>
        </header>

        <div class="ke-feedback-strip ${this.feedbackMessage ? '' : 'hidden'}" id="garage-feedback-strip" role="status" aria-live="polite">
          <span><strong>Workshop Update</strong> — ${this.feedbackMessage ?? ''}</span>
        </div>

        ${
          this.mode === 'inspect' && vehicle
            ? this.buildInspectBodyHtml(snap, vehicle)
            : this.buildDealershipBodyHtml(snap)
        }
      </div>
    `;

    // Bind top controls
    this.overlayEl
      .querySelector('#garage-close-btn')
      ?.addEventListener('click', () => this.close());
    this.overlayEl.querySelectorAll<HTMLButtonElement>('[data-gmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.mode = btn.dataset.gmode as 'inspect' | 'dealership';
        this.render();
      });
    });

    if (this.mode === 'inspect' && vehicle) {
      this.mountInspectInteractions(snap, vehicle);
    } else {
      this.mountDealershipInteractions();
    }
  }

  private buildInspectBodyHtml(snap: SimulationSnapshot, vehicle: FleetVehicle): string {
    const archetype = getVehicleArchetype(vehicle.archetypeId);
    return `
      <div class="garage-fleet-strip">
        ${snap.fleet
          .map(
            (v) => `
            <button class="g-fleet-chip ${v.id === vehicle.id ? 'active' : ''}" data-gvehicle="${v.id}" data-testid="garage-vehicle-${v.id}">
              <span class="chip-swatch" style="background:${v.customization.primaryColor}; border-color:${v.customization.stripeColor}"></span>
              <span>${v.name}</span>
              <small>${getVehicleArchetype(v.archetypeId).generationTag}</small>
            </button>
          `
          )
          .join('')}
      </div>

      <div class="garage-workspace">
        <div class="garage-viewport-col">
          <div class="studio-canvas-wrap">
            <canvas id="vehicle-inspector-canvas" data-testid="vehicle-inspector-canvas"></canvas>
            <div class="studio-badge-top">
              <strong>${vehicle.name}</strong>
              <span>${archetype.displayName} (${archetype.generationTag}) · ${vehicle.registrationPlate}</span>
            </div>
            <div class="studio-controls-bar">
              <div class="angle-pills">
                ${CAMERA_ANGLES.map(
                  (a) =>
                    `<button class="angle-btn ${this.activeAngle === a.key ? 'active' : ''}" data-angle="${a.key}">${a.label}</button>`
                ).join('')}
              </div>
              <div class="studio-toggles">
                <button class="angle-btn ${this.previewStockComparison ? 'active' : ''}" id="btn-compare-stock" data-testid="btn-compare-stock">
                  ${this.previewStockComparison ? 'Viewing: Stock' : 'Compare Stock'}
                </button>
                <button class="angle-btn ${this.autoRotate ? 'active' : ''}" id="btn-studio-spin">Spin</button>
              </div>
            </div>
          </div>

          <div class="studio-stats-bar" id="studio-stats-bar"></div>

          <div class="ownership-ledger-strip" id="studio-ownership-bar" data-testid="garage-ownership-ledger"></div>
        </div>

        <div class="garage-parts-col" id="garage-parts-col"></div>
      </div>
    `;
  }

  private mountInspectInteractions(snap: SimulationSnapshot, vehicle: FleetVehicle): void {
    const canvas = this.overlayEl.querySelector<HTMLCanvasElement>(
      '#vehicle-inspector-canvas'
    );
    const assets = this.callbacks.getAssets();
    if (canvas && assets) {
      this.studio3d = new VehicleInspectorStudio3D(canvas, assets);
      this.studio3d.setPreset(this.activeAngle, true);
      this.studio3d.setAutoRotate(this.autoRotate);
      this.syncStudioVehicle();
    }

    this.overlayEl.querySelectorAll<HTMLButtonElement>('[data-gvehicle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedVehicleId = btn.dataset.gvehicle!;
        this.previewStockComparison = false;
        this.hoveredComponentId = null;
        this.hoveredPaintPreset = null;
        this.render();
      });
    });

    this.overlayEl.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setCameraPreset(btn.dataset.angle as InspectorCameraPreset, false);
      });
    });

    this.overlayEl.querySelector('#btn-compare-stock')?.addEventListener('click', () => {
      this.previewStockComparison = !this.previewStockComparison;
      const btn = this.overlayEl.querySelector('#btn-compare-stock');
      if (btn) {
        btn.classList.toggle('active', this.previewStockComparison);
        btn.textContent = this.previewStockComparison ? 'Viewing: Stock' : 'Compare Stock';
      }
      this.syncStudioVehicle();
    });

    this.overlayEl.querySelector('#btn-studio-spin')?.addEventListener('click', () => {
      this.autoRotate = !this.autoRotate;
      this.studio3d?.setAutoRotate(this.autoRotate);
      this.overlayEl
        .querySelector('#btn-studio-spin')
        ?.classList.toggle('active', this.autoRotate);
    });

    this.renderStudioStatsBar();
    this.renderRightPanel();
    void snap;
    void vehicle;
  }

  private syncStudioVehicle(): void {
    if (!this.studio3d) return;
    const snap = this.callbacks.getSnapshot();
    const vehicle = this.getSelectedVehicle(snap);
    if (!vehicle) return;

    if (this.previewStockComparison) {
      this.studio3d.setVehicle(vehicle, {
        overrideComponents: { ...DEFAULT_INSTALLED_COMPONENTS },
      });
      return;
    }

    const overrideComponents: Partial<Record<VehicleComponentSlot, string>> = {};
    if (this.hoveredComponentId && this.activeSlot !== 'paint') {
      overrideComponents[this.activeSlot] = this.hoveredComponentId;
    }

    const overrideCustomization = this.hoveredPaintPreset
      ? {
          primaryColor: this.hoveredPaintPreset.primaryColor,
          stripeColor: this.hoveredPaintPreset.stripeColor,
          accentColor: this.hoveredPaintPreset.accentColor,
        }
      : undefined;

    this.studio3d.setVehicle(vehicle, {
      overrideComponents,
      overrideCustomization,
    });
  }

  private showFeedback(message: string): void {
    this.feedbackMessage = message;
    const strip = this.overlayEl.querySelector('#garage-feedback-strip');
    if (strip) {
      strip.innerHTML = `<span><strong>Workshop Update</strong> — ${message}</span>`;
      strip.classList.remove('hidden');
    }
    if (this.feedbackTimer !== null) {
      window.clearTimeout(this.feedbackTimer);
    }
    this.feedbackTimer = window.setTimeout(() => {
      this.feedbackMessage = null;
      this.overlayEl.querySelector('#garage-feedback-strip')?.classList.add('hidden');
    }, 3200);
  }

  private renderHeaderStats(): void {
    const el = this.overlayEl.querySelector('#garage-cash-readout');
    if (!el) return;
    const cash = this.callbacks.getSnapshot().company.finances.cash;
    el.textContent = `US$${cash.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    el.classList.remove('ke-pulse');
    void (el as HTMLElement).offsetWidth;
    el.classList.add('ke-pulse');
  }

  private renderStudioStatsBar(): void {
    const bar = this.overlayEl.querySelector('#studio-stats-bar');
    if (!bar) return;
    const snap = this.callbacks.getSnapshot();
    const v = this.getSelectedVehicle(snap);
    if (!v) return;

    bar.innerHTML = `
      <div class="s-stat"><span>Seats</span><strong>${v.capacity} pax</strong></div>
      <div class="s-stat"><span>Speed</span><strong>${Math.round(v.speedTilesPerSimMin * 100)}</strong></div>
      <div class="s-stat"><span>Reliability</span><strong>${Math.round(v.reliability * 100)}%</strong></div>
      <div class="s-stat"><span>Comfort</span><strong>${Math.round(v.comfort * 100)}%</strong></div>
      <div class="s-stat"><span>Condition</span><strong>${Math.round(v.condition)}%</strong></div>
      <div class="s-stat"><span>Fuel</span><strong>${Math.round(v.fuelLevelLitres)}/${v.fuelCapacityLitres}L</strong></div>
    `;

    const ownBar = this.overlayEl.querySelector('#studio-ownership-bar');
    if (ownBar) {
      const own = v.ownership;
      const invested = Math.max(
        1,
        (own?.purchasePricePaid ?? getVehicleArchetype(v.archetypeId).purchasePrice) +
          (own?.upgradesSpentLifetime ?? 0)
      );
      const netRev = (own?.lifetimeRevenue ?? 0) - (own?.maintenanceSpentLifetime ?? 0);
      const roiPct = Math.round((netRev / invested) * 100);
      ownBar.innerHTML = `
        <div class="own-metrics">
          <span>Odometer <b>${Math.round(v.odometerKm).toLocaleString()} km</b></span>
          <span>Day <b>#${own?.purchasedOnDay ?? 1}</b></span>
          <span>Lifetime <b>${own?.lifetimeTrips ?? 0}t · +$${(own?.lifetimeRevenue ?? 0).toFixed(0)}</b></span>
          <span>ROI <b class="${roiPct >= 0 ? 'pos' : 'neg'}">${roiPct >= 0 ? '+' : ''}${roiPct}%</b></span>
        </div>
        <div class="own-rename-form">
          <input type="text" class="own-rename-input" id="garage-rename-input" data-testid="garage-rename-input" maxlength="28" value="${v.name.replace(/"/g, '&quot;')}" aria-label="Rename Kombi" />
          <button class="mini-jump-btn" id="btn-garage-rename" data-testid="btn-garage-rename">Rename</button>
        </div>
      `;
      const renameBtn = ownBar.querySelector<HTMLButtonElement>('#btn-garage-rename');
      const renameInput = ownBar.querySelector<HTMLInputElement>('#garage-rename-input');
      renameBtn?.addEventListener('click', () => {
        const nextName = renameInput?.value?.trim() ?? '';
        if (nextName.length >= 2) {
          this.callbacks.onRenameVehicle(v.id, nextName);
          this.showFeedback(`Renamed kombi to "${nextName}".`);
          this.render();
        }
      });
    }
  }

  private renderRightPanel(): void {
    const col = this.overlayEl.querySelector('#garage-parts-col');
    if (!col) return;
    const snap = this.callbacks.getSnapshot();
    const vehicle = this.getSelectedVehicle(snap);
    if (!vehicle) return;

    const bonuses = computeConstructionBonuses(snap.placedStructures);
    const repairCost = computeRepairCost(vehicle, bonuses.hasMaintenanceWorkshop);
    const refuelCost = computeRefuelCost(vehicle, snap.company.finances.fuelPricePerLitre);
    const resaleVal = computeVehicleResaleValue(vehicle);
    const cash = snap.company.finances.cash;

    let optionsHtml = '';
    if (this.activeSlot === 'paint') {
      optionsHtml = PAINT_LIVERY_PRESETS.map((preset) => {
        const isCurrent =
          vehicle.customization.primaryColor === preset.primaryColor &&
          vehicle.customization.stripeColor === preset.stripeColor;
        const canAfford = cash >= preset.cost;
        return `
          <div class="part-card ${isCurrent ? 'installed' : ''}" data-hover-paint="${preset.id}">
            <div class="part-head">
              <div class="paint-title">
                <span class="paint-dots">
                  <i style="background:${preset.primaryColor}"></i>
                  <i style="background:${preset.stripeColor}"></i>
                  <i style="background:${preset.accentColor}"></i>
                </span>
                <strong>${preset.name}</strong>
              </div>
              <span class="part-price">${isCurrent ? 'ACTIVE' : `$${preset.cost}`}</span>
            </div>
            <div class="part-foot">
              <span class="part-desc">Full respray + Harare corridor stripe finish</span>
              <button class="part-action-btn ${isCurrent ? 'done' : ''}"
                data-apply-paint="${preset.id}"
                ${isCurrent || !canAfford ? 'disabled' : ''}>
                ${isCurrent ? 'Applied' : canAfford ? 'Respray' : 'Low Cash'}
              </button>
            </div>
          </div>
        `;
      }).join('');
    } else {
      const comps = getComponentsBySlot(this.activeSlot, vehicle.archetypeId);
      optionsHtml = comps
        .map((comp) => {
          const isInstalled = vehicle.installedComponents[this.activeSlot as VehicleComponentSlot] === comp.id;
          const isOwned = vehicle.ownedComponentIds.includes(comp.id);
          const cost = isOwned ? 0 : getComponentTotalCost(comp);
          const canAfford = cash >= cost;
          const repLocked = snap.company.reputation < comp.minReputation && !isOwned;
          const fxTags = formatEffects(comp.effects);

          return `
            <div class="part-card ${isInstalled ? 'installed' : ''}" data-hover-comp="${comp.id}">
              <div class="part-head">
                <strong>${comp.displayName}</strong>
                <span class="part-price">${isInstalled ? 'INSTALLED' : isOwned ? 'OWNED' : `$${cost}`}</span>
              </div>
              <p class="part-desc">${comp.description}</p>
              <div class="part-foot">
                <div class="fx-pills">${fxTags}</div>
                <button class="part-action-btn ${isInstalled ? 'done' : ''}"
                  data-install-comp="${comp.id}"
                  data-testid="install-comp-${comp.id}"
                  ${isInstalled || !canAfford || repLocked ? 'disabled' : ''}>
                  ${
                    isInstalled
                      ? 'Installed'
                      : repLocked
                        ? `Rep ${comp.minReputation}+`
                        : isOwned
                          ? 'Equip'
                          : canAfford
                            ? `Buy $${cost}`
                            : 'Low Cash'
                  }
                </button>
              </div>
            </div>
          `;
        })
        .join('');
    }

    col.innerHTML = `
      <div class="slot-tabs">
        ${SLOT_TABS.map(
          (t) =>
            `<button class="slot-tab ${this.activeSlot === t.key ? 'active' : ''}" data-slot="${t.key}" data-testid="slot-tab-${t.key}">${t.label}</button>`
        ).join('')}
      </div>

      <div class="parts-list">${optionsHtml}</div>

      <div class="garage-service-bar">
        <button class="svc-btn" id="btn-garage-repair" ${repairCost <= 0 || cash < repairCost ? 'disabled' : ''}>
          Repair ${repairCost > 0 ? `$${repairCost}` : '(100%)'}
          ${bonuses.repairDiscountRatio > 0 ? `<em class="disc-tag">-${Math.round(bonuses.repairDiscountRatio * 100)}% Workshop</em>` : ''}
        </button>
        <button class="svc-btn" id="btn-garage-refuel" ${refuelCost <= 0 || cash < refuelCost ? 'disabled' : ''}>
          Refuel ${refuelCost > 0 ? `$${refuelCost}` : '(Full)'}
        </button>
        <button class="svc-btn danger" id="btn-garage-sell" ${snap.fleet.length <= 1 ? 'disabled' : ''}>
          Sell (+$${resaleVal})
        </button>
      </div>
    `;

    // Bind slot tabs
    col.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeSlot = btn.dataset.slot as GarageSlotTab;
        this.hoveredComponentId = null;
        this.hoveredPaintPreset = null;
        this.renderRightPanel();
        this.syncStudioVehicle();
      });
    });

    // Bind component hover preview + install
    col.querySelectorAll<HTMLElement>('[data-hover-comp]').forEach((card) => {
      card.addEventListener('mouseenter', () => {
        this.hoveredComponentId = card.dataset.hoverComp!;
        this.syncStudioVehicle();
      });
      card.addEventListener('mouseleave', () => {
        this.hoveredComponentId = null;
        this.syncStudioVehicle();
      });
    });

    col.querySelectorAll<HTMLButtonElement>('[data-install-comp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const compId = btn.dataset.installComp!;
        const comp = getComponentsBySlot(this.activeSlot as VehicleComponentSlot, vehicle.archetypeId).find(
          (c) => c.id === compId
        );
        this.previewStockComparison = false;
        this.callbacks.onInstallComponent(vehicle.id, compId);
        this.refresh();
        if (comp) {
          this.showFeedback(`Installed ${comp.displayName} on ${vehicle.name}.`);
        }
      });
    });

    // Bind paint hover preview + apply
    col.querySelectorAll<HTMLElement>('[data-hover-paint]').forEach((card) => {
      const preset = PAINT_LIVERY_PRESETS.find((p) => p.id === card.dataset.hoverPaint);
      if (!preset) return;
      card.addEventListener('mouseenter', () => {
        this.hoveredPaintPreset = preset;
        this.syncStudioVehicle();
      });
      card.addEventListener('mouseleave', () => {
        this.hoveredPaintPreset = null;
        this.syncStudioVehicle();
      });
    });

    col.querySelectorAll<HTMLButtonElement>('[data-apply-paint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = PAINT_LIVERY_PRESETS.find((p) => p.id === btn.dataset.applyPaint);
        if (!preset) return;
        this.previewStockComparison = false;
        this.callbacks.onApplyPaint(vehicle.id, preset);
        this.refresh();
        this.showFeedback(`Applied "${preset.name}" livery respray to ${vehicle.name}.`);
      });
    });

    col.querySelector('#btn-garage-repair')?.addEventListener('click', () => {
      this.callbacks.onRepairVehicle(vehicle.id);
      this.refresh();
      this.showFeedback(`${vehicle.name} serviced to 100% mechanical condition.`);
    });
    col.querySelector('#btn-garage-refuel')?.addEventListener('click', () => {
      this.callbacks.onRefuelVehicle(vehicle.id);
      this.refresh();
      this.showFeedback(`${vehicle.name} tank topped up to full capacity.`);
    });
    col.querySelector('#btn-garage-sell')?.addEventListener('click', () => {
      this.callbacks.onSellVehicle(vehicle.id);
      this.render();
    });
  }

  private buildDealershipBodyHtml(snap: SimulationSnapshot): string {
    const models = getPurchasableArchetypes();
    const ownedIds = new Set(snap.routeStates.filter((rs) => rs.owned).map((rs) => rs.routeId));
    const activeRoutes = snap.routes.filter((r) => ownedIds.has(r.id));
    const cash = snap.company.finances.cash;
    const rep = snap.company.reputation;

    return `
      <div class="dealership-grid">
        ${models
          .map((arch) => {
            const minRep = arch.minReputation ?? 0;
            const repLocked = rep < minRep;
            const canAfford = cash >= arch.purchasePrice && !repLocked;
            const fuelEconPct = Math.round(((0.22 - arch.fuelConsumptionLPerKm) / 0.12) * 100);
            const speedPct = Math.round((arch.speedTilesPerSimMin / 0.36) * 100);
            return `
              <article class="dealer-card ${repLocked ? 'is-rep-locked' : ''}" data-testid="dealer-card-${arch.id}">
                <div class="dealer-head">
                  <div class="dealer-head-badges">
                    <span class="gen-pill">${arch.generationTag}</span>
                    <span class="dealer-class-pill">${arch.classRole ?? 'Commuter'}</span>
                  </div>
                  <h3>${arch.displayName}</h3>
                  <p>${arch.subtitle} · ${minRep > 0 ? `Rep ${minRep}+ Showroom Tier` : 'Day-1 Starter Access'}</p>
                </div>
                <div class="dealer-body">
                  <div class="dealer-price-row">
                    <span>Showroom Price</span>
                    <strong>US$${arch.purchasePrice.toLocaleString()}</strong>
                  </div>
                  <div class="dealer-spec-bars">
                    <div class="d-bar-row"><span>Capacity (${arch.passengerCapacity} pax)</span><div class="meter-track"><div class="meter-fill fill-ochre" style="width:${Math.round((arch.passengerCapacity / 20) * 100)}%"></div></div></div>
                    <div class="d-bar-row"><span>Reliability (${Math.round(arch.reliability * 100)}%)</span><div class="meter-track"><div class="meter-fill fill-green" style="width:${Math.round(arch.reliability * 100)}%"></div></div></div>
                    <div class="d-bar-row"><span>Comfort (${Math.round(arch.comfort * 100)}%)</span><div class="meter-track"><div class="meter-fill fill-green" style="width:${Math.round(arch.comfort * 100)}%"></div></div></div>
                    <div class="d-bar-row"><span>Speed &amp; Economy (${(arch.fuelConsumptionLPerKm * 100).toFixed(1)}L/100km)</span><div class="meter-track"><div class="meter-fill fill-ochre" style="width:${Math.min(100, Math.round((speedPct + fuelEconPct) / 2))}%"></div></div></div>
                  </div>
                  <div class="dealer-specs">
                    <div><span>Daily Maint.</span><strong>US$${arch.maintenanceCostPerDay}/d</strong></div>
                    <div><span>Fuel Tank</span><strong>${arch.fuelCapacityLitres} L</strong></div>
                  </div>
                  <label class="dealer-route-label">
                    Custom Fleet Name (Optional)
                    <input type="text" class="dealer-name-input" data-name-for="${arch.id}" data-testid="dealer-name-${arch.id}" maxlength="28" placeholder="e.g. Harare Thunder #${snap.fleet.length + 1}" />
                  </label>
                  <label class="dealer-route-label">
                    Assign Operating Corridor
                    <select class="dealer-route-select" data-route-for="${arch.id}">
                      ${activeRoutes
                        .map((r) => `<option value="${r.id}">${r.name} (US$${r.baseFare.toFixed(2)})</option>`)
                        .join('')}
                    </select>
                  </label>
                  <button class="primary-btn" data-buy-arch="${arch.id}" data-testid="buy-arch-${arch.id}" ${!canAfford ? 'disabled' : ''}>
                    ${
                      repLocked
                        ? `Requires Reputation ${minRep}+`
                        : canAfford
                          ? `Acquire Kombi · US$${arch.purchasePrice.toLocaleString()}`
                          : `Insufficient Funds (US$${arch.purchasePrice.toLocaleString()})`
                    }
                  </button>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  private mountDealershipInteractions(): void {
    this.overlayEl.querySelectorAll<HTMLButtonElement>('[data-buy-arch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const archId = btn.dataset.buyArch as VehicleArchetypeId;
        const arch = getVehicleArchetype(archId);
        const select = this.overlayEl.querySelector<HTMLSelectElement>(
          `[data-route-for="${archId}"]`
        );
        const nameInput = this.overlayEl.querySelector<HTMLInputElement>(
          `[data-name-for="${archId}"]`
        );
        const routeId = select?.value ?? 'mbare-cbd';
        const customName = nameInput?.value?.trim() || undefined;
        this.callbacks.onBuyVehicle(archId, routeId, customName);
        const latest = this.callbacks.getSnapshot().fleet;
        this.selectedVehicleId = latest[latest.length - 1]?.id ?? this.selectedVehicleId;
        this.mode = 'inspect';
        this.feedbackMessage = `New ${customName ?? arch.displayName} acquired and dispatched!`;
        this.render();
      });
    });
  }
}

function formatEffects(fx: ComponentGameplayEffects): string {
  const tags: string[] = [];
  if (fx.speedMultiplier) tags.push(`+${Math.round(fx.speedMultiplier * 100)}% Speed`);
  if (fx.reliabilityBonus) tags.push(`+${Math.round(fx.reliabilityBonus * 100)}% Rel`);
  if (fx.comfortBonus) tags.push(`+${Math.round(fx.comfortBonus * 100)}% Comfort`);
  if (fx.wearReduction) tags.push(`-${Math.round(fx.wearReduction * 100)}% Wear`);
  if (fx.revenueBonus) tags.push(`+${Math.round(fx.revenueBonus * 100)}% Rev`);
  if (fx.capacityBonus) tags.push(`+${fx.capacityBonus} Seat`);
  if (fx.fuelEfficiencyDelta) tags.push(`${Math.round(fx.fuelEfficiencyDelta * 100)}% Fuel`);
  if (tags.length === 0) tags.push('Factory Spec');
  return tags.map((t) => `<span class="fx-pill">${t}</span>`).join('');
}
