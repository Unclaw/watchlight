// Variant A · "Hollow Grove" (geometric wood) — faithful port of
// hollow2/grove.mjs. Decor language: corner-canopy framing, hanging vines,
// pine/oak/birch/willow, moss ground, hidden wildlife, the 4-stage mood ramp
// (ramp + per-level planting live in ./theme.ts).
//   • every tree/plant is a complete, recognisable shape (no truncated columns)
//   • geometric two-tone: one clean chord splits each crown/tier into a lit (inward) and a dark half
//   • three tone planes: far haze (L*≈25) · dark silhouette (L*≈2) + lit half (L*≈18.5) · bg (L*≈10–12)
//   • animals are placed with a free-spot search so no path band or build slot ever covers one
// The only departure from the source: tree feet are nudged off the REAL
// build tiles (the gallery was drawn on placeholder slots), see plan().
import Phaser from 'phaser';
import {
  Pen, stroke, rnd, jit, clamp, lerp, cap, pick, hits, range, coverBoxes, boxesHit, radialDisc, TreeInfo,
} from './draw';
import * as F from './fauna';
import type { FaunaPalette } from './fauna';

export const T = {
  dark: '#040f0a', lit: '#153324', haze: '#1d413b',
  awnMass: '#04140c', awnFront: '#020c07', awnLit: '#183829',
  ground: '#040f09', bankLit: '#122a1e', cushLit: '#122d1f',
  fern: '#164128', rock: '#273a34', rockLit: '#344f46',
  stem: '#153424', leaf: '#1b422f', leafLit: '#2a5a3e',
  birchTrunk: '#64817a', birchShade: '#3f5650', birchDark: '#1f4a33', birchLit: '#3a7350',
  grass1: '#335230', grass2: '#2c4a2e', flower: '#d8f0e0', gold: '#ffd98a',
} as const;

export const FAUNA: FaunaPalette = {
  body: '#1e4331', lit: '#285a41', glint: '#dff0e6', gold: '#ffd98a', dark: '#040f0a',
  fox: '#5c3324', fox2: '#4a2c1e', cream: '#d9cdb0', antler: '#a79f8c',
  snailBody: '#a89f8a', snailShell: '#8a6a3c', snailSpiral: '#d9cdb0', bat: '#1e4331', web: '#9fd8c0',
  bird1: '#35664a', bird2: '#285a41',
};

export type Species = 'pine' | 'oak' | 'birch' | 'willow';
const RATIO: Record<Species, number> = { pine: 0.52, oak: 0.60, birch: 0.46, willow: 0.70 };
const SIZE: Record<Species, number> = { pine: 1.0, oak: 0.88, birch: 1.06, willow: 0.82 };
const P = (x: number, y: number) => `${r1(x)},${r1(y)}`;
const r1 = (v: number) => String(Math.round(v * 10) / 10);

interface Col { dark: string; lit: string | null; stub?: number[] | null }
interface Placed {
  sp: Species; x: number; y: number; h: number; plane: 'far' | 'mid'; side: 'L' | 'R'; i: number; sg: number; info?: TreeInfo;
}

