// Arena painter — the GameScene twin of hollow2/core.mjs buildArena().
// Draws one level's arena as a stack of plain Graphics in the reviewed
// depth order (sky → stars → air → moon → far haze → (stag body) → bank →
// canopy → trees → vines → undergrowth → wildlife → fog → foxfire → disk →
// rays → path → chevrons → spawn), each one baked by
// GameScene.bakeStatics(); the vignette goes to the transparent depth-7
// bake. Build tiles, the lantern sprite/glow, the spawn glow and the motes
// stay live (they change state or are additive).
import type Phaser from 'phaser';
import { GAME_H, GAME_W, LevelDef } from '../config';
import { ArenaTheme, BRAND, PATH, SKY } from './theme';
import { beamPlacements, BeamPlacement } from './beams';
import * as G from './grove';
import type { Ctx } from './grove';
import {
  chevrons, crescentPath, hexNum, inPlayCorridor, linearRectY, mulberry32, Pen, radialDisc, radialRing, rgbLerp, clamp,
} from './draw';

export interface ArenaArt {
  /** opaque background bake, creation order = draw order */
  statics: Phaser.GameObjects.Graphics[];
  /** transparent depth-7 bake (black vignette ring) */
  vignetteStatics: Phaser.GameObjects.Graphics[];
  /** path entry marker: x, y and travel angle (radians) — the live ADD glow goes here */
  spawn: { x: number; y: number; ang: number };
  /** L10 moonbeams — one live quad each (see beams.ts) */
  beams: BeamPlacement[];
}

/** Where the path enters the frame, pushed 28 px in along the travel direction
 *  (the SVG marker sits at (360,28) for the top-entry layouts). Liang–Barsky
 *  clip of the opening segment against the frame. */
export function spawnPoint(wps: { x: number; y: number }[]): { x: number; y: number; ang: number } {
  const a = wps[0], b = wps[1] ?? { x: a.x, y: a.y + 1 };
  const dx = b.x - a.x, dy = b.y - a.y;
  const ang = Math.atan2(dy, dx);
  let t0 = 0, t1 = 1;
  const pq: [number, number][] = [[-dx, a.x], [dx, GAME_W - a.x], [-dy, a.y], [dy, GAME_H - a.y]];
  for (const [p, q] of pq) {
    if (p === 0) { if (q < 0) t0 = 1; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) { t0 = 1; break; } t0 = Math.max(t0, r); }
    else { if (r < t0) { t0 = 1; break; } t1 = Math.min(t1, r); }
  }
  const ex = a.x + dx * t0, ey = a.y + dy * t0;
  return { x: ex + Math.cos(ang) * 28, y: ey + Math.sin(ang) * 28, ang };
}

/** Nearest feasible moon centre: the disc (+6 px) clear of the path band,
 *  build tiles and the HUD's top row (wave label, HP bar, gold, pause).
 *  Candidates spiral out from the designed arc position, preferring moves
 *  down into the open sky over moves up into the HUD band. */
export function placeMoon(
  m: { x: number; y: number; r: number },
  layout: number[][],
  slots: number[][],
): { x: number; y: number } {
  const HUD: [number, number, number, number][] = [[16, 18, 230, 52], [16, 62, 332, 88], [530, 18, 704, 52], [646, 64, 710, 120]];
  const pad = m.r + 6;
  const ok = (x: number, y: number): boolean => {
    if (x < m.r + 12 || x > GAME_W - m.r - 12 || y < m.r + 12 || y > 420) return false;
    for (let i = 0; i < layout.length - 1; i++) {
      const a = layout[i], b = layout[i + 1];
      // Liang–Barsky-style: distance to the segment, but skip segments fully off-frame above
      if (Math.max(a[1], b[1]) < 0) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (Math.hypot(x - (a[0] + t * dx), y - (a[1] + t * dy)) < 28 + pad) return false;
    }
    for (const [sx, sy] of slots) if (sx + 44 > x - pad && sx - 44 < x + pad && sy + 44 > y - pad && sy - 44 < y + pad) return false;
    for (const [x0, y0, x1, y1] of HUD) {
      const cx = clamp(x, x0, x1), cy = clamp(y, y0, y1);
      if (Math.hypot(x - cx, y - cy) < pad) return false;
    }
    return true;
  };
  if (ok(m.x, m.y)) return { x: m.x, y: m.y };
  const cands: { dx: number; dy: number; cost: number }[] = [];
  for (let dx = -180; dx <= 180; dx += 30)
    for (let dy = -90; dy <= 240; dy += 15) {
      if (dx === 0 && dy === 0) continue;
      cands.push({ dx, dy, cost: Math.hypot(dx, dy) + (dy < 0 ? 40 : 0) + Math.abs(dx) * 0.3 });
    }
  cands.sort((a, b) => a.cost - b.cost);
  for (const c of cands) if (ok(m.x + c.dx, m.y + c.dy)) return { x: m.x + c.dx, y: m.y + c.dy };
  return { x: m.x, y: m.y };
}

