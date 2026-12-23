export type StageId = 1 | 2 | 3 | 4;
export type SpeakerId = 'queen' | 'briar' | 'pip';

export interface StagePalette {
  skyTop: number;
  skyMid: number;
  skyLow: number;
  bg: number;
  fog: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  moteColor: number;
  moteOpacity: number;
  coinMult: number;
}

export interface StageGoalSpec {
  level: number;
  orders: number;
  outposts: number;
}

export interface StageDef {
  id: StageId;
  chapter: string;
  name: string;
  speaker: SpeakerId;
  speakerName: string;
  introLine: string;
  clearLine: string;
  goals: StageGoalSpec;
  rewardCoins: number;
  palette: StagePalette;
}

export const STAGES: StageDef[] = [
  {
    id: 1,
    chapter: 'Chapter 1',
    name: 'Sunny Meadow',
    speaker: 'queen',
    speakerName: 'Queen Maya',
    introLine:
      'Spring has thawed, little scout! Gather crumbs, feed our mound, and awaken Tiny Colony.',
    clearLine:
      'Our anthill hums with life again! Look east—warm golden winds are calling our scouts!',
    goals: { level: 2, orders: 2, outposts: 0 },
    rewardCoins: 35,
    palette: {
      skyTop: 0x62b4f2,
      skyMid: 0xb7e4ff,
      skyLow: 0xecf8ff,
      bg: 0xcfeeff,
      fog: 0xcfeeff,
      sunColor: 0xfff0cf,
      sunIntensity: 2.3,
      hemiSky: 0xdff3ff,
      hemiGround: 0x8fbf6a,
      hemiIntensity: 1.6,
      moteColor: 0xfff5b8,
      moteOpacity: 0.45,
      coinMult: 1.0,
    },
  },
  {
    id: 2,
    chapter: 'Chapter 2',
    name: 'Golden Grove',
    speaker: 'briar',
    speakerName: 'Scout Briar',
    introLine:
      'Warm afternoon sun has swept golden pollen across the meadow! Build an outpost and chase loot beetles.',
    clearLine:
      'Our first outpost stands strong! Dusk is rolling in—Pip has news from the outer ridge.',
    goals: { level: 3, orders: 4, outposts: 1 },
    rewardCoins: 65,
    palette: {
      skyTop: 0xe69852,
      skyMid: 0xf7c981,
      skyLow: 0xfff0c8,
      bg: 0xf7dfb4,
      fog: 0xf7dfb4,
      sunColor: 0xffd185,
      sunIntensity: 2.45,
      hemiSky: 0xffe8bd,
      hemiGround: 0x9c823e,
      hemiIntensity: 1.45,
      moteColor: 0xffd85a,
      moteOpacity: 0.72,
      coinMult: 1.15,
    },
  },
  {
    id: 3,
    chapter: 'Chapter 3',
    name: 'Twilight Glade',
    speaker: 'pip',
    speakerName: 'Pip the Merchant',
    introLine:
      'Lanterns are waking as giant footsteps rumble! Expand our outposts before the Royal Harvest.',
    clearLine:
      'The whole glade glows with colony pride! One final chapter awaits under the stars.',
    goals: { level: 4, orders: 7, outposts: 2 },
    rewardCoins: 100,
    palette: {
      skyTop: 0x454f99,
      skyMid: 0x936fa3,
      skyLow: 0xebb18f,
      bg: 0xc295a8,
      fog: 0xc295a8,
      sunColor: 0xffad85,
      sunIntensity: 1.85,
      hemiSky: 0xb7a6e0,
      hemiGround: 0x5c4f59,
      hemiIntensity: 1.25,
      moteColor: 0xffdb6b,
      moteOpacity: 0.9,
      coinMult: 1.3,
    },
  },
  {
    id: 4,
    chapter: 'Finale',
    name: 'Starlit Sanctuary',
    speaker: 'queen',
    speakerName: 'Queen Maya',
    introLine:
      'Starlight crowns our meadow! Complete the sanctuary harvest to earn eternal glory for Tiny Colony.',
    clearLine:
      'You did it, hero of Tiny Colony! Enjoy Endless Sanctuary mode—switch chapters anytime and rule the meadow!',
    goals: { level: 5, orders: 10, outposts: 3 },
    rewardCoins: 160,
    palette: {
      skyTop: 0x1a2854,
      skyMid: 0x2e4a7d,
      skyLow: 0x5f85a6,
      bg: 0x3b5878,
      fog: 0x3b5878,
      sunColor: 0xaed4ff,
      sunIntensity: 1.55,
      hemiSky: 0x6f99cc,
      hemiGround: 0x2f4d3c,
      hemiIntensity: 1.2,
      moteColor: 0x9cf7ff,
      moteOpacity: 0.95,
      coinMult: 1.45,
    },
  },
];

export function getStageDef(id: number): StageDef {
  return STAGES.find((s) => s.id === id) || STAGES[0];
}

export interface StageCheckResult {
  levelHave: number;
  levelNeed: number;
  ordersHave: number;
  ordersNeed: number;
  outpostsHave: number;
  outpostsNeed: number;
  complete: boolean;
  ratio: number;
}

export function evaluateStageGoals(
  def: StageDef,
  level: number,
  ordersDone: number,
  outpostsBuilt: number,
): StageCheckResult {
  const g = def.goals;
  const rLvl = g.level > 0 ? Math.min(1, level / g.level) : 1;
  const rOrd = g.orders > 0 ? Math.min(1, ordersDone / g.orders) : 1;
  const rOut = g.outposts > 0 ? Math.min(1, outpostsBuilt / g.outposts) : 1;
  const activeCount = (g.level > 0 ? 1 : 0) + (g.orders > 0 ? 1 : 0) + (g.outposts > 0 ? 1 : 0);
  const ratio = ((g.level > 0 ? rLvl : 0) + (g.orders > 0 ? rOrd : 0) + (g.outposts > 0 ? rOut : 0)) / Math.max(1, activeCount);
  const complete =
    level >= g.level && ordersDone >= g.orders && outpostsBuilt >= g.outposts;
  return {
    levelHave: level,
    levelNeed: g.level,
    ordersHave: ordersDone,
    ordersNeed: g.orders,
    outpostsHave: outpostsBuilt,
    outpostsNeed: g.outposts,
    complete,
    ratio,
  };
}
