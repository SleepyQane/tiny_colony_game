import { S, COST, MAX, type UpgradeKey } from './state';
import type { SpeakerId } from './stages';

export interface HudChoice {
  k: string;
  n: string;
  d: string;
}

export interface ArrowState {
  x: number;
  y: number;
  angle: number;
  label: string;
  gold: boolean;
}

export interface WorldModalItem {
  id: string;
  name: string;
  desc: string;
  btnLabel: string;
  btnClass?: 'buy' | 'equip' | 'equipped';
  disabled?: boolean;
  onAction: () => void;
}

export interface WorldModalTab {
  id: string;
  label: string;
  active: boolean;
  onSelect: () => void;
}

export interface WorldModalConfig {
  title: string;
  sub: string;
  tabs?: WorldModalTab[];
  items: WorldModalItem[];
  onClose: () => void;
}

export interface StoryAction {
  label: string;
  variant: 'primary' | 'secondary' | 'reward';
  disabled?: boolean;
  onClick: () => void;
}

export interface StoryModalConfig {
  badge: string;
  title: string;
  speaker: SpeakerId;
  speakerName: string;
  text: string;
  metaLines?: string[];
  actions: StoryAction[];
}

export interface HudSystem {
  refresh: () => void;
  setHudVisible: (visible: boolean) => void;
  setTutorial: (step: number | null, progressText?: string) => void;
  setStagePill: (label: string, pct: number, ready: boolean) => void;
  banner: (t: string, s: string) => void;
  toast: (m: string) => void;
  floatText: (x: number, y: number, text: string, gold?: boolean) => void;
  hideHint: () => void;
  frenzy: (fill: number, active: boolean) => void;
  combo: (n: number) => void;
  buffs: (lines: string[]) => void;
  skills: (dashCdRatio: number, rallyCdRatio: number) => void;
  modal: (
    title: string,
    sub: string,
    choices: HudChoice[],
    pick: (k: string) => void,
  ) => void;
  worldModal: (cfg: WorldModalConfig) => void;
  closeWorldModal: () => void;
  storyModal: (cfg: StoryModalConfig) => void;
  closeStoryModal: () => void;
  setAdLoading: (loading: boolean, label?: string) => void;
  arrow: (a: ArrowState | null) => void;
  dispose: () => void;
}

const PERK_ICONS: Record<string, string> = {
  sweet:
    '<svg viewBox="0 0 36 36" width="36" height="36"><circle cx="18" cy="18" r="15" fill="#ffd23e" stroke="#b57a0b" stroke-width="2.5"/><path d="M12 18c0-3.3 2.7-6 6-6s6 2.7 6 6-2.7 6-6 6" fill="none" stroke="#fff3c4" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="18" r="3" fill="#fff3c4"/></svg>',
  jaws:
    '<svg viewBox="0 0 36 36" width="36" height="36"><path d="M7 22c2-9 9-14 11-14s9 5 11 14c-4-3-7-4-11-4s-7 1-11 4z" fill="#8ccf62" stroke="#3b6e24" stroke-width="2"/><path d="M13 10l2 6M23 10l-2 6" stroke="#3b2a1e" stroke-width="2.5" stroke-linecap="round"/></svg>',
  legs:
    '<svg viewBox="0 0 36 36" width="36" height="36"><path d="M6 25l8-11 8 4 8-10" fill="none" stroke="#53c7f0" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 8h6v6" fill="none" stroke="#53c7f0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  busy:
    '<svg viewBox="0 0 36 36" width="36" height="36"><circle cx="12" cy="14" r="4" fill="#d96b27"/><circle cx="24" cy="14" r="4" fill="#d96b27"/><path d="M7 26c1-4 4-6 5-6s4 2 5 6M19 26c1-4 4-6 5-6s4 2 5 6" fill="none" stroke="#ffd23e" stroke-width="2.8" stroke-linecap="round"/></svg>',
  team:
    '<svg viewBox="0 0 36 36" width="36" height="36"><circle cx="18" cy="19" r="10" fill="#d98b44" stroke="#7a451a" stroke-width="2"/><circle cx="15" cy="17" r="2" fill="#3a2418"/><circle cx="21" cy="21" r="2" fill="#3a2418"/><circle cx="20" cy="15" r="1.6" fill="#3a2418"/></svg>',
  party:
    '<svg viewBox="0 0 36 36" width="36" height="36"><path d="M18 4l3.8 8.2 8.8 1.1-6.5 6 1.7 8.8L18 23.8l-7.8 4.3 1.7-8.8-6.5-6 8.8-1.1z" fill="#ff7345" stroke="#a62e0c" stroke-width="2"/></svg>',
  nose:
    '<svg viewBox="0 0 36 36" width="36" height="36"><ellipse cx="18" cy="20" rx="7" ry="10" fill="#ffd23e" stroke="#a86f00" stroke-width="2"/><path d="M18 4v5M10 8l3 4M26 8l-3 4" stroke="#ffe98a" stroke-width="2.4" stroke-linecap="round"/></svg>',
};

