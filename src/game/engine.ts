import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorld, heightAt, resolveColliders, WORLD_RADIUS } from './world';
import { createAnt } from './ant';
import { createInput } from './input';
import {
  KEY,
  S,
  COST,
  MAX,
  applyUp,
  save,
  load,
  resetState,
  countOutposts,
  type UpgradeKey,
} from './state';
import { createFood, FOODS, CRUMB_GEOS, CRUMB_MAT } from './food';
import { createHazards } from './hazards';
import { createColony } from './colony';
import { createFx } from './fx';
import { createNpcs } from './npcs';
import { createEvents } from './events';
import { createHud, type ArrowState, type WorldModalItem } from './hud';
import { sfx } from './audio';
import { settings, loadSettings, saveSettings } from './settings';
import { platform, initPlatform, storage } from './platform';
import {
  STAGES,
  getStageDef,
  evaluateStageGoals,
  type StageId,
} from './stages';
import {
  OUTPOSTS,
  PIP_ITEMS,
  ANT_SKINS,
  ANTHILL_DECORS,
  TAILOR_PAD_POS,
  type OutpostId,
  type PipItemId,
} from './catalog';
import {
  PERKS,
  FRENZY_GOAL,
  frenzyTime,
  coinMult,
  perk,
  fillOrders,
  advance,
  addColony,
  perkChoices,
  takePerk,
  claimDaily,
  nextDailyCoins,
} from './progress';

