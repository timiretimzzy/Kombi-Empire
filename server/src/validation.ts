const VALID_SLOT_IDS = new Set(['autosave', 'slot-1', 'slot-2', 'slot-3']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 254) return null;
  if (!EMAIL_REGEX.test(trimmed)) return null;
  return trimmed;
}

export function validatePassword(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Password is required.' };
  }
  if (raw.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  if (raw.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  const hasLetter = /[A-Za-z]/.test(raw);
  const hasDigitOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(raw);
  if (!hasLetter || !hasDigitOrSymbol) {
    return {
      ok: false,
      error: 'Password must include at least one letter and one number or symbol.',
    };
  }
  return { ok: true, value: raw };
}

export function normalizeDisplayName(raw: unknown, fallbackEmail: string): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().replace(/\s+/g, ' ').slice(0, 48);
    if (clean.length >= 2) return clean;
  }
  const prefix = fallbackEmail.split('@')[0]?.slice(0, 28) || 'Harare Operator';
  return prefix;
}

export function validateSlotId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return VALID_SLOT_IDS.has(raw) ? raw : null;
}

export interface ValidatedSavePayload {
  schemaVersion: number;
  payload: Record<string, unknown>;
  payloadBytes: number;
  gameDay: number;
  companyName: string;
  cash: number;
  fleetCount: number;
}

export function validateSavePayload(
  rawPayload: unknown,
  maxBytes: number
): { ok: true; data: ValidatedSavePayload } | { ok: false; error: string; status: number } {
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return { ok: false, error: 'Save payload must be a valid JSON object.', status: 400 };
  }

  const serialized = JSON.stringify(rawPayload);
  const payloadBytes = Buffer.byteLength(serialized, 'utf8');
  if (payloadBytes > maxBytes) {
    return {
      ok: false,
      error: `Save payload exceeds maximum allowed size (${Math.round(maxBytes / 1024)} KB).`,
      status: 413,
    };
  }

  const rec = rawPayload as Record<string, unknown>;
  const schemaVersion = Number(rec.schemaVersion);
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1 || schemaVersion > 50) {
    return { ok: false, error: 'Invalid or unsupported save schemaVersion.', status: 400 };
  }

  const clock = rec.clock as Record<string, unknown> | undefined;
  const company = rec.company as Record<string, unknown> | undefined;
  const finances = company?.finances as Record<string, unknown> | undefined;
  const fleet = rec.fleet;

  if (!clock || typeof clock.day !== 'number' || !company || !finances || !Array.isArray(fleet)) {
    return {
      ok: false,
      error: 'Save payload is missing required Kombi Empire simulation fields (clock, company, fleet).',
      status: 400,
    };
  }

  const gameDay = Math.max(1, Math.floor(clock.day));
  const companyName =
    typeof company.name === 'string' && company.name.trim().length > 0
      ? company.name.trim().slice(0, 64)
      : 'Harare Commuter Lines';
  const cash = Number.isFinite(Number(finances.cash)) ? Number(finances.cash) : 0;
  const fleetCount = fleet.length;

  return {
    ok: true,
    data: {
      schemaVersion,
      payload: rec,
      payloadBytes,
      gameDay,
      companyName,
      cash,
      fleetCount,
    },
  };
}

export function deriveDeviceLabel(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  const os = ua.includes('iphone') || ua.includes('ipad')
    ? 'iOS'
    : ua.includes('android')
      ? 'Android'
      : ua.includes('windows')
        ? 'Windows'
        : ua.includes('mac os')
          ? 'macOS'
          : ua.includes('linux')
            ? 'Linux'
            : 'Device';
  const browser = ua.includes('firefox')
    ? 'Firefox'
    : ua.includes('edg/')
      ? 'Edge'
      : ua.includes('chrome')
        ? 'Chrome'
        : ua.includes('safari')
          ? 'Safari'
          : 'Browser';
  return `${os} · ${browser}`;
}
