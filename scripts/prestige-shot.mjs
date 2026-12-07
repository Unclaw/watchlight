// Prestige proof-shot + functional probe. Seeds a save with The Woodlands
// fully cleared (3◆ × 10, v1 envelope — exercises the v1→v2 migration) plus
// a prior ★ 24 bank, then walks the menu flow: expand the biome card →
// Prestige button → confirm dialog → confirm → restarted menu. Asserts the
// post-prestige save (levelStars wiped, ★ banked on top, endless unlocked)
// and captures three shots into repo root for operator review (untracked).
// Usage: node scripts/prestige-shot.mjs   (dev server on :3000 required)
import { spawn } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const URL = 'http://127.0.0.1:3000/';
const PORT = 9341;
const PROFILE = '/tmp/cdp-prestige-shot-profile';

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
const menu = (expr) => evalJs(`(() => { const s = window.__game.scene.getScene('Menu'); return ${expr}; })()`);
const waitFor = async (expr, timeoutMs = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      if (await evalJs(expr)) return true;
    } catch { /* mid-navigation — context may be gone; keep polling */ }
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
const shot = async (name) => {
  const r = await call('Page.captureScreenshot', { format: 'png' });
  if (!r.result?.data) throw new Error(`no screenshot data for ${name}`);
  writeFileSync(name, Buffer.from(r.result.data, 'base64'));
  console.log(`OK  ${name}`);
};

try {
  await call('Runtime.enable');
  await call('Page.enable');
  // seed BEFORE the app boots: fully cleared Woodlands in a v1 envelope
  // (migration must grandfather endlessUnlocked) + a prior ★ 24 bank
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const stars = {}; for (let i = 1; i <= 10; i++) stars[i] = 3;
      localStorage.setItem('watchlight.save', JSON.stringify({
        v: 1,
        data: { bestWave: 30, wins: 10, runs: 40, totalKills: 5000, mute: true,
                wonOnce: true, daily: null, levelStars: stars, tips: {},
                lang: 'en', prestige: { woodlands: 24 } },
      }));
    })();`,
  });

  // pixel-exact 720×1280 (bare --window-size letterboxes — MEMORY gotcha)
  await call('Emulation.setDeviceMetricsOverride', {
    width: 720, height: 1280, deviceScaleFactor: 1, mobile: true,
  });

  // addScriptToEvaluateOnNewDocument applies only to documents loaded AFTER
  // registration — the launch URL booted before we connected, so reload
  await call('Page.reload');

  // wait for the NEW document: canvas up + Menu scene ticking
  if (!(await waitFor(`!!document.querySelector('#app canvas') &&
      !!window.__game && (() => { const s = window.__game.scene.getScene('Menu'); return s && s.scene.isActive(); })()`)))
    throw new Error('Menu scene not ready');
  await sleep(600); // let the fade-in finish

  // wake the headless rAF clock — tap dead space (left margin, y=980)
  await click(60, 980);
  await sleep(400);

  // expand the biome card (tap its centre)
  await click(360, 615);
  await sleep(900);
  if (!(await menu(`s.prestigeEligible === true`))) throw new Error('prestige not eligible on a cleared biome');
  if (!(await menu(`s.prestigeC !== undefined && s.prestigeC.visible === true`)))
    throw new Error('prestige button not shown while expanded');
  await shot('prestige-expanded.png');

  // open the confirm dialog
  await click(360, 996);
  await sleep(500);
  await shot('prestige-confirm.png');

  // confirm the reset ("Reset the biome" — upper button of the pair)
  await click(360, 750);
  await sleep(1200); // dialog close + scene.restart + fade-in

  // functional asserts on the persisted save
  const after = await evalJs(
    `(() => { const d = JSON.parse(localStorage.getItem('watchlight.save')).data;
       return { stars: Object.keys(d.levelStars ?? {}), prestige: d.prestige,
                endless: d.endlessUnlocked, bestWave: d.bestWave, v: JSON.parse(localStorage.getItem('watchlight.save')).v }; })()`,
  );
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`ASSERT FAIL: ${msg} — ${JSON.stringify(after)}`);
    console.log(`PASS  ${msg}`);
  };
  assert(after.v === 2, 'save migrated to schema v2');
  assert(Object.keys(after.stars).length === 0, 'levelStars wiped by prestige');
  assert(after.prestige?.woodlands === 54, '★ banked on top of prior 24 (24 + 30 = 54)');
  assert(after.endless === true, 'endlessUnlocked persists (also grandfathered by migration)');
  assert(after.bestWave === 30, 'lifetime stats survive');
  await shot('prestige-after.png');

  console.log('SMOKE OK');
} catch (e) {
  console.error('FAIL:', e.message);
  process.exitCode = 1;
}
// explicit exit: the open CDP WebSocket would otherwise keep node alive
try { ws.close(); } catch {}
process.exit(process.exitCode ?? 0);
