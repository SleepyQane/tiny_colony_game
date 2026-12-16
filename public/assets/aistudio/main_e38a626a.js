import * as THREE from 'three';
import { createWorld, heightAt, resolveColliders, WORLD_RADIUS } from './world.js';
import { createAnt } from './ant.js';
import { createInput } from './input.js';
import { S, COST, MAX, applyUp, save, load } from './state.js';
import { createFood, FOODS, CRUMB_GEOS, CRUMB_MAT } from './food.js';
import { createHazards } from './hazards.js';
import { createColony } from './colony.js';
import { createFx } from './fx.js';
import { createHud } from './hud.js';
import { sfx } from './audio.js';
import { PERKS, FRENZY_GOAL, frenzyTime, coinMult, perk, fillOrders, advance, addColony, perkChoices, takePerk, claimDaily } from './progress.js';

const PLAYER_R = .35, app = document.getElementById('app'), pauseEl = document.getElementById('pause');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
catch (e) { app.innerHTML = '<p class="fatal">This game needs WebGL. Try another browser or enable hardware acceleration.</p>'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 400);
const world = createWorld(scene), ant = createAnt(), input = createInput(), fx = createFx(scene), food = createFood(scene);
scene.add(ant.group);
// Carried food is dragged along in a line behind the ant, following its own path.
const haul = [], line = [], mod = { speed: 1 };
let stun = 0;

const pos = new THREE.Vector3(0, 0, 7), vel = { x: 0, z: 0 }, look = new THREE.Vector3(), desired = new THREE.Vector3(), focus = new THREE.Vector3(), trail = [];
let yaw = 0, zoom = 1, zoomTarget = 1, baseZoom = 1, time = 0, paused = false, depT = 0, saveT = 0;
const OFFSET = new THREE.Vector3(0, 7.5, 6.5), hillR = () => 5 * world.hill.scale.x;