const WORLD_ICONS: Record<string, string> = {
  fountain:
    '<svg viewBox="0 0 36 36" width="32" height="32"><ellipse cx="18" cy="26" rx="13" ry="5" fill="#9da5ab"/><ellipse cx="18" cy="25" rx="9" ry="3" fill="#ffd23e"/><path d="M18 8c-3 4-4 7-4 9a4 4 0 0 0 8 0c0-2-1-5-4-9z" fill="#ffc83d" stroke="#a66900" stroke-width="1.5"/></svg>',
  bridge:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M4 25c4-7 24-7 28 0" fill="none" stroke="#8a562c" stroke-width="4.5" stroke-linecap="round"/><circle cx="8" cy="14" r="3" fill="#ffd23e"/><circle cx="28" cy="14" r="3" fill="#ffd23e"/><path d="M8 17v6M28 17v6" stroke="#6e4626" stroke-width="2.5"/></svg>',
  shrine:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M18 4l7 11-7 10-7-10z" fill="#ffd23e" stroke="#a86f00" stroke-width="2"/><rect x="8" y="27" width="20" height="5" rx="1.5" fill="#9da5ab"/></svg>',
  gazebo:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M6 16l12-10 12 10z" fill="#47a44b" stroke="#29591d" stroke-width="2"/><path d="M10 16v14M26 16v14M8 30h20" stroke="#8a562c" stroke-width="3" stroke-linecap="round"/></svg>',
  lure:
    '<svg viewBox="0 0 36 36" width="32" height="32"><ellipse cx="13" cy="20" rx="5" ry="7" fill="#ffd23e" stroke="#996300" stroke-width="1.8"/><ellipse cx="23" cy="16" rx="5" ry="7" fill="#ffe678" stroke="#996300" stroke-width="1.8"/></svg>',
  brew:
    '<svg viewBox="0 0 36 36" width="32" height="32"><rect x="14" y="5" width="8" height="4" rx="1" fill="#8a562c"/><path d="M14 9l-5 10c-1 4 2 11 9 11s10-7 9-11l-5-10z" fill="#ffb82e" stroke="#8c5400" stroke-width="2"/></svg>',
  magnet:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M10 10v10a8 8 0 0 0 16 0V10" fill="none" stroke="#e64539" stroke-width="5" stroke-linecap="round"/><path d="M10 10v4M26 10v4" stroke="#fff1cf" stroke-width="5" stroke-linecap="round"/></svg>',
  bell:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M18 6c-6 0-9 5-9 12l-2 5h22l-2-5c0-7-3-12-9-12z" fill="#ffd23e" stroke="#996300" stroke-width="2"/><circle cx="18" cy="27" r="3" fill="#c97b00"/></svg>',
  classic:
    '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="18" r="12" fill="#c9501f" stroke="#3a2418" stroke-width="2.5"/></svg>',
  emerald:
    '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="18" r="12" fill="#2d8a4e" stroke="#a8f06a" stroke-width="2.5"/></svg>',
  amber:
    '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="18" r="12" fill="#d9921e" stroke="#fff08a" stroke-width="2.5"/></svg>',
  obsidian:
    '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="18" r="12" fill="#34325c" stroke="#9de8ff" stroke-width="2.5"/></svg>',
  garlands:
    '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="12" cy="20" r="5" fill="#ff6fa5"/><circle cx="24" cy="20" r="5" fill="#ffd34d"/><circle cx="18" cy="13" r="5" fill="#ffffff"/></svg>',
  torches:
    '<svg viewBox="0 0 36 36" width="32" height="32"><rect x="16" y="16" width="4" height="14" fill="#6e4626"/><path d="M18 5c4 4 4 9 0 11-4-2-4-7 0-11z" fill="#ff9e22" stroke="#ffd23e" stroke-width="1.5"/></svg>',
  statue:
    '<svg viewBox="0 0 36 36" width="32" height="32"><rect x="10" y="24" width="16" height="7" rx="1.5" fill="#9da5ab"/><circle cx="18" cy="15" r="7" fill="#ffd23e" stroke="#996300" stroke-width="2"/></svg>',
  banners:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M10 6v24" stroke="#6e4626" stroke-width="3" stroke-linecap="round"/><path d="M12 8h15l-4 5 4 5H12z" fill="#e64539"/></svg>',
  ad_gift:
    '<svg viewBox="0 0 36 36" width="32" height="32"><rect x="4" y="8" width="28" height="20" rx="5" fill="#ffd23e" stroke="#996300" stroke-width="2"/><path d="M15 13l9 5-9 5z" fill="#3b2a1e"/></svg>',
  stage1:
    '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="18" r="10" fill="#ffd23e"/><circle cx="18" cy="18" r="14" fill="none" stroke="#8ccf62" stroke-width="2.5"/></svg>',
  stage2:
    '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="19" r="11" fill="#ff9f2e"/><path d="M5 24h26" stroke="#ffd23e" stroke-width="3" stroke-linecap="round"/></svg>',
  stage3:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M22 7a11 11 0 1 0 7 19 9 9 0 1 1-7-19z" fill="#ffd86b" stroke="#936fa3" stroke-width="1.5"/></svg>',
  stage4:
    '<svg viewBox="0 0 36 36" width="32" height="32"><path d="M18 4l3.6 8.4L30 15l-6.4 5.6L25.4 29 18 24.4 10.6 29l1.8-8.4L6 15l8.4-2.6z" fill="#9cf7ff" stroke="#3b5878" stroke-width="1.5"/></svg>',
};

