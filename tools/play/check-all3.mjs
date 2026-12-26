// The ten LANDING-ALL3 checks, and one for the wallet and the camera, one command: npm run check:all3
//   --play       only checks 5 to 9, and 11 (about ten seconds)
//   --pictures   also save what the camera saw, in tools/play/pictures/ (not committed)
// Checks 5 to 9 and 11 play the real engine with no browser. They prove what stands in the city and what the camera
// has in view. They can't prove how it looks on a graphics card, nor how the page around it is laid out.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { root } from './build.mjs';
import { openGame, screens } from './game.mjs';

const args = new Set(process.argv.slice(2));
const pictures = args.has('--pictures') ? path.join(root, 'tools/play/pictures') : null;
const rows = [];
const run = (cmd, a) => new Promise((done) => {
  // On Windows npm and npx are .cmd files, and those only start through the shell.
  const p = spawn(cmd, a, { cwd: root, env: { ...process.env, CI: '1' }, shell: process.platform === 'win32' });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out }));
});
async function check(n, name, body) {
  const facts = [];
  // must(true, 'what was seen') keeps the fact; must(false, ...) fails the check and says so.
  const must = (ok, text) => { if (!ok) throw new Error(`not so: ${text}`); facts.push(text); };
  try { await body(must); rows.push([n, 'PASS', name, facts.join('; ')]); }
  catch (err) { rows.push([n, 'FAIL', name, err.message.split('\n')[0]]); }
}
const angleBetween = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
const pct = (v) => `${(v * 100).toFixed(1)}%`;

if (!args.has('--play')) {
  const [test, types, lint, build] = await Promise.all([
    run('npm', ['test']), run('node', ['node_modules/typescript/bin/tsc', '--noEmit']), run('npm', ['run', 'lint']), run('npm', ['run', 'build']),
  ]);
  await check(1, 'npm test', (must) => {
    const [, pass] = /^# pass (\d+)/m.exec(test.out) ?? /ℹ pass (\d+)/.exec(test.out) ?? [];
    must(test.code === 0, `${pass ?? 'all'} tests pass`);
    must(['all3', 'photoBlueprint'].every((f) => fs.existsSync(path.join(root, `src/shared/${f}.test.ts`))), 'all3 and photoBlueprint among them');
  });
  await check(2, 'tsc --noEmit', (must) => must(types.code === 0, types.code ? types.out.split('\n')[0] : 'no type errors'));
  await check(3, 'npm run lint', (must) => must(lint.code === 0, lint.code ? lint.out.split('\n').slice(-3)[0] : 'clean'));
  await check(4, 'npm run build', (must) => must(build.code === 0, build.code ? build.out.split('\n').slice(-5).join(' ') : 'built'));
}

const game = await openGame({ pictures });
const { engine, page, g } = game;
const ui = await screens();
const title = (extra = {}) => ui.draw(ui.TitleOverlay, { hud: game.hud, hasSavedCity: false, ch00: game.spine.ch00, onOpenFerryDesk() {}, ...extra });

