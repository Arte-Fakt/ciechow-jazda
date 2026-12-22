// Ciechów in 3D: the simulation stays in game.js (flat x/y in metres); this file only draws it with three.js.
// Game (x, y) -> three (x, height, y). Heading h (canvas angle) -> rotation.y = -h.
import * as THREE from './vendor/three.module.min.js';

const g = window.__game;
let R, scene, camera, hemi, sun, cvs, nearMesh, nearCv, nearCtx, nearTex, maskCv, farMesh;
const NEAR_PX = 1024, NEAR_M = 128;
let view = 0, camYaw = 0, camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), first = true;
const chunks = new Map();            // building meshes per 120 m cell
const carMeshes = new Map(), people = new Map(), matCache = new Map(), bikes = new Map(), proxy = {};
let trees, trunks, lampPoles, lampArms, lampHeads, booths3, ballMeshes = [], fxPool = [], enterMark, posts3 = {};
let avgDt = 0.016, frameN = 0, slow = false, lastG = [0, 0];
let farCv, winMat, plainMat, roofMat, lampHeadMat, postT = 0;
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

const mat = (hex, basic) => { const k = hex + (basic ? 'b' : ''); let m = matCache.get(k);
  if (!m) { m = basic ? new THREE.MeshBasicMaterial({color: hex}) : new THREE.MeshLambertMaterial({color: hex}); matCache.set(k, m); } return m; };
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// ------------------------------------------------------------ real terrain (game/terrain.json, from tools/fetch_terrain.py)
let T = null;
async function loadTerrain() {
  try { T = await (await fetch('terrain.json?v=1')).json(); } catch (e) { T = null; return; }
  let h = Float32Array.from(T.h); const nx = T.nx, ny = T.ny;
  for (let pass = 0; pass < 2; pass++) {             // smooth away trees and roofs that sneak into the elevation data
    const o = new Float32Array(h.length);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = 0, n = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < nx && b < ny) { s += h[b * nx + a]; n++; } }
      o[j * nx + i] = s / n; }
    h = o; }
  const L = g.LAKE;
  if (L) {                                            // flatten a bowl for the lake; the water sits at the lowest shore height
    const nAt = (i, j) => L.n(T.x0 + i * T.step, T.y0 + j * T.step);
    let lv = 1e9; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = nAt(i, j); if (n > 0.9 && n < 1.25) lv = Math.min(lv, h[j * nx + i]); }
    if (lv < 1e8) { L.level = lv;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = nAt(i, j), k = j * nx + i;
        if (n < 1) h[k] = lv - 0.3 - 1.6 * (1 - n);
        else if (n < 1.7) { const t = (n - 1) / 0.7, s = t * t * (3 - 2 * t); h[k] = lv - 0.3 + (Math.max(lv, h[k]) - lv + 0.3) * s; } } } }
  T.h = h;
}
const standAt = (x, y) => (g.LAKE && g.LAKE.level !== undefined && g.onJetty(x, y)) ? g.LAKE.level + 0.45 : hAt(x, y);
export function hAt(x, y) {
  if (!T) return 0;
  let fx = (x - T.x0) / T.step, fy = (y - T.y0) / T.step;
  fx = Math.max(0, Math.min(T.nx - 1.001, fx)); fy = Math.max(0, Math.min(T.ny - 1.001, fy));
  const i = Math.floor(fx), j = Math.floor(fy), ax = fx - i, ay = fy - j, h = T.h, n = T.nx;
  return h[j * n + i] * (1 - ax) * (1 - ay) + h[j * n + i + 1] * ax * (1 - ay) + h[(j + 1) * n + i] * (1 - ax) * ay + h[(j + 1) * n + i + 1] * ax * ay;
}
function groundGeo(size, seg) { const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2); return geo; }
function liftGeo(geo, cx, cy, add) {                 // geometry is centred at 0; vertices follow the terrain around (cx, cy)
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hAt(cx + p.getX(i), cy + p.getZ(i)) + add);
  p.needsUpdate = true; geo.computeBoundingSphere();
}
export async function init() {
  if (g.G3) { g.G3.on = true; cvs.style.display = ''; return g.G3; }
  await loadTerrain();
  cvs = document.createElement('canvas'); cvs.id = 'r3';
  cvs.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block';
  const cv = document.getElementById('cv'); cv.parentNode.insertBefore(cvs, cv);
  R = new THREE.WebGLRenderer({canvas: cvs, antialias: devicePixelRatio < 2, powerPreference: 'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); R.setSize(innerWidth, innerHeight, false);
  addEventListener('resize', () => { R.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 900);
  scene.fog = new THREE.Fog(0xcfe3f2, 110, 330); scene.background = new THREE.Color(0xcfe3f2);
  hemi = new THREE.HemisphereLight(0xe8f2ff, 0x5d6b45, 1.9); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff1d6, 1.7); sun.position.set(-60, 120, -40); scene.add(sun); scene.add(sun.target);
  if (HQ) { R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -70; sc.right = sc.top = 70; sc.near = 10; sc.far = 400; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; }
  buildSky();
  buildGround(); buildMaterials(); buildBuildings(); buildPosts(); buildMisc();
  const api = {on: true, reground: () => { const P = g.P, w = P.maxX - P.minX + 300, h = P.maxY - P.minY + 300, size = Math.max(w, h); g.drawGround3D(farCv.getContext('2d'), (P.minX + P.maxX) / 2, (P.minY + P.maxY) / 2, 4096 / size, 4096, true); farMesh.material.map.needsUpdate = true; lastG = [1e9, 1e9]; }, project, render, cycle, get view() { return view; }, get yaw() { return view === 2 ? -Math.PI / 2 : camYaw; }};
  g.G3 = api; return api;
}
export function off() { if (g.G3) { g.G3.on = false; cvs.style.display = 'none'; } }

// quality: photo textures always; soft shadows and the cloudy sky dome on computers (phones keep it light), switchable in settings
const HQ = window.__hq3 = g.SET.hq ?? !matchMedia('(pointer: coarse)').matches;
let skyDome = null, shadowRecv = null;
function buildSky() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#5f93cf'); gr.addColorStop(0.42, '#a9cbea'); gr.addColorStop(0.5, '#dfeaf3'); gr.addColorStop(1, '#dfeaf3'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 70; i++) { const cx = Math.random() * 1024, cy = 60 + Math.random() * 170, r = 18 + Math.random() * 40;
    for (let j = 0; j < 7; j++) { const rr = r * (0.5 + Math.random() * 0.6), gx = cx + (Math.random() - 0.5) * r * 2.4, gy = cy + (Math.random() - 0.5) * r * 0.5, q = x.createRadialGradient(gx, gy, 0, gx, gy, rr);
      q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(gx - rr, gy - rr, rr * 2, rr * 2); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  skyDome = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), new THREE.MeshBasicMaterial({map: t, side: THREE.BackSide, fog: false, depthWrite: false}));
  skyDome.renderOrder = -10; scene.add(skyDome);
}
function cycle() { view = (view + 1) % 3; first = true; }

// ------------------------------------------------------------ ground: the 2D map drawn into textures
function buildGround() {
  const P = g.P, w = P.maxX - P.minX + 300, h = P.maxY - P.minY + 300, size = Math.max(w, h), px = 4096;
  const cx = (P.minX + P.maxX) / 2, cy = (P.minY + P.maxY) / 2;
  const fc = farCv = document.createElement('canvas'); fc.width = fc.height = px;
  g.drawGround3D(fc.getContext('2d'), cx, cy, px / size, px, true);
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 4;
  const fg = groundGeo(size, 240); liftGeo(fg, cx, cy, 0);
  farMesh = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({map: ft}));
  farMesh.position.set(cx, 0, cy); farMesh.renderOrder = -2; scene.add(farMesh);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshBasicMaterial({color: 0x56703f, depthWrite: false}));
  out.rotation.x = -Math.PI / 2; out.position.set(cx, -0.5, cy); out.renderOrder = -3; scene.add(out);
  nearCv = document.createElement('canvas'); nearCv.width = nearCv.height = NEAR_PX; nearCtx = nearCv.getContext('2d');
  maskCv = document.createElement('canvas'); maskCv.width = maskCv.height = NEAR_PX;
  const m = maskCv.getContext('2d'), e = NEAR_PX * 0.1;
  m.fillStyle = '#fff'; m.fillRect(0, 0, NEAR_PX, NEAR_PX); m.globalCompositeOperation = 'destination-in';
  for (const [x0, y0, x1, y1] of [[0, 0, e, 0], [NEAR_PX, 0, NEAR_PX - e, 0], [0, 0, 0, e], [0, NEAR_PX, 0, NEAR_PX - e]]) {
    const gr = m.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); m.fillStyle = gr; m.fillRect(0, 0, NEAR_PX, NEAR_PX); }
  nearTex = new THREE.CanvasTexture(nearCv); nearTex.colorSpace = THREE.SRGBColorSpace; nearTex.anisotropy = 8;
  nearMesh = new THREE.Mesh(groundGeo(NEAR_M, 64), new THREE.MeshBasicMaterial({map: nearTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4})); nearMesh.renderOrder = -1; scene.add(nearMesh);
  if (HQ) { shadowRecv = new THREE.Mesh(nearMesh.geometry, new THREE.ShadowMaterial({opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6})); shadowRecv.receiveShadow = true; shadowRecv.renderOrder = 0; scene.add(shadowRecv); }
}
function updateNear(cx, cy) {
  const ppm = NEAR_PX / NEAR_M; cx = Math.round(cx * ppm) / ppm; cy = Math.round(cy * ppm) / ppm;
  g.drawGround3D(nearCtx, cx, cy, ppm, NEAR_PX, false);
  nearCtx.setTransform(1, 0, 0, 1, 0, 0); nearCtx.globalCompositeOperation = 'destination-in'; nearCtx.drawImage(maskCv, 0, 0); nearCtx.globalCompositeOperation = 'source-over';
  nearTex.needsUpdate = true; nearMesh.position.set(cx, 0, cy); if (shadowRecv) shadowRecv.position.set(cx, 0, cy); liftGeo(nearMesh.geometry, cx, cy, 0.12);
}

// ------------------------------------------------------------ buildings
const TIMG = {}; function texImg(k, cb) { if (TIMG[k]) return cb(TIMG[k]); const im = new Image(); im.onload = () => { TIMG[k] = im; cb(im); }; im.src = 'tex/' + k + '.jpg'; }
function texCanvas(w, h, f, photo) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c);
  if (photo) texImg(photo, im => { const x = c.getContext('2d'); x.fillStyle = x.createPattern(im, 'repeat'); x.fillRect(0, 0, w, h); x.save(); x.globalAlpha = 1; f(x, w, h, true); x.restore(); t.needsUpdate = true; });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function buildMaterials() {
  // one storey (3 m) x two window bays (6.4 m); the emissive map lights some windows at night
  const win = (lit) => (x, w, h, ph) => {
    if (!ph || lit) { x.fillStyle = lit ? '#000' : '#f4f1ea'; x.fillRect(0, 0, w, h); }
    if (!lit) { x.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 300; i++) x.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, h - 3, w, 3); }
    for (const [ox, on] of [[0, 1], [w / 2, 0]]) {
      const X = ox + w * 0.12, Y = h * 0.22, WW = w * 0.26, HH = h * 0.46;
      if (lit) { if (on) { x.fillStyle = '#ffd88a'; x.fillRect(X, Y, WW, HH); } continue; }
      x.fillStyle = '#d8d2c4'; x.fillRect(X - 3, Y - 3, WW + 6, HH + 6);
      x.fillStyle = '#3d5466'; x.fillRect(X, Y, WW, HH);
      x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(X + 2, Y + 2, WW * 0.4, HH * 0.35);
      x.fillStyle = '#d8d2c4'; x.fillRect(X + WW / 2 - 1.5, Y, 3, HH); x.fillRect(X, Y + HH * 0.4, WW, 3);
      x.fillStyle = '#e9e5dc'; x.fillRect(X - 5, Y + HH + 2, WW + 10, 4);
    } };
  const wt = texCanvas(256, 128, win(false), 'plaster'), we = texCanvas(256, 128, win(true));
  winMat = new THREE.MeshLambertMaterial({map: wt, vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: we, emissiveIntensity: 0});
  const pt = texCanvas(128, 128, (x, w, h, ph) => { if (!ph) { x.fillStyle = '#eeeeee'; x.fillRect(0, 0, w, h); } x.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < 16; i++) x.fillRect(i * 8, 0, 2, h);
    x.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 400; i++) x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }, 'plaster');
  plainMat = new THREE.MeshLambertMaterial({map: pt, vertexColors: true, side: THREE.DoubleSide});
  const rt = texCanvas(512, 512, (x, w, h, ph) => { if (ph) return; x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 8; i++) x.fillRect(0, i * 64, w, 16);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) x.fillRect(j * 128 + (i % 2) * 64, i * 64, 12, 64); }, 'roof');
  roofMat = new THREE.MeshLambertMaterial({map: rt, vertexColors: true, side: THREE.DoubleSide});
}
const WALLS = {house: ['#f3ead8', '#efe2c4', '#e8e4dc', '#f1d9b8', '#dfe4e2', '#f5f0e6', '#e6d3b3', '#d9c8a8'], school: ['#f0d08a'], kindergarten: ['#f6c49a'],
  community: ['#e9dcc0'], church: ['#ece6d6'], chapel: ['#efe8da'], shop: ['#e8e8e4'], retail: ['#dcdcd8'], apartments: ['#e0dbd0'],
  garage: ['#b9b6ae', '#a9a7a0', '#c4bfb2'], farm: ['#a4563f', '#b06a4c', '#cfc6b4', '#9a8f7c'], shed: ['#8b7356', '#9a8a70', '#7d6a52'], industrial: ['#c9c9c4', '#b8bbbd']};
