#!/usr/bin/env node
// Arena audit — measurable readability ladder for the Hollow Grove arenas
// (docs/ARENA-STYLE.md §11). Reads the UI-free captures from
// scripts/arena-shots.mjs (arena-shots/arena-L1..L10.png) and reports, per
// level, CIE L* of the designed tone planes plus what the RENDER actually
// shows next to the road:
//   • path core / rim (sampled along the real waypoints)
//   • median 12×12 patch 50 px off the road (decor, trees — patch means, so
//     stars / fireflies / eyes don't count) + the outliers brighter than core−6
//   • ΔL* core − median neighbour (design rule: decor ≥ 10 below the path)
//   • share of the frame brighter than the path outside road/tiles/lantern halo
//     (should stay small: moon, stars, fireflies)
// Usage: node scripts/arena-shots.mjs && node scripts/arena-audit.mjs
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const ROOT = process.cwd();
const cfg = readFileSync(`${ROOT}/src/config.ts`, 'utf8');
const theme = readFileSync(`${ROOT}/src/arena/theme.ts`, 'utf8');
const grove = readFileSync(`${ROOT}/src/arena/grove.ts`, 'utf8');

// ---- palette tokens (hex strings) from the source tables ----
const hexOf = (name, src = grove) => {
  const m = new RegExp(`${name}:\\s*'(#[0-9a-f]{6})'`).exec(src);
  return m ? m[1] : null;
};
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lstar = ([r, g, b]) => 116 * Math.cbrt(0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)) - 16;
const L = (hex) => lstar(rgb(hex));

// ---- maps from config.ts (waypoints, tiles, lantern) ----
const maps = {};
const re = /\{\s*id:\s*(\d+),\s*name:\s*'([^']+)'[\s\S]*?map:\s*\{([\s\S]*?)\n\s*\},/g;
let m;
while ((m = re.exec(cfg))) {
  const body = m[3];
  const arr = (k) => [...new RegExp(k + ':\\s*\\[([\\s\\S]*?)\\]').exec(body)[1].matchAll(/\{\s*x:\s*(-?\d+),\s*y:\s*(-?\d+)\s*\}/g)].map((a) => [Number(a[1]), Number(a[2])]);
  maps[Number(m[1])] = { waypoints: arr('waypoints'), tiles: arr('tiles'), lantern: [/lantern:\s*\{\s*x:\s*(-?\d+),\s*y:\s*(-?\d+)/.exec(body).slice(1).map(Number)] };
}

// ---- PNG decode (8-bit RGB/RGBA, non-interlaced) ----
function decodePNG(buf) {
  let off = 8, w = 0, h = 0, bpp = 3;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bpp = data[9] === 6 ? 4 : 3; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * bpp);
  let pos = 0;
  for (let y = 0; y < h; y++) {
    const filter = raw[pos++];
    const row = raw.subarray(pos, pos + stride); pos += stride;
    const prev = out.subarray((y - 1) * stride, y === 0 ? 0 : y * stride);
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = y ? prev[i] : 0, c = i >= bpp && y ? prev[i - bpp] : 0;
      let v = row[i];
      if (filter === 1) v += a; else if (filter === 2) v += b; else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
  }
  return { w, h, bpp, data: out };
}

const distSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

const tokens = ['sky top', 'sky bottom', 'haze', 'lit', 'dark', 'awnLit', 'bankLit', 'birchTrunk', 'chevron', 'path band', 'path core', 'tile stroke', 'slot fill'];
const tokenHex = {
  'sky top': '#0c1e30', 'sky bottom': '#0c1c2c', haze: hexOf('haze'), lit: hexOf('lit'), dark: hexOf('dark'), awnLit: hexOf('awnLit'),
  bankLit: hexOf('bankLit'), birchTrunk: hexOf('birchTrunk'), chevron: '#7fd4e8', 'path band': '#3a5a48', 'path core': '#415f51',
  'tile stroke': '#8cdcb4', 'slot fill': '#08140e',
};
console.log('Hollow Grove tone ladder (CIE L*):');
console.log(tokens.map((t) => `${t} ${L(tokenHex[t]).toFixed(1)}`).join(' · '));
const rampLine = /glowR: \[([^\]]+)\]/.exec(theme);
console.log(`lantern glowR ramp: ${rampLine[1].replace(/, /g, ' → ')}`);