// ---------- species (geometric, two-tone) ----------
export function tier(pen: Pen, ax: number, ay: number, x: number, by: number, hw: number, lit: number, d: string, l: string): void {
  const rr = Math.min(4.5, hw * 0.12);
  const corner = (sx: number) => { const cx = x + sx * hw, dx = cx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1; return { cx, px: cx - dx / len * rr, py: by - dy / len * rr }; };
  const R = corner(1), L = corner(-1);
  pen.p(`M${P(ax, ay)} L${P(R.px, R.py)} Q${P(R.cx, by)} ${P(R.cx - rr, by)} L${P(L.cx + rr, by)} Q${P(L.cx, by)} ${P(L.px, L.py)} Z`, d);
  if (lit > 0) pen.p(`M${P(ax, ay)} L${P(R.px, R.py)} Q${P(R.cx, by)} ${P(R.cx - rr, by)} L${P(x, by)} Z`, l);
  else if (lit < 0) pen.p(`M${P(ax, ay)} L${P(x, by)} L${P(L.cx + rr, by)} Q${P(L.cx, by)} ${P(L.px, L.py)} Z`, l);
}
export function pine(pen: Pen, x: number, y: number, h: number, w: number, lit: number, lean: number, d: string, l: string): void {
  const tw = Math.max(3, w * 0.07);
  pen.p(`M${P(x - tw, y + 2)} L${P(x - tw * 0.8, y - h * 0.2)} L${P(x + tw * 0.8, y - h * 0.2)} L${P(x + tw, y + 2)} Z`, d);
  const tiers = h > 205
    ? [[0.10, 1.00, 0.46], [0.30, 0.80, 0.44], [0.50, 0.60, 0.40], [0.70, 0.40, 0.30]]
    : [[0.10, 1.00, 0.56], [0.36, 0.74, 0.50], [0.62, 0.50, 0.40]];
  tiers.forEach(([bf, wf, hf], i) => {
    const top = i === tiers.length - 1;
    tier(pen, x + lean * bf, top ? y - h : y - h * (bf + hf), x, y - h * bf, w * wf * 0.5, lit, d, l);
  });
}
export function oak(pen: Pen, x: number, y: number, h: number, w: number, ux: number, uy: number, lean: number, k: string, col: Col): TreeInfo {
  const d = col.dark, l = col.lit;
  const cw = w * 0.47;
  const cy = y - h + cw * 1.12, cx = x + lean;
  const tb = Math.max(5, w * 0.075), tt = tb * 0.68, fl = w * 0.045;
  const forkY = cy + cw * 0.84;
  const sg = ux > 0 ? 1 : -1;
  pen.p(`M${P(x - tb - fl, y + 3)} Q${P(x - tb, y - h * 0.03)} ${P(x - tb * 0.85, y - h * 0.09)} L${P(x - tt, forkY)} L${P(x + tt, forkY)} L${P(x + tb * 0.85, y - h * 0.09)} Q${P(x + tb, y - h * 0.03)} ${P(x + tb + fl, y + 3)} Z`, d);
  if (l) pen.p(`M${P(x, y + 3)} L${P(x + sg * (tb + fl), y + 3)} L${P(x + sg * tb * 0.85, y - h * 0.09)} L${P(x + sg * tt, forkY)} L${P(x, forkY)} Z`, l);
  const bw = Math.max(4, w * 0.055);
  let stub: number[] | null = null;
  if (col.stub) { // bare perch branch — drawn to a free-spot-searched end
    const [ex, ey] = col.stub, sx = x + sg * tt * 0.6, sy = cy + cw * 0.6;
    pen.raw(stroke(`M${P(sx, sy)} Q${P((sx + ex) / 2, Math.max(sy, ey) + cw * 0.3)} ${P(ex, ey)}`, d, bw * 0.8));
    stub = [ex, ey];
  }
  pen.raw(stroke(`M${P(x - tt * 0.3, forkY)} Q${P(x - cw * 0.22, forkY - cw * 0.5)} ${P(cx - cw * 0.62, cy - cw * 0.02)}`, d, bw));
  pen.raw(stroke(`M${P(x + tt * 0.3, forkY)} Q${P(x + cw * 0.22, forkY - cw * 0.5)} ${P(cx + cw * 0.62, cy - cw * 0.02)}`, d, bw));
  const lobes = [[0, 0.14, 0.68], [-0.62, -0.02, 0.46], [0.62, -0.02, 0.46], [-0.40, -0.50, 0.44], [0.40, -0.50, 0.44], [0, -0.70, 0.42], [-0.80, -0.38, 0.22], [0.80, -0.38, 0.22]];
  const pts = lobes.map(([dx, dy, r], i) => [cx + (dx + jit(0.05, k, 11, i)) * cw, cy + (dy + jit(0.05, k, 12, i)) * cw, (r + jit(0.04, k, 13, i)) * cw]);
  for (const [lx, ly, lr] of pts) pen.c(lx, ly, lr, d);
  if (l) for (const [lx, ly, lr] of pts) pen.p(cap(lx, ly, lr, cx, cy + cw * 0.1, ux, uy), l);
  return { cx, cy, cw, stub, x, y, h, forkY, sg, tb };
}
export function birch(pen: Pen, x: number, y: number, h: number, w: number, ux: number, uy: number, lean: number, k: string, col: Col): TreeInfo {
  const tw = Math.max(4, w * 0.085), topX = x + lean, topY = y - h * 0.98, bow = lean * 0.5 + jit(4, k, 1);
  const sg = ux > 0 ? 1 : -1;
  pen.p(`M${P(x - tw, y + 2)} Q${P(x - tw * 0.7 + bow, y - h * 0.5)} ${P(topX - tw * 0.35, topY)} L${P(topX + tw * 0.35, topY)} Q${P(x + tw * 0.7 + bow, y - h * 0.5)} ${P(x + tw, y + 2)} Z`, T.birchTrunk);
  if (col.lit) pen.p(`M${P(x, y + 2)} Q${P(x + bow, y - h * 0.5)} ${P(topX, topY)} L${P(topX - sg * tw * 0.35, topY)} Q${P(x - sg * tw * 0.7 + bow, y - h * 0.5)} ${P(x - sg * tw, y + 2)} Z`, T.birchShade);
  for (let i = 0; i < 6; i++) {
    const t = 0.10 + i * 0.145 + rnd(k, 3, i) * 0.05, yy = y - h * t, hw = lerp(tw, tw * 0.35, t);
    const xx = x + (topX - x) * t + bow * Math.sin(Math.PI * t);
    pen.r(xx - hw * 0.8 + rnd(k, 4, i) * hw * 0.9, yy, hw * (0.6 + rnd(k, 5, i) * 0.7), Math.max(1.2, w * 0.028), T.birchDark);
  }
  const cx = topX, cy = topY + h * 0.18, cw = w * 0.78;
  const lobes = [[0, -0.08, 0.30], [-0.40, -0.22, 0.23], [0.38, -0.26, 0.22], [-0.26, 0.14, 0.19], [0.26, 0.10, 0.18], [0.02, -0.50, 0.20], [-0.14, 0.34, 0.12], [0.44, -0.02, 0.12]];
  const pts = lobes.map(([dx, dy, r], i) => [cx + (dx + jit(0.04, k, 21, i)) * cw, cy + (dy + jit(0.05, k, 22, i)) * cw, r * cw]);
  for (const [lx, ly, lr] of pts) pen.c(lx, ly, lr, T.birchDark);
  if (col.lit) for (const [lx, ly, lr] of pts) pen.p(cap(lx, ly, lr, cx, cy, ux, uy), T.birchLit);
  let tw2 = '';
  for (let i = 0; i < 4; i++) {
    const sx = cx + (i / 3 - 0.5) * cw * 1.1, sy = cy + cw * 0.3;
    tw2 += `M${P(sx, sy)} Q${P(sx + jit(5, k, 31, i), sy + h * 0.06)} ${P(sx + jit(9, k, 32, i), sy + h * 0.12)} `;
  }
  pen.raw(stroke(tw2, T.stem, 1.3));
  return { cx, cy, cw: cw * 0.5, stub: null, x, y, h, sg, tb: tw };
}
export function willow(pen: Pen, x: number, y: number, h: number, w: number, ux: number, uy: number, lean: number, k: string, col: Col): TreeInfo {
  const d = col.dark, l = col.lit, sg = ux > 0 ? 1 : -1;
  const tw = Math.max(5, w * 0.07), fx = x + lean * 0.5, forkY = y - h * 0.38, domeY = y - h * 0.72;
  pen.p(`M${P(x - tw * 1.5, y + 3)} Q${P(x - tw, y - h * 0.03)} ${P(x - tw * 0.75, y - h * 0.09)} L${P(fx - tw * 0.6, forkY)} L${P(fx + tw * 0.6, forkY)} L${P(x + tw * 0.75, y - h * 0.09)} Q${P(x + tw, y - h * 0.03)} ${P(x + tw * 1.5, y + 3)} Z`, d);
  if (l) pen.p(`M${P(x, y + 3)} L${P(x + sg * tw * 1.5, y + 3)} Q${P(x + sg * tw, y - h * 0.03)} ${P(x + sg * tw * 0.75, y - h * 0.09)} L${P(fx + sg * tw * 0.6, forkY)} L${P(fx, forkY)} Z`, l);
  const bw = Math.max(3.5, w * 0.045);
  for (const e of [-0.40, -0.14, 0.14, 0.40])
    pen.raw(stroke(`M${P(fx, forkY)} Q${P(fx + e * w * 0.5, forkY - h * 0.16)} ${P(fx + e * w, domeY + w * 0.16)}`, d, bw));
  const lobes = [[0, 0, 0.36], [-0.34, 0.06, 0.26], [0.34, 0.06, 0.26], [-0.17, -0.20, 0.26], [0.17, -0.20, 0.26], [-0.54, 0.16, 0.15], [0.54, 0.16, 0.15]];
  const pts = lobes.map(([dx, dy, r], i) => [fx + (dx + jit(0.04, k, 41, i)) * w, domeY + (dy + jit(0.04, k, 42, i)) * w, r * w]);
  for (const [lx, ly, lr] of pts) pen.c(lx, ly, lr, d);
  if (l) for (const [lx, ly, lr] of pts) pen.p(cap(lx, ly, lr, fx, domeY + w * 0.06, ux, uy), l);
  // the curtain: lit strands inward, dark strands outward, leaf flecks on the lit ones
  const n = 22 + Math.floor(rnd(k, 43) * 8);
  let dl = '', dd = '';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, u = (t - 0.5) * 2;
    const sx = fx + u * w * 0.56, sy = domeY + w * (0.10 + 0.24 * u * u);
    const len = h * (0.22 + 0.20 * rnd(k, 44, i)) * (1 - 0.3 * Math.abs(u));
    const s = `M${P(sx, sy)} Q${P(sx + u * 4, sy + len * 0.55)} ${P(sx + u * 10 + jit(4, k, 45, i), sy + len)} `;
    if (u * sg > -0.15) dl += s; else dd += s;
  }
  pen.raw(stroke(dd, d, 2.4));
  if (l) {
    pen.raw(stroke(dl, l, 2.4));
    pen.raw(stroke(dl, T.leafLit, 3, { dash: [1.5, 6], opacity: 0.55 }));
  }
  return { cx: fx, cy: domeY, cw: w * 0.5, stub: null, x, y, h, sg, tb: tw };
}
export function tree(pen: Pen, sp: Species, x: number, y: number, h: number, inward: number, k: string, col: Col): TreeInfo {
  const he = h * SIZE[sp], w = he * RATIO[sp], ux = inward * 0.5, uy = -0.866, lean = inward * jit(he * 0.03, k, 9);
  if (sp === 'pine') {
    pine(pen, x, y, he, w, col.lit ? inward : 0, lean, col.dark, col.lit ?? col.dark);
    return { sp, x, y, h: he, sg: inward, cw: w * 0.5, cx: x, cy: y - he * 0.6, stub: null, tb: Math.max(3, w * 0.07) };
  }
  if (sp === 'oak') return { sp, ...oak(pen, x, y, he, w, ux, uy, lean, k, col) };
  if (sp === 'birch') return { sp, ...birch(pen, x, y, he, w, ux, uy, lean, k, col) };
  return { sp, ...willow(pen, x, y, he, w, ux, uy, lean, k, col) };
}
export function shrub(pen: Pen, x: number, y: number, s: number, inward: number, k: string, col: Col): void {
  const ux = inward * 0.4, uy = -0.92;
  const pts = [[-0.62, 0.05, 0.46], [0.62, 0.05, 0.46], [0, -0.2, 0.6]].map(([dx, dy, r], i) => [x + (dx + jit(0.06, k, 1, i)) * s, y + (dy + jit(0.05, k, 2, i)) * s, r * s]);
  for (const [lx, ly, lr] of pts) pen.c(lx, ly, lr, col.dark);
  if (col.lit) for (const [lx, ly, lr] of pts) pen.p(cap(lx, ly, lr, x, y - s * 0.1, ux, uy), col.lit);
}

