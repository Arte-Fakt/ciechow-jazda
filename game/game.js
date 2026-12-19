// Ciechów – top-down driving prototype. World units: metres, +x east, +y south.
{
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const mini = $('mini'), mctx = mini.getContext('2d');
let W = 0, H = 0, DPR = 1;

const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');

// ---------------------------------------------------------------- styles
const ROAD_FILL = {tertiary:'#38393b', unclassified:'#3e3f41', residential:'#414244', living_street:'#48494a',
  service:'#4b4c4d', track:'#9d845b', footway:'#cdc4ab', path:'#b6a27a', cycleway:'#b06a55', steps:'#b8b8b8'};
const ROAD_ORDER = ['path','footway','cycleway','steps','track','service','living_street','residential','unclassified','tertiary'];
const PAVED = new Set(['tertiary','unclassified','residential','living_street','service']);
const AREA_ORDER = ['farmland','grass','residential','allotments','scrub','cemetery','industrial','parking','pitch','forest','water'];
const ROOF = {house:'#b4553d', apartments:'#8d8f97', church:'#7b5a44', chapel:'#7b5a44', outbuilding:'#97795b',
  garages:'#6d6d6f', warehouse:'#7e8790', industrial:'#7e8790', supermarket:'#c23a2c', school:'#a46a3e',
  sty:'#97795b', retail:'#b84b3a', construction:'#c2b280', service:'#8a8a8a', residential:'#b4553d',
  transformer_tower:'#777', yes:'#a85b42'};

function noisePattern(base, spots, sizePx, metres, extra) {
  const c = document.createElement('canvas'); c.width = c.height = sizePx;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, sizePx, sizePx);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [col, n, r] of spots) { g.fillStyle = col;
    for (let i = 0; i < n; i++) { const x = rnd() * sizePx, y = rnd() * sizePx, rr = r * (0.5 + rnd());
      for (const dx of [0, -sizePx, sizePx]) for (const dy of [0, -sizePx, sizePx]) { g.beginPath(); g.arc(x + dx, y + dy, rr, 0, 7); g.fill(); } } }
  if (extra) extra(g, sizePx);
  const p = ctx.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(metres / sizePx)); return p;
}
let FILL;
function makePatterns() {
  FILL = {
    ground: noisePattern('#7aa851', [['#6e9a47', 260, 2], ['#86b45c', 200, 1.6]], 128, 24),
    grass: noisePattern('#82b158', [['#74a24d', 220, 2], ['#8fbd63', 160, 1.5]], 128, 24),
    residential: noisePattern('#94b86c', [['#86aa60', 200, 2], ['#a0c378', 120, 1.4]], 128, 24),
    allotments: noisePattern('#9db863', [['#7f9c4a', 120, 3], ['#b7c97a', 90, 2]], 128, 30),
    scrub: noisePattern('#6f9a48', [['#5b833b', 60, 6], ['#80aa55', 40, 4]], 128, 30),
    cemetery: noisePattern('#7c9a68', [['#6c8a5a', 80, 4]], 128, 30),
    forest: noisePattern('#355d2c', [['#2c5025', 40, 9], ['#3f6c34', 40, 7], ['#4a7a3c', 25, 4]], 128, 32),
    farmland: noisePattern('#cbc386', [['#c0b879', 80, 2]], 128, 24, (g, s) => {
      g.strokeStyle = 'rgba(150,140,80,.45)'; g.lineWidth = 3;
      for (let i = -s; i < 2 * s; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s * 0.6, s); g.stroke(); } }),
    industrial: noisePattern('#9e9a92', [['#928e86', 160, 2], ['#aaa69e', 120, 1.5]], 128, 24),
    parking: noisePattern('#7b7b7b', [['#737373', 160, 1.5]], 128, 20),
    pitch: '#5aa84a', water: '#3f7fbf',
  };
}

