// CrazyGames SDK v3 bridge for Full Launch (with graceful standalone / local fallback).
// Implements: init, game lifecycle, happytime, settings sync (muteAudio priority),
// Data Module cloud saves, and Ad Module (midgame + rewarded) with adblock resilience.

interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown, errorData?: unknown) => void;
}

interface CrazyGamesSDK {
  environment?: 'local' | 'crazygames' | 'disabled';
  init?: () => Promise<void>;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    settings?: CrazyGamesSettings;
    setGameContext?: (context: Record<string, string | number | boolean>) => void;
    addSettingsChangeListener?: (cb: (s: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (cb: (s: CrazyGamesSettings) => void) => void;
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
    clear?: () => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks: CrazyGamesAdCallbacks) => void;
    hasAdblock?: () => Promise<boolean>;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
  }
}

let sdkMuted = false;
let adMuted = false;
let adActive = false;
let initPromise: Promise<void> | null = null;
let sdkReady = false;
let dataReady = false;
let adblockDetected = false;
let activeGameplay = false;
let pendingLoadingStart = false;
let pendingLoadingStop = false;
let pendingGameContext: Record<string, string | number | boolean> | null = null;
let lastMidgameAt = 0;

const muteListeners = new Set<(muted: boolean) => void>();
const adStateListeners = new Set<(playing: boolean) => void>();

try {
  const params = new URLSearchParams(window.location.search);
  if (params.get('muteAudio') === 'true') {
    sdkMuted = true;
  }
} catch {
  /* ignore */
}

function getEffectivePlatformMuted(): boolean {
  return sdkMuted || adMuted;
}

function emitMute() {
  const muted = getEffectivePlatformMuted();
  for (const cb of muteListeners) cb(muted);
}

function emitAdState(playing: boolean) {
  for (const cb of adStateListeners) cb(playing);
}

const onSdkSettings = (s: CrazyGamesSettings) => {
  if (typeof s?.muteAudio === 'boolean' && s.muteAudio !== sdkMuted) {
    sdkMuted = s.muteAudio;
    emitMute();
  }
};

function canUseDataModule(): boolean {
  if (!sdkReady || !dataReady) return false;
  const data = window.CrazyGames?.SDK?.data;
  return Boolean(data && typeof data.getItem === 'function' && typeof data.setItem === 'function');
}

export function initPlatform(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const sdk = window.CrazyGames?.SDK;
    if (!sdk) return;
    try {
      if (typeof sdk.init === 'function') {
        await sdk.init();
      }
      sdkReady = true;

      if (typeof sdk.game?.settings?.muteAudio === 'boolean') {
        sdkMuted = sdk.game.settings.muteAudio;
        emitMute();
      }
      sdk.game?.addSettingsChangeListener?.(onSdkSettings);

      // Probe Data Module once so we know if portal progress-save toggle is enabled.
      if (sdk.data && typeof sdk.data.getItem === 'function') {
        try {
          sdk.data.getItem('__tc_probe');
          dataReady = true;
        } catch {
          dataReady = false;
        }
      }

      // Flush lifecycle events immediately after init so hasAdblock latency never delays QA signals.
      if (pendingLoadingStart) {
        pendingLoadingStart = false;
        try {
          sdk.game?.loadingStart?.();
        } catch {
          /* ignore */
        }
      }
      if (pendingLoadingStop) {
        pendingLoadingStop = false;
        try {
          sdk.game?.loadingStop?.();
        } catch {
          /* ignore */
        }
      }
      if (activeGameplay && !adActive) {
        try {
          sdk.game?.gameplayStart?.();
        } catch {
          /* ignore */
        }
      }
      if (pendingGameContext) {
        const ctx = pendingGameContext;
        pendingGameContext = null;
        try {
          sdk.game?.setGameContext?.(ctx);
        } catch {
          /* ignore */
        }
      }

      if (typeof sdk.ad?.hasAdblock === 'function') {
        try {
          adblockDetected = Boolean(await sdk.ad.hasAdblock());
        } catch {
          adblockDetected = false;
        }
      }
    } catch {
      sdkReady = false;
      dataReady = false;
    }
  })();
  return initPromise;
}

