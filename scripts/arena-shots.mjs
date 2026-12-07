#!/usr/bin/env node
// Arena screenshots — the real GameScene render for L1..L10 in the READY
// (prep) state, with interface chrome hidden so the arena art itself is
// comparable across biomes: sky, field lift, path, chevrons, tiles, lantern,
// treeline, motes, vignette.
// Usage: node scripts/arena-shots.mjs [outDir] [port]
//   → arena-shots/arena-L1.png … arena-L10.png (720×1280, pixel-exact)
// Pre-flight (operator directive): curl :3000 first, no orphan chromium.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const OUT_DIR = process.argv[2] ?? 'arena-shots';
const PORT = Number(process.argv[3] ?? '9342');
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
// UI lives at depth >= 50 (HUD 50-52, tip 55, build sheet 60, rune 53/69,
// overlays 70-81). Arena art is everything below (baked bg −1 … tiles 25).
const UI_DEPTH = 50;

rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });

// detached + own process group: SwiftShader leaves an orphaned GPU child at
// 300% CPU if only the parent is killed (MEMORY gotcha)
const proc = spawn(
  'chromium',
  [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
    `--remote-debugging-port=${PORT}`, '--user-data-dir=/tmp/cdp-arena-profile',
    '--window-size=720,1280', 'about:blank',
  ],
  { stdio: 'ignore', detached: true },
);
const killTree = () => {
  try { process.kill(-proc.pid, 'SIGKILL'); } catch { try { proc.kill('SIGKILL'); } catch {} }
};
process.on('exit', killTree);

await sleep(2500);
let list = [];
for (let t = 0; t < 20; t++) {
  try { list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { /* not up yet */ }
  if (list.find((t) => t.type === 'page')) break;
  await sleep(500);
}
const page = list.find((t) => t.type === 'page');
if (!page) throw new Error('no page target — chromium did not start');

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0;
const pend = new Map();
ws.onmessage = (ev) => {
  const m = JSON.parse(typeof ev.data === 'string' ? ev.data : '');
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
};
const call = (method, params = {}) =>
  new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evl = async (e, awaitPromise = false) => {
  const r = await call('Runtime.evaluate', { expression: e, awaitPromise, returnByValue: true });
  if (r.result?.exceptionDetails) {
    const d = r.result.exceptionDetails;
    throw new Error(
      `eval failed: ${d.text} ${d.exception?.description ?? ''} ${d.exception?.stack ?? ''} — ${e.slice(0, 90)}`,
    );
  }
  return r.result?.result?.value;
};
const game = (expr) =>
  evl(`(() => { const g = window.__game; const s = g && g.scene.getScene('Game'); return ${expr}; })()`);
const waitFor = async (expr, timeoutMs = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await game(expr)) return true;
    await sleep(140);
  }
  return false;
};
async function clickGame(gx, gy) {
  const rect = await evl(
    `(() => { const r = document.querySelector('#app canvas').getBoundingClientRect();
       return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`,
  );
  const x = Math.round(rect.x + (gx / 720) * rect.w);
  const y = Math.round(rect.y + (gy / 1280) * rect.h);
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(30);
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

try {
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 720, height: 1280, deviceScaleFactor: 1, mobile: false });

  for (const level of LEVELS) {
    await call('Page.navigate', { url: `http://127.0.0.1:3000/?scene=game&level=${level}` });
    // create() finished ⇒ hud built + statics baked into the two RTs
    if (!(await waitFor('s && s.hud && s.children.list.some((o) => o.type === "RenderTexture")'))) {
      throw new Error(`Game scene never finished create() for L${level}`);
    }

    // headless rAF is frozen until the first real input (gotcha) — wake it on
    // a dead spot chosen in-page, clear of tiles, lantern, pause and start.
    const spot = await game(`(() => {
      const map = s.level ? s.level.map : null;
      const pts = map ? [...map.tiles, map.lantern, { x: 678, y: 92 }, { x: 360, y: 1188 }] : [];
      for (const [cx, cy] of [[360, 200], [200, 240], [520, 240], [360, 420], [120, 420]]) {
        if (pts.every((p) => Math.hypot(p.x - cx, p.y - cy) > 90)) return [cx, cy];
      }
      return [360, 200];
    })()`);
    await clickGame(spot[0], spot[1]);
    if (!(await waitFor('s.sys.game.loop.actualFps > 0'))) {
      throw new Error(`clocks not ticking after wake for L${level}`);
    }

    // Hide interface chrome. Arena art is everything else (baked bg −1, sky
    // decor, path, tiles 3, lantern glow). Three gotchas:
    //  - PillButtons default to depth 0, so the depth rule misses them.
    //  - refreshHud runs every 150ms of game time and re-shows the start
    //    button (+ strip/boss bars), so neutralise those Hud methods first.
    //  - The prep flyer-lane preview is re-shown every frame by
    //    updateFlyerLanes — destroy it.
    const hidden = await game(`(() => {
      let n = 0;
      const hud = s.hud;
      hud.setStartState = () => {};
      hud.stripShow = () => {};
      hud.stripCounts = () => {};
      hud.refreshBosses = () => {};
      const kill = (o) => { if (o && o.visible !== false) { o.setVisible(false); n++; } };
      for (const o of s.children.list) {
        if (o.depth >= ${UI_DEPTH} && o.visible) { o.setVisible(false); n++; continue; }
        if (o.type === 'Image' && o.texture.key === 'enemy_flyer') kill(o);
      }
      kill(hud.startBtn && hud.startBtn.container);
      kill(hud.speedBtn && hud.speedBtn.container);
      if (s.flyerLanes) { s.flyerLanes.destroy(); n++; }
      return n;
    })()`);

    // let motes/glow tweens settle a few frames before the capture
    await sleep(900);
    const uiLeft = await game('[s.hud.startBtn.container.visible, s.hud.speedBtn.container.visible]');
    if (uiLeft.some(Boolean)) throw new Error(`UI re-shown after hide for L${level}: ${uiLeft}`);
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    if (!shot.result?.data) throw new Error(`no screenshot data for L${level}`);
    const out = `${OUT_DIR}/arena-L${level}.png`;
    writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
    console.log(`wrote ${out} (ui hidden: ${hidden})`);
  }
} finally {
  killTree();
  await sleep(300);
  try {
    const left = execFileSync('pgrep', ['-f', 'chromiu[m]'], { encoding: 'utf8' }).trim();
    if (left) console.error(`WARN orphan chromium: ${left.split('\n').join(' ')}`);
    else console.log('chromium tree cleaned');
  } catch { console.log('chromium tree cleaned'); }
  ws.close();
}