const PLAIN = new Set(['garage', 'farm', 'shed', 'industrial', 'church', 'chapel']);
function wallH(b) {
  const l = Math.max(1, b.l || 1);
  if (b.lb === 'Kościół') return 11; if (b.k === 'chapel') return 4.5;
  if (b.k === 'garage') return 2.7; if (b.k === 'shed') return 2.6; if (b.k === 'farm') return 5; if (b.k === 'industrial') return Math.max(7, l * 4);
  return l * 3 + 0.3;
}
function bParts(b, idx) {
  let hmin = 1e9, hb = 0; { let n0 = 0; for (let i = 0; i < b.p.length; i += 2) { const v = hAt(b.p[i], b.p[i + 1]); hmin = Math.min(hmin, v); hb += v; n0++; } hb /= n0; }
  b.hb3 = hb;
  const parts = bParts0(b, idx);
  for (const k of ['W', 'Pn', 'Rf']) { const a = parts[k].p; for (let i = 1; i < a.length; i += 3) a[i] = a[i] === 0 ? hmin - 0.4 : a[i] + hb; }
  return parts;
}
function bParts0(b, idx) {
  const W = {p: [], u: [], c: []}, Pn = {p: [], u: [], c: []}, Rf = {p: [], u: [], c: []};
  const hsh = (idx * 2654435761 >>> 0) / 4294967296, pal = WALLS[b.k] || WALLS.house, wc = new THREE.Color(pal[Math.floor(hsh * pal.length)]);
  const walls = PLAIN.has(b.k) ? Pn : W, H = wallH(b), p = b.p;
  let n = p.length / 2; if (p[0] === p[p.length - 2] && p[1] === p[p.length - 1]) n--;
  const tri = (T, a, b2, c2, col, uv) => { for (const v of [a, b2, c2]) T.p.push(v[0], v[1], v[2]); for (const q of uv || [[0, 0], [0, 0], [0, 0]]) T.u.push(q[0], q[1]); for (let i = 0; i < 3; i++) T.c.push(col.r, col.g, col.b); };
  const quad = (T, a, b2, c2, d, col, uv) => { tri(T, a, b2, c2, col, uv && [uv[0], uv[1], uv[2]]); tri(T, a, c2, d, col, uv && [uv[0], uv[2], uv[3]]); };
  let run = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, x1 = p[i * 2], y1 = p[i * 2 + 1], x2 = p[j * 2], y2 = p[j * 2 + 1], L = Math.hypot(x2 - x1, y2 - y1); if (L < 0.01) continue;
    const u0 = run / 6.4, u1 = (run + L) / 6.4, v1 = H / 3; run += L;
    quad(walls, [x1, 0, y1], [x2, 0, y2], [x2, H, y2], [x1, H, y1], wc, [[u0, 0], [u1, 0], [u1, v1], [u0, v1]]);
  }
  // roof over the oriented box (like the 2D roofs)
  const r3 = b.r3 || {type: 'flat', col: '#999', o: null}, rc = new THREE.Color(r3.col).lerp(SNOW, g.XMAS ? 0.72 : 0), o = r3.o;
  if (!o || r3.type === 'flat') {
    const pts = []; for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1]));
    const tris = THREE.ShapeUtils.triangulateShape(pts, []);
    for (const t of tris) tri(Rf, [pts[t[0]].x, H + 0.05, pts[t[0]].y], [pts[t[1]].x, H + 0.05, pts[t[1]].y], [pts[t[2]].x, H + 0.05, pts[t[2]].y], rc.clone().multiplyScalar(0.92), t.map(k => [pts[k].x / 4, pts[k].y / 4]));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(Pn, [p[i * 2], H, p[i * 2 + 1]], [p[j * 2], H, p[j * 2 + 1]], [p[j * 2], H + 0.5, p[j * 2 + 1]], [p[i * 2], H + 0.5, p[i * 2 + 1]], wc.clone().multiplyScalar(0.9)); }
    return {W, Pn, Rf, top: H};
  }
  const c = Math.cos(o.a), s = Math.sin(o.a), Wp = (u, v, h) => [u * c - v * s, h, u * s + v * c];
  const e = 0.4, u0 = o.u0 - e, u1 = o.u1 + e, v0 = o.v0 - e, v1 = o.v1 + e, vc = (o.v0 + o.v1) / 2, Wd = o.v1 - o.v0;
  const church = b.lb === 'Kościół';
  const rise = church ? 8 : r3.type === 'mono' ? 1.1 : Math.min(5.5, Math.max(1.2, Wd * 0.38)), Hr = H + rise, Hb = H - 0.15;
  const ruv = (u, v) => [u / 3, v / 3];
  if (r3.type === 'mono') {
    quad(Rf, Wp(u0, v0, Hr), Wp(u1, v0, Hr), Wp(u1, v1, Hb), Wp(u0, v1, Hb), rc, [ruv(u0, v0), ruv(u1, v0), ruv(u1, v1), ruv(u0, v1)]);
    tri(Pn, Wp(o.u0, o.v0, H), Wp(o.u0, o.v1, H), Wp(o.u0, o.v0, Hr - 0.1), wc); tri(Pn, Wp(o.u1, o.v0, H), Wp(o.u1, o.v1, H), Wp(o.u1, o.v0, Hr - 0.1), wc);
  } else if (r3.type === 'gable' || r3.type === 'pyramid' && false) {
    quad(Rf, Wp(u0, v0, Hb), Wp(u1, v0, Hb), Wp(u1, vc, Hr), Wp(u0, vc, Hr), rc, [ruv(u0, 0), ruv(u1, 0), ruv(u1, Wd / 2 + e), ruv(u0, Wd / 2 + e)]);
    quad(Rf, Wp(u0, v1, Hb), Wp(u1, v1, Hb), Wp(u1, vc, Hr), Wp(u0, vc, Hr), rc.clone().multiplyScalar(0.96), [ruv(u0, 0), ruv(u1, 0), ruv(u1, Wd / 2 + e), ruv(u0, Wd / 2 + e)]);
    for (const uu of [o.u0, o.u1]) tri(PLAIN.has(b.k) ? Pn : Pn, Wp(uu, o.v0, H), Wp(uu, o.v1, H), Wp(uu, vc, Hr), wc);
  } else if (r3.type === 'pyramid') {
    const C = Wp((o.u0 + o.u1) / 2, vc, Hr), cs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (let i = 0; i < 4; i++) tri(Rf, Wp(cs[i][0], cs[i][1], Hb), Wp(cs[(i + 1) % 4][0], cs[(i + 1) % 4][1], Hb), C, rc, [ruv(0, 0), ruv(4, 0), ruv(2, 3)]);
  } else {                                           // hip
    const h = Math.min(Wd / 2, (o.u1 - o.u0) / 2 - 0.2), A = Wp(o.u0 + h, vc, Hr), B = Wp(o.u1 - h, vc, Hr);
    quad(Rf, Wp(u0, v0, Hb), Wp(u1, v0, Hb), B, A, rc, [ruv(u0, 0), ruv(u1, 0), ruv(o.u1 - h, Wd / 2), ruv(o.u0 + h, Wd / 2)]);
    quad(Rf, Wp(u0, v1, Hb), Wp(u1, v1, Hb), B, A, rc.clone().multiplyScalar(0.96), [ruv(u0, 0), ruv(u1, 0), ruv(o.u1 - h, Wd / 2), ruv(o.u0 + h, Wd / 2)]);
    tri(Rf, Wp(u0, v0, Hb), Wp(u0, v1, Hb), A, rc.clone().multiplyScalar(0.9), [ruv(0, 0), ruv(Wd, 0), ruv(Wd / 2, h)]);
    tri(Rf, Wp(u1, v0, Hb), Wp(u1, v1, Hb), B, rc.clone().multiplyScalar(0.9), [ruv(0, 0), ruv(Wd, 0), ruv(Wd / 2, h)]);
  }
  let top = Hr;
  if (church) {                                      // bell tower with a spire at one end
    const tw = Math.min(5, Wd * 0.55), tu = o.u0 + tw / 2 + 0.3, TH = H + 13, white = new THREE.Color('#efe9dc'), cop = new THREE.Color('#3f6b5a');
    const cr = [[tu - tw / 2, vc - tw / 2], [tu + tw / 2, vc - tw / 2], [tu + tw / 2, vc + tw / 2], [tu - tw / 2, vc + tw / 2]];
    for (let i = 0; i < 4; i++) { const [a1, b1] = cr[i], [a2, b2] = cr[(i + 1) % 4];
      quad(Pn, Wp(a1, b1, 0), Wp(a2, b2, 0), Wp(a2, b2, TH), Wp(a1, b1, TH), white, [[0, 0], [tw / 6.4, 0], [tw / 6.4, TH / 3], [0, TH / 3]]);
      tri(Rf, Wp(a1, b1, TH), Wp(a2, b2, TH), Wp(tu, vc, TH + 9), cop, [[0, 0], [1, 0], [.5, 3]]); }
    top = TH + 9;
  }
  return {W, Pn, Rf, top};
}
function bufGeom(T) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T.u, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3)); geo.computeVertexNormals(); return geo;
}
const CH = 120;
function buildBuildings() {
  const bs = g.buildings; bs.forEach((b, i) => { b.i3 = i; const k = Math.floor(b.roof.cx[0] / CH) + ',' + Math.floor(b.roof.cx[1] / CH); b.ck3 = k;
    if (!chunks.has(k)) chunks.set(k, {list: [], meshes: [], dead: -1}); chunks.get(k).list.push(b); });
  for (const ch of chunks.values()) rebuildChunk(ch);
  for (const l of g.__labels) { const b = bs.find(q => q.lb === l.text && Math.hypot(q.roof.cx[0] - l.x, q.roof.cx[1] - l.y) < 2); l.h3 = b ? (b.top3 || 6) + 2 : 4; }
}
function rebuildChunk(ch) {
  for (const m of ch.meshes) { scene.remove(m); m.geometry.dispose(); }
  ch.meshes = [];
  const A = {W: {p: [], u: [], c: []}, Pn: {p: [], u: [], c: []}, Rf: {p: [], u: [], c: []}}; let dead = 0;
  for (const b of ch.list) { if (b.destroyed) { dead++; continue; } const q = bParts(b, b.i3); b.top3 = q.top;
    for (const k of ['W', 'Pn', 'Rf']) { A[k].p.push(...q[k].p); A[k].u.push(...q[k].u); A[k].c.push(...q[k].c); } }
  ch.dead = dead;
  for (const [k, m] of [['W', winMat], ['Pn', plainMat], ['Rf', roofMat]]) if (A[k].p.length) { const me = new THREE.Mesh(bufGeom(A[k]), m); me.castShadow = HQ; scene.add(me); ch.meshes.push(me); }
}

// ------------------------------------------------------------ tree models: lumpy leafy crowns (village) and tiered spruces (forest), shaded darker underneath
function mergeGeo(list) {
  const pos = [], nor = [], col = [];
  for (const g0 of list) { const q = g0.index ? g0.toNonIndexed() : g0; q.computeVertexNormals(); const P = q.attributes.position, N = q.attributes.normal, C = q.attributes.color;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(C ? C.getX(i) : 1, C ? C.getY(i) : 1, C ? C.getZ(i) : 1); } }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return out; }
function shadeY(geo, y0, y1, lo) { const P = geo.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const t = Math.max(0, Math.min(1, (P.getY(i) - y0) / (y1 - y0))), v = lo + (1 - lo) * t; c.push(v, v, v); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return geo; }
function jitter(geo, amt, seed) { let s0 = seed; const r = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647 - 0.5, P = geo.attributes.position, seen = new Map();
  for (let i = 0; i < P.count; i++) { const k = P.getX(i).toFixed(3) + P.getY(i).toFixed(3) + P.getZ(i).toFixed(3); let d = seen.get(k); if (!d) seen.set(k, d = [r() * amt, r() * amt, r() * amt]); P.setXYZ(i, P.getX(i) + d[0], P.getY(i) + d[1], P.getZ(i) + d[2]); } return geo; }
function leafyCrown() {                    // 5 overlapping blobs, ~unit radius, centred at 0
  const parts = [[0, 0.1, 0, 0.8], [0.45, -0.15, 0.2, 0.6], [-0.4, -0.1, -0.25, 0.62], [0.1, -0.2, -0.5, 0.55], [-0.15, 0.45, 0.25, 0.55], [0.3, 0.35, -0.2, 0.5]];
  return mergeGeo(parts.map(([x, y, z, r], i) => shadeY(jitter(new THREE.IcosahedronGeometry(r, 1).toNonIndexed(), r * 0.22, 11 + i * 7).translate(x, y, z), -1, 0.9, 0.55))); }
function spruce() {                        // 4 tiers of drooping cones, base at 0, ~2.4 tall at unit size
  const tiers = [[1.0, 1.0, 0.3], [0.8, 0.9, 0.85], [0.58, 0.8, 1.35], [0.34, 0.7, 1.8]];
  return mergeGeo(tiers.map(([r, h, y], i) => shadeY(jitter(new THREE.ConeGeometry(r, h, 9, 1).toNonIndexed(), 0.06, 5 + i * 3).translate(0, y + h / 2, 0), y, y + h, 0.5))); }

// ------------------------------------------------------------ trees, lamps, phone booths (instanced)
function buildPosts() {
  const ps = g.posts, tr = ps.filter(p => p.tree), lp = ps.filter(p => p.lamp), bo = ps.filter(p => p.booth);
  posts3 = {tr, lp, bo};
  const crownG = leafyCrown();
  trees = new THREE.InstancedMesh(crownG, new THREE.MeshLambertMaterial({flatShading: true, vertexColors: true}), Math.max(1, tr.length));
  trees.castShadow = HQ;
  trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.28, 1, 8), mat('#5a3f29'), Math.max(1, tr.length)); trunks.castShadow = HQ;
  tr.forEach((p, i) => trees.setColorAt(i, tmpC.set(i % 3 ? g.TREE_LIGHT[Math.floor(p.tone * 4)] : g.TREE_DARK[Math.floor(p.tone * 4)]).lerp(SNOW, g.XMAS && !g.isXTree(p) ? 0.45 : 0)));
  if (g.XMAS) buildXmasTrees(tr);
  lampPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 6, 6), mat('#4b4f55'), Math.max(1, lp.length));
  lampArms = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), mat('#4b4f55'), Math.max(1, lp.length));
  lampHeadMat = new THREE.MeshBasicMaterial({color: 0x999990});
  lampHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.14, 0.32), lampHeadMat, Math.max(1, lp.length));
  booths3 = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 2.3, 1.0), new THREE.MeshLambertMaterial(), Math.max(1, bo.length));
  bo.forEach((p, i) => booths3.setColorAt(i, tmpC.set({easy: '#3fbf5f', med: '#ffcf1a', hard: '#e0322a'}[p.booth] || '#ffcf1a')));
  for (const m of [trees, trunks, lampPoles, lampArms, lampHeads, booths3]) { m.frustumCulled = false; scene.add(m); }
  buildForest(); buildCemetery();
  updatePosts();
}
const XB = ['#ff3030', '#ffd21a', '#3ad1ff', '#4cff5a', '#ff5ad8', '#ffffff'];
function buildXmasTrees(tr) {                   // baubles and fairy lights on every fourth village tree
  const xs = tr.filter(p => g.isXTree(p) && !p.gone); if (!xs.length) return;
  const N = xs.length * 26, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 4), new THREE.MeshBasicMaterial(), N);
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshPhongMaterial({shininess: 90}), xs.length * 8);
  const star = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({color: '#ffd21a'}), xs.length);
  let n = 0, nb = 0;
  xs.forEach((p, k) => { const R = p.R || 2.5, th = 1.6 + R * 0.5, cy = th + R * 0.75;
    for (let i = 0; i < 26; i++) { const a = i * 0.75, yy = -0.9 + i / 26 * 1.8, rr = Math.sqrt(Math.max(0.05, 1 - yy * yy)) * 1.02;
      setI(bulbs, n, p.x + Math.cos(a) * rr * R, cy + yy * R * 1.15, p.y + Math.sin(a) * rr * R, 0, 1, 1, 1); bulbs.setColorAt(n++, tmpC.set(XB[i % XB.length])); }
    for (let i = 0; i < 8; i++) { const a = i * 2.3 + k, yy = -0.6 + (i % 4) * 0.35, rr = Math.sqrt(1 - yy * yy) * 1.0;
      setI(balls, nb, p.x + Math.cos(a) * rr * R, cy + yy * R * 1.15, p.y + Math.sin(a) * rr * R, 0, 1, 1, 1); balls.setColorAt(nb++, tmpC.set(['#c81818', '#e0b020', '#2850d0', '#c0c0c8'][i % 4])); }
    setI(star, k, p.x, cy + R * 1.2, p.y, 0, 1, 1.3, 1); });
  for (const m of [bulbs, balls, star]) { m.frustumCulled = false; scene.add(m); }
}
function carXmas(grp, c) {                       // a garland of bulbs around the top of the car
  const k = g.K(c); if (k.fly || k.L < 2.6 || k.plane) return;
  grp.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(grp); if (!isFinite(bb.max.y)) return;
  const top = bb.max.y - grp.position.y - 0.02, hl = k.L * 0.36, hw = k.W * 0.42, per = 2 * (2 * hl + 2 * hw), n = Math.max(10, Math.round(per / 0.45));
  const geo = new THREE.SphereGeometry(0.06, 6, 4);
  for (let i = 0; i < n; i++) { let d = i / n * per, u, v;
    if (d < 2 * hl) { u = -hl + d; v = -hw; } else if ((d -= 2 * hl) < 2 * hw) { u = hl; v = -hw + d; } else if ((d -= 2 * hw) < 2 * hl) { u = hl - d; v = hw; } else { d -= 2 * hl; u = -hl; v = hw - d; }
    const b = new THREE.Mesh(geo, mat(XB[i % XB.length], true)); b.position.set(u, top * 0.92, v); grp.add(b); }
  const wr = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 6, 14), mat('#1f6b2a')); wr.position.set(k.L * 0.5 + 0.02, top * 0.55, 0); wr.rotation.y = Math.PI / 2; grp.add(wr);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), mat('#d81e1e')); bow.position.set(k.L * 0.5 + 0.05, top * 0.55 - 0.24, 0); grp.add(bow);
}
function setI(m, i, x, y, z, ry, sx, sy, sz) { tmpP.set(x, y + hAt(x, z), z); tmpQ.setFromAxisAngle(UP, ry); tmpS.set(sx, sy, sz); tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(i, tmpM); }
function updatePosts() {
  const {tr, lp, bo} = posts3;
  tr.forEach((p, i) => { const on = !p.gone && !p.broken ? 1 : 0, R = p.R || 2.5, th = 1.6 + R * 0.5;
    setI(trunks, i, p.x, th / 2, p.y, 0, on, th * on || 1e-4, on);
    setI(trees, i, p.x, th + R * 0.75, p.y, p.tone * 6, R * on || 1e-4, R * 1.15 * on || 1e-4, R * on || 1e-4); });
  lp.forEach((p, i) => { const on = !p.gone && !p.broken ? 1 : 1e-4, a = p.ang || 0, cx = Math.cos(a), cy = Math.sin(a);
    setI(lampPoles, i, p.x, 3, p.y, 0, on, on, on);
    setI(lampArms, i, p.x + cx * 0.8, 5.9, p.y + cy * 0.8, -a, on, on, on);
    setI(lampHeads, i, p.x + cx * 1.5, 5.82, p.y + cy * 1.5, -a, on, on, on); });
  bo.forEach((p, i) => setI(booths3, i, p.x, 1.15, p.y, 0, p.gone ? 1e-4 : 1, p.gone ? 1e-4 : 1, p.gone ? 1e-4 : 1));
  for (const m of [trees, trunks, lampPoles, lampArms, lampHeads, booths3]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}

// ------------------------------------------------------------ forests full of trees, a cemetery full of graves
function inPolyF(p, x, y) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
  if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const rnd3 = (() => { let s = 99173; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
let forestPts = [], forestTrees, forestTrunks, forestAt = [1e9, 1e9];
const FOREST_MAX = 7000;
function buildForest() {
  const P = g.P, M = 350;
  for (const a of g.areas) { if (a.k !== 'forest') continue;
    const [x0, y0, x1, y1] = a.bb, S = 6.5;
    for (let y = Math.max(y0, P.minY - M); y < Math.min(y1, P.maxY + M); y += S) for (let x = Math.max(x0, P.minX - M); x < Math.min(x1, P.maxX + M); x += S) {
      const px = x + (rnd3() - .5) * S * 0.9, py = y + (rnd3() - .5) * S * 0.9;
      if (!inPolyF(a.p, px, py)) continue;
      if (g.BM && g.BM.spot && Math.hypot(px - g.BM.spot.x, py - g.BM.spot.y) < 13) continue;
      if (g.BUNK && g.BUNK.c && Math.hypot(px - g.BUNK.c.x, py - g.BUNK.c.y) < 56) continue; if (g.MB && g.MB.c && Math.abs(px - g.MB.c.x) < g.MB.BX + 6 && Math.abs(py - g.MB.c.y) < g.MB.BY + 6) continue;     // the bunker clearing     // the black-market clearing
      const sf = g.surfaceAt(px, py); if (sf === 'paved' || sf === 'track' || sf === 'water' || g.collideCircle(px, py, 2)) continue;
      forestPts.push([px, py, 2.2 + rnd3() * 1.8, rnd3()]); } }
  const crown = spruce();
  forestTrees = new THREE.InstancedMesh(crown, new THREE.MeshLambertMaterial({flatShading: true, vertexColors: true}), FOREST_MAX); forestTrees.castShadow = HQ;
  forestTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 1, 5), mat('#5e4128'), FOREST_MAX);
  for (const m of [forestTrees, forestTrunks]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
}
function updateForest(a) {
  if (Math.hypot(a.x - forestAt[0], a.y - forestAt[1]) < 30) return; forestAt = [a.x, a.y];
  let n = 0; const R2 = 280 * 280;
  for (const [x, y, R, t] of forestPts) { if (n >= FOREST_MAX) break; if ((x - a.x) ** 2 + (y - a.y) ** 2 > R2) continue;
    const th = 2 + R * 0.6;
    setI(forestTrunks, n, x, th / 2, y, 0, 1, th, 1);
    setI(forestTrees, n, x, th * 0.3, y, t * 6, R, R * 1.5, R);
    forestTrees.setColorAt(n, tmpC.set(['#2f5a26', '#355f2a', '#2a4f22', '#3b6a2c', '#466f2a'][Math.floor(t * 5)]).lerp(SNOW, g.XMAS ? 0.4 : 0));
    n++; }
  forestTrees.count = forestTrunks.count = n;
  forestTrees.instanceMatrix.needsUpdate = forestTrunks.instanceMatrix.needsUpdate = true; if (forestTrees.instanceColor) forestTrees.instanceColor.needsUpdate = true;
}
function buildCemetery() {
  const graves = [];
  for (const a of g.areas) { if (a.k !== 'cemetery') continue;
    let best = 0, ang = 0; for (let i = 0; i + 3 < a.p.length; i += 2) { const dx = a.p[i + 2] - a.p[i], dy = a.p[i + 3] - a.p[i + 1], l = Math.hypot(dx, dy); if (l > best) { best = l; ang = Math.atan2(dy, dx); } }
    const c = Math.cos(ang), s = Math.sin(ang), cx = (a.bb[0] + a.bb[2]) / 2, cy = (a.bb[1] + a.bb[3]) / 2, R = Math.hypot(a.bb[2] - a.bb[0], a.bb[3] - a.bb[1]) / 2;
    for (let v = -R; v < R; v += 3.0) for (let u = -R; u < R; u += 1.7) {          // rows of graves along the longest wall, with paths every few rows
      if (Math.round((v + R) / 3.0) % 4 === 3) continue;
      const x = cx + u * c - v * s, y = cy + u * s + v * c;
      if (!inPolyF(a.p, x, y) || !inPolyF(a.p, x + c * 1.0, y + s * 1.0) || g.collideCircle(x, y, 1.2) || g.surfaceAt(x, y) === 'paved') continue;
      if (rnd3() < 0.12) continue;
      graves.push([x, y, ang + Math.PI / 2, rnd3()]); } }
  const n = Math.max(1, graves.length);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.62), new THREE.MeshLambertMaterial(), n);
  const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.22, 0.8), new THREE.MeshLambertMaterial(), n);
  const crossV = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1.1, 0.09), mat('#d9d4c8'), n), crossH = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.5), mat('#d9d4c8'), n);
  const flower = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), new THREE.MeshLambertMaterial(), n);
  const STONE = ['#8a8a86', '#5d5d5f', '#2e2e30', '#b9b4a8', '#6f6355', '#3c3f44'], FL = ['#e0322a', '#ffcf1a', '#ffffff', '#b65cff', '#ff8a1f'];
  graves.forEach(([x, y, a, t], i) => {
    const hx = Math.cos(a), hy = Math.sin(a), hh = 0.7 + t * 0.6, cross = t > 0.8;
    // headstone at one end of the slab
    const ex = x - hx * 0.95, ey = y - hy * 0.95;
    setI(head, i, ex, hh / 2, ey, -a, 1, cross ? 1e-4 : hh, 1); head.setColorAt(i, tmpC.set(STONE[Math.floor(t * 97) % STONE.length]));
    setI(slab, i, x, 0.11, y, -a, 1, 1, 1); slab.setColorAt(i, tmpC.set(STONE[Math.floor(t * 53) % STONE.length]));
    setI(crossV, i, ex, 0.55, ey, -a, cross ? 1 : 1e-4, cross ? 1 : 1e-4, cross ? 1 : 1e-4); setI(crossH, i, ex, 0.78, ey, -a, cross ? 1 : 1e-4, cross ? 1 : 1e-4, cross ? 1 : 1e-4);
    setI(flower, i, x + hx * 0.3, 0.33, y + hy * 0.3, -a, 1, 1, 1); flower.setColorAt(i, tmpC.set(FL[Math.floor(t * 31) % FL.length]));
  });
  for (const m of [head, slab, crossV, crossH, flower]) { m.count = graves.length; m.frustumCulled = false; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; scene.add(m); }
}

