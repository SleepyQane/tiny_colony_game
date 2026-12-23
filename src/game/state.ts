import {
  type AnthillDecorId,
  type AntSkinId,
  type OutpostId,
} from './catalog';
import { storage } from './platform';
import type { StageId } from './stages';

export type UpgradeKey = 'cap' | 'spd' | 'ant' | 'eff';

export interface OrderItem {
  t: string;
  need: number;
  have: number;
  reward: number;
  label: string;
}

export interface GameState {
  coins: number;
  carried: number;
  cap: number;
  speed: number;
  wSpeed: number;
  wCap: number;
  colony: number;
  goal: number;
  level: number;
  up: Record<UpgradeKey, number>;
  perks: Record<string, number>;
  picks: number;
  orders: OrderItem[];
  ordersDone: number;
  day: string;
  streak: number;
  frenzy: number;
  outposts: Record<OutpostId, boolean>;
  skins: Record<AntSkinId, boolean>;
  skin: AntSkinId;
  decor: Record<AnthillDecorId, boolean>;
  stage: StageId;
  stageCleared: number;
  activeStageTheme: StageId;
  storySeen: number;
}

export const KEY = 'tinycolony.v1';

const defaultOutposts = (): Record<OutpostId, boolean> => ({
  fountain: false,
  bridge: false,
  shrine: false,
  gazebo: false,
});

const defaultSkins = (): Record<AntSkinId, boolean> => ({
  classic: true,
  emerald: false,
  amber: false,
  obsidian: false,
});

const defaultDecor = (): Record<AnthillDecorId, boolean> => ({
  garlands: false,
  torches: false,
  statue: false,
  banners: false,
});

export function countOutposts(): number {
  let n = 0;
  for (const k of Object.keys(S.outposts) as OutpostId[]) {
    if (S.outposts[k]) n++;
  }
  return n;
}

export const S: GameState = {
  coins: 0,
  carried: 0,
  cap: 3,
  speed: 7,
  wSpeed: 4.5,
  wCap: 1,
  colony: 0,
  goal: 20,
  level: 1,
  up: { cap: 0, spd: 0, ant: 0, eff: 0 },
  perks: {},
  picks: 0,
  orders: [],
  ordersDone: 0,
  day: '',
  streak: 0,
  frenzy: 0,
  outposts: defaultOutposts(),
  skins: defaultSkins(),
  skin: 'classic',
  decor: defaultDecor(),
  stage: 1,
  stageCleared: 0,
  activeStageTheme: 1,
  storySeen: 0,
};

export function resetState(): void {
  S.coins = 0;
  S.carried = 0;
  S.cap = 3;
  S.speed = 7;
  S.wSpeed = 4.5;
  S.wCap = 1;
  S.colony = 0;
  S.goal = 20;
  S.level = 1;
  S.up = { cap: 0, spd: 0, ant: 0, eff: 0 };
  S.perks = {};
  S.picks = 0;
  S.orders = [];
  S.ordersDone = 0;
  S.day = '';
  S.streak = 0;
  S.frenzy = 0;
  S.outposts = defaultOutposts();
  S.skins = defaultSkins();
  S.skin = 'classic';
  S.decor = defaultDecor();
  S.stage = 1;
  S.stageCleared = 0;
  S.activeStageTheme = 1;
  S.storySeen = 0;
}

// Fast first-minute hook + steep mid/late curve for strong 1-min conversion & 10+ min playtime
export const COST: Record<UpgradeKey, (l: number) => number> = {
  cap: (l) => Math.round(10 * 1.95 ** l),
  spd: (l) => Math.round(14 * 1.8 ** l),
  ant: (l) => Math.round(20 * 1.58 ** l),
  eff: (l) => Math.round(35 * 2.0 ** l),
};

export const MAX: Record<UpgradeKey, number> = {
  cap: 12,
  spd: 8,
  ant: 12,
  eff: 6,
};

export function applyUp(): void {
  const p = (k: string) => S.perks[k] || 0;
  S.cap = 3 + 2 * S.up.cap + 2 * p('jaws');
  S.speed = 7 * (1 + 0.07 * S.up.spd) * (1 + 0.05 * p('legs'));
  S.wSpeed = 4.5 * (1 + 0.15 * S.up.eff) * (1 + 0.1 * p('busy'));
  S.wCap = 1 + S.up.eff;
}

