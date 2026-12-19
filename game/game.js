// Ciechów – top-down driving prototype with walking. World units: metres, +x east, +y south.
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
  for (const b of buildings) addGrid(bGrid, [b.bb[0] - 2, b.bb[1] - 2, b.bb[2] + 2, b.bb[3] + 2], b);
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

// ---------------------------------------------------------------- sprites
const CAR_L = 4.4, CAR_W = 1.9, SPR = 40;
const CAR_COLORS = [['#e0322a', '#9c1712', '#c8261f'], ['#2f6fd6', '#173f86', '#2a62bd'], ['#eeeeea', '#a9a9a4', '#dcdcd6'],
  ['#f2c230', '#a8800f', '#ddb02a'], ['#2f8f4e', '#185a2e', '#287f44'], ['#2a2b2e', '#0d0d0f', '#35363a'],
  ['#a7adb4', '#6c7178', '#979da4'], ['#e46f1f', '#97430c', '#cf641a'], ['#7b3fa0', '#4a2063', '#6d378f']];
function makeCarSprite([mid, edge, roof]) {
  const c = document.createElement('canvas'); c.width = CAR_L * SPR; c.height = CAR_W * SPR;
  const g = c.getContext('2d'); g.scale(SPR, SPR);
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  g.fillStyle = '#111'; for (const [x, y] of [[0.55, 0.02], [0.55, 1.6], [3.15, 0.02], [3.15, 1.6]]) { rr(x, y, 0.7, 0.28, 0.08); g.fill(); }
  const grd = g.createLinearGradient(0, 0, 0, CAR_W); grd.addColorStop(0, edge); grd.addColorStop(.5, mid); grd.addColorStop(1, edge);
  g.fillStyle = grd; rr(0.05, 0.1, 4.3, 1.7, 0.45); g.fill(); g.lineWidth = 0.06; g.strokeStyle = 'rgba(0,0,0,.65)'; g.stroke();
  g.fillStyle = '#26333d'; rr(2.55, 0.28, 0.75, 1.34, 0.22); g.fill();       // windscreen
  g.fillStyle = '#26333d'; rr(0.75, 0.33, 0.5, 1.24, 0.18); g.fill();        // rear window
  g.fillStyle = roof; rr(1.2, 0.3, 1.4, 1.3, 0.2); g.fill();                // roof
  g.fillStyle = 'rgba(255,255,255,.2)'; rr(1.3, 0.38, 1.2, 0.3, 0.12); g.fill();
  g.fillStyle = '#fff6c8'; rr(4.1, 0.2, 0.22, 0.38, 0.08); g.fill(); rr(4.1, 1.32, 0.22, 0.38, 0.08); g.fill();
  g.fillStyle = '#6d0d0a'; rr(0.06, 0.22, 0.16, 0.36, 0.06); g.fill(); rr(0.06, 1.32, 0.16, 0.36, 0.06); g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(3.4, 0.2, 0.05, 1.5);
  return c;
}

// ---------------------------------------------------------------- state
const cars = [];
function makeCar(x, y, h, color) {
  return {x, y, h, vx: 0, vy: 0, steer: 0, braking: false, reverse: false, vf: 0, lw: null, color,
    sprite: makeCarSprite(CAR_COLORS[color % CAR_COLORS.length])}; }
const ped = {x: 0, y: 0, h: 0, vx: 0, vy: 0, walk: 0};
const player = {mode: 'car', car: null, last: null};       // mode: 'car' | 'foot'
const cam = {x: 0, y: 0, z: 8, shake: 0};
const keys = {up: 0, down: 0, left: 0, right: 0, hand: 0, run: 0};
const joy = {x: 0, y: 0, on: false};
const NO_INPUT = {up: 0, down: 0, left: 0, right: 0, hand: 0};
let skids = [], streetTimer = 0, running = false, sound = true, hintMsg = '', hintTimer = 0;
const PED_R = 0.35, ENTER_DIST = 3.6, EXIT_MAX_SPEED = 2.5;