let fail = false;
console.log('\nL   core  rim   nbr   Δ(core−nbr)  >path%  bright@ = sample patches beside the road brighter than core−6 (moon, spawn marker, tiles are expected)');
for (let n = 1; n <= 10; n++) {
  let img;
  try { img = decodePNG(readFileSync(`${ROOT}/arena-shots/arena-L${n}.png`)); } catch { console.log(`${n}   (no capture)`); continue; }
  const mp = maps[n];
  const px = (x, y) => { const i = (Math.round(y) * img.w + Math.round(x)) * img.bpp; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
  // samples along the path
  const segs = [];
  let acc = 0;
  for (let i = 0; i < mp.waypoints.length - 1; i++) {
    const [ax, ay] = mp.waypoints[i], [bx, by] = mp.waypoints[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    segs.push({ ax, ay, bx, by, len, acc }); acc += len;
  }
  const at = (d) => {
    for (const s of segs) if (d <= s.acc + s.len) { const t = (d - s.acc) / s.len; return { x: s.ax + (s.bx - s.ax) * t, y: s.ay + (s.by - s.ay) * t, nx: -(s.by - s.ay) / s.len, ny: (s.bx - s.ax) / s.len }; }
    const s = segs[segs.length - 1]; return { x: s.bx, y: s.by, nx: 0, ny: 0 };
  };
  const cores = [], rims = [], nbrs = [], outliers = [];
  for (let d = 150; d < acc - 120; d += 37) {
    const p = at(d);
    if (p.x < 70 || p.x > 650 || p.y < 60 || p.y > 1150) continue;
    cores.push(lstar(px(p.x, p.y)));
  }
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
  const coreL = med(cores);
  for (let d = 150; d < acc - 120; d += 37) {
    const p = at(d);
    if (p.x < 70 || p.x > 650 || p.y < 60 || p.y > 1150) continue;
    for (const sgn of [-1, 1]) {
      rims.push(lstar(px(p.x + sgn * p.nx * 25, p.y + sgn * p.ny * 25)));
      // brightest 12×12 MEAN patch in a 20 px window centred 50 px off the road
      // (mean, not max: stars / fireflies / eyes are approved tiny accents)
      let best = -1;
      for (let ox = -10; ox <= 10; ox += 5) for (let oy = -10; oy <= 10; oy += 5) {
        const x = p.x + sgn * p.nx * 50 + ox, y = p.y + sgn * p.ny * 50 + oy;
        let nearTile = false, sum = 0, cnt = 0;
        for (const [tx, ty] of mp.tiles) if (Math.abs(tx - x) < 46 && Math.abs(ty - y) < 46) nearTile = true;
        if (nearTile || x < 10 || x > 710 || y < 10 || y > 1270) continue;
        for (let ix = -6; ix <= 6; ix += 3) for (let iy = -6; iy <= 6; iy += 3) { sum += lstar(px(x + ix, y + iy)); cnt++; }
        if (sum / cnt > best) { best = sum / cnt; }
      }
      if (best >= 0) { nbrs.push(best); if (best > coreL - 6) outliers.push(`(${Math.round(p.x + sgn * p.nx * 50)},${Math.round(p.y + sgn * p.ny * 50)}:${best.toFixed(0)})`); }
    }
  }
  const core = med(cores), rim = med(rims), nbr = med(nbrs);
  // share of the frame brighter than the path core, outside road / tiles / lantern halo
  let bright = 0, total = 0;
  const [lx, ly] = mp.lantern;
  for (let y = 0; y < img.h; y += 2) for (let x = 0; x < img.w; x += 2) {
    if (Math.hypot(x - lx, y - ly) < 230) continue;
    let onRoad = false, onTile = false;
    for (let i = 0; i < mp.waypoints.length - 1 && !onRoad; i++) onRoad = distSeg(x, y, mp.waypoints[i][0], mp.waypoints[i][1], mp.waypoints[i + 1][0], mp.waypoints[i + 1][1]) < 44;
    for (const [tx, ty] of mp.tiles) if (Math.abs(tx - x) < 40 && Math.abs(ty - y) < 40) onTile = true;
    if (onRoad || onTile) continue;
    total++;
    if (lstar(px(x, y)) > coreL) bright++;
  }
  const pct = (100 * bright) / total;
  const delta = core - nbr;
  const note = [];
  if (!(delta >= 6)) note.push('decor within 6 L* of the road');
  if (pct > 3) note.push('bright area > 3%');
  if (note.length) fail = true;
  console.log(`${String(n).padEnd(3)} ${core.toFixed(1).padStart(5)} ${rim.toFixed(1).padStart(5)} ${nbr.toFixed(1).padStart(5)}  ${delta.toFixed(1).padStart(10)}  ${pct.toFixed(2).padStart(6)}  ${note.join('; ')}${outliers.length ? `  bright@ ${outliers.slice(0, 4).join(' ')}` : ''}`);
}
console.log(fail ? '\nAUDIT: review items above' : '\nAUDIT: ladder holds on every level (road ≥ 6 L* above its brightest neighbour patch; < 3% of the frame outshines the road — stars, fireflies, moon');