// ------------------------------------------------------------ cars
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const wheelG = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10); wheelG.rotateX(Math.PI / 2);
// ---- realistic-ish vehicles: side silhouettes extruded across the width, glass, wheels with rims, lights, bumpers
const PROFILES = {               // x: -0.5 rear … 0.5 front (times length), y: metres; r = wheel radius
  car:   {r: 0.32, body: [[-.5, .42], [-.5, .72], [-.47, .8], [-.3, .84], [-.24, .86], [-.13, 1.36], [.1, 1.38], [.27, .92], [.46, .82], [.5, .68], [.5, .42]],
          glass: [[-.215, .9], [-.125, 1.31], [.095, 1.33], [.245, .94]], wb: [-.32, .31]},
  suv:   {r: 0.38, body: [[-.5, .5], [-.5, 1.0], [-.49, 1.66], [-.44, 1.76], [.08, 1.77], [.25, 1.12], [.46, 1.02], [.5, .86], [.5, .5]],
          glass: [[-.475, 1.06], [-.465, 1.68], [.07, 1.7], [.225, 1.14]], wb: [-.31, .31]},
  sport: {r: 0.33, body: [[-.5, .4], [-.5, .72], [-.42, .8], [-.25, .85], [-.1, 1.2], [.08, 1.22], [.25, .86], [.48, .68], [.5, .55], [.5, .4]],
          glass: [[-.2, .86], [-.09, 1.16], [.07, 1.18], [.22, .88]], wb: [-.31, .32]},
  racer: {r: 0.34, body: [[-.5, .38], [-.5, .68], [-.3, .76], [-.12, 1.08], [.06, 1.1], [.22, .78], [.5, .56], [.5, .38]],
          glass: [[-.27, .78], [-.11, 1.04], [.05, 1.06], [.19, .8]], wb: [-.31, .32], wing: true},
  roadster: {r: 0.34, body: [[-.5, .36], [-.5, .66], [-.4, .74], [-.22, .82], [-.08, 1.05], [.06, 1.07], [.2, .8], [.42, .6], [.5, .5], [.5, .36]],
          glass: [[-.2, .82], [-.08, 1.02], [.05, 1.04], [.2, .8]], wb: [-.3, .3]},
  bus:   {r: 0.5, body: [[-.5, .45], [-.5, 2.85], [-.48, 3.0], [.48, 3.0], [.5, 2.85], [.5, .45]],
          glass: [[-.495, 1.55], [-.495, 2.65], [.505, 2.65], [.505, 1.0], [.48, 1.0], [.48, 1.55]], wb: [-.3, .32]},
  truck: {r: 0.5, body: [[.17, .65], [.17, 2.75], [.43, 2.75], [.5, 2.3], [.5, .65]], glass: [[.28, 1.75], [.28, 2.6], [.425, 2.6], [.49, 2.25], [.49, 1.75]], wb: [-.33, .36], cargo: true},
  monster: {r: 0.85, body: [[-.5, 1.1], [-.5, 1.55], [-.49, 2.2], [-.42, 2.3], [.08, 2.3], [.24, 1.7], [.47, 1.6], [.5, 1.45], [.5, 1.1]],
          glass: [[-.47, 1.62], [-.46, 2.22], [.07, 2.24], [.215, 1.72]], wb: [-.3, .3]},
};
const geoCache = new Map();
function profileShape(pts, L, r, wb, yb, withArches) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0] * L, pts[0][1]);
  for (const [x, y] of pts.slice(1)) s.lineTo(x * L, y);
  if (withArches) {                                     // along the bottom, front to back, round wheel arches
    const R = r + 0.07, yc = r;
    const minX = Math.min(...pts.map(p => p[0])), maxX = Math.max(...pts.map(p => p[0]));
    for (const w of [...wb].filter(w => w * L - R > minX * L && w * L + R < maxX * L).sort((a, b) => b - a)) { const cx = w * L; s.lineTo(cx + R, yb); s.lineTo(cx + R, yc); s.absarc(cx, yc, R, 0, Math.PI, false); s.lineTo(cx - R, yb); }
  }
  s.closePath(); return s;
}
function extrude(shape, width, bevel) {
  const g2 = new THREE.ExtrudeGeometry(shape, {depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 10});
  g2.translate(0, 0, -(width - 2 * bevel) / 2); return g2;
}
let envDone = false;
function makeEnv() {                // sky reflections for the paint and glass
  if (envDone) return; envDone = true;
  const es = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 32, 16), col = [];
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50;
    const c = y > 0 ? new THREE.Color('#dfeaf5').lerp(new THREE.Color('#6fa3d8'), Math.pow(y, 0.6)) : new THREE.Color('#d8d4c8').lerp(new THREE.Color('#4d5a3a'), Math.min(1, -y * 4)); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  es.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 8), new THREE.MeshBasicMaterial({color: new THREE.Color(6, 5.5, 4.8)})); sunM.position.set(-25, 35, -15); es.add(sunM);
  const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(es, 0.02).texture;
}
const smat = (() => { const C = new Map(); return (hex, o = {}) => { const k = hex + JSON.stringify(o); let m = C.get(k); if (!m) { m = new THREE.MeshStandardMaterial({color: hex, roughness: 0.6, metalness: 0, ...o}); C.set(k, m); } return m; }; })();
const M3 = {
  glass: () => smat('#16202a', {metalness: 0.9, roughness: 0.06}), tyre: () => smat('#141414', {roughness: 0.92}), rim: () => smat('#c9cbcf', {metalness: 1, roughness: 0.22}),
  plastic: () => smat('#1d1e20', {roughness: 0.55}), chrome: () => smat('#e5e7ea', {metalness: 1, roughness: 0.12}), plate: () => smat('#f2f2ee', {roughness: 0.4}),
};
const paint = hex => new THREE.MeshStandardMaterial({color: hex, metalness: 0.55, roughness: 0.28});
function wheel(r, w) {
  const k = 'wh' + r + w; let geos = geoCache.get(k);
  if (!geos) { const t = new THREE.CylinderGeometry(r, r, w, 22); t.rotateX(Math.PI / 2);
    const rim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 14); rim.rotateX(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(r * 0.16, r * 0.16, w + 0.05, 8); hub.rotateX(Math.PI / 2);
    const spoke = new THREE.BoxGeometry(r * 1.1, r * 0.12, w + 0.03); geos = {t, rim, hub, spoke}; geoCache.set(k, geos); }
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(geos.t, M3.tyre()), new THREE.Mesh(geos.rim, M3.rim()), new THREE.Mesh(geos.hub, M3.plastic()));
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(geos.spoke, M3.chrome()); s.rotation.z = i * Math.PI / 3; grp.add(s); }
  return grp;
}
const SNOW = new THREE.Color('#f4f7fa');
function carMesh(c) {
  makeEnv();
  const kind = c.kind === 'roadsterAir' ? 'roadster' : c.kind, k = g.KINDS[kind] || g.K(c), L = k.L, Wd = k.W, [mid, edge, roofc] = g.CAR_COLORS[(c.color | 0) % g.CAR_COLORS.length];
  const grp = new THREE.Group(), body = kind === 'roadster' ? smat('#d0101e', {metalness: 0.75, roughness: 0.15}) : paint(c.cop ? '#f4f4f4' : mid), glass = M3.glass(), dark = M3.plastic();
  grp.userData.body = body; grp.userData.sig = c.kind.replace('Air', '') + (c.color | 0) + (c.cop ? 'p' : ''); grp.userData.wheels = [];
  const add = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); grp.add(me); return me; };
  const two = ['bike', 'escoot', 'kukirin', 'moto', 'ultrabee', 'scooter'].includes(kind);
  if (two) {
    const r = kind === 'moto' ? 0.32 : kind === 'ultrabee' ? 0.36 : kind === 'bike' ? 0.34 : 0.13, wb = L * 0.36;
    for (const sx of [-1, 1]) { const w = wheel(r, kind === 'moto' ? 0.14 : kind === 'ultrabee' ? 0.12 : 0.05); w.position.set(sx * wb, r, 0); grp.add(w); grp.userData.wheels.push([w, r]); }
    if (kind === 'bike') {
      const tube = (x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1), m = add(new THREE.CylinderGeometry(0.025, 0.025, l, 6), body, (x1 + x2) / 2, (y1 + y2) / 2, 0); m.rotation.z = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2; };
      tube(-wb, r, 0, r + 0.05); tube(0, r + 0.05, wb * 0.8, r + 0.5); tube(-wb, r, -0.12, r + 0.55); tube(-0.12, r + 0.55, wb * 0.8, r + 0.5); tube(0, r + 0.05, -0.12, r + 0.55); tube(wb, r, wb * 0.8, r + 0.62);
      add(box(0.24, 0.05, 0.12), dark, -0.14, r + 0.62, 0); add(box(0.05, 0.05, 0.56), dark, wb * 0.8, r + 0.66, 0);
    } else if (kind === 'ultrabee') {                  // electric dirt bike: battery block, long seat, tall forks, high fenders
      add(box(0.42, 0.36, 0.24), smat('#2a2d31'), 0.02, 0.72, 0); add(box(0.55, 0.16, 0.22), body, 0.05, 0.98, 0);
      add(box(0.62, 0.08, 0.2), dark, -0.3, 1.04, 0); add(box(0.5, 0.05, 0.16), body, -0.62, 0.98, 0);
      for (const z of [-0.08, 0.08]) { const f = add(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), M3.chrome(), wb * 0.88, 0.72, z); f.rotation.z = 0.35; }
      add(box(0.36, 0.04, 0.14), body, wb * 1.0, 0.6, 0); add(box(0.05, 0.05, 0.72), dark, wb * 0.72, 1.16, 0);
      add(box(0.04, 0.2, 0.22), smat('#f2f2f2'), wb * 0.86, 1.0, 0); add(box(0.06, 0.08, 0.1), smat('#fff6d0', {emissive: '#fff6d0', emissiveIntensity: 0.6}), wb * 0.9, 0.98, 0);
      const sw = add(box(0.62, 0.05, 0.06), dark, -0.38, 0.48, 0.12); sw.rotation.z = 0.25;
    } else if (kind === 'moto') {
      add(box(L * 0.5, 0.34, 0.3), body, 0.05, 0.62, 0); add(box(L * 0.3, 0.12, 0.28), dark, -0.25, 0.86, 0); add(box(0.3, 0.26, 0.26), M3.chrome(), 0.05, 0.4, 0);
      add(box(0.06, 0.06, 0.7), M3.chrome(), wb * 0.85, 1.0, 0); add(box(0.08, 0.14, 0.14), smat('#fff6d0', {emissive: '#fff6d0', emissiveIntensity: 0.6}), L * 0.48, 0.85, 0);
    } else {                                           // e-scooters
      add(box(L * 0.75, 0.06, 0.16), body, 0, r + 0.06, 0);
      const st = add(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8), body, wb * 0.95, r + 0.55, 0); st.rotation.z = -0.12;
      add(box(0.05, 0.05, 0.52), dark, wb * 1.0, r + 1.07, 0);
    }
    grp.userData.rider = true; return grp;
  }
  if (k.plane) {                                   // aircraft from the same outlines as the 2D drawing
    const S = g.PSHAPE[kind], cols = S.col, paint = smat(cols[0], {metalness: 0.4, roughness: 0.35}), acc = smat(cols[1], {metalness: 0.3, roughness: 0.4});
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(S.fw * 0.3, S.fw / 2, S.nose * 0.6 - S.tailX * 0.85, 16), paint); fus.rotation.z = Math.PI / 2;
    const fl = S.nose * 0.6 - S.tailX * 0.85, fy = S.fw / 2 + 0.6; fus.position.set(S.nose * 0.6 - fl / 2, fy, 0); grp.add(fus);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(S.fw / 2, S.nose * 0.4, 16), paint); nose.rotation.z = -Math.PI / 2; nose.position.set(S.nose * 0.8, fy, 0); grp.add(nose);
    const cp = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(S.nose * 0.14, S.fw * 0.3, S.fw * 0.3), glass); cp.position.set(S.nose * 0.62, fy + S.fw * 0.38, 0); grp.add(cp);
    const flat = (pts, y, m, thick) => { const sh = new THREE.Shape(); pts.forEach(([x, z], i) => i ? sh.lineTo(x, z) : sh.moveTo(x, z));
      const geo = new THREE.ExtrudeGeometry(sh, {depth: thick, bevelEnabled: false}); geo.rotateX(Math.PI / 2); const me = new THREE.Mesh(geo, m); me.position.y = y + thick / 2; grp.add(me); };
    const mir = pts => pts.map(([x, y]) => [x, -y]);
    const wy = S.high ? fy + S.fw / 2 : fy - S.fw * 0.2;
    flat(S.wing, wy, paint, kind === 'b2' ? 0.8 : 0.18); flat(mir(S.wing), wy, paint, kind === 'b2' ? 0.8 : 0.18); if (S.stab.length) { flat(S.stab, fy, paint, 0.1); flat(mir(S.stab), fy, paint, 0.1); }
    const fin = (z, tilt) => { const sh = new THREE.Shape(); sh.moveTo(S.tailX * 0.65, 0); sh.lineTo(S.tailX * 0.95, S.fin); sh.lineTo(S.tailX * 1.05, S.fin); sh.lineTo(S.tailX, 0);
      const geo = new THREE.ExtrudeGeometry(sh, {depth: 0.15, bevelEnabled: false}); const me = new THREE.Mesh(geo, acc); me.position.set(0, fy, z); me.rotation.x = tilt; grp.add(me); };
    if (S.twin) { fin(-S.fw * 0.42, -0.35); fin(S.fw * 0.42, 0.35); } else if (S.fin) fin(-0.07, 0);
    for (const [x, z] of S.eng || []) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 3.6, 14), smat('#b8bcc2', {metalness: 0.6, roughness: 0.3})); e.rotation.z = Math.PI / 2; e.position.set(x, wy - 1.0, z); grp.add(e); }
    if (k.gun === 'rocket') for (const z of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), smat('#c03a2a')); m.rotation.z = Math.PI / 2; m.position.set(-1, wy - 0.25, z * S.wing[1][1] * 0.6); grp.add(m); }
    const gear = new THREE.Group(); for (const [x, z] of [[S.nose * 0.6, 0], [-1, S.fw * 0.9], [-1, -S.fw * 0.9]]) { const st = new THREE.Mesh(box(0.15, fy - 0.3, 0.15), dark); st.position.set(x, (fy - 0.3) / 2 + 0.3, z); gear.add(st);
      const w = wheel(0.3, 0.2); w.position.set(x, 0.3, z); gear.add(w); } grp.add(gear); grp.userData.gear = gear;
    if (kind === 'sr70') {                         // gingerbread livery: icing stripes, reindeer antlers and a red nose
      const ice = smat('#fff6e8', {roughness: 0.5}), ant = smat('#7a4a22', {roughness: 0.8});
      for (let x = S.tailX * 0.7; x < S.nose * 0.5; x += 2.2) { const r = new THREE.Mesh(new THREE.TorusGeometry(S.fw * 0.42, 0.09, 6, 16), ice); r.rotation.y = Math.PI / 2; r.position.set(x, fy, 0); grp.add(r); }
      const rn = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), smat('#e01818', {emissive: '#ff2020', emissiveIntensity: 0.6})); rn.position.set(S.nose + 0.1, fy, 0); grp.add(rn);
      for (const sz of [-1, 1]) { const base = new THREE.Vector3(S.nose * 0.5, fy + S.fw * 0.45, sz * 0.7);
        const seg = (a, b) => { const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, d.length(), 6), ant); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); grp.add(m); };
        const t1 = base.clone().add(new THREE.Vector3(-0.8, 2.4, sz * 1.0)); seg(base, t1); seg(t1, t1.clone().add(new THREE.Vector3(-1.2, 1.2, sz * 0.4))); seg(t1, t1.clone().add(new THREE.Vector3(0.9, 1.1, sz * 0.2))); }
    }
    grp.userData.flame = new THREE.Mesh(new THREE.ConeGeometry(S.fw * 0.25, S.fw * 1.4, 10), new THREE.MeshBasicMaterial({color: 0xffa040, transparent: true, opacity: 0.8}));
    grp.userData.flame.rotation.z = Math.PI / 2; grp.userData.flame.position.set(S.tailX - S.fw * 0.6, fy, 0); grp.add(grp.userData.flame);
    grp.userData.body = paint; return grp;
  }
  if (k.fly) {
    add(new THREE.SphereGeometry(1, 16, 12).scale(L * 0.3, 1.0, Wd * 0.42), body, L * 0.05, 1.3, 0);
    add(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(L * 0.16, 0.7, Wd * 0.36), glass, L * 0.2, 1.4, 0);
    add(box(L * 0.5, 0.22, 0.25), body, -L * 0.4, 1.5, 0); add(box(0.2, 0.9, 0.08), body, -L * 0.62, 1.9, 0);
    for (const sz of [-1, 1]) add(box(L * 0.45, 0.06, 0.06), dark, 0, 0.15, sz * Wd * 0.35);
    if (kind === 'apache') { add(box(0.9, 0.12, Wd * 1.6), dark, -0.2, 1.1, 0); for (const z of [-1, 1]) for (const zz of [0.55, 0.85]) { const r = add(new THREE.CylinderGeometry(0.14, 0.14, 1.6, 8), smat('#c03a2a'), -0.1, 0.95, z * Wd * zz); r.rotation.z = Math.PI / 2; }
      const gun = add(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), dark, L * 0.3, 0.55, 0); gun.rotation.z = Math.PI / 2; }
    grp.userData.rotor = add(box(L * 1.1, 0.04, 0.3), dark, 0, 2.3, 0); return grp;
  }
  if (kind === 'tractor') {
    add(box(L * 0.55, 0.85, Wd * 0.5), body, L * 0.18, 1.05, 0); add(box(0.08, 0.6, Wd * 0.45), M3.chrome(), L * 0.46, 1.0, 0);
    add(box(L * 0.36, 1.25, Wd * 0.72), glass, -L * 0.18, 1.85, 0); add(box(L * 0.4, 0.08, Wd * 0.82), body, -L * 0.18, 2.52, 0);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), dark, L * 0.3, 1.9, -Wd * 0.15);
    for (const sd of [-1, 1]) { const b = wheel(0.78, 0.45); b.position.set(-L * 0.22, 0.78, sd * Wd * 0.45); grp.add(b); grp.userData.wheels.push([b, 0.78]);
      const f = wheel(0.42, 0.25); f.position.set(L * 0.32, 0.42, sd * Wd * 0.4); grp.add(f); grp.userData.wheels.push([f, 0.42]); }
    return grp;
  }
  if (kind === 'ratte') {
    const olive = smat('#4d5a32', {roughness: 0.8});
    add(box(L, 4.2, Wd * 0.55), olive, 0, 3.4, 0); add(box(L * 0.35, 3, Wd * 0.5), olive, -L * 0.02, 7, 0); add(box(L * 0.14, 2.2, Wd * 0.3), olive, -L * 0.36, 6.2, 0);
    for (const z of [-0.8, 0.8]) { const gun = add(new THREE.CylinderGeometry(0.35, 0.45, 16, 12), dark, L * 0.17 + 8, 7.4, z); gun.rotation.z = Math.PI / 2; }
    for (const sd of [-1, 1]) for (const tr of [0.36, 0.13]) { add(box(L * 1.01, 2.8, 3), smat('#2a2a26', {roughness: 0.9}), 0, 1.4, sd * Wd * tr);
      for (let i = 0; i < 8; i++) { const w = wheel(1.1, 3.1); w.position.set(-L * 0.42 + i * L * 0.12, 1.1, sd * Wd * tr); grp.add(w); grp.userData.wheels.push([w, 1.1]); } }
    return grp;
  }
  if (kind === 'tank' || kind === 'arty') {
    const olive = smat('#4d5a32', {roughness: 0.8});
    add(box(L, 0.9, Wd * 0.72), olive, 0, 0.95, 0); add(box(L * 0.5, 0.6, Wd * 0.6), olive, -L * 0.05, 1.7, 0);
    const gun = add(new THREE.CylinderGeometry(0.11, 0.13, L * 0.7, 10), dark, L * 0.35, 1.75, 0); gun.rotation.z = Math.PI / 2;
    for (const sd of [-1, 1]) { add(box(L * 1.02, 0.75, 0.55), smat('#2a2a26', {roughness: 0.9}), 0, 0.42, sd * Wd * 0.42);
      for (let i = 0; i < 6; i++) { const w = wheel(0.3, 0.6); w.position.set(-L * 0.4 + i * L * 0.16, 0.32, sd * Wd * 0.42); grp.add(w); grp.userData.wheels.push([w, 0.3]); } }
    return grp;
  }
  if (kind === 'kart') {                            // go-kart: low tray, side pods, nose, seat, steering wheel, fat tyres
    const r = 0.17; add(box(L * 0.85, 0.06, Wd * 0.62), dark, 0, 0.12, 0); add(box(L * 0.32, 0.14, Wd * 0.5), body, L * 0.36, 0.2, 0);
    for (const z of [-1, 1]) add(box(L * 0.45, 0.14, 0.14), body, 0, 0.2, z * Wd * 0.38);
    add(box(0.12, 0.24, Wd * 0.85), smat('#1c1c1c'), -L * 0.49, 0.2, 0); add(box(0.3, 0.32, 0.42), dark, -0.25, 0.32, 0);
    const sw = add(new THREE.TorusGeometry(0.13, 0.02, 6, 14), dark, 0.32, 0.55, 0); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.5;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = wheel(r, sx < 0 ? 0.26 : 0.2); w.position.set(sx * L * 0.36, r, sz * (Wd / 2 - 0.12)); grp.add(w); grp.userData.wheels.push([w, r]); }
    grp.userData.rider = true; return grp;
  }
  if (kind === 'quad') {
    const r = 0.33; add(box(L * 0.7, 0.35, Wd * 0.55), body, 0, 0.6, 0); add(box(L * 0.3, 0.14, Wd * 0.42), dark, -0.15, 0.85, 0);
    add(box(L * 0.3, 0.12, Wd * 0.9), body, L * 0.33, 0.75, 0); add(box(L * 0.3, 0.12, Wd * 0.9), body, -L * 0.33, 0.75, 0); add(box(0.05, 0.05, Wd * 0.8), dark, L * 0.22, 1.05, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = wheel(r, 0.3); w.position.set(sx * L * 0.33, r, sz * (Wd / 2 - 0.15)); grp.add(w); grp.userData.wheels.push([w, r]); }
    grp.userData.rider = true; return grp;
  }
  const P = PROFILES[kind === 'milj' ? 'suv' : kind] || PROFILES.car, r = P.r * (kind === 'monster' ? 1 : 1), yb = P.r * (kind === 'monster' ? 1.2 : 0.85);
  const key = kind + L + Wd;
  let G2 = geoCache.get(key);
  if (!G2) {
    const bodyS = profileShape(P.body.map(([x, y]) => [x, y]), L, r, P.wb, P.body[0][1], true);
    const gW = P.cargo ? Wd : Wd + 0.02;
    G2 = {body: extrude(bodyS, Wd, 0.07), glass: extrude(profileShape(P.glass, L, r, P.wb, 0, false), gW, 0.0)};
    if (P.cargo) { const cs = new THREE.Shape(); cs.moveTo(-.5 * L, .95); cs.lineTo(.15 * L, .95); cs.lineTo(.15 * L, 3.2); cs.lineTo(-.5 * L, 3.2); cs.closePath(); G2.cargo = extrude(cs, Wd + 0.1, 0.04); }
    geoCache.set(key, G2);
  }
  add(G2.body, body, 0, 0, 0); add(G2.glass, glass, 0, 0, 0);
  if (G2.cargo) { add(G2.cargo, smat(c.cop ? '#f4f4f4' : '#e8e6e0', {roughness: 0.5}), 0, 0, 0); add(box(L * 0.7, 0.25, Wd * 0.9), dark, -L * 0.17, 0.8, 0); }
  // B-pillars and door lines on cars
  if (!['bus', 'truck'].includes(kind)) {
    const gl = P.glass, xm = (gl[1][0] + gl[2][0]) / 2 * L, ym = (gl[0][1] + gl[1][1]) / 2;
    add(box(0.09, (gl[1][1] - gl[0][1]) * 0.95, Wd + 0.04), body, xm - 0.05, ym, 0);
  }
  // bumpers, grille, lights, plates, mirrors
  const fx = P.body.reduce((m, p) => Math.max(m, p[0]), -1) * L, rx = P.cargo ? -0.5 * L : P.body.reduce((m, p) => Math.min(m, p[0]), 1) * L, hb = P.body[0][1];
  const bumpH = kind === 'bus' || kind === 'truck' ? 0.35 : 0.2;
  add(box(0.12, bumpH, Wd * 0.98), dark, fx + 0.02, hb + bumpH / 2, 0); add(box(0.12, bumpH, Wd * 0.98), dark, rx - 0.02, hb + bumpH / 2, 0);
  const lh = hb + bumpH + 0.12;
  add(box(0.04, 0.16, Wd * 0.34), smat('#0d0d0d', {metalness: 0.6, roughness: 0.3}), fx + 0.02, lh, 0);
  add(box(0.03, 0.11, 0.5), M3.plate(), fx + 0.08, hb + bumpH / 2, 0); add(box(0.03, 0.11, 0.5), M3.plate(), rx - 0.08, hb + bumpH + 0.15, 0);
  const headM = new THREE.MeshStandardMaterial({color: '#fffbe8', emissive: '#fff3c4', emissiveIntensity: 0.1, metalness: 0.3, roughness: 0.1});
  const tailM = new THREE.MeshStandardMaterial({color: '#7a0d0d', emissive: '#ff1a10', emissiveIntensity: 0.15, roughness: 0.3});
  grp.userData.head = [add(box(0.05, 0.14, 0.34), headM, fx + 0.01, lh, -Wd * 0.33), add(box(0.05, 0.14, 0.34), headM, fx + 0.01, lh, Wd * 0.33)];
  grp.userData.tail = [add(box(0.05, 0.14, 0.32), tailM, rx - 0.01, lh + 0.05, -Wd * 0.34), add(box(0.05, 0.14, 0.32), tailM, rx - 0.01, lh + 0.05, Wd * 0.34)];
  grp.userData.headM = headM; grp.userData.tailM = tailM;
  if (!['bus', 'truck'].includes(kind)) { const gm = P.glass[P.glass.length - 1]; for (const sz of [-1, 1]) add(box(0.14, 0.1, 0.16), body, gm[0] * L - 0.05, gm[1] + 0.02, sz * (Wd / 2 + 0.1)); }
  if (P.wing) { add(box(0.35, 0.05, Wd * 0.95), dark, rx + 0.25, 1.02, 0); for (const sz of [-1, 1]) add(box(0.12, 0.3, 0.05), dark, rx + 0.28, 0.86, sz * Wd * 0.35); }
  if (c.cop) {
    add(box(L * 0.62, 0.2, Wd + 0.03), smat('#1d3f8f', {metalness: 0.4, roughness: 0.3}), 0.02 * L, hb + 0.38, 0);
    const roofY = Math.max(...P.body.map(p => p[1])); const lb = add(box(0.3, 0.13, Wd * 0.72), new THREE.MeshBasicMaterial({color: '#3d7bff'}), -0.05, roofY + 0.1, 0); grp.userData.bar = lb;
  }
  if (kind === 'bus') add(box(0.06, 0.4, Wd * 0.7), smat('#111', {emissive: '#ffb020', emissiveIntensity: 0.5}), fx + 0.03, 2.75, 0);   // destination sign
  if (kind === 'roadster') {                       // Tesla extras: LED strips, black roof, glowing underbody
    add(box(0.05, 0.05, Wd * 0.8), new THREE.MeshBasicMaterial({color: '#e8f6ff'}), fx + 0.01, lh + 0.12, 0);
    add(box(0.05, 0.06, Wd * 0.92), new THREE.MeshBasicMaterial({color: '#ff1a2a'}), rx - 0.01, lh + 0.1, 0);
    add(box(L * 0.3, 0.03, Wd * 0.75), smat('#06080c', {metalness: 0.9, roughness: 0.05}), -0.01 * L, 1.07, 0);
    add(box(L * 0.9, 0.02, Wd * 0.95), new THREE.MeshBasicMaterial({color: '#28c8ff', transparent: true, opacity: 0.55}), 0, 0.12, 0);
    const ug = new THREE.PointLight(0x28c8ff, 1.6, 6); ug.position.set(0, 0.2, 0); grp.add(ug);
  }
  if (kind === 'roadster') {                       // wheel flames for flying
    const fl = new THREE.Group(), fm = new THREE.MeshBasicMaterial({color: 0xffa030, transparent: true, opacity: 0.85}), fc = new THREE.MeshBasicMaterial({color: 0xfff0a0, transparent: true, opacity: 0.9});
    for (const w of P.wb) for (const sz of [-1, 1]) { const o = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 10), fm); o.rotation.x = Math.PI; o.position.set(w * L, -0.5, sz * (Wd / 2 - 0.15)); fl.add(o);
      const i = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 8), fc); i.rotation.x = Math.PI; i.position.set(w * L, -0.2, sz * (Wd / 2 - 0.15)); fl.add(i); }
    const pl = new THREE.PointLight(0xff8020, 0, 14); pl.position.set(0, -0.5, 0); fl.add(pl); fl.userData.light = pl;
    fl.visible = false; grp.add(fl); grp.userData.wflames = fl; }
  const tw = ['bus', 'truck', 'monster'].includes(kind) ? 0.36 : 0.24;
  for (const w of P.wb) for (const sz of [-1, 1]) { const wl = wheel(r, tw); wl.position.set(w * L, r, sz * (Wd / 2 - tw / 2 + 0.03)); grp.add(wl); grp.userData.wheels.push([wl, r]); }
  return grp;
}
function updateCars(a, k) {
  const seen = new Set();
  for (const c of g.cars) {
    if (Math.abs(c.x - a.x) > 260 || Math.abs(c.y - a.y) > 260) continue;
    let m = carMeshes.get(c); const sig = (c.kind || 'car').replace('Air', '') + (c.color | 0) + (c.cop ? 'p' : '');
    if (m && m.userData.sig !== sig) { scene.remove(m); m = null; }
    if (!m) { m = carMesh(c); if (g.XMAS) carXmas(m, c); if (HQ) m.traverse(o => { if (o.isMesh) o.castShadow = true; }); carMeshes.set(c, m); scene.add(m); }
    seen.add(c);
    const fx = Math.cos(c.h), fy = Math.sin(c.h), L2 = g.K(c).L / 2, W2 = g.K(c).W / 2;
    const pf = Math.atan2(hAt(c.x + fx * L2, c.y + fy * L2) - hAt(c.x - fx * L2, c.y - fy * L2), 2 * L2), pr = Math.atan2(hAt(c.x - fy * W2, c.y + fx * W2) - hAt(c.x + fy * W2, c.y - fx * W2), 2 * W2);
    m.position.set(c.x, hAt(c.x, c.y) + (g.K(c).plane ? (c.alt || 0) * g.AIR.alt : c.kind === 'roadsterAir' ? (c.alt || 0) * g.AIR.alt : g.K(c).fly ? (c.alt || 0) * 6 : 0) + (c.z || 0), c.y); m.rotation.set(-pr + (c.dead && m.userData.rider ? 1.35 : 0) + (g.K(c).plane ? -(c.bank || 0) : 0), -c.h, pf + (g.K(c).plane && c.alt > 0 ? 0.12 : 0) + (c.air ? Math.max(-0.5, Math.min(0.5, c.vz * 0.06)) : c.onRamp ? 0.35 : 0), 'YXZ');
    m.userData.body.color.set(c.dead ? '#2a2622' : c.cop ? '#f4f4f4' : g.CAR_COLORS[(c.color | 0) % g.CAR_COLORS.length][0]);
    if (m.userData.wheels.length) { const sp = (c.vx * fx + c.vy * fy) * (g.dt3 || 0.016); for (const [w, r] of m.userData.wheels) w.rotation.z -= sp / r; }
    if (m.userData.rotor) m.userData.rotor.rotation.y += 0.9;
    if (m.userData.wflames) { const on = c.kind === 'roadsterAir' && !c.dead, fl = m.userData.wflames; fl.visible = on; if (on) { fl.scale.set(1, 0.7 + Math.random() * 0.6, 1); fl.userData.light.intensity = 2 + Math.random(); } }
    if (m.userData.gear) { m.userData.gear.visible = !(c.alt > 0.15); m.userData.flame.visible = !c.dead && ((c.thr > 0.6 && c === g.player.car) || (g.boost && g.boost.on && c === g.player.car)); m.userData.flame.scale.setScalar(0.8 + Math.random() * 0.4); }
    if (m.userData.bar) { const on = (c.police && g.wanted >= 1) || (c.block && !c.dead), f = Math.floor(performance.now() / 160) % 2; m.userData.bar.material.color.set(on ? (f ? '#3d7bff' : '#ff2a2a') : '#33405a'); }
    if (m.userData.tailM) m.userData.tailM.emissiveIntensity = c.braking ? 1.6 : k > 0.3 ? 0.7 : 0.15;
    if (m.userData.headM) m.userData.headM.emissiveIntensity = k > 0.3 && !c.dead && (c.ai || c.police || c === g.player.car) ? 2.2 : 0.1;
    m.userData.body.roughness = c.dead ? 0.95 : 0.28; m.userData.body.metalness = c.dead ? 0 : 0.55;
    m.userData.riderOn = m.userData.rider && g.player.mode === 'car' && g.player.car === c;
  }
  for (const [c, m] of carMeshes) if (!seen.has(c)) { scene.remove(m); carMeshes.delete(c); }
}