const SPEAKER_PORTRAITS: Record<SpeakerId, string> = {
  queen:
    '<svg viewBox="0 0 56 56" width="48" height="48"><circle cx="28" cy="28" r="26" fill="#4f2f1e" stroke="#ffd23e" stroke-width="2.5"/><path d="M17 18l4-8 7 6 7-6 4 8z" fill="#ffd23e" stroke="#996300" stroke-width="1.5" stroke-linejoin="round"/><ellipse cx="28" cy="40" rx="10" ry="8" fill="#c9501f"/><circle cx="28" cy="27" r="9" fill="#e06734"/><circle cx="24.5" cy="26" r="2" fill="#141013"/><circle cx="31.5" cy="26" r="2" fill="#141013"/><path d="M25 30c2 1.8 4 1.8 6 0" fill="none" stroke="#fff1cf" stroke-width="1.8" stroke-linecap="round"/></svg>',
  briar:
    '<svg viewBox="0 0 56 56" width="48" height="48"><circle cx="28" cy="28" r="26" fill="#2d4f28" stroke="#8ccf62" stroke-width="2.5"/><path d="M17 17l-5-7M39 17l5-7" stroke="#c8f29e" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="28" cy="40" rx="9" ry="7.5" fill="#2d8a4e"/><circle cx="28" cy="27" r="9" fill="#3da65e"/><circle cx="24.5" cy="26" r="2" fill="#141013"/><circle cx="31.5" cy="26" r="2" fill="#141013"/><path d="M25 30c2 1.6 4 1.6 6 0" fill="none" stroke="#fff1cf" stroke-width="1.8" stroke-linecap="round"/></svg>',
  pip:
    '<svg viewBox="0 0 56 56" width="48" height="48"><circle cx="28" cy="28" r="26" fill="#541f22" stroke="#ffd23e" stroke-width="2.5"/><ellipse cx="28" cy="34" rx="13" ry="11" fill="#e63946"/><circle cx="22" cy="33" r="2.6" fill="#211d24"/><circle cx="34" cy="33" r="2.6" fill="#211d24"/><circle cx="28" cy="39" r="2.2" fill="#211d24"/><circle cx="28" cy="21" r="7" fill="#211d24"/><circle cx="25.5" cy="20" r="2" fill="#fff"/><circle cx="30.5" cy="20" r="2" fill="#fff"/></svg>',
};