// ---------------------------------------------------------------- data
let M, P, roads = [], buildings = [], areas = [], lines = [], water = [], rails = [];
const bboxOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
  return [a, b, c, d]; };
const pathOf = (p, close) => { const q = new Path2D(); q.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); if (close) q.closePath(); return q; };

function prepare(m) {
  M = m; P = m.playable;
  roads = m.roads.map(r => ({...r, bb: bboxOf(r.p), path: pathOf(r.p)}))
    .sort((a, b) => ROAD_ORDER.indexOf(a.c) - ROAD_ORDER.indexOf(b.c));
  buildings = m.buildings.map(b => ({...b, bb: bboxOf(b.p), path: pathOf(b.p, true),
    shadow: (() => { const s = 1.2 + b.l * 1.1, q = b.p.map((v, i) => v + s); return pathOf(q, true); })()}));
  areas = m.areas.map(a => ({...a, bb: bboxOf(a.p), path: pathOf(a.p, true)}))
    .sort((a, b) => AREA_ORDER.indexOf(a.k) - AREA_ORDER.indexOf(b.k));
  lines = m.lines.map(l => ({...l, bb: bboxOf(l.p), path: pathOf(l.p)}));
  water = m.water.map(w => ({...w, bb: bboxOf(w.p), path: pathOf(w.p)}));
  rails = m.rails.map(r => ({...r, bb: bboxOf(r.p), path: pathOf(r.p)}));
  buildGrids(); buildSurface(); buildMinimap();
}

// spatial grids (buildings for collisions, road segments for names / respawn)
const CELL = 16;
let bGrid = new Map(), sGrid = new Map(), segs = [];
const key = (cx, cy) => cx * 100003 + cy;
function addGrid(g, bb, item) {
  for (let cx = Math.floor(bb[0] / CELL); cx <= Math.floor(bb[2] / CELL); cx++)
    for (let cy = Math.floor(bb[1] / CELL); cy <= Math.floor(bb[3] / CELL); cy++) {
      const k = key(cx, cy); let a = g.get(k); if (!a) g.set(k, a = []); a.push(item); } }
function buildGrids() {
  for (const b of buildings) addGrid(bGrid, b.bb, b);
  for (const r of roads) for (let i = 0; i + 3 < r.p.length; i += 2) {
    const s = {r, x1: r.p[i], y1: r.p[i + 1], x2: r.p[i + 2], y2: r.p[i + 3]}; segs.push(s);
    addGrid(sGrid, [Math.min(s.x1, s.x2) - 6, Math.min(s.y1, s.y2) - 6, Math.max(s.x1, s.x2) + 6, Math.max(s.y1, s.y2) + 6], s); }
}
function closestOnSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l)) : 0;
  return [x1 + dx * t, y1 + dy * t]; }

// surface mask, 2 m per pixel, over the playable area
const SM = 2; let surf = null, sw = 0, sh = 0;
function buildSurface() {
  sw = Math.ceil((P.maxX - P.minX) / SM); sh = Math.ceil((P.maxY - P.minY) / SM);
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, sw, sh);
  g.setTransform(1 / SM, 0, 0, 1 / SM, -P.minX / SM, -P.minY / SM);
  const col = {farmland: '#00ff00', forest: '#0000ff', industrial: '#ff0000', parking: '#ff0000', water: '#00ffff'};
  for (const a of areas) if (col[a.k]) { g.fillStyle = col[a.k]; g.fill(a.path); }
  g.lineCap = g.lineJoin = 'round';
  for (const w of water) { g.strokeStyle = '#00ffff'; g.lineWidth = Math.max(w.w, 2); g.stroke(w.path); }
  for (const r of roads) { g.strokeStyle = PAVED.has(r.c) ? '#ff0000' : '#ffff00'; g.lineWidth = r.w + 1; g.stroke(r.path); }
  surf = g.getImageData(0, 0, sw, sh).data;
}
const SURF = {
  paved:  {acc: 1,    drag: .12, grip: 13, brake: 1,   name: ''},
  track:  {acc: .85,  drag: .45, grip: 8,  brake: .8,  name: 'droga polna'},
  grass:  {acc: .7,   drag: .9,  grip: 6.5, brake: .7, name: 'trawa'},
  field:  {acc: .6,   drag: 1.3, grip: 5.5, brake: .6, name: 'pole'},
  forest: {acc: .45,  drag: 3.2, grip: 5,  brake: .6,  name: 'las'},
  water:  {acc: .3,   drag: 4.5, grip: 4,  brake: .5,  name: 'rów z wodą'},
};
function surfaceAt(x, y) {
  const i = Math.floor((x - P.minX) / SM), j = Math.floor((y - P.minY) / SM);
  if (!surf || i < 0 || j < 0 || i >= sw || j >= sh) return 'grass';
  const o = (j * sw + i) * 4, r = surf[o], g = surf[o + 1], b = surf[o + 2];
  if (r > 110) return g > 110 ? 'track' : 'paved';
  if (b > 110) return g > 110 ? 'water' : 'forest';
  return g > 110 ? 'field' : 'grass';
}

