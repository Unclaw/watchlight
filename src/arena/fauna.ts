// Hidden wildlife — faithful port of hollow2/fauna.mjs (clean flat
// silhouettes with one or two readable cues each: owl ear tufts + gold
// eyes · rabbit long ears · fox brush tail with pale tip · stag antlers ·
// squirrel curled tail · snail spiral shell · bat folded wings · birds
// round body + gold beak). Every function anchors at a physical contact
// point so the animal sits ON something. Palette = grove FAUNA table.
import { Pen, stroke } from './draw';

const P = (x: number, y: number) => `${r1(x)},${r1(y)}`;
const r1 = (v: number) => String(Math.round(v * 10) / 10);

export interface FaunaPalette {
  body: string; lit: string; glint: string; gold: string; dark: string;
  fox: string; fox2: string; cream: string; antler: string;
  snailBody: string; snailShell: string; snailSpiral: string; bat: string; web: string; bird1: string; bird2: string;
}

export function owl(pen: Pen, x: number, y: number, s: number, C: FaunaPalette): void { // (x,y) = feet on the branch
  const b = C.body, l = C.lit;
  pen.p(`M${P(x - 0.22 * s, y - 0.1 * s)} L${P(x + 0.22 * s, y - 0.1 * s)} L${P(x + 0.15 * s, y + 0.42 * s)} L${P(x - 0.15 * s, y + 0.42 * s)} Z`, b);
  pen.e(x, y - 0.78 * s, 0.60 * s, 0.80 * s, b);
  pen.p(`M${P(x - 0.46 * s, y - 1.38 * s)} L${P(x - 0.36 * s, y - 1.98 * s)} L${P(x - 0.06 * s, y - 1.54 * s)} Z`, b);
  pen.p(`M${P(x + 0.46 * s, y - 1.38 * s)} L${P(x + 0.36 * s, y - 1.98 * s)} L${P(x + 0.06 * s, y - 1.54 * s)} Z`, b);
  pen.c(x, y - 1.32 * s, 0.50 * s, b);
  pen.c(x - 0.19 * s, y - 1.33 * s, 0.26 * s, l);
  pen.c(x + 0.19 * s, y - 1.33 * s, 0.26 * s, l);
  pen.c(x - 0.19 * s, y - 1.35 * s, 0.14 * s, C.gold);
  pen.c(x + 0.19 * s, y - 1.35 * s, 0.14 * s, C.gold);
  pen.c(x - 0.19 * s, y - 1.34 * s, 0.07 * s, C.dark);
  pen.c(x + 0.19 * s, y - 1.34 * s, 0.07 * s, C.dark);
  pen.c(x - 0.22 * s, y - 1.38 * s, 0.03 * s, C.glint);
  pen.c(x + 0.16 * s, y - 1.38 * s, 0.03 * s, C.glint);
  pen.p(`M${P(x, y - 1.21 * s)} L${P(x - 0.06 * s, y - 1.29 * s)} L${P(x + 0.06 * s, y - 1.29 * s)} Z`, C.dark);
  let d = '';
  for (let i = 0; i < 3; i++)
    d += `M${P(x - 0.16 * s, y - (0.74 - 0.17 * i) * s)} L${P(x, y - (0.64 - 0.17 * i) * s)} L${P(x + 0.16 * s, y - (0.74 - 0.17 * i) * s)} `;
  pen.raw(stroke(d, l, Math.max(1, 0.07 * s)));
  pen.raw(stroke(`M${P(x - 0.16 * s, y)} L${P(x - 0.16 * s, y + 0.09 * s)} M${P(x + 0.16 * s, y)} L${P(x + 0.16 * s, y + 0.09 * s)}`, l, Math.max(1, 0.09 * s)));
}

export function rabbit(pen: Pen, x: number, y: number, s: number, C: FaunaPalette): void { // (x,y) = ground under the body, faces left
  const b = C.body;
  pen.e(x, y - 0.52 * s, 0.80 * s, 0.52 * s, b);
  pen.c(x - 0.62 * s, y - 0.92 * s, 0.34 * s, b);
  pen.e(x - 0.74 * s, y - 1.62 * s, 0.11 * s, 0.44 * s, b, -14);
  pen.e(x - 0.44 * s, y - 1.58 * s, 0.11 * s, 0.42 * s, b, 18);
  pen.e(x - 0.74 * s, y - 1.66 * s, 0.045 * s, 0.28 * s, C.lit, -14);
  pen.c(x + 0.80 * s, y - 0.50 * s, 0.14 * s, C.lit);
  pen.e(x - 0.54 * s, y - 0.07 * s, 0.30 * s, 0.10 * s, b);
  pen.c(x - 0.74 * s, y - 0.98 * s, 0.05 * s, C.glint);
}

