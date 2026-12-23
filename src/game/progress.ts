import { S, applyUp, type OrderItem } from './state';

export interface PerkDef {
  n: string;
  d: string;
  max: number;
}

export const PERKS: Record<string, PerkDef> = {
  sweet: { n: 'Sweet Tooth', d: '+12% coins from all food', max: 99 },
  jaws: { n: 'Strong Jaws', d: 'Carry 2 more', max: 10 },
  legs: { n: 'Long Legs', d: 'You move 5% faster', max: 6 },
  busy: { n: 'Busy Workers', d: 'Workers move 10% faster', max: 6 },
  team: { n: 'Team Spirit', d: 'Big food is worth 20% more', max: 99 },
  party: { n: 'Big Appetite', d: 'Frenzy lasts 3 s longer', max: 6 },
  nose: { n: 'Golden Nose', d: 'Golden food appears more often', max: 5 },
};

export const perk = (k: string): number => S.perks[k] || 0;
export const FRENZY_GOAL = 16;
export const frenzyTime = (): number => 12 + 3 * perk('party');
export const coinMult = (frenzy: number): number =>
  (1 + 0.12 * perk('sweet')) * (frenzy > 0 ? 1.65 : 1);

const KINDS = ['bread', 'berries', 'seeds'];

export function makeOrder(taken: string[] = []): OrderItem {
  const tier = S.ordersDone;
  const types = [0, 1, 2]
    .filter((k) => !taken.includes('k' + k))
    .map((k) => 'k' + k);
  if (S.up.ant >= 1 && !taken.includes('big')) types.push('big', 'big');
  if (tier >= 2 && !taken.includes('gold')) types.push('gold');
  if (types.length === 0) types.push('k0', 'k1', 'k2');
  const t = types[Math.floor(Math.random() * types.length)];
  const need =
    t === 'big'
      ? 1 + Math.min(3, Math.floor(tier / 6))
      : t === 'gold'
        ? 1
        : tier === 0
          ? 5
          : tier === 1
            ? 6
            : 8 + Math.min(36, tier * 2);
  const reward = Math.round(
    (t === 'big' ? 20 * need : t === 'gold' ? 28 : Math.max(need * 1.9, 12)) *
      (1 + Math.min(1.6, tier * 0.08)),
  );
  const label =
    t === 'big'
      ? 'Haul ' + need + ' big food'
      : t === 'gold'
        ? 'Grab a golden seed'
        : 'Bring ' + need + ' ' + KINDS[+t[1]];
  return { t, need, have: 0, reward, label };
}

export function fillOrders(): void {
  while (S.orders.length < 3) {
    S.orders.push(makeOrder(S.orders.map((o) => o.t)));
  }
}

export function advance(type: string, n = 1): OrderItem[] {
  const done: OrderItem[] = [];
  for (let i = 0; i < S.orders.length; i++) {
    const o = S.orders[i];
    if (o.t !== type) continue;
    o.have += n;
    if (o.have >= o.need) {
      done.push(o);
      S.ordersDone++;
      const taken = S.orders.filter((_, idx) => idx !== i).map((q) => q.t);
      S.orders[i] = makeOrder(taken);
    }
  }
  return done;
}

export function addColony(n: number): number {
  S.colony += n;
  let up = 0;
  while (S.colony >= S.goal) {
    S.colony -= S.goal;
    S.level++;
    S.goal = Math.round(S.goal * 1.48);
    S.picks++;
    up++;
  }
  return up;
}

export function perkChoices(): string[] {
  const pool = Object.keys(PERKS).filter((k) => perk(k) < PERKS[k].max);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function takePerk(k: string): void {
  S.perks[k] = perk(k) + 1;
  S.picks--;
  applyUp();
}

const dayKey = (d: Date) =>
  d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();

export const DAILY_REWARDS = [25, 45, 70, 100, 140, 190, 300] as const;

export function nextDailyCoins(streak: number): number {
  const idx = Math.min(DAILY_REWARDS.length - 1, Math.max(0, streak));
  return DAILY_REWARDS[idx];
}

export function claimDaily(
  now = new Date(),
  firstVisit = false,
): { streak: number; coins: number; nextCoins: number; cycleDay: number } | null {
  const today = dayKey(now);
  if (firstVisit) {
    S.day = today;
    S.streak = 1;
    return null;
  }
  if (S.day === today) return null;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  S.streak = S.day === dayKey(y) ? S.streak + 1 : 1;
  S.day = today;
  const cycleDay = ((S.streak - 1) % DAILY_REWARDS.length) + 1;
  const coins = DAILY_REWARDS[cycleDay - 1];
  const nextCoins = DAILY_REWARDS[cycleDay % DAILY_REWARDS.length];
  S.coins += coins;
  return { streak: S.streak, coins, nextCoins, cycleDay };
}