// ---------- scene plan (placed once, read by several layers) ----------
export interface GroveScene {
  grove: Record<'L' | 'R', { mid: Species[]; far: Species[] }>;
  corner?: [Species, Species];
  wild: string[];
  ferns: number; tufts: number; flowers: number; rocks: number;
}
export interface Ctx {
  T: { layout: number[][]; slots: number[][]; scene: GroveScene; canopy: { depth: number; gapY: number }; vine: { len: number; glow: boolean } };
  rng: () => number;
  /** current layer's Graphics — the painter sets it before each layer call */
  g: Phaser.GameObjects.Graphics;
  plan?: Plan;
}
export interface Plan {
  sides: Record<'L' | 'R', Placed[]>;
  anchors: Record<'L' | 'R', Partial<Record<Species, TreeInfo>>>;
  later: (side: 'L' | 'R', info: TreeInfo) => [number, number, number, number][];
  owlBough?: number[];
  squirrelBough?: number[];
  bough?: number[];
  bat?: number[];
  web?: number[];
  stag?: { x: number; y: number; s: number; neck: number };
}

/** A tree foot must not sit under a build tile (the gallery was composed on
 *  placeholder slots; the real maps have tiles in both margin columns). Try
 *  the designed position first, then small shifts along the margin. */
function footClear(ctx: Ctx, x: number, y: number, tb: number): boolean {
  for (const [sx, sy] of ctx.T.slots) if (sx + 38 > x - tb * 1.3 && sx - 38 < x + tb * 1.3 && sy + 38 > y - tb * 2.2 && sy - 38 < y + 6) return false;
  return true;
}

