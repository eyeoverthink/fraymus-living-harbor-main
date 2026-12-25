// Takes a picture of the game's own scene without a graphics card: every triangle, its color and texture,
// one sun and one sky. No shadows, reflections or fog, so it shows what stands where, not how pretty it is.
import zlib from 'node:zlib';

const toSrgb = (v) => { const c = Math.max(0, Math.min(1, v)); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); };
const TO_LINEAR = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const SRGB = Uint8Array.from({ length: 4097 }, (_, i) => toSrgb(i / 4096));

export function takePicture(THREE, scene, camera, W = 960, H = 540) {
  camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
  const view = camera.clone(); view.aspect = W / H; view.updateProjectionMatrix();
  const vp = new THREE.Matrix4().multiplyMatrices(view.projectionMatrix, new THREE.Matrix4().copy(camera.matrixWorld).invert());
  const rgb = new Float32Array(W * H * 3), depth = new Float32Array(W * H).fill(Infinity);
  const sky = scene.background?.isColor ? scene.background : new THREE.Color(0x9bd2f5);
  for (let i = 0; i < W * H; i++) { rgb[i * 3] = sky.r; rgb[i * 3 + 1] = sky.g; rgb[i * 3 + 2] = sky.b; }
  const sun = new THREE.Vector3(28, 38, 22).normalize();
  const pixels = new Map();
  const textureOf = (map) => {
    const img = map?.image;
    if (!img?.getContext || !img.width) return null;
    if (!pixels.has(img)) { try { pixels.set(img, { w: img.width, h: img.height, d: img.getContext('2d').getImageData(0, 0, img.width, img.height).data }); } catch { pixels.set(img, null); } }
    return pixels.get(img);
  };
  const late = [];
  const shown = new Map(); // object -> pixels it covers
  const owner = new Int32Array(W * H).fill(-1); const owners = [];
  const v = new THREE.Vector3(), nrm = new THREE.Vector3(), m4 = new THREE.Matrix4(), nm = new THREE.Matrix3();

  const drawMesh = (mesh, material, start, count, world, glass) => {
    const g = mesh.geometry, pos = g.attributes.position, uv = g.attributes.uv, nor = g.attributes.normal, vcol = material.vertexColors ? g.attributes.color : null, idx = g.index;
    if (!pos) return;
    const m = m4.multiplyMatrices(vp, world).elements.slice(); nm.getNormalMatrix(world);
    const col = material.color ?? { r: 1, g: 1, b: 1 }, em = material.emissive, ei = em ? (material.emissiveIntensity ?? 1) : 0;
    const tex = textureOf(material.map); const lit = !material.isMeshBasicMaterial; const alpha = glass ? material.opacity : 1;
    const rx = material.map?.repeat?.x ?? 1, ry = material.map?.repeat?.y ?? 1; const own = owners.push(mesh) - 1;
    const P = [0, 0, 0].map(() => ({ x: 0, y: 0, z: 0, w: 0, u: 0, v: 0, l: 1, r: 1, g: 1, b: 1 }));
    for (let i = start; i + 2 < start + count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const j = idx ? idx.getX(i + k) : i + k; const p = P[k]; v.fromBufferAttribute(pos, j);
        p.x = m[0] * v.x + m[4] * v.y + m[8] * v.z + m[12]; p.y = m[1] * v.x + m[5] * v.y + m[9] * v.z + m[13]; p.w = m[3] * v.x + m[7] * v.y + m[11] * v.z + m[15];
        if (uv) { p.u = uv.getX(j) * rx; p.v = uv.getY(j) * ry; }
        if (vcol) { p.r = vcol.getX(j); p.g = vcol.getY(j); p.b = vcol.getZ(j); }
        if (lit && nor) { nrm.fromBufferAttribute(nor, j).applyMatrix3(nm).normalize(); p.l = 0.5 + 0.15 * nrm.y + 0.75 * Math.max(0, nrm.dot(sun)); }
      }
      let poly = P.map((p) => ({ ...p }));
      if (poly.some((p) => p.w < 0.25)) {
        const out = [];
        for (let k = 0; k < poly.length; k++) {
          const a = poly[k], b = poly[(k + 1) % poly.length];
          if (a.w >= 0.25) out.push(a);
          if (a.w >= 0.25 !== b.w >= 0.25) { const t = (0.25 - a.w) / (b.w - a.w); const c = {}; for (const key in a) c[key] = a[key] + (b[key] - a[key]) * t; out.push(c); }
        }
        poly = out;
      }
      for (let f = 1; f + 1 < poly.length; f++) tri(poly[0], poly[f], poly[f + 1]);
    }
    function tri(a, b, c) {
      const ax = (a.x / a.w * 0.5 + 0.5) * W, ay = (0.5 - a.y / a.w * 0.5) * H, bx = (b.x / b.w * 0.5 + 0.5) * W, by = (0.5 - b.y / b.w * 0.5) * H, cx = (c.x / c.w * 0.5 + 0.5) * W, cy = (0.5 - c.y / c.w * 0.5) * H;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (!area) return;
      if (area > 0 ? material.side === THREE.FrontSide : material.side === THREE.BackSide) return;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      const ia = 1 / a.w, ib = 1 / b.w, ic = 1 / c.w;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const iw = w0 * ia + w1 * ib + w2 * ic, w = 1 / iw, at = y * W + x;
        if (w >= depth[at]) continue;
        const q0 = w0 * ia * w, q1 = w1 * ib * w, q2 = w2 * ic * w;
        let r = col.r, gg = col.g, bb = col.b, al = alpha;
        if (vcol) { r *= q0 * a.r + q1 * b.r + q2 * c.r; gg *= q0 * a.g + q1 * b.g + q2 * c.g; bb *= q0 * a.b + q1 * b.b + q2 * c.b; }
        if (tex) {
          let tu = q0 * a.u + q1 * b.u + q2 * c.u, tv = q0 * a.v + q1 * b.v + q2 * c.v; tu -= Math.floor(tu); tv -= Math.floor(tv);
          const o = (Math.min(tex.h - 1, Math.floor((1 - tv) * tex.h)) * tex.w + Math.min(tex.w - 1, Math.floor(tu * tex.w))) * 4;
          if (tex.d[o + 3] < 20 && (material.transparent || material.alphaTest)) continue;
          r *= TO_LINEAR[tex.d[o]]; gg *= TO_LINEAR[tex.d[o + 1]]; bb *= TO_LINEAR[tex.d[o + 2]]; if (material.transparent) al *= tex.d[o + 3] / 255;
        }
        const l = q0 * a.l + q1 * b.l + q2 * c.l;
        r = r * l + (em ? em.r * ei : 0); gg = gg * l + (em ? em.g * ei : 0); bb = bb * l + (em ? em.b * ei : 0);
        const o = at * 3;
        rgb[o] += (r - rgb[o]) * al; rgb[o + 1] += (gg - rgb[o + 1]) * al; rgb[o + 2] += (bb - rgb[o + 2]) * al;
        if (!glass) { depth[at] = w; owner[at] = own; }
      }
    }
  };
  const visit = (o) => {
    if (!o.visible) return;
    if (o.isMesh && o.geometry) {
      const mats = Array.isArray(o.material) ? o.material : [o.material]; const total = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position?.count ?? 0;
      const groups = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];
      const worlds = o.isInstancedMesh ? Array.from({ length: o.count }, (_, i) => { const w = new THREE.Matrix4(); o.getMatrixAt(i, w); return w.premultiply(o.matrixWorld); }) : [o.matrixWorld];
      for (const w of worlds) for (const gr of groups) {
        const mat = mats[gr.materialIndex ?? 0]; if (!mat || mat.visible === false || mat.opacity === 0) continue;
        const glass = mat.transparent; if (glass) late.push([o, mat, gr.start, gr.count, w]); else drawMesh(o, mat, gr.start, Math.min(gr.count, total), w, false);
      }
    }
    o.children.forEach(visit);
  };
  visit(scene);
  const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  late.sort((p, q) => new THREE.Vector3().setFromMatrixPosition(q[4]).distanceTo(eye) - new THREE.Vector3().setFromMatrixPosition(p[4]).distanceTo(eye));
  for (const [o, mat, s, c, w] of late) drawMesh(o, mat, s, c, w, true);
  for (const i of owner) if (i >= 0) shown.set(owners[i], (shown.get(owners[i]) ?? 0) + 1);
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W * 3; x++) raw[y * (W * 3 + 1) + 1 + x] = SRGB[Math.max(0, Math.min(4096, Math.round(rgb[y * W * 3 + x] * 4096)))];
  // How many pixels of the picture an object (with all its parts) covers.
  const seen = (root) => { let n = 0; root?.traverse((o) => { n += shown.get(o) ?? 0; }); return n; };
  return { png: png(W, H, raw), seen, share: (root) => seen(root) / (W * H) };
}

function png(w, h, raw) {
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]); const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([len, b, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
