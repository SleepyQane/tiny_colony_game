// Repeatable retention systems: colony orders, frenzy, level-up perks, daily gift. No DOM, no 3D.
import { S, applyUp } from './state.js';

export const PERKS = {
  sweet: { n: 'Sweet Tooth', d: '+15% coins from all food', max: 99 },
  jaws: { n: 'Strong Jaws', d: 'Carry 2 more', max: 10 },
  legs: { n: 'Long Legs', d: 'You move 5% faster', max: 6 },
  busy: { n: 'Busy Workers', d: 'Workers move 10% faster', max: 6 },
  team: { n: 'Team Spirit', d: 'Big food is worth 25% more', max: 99 },
  party: { n: 'Big Appetite', d: 'Frenzy lasts 3 s longer', max: 6 },
  nose: { n: 'Golden Nose', d: 'Golden food appears more often', max: 5 }
};
export const perk = k => S.perks[k] || 0;
export const FRENZY_GOAL = 20;
export const frenzyTime = () => 12 + 3 * perk('party');
export const coinMult = frenzy => (1 + .15 * perk('sweet')) * (frenzy > 0 ? 2 : 1);

const KINDS = ['bread', 'berries', 'seeds'];
export function makeOrder(taken = []) {
  const tier = S.ordersDone, types = [0, 1, 2].filter(k => !taken.includes('k' + k)).map(k => 'k' + k);
  if (S.up.ant >= 1 && !taken.includes('big')) types.push('big', 'big');
  if (tier >= 2 && !taken.includes('gold')) types.push('gold');
  const t = types[Math.floor(Math.random() * types.length)];
  const need = t === 'big' ? 1 + Math.min(3, Math.floor(tier / 5)) : t === 'gold' ? 1 : 6 + Math.min(34, tier);
  const reward = Math.round((t === 'big' ? 30 * need : t === 'gold' ? 45 : need * 3) * (1 + tier * .12));
  const label = t === 'big' ? 'Haul ' + need + ' big food' : t === 'gold' ? 'Grab a golden seed' : 'Bring ' + need + ' ' + KINDS[+t[1]];
  return { t, need, have: 0, reward, label };
}
export function fillOrders() { while (S.orders.length < 3) S.orders.push(makeOrder(S.orders.map(o => o.t))); }
// Count progress; returns the orders just completed (each is replaced by a fresh one).
export function advance(type, n = 1) {
  const done = [];
  for (let i = 0; i < S.orders.length; i++) {
    const o = S.orders[i];
    if (o.t !== type) continue;
    o.have += n;
    if (o.have >= o.need) { done.push(o); S.ordersDone++; S.orders[i] = makeOrder(S.orders.map(q => q.t)); }
  }
  return done;
}
// Add colony points; each level gained earns one perk pick.
export function addColony(n) {
  S.colony += n; let up = 0;
  while (S.colony >= S.goal) { S.colony -= S.goal; S.level++; S.goal = Math.round(S.goal * 1.35); S.picks++; up++; }
  return up;
}
export function perkChoices() {
  const pool = Object.keys(PERKS).filter(k => perk(k) < PERKS[k].max);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
}
export function takePerk(k) { S.perks[k] = perk(k) + 1; S.picks--; applyUp(); }

const dayKey = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
export function claimDaily(now = new Date(), firstVisit = false) {
  const today = dayKey(now);
  if (firstVisit) { S.day = today; S.streak = 1; return null; } // never interrupt a new player
  if (S.day === today) return null;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  S.streak = S.day === dayKey(y) ? S.streak + 1 : 1; S.day = today;
  const coins = 25 * Math.min(7, S.streak); S.coins += coins;
  return { streak: S.streak, coins };
}