export function plan(ctx: Ctx): Plan {
  if (ctx.plan) return ctx.plan;
  const TT = ctx.T, S = TT.scene, plan = { sides: {}, anchors: { L: {}, R: {} } } as Plan;
  const perch = { L: S.wild.includes('squirrel') ? 'oak' : null, R: S.wild.includes('owl') ? 'oak' : null };
  for (const side of ['L', 'R'] as const) {
    const sg = side === 'L' ? 1 : -1, out: Placed[] = [];
    const nm = S.grove[side].mid.length, step = 1 / nm;
    for (const plane of ['far', 'mid'] as const) {
      const list = S.grove[side][plane], n = list.length;
      list.forEach((sp, i) => {
        // far trees sit half a step between the mid trees → the haze plane fills the gaps
        const t = plane === 'mid' ? (i + 0.5) * step : (((i + 0.5) / n + step * 0.5) % 1);
        const y = lerp(plane === 'far' ? 215 : 235, plane === 'far' ? 1270 : 1288, t) + jit(52, 'ty', side, plane, i);
        const base = lerp(150, 300, clamp((y - 200) / 1080, 0, 1));
        const h = base * (plane === 'far' ? 0.72 : 1) * (0.88 + 0.24 * rnd('th', side, plane, i));
        const off = plane === 'far' ? 10 + 18 * rnd('tx', side, i) : 40 + 36 * rnd('tx', side, i);
        // operator 2026-12-07: "clear the trees in the middle; on the top leave
        // only the overhead branches" — each side keeps just its bottom tree
        // and the corner tree; haze trees only in the bottom band. The top is
        // the corner canopies' job. (y kept in the plan so the RNG stream and
        // the keys are unchanged.)
        if (plane === 'mid' ? i < nm - 1 : y <= 1000) return;
        out.push({ sp, x: side === 'L' ? off : 720 - off, y, h, plane, side, i, sg });
      });
    }
    if (S.corner)
      out.push({ sp: side === 'L' ? S.corner[0] : S.corner[1], x: side === 'L' ? 124 + jit(14, 'cx', side) : 720 - 124 - jit(14, 'cx', side), y: 1246, h: 198 + 34 * rnd('ch', side), plane: 'mid', side, i: 9, sg });
    out.sort((a, b) => (a.plane !== b.plane ? (a.plane === 'far' ? -1 : 1) : a.y - b.y));
    plan.sides[side] = out;
  }
  // geometry + anchors: biggest margin tree of each species per side (corner trees never host an animal)
  for (const side of ['L', 'R'] as const) for (const t of plan.sides[side]) {
    if (t.plane !== 'mid') continue;
    t.info = tree(new Pen(null), t.sp, t.x, t.y, t.h, t.sg, 'tr' + side + t.i, { dark: T.dark, lit: T.lit });
    if (t.i !== 9) {
      // nudge off real build tiles (see footClear)
      if (!footClear(ctx, t.x, t.y, t.info.tb)) {
        for (const dy of [44, -44, 88, -88, 132, -132, 176, -176]) {
          const y = t.y + dy;
          if (y < 120 || y > 1250) continue;
          const info = tree(new Pen(null), t.sp, t.x, y, t.h, t.sg, 'tr' + side + t.i, { dark: T.dark, lit: T.lit });
          if (footClear(ctx, t.x, y, info.tb)) { t.y = y; t.info = info; break; }
        }
      }
    }
    const cur = plan.anchors[side][t.sp];
    if (t.i !== 9 && (!cur || t.h > cur.h)) plan.anchors[side][t.sp] = t.info;
  }
  for (const side of ['L', 'R'] as const) plan.sides[side].sort((a, b) => (a.plane !== b.plane ? (a.plane === 'far' ? -1 : 1) : a.y - b.y));
  // boxes of the trees drawn IN FRONT of a given tree on its side — an animal must not sit under those
  plan.later = (side, info) => plan.sides[side].filter((t) => t.plane === 'mid' && t.y > info.y + 1 && t.info !== info).flatMap((t) => coverBoxes(t.info!));
  const oaks = (side: 'L' | 'R') => plan.sides[side].filter((t) => t.plane === 'mid' && t.sp === 'oak').sort((a, b) => b.y - a.y);
  type Box = [number, number, number, number];
  const clear = (side: 'L' | 'R', info: TreeInfo, box: (p: any) => Box) => {
    const later = plan.later(side, info);
    return (p: any) => !hits(ctx, ...box(p)) && !later.some((b) => boxesHit(box(p), b));
  };
  // perch branch (owl right / squirrel left): front-most oak first, end point off every path band, slot and nearer tree
  for (const side of ['L', 'R'] as const) {
    if (!perch[side]) continue;
    const s = side === 'R' ? 23 : 17;
    const box = (p: number[]): Box => (side === 'R' ? [p[0] - 17, p[1] - 2.05 * s, p[0] + 17, p[1] + 4] : [p[0] - 1.25 * s, p[1] - 1.75 * s, p[0] + 0.6 * s, p[1] + 3]);
    outer: for (const t of oaks(side)) {
      const a = t.info!, ok = clear(side, a, box);
      for (const d of [1.05, 1.3, 1.55, 1.8, 2.05]) for (const q of [a.sg, -a.sg]) {
        const p = [a.cx + q * a.cw * d, a.cy + a.cw * (0.5 + 0.3 * d)];
        if (p[1] > 1085 || p[0] < 24 || p[0] > 720 - 24 || !ok(p)) continue;
        a.stub = p; break outer;
      }
    }
  }
  // no free oak perch for the owl / squirrel → it takes an awning bough instead
  // (never dropped from its own arena): a free-spot-searched point on the
  // lower bough of its side's corner canopy
  const boughPerch = (ox: 0 | 720, s: number): number[] | undefined => {
    const box = (p: number[]): Box => [p[0] - 17, p[1] - 2.05 * s, p[0] + 17, p[1] + 4], cands: number[][] = [], { depth, gapY } = TT.canopy;
    const sg = ox ? -1 : 1;
    const q = (t: number) => [
      (1 - t) * (1 - t) * (ox - sg * 16) + 2 * (1 - t) * t * (ox + sg * 0.27 * 252) + t * t * (ox + sg * 0.6 * 252),
      (1 - t) * (1 - t) * -18 + 2 * (1 - t) * t * (gapY + 0.1 * depth) + t * t * (gapY + 0.5 * depth),
    ];
    for (const t of [0.86, 0.94, 0.78]) cands.push(q(t));
    const got = pick(ctx, cands, box);
    return hits(ctx, ...box(got)) ? undefined : got;
  };
  if (perch.R && !(plan.anchors.R.oak && plan.anchors.R.oak.stub)) plan.owlBough = boughPerch(720, 23);
  if (perch.L && !(plan.anchors.L.oak && plan.anchors.L.oak.stub)) plan.squirrelBough = boughPerch(0, 17);
  // the stag hides behind a right-side tree (oaks first, front-most first):
  // body behind the trunk, antlers in front of it
  if (S.wild.includes('stag')) {
    const s = 34;
    outer: for (const t of [...oaks('R'), ...plan.sides.R.filter((p) => p.plane === 'mid').sort((a, b) => b.y - a.y)]) {
      const a = t.info!, sx = a.x - a.tb * 0.9 - 2, box = (y: number): Box => [sx - 1.0 * s, y - 2.7 * s, sx + 1.0 * s, y + 0.25 * s], ok = clear('R', a, box);
      const forkY = a.forkY ?? a.y - a.h * 0.5; // pines/birches have no fork record
      for (const y of [...range(Math.min(1105, a.y - 30), Math.max(forkY + 40, 700), -14), ...range(1119, 1150, 14)])
        if (ok(y)) { plan.stag = { x: sx, y, s, neck: Math.min(0.9, (a.tb * 1.7) / s) }; break outer; }
    }
  }
  ctx.plan = plan;
  return plan;
}