const actor = () => player.mode === 'car' ? player.car : ped;

function nearestRoadPoint(x, y, drivableOnly = true) {
  let best = null, bd = 1e18;
  for (const s of segs) { if (drivableOnly && !s.r.d) continue;
    const [cx, cy] = closestOnSeg(x, y, s.x1, s.y1, s.x2, s.y2);
    if (cx < P.minX + 5 || cx > P.maxX - 5 || cy < P.minY + 5 || cy > P.maxY - 5) continue;
    const d = (cx - x) ** 2 + (cy - y) ** 2; if (d < bd) { bd = d; best = {x: cx, y: cy, h: Math.atan2(s.y2 - s.y1, s.x2 - s.x1), s}; } }
  return best;
}
function respawn() {
  const a = actor(), p = nearestRoadPoint(a.x, a.y); if (!p) return;
  if (player.mode === 'foot') { Object.assign(ped, {x: p.x, y: p.y, vx: 0, vy: 0}); return; }
  const c = player.car; let h = p.h; if (Math.cos(h - c.h) < 0) h += Math.PI;
  Object.assign(c, {x: p.x, y: p.y, h, vx: 0, vy: 0, steer: 0, lw: null});
}

// ---------------------------------------------------------------- collisions
function inPoly(p, x, y) { let c = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
  return c; }
