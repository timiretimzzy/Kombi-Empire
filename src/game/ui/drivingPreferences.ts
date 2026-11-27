import {
  DEFAULT_DRIVING_ASSIST_SETTINGS,
  sanitizeDrivingAssistSettings,
  type DrivingAssistSettings,
} from '../driving/vehiclePhysics';

/**
 * Persisted Browser Preferences for Driving Assist & Minimap Orientation (KE-PLAY1)
 * Lives strictly in the UI layer so `src/game/driving/` stays 100% pure TypeScript.
 */

export type MinimapOrientationMode = 'heading_up' | 'north_up';

export interface DrivingUiPreferences extends DrivingAssistSettings {
  minimapMode: MinimapOrientationMode;
}

const STORAGE_KEY = 'kombi_empire_driving_prefs_v1';

export const DEFAULT_DRIVING_UI_PREFS: DrivingUiPreferences = {
  ...DEFAULT_DRIVING_ASSIST_SETTINGS,
  minimapMode: 'heading_up',
};

export function loadDrivingUiPreferences(): DrivingUiPreferences {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DrivingUiPreferences>;
        const clean = sanitizeDrivingAssistSettings(parsed);
        return {
          ...clean,
          minimapMode: parsed.minimapMode === 'north_up' ? 'north_up' : 'heading_up',
        };
      }
    }
  } catch {
    // Ignore restricted storage contexts
  }
  return { ...DEFAULT_DRIVING_UI_PREFS };
}

export function saveDrivingUiPreferences(prefs: DrivingUiPreferences): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    // Ignore restricted storage contexts
  }
}