// ---------- layers ----------
/** sky glow behind the canopy — the one radial ellipse of the variant, baked as a ring stack */
export function air(g: Phaser.GameObjects.Graphics, skyGlow: number): void {
  radialDisc(g, 360, -40, 290, 180, [[0, 0x74d8b4, skyGlow], [1, 0x74d8b4, 0]], 40);
}

export function far(ctx: Ctx): void {
  const pen = new Pen(ctx.g), p = plan(ctx);
  for (const side of ['L', 'R'] as const) for (const t of p.sides[side]) if (t.plane === 'far') tree(pen, t.sp, t.x, t.y, t.h, t.sg, 'tr' + side + t.i, { dark: T.haze, lit: null });
}
export function trees(ctx: Ctx): void {
  const pen = new Pen(ctx.g), p = plan(ctx);
  for (const side of ['L', 'R'] as const) {
    p.sides[side].forEach((t) => {
      if (t.plane !== 'mid') return;
      const a = p.anchors[side][t.sp];
      tree(pen, t.sp, t.x, t.y, t.h, t.sg, 'tr' + side + t.i, { dark: T.dark, lit: T.lit, stub: a && a.stub && a === t.info ? a.stub : null });
      // a shrub at the foot of every tree that stands above the moss bank
      if (t.y < 1160) shrub(pen, t.x + t.sg * (t.info!.cw * 0.55 + 6), t.y + 4, t.info!.cw * 0.42, t.sg, 'sh' + side + t.i, { dark: T.dark, lit: T.lit });
    });
    // two shrubs rooted on the bank itself
    for (let j = 0; j < 2; j++) {
      const x = side === 'L' ? 40 + j * 62 : 720 - 40 - j * 62;
      shrub(pen, x, BANK(x) + 6, 26 + 10 * rnd('bs', side, j), side === 'L' ? 1 : -1, 'bs' + side + j, { dark: T.dark, lit: T.lit });
    }
  }
}
export function wildBehind(ctx: Ctx): void {
  const pen = new Pen(ctx.g), p = plan(ctx);
  if (p.stag) F.stagBody(pen, p.stag.x, p.stag.y, p.stag.s, FAUNA, p.stag.neck);
}
export function wildlife(ctx: Ctx): void {
  const pen = new Pen(ctx.g), p = plan(ctx), A = p.anchors;
  for (const w of ctx.T.scene.wild) {
    if (w === 'owl' && A.R.oak?.stub) F.owl(pen, A.R.oak.stub[0], A.R.oak.stub[1] + 1, 23, FAUNA);
    else if (w === 'owl' && p.owlBough) F.owl(pen, p.owlBough[0], p.owlBough[1] + 1, 23, FAUNA);
    if (w === 'squirrel' && A.L.oak?.stub) F.squirrel(pen, A.L.oak.stub[0], A.L.oak.stub[1] + 1, 17, FAUNA);
    else if (w === 'squirrel' && p.squirrelBough) F.squirrel(pen, p.squirrelBough[0], p.squirrelBough[1] + 1, 17, FAUNA);
    if (w === 'rabbit') { const s = 22, x = pick(ctx, range(720 - 104, 400, -12), (v) => [v - 0.95 * s, BANK(v) + 12 - 2.1 * s, v + 0.95 * s, BANK(v) + 15]); F.rabbit(pen, x, BANK(x) + 12, s, FAUNA); }
    if (w === 'fox') { const s = 26, x = pick(ctx, range(112, 340, 12), (v) => [v - 2.0 * s, BANK(v) + 14 - 1.3 * s, v + 1.8 * s, BANK(v) + 17]); F.fox(pen, x, BANK(x) + 14, s, FAUNA); }
    if (w === 'snail') { const s = 9, x = pick(ctx, range(720 - 150, 380, -14), (v) => [v - 0.8 * s, BANK(v) + 4 - 1.25 * s, v + 1.05 * s, BANK(v) + 6]); F.snail(pen, x, BANK(x) + 4, s, FAUNA); }
    if (w === 'bat' && p.bat) F.bat(pen, p.bat[0], p.bat[1], 14, FAUNA);
    if (w === 'birds' && p.bough) { F.bird(pen, p.bough[0], p.bough[1], 12, FAUNA, FAUNA.bird1, 1); F.bird(pen, p.bough[0] + 32, p.bough[1] + 3, 11, FAUNA, FAUNA.bird2, -1); }
    if (w === 'web' && p.web) F.web(pen, p.web[0], p.web[1], 76, FAUNA, p.web[2], 1);
    if (w === 'stag' && p.stag) F.stagAntlers(pen, p.stag.x, p.stag.y, p.stag.s, FAUNA);
  }
}

