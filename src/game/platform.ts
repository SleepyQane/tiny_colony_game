// Defensive CrazyGames Basic Launch & optional SDK v3 bridge.
// Works seamlessly in CrazyGames Basic Launch, standalone browsers, or when SDK v3 is loaded.

interface CrazyGamesSDK {
  init?: () => Promise<void>;
  game?: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    settings?: { muteAudio?: boolean };
    addSettingsChangeListener?: (cb: (s: { muteAudio?: boolean }) => void) => void;
    removeSettingsChangeListener?: (cb: (s: { muteAudio?: boolean }) => void) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
  }
}

let platformMuted = false;
let initialized = false;
let activeGameplay = false;
const listeners = new Set<(muted: boolean) => void>();

try {
  const params = new URLSearchParams(window.location.search);
  if (params.get('muteAudio') === 'true') {
    platformMuted = true;
  }
} catch {
  /* ignore */
}

function notifyMute(val: boolean) {
  if (platformMuted === val) return;
  platformMuted = val;
  for (const cb of listeners) cb(platformMuted);
}

const onSdkSettings = (s: { muteAudio?: boolean }) => {
  if (typeof s?.muteAudio === 'boolean') {
    notifyMute(s.muteAudio);
  }
};

export async function initPlatform(): Promise<void> {
  if (initialized) return;
  initialized = true;
  const sdk = window.CrazyGames?.SDK;
  if (!sdk) return;
  try {
    if (typeof sdk.init === 'function') {
      await sdk.init();
    }
    if (typeof sdk.game?.settings?.muteAudio === 'boolean') {
      notifyMute(sdk.game.settings.muteAudio);
    }
    sdk.game?.addSettingsChangeListener?.(onSdkSettings);
  } catch {
    /* SDK unavailable in Basic Launch / local preview */
  }
}

export const platform = {
  get muted() {
    return platformMuted;
  },
  onMuteChange(cb: (muted: boolean) => void): () => void {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  loadingStart() {
    try {
      window.CrazyGames?.SDK?.game?.loadingStart?.();
    } catch {
      /* ignore */
    }
  },
  loadingStop() {
    try {
      window.CrazyGames?.SDK?.game?.loadingStop?.();
    } catch {
      /* ignore */
    }
  },
  gameplayStart() {
    if (activeGameplay) return;
    activeGameplay = true;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
    } catch {
      /* ignore */
    }
  },
  gameplayStop() {
    if (!activeGameplay) return;
    activeGameplay = false;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
    } catch {
      /* ignore */
    }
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
