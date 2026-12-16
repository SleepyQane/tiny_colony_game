import { S, COST, MAX } from './state.js';
const $ = id => document.getElementById(id), buttons = [...document.querySelectorAll('#shop button')];
export function createHud(buy) {
  buttons.forEach(b => b.addEventListener('click', () => buy(b.dataset.u)));
  let tt, bt;
  const queue = [];
  function nextBanner() {
    const e = $('banner'), b = queue[0]; e.querySelector('b').textContent = b[0]; e.querySelector('span').textContent = b[1]; e.classList.add('on');
    bt = setTimeout(() => { e.classList.remove('on'); bt = setTimeout(() => { queue.shift(); if (queue.length) nextBanner(); }, 300); }, 2400);
  }
  return {
    refresh() { // called on state changes only, never per frame
      $('coins').textContent = S.coins; $('carry').textContent = S.carried + '/' + S.cap; $('ants').textContent = S.up.ant;
      $('lvl').textContent = 'Colony Lv ' + S.level; $('bar').style.width = (100 * S.colony / S.goal) + '%';
      const list = $('orders');
      while (list.children.length < S.orders.length) list.insertAdjacentHTML('beforeend', '<div class="order"><span></span><em></em><div class="barwrap"><div></div></div></div>');
      S.orders.forEach((o, i) => {
        const e = list.children[i]; e.querySelector('span').textContent = o.label; e.querySelector('em').innerHTML = '<i class="coin"></i>' + o.reward;
        e.querySelector('.barwrap div').style.width = (100 * o.have / o.need) + '%';
      });
      for (const b of buttons) {
        const k = b.dataset.u, l = S.up[k], maxed = l >= MAX[k];
        b.querySelector('small').innerHTML = maxed ? 'Maxed' : '<i class="coin"></i>' + COST[k](l); b.disabled = maxed || S.coins < COST[k](l);
      }
    },
    banner(t, s) { if (queue.length > 2 || queue.some(q => q[0] === t)) return; queue.push([t, s]); if (queue.length === 1) nextBanner(); },
    toast(m) { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); },
    hideHint() { $('hint').style.opacity = 0; },
    frenzy(fill, active) { $('frenzybar').style.width = (100 * fill) + '%'; $('frenzy').classList.toggle('on', active); $('frenzylabel').textContent = active ? 'FRENZY x2' : 'Frenzy'; },
    modal(title, sub, choices, pick) { // blocking choice card; the game is frozen while it is open
      $('mtitle').textContent = title; $('msub').textContent = sub; const box = $('mchoices'); box.textContent = '';
      for (const c of choices) {
        const b = document.createElement('button'), n = document.createElement('b'), d = document.createElement('small');
        n.textContent = c.n; d.textContent = c.d; b.append(n, d); box.append(b);
        const openedAt = performance.now(); // ignore accidental taps in the first moment
        b.addEventListener('click', () => { if (performance.now() - openedAt < 350) return; $('modal').hidden = true; pick(c.k); });
      }
      $('modal').hidden = false;
    },
    arrow(a) { // screen-edge pointer: {x, y, angle, label, gold} or null
      const e = $('arrow'); e.hidden = !a; if (!a) return;
      e.style.transform = 'translate(' + a.x + 'px,' + a.y + 'px)'; e.firstElementChild.style.transform = 'rotate(' + a.angle + 'rad)';
      e.lastElementChild.textContent = a.label; e.classList.toggle('gold', a.gold);
    }
  };
}