// ------------------------------------------------------------ people
// rounded bodies: capsule limbs and torso, round hands, a neck (same sizes and joints as before)
const legG = new THREE.CapsuleGeometry(0.075, 0.66, 4, 10); legG.scale(1.05, 1, 0.95); legG.translate(0, -0.4, 0);
const torsoG = new THREE.CapsuleGeometry(0.13, 0.38, 4, 14), headG = new THREE.SphereGeometry(0.15, 16, 12), hairG = new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), armG = new THREE.CapsuleGeometry(0.058, 0.5, 4, 8);
torsoG.scale(1, 1, 1.72); headG.scale(1, 1.08, 0.95);
armG.translate(0, -0.3, 0);
const handG = new THREE.SphereGeometry(0.058, 10, 8), neckG = new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), eyeG = new THREE.SphereGeometry(0.022, 6, 5), shoeG = new THREE.CapsuleGeometry(0.06, 0.12, 3, 8);
shoeG.rotateZ(Math.PI / 2); shoeG.scale(1, 0.75, 1.15);
function personMesh(p) {
  const grp = new THREE.Group(), inner = new THREE.Group(); grp.add(inner);
  const pants = mat(p.pants || '#333'), shirt = mat(p.shirt || '#888'), skin = mat(p.skin || '#e8b48c'), hair = mat(p.hair || '#3a2a1a');
  const l1 = new THREE.Mesh(legG, pants), l2 = new THREE.Mesh(legG, pants); l1.position.set(0, 0.8, -0.1); l2.position.set(0, 0.8, 0.1);
  const t = new THREE.Mesh(torsoG, shirt); t.position.set(0, 1.12, 0); if (p.bw) t.scale.set(p.bw * 0.9, 1, p.bw);
  const a1 = new THREE.Mesh(armG, shirt), a2 = new THREE.Mesh(armG, shirt); a1.position.set(0, 1.4, -0.3); a2.position.set(0, 1.4, 0.3);
  const h = new THREE.Mesh(headG, skin); h.position.set(0, 1.6, 0); const hr = new THREE.Mesh(hairG, hair); hr.position.set(-0.01, 1.62, 0);
  for (const a of [a1, a2]) { const hd = new THREE.Mesh(handG, skin); hd.position.y = -0.62; a.add(hd); }
  const nk = new THREE.Mesh(neckG, skin); nk.position.set(0, 1.47, 0);
  for (const z of [-0.055, 0.055]) { const e = new THREE.Mesh(eyeG, mat('#1a1a1a')); e.position.set(0.138, 1.63, z); inner.add(e); }
  if (!p.shoes) for (const l of [l1, l2]) { const sh = new THREE.Mesh(shoeG, mat('#2a2522')); sh.position.set(0.05, -0.77, 0); l.add(sh); }
  inner.add(l1, l2, t, a1, a2, h, hr, nk);
  if (p.cross) { const cr = new THREE.Mesh(box(0.04, 0.4, 0.04), mat('#e8c04a')); cr.position.set(0.3, 1.2, 0); inner.add(cr); }
  if (p.bag) { const bg = new THREE.Mesh(box(0.14, 0.34, 0.34), mat(p.bag)); bg.position.set(-0.22, 1.15, 0); inner.add(bg); }
  if (p.shoes) for (const l of [l1, l2]) { const sh = new THREE.Mesh(box(0.26, 0.09, 0.16), mat(p.shoes)); sh.position.set(0.05, -0.76, 0); l.add(sh); }
  if (p.belt) { const b = new THREE.Mesh(box(0.28, 0.07, 0.48), mat('#151515')); b.position.set(0, 0.95, 0); b.scale.set((p.bw || 1) * 0.92, 1, p.bw || 1); inner.add(b); const bk = new THREE.Mesh(box(0.04, 0.09, 0.1), mat('#e8c04a')); bk.position.set(0.13 * (p.bw || 1), 0.95, 0); inner.add(bk); }
  if (p.tie) { const t2 = new THREE.Mesh(box(0.03, 0.34, 0.07), mat('#c81e1e')); t2.position.set(0.14, 1.22, 0); inner.add(t2); }
  if (p.stripes) for (const z of [-1, 1]) { const st = new THREE.Mesh(box(0.27, 0.6, 0.02), mat(p.stripes === true ? '#ffffff' : p.stripes)); st.position.set(0, 1.12, z * 0.235 * (p.bw || 1)); inner.add(st); }
  if (p.beard) { const bd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat('#f4f4f4')); bd.position.set(0.1, 1.5, 0); bd.scale.set(0.8, 1.1, 1); inner.add(bd); }
  if (p.nose) { const n = p.nose === 'carrot' ? new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 8), mat('#ff8a1a')) : new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat('#ff2020', true));
    if (p.nose === 'carrot') n.rotation.z = -Math.PI / 2; n.position.set(0.17, 1.6, 0); inner.add(n); }
  if (p.hat === 'santa' || p.hat === 'elf') { const c = mat(p.hat === 'santa' ? '#c81e1e' : '#2f9a3a'), hat = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 10), c); hat.position.set(-0.05, 1.9, 0); hat.rotation.z = 0.4; inner.add(hat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 6, 14), mat('#ffffff')); rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.72, 0); inner.add(rim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(p.hat === 'santa' ? '#ffffff' : '#e8c04a')); pom.position.set(-0.15, 2.08, 0); inner.add(pom); }
  if (p.hat === 'top') { const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 12), mat('#151515')); hb.position.set(0, 1.86, 0); const br = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 14), mat('#151515')); br.position.set(0, 1.72, 0);
    const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 12), mat('#c81e1e')); bd.position.set(0, 1.76, 0); inner.add(hb, br, bd); }
  if (p.hat === 'fire') { const hm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e8d020')); hm.position.set(0, 1.66, 0); inner.add(hm); }
  if (p.hat === 'antlers') for (const z of [-1, 1]) { const a = new THREE.Mesh(box(0.04, 0.3, 0.04), mat('#6b4a2a')); a.position.set(-0.02, 1.85, z * 0.12); a.rotation.x = z * 0.5; inner.add(a);
    const b = new THREE.Mesh(box(0.04, 0.14, 0.04), mat('#6b4a2a')); b.position.set(0.04, 1.9, z * 0.18); b.rotation.z = -0.6; inner.add(b); }
  if (g.XMAS && g.monsters && g.monsters.includes(p)) {          // Santa hat for the haunted-house monsters
    const red = mat('#d81e1e'), wh = mat('#ffffff'), hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 10), red); hat.position.set(-0.04, 1.92, 0); hat.rotation.z = 0.35;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 6, 14), wh); rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.74, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), wh); pom.position.set(-0.12, 2.1, 0); inner.add(hat, rim, pom); }
  grp.userData = {l1, l2, a1, a2, inner, lookV: p.lookV};
  return grp;
}
const RIDE = {bike: {hip: 0.98}, moto: {hip: 0.9}, kart: {hip: 0.45}, ultrabee: {hip: 1.02}, quad: {hip: 0.9}, escoot: {stand: true, deck: 0.21}, kukirin: {stand: true, deck: 0.21}, scooter: {stand: true, deck: 0.21}};
// guns in the hands (built along +x, origin at the grip / shoulder stock)
const gunMeshes = {};
function gunMesh(k) {
  if (gunMeshes[k]) return gunMeshes[k];
  const G = new THREE.Group(), metal = mat('#1d1f22'), steel = mat('#3a3d42'), wood = mat('#6b4426');
  const put = (geo, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; G.add(o); return o; };
  const tube = (r, L, m, x, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), m); o.rotation.z = Math.PI / 2; o.position.set(x + L / 2, y, 0); G.add(o); };
  if (k === 'pistol') { put(box(0.2, 0.05, 0.035), metal, 0.07, 0.03, 0); put(box(0.045, 0.11, 0.032), steel, 0, -0.03, 0, 0.25); }
  else if (k === 'shotgun') { put(box(0.3, 0.07, 0.045), wood, -0.12, -0.02, 0, 0.08); put(box(0.18, 0.07, 0.05), metal, 0.11, 0.01, 0); tube(0.017, 0.6, steel, 0.18, 0.03); put(box(0.18, 0.045, 0.05), wood, 0.36, -0.015, 0); put(box(0.03, 0.08, 0.03), metal, 0.07, -0.05, 0, 0.3); }
  else if (k === 'smg') { put(box(0.22, 0.04, 0.04), metal, -0.13, 0.01, 0); put(box(0.3, 0.08, 0.055), metal, 0.1, 0.01, 0); tube(0.014, 0.14, steel, 0.25, 0.02); put(box(0.04, 0.2, 0.035), steel, 0.14, -0.11, 0, -0.1); put(box(0.035, 0.09, 0.035), metal, 0.0, -0.06, 0, 0.3); }
  else if (k === 'dynamite') { for (const z of [-0.04, 0, 0.04]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), mat('#c81e1e')); o.position.set(0.05, 0, z); G.add(o); } tube(0.004, 0.12, mat('#e8d090'), 0.05, 0.11); }
  else if (k === 'rod') { tube(0.03, 0.4, mat('#c9a46a'), -0.15, 0); put(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), steel, 0.05, -0.07, 0); tube(0.016, 1.2, metal, 0.25, 0); tube(0.009, 1.2, mat('#2a2a30'), 1.45, 0); }
  else { tube(0.055, 0.5, mat('#3f4a30'), 0.0, 0.02); put(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), steel, 0.12, -0.02, 0); put(box(0.2, 0.06, 0.05), metal, -0.12, -0.02, 0); put(box(0.035, 0.09, 0.035), metal, 0.05, -0.07, 0, 0.3); }
  G.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return gunMeshes[k] = G;
}
function placeGun(m, k, hold, kick) {
  const u = m.userData;
  if (!k) { if (u.gun) u.gun.visible = false; return; }
  if (u.gunK !== k) { if (u.gun) u.inner.remove(u.gun); u.gun = gunMesh(k).clone(); u.gunK = k; u.inner.add(u.gun); }
  const G = u.gun; G.visible = true; G.rotation.set(0, 0, 0);
  if (!hold) { // holstered: pistol on the right hip, long guns slung across the back
    if (k === 'pistol') { G.position.set(0.02, 0.98, 0.3); G.rotation.z = -1.5; }
    else { G.position.set(-0.2, 1.15, 0.05); G.rotation.set(0.0, 0.25, 0.9); }
    return; }
  if (k === 'pistol') { G.position.set(0.6 - kick * 0.05, 1.36, 0.0); G.rotation.z = kick * 0.5; }
  else G.position.set(0.4 - kick * 0.07, 1.3, 0.1), G.rotation.z = kick * 0.18;
}
function armPose(u, k, kick) {
  for (const a of [u.a1, u.a2]) a.rotation.set(0, 0, 0);
  if (k === 'pistol') { // two-handed grip, arms straight out, hands meeting in front of the chest
    u.a2.rotation.set(0, 0.5, 1.5 + kick * 0.4); u.a1.rotation.set(0, -0.5, 1.5 + kick * 0.4); }
  else { // long gun shouldered: right hand on the grip, left hand forward under the barrel
    u.a2.rotation.set(0, 0.3, 1.25 + kick * 0.2); u.a1.rotation.set(0, -0.5, 1.5 + kick * 0.15); }
}
function placePerson(m, p, S, seat) {
  const u = m.userData, sc = S / 1.7;
  if (u.gun) u.gun.visible = false;
  u.a1.rotation.y = u.a2.rotation.y = 0;
  const ride = seat && typeof seat === 'object' ? seat : null;
  // riding: put the hips on the saddle (hip joint is 0.8 m up the figure, 0.55 m lower when sitting), or the feet on the deck
  const lift = ride ? (ride.stand ? ride.deck : ride.hip - sc * (0.8 - 0.55)) : (seat || 0);
  m.position.set(p.x, (p === g.ewa ? (g.ewa.b.hb3 || 0) : standAt(p.x, p.y)) + lift, p.y); m.rotation.y = -p.h; m.scale.setScalar(sc);
  if (p.down > 0) { u.inner.rotation.z = -Math.PI / 2; u.inner.position.set(-0.1, 0.2, 0); u.l1.rotation.z = u.l2.rotation.z = u.a1.rotation.z = u.a2.rotation.z = 0; return; }
  u.inner.rotation.z = 0; u.inner.position.set(0, 0, 0);
  if (p === g.ewa) { const t = p.t || 0; u.l1.rotation.z = Math.sin(t * 3) * 0.2; u.l2.rotation.z = -Math.sin(t * 3) * 0.2; u.a1.rotation.x = 2.6 + Math.sin(t * 2) * 0.3; u.a2.rotation.x = -2.6 - Math.sin(t * 2.3) * 0.3; u.a1.rotation.z = u.a2.rotation.z = 0; return; }
  if (ride && ride.stand) { u.l1.rotation.z = 0.1; u.l2.rotation.z = -0.1; u.a1.rotation.z = u.a2.rotation.z = 1.2; return; }
  if (seat) { u.l1.rotation.z = u.l2.rotation.z = 1.2; u.a1.rotation.z = u.a2.rotation.z = 1.1; u.inner.position.y = -0.55; return; }
  const mv = Math.hypot(p.vx || 0, p.vy || 0) > 0.2, sw = mv ? Math.sin(p.walk || 0) * 0.55 : 0;
  u.l1.rotation.z = sw; u.l2.rotation.z = -sw;
  if (p.zombie) { u.a1.rotation.z = u.a2.rotation.z = 1.5 + Math.sin((p.walk || 0) * 0.7) * 0.1; }
  else if (p === g.ped && g.fishing && g.fishing.st) {     // holding the rod up, both hands on the butt
    const F = g.fishing, jerk = F.st === 'reel' ? Math.sin(performance.now() / 60) * 0.08 + Math.min(1, F.taps / F.need) * 0.4 : F.st === 'bite' ? 0.08 : 0;
    placeGun(m, 'rod', true, 0); u.gun.position.set(0.42, 1.12, 0.04); u.gun.rotation.set(0, 0, 0.55 + jerk);
    u.a2.rotation.set(0, 0.35, 1.0 + jerk); u.a1.rotation.set(0, -0.45, 1.25 + jerk); return; }
  else if (p === g.ped && g.prog.armSel && (g.prog.arms[g.prog.armSel] | 0) > 0) {
    const hold = !g.prog.holster, kick = Math.max(0, 1 - (performance.now() - (p.shotT || 0)) / 140);
    placeGun(m, g.prog.armSel, hold, kick);
    if (hold) { armPose(u, g.prog.armSel, kick); u.inner.rotation.y = 0; return; }
    u.a1.rotation.set(0, 0, -sw * 0.8); u.a2.rotation.set(0, 0, sw * 0.8); return; }
  else { u.a1.rotation.z = -sw * 0.8; u.a2.rotation.z = sw * 0.8; }
}
let lakeBuilt = false, fLine = null, fFloat = null;
function buildLake() {
  lakeBuilt = true; const L = g.LAKE; if (!L || L.level === undefined) return;
  const sh = new THREE.Shape(); for (let i = 0; i < L.poly.length; i += 2) (i ? sh.lineTo : sh.moveTo).call(sh, L.poly[i], -L.poly[i + 1]);
  const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: 0x3a6f96, metalness: 0.2, roughness: 0.08, transparent: true, opacity: 0.88}));
  water.position.y = L.level + 0.05; scene.add(water);
  const J = L.jetty, wood = mat('#9a7448'), dark = mat('#5a3f22'), top = L.level + 0.45, len = J.y1 - J.y0;
  const deck = new THREE.Mesh(box(J.x1 - J.x0, 0.12, len), wood); deck.position.set((J.x0 + J.x1) / 2, top - 0.06, (J.y0 + J.y1) / 2); scene.add(deck);
  for (let y = J.y0 + 1; y < J.y1; y += 3) for (const x of [J.x0, J.x1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8), dark); p.position.set(x, top - 0.9, y); scene.add(p); }
  { const Q = L.plat, d = new THREE.Mesh(box(Q.x1 - Q.x0, 0.12, Q.y1 - Q.y0), wood); d.position.set((Q.x0 + Q.x1) / 2, top - 0.06, (Q.y0 + Q.y1) / 2); scene.add(d);
    for (const x of [Q.x0, Q.x1]) for (const y of [Q.y0, Q.y1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8), dark); p.position.set(x, top - 0.9, y); scene.add(p); } }
  fLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({color: 0xf4f4f4}));
  fLine.frustumCulled = false; scene.add(fLine);
  fFloat = new THREE.Group(); const fr = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ff3b30')), fw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#ffffff'));
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 6), mat('#ff3b30')); st.position.y = 0.15; fFloat.add(fr, fw, st); scene.add(fFloat);
}
function updateFishing() {
  if (!lakeBuilt) buildLake(); if (!fLine) return;
  const F = g.fishing, p = g.ped, on = F && F.st && g.player.mode === 'foot';
  fLine.visible = fFloat.visible = !!on; if (!on) return;
  const sc = 1.8 / 1.7, c = Math.cos(p.h), s = Math.sin(p.h), now = performance.now() / 1000;
  const jerk = F.st === 'reel' ? Math.min(1, F.taps / F.need) * 0.4 : 0, ang = 0.55 + jerk, reach = 0.42 + 2.85 * Math.cos(ang), up = 1.12 + 2.85 * Math.sin(ang);
  const tip = new THREE.Vector3(p.x + c * reach * sc, standAt(p.x, p.y) + up * sc, p.y + s * reach * sc);
  let bx = F.bx, by = F.by, wl = (g.LAKE.level ?? hAt(bx, by)) + 0.05, k = 1;
  if (F.st === 'cast') { k = 1 - Math.max(0, F.t) / 0.6; bx = tip.x + (F.bx - tip.x) * k; by = tip.z + (F.by - tip.z) * k; wl = tip.y + (wl - tip.y) * k - Math.sin(k * Math.PI) * -1.5; }
  if (F.st === 'reel') { const q = Math.min(1, F.taps / F.need) * 0.8; bx += (p.x - bx) * q + Math.sin(now * 20) * 0.25; by += (p.y - by) * q + Math.cos(now * 17) * 0.25; }
  const dip = F.st === 'bite' ? -0.12 - 0.08 * Math.sin(now * 25) : F.st === 'reel' ? -0.05 : Math.sin(now * 2) * 0.015;
  fFloat.position.set(bx, wl + dip, by); fFloat.scale.setScalar(F.mode === 'spin' ? 0.55 : 1);
  const pos = fLine.geometry.attributes.position; pos.setXYZ(0, tip.x, tip.y, tip.z); pos.setXYZ(1, bx, wl + dip + 0.25, by); pos.needsUpdate = true;
}
let bmBuilt = false, bmFire = null, bmLight = null;
let sledBuilt = false;
function buildSledHill() {                          // a snowy mound with a lift and a ticket booth (the 2 km run itself is the ride screen)
  sledBuilt = true; const H = g.SLED && g.SLED.hill, S = g.SLED && g.SLED.spot; if (!H) return;
  const y0 = hAt(H.x, H.y), snow = mat('#f4f8fc'), blue = mat('#3a6fb0'), dark = mat('#333');
  const hill = new THREE.Mesh(new THREE.ConeGeometry(H.R, 22, 32, 1, true), snow); hill.position.set(H.x, y0 + 11 - 0.5, H.y); hill.receiveShadow = true; scene.add(hill);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), snow); cap.position.set(H.x, y0 + 21, H.y); scene.add(cap);
  const ys = hAt(S.x, S.y), booth = new THREE.Mesh(box(3.2, 2.6, 2.2), blue); booth.position.set(S.x, ys + 1.3, S.y); scene.add(booth);
  const roof = new THREE.Mesh(box(3.6, 0.25, 2.6), snow); roof.position.set(S.x, ys + 2.7, S.y); scene.add(roof);
  for (const [x, y, z] of [[S.x, ys, S.y], [H.x, y0 + 21, H.y]]) { const p = new THREE.Mesh(box(0.3, 6, 0.3), dark); p.position.set(x, y + 3, z); scene.add(p); }
  const a = new THREE.Vector3(S.x, ys + 6, S.y), b = new THREE.Vector3(H.x, y0 + 27, H.y), cab = new THREE.BufferGeometry().setFromPoints([a, b]);
  scene.add(new THREE.Line(cab, new THREE.LineBasicMaterial({color: '#222'})));
}
let mbBuilt = false, mbAA = [], mbMis = [];
function buildMBase() {                            // military base: hangars, barracks, fence, anti-aircraft launchers
  mbBuilt = true; const M = g.MB, C = M && M.c; if (!C) return; const G = new THREE.Group(); scene.add(G);
  const put = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, hAt(x, z) + y, z); G.add(o); return o; };
  for (const h of M.hangars) { put(box(h.w, 7, h.h), mat('#5d6650'), h.x, 3.5, h.y); const r = put(new THREE.CylinderGeometry(h.h / 2, h.h / 2, h.w, 16, 1, false, 0, Math.PI), mat('#4e5644'), h.x, 7, h.y); r.rotation.z = Math.PI / 2; r.rotation.y = Math.PI / 2; }
  for (const b of M.barracks) { put(box(b.w, 3.6, b.h), mat('#6b6a55'), b.x, 1.8, b.y); put(box(b.w + 0.6, 0.4, b.h + 0.6), mat('#3e3d30'), b.x, 3.8, b.y); }
  const fp = mat('#444'); for (let x = -M.BX; x <= M.BX; x += 8) for (const y of [-M.BY, M.BY]) put(box(0.15, 2.6, 0.15), fp, C.x + x, 1.3, C.y + y);
  for (let y = -M.BY; y <= M.BY; y += 8) for (const x of [-M.BX, M.BX]) put(box(0.15, 2.6, 0.15), fp, C.x + x, 1.3, C.y + y);
  const tower = put(box(4, 12, 4), mat('#6b6a55'), C.x + 120, 6, C.y - 50); put(box(6, 3, 6), mat('#2a3a3a'), C.x + 120, 13.5, C.y - 50);
  mbAA = M.aa.map(q => { const grp = new THREE.Group(); grp.position.set(q.x, hAt(q.x, q.y), q.y); scene.add(grp);
    const base = new THREE.Mesh(box(4, 1.4, 4), mat('#4a5530')); base.position.y = 0.7; grp.add(base); const head = new THREE.Group(); head.position.y = 1.8; grp.add(head);
    for (const sz of [-0.9, 0, 0.9]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.6, 8), mat('#39431f')); t.rotation.z = Math.PI / 2 - 0.6; t.position.set(0.8, 0.8, sz); head.add(t);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 8), mat('#e8e8e8')); tip.rotation.z = -Math.PI / 2 + 0.6; tip.position.set(2.3, 1.9, sz); head.add(tip); }
    return {q, grp, head, base}; });
}
function updateMBase() {
  const M = g.MB; if (!M || !M.c) return;
  for (const A of mbAA) { A.head.visible = !A.q.dead; A.base.material = A.q.dead ? mat('#2a2622') : mat('#4a5530'); A.head.rotation.y = -A.q.h; }
  while (mbMis.length < M.mis.length) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.8, 8), mat('#eeeeee')); m.rotation.order = 'YXZ'; scene.add(m); mbMis.push(m); }
  mbMis.forEach((o, i) => { const m = M.mis[i]; o.visible = !!m; if (!m) return; const c = m.tgt, alt = c ? (c.alt || 0) * (g.K(c).plane || c.kind === 'roadsterAir' ? g.AIR.alt : 6) : 20;
    o.position.set(m.x, hAt(m.x, m.y) + Math.min(alt, 3 + m.t * 30), m.y); o.rotation.set(0, -m.h, Math.PI / 2); });
}
let mfcSign = null, bunkBuilt = false, bunkPlane = null, bunkLau = [];
function buildBunker() {                            // concrete bunker with open roof (so you can see inside), wire fence, rocket launchers, the SR-70 on display
  bunkBuilt = true; const B = g.BUNK, C = B && B.c; if (!C) return; const y0 = hAt(C.x, C.y), G = new THREE.Group(); G.position.set(C.x, y0, C.y); scene.add(G);
  const con = mat('#8a8a86'), wall = mat('#5b5d5a'), dark = mat('#333'), yel = mat('#e8c020'), BW = 25, BH = 15, H = 4.5, w = 1.4;
  const put = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); G.add(o); return o; };
  put(box(BW * 2, 0.1, BH * 2), con, 0, 0.05, 0);
  put(box(BW * 2 + 2 * w, H, w), wall, 0, H / 2, -BH - w / 2); put(box(w, H, BH * 2 + w), wall, -BW - w / 2, H / 2, w / 2); put(box(w, H, BH * 2 + w), wall, BW + w / 2, H / 2, w / 2);
  put(box(BW - 4, H, w), wall, -(BW + 4) / 2, H / 2, BH + w / 2); put(box(BW - 4, H, w), wall, (BW + 4) / 2, H / 2, BH + w / 2);
  put(box(8.4, 0.6, w + 0.1), yel, 0, H - 0.3, BH + w / 2);
  for (const sx of [-1, 1]) put(box(BW * 2, 0.5, 0.6), wall, 0, H, sx * BH * 0.5);                 // roof beams (open roof)
  const V = B.vault; put(box(4, 2.4, 2.4), dark, V.x - C.x, 1.2, V.y - C.y); put(new THREE.CylinderGeometry(0.7, 0.7, 0.2, 16), mat('#c9a830'), V.x - C.x, 1.4, V.y - C.y + 1.25).rotation.x = Math.PI / 2;
  for (let a = Math.PI * 0.55; a < Math.PI * 2.45; a += 0.12) put(box(0.12, 2.4, 0.12), dark, Math.cos(a) * 46, 1.2, Math.sin(a) * 46);
  for (let a = Math.PI * 0.55; a < Math.PI * 2.45 - 0.12; a += 0.12) { const x0 = Math.cos(a) * 46, z0 = Math.sin(a) * 46, x1 = Math.cos(a + 0.12) * 46, z1 = Math.sin(a + 0.12) * 46;
    for (const hh of [0.8, 1.6, 2.3]) { const l = put(box(Math.hypot(x1 - x0, z1 - z0), 0.04, 0.04), dark, (x0 + x1) / 2, hh, (z0 + z1) / 2); l.rotation.y = -Math.atan2(z1 - z0, x1 - x0); } }
  bunkLau = B.lau.map(l => { const grp = new THREE.Group(); grp.position.set(l.x, hAt(l.x, l.y), l.y); scene.add(grp);
    const base = new THREE.Mesh(box(3.2, 1.2, 3.2), mat('#4a5530')); base.position.y = 0.6; grp.add(base); const head = new THREE.Group(); head.position.y = 1.6; grp.add(head);
    for (const sz of [-0.6, 0.6]) { const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.8, 10), mat('#3a4426')); tube.rotation.z = Math.PI / 2 - 0.35; tube.position.set(0.6, 0.3, sz); head.add(tube);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 10), mat('#c03a2a')); tip.rotation.z = -Math.PI / 2 + 0.35; tip.position.set(2.0, 0.8, sz); head.add(tip); }
    return {l, grp, head}; });
  bunkPlane = carMesh({kind: 'sr70', color: 0, x: B.plane.x, y: B.plane.y, h: 0}); bunkPlane.position.set(B.plane.x, hAt(B.plane.x, B.plane.y) + 0.05, B.plane.y); scene.add(bunkPlane);
}
function updateBunker() {
  const B = g.BUNK; if (!B || !B.c) return; const a = g.actor();
  for (const L of bunkLau) { L.head.visible = !L.l.dead; L.grp.children[0].material = L.l.dead ? mat('#2a2622') : mat('#4a5530'); L.head.rotation.y = -Math.atan2(a.y - L.l.y, a.x - L.l.x); }
  if (bunkPlane) bunkPlane.visible = !(g.prog.planes || []).includes('sr70') && new Date() <= new Date(2026, 11, 31, 23, 59, 59);
}
function buildWinter() {                           // the ski slope (big snowy hill with a chair lift) and the ski jump (tower, in-run, landing hill)
  const snow = mat('#f4f8fc'), red = mat('#c03a2a'), grey = mat('#8a9aaa'), dark = mat('#333'), blue = mat('#2a6fd6');
  const booth = (S, m) => { if (!S) return; const ys = hAt(S.x, S.y), b = new THREE.Mesh(box(3.2, 2.6, 2.2), m); b.position.set(S.x, ys + 1.3, S.y); scene.add(b); const r = new THREE.Mesh(box(3.6, 0.25, 2.6), snow); r.position.set(S.x, ys + 2.7, S.y); scene.add(r); };
  const K = g.SKI && g.SKI.hill; if (K) { const y0 = hAt(K.x, K.y);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(K.R, 38, 40, 1, true), snow); hill.position.set(K.x, y0 + 19 - 0.5, K.y); scene.add(hill);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, t = new THREE.Mesh(new THREE.ConeGeometry(1.2, 4, 6), mat('#2f5a35')); t.position.set(K.x + Math.cos(a) * K.R * 0.75, y0 + 9, K.y + Math.sin(a) * K.R * 0.75); scene.add(t); }
    const S = g.SKI.spot, ys = hAt(S.x, S.y); for (let k = 0; k <= 4; k++) { const f = k / 4, p = new THREE.Mesh(box(0.35, 7, 0.35), dark); p.position.set(S.x + (K.x - S.x) * f, ys + (y0 + 38 - ys) * f + 3.5 - (k === 4 ? 3 : 0), S.y + (K.y - S.y) * f); scene.add(p); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(S.x, ys + 7, S.y), new THREE.Vector3(K.x, y0 + 42, K.y)]), new THREE.LineBasicMaterial({color: '#222'})));
    booth(S, red); }
  const J = g.JUMP && g.JUMP.hill; if (J) { const y0 = hAt(J.x, J.y), G = new THREE.Group(); G.position.set(J.x, y0, J.y); scene.add(G);
    const beam = (a, b, w, t, m) => { const d = new THREE.Vector3().subVectors(b, a), o = new THREE.Mesh(box(w, t, d.length()), m); o.position.copy(a).addScaledVector(d, 0.5); o.lookAt(b); G.add(o); return o; };
    const top = new THREE.Vector3(0, 72, -46), lip = new THREE.Vector3(0, 13, -4);
    const tw = new THREE.Mesh(box(7, 72, 7), grey); tw.position.set(0, 36, -48); G.add(tw);                 // start tower
    const cab = new THREE.Mesh(box(9, 5, 9), red); cab.position.set(0, 74, -48); G.add(cab);
    beam(top, lip, 4.2, 0.8, grey); beam(top.clone().add(new THREE.Vector3(0, 0.5, 0)), lip.clone().add(new THREE.Vector3(0, 0.5, 0)), 2.6, 0.3, snow);   // in-run with snow track
    for (const f of [0.25, 0.5, 0.75]) { const p = top.clone().lerp(lip, f); const leg = new THREE.Mesh(box(1.2, p.y, 1.2), grey); leg.position.set(0, p.y / 2, p.z); G.add(leg); }
    for (const sz of [-1, 1]) { beam(top.clone().add(new THREE.Vector3(sz * 2.3, 1.2, 0)), lip.clone().add(new THREE.Vector3(sz * 2.3, 1.2, 0)), 0.15, 0.15, red); }   // railings
    const lh = new THREE.Shape(); lh.moveTo(-4, 0); lh.lineTo(-4, 11); lh.quadraticCurveTo(8, 10, 22, 4); lh.quadraticCurveTo(38, -0.5, 60, 0); lh.closePath();   // landing hill, side profile
    const lg = new THREE.ExtrudeGeometry(lh, {depth: 22, bevelEnabled: false}); lg.translate(0, 0, -11); const land = new THREE.Mesh(lg, snow); land.rotation.y = -Math.PI / 2; G.add(land);
    for (const [z, c] of [[20, '#2a6fd6'], [32, '#e33'], [44, '#2a6fd6']]) for (const sx of [-11.5, 11.5]) { const m = new THREE.Mesh(box(0.3, 1.6, 0.3), mat(c)); m.position.set(sx, 6 - z * 0.1, z); G.add(m); }
    booth(g.JUMP.spot, blue); }
}
function buildBlackMarket() {                       // camo tent, crates, barrels, campfire, a jeep wreck and a seller
  bmBuilt = true; const S = g.BM && g.BM.spot; if (!S) return; const y0 = hAt(S.x, S.y), G = new THREE.Group(); G.position.set(S.x, y0, S.y); scene.add(G);
  const put = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; G.add(o); return o; };
  const camo = mat('#4a5530'), camo2 = mat('#3a4426'), wood = mat('#6b4a2a'), olive = mat('#5a6a3a'), dark = mat('#222');
  const tent = new THREE.Shape(); tent.moveTo(-2.2, 0); tent.lineTo(0, 2.6); tent.lineTo(2.2, 0); tent.closePath();   // A-frame tent 7 m long
  const tg = new THREE.ExtrudeGeometry(tent, {depth: 7, bevelEnabled: false}); tg.translate(0, 0, -3.5); const t = put(tg, camo, 0, 0, 0, Math.PI / 2);
  put(box(0.08, 2.7, 0.08), wood, -3.55, 1.35, 0); put(box(0.08, 2.7, 0.08), wood, 3.55, 1.35, 0);
  put(box(5, 0.05, 2.2), camo2, 0, 0.03, 3.4);                                         // tarp on the ground in front
  put(box(2.2, 0.9, 0.8), wood, 0, 0.45, 2.6); put(box(2.3, 0.06, 0.9), mat('#8a6a42'), 0, 0.92, 2.6);   // counter
  for (const [x, z, r] of [[4.5, 2.5, 0.2], [5.2, 1.2, 0.5], [-4.6, 2.6, -0.3], [4.7, -1.6, 0.1], [5.4, -2.6, 0.7]]) { put(box(1.2, 0.8, 0.8), olive, x, 0.4, z, r);
    put(box(0.4, 0.02, 0.2), mat('#e8d020'), x, 0.81, z, r); }
  put(box(1.2, 0.8, 0.8), olive, 4.6, 1.2, 2.4, 0.4);
  for (const [x, z] of [[-5, -2], [-5.6, -1.2], [-4.6, -1]]) { const b = put(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 12), mat('#3d5a3a'), x, 0.45, z); }
  const ring = new THREE.Group(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18), mat('#777')); st.position.set(Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.6); ring.add(st); }
  ring.position.set(-5.5, 0, 2.5); G.add(ring);
  for (const a of [0, 1.2, 2.4]) put(box(0.9, 0.1, 0.1), wood, -5.5, 0.12, 2.5, a);
  bmFire = put(new THREE.ConeGeometry(0.35, 0.9, 8), new THREE.MeshBasicMaterial({color: '#ff7a1a', transparent: true, opacity: 0.9}), -5.5, 0.5, 2.5);
  bmLight = new THREE.PointLight(0xff8a3a, 2, 14); bmLight.position.set(S.x - 5.5, y0 + 1.2, S.y + 2.5); scene.add(bmLight);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(box(0.08, 2.2, 0.08), wood, sx * 4.2, 1.1, 4.3 + sz * 0.01);   // camo net on poles
  const net = put(new THREE.PlaneGeometry(8.4, 3, 1, 1), new THREE.MeshLambertMaterial({color: '#4a5a30', side: THREE.DoubleSide, transparent: true, opacity: 0.8}), 0, 2.2, 4.3); net.rotation.x = -Math.PI / 2;
}
function updateBlackMarket() { if (!bmFire) return; const t = performance.now() / 1000; bmFire.scale.set(1 + Math.sin(t * 13) * 0.1, 1 + Math.sin(t * 9) * 0.18, 1 + Math.cos(t * 11) * 0.1); bmLight.intensity = 1.6 + Math.sin(t * 17) * 0.4; }
let pbBuilt = false, pbBalls = null;
function buildPaintball() {
  pbBuilt = true; const P = g.PB;
  for (const k of P.bunk) { const m = new THREE.Mesh(new THREE.CylinderGeometry(k.r * 0.85, k.r, 1.5, 14), mat(k.col)); m.position.set(k.x, hAt(k.x, k.y) + 0.75, k.y); scene.add(m);
    const t = new THREE.Mesh(new THREE.SphereGeometry(k.r * 0.85, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(k.col)); t.position.set(k.x, hAt(k.x, k.y) + 1.5, k.y); scene.add(t); }
  const net = new THREE.MeshBasicMaterial({color: 0x111111, transparent: true, opacity: 0.35, side: THREE.DoubleSide});
  const x0 = P.x0 - 1.5, x1 = P.x1 + 1.5, y0 = P.y0 - 1.5, y1 = P.y1 + 1.5;
  for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) { const L = Math.hypot(bx - ax, by - ay), m = new THREE.Mesh(new THREE.PlaneGeometry(L, 3), net);
    m.position.set((ax + bx) / 2, hAt((ax + bx) / 2, (ay + by) / 2) + 1.5, (ay + by) / 2); m.rotation.y = -Math.atan2(by - ay, bx - ax); scene.add(m); }
  pbBalls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({color: 0xffffff}), 200); pbBalls.count = 0; scene.add(pbBalls);
}
const pbM = new THREE.Matrix4(), pbC = new THREE.Color();
function updatePaintballs() {
  const B = g.pb.balls; pbBalls.count = Math.min(200, B.length);
  for (let i = 0; i < pbBalls.count; i++) { const b = B[i]; pbM.makeTranslation(b.x, hAt(b.x, b.y) + 1.2, b.y); pbBalls.setMatrixAt(i, pbM); pbBalls.setColorAt(i, pbC.set(b.team === 'blue' ? '#ffe23a' : '#ff3fbf')); }
  pbBalls.instanceMatrix.needsUpdate = true; if (pbBalls.instanceColor) pbBalls.instanceColor.needsUpdate = true;
}
let bpBuilt = false;
function buildBikePark() {
  bpBuilt = true; if (!g.BP) return; const wood = mat('#c49a62'), dark = mat('#5a3f22');
  for (const r of g.BP.ramps) {                       // a wedge rising toward the lip, sitting on the terrain
    const sh = new THREE.Shape(); sh.moveTo(-r.len / 2, 0);
    for (let i = 0; i <= 8; i++) { const t = i / 8; sh.lineTo(-r.len / 2 + r.len * t, r.top * t * t * 0.6 + r.top * t * 0.4); }
    sh.lineTo(r.len / 2, 0); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, {depth: r.w, bevelEnabled: false}); geo.translate(0, 0, -r.w / 2);
    const m = new THREE.Mesh(geo, wood); m.position.set(r.x, hAt(r.x, r.y), r.y); m.rotation.y = -r.h; scene.add(m);
    for (const z of [-r.w / 2, r.w / 2]) { const p = new THREE.Mesh(box(0.15, r.top + 0.1, 0.15), dark); p.position.set(r.x + r.c * (r.len / 2 - 0.1) - r.s * z, hAt(r.x, r.y) + (r.top + 0.1) / 2, r.y + r.s * (r.len / 2 - 0.1) + r.c * z); scene.add(p); }
  }
}
function updatePeople(a) {
  if (!bpBuilt) buildBikePark();
  updateFishing();
  const seen = new Set();
  const show = (p, S, seat) => { if (Math.abs(p.x - a.x) > 140 || Math.abs(p.y - a.y) > 140) return;
    let m = people.get(p); if (m && m.userData.lookV !== p.lookV) { scene.remove(m); people.delete(p); m = null; }
    if (!m) { m = personMesh(p); people.set(p, m); scene.add(m); } seen.add(p); placePerson(m, p, S, seat); };
  for (const n of g.npcs) if (!n.inside) show(n, 1.7);
  for (const n of g.locals) if (!n.gone) show(n, n.S || 1.7);
  for (const r of g.riders) if (!r.gone) { show(r, 1.7, r.down > 0 ? 0 : RIDE[r.kind === 'scooter' ? 'escoot' : 'bike']);
    let m = bikes.get(r); if (!m) { m = carMesh({kind: r.kind === 'scooter' ? 'escoot' : 'bike', color: r.kind === 'scooter' ? 4 : 1}); bikes.set(r, m); scene.add(m); }
    m.position.set(r.x, hAt(r.x, r.y), r.y); m.rotation.set(r.down > 0 ? Math.PI / 2 : 0, -(r.down > 0 ? (r.fall || r.h) : r.h), 0, 'YXZ'); }
  if (g.ewa && g.ewa.on) show(g.ewa, 2.1, (g.ewa.b.top3 || 5) + 0.05);
  if (g.player.mode === 'foot') show(g.ped, 1.8);
  else { const c = g.player.car, cm = carMeshes.get(c); if (cm && cm.userData.riderOn) { Object.assign(proxy, g.ped, {x: c.x, y: c.y, h: c.h, vx: 0, vy: 0, down: 0}); show(proxy, 1.8, RIDE[c.kind] || RIDE.bike); const pm = people.get(proxy); if (pm && c.z) pm.position.y += c.z; } }
  for (const c of g.kartRace ? g.kartRace.npcs : []) if (!c.dead) show(c.kartNpc.drv, 1.7, RIDE.kart);
  for (const m of g.monsters || []) if (!m.dead && m.x !== undefined) show(m, 2.2);
  if (!sledBuilt) { buildSledHill(); buildWinter(); }
  if (g.MFC && g.MFC.door) { if (!mfcSign) { const D = g.MFC.door, cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c2 = cv.getContext('2d'); c2.fillStyle = '#d81e1e'; c2.fillRect(0, 0, 256, 64); c2.fillStyle = '#ffcf1a'; c2.font = 'bold 48px sans-serif'; c2.textAlign = 'center'; c2.fillText('MFC', 128, 50);
      mfcSign = new THREE.Mesh(box(4, 1, 0.2), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv)})); mfcSign.position.set(D.x - D.ux * 0.9, hAt(D.x, D.y) + 3.4, D.y - D.uy * 0.9); mfcSign.rotation.y = -Math.atan2(D.uy, D.ux) + Math.PI / 2; scene.add(mfcSign); }
    for (const c of g.MFC.cooks) show(c, 1.75); }
  if (!mbBuilt) buildMBase(); updateMBase(); if (g.MB) for (const q of g.MB.sold) show(q, 1.75);
  if (!bunkBuilt) buildBunker(); updateBunker(); if (g.BUNK) for (const q of g.BUNK.guards) show(q, 1.75);
  if (!bmBuilt) buildBlackMarket(); updateBlackMarket(); if (g.BM && g.BM.seller) show(g.BM.seller, 1.75);
  if (g.PB) { if (!pbBuilt) buildPaintball(); for (const p of g.pb.players) show(p, 1.7); updatePaintballs(); }
  for (const [p, m] of people) if (!seen.has(p)) { scene.remove(m); people.delete(p); }
  for (const [r, m] of bikes) if (r.gone || Math.abs(r.x - a.x) > 140 || Math.abs(r.y - a.y) > 140) { scene.remove(m); bikes.delete(r); }
}

