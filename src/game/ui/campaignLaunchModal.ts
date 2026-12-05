import type { SaveSlotId, SaveSlotSummary } from '../persistence/storage';
import type { OperatorOriginId } from '../simulation/types';

/**
 * KE-UX1 Game-First Opening & Campaign Slot Selector
 * --------------------------------------------------
 * Gets a brand-new player from launch to active Harare gameplay in under 30 seconds:
 *   - Zero opening narrative paragraphs (lore lives in the optional Story Journal)
 *   - Simple company name + 3 compact visual background cards with clear stat trade-offs
 *   - Compact 1-row save slot selector with overwrite safety
 *   - One unmistakable primary action in the lower-thumb zone on mobile
 */

export interface NewCampaignConfig {
  companyName: string;
  originId: OperatorOriginId;
  slotId: SaveSlotId;
}

export interface CampaignLaunchCallbacks {
  onStartFreshCampaign: (config: NewCampaignConfig) => Promise<void>;
  onLoadExistingSlot: (slotId: SaveSlotId) => Promise<void>;
  onOpenCloudSignIn: () => void;
  onClose?: () => void;
}

const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');

function escHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const ORIGINS: readonly {
  id: OperatorOriginId;
  title: string;
  tag: string;
  image: string;
  mediaPos: string;
  mediaSize: string;
  cashLabel: string;
  cashPct: number;
  conditionLabel: string;
  conditionPct: number;
  bonusLabel: string;
}[] = [
  {
    id: 'rank_protege',
    title: 'Rank Connections',
    tag: 'Balanced',
    image: `${BASE}media/harare-rank-closeup.jpg`,
    mediaPos: '15% 58%',
    mediaSize: '185%',
    cashLabel: '$1,450',
    cashPct: 74,
    conditionLabel: '72%',
    conditionPct: 72,
    bonusLabel: '+Rank Rep',
  },
  {
    id: 'mechanic_protege',
    title: 'Workshop Trained',
    tag: 'Tuned H100',
    image: `${BASE}media/fleet-trio-blender.jpg`,
    mediaPos: '50% 55%',
    mediaSize: 'cover',
    cashLabel: '$1,250',
    cashPct: 64,
    conditionLabel: '80%',
    conditionPct: 80,
    bonusLabel: '+Workshop',
  },
  {
    id: 'savings_hustler',
    title: 'Saved Capital',
    tag: 'Extra Cash',
    image: `${BASE}media/harare-ops.jpg`,
    mediaPos: '82% 62%',
    mediaSize: '185%',
    cashLabel: '$1,950',
    cashPct: 100,
    conditionLabel: '66%',
    conditionPct: 66,
    bonusLabel: '+Cash Float',
  },
];

export class CampaignLaunchModal {
  private readonly root: HTMLDivElement;
  private readonly callbacks: CampaignLaunchCallbacks;
  private selectedOrigin: OperatorOriginId = 'rank_protege';
  private selectedSlot: SaveSlotId = 'slot-1';
  private slots: SaveSlotSummary[] = [];
  private isFreshDeviceMode = true;
  private pendingOverwriteConfirm = false;