function collideCircle(cx, cy, r) {   // push vector out of buildings, or null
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
const carCircles = c => { const fx = Math.cos(c.h), fy = Math.sin(c.h);
  return [-1.4, 0, 1.4].map(o => [c.x + fx * o, c.y + fy * o]); };
function clampToMap(o, m) {
  if (o.x < P.minX + m) { o.x = P.minX + m; if (o.vx < 0) o.vx *= -0.3; }
  if (o.x > P.maxX - m) { o.x = P.maxX - m; if (o.vx > 0) o.vx *= -0.3; }
  if (o.y < P.minY + m) { o.y = P.minY + m; if (o.vy < 0) o.vy *= -0.3; }
  if (o.y > P.maxY - m) { o.y = P.maxY - m; if (o.vy > 0) o.vy *= -0.3; }
}
function carVsBuildings(c) {
  const fx = Math.cos(c.h), fy = Math.sin(c.h), mine = c === player.car && player.mode === 'car';
  for (let it = 0; it < 2; it++) for (const o of [-1.45, 0, 1.45]) for (const side of [-0.45, 0.45]) {
    const cx = c.x + fx * o - fy * side, cy = c.y + fy * o + fx * side;
    const push = collideCircle(cx, cy, 0.55); if (!push) continue;
    const l = Math.hypot(push[0], push[1]); if (l < 1e-6) continue;
    const nx = push[0] / l, ny = push[1] / l;
    c.x += push[0]; c.y += push[1];
    const vn = c.vx * nx + c.vy * ny;
    if (vn < 0) { c.vx -= 1.3 * vn * nx; c.vy -= 1.3 * vn * ny; c.vx *= .92; c.vy *= .92;
      if (mine) { cam.shake = Math.max(cam.shake, Math.min(-vn * 0.12, 1.4)); if (-vn > 4) bump(-vn); }
      c.h += (o > 0 ? 1 : -1) * Math.sign(fx * -ny + fy * nx) * Math.min(-vn, 15) * 0.004; }
  }
  clampToMap(c, 1.6);
}
function carVsCar(a, b) {
  if (Math.abs(a.x - b.x) > 5 || Math.abs(a.y - b.y) > 5) return;
  const R = 0.95;
  for (const [ax, ay] of carCircles(a)) for (const [bx, by] of carCircles(b)) {
    const dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy);
    if (d >= 2 * R || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, pen = (2 * R - d) / 2;
    a.x += nx * pen; a.y += ny * pen; b.x -= nx * pen; b.y -= ny * pen;
    const vrel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (vrel < 0) { const j = -1.3 * vrel / 2; a.vx += j * nx; a.vy += j * ny; b.vx -= j * nx; b.vy -= j * ny;
      a.h += (Math.random() - .5) * Math.min(-vrel, 12) * 0.01;
      if (player.mode === 'car' && (a === player.car || b === player.car)) {
        cam.shake = Math.max(cam.shake, Math.min(-vrel * 0.12, 1.4)); if (-vrel > 3) bump(-vrel); } }
  }
}
function pedVsWorld() {
  for (let it = 0; it < 2; it++) {
    const push = collideCircle(ped.x, ped.y, PED_R);
    if (push) { ped.x += push[0]; ped.y += push[1]; }
    for (const c of cars) {
      if (Math.abs(c.x - ped.x) > 4 || Math.abs(c.y - ped.y) > 4) continue;
      for (const [cx, cy] of carCircles(c)) {
        const dx = ped.x - cx, dy = ped.y - cy, d = Math.hypot(dx, dy);
        if (d < 0.95 + PED_R && d > 1e-6) { const k = (0.95 + PED_R - d) / d; ped.x += dx * k; ped.y += dy * k;
          const cv = Math.hypot(c.vx, c.vy); if (cv > 3) { ped.vx += dx / d * cv * 0.6; ped.vy += dy / d * cv * 0.6; } }
      }
    }
  }
  clampToMap(ped, 0.5);
}
function freeSpot(x, y) {
  if (x < P.minX + 1 || x > P.maxX - 1 || y < P.minY + 1 || y > P.maxY - 1) return false;
  if (collideCircle(x, y, PED_R + 0.05)) return false;
  for (const c of cars) for (const [cx, cy] of carCircles(c)) if (Math.hypot(x - cx, y - cy) < 0.95 + PED_R) return false;
  return true;
}

// ---------------------------------------------------------------- physics
function stepCar(c, inp, dt) {
  const fx = Math.cos(c.h), fy = Math.sin(c.h);
  let vf = c.vx * fx + c.vy * fy, vr = -c.vx * fy + c.vy * fx;
  if (inp === NO_INPUT && Math.abs(vf) < 0.05 && Math.abs(vr) < 0.05) { c.vx = c.vy = 0; c.vf = 0; c.braking = c.reverse = false; return 0; }
  const S = SURF[surfaceAt(c.x, c.y)];
  const thr = inp.up, brk = inp.down, hb = inp.hand;
  c.braking = false;
  if (thr) { if (vf < -0.5) { vf = Math.min(0, vf + 14 * dt); c.braking = true; }
             else vf += 8.5 * S.acc * Math.max(0, 1 - Math.max(vf, 0) / 42) * dt; }
  if (brk) { if (vf > 0.5) { vf = Math.max(0, vf - 15 * S.brake * dt); c.braking = true; }
             else if (vf > -10) vf -= 5 * S.acc * dt; }
  if (!thr && !brk) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (inp === NO_INPUT ? 3 : 1.1) * dt);
  vf -= vf * S.drag * dt + 0.0024 * vf * Math.abs(vf) * dt;
  let grip = S.grip;
  if (hb) { vf -= Math.sign(vf) * Math.min(Math.abs(vf), 5 * dt); grip *= 0.14; c.braking = true; }
  vr *= Math.exp(-grip * dt);
  const target = inp.right - inp.left;
  c.steer += (target - c.steer) * Math.min(1, dt * 9);
  const sp = Math.abs(vf), sf = Math.min(sp / 3.5, 1) / (1 + sp / 19);
  c.h += c.steer * 2.5 * sf * Math.sign(vf) * (hb ? 1.6 : 1) * dt;
  c.vx = fx * vf - fy * vr; c.vy = fy * vf + fx * vr;
  c.x += c.vx * dt; c.y += c.vy * dt;
  c.reverse = vf < -0.3 && inp !== NO_INPUT;
  carVsBuildings(c);
  // skid marks from the rear wheels
  const slide = Math.abs(vr) > 2.4 && sp > 3, lock = c.braking && sp > 7;
  const nfx = Math.cos(c.h), nfy = Math.sin(c.h);
  const w = [[-1.35, -0.75], [-1.35, 0.75]].map(([o, s]) => [c.x + nfx * o - nfy * s, c.y + nfy * o + nfx * s]);
  if ((slide || lock || (hb && sp > 3)) && c.lw) {
    for (let i = 0; i < 2; i++) skids.push([c.lw[i][0], c.lw[i][1], w[i][0], w[i][1]]);
    if (skids.length > 3000) skids.splice(0, skids.length - 3000);
  }
  c.lw = w; c.vf = vf;
  return vf;
}
function stepPed(dt) {
  let ix = keys.right - keys.left, iy = keys.down - keys.up, run = keys.run;
  if (joy.on) { ix = joy.x; iy = joy.y; run = Math.hypot(ix, iy) > 0.85; }
  const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
  const s = surfaceAt(ped.x, ped.y), slow = s === 'water' ? 0.5 : s === 'forest' ? 0.75 : 1;
  const sp = (run ? 5.2 : 1.9) * slow;
  const k = Math.min(1, dt * 12);
  ped.vx += (ix * sp - ped.vx) * k; ped.vy += (iy * sp - ped.vy) * k;
  ped.x += ped.vx * dt; ped.y += ped.vy * dt;
  const v = Math.hypot(ped.vx, ped.vy);
  if (m > 0.1) { let d = Math.atan2(iy, ix) - ped.h; d = Math.atan2(Math.sin(d), Math.cos(d)); ped.h += d * Math.min(1, dt * 14); }
  ped.walk += v * dt * 3.2;
  pedVsWorld();
}
function step(dt) {
  for (const c of cars) {
    const driving = player.mode === 'car' && c === player.car;
    if (driving || c.vx || c.vy) stepCar(c, driving ? keys : NO_INPUT, dt);
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) carVsCar(cars[i], cars[j]);
  if (player.mode === 'foot') stepPed(dt);
}

