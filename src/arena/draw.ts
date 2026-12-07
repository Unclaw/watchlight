// Arena drawing core — the Phaser Graphics twin of hollow2/core.mjs's Pen.
// The grove/fauna generators still speak the reviewed source's vocabulary
// (fill-collected circles / ellipses / SVG path strings / round strokes),
// and this module is the only place that turns it into Graphics commands,
// so the port stays line-comparable with hollow2/grove.mjs + fauna.mjs.
// Everything drawn through Pen is plain Graphics → safe for the opaque
// background bake (see GameScene.bakeStatics).
import Phaser from 'phaser';

export type Pt = { x: number; y: number };
type Key = string | number;

// ---------- deterministic RNG (hollow2/core.mjs, same semantics) ----------
export function mulberry32(a: number): () => number {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** stateless jitter: rnd(seed, ...keys) → [0,1). Non-numeric keys hash as 0
 *  (same as the source's `n | 0`) — kept so the result matches the gallery. */
export function hash(...ns: Key[]): number {
  let h = 0x9e3779b9 ^ ns.length;
  for (const n of ns) {
    const v = typeof n === 'number' ? n : Number(n) || 0;
    h = Math.imul(h ^ (v | 0), 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  }
  return h >>> 0;
}
export const rnd = (...k: Key[]) => hash(...k) / 4294967296;
export const jit = (a: number, ...k: Key[]) => (rnd(...k) * 2 - 1) * a;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- colours ----------
export interface Col { c: number; a: number }
const colCache = new Map<string, Col>();
/** '#rrggbb' | '#rgb' | 'rgba(r,g,b,a)' | 'rgb(r,g,b)' → number + alpha. */
export function col(spec: string): Col {
  const hit = colCache.get(spec);
  if (hit) return hit;
  let out: Col;
  if (spec[0] === '#') {
    const h = spec.slice(1);
    out = h.length === 3
      ? { c: parseInt(h[0] + h[0] + h[1] + h[1] + h[2] + h[2], 16), a: 1 }
      : { c: parseInt(h, 16), a: 1 };
  } else {
    const m = /rgba?\(([^)]+)\)/.exec(spec);
    const p = m ? m[1].split(',').map((s) => parseFloat(s)) : [255, 0, 255, 1];
    out = { c: Phaser.Display.Color.GetColor(p[0], p[1], p[2]), a: p.length > 3 ? p[3] : 1 };
  }
  colCache.set(spec, out);
  return out;
}
export function hexNum(spec: string): number { return col(spec).c; }
export function mixHex(a: string, b: string, t: number): number {
  const ca = col(a).c, cb = col(b).c;
  const ch = (sh: number) => Math.round(((ca >> sh) & 0xff) + (((cb >> sh) & 0xff) - ((ca >> sh) & 0xff)) * t);
  return Phaser.Display.Color.GetColor(ch(16), ch(8), ch(0));
}

// ---------- SVG path flattening (M L H V Q C A Z — absolute, as emitted by the generators) ----------
const Q_STEPS = 12, C_STEPS = 16;
export function flattenPath(d: string): Pt[][] {
  const toks = d.match(/[MLHVCQAZmlhvcqaz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const out: Pt[][] = [];
  // holder dodges TS's assignment-narrowing of `cur` to `null`/`never`
  const st: { cur: Pt[] | null } = { cur: null };
  const cur = () => st.cur;
  let x = 0, y = 0, sx = 0, sy = 0;
  let i = 0;
  const num = () => parseFloat(toks[i++]);
  const finish = () => { if (st.cur && st.cur.length > 2) out.push(st.cur); st.cur = null; };
  const start = (px: number, py: number) => { finish(); st.cur = [{ x: px, y: py }]; x = sx = px; y = sy = py; };
  while (i < toks.length) {
    const cmd = toks[i++];
    switch (cmd) {
      case 'M': case 'm': { if (st.cur && st.cur.length === 1) st.cur = null; const px = num(), py = num(); if (cmd === 'm') start(x + px, y + py); else start(px, py); break; }
      case 'L': case 'l': { let px = num(), py = num(); if (cmd === 'l') { px += x; py += y; } x = px; y = py; cur()!.push({ x, y }); break; }
      case 'H': case 'h': { let px = num(); if (cmd === 'h') px += x; x = px; cur()!.push({ x, y }); break; }
      case 'V': case 'v': { let py = num(); if (cmd === 'v') py += y; y = py; cur()!.push({ x, y }); break; }
      case 'Q': case 'q': {
        let cx = num(), cy = num(), px = num(), py = num();
        if (cmd === 'q') { cx += x; cy += y; px += x; py += y; }
        for (let k = 1; k <= Q_STEPS; k++) {
          const t = k / Q_STEPS, u = 1 - t;
          cur()!.push({ x: u * u * x + 2 * u * t * cx + t * t * px, y: u * u * y + 2 * u * t * cy + t * t * py });
        }
        x = px; y = py; break;
      }
      case 'C': case 'c': {
        let c1x = num(), c1y = num(), c2x = num(), c2y = num(), px = num(), py = num();
        if (cmd === 'c') { c1x += x; c1y += y; c2x += x; c2y += y; px += x; py += y; }
        for (let k = 1; k <= C_STEPS; k++) {
          const t = k / C_STEPS, u = 1 - t;
          cur()!.push({
            x: u * u * u * x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * px,
            y: u * u * u * y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * py,
          });
        }
        x = px; y = py; break;
      }
      case 'A': case 'a': {
        const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
        let px = num(), py = num();
        if (cmd === 'a') { px += x; py += y; }
        const pts = arcPoints(x, y, rx, ry, rot, large !== 0, sweep !== 0, px, py);
        for (const p of pts) cur()!.push(p);
        x = px; y = py; break;
      }
      case 'Z': case 'z': { finish(); if (out.length) { x = sx; y = sy; } break; }
      default: break;
    }
  }
  finish();
  return out;
}

/** SVG elliptical arc → polyline (endpoint parameterisation → centre). */
export function arcPoints(x0: number, y0: number, rx: number, ry: number, phiDeg: number, large: boolean, sweep: boolean, x1: number, y1: number): Pt[] {
  const phi = (phiDeg * Math.PI) / 180;
  const cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x0 - x1) / 2, dy = (y0 - y1) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  let num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = num <= 0 || den === 0 ? 0 : (large === sweep ? -1 : 1) * Math.sqrt(num / den);
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x0 + x1) / 2, cy = sin * cxp + cos * cyp + (y0 + y1) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.acos(clamp((ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1), -1, 1));
    return ux * vy - uy * vx < 0 ? -a : a;
  };
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dt > 0) dt -= Math.PI * 2;
  else if (sweep && dt < 0) dt += Math.PI * 2;
  const n = Math.max(4, Math.ceil((Math.abs(dt) / (Math.PI * 2)) * 72));
  const pts: Pt[] = [];
  for (let k = 1; k <= n; k++) {
    const t = t1 + (dt * k) / n;
    const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
    pts.push({ x: cos * ex - sin * ey + cx, y: sin * ex + cos * ey + cy });
  }
  return pts;
}