// ---------- corner-canopy awnings: boughs + three-tone leaf clusters + lit leaf fringe ----------
function awningSide(pen: Pen, xa: number, xb: number, gapY: number, depth: number, dir: number, ctx: Ctx): void {
  const span = xb - xa, ox = dir > 0 ? xa : xb, s = dir;
  const yAt = (x: number) => gapY + depth * Math.pow(Math.max(0, 1 - Math.abs(x - ox) / span), 3) + Math.sin(x * 0.085 + 1.3) * 3;
  const P0 = [ox - s * 16, -18];
  const B = [
    [[span * 0.99, gapY + 6], [span * 0.5, -16]],
    [[span * 0.60, gapY + depth * 0.50], [span * 0.27, gapY + depth * 0.10]],
    [[span * 0.29, gapY + depth * 0.95], [span * 0.12, gapY + depth * 0.36]],
  ].map(([e, c]) => [P0, [ox + s * c[0], c[1]], [ox + s * e[0], e[1]]]);
  for (const [p0, c, p1] of B) pen.raw(stroke(`M${P(...p0 as [number, number])} Q${P(...c as [number, number])} ${P(...p1 as [number, number])}`, T.awnFront, 10));
  B.slice(1).forEach(([, , p1]) => { // leaf tufts at the two lower bough tips
    for (let i = 0; i < 3; i++) pen.e(p1[0] + s * (i * 9 - 6), p1[1] + 3 - (i % 2) * 5, 9, 5, i === 1 ? T.awnLit : T.awnMass, s * (20 - i * 18));
  });
  const q = B[1], qp = (t: number) => [(1 - t) * (1 - t) * q[0][0] + 2 * (1 - t) * t * q[1][0] + t * t * q[2][0], (1 - t) * (1 - t) * q[0][1] + 2 * (1 - t) * t * q[1][1] + t * t * q[2][1]];
  if (dir > 0) { // left awning hosts the birds (on the bough) and the bat (on the fringe)
    const b = pick(ctx, [0.82, 0.72, 0.9, 0.64].map(qp), (p) => [p[0] - 12, p[1] - 18, p[0] + 46, p[1] + 6]);
    ctx.plan!.bough = b;
    const xs = range(58, 214, 12);
    ctx.plan!.bat = pick(ctx, xs.map((x) => [x, yAt(x) - 3]), (p) => [p[0] - 17, p[1], p[0] + 17, p[1] + 33]);
  } else {
    const ys = range(190, 1010, 14);
    ctx.plan!.web = pick(ctx, ys.map((y) => [6, y, 1]), (p) => [p[0], p[1], p[0] + 84, p[1] + 88]);
  }
  const cell = 19, mass: number[][] = [], front: number[][] = [], lit: number[][] = [];
  for (let g = -8; g <= span + 6; g += cell) {
    const x = ox + s * g, ye = yAt(x);
    for (let gy = -8; gy < ye + 5; gy += cell * 0.84) {
      const jx = g + jit(cell * 0.5, 'ajx', dir, g, gy), jy = gy + jit(cell * 0.42, 'ajy', dir, g, gy);
      if (jy > yAt(ox + s * jx) + 4) continue;
      const thin = clamp((jx - span * 0.5) / (span * 0.5), 0, 1);
      if (rnd('ak', dir, g, gy) < thin * 0.82) continue;
      const r = lerp(18, 24, 1 - clamp(jx / span, 0, 1)) * (0.78 + 0.5 * rnd('ar', dir, g, gy));
      (jx < span * 0.4 && rnd('aq', dir, g, gy) < 0.34 ? front : mass).push([ox + s * jx, jy, r]);
    }
  }
  for (let g = 8; g < span * 0.97; g += 16 + 16 * rnd('al', dir, g)) {
    if (rnd('as', dir, g) < 0.22) continue;
    const x = ox + s * g, slope = (Math.atan2(yAt(x + s * 6) - yAt(x - s * 6), 12 * s) * 180) / Math.PI;
    lit.push([x + jit(5, 'alx', dir, g), yAt(x) + 2 - 9 * rnd('aly', dir, g), 5 + 5 * rnd('alr', dir, g), slope]);
  }
  for (const [x, y, r] of mass) pen.c(x, y, r, T.awnMass);
  for (const [x, y, r] of front) pen.c(x, y, r * 0.92, T.awnFront);
  for (const [x, y, r, a] of lit) pen.e(x, y, r * 1.5, r * 0.8, T.awnLit, a);
}
export function canopy(ctx: Ctx): void {
  const pen = new Pen(ctx.g), { depth, gapY } = ctx.T.canopy, x1 = Math.round(720 * 0.35);
  plan(ctx);
  awningSide(pen, 0, x1, gapY, depth, 1, ctx);
  awningSide(pen, 720 - x1, 720, gapY, depth, -1, ctx);
}

