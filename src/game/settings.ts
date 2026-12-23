import { storage } from './platform';

export interface UserSettings {
  musicVol: number;
  sfxVol: number;
  muted: boolean;
  shadows: boolean;
  tutorialDone: boolean;
}

const SETTINGS_KEY = 'tinycolony.settings.v1';

export const settings: UserSettings = {
  musicVol: 0.5,
  sfxVol: 0.85,
  muted: false,
  shadows: true,
  tutorialDone: false,
};

export function loadSettings(): UserSettings {
  try {
    const legacyMute = storage.getItem('tinycolony.mute') === '1';
    if (legacyMute) settings.muted = true;

    const raw = storage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserSettings>;
      if (typeof parsed.musicVol === 'number' && Number.isFinite(parsed.musicVol)) {
        settings.musicVol = Math.min(1, Math.max(0, parsed.musicVol));
      }
      if (typeof parsed.sfxVol === 'number' && Number.isFinite(parsed.sfxVol)) {
        settings.sfxVol = Math.min(1, Math.max(0, parsed.sfxVol));
      }
      if (typeof parsed.muted === 'boolean') settings.muted = parsed.muted;
      if (typeof parsed.shadows === 'boolean') settings.shadows = parsed.shadows;
      if (typeof parsed.tutorialDone === 'boolean') {
        settings.tutorialDone = parsed.tutorialDone;
      }
    }
  } catch {
    /* ignore storage failures in private iframes */
  }
  return settings;
}

export function saveSettings(): void {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    storage.setItem('tinycolony.mute', settings.muted ? '1' : '0');
  } catch {
    /* ignore */
  }
}
