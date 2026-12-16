export type OutpostId = 'fountain' | 'bridge' | 'shrine' | 'gazebo';
export type PipItemId = 'lure' | 'brew' | 'magnet' | 'bell';
export type AntSkinId = 'classic' | 'emerald' | 'amber' | 'obsidian';
export type AnthillDecorId = 'garlands' | 'torches' | 'statue' | 'banners';

export interface OutpostDef {
  id: OutpostId;
  name: string;
  cost: number;
  desc: string;
  benefit: string;
  x: number;
  z: number;
  color: number;
}

export interface PipItemDef {
  id: PipItemId;
  name: string;
  cost: number;
  desc: string;
}

export interface AntSkinDef {
  id: AntSkinId;
  name: string;
  cost: number;
  desc: string;
  body: number;
  head: number;
  dark: number;
  crest: number;
  roughness: number;
}

export interface AnthillDecorDef {
  id: AnthillDecorId;
  name: string;
  cost: number;
  desc: string;
}

export const OUTPOSTS: OutpostDef[] = [
  {
    id: 'fountain',
    name: 'Nectar Fountain',
    cost: 65,
    desc: 'A bubbling amber basin in the northeast meadow.',
    benefit: '+1 coin every 8s & spawns honeydew crumbs nearby',
    x: 24,
    z: 22,
    color: 0xffc83d,
  },
  {
    id: 'bridge',
    name: 'Twig & Leaf Bridge',
    cost: 80,
    desc: 'An arched lantern crossing in the northwest hills.',
    benefit: '+20% speed aura in the northwest zone for you & workers',
    x: -26,
    z: -20,
    color: 0x8ccf62,
  },
  {
    id: 'shrine',
    name: 'Sunlit Food Shrine',
    cost: 110,
    desc: 'An amber sun-crystal monument in the southeast clearing.',
    benefit: '+25% Golden Seed chance & value, plus periodic treats',
    x: 27,
    z: -25,
    color: 0xffa630,
  },
  {
    id: 'gazebo',
    name: 'Lookout Gazebo',
    cost: 140,
    desc: 'A tall timber watchtower watching the southwest ridge.',
    benefit: 'Longer Footstep warnings & helps workers spot big food',
    x: -24,
    z: 25,
    color: 0x5ec6f2,
  },
];

export const PIP_ITEMS: PipItemDef[] = [
  {
    id: 'lure',
    name: 'Golden Seed Lure',
    cost: 25,
    desc: 'Drops 3 Golden Seeds + 8 crumbs nearby & boosts golden spawns for 35s.',
  },
  {
    id: 'brew',
    name: 'Turbo Honey Brew',
    cost: 30,
    desc: '+35% move speed and 2x faster Dash recharge for 30s.',
  },
  {
    id: 'magnet',
    name: 'Magnet Nectar',
    cost: 35,
    desc: 'Wide magnetic crumb pull aura for 35s.',
  },
  {
    id: 'bell',
    name: 'Frenzy Bell',
    cost: 50,
    desc: 'Rings in an instant Feeding Frenzy (1.65x coins & treat shower).',
  },
];

export const ANT_SKINS: AntSkinDef[] = [
  {
    id: 'classic',
    name: 'Meadow Red',
    cost: 0,
    desc: 'Classic russet scout carapace.',
    body: 0xc9501f,
    head: 0xa8401a,
    dark: 0x3a2418,
    crest: 0xffd23e,
    roughness: 0.55,
  },
  {
    id: 'emerald',
    name: 'Emerald Leaf',
    cost: 45,
    desc: 'Forest-jade armor with bright sprout trim.',
    body: 0x2d8a4e,
    head: 0x1e6638,
    dark: 0x163020,
    crest: 0xa8f06a,
    roughness: 0.45,
  },
  {
    id: 'amber',
    name: 'Royal Amber',
    cost: 95,
    desc: 'Burnished honey-gold shell with sunlit sheen.',
    body: 0xd9921e,
    head: 0xb06b0c,
    dark: 0x3f2409,
    crest: 0xfff08a,
    roughness: 0.35,
  },
  {
    id: 'obsidian',
    name: 'Midnight Beetle',
    cost: 150,
    desc: 'Glossy indigo-obsidian armor with sky-silver trim.',
    body: 0x34325c,
    head: 0x222042,
    dark: 0x111022,
    crest: 0x9de8ff,
    roughness: 0.28,
  },
];

export const ANTHILL_DECORS: AnthillDecorDef[] = [
  {
    id: 'garlands',
    name: 'Flower Garlands',
    cost: 40,
    desc: 'Bright meadow blossom wreaths around your anthill.',
  },
  {
    id: 'torches',
    name: 'Honey Torches',
    cost: 75,
    desc: 'Warm glowing amber lantern torches lining the yard.',
  },
  {
    id: 'statue',
    name: 'Golden Ant Statue',
    cost: 130,
    desc: 'A proud golden hero-ant monument overlooking the mound.',
  },
  {
    id: 'banners',
    name: 'Trophy Banners',
    cost: 180,
    desc: 'Four colorful silk colony standards fluttering in the breeze.',
  },
];

export const TAILOR_PAD_POS = { x: -5.6, z: 5.2 };