// ---------------------------------------------------------------- minimap
let miniImg = null, miniScale = 1, miniOn = true;
function buildMinimap() {
  const hCss = Math.min(isTouch ? 150 : 210, innerHeight * 0.3);
  miniScale = hCss / (P.maxY - P.minY);
  const wCss = (P.maxX - P.minX) * miniScale;
  mini.style.width = wCss + 'px'; mini.style.height = hCss + 'px';
  mini.width = Math.round(wCss * DPR); mini.height = Math.round(hCss * DPR);
  document.body.style.setProperty('--mh', (miniOn ? hCss + 4 : 0) + 'px');
  const c = document.createElement('canvas'); c.width = mini.width; c.height = mini.height;
  const g = c.getContext('2d'); const k = miniScale * DPR;
  g.setTransform(k, 0, 0, k, -P.minX * k, -P.minY * k);
  g.fillStyle = '#6f9a4a'; g.fillRect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY);
  const mc = {farmland: '#c4bd80', forest: '#2f5427', residential: '#8eb067', industrial: '#9a968e', water: '#3f7fbf'};
  for (const a of areas) if (mc[a.k]) { g.fillStyle = mc[a.k]; g.fill(a.path); }
  g.lineCap = g.lineJoin = 'round';
  for (const w of water) { g.strokeStyle = '#3f7fbf'; g.lineWidth = 6; g.stroke(w.path); }
  for (const r of roads) { if (!r.d) continue; g.strokeStyle = r.c === 'track' ? '#9d845b' : '#2b2b2b'; g.lineWidth = r.c === 'track' ? 7 : 14; g.stroke(r.path); }
  g.fillStyle = '#b35a3f'; for (const b of buildings) g.fill(b.path);
  miniImg = c;
}
function drawMinimap() {
  if (!miniOn || !miniImg) return;
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.drawImage(miniImg, 0, 0);
  const k = miniScale * DPR, x = (car.x - P.minX) * k, y = (car.y - P.minY) * k;
  mctx.save(); mctx.translate(x, y); mctx.rotate(car.h);
  mctx.fillStyle = '#ffcf1a'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5 * DPR;
  mctx.beginPath(); mctx.moveTo(7 * DPR, 0); mctx.lineTo(-5 * DPR, -5 * DPR); mctx.lineTo(-3 * DPR, 0); mctx.lineTo(-5 * DPR, 5 * DPR); mctx.closePath();
  mctx.fill(); mctx.stroke(); mctx.restore();
}