export function fox(pen: Pen, x: number, y: number, s: number, C: FaunaPalette): void { // (x,y) = ground under the body, faces right
  const b = C.fox;
  pen.p(`M${P(x - 0.7 * s, y - 0.42 * s)} Q${P(x - 1.3 * s, y - 0.2 * s)} ${P(x - 1.75 * s, y - 0.62 * s)} Q${P(x - 1.96 * s, y - 0.86 * s)} ${P(x - 1.7 * s, y - 0.98 * s)} Q${P(x - 1.2 * s, y - 0.95 * s)} ${P(x - 0.6 * s, y - 0.78 * s)} Z`, b);
  pen.c(x - 1.72 * s, y - 0.80 * s, 0.13 * s, C.cream);
  for (const [lx, dx] of [[0.55, 0.1], [0.34, -0.08], [-0.42, 0.12], [-0.62, -0.1]])
    pen.raw(stroke(`M${P(x + lx * s, y - 0.3 * s)} L${P(x + (lx + dx) * s, y)}`, b, 0.13 * s));
  pen.e(x - 0.05 * s, y - 0.52 * s, 0.98 * s, 0.34 * s, b, -6);
  pen.p(`M${P(x + 0.55 * s, y - 0.78 * s)} L${P(x + 1.18 * s, y - 0.62 * s)} L${P(x + 1.1 * s, y - 0.18 * s)} L${P(x + 0.6 * s, y - 0.25 * s)} Z`, b);
  pen.c(x + 1.12 * s, y - 0.72 * s, 0.26 * s, b);
  pen.p(`M${P(x + 1.3 * s, y - 0.82 * s)} L${P(x + 1.74 * s, y - 0.6 * s)} L${P(x + 1.3 * s, y - 0.5 * s)} Z`, b);
  pen.c(x + 1.70 * s, y - 0.60 * s, 0.05 * s, C.dark);
  pen.p(`M${P(x + 0.94 * s, y - 0.88 * s)} L${P(x + 0.92 * s, y - 1.26 * s)} L${P(x + 1.12 * s, y - 0.94 * s)} Z`, b);
  pen.p(`M${P(x + 1.16 * s, y - 0.92 * s)} L${P(x + 1.24 * s, y - 1.24 * s)} L${P(x + 1.34 * s, y - 0.88 * s)} Z`, b);
  pen.c(x + 1.2 * s, y - 0.76 * s, 0.04 * s, C.glint);
}

