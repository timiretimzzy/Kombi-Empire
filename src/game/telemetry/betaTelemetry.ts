/**
 * Kombi Empire — Privacy-Respectful Opt-In Beta Telemetry & Diagnostics (`KE-BETA4`)
 * ----------------------------------------------------------------------------------
 * Strict privacy & architectural boundaries:
 * 1. OPT-IN ONLY: Recording is DISABLED by default (`consentGranted = false`) until
 *    the player explicitly enables beta diagnostics in Settings / Account.
 * 2. ZERO PII / ZERO SECRETS: Never captures emails, passwords, tokens, raw chat,
 *    or local file paths. Uses a rotating pseudonymous session ID (`ke_sess_*`).
 * 3. NON-AUTHORITATIVE: Read-only gameplay observer — never mutates simulation state.
 * 4. OFFLINE-SAFE: Queues up to 250 deduplicated events locally in `localStorage` and
 *    allows 1-click JSON export or optional attachment to a player bug report.
 */

export type BetaTelemetryEventType =
  | 'campaign_started'
  | 'first_journey'
  | 'first_income'
  | 'first_vehicle_purchased'
  | 'first_route_unlocked'
  | 'mission_started'
  | 'mission_completed'
  | 'mission_failed'
  | 'chapter_completed'
  | 'story_choice_selected'
  | 'save_created'
  | 'save_restored'
  | 'sync_failed'
  | 'mode_switched'
  | 'graphics_quality_changed'
  | 'campaign_completed';

export interface BetaTelemetryEvent {
  id: string;
  ts: string;
  sessionId: string;
  type: BetaTelemetryEventType;
  meta: Record<string, string | number | boolean>;
}

export interface BetaTelemetryStorageState {
  consentGranted: boolean;
  sessionId: string;
  gameVersion: string;
  events: BetaTelemetryEvent[];
  milestonesRecorded: string[];
}

export interface DiagnosticBundle {
  schema: 'kombi-empire-diagnostic-v1';
  exportedAtIso: string;
  gameVersion: string;
  sessionId: string;
  consentGranted: boolean;
  environment: {
    viewport: string;
    devicePixelRatio: number;
    graphicsPreset: string;
  };
  summary: {
    eventCount: number;
    milestonesRecorded: string[];
    companyDay?: number;
    fleetCount?: number;
    reputation?: number;
    storyChapter?: number;
    activeMode?: 'management' | 'driving';
  };
  recentEvents: BetaTelemetryEvent[];
}

const TELEMETRY_STORAGE_KEY = 'kombi_empire_beta_telemetry_v1';
const MAX_QUEUED_EVENTS = 250;
export const RC_GAME_VERSION = '0.9.0-rc.2';

function generatePseudoSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36).slice(-5);
  return `ke_sess_${stamp}_${rand}`;
}

function sanitizeMeta(
  raw?: Record<string, string | number | boolean | null | undefined>
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!raw) return out;
  const blockedKeyPattern = /(email|password|token|secret|cookie|auth|phone|address|name)/i;
  for (const [k, v] of Object.entries(raw)) {
    if (blockedKeyPattern.test(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = Number(v.toFixed(3));
    } else if (typeof v === 'boolean') {
      out[k] = v;
    } else if (typeof v === 'string') {
      out[k] = v.slice(0, 80);
    }
  }
  return out;
}

export class BetaTelemetryManager {
  private state: BetaTelemetryStorageState;
  private readonly storage: Storage | null;

  constructor(storage?: Storage | null) {
    this.storage =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined' && window.localStorage
          ? window.localStorage
          : null;
    this.state = this.loadState();
  }