// ---------- strokes (round caps + joins, optional opacity / dash) ----------
export interface StrokeOpts { opacity?: number; dash?: [number, number] }
export class Stroke {
  constructor(public d: string, public color: string, public w: number, public extra: StrokeOpts = {}) {}
  draw(g: Phaser.GameObjects.Graphics | null): void {
    if (!g) return; // dry pen: geometry probe only
    const { c, a } = col(this.color);
    g.lineStyle(this.w, c, a * (this.extra.opacity ?? 1));
    g.beginPath();
    for (const sub of flattenPath(this.d)) {
      const [on, off] = this.extra.dash ?? [0, 0];
      if (!on) {
        g.moveTo(sub[0].x, sub[0].y);
        for (let i = 1; i < sub.length; i++) g.lineTo(sub[i].x, sub[i].y);
        continue;
      }
      // dash: walk the polyline, drawing `on` runs every `on+off`
      let drawing = true, remain = on;
      let px = sub[0].x, py = sub[0].y;
      g.moveTo(px, py);
      for (let i = 1; i < sub.length; i++) {
        const tx = sub[i].x, ty = sub[i].y;
        let seg = Math.hypot(tx - px, ty - py);
        while (seg > 0) {
          const step = Math.min(remain, seg);
          const f = step / seg;
          const nx = px + (tx - px) * f, ny = py + (ty - py) * f;
          if (drawing) g.lineTo(nx, ny);
          seg -= step; px = nx; py = ny; remain -= step;
          if (remain <= 1e-6) {
            drawing = !drawing;
            remain = drawing ? on : off;
            if (drawing) g.moveTo(px, py); // a new 'on' run starts here
          }
        }
      }
    }
    g.strokePath();
  }
}
export const stroke = (d: string, color: string, w: number, extra: StrokeOpts = {}) => new Stroke(d, color, w, extra);