// ---------------------------------------------------------------- car sprite
const CAR_L = 4.4, CAR_W = 1.9, SPR = 40;
const sprite = (() => {
  const c = document.createElement('canvas'); c.width = CAR_L * SPR; c.height = CAR_W * SPR;
  const g = c.getContext('2d'); g.scale(SPR, SPR);
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  g.fillStyle = '#111'; for (const [x, y] of [[0.55, 0.02], [0.55, 1.6], [3.15, 0.02], [3.15, 1.6]]) { rr(x, y, 0.7, 0.28, 0.08); g.fill(); }
  const grd = g.createLinearGradient(0, 0, 0, CAR_W); grd.addColorStop(0, '#9c1712'); grd.addColorStop(.5, '#e0322a'); grd.addColorStop(1, '#9c1712');
  g.fillStyle = grd; rr(0.05, 0.1, 4.3, 1.7, 0.45); g.fill(); g.lineWidth = 0.06; g.strokeStyle = '#3a0705'; g.stroke();
  g.fillStyle = '#26333d'; rr(2.55, 0.28, 0.75, 1.34, 0.22); g.fill();       // windscreen
  g.fillStyle = '#26333d'; rr(0.75, 0.33, 0.5, 1.24, 0.18); g.fill();        // rear window
  g.fillStyle = '#c8261f'; rr(1.2, 0.3, 1.4, 1.3, 0.2); g.fill();            // roof
  g.fillStyle = 'rgba(255,255,255,.18)'; rr(1.3, 0.38, 1.2, 0.3, 0.12); g.fill();
  g.fillStyle = '#fff6c8'; rr(4.1, 0.2, 0.22, 0.38, 0.08); g.fill(); rr(4.1, 1.32, 0.22, 0.38, 0.08); g.fill();
  g.fillStyle = '#6d0d0a'; rr(0.06, 0.22, 0.16, 0.36, 0.06); g.fill(); rr(0.06, 1.32, 0.16, 0.36, 0.06); g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(3.4, 0.2, 0.05, 1.5);
  return c; })();

// ---------------------------------------------------------------- state
const car = {x: 0, y: 0, h: 0, vx: 0, vy: 0, steer: 0, braking: false, reverse: false};
const cam = {x: 0, y: 0, z: 8, shake: 0};
const keys = {up: 0, down: 0, left: 0, right: 0, hand: 0};
let skids = [], lastWheels = null, streetTimer = 0, running = false, sound = true;

function nearestRoadPoint(x, y, drivableOnly = true) {
  let best = null, bd = 1e18;
  for (const s of segs) { if (drivableOnly && !s.r.d) continue;
    const [cx, cy] = closestOnSeg(x, y, s.x1, s.y1, s.x2, s.y2);
    if (cx < P.minX + 5 || cx > P.maxX - 5 || cy < P.minY + 5 || cy > P.maxY - 5) continue;
    const d = (cx - x) ** 2 + (cy - y) ** 2; if (d < bd) { bd = d; best = {x: cx, y: cy, h: Math.atan2(s.y2 - s.y1, s.x2 - s.x1), s}; } }
  return best;
}
function respawn(x = car.x, y = car.y) {
  const p = nearestRoadPoint(x, y); if (!p) return;
  let h = p.h; if (Math.cos(h - car.h) < 0 && (car.vx || car.vy)) h += Math.PI;
  Object.assign(car, {x: p.x, y: p.y, h, vx: 0, vy: 0, steer: 0}); lastWheels = null;
}

// ---------------------------------------------------------------- collisions
function inPoly(p, x, y) { let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
  return c; }
