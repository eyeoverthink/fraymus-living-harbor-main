// Bundles the real game for Node. Only two things are swapped: three's renderer (no graphics card here)
// and React (a small one that runs the same hooks without a page).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, '../..');

const swap = {
  name: 'no-screen',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, (a) => (a.importer.endsWith('no-screen-three') || a.pluginData === 'real' ? undefined : { path: 'no-screen-three', namespace: 'swap' }));
    b.onLoad({ filter: /no-screen-three/, namespace: 'swap' }, () => ({ resolveDir: root, loader: 'js', contents: `
      export * from ${JSON.stringify(path.join(root, 'node_modules/three/build/three.module.js'))};
      import { Texture } from ${JSON.stringify(path.join(root, 'node_modules/three/build/three.module.js'))};
      export class WebGLRenderer {
        constructor() { this.domElement = document.createElement('div'); this.capabilities = { getMaxAnisotropy: () => 1, maxTextureSize: 4096 }; this.shadowMap = {}; this.info = { memory: {}, render: {}, programs: [] }; }
        setSize() {} setPixelRatio() {} getPixelRatio() { return 1; } compile() {} dispose() {} getContext() { return null; } getSize(v) { return v; } setRenderTarget() {} getRenderTarget() { return null; } setAnimationLoop() {} clear() {}
        render(scene, camera) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); this.last = { scene, camera }; }
      }
      export class PMREMGenerator { constructor() {} fromScene() { return { texture: new Texture(), dispose() {} }; } dispose() {} }
    ` }));
    // Vite's file list, written out: the same files the built game carries.
    b.onLoad({ filter: /repoThings\.ts$/ }, (a) => {
      const dir = path.join(root, 'src/things');
      const files = Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [`../things/${f}`, fs.readFileSync(path.join(dir, f), 'utf8')]));
      return { loader: 'ts', contents: fs.readFileSync(a.path, 'utf8').replace(/import\.meta\.glob\([^)]*\)/, JSON.stringify(files)) };
    });
    b.onResolve({ filter: /^react$/ }, () => ({ path: path.join(here, 'hooks.mjs') }));
  },
};

/** The panels around the game, with the real React: drawn to HTML, so a check can read what they say. */
export async function bundleScreens(outfile) {
  await build({
    stdin: {
      contents: `
        import { createElement } from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        export { TitleOverlay } from './src/components/TitleOverlay.tsx';
        export { GameHud } from './src/components/GameHud.tsx';
        export { KeepYourReceiptPanel } from './src/components/KeepYourReceiptPanel.tsx';
        export { BasementScene } from './src/components/BasementScene.tsx';
        export { ReturnReceiptCard } from './src/components/ReturnReceiptCard.tsx';
        export { FerryDeskDrop } from './src/components/FerryDeskDrop.tsx';
        const nothing = () => undefined;
        // Any on...() a panel asks for and the caller did not give does nothing.
        export const draw = (panel, props) => renderToStaticMarkup(createElement((p) => panel(new Proxy(p, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^on[A-Z]/.test(k) ? nothing : undefined) })), props));`,
      resolveDir: root, loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error', jsx: 'automatic',
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  });
  return outfile;
}

export async function bundleGame(outfile) {
  await build({
    stdin: {
      contents: `
        export { DioramaEngine } from './src/game/DioramaEngine.ts';
        export { useHarborSpine } from './src/hooks/useHarborSpine.ts';
        export { mount } from './tools/play/hooks.mjs';
        export * as THREE from 'three';
        export { decodePassport, encodePassport } from './src/game/duetMerger.ts';
        export { harborPlace, FIRST_STREET_STAGE } from './src/shared/harborPlaces.ts';
        export { openThings } from './src/shared/things.ts';`,
      resolveDir: root, loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', outfile, plugins: [swap], logLevel: 'error', jsx: 'automatic',
  });
  return outfile;
}