// ---------- the pen ----------
export class Pen {
  /** `null` graphics = DRY pen: the generators can be run for their
   *  geometry return values (tree anchors, cover boxes) without drawing. */
  constructor(private g: Phaser.GameObjects.Graphics | null) {}
  set(_fill: string): void { /* fill grouping is an SVG nicety — no-op on Graphics */ }
  flush(): void {}
  c(cx: number, cy: number, r: number, fill: string): void {
    if (!this.g) return;
    const { c, a } = col(fill);
    this.g.fillStyle(c, a);
    this.g.fillCircle(cx, cy, r);
  }
  e(cx: number, cy: number, rx: number, ry: number, fill: string, rot?: number): void {
    if (!this.g) return;
    const { c, a } = col(fill);
    this.g.fillStyle(c, a);
    if (!rot) { this.g.fillEllipse(cx, cy, rx * 2, ry * 2); return; }
    const t = (rot * Math.PI) / 180, cs = Math.cos(t), sn = Math.sin(t), n = 28;
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2, ex = rx * Math.cos(ang), ey = ry * Math.sin(ang);
      pts.push({ x: cx + ex * cs - ey * sn, y: cy + ex * sn + ey * cs });
    }
    this.g.fillPoints(pts, true, true);
  }
  p(d: string, fill: string): void {
    if (!this.g) return;
    const { c, a } = col(fill);
    this.g.fillStyle(c, a);
    for (const sub of flattenPath(d)) this.g.fillPoints(sub, true, true);
  }
  r(x: number, y: number, w: number, h: number, fill: string): void {
    if (!this.g) return;
    const { c, a } = col(fill);
    this.g.fillStyle(c, a);
    this.g.fillRect(x, y, w, h);
  }
  raw(s: Stroke): void { s.draw(this.g); }
}

// ---------- geometry helpers (hollow2/core.mjs) ----------
/** half-disc facing direction u (geometric two-tone split). */
export function semi(cx: number, cy: number, r: number, ux: number, uy: number): string {
  const L0 = Math.hypot(ux, uy) || 1; ux /= L0; uy /= L0;
  const nx = -uy, ny = ux;
  const f = (v: number) => String(Math.round(v * 10) / 10);
  return `M${f(cx + r * nx)},${f(cy + r * ny)} A${f(r)} ${f(r)} 0 0 0 ${f(cx - r * nx)},${f(cy - r * ny)} Z`;
}
/** disc of circle (cx,cy,r) on the +u side of the line through Q with normal u → one clean chord across a cloud. */
export function cap(cx: number, cy: number, r: number, qx: number, qy: number, ux: number, uy: number): string {
  const L0 = Math.hypot(ux, uy) || 1; ux /= L0; uy /= L0;
  const f = (v: number) => String(Math.round(v * 10) / 10);
  const dist = (cx - qx) * ux + (cy - qy) * uy;
  if (dist >= r) return '';
  if (dist <= -r) return `M${f(cx - r)},${f(cy)} a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)},0 a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)},0 Z`;
  const hl = Math.sqrt(r * r - dist * dist);
  const mx = cx - dist * ux, my = cy - dist * uy;
  return `M${f(mx - uy * hl)},${f(my + ux * hl)} A${f(r)} ${f(r)} 0 0 0 ${f(mx + uy * hl)},${f(my - ux * hl)} Z`;
}

/** crescent = moon disc minus the offset shadow disc, as ONE closed path (outer arc on the moon's rim, inner arc on the shadow's rim). */
export function crescentPath(cx: number, cy: number, r: number, x2: number, y2: number, r2: number): string {
  const f = (v: number) => String(Math.round(v * 10) / 10);
  const dx = x2 - cx, dy = y2 - cy, d = Math.hypot(dx, dy) || 1;
  const a = (r * r - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a));
  const ux = dx / d, uy = dy / d, nx = -uy, ny = ux;
  const mx = cx + ux * a, my = cy + uy * a;
  const p1 = [mx + nx * h, my + ny * h], p2 = [mx - nx * h, my - ny * h];
  const TAU = Math.PI * 2, norm = (v: number) => ((v % TAU) + TAU) % TAU;
  const arcThrough = (ccx: number, ccy: number, rad: number, from: number[], to: number[], qx: number, qy: number) => {
    const t0 = Math.atan2(from[1] - ccy, from[0] - ccx), t1 = Math.atan2(to[1] - ccy, to[0] - ccx), tq = Math.atan2(qy - ccy, qx - ccx);
    const cw = norm(tq - t0) <= norm(t1 - t0);
    const span = cw ? norm(t1 - t0) : TAU - norm(t1 - t0);
    return `A${f(rad)} ${f(rad)} 0 ${span > Math.PI ? 1 : 0} ${cw ? 1 : 0} ${f(to[0])},${f(to[1])}`;
  };
  return `M${f(p1[0])},${f(p1[1])} ${arcThrough(cx, cy, r, p1, p2, cx - ux * r, cy - uy * r)} ${arcThrough(x2, y2, r2, p2, p1, x2 - ux * r2, y2 - uy * r2)} Z`;
}