// ---------------------------------------------------------------- enter / exit
function nearestEnterable() {
  let best = null, bd = ENTER_DIST;
  for (const c of cars) { const d = Math.hypot(c.x - ped.x, c.y - ped.y); if (d < bd) { bd = d; best = c; } }
  return best;
}
function hint(msg, t = 2.2) { hintMsg = msg; hintTimer = t; }
function toggleVehicle() {
  if (!running) return;
  if (player.mode === 'car') {
    const c = player.car;
    if (Math.hypot(c.vx, c.vy) > EXIT_MAX_SPEED) { hint('Zwolnij, żeby wysiąść'); return; }
    const fx = Math.cos(c.h), fy = Math.sin(c.h);
    const tries = [[-0.3, -1.55], [-0.3, 1.55], [3.0, 0], [-3.0, 0], [0.8, -1.7], [0.8, 1.7]];   // [forward, right]; driver door = left
    for (const [o, s] of tries) {
      const x = c.x + fx * o - fy * s, y = c.y + fy * o + fx * s;
      if (freeSpot(x, y)) {
        Object.assign(ped, {x, y, vx: 0, vy: 0, h: Math.atan2(y - c.y, x - c.x)});
        player.mode = 'foot'; player.last = c; c.braking = c.reverse = false; c.steer = 0; setMode(); return; }
    }
    hint('Nie ma miejsca, żeby wysiąść');
  } else {
    const c = nearestEnterable();
    if (!c) { hint('Podejdź bliżej do auta'); return; }
    player.mode = 'car'; player.car = c; player.last = c; c.lw = null; setMode();
  }
}