export function stagBody(pen: Pen, x: number, y: number, s: number, C: FaunaPalette, neckW = 0.9): void { // (x,y) = neck root at the trunk edge
  const b = C.body;
  pen.p(`M${P(x, y - 1.15 * s)} L${P(x + neckW * s, y - 1.4 * s)} L${P(x + neckW * s, y + 0.1 * s)} L${P(x + 0.1 * s, y + 0.2 * s)} Z`, b);
  pen.p(`M${P(x + 0.14 * s, y - 1.46 * s)} Q${P(x - 0.56 * s, y - 1.52 * s)} ${P(x - 0.8 * s, y - 1.14 * s)} Q${P(x - 0.88 * s, y - 0.94 * s)} ${P(x - 0.62 * s, y - 0.8 * s)} Q${P(x - 0.2 * s, y - 0.72 * s)} ${P(x + 0.16 * s, y - 0.86 * s)} Z`, b);
  pen.c(x - 0.76 * s, y - 0.96 * s, 0.07 * s, C.dark);
  pen.c(x - 0.3 * s, y - 1.22 * s, 0.045 * s, C.glint);
}
export function stagAntlers(pen: Pen, x: number, y: number, s: number, C: FaunaPalette): void { // drawn in front of the trunk
  const b = C.body, a = C.antler;
  pen.e(x + 0.1 * s, y - 1.56 * s, 0.12 * s, 0.30 * s, b, -40);
  const ant = (sx: number, sy: number, dx: number, dy: number) =>
    pen.raw(stroke(`M${P(x + sx * s, y + sy * s)} C${P(x + (sx + 0.25 * dx) * s, y + (sy + 0.25 * dy - 0.5) * s)} ${P(x + (sx + 0.7 * dx) * s, y + (sy + 0.7 * dy - 0.75) * s)} ${P(x + (sx + dx) * s, y + (sy + dy) * s)}`, a, 0.08 * s));
  ant(0.02, -1.5, 0.55, -0.95);
  ant(0.24, -1.42, 0.96, -0.68);
  pen.raw(stroke(`M${P(x + 0.2 * s, y - 2.08 * s)} L${P(x + 0.06 * s, y - 2.42 * s)} M${P(x + 0.4 * s, y - 2.24 * s)} L${P(x + 0.37 * s, y - 2.6 * s)} M${P(x + 0.62 * s, y - 1.96 * s)} L${P(x + 0.86 * s, y - 2.16 * s)} M${P(x + 0.78 * s, y - 1.82 * s)} L${P(x + 0.92 * s, y - 2.12 * s)}`, a, 0.065 * s));
}
export function stag(pen: Pen, x: number, y: number, s: number, C: FaunaPalette, neckW: number): void { stagBody(pen, x, y, s, C, neckW); stagAntlers(pen, x, y, s, C); }

export function squirrel(pen: Pen, x: number, y: number, s: number, C: FaunaPalette): void { // (x,y) = contact under the body, faces right
  const b = C.fox2;
  pen.p(`M${P(x - 0.42 * s, y)} Q${P(x - 1.15 * s, y - 0.3 * s)} ${P(x - 0.95 * s, y - 1.1 * s)} Q${P(x - 0.8 * s, y - 1.75 * s)} ${P(x - 0.25 * s, y - 1.62 * s)} Q${P(x - 0.62 * s, y - 1.22 * s)} ${P(x - 0.55 * s, y - 0.72 * s)} Q${P(x - 0.5 * s, y - 0.36 * s)} ${P(x - 0.18 * s, y - 0.2 * s)} Z`, b);
  pen.e(x, y - 0.56 * s, 0.42 * s, 0.58 * s, b, 18);
  pen.c(x + 0.22 * s, y - 1.18 * s, 0.32 * s, b);
  pen.e(x + 0.12 * s, y - 1.52 * s, 0.07 * s, 0.15 * s, b);
  pen.c(x + 0.36 * s, y - 0.74 * s, 0.08 * s, C.lit);
  pen.c(x + 0.37 * s, y - 1.17 * s, 0.04 * s, C.glint);
}

export function snail(pen: Pen, x: number, y: number, s: number, C: FaunaPalette): void { // (x,y) = ground contact
  pen.p(`M${P(x - 0.8 * s, y)} Q${P(x - 0.2 * s, y - 0.5 * s)} ${P(x + 0.75 * s, y - 0.3 * s)} L${P(x + 0.95 * s, y)} Z`, C.snailBody);
  pen.raw(stroke(`M${P(x + 0.6 * s, y - 0.35 * s)} L${P(x + 0.72 * s, y - 0.8 * s)} M${P(x + 0.76 * s, y - 0.3 * s)} L${P(x + 0.96 * s, y - 0.7 * s)}`, C.snailBody, 0.09 * s));
  pen.c(x + 0.73 * s, y - 0.82 * s, 0.08 * s, C.snailBody);
  pen.c(x + 0.97 * s, y - 0.72 * s, 0.08 * s, C.snailBody);
  pen.c(x - 0.15 * s, y - 0.62 * s, 0.62 * s, C.snailShell);
  pen.raw(stroke(`M${P(x - 0.62 * s, y - 0.62 * s)} A${r1(0.47 * s)} ${r1(0.47 * s)} 0 1 1 ${P(x - 0.15 * s, y - 1.09 * s)} A${r1(0.28 * s)} ${r1(0.28 * s)} 0 1 0 ${P(x + 0.1 * s, y - 0.72 * s)}`, C.snailSpiral, Math.max(1, 0.1 * s)));
}