export function chevrons(pts: number[][]): { x: number; y: number; ang: number }[] {
  const out: { x: number; y: number; ang: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    let d = 70;
    while (d < len - 50) {
      out.push({ x: x0 + ux * d, y: y0 + uy * d, ang: (Math.atan2(uy, ux) * 180) / Math.PI });
      d += 120;
    }
  }
  return out;
}

export function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
export const SLOT = 64;
export function inPlayCorridor(x: number, y: number, pad: number, layout: number[][], slots: number[][]): boolean {
  for (let i = 0; i < layout.length - 1; i++)
    if (distSeg(x, y, layout[i][0], layout[i][1], layout[i + 1][0], layout[i + 1][1]) < pad) return true;
  for (const [sx, sy] of slots) {
    if (Math.abs(x - sx) < SLOT / 2 + pad && Math.abs(y - sy) < SLOT / 2 + pad) return true;
  }
  return false;
}

// ---------- free-spot search (shared): never let a path band or build slot sit on top of an animal ----------
export interface HitCtx { T: { layout: number[][]; slots: number[][] } }
export function hits(ctx: HitCtx, x0: number, y0: number, x1: number, y1: number, hw = 34): boolean {
  const L = ctx.T.layout;
  for (let i = 0; i < L.length - 1; i++) {
    const [ax, ay] = L[i], [bx, by] = L[i + 1], len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.ceil(len / 10));
    for (let k = 0; k <= n; k++) {
      const t = k / n, px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
      if (px > x0 - hw && px < x1 + hw && py > y0 - hw && py < y1 + hw) return true;
    }
  }
  for (const [sx, sy] of ctx.T.slots) if (sx + 38 > x0 && sx - 38 < x1 && sy + 38 > y0 && sy - 38 < y1) return true;
  return false;
}
export function pick<T>(ctx: HitCtx, cands: T[], box: (p: T) => [number, number, number, number], reject?: (p: T) => boolean): T {
  for (const p of cands) {
    const [x0, y0, x1, y1] = box(p);
    if (x0 < 3 || y0 < 3 || x1 > 720 - 3 || y1 > 1280 - 3 || hits(ctx, x0, y0, x1, y1) || (reject && reject(p))) continue;
    return p;
  }
  return cands[0];
}
export const range = (a: number, b: number, st = 1): number[] => {
  const o: number[] = [], d = Math.sign(b - a) * Math.abs(st) || 1;
  for (let v = a; d > 0 ? v <= b : v >= b; v += d) o.push(v);
  return o.length ? o : [a];
};
export interface TreeInfo { cx: number; cy: number; cw: number; x: number; y: number; tb: number; sp?: string; stub: number[] | null; h: number; sg: number; forkY?: number }
/** rough cover boxes of a placed grove tree (crown + trunk). */
export function coverBoxes(info: TreeInfo): [number, number, number, number][] {
  const { cx, cy, cw, x, y, tb } = info;
  return [
    [Math.min(x, cx) - 1.2 * cw, cy - 1.25 * cw, Math.max(x, cx) + 1.2 * cw, cy + (info.sp === 'willow' ? 1.9 : 0.95) * cw],
    [x - 2.4 * tb, cy, x + 2.4 * tb, y],
  ];
}
export const boxesHit = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

// ---------- radial gradients as ring stacks ----------
/** piecewise-linear alpha profile through sorted stops [t, alpha]. */
export type Stops = [number, number][];
export function profileAt(stops: Stops, t: number): number {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, a0] = stops[i - 1], [t1, a1] = stops[i];
      return lerp(a0, a1, (t - t0) / (t1 - t0 || 1));
    }
  }
  return stops[stops.length - 1][1];
}

