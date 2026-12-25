// Opens the real game with no browser: the same DioramaEngine and useHarborSpine the page uses, a clock you
// move by hand, and pictures of what the camera sees.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { bundleGame, bundleScreens } from './build.mjs';
import { virtualPage } from './virtual.mjs';
import { takePicture } from './eye.mjs';

// Words on signs are painted only when this machine has @napi-rs/canvas. Nothing here installs it:
// without it signs show blank in pictures, and every check still runs.
function realCanvas() {
  for (const from of [import.meta.url, process.env.PLAY_CANVAS]) {
    if (!from) continue;
    try { return createRequire(from)('@napi-rs/canvas').createCanvas; } catch { /* not here */ }
  }
  return null;
}

/** Draws a panel to HTML: (await screens()).draw(panel, props). Say what a panel shows, not where it sits. */
export async function screens() {
  const file = path.join(os.tmpdir(), `harbor-screens-${process.pid}.mjs`);
  await bundleScreens(file);
  const s = await import(pathToFileURL(file).href);
  fs.unlinkSync(file);
  return s;
}

/** beforeStart(page) may fill localStorage or the address first. */
export async function openGame({ width = 1280, height = 720, pictures = null, beforeStart = null } = {}) {
  const file = path.join(os.tmpdir(), `harbor-play-${process.pid}-${Math.random().toString(36).slice(2)}.mjs`);
  await bundleGame(file);
  // Everything the game tries to send anywhere is written down here instead of being sent.
  const sent = [];
  const note = (how) => (...a) => { sent.push([how, String(a[0])]); return Promise.reject(new Error('no network in the play tool')); };
  const canvas = realCanvas();
  const page = virtualPage({ width, height, createCanvas: canvas });
  const warnings = [];
  console.warn = (...a) => warnings.push(a.map(String).join(' '));
  globalThis.fetch = note('fetch');
  globalThis.XMLHttpRequest = class { open(m, u) { sent.push(['xhr', u]); } send() {} setRequestHeader() {} };
  globalThis.WebSocket = class { constructor(u) { sent.push(['socket', u]); } };
  Object.defineProperty(navigator, 'sendBeacon', { value: (u) => { sent.push(['beacon', u]); return true; }, configurable: true });
  beforeStart?.(page);
  const g = await import(pathToFileURL(file).href);
  fs.unlinkSync(file);

  const game = { page, g, sent, warnings, canvas: !!canvas, hud: null, phase: 'title', stage: null, looks: 0 };
  const engine = new g.DioramaEngine(page.document.createElement('div'), { onHudUpdate: (h) => { game.hud = h; } });
  engine.setPhase('title');
  const { renderStageVisual, focusCamera } = engine;
  engine.renderStageVisual = (d) => { game.stage = d; return renderStageVisual.call(engine, d); };
  engine.focusCamera = (...a) => { game.looks += 1; return focusCamera.apply(engine, a); };
  const ref = { current: engine };
  const hook = g.mount(() => g.useHarborSpine(ref, { hud: game.hud, phase: game.phase, visitorId: null }));
  Object.defineProperty(game, 'spine', { get: () => hook.value });
  Object.assign(game, {
    engine, hook,
    setPhase(p) { game.phase = p; engine.setPhase(p); hook.draw(); },
    /** A picture from where the game's camera is now; saved when a pictures folder was given. */
    look(name, w = 640, h = 360) {
      const shot = takePicture(g.THREE, engine.scene, engine.camera, w, h);
      if (pictures) { fs.mkdirSync(pictures, { recursive: true }); fs.writeFileSync(path.join(pictures, `${name}.png`), shot.png); }
      return shot;
    },
    async advance(ms) { hook.draw(); await page.advance(ms); hook.draw(); },
  });
  await game.advance(1200);
  return game;
}