// ---------------------------------------------------------------- parked cars
function placeParkedCars(n, avoidX, avoidY) {
  let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pool = segs.filter(s => ['residential', 'living_street', 'tertiary', 'service'].includes(s.r.c) &&
    Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 14);
  let color = 1;
  for (let tries = 0; tries < 4000 && cars.length < n + 1; tries++) {
    const s = pool[Math.floor(rnd() * pool.length)], t = 0.2 + rnd() * 0.6;
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1), dx = (s.x2 - s.x1) / len, dy = (s.y2 - s.y1) / len;
    const side = rnd() < 0.5 ? 1 : -1, off = s.r.w / 2 + 1.15;
    const x = s.x1 + (s.x2 - s.x1) * t - dy * off * side, y = s.y1 + (s.y2 - s.y1) * t + dx * off * side;
    const h = Math.atan2(dy, dx) + (side < 0 ? Math.PI : 0);
    if (x < P.minX + 20 || x > P.maxX - 20 || y < P.minY + 20 || y > P.maxY - 20) continue;
    if (Math.hypot(x - avoidX, y - avoidY) < 12) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.y - y) < 40)) continue;
    const cand = makeCar(x, y, h, color);
    if (carCircles(cand).some(([cx, cy]) => collideCircle(cx, cy, 1.1))) continue;
    if (surfaceAt(x, y) === 'water') continue;
    cars.push(cand); color++;
  }
  // one car parked right next to the start, so getting out and in is easy to try
  const s0 = cars[0], fx = Math.cos(s0.h), fy = Math.sin(s0.h);
  for (const d of [9, -9, 13, -13]) {
    const x = s0.x + fx * d, y = s0.y + fy * d, c = makeCar(x, y, s0.h, 1);
    if (!carCircles(c).some(([cx, cy]) => collideCircle(cx, cy, 1.1))) { cars.push(c); break; }
  }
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
function engineSound() {
  if (!ac) return;
  const inCar = player.mode === 'car', vf = inCar ? player.car.vf : 0;
  const v = Math.abs(vf), bands = [0, 9, 17, 25, 33, 60]; let gi = 0; while (v > bands[gi + 1]) gi++;
  const frac = (v - bands[gi]) / (bands[gi + 1] - bands[gi]);
  const rpm = 0.22 + 0.78 * frac * (keys.up || keys.down ? 1 : 0.7);
  const f = 38 + rpm * 95; const t = ac.currentTime;
  osc.frequency.setTargetAtTime(f, t, 0.05); osc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
  gain.gain.setTargetAtTime(sound && running && inCar ? 0.035 + (keys.up ? 0.03 : 0) : 0, t, 0.08);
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
function drawCar(c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h);
  ctx.drawImage(c.sprite, -CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W);
  if (c.braking || c.reverse) { ctx.fillStyle = c.reverse && !c.braking ? '#fff' : '#ff2a1a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
    ctx.fillRect(-CAR_L / 2 + 0.05, -0.72, 0.18, 0.36); ctx.fillRect(-CAR_L / 2 + 0.05, 0.36, 0.18, 0.36); ctx.shadowBlur = 0; }
  ctx.restore();
}
function drawPed() {
  const sw = Math.sin(ped.walk), moving = Math.hypot(ped.vx, ped.vy) > 0.2, S = 1.8;   // drawn 1.8x larger, like classic top-down games
  ctx.save(); ctx.translate(ped.x, ped.y);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.12, 0.16, 0.3 * S, 0.3 * S, 0, 0, 7); ctx.fill();
  ctx.rotate(ped.h); ctx.scale(S, S);
  const leg = moving ? sw * 0.22 : 0;
  ctx.fillStyle = '#2b3a55';                                                      // legs (jeans)
  ctx.beginPath(); ctx.roundRect(-0.07 + leg, -0.17, 0.2, 0.11, 0.05); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-0.07 - leg, 0.06, 0.2, 0.11, 0.05); ctx.fill();
  ctx.fillStyle = '#e8b48c';                                                      // arms swing opposite
  ctx.beginPath(); ctx.arc(-leg * 0.8, -0.27, 0.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(leg * 0.8, 0.27, 0.06, 0, 7); ctx.fill();
  ctx.fillStyle = '#e0322a'; ctx.strokeStyle = '#3a0705'; ctx.lineWidth = 0.03;  // shirt / shoulders
  ctx.beginPath(); ctx.ellipse(0, 0, 0.14, 0.25, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a2f1d'; ctx.beginPath(); ctx.arc(0.01, 0, 0.11, 0, 7); ctx.fill();   // head (hair)
  ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(0.07, 0, 0.05, 0, 7); ctx.fill();   // face
  ctx.restore();
}
function draw() {
  const z = cam.z, sx = (Math.random() - .5) * cam.shake * 6, sy = (Math.random() - .5) * cam.shake * 6;
  ctx.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2 - cam.x * z + sx), DPR * (H / 2 - cam.y * z + sy));
  const vx0 = cam.x - W / 2 / z - 10, vy0 = cam.y - H / 2 / z - 10, vx1 = cam.x + W / 2 / z + 10, vy1 = cam.y + H / 2 / z + 10;
  const vis = bb => !(bb[2] < vx0 || bb[0] > vx1 || bb[3] < vy0 || bb[1] > vy1);
  const visP = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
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
  ctx.strokeStyle = 'rgba(18,18,18,.42)'; ctx.lineWidth = 0.32; ctx.lineCap = 'butt'; ctx.beginPath();
  for (const s of skids) if (visP(s[0], s[1])) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
  ctx.stroke(); ctx.lineCap = 'round';
  for (const [x, y] of M.stops) if (visP(x, y)) { ctx.fillStyle = '#ffcf1a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.2; ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); ctx.strokeRect(x - 0.9, y - 0.9, 1.8, 1.8); }
  const vc = cars.filter(c => visP(c.x, c.y));
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  for (const c of vc) { ctx.save(); ctx.translate(c.x + 0.55, c.y + 0.7); ctx.rotate(c.h); ctx.beginPath(); ctx.roundRect(-CAR_L / 2, -CAR_W / 2, CAR_L, CAR_W, 0.5); ctx.fill(); ctx.restore(); }
  const vb = buildings.filter(b => vis(b.bb));
  ctx.fillStyle = 'rgba(0,0,0,.3)'; for (const b of vb) ctx.fill(b.shadow);
  ctx.lineWidth = 0.25; ctx.strokeStyle = '#231d18';
  for (const b of vb) { ctx.fillStyle = ROOF[b.t] || ROOF.yes; ctx.fill(b.path); ctx.stroke(b.path); }
  for (const c of vc) drawCar(c);
  if (player.mode === 'foot') {
    drawPed();
    const c = nearestEnterable();
    if (c) {                                                                      // bouncing marker over the car you can enter
      const b = Math.sin(performance.now() / 160) * 0.35;
      ctx.save(); ctx.translate(c.x, c.y - 3.2 + b);
      ctx.fillStyle = '#ffcf1a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.18;
      ctx.beginPath(); ctx.moveTo(-0.8, -0.9); ctx.lineTo(0.8, -0.9); ctx.lineTo(0, 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  ctx.fillStyle = 'rgba(8,10,6,.5)'; ctx.beginPath();
  ctx.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); ctx.rect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY); ctx.fill('evenodd');
  ctx.lineWidth = 0.9; ctx.strokeStyle = '#fff'; ctx.strokeRect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY);
  ctx.setLineDash([2, 2]); ctx.strokeStyle = '#e02020'; ctx.strokeRect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY); ctx.setLineDash([]);
  drawMinimap();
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
  const k = miniScale * DPR, a = actor();
  for (const c of cars) {                     // parked cars as dots, your last car highlighted
    if (player.mode === 'car' && c === player.car) continue;
    const mine = c === player.last;
    mctx.fillStyle = mine ? '#ff3b30' : '#f4f4f0'; mctx.strokeStyle = '#000'; mctx.lineWidth = DPR;
    mctx.beginPath(); mctx.arc((c.x - P.minX) * k, (c.y - P.minY) * k, (mine ? 3.4 : 2.2) * DPR, 0, 7); mctx.fill(); mctx.stroke();
  }
  mctx.save(); mctx.translate((a.x - P.minX) * k, (a.y - P.minY) * k); mctx.rotate(a.h);
  mctx.fillStyle = '#ffcf1a'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5 * DPR;
  mctx.beginPath(); mctx.moveTo(7 * DPR, 0); mctx.lineTo(-5 * DPR, -5 * DPR); mctx.lineTo(-3 * DPR, 0); mctx.lineTo(-5 * DPR, 5 * DPR); mctx.closePath();
  mctx.fill(); mctx.stroke(); mctx.restore();
}

