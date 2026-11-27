/**
 * Kombi Empire — Browser-Only Driving UI Preferences (KE-PLAY1 / Lane D)
 * ----------------------------------------------------------------------
 * UI state only: minimap orientation and the last chosen assist presentation.
 * The authoritative assist physics settings live in `DrivingSession` and are
 * sanitized by `sanitizeDrivingAssistSettings()`; this module merely remembers
 * what the player picked so the HUD can restore it on the next visit.
 *
 * No simulation / driving / world imports. No randomness. Defensive localStorage.
 */

export type MinimapMode = 'heading_up' | 'north_up';
export type AssistModePreference = 'assisted' | 'standard';

export interface DrivingPreferences {
  minimapMode: MinimapMode;
  assistMode: AssistModePreference;
  steeringSensitivity: number;
}

const STORAGE_KEY = 'kombi-empire:driving-preferences:v1';

export const DEFAULT_DRIVING_PREFERENCES: Readonly<DrivingPreferences> = Object.freeze({
  minimapMode: 'heading_up',
  assistMode: 'assisted',
  steeringSensitivity: 1.0,
});

function sanitize(raw: unknown): DrivingPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DRIVING_PREFERENCES };
  const candidate = raw as Partial<DrivingPreferences>;

  const minimapMode: MinimapMode =
    candidate.minimapMode === 'north_up' ? 'north_up' : 'heading_up';
  const assistMode: AssistModePreference =
    candidate.assistMode === 'standard' ? 'standard' : 'assisted';

  const sensitivityRaw = Number(candidate.steeringSensitivity);
  const steeringSensitivity = Number.isFinite(sensitivityRaw)
    ? Math.max(0.6, Math.min(1.4, Number(sensitivityRaw.toFixed(2))))
    : DEFAULT_DRIVING_PREFERENCES.steeringSensitivity;

  return { minimapMode, assistMode, steeringSensitivity };
}

function readStorage(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Loads persisted UI preferences, falling back to defaults on any storage/JSON fault. */
export function loadDrivingPreferences(): DrivingPreferences {
  const raw = readStorage();
  if (!raw) return { ...DEFAULT_DRIVING_PREFERENCES };
  try {
    return sanitize(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_DRIVING_PREFERENCES };
  }
}

/** Merges a patch into the stored preferences and returns the sanitized result. */
export function saveDrivingPreferences(patch: Partial<DrivingPreferences>): DrivingPreferences {
  const next = sanitize({ ...loadDrivingPreferences(), ...patch });
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Storage may be unavailable (private mode / quota). UI still works in-memory.
  }
  return next;
}