const hud = createHud(buy);
function rebuildStack() { // keep one mesh per carried item (at most 30 shown)
  while (line.length > Math.min(S.carried, 30)) scene.remove(line.pop());
  while (line.length < Math.min(S.carried, 30)) {
    const m = new THREE.Mesh(CRUMB_GEOS[haul[line.length] ?? 0], CRUMB_MAT); m.scale.setScalar(.22); m.castShadow = true;
    m.position.copy(pos); scene.add(m); line.push(m);
  }
}
function placeLine(dt) {
  let px = pos.x, pz = pos.z, ti = 0, need = 1.1;
  for (let i = 0; i < line.length; i++) {
    while (ti < trail.length && Math.hypot(trail[ti].x - px, trail[ti].z - pz) < need) ti++;
    const t = trail[ti] || { x: px - Math.sin(yaw) * need, z: pz - Math.cos(yaw) * need }, m = line[i], k = Math.min(1, dt * 14);
    m.position.x += (t.x - m.position.x) * k; m.position.z += (t.z - m.position.z) * k;
    m.position.y = heightAt(m.position.x, m.position.z) + .22; px = t.x; pz = t.z; need = .45;
  }
}
function setHill() { // size is capped so the hill never swallows the meadow
  const s = Math.min(1.6, 1.1 ** (S.level - 1)); world.hill.scale.setScalar(s); world.hillCollider.r = 3.1 * s;
}
let frenzy = 0, idle = 0, bank = 0; // bank keeps fractions of boosted coins
function finish(done) { for (const o of done) { S.coins += o.reward; hud.banner('Order complete!', o.label + '  +' + o.reward + ' coins'); sfx.order(); } }
function level(n) { // colony points, perk picks and unlocks
  if (!addColony(n)) return;
  setHill(); food.setLevel(S.level); sfx.level();
  const fresh = FOODS.filter(f => f.lv === S.level).map(f => f.n);
  if (fresh.length) hud.banner('New big food!', fresh.join(', ') + ' now appears in the meadow');
  save();
}
function choosePerk() {
  hud.modal('Colony level ' + S.level + '!', 'Choose one perk to keep', perkChoices().map(k => ({ k, n: PERKS[k].n, d: PERKS[k].d })),
    k => { takePerk(k); sfx.buy(); hud.refresh(); save(); });
}
function startFrenzy() {
  frenzy = frenzyTime(); S.frenzy = 0; food.shower(); sfx.frenzy();
  hud.banner('Feeding frenzy!', 'Double coins, more speed and food everywhere');
}
function deliver(n, x, z, name, kinds, mine) {
  const def = name && FOODS.find(f => f.n === name);
  bank += n * coinMult(frenzy) * (def ? 1 + .25 * perk('team') : 1); const got = Math.floor(bank); bank -= got; S.coins += got;
  fx.burst(x, heightAt(x, z) + .8, z, Math.min(14, 4 + n));
  if (kinds) for (const k of kinds) finish(advance('k' + k));
  if (name) { finish(advance('big')); hud.toast('+' + got + ' from the ' + name.toLowerCase() + '!'); }
  if (mine || name) { idle = 0; if (frenzy <= 0) { S.frenzy += name ? 5 : 1; if (S.frenzy >= FRENZY_GOAL) startFrenzy(); } sfx.drop(S.frenzy); }
  level(n); hud.hideHint(); hud.refresh();
}
const colony = createColony({ scene, hill: world.hill, food, player: pos, trail, onDeliver: deliver, toast: m => hud.toast(m), mod });
const hazards = createHazards({ scene, player: pos, workers: colony.workers, banner: (a, b) => { hud.banner(a, b); if (a === 'Footstep!') sfx.warn(); }, onHit });
function onHit(msg) {
  stun = .7; sfx.warn(); hud.toast(msg);
  if (S.carried) { food.drop(pos.x, pos.z, haul.slice(0, S.carried)); haul.length = 0; S.carried = 0; rebuildStack(); hud.refresh(); }
}
function buy(k) {
  const l = S.up[k]; if (l >= MAX[k]) return; const c = COST[k](l); if (S.coins < c) return;
  sfx.buy(); S.coins -= c; S.up[k]++; applyUp(); if (k === 'ant') colony.add(); hud.refresh(); save();
}
const returning = load(); applyUp(); setHill(); food.setLevel(S.level); for (let i = 0; i < S.up.ant; i++) colony.add(); fillOrders();
const gift = claimDaily(new Date(), !returning);
if (gift) hud.modal('Daily gift', 'Day ' + gift.streak + ' in a row. Come back tomorrow for more.', [{ k: 'ok', n: '+' + gift.coins + ' coins', d: 'Collect' }], () => { sfx.order(); save(); });
hud.refresh();
const muteBtn = document.getElementById('mute'), muteText = () => { muteBtn.textContent = sfx.muted ? 'Sound off' : 'Sound on'; };
muteBtn.addEventListener('click', () => { sfx.toggle(); muteText(); muteBtn.blur(); }); muteText();