// ------------------------------------------------------------ balls, explosions, the "get in" marker
let glowTex;
function buildMisc() {
  glowTex = texCanvas(64, 64, (x, w) => { const gr = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, w); });
  for (let i = 0; i < 260; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, transparent: true, depthWrite: false})); s.visible = false; scene.add(s); fxPool.push(s); }
  enterMark = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 4).rotateX(Math.PI), mat('#ffcf1a', true)); scene.add(enterMark);
}
function updateMisc(a) {
  const balls = g.balls;
  while (ballMeshes.length < balls.length) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), mat('#ffffff')); scene.add(m); ballMeshes.push(m); }
  balls.forEach((b, i) => { ballMeshes[i].position.set(b.x, hAt(b.x, b.y) + 0.2, b.y); ballMeshes[i].rotation.z = -(b.spin || 0); });
  let n = 0;
  for (const f of g.fx) { if (n >= fxPool.length) break; if (f.t < 0 || Math.abs(f.x - a.x) > 150 || Math.abs(f.y - a.y) > 150) continue;
    const s = fxPool[n++], q = Math.min(1, f.t / f.T), r = f.r0 + (f.r1 - f.r0) * q;
    s.visible = true; s.position.set(f.x, hAt(f.x, f.y) + (f.h0 !== undefined ? f.h0 + (f.rise || 0) * q : 0.5 + r * 0.6 + (f.add ? 0 : q * 4)), f.y); s.scale.setScalar(r * 2.2);
    s.material.color.setRGB(...f.col.split(',').map(v => v / 255)); s.material.opacity = (f.a ?? 1) * (1 - q); s.material.blending = f.add ? THREE.AdditiveBlending : THREE.NormalBlending; }
  for (; n < fxPool.length; n++) fxPool[n].visible = false;
  const c = g.player.mode === 'foot' && !(g.ped.down > 0) ? g.nearestEnterable() : null;
  enterMark.visible = !!c; if (c) enterMark.position.set(c.x, hAt(c.x, c.y) + 3.2 + Math.sin(performance.now() / 160) * 0.3, c.y);
}