function collideCircle(cx, cy, r) {   // returns push vector or null
  const cand = bGrid.get(key(Math.floor(cx / CELL), Math.floor(cy / CELL)));
  let px = 0, py = 0, hit = false;
  for (const b of cand || []) {
    if (cx + r < b.bb[0] || cx - r > b.bb[2] || cy + r < b.bb[1] || cy - r > b.bb[3]) continue;
    const p = b.p; let bd = 1e18, bx = 0, by = 0;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const [qx, qy] = closestOnSeg(cx, cy, p[j], p[j + 1], p[i], p[i + 1]);
      const d = (qx - cx) ** 2 + (qy - cy) ** 2; if (d < bd) { bd = d; bx = qx; by = qy; } }
    const d = Math.sqrt(bd) || 1e-6, inside = inPoly(p, cx, cy);
    if (inside) { px += (bx - cx) / d * (d + r); py += (by - cy) / d * (d + r); hit = true; }
    else if (d < r) { px += (cx - bx) / d * (r - d); py += (cy - by) / d * (r - d); hit = true; }
  }
  return hit ? [px, py] : null;
}
function resolveCollisions() {
  const fx = Math.cos(car.h), fy = Math.sin(car.h);
  for (let it = 0; it < 2; it++) for (const o of [-1.45, 0, 1.45]) for (const side of [-0.45, 0.45]) {
    const cx = car.x + fx * o - fy * side, cy = car.y + fy * o + fx * side;
    const push = collideCircle(cx, cy, 0.55); if (!push) continue;
    const l = Math.hypot(push[0], push[1]); if (l < 1e-6) continue;
    const nx = push[0] / l, ny = push[1] / l;
    car.x += push[0]; car.y += push[1];
    const vn = car.vx * nx + car.vy * ny;
    if (vn < 0) { car.vx -= 1.3 * vn * nx; car.vy -= 1.3 * vn * ny; car.vx *= .92; car.vy *= .92;
      cam.shake = Math.max(cam.shake, Math.min(-vn * 0.12, 1.4)); if (-vn > 4) bump(-vn);
      car.h += (o > 0 ? 1 : -1) * Math.sign(fx * -ny + fy * nx) * Math.min(-vn, 15) * 0.004; }
  }
  // map border
  const m = 1.6;
  if (car.x < P.minX + m) { car.x = P.minX + m; if (car.vx < 0) car.vx *= -0.3; }
  if (car.x > P.maxX - m) { car.x = P.maxX - m; if (car.vx > 0) car.vx *= -0.3; }
  if (car.y < P.minY + m) { car.y = P.minY + m; if (car.vy < 0) car.vy *= -0.3; }
  if (car.y > P.maxY - m) { car.y = P.maxY - m; if (car.vy > 0) car.vy *= -0.3; }
}

// ---------------------------------------------------------------- physics
function step(dt) {
  const fx = Math.cos(car.h), fy = Math.sin(car.h);
  let vf = car.vx * fx + car.vy * fy, vr = -car.vx * fy + car.vy * fx;
  const S = SURF[surfaceAt(car.x, car.y)];
  const thr = keys.up, brk = keys.down, hb = keys.hand;
  car.braking = false;
  if (thr) { if (vf < -0.5) { vf = Math.min(0, vf + 14 * dt); car.braking = true; }
             else vf += 8.5 * S.acc * Math.max(0, 1 - Math.max(vf, 0) / 42) * dt; }
  if (brk) { if (vf > 0.5) { vf = Math.max(0, vf - 15 * S.brake * dt); car.braking = true; }
             else if (vf > -10) vf -= 5 * S.acc * dt; }
  if (!thr && !brk) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.1 * dt);
  vf -= vf * S.drag * dt + 0.0024 * vf * Math.abs(vf) * dt;
  let grip = S.grip;
  if (hb) { vf -= Math.sign(vf) * Math.min(Math.abs(vf), 5 * dt); grip *= 0.14; car.braking = true; }
  vr *= Math.exp(-grip * dt);
  const target = keys.right - keys.left;
  car.steer += (target - car.steer) * Math.min(1, dt * 9);
  const sp = Math.abs(vf), sf = Math.min(sp / 3.5, 1) / (1 + sp / 19);
  car.h += car.steer * 2.5 * sf * Math.sign(vf) * (hb ? 1.6 : 1) * dt;
  car.vx = fx * vf - fy * vr; car.vy = fy * vf + fx * vr;
  car.x += car.vx * dt; car.y += car.vy * dt;
  car.reverse = vf < -0.3;
  resolveCollisions();
  // skid marks from the rear wheels
  const slide = Math.abs(vr) > 2.4 && sp > 3, lock = car.braking && sp > 7;
  const nfx = Math.cos(car.h), nfy = Math.sin(car.h);
  const w = [[-1.35, -0.75], [-1.35, 0.75]].map(([o, s]) => [car.x + nfx * o - nfy * s, car.y + nfy * o + nfx * s]);
  if ((slide || lock || (hb && sp > 3)) && lastWheels) {
    for (let i = 0; i < 2; i++) skids.push([lastWheels[i][0], lastWheels[i][1], w[i][0], w[i][1]]);
    if (skids.length > 3000) skids.splice(0, skids.length - 3000);
  }
  lastWheels = w;
  return vf;
}

