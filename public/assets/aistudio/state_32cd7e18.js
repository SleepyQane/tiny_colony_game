// Game state, upgrade tables and validated save/load (localStorage, versioned key).
export const KEY = 'tinycolony.v1';
export const S = { coins: 0, carried: 0, cap: 3, speed: 7, wSpeed: 4.5, wCap: 1, colony: 0, goal: 25, level: 1, up: { cap: 0, spd: 0, ant: 0, eff: 0 },
  perks: {}, picks: 0, orders: [], ordersDone: 0, day: '', streak: 0, frenzy: 0 };
export const COST = { cap: l => Math.round(8 * 1.7 ** l), spd: l => Math.round(10 * 1.6 ** l), ant: l => Math.round(15 * 1.35 ** l), eff: l => Math.round(25 * 1.8 ** l) };
export const MAX = { cap: 12, spd: 8, ant: 12, eff: 6 };
export function applyUp() {
  const p = k => S.perks[k] || 0;
  S.cap = 3 + 2 * S.up.cap + 2 * p('jaws'); S.speed = 7 * (1 + .07 * S.up.spd) * (1 + .05 * p('legs'));
  S.wSpeed = 4.5 * (1 + .15 * S.up.eff) * (1 + .1 * p('busy')); S.wCap = 1 + S.up.eff;
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, c: S.coins, col: S.colony, g: S.goal, l: S.level, u: S.up,
    p: S.perks, pk: S.picks, o: S.orders, od: S.ordersDone, d: S.day, st: S.streak, f: S.frenzy })); return true; }
  catch (e) { console.warn('Save failed', e); return false; }
}
export function load() {
  let raw; try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
  if (!raw) return false;
  try {
    const d = JSON.parse(raw), n = (x, lo, hi, def) => Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.floor(x))) : def;
    S.coins = n(d.c, 0, 1e9, 0); S.goal = n(d.g, 25, 1e9, 25); S.colony = Math.min(n(d.col, 0, 1e9, 0), S.goal - 1); S.level = n(d.l, 1, 99, 1);
    for (const k in MAX) S.up[k] = n(d.u && d.u[k], 0, MAX[k], 0);
    for (const k in (d.p || {})) S.perks[k] = n(d.p[k], 0, 99, 0);
    S.picks = n(d.pk, 0, 99, Math.min(3, S.level - 1)); // older saves get up to 3 perk picks S.ordersDone = n(d.od, 0, 1e6, 0); S.streak = n(d.st, 0, 1e4, 0); S.frenzy = n(d.f, 0, 19, 0);
    S.day = typeof d.d === 'string' ? d.d : '';
    S.orders = (Array.isArray(d.o) ? d.o : []).filter(o => o && typeof o.t === 'string' && typeof o.label === 'string' && o.need > 0 && Number.isFinite(o.have) && Number.isFinite(o.reward)).slice(0, 3);
    return true;
  } catch (e) { // corrupt save: keep a copy instead of silently overwriting it
    console.warn('Corrupt save, backed up', e); try { localStorage.setItem(KEY + '.bad', raw); } catch (_) { /* ignore */ } return false;
  }
}