await check(5, 'CH 00 lands first, caption after 15 s, Step off faces the actor or the sign', async (must) => {
  must(game.hud.homeTv.channel === 0, 'boots on CH 00');
  must(game.spine.ch00.hudAlpha === 1, 'panels show at first');
  const looks = game.looks;
  await game.advance(5000);
  must(game.looks - looks >= 9, 'the director looks every 500 ms');
  await game.advance(11000);
  must(game.spine.ch00.hudAlpha === 0, 'after 15 s idle the panels are gone');
  const quiet = title();
  const after = quiet.slice(quiet.indexOf('ch00-lower-third'));
  must((quiet.match(/visibility:hidden/g) ?? []).length === 3 && after.includes('ch00-caption') && after.includes('Step off the ferry') && (quiet.match(/Step off the ferry/g) ?? []).length === 1, 'only the caption and Step off the ferry stay');
  const lines = new Set();
  for (let i = 0; i < 40; i++) { await game.advance(2000); lines.add(game.spine.ch00.caption); }
  for (const l of lines) if (l.length > 72 || /\n/.test(l) || !/[.!?…"]$/.test(l)) throw new Error(`caption is not one whole line: ${l}`);
  must(lines.size >= 3, `${lines.size} captions, one whole line each`);
  page.window.dispatchEvent({ type: 'pointermove' });
  await game.advance(600);
  must(game.spine.ch00.hudAlpha === 1, 'moving the mouse brings the panels back');
  let shots = 0;
  for (const id of ['pier-1', 'lighthouse', '14-first', 'mina-shop', 'first-street', 'ch08-fjord', 'plaza']) {
    const p = g.harborPlace(id);
    engine.focusCamera(id, 'nobody', true);
    const want = Math.atan2(p.signX - engine.playerPos.x, p.signZ - engine.playerPos.z);
    if (Math.hypot(engine.playerPos.x - p.spawnX, engine.playerPos.z - p.spawnZ) > 0.1 || angleBetween(engine.playerYaw, want) > 0.05) throw new Error(`Step off at ${p.name} faces the wrong way`);
    shots += 1;
  }
  engine.focusCamera('pier-1', 'ferry', true);
  const ferry = engine.findActorPosition('ferry');
  must(!!ferry && angleBetween(engine.playerYaw, Math.atan2(ferry.x - engine.playerPos.x, ferry.z - engine.playerPos.z)) < 0.05, `Step off faces the ferry, and the sign at ${shots} places`);
  game.spine.ch00.onStepOff();
  game.setPhase('playing');
  for (const id of ['pier-1', '14-first', 'mina-shop', 'first-street', 'ch08-fjord', 'plaza']) {
    engine.focusCamera(id, 'nobody', true);
    await game.advance(2500);
    if (game.look(`5-step-off-${id}`).seen(engine.playerMesh) < 40) throw new Error(`stepping off at ${id}, something hides you from the camera`);
  }
  must(true, 'you can see yourself where you land');
  game.setPhase('title');
});

await check(6, '14 First Street: for lease, pooling, scaffold, sign, open shop', async (must) => {
  const watch = async (name) => { engine.focusCamera('14-first', 'storefront'); game.phase = 'playing'; game.hook.draw(); await game.advance(4500); const s = game.look(name); return s; };
  engine.setHomeTvChannel(0);
  must(game.stage.signText === 'FOR LEASE 0 / 120', 'the sign reads FOR LEASE 0 / 120');
  let s = await watch('6-for-lease');
  must(s.share(engine.stageVisualGroup) > 0.01, `it fills ${pct(s.share(engine.stageVisualGroup))} of the CH 00 picture`);
  const cash = engine.world.cash;
  const stamped = game.spine.stampShopChoice('soup-counter', 'Second Bowl', 30);
  must(stamped.ok && engine.world.cash === cash - 30, '30 credits leave the wallet');
  await game.advance(1000);
  const seen = [game.stage.signText];
  const stages = [game.spine.firstStreet.stage];
  let scaffold = 0;
  for (let day = 1; day <= 8 && game.spine.firstStreet.stage !== 'open'; day++) {
    game.spine.sleepUntilTomorrow();
    await game.advance(600);
    if (stages.at(-1) !== game.spine.firstStreet.stage) { stages.push(game.spine.firstStreet.stage); seen.push(game.stage.signText); await watch(`6-${game.spine.firstStreet.stage}`); }
    scaffold = Math.max(scaffold, game.stage.scaffoldLevel);
  }
  must(scaffold > 0, `scaffolding rises ${scaffold} levels`);
  must(stages.at(-1) === 'open', `it goes ${stages.join(', ')}`);
  await game.advance(7000);
  const shop = [...engine.customPropMeshes.values()].filter((m) => Math.hypot(m.position.x - 3, m.position.z - 7.8) < 1);
  must(shop.length === 1, 'one fraymus-thing-v1 shop stands on the lot');
  s = await watch('6-open-shop');
  must(s.share(shop[0]) > 0.03, `the open shop fills ${pct(s.share(shop[0]))} of the picture`);
  must(!engine.keepReceiptModels.shop14Group.visible, 'the empty storefront is gone');
});

await check(7, 'Sleep to Tomorrow: receipt and counter object', async (must) => {
  game.spine.sleepUntilTomorrow();
  await game.advance(600);
  const r = game.spine.receipt;
  must(!!r && r.receiptLines[1] === 'WHILE YOU WERE GONE', 'the receipt says WHILE YOU WERE GONE');
  must(ui.draw(ui.ReturnReceiptCard, { receipt: r }).includes('WHILE YOU WERE GONE'), 'and it is on the card');
  must(new Set(r.receiptLines).size === r.receiptLines.length, `${r.receiptLines.length} lines, none twice`);
  must(game.stage.counterObject === r.counterObject, `on the counter: ${r.counterObject}`);
  must(page.kept.get('harborblock_first_street_v1').includes('"stage"'), 'the harbor is saved');
  // Away ten days: the harbor lives on for seven at most.
  page.hide(true); page.jump(10 * 1440 * 2500); page.hide(false);
  await game.advance(600);
  must(game.spine.receipt.capped && game.spine.receipt.elapsedMinutes === 7 * 1440, 'ten days away count as seven');
});

await check(8, 'A dropped wallpaper stamps an outpost on CH 08; the photo stays on the device', async (must) => {
  // A small dusk harbor, painted here: sky, hills, two red cabins, water.
  const N = 96;
  const px = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = y < 34 ? [170, 200, 240] : y < 58 ? ((x > 20 && x < 32) || (x > 60 && x < 74)) && y > 40 ? [190, 48, 38] : [92, 104, 96] : [38, 88, 146];
    px.set([...c, 255], (y * N + x) * 4);
  }
  let read = 0;
  globalThis.createImageBitmap = async () => { read += 1; return { width: N, height: N, close() {} }; };
  const make = page.document.createElement;
  page.document.createElement = (tag) => {
    const el = make(tag);
    if (tag === 'canvas') { const get = el.getContext; el.getContext = (k, o) => (o?.willReadFrequently ? { drawImage() {}, getImageData: () => ({ data: px }) } : get.call(el, k)); }
    return el;
  };
  const photo = new File([px], 'wallpaper.png', { type: 'image/png' });
  const before = game.sent.length;
  const got = await game.spine.readPhoto(photo);
  must(got.ok && read === 1, `the desk reads it: ${got.blueprint?.name}`);
  must(await game.spine.stampBlueprint(got.blueprint), 'stamped');
  page.document.createElement = make;
  await game.advance(6000);
  const post = engine.fjord.outpostGroups.get(got.blueprint.id);
  must(!!post, 'the outpost stands on the fjord shore');
  game.setPhase('title');
  engine.setHomeTvChannel(8);
  await game.advance(9000);
  must(title().includes('Stamp a photo here'), 'CH 08 offers the Ferry Desk');
  for (const [name, w, h] of [['8-ch08', 640, 360], ['8-ch08-phone', 270, 480]]) {
    const s = game.look(name, w, h);
    must(s.share(post) > 0.01, `CH 08 shows it (${pct(s.share(post))} of the ${w > h ? 'wide' : 'phone'} picture)`);
  }
  const saved = JSON.stringify([...page.kept.values()]);
  must(game.sent.length === before, 'nothing was sent anywhere');
  must(!/data:image|wallpaper\.png/.test(saved) && saved.length < 400_000, 'only the blueprint is saved, not the photo');
});

await check(9, 'Passport arrival: credits 0, walletCredits 0', async (must) => {
  engine.enterKeepYourReceiptWorld();
  const cash = engine.world.cash;
  engine.buySoupAtMina();
  must(engine.world.cash === cash - 6, 'soup costs 6 credits');
  engine.exitKeepYourReceiptWorld();
  engine.registerApprovedDestination('fraymus_city', 'http://localhost:4000/');
  const trip = engine.departCrossWorldFerry('fraymus_city', 'Rowan');
  must(trip.ok, 'the ferry stamps a pass');
  const pass = g.decodePassport(trip.navigationUrl.slice(trip.navigationUrl.indexOf('#')));
  must(pass.credits === 0 && pass.walletCredits === 0, 'it leaves with credits 0 and walletCredits 0');
  const kr = pass.extras.keepYourReceipt;
  const size = Buffer.byteLength(JSON.stringify(kr));
  must(Object.keys(kr).join() === 'v,face,head,last' && kr.v === 1 && kr.last.length <= 8 && size <= 2200, `with ${kr.last.length} receipts in ${size} bytes`);
  const rich = `#passport=${Buffer.from(JSON.stringify({ format: 'fraymus-passport-v1', id: 'visitor-1', name: 'Islander', from: 'island', hour: 9, credits: 5000, walletCredits: 5000 })).toString('base64url')}`;
  const held = engine.world.cash;
  must(engine.importTravelPacket(rich), 'a pass claiming 5000 credits arrives');
  const last = engine.duetBoardwalk.getSnapshot();
  must(engine.world.cash === held, 'and the wallet does not change');
  must(last.lastImportedDeclaredCredits === 0 && last.lastImportedHolder === 'Islander', 'credits 0, walletCredits 0');
});

await check(11, 'Your wallet is yours: no free money, no refund, and the camera stays above the street', async (must) => {
  game.setPhase('playing');
  engine.enterKeepYourReceiptWorld();
  await game.advance(1000);
  const still = engine.world.cash;
  await game.advance(60_000);
  must(engine.world.cash === still, 'standing still for a minute earns nothing');
  engine.buySoupAtMina();
  must(engine.unlock14FirstStreet().ok, 'down to the basement');
  await game.advance(2000);
  must(engine.camera.position.y < -5, 'the camera is down there too');
  engine.exit14FirstStreetBasement();
  let low = engine.camera.position.y;
  for (let i = 0; i < 40; i++) { await game.advance(50); low = Math.min(low, engine.camera.position.y); }
  must(low > engine.playerPos.y + 1, 'back upstairs it is above the street at once');
  engine.exitKeepYourReceiptWorld();
  must(engine.spendCredits(30), '30 credits spent');
  const left = engine.world.cash;
  page.hide(true); page.hide(false);
  const again = new g.DioramaEngine(page.document.createElement('div'), { onHudUpdate() {} });
  const kept = again.world.cash;
  again.dispose();
  must(kept === left, 'and still spent after a reload, with no Save pressed');
});

if (!args.has('--play')) {
  await check(10, 'Straight to main, no pull request, no workflows', (must) => {
    const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
    must(!fs.existsSync(path.join(root, '.github/workflows')), 'no workflow files');
    must(git('branch', '--show-current') === 'main', 'on main');
    must(git('status', '--porcelain') === '', 'everything is committed');
    must(git('rev-parse', 'HEAD') === git('rev-parse', 'origin/main'), `pushed as ${git('rev-parse', '--short', 'HEAD')}`);
  });
}

if (args.has('--why')) console.log(game.warnings.join('\n'));
for (const [n, state, name, facts] of rows) console.log(`${String(n).padStart(2)} ${state}  ${name}\n         ${facts}`);
const failed = rows.filter((r) => r[1] === 'FAIL').length;
console.log(failed ? `\n${failed} of ${rows.length} failed.` : `\nAll ${rows.length} pass.`);
if (pictures) console.log(`Pictures: ${path.relative(root, pictures)}${game.canvas ? '' : ' (signs are blank: @napi-rs/canvas is not on this machine)'}`);
process.exit(failed ? 1 : 0);