// ---------------------------------------------------------------- audio
let ac = null, osc, osc2, gain, filt;
function startAudio() {
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    osc = ac.createOscillator(); osc.type = 'sawtooth'; osc2 = ac.createOscillator(); osc2.type = 'square';
    filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    gain = ac.createGain(); gain.gain.value = 0;
    osc.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(ac.destination);
    osc.start(); osc2.start();
  } catch (e) { ac = null; }
}
function engineSound(vf) {
  if (!ac) return;
  const v = Math.abs(vf), bands = [0, 9, 17, 25, 33, 60]; let gi = 0; while (v > bands[gi + 1]) gi++;
  const frac = (v - bands[gi]) / (bands[gi + 1] - bands[gi]);
  const rpm = 0.22 + 0.78 * frac * (keys.up || keys.down ? 1 : 0.7);
  const f = 38 + rpm * 95; const t = ac.currentTime;
  osc.frequency.setTargetAtTime(f, t, 0.05); osc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
  gain.gain.setTargetAtTime(sound && running ? 0.035 + (keys.up ? 0.03 : 0) : 0, t, 0.08);
}
let bumpAt = 0;
function bump(strength) {
  if (!ac || !sound || ac.currentTime - bumpAt < 0.15) return; bumpAt = ac.currentTime;
  const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 0.25, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const g = ac.createGain(); g.gain.value = Math.min(0.5, strength / 25); n.buffer = b; n.connect(g); g.connect(ac.destination); n.start();
}

