// Woodlands arena theme — Variant A · "Hollow Grove" (operator pick,
// 2026-12-07; hollow2/gen.mjs makeTheme + RAMP + SCENES, 1:1).
// One micro-scene per level: a species planting per side, a corner pair,
// hidden wildlife and a 4-stage mood ramp (open L1-3 → closing L4-6 →
// deep L7-9 → parting L10). The gameplay geometry (path, tiles, lantern)
// is NOT part of the theme — the painter takes it from the LevelDef, so the
// decor composes around the balanced maps instead of the gallery's
// placeholder layouts.
import { GAME_H, GAME_W } from '../config';
import type { GroveScene } from './grove';

export const STAGE_NAMES = ['open canopy — the clearing', 'closing shade — hold the center', 'deep hollow — the dark heart', 'canopy parting — the lantern clearing'];

/** per-level ramp (L1 → L10): the canopy closes step by step, then parts for the heart */
export const RAMP = {
  depth: [84, 94, 104, 116, 126, 136, 146, 154, 162, 62],
  gapY: [24, 24, 26, 26, 28, 28, 28, 30, 30, 22],
  vine: [66, 78, 90, 112, 132, 154, 182, 200, 216, 96],
  vineGlow: [0, 0, 0, 1, 1, 1, 1, 1, 1, 1],
  stars: [74, 70, 66, 58, 52, 46, 34, 28, 22, 88],
  glowR: [1.0, 1.0, 1.04, 1.08, 1.12, 1.16, 1.2, 1.25, 1.3, 1.45],
  fogN: [2, 2, 2, 3, 3, 3, 4, 4, 4, 2],
  fogA: [0.05, 0.05, 0.05, 0.08, 0.08, 0.08, 0.11, 0.11, 0.11, 0.07],
  fox: [5, 5, 5, 7, 7, 7, 9, 9, 9, 10],
  sky: [0.10, 0.10, 0.09, 0.07, 0.06, 0.05, 0.035, 0.03, 0.025, 0.12],
  /** live drifting motes (the only particles — the static dots were removed as clutter): a few more as the hollow deepens */
  motes: [8, 8, 8, 8, 8, 8, 10, 10, 10, 12],
} as const;

/** grove = Variant A planting (mid plane = two-tone, far plane = haze); wild = hidden wildlife. */
export const SCENES: Record<number, Omit<GroveScene, 'canopy' | 'vine'>> = {
  1: { grove: { L: { mid: ['pine', 'birch', 'birch'], far: ['birch'] }, R: { mid: ['oak', 'pine', 'pine'], far: ['willow'] } }, corner: ['pine', 'oak'], wild: ['birds', 'snail'], ferns: 1, tufts: 6, flowers: 5, rocks: 1 },
  2: { grove: { L: { mid: ['oak', 'birch', 'pine'], far: ['pine', 'oak'] }, R: { mid: ['pine', 'oak', 'pine'], far: ['willow', 'birch'] } }, corner: ['pine', 'pine'], wild: ['rabbit'], ferns: 1, tufts: 7, flowers: 5, rocks: 1 },
  3: { grove: { L: { mid: ['birch', 'birch', 'pine'], far: ['pine', 'birch'] }, R: { mid: ['oak', 'pine', 'willow'], far: ['willow', 'oak'] } }, corner: ['birch', 'oak'], wild: ['owl', 'rabbit'], ferns: 2, tufts: 8, flowers: 4, rocks: 1 },
  4: { grove: { L: { mid: ['oak', 'oak', 'birch'], far: ['oak', 'pine'] }, R: { mid: ['pine', 'pine', 'oak'], far: ['pine', 'birch'] } }, corner: ['oak', 'pine'], wild: ['squirrel'], ferns: 2, tufts: 10, flowers: 3, rocks: 2 },
  5: { grove: { L: { mid: ['willow', 'birch', 'pine'], far: ['birch', 'willow'] }, R: { mid: ['oak', 'birch', 'pine'], far: ['birch', 'oak'] } }, corner: ['willow', 'birch'], wild: ['birds'], ferns: 3, tufts: 11, flowers: 3, rocks: 2 },
  6: { grove: { L: { mid: ['pine', 'pine', 'oak'], far: ['pine', 'birch'] }, R: { mid: ['oak', 'birch', 'oak', 'pine'], far: ['birch', 'willow'] } }, corner: ['pine', 'oak'], wild: ['snail'], ferns: 3, tufts: 12, flowers: 2, rocks: 2 },
  7: { grove: { L: { mid: ['oak', 'pine', 'willow', 'birch'], far: ['pine', 'oak'] }, R: { mid: ['willow', 'pine', 'oak', 'birch'], far: ['pine', 'willow'] } }, corner: ['oak', 'willow'], wild: ['bat'], ferns: 4, tufts: 13, flowers: 2, rocks: 2 },
  8: { grove: { L: { mid: ['pine', 'birch', 'oak', 'pine'], far: ['birch', 'pine'] }, R: { mid: ['oak', 'willow', 'birch', 'pine'], far: ['willow', 'oak'] } }, corner: ['pine', 'oak'], wild: ['fox'], ferns: 4, tufts: 14, flowers: 1, rocks: 3 },
  9: { grove: { L: { mid: ['birch', 'willow', 'oak', 'pine'], far: ['willow', 'birch', 'oak'] }, R: { mid: ['oak', 'pine', 'willow', 'birch'], far: ['pine', 'oak', 'willow'] } }, corner: ['birch', 'oak'], wild: ['web'], ferns: 5, tufts: 14, flowers: 1, rocks: 3 },
  10: { grove: { L: { mid: ['willow', 'oak', 'birch'], far: ['oak', 'willow'] }, R: { mid: ['oak', 'oak', 'pine'], far: ['pine', 'birch'] } }, corner: ['willow', 'oak'], wild: ['stag'], ferns: 2, tufts: 6, flowers: 4, rocks: 1 },
};