function resize() {
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  baseZoom = camera.aspect < 1 ? 1.5 : 1;
}
addEventListener('resize', resize); resize();
addEventListener('wheel', e => { zoomTarget = THREE.MathUtils.clamp(zoomTarget + e.deltaY * .001, .6, 2); }, { passive: true });
function setPaused(p) { paused = p; pauseEl.hidden = !p; if (p) save(); }
addEventListener('keydown', e => { if (e.code === 'Escape') setPaused(!paused); });
pauseEl.addEventListener('pointerdown', () => setPaused(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
addEventListener('pagehide', save);

function step(dt) {
  time += dt;
  stun -= dt; mod.speed = hazards.raining ? .8 : 1;
  if (frenzy > 0) { frenzy -= dt; mod.speed *= 1.3; }
  else if ((idle += dt) > 8 && S.frenzy > 0) { idle = 6.5; S.frenzy--; } // the meter drains if you stop delivering
  const v = input.vector(), k = 1 - Math.exp(-(v.len > 0 ? 10 : 14) * dt), maxSp = stun > 0 ? 0 : S.speed * mod.speed * (1 - Math.min(.25, S.carried * .02)); // heavy loads slow you down
  vel.x += (v.x * maxSp - vel.x) * k; vel.z += (v.z * maxSp - vel.z) * k;
  pos.x += vel.x * dt; pos.z += vel.z * dt; resolveColliders(pos, PLAYER_R);
  const r = Math.hypot(pos.x, pos.z); if (r > WORLD_RADIUS) { pos.x *= WORLD_RADIUS / r; pos.z *= WORLD_RADIUS / r; }
  pos.y = heightAt(pos.x, pos.z);
  if (v.len > 0) { const l = trail[0]; if (!l || Math.hypot(l.x - pos.x, l.z - pos.z) > .12) { trail.unshift({ x: pos.x, z: pos.z }); if (trail.length > 300) trail.pop(); } }

  for (let i = food.crumbs.length - 1; i >= 0 && S.carried < S.cap; i--) { // pick up
    const c = food.crumbs[i];
    if (!(c.lock > 0) && Math.hypot(c.x - pos.x, c.z - pos.z) < (frenzy > 0 ? 2.8 : 1.4)) { sfx.pick(S.carried); food.removeCrumb(c); haul[S.carried] = c.kind; S.carried++; fx.burst(c.x, c.m.position.y, c.z, 4); rebuildStack(); hud.refresh(); }
  }
  if (S.carried > 0 && Math.hypot(pos.x, pos.z) < hillR()) { // deliver one crumb at a time
    depT -= dt; if (depT <= 0) { depT = .1; S.carried--; rebuildStack(); deliver(1, pos.x, pos.z, undefined, [haul[S.carried]], true); }
  }
  const sp = Math.hypot(vel.x, vel.z); let turn = 0;
  if (sp > .4) { const diff = Math.atan2(Math.sin(Math.atan2(vel.x, vel.z) - yaw), Math.cos(Math.atan2(vel.x, vel.z) - yaw)), inc = diff * Math.min(1, dt * 12); yaw += inc; turn = inc / dt; }
  ant.group.position.copy(pos); ant.group.rotation.y = yaw; ant.update(dt, Math.min(1, sp / S.speed), turn);

  const g = food.gold;
  if (g && Math.hypot(g.x - pos.x, g.z - pos.z) < 1.8) { // golden seed: instant reward
    const got = Math.round((15 + 5 * S.level) * coinMult(frenzy)); S.coins += got; food.removeGold();
    fx.burst(pos.x, pos.y + 1, pos.z, 30); sfx.gold(); hud.toast('Golden seed! +' + got); finish(advance('gold')); level(10); hud.refresh();
  }
  placeLine(dt);
  food.update(dt, 1 + .25 * perk('nose')); colony.update(dt); fx.update(dt);
  hazards.update(dt, S.level > 2, () => food.shower());
  world.weather(hazards.raining, dt);
  zoom += (zoomTarget * baseZoom - zoom) * Math.min(1, dt * 6);
  focus.set(pos.x, pos.y + .5, pos.z); desired.copy(OFFSET).multiplyScalar(zoom).add(focus);
  const ck = 1 - Math.exp(-6 * dt); camera.position.lerp(desired, ck); look.lerp(focus, ck); camera.lookAt(look);
  world.update(time, focus, camera.position, dt);
  saveT += dt; if (saveT > 5) { saveT = 0; save(); }
}
camera.position.copy(OFFSET).add(pos); look.copy(pos); camera.lookAt(look);
const timer = new THREE.Timer();
const proj = new THREE.Vector3();
function pointer() { // arrow to the golden seed, or home when your line is full
  const g = food.gold, home = S.carried >= S.cap;
  if (!g && !home) return null;
  proj.set(g ? g.x : 0, g ? g.y : 2, g ? g.z : 0).project(camera);
  if (Math.abs(proj.x) < .85 && Math.abs(proj.y) < .75 && proj.z < 1) return null;
  const dx = (g ? g.x : 0) - pos.x, dz = (g ? g.z : 0) - pos.z, angle = Math.atan2(dz, dx), r = Math.min(innerWidth, innerHeight) * .28;
  return { x: innerWidth / 2 + Math.cos(angle) * r, y: innerHeight / 2 + Math.sin(angle) * r, angle, label: g ? 'Golden ' + Math.ceil(g.life) + 's' : 'Anthill', gold: !!g };
}
renderer.setAnimationLoop(() => { timer.update(); const dt = Math.min(timer.getDelta(), .05); const modalOpen = !document.getElementById('modal').hidden;
  if (!paused && !modalOpen) {
    step(dt); if (S.picks > 0) choosePerk();
    hud.frenzy(frenzy > 0 ? frenzy / frenzyTime() : S.frenzy / FRENZY_GOAL, frenzy > 0); hud.arrow(pointer());
  }
  renderer.render(scene, camera); });