// ---------- path: glow band, opaque two-tone band with round joins/caps, chevrons ----------
function strokePolyline(g: Phaser.GameObjects.Graphics, pts: { x: number; y: number }[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.strokePath();
}

/** Opaque round-joined band as ≤36 px pieces + joint/cap discs, each piece
 *  coloured by a linear gradient evaluated at its own midpoint (Graphics
 *  strokes take one colour; opaque pieces make the seams invisible). */
function opaqueBand(
  g: Phaser.GameObjects.Graphics,
  pts: { x: number; y: number }[],
  width: number,
  colorAt: (x: number, y: number) => number,
): void {
  const r = width / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(len / 36));
    const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    // pieces overlap by a hair along the segment — without it the bake
    // shows hairline cracks between adjacent quads (probe: 6× zoom)
    const ov = 1.5 / len;
    for (let k = 0; k < n; k++) {
      const t0 = Math.max(0, k / n - ov), t1 = Math.min(1, (k + 1) / n + ov);
      const x0 = a.x + (b.x - a.x) * t0, y0 = a.y + (b.y - a.y) * t0, x1 = a.x + (b.x - a.x) * t1, y1 = a.y + (b.y - a.y) * t1;
      g.fillStyle(colorAt((x0 + x1) / 2, (y0 + y1) / 2), 1);
      g.fillPoints([
        { x: x0 + nx * r, y: y0 + ny * r }, { x: x1 + nx * r, y: y1 + ny * r },
        { x: x1 - nx * r, y: y1 - ny * r }, { x: x0 - nx * r, y: y0 - ny * r },
      ], true, true);
    }
  }
  for (const p of pts) { g.fillStyle(colorAt(p.x, p.y), 1); g.fillCircle(p.x, p.y, r); }
}