export function save(): boolean {
  try {
    return storage.setItem(
      KEY,
      JSON.stringify({
        v: 3,
        c: S.coins,
        col: S.colony,
        g: S.goal,
        l: S.level,
        u: S.up,
        p: S.perks,
        pk: S.picks,
        o: S.orders,
        od: S.ordersDone,
        d: S.day,
        st: S.streak,
        f: S.frenzy,
        op: S.outposts,
        sk: S.skins,
        eq: S.skin,
        dc: S.decor,
        sg: S.stage,
        sc: S.stageCleared,
        at: S.activeStageTheme,
        ss: S.storySeen,
      }),
    );
  } catch (e) {
    console.warn('Save failed', e);
    return false;
  }
}

export function load(): boolean {
  let raw: string | null = null;
  try {
    raw = storage.getItem(KEY);
  } catch {
    return false;
  }
  if (!raw) return false;
  try {
    const d = JSON.parse(raw) as Record<string, unknown>;
    const n = (x: unknown, lo: number, hi: number, def: number): number =>
      typeof x === 'number' && Number.isFinite(x)
        ? Math.min(hi, Math.max(lo, Math.floor(x)))
        : def;

    S.coins = n(d.c, 0, 1e9, 0);
    S.goal = n(d.g, 20, 1e9, 20);
    S.colony = Math.min(n(d.col, 0, 1e9, 0), S.goal - 1);
    S.level = n(d.l, 1, 99, 1);

    const upData = (d.u && typeof d.u === 'object' ? d.u : {}) as Record<string, unknown>;
    (Object.keys(MAX) as UpgradeKey[]).forEach((k) => {
      S.up[k] = n(upData[k], 0, MAX[k], 0);
    });

    S.perks = {};
    const perkData = (d.p && typeof d.p === 'object' ? d.p : {}) as Record<string, unknown>;
    for (const k of Object.keys(perkData)) {
      S.perks[k] = n(perkData[k], 0, 99, 0);
    }

    S.picks = n(d.pk, 0, 99, Math.min(3, S.level - 1));
    S.ordersDone = n(d.od, 0, 1e6, 0);
    S.streak = n(d.st, 0, 1e4, 0);
    S.frenzy = n(d.f, 0, 19, 0);
    S.day = typeof d.d === 'string' ? d.d : '';
    S.orders = (Array.isArray(d.o) ? d.o : [])
      .filter(
        (o): o is OrderItem =>
          Boolean(o) &&
          typeof o === 'object' &&
          typeof (o as OrderItem).t === 'string' &&
          typeof (o as OrderItem).label === 'string' &&
          typeof (o as OrderItem).need === 'number' &&
          (o as OrderItem).need > 0 &&
          Number.isFinite((o as OrderItem).have) &&
          Number.isFinite((o as OrderItem).reward),
      )
      .slice(0, 3);

    S.outposts = defaultOutposts();
    if (d.op && typeof d.op === 'object') {
      const op = d.op as Record<string, unknown>;
      (['fountain', 'bridge', 'shrine', 'gazebo'] as OutpostId[]).forEach((k) => {
        S.outposts[k] = Boolean(op[k]);
      });
    }

    S.skins = defaultSkins();
    if (d.sk && typeof d.sk === 'object') {
      const sk = d.sk as Record<string, unknown>;
      (['classic', 'emerald', 'amber', 'obsidian'] as AntSkinId[]).forEach((k) => {
        if (sk[k]) S.skins[k] = true;
      });
    }
    const eq = typeof d.eq === 'string' ? (d.eq as AntSkinId) : 'classic';
    S.skin = S.skins[eq] ? eq : 'classic';

    S.decor = defaultDecor();
    if (d.dc && typeof d.dc === 'object') {
      const dc = d.dc as Record<string, unknown>;
      (['garlands', 'torches', 'statue', 'banners'] as AnthillDecorId[]).forEach((k) => {
        S.decor[k] = Boolean(dc[k]);
      });
    }

    S.stage = n(d.sg, 1, 4, 1) as StageId;
    S.stageCleared = n(d.sc, 0, 4, 0);
    S.activeStageTheme = n(d.at, 1, 4, S.stage) as StageId;
    S.storySeen = n(d.ss, 0, 4, 0);

    return true;
  } catch (e) {
    console.warn('Corrupt save, backed up', e);
    try {
      storage.setItem(KEY + '.bad', raw);
    } catch {
      /* ignore */
    }
    return false;
  }
}