  constructor(container: HTMLElement, callbacks: CampaignLaunchCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'campaign-launch-modal';
    this.root.className = 'campaign-launch-backdrop hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'Kombi Empire Campaign Launch');
    container.appendChild(this.root);

    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLElement>('[data-cl-action]');
      if (!btn) return;
      const action = btn.dataset.clAction;
      if (action === 'select-origin') {
        const oid = btn.dataset.originId as OperatorOriginId | undefined;
        if (oid) {
          this.selectedOrigin = oid;
          this.pendingOverwriteConfirm = false;
          this.render();
        }
      } else if (action === 'select-slot') {
        const sid = btn.dataset.slotId as SaveSlotId | undefined;
        if (sid) {
          this.selectedSlot = sid;
          this.pendingOverwriteConfirm = false;
          this.render();
        }
      } else if (action === 'continue-slot') {
        const sid = btn.dataset.slotId as SaveSlotId | undefined;
        if (sid) {
          void this.callbacks.onLoadExistingSlot(sid);
          this.close();
        }
      } else if (action === 'cloud-signin') {
        this.callbacks.onOpenCloudSignIn();
      } else if (action === 'close') {
        this.close();
        this.callbacks.onClose?.();
      } else if (action === 'start-campaign') {
        const slotMeta = this.slots.find((s) => s.slotId === this.selectedSlot);
        if (slotMeta?.exists && !this.pendingOverwriteConfirm) {
          this.pendingOverwriteConfirm = true;
          this.render();
          return;
        }
        const nameInput = this.root.querySelector<HTMLInputElement>('[data-cl="company-name"]');
        const companyName = (nameInput?.value ?? '').trim() || 'Sunbeam Commuters';
        void this.callbacks.onStartFreshCampaign({
          companyName,
          originId: this.selectedOrigin,
          slotId: this.selectedSlot,
        });
        this.close();
      }
    });
  }

  public open(slots: SaveSlotSummary[], isFreshDevice: boolean): void {
    this.slots = slots;
    this.isFreshDeviceMode = isFreshDevice;
    this.pendingOverwriteConfirm = false;
    // Prefer first empty campaign slot (slot-1..3) so we never nudge players to overwrite
    const campaignSlots = slots.filter((s) => s.slotId !== 'autosave');
    const firstEmpty = campaignSlots.find((s) => !s.exists);
    this.selectedSlot = firstEmpty ? firstEmpty.slotId : 'slot-1';
    this.render();
    this.root.classList.remove('hidden');
  }

  public close(): void {
    this.root.classList.add('hidden');
  }

  public isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  private render(): void {
    const campaignSlots = this.slots.filter((s) => s.slotId !== 'autosave');
    const existingSaves = this.slots.filter((s) => s.exists);
    const chosenSlotMeta = campaignSlots.find((s) => s.slotId === this.selectedSlot);
    const prevName =
      this.root.querySelector<HTMLInputElement>('[data-cl="company-name"]')?.value ??
      'Sunbeam Commuters';

    this.root.innerHTML = `
      <div class="cl-card" data-testid="campaign-launch-card">
        <div class="cl-header">
          <div class="cl-brand-row">
            <h1 class="cl-title">KOMBI EMPIRE</h1>
            <span class="cl-kicker">HARARE · 06:00 AM</span>
          </div>
          ${
            !this.isFreshDeviceMode
              ? `<button type="button" class="cl-close-btn" data-cl-action="close" aria-label="Return to current game">✕</button>`
              : ''
          }
        </div>

        ${
          existingSaves.length > 0 && !this.isFreshDeviceMode
            ? `
          <div class="cl-existing-strip">
            <div class="cl-label">CONTINUE</div>
            <div class="cl-existing-row">
              ${existingSaves
                .map(
                  (s) => `
                <button type="button" class="cl-existing-chip" data-cl-action="continue-slot" data-slot-id="${s.slotId}">
                  <strong>${escHtml(s.companyName ?? s.label)}</strong>
                  <span>Day ${s.day ?? 1} · $${Math.round(s.cash ?? 0).toLocaleString()}</span>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }

        <div class="cl-name-row">
          <label class="cl-label" for="cl-company-input">COMPANY NAME</label>
          <input
            id="cl-company-input"
            class="cl-input"
            type="text"
            maxlength="32"
            data-cl="company-name"
            data-testid="input-company-name"
            value="${prevName.replace(/"/g, '&quot;')}"
            placeholder="Sunbeam Commuters"
          />
        </div>

        <div class="cl-origins-wrap">
          <div class="cl-label">STARTING BACKGROUND</div>
          <div class="cl-origins" role="radiogroup" aria-label="Starting background">
            ${ORIGINS.map(
              (o) => `
              <button
                type="button"
                class="cl-origin-card ${this.selectedOrigin === o.id ? 'selected' : ''}"
                data-cl-action="select-origin"
                data-origin-id="${o.id}"
                data-testid="origin-${o.id}"
                aria-pressed="${this.selectedOrigin === o.id}"
              >
                <div class="cl-origin-media" style="background-image:url('${o.image}');background-position:${o.mediaPos};background-size:${o.mediaSize}">
                  <span class="cl-origin-badge">${o.tag}</span>
                </div>
                <div class="cl-origin-body">
                  <strong class="cl-origin-title">${o.title}</strong>
                  <div class="cl-stat-row">
                    <span>Cash</span>
                    <b>${o.cashLabel}</b>
                  </div>
                  <div class="cl-stat-bar"><span style="width:${o.cashPct}%"></span></div>
                  <div class="cl-stat-row">
                    <span>Kombi</span>
                    <b>${o.conditionLabel}</b>
                  </div>
                  <div class="cl-stat-bar cl-stat-bar--cond"><span style="width:${o.conditionPct}%"></span></div>
                  <div class="cl-origin-bonus">${o.bonusLabel}</div>
                </div>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <div class="cl-slot-strip">
          <span class="cl-label cl-label--inline">SAVE SLOT</span>
          <div class="cl-slots">
            ${campaignSlots
              .map((s) => {
                const selected = this.selectedSlot === s.slotId;
                return `
                <button
                  type="button"
                  class="cl-slot-btn ${selected ? 'selected' : ''} ${s.exists ? 'occupied' : ''}"
                  data-cl-action="select-slot"
                  data-slot-id="${s.slotId}"
                  data-testid="cl-slot-${s.slotId}"
                >
                  <strong>${s.label}</strong>
                  <span>${s.exists ? `Day ${s.day ?? 1}` : 'Empty'}</span>
                </button>
              `;
              })
              .join('')}
          </div>
        </div>

        ${
          this.pendingOverwriteConfirm && chosenSlotMeta?.exists
            ? `<div class="cl-warn-box" data-testid="cl-overwrite-warning">
                <strong>Overwrite ${escHtml(chosenSlotMeta.label)} (${escHtml(chosenSlotMeta.companyName ?? '')}, Day ${chosenSlotMeta.day})?</strong>
                <span>A backup is kept. Tap again to confirm.</span>
              </div>`
            : ''
        }

        <div class="cl-cta-stack">
          <button
            type="button"
            class="cl-primary-btn"
            data-cl-action="start-campaign"
            data-testid="btn-start-fresh-campaign"
          >
            ${this.pendingOverwriteConfirm ? 'CONFIRM OVERWRITE →' : 'START SHIFT →'}
          </button>
          <button
            type="button"
            class="cl-secondary-btn"
            data-cl-action="cloud-signin"
            data-testid="btn-cl-cloud-signin"
          >
            Sign In (Cloud Save)
          </button>
        </div>
      </div>
    `;
  }
}
