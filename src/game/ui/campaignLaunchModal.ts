import type { SaveSlotId, SaveSlotSummary } from '../persistence/storage';
import type { OperatorOriginId } from '../simulation/types';

/**
 * KE-BETA1 First-Launch Opening Experience & Campaign Slot Manager
 * ----------------------------------------------------------------
 * Presents a deliberate, story-grounded Zimbabwean opening on any brand-new device:
 *   - 06:00 AM Harare Central Rank narrative hook (Uncle Tendai's 1998 HiAce H100 keys)
 *   - Company naming + 3 Operator Origin backgrounds with real gameplay trade-offs
 *   - Campaign Save Slot selector (Slot 1 / Slot 2 / Slot 3) with explicit overwrite
 *     confirmation so existing campaigns can NEVER be accidentally destroyed!
 *   - Cloud Account Sign-In shortcut for returning players switching to a new device!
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

const ORIGINS: readonly {
  id: OperatorOriginId;
  title: string;
  badge: string;
  mentor: string;
  summary: string;
  stats: string;
}[] = [
  {
    id: 'rank_protege',
    title: 'Rank Marshal’s Protégé',
    badge: 'BALANCED START',
    mentor: 'Backed by Auntie Mai Rudo',
    summary:
      'You grew up helping Uncle Tendai organize queues at Bay 1. Commuters recognize your face and Mai Rudo vouches for your integrity.',
    stats: 'US$1,450 float · H100 72% cond · 42 Rep · +Mai Rudo Trust',
  },
  {
    id: 'mechanic_protege',
    title: 'Tee’s Workshop Apprentice',
    badge: 'MECHANICAL EDGE',
    mentor: 'Trained with Tee Moyo',
    summary:
      'You spent two years under hi-roof gearboxes in Southerton. Your H100 starts freshly tuned, though working cash is tighter.',
    stats: 'US$1,250 float · H100 80% cond · 40 Rep · +14 Tee Moyo Trust',
  },
  {
    id: 'savings_hustler',
    title: 'Disciplined Market Saver',
    badge: 'CAPITAL CUSHION',
    mentor: 'Advised by Chipo Dube',
    summary:
      'You scraped together extra startup capital before taking the keys. More breathing room for licenses, on a rougher H100.',
    stats: 'US$1,950 float · H100 66% cond · 36 Rep · +12 Chipo Trust',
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
    // Prefer first empty campaign slot (slot-1..3) so we never nudge players to overwrite!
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
          <div>
            <div class="cl-kicker">HARARE, ZIMBABWE · 06:00 AM · CLOSED BETA</div>
            <h1 class="cl-title">KOMBI EMPIRE</h1>
            <p class="cl-premise">
              Auntie Mai Rudo drops Uncle Tendai’s worn <strong>1998 Toyota HiAce H100</strong> keys into your palm at Bay 1.
              One kombi. One Mbare–CBD permit. Tight working capital. Every fare, repair, driver shift, and real Harare street you drive decides whether you survive the month — or build an empire across all 16 districts.
            </p>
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
            <div class="cl-label">EXISTING CAMPAIGNS ON THIS DEVICE (SAFE — CLICK TO LOAD)</div>
            <div class="cl-existing-row">
              ${existingSaves
                .map(
                  (s) => `
                <button type="button" class="cl-existing-chip" data-cl-action="continue-slot" data-slot-id="${s.slotId}">
                  <strong>${s.companyName ?? s.label}</strong>
                  <span>${s.label} · Day ${s.day ?? 1} · US$${Math.round(s.cash ?? 0).toLocaleString()} · ${s.fleetCount ?? 1} kombi(s)</span>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }

        <div class="cl-grid">
          <div class="cl-section">
            <label class="cl-label" for="cl-company-input">1. NAME YOUR HARARE TRANSPORT COMPANY</label>
            <input
              id="cl-company-input"
              class="cl-input"
              type="text"
              maxlength="32"
              data-cl="company-name"
              data-testid="input-company-name"
              value="${prevName.replace(/"/g, '&quot;')}"
              placeholder="e.g. Sunbeam Commuters"
            />

            <div class="cl-label" style="margin-top: 14px;">2. CHOOSE YOUR STARTING BACKGROUND</div>
            <div class="cl-origins">
              ${ORIGINS.map(
                (o) => `
                <button
                  type="button"
                  class="cl-origin-card ${this.selectedOrigin === o.id ? 'selected' : ''}"
                  data-cl-action="select-origin"
                  data-origin-id="${o.id}"
                  data-testid="origin-${o.id}"
                >
                  <div class="cl-origin-top">
                    <strong>${o.title}</strong>
                    <span class="cl-origin-badge">${o.badge}</span>
                  </div>
                  <div class="cl-origin-mentor">${o.mentor}</div>
                  <p>${o.summary}</p>
                  <div class="cl-origin-stats">${o.stats}</div>
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div class="cl-section cl-right-col">
            <div class="cl-label">3. CHOOSE CAMPAIGN SAVE SLOT</div>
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
                    <div class="cl-slot-head">
                      <strong>${s.label}</strong>
                      <span>${s.exists ? `OCCUPIED · Day ${s.day ?? 1}` : 'EMPTY SLOT'}</span>
                    </div>
                    <small>${
                      s.exists
                        ? `${s.companyName ?? 'Saved Company'} · US$${Math.round(s.cash ?? 0).toLocaleString()} · ${s.fleetCount ?? 1} kombi(s)`
                        : 'Clean fresh start — zero inherited progress'
                    }</small>
                  </button>
                `;
                })
                .join('')}
            </div>

            <div class="cl-start-summary">
              <div class="cl-label">DAY 1 STARTING REALITY (NO HANDOUTS)</div>
              <ul>
                <li><b>1 Kombi:</b> 1998 Toyota HiAce H100 ("First Light")</li>
                <li><b>1 Route:</b> Mbare Musika ↔ Harare CBD (Bay 1)</li>
                <li><b>1 Crew:</b> Driver Tendai & Conductor Farai (US$36/day)</li>
                <li><b>Goal 1:</b> Run Bay 1 or take the wheel yourself to earn your 2nd corridor!</li>
              </ul>
            </div>

            ${
              this.pendingOverwriteConfirm && chosenSlotMeta?.exists
                ? `<div class="cl-warn-box" data-testid="cl-overwrite-warning">
                    <strong>Confirm Overwrite of ${chosenSlotMeta.label}?</strong>
                    <span>"${chosenSlotMeta.companyName}" (Day ${chosenSlotMeta.day}) will be backed up to recovery storage and replaced with your new campaign. Click again to confirm.</span>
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
                ${
                  this.pendingOverwriteConfirm
                    ? 'CONFIRM & START NEW CAMPAIGN →'
                    : 'TAKE THE KEYS & START DAY 1 →'
                }
              </button>
              <button
                type="button"
                class="cl-secondary-btn"
                data-cl-action="cloud-signin"
                data-testid="btn-cl-cloud-signin"
              >
                Returning Operator? Sign In to Restore Cloud Save
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}
