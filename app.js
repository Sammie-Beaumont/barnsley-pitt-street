import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const [BASE, EX, PR] = await Promise.all(['base.json', 'extra.json', 'prop.json'].map(f => fetch(f).then(r => r.json())));
const B = BASE.b, M = BASE.meta, RG = M.rg, N = M.n, G = M.g, LV = PR.lv;
const BG = '#efeeea', GROUND = '#e8e6e0', PLAIN = '#f3f1ec';
const col = new THREE.Color();
const labs = $('#labs'), L = [];
function pin(cls, html, x, y, z, o) { const el = document.createElement('div'); el.className = 'pin ' + cls; el.innerHTML = html; labs.appendChild(el); const ob = Object.assign({ el, p: new THREE.Vector3(x, z, -y), prio: 5, vis: () => true, max: 1e9, min: 0 }, o || {}); L.push(ob); return ob; }
const S = { view: 'whole', stn: 'major', L: { bld: true, roads: true, parks: true, water: true, rail: true, stops: true, labels: true, ring: true } };
const stage = $('#stage'), cv = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(BG);
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 9000);
scene.add(new THREE.HemisphereLight(0xffffff, 0xc4c7cd, 1.6));
const sun = new THREE.DirectionalLight(0xfff6ea, 1.7); sun.position.set(-40, 70, 30); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 300 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target);
const controls = new OrbitControls(camera, cv);
controls.maxPolarAngle = 1.48; controls.minDistance = 6; controls.maxDistance = 26000; controls.screenSpacePanning = false;
let dirty = true; const redraw = () => { dirty = true; }; controls.addEventListener('change', redraw);
// terrain coarse
const T16 = new Int16Array(Uint8Array.from(atob(BASE.terr), c => c.charCodeAt(0)).buffer);
const TH = new Float32Array(N * N); for (let i = 0; i < N * N; i++) TH[i] = T16[i] / 10;
const FR = PR.fine.R, FS = PR.fine.st, FN = PR.fine.n;
const F16 = new Int16Array(Uint8Array.from(atob(PR.fine.z), c => c.charCodeAt(0)).buffer);
function terH(x, y) {
  if (Math.abs(x) < FR - 1 && Math.abs(y) < FR - 1) { const fx = (x + FR) / FS, fy = (y + FR) / FS, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, g = (a, b) => F16[b * FN + a] / 100; return (g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - ty) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * ty; }
  const fx = (x + RG) / G, fy = (y + RG) / G;
  const i = Math.max(0, Math.min(N - 2, Math.floor(fx))), j = Math.max(0, Math.min(N - 2, Math.floor(fy)));
  const tx = Math.max(0, Math.min(1, fx - i)), ty = Math.max(0, Math.min(1, fy - j));
  const a = TH[j * N + i], b = TH[j * N + i + 1], c = TH[(j + 1) * N + i], d = TH[(j + 1) * N + i + 1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}
function gridGeo(n, step, x0, hfn, skip) {
  const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), cc = new Float32Array(n * n * 3), idx = [];
  const g0 = new THREE.Color(GROUND), b0 = new THREE.Color(BG);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + i * step, y = x0 + j * step;
    pos[k * 3] = x; pos[k * 3 + 1] = hfn(i, j); pos[k * 3 + 2] = -y; uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = j / (n - 1);
    col.copy(g0).lerp(b0, smooth(980, 1260, Math.hypot(x, y))); cc[k * 3] = col.r; cc[k * 3 + 1] = col.g; cc[k * 3 + 2] = col.b;
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (skip && skip(x0 + i * step, x0 + j * step)) continue; const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const terrGeo = gridGeo(N, G, -RG, (i, j) => TH[j * N + i], (x, y) => x >= -FR && x + G <= FR && y >= -FR && y + G <= FR);
const fineGeo = gridGeo(FN, FS, -FR, (i, j) => F16[j * FN + i] / 100);
const world = new THREE.Group(); scene.add(world);
const gmat = new THREE.MeshLambertMaterial({ vertexColors: true });
world.add(new THREE.Mesh(terrGeo, gmat)); const fineM = new THREE.Mesh(fineGeo, gmat); fineM.receiveShadow = true; world.add(fineM);
const loader = new THREE.TextureLoader(); const OV = {};
function overlay(key, order) {
  OV[key] = [];
  for (const [geo, f, lift] of [[terrGeo, 'tex_', 0.3 * order], [fineGeo, 'ltex_', 0.02 * order]]) {
    const tex = loader.load(f + key + '.webp', redraw); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 * order, polygonOffsetUnits: -2 * order }));
    m.position.y = lift; m.renderOrder = order; m.receiveShadow = true; world.add(m); OV[key].push(m);
  }
}
overlay('parks', 1); overlay('water', 2); overlay('roads', 3); overlay('rail', 4);
// surrounding buildings (plain)
let nv = 0; const tris = [];
for (const b of B) for (const poly of b.r) { const c2 = poly[0].map(p => new THREE.Vector2(p[0], p[1])), h2 = poly.slice(1).map(h => h.map(p => new THREE.Vector2(p[0], p[1]))); const t = THREE.ShapeUtils.triangulateShape(c2, h2); tris.push([b, c2, h2, t]); nv += t.length * 3; for (const r of [c2, ...h2]) nv += r.length * 6; }
const P = new Float32Array(nv * 3), NR = new Float32Array(nv * 3), CL = new Float32Array(nv * 3); let o = 0;
const bgc = new THREE.Color(BG);
for (const [b, c2, h2, tri] of tris) {
  let cx = 0, cy = 0; for (const p of c2) { cx += p.x; cy += p.y; } cx /= c2.length; cy /= c2.length;
  col.set(PLAIN).lerp(bgc, smooth(960, 1220, Math.hypot(cx, cy)) * 0.85);
  const put = (x, y, z, nx, ny, nz) => { P[o * 3] = x; P[o * 3 + 1] = z; P[o * 3 + 2] = -y; NR[o * 3] = nx; NR[o * 3 + 1] = nz; NR[o * 3 + 2] = -ny; CL[o * 3] = col.r; CL[o * 3 + 1] = col.g; CL[o * 3 + 2] = col.b; o++; };
  const zb = b.z - 3, zt = b.z + b.h;
  for (const r of [c2, ...h2]) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = (q.y - p.y) / l, ny = -(q.x - p.x) / l;
    put(p.x, p.y, zb, nx, ny, 0); put(q.x, q.y, zb, nx, ny, 0); put(q.x, q.y, zt, nx, ny, 0); put(p.x, p.y, zb, nx, ny, 0); put(q.x, q.y, zt, nx, ny, 0); put(p.x, p.y, zt, nx, ny, 0); }
  const flat = [c2, ...h2].flat();
  for (const t of tri) { let [a, bb, c] = t; const A = flat[a], Bq = flat[bb], C = flat[c]; if ((Bq.x - A.x) * (C.y - A.y) - (C.x - A.x) * (Bq.y - A.y) < 0) [bb, c] = [c, bb]; for (const k of [a, bb, c]) put(flat[k].x, flat[k].y, zt, 0, 0, 1); }
}
const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(P, 3)); bGeo.setAttribute('normal', new THREE.BufferAttribute(NR, 3)); bGeo.setAttribute('color', new THREE.BufferAttribute(CL, 3));
const bMesh = new THREE.Mesh(bGeo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); bMesh.castShadow = bMesh.receiveShadow = true; world.add(bMesh);
const ring = (() => { const pts = []; for (let a = 0; a <= 180; a++) { const t = a / 180 * Math.PI * 2, x = Math.cos(t) * 1000, y = Math.sin(t) * 1000; pts.push(new THREE.Vector3(x, terH(x, y) + 1.5, -y)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x8a919c, dashSize: 14, gapSize: 12, transparent: true, opacity: 0.8 })); l.computeLineDistances(); world.add(l); return l; })();