// ------------------------------------------------------------ camera, light, render
function project(x, y, h) {
  const v = tmpP.set(x, h + hAt(x, y), y), d = new THREE.Vector3(); camera.getWorldDirection(d);
  const front = d.dot(v.clone().sub(camera.position)) > 0;
  v.project(camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, front];
}
const dist0 = v => v === 1 ? 16 : 8;
function render() {
  const a = g.actor(), dt = Math.min(0.05, g.dt3 || 0.016), foot = g.player.mode === 'foot', sp = Math.hypot(a.vx, a.vy);
  // which way the camera looks
  let want = a.h;
  if (!foot && sp > 3) { const vh = Math.atan2(a.vy, a.vx); if (Math.abs(angDiff(vh, a.h)) > 2) want = a.h; else want = vh; }
  camYaw = first ? want : camYaw + angDiff(want, camYaw) * Math.min(1, dt * (foot ? 8 : 3.5));
  const LK = g.G3.look || (g.G3.look = {yaw: 0, pitch: 0}), dx = Math.cos(camYaw + LK.yaw), dy = Math.sin(camYaw + LK.yaw);   // mouse free-look orbits the camera only
  let px, py, pz, lx, ly, lz, groundAhead;
  if (view === 2) {                                 // high, north-up: closest to the 2D game
    px = a.x; py = 70; pz = a.y + 38; lx = a.x; ly = 0; lz = a.y - 2; groundAhead = 0;
  } else {
    const far2 = view === 1, dist = foot ? (far2 ? 9 : 4.6) : (far2 ? 16 : 8 + Math.min(sp, 40) * 0.1), hgt = foot ? (far2 ? 6 : 2.4) : (far2 ? 8.5 : 3.4);
    const pc = Math.cos(LK.pitch), ps = Math.sin(LK.pitch); px = a.x - dx * dist * pc; pz = a.y - dy * dist * pc; py = hgt + dist * ps * 1.2; lx = a.x + dx * 6; lz = a.y + dy * 6; ly = foot ? 1.3 : 1.0; groundAhead = far2 ? 30 : 38;
  }
  if (!foot && g.K(g.player.car).plane && view !== 2) { const c = g.player.car, L = g.K(c).L, up = (c.alt || 0) * g.AIR.alt;
    px = a.x - dx * (dist0(view) + L * 1.2); pz = a.y - dy * (dist0(view) + L * 1.2); py += L * 0.35 + up; ly += up + L * 0.1; lx = a.x + dx * L; lz = a.y + dy * L; }
  const teslaAir = !foot && g.player.car.kind === 'roadsterAir';
  if (teslaAir) { const up = (g.player.car.alt || 0) * g.AIR.alt;   // chase cam: just behind and above the flying Tesla, looking at it
    if (view === 2) py += up * 1.8; else { const d = view === 1 ? 16 : 10; px = a.x - dx * d; pz = a.y - dy * d; py = up + (view === 1 ? 6 : 3.6); lx = a.x + dx * 5; lz = a.y + dy * 5; ly = up + 0.8; } }
  if (!foot && view === 2 && g.K(g.player.car).plane) py += 40 + (g.player.car.alt || 0) * 60;
  if (!foot && view !== 2 && !g.K(g.player.car).plane && g.K(g.player.car).L > 12) { const L = g.K(g.player.car).L;   // huge vehicles (Ratte): pull the camera back and up
    px = a.x - dx * (dist0(view) + L * 0.9); pz = a.y - dy * (dist0(view) + L * 0.9); py += L * 0.45; ly += L * 0.12; }
  if (!foot && view === 2 && g.K(g.player.car).L > 12) py += 40;
  const ha = hAt(a.x, a.y); py += ha; ly += ha; py = Math.max(py, hAt(px, pz) + 1.2);
  const k = first ? 1 : Math.min(1, dt * (view === 2 ? 6 : 7));
  camPos.lerp(tmpP.set(px, py, pz), k); camLook.lerp(new THREE.Vector3(lx, ly, lz), k);
  if (first) { camPos.set(px, py, pz); camLook.set(lx, ly, lz); }
  if (teslaAir) { camPos.y = py; camLook.y = ly; }      // no vertical lag while climbing
  first = false;
  const sh = (g.cam.shake || 0) * 0.6;
  camera.position.set(camPos.x + (Math.random() - .5) * sh, camPos.y + (Math.random() - .5) * sh, camPos.z + (Math.random() - .5) * sh); camera.lookAt(camLook);
  if (g.G3.dbgCam) g.G3.dbgCam(camera, hAt);
  scene.fog.near = view === 2 ? 200 : 110; scene.fog.far = view === 2 ? 480 : 330;
  // ground texture around the area we look at
  const gx = view === 2 ? a.x : a.x + dx * groundAhead, gy = view === 2 ? a.y - 8 : a.y + dy * groundAhead;
  g.cam.x = a.x; g.cam.y = a.y;
  // slow device: redraw the ground every other frame and render fewer pixels
  avgDt = avgDt * 0.95 + dt * 0.05; frameN++;
  if (avgDt > 1 / 38 && !slow) { slow = true; R.setPixelRatio(1); }
  if (!slow || frameN % 2 === 0 || Math.hypot(gx - lastG[0], gy - lastG[1]) > 6) { updateNear(gx, gy); lastG = [gx, gy]; }
  // day and night
  const dk = g.darkness();
  hemi.intensity = 1.9 * (1 - 0.78 * dk); sun.intensity = 1.7 * (1 - 0.95 * dk);
  const sky = tmpC.set(skyDome ? '#dfeaf3' : '#cfe3f2').lerp(new THREE.Color('#0b1230'), dk); scene.background.copy(sky); scene.fog.color.copy(sky);
  if (skyDome) { skyDome.position.copy(camera.position); skyDome.material.color.setScalar(1 - 0.9 * dk); }
  if (HQ) { sun.target.position.set(a.x, hAt(a.x, a.y), a.y); sun.position.set(a.x - 80, hAt(a.x, a.y) + 90, a.y - 55); }
  winMat.emissiveIntensity = dk * 0.9; scene.environmentIntensity = 1 - 0.85 * dk; lampHeadMat.color.set(dk > 0.2 ? '#fff1b8' : '#9a9a92');
  // buildings blown up since the last frame
  for (const ch of chunks.values()) { let d = 0; for (const b of ch.list) if (b.destroyed) d++; if (d !== ch.dead) rebuildChunk(ch); }
  if ((postT -= dt) <= 0) { postT = 0.4; updatePosts(); }
  updateForest(a); updateCars(a, dk); updatePeople(a); updateMisc(a);
  R.render(scene, camera);
}

