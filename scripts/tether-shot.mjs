// Demo proof-shot for grove vine tethers + honest stat arrows (readability
// pass). Loads L6 (grove debut), hand-builds a grove-fed cluster and one
// deliberately unfed tower, then captures the field and the fed tower's
// sheet. Shots land in repo root for operator review (untracked).
// Usage: node scripts/tether-shot.mjs   (dev server on :3000 required)
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const URL = 'http://127.0.0.1:3000/?scene=game&level=6';
const PORT = 9336;
const PROFILE = '/tmp/cdp-tether-shot-profile';

rmSync(PROFILE, { recursive: true, force: true });
// detached + own process group: SwiftShader leaves an orphaned GPU child at
// 300% CPU if only the parent is killed (MEMORY gotcha)
const proc = spawn(
  'chromium',
  [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
    '--window-size=390,844', URL,
  ],
  { stdio: 'ignore', detached: true },
);

const killTree = () => {
  try { process.kill(-proc.pid, 'SIGKILL'); } catch { try { proc.kill('SIGKILL'); } catch {} }
};
process.on('exit', killTree);

async function getPageWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const page = (await res.json()).find((t) => t.type === 'page' && t.url.startsWith('http'));
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* devtools not up yet */ }
    await sleep(250);
  }
  throw new Error('no CDP page target');
}

const ws = new WebSocket(await getPageWs());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : '');
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
};
const call = (method, params = {}) =>
  new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evalJs = async (expression, awaitPromise = false) => {
  const r = await call('Runtime.evaluate', { expression, awaitPromise, returnByValue: true });
  if (r.result?.exceptionDetails) {
    const d = r.result.exceptionDetails;
    throw new Error(`page eval failed: ${d.text} ${d.exception?.description ?? ''}`);
  }
  return r.result?.result?.value;
};
const state = (expr) => evalJs(`(() => { const s = window.__game.scene.getScene('Game'); return ${expr}; })()`);
const waitFor = async (expr, timeoutMs = 10000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await state(expr)) return true;
    await sleep(120);
  }
  return false;
};
async function click(gameX, gameY) {
  const rect = await evalJs(
    `(() => { const r = document.querySelector('#app canvas').getBoundingClientRect();
       return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`,
  );
  const cx = Math.round(rect.x + (gameX / 720) * rect.w);
  const cy = Math.round(rect.y + (gameY / 1280) * rect.h);
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 });
  await sleep(30);
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1 });
}

try {
  await call('Runtime.enable');
  // seed the save BEFORE the app boots: all one-time tips marked seen, so no
  // tip banner can race the capture (addScriptToEvaluateOnNewDocument needs
  // Page.enable first — silent no-op otherwise)
  await call('Page.enable');
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      try {
        const KEY = 'watchlight.save';
        let env;
        try { env = JSON.parse(localStorage.getItem(KEY)) || null; } catch { env = null; }
        const data = (env && env.data && typeof env.data === 'object') ? env.data : {};
        data.tips = { 1: true, 2: true, 4: true, 6: true, 10: true };
        localStorage.setItem(KEY, JSON.stringify({ v: 1, data }));
      } catch {}
    })();`,
  });

  // L6 fully created (12 tiles)
  if (!(await waitFor('s.tiles.length === 12'))) throw new Error('L6 scene not ready');

  // headless rAF stays frozen until the first real input — wake the clocks.
  // (360,420) is clear of every L6 tile zone (nearest rows sit at y 288-352 / 528+)
  await click(360, 420);
  if (!(await waitFor('s.sys.game.loop.actualFps > 0'))) throw new Error('clocks not ticking after wake');

  // the demo cluster (L6 tile map):
  //   t4 grove  ──feeds── t3 ember   (120px pair, one tether)
  //   t7 grove  ──feeds── t8 prism + t9 kiln (double-feed, alternating bows)
  //   t0 halo   — 243px from t4: deliberately UNFED (contrast case)
  await evalJs(`(() => {
    const s = window.__game.scene.getScene('Game');
    s.gold = 3000;
    s.buildTower(4, 'grove');
    s.buildTower(3, 'ember');
    s.buildTower(0, 'halo');
    s.buildTower(7, 'grove');
    s.buildTower(8, 'prism');
    s.buildTower(9, 'kiln');
    return s.towers.map(t => t.kind).join(',');
  })()`);
  // let popIn tweens (260ms) and the first tether draw settle
  await sleep(900);

  const field = await call('Page.captureScreenshot', { format: 'png' });
  if (!field.result?.data) throw new Error('no field screenshot data');
  writeFileSync('tether-demo.png', Buffer.from(field.result.data, 'base64'));
  console.log('OK  tether-demo.png');

  // fed ember's sheet — honest arrows: current AND next go through the
  // effective pipeline (grove ×1.15 dmg applies to both sides now)
  await evalJs(`window.__game.scene.getScene('Game').sheet.showTower(3)`);
  await sleep(450); // sheet slide (220ms) settle
  const sheet = await call('Page.captureScreenshot', { format: 'png' });
  if (!sheet.result?.data) throw new Error('no sheet screenshot data');
  writeFileSync('tether-demo-sheet.png', Buffer.from(sheet.result.data, 'base64'));
  console.log('OK  tether-demo-sheet.png');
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