/** gradient stop: [t, colour, alpha] — colour and alpha both piecewise-linear */
export type RStop = [number, number, number];
export function rgbLerp(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 0xff) + (((b >> sh) & 0xff) - ((a >> sh) & 0xff)) * t);
  return Phaser.Display.Color.GetColor(ch(16), ch(8), ch(0));
}
function stopAt(stops: RStop[], t: number): { c: number; a: number } {
  if (t <= stops[0][0]) return { c: stops[0][1], a: stops[0][2] };
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const f = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0] || 1);
      return { c: rgbLerp(stops[i - 1][1], stops[i][1], f), a: lerp(stops[i - 1][2], stops[i][2], f) };
    }
  }
  const l = stops[stops.length - 1];
  return { c: l[1], a: l[2] };
}

/** Solve per-ring alphas so the CUMULATIVE sequential blend equals the
 *  target at every band boundary (same recurrence as glowRingRecipe). */
function solveStack(s: number[]): number[] {
  const N = s.length - 1; // s[N+1] === 0 sentinel
  const c: number[] = [];
  for (let k = N; k >= 1; k--) c[k] = clamp(1 - (1 - s[k]) / (1 - s[k + 1]), 0, 1);
  return c;
}

/** Soft radial DISC (light pool / halo / fog): stacked discs, alpha
 *  decreasing outward (colour may drift along the profile). Ring count is
 *  high because this bakes once — no per-frame cost. */
export function radialDisc(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, stops: RStop[], rings = 36): void {
  const s: number[] = [];
  s[rings + 1] = 0;
  for (let k = rings; k >= 1; k--) s[k] = stopAt(stops, (k - 0.5) / rings).a;
  const c = solveStack(s);
  for (let k = 1; k <= rings; k++) {
    if (c[k] < 0.0015) continue;
    const { c: color } = stopAt(stops, (k - 0.5) / rings);
    g.fillStyle(color, c[k]);
    g.fillEllipse(cx, cy, (2 * rx * k) / rings, (2 * ry * k) / rings);
  }
}

/** Soft radial RING (vignette: transparent centre, dark rim): stacked
 *  keyhole annuli — Graphics has no holes, so each annulus is one polygon
 *  that walks the outer rim, bridges to the inner rim and walks it back.
 *  Profile must be non-decreasing outward. */
export function radialRing(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, color: number, stops: Stops, rings = 28): void {
  const s: number[] = [];
  s[rings + 1] = 0;
  for (let k = rings; k >= 1; k--) s[k] = profileAt(stops, k / rings);
  const c = solveStack(s);
  const N = 72, EPS = 0.03;
  const at = (t: number, i: number): Pt => {
    const a = (i / N) * Math.PI * 2;
    return { x: cx + rx * t * Math.cos(a), y: cy + ry * t * Math.sin(a) };
  };
  for (let k = 1; k <= rings; k++) {
    if (c[k] < 0.0015) continue;
    const tOut = k / rings, tIn = (k - 1) / rings;
    const pts: Pt[] = [];
    for (let i = 0; i <= N; i++) pts.push(at(tOut, i));
    // bridge: from the outer rim at angle 0 to the inner rim slightly past 2π
    pts.push({ x: cx + rx * tIn * Math.cos(-EPS), y: cy + ry * tIn * Math.sin(-EPS) });
    for (let i = N; i >= 0; i--) pts.push(at(tIn, i));
    g.fillStyle(color, c[k]);
    g.fillPoints(pts, true, true);
  }
}

/** Vertical linear gradient over a rect as thin strips (renderer-agnostic,
 *  bakes exactly like any other Graphics fill). */
export function linearRectY(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, stops: [number, string][], strip = 2): void {
  const cols = stops.map(([, s]) => col(s).c);
  const ch = (sh: number) => (c: number) => (c >> sh) & 0xff;
  for (let yy = y; yy < y + h; yy += strip) {
    const t = (yy + strip / 2 - y) / h;
    const rgb = [16, 8, 0].map((sh) => {
      if (t <= stops[0][0]) return ch(sh)(cols[0]);
      for (let i = 1; i < stops.length; i++) {
        if (t <= stops[i][0]) {
          const f = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0] || 1);
          return Math.round(lerp(ch(sh)(cols[i - 1]), ch(sh)(cols[i]), f));
        }
      }
      return ch(sh)(cols[cols.length - 1]);
    });
    g.fillStyle(Phaser.Display.Color.GetColor(rgb[0], rgb[1], rgb[2]), 1);
    g.fillRect(x, yy, w, Math.min(strip, y + h - yy));
  }
}
