// L10 moonbeams — the SVG design's two blurred, slanted light shafts
// (feGaussianBlur 22 + screen). Graphics cannot blur and alpha-stacked
// slices seam under MSAA, so each beam is a soft canvas texture (vertical
// fade × Gaussian-edged cross-section) shown as ONE live quad between the
// baked background (−1) and the playfield. Two quads, nothing per frame.
import Phaser from 'phaser';
import { GAME_H } from '../config';
import type { ArenaTheme } from './theme';

const TEX_H = 640;
const SIGMA = 22;
const MARGIN = Math.ceil(2.6 * SIGMA);

function erf(x: number): number {
  // Abramowitz–Stegun 7.1.26
  const s = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
}

/** key 'beam_<i>' for the i-th beam (width w, SVG alpha a, colour '#rrggbb'). */
export function makeBeamTexture(scene: Phaser.Scene, key: string, w: number, a: number, color: string): void {
  if (scene.textures.exists(key)) return;
  const cw = Math.ceil(w) + 2 * MARGIN;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = TEX_H;
  const g = canvas.getContext('2d')!;
  const [r, gg, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  // SVG gradient (0,0)→(0.35,1) of the beam bbox: alpha a → 0 along the projection
  const fadeEnd = Math.hypot(0.35, 1) ** 2; // t runs 0 → 1/1.1225 over the height
  for (let x = 0; x < cw; x++) {
    // Gaussian-blurred box: erf edges at 0 and w
    const f = 0.5 * (1 + erf(x / (SIGMA * Math.SQRT2))) * 0.5 * (1 + erf((w - x) / (SIGMA * Math.SQRT2)));
    if (f < 0.002) continue;
    const grad = g.createLinearGradient(0, 0, 0, TEX_H);
    for (let k = 0; k <= 8; k++) {
      const v = k / 8;
      const alpha = Math.max(0, a * f * (1 - v / fadeEnd));
      grad.addColorStop(v, `rgba(${r},${gg},${b},${alpha.toFixed(4)})`);
    }
    g.fillStyle = grad;
    g.fillRect(x, 0, 1, TEX_H);
  }
  scene.textures.addCanvas(key, canvas);
}

export interface BeamPlacement {
  key: string;
  /** top-centre anchor (the polygon's top edge at y = −20) */
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
}

export function beamPlacements(R: NonNullable<ArenaTheme['rays']>): BeamPlacement[] {
  const { beams, shift } = R;
  const len = Math.hypot(GAME_H + 20, shift);
  const rot = Math.atan2(-shift, GAME_H + 20); // image "down" turns toward the shift
  return beams.map(([x0, w], i) => ({
    key: `beam_${i}`,
    x: x0 + w / 2,
    y: -20,
    rot,
    sx: 1,
    sy: len / TEX_H,
  }));
}

export interface RaysDef {
  c: string;
  a: number;
  a2: number;
  beams: [number, number][];
  shift: number;
}

/** Called from BootScene once: the Stag's Court pair (arenaTheme(10).rays). */
export function makeBeamTextures(scene: Phaser.Scene, R: RaysDef): void {
  R.beams.forEach(([, w], i) => makeBeamTexture(scene, `beam_${i}`, w, i === 0 ? R.a : R.a2, R.c));
}