const PLAYER_R = 0.35;
const OFFSET = new THREE.Vector3(0, 8.2, 7.2);
const LANDMARKS: Record<number, string> = {
  2: 'Twig Archway & Banner built!',
  3: 'Mushroom Lanterns & Pantry built!',
  4: 'Lookout Turret & Clover Ring built!',
  5: 'Royal Amber Spire & Stone Roads built!',
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function mountTinyColony(app: HTMLElement): () => void {
  platform.loadingStart();
  void initPlatform();
  loadSettings();

  const titleEl = document.getElementById('title-overlay');
  const playBtn = document.getElementById('btn-play') as HTMLButtonElement | null;
  const titleSettingsBtn = document.getElementById('btn-title-settings') as HTMLButtonElement | null;
  const titleSubEl = document.getElementById('title-sub');

  const settingsModalEl = document.getElementById('settings-modal');
  const settingsTitleEl = document.getElementById('settings-title');
  const resumeBtn = document.getElementById('btn-resume') as HTMLButtonElement | null;
  const pauseBtn = document.getElementById('btn-pause') as HTMLButtonElement | null;
  const modalEl = document.getElementById('modal');
  const worldModalEl = document.getElementById('world-modal');
  const storyModalEl = document.getElementById('story-modal');
  const stageBtn = document.getElementById('stage-btn') as HTMLButtonElement | null;
  const muteBtn = document.getElementById('mute') as HTMLButtonElement | null;
  const dashBtn = document.getElementById('btn-dash') as HTMLButtonElement | null;
  const rallyBtn = document.getElementById('btn-rally') as HTMLButtonElement | null;
  const tutSkipBtn = document.getElementById('tut-skip') as HTMLButtonElement | null;
  const ctxLostEl = document.getElementById('context-lost');

  const volMusicEl = document.getElementById('vol-music') as HTMLInputElement | null;
  const volMusicVal = document.getElementById('vol-music-val');
  const volSfxEl = document.getElementById('vol-sfx') as HTMLInputElement | null;
  const volSfxVal = document.getElementById('vol-sfx-val');
  const settingsMuteBtn = document.getElementById('btn-settings-mute') as HTMLButtonElement | null;
  const shadowsBtn = document.getElementById('btn-shadows') as HTMLButtonElement | null;
  const replayTutBtn = document.getElementById('btn-replay-tut') as HTMLButtonElement | null;
  const feedbackBtn = document.getElementById('btn-feedback') as HTMLButtonElement | null;
  const feedbackModalEl = document.getElementById('feedback-modal');
  const fbCloseBtn = document.getElementById('fb-close') as HTMLButtonElement | null;
  const fbMoodsEl = document.getElementById('fb-moods');
  const fbCatsEl = document.getElementById('fb-cats');
  const fbNoteEl = document.getElementById('fb-note') as HTMLTextAreaElement | null;
  const fbStatusEl = document.getElementById('fb-status');
  const fbCopyBtn = document.getElementById('fb-copy') as HTMLButtonElement | null;
  const fbSaveBtn = document.getElementById('fb-save') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement | null;
  const resetConfirmEl = document.getElementById('reset-confirm');
  const resetYesBtn = document.getElementById('btn-reset-yes') as HTMLButtonElement | null;
  const resetNoBtn = document.getElementById('btn-reset-no') as HTMLButtonElement | null;

  const isSoftwareGl = detectSoftwareGl();

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    app.innerHTML =
      '<p class="fatal">This game needs WebGL. Try another browser or enable hardware acceleration.</p>';
    throw e;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const isCoarsePointer =
    typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(devicePixelRatio, isCoarsePointer ? 1.5 : 2));
  renderer.shadowMap.enabled = !isSoftwareGl && settings.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.style.outline = 'none';
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  let envTex: THREE.Texture | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.35;
    pmrem.dispose();
  } catch {
    envTex = null;
  }

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 450);
  const world = createWorld(scene);
  world.setShadows(!isSoftwareGl && settings.shadows);
  const ant = createAnt();
  const input = createInput();
  const fx = createFx(scene);
  const food = createFood(scene);
  scene.add(ant.group);

  const rallyRingMat = new THREE.MeshBasicMaterial({
    color: 0x8ccf62,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rallyRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.3, 32), rallyRingMat);
  rallyRing.rotation.x = -Math.PI / 2;
  rallyRing.visible = false;
  scene.add(rallyRing);
  let rallyPulse = 0;

  const haul: number[] = [];
  const line: THREE.Mesh[] = [];
  const mod = { speed: 1 };
  let stun = 0;

  const pos = new THREE.Vector3(0, 0, 7);
  const vel = { x: 0, z: 0 };
  const look = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const focus = new THREE.Vector3();
  const trail: Array<{ x: number; z: number }> = [];

  let yaw = 0;
  let zoom = 1;
  let zoomTarget = 1;
  let baseZoom = 1;
  let time = 0;
  let mode: 'title' | 'playing' = 'title';
  let paused = false;
  let settingsFromTitle = false;
  let contextLost = false;
  let depT = 0;
  let saveT = 0;

  // Tutorial state
  let tutStep: number | null = null;
  let tutPicked = 0;
  let tutStep3Timer = 0;

  // Active player skills & physics
  let dashT = 0;
  let dashCd = 0;
  let rallyCd = 0;
  let airY = 0;
  let airVy = 0;
  let magnetT = 0;
  let turboT = 0;
  let lureT = 0;
  let fountainT = 0;
  let shrineT = 0;
  let combo = 0;
  let comboT = 0;

  let tailorReady = true;
  const outpostReady: Record<OutpostId, boolean> = {
    fountain: true,
    bridge: true,
    shrine: true,
    gazebo: true,
  };
  let styleTab: 'skins' | 'decor' = 'skins';

  const hillR = () => 5 * world.hill.scale.x;

  let frenzy = 0;
  let idle = 0;
  let bank = 0;
  let shake = 0;
  let stageCheckT = 0;
  let stagePromptOpen = false;
  let adPaused = false;

  const popProj = new THREE.Vector3();
  const hud = createHud(buy);

  function spawnFloatAt(x: number, y: number, z: number, text: string, gold = false) {
    popProj.set(x, y, z).project(camera);
    if (popProj.z > 1) return;
    const sx = (popProj.x * 0.5 + 0.5) * innerWidth;
    const sy = (-popProj.y * 0.5 + 0.5) * innerHeight;
    hud.floatText(sx, sy, text, gold);
  }

  function updateStagePill() {
    if (S.stageCleared >= 4) {
      const theme = getStageDef(S.activeStageTheme);
      hud.setStagePill(`Endless · ${theme.name}`, 1, false);
      return;
    }
    const def = getStageDef(S.stage);
    const ev = evaluateStageGoals(def, S.level, S.ordersDone, countOutposts());
    hud.setStagePill(
      ev.complete ? `${def.chapter} Ready!` : `${def.chapter} · ${def.name}`,
      ev.ratio,
      ev.complete,
    );
  }

  function updateTutorialDisplay() {
    if (tutStep === 1) {
      hud.setTutorial(1, `${Math.min(2, tutPicked)} / 2 crumbs`);
    } else if (tutStep === 2) {
      hud.setTutorial(2, 'Walk to center anthill');
    } else if (tutStep === 3) {
      hud.setTutorial(3, 'Press Space or E');
    } else {
      hud.setTutorial(null);
    }
  }

  function finishTutorial() {
    tutStep = null;
    settings.tutorialDone = true;
    saveSettings();
    hud.setTutorial(null);
  }

  function rebuildStack() {
    while (line.length > Math.min(S.carried, 30)) {
      const popped = line.pop();
      if (popped) scene.remove(popped);
    }
    while (line.length < Math.min(S.carried, 30)) {
      const m = new THREE.Mesh(
        CRUMB_GEOS[haul[line.length] ?? 0],
        CRUMB_MAT,
      );
      m.scale.setScalar(0.22);
      m.castShadow = true;
      m.position.copy(pos);
      scene.add(m);
      line.push(m);
    }
  }

  function placeLine(dt: number) {
    let px = pos.x;
    let pz = pos.z;
    let ti = 0;
    let need = 1.1;
    for (let i = 0; i < line.length; i++) {
      while (
        ti < trail.length &&
        Math.hypot(trail[ti].x - px, trail[ti].z - pz) < need
      ) {
        ti++;
      }
      const t = trail[ti] || {
        x: px - Math.sin(yaw) * need,
        z: pz - Math.cos(yaw) * need,
      };
      const m = line[i];
      const k = Math.min(1, dt * 14);
      m.position.x += (t.x - m.position.x) * k;
      m.position.z += (t.z - m.position.z) * k;
      m.position.y = heightAt(m.position.x, m.position.z) + 0.22 + airY * 0.6;
      px = t.x;
      pz = t.z;
      need = 0.45;
    }
  }

  function setHill() {
    const s = Math.min(1.6, 1.1 ** (S.level - 1));
    world.hill.scale.setScalar(s);
    world.hillCollider.r = 3.1 * s;
    world.setColonyVisual(S.level);
  }

  function finish(done: ReturnType<typeof advance>) {
    for (const o of done) {
      S.coins += o.reward;
      hud.banner('Order complete!', o.label + '  +' + o.reward + ' coins');
      sfx.order();
    }
  }

  function level(n: number) {
    const gained = addColony(n);
    if (!gained) return;
    setHill();
    food.setLevel(S.level);
    sfx.level();
    fx.burst(0, 2.5, 0, 36);
    const landmark = LANDMARKS[S.level];
    if (landmark) {
      hud.banner('Colony Lv ' + S.level + '!', landmark);
    }
    const fresh = FOODS.filter((f) => f.lv === S.level).map((f) => f.n);
    if (fresh.length) {
      hud.banner(
        'New big food!',
        fresh.join(', ') + ' now appears in the meadow',
      );
    }
    save();
    syncGameContext();
  }

  function choosePerk() {
    platform.gameplayStop();
    sfx.setMusicDucked(true);
    hud.modal(
      'Colony level ' + S.level + '!',
      'Choose one perk to keep',
      perkChoices().map((k) => ({ k, n: PERKS[k].n, d: PERKS[k].d })),
      (k) => {
        takePerk(k);
        sfx.buy();
        hud.refresh();
        save();
        if (mode === 'playing' && !paused) {
          platform.gameplayStart();
          sfx.setMusicDucked(false);
        }
      },
    );
  }

  function startFrenzy() {
    frenzy = frenzyTime();
    S.frenzy = 0;
    food.shower();
    sfx.frenzy();
    hud.banner(
      'Feeding frenzy!',
      'Double coins, magnet pull & fresh treats!',
    );
  }

  function syncGameContext() {
    platform.setGameContext({
      stage: S.stage,
      level: S.level,
      coins: S.coins,
      ordersDone: S.ordersDone,
      outposts: countOutposts(),
      workers: S.up.ant,
      skin: S.skin,
    });
  }

  function addCombo() {
    combo = Math.min(8, combo + 1);
    comboT = 5.0;
    hud.combo(combo);
  }

  function deliver(
    n: number,
    x: number,
    z: number,
    name?: string,
    kinds?: number[],
    mine = false,
  ) {
    const def = name ? FOODS.find((f) => f.n === name) : undefined;
    const comboMult = mine && combo >= 3 ? 1 + Math.min(0.4, (combo - 2) * 0.08) : 1;
    const stageMult = getStageDef(S.activeStageTheme).palette.coinMult;
    const baseVal = name ? n * 0.55 : n * 0.65;
    bank += baseVal * coinMult(frenzy) * comboMult * stageMult * (def ? 1 + 0.2 * perk('team') : 1);
    const got = Math.floor(bank);
    bank -= got;
    S.coins += got;
    fx.burst(x, heightAt(x, z) + 0.8, z, Math.min(14, 4 + n));
    if (got > 0 && (mine || name)) {
      spawnFloatAt(x, heightAt(x, z) + 1.4, z, `+${got}`, Boolean(name) || got >= 3);
    }
    if (kinds) for (const k of kinds) finish(advance('k' + k));
    if (name) {
      finish(advance('big'));
      hud.toast('+' + got + ' from the ' + name.toLowerCase() + '!');
    }
    if (mine || name) {
      idle = 0;
      if (frenzy <= 0) {
        S.frenzy += name ? 5 : 1;
        if (S.frenzy >= FRENZY_GOAL) startFrenzy();
      }
      sfx.drop(S.frenzy);
      if (mine && tutStep === 2) {
        tutStep = 3;
        tutStep3Timer = 0;
        updateTutorialDisplay();
      }
    }
    level(n);
    updateStagePill();
    hud.hideHint();
    hud.refresh();
  }

  const colony = createColony({
    scene,
    hill: world.hill,
    food,
    player: pos,
    trail,
    onDeliver: (n, x, z, name, kinds) => deliver(n, x, z, name, kinds, false),
    toast: (m) => hud.toast(m),
    mod,
  });

  const npcs = createNpcs({ scene, player: pos, food, fx });
  const events = createEvents({
    scene,
    mushrooms: world.mushrooms,
    bushes: world.bushes,
    food,
    fx,
    npcs,
  });

  function onHit(msg: string) {
    stun = 0.7;
    shake = Math.max(shake, 0.55);
    sfx.warn();
    hud.toast(msg);
    if (S.carried) {
      food.drop(pos.x, pos.z, haul.slice(0, S.carried));
      haul.length = 0;
      S.carried = 0;
      rebuildStack();
      hud.refresh();
    }
  }

  const hazards = createHazards({
    scene,
    player: pos,
    workers: colony.workers,
    banner: (a, b) => {
      hud.banner(a, b);
      if (a === 'Footstep!') sfx.warn();
    },
    onHit,
  });

  function buy(k: UpgradeKey) {
    const l = S.up[k];
    if (l >= MAX[k]) return;
    const c = COST[k](l);
    if (S.coins < c) return;
    sfx.buy();
    S.coins -= c;
    S.up[k]++;
    applyUp();
    ant.setGear(S.up.cap, S.up.spd);
    if (k === 'ant') colony.add();
    hud.refresh();
    save();
  }

  function triggerDash() {
    if (mode !== 'playing' || paused || dashCd > 0 || stun > 0) return;
    dashT = 0.28;
    dashCd = 2.4;
    const v = input.vector();
    const dx = v.len > 0.1 ? v.x : Math.sin(yaw);
    const dz = v.len > 0.1 ? v.z : Math.cos(yaw);
    vel.x = dx * S.speed * 2.5;
    vel.z = dz * S.speed * 2.5;
    fx.burst(pos.x, pos.y + 0.3, pos.z, 10);
    sfx.dash();
    if (tutStep === 3) {
      finishTutorial();
      hud.toast('Tutorial complete! Enjoy the meadow.');
    }
  }

  function triggerRally() {
    if (mode !== 'playing' || paused || rallyCd > 0) return;
    rallyCd = 7.5;
    rallyPulse = 1;
    rallyRing.visible = true;
    rallyRing.position.set(pos.x, pos.y + 0.2, pos.z);
    colony.rally(pos.x, pos.z);
    sfx.rally();
    if (S.up.ant > 0) {
      hud.toast('Rally! Workers are rushing to help you!');
    } else {
      hud.toast('Rally pulse! Recruit ants to summon helpers!');
    }
    if (tutStep === 3) {
      finishTutorial();
      hud.toast('Tutorial complete! Enjoy the meadow.');
    }
  }

  function focusGameCanvas() {
    try {
      window.focus();
      renderer.domElement.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
  }

  function resumeFromWorldModal() {
    adPaused = false;
    hud.setAdLoading(false);
    input.resetTouch();
    if (mode === 'playing' && !paused) {
      platform.gameplayStart();
      sfx.setMusicDucked(false);
      focusGameCanvas();
    }
  }

  function openOutpostModal(id: OutpostId) {
    const def = OUTPOSTS.find((o) => o.id === id);
    if (!def || S.outposts[id]) return;
    platform.gameplayStop();
    sfx.setMusicDucked(true);
    const canAfford = S.coins >= def.cost;
    hud.worldModal({
      title: 'Build ' + def.name,
      sub: def.desc,
      items: [
        {
          id: def.id,
          name: def.name,
          desc: def.benefit,
          btnLabel: canAfford ? `Build · ${def.cost} coins` : `Need ${def.cost} coins`,
          disabled: !canAfford,
          onAction: () => {
            if (S.coins < def.cost || S.outposts[id]) return;
            S.coins -= def.cost;
            S.outposts[id] = true;
            world.setOutposts(S.outposts);
            const sp = world.outpostSpots[id];
            fx.burst(sp.x, heightAt(sp.x, sp.z) + 1.4, sp.z, 32);
            sfx.level();
            hud.refresh();
            save();
            hud.closeWorldModal();
            hud.banner(def.name + ' Built!', def.benefit);
            resumeFromWorldModal();
          },
        },
      ],
      onClose: resumeFromWorldModal,
    });
  }

  function buyPipItem(id: PipItemId) {
    const def = PIP_ITEMS.find((p) => p.id === id);
    if (!def || S.coins < def.cost) return;
    S.coins -= def.cost;
    sfx.buy();
    if (id === 'lure') {
      lureT = 35;
      food.spawnGoldNear(npcs.pip.x, npcs.pip.z, 3, 4.5);
      food.spawnCluster(npcs.pip.x, npcs.pip.z, 8, 3.6);
      hud.toast('Golden Seed Lure! 3 golden seeds & 8 crumbs dropped!');
    } else if (id === 'brew') {
      turboT = 30;
      dashCd = Math.min(dashCd, 0.5);
      hud.toast('Turbo Honey Brew active for 30s!');
    } else if (id === 'magnet') {
      magnetT = 35;
      hud.toast('Magnet Nectar active for 35s!');
    } else if (id === 'bell') {
      startFrenzy();
    }
    hud.refresh();
    save();
    hud.closeWorldModal();
    npcs.scurryPip(true);
    resumeFromWorldModal();
  }

  function openPipShop() {
    platform.gameplayStop();
    input.resetTouch();
    sfx.setMusicDucked(true);
    const items: WorldModalItem[] = PIP_ITEMS.map((item) => ({
      id: item.id,
      name: item.name,
      desc: item.desc,
      btnLabel:
        S.coins >= item.cost ? `Buy · ${item.cost} coins` : `Need ${item.cost} coins`,
      disabled: S.coins < item.cost,
      onAction: () => buyPipItem(item.id),
    }));

    if (platform.hasAdSupport) {
      items.push({
        id: 'ad_gift',
        name: "Pip's Lucky Video Gift",
        desc: 'Watch a short video for +20 coins & 1 Golden Seed nearby!',
        btnClass: 'equip',
        btnLabel: 'Watch Video',
        onAction: () => {
          void (async () => {
            let watched = false;
            try {
              hud.setAdLoading(true, 'Playing reward video...');
              const res = await platform.requestRewardedAd();
              watched = res.watched;
            } catch {
              watched = false;
            } finally {
              hud.setAdLoading(false);
              adPaused = false;
            }
            if (watched) {
              S.coins += 20;
              food.spawnGoldNear(npcs.pip.x, npcs.pip.z, 1, 3.8);
              fx.burst(pos.x, pos.y + 1, pos.z, 26);
              sfx.gold();
              hud.toast('+20 coins & a Golden Seed from Pip!');
              spawnFloatAt(pos.x, pos.y + 1.5, pos.z, '+20', true);
              hud.refresh();
              save();
              hud.closeWorldModal();
              npcs.scurryPip(true);
              resumeFromWorldModal();
            } else {
              hud.toast('Video unavailable right now.');
              focusGameCanvas();
            }
          })();
        },
      });
    }

    hud.worldModal({
      title: "Pip's Merchant Shop",
      sub: 'Trade coins for meadow boosts and golden lures!',
      items,
      onClose: () => {
        npcs.scurryPip(false);
        resumeFromWorldModal();
      },
    });
  }

  function showStageIntro(stageId: StageId) {
    const def = getStageDef(stageId);
    if (S.storySeen >= stageId) {
      resumeFromWorldModal();
      return;
    }
    S.storySeen = stageId;
    save();
    platform.gameplayStop();
    input.resetTouch();
    sfx.setMusicDucked(true);
    sfx.story();
    const lines = [
      `Colony Lv ${def.goals.level}`,
      `${def.goals.orders} Orders`,
    ];
    if (def.goals.outposts > 0) lines.push(`${def.goals.outposts} Outpost${def.goals.outposts > 1 ? 's' : ''}`);
    if (def.palette.coinMult > 1) {
      lines.push(`+${Math.round((def.palette.coinMult - 1) * 100)}% Coin Bonus`);
    }
    hud.storyModal({
      badge: def.chapter,
      title: def.name,
      speaker: def.speaker,
      speakerName: def.speakerName,
      text: def.introLine,
      metaLines: lines,
      actions: [
        {
          label: "Let's Forage!",
          variant: 'primary',
          onClick: () => {
            hud.closeStoryModal();
            resumeFromWorldModal();
          },
        },
      ],
    });
  }

  function openStageClearModal(stageId: StageId) {
    if (stagePromptOpen) return;
    stagePromptOpen = true;
    const def = getStageDef(stageId);
    const nextId = Math.min(4, stageId + 1) as StageId;
    const isFinale = stageId === 4;

    platform.gameplayStop();
    platform.happytime();
    input.resetTouch();
    sfx.setMusicDucked(true);
    sfx.stageClear();

    let busy = false;
    const grantAndAdvance = async (bonusMult: number, playMidgame: boolean) => {
      if (busy) return;
      busy = true;
      hud.closeStoryModal();
      stagePromptOpen = false;

      try {
        if (playMidgame && platform.hasAdSupport && !platform.hasAdblock) {
          hud.setAdLoading(true, 'Loading next chapter...');
          await platform.requestMidgameAd();
        }
      } catch {
        /* ignore ad failure so progression always succeeds */
      } finally {
        hud.setAdLoading(false);
        adPaused = false;
      }

      try {
        const reward = Math.round(def.rewardCoins * bonusMult);
        S.coins += reward;
        S.stageCleared = Math.max(S.stageCleared, stageId);
        if (!isFinale) {
          S.stage = nextId;
          S.activeStageTheme = nextId;
          world.setStage(nextId, false);
          food.shower();
        }
        save();
        syncGameContext();
        hud.refresh();
        updateStagePill();
        fx.burst(pos.x, pos.y + 1.5, pos.z, 36);
        hud.banner(
          isFinale ? 'Endless Sanctuary!' : getStageDef(nextId).name,
          `+${reward} coins earned!`,
        );
      } catch (err) {
        console.warn('Stage transition warning', err);
      }

      if (!isFinale) {
        showStageIntro(nextId);
      } else {
        resumeFromWorldModal();
      }
    };

    const actions = [];
    if (platform.hasAdSupport) {
      actions.push({
        label: `Watch Video · 2x (${def.rewardCoins * 2}c)`,
        variant: 'reward' as const,
        onClick: () => {
          if (busy) return;
          busy = true;
          void (async () => {
            let watched = false;
            try {
              hud.setAdLoading(true, 'Playing bonus video...');
              const res = await platform.requestRewardedAd();
              watched = res.watched;
            } catch {
              watched = false;
            } finally {
              hud.setAdLoading(false);
              adPaused = false;
            }
            if (watched) {
              busy = false;
              await grantAndAdvance(2, false);
            } else {
              busy = false;
              hud.toast('Video unavailable—claim your reward below!');
              focusGameCanvas();
            }
          })();
        },
      });
    }
    actions.push({
      label: isFinale ? `Claim +${def.rewardCoins}c` : `Next Chapter (+${def.rewardCoins}c)`,
      variant: 'primary' as const,
      onClick: () => {
        void grantAndAdvance(1, true);
      },
    });

    hud.storyModal({
      badge: `${def.chapter} Complete!`,
      title: def.name,
      speaker: def.speaker,
      speakerName: def.speakerName,
      text: def.clearLine,
      metaLines: [
        `Reward: +${def.rewardCoins} coins`,
        isFinale ? 'Unlocks Endless Mode' : `Unlocks ${getStageDef(nextId).name}`,
        'Enjoying Tiny Colony? Leave a thumbs up below!',
      ],
      actions,
    });
  }

  function openChaptersModal() {
    platform.gameplayStop();
    input.resetTouch();
    sfx.setMusicDucked(true);
    const outpostsCount = countOutposts();
    const maxUnlocked = Math.min(4, Math.max(S.stage, S.stageCleared + 1));

    hud.worldModal({
      title: 'Colony Story Chapters',
      sub: 'Complete goals to unlock new meadows, skies, and coin bonuses.',
      items: STAGES.map((st) => {
        const unlocked = st.id <= maxUnlocked;
        const cleared = S.stageCleared >= st.id;
        const ev = evaluateStageGoals(st, S.level, S.ordersDone, outpostsCount);
        const isTheme = S.activeStageTheme === st.id;
        const parts = [`Lv ${ev.levelHave}/${ev.levelNeed}`, `Orders ${ev.ordersHave}/${ev.ordersNeed}`];
        if (st.goals.outposts > 0) parts.push(`Outposts ${ev.outpostsHave}/${ev.outpostsNeed}`);

        let btnLabel = 'Locked';
        let btnClass: 'buy' | 'equip' | 'equipped' = 'buy';
        let disabled = true;

        if (cleared) {
          if (isTheme) {
            btnLabel = 'Active Sky';
            btnClass = 'equipped';
          } else {
            btnLabel = 'Visit Meadow';
            btnClass = 'equip';
            disabled = false;
          }
        } else if (unlocked && ev.complete && S.stage === st.id) {
          btnLabel = `Claim +${st.rewardCoins}c`;
          btnClass = 'buy';
          disabled = false;
        } else if (unlocked) {
          btnLabel = isTheme ? 'In Progress' : 'Active';
          btnClass = 'equipped';
        }

        return {
          id: 'stage' + st.id,
          name: `${st.chapter}: ${st.name}`,
          desc: unlocked ? `${parts.join(' · ')} (${st.rewardCoins}c reward)` : 'Clear the previous chapter to unlock.',
          btnClass,
          btnLabel,
          disabled,
          onAction: () => {
            if (unlocked && !cleared && ev.complete && S.stage === st.id) {
              hud.closeWorldModal();
              openStageClearModal(st.id);
              return;
            }
            if (cleared && !isTheme) {
              S.activeStageTheme = st.id;
              world.setStage(st.id, false);
              save();
              updateStagePill();
              sfx.story();
              hud.toast(`Switched atmosphere to ${st.name}!`);
              hud.closeWorldModal();
              resumeFromWorldModal();
            }
          },
        };
      }),
      onClose: resumeFromWorldModal,
    });
  }

  function openStyleModal() {
    platform.gameplayStop();
    sfx.setMusicDucked(true);

    const items: WorldModalItem[] =
      styleTab === 'skins'
        ? ANT_SKINS.map((sk) => {
            const owned = S.skins[sk.id];
            const equipped = S.skin === sk.id;
            return {
              id: sk.id,
              name: sk.name,
              desc: sk.desc,
              btnClass: equipped ? 'equipped' : owned ? 'equip' : 'buy',
              btnLabel: equipped
                ? 'Equipped'
                : owned
                  ? 'Equip'
                  : S.coins >= sk.cost
                    ? `Unlock · ${sk.cost} coins`
                    : `Need ${sk.cost} coins`,
              disabled: equipped || (!owned && S.coins < sk.cost),
              onAction: () => {
                if (!S.skins[sk.id]) {
                  if (S.coins < sk.cost) return;
                  S.coins -= sk.cost;
                  S.skins[sk.id] = true;
                  sfx.order();
                  fx.burst(pos.x, pos.y + 0.8, pos.z, 22);
                  hud.toast('Unlocked ' + sk.name + ' skin!');
                } else {
                  sfx.buy();
                }
                S.skin = sk.id;
                ant.setSkin(S.skin);
                hud.refresh();
                save();
                openStyleModal();
              },
            };
          })
        : ANTHILL_DECORS.map((dc) => {
            const owned = S.decor[dc.id];
            return {
              id: dc.id,
              name: dc.name,
              desc: dc.desc,
              btnClass: owned ? 'equipped' : 'buy',
              btnLabel: owned
                ? 'Displayed'
                : S.coins >= dc.cost
                  ? `Build · ${dc.cost} coins`
                  : `Need ${dc.cost} coins`,
              disabled: owned || S.coins < dc.cost,
              onAction: () => {
                if (S.decor[dc.id] || S.coins < dc.cost) return;
                S.coins -= dc.cost;
                S.decor[dc.id] = true;
                world.setDecor(S.decor);
                sfx.order();
                fx.burst(0, 2.2, 0, 26);
                hud.toast('Added ' + dc.name + ' to the anthill!');
                hud.refresh();
                save();
                openStyleModal();
              },
            };
          });

    hud.worldModal({
      title: 'Colony Style & Decor',
      sub: 'Quartermaster Tailor: customize your ant and decorate the anthill.',
      tabs: [
        {
          id: 'skins',
          label: 'Ant Skins',
          active: styleTab === 'skins',
          onSelect: () => {
            styleTab = 'skins';
            openStyleModal();
          },
        },
        {
          id: 'decor',
          label: 'Anthill Decor',
          active: styleTab === 'decor',
          onSelect: () => {
            styleTab = 'decor';
            openStyleModal();
          },
        },
      ],
      items,
      onClose: resumeFromWorldModal,
    });
  }

  resetState();
  const returning = load();
  applyUp();
  setHill();
  world.setOutposts(S.outposts);
  world.setDecor(S.decor);
  world.setStage(S.activeStageTheme, true);
  ant.setGear(S.up.cap, S.up.spd);
  ant.setSkin(S.skin);
  food.setLevel(S.level);
  for (let i = 0; i < S.up.ant; i++) colony.add();
  fillOrders();
  const pendingDaily = claimDaily(new Date(), !returning);
  updateStagePill();

  // Sync title UI for new vs returning players
  function refreshTitleCard() {
    if (playBtn) {
      const span = playBtn.querySelector('span');
      if (span) {
        span.textContent =
          S.level > 1 || S.coins > 0 || S.ordersDone > 0
            ? `Continue (Lv ${S.level})`
            : 'Play';
      }
    }
    if (titleSubEl) {
      const nextGift = nextDailyCoins(S.streak);
      titleSubEl.textContent =
        S.level > 1 || S.coins > 0
          ? `Lv ${S.level} · ${S.coins} coins · Day ${Math.max(1, S.streak)} streak (next gift: +${nextGift}c)`
          : 'Forage snacks, rally worker ants, and grow your 3D anthill.';
    }
  }

  function syncAudioUi() {
    const effMuted = sfx.muted;
    const platMuted = sfx.platformMuted;
    if (muteBtn) {
      const label = muteBtn.querySelector('span');
      if (label) label.textContent = effMuted ? 'Muted' : 'Sound';
      muteBtn.classList.toggle('muted', effMuted);
    }
    if (settingsMuteBtn) {
      settingsMuteBtn.textContent = platMuted
        ? 'Muted by CrazyGames'
        : effMuted
          ? 'Audio: Muted'
          : 'Audio: On';
      settingsMuteBtn.disabled = platMuted;
    }
    if (volMusicEl) volMusicEl.value = String(Math.round(settings.musicVol * 100));
    if (volMusicVal) volMusicVal.textContent = Math.round(settings.musicVol * 100) + '%';
    if (volSfxEl) volSfxEl.value = String(Math.round(settings.sfxVol * 100));
    if (volSfxVal) volSfxVal.textContent = Math.round(settings.sfxVol * 100) + '%';
    if (shadowsBtn) {
      shadowsBtn.textContent = settings.shadows ? 'Shadows: High' : 'Shadows: Low';
    }
  }

  const unsubMute = platform.onMuteChange(() => {
    syncAudioUi();
  });
  const unsubAd = platform.onAdStateChange((playing) => {
    adPaused = playing;
    if (playing) {
      hud.setAdLoading(false);
      input.resetTouch();
      sfx.setMusicDucked(true);
    } else {
      syncAudioUi();
      if (mode === 'playing' && !paused) {
        sfx.setMusicDucked(false);
        focusGameCanvas();
      }
    }
  });

  // Sync late-arriving CrazyGames Data Module saves after async SDK.init() completes
  void initPlatform().then(() => {
    if (!renderer.domElement.parentElement) return;
    loadSettings();
    world.setShadows(!isSoftwareGl && settings.shadows);
    renderer.shadowMap.enabled = !isSoftwareGl && settings.shadows;
    syncAudioUi();
    if (!returning && mode === 'title' && S.coins === 0 && S.level === 1 && S.ordersDone === 0) {
      if (load()) {
        applyUp();
        setHill();
        world.setOutposts(S.outposts);
        world.setDecor(S.decor);
        world.setStage(S.activeStageTheme, true);
        ant.setGear(S.up.cap, S.up.spd);
        ant.setSkin(S.skin);
        food.setLevel(S.level);
        while (colony.workers.length < S.up.ant) colony.add();
        fillOrders();
        updateStagePill();
        refreshTitleCard();
        hud.refresh();
      }
    }
  });

  hud.setHudVisible(false);
  hud.setTutorial(null);
  if (titleEl) titleEl.hidden = false;
  refreshTitleCard();
  syncAudioUi();
  hud.refresh();

  let dailyShown = false;

  function startGameplay(forceTutorial = false) {
    mode = 'playing';
    paused = false;
    if (titleEl) titleEl.hidden = true;
    if (settingsModalEl) settingsModalEl.hidden = true;
    hud.setHudVisible(true);
    sfx.unlock();
    sfx.startMusic();
    sfx.setMusicDucked(false);
    platform.gameplayStart();
    syncGameContext();

    if (forceTutorial || !settings.tutorialDone) {
      tutStep = 1;
      tutPicked = 0;
      updateTutorialDisplay();
    } else {
      tutStep = null;
      hud.setTutorial(null);
    }

    if (!dailyShown && pendingDaily) {
      dailyShown = true;
      platform.gameplayStop();
      sfx.setMusicDucked(true);
      const dayTitle =
        pendingDaily.cycleDay === 7
          ? 'Day 7 Champion Gift!'
          : `Daily Gift · Day ${pendingDaily.streak}`;
      hud.modal(
        dayTitle,
        `Streak bonus collected! Return tomorrow for +${pendingDaily.nextCoins} coins.`,
        [{ k: 'ok', n: '+' + pendingDaily.coins + ' coins', d: 'Collect' }],
        () => {
          sfx.order();
          save();
          syncGameContext();
          if (mode === 'playing' && !paused) {
            platform.gameplayStart();
            sfx.setMusicDucked(false);
          }
        },
      );
    }
  }

  function openSettings(fromTitle: boolean) {
    settingsFromTitle = fromTitle;
    paused = true;
    if (!fromTitle) {
      save();
      platform.gameplayStop();
      sfx.setMusicDucked(true);
    } else if (titleEl) {
      titleEl.hidden = true;
    }
    if (resetConfirmEl) resetConfirmEl.hidden = true;
    if (resetBtn) resetBtn.hidden = false;
    if (settingsTitleEl) settingsTitleEl.textContent = fromTitle ? 'Settings' : 'Paused';
    if (resumeBtn) resumeBtn.textContent = fromTitle ? 'Back' : 'Resume';
    if (replayTutBtn) replayTutBtn.hidden = fromTitle;
    syncAudioUi();
    if (settingsModalEl) settingsModalEl.hidden = false;
  }

  function closeSettings() {
    if (settingsModalEl) settingsModalEl.hidden = true;
    if (resetConfirmEl) resetConfirmEl.hidden = true;
    if (resetBtn) resetBtn.hidden = false;
    paused = false;
    if (settingsFromTitle) {
      if (titleEl) titleEl.hidden = false;
      refreshTitleCard();
    } else {
      platform.gameplayStart();
      sfx.setMusicDucked(false);
    }
  }

  const onPlayClick = () => {
    startGameplay(false);
  };
  const onTitleSettingsClick = () => {
    sfx.unlock();
    openSettings(true);
  };
  const onPauseClick = () => {
    if (mode !== 'playing') return;
    if (settingsModalEl && !settingsModalEl.hidden) closeSettings();
    else openSettings(false);
    pauseBtn?.blur();
  };
  const onResumeClick = () => closeSettings();

  const onMuteClick = () => {
    sfx.unlock();
    sfx.toggle();
    syncAudioUi();
    muteBtn?.blur();
  };

  const onVolMusic = () => {
    if (!volMusicEl) return;
    sfx.unlock();
    sfx.setMusicVol(Number(volMusicEl.value) / 100);
    syncAudioUi();
  };

  const onVolSfx = () => {
    if (!volSfxEl) return;
    sfx.unlock();
    sfx.setSfxVol(Number(volSfxEl.value) / 100);
    syncAudioUi();
  };

  const onShadowsClick = () => {
    settings.shadows = !settings.shadows;
    saveSettings();
    const on = !isSoftwareGl && settings.shadows;
    renderer.shadowMap.enabled = on;
    world.setShadows(on);
    syncAudioUi();
  };

  const onReplayTut = () => {
    settings.tutorialDone = false;
    saveSettings();
    closeSettings();
    tutStep = 1;
    tutPicked = 0;
    updateTutorialDisplay();
  };

  const onTutSkip = () => {
    finishTutorial();
    tutSkipBtn?.blur();
  };

  const onResetClick = () => {
    if (resetBtn) resetBtn.hidden = true;
    if (resetConfirmEl) resetConfirmEl.hidden = false;
  };

  const onResetNo = () => {
    if (resetConfirmEl) resetConfirmEl.hidden = true;
    if (resetBtn) resetBtn.hidden = false;
  };

  const onResetYes = () => {
    storage.removeItem(KEY);
    resetState();
    applyUp();
    while (colony.workers.length > 0) {
      const w = colony.workers.pop();
      if (w) scene.remove(w.a.group);
    }
    haul.length = 0;
    S.carried = 0;
    rebuildStack();
    pos.set(0, heightAt(0, 7), 7);
    vel.x = vel.z = 0;
    trail.length = 0;
    frenzy = 0;
    turboT = 0;
    magnetT = 0;
    lureT = 0;
    fountainT = 0;
    shrineT = 0;
    combo = 0;
    hud.combo(0);
    hud.buffs([]);
    hud.closeWorldModal();
    hud.closeStoryModal();
    stagePromptOpen = false;
    setHill();
    world.setOutposts(S.outposts);
    world.setDecor(S.decor);
    world.setStage(1, true);
    ant.setGear(0, 0);
    ant.setSkin(S.skin);
    food.setLevel(1);
    fillOrders();
    updateStagePill();
    settings.tutorialDone = false;
    saveSettings();
    save();
    hud.refresh();
    refreshTitleCard();
    if (resetConfirmEl) resetConfirmEl.hidden = true;
    if (resetBtn) resetBtn.hidden = false;
    hud.toast('Progress reset');
    if (!settingsFromTitle) {
      closeSettings();
      tutStep = 1;
      tutPicked = 0;
      updateTutorialDisplay();
    }
  };

  const onStageBtnClick = () => {
    if (mode !== 'playing' || paused || adPaused) return;
    openChaptersModal();
    stageBtn?.blur();
  };

  let fbMood = 'Loved it';
  let fbCat = 'Gameplay';
  const FB_KEY = 'tinycolony.feedback';

  const setActiveChip = (container: HTMLElement | null, attr: string, value: string) => {
    if (!container) return;
    container.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute(attr) === value);
    });
  };

  const buildFeedbackReport = () => {
    const note = (fbNoteEl?.value || '').trim();
    return [
      'Tiny Colony Feedback',
      `Mood: ${fbMood}`,
      `Category: ${fbCat}`,
      `Progress: Stage ${S.stage} | Lv ${S.level} | Coins ${S.coins} | Orders ${S.ordersDone} | Outposts ${countOutposts()}`,
      `Device: ${innerWidth}x${innerHeight} | Touch: ${isCoarsePointer ? 'yes' : 'no'}`,
      note ? `Note: ${note}` : 'Note: (none)',
    ].join('\n');
  };

  const showFbStatus = (msg: string) => {
    if (!fbStatusEl) return;
    fbStatusEl.textContent = msg;
    fbStatusEl.hidden = false;
  };

  const onFeedbackOpen = () => {
    if (settingsModalEl) settingsModalEl.hidden = true;
    if (fbStatusEl) fbStatusEl.hidden = true;
    try {
      const savedRaw = storage.getItem(FB_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as { mood?: string; cat?: string; note?: string };
        if (parsed.mood) fbMood = parsed.mood;
        if (parsed.cat) fbCat = parsed.cat;
        if (fbNoteEl && typeof parsed.note === 'string') fbNoteEl.value = parsed.note;
      }
    } catch {
      /* ignore */
    }
    setActiveChip(fbMoodsEl, 'data-mood', fbMood);
    setActiveChip(fbCatsEl, 'data-cat', fbCat);
    if (feedbackModalEl) feedbackModalEl.hidden = false;
  };

  const onFeedbackClose = () => {
    if (feedbackModalEl) feedbackModalEl.hidden = true;
    if (settingsModalEl) settingsModalEl.hidden = false;
  };

  const onFbMoodClick = (e: Event) => {
    const btn = (e.target as HTMLElement | null)?.closest('button[data-mood]');
    const val = btn?.getAttribute('data-mood');
    if (!val) return;
    fbMood = val;
    setActiveChip(fbMoodsEl, 'data-mood', fbMood);
  };

  const onFbCatClick = (e: Event) => {
    const btn = (e.target as HTMLElement | null)?.closest('button[data-cat]');
    const val = btn?.getAttribute('data-cat');
    if (!val) return;
    fbCat = val;
    setActiveChip(fbCatsEl, 'data-cat', fbCat);
  };

  const onFbSave = () => {
    const note = (fbNoteEl?.value || '').trim();
    try {
      storage.setItem(
        FB_KEY,
        JSON.stringify({ mood: fbMood, cat: fbCat, note, at: new Date().toISOString() }),
      );
    } catch {
      /* ignore */
    }
    syncGameContext();
    sfx.order();
    showFbStatus('Thanks! Feedback saved — rate us below too!');
  };

  const onFbCopy = () => {
    const report = buildFeedbackReport();
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard
        .writeText(report)
        .then(() => showFbStatus('Report copied to clipboard!'))
        .catch(() => showFbStatus('Could not copy automatically — please save instead.'));
    } else {
      showFbStatus('Clipboard unavailable on this browser.');
    }
  };

  playBtn?.addEventListener('click', onPlayClick);
  titleSettingsBtn?.addEventListener('click', onTitleSettingsClick);
  pauseBtn?.addEventListener('click', onPauseClick);
  stageBtn?.addEventListener('click', onStageBtnClick);
  resumeBtn?.addEventListener('click', onResumeClick);
  muteBtn?.addEventListener('click', onMuteClick);
  settingsMuteBtn?.addEventListener('click', onMuteClick);
  volMusicEl?.addEventListener('input', onVolMusic);
  volSfxEl?.addEventListener('input', onVolSfx);
  shadowsBtn?.addEventListener('click', onShadowsClick);
  replayTutBtn?.addEventListener('click', onReplayTut);
  feedbackBtn?.addEventListener('click', onFeedbackOpen);
  fbCloseBtn?.addEventListener('click', onFeedbackClose);
  fbMoodsEl?.addEventListener('click', onFbMoodClick);
  fbCatsEl?.addEventListener('click', onFbCatClick);
  fbSaveBtn?.addEventListener('click', onFbSave);
  fbCopyBtn?.addEventListener('click', onFbCopy);
  tutSkipBtn?.addEventListener('click', onTutSkip);
  resetBtn?.addEventListener('click', onResetClick);
  resetYesBtn?.addEventListener('click', onResetYes);
  resetNoBtn?.addEventListener('click', onResetNo);

  const onDashClick = () => {
    triggerDash();
    dashBtn?.blur();
  };
  const onRallyClick = () => {
    triggerRally();
    rallyBtn?.blur();
  };
  dashBtn?.addEventListener('click', onDashClick);
  rallyBtn?.addEventListener('click', onRallyClick);

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    baseZoom = camera.aspect < 1 ? 1.5 : 1;
  };
  addEventListener('resize', resize);
  resize();

  const onWheel = (e: WheelEvent) => {
    if (mode !== 'playing') return;
    zoomTarget = THREE.MathUtils.clamp(zoomTarget + e.deltaY * 0.001, 0.6, 2);
  };
  addEventListener('wheel', onWheel, { passive: true });

  const onKeyDown = (e: KeyboardEvent) => {
    if (adPaused) return;
    const fbOpen = feedbackModalEl ? !feedbackModalEl.hidden : false;
    if (fbOpen) {
      if (e.code === 'Escape') onFeedbackClose();
      return;
    }
    const storyOpen = storyModalEl ? !storyModalEl.hidden : false;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (storyOpen) return;
      if (worldModalEl && !worldModalEl.hidden) {
        hud.closeWorldModal();
        if (worldModalEl.dataset.pip === '1') npcs.scurryPip(false);
        resumeFromWorldModal();
        return;
      }
      if (mode === 'playing') {
        if (settingsModalEl && !settingsModalEl.hidden) closeSettings();
        else openSettings(false);
      } else if (settingsModalEl && !settingsModalEl.hidden) {
        closeSettings();
      }
    } else if (e.code === 'Space') {
      if (mode === 'playing' && !storyOpen && (!worldModalEl || worldModalEl.hidden)) triggerDash();
    } else if (e.code === 'KeyE' || e.code === 'KeyR') {
      if (mode === 'playing' && !storyOpen && (!worldModalEl || worldModalEl.hidden)) triggerRally();
    }
  };

  const onVisChange = () => {
    if (document.hidden && mode === 'playing' && !paused) {
      openSettings(false);
    }
  };
  const onPageHide = () => {
    save();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    if (ctxLostEl) ctxLostEl.hidden = false;
  };
  const onContextRestored = () => {
    contextLost = false;
    if (ctxLostEl) ctxLostEl.hidden = true;
  };

  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);
  addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', onVisChange);
  addEventListener('pagehide', onPageHide);

  function stepTitle(dt: number) {
    time += dt;
    food.update(dt, 1);
    colony.update(dt);
    fx.update(dt);

    const ang = time * 0.16;
    focus.set(0, 1.4, 0);
    desired.set(Math.cos(ang) * 16, 9.2, Math.sin(ang) * 16);
    const ck = 1 - Math.exp(-3 * dt);
    camera.position.lerp(desired, ck);
    look.lerp(focus, ck);
    camera.lookAt(look);
    world.update(time, focus, camera.position, dt);
  }

  function step(dt: number) {
    time += dt;
    stun -= dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 2.2);
    if (dashT > 0) dashT -= dt;
    if (dashCd > 0) dashCd = Math.max(0, dashCd - dt * (turboT > 0 ? 2 : 1));
    if (rallyCd > 0) rallyCd = Math.max(0, rallyCd - dt);
    if (magnetT > 0) magnetT = Math.max(0, magnetT - dt);
    if (turboT > 0) turboT = Math.max(0, turboT - dt);
    if (lureT > 0) lureT = Math.max(0, lureT - dt);
    if (comboT > 0) {
      comboT -= dt;
      if (comboT <= 0) {
        combo = 0;
        hud.combo(0);
      }
    }

    if (tutStep === 3) {
      tutStep3Timer += dt;
      if (tutStep3Timer > 11) {
        finishTutorial();
      }
    }

    if (rallyPulse > 0) {
      rallyPulse = Math.max(0, rallyPulse - dt * 1.4);
      const prog = 1 - rallyPulse;
      rallyRing.scale.setScalar(1 + prog * 11);
      rallyRingMat.opacity = rallyPulse * 0.75;
      if (rallyPulse <= 0) rallyRing.visible = false;
    }

    mod.speed = hazards.raining ? 0.8 : 1;
    if (turboT > 0) mod.speed *= 1.35;
    if (S.outposts.bridge && pos.x < 2 && pos.z < 2) mod.speed *= 1.2;
    if (frenzy > 0) {
      frenzy -= dt;
      mod.speed *= 1.3;
    } else if ((idle += dt) > 8 && S.frenzy > 0) {
      idle = 6.5;
      S.frenzy--;
    }

    const v = input.vector();
    const k = 1 - Math.exp(-(v.len > 0 ? 10 : 14) * dt);
    const maxSp =
      stun > 0
        ? 0
        : S.speed * mod.speed * (1 - Math.min(0.25, S.carried * 0.02));

    if (dashT <= 0 && airY <= 0.05) {
      vel.x += (v.x * maxSp - vel.x) * k;
      vel.z += (v.z * maxSp - vel.z) * k;
    } else if (airY > 0.05 && v.len > 0.1) {
      vel.x += v.x * 8 * dt;
      vel.z += v.z * 8 * dt;
    }

    pos.x += vel.x * dt;
    pos.z += vel.z * dt;
    resolveColliders(pos, PLAYER_R);
    const r = Math.hypot(pos.x, pos.z);
    if (r > WORLD_RADIUS) {
      pos.x *= WORLD_RADIUS / r;
      pos.z *= WORLD_RADIUS / r;
    }

    if (airY > 0 || airVy > 0) {
      airY += airVy * dt;
      airVy -= 28 * dt;
      if (airY <= 0) {
        airY = 0;
        airVy = 0;
        fx.burst(pos.x, heightAt(pos.x, pos.z) + 0.3, pos.z, 14);
      }
    }

    pos.y = heightAt(pos.x, pos.z);

    if (v.len > 0) {
      const l = trail[0];
      if (!l || Math.hypot(l.x - pos.x, l.z - pos.z) > 0.12) {
        trail.unshift({ x: pos.x, z: pos.z });
        if (trail.length > 300) trail.pop();
      }
    }

    const magnetOn = frenzy > 0 || magnetT > 0;
    const pickR = magnetOn ? 3.2 : 1.5;
    for (let i = food.crumbs.length - 1; i >= 0 && S.carried < S.cap; i--) {
      const c = food.crumbs[i];
      if (c.lock > 0) continue;
      const dist = Math.hypot(c.x - pos.x, c.z - pos.z);
      if (magnetOn && dist < 6.5 && dist > pickR) {
        const pull = 8.5 * dt;
        c.x += ((pos.x - c.x) / dist) * pull;
        c.z += ((pos.z - c.z) / dist) * pull;
        c.m.position.x = c.x;
        c.m.position.z = c.z;
      }
      if (dist < pickR) {
        addCombo();
        sfx.pick(S.carried, combo);
        food.removeCrumb(c);
        haul[S.carried] = c.kind;
        S.carried++;
        fx.burst(c.x, c.m.position.y, c.z, 4);
        rebuildStack();
        hud.refresh();
        if (tutStep === 1) {
          tutPicked++;
          if (tutPicked >= 2) {
            tutStep = 2;
          }
          updateTutorialDisplay();
        }
      }
    }

    if (S.carried > 0 && Math.hypot(pos.x, pos.z) < hillR()) {
      depT -= dt;
      if (depT <= 0) {
        depT = 0.1;
        S.carried--;
        rebuildStack();
        deliver(1, pos.x, pos.z, undefined, [haul[S.carried]], true);
      }
    }

    const sp = Math.hypot(vel.x, vel.z);
    let turn = 0;
    if (sp > 0.4) {
      const targetYaw = Math.atan2(vel.x, vel.z);
      const diff = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
      const inc = diff * Math.min(1, dt * 12);
      yaw += inc;
      turn = inc / dt;
    }
    ant.group.position.copy(pos);
    ant.group.rotation.y = yaw;
    ant.update(dt, Math.min(1, sp / S.speed), turn, airY, dashT > 0);

    for (let i = food.golds.length - 1; i >= 0; i--) {
      const g = food.golds[i];
      if (Math.hypot(g.x - pos.x, g.z - pos.z) < 1.9) {
        const shrineMult = S.outposts.shrine ? 1.25 : 1;
        const got = Math.round((12 + 3 * S.level) * coinMult(frenzy) * shrineMult);
        S.coins += got;
        food.removeGold(g);
        fx.burst(pos.x, pos.y + 1, pos.z, 30);
        sfx.gold();
        hud.toast('Golden seed! +' + got + ' coins');
        finish(advance('gold'));
        level(10);
        hud.refresh();
      }
    }

    // Passive Meadow Outpost effects
    if (S.outposts.fountain) {
      fountainT += dt;
      if (fountainT >= 8) {
        fountainT -= 8;
        S.coins += 1;
        const sp = world.outpostSpots.fountain;
        if (food.crumbs.length < 62) {
          food.spawnCluster(sp.x, sp.z, 1, 2.5);
        }
        hud.refresh();
      }
    }
    if (S.outposts.shrine) {
      shrineT += dt;
      if (shrineT >= 18) {
        shrineT -= 18;
        const sp = world.outpostSpots.shrine;
        if (food.crumbs.length < 60) {
          food.spawnCluster(sp.x, sp.z, 3, 3.0);
        }
      }
    }

    npcs.update(
      dt,
      time,
      dashT > 0,
      () => {
        if (worldModalEl) worldModalEl.dataset.pip = '1';
        openPipShop();
      },
      (reward) => {
        S.coins += reward;
        addCombo();
        shake = Math.max(shake, 0.2);
        sfx.bonk();
        spawnFloatAt(pos.x, pos.y + 1.3, pos.z, `+${reward}`, true);
        hud.toast('Bonked Loot Beetle! +' + reward + ' coins');
        hud.refresh();
      },
    );

    // 3D World Pad Proximity Checks (Quartermaster Tailor Pad + 4 Outpost Build Pads)
    const modalOpenNow =
      (modalEl ? !modalEl.hidden : false) ||
      (worldModalEl ? !worldModalEl.hidden : false) ||
      (storyModalEl ? !storyModalEl.hidden : false);
    if (!modalOpenNow && tutStep === null) {
      const distTailor = Math.hypot(
        pos.x - TAILOR_PAD_POS.x,
        pos.z - TAILOR_PAD_POS.z,
      );
      if (distTailor > 3.0) tailorReady = true;
      else if (tailorReady && distTailor < 1.85) {
        tailorReady = false;
        if (worldModalEl) worldModalEl.dataset.pip = '0';
        openStyleModal();
      }

      for (const op of OUTPOSTS) {
        if (S.outposts[op.id]) continue;
        const spot = world.outpostSpots[op.id];
        const distPad = Math.hypot(pos.x - spot.x, pos.z - spot.z);
        if (distPad > 3.2) outpostReady[op.id] = true;
        else if (outpostReady[op.id] && distPad < 2.15) {
          outpostReady[op.id] = false;
          if (worldModalEl) worldModalEl.dataset.pip = '0';
          openOutpostModal(op.id);
          break;
        }
      }
    }

    events.update(dt, time, pos, {
      onBounce: (vx, vz) => {
        airVy = 11.5;
        airY = 0.2;
        vel.x = vx;
        vel.z = vz;
        shake = Math.max(shake, 0.28);
        sfx.bounce();
        hud.toast('Boing! Mushroom launch!');
      },
      onNectar: (coins) => {
        S.coins += coins;
        addCombo();
        sfx.nectar();
        spawnFloatAt(pos.x, pos.y + 1.3, pos.z, `+${coins}`, true);
        hud.toast('Honeydew Burst! +' + coins + ' coins & nectar drops');
        hud.refresh();
      },
      onPicnic: (coins) => {
        S.coins += coins;
        addCombo();
        shake = Math.max(shake, 0.35);
        sfx.frenzy();
        spawnFloatAt(pos.x, pos.y + 1.5, pos.z, `+${coins}`, true);
        hud.banner('Picnic Feast!', '+' + coins + ' coins & giant treats dropped!');
        hud.refresh();
      },
      onEventBanner: (title, sub) => {
        sfx.event();
        hud.banner(title, sub);
      },
    });

    placeLine(dt);
    const goldRate =
      (1 + 0.25 * perk('nose')) *
      (S.outposts.shrine ? 1.25 : 1) *
      (lureT > 0 ? 2.2 : 1);
    food.update(dt, goldRate);
    colony.update(dt);
    fx.update(dt);
    hazards.update(dt, S.level > 2, () => food.shower(), S.outposts.gazebo);
    world.weather(hazards.raining, dt);

    const pinch = input.consumePinchDelta();
    if (pinch !== 0) {
      zoomTarget = THREE.MathUtils.clamp(zoomTarget + pinch, 0.65, 1.9);
    }

    zoom += (zoomTarget * baseZoom - zoom) * Math.min(1, dt * 6);
    focus.set(pos.x, pos.y + 0.5 + airY * 0.35, pos.z);
    desired.copy(OFFSET).multiplyScalar(zoom).add(focus);
    if (shake > 0.01) {
      desired.x += (Math.random() - 0.5) * shake * 0.9;
      desired.y += (Math.random() - 0.5) * shake * 0.6;
    }
    const ck = 1 - Math.exp(-6 * dt);
    camera.position.lerp(desired, ck);
    look.lerp(focus, ck);
    camera.lookAt(look);
    world.update(time, focus, camera.position, dt);

    hud.skills(dashCd / 2.4, rallyCd / 7.5);
    const buffLines: string[] = [];
    if (turboT > 0) buffLines.push(`Turbo ${Math.ceil(turboT)}s`);
    if (magnetT > 0) buffLines.push(`Magnet ${Math.ceil(magnetT)}s`);
    if (lureT > 0) buffLines.push(`Gold Lure ${Math.ceil(lureT)}s`);
    hud.buffs(buffLines);

    stageCheckT += dt;
    if (stageCheckT >= 0.8) {
      stageCheckT = 0;
      updateStagePill();
      if (S.stageCleared < S.stage && !stagePromptOpen && tutStep === null && !modalOpenNow) {
        const curDef = getStageDef(S.stage);
        const ev = evaluateStageGoals(curDef, S.level, S.ordersDone, countOutposts());
        if (ev.complete) {
          openStageClearModal(S.stage);
        }
      }
    }

    saveT += dt;
    if (saveT > 5) {
      saveT = 0;
      save();
      syncGameContext();
    }
  }

  camera.position.set(16, 9.2, 0);
  look.set(0, 1.4, 0);
  camera.lookAt(look);

  if (!isSoftwareGl) {
    try {
      renderer.compile(scene, camera);
    } catch {
      /* ignore shader precompile warning on restricted WebGL drivers */
    }
  }
  platform.loadingStop();

  const proj = new THREE.Vector3();
  function pointer(): ArrowState | null {
    if (mode !== 'playing') return null;
    const g = food.gold;
    const p = events.picnic;
    const home = S.carried >= S.cap || tutStep === 2;
    const pipReady = npcs.pip.ready;

    let tx = 0;
    let ty = 2;
    let tz = 0;
    let label = '';
    let gold = false;

    if (g) {
      tx = g.x;
      ty = g.y;
      tz = g.z;
      label = 'Golden ' + Math.ceil(g.life) + 's';
      gold = true;
    } else if (p) {
      tx = p.x;
      ty = p.y + 1.2;
      tz = p.z;
      label = 'Picnic ' + Math.ceil(p.life) + 's';
      gold = true;
    } else if (home) {
      label = 'Anthill';
    } else if (pipReady) {
      tx = npcs.pip.x;
      ty = heightAt(tx, npcs.pip.z) + 1;
      tz = npcs.pip.z;
      label = 'Pip Shop';
    } else {
      return null;
    }

    proj.set(tx, ty, tz).project(camera);
    if (Math.abs(proj.x) < 0.85 && Math.abs(proj.y) < 0.75 && proj.z < 1) {
      return null;
    }
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const angle = Math.atan2(dz, dx);
    const r = Math.min(innerWidth, innerHeight) * 0.28;
    return {
      x: innerWidth / 2 + Math.cos(angle) * r,
      y: innerHeight / 2 + Math.sin(angle) * r,
      angle,
      label,
      gold,
    };
  }

  let frameId = 0;
  let timerId = 0;
  let disposed = false;
  let lastTime = performance.now();

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      timerId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 80);
      }
    };
    timerId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    try {
      if (!contextLost) {
        const modalOpen =
          (modalEl ? !modalEl.hidden : false) ||
          (worldModalEl ? !worldModalEl.hidden : false) ||
          (storyModalEl ? !storyModalEl.hidden : false);
        if (mode === 'title') {
          if (!paused && !adPaused) stepTitle(dt);
        } else if (!paused && !adPaused && !modalOpen) {
          step(dt);
          if (S.picks > 0) choosePerk();
          hud.frenzy(
            frenzy > 0 ? frenzy / frenzyTime() : S.frenzy / FRENZY_GOAL,
            frenzy > 0,
          );
          hud.arrow(pointer());
        }
        renderer.render(scene, camera);
      }
    } catch (err) {
      console.warn('Frame error recovered', err);
    } finally {
      if (!disposed) {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    }
  }

  if (isSoftwareGl) {
    afterDraw(tick);
  } else {
    frameId = requestAnimationFrame(tick);
  }

  return () => {
    disposed = true;
    cancelAnimationFrame(frameId);
    window.clearTimeout(timerId);
    sfx.stopMusic();
    platform.dispose();
    unsubMute();
    unsubAd();
    save();
    removeEventListener('resize', resize);
    removeEventListener('wheel', onWheel);
    removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVisChange);
    removeEventListener('pagehide', onPageHide);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

    playBtn?.removeEventListener('click', onPlayClick);
    titleSettingsBtn?.removeEventListener('click', onTitleSettingsClick);
    pauseBtn?.removeEventListener('click', onPauseClick);
    stageBtn?.removeEventListener('click', onStageBtnClick);
    resumeBtn?.removeEventListener('click', onResumeClick);
    muteBtn?.removeEventListener('click', onMuteClick);
    settingsMuteBtn?.removeEventListener('click', onMuteClick);
    volMusicEl?.removeEventListener('input', onVolMusic);
    volSfxEl?.removeEventListener('input', onVolSfx);
    shadowsBtn?.removeEventListener('click', onShadowsClick);
    replayTutBtn?.removeEventListener('click', onReplayTut);
    feedbackBtn?.removeEventListener('click', onFeedbackOpen);
    fbCloseBtn?.removeEventListener('click', onFeedbackClose);
    fbMoodsEl?.removeEventListener('click', onFbMoodClick);
    fbCatsEl?.removeEventListener('click', onFbCatClick);
    fbSaveBtn?.removeEventListener('click', onFbSave);
    fbCopyBtn?.removeEventListener('click', onFbCopy);
    tutSkipBtn?.removeEventListener('click', onTutSkip);
    resetBtn?.removeEventListener('click', onResetClick);
    resetYesBtn?.removeEventListener('click', onResetYes);
    resetNoBtn?.removeEventListener('click', onResetNo);
    dashBtn?.removeEventListener('click', onDashClick);
    rallyBtn?.removeEventListener('click', onRallyClick);

    input.dispose();
    hud.dispose();
    envTex?.dispose();
    renderer.dispose();
    if (renderer.domElement.parentElement === app) {
      app.removeChild(renderer.domElement);
    }
  };
}