// ---------- the subject building ----------
const A0 = PR.A, U = PR.u, NN = PR.n;
const XY = (u, v) => [A0[0] + U[0] * u + NN[0] * v, A0[1] + U[1] * u + NN[1] * v];
const V3 = (u, v, z) => { const p = XY(u, v); return new THREE.Vector3(p[0], z, -p[1]); };
function cTex(draw, w, h, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stoneT = cTex((g, w, h) => { g.fillStyle = '#d2c7b3'; g.fillRect(0, 0, w, h); const ch = h / 7; for (let r = 0; r < 7; r++) { let x = -rnd() * 80; while (x < w) { const bw = 60 + rnd() * 90; const k = 0.86 + rnd() * 0.22, s = rnd() < 0.18 ? 0.8 : 1; g.fillStyle = 'rgb(' + [158, 136, 104].map(v => Math.round(v * k * s)).join(',') + ')'; g.fillRect(x + 2, r * ch + 2, bw - 3, ch - 3); x += bw; } } }, 512, 512);
const slateT = cTex((g, w, h) => { g.fillStyle = '#3a3f46'; g.fillRect(0, 0, w, h); const rh = h / 8; for (let r = 0; r < 8; r++) for (let x = (r % 2) * 16 - 16; x < w; x += 32) { const k = 0.85 + rnd() * 0.3; g.fillStyle = 'rgb(' + [82, 88, 98].map(v => Math.round(v * k)).join(',') + ')'; g.fillRect(x + 1, r * rh + 1, 30, rh - 2); } }, 256, 256);
const timberT = cTex((g, w, h) => { for (let r = 0; r < 16; r++) { const k = 0.9 + rnd() * 0.18; g.fillStyle = 'rgb(' + [205, 178, 140].map(v => Math.round(v * k)).join(',') + ')'; g.fillRect(0, r * h / 16, w, h / 16 - 1); } }, 256, 256);
const MAT = {
  stone: new THREE.MeshLambertMaterial({ map: stoneT }), plaster: new THREE.MeshLambertMaterial({ color: '#f1eee8' }), dark: new THREE.MeshLambertMaterial({ color: '#6f6250' }),
  slate: new THREE.MeshLambertMaterial({ map: slateT, side: THREE.DoubleSide }), white: new THREE.MeshLambertMaterial({ color: '#f7f7f5' }), glass: new THREE.MeshLambertMaterial({ color: '#7d8c99' }),
  green: new THREE.MeshLambertMaterial({ color: '#2f5d46' }), black: new THREE.MeshLambertMaterial({ color: '#25282b' }), timber: new THREE.MeshLambertMaterial({ map: timberT }),
  brick: new THREE.MeshLambertMaterial({ color: '#9b5a45' }), felt: new THREE.MeshLambertMaterial({ color: '#8d8f91' }), pave: new THREE.MeshLambertMaterial({ color: '#cfccc4' })
};
const groups = {}; const grp = k => groups[k] || (groups[k] = (() => { const g = new THREE.Group(); world.add(g); return g; })());
// box in local frame: u0..u1, v0..v1, z0..z1 (axis aligned in u/v)
function box(g, mat, u0, u1, v0, v1, z0, z1, uvScale) {
  const geo = new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(z1 - z0), Math.abs(v1 - v0));
  if (uvScale) { const uv = geo.attributes.uv, pa = geo.attributes.position, nm = geo.attributes.normal; for (let i = 0; i < uv.count; i++) { const x = pa.getX(i), y = pa.getY(i), zz = pa.getZ(i), nx = Math.abs(nm.getX(i)), ny = Math.abs(nm.getY(i)); const a = ny > 0.5 ? x : (nx > 0.5 ? zz : x), b = ny > 0.5 ? zz : y; uv.setXY(i, (a + (u0 + u1) / 2 + (v0 + v1) / 2) / 2.2, (b + (z0 + z1) / 2) / 2.2); } }
  const m = new THREE.Mesh(geo, mat); const c = V3((u0 + u1) / 2, (v0 + v1) / 2, (z0 + z1) / 2); m.position.copy(c);
  m.rotation.y = Math.atan2(U[1], U[0]); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
const T = 0.45; // estimated solid stone wall
const FL = [['LG', 'Lower ground', LV.LG, LV.G], ['G', 'Ground', LV.G, LV.F], ['F', 'First', LV.F, LV.S], ['S', 'Second', LV.S, LV.eaves]];
const W = 11.89, DV = 6.0, OFF_U0 = 6.0, OFF_U1 = 11.62, OFF_V1 = 11.62;
// window spec per storey (centres measured from the listing photo; sizes estimated)
const WIN = { LG: [[1.85, 0.9, 2.25], [5.85, 0.9, 2.25]], G: [[1.85, 0.95, 2.75], [5.85, 0.95, 2.75]], F: [[2.0, 0.65, 2.45], [5.8, 0.65, 2.45], [9.65, 0.65, 2.45]], S: [[2.0, 0.7, 2.2], [5.8, 0.7, 2.2], [9.65, 0.7, 2.2]] };
const WW = 1.25;
for (const [k, name, z0, z1] of FL) {
  const g = grp(k);
  // front wall with openings
  const ops = WIN[k].map(w => [w[0] - WW / 2, w[0] + WW / 2, z0 + w[1], z0 + w[2]]);
  if (k === 'G') ops.push([9.97 - 0.6, 9.97 + 0.6, z0, z0 + 2.75]);
  ops.sort((a, b) => a[0] - b[0]);
  let cu = 0; for (const [a, b, s, h] of ops) { box(g, MAT.stone, cu, a, 0, T, z0, z1, 1); box(g, MAT.stone, a, b, 0, T, z0, s, 1); box(g, MAT.stone, a, b, 0, T, h, z1, 1); cu = b;
    box(g, MAT.dark, a - 0.12, b + 0.12, -0.04, 0.1, h, h + 0.32); if (s > z0 + 0.1) box(g, MAT.dark, a - 0.08, b + 0.08, -0.07, 0.12, s - 0.1, s);
    if (s > z0 + 0.1) { box(g, MAT.white, a, b, 0.12, 0.2, s, h); box(g, MAT.glass, a + 0.08, b - 0.08, 0.11, 0.13, s + 0.08, h - 0.08); box(g, MAT.white, (a + b) / 2 - 0.03, (a + b) / 2 + 0.03, 0.1, 0.12, s, h); box(g, MAT.white, a, b, 0.1, 0.12, (s + h) / 2 - 0.04, (s + h) / 2 + 0.04); }
    else { box(g, MAT.green, a + 0.05, b - 0.05, 0.2, 0.26, z0, h - 0.45); box(g, MAT.glass, a + 0.05, b - 0.05, 0.2, 0.24, h - 0.42, h - 0.05); box(g, MAT.dark, a - 0.25, a - 0.05, -0.08, 0.05, z0, h); box(g, MAT.dark, b + 0.05, b + 0.25, -0.08, 0.05, z0, h); box(g, MAT.dark, a - 0.35, b + 0.35, -0.2, 0.05, h, h + 0.25); } }
  box(g, MAT.stone, cu, W, 0, T, z0, z1, 1);
  // west wall (front block), rear wall of west half, party wall, offshoot walls
  box(g, MAT.stone, 0, T, T, DV, z0, z1, 1); box(g, MAT.stone, 0, OFF_U0, DV - T, DV, z0, z1, 1);
  box(g, MAT.stone, W - T, W, T, DV, z0, z1, 1); box(g, MAT.stone, OFF_U1 - T, OFF_U1, DV, OFF_V1, z0, z1, 1);
  box(g, MAT.stone, OFF_U0, OFF_U0 + T, DV - T, OFF_V1, z0, z1, 1); box(g, MAT.stone, OFF_U0, OFF_U1, OFF_V1 - T, OFF_V1, z0, z1, 1);
  // floor slab
  box(g, MAT.plaster, T, W - T, T, DV - T, z0 - 0.25, z0); box(g, MAT.timber, T + 0.01, W - T - 0.01, T + 0.01, DV - T - 0.01, z0, z0 + 0.008);
  box(g, MAT.plaster, OFF_U0 + T, OFF_U1 - T, DV - T, OFF_V1 - T, z0 - 0.25, z0); box(g, MAT.timber, OFF_U0 + T + 0.01, OFF_U1 - T - 0.01, DV - T + 0.01, OFF_V1 - T - 0.01, z0, z0 + 0.008);
}
// rear single-storey part (polygon from the plan; height from LiDAR)
{
  const g = grp('G'), ring = PR.wing; const sh = new THREE.Shape(ring.map(p => { const q = XY(p[0], p[1]); return new THREE.Vector2(q[0], q[1]); }));
  const hgt = LV.wing_roof - LV.G + 0.3; const geo = new THREE.ExtrudeGeometry(sh, { depth: hgt, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, LV.G - 0.3, 0);
  const m = new THREE.Mesh(geo, [MAT.felt, MAT.stone]); m.castShadow = m.receiveShadow = true; g.add(m); groups.wing = m;
}
// roof: front slope rises from the front eaves to a ridge at the rear of the front block; offshoot falls to its rear eaves
{
  const g = grp('roof'), E = LV.eaves, R = LV.ridge, OE = LV.off_eaves;
  const quad = (a, b, c, d, mat) => { const geo = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d]); geo.computeVertexNormals(); const pa = geo.attributes.position, uv = []; for (let i = 0; i < pa.count; i++) uv.push((pa.getX(i) + pa.getZ(i)) / 2, pa.getY(i) / 1.2); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); };
  quad(V3(-0.15, -0.3, E - 0.13), V3(W + 0.02, -0.3, E - 0.13), V3(W + 0.02, DV, R), V3(-0.15, DV, R), MAT.slate);
  quad(V3(OFF_U0 - 0.1, DV, R), V3(OFF_U1, DV, R), V3(OFF_U1, OFF_V1 + 0.25, OE - 0.1), V3(OFF_U0 - 0.1, OFF_V1 + 0.25, OE - 0.1), MAT.slate);
  // gables and rear wall above eaves (stone)
  const tri = (pts) => { const geo = new THREE.BufferGeometry().setFromPoints(pts); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#a58f6d', side: THREE.DoubleSide })); g.add(m); };
  for (const uu of [0.01, W - 0.01]) tri([V3(uu, 0, E), V3(uu, DV, E), V3(uu, DV, R)]);
  tri([V3(0, DV, E), V3(OFF_U0, DV, E), V3(OFF_U0, DV, R)]); tri([V3(0, DV, E), V3(OFF_U0, DV, R), V3(0, DV, R)]);
  for (const uu of [OFF_U0, OFF_U1 - 0.01]) { tri([V3(uu, DV, OE), V3(uu, OFF_V1, OE), V3(uu, DV, R)]); tri([V3(uu, DV, E), V3(uu, DV, R), V3(uu, DV + 0.01, OE)]); }
  box(g, MAT.dark, -0.15, W, DV - 0.15, DV + 0.15, R - 0.05, R + 0.12);
  box(g, MAT.brick, W - 1.0, W - 0.05, DV - 1.9, DV - 0.3, E + 1.5, R + 1.3); box(g, MAT.dark, W - 1.08, W, DV - 1.98, DV - 0.22, R + 1.3, R + 1.42);
  box(g, MAT.black, -0.15, W, -0.42, -0.25, E - 0.25, E - 0.08);
  for (const uu of [3.74, W - 0.15]) box(g, MAT.black, uu - 0.05, uu + 0.05, -0.12, -0.02, LV.pave, E - 0.1);
}
// front area, boundary wall, railings and steps (from the listing photo; positions estimated)
{
  const g = grp('ext'), vb = -3.5;
  box(g, MAT.pave, 0, W, vb + 0.35, 0, LV.area - 0.15, LV.area);
  const gap0 = 9.97 - 0.75, gap1 = 9.97 + 0.75;
  for (const [a, b] of [[0, gap0], [gap1, W]]) { box(g, MAT.stone, a, b, vb, vb + 0.35, LV.area, LV.pave + 1.1, 1); box(g, MAT.dark, a, b, vb - 0.03, vb + 0.38, LV.pave + 1.1, LV.pave + 1.2);
    box(g, MAT.black, a, b, vb + 0.15, vb + 0.2, LV.pave + 2.12, LV.pave + 2.17); for (let x = a + 0.08; x < b; x += 0.14) box(g, MAT.black, x - 0.012, x + 0.012, vb + 0.16, vb + 0.19, LV.pave + 1.2, LV.pave + 2.15); }
  box(g, MAT.stone, -0.35, 0, vb, 0, LV.area, LV.pave + 1.0, 1);
  const nR = 13, rise = (LV.G - LV.pave) / nR, run = (-0.05 - vb) / nR;
  for (let i = 0; i < nR; i++) box(g, MAT.pave, gap0, gap1, vb + i * run, 0, LV.area, LV.pave + (i + 1) * rise);
  for (const x of [gap0 + 0.05, gap1 - 0.05]) box(g, MAT.green, x - 0.025, x + 0.025, vb, 0, LV.G + 0.85, LV.G + 0.9);
}