// ---------------------------------------------------------------- rendering
function baseZoom() { return Math.max(8, Math.min(14, Math.min(W, H) / 56)); }
function draw(vf) {
  const z = cam.z, sx = (Math.random() - .5) * cam.shake * 6, sy = (Math.random() - .5) * cam.shake * 6;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2 - cam.x * z + sx), DPR * (H / 2 - cam.y * z + sy));
  const vx0 = cam.x - W / 2 / z - 10, vy0 = cam.y - H / 2 / z - 10, vx1 = cam.x + W / 2 / z + 10, vy1 = cam.y + H / 2 / z + 10;
  const vis = bb => !(bb[2] < vx0 || bb[0] > vx1 || bb[3] < vy0 || bb[1] > vy1);
  ctx.fillStyle = FILL.ground; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  for (const a of areas) if (vis(a.bb)) { ctx.fillStyle = FILL[a.k] || FILL.grass; ctx.fill(a.path); }
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const l of lines) if (vis(l.bb)) { ctx.strokeStyle = l.k === 'barrier_hedge' ? '#2d5524' : '#6b6b6b'; ctx.lineWidth = l.k === 'barrier_hedge' ? 1.6 : 0.5; ctx.stroke(l.path); }
  for (const w of water) if (vis(w.bb)) { ctx.strokeStyle = '#2f6aa3'; ctx.lineWidth = w.w + 1.2; ctx.stroke(w.path); ctx.strokeStyle = '#4a8fd1'; ctx.lineWidth = w.w; ctx.stroke(w.path); }
  ctx.setLineDash([2.5, 2]);
  for (const r of rails) if (vis(r.bb)) { ctx.strokeStyle = '#7d705e'; ctx.lineWidth = 1.6; ctx.stroke(r.path); }
  ctx.setLineDash([]);
  const vr = roads.filter(r => vis(r.bb));
  for (const r of vr) if (PAVED.has(r.c)) { ctx.strokeStyle = '#6d6c66'; ctx.lineWidth = r.w + 1.4; ctx.stroke(r.path); }
  for (const r of vr) { ctx.strokeStyle = ROAD_FILL[r.c] || '#444'; ctx.lineWidth = r.w; ctx.stroke(r.path); }
  ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(235,230,190,.75)'; ctx.lineWidth = 0.15;
  for (const r of vr) if (r.c === 'tertiary' || r.c === 'unclassified') ctx.stroke(r.path);
  ctx.setLineDash([]);
  // skid marks
  ctx.strokeStyle = 'rgba(18,18,18,.42)'; ctx.lineWidth = 0.32; ctx.lineCap = 'butt'; ctx.beginPath();
  for (const s of skids) if (s[0] > vx0 && s[0] < vx1 && s[1] > vy0 && s[1] < vy1) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
  ctx.stroke(); ctx.lineCap = 'round';
  // bus stops
  for (const [x, y] of M.stops) if (x > vx0 && x < vx1 && y > vy0 && y < vy1) { ctx.fillStyle = '#ffcf1a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.2; ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); ctx.strokeRect(x - 0.9, y - 0.9, 1.8, 1.8); }
  // car shadow + car
  ctx.save(); ctx.translate(car.x + 0.55, car.y + 0.7); ctx.rotate(car.h);
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.roundRect(-CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W, 0.5); ctx.fill(); ctx.restore();
  // buildings
  const vb = buildings.filter(b => vis(b.bb));
  ctx.fillStyle = 'rgba(0,0,0,.3)'; for (const b of vb) ctx.fill(b.shadow);
  ctx.lineWidth = 0.25; ctx.strokeStyle = '#231d18';
  for (const b of vb) { ctx.fillStyle = ROOF[b.t] || ROOF.yes; ctx.fill(b.path); ctx.stroke(b.path); }
  ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.h);
  ctx.drawImage(sprite, -CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W);
  if (car.braking || car.reverse) { ctx.fillStyle = car.reverse && !car.braking ? '#fff' : '#ff2a1a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
    ctx.fillRect(-CAR_L / 2 + 0.05, -0.72, 0.18, 0.36); ctx.fillRect(-CAR_L / 2 + 0.05, 0.36, 0.18, 0.36); ctx.shadowBlur = 0; }
  ctx.restore();
  // outside the playable area
  ctx.fillStyle = 'rgba(8,10,6,.5)'; ctx.beginPath();
  ctx.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); ctx.rect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY); ctx.fill('evenodd');
  ctx.lineWidth = 0.9; ctx.strokeStyle = '#fff'; ctx.strokeRect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY);
  ctx.setLineDash([2, 2]); ctx.strokeStyle = '#e02020'; ctx.strokeRect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY); ctx.setLineDash([]);
  drawMinimap();
}