export function bat(pen: Pen, x: number, y: number, s: number, C: FaunaPalette): void { // (x,y) = attachment (feet) at the top, hangs down
  const b = C.bat;
  pen.raw(stroke(`M${P(x - 0.1 * s, y)} L${P(x - 0.1 * s, y + 0.25 * s)} M${P(x + 0.1 * s, y)} L${P(x + 0.1 * s, y + 0.25 * s)}`, b, 0.09 * s));
  pen.p(`M${P(x - 0.2 * s, y + 0.5 * s)} Q${P(x - 1.0 * s, y + 0.7 * s)} ${P(x - 0.95 * s, y + 1.7 * s)} Q${P(x - 0.55 * s, y + 1.3 * s)} ${P(x - 0.2 * s, y + 1.25 * s)} Z`, b);
  pen.p(`M${P(x + 0.2 * s, y + 0.5 * s)} Q${P(x + 1.0 * s, y + 0.7 * s)} ${P(x + 0.95 * s, y + 1.7 * s)} Q${P(x + 0.55 * s, y + 1.3 * s)} ${P(x + 0.2 * s, y + 1.25 * s)} Z`, b);
  pen.e(x, y + 0.9 * s, 0.24 * s, 0.6 * s, b);
  pen.c(x, y + 1.62 * s, 0.26 * s, b);
  pen.p(`M${P(x - 0.2 * s, y + 1.75 * s)} L${P(x - 0.3 * s, y + 2.05 * s)} L${P(x - 0.04 * s, y + 1.86 * s)} Z`, b);
  pen.p(`M${P(x + 0.2 * s, y + 1.75 * s)} L${P(x + 0.3 * s, y + 2.05 * s)} L${P(x + 0.04 * s, y + 1.86 * s)} Z`, b);
  pen.c(x - 0.1 * s, y + 1.66 * s, 0.035 * s, C.glint);
  pen.c(x + 0.1 * s, y + 1.66 * s, 0.035 * s, C.glint);
}

export function bird(pen: Pen, x: number, y: number, s: number, C: FaunaPalette, tone: string, flip = 1): void { // (x,y) = feet on the bough
  pen.e(x, y - 0.5 * s, 0.55 * s, 0.46 * s, tone, -10 * flip);
  pen.c(x + 0.4 * s * flip, y - 0.92 * s, 0.32 * s, tone);
  pen.p(`M${P(x + 0.68 * s * flip, y - 0.96 * s)} L${P(x + 0.94 * s * flip, y - 0.86 * s)} L${P(x + 0.68 * s * flip, y - 0.8 * s)} Z`, C.gold);
  pen.p(`M${P(x - 0.45 * s * flip, y - 0.62 * s)} L${P(x - 0.98 * s * flip, y - 0.4 * s)} L${P(x - 0.5 * s * flip, y - 0.3 * s)} Z`, tone);
  pen.c(x + 0.5 * s * flip, y - 0.98 * s, 0.04 * s, C.glint);
}

export function web(pen: Pen, x: number, y: number, s: number, C: FaunaPalette, qx = 1, qy = 1): void { // corner web anchored at (x,y), spans the (qx,qy) quadrant
  const angs = [8, 30, 52, 74, 98].map((a) => (a * Math.PI) / 180);
  let d = '';
  for (const a of angs) d += `M${P(x, y)} L${P(x + Math.cos(a) * s * qx, y + Math.sin(a) * s * qy)} `;
  pen.raw(stroke(d, C.web, 0.9, { opacity: 0.6 }));
  let sp = '';
  for (let k = 1; k <= 4; k++) {
    const r = s * (k / 4.6);
    for (let i = 0; i < angs.length - 1; i++) {
      const a0 = angs[i], a1 = angs[i + 1], am = (a0 + a1) / 2, rm = r * 0.9;
      sp += `M${P(x + Math.cos(a0) * r * qx, y + Math.sin(a0) * r * qy)} Q${P(x + Math.cos(am) * rm * qx, y + Math.sin(am) * rm * qy)} ${P(x + Math.cos(a1) * r * qx, y + Math.sin(a1) * r * qy)} `;
    }
  }
  pen.raw(stroke(sp, C.web, 0.7, { opacity: 0.45 }));
}