// ---------- brand anchors + base palette (hollow2/core.mjs + gen.mjs BASE) ----------
export const BRAND = {
  spawn: { core: '#ff6b7a', ring: '#ffb3bc', glow: '#ff6b7a' },
  lantern: { glow: '#ffc24b', ring: '#ffc24b', ring2: '#ffd97a', core: '#fff3d0' },
} as const;

/** sky gradient — the gallery's teal-to-green ramp pushed toward blue
 *  (operator: "more blue", 2026-12-07); same darkness, hue ≈ 210° */
export const SKY: [number, string][] = [[0, '#0c1e30'], [0.35, '#0d2030'], [0.7, '#0a1b2a'], [1, '#0c1c2c']];
export const PATH = {
  glow: { c: '#7fd8c8', o: 0.05 },
  grad: [[0, '#3a5a48'], [1, '#2f4a3c']] as [number, string][],
  core: { c: '#47685a', w: 44, o: 0.5 },
  chevron: '#7fd4e8',
} as const;
export const SLOT_STYLE = { fill: 'rgba(8,20,14,0.85)', stroke: 'rgba(140,220,180,0.4)', dot: '#a8e6c8', dotGlow: { c: '#4fd8eb', o: 0.45 } } as const;
export const FOXFIRE_COLORS = ['#7ff0d0', '#ffd98a'] as const;
const DISK_PLAIN: [number, number, number][] = [[0, 0x3f6a52, 0.20], [0.7, 0x2f5240, 0.10], [1, 0x2f5240, 0]];
const DISK_DEEP: [number, number, number][] = [[0, 0x3f6a52, 0.18], [0.7, 0x2f5240, 0.10], [1, 0x2f5240, 0]];
const DISK_HEART: [number, number, number][] = [[0, 0xffc24b, 0.16], [0.6, 0xc98f3a, 0.08], [1, 0xc98f3a, 0]];

export interface ArenaTheme {
  n: number;
  stage: 0 | 1 | 2 | 3;
  /** decor RNG seed (stars / vines / fog / foxfire) — separate from gameplay streams */
  seed: number;
  scene: GroveScene;
  canopy: { depth: number; gapY: number };
  vine: { len: number; glow: boolean };
  stars: { n: number; c: string };
  moon: { x: number; y: number; r: number; core: string; halo: string; haloR: number; crescent: boolean };
  skyGlow: number;
  fog: { c: number; a: number; n: number };
  foxfire: { n: number; c: readonly string[] };
  disk: { x: number; y: number; r: number; stops: [number, number, number][] };
  lanternGlowR: number;
  vignette: number;
  rays?: { c: string; a: number; a2: number; beams: [number, number][]; shift: number };
  motes: { color: readonly number[]; count: number };
  /** camera / bake base colour = the sky's bottom stop */
  bg: number;
}

const SEED_BASE = 101;

export function arenaTheme(n: number): ArenaTheme {
  const i = n - 1, S = SCENES[n] ?? SCENES[1], st = (n <= 3 ? 0 : n <= 6 ? 1 : n <= 9 ? 2 : 3) as 0 | 1 | 2 | 3;
  const t = (n - 1) / 9;
  // moon-as-progress arc: L1 far left → L10 right. The gallery put it at
  // y 52-72 for a HUD-less frame; the game's top bar (wave / gold at y 36,
  // HP bar 66-84, pause 654-702 × 68-116) owns that band, so it sits
  // just below it and stops short of the pause button.
  const moon = { x: Math.round(90 + t * 500), y: Math.round(110 + 20 * Math.sin(Math.PI * t) ** 2), r: 24 + (n % 3) };
  const T: ArenaTheme = {
    n, stage: st,
    seed: SEED_BASE + n,
    scene: S,
    canopy: { depth: RAMP.depth[i], gapY: RAMP.gapY[i] },
    vine: { len: RAMP.vine[i], glow: !!RAMP.vineGlow[i] },
    stars: { n: RAMP.stars[i], c: '#dff0e6' },
    moon: { ...moon, core: '#dfe8ff', halo: '#74d8b4', haloR: 2.6, crescent: true },
    skyGlow: RAMP.sky[i],
    fog: { c: 0x3f6a55, a: RAMP.fogA[i], n: RAMP.fogN[i] },
    foxfire: { n: RAMP.fox[i], c: FOXFIRE_COLORS },
    disk: { x: 360, y: 557, r: 160, stops: st === 3 ? DISK_HEART : st === 2 ? DISK_DEEP : DISK_PLAIN },
    lanternGlowR: RAMP.glowR[i],
    vignette: 0.15,
    motes: { color: [0xd8f0e0, 0xa8e6c8, 0xffd98a], count: RAMP.motes[i] },
    bg: 0x0c1c2c,
  };
  if (st === 3) T.rays = { c: '#a8ecc8', a: 0.18, a2: 0.10, beams: [[Math.max(60, moon.x - 130), 210], [Math.max(60, moon.x + 50), 110]], shift: -320 };
  return T;
}

export const ARENA_W = GAME_W, ARENA_H = GAME_H;