const TUT_STEPS: Array<{ badge: string; title: string; desc: string }> = [
  {
    badge: '1 / 3',
    title: 'Move & Grab Crumbs',
    desc: 'Use WASD, Arrow keys, or drag on the left to collect snacks.',
  },
  {
    badge: '2 / 3',
    title: 'Bring Food to Anthill',
    desc: 'Walk into the dirt yard at the center to store food & earn coins.',
  },
  {
    badge: '3 / 3',
    title: 'Dash & Rally',
    desc: 'Press Space to Dash across the meadow or E to Rally worker ants.',
  },
];

export function createHud(buy: (k: UpgradeKey) => void): HudSystem {
  const $ = (id: string) => document.getElementById(id);
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('#shop button')];
  const handlers: Array<[HTMLButtonElement, () => void]> = [];

  for (const b of buttons) {
    const k = b.dataset.u as UpgradeKey | undefined;
    if (!k) continue;
    const fn = () => buy(k);
    b.addEventListener('click', fn);
    handlers.push([b, fn]);
  }

  let tt: number | undefined;
  let bt: number | undefined;
  const queue: Array<[string, string]> = [];

  function nextBanner() {
    const e = $('banner');
    const b = queue[0];
    if (!e || !b) return;
    const bold = e.querySelector('b');
    const span = e.querySelector('span');
    if (bold) bold.textContent = b[0];
    if (span) span.textContent = b[1];
    e.classList.add('on');
    bt = window.setTimeout(() => {
      e.classList.remove('on');
      bt = window.setTimeout(() => {
        queue.shift();
        if (queue.length) nextBanner();
      }, 300);
    }, 2400);
  }

  return {
    refresh() {
      const coins = $('coins');
      const carry = $('carry');
      const ants = $('ants');
      const lvl = $('lvl');
      const bar = $('bar');
      if (coins) coins.textContent = String(S.coins);
      if (carry) carry.textContent = S.carried + '/' + S.cap;
      if (ants) ants.textContent = String(S.up.ant);
      if (lvl) lvl.textContent = 'Colony Lv ' + S.level;
      if (bar) bar.style.width = (100 * S.colony) / S.goal + '%';

      const list = $('orders');
      if (list) {
        while (list.children.length < S.orders.length) {
          list.insertAdjacentHTML(
            'beforeend',
            '<div class="order"><span></span><em></em><div class="barwrap"><div></div></div></div>',
          );
        }
        while (list.children.length > S.orders.length) {
          list.lastElementChild?.remove();
        }
        S.orders.forEach((o, i) => {
          const e = list.children[i];
          if (!e) return;
          const span = e.querySelector('span');
          const em = e.querySelector('em');
          const fill = e.querySelector<HTMLElement>('.barwrap div');
          if (span) span.textContent = o.label;
          if (em) em.innerHTML = '<i class="coin"></i>' + o.reward;
          if (fill) fill.style.width = (100 * o.have) / o.need + '%';
        });
      }

      for (const b of buttons) {
        const k = b.dataset.u as UpgradeKey | undefined;
        if (!k) continue;
        const l = S.up[k];
        const maxed = l >= MAX[k];
        const lvEl = b.querySelector('.lv');
        const small = b.querySelector('small');
        if (lvEl) lvEl.textContent = `Lv ${l}/${MAX[k]}`;
        if (small) {
          small.innerHTML = maxed
            ? 'Maxed'
            : '<i class="coin"></i>' + COST[k](l);
        }
        b.disabled = maxed || S.coins < COST[k](l);
      }
    },
    setHudVisible(visible: boolean) {
      const ids = ['hud', 'orders', 'frenzy', 'skills', 'shop', 'hint', 'btn-pause', 'mute', 'stage-btn'];
      for (const id of ids) {
        const el = $(id);
        if (el) el.hidden = !visible;
      }
      if (!visible) {
        const arrow = $('arrow');
        const combo = $('combo');
        const buffsEl = $('buffs');
        if (arrow) arrow.hidden = true;
        if (combo) combo.hidden = true;
        if (buffsEl) buffsEl.hidden = true;
      }
    },
    setStagePill(label: string, pct: number, ready: boolean) {
      const btn = $('stage-btn');
      const txt = $('stage-btn-label');
      const fill = $('stage-btn-fill');
      if (txt) txt.textContent = label;
      if (fill) fill.style.width = `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%`;
      if (btn) btn.classList.toggle('ready', ready);
    },
    setTutorial(step: number | null, progressText = '') {
      const box = $('tutorial');
      if (!box) return;
      if (!step || step < 1 || step > 3) {
        box.hidden = true;
        return;
      }
      const info = TUT_STEPS[step - 1];
      const badge = $('tut-step-badge');
      const title = $('tut-title');
      const desc = $('tut-desc');
      const prog = $('tut-prog');
      if (badge) badge.textContent = info.badge;
      if (title) title.textContent = info.title;
      if (desc) desc.textContent = info.desc;
      if (prog) prog.textContent = progressText;
      for (let i = 1; i <= 3; i++) {
        const art = $('tut-art-' + i);
        if (art) art.hidden = i !== step;
      }
      box.hidden = false;
    },
    banner(t: string, s: string) {
      if (queue.length > 2 || queue.some((q) => q[0] === t)) return;
      queue.push([t, s]);
      if (queue.length === 1) nextBanner();
    },
    toast(m: string) {
      const e = $('toast');
      if (!e) return;
      e.textContent = m;
      e.classList.add('on');
      window.clearTimeout(tt);
      tt = window.setTimeout(() => e.classList.remove('on'), 2600);
    },
    floatText(x: number, y: number, text: string, gold = false) {
      const layer = $('float-layer');
      if (!layer) return;
      if (layer.children.length > 14) {
        layer.firstElementChild?.remove();
      }
      const el = document.createElement('span');
      el.className = 'float-pop' + (gold ? ' gold' : '');
      el.textContent = text;
      el.style.left = `${Math.round(Math.min(innerWidth - 40, Math.max(40, x)))}px`;
      el.style.top = `${Math.round(Math.min(innerHeight - 60, Math.max(50, y)))}px`;
      layer.appendChild(el);
      window.setTimeout(() => el.remove(), 950);
    },
    hideHint() {
      const e = $('hint');
      if (e) e.style.opacity = '0';
    },
    frenzy(fill: number, active: boolean) {
      const bar = $('frenzybar');
      const box = $('frenzy');
      const label = $('frenzylabel');
      if (bar) bar.style.width = 100 * fill + '%';
      if (box) box.classList.toggle('on', active);
      if (label) label.textContent = active ? 'FRENZY x1.65' : 'Frenzy';
    },
    combo(n: number) {
      const el = $('combo');
      if (!el) return;
      if (n >= 2) {
        el.hidden = false;
        el.textContent = `Combo x${n}`;
      } else {
        el.hidden = true;
      }
    },
    buffs(lines: string[]) {
      const el = $('buffs');
      if (!el) return;
      if (lines.length === 0) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.textContent = '';
      for (const line of lines) {
        const span = document.createElement('span');
        span.className = 'buff-line';
        span.textContent = line;
        el.appendChild(span);
      }
    },
    skills(dashCdRatio: number, rallyCdRatio: number) {
      const d = $('btn-dash') as HTMLButtonElement | null;
      const r = $('btn-rally') as HTMLButtonElement | null;
      if (d) {
        d.disabled = dashCdRatio > 0;
        const fill = d.querySelector<HTMLElement>('.cd');
        if (fill) fill.style.height = Math.round(dashCdRatio * 100) + '%';
      }
      if (r) {
        r.disabled = rallyCdRatio > 0;
        const fill = r.querySelector<HTMLElement>('.cd');
        if (fill) fill.style.height = Math.round(rallyCdRatio * 100) + '%';
      }
    },
    modal(
      title: string,
      sub: string,
      choices: HudChoice[],
      pick: (k: string) => void,
    ) {
      const modal = $('modal');
      const mtitle = $('mtitle');
      const msub = $('msub');
      const box = $('mchoices');
      if (!modal || !mtitle || !msub || !box) return;
      mtitle.textContent = title;
      msub.textContent = sub;
      box.textContent = '';
      const openedAt = performance.now();
      for (const c of choices) {
        const b = document.createElement('button');
        const iconWrap = document.createElement('span');
        iconWrap.className = 'perk-art';
        iconWrap.innerHTML =
          PERK_ICONS[c.k] ||
          '<svg viewBox="0 0 36 36" width="36" height="36"><circle cx="18" cy="18" r="14" fill="#f4c542" stroke="#9e6d08" stroke-width="2.5"/></svg>';
        const n = document.createElement('b');
        const d = document.createElement('small');
        n.textContent = c.n;
        d.textContent = c.d;
        b.append(iconWrap, n, d);
        box.append(b);
        b.addEventListener('click', () => {
          if (performance.now() - openedAt < 350) return;
          modal.hidden = true;
          pick(c.k);
        });
      }
      modal.hidden = false;
    },
    worldModal(cfg: WorldModalConfig) {
      const wrap = $('world-modal');
      const titleEl = $('wm-title');
      const subEl = $('wm-sub');
      const coinsEl = $('wm-coins-val');
      const tabsEl = $('wm-tabs');
      const gridEl = $('wm-grid');
      const closeBtn = $('wm-close') as HTMLButtonElement | null;
      if (!wrap || !titleEl || !subEl || !coinsEl || !tabsEl || !gridEl) return;

      titleEl.textContent = cfg.title;
      subEl.textContent = cfg.sub;
      coinsEl.textContent = String(S.coins);

      if (cfg.tabs && cfg.tabs.length > 0) {
        tabsEl.hidden = false;
        tabsEl.textContent = '';
        for (const tab of cfg.tabs) {
          const tb = document.createElement('button');
          tb.type = 'button';
          tb.textContent = tab.label;
          tb.className = tab.active ? 'active' : '';
          tb.addEventListener('click', tab.onSelect);
          tabsEl.appendChild(tb);
        }
      } else {
        tabsEl.hidden = true;
      }

      gridEl.textContent = '';
      for (const item of cfg.items) {
        const card = document.createElement('div');
        card.className = 'wm-item';

        const head = document.createElement('div');
        head.className = 'wm-item-head';
        const icon = document.createElement('span');
        icon.className = 'wm-item-icon';
        icon.innerHTML =
          WORLD_ICONS[item.id] ||
          '<svg viewBox="0 0 36 36" width="32" height="32"><circle cx="18" cy="18" r="12" fill="#ffd23e"/></svg>';
        const info = document.createElement('div');
        info.className = 'wm-item-info';
        const b = document.createElement('b');
        b.textContent = item.name;
        const sm = document.createElement('small');
        sm.textContent = item.desc;
        info.append(b, sm);
        head.append(icon, info);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'wm-item-btn' +
          (item.btnClass === 'equipped'
            ? ' equipped'
            : item.btnClass === 'equip'
              ? ' equip'
              : '');
        btn.textContent = item.btnLabel;
        btn.disabled = Boolean(item.disabled);
        btn.addEventListener('click', item.onAction);

        card.append(head, btn);
        gridEl.appendChild(card);
      }

      if (closeBtn) {
        closeBtn.onclick = () => {
          wrap.hidden = true;
          cfg.onClose();
        };
      }
      wrap.hidden = false;
    },
    closeWorldModal() {
      const wrap = $('world-modal');
      if (wrap) wrap.hidden = true;
    },
    storyModal(cfg: StoryModalConfig) {
      const wrap = $('story-modal');
      const badgeEl = $('st-badge');
      const titleEl = $('st-title');
      const portraitEl = $('st-portrait');
      const speakerEl = $('st-speaker');
      const textEl = $('st-text');
      const metaEl = $('st-meta');
      const actionsEl = $('st-actions');
      if (!wrap || !badgeEl || !titleEl || !portraitEl || !speakerEl || !textEl || !metaEl || !actionsEl) return;

      badgeEl.textContent = cfg.badge;
      titleEl.textContent = cfg.title;
      portraitEl.innerHTML = SPEAKER_PORTRAITS[cfg.speaker] || SPEAKER_PORTRAITS.queen;
      speakerEl.textContent = cfg.speakerName;
      textEl.textContent = cfg.text;

      metaEl.textContent = '';
      if (cfg.metaLines && cfg.metaLines.length > 0) {
        metaEl.hidden = false;
        for (const line of cfg.metaLines) {
          const span = document.createElement('span');
          span.className = 'st-chip';
          span.textContent = line;
          metaEl.appendChild(span);
        }
      } else {
        metaEl.hidden = true;
      }

      actionsEl.textContent = '';
      for (const act of cfg.actions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className =
          act.variant === 'primary'
            ? 'btn-primary'
            : act.variant === 'reward'
              ? 'btn-reward'
              : 'btn-secondary';
        b.textContent = act.label;
        b.disabled = Boolean(act.disabled);
        b.addEventListener('click', act.onClick);
        actionsEl.appendChild(b);
      }
      wrap.hidden = false;
    },
    closeStoryModal() {
      const wrap = $('story-modal');
      if (wrap) wrap.hidden = true;
    },
    setAdLoading(loading: boolean, label = 'Loading video...') {
      const el = $('ad-overlay');
      const txt = $('ad-overlay-text');
      if (txt) txt.textContent = label;
      if (el) el.hidden = !loading;
    },
    arrow(a: ArrowState | null) {
      const e = $('arrow');
      if (!e) return;
      e.hidden = !a;
      if (!a) return;
      e.style.transform = `translate(${a.x}px,${a.y}px)`;
      const icon = e.firstElementChild as HTMLElement | null;
      const label = e.lastElementChild as HTMLElement | null;
      if (icon) icon.style.transform = `rotate(${a.angle}rad)`;
      if (label) label.textContent = a.label;
      e.classList.toggle('gold', a.gold);
    },
    dispose() {
      window.clearTimeout(tt);
      window.clearTimeout(bt);
      for (const [b, fn] of handlers) {
        b.removeEventListener('click', fn);
      }
    },
  };
}