function drawPath(g: Phaser.GameObjects.Graphics, wps: { x: number; y: number }[]): void {
  // soft outer glow (alpha 0.05 — joint overlap is invisible)
  g.lineStyle(56 + 22, hexNum(PATH.glow.c), PATH.glow.o);
  strokePolyline(g, wps);
  // gradient (x1 0,y1 0 → x2 .15,y2 1 of the path bbox)
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (const p of wps) { xmin = Math.min(xmin, p.x); xmax = Math.max(xmax, p.x); ymin = Math.min(ymin, p.y); ymax = Math.max(ymax, p.y); }
  const [c0, c1] = [hexNum(PATH.grad[0][1]), hexNum(PATH.grad[1][1])];
  const bandAt = (x: number, y: number) => {
    const nx = (x - xmin) / (xmax - xmin || 1), ny = (y - ymin) / (ymax - ymin || 1);
    return rgbLerp(c0, c1, clamp((0.15 * nx + ny) / 1.0225, 0, 1));
  };
  opaqueBand(g, wps, 56, bandAt);
  // luminous core: 44 px at 50 % over the band → the mixed colour, opaque
  const core = hexNum(PATH.core.c);
  opaqueBand(g, wps, PATH.core.w, (x, y) => rgbLerp(bandAt(x, y), core, PATH.core.o));
  // chevrons for direction (every 120 px from 70)
  g.fillStyle(hexNum(PATH.chevron), 0.85);
  for (const c of chevrons(wps.map((p) => [p.x, p.y]))) {
    const a = (c.ang * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
    g.fillPoints([
      { x: c.x + -6 * cs - -7 * sn, y: c.y + -6 * sn + -7 * cs },
      { x: c.x + 8 * cs, y: c.y + 8 * sn },
      { x: c.x + -6 * cs - 7 * sn, y: c.y + -6 * sn + 7 * cs },
    ], true, true);
  }
}

export function paintArena(scene: Phaser.Scene, level: LevelDef, T: ArenaTheme): ArenaArt {
  const statics: Phaser.GameObjects.Graphics[] = [];
  const vignetteStatics: Phaser.GameObjects.Graphics[] = [];
  const layer = (): Phaser.GameObjects.Graphics => {
    const g = scene.add.graphics();
    statics.push(g);
    return g;
  };
  const rng = mulberry32(T.seed);
  const wps = level.map.waypoints;
  const layout = wps.map((p) => [p.x, p.y]);
  const slots = level.map.tiles.map((p) => [p.x, p.y]);

  // 1 sky gradient
  linearRectY(layer(), 0, 0, GAME_W, GAME_H, SKY, 2);

  // 4 stars (same RNG consumption as the source: x, y, r, opacity per star)
  {
    const g = layer();
    const c = hexNum(T.stars.c);
    for (let i = 0; i < T.stars.n; i++) {
      const x = rng() * GAME_W, y = rng() * GAME_H * 0.9, r = 0.7 + rng() * 1.2;
      g.fillStyle(c, 0.15 + rng() * 0.45);
      g.fillCircle(x, y, r);
    }
  }
  // 5 sky glow behind the canopy
  G.air(layer(), T.skyGlow);

  // 6 moon: halo (radial) + one closed crescent path — nudged off the real
  // path band / tiles / top HUD (the gallery composed it on placeholder maps)
  {
    const g = layer();
    const m = { ...T.moon, ...placeMoon(T.moon, layout, slots) };
    const halo = hexNum(m.halo);
    radialDisc(g, m.x, m.y, m.haloR * m.r, m.haloR * m.r, [[0, halo, 0.5], [0.55, halo, 0.16], [1, halo, 0]], 40);
    const pen = new Pen(g);
    if (m.crescent) pen.p(crescentPath(m.x, m.y, m.r, m.x + m.r * 0.42, m.y - m.r * 0.18, m.r * 0.86), m.core);
    else pen.c(m.x, m.y, m.r, m.core);
  }

  const ctx: Ctx = { T: { layout, slots, scene: T.scene, canopy: T.canopy, vine: T.vine }, rng, g: layer() };
  const run = (fn: (ctx: Ctx) => void) => { ctx.g = layer(); fn(ctx); };
  run(G.far);
  run(G.wildBehind);
  run(G.ground);
  run(G.canopy);
  run(G.trees);
  run(G.vines);
  run(G.growth);
  run(G.wildlife);

  // fog bands
  {
    const g = layer(), F = T.fog;
    for (let i = 0; i < F.n; i++) {
      const y = 220 + (i / F.n) * (GAME_H - 340) + rng() * 60;
      const x = rng() * GAME_W, rx = 250 + rng() * 160, ry = 46 + rng() * 38;
      radialDisc(g, x, y, rx, ry, [[0, F.c, F.a], [1, F.c, 0]], 32);
    }
  }
  // foxfire on the bank
  {
    const g = layer(), n = T.foxfire.n, cList = T.foxfire.c;
    for (let i = 0; i < n; i++) {
      let x = 20 + rng() * (GAME_W - 40), y = GAME_H - 12 - rng() * 110, tries = 0;
      while (tries++ < 12 && inPlayCorridor(x, y, 14, layout, slots)) { x = 20 + rng() * (GAME_W - 40); y = GAME_H - 12 - rng() * 110; }
      const fc = cList[Math.floor(rng() * cList.length)];
      const r = 1.6 + rng() * 1.2;
      g.fillStyle(hexNum(fc), 0.10);
      g.fillCircle(x, y, r * 3.2);
      g.fillStyle(hexNum(fc), 0.55 + rng() * 0.3);
      g.fillCircle(x, y, r);
    }
  }
  // field lift (the design's quiet centre disc)
  radialDisc(layer(), T.disk.x, T.disk.y, T.disk.r, T.disk.r, T.disk.stops, 40);

  // path + chevrons
  drawPath(layer(), wps);

  // spawn marker (glow stays live + ADD): core, highlight, ring, direction tick
  const spawn = spawnPoint(wps);
  {
    const g = layer(), SP = BRAND.spawn;
    const rot = spawn.ang - Math.PI / 2; // the SVG marker is authored pointing down
    const local = (lx: number, ly: number) => ({ x: spawn.x + lx * Math.cos(rot) - ly * Math.sin(rot), y: spawn.y + lx * Math.sin(rot) + ly * Math.cos(rot) });
    const hl = local(-4, -5);
    g.fillStyle(hexNum(SP.core), 1);
    g.fillCircle(spawn.x, spawn.y, 16);
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(hl.x, hl.y, 5);
    g.lineStyle(2.5, hexNum(SP.ring), 0.65);
    g.strokeCircle(spawn.x, spawn.y, 16);
    g.fillStyle(hexNum(SP.core), 0.75);
    g.fillPoints([local(-8, 36), local(8, 36), local(0, 48)], true, true);
  }

  // vignette: one soft elliptical ring, 0 → 0.15 black between 62 % and the rim
  {
    const g = scene.add.graphics();
    radialRing(g, GAME_W / 2, GAME_H / 2, 0.82 * GAME_W, 0.82 * GAME_H, 0x000000, [[0.62, 0], [1, T.vignette]], 28);
    vignetteStatics.push(g);
  }
  return { statics, vignetteStatics, spawn, beams: T.rays ? beamPlacements(T.rays) : [] };
}