// ---------- hanging vines: sinuous stem, alternating leaf pairs, optional firefly tip ----------
export function leafPath(x: number, y: number, ang: number, L: number, Wd: number): string {
  const c = Math.cos(ang), s = Math.sin(ang);
  const R = (dx: number, dy: number) => P(x + dx * c + dy * s, y - dx * s + dy * c);
  return `M${P(x, y)} C${R(Wd, L * 0.2)} ${R(Wd, L * 0.72)} ${R(0, L)} C${R(-Wd, L * 0.72)} ${R(-Wd, L * 0.2)} ${P(x, y)} Z`;
}
export function vine(pen: Pen, x: number, y: number, len: number, k: string, glow: boolean): void {
  const n = 6, sway = jit(16, k, 1), ph = rnd(k, 2) * 6.28, pts: number[][] = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x + Math.sin(t * 2.6 + ph) * 6 + sway * t * t, y + len * t]); }
  let d = `M${P(pts[0][0], pts[0][1])}`;
  for (let i = 1; i <= n; i++) d += ` L${P(pts[i][0], pts[i][1])}`;
  pen.raw(stroke(d, T.stem, 2.7));
  const nl = Math.max(2, Math.floor(len / 18));
  for (let i = 0; i < nl; i++) {
    const t = (i + 0.6) / (nl + 0.2), fi = t * n, i0 = Math.min(n - 1, Math.floor(fi)), fr = fi - i0;
    const px = lerp(pts[i0][0], pts[i0 + 1][0], fr), py = lerp(pts[i0][1], pts[i0 + 1][1], fr);
    const side = i % 2 ? 1 : -1, ang = side * (0.9 + 0.38 * rnd(k, 5, i)) + sway * 0.01;
    const L = 12 + 6 * rnd(k, 6, i);
    pen.p(leafPath(px, py, ang, L, L * 0.42), rnd(k, 7, i) < 0.3 ? T.leafLit : T.leaf);
  }
  if (glow) { const e = pts[n]; pen.c(e[0], e[1], 5, 'rgba(255,217,138,0.14)'); pen.c(e[0], e[1], 1.6, T.gold); }
}
export function vines(ctx: Ctx): void {
  const pen = new Pen(ctx.g), { rng } = ctx, { depth, gapY } = ctx.T.canopy, len = ctx.T.vine.len;
  const x1 = Math.round(720 * 0.35), xs: number[] = [];
  for (let x = 36; x < x1 - 14; x += 62 + rng() * 48) xs.push(x);
  for (let x = x1 + 22; x < 720 - 30; x += 62 + rng() * 48) xs.push(x);
  xs.forEach((vx, i) => {
    const left = vx < 360, f = left ? Math.pow(1 - vx / x1, 3) : Math.pow((vx - x1) / (720 - x1), 3);
    const vlen = len * (0.75 + rng() * 0.5), glow = ctx.T.vine.glow && rng() < 0.4; // RNG consumed even when skipped (stream stays identical)
    // operator 2026-12-07: no vines in the sky gap between the two canopies —
    // past ~72 % of a canopy's span the leaf mass thins out and a vine there
    // reads as hanging from nothing. Only root vines under the dense canopy.
    const reach = left ? x1 * 0.72 : 720 - x1 * 0.72;
    if (left ? vx > reach : vx < reach) return;
    vine(pen, vx, gapY + depth * f + 2, vlen, 'v' + i, glow);
  });
}

// ---------- moss ground bank ----------
export const BANK = (x: number) => 1166 + Math.sin(x * 0.013 + 1.2) * 7 + Math.sin(x * 0.031 + 4) * 4;
export function ground(ctx: Ctx): void {
  const pen = new Pen(ctx.g);
  let d = `M0,1280 L0,${r1(BANK(0))}`;
  for (let x = 0; x <= 720; x += 12) d += ` L${x},${r1(BANK(x))}`;
  pen.p(d + ` L720,1280 Z`, T.ground);
  let d2 = '';
  for (let x = 0; x <= 720; x += 12) d2 += (x ? ' L' : 'M') + `${x},${r1(BANK(x))}`;
  for (let x = 720; x >= 0; x -= 12) d2 += ` L${x},${r1(BANK(x) + 5.5)}`;
  pen.p(d2 + ' Z', T.bankLit);
  for (let x = 16; x < 720; x += 30 + 24 * rnd('gc', x)) {
    const y = BANK(x), rx = 14 + 14 * rnd('gr', x), ry = 5.5 + 3.5 * rnd('gr2', x);
    pen.e(x, y + 5, rx, ry, T.ground);
    pen.e(x, y + 2.6, rx * 0.78, ry * 0.52, T.cushLit);
  }
  for (let i = 0; i < 34; i++)
    pen.e(12 + (720 - 24) * rnd('gs', i), 1188 + 80 * rnd('gs2', i), 1.4 + 2 * rnd('gs3', i), 0.9 + 1.1 * rnd('gs4', i), i % 2 ? '#122d1f' : '#1e4331');
  for (let i = 0; i < 7; i++)
    pen.p(leafPath(30 + (720 - 60) * rnd('gl', i), 1178 + 44 * rnd('gl2', i), (rnd('gl3', i) - 0.5) * 3.1, 7 + 3 * rnd('gl4', i), 3.2), T.leaf);
}

