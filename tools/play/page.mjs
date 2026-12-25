// Builds the game so it runs from any folder, not only from a site's root: node tools/play/page.mjs <empty folder>
// Used to try a version on a private page. Nothing is published by this script.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { root } from './build.mjs';

const out = path.resolve(process.argv[2] ?? '');
if (!process.argv[2] || (fs.existsSync(out) && fs.readdirSync(out).length)) {
  console.error('Give an empty or new folder: node tools/play/page.mjs ../harbor-page');
  process.exit(1);
}
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', out, '--emptyOutDir'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
const files = fs.readdirSync(path.join(out, 'assets'));
const script = path.join(out, 'assets', files.find((f) => f.endsWith('.js')));
let code = fs.readFileSync(script, 'utf8');
// Pictures are named from the site's root in the code; here they sit beside index.html.
const used = new Set();
code = code.replace(/(["'`])\/((?:characters|src\/assets)\/[^"'`]+)\1/g, (_m, q, file) => { used.add(file); return `${q}${file}${q}`; });
fs.writeFileSync(script, code);
for (const file of used) {
  const to = path.join(out, file);
  if (fs.existsSync(to)) continue;
  const from = [path.join(root, 'public', file), path.join(root, file)].find((f) => fs.existsSync(f));
  if (!from) { console.warn(`missing picture: ${file}`); continue; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}
// Leave out pictures the game never asks for.
const all = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(path.join(dir, e.name)) : [path.join(dir, e.name)]));
for (const top of ['characters', 'src']) {
  const dir = path.join(out, top);
  if (fs.existsSync(dir)) for (const f of all(dir)) if (!used.has(path.relative(out, f).split(path.sep).join('/'))) fs.unlinkSync(f);
}
for (const f of all(out)) console.log(path.relative(out, f), fs.statSync(f).size);