// ---------------------------------------------------------------- HUD
const streetEl = $('street'), speedEl = $('speed'), hintEl = $('hint');
function updateHud(dt) {
  const a = actor();
  if (player.mode === 'car') speedEl.firstChild.nodeValue = Math.round(Math.abs(player.car.vf) * 3.6);
  let h = '';
  if ((hintTimer -= dt) > 0) h = hintMsg;
  else if (running && player.mode === 'foot' && nearestEnterable()) h = isTouch ? 'Dotknij WSIĄDŹ' : 'E – wsiądź';
  if (hintEl.textContent !== h) { hintEl.textContent = h; hintEl.hidden = !h; }
  if ((streetTimer -= dt) > 0) return; streetTimer = 0.25;
  let best = null, bd = 1e9;
  for (const s of sGrid.get(key(Math.floor(a.x / CELL), Math.floor(a.y / CELL))) || []) {
    const [cx, cy] = closestOnSeg(a.x, a.y, s.x1, s.y1, s.x2, s.y2);
    const d = Math.hypot(cx - a.x, cy - a.y) - s.r.w / 2; if (d < bd && d < 3) { bd = d; best = s.r; } }
  let title = 'Ciechów', sub = '';
  if (best && best.n) { title = best.n; sub = best.c === 'track' ? 'droga polna' : ''; }
  else if (best) { title = {track: 'Droga polna', service: 'Dojazd', footway: 'Chodnik', path: 'Ścieżka', cycleway: 'Ścieżka rowerowa'}[best.c] || 'Ciechów'; }
  else { const s = surfaceAt(a.x, a.y); title = SURF[s].name ? SURF[s].name[0].toUpperCase() + SURF[s].name.slice(1) : 'Plac';
    sub = player.mode === 'car' ? 'poza drogą' : ''; }
  if (player.mode === 'foot') sub = sub ? sub + ' · pieszo' : 'pieszo';
  const v = title + '|' + sub;
  if (streetEl.dataset.v !== v) { streetEl.dataset.v = v; streetEl.textContent = title;
    const sm = document.createElement('small'); sm.textContent = sub || '\u00a0'; streetEl.appendChild(sm); }
}
function setMode() {
  const foot = player.mode === 'foot';
  document.body.classList.toggle('foot', foot);
  $('tE').textContent = foot ? 'WSIĄDŹ' : 'WYSIĄDŹ';
  for (const k in keys) keys[k] = 0;
  joy.on = false; joy.x = joy.y = 0; $('knob').style.transform = '';
  for (const el of document.querySelectorAll('.tb.on')) el.classList.remove('on');
  streetTimer = 0; hintTimer = 0;
}