// ---------- estimated internal layout (no published floor plans) ----------
const EST = {}; // labels per floor
for (const [k, name, z0, z1] of FL) {
  const g = grp(k), top = z1 - (k === 'S' ? 0 : 0.25), h = Math.min(top, z0 + 2.9);
  // partition splitting the front range into two front rooms, with a door gap
  box(g, MAT.plaster, 6.0 - 0.06, 6.0 + 0.06, T, 2.6, z0, h); box(g, MAT.plaster, 6.0 - 0.06, 6.0 + 0.06, 3.5, DV - T, z0, h);
  // stair enclosure wall in the offshoot
  box(g, MAT.plaster, 8.6 - 0.06, 8.6 + 0.06, DV + 0.3, OFF_V1 - T, z0, h);
  if (k !== 'S') { const nR = 17, rise = (z1 - z0) / nR, run = 4.2 / nR; for (let i = 0; i < nR; i++) box(g, MAT.timber, OFF_U0 + T + 0.05, 8.5, DV + 0.6 + i * run, DV + 0.6 + (i + 1) * run, z0 + i * rise, z0 + (i + 1) * rise); }
  EST[k] = [['Front room (est.)', 3.0, 2.6], ['Front room (est.)', 9.0, 2.6], ['Stair (est.)', 7.5, 9.0], ['Rear room (est.)', 10.1, 9.0]];
}
// ---------- car park beside 42 and rear yard (OSM has no car park here; extent and bays estimated) ----------
{
  const g = grp('ext');
  const drape = (u0, u1, v0, v1, mat, lift, step) => { step = step || 1; const nu = Math.max(1, Math.ceil((u1 - u0) / step)), nv = Math.max(1, Math.ceil((v1 - v0) / step)); const pos = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const uu = u0 + (u1 - u0) * i / nu, vv = v0 + (v1 - v0) * j / nv, p = XY(uu, vv); pos.push(p[0], terH(p[0], p[1]) + lift, -p[1]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m); return m; };
  const tarmac = new THREE.MeshLambertMaterial({ color: '#7d8086', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const line = new THREE.MeshBasicMaterial({ color: '#f4f4f0', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const yard = new THREE.MeshLambertMaterial({ color: '#c9c4b8', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  drape(-23.0, -0.4, -3.15, 20, tarmac, 0.06);
  drape(-10.5, -6.5, -7.2, -3.15, tarmac, 0.06, 0.5); // entrance from Pitt Street (dropped kerb)
  // bays: 6 along the west side, 4 along the back (2.4 m x 4.8 m, estimated)
  for (let i = 0; i <= 6; i++) drape(-23.0, -18.2, 1.4 + i * 2.4 - 0.05, 1.4 + i * 2.4 + 0.05, line, 0.09, 0.5);
  drape(-18.25, -18.15, 1.4, 15.8, line, 0.09, 0.5);
  for (let i = 0; i <= 4; i++) drape(-14.0 + i * 2.4 - 0.05, -14.0 + i * 2.4 + 0.05, 15.0, 19.8, line, 0.09, 0.5);
  drape(-14.0, -4.4, 14.95, 15.05, line, 0.09, 0.5);
  // rear yard of 42
  drape(0.0, 12.0, 11.7, 20, yard, 0.05);
  // boundary walls: front wall with railings either side of the entrance, side and rear walls
  const wall = (u0, u1, v0, v1, hgt, rail) => { const p = XY((u0 + u1) / 2, (v0 + v1) / 2), z = terH(p[0], p[1]); box(g, MAT.stone, u0, u1, v0, v1, z - 0.6, z + hgt, 1); if (rail) { const uu = Math.abs(u1 - u0) > Math.abs(v1 - v0); box(g, MAT.black, u0, u1, v0, v1, z + hgt + 0.95, z + hgt + 1.0); const L0 = uu ? u0 : v0, L1 = uu ? u1 : v1; for (let x = L0 + 0.1; x < L1; x += 0.16) uu ? box(g, MAT.black, x - 0.012, x + 0.012, v0 + 0.1, v1 - 0.1, z + hgt, z + hgt + 0.97) : box(g, MAT.black, u0 + 0.1, u1 - 0.1, x - 0.012, x + 0.012, z + hgt, z + hgt + 0.97); } };
  wall(-23.4, -10.5, -3.5, -3.15, 0.9, true); wall(-6.5, -0.35, -3.5, -3.15, 0.9, true);
  wall(-23.4, -23.0, -3.5, 20.3, 1.2); wall(-23.4, 12.3, 20, 20.3, 1.6); wall(12.0, 12.3, 11.6, 20.3, 1.6);
  wall(-0.35, 0.0, 14.0, 20.0, 1.6);
  // a few parked cars as simple blocks (illustrative)
  const carM = [new THREE.MeshLambertMaterial({ color: '#d9dadc' }), new THREE.MeshLambertMaterial({ color: '#3c4048' }), new THREE.MeshLambertMaterial({ color: '#8a9bb0' })];
  for (const [u, v, rot, ci] of [[-20.6, 2.6, 0, 0], [-20.6, 7.4, 0, 1], [-11.6, 17.4, 1, 2]]) { const p = XY(u, v), z = terH(p[0], p[1]); const c = rot ? box(g, carM[ci], u - 0.9, u + 0.9, v - 2.15, v + 2.15, z + 0.15, z + 1.45) : box(g, carM[ci], u - 2.15, u + 2.15, v - 0.9, v + 0.9, z + 0.15, z + 1.45); }
}
// ---------- wider area: motorways, A-roads, rail, parks and water out to the M1 ----------
const WD = await fetch('wide.json').then(r => r.json());
const zPlane = Math.min(...Array.from(TH)) - 1.5;
{
  const pl = new THREE.Mesh(new THREE.CircleGeometry(16000, 64), new THREE.MeshLambertMaterial({ color: BG })); pl.rotation.x = -Math.PI / 2; pl.position.y = zPlane - 0.5; world.add(pl);
  const ribbon = (pts, w, mat, y, ro) => { const pos = []; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2;
      pos.push(x0 + nx, y, -(y0 + ny), x0 - nx, y, -(y0 - ny), x1 + nx, y, -(y1 + ny), x0 - nx, y, -(y0 - ny), x1 - nx, y, -(y1 - ny), x1 + nx, y, -(y1 + ny)); }
    return pos; };
  const merged = (list, mat, ro) => { const pos = list.flat(); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Mesh(geo, mat); m.renderOrder = ro; world.add(m); return m; };
  const polyMesh = (rings, mat, y) => { const geos = []; for (const r of rings) { const sh = new THREE.Shape(r.map(p => new THREE.Vector2(p[0], p[1]))); const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0); geos.push(geo); } const m = new THREE.Group(); for (const gg of geos) m.add(new THREE.Mesh(gg, mat)); world.add(m); return m; };
  const WL = {};
  WL.parks = polyMesh(WD.park, new THREE.MeshBasicMaterial({ color: '#dfe9d6', side: THREE.DoubleSide }), zPlane);
  WL.water = polyMesh(WD.water, new THREE.MeshBasicMaterial({ color: '#d3e2ef', side: THREE.DoubleSide }), zPlane + 0.1);
  const mk = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  WL.rail = merged(WD.rail.map(c => ribbon(c, 9, null, zPlane + 0.3)), mk('#7c8496'), 2);
  const cls = { motorway: ['#4d7cc4', 46], motorway_link: ['#7d9fd4', 16], trunk: ['#c08a4a', 26], trunk_link: ['#d2a878', 12], primary: ['#c9a06a', 22] };
  WL.roads = new THREE.Group(); world.add(WL.roads);
  for (const [h, [c, w]] of Object.entries(cls)) { const m = merged(WD.roads.filter(r => r.h === h).map(r => ribbon(r.c, w, null, zPlane + (h.startsWith('motorway') ? 0.8 : 0.6))), mk(c), 3); WL.roads.add(m); }
  window.__WL = WL;
  // labels: one per main road outside the town centre, motorway junctions, landmarks
  const best = {};
  for (const r of WD.roads) { if (!r.ref || !/^(M1|A61|A628|A635|A633|A629|A637|A616|A6195|A6133)$/.test(r.ref.split(';')[0])) continue; const ref = r.ref.split(';')[0];
    for (let i = 0; i < r.c.length - 1; i++) { const [x, y] = r.c[i], d = Math.hypot(x, y); if (d < 1500 || d > 7000) continue; (best[ref] = best[ref] || []).push([x, y]); } }
  for (const [ref, pts] of Object.entries(best)) { const pick = []; const want = ref === 'M1' ? 3 : 1; pts.sort((a, b) => Math.abs(Math.hypot(...a) - 3500) - Math.abs(Math.hypot(...b) - 3500));
    for (const p of pts) { if (pick.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 3000)) pick.push(p); if (pick.length >= want) break; }
    for (const p of pick) pin(ref === 'M1' ? 'rd mw' : 'rd', '<div class="t">' + esc(ref) + '</div>', p[0], p[1], zPlane + 2, { prio: 3, min: 1800, vis: () => S.L.labels }); }
  const seenJ = new Set();
  for (const j of WD.jn) { if (!j.ref || seenJ.has(j.ref)) continue; seenJ.add(j.ref); pin('jn', '<div class="t"><span class="jr">J' + esc(j.ref) + '</span><span>' + esc(j.n || '') + '</span></div><div class="stem"></div>', j.x, j.y, zPlane + 3, { prio: 2, min: 1800, vis: () => S.L.labels }); }
  for (const w of EX.walk.filter(w => w.kind === 'poi')) pin('lm', '<div class="t">' + esc(w.name.replace(' (Glass Works Square)', '')) + '</div><div class="stem"></div>', w.x, w.y, terH(w.x, w.y) + 6, { prio: 4, min: 250, max: 9000, vis: () => S.L.labels });
}

const subjC = V3(6, 5, LV.G + 4);
sun.target.position.copy(subjC); sun.position.copy(subjC).add(new THREE.Vector3(-45, 70, -35));
// ---------- labels ----------
const SVG_R = '<svg class="sg" viewBox="0 0 16 16" aria-label="National Rail"><rect width="16" height="16" rx="4" fill="#2f3e5c"/><path d="M3 4.4h6.5V2.8L13 5 9.5 7.2V5.6H3zM13 10.4H6.5V8.8L3 11l3.5 2.2v-1.6H13z" fill="#fff"/></svg>';
const SVG_B = '<svg class="sg" viewBox="0 0 16 16" aria-label="Bus"><rect width="16" height="16" rx="4" fill="#1f7a4d"/><path d="M4 3.6h8c.6 0 1 .4 1 1v5.8c0 .4-.2.7-.6.9v1h-1.3v-.9H4.9v.9H3.6v-1c-.4-.2-.6-.5-.6-.9V4.6c0-.6.4-1 1-1zm0 1.3v2.4h8V4.9zm1.3 3.9a.8.8 0 100 1.6.8.8 0 000-1.6zm5.4 0a.8.8 0 100 1.6.8.8 0 000-1.6z" fill="#fff"/></svg>';
{ const p = XY(6, 4); pin('subj', '<div class="t">The building</div><div class="stem"></div>', p[0], p[1], LV.ridge + 3, { prio: 0, min: 140 }); }
const FLAB = {};
for (const [k, name] of FL) { const p = XY(3.2, 3); const nia = PR.nia[k]; FLAB[k] = pin('fl', '<div class="t">' + name + ' floor<b>' + nia.toFixed(1) + ' m² net internal (listing)</b></div>', p[0], p[1], FL.find(f => f[0] === k)[2] + 1.2, { prio: 0, vis: () => S.view === k }); }
{ const c = PR.wing.reduce((a, p) => [a[0] + p[0] / PR.wing.length, a[1] + p[1] / PR.wing.length], [0, 0]); const p = XY(c[0], c[1] + 1); pin('fl', '<div class="t">Rear single-storey part</div>', p[0], p[1], LV.wing_roof + 0.6, { prio: 1, vis: () => S.view === 'G' }); }
{ const p = XY(-12, 8); pin('cp', '<div class="t">Car park (about 10 spaces per the listing; layout estimated)</div><div class="stem"></div>', p[0], p[1], terH(p[0], p[1]) + 3, { prio: 1, max: 160 }); }
{ const p = XY(6, 18.4); pin('cp', '<div class="t">Rear yard (boundary estimated)</div><div class="stem"></div>', p[0], p[1], terH(p[0], p[1]) + 2.2, { prio: 1, max: 160, vis: () => S.view !== 'LG' }); }
for (const [k, name, z0] of FL) for (const [t, uu, vv] of EST[k]) { const p = XY(uu, vv); pin('rm', '<div class="t">' + esc(t) + '</div>', p[0], p[1], z0 + 0.4, { prio: 2, vis: () => S.view === k }); }
for (const s of EX.stops) {
  if (s.k === 'bus') pin('stn minor', '<div class="t">' + SVG_B + '<span>' + esc(s.n) + '</span></div><div class="stem"></div>', s.x, s.y, terH(s.x, s.y) + 3, { prio: 8, max: 900, vis: () => S.L.stops && S.stn === 'all' });
  else pin('stn', '<div class="t">' + (s.k === 'rail' ? SVG_R : SVG_B) + '<span>' + esc(s.k === 'rail' ? s.n : 'Transport Interchange') + '</span></div><div class="stem"></div>', s.x, s.y, terH(s.x, s.y) + 5, { prio: 1, vis: () => S.L.stops });
}
{ const kept = []; for (const a of EX.alabels) { if (Math.hypot(a.x, a.y) > 1050) continue; if (kept.some(k => k.t === a.t && Math.hypot(k.x - a.x, k.y - a.y) < 420)) continue; if (kept.filter(k => k.t === a.t).length >= 2) continue; kept.push(a); }
  for (const a of kept) pin('rd', '<div class="t">' + esc(a.t) + '</div>', a.x, a.y, terH(a.x, a.y) + 2, { prio: 6, max: 2000, vis: () => S.L.labels }); }
for (const s of EX.streets) pin('st', '<div class="t">' + esc(s.t) + '</div>', s.x, s.y, terH(s.x, s.y) + 2, { prio: 7, max: 1100, vis: () => S.L.labels });
pin('ring', '<div class="t">1 km</div>', 0, 1000, terH(0, 1000) + 3, { prio: 9, vis: () => S.L.ring });
const tmp = new THREE.Vector3();
function updateLabels() {
  const Wd = stage.clientWidth, H = stage.clientHeight, camD = camera.position.distanceTo(controls.target); const boxes = [];
  for (const o of L.slice().sort((a, b) => a.prio - b.prio)) {
    let show = o.vis() && camD < o.max + 400 && camD >= o.min;
    if (show) { tmp.copy(o.p).applyMatrix4(camera.matrixWorldInverse); if (tmp.z > -1) show = false; }
    let sx = 0, sy = 0;
    if (show) { tmp.copy(o.p).project(camera); sx = (tmp.x * 0.5 + 0.5) * Wd; sy = (-tmp.y * 0.5 + 0.5) * H; if (sx < -30 || sx > Wd + 30 || sy < -10 || sy > H + 40) show = false; }
    if (show) { const rw = (o.el.querySelector('.t') || o.el).offsetWidth || 20, rect = [sx - rw / 2, sy - 26, sx + rw / 2, sy + 6]; if (o.prio > 1 && boxes.some(b => rect[0] < b[2] && rect[2] > b[0] && rect[1] < b[3] && rect[3] > b[1])) show = false; else boxes.push(rect); }
    o.el.style.display = show ? '' : 'none'; if (show) o.el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)';
  }
}
// ---------- camera / views ----------
let anim = null;
const dirOut = (() => { const v = [-NN[0] * 0.85 - U[0] * 0.45, -NN[1] * 0.85 - U[1] * 0.45]; return Math.atan2(v[0], -v[1]); })();
function camTo(tgt, r, phi, th, dur) {
  const sph = new THREE.Vector3(r * Math.sin(phi) * Math.sin(th), r * Math.cos(phi), r * Math.sin(phi) * Math.cos(th));
  const toPos = tgt.clone().add(sph);
  if (!dur) { controls.target.copy(tgt); camera.position.copy(toPos); controls.update(); redraw(); return; }
  anim = { t0: performance.now(), dur, fp: camera.position.clone(), ft: controls.target.clone(), tp: toPos, tt: tgt.clone() }; redraw();
}
function stepAnim(now) { if (!anim) return false; const k = Math.min(1, (now - anim.t0) / anim.dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; controls.target.lerpVectors(anim.ft, anim.tt, e); camera.position.lerpVectors(anim.fp, anim.tp, e); controls.update(); if (k >= 1) anim = null; return true; }
const narrow = () => stage.clientWidth < 600;
function setView(v, dur) {
  S.view = v; document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const ord = ['LG', 'G', 'F', 'S']; const fi = ord.indexOf(v);
  for (const k of ord) grp(k).visible = fi < 0 || ord.indexOf(k) <= fi;
  grp('roof').visible = v === 'whole';
  if (fi < 0) camTo(subjC, narrow() ? 62 : 46, 1.05, dirOut, dur);
  else { const z = FL[fi][2]; camTo(V3(6, 5, z + 1), narrow() ? 40 : 30, 0.72, dirOut, dur); }
  redraw();
}
function zoomBy(f) { const d = camera.position.clone().sub(controls.target).multiplyScalar(f); d.setLength(Math.min(26000, Math.max(6, d.length()))); anim = { t0: performance.now(), dur: 280, fp: camera.position.clone(), ft: controls.target.clone(), tp: controls.target.clone().add(d), tt: controls.target.clone() }; redraw(); }
// ---------- UI ----------
const LAYERS = [['bld', 'Buildings', '#9aa0a8'], ['roads', 'Roads and paths', '#b9b4a8'], ['parks', 'Parks and green space', '#74c45c'], ['water', 'Water', '#7fb0dc'], ['rail', 'Rail', '#5a6479'], ['stops', 'Stations and stops', '#2f3e5c'], ['labels', 'Labels', '#7a7f84'], ['ring', '1 km ring', '#8a919c']];
$('#layers').innerHTML = LAYERS.map(l => '<label class="chip on" style="--c:' + l[2] + '"><input type="checkbox" data-l="' + l[0] + '" checked><i></i>' + l[1] + '</label>').join('');
$('#layers').querySelectorAll('input').forEach(i => i.addEventListener('change', () => { S.L[i.dataset.l] = i.checked; i.parentNode.classList.toggle('on', i.checked); applyState(); }));
$('#walk').innerHTML = EX.walk.map(w => '<tr><td>' + esc(w.name) + '</td><td class="n">' + w.m + ' m</td><td class="n">' + w.min + ' min</td></tr>').join('');
function applyState() { bMesh.visible = S.L.bld; for (const k of ['roads', 'parks', 'water', 'rail']) OV[k].forEach(m => m.visible = S.L[k]); ring.visible = S.L.ring; if (window.__WL) for (const k of ['roads', 'parks', 'water', 'rail']) window.__WL[k].visible = S.L[k]; redraw(); }
$('#stn').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.stn = b.dataset.t; $('#stn').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); redraw(); }));
document.querySelectorAll('#views button').forEach(b => b.addEventListener('click', () => setView(b.dataset.v, 700)));
$('#reset').onclick = () => setView('whole', 700);
$('#wider').onclick = () => { setView('whole', 0); camTo(new THREE.Vector3(-1800, zPlane, 300), 19000, 0.55, 0.0, 900); };
$('#zin').onclick = () => zoomBy(0.62); $('#zout').onclick = () => zoomBy(1.6);
function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); redraw(); }
new ResizeObserver(resize).observe(stage);
applyState(); resize(); setView('whole', 0);
function frame(now) {
  const a = stepAnim(now);
  if (dirty || a) { dirty = false; const d = camera.position.distanceTo(controls.target); const nr = Math.min(40, Math.max(0.3, d * 0.02)); if (Math.abs(nr - camera.near) > 1e-3 || Math.abs(camera.far - (d * 1.8 + 6000)) > 50) { camera.near = nr; camera.far = d * 1.8 + 6000; camera.updateProjectionMatrix(); } renderer.render(scene, camera); updateLabels(); if (a) dirty = true; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
$('#load').style.display = 'none';
window.__app = { S, setView, camTo, V3, THREE, camera, controls, redraw, ready: true };
setTimeout(() => { window.__ready = true; }, 1500);