// ---------- undergrowth: line-art ferns, grass, rocks, flowers, clover ----------
export function fern(pen: Pen, x: number, y: number, s: number, dir: number, k: string, tone: string = T.fern): void {
  const n = 6 + Math.floor(rnd(k, 1) * 3);
  let stems = '', leaflets = '';
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const a = (lerp(-78, 78, t) + dir * 12) * Math.PI / 180, L = s * (0.66 + 0.34 * Math.sin(Math.PI * (0.15 + 0.7 * t)));
    const c = [x + Math.sin(a) * L * 0.26, y - Math.cos(a) * L * 0.92], e = [x + Math.sin(a) * L * 1.04, y - Math.cos(a) * L * 0.70];
    stems += `M${P(x, y)} Q${P(c[0], c[1])} ${P(e[0], e[1])} `;
    const Q = (u: number) => [(1 - u) * (1 - u) * x + 2 * (1 - u) * u * c[0] + u * u * e[0], (1 - u) * (1 - u) * y + 2 * (1 - u) * u * c[1] + u * u * e[1]];
    const m = 9;
    for (let j = 0; j < m; j++) {
      const u = 0.14 + (0.86 * j) / (m - 1), p = Q(u), q2 = Q(Math.min(1, u + 0.08));
      const tx = q2[0] - p[0], ty = q2[1] - p[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
      const ll = L * 0.26 * Math.pow(1 - u, 0.7) + 1.3, fx = tx / tl * ll * 0.7, fy = ty / tl * ll * 0.7;
      leaflets += `M${P(p[0] + nx * ll, p[1] + ny * ll)} L${P(p[0] + fx, p[1] + fy)} L${P(p[0] - nx * ll, p[1] - ny * ll)} `;
    }
  }
  pen.raw(stroke(stems, tone, 1.4));
  pen.raw(stroke(leaflets, tone, 1.2));
}
export function grass(pen: Pen, x: number, y: number, s: number, k: string, c1: string = T.grass1, c2: string = T.grass2): void {
  let d1 = '', d2 = '';
  const n = 6 + Math.floor(rnd(k, 1) * 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, a = (t - 0.5) * 2.2 + jit(0.2, k, 2, i), L = s * (0.55 + 0.45 * Math.sin(Math.PI * t));
    const bx = x + (t - 0.5) * s * 0.5, e = [bx + Math.sin(a) * L, y - Math.cos(a) * L];
    const s1 = `M${P(bx, y)} Q${P(bx + Math.sin(a) * L * 0.25, y - L * 0.6)} ${P(e[0], e[1])} `;
    if (i % 2) d1 += s1; else d2 += s1;
  }
  pen.raw(stroke(d2, c2, 2.1));
  pen.raw(stroke(d1, c1, 2.1));
}
export function rock(pen: Pen, x: number, y: number, s: number, k: string, base: string = T.rock, lit: string = T.rockLit): void {
  const pts: number[][] = [];
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + i * Math.PI / 6, r = s * (0.7 + 0.3 * rnd(k, i));
    pts.push([x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * (i === 0 || i === 6 ? 0 : 0.85)]);
  }
  pen.p('M' + pts.map((p) => P(p[0], p[1])).join(' L') + ` L${P(x + s * 0.9, y)} Z`, base);
  const top = pts.slice(1, 6).map(([px, py]) => [lerp(px, x, 0.3), lerp(py, y, 0.3) - s * 0.06]);
  pen.p('M' + top.map((p) => P(p[0], p[1])).join(' L') + ` L${P(lerp(pts[6][0], x, 0.3), pts[6][1] - s * 0.02)} L${P(lerp(pts[0][0], x, 0.3), pts[0][1] - s * 0.02)} Z`, lit);
}
export function flower(pen: Pen, x: number, y: number, s: number, k: string): void {
  const tx = x + jit(4, k, 2), ty = y - s;
  pen.raw(stroke(`M${P(x, y)} Q${P(x + jit(3, k, 1), y - s * 0.5)} ${P(tx, ty)}`, T.stem, 1.2));
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + rnd(k, 3); pen.c(tx + Math.cos(a) * 2.6, ty + Math.sin(a) * 2.6, 2.1, T.flower); }
  pen.c(tx, ty, 1.5, T.gold);
}
export function clover(pen: Pen, x: number, y: number, s: number, _k: string): void {
  for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; pen.c(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.55, T.leafLit); }
  pen.c(x, y, s * 0.3, T.ground);
}
export function growth(ctx: Ctx): void {
  const pen = new Pen(ctx.g), S = ctx.T.scene;
  const spots = [[24, 3, 1], [720 - 24, 3, -1], [86, 8, 1], [720 - 86, 8, -1], [180, 12, 1], [720 - 180, 12, -1]];
  for (let i = 0; i < S.ferns; i++) { const [x, dy, dir] = spots[i % spots.length]; const k = 'fn' + i; fern(pen, x + jit(10, k, 1), BANK(x) + dy, 32 + 16 * rnd(k, 3), dir, k); }
  for (let i = 0; i < S.tufts; i++) grass(pen, 18 + (720 - 36) * rnd('gtx', i), BANK(0) + 8 + 26 * rnd('gty', i), 16 + 16 * rnd('gts', i), 'g' + i);
  for (let i = 0; i < S.rocks; i++) rock(pen, 60 + (720 - 120) * rnd('rkx', i), BANK(0) + 24 + 20 * rnd('rky', i), 10 + 8 * rnd('rks', i), 'r' + i);
  for (let i = 0; i < S.flowers; i++) flower(pen, 30 + (720 - 60) * rnd('flx', i), BANK(0) + 14 + 26 * rnd('fly', i), 13 + 7 * rnd('fls', i), 'f' + i);
  for (let i = 0; i < 3; i++) clover(pen, 40 + (720 - 80) * rnd('clx', i), BANK(0) + 24 + 26 * rnd('cly', i), 5 + 2 * rnd('cls', i), 'c' + i);
}