// ---------------------------------------------------------------- loop
let last = 0, acc = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (running) { acc += dt; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; } }
  const a = actor(), foot = player.mode === 'foot';
  const speed = Math.hypot(a.vx, a.vy);
  const look = foot ? 0.25 : Math.min(1, speed / 25) * 0.9;
  const tx = a.x + a.vx * look, ty = a.y + a.vy * look;
  const follow = Math.min(1, dt * (foot ? 5 : 3.5));
  cam.x += (tx - cam.x) * follow; cam.y += (ty - cam.y) * follow;
  const tz = foot ? Math.min(32, baseZoom() * 2.6) : baseZoom() * (1 - 0.38 * Math.min(speed / 30, 1));
  cam.z += (tz - cam.z) * Math.min(1, dt * 2);
  cam.shake *= Math.exp(-dt * 8);
  draw(); updateHud(dt); engineSound();
  requestAnimationFrame(frame);
}

function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  if (P) buildMinimap();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- input
const KEYMAP = {ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right', Space: 'hand', ShiftLeft: 'run', ShiftRight: 'run'};
addEventListener('keydown', e => {
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = 1; e.preventDefault(); }
  if (e.repeat) return;
  if (!running && (e.code === 'Enter' || e.code === 'Space') && !$('go').disabled) { start(); return; }
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') toggleVehicle();
  if (e.code === 'KeyR') respawn();
  if (e.code === 'KeyM') toggleMap();
  if (e.code === 'KeyN') toggleSound();
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
for (const el of document.querySelectorAll('.tb[data-k]')) {
  const k = el.dataset.k;
  const on = e => { e.preventDefault(); keys[k] = 1; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} };
  const off = () => { keys[k] = 0; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
}
$('tE').addEventListener('pointerdown', e => { e.preventDefault(); toggleVehicle(); });
{ // virtual joystick for walking
  const pad = $('joy'), knob = $('knob'); let id = null;
  const move = e => { const r = pad.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    joy.x = Math.abs(x) < 0.12 ? 0 : x; joy.y = Math.abs(y) < 0.12 ? 0 : y; knob.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`; };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; joy.on = true; try { pad.setPointerCapture(id); } catch (_) {} move(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const end = e => { if (e.pointerId !== id) return; id = null; joy.on = false; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
}
function toggleMap() { miniOn = !miniOn; mini.style.display = miniOn ? '' : 'none'; buildMinimap(); }
function toggleSound() { sound = !sound; $('bSnd').style.opacity = sound ? 1 : .45; }
$('bMap').addEventListener('click', toggleMap);
$('bSnd').addEventListener('click', toggleSound);
$('bRes').addEventListener('click', () => respawn());
function start() { $('start').classList.add('hide'); running = true; if (!ac) startAudio(); else ac.resume?.(); hint(isTouch ? 'WYSIĄDŹ – wyjście z auta' : 'E – wysiądź z auta', 3); }
$('go').addEventListener('click', start);

// ---------------------------------------------------------------- boot
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({v: 2, mode: player.mode, ci: cars.indexOf(player.car), li: cars.indexOf(player.last),
  cars: cars.map(c => [c.x, c.y, c.h]), ped: [ped.x, ped.y, ped.h]}));
function boot(saved) {
  resize(); makePatterns();
  fetch('map.json?v=0.2.1').then(r => r.json()).then(m => {
    prepare(m);
    const p = nearestRoadPoint(150, -520);
    cars.push(makeCar(p.x, p.y, p.h, 0));
    placeParkedCars(10, p.x, p.y);
    player.car = player.last = cars[0];
    if (saved?.v === 2 && saved.cars?.length === cars.length) {
      saved.cars.forEach(([x, y, h], i) => Object.assign(cars[i], {x, y, h}));
      player.car = cars[saved.ci] || cars[0]; player.last = cars[saved.li] || player.car;
      [ped.x, ped.y, ped.h] = saved.ped; player.mode = saved.mode === 'foot' ? 'foot' : 'car';
    }
    setMode();
    const a = actor(); cam.x = a.x; cam.y = a.y; cam.z = baseZoom();
    const go = $('go'); go.disabled = false; go.textContent = 'Jedź!'; go.focus();
    requestAnimationFrame(frame);
  }).catch(e => { console.error(e); $('go').textContent = 'Nie udało się wczytać mapy'; });
}
hot?.ready ? hot.ready(d => boot(d)) : boot(hot?.data ?? {});
window.__game = {cars, ped, player, keys, joy, cam, respawn, toggleVehicle};
}