export const storage = {
  getItem(key: string): string | null {
    if (canUseDataModule()) {
      try {
        const val = window.CrazyGames!.SDK!.data!.getItem!(key);
        if (val !== null && val !== undefined) return val;
      } catch {
        dataReady = false;
      }
    }
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): boolean {
    let ok = false;
    if (canUseDataModule()) {
      try {
        window.CrazyGames!.SDK!.data!.setItem!(key, value);
        ok = true;
      } catch {
        dataReady = false;
      }
    }
    try {
      localStorage.setItem(key, value);
      ok = true;
    } catch {
      /* ignore private iframe quota errors */
    }
    return ok;
  },
  removeItem(key: string): void {
    if (canUseDataModule()) {
      try {
        window.CrazyGames!.SDK!.data!.removeItem!(key);
      } catch {
        dataReady = false;
      }
    }
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

export interface AdResult {
  watched: boolean;
  error?: string;
}

export const platform = {
  get ready() {
    return sdkReady;
  },
  get muted() {
    return getEffectivePlatformMuted();
  },
  get sdkMuted() {
    return sdkMuted;
  },
  get adActive() {
    return adActive;
  },
  get hasAdSupport() {
    return Boolean(
      sdkReady &&
        window.CrazyGames?.SDK?.ad &&
        typeof window.CrazyGames.SDK.ad.requestAd === 'function',
    );
  },
  get hasAdblock() {
    return adblockDetected;
  },
  onMuteChange(cb: (muted: boolean) => void): () => void {
    muteListeners.add(cb);
    return () => {
      muteListeners.delete(cb);
    };
  },
  onAdStateChange(cb: (playing: boolean) => void): () => void {
    adStateListeners.add(cb);
    return () => {
      adStateListeners.delete(cb);
    };
  },
  loadingStart() {
    if (!sdkReady) {
      pendingLoadingStart = true;
      return;
    }
    try {
      window.CrazyGames?.SDK?.game?.loadingStart?.();
    } catch {
      /* ignore */
    }
  },
  loadingStop() {
    if (!sdkReady) {
      pendingLoadingStop = true;
      return;
    }
    try {
      window.CrazyGames?.SDK?.game?.loadingStop?.();
    } catch {
      /* ignore */
    }
  },
  gameplayStart() {
    if (activeGameplay || adActive) return;
    activeGameplay = true;
    if (!sdkReady) return;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
    } catch {
      /* ignore */
    }
  },
  gameplayStop() {
    if (!activeGameplay) return;
    activeGameplay = false;
    if (!sdkReady) return;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
    } catch {
      /* ignore */
    }
  },
  setGameContext(context: Record<string, string | number | boolean>) {
    if (!sdkReady) {
      pendingGameContext = context;
      return;
    }
    try {
      window.CrazyGames?.SDK?.game?.setGameContext?.(context);
    } catch {
      /* ignore */
    }
  },
  happytime() {
    if (!sdkReady) return;
    try {
      window.CrazyGames?.SDK?.game?.happytime?.();
    } catch {
      /* ignore */
    }
  },
  /**
   * Request a midgame ad only at natural breaks (stage transitions).
   * Enforces a cooldown and always resolves cleanly on error/adblock/local dev.
   */
  requestMidgameAd(): Promise<AdResult> {
    if (adblockDetected) {
      return Promise.resolve({ watched: false, error: 'adblock' });
    }
    const now = Date.now();
    if (now - lastMidgameAt < 90_000) {
      return Promise.resolve({ watched: false, error: 'cooldown' });
    }
    const ad = window.CrazyGames?.SDK?.ad;
    if (!sdkReady || typeof ad?.requestAd !== 'function' || adActive) {
      return Promise.resolve({ watched: false, error: 'unavailable' });
    }
    lastMidgameAt = now;
    return this._runAd('midgame');
  },
  /**
   * Request a user-initiated rewarded ad for bonus coins or lures.
   */
  requestRewardedAd(): Promise<AdResult> {
    const ad = window.CrazyGames?.SDK?.ad;
    if (!sdkReady || typeof ad?.requestAd !== 'function' || adActive) {
      return Promise.resolve({ watched: false, error: 'unavailable' });
    }
    return this._runAd('rewarded');
  },
  _runAd(type: 'midgame' | 'rewarded'): Promise<AdResult> {
    return new Promise((resolve) => {
      const ad = window.CrazyGames?.SDK?.ad;
      if (!ad || typeof ad.requestAd !== 'function') {
        resolve({ watched: false, error: 'unavailable' });
        return;
      }

      let settled = false;
      let started = false;
      let startTimer = 0;
      let finishTimer = 0;
      const wasGameplay = activeGameplay;

      const clearTimers = () => {
        if (startTimer) {
          window.clearTimeout(startTimer);
          startTimer = 0;
        }
        if (finishTimer) {
          window.clearTimeout(finishTimer);
          finishTimer = 0;
        }
      };

      const finish = (watched: boolean, error?: string) => {
        if (settled) return;
        settled = true;
        clearTimers();
        // Always release ad pause and ad mute unconditionally so the game can never stay stuck.
        adActive = false;
        adMuted = false;
        emitMute();
        emitAdState(false);
        if (wasGameplay) this.gameplayStart();
        resolve({ watched, error });
      };

      const begin = () => {
        if (settled || started) return;
        started = true;
        if (startTimer) {
          window.clearTimeout(startTimer);
          startTimer = 0;
        }
        adActive = true;
        adMuted = true;
        if (activeGameplay) this.gameplayStop();
        emitMute();
        emitAdState(true);
        // Safety cap once an ad is actually playing (covers 30s video + endcard)
        finishTimer = window.setTimeout(() => {
          finish(false, 'timeout');
        }, 45_000);
      };

      // Reserve slot without pausing/muting yet; only pause/mute when adStarted actually fires.
      adActive = true;
      startTimer = window.setTimeout(() => {
        console.warn(`CrazyGames ${type} ad did not start in time`);
        finish(false, 'start_timeout');
      }, 10_000);

      try {
        // Call directly on `ad` so `this` stays bound inside CrazyGames SDK v3!
        ad.requestAd(type, {
          adStarted: () => {
            begin();
          },
          adFinished: () => {
            finish(true);
          },
          adError: (err) => {
            const msg =
              typeof err === 'string'
                ? err
                : err && typeof err === 'object'
                  ? JSON.stringify(err)
                  : 'adError';
            console.warn(`CrazyGames ${type} adError:`, msg);
            if (/adblock/i.test(msg)) adblockDetected = true;
            finish(false, msg);
          },
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'exception';
        console.warn(`CrazyGames ${type} requestAd exception:`, msg);
        finish(false, msg);
      }
    });
  },
  dispose() {
    try {
      window.CrazyGames?.SDK?.game?.removeSettingsChangeListener?.(onSdkSettings);
    } catch {
      /* ignore */
    }
    if (activeGameplay) {
      this.gameplayStop();
    }
  },
};