  private loadState(): BetaTelemetryStorageState {
    const fallback: BetaTelemetryStorageState = {
      consentGranted: false,
      sessionId: generatePseudoSessionId(),
      gameVersion: RC_GAME_VERSION,
      events: [],
      milestonesRecorded: [],
    };
    if (!this.storage) return fallback;
    try {
      const raw = this.storage.getItem(TELEMETRY_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<BetaTelemetryStorageState>;
      return {
        consentGranted: Boolean(parsed.consentGranted),
        sessionId:
          typeof parsed.sessionId === 'string' && parsed.sessionId.startsWith('ke_sess_')
            ? parsed.sessionId
            : generatePseudoSessionId(),
        gameVersion: RC_GAME_VERSION,
        events: Array.isArray(parsed.events) ? parsed.events.slice(-MAX_QUEUED_EVENTS) : [],
        milestonesRecorded: Array.isArray(parsed.milestonesRecorded)
          ? parsed.milestonesRecorded.slice(0, 64)
          : [],
      };
    } catch {
      return fallback;
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(TELEMETRY_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Never interfere with gameplay or throw on storage quota limits!
    }
  }

  public isConsentGranted(): boolean {
    return this.state.consentGranted;
  }

  public setConsent(granted: boolean): void {
    this.state.consentGranted = granted;
    if (!granted) {
      // Immediately clear queued events and rotate session ID when opting out
      this.state.events = [];
      this.state.milestonesRecorded = [];
      this.state.sessionId = generatePseudoSessionId();
    }
    this.persist();
  }

  public getSessionId(): string {
    return this.state.sessionId;
  }

  public getEvents(): readonly BetaTelemetryEvent[] {
    return this.state.events;
  }

  public getEventCount(): number {
    return this.state.events.length;
  }

  /**
   * Records a sanitized gameplay event ONLY when opt-in consent is granted.
   * Optional `onceKey` prevents duplicate firing for first-time milestones.
   */
  public recordEvent(
    type: BetaTelemetryEventType,
    meta?: Record<string, string | number | boolean | null | undefined>,
    onceKey?: string
  ): boolean {
    if (!this.state.consentGranted) return false;
    if (onceKey && this.state.milestonesRecorded.includes(onceKey)) {
      return false;
    }
    if (onceKey) {
      this.state.milestonesRecorded.push(onceKey);
    }
    const ev: BetaTelemetryEvent = {
      id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      ts: new Date().toISOString(),
      sessionId: this.state.sessionId,
      type,
      meta: sanitizeMeta(meta),
    };
    this.state.events.push(ev);
    if (this.state.events.length > MAX_QUEUED_EVENTS) {
      this.state.events.splice(0, this.state.events.length - MAX_QUEUED_EVENTS);
    }
    this.persist();
    return true;
  }

  public clearAllData(): void {
    this.state.events = [];
    this.state.milestonesRecorded = [];
    this.state.sessionId = generatePseudoSessionId();
    this.persist();
  }

  public buildDiagnosticBundle(extra?: {
    graphicsPreset?: string;
    companyDay?: number;
    fleetCount?: number;
    reputation?: number;
    storyChapter?: number;
    activeMode?: 'management' | 'driving';
  }): DiagnosticBundle {
    const viewport =
      typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'headless';
    const dpr = typeof window !== 'undefined' ? Number((window.devicePixelRatio || 1).toFixed(2)) : 1;

    return {
      schema: 'kombi-empire-diagnostic-v1',
      exportedAtIso: new Date().toISOString(),
      gameVersion: RC_GAME_VERSION,
      sessionId: this.state.sessionId,
      consentGranted: this.state.consentGranted,
      environment: {
        viewport,
        devicePixelRatio: dpr,
        graphicsPreset: extra?.graphicsPreset ?? 'balanced',
      },
      summary: {
        eventCount: this.state.events.length,
        milestonesRecorded: [...this.state.milestonesRecorded],
        companyDay: extra?.companyDay,
        fleetCount: extra?.fleetCount,
        reputation: extra?.reputation,
        storyChapter: extra?.storyChapter,
        activeMode: extra?.activeMode,
      },
      recentEvents: this.state.consentGranted ? this.state.events.slice(-60) : [],
    };
  }
}