// ---------------------------------------------------------------- HUD
const streetEl = $('street'), speedEl = $('speed');
function updateHud(vf, dt) {
  speedEl.firstChild.nodeValue = Math.round(Math.abs(vf) * 3.6);
  if ((streetTimer -= dt) > 0) return; streetTimer = 0.25;
  let best = null, bd = 1e9;
  for (const s of sGrid.get(key(Math.floor(car.x / CELL), Math.floor(car.y / CELL))) || []) {
    const [cx, cy] = closestOnSeg(car.x, car.y, s.x1, s.y1, s.x2, s.y2);
    const d = Math.hypot(cx - car.x, cy - car.y) - s.r.w / 2; if (d < bd && d < 3) { bd = d; best = s.r; } }
  let title = 'Ciechów', sub = '';
  if (best && best.n) { title = best.n; sub = best.c === 'track' ? 'droga polna' : ''; }
  else if (best) { title = {track: 'Droga polna', service: 'Dojazd', footway: 'Chodnik', path: 'Ścieżka', cycleway: 'Ścieżka rowerowa'}[best.c] || 'Ciechów'; }
  else { const s = surfaceAt(car.x, car.y); title = SURF[s].name ? SURF[s].name[0].toUpperCase() + SURF[s].name.slice(1) : 'Plac'; sub = 'poza drogą'; }
  const html = title + '<small>' + (sub || '&nbsp;') + '</small>';
  if (streetEl.dataset.v !== html) { streetEl.dataset.v = html; streetEl.textContent = title; const sm = document.createElement('small'); sm.innerHTML = '&nbsp;'; if (sub) sm.textContent = sub; streetEl.appendChild(sm); }
}

// ---------------------------------------------------------------- loop
let last = 0, acc = 0, lastVf = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (running) { acc += dt; while (acc >= 1 / 120) { lastVf = step(1 / 120); acc -= 1 / 120; } }
  const speed = Math.hypot(car.vx, car.vy);
  const look = Math.min(1, speed / 25) * 0.9;
  const tx = car.x + car.vx * look, ty = car.y + car.vy * look;
  cam.x += (tx - cam.x) * Math.min(1, dt * 3.5); cam.y += (ty - cam.y) * Math.min(1, dt * 3.5);
  const tz = baseZoom() * (1 - 0.38 * Math.min(speed / 30, 1));
  cam.z += (tz - cam.z) * Math.min(1, dt * 1.5);
  cam.shake *= Math.exp(-dt * 8);
  draw(lastVf); updateHud(lastVf, dt); engineSound(lastVf);
  requestAnimationFrame(frame);
}

function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  if (P) buildMinimap();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- input
const KEYMAP = {ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'hand'};
addEventListener('keydown', e => {
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = 1; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyR') respawn();
  if (e.code === 'KeyM') toggleMap();
  if (e.code === 'KeyN') toggleSound();
  if (!running && (e.code === 'Enter' || e.code === 'Space') && !$('go').disabled) start();
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
for (const el of document.querySelectorAll('.tb')) {
  const k = el.dataset.k;
  const on = e => { e.preventDefault(); keys[k] = 1; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} };
  const off = e => { keys[k] = 0; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
}
function toggleMap() { miniOn = !miniOn; mini.style.display = miniOn ? '' : 'none'; buildMinimap(); }
function toggleSound() { sound = !sound; $('bSnd').style.opacity = sound ? 1 : .45; }
$('bMap').addEventListener('click', toggleMap);
$('bSnd').addEventListener('click', toggleSound);
$('bRes').addEventListener('click', () => respawn());
function start() { $('start').classList.add('hide'); running = true; if (!ac) startAudio(); else ac.resume?.(); }
$('go').addEventListener('click', start);

// ---------------------------------------------------------------- boot
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({car: {x: car.x, y: car.y, h: car.h}}));
function boot(saved) {
  resize(); makePatterns();
  fetch('map.json').then(r => r.json()).then(m => {
    prepare(m);
    if (saved?.car && isFinite(saved.car.x)) Object.assign(car, saved.car); else { respawn(150, -520); car.h = Math.PI / 2 - 0.35; respawn(150, -520); }
    cam.x = car.x; cam.y = car.y; cam.z = baseZoom();
    const go = $('go'); go.disabled = false; go.textContent = 'Jedź!'; go.focus();
    requestAnimationFrame(frame);
  }).catch(() => { $('go').textContent = 'Nie udało się wczytać mapy'; });
}
hot?.ready ? hot.ready(d => boot(d)) : boot(hot?.data ?? {});
window.__game = {car, keys, cam, respawn};
}