// ---------------------------------------------------------------- winter rides in full 3D: sled / ski run and the ski jump (own renderer over the mini-game screen)
let RR = null, RS = null, RC = null, rideCvs = null, rideFor = null, RO = {};
export function rideHide() { if (rideCvs) rideCvs.style.display = 'none'; }
function rideMat(c, o = {}) { return new THREE.MeshStandardMaterial({color: c, roughness: 0.8, ...o}); }
function riderMesh(d) {                              // the player on a sled / skis / snowboard
  const grp = new THREE.Group(), body = new THREE.Group(); grp.add(body);
  let p; try { p = personMesh(g.ped); } catch (e) { p = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1, 4, 8), rideMat('#e0322a')); p.position.y = 0.9; }
  p.rotation.y = Math.PI / 2; body.add(p);           // person faces +x; turn to face -z (downhill)
  const col = d.col || '#e33';
  if (d.type === 'narty') { for (const sx of [-0.18, 0.18]) { const ski = new THREE.Mesh(box(0.1, 0.05, 1.9), rideMat(col, {roughness: 0.3})); ski.position.set(sx, 0.03, -0.1); grp.add(ski); } }
  else if (d.type === 'snowboard') { const b = new THREE.Mesh(box(0.32, 0.05, 1.6), rideMat(col, {roughness: 0.3})); b.position.y = 0.03; grp.add(b); body.rotation.y = 1.2; }
  else if (d.jumper) { for (const sx of [-0.13, 0.13]) { const ski = new THREE.Mesh(box(0.11, 0.04, 2.6), rideMat('#ffcf1a', {roughness: 0.3})); ski.position.set(sx, 0.02, -0.3); grp.add(ski); } }
  else { const L = d.id === 'jablko' ? 0 : 1.6;
    if (!L) { const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.55, 0.12, 20), rideMat(col, {roughness: 0.4})); disc.position.y = 0.08; grp.add(disc); }
    else { const deck = new THREE.Mesh(box(0.7, 0.14, L), rideMat(col, {roughness: 0.45, metalness: d.th ? 0.5 : 0})); deck.position.y = 0.3; grp.add(deck);
      for (const sx of [-0.33, 0.33]) { const run = new THREE.Mesh(box(0.06, 0.06, L + 0.3), rideMat('#333', {metalness: 0.7, roughness: 0.3})); run.position.set(sx, 0.06, -0.1); grp.add(run);
        for (const z of [-0.5, 0.5]) { const leg = new THREE.Mesh(box(0.05, 0.25, 0.05), rideMat('#333')); leg.position.set(sx, 0.18, z); grp.add(leg); } }
      if (d.th) { const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 12), rideMat('#555', {metalness: 0.8, roughness: 0.3})); eng.rotation.x = Math.PI / 2; eng.position.set(0, 0.45, L / 2 + 0.1); grp.add(eng);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.2, 10), new THREE.MeshBasicMaterial({color: 0xffa030, transparent: true, opacity: 0.85})); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.45, L / 2 + 1); grp.add(fl); grp.userData.flame = fl; } }
    body.position.y = L ? 0.2 : 0.05; p.scale.set(1, 0.75, 1); }
  if (d.th && !grp.userData.flame) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1, 10), new THREE.MeshBasicMaterial({color: 0xffa030, transparent: true, opacity: 0.85})); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 1.0, 0.9); grp.add(fl); grp.userData.flame = fl; }
  grp.userData.body = body; return grp;
}
function rideBase(fogNear, fogFar) {
  RS = new THREE.Scene(); RS.background = new THREE.Color('#cfe4f6'); RS.fog = new THREE.Fog('#dce9f4', fogNear, fogFar);
  RS.add(new THREE.HemisphereLight('#ffffff', '#b8c8d8', 1.6)); const sl = new THREE.DirectionalLight('#fff6e0', 1.6); sl.position.set(60, 120, 40); RS.add(sl);
  RC = new THREE.PerspectiveCamera(62, 1, 0.3, 9000); RO = {};
}
function inst(geo, m, list) { const im = new THREE.InstancedMesh(geo, m, Math.max(1, list.length)); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  list.forEach((t, i) => { sc.set(t.s || 1, t.s || 1, t.s || 1); M.compose(new THREE.Vector3(t.x, t.y, t.z), q, sc); im.setMatrixAt(i, M); }); im.count = list.length; return im; }
function buildSlope(s) {
  rideBase(60, 420);
  const a = Math.atan2(s.ALT, s.LEN), G = new THREE.Group(); G.rotation.x = -a; RS.add(G); RO.G = G;
  const len = s.LEN + 400, snow = rideMat('#f6f9fc'), lane = rideMat('#ffffff', {roughness: 0.55, emissive: '#c8d4e0', emissiveIntensity: 0.55});
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(260, len), rideMat('#e9f0f7', {emissive: '#b8c4d0', emissiveIntensity: 0.45})); gnd.rotation.x = -Math.PI / 2; gnd.position.set(0, -0.02, -len / 2 + 150); G.add(gnd);
  const ln = new THREE.Mesh(new THREE.PlaneGeometry(s.HALF * 2, len), lane); ln.rotation.x = -Math.PI / 2; ln.position.set(0, 0, -len / 2 + 150); G.add(ln);
  const marks = []; for (let y = 0; y < s.LEN + 60; y += 6) for (const sx of [-1, 1]) marks.push({x: sx * s.HALF, y: 0.5, z: -y});
  G.add(inst(box(0.12, 1, 0.12), rideMat('#e33'), marks));
  const trees = [...s.trees.map(t => ({x: t.x, y: 0, z: -t.y, s: 1.4 + ((t.y * 7) % 1) * 0.8})), ...s.obs.filter(o => o.k === 'tree').map(o => ({x: o.x, y: 0, z: -o.y, s: 1.1}))];
  const cone = new THREE.ConeGeometry(1.6, 4.5, 7); cone.translate(0, 3.2, 0); const top = new THREE.ConeGeometry(1.0, 1.4, 7); top.translate(0, 4.6, 0); const tr = box(0.35, 1.2, 0.35); tr.translate(0, 0.6, 0);
  G.add(inst(cone, rideMat('#2f5a35'), trees), inst(top, rideMat('#ffffff'), trees), inst(tr, rideMat('#5a3a22'), trees));
  const rk = new THREE.DodecahedronGeometry(0.9, 0); rk.scale(1, 0.6, 1); G.add(inst(rk, rideMat('#6a6e74'), s.obs.filter(o => o.k === 'rock').map(o => ({x: o.x, y: 0.3, z: -o.y}))));
  RO.gates = [];
  for (const o of s.obs) {
    if (o.k === 'gate') { const gg = new THREE.Group(), m = rideMat(s.ski ? (RO.gates.length % 2 ? '#2a6fd6' : '#e33') : '#2a7');
      for (const sx of [-o.r, o.r]) { const pl = new THREE.Mesh(box(0.12, 1.8, 0.12), m); pl.position.set(sx, 0.9, 0); gg.add(pl); }
      const ban = new THREE.Mesh(box(o.r * 2, 0.35, 0.04), m); ban.position.y = 1.7; gg.add(ban); gg.position.set(o.x, 0, -o.y); G.add(gg); RO.gates.push([o, ban]); }
    else if (o.k === 'ramp') { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-3.2, 0); sh.lineTo(0, 1.1); sh.closePath();
      const rg = new THREE.ExtrudeGeometry(sh, {depth: o.r * 2, bevelEnabled: false}); rg.translate(0, 0, -o.r); const rm = new THREE.Mesh(rg, rideMat('#b8d4ee')); rm.rotation.y = Math.PI / 2; rm.position.set(o.x, 0, -o.y + 1.6); G.add(rm);
      const st = new THREE.Mesh(box(o.r * 2, 0.08, 0.15), rideMat('#ffcf1a')); st.position.set(o.x, 1.12, -o.y - 1.6 + 1.6); G.add(st); } }
  const fin = new THREE.Group(); for (const sx of [-s.HALF, s.HALF]) { const pl = new THREE.Mesh(box(0.4, 5, 0.4), rideMat('#333')); pl.position.set(sx, 2.5, 0); fin.add(pl); }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const cx = cv.getContext('2d'); cx.fillStyle = '#c03a2a'; cx.fillRect(0, 0, 512, 64); cx.fillStyle = '#fff'; cx.font = 'bold 44px sans-serif'; cx.textAlign = 'center'; cx.fillText('META', 256, 48);
  const ban = new THREE.Mesh(box(s.HALF * 2, 1.6, 0.1), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv)})); ban.position.y = 4.4; fin.add(ban); fin.position.z = -s.LEN; G.add(fin);
  const mtn = new THREE.Mesh(new THREE.ConeGeometry(1800, 2600, 12), rideMat('#dfe8f0')); mtn.position.set(-2500, 0, -1500); RS.add(mtn);   // distant peaks
  const mtn2 = mtn.clone(); mtn2.position.set(2600, -300, -2200); RS.add(mtn2);
  RO.rider = riderMesh(s.d); G.add(RO.rider); RO.cam = new THREE.Vector3(); RO.look = new THREE.Vector3(); RO.first = true;
}
function updateSlope(s) {
  const G = RO.G, r = RO.rider, lift = s.air > 0 ? Math.sin(Math.min(1, s.air) * Math.PI) * 1.6 + 0.3 : 0;
  r.position.set(s.x, lift, -s.pos); r.rotation.set(0, (s.hurt > 0 ? s.hurt * 8 : 0) - s.vx * 0.025, -s.vx * 0.03);
  if (r.userData.flame) { r.userData.flame.visible = !!s.thr; r.userData.flame.scale.set(1, 0.7 + Math.random() * 0.6, 1); }
  for (const [o, ban] of RO.gates) if (o.hit) ban.material = RO.hitMat ??= rideMat('#9ad');
  G.updateMatrixWorld(true);
  const cp = G.localToWorld(new THREE.Vector3(s.x * 0.6, 3.2 + Math.min(3, s.v / 25), -s.pos + 8.5)), lp = G.localToWorld(new THREE.Vector3(s.x, 0.6, -s.pos - 14));
  if (RO.first) { RO.cam.copy(cp); RO.look.copy(lp); RO.first = false; } else { RO.cam.lerp(cp, 0.25); RO.look.lerp(lp, 0.3); }
  RC.position.copy(RO.cam); RC.lookAt(RO.look);
}
const JX = x => x < 0 ? 0 : x < 40 ? -3 - x * 0.35 * (x / 40) : x < 190 ? -3 - 14 - (x - 40) * 0.62 : -3 - 14 - 93 - (x - 190) * 0.62 * Math.max(0, 1 - (x - 190) / 60);   // same profile as JH.land
function buildJump(s) {
  rideBase(400, 7000);
  const inA = 0.6, H = 2000, inL = H / Math.sin(inA), snow = rideMat('#f6f9fc'), grey = rideMat('#8a9aaa'), red = rideMat('#c03a2a');
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(9000, 12000), rideMat('#e6eef6')); gnd.rotation.x = -Math.PI / 2; gnd.position.set(0, -125, 1000); RS.add(gnd);
  // landing hill: the profile x -> three -z, height = JX(x); 40 m wide
  const pts = []; for (let x = -6; x <= 320; x += 4) pts.push([x, JX(x)]);
  const shp = new THREE.Shape(); shp.moveTo(-6, -125); for (const [x, y] of pts) shp.lineTo(x, y); shp.lineTo(320, -125); shp.closePath();
  const hg = new THREE.ExtrudeGeometry(shp, {depth: 44, bevelEnabled: false}); hg.translate(0, 0, -22); const hill = new THREE.Mesh(hg, snow); hill.rotation.y = Math.PI / 2; RS.add(hill);   // local x -> world -z
  for (const m of [50, 80, 110, 130, 150]) for (const sx of [-20, 20]) { const mk = new THREE.Mesh(box(0.5, 2.2, 0.5), rideMat(m === 110 ? '#e33' : '#2a6fd6')); mk.position.set(sx, JX(m) + 1.1, -m); RS.add(mk); }
  const kl = new THREE.Mesh(box(40, 0.06, 0.6), rideMat('#e33')); kl.position.set(0, JX(110) + 0.05, -110); kl.rotation.x = Math.atan(0.62); RS.add(kl);
  // in-run: from the lip (0,0) back and up to the 2000 m tower
  const dir = new THREE.Vector3(0, Math.sin(inA), Math.cos(inA)), mid = dir.clone().multiplyScalar(inL / 2);
  const ramp = new THREE.Mesh(box(5, 1.2, inL), grey); ramp.position.copy(mid).add(new THREE.Vector3(0, -0.7, 0)); ramp.rotation.x = -inA; RS.add(ramp);
  const track = new THREE.Mesh(box(2.4, 0.2, inL), snow); track.position.copy(mid); track.rotation.x = -inA; RS.add(track);
  for (const sx of [-2.5, 2.5]) { const rail = new THREE.Mesh(box(0.15, 0.15, inL), red); rail.position.copy(mid).add(new THREE.Vector3(sx, 1, 0)); rail.rotation.x = -inA; RS.add(rail); }
  const legs = []; for (let t = 60; t < inL; t += 90) { const p = dir.clone().multiplyScalar(t); const hgt = p.y + 125; legs.push({x: 0, y: p.y - hgt / 2, z: p.z, h: hgt}); }
  for (const l of legs) { const m = new THREE.Mesh(box(3, l.h, 3), grey); m.position.set(l.x, l.y, l.z); RS.add(m); }
  const topP = dir.clone().multiplyScalar(inL); const tw = new THREE.Mesh(box(16, 40, 16), red); tw.position.copy(topP).add(new THREE.Vector3(0, 12, 6)); RS.add(tw);
  const lip = new THREE.Mesh(box(5, 1.5, 3), grey); lip.position.set(0, -0.9, 1.4); RS.add(lip);
  for (let i = 0; i < 50; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(3, 10, 7), rideMat('#2f5a35')); const sd = i % 2 ? 1 : -1; t.position.set(sd * (40 + (i * 37) % 120), -120, -((i * 53) % 360) + 30); RS.add(t); }
  const crowd = []; for (let i = 0; i < 160; i++) crowd.push({x: (i % 2 ? 1 : -1) * (24 + (i % 5)), y: JX(200 + (i % 40) * 2) + 0.9, z: -(200 + (i % 40) * 2)});
  RS.add(inst(box(0.6, 1.7, 0.5), rideMat('#c33'), crowd.filter((_, i) => i % 3 === 0)), inst(box(0.6, 1.7, 0.5), rideMat('#36c'), crowd.filter((_, i) => i % 3 === 1)), inst(box(0.6, 1.7, 0.5), rideMat('#fc3'), crowd.filter((_, i) => i % 3 === 2)));
  RO.rider = riderMesh({jumper: true}); RS.add(RO.rider); RO.cam = new THREE.Vector3(); RO.look = new THREE.Vector3(); RO.first = true; RO.inA = inA; RO.topP = topP;
}
function updateJump(s) {
  const r = RO.rider, inA = RO.inA, b = r.userData.body;
  let wx, wy, pitch = 0;
  if (s.ph === 'inrun' || s.intro > 0) { const left = 120 - (s.d || 0); wx = -left * Math.cos(inA); wy = left * Math.sin(inA); pitch = inA; b.rotation.set(-0.9, 0, 0); b.position.set(0, -0.2, 0.2); }
  else if (s.ph === 'fly') { wx = s.x; wy = s.y; pitch = -Math.atan2(s.vy, s.vx) * 0.6 + s.pose * 0.6; b.rotation.set(-1.25 - s.pose * 0.3, 0, 0); b.position.set(0, 0.2, 0.3); }
  else { wx = s.x; wy = JX(s.x); pitch = 0.5; b.rotation.set(s.fell ? 1.4 : -0.2, 0, 0); b.position.set(0, 0, 0); }
  r.position.set(0, wy + 0.05, -wx); r.rotation.set(pitch, 0, s.fell && s.ph === 'land' ? 1.3 : 0, 'XYZ');
  let cp, lp;
  if (s.intro > 0) { cp = new THREE.Vector3(1900, 900, -700); lp = new THREE.Vector3(0, 700, 900); RO.first = true; }
  else if (s.ph === 'inrun') { const si = Math.sin(inA), co = Math.cos(inA); cp = new THREE.Vector3(1.2, wy + 9 * si + 2.6, -wx + 9 * co); lp = new THREE.Vector3(0, wy - 20 * si + 0.5, -wx - 20 * co); }
  else if (s.ph === 'fly') { cp = new THREE.Vector3(9, wy + 4, -wx + 9); lp = new THREE.Vector3(0, wy - 3, -wx - 10); }
  else { cp = new THREE.Vector3(14, wy + 5, -wx + 6); lp = new THREE.Vector3(0, wy, -wx - 4); }
  if (RO.first) { RO.cam.copy(cp); RO.look.copy(lp); RO.first = s.intro > 0; } else { RO.cam.lerp(cp, 0.2); RO.look.lerp(lp, 0.3); }
  RC.position.copy(RO.cam); RC.lookAt(RO.look);
}
export function rideDraw(k, s, under) {
  try {
    if (!rideCvs) { rideCvs = document.createElement('canvas'); rideCvs.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; under.parentElement.insertBefore(rideCvs, under);
      RR = new THREE.WebGLRenderer({canvas: rideCvs, antialias: true}); RR.setPixelRatio(Math.min(devicePixelRatio, 1.5)); }
    rideCvs.style.display = '';
    const w = under.clientWidth, h = under.clientHeight; if (RR.domElement.width !== Math.floor(w * RR.getPixelRatio())) RR.setSize(w, h, false);
    if (rideFor !== s) { rideFor = s; if (k === 'sled') buildSlope(s); else buildJump(s); }
    RC.aspect = w / h; RC.updateProjectionMatrix();
    if (k === 'sled') updateSlope(s); else updateJump(s);
    RR.render(RS, RC); return true;
  } catch (e) { console.error(e); return false; }
}
