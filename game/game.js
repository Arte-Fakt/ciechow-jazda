// Ciechów – top-down driving prototype with walking. World units: metres, +x east, +y south.
{
const $ = id => document.getElementById(id);
const cv = $('cv'); let ctx = cv.getContext('2d');
let G3 = null, GROUND = 0;      // 3D mode (game3d.js) and the ground-texture pass it asks for
const scr = (x, y, h = 0) => G3 && G3.on ? G3.project(x, y, h) : [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2, 1];
const mini = $('mini'), mctx = mini.getContext('2d');
let W = 0, H = 0, DPR = 1;

const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');

// ---------------------------------------------------------------- styles
const XMAS = true;
const ROAD_FILL = {tertiary:'#38393b', unclassified:'#3e3f41', residential:'#414244', living_street:'#48494a',
  service:'#4b4c4d', track:'#9d845b', footway:'#cdc4ab', path:'#b6a27a', cycleway:'#b06a55', steps:'#b8b8b8'};
if (XMAS) Object.assign(ROAD_FILL, {track: '#d9d3c8', footway: '#e2e0da', path: '#ddd8ce', cycleway: '#d9c4bd'});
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
    cemetery: noisePattern('#7c9a68', [['#6c8a5a', 80, 4]], 128, 16, (g, s) => {       // rows of graves
      for (let y = 6; y < s; y += 22) for (let x = 4; x < s; x += 14) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 2, y + 2, 9, 15);
        g.fillStyle = (x + y) % 3 ? '#cfcbc2' : '#8f8d88'; g.fillRect(x, y, 9, 15); g.fillStyle = '#6b6862'; g.fillRect(x, y, 9, 3); } }),
    forest: noisePattern('#355d2c', [['#2c5025', 40, 9], ['#3f6c34', 40, 7], ['#4a7a3c', 25, 4]], 128, 32),
    farmland: noisePattern('#cbc386', [['#c0b879', 80, 2]], 128, 24, (g, s) => {
      g.strokeStyle = 'rgba(150,140,80,.45)'; g.lineWidth = 3;
      for (let i = -s; i < 2 * s; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s * 0.6, s); g.stroke(); } }),
    industrial: noisePattern('#9e9a92', [['#928e86', 160, 2], ['#aaa69e', 120, 1.5]], 128, 24),
    parking: noisePattern('#7b7b7b', [['#737373', 160, 1.5]], 128, 20),
    pitch: '#5aa84a', water: '#3f7fbf',
  };
  if (XMAS) Object.assign(FILL, {                    // winter: everything under snow, a few blades and furrows peeking through
    ground: noisePattern('#eef2f5', [['#dfe6ec', 260, 2], ['#ffffff', 200, 1.6], ['#b9c8a8', 30, 1.2]], 128, 24),
    grass: noisePattern('#f0f4f7', [['#e1e8ee', 220, 2], ['#ffffff', 160, 1.5], ['#bccaa9', 25, 1.2]], 128, 24),
    residential: noisePattern('#edf1f4', [['#dde5eb', 200, 2], ['#ffffff', 120, 1.4]], 128, 24),
    allotments: noisePattern('#e8eef0', [['#cfd9d0', 120, 3], ['#ffffff', 90, 2]], 128, 30),
    scrub: noisePattern('#e4ebee', [['#9fb59a', 60, 5], ['#ffffff', 40, 4]], 128, 30),
    forest: noisePattern('#dfe7ea', [['#2c5025', 40, 8], ['#3f6c34', 40, 6], ['#ffffff', 25, 4]], 128, 32),
    farmland: noisePattern('#f2f4f6', [['#e4e9ee', 80, 2]], 128, 24, (g, s) => {
      g.strokeStyle = 'rgba(150,140,110,.25)'; g.lineWidth = 2;
      for (let i = -s; i < 2 * s; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s * 0.6, s); g.stroke(); } }),
    pitch: '#e9f0ea', water: '#8fb6d6',
  });
}

// ---------------------------------------------------------------- data
let M, P, roads = [], buildings = [], areas = [], lines = [], water = [], rails = [];
const bboxOf = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
  return [a, b, c, d]; };
const pathOf = (p, close) => { const q = new Path2D(); q.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); if (close) q.closePath(); return q; };

function prepare(m) {
  addLakeToMap(m); addKartToMap(m); addBikeParkToMap(m); addAirportToMap(m); addPaintballToMap(m);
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
  buildGrids(); buildSurface();
  buildings.forEach((b, i) => prepRoof(b, i));
  pitches = (m.pitches || []).map(q => (prepPitch(q), q));
  labels = buildings.filter(b => b.lb).map(b => ({x: b.roof.cx[0], y: b.roof.cx[1], text: b.lb, k: b.k, color: LABEL_COLOR[b.k] || '#fff'}))
    .concat((m.landmarks || []).map(l => ({x: l.x, y: l.y + (l.k === 'statue' ? -2.2 : 0), text: l.lb, k: l.k, color: LABEL_COLOR[l.k] || '#fff'})));
  buildMinimap();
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
  for (const J of [LAKE.jetty, LAKE.plat]) { g.fillStyle = '#ffff00'; g.fillRect(J.x0, J.y0, J.x1 - J.x0, J.y1 - J.y0); }
  g.fillStyle = '#ff0000'; g.fillRect(AIR.x - AIR.w / 2, AIR.y0, AIR.w, AIR.y1 - AIR.y0); g.fillRect(AIR.apron.x0, AIR.apron.y0, AIR.apron.x1 - AIR.apron.x0 + 6, AIR.apron.y1 - AIR.apron.y0); g.fillRect(AIR.pad.x0, AIR.pad.y0, AIR.pad.x1 - AIR.pad.x0, AIR.pad.y1 - AIR.pad.y0); g.fillRect(AIR.x + AIR.w / 2, 450, AIR.apron.x0 - AIR.x - AIR.w / 2, 18);
  { const q = new Path2D(); q.moveTo(KART.X[0], KART.Y[0]); for (let i = 1; i < KART.N; i++) q.lineTo(KART.X[i], KART.Y[i]); q.closePath(); g.strokeStyle = '#ff0000'; g.lineWidth = 9; g.stroke(q); }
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
const spriteCache = {};
function makeCarSprite(ci, t = null) {
  const key = ci + (t ? '|' + (t.spoiler | 0) + (t.stripes | 0) + (t.tint | 0) + ((t.eng | 0) >= 2 ? 1 : 0) : '');
  if (spriteCache[key]) return spriteCache[key];
  const [mid, edge, roof] = CAR_COLORS[ci % CAR_COLORS.length];
  const c = document.createElement('canvas'); c.width = CAR_L * SPR; c.height = CAR_W * SPR;
  const g = c.getContext('2d'); g.scale(SPR, SPR);
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  g.fillStyle = '#111'; for (const [x, y] of [[0.55, 0.02], [0.55, 1.6], [3.15, 0.02], [3.15, 1.6]]) { rr(x, y, 0.7, 0.28, 0.08); g.fill(); }
  const grd = g.createLinearGradient(0, 0, 0, CAR_W); grd.addColorStop(0, edge); grd.addColorStop(.5, mid); grd.addColorStop(1, edge);
  g.fillStyle = grd; rr(0.05, 0.1, 4.3, 1.7, 0.45); g.fill(); g.lineWidth = 0.06; g.strokeStyle = 'rgba(0,0,0,.65)'; g.stroke();
  if (t?.stripes) { g.fillStyle = ci % 9 === 2 || ci % 9 === 3 || ci % 9 === 6 ? '#161616' : '#f4f4f0'; g.fillRect(0.12, 0.74, 4.2, 0.13); g.fillRect(0.12, 1.03, 4.2, 0.13); }
  g.fillStyle = '#26333d'; rr(2.55, 0.28, 0.75, 1.34, 0.22); g.fill();       // windscreen
  g.fillStyle = '#26333d'; rr(0.75, 0.33, 0.5, 1.24, 0.18); g.fill();        // rear window
  g.fillStyle = roof; rr(1.2, 0.3, 1.4, 1.3, 0.2); g.fill();                // roof
  g.fillStyle = 'rgba(255,255,255,.2)'; rr(1.3, 0.38, 1.2, 0.3, 0.12); g.fill();
  g.fillStyle = '#fff6c8'; rr(4.1, 0.2, 0.22, 0.38, 0.08); g.fill(); rr(4.1, 1.32, 0.22, 0.38, 0.08); g.fill();
  g.fillStyle = '#6d0d0a'; rr(0.06, 0.22, 0.16, 0.36, 0.06); g.fill(); rr(0.06, 1.32, 0.16, 0.36, 0.06); g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(3.4, 0.2, 0.05, 1.5);
  if (t?.tint) { g.fillStyle = '#0a0d12'; rr(2.55, 0.28, 0.75, 1.34, 0.22); g.fill(); rr(0.75, 0.33, 0.5, 1.24, 0.18); g.fill(); }
  if ((t?.eng | 0) >= 2) { g.fillStyle = '#151515'; rr(3.55, 0.7, 0.45, 0.5, 0.08); g.fill(); g.fillStyle = '#444'; g.fillRect(3.62, 0.78, 0.3, 0.06); g.fillRect(3.62, 0.92, 0.3, 0.06); g.fillRect(3.62, 1.06, 0.3, 0.06); }
  if (t?.spoiler) { g.fillStyle = '#151515'; rr(0.0, 0.06, 0.3, 1.78, 0.06); g.fill(); g.fillStyle = '#3a3a3a'; g.fillRect(0.3, 0.45, 0.18, 0.12); g.fillRect(0.3, 1.33, 0.18, 0.12); }
  return spriteCache[key] = c;
}

// ---------------------------------------------------------------- vehicle kinds
const KINDS = {
  car:     {L: 4.4, W: 1.9, top: 42, acc: 8.5, name: 'Osobówka'},
  sport:   {L: 4.5, W: 1.95, top: 58, acc: 12, grip: 1.15, offPenalty: true, name: 'Sportowe', desc: 'najszybsze, ale tylko na asfalcie'},
  suv:     {L: 4.8, W: 2.1, top: 33, acc: 8.5, offroad: 0.92, name: 'Terenówka', desc: 'jedzie równo wszędzie'},
  bus:     {L: 9.4, W: 2.5, top: 25, acc: 4.2, mass: 4, name: 'Bus', desc: 'długi i ciężki'},
  truck:   {L: 8.4, W: 2.5, top: 23, acc: 3.8, mass: 5, name: 'Ciężarówka', desc: 'ciężka, rozpycha auta'},
  monster: {L: 5.4, W: 3.1, top: 36, acc: 11, offroad: 1, mass: 8, crush: true, armor: 0.4, bonus: true, name: 'Monster Truck', desc: 'miażdży auta'},
  tank:    {L: 6.8, W: 3.4, top: 13, acc: 6, offroad: 1, mass: 30, crush: true, smash: true, armor: 0.08, gun: 'cannon', pivot: true, bonus: true, name: 'Czołg', desc: 'burzy budynki, strzela'},
  arty:    {L: 7.2, W: 2.8, top: 10, acc: 4, offroad: 1, mass: 12, armor: 0.25, gun: 'howitzer', pivot: true, bonus: true, name: 'Artyleria', desc: 'strzela daleko przed siebie'},
  tractor: {L: 4.0, W: 2.1, top: 9, acc: 4.5, offroad: 1, mass: 3, name: 'Traktor', desc: 'wolny, ale po polu jedzie jak po asfalcie'},
  racer:   {L: 4.6, W: 2.0, top: 66, acc: 14, grip: 1.25, offPenalty: true, name: 'Wyścigówka', desc: 'najszybsza na asfalcie'},
  quad:    {L: 2.2, W: 1.3, top: 78, kmh: 150, acc: 22, grip: 1.0, offroad: 1, mass: 0.7, name: 'Kład', desc: 'w lesie i w polu jedzie jak po asfalcie'},
  bike:    {L: 1.8, W: 0.6, top: 13, kmh: 35, acc: 5, grip: 0.9, offroad: 0.4, mass: 0.15, name: 'Rower', desc: 'cichy i zwinny'},
  escoot:  {L: 1.2, W: 0.55, top: 15, kmh: 45, acc: 7, grip: 0.85, offroad: 0.3, mass: 0.12, name: 'Hulajnoga elektryczna', desc: 'zwykła hulajnoga'},
  kukirin: {L: 1.3, W: 0.6, top: 98, kmh: 200, acc: 36, grip: 0.9, offroad: 0.6, mass: 0.2, name: 'Kukirin', desc: 'hulajnoga elektryczna'},
  kart:    {L: 1.9, W: 1.3, top: 52, kmh: 95, acc: 17, grip: 1.35, offPenalty: true, mass: 0.25, name: 'Gokart', desc: 'nisko, szybko, na tor'},
  ultrabee: {L: 2.0, W: 0.75, top: 210, topRoad: 150, kmh: 300, acc: 42, grip: 1.0, offroad: 1, mass: 0.35, name: 'Surron Ultra Bee T', desc: 'elektryczny cross: w terenie 300 km/h, na asfalcie 150 km/h'},
  moto:    {L: 2.2, W: 0.8, top: 60, acc: 15, grip: 0.95, offroad: 0.5, mass: 0.4, name: 'Motor', desc: 'zrywny i zwinny'},
  cessna:  {L: 8.3, W: 2.2, top: 62, acc: 7, fly: true, plane: {vTO: 24, vStall: 18, fw: 1.2}, bonus: true, armor: 0.7, name: 'Cessna 172', desc: 'mały samolot sportowy, startuje z krótkiego pasa'},
  b737:    {L: 39.5, W: 4.8, top: 150, acc: 9, fly: true, plane: {vTO: 68, vStall: 52, fw: 3.8}, bonus: true, armor: 0.25, name: 'Boeing 737', desc: 'pasażerski odrzutowiec, potrzebuje całego pasa'},
  f16:     {L: 15, W: 2.6, top: 200, acc: 24, fly: true, plane: {vTO: 62, vStall: 42, fw: 1.6}, gun: 'rocket', bonus: true, armor: 0.2, name: 'F-16', desc: 'myśliwiec z rakietami'},
  f22:     {L: 18.9, W: 3.6, top: 240, acc: 30, fly: true, plane: {vTO: 62, vStall: 38, fw: 2.6}, gun: 'rocket', bonus: true, armor: 0.12, name: 'F-22 Raptor', desc: 'najszybszy myśliwiec, rakiety'},
  apache:  {L: 14.7, W: 3.2, top: 48, fly: true, armor: 0.15, gun: 'rocket', gun2: 'mg', bonus: true, name: 'AH-64 Apache', desc: 'śmigłowiec szturmowy: rakiety (Spacja) i karabin (Ctrl / X / lewy przycisk myszy)'},
  ratte:   {L: 35, W: 14, top: 19.5, kmh: 70, acc: 4, offroad: 1, mass: 400, crush: true, smash: true, armor: 0.02, gun: 'ratte', gun2: 'mg', pivot: true, bonus: true, name: 'Landkreuzer P.1000 Ratte', desc: 'superciężki czołg'},
  milj:    {L: 4.6, W: 2.2, top: 38, acc: 13, offroad: 1, mass: 2.5, armor: 0.35, gun: 'mgj', bonus: true, name: 'Wojskowy łazik', desc: 'pancerny, z karabinem'},
  b52:     {L: 30, W: 5, top: 165, acc: 8, fly: true, plane: {vTO: 62, vStall: 46, fw: 3.2}, gun: 'nuke', bonus: true, armor: 0.2, name: 'B-52 Stratofortress', desc: 'ciężki bombowiec z bombą atomową – Spacja zrzuca atomówkę (raz na 30 s)'},
  b2:      {L: 21, W: 4.5, top: 175, acc: 10, fly: true, plane: {vTO: 64, vStall: 44, fw: 3.4}, gun: 'bomb', bonus: true, armor: 0.12, name: 'B-2 Spirit', desc: 'bombowiec – latające skrzydło, Spacja zrzuca bomby'},
  roadster: {L: 4.0, W: 1.9, top: 70, kmh: 250, acc: 20, grip: 1.3, offPenalty: true, bonus: true, name: 'Tesla Roadster', desc: 'elektryczny supersamochód, Spacja – lot'},
  roadsterAir: {L: 4.0, W: 1.9, top: 45, kmh: 160, fly: true, armor: 0.5, bonus: true, name: 'Tesla Roadster', desc: 'w powietrzu'},
  sr70:    {L: 32, W: 17, top: 330, acc: 32, fly: true, plane: {vTO: 70, vStall: 50, fw: 2.6}, gun: 'rocket', bonus: true, armor: 0.12, name: 'SR-70 Blackbird', desc: 'edycja limitowana: malowanie piernikowe i ozdoby renifera – najszybszy samolot w grze'},
  spitfire: {L: 9.1, W: 11.2, top: 105, acc: 12, fly: true, plane: {vTO: 32, vStall: 24, fw: 1.3}, gun: 'mgj', bonus: true, armor: 0.3, name: 'Supermarine Spitfire', desc: 'myśliwiec z II wojny – 8 karabinów (Spacja)'},
  p51:     {L: 9.8, W: 11.3, top: 115, acc: 13, fly: true, plane: {vTO: 34, vStall: 25, fw: 1.4}, gun: 'mgj', bonus: true, armor: 0.3, name: 'P-51 Mustang', desc: 'szybki myśliwiec śmigłowy – karabiny (Spacja)'},
  a10:     {L: 16.3, W: 17.5, top: 125, acc: 14, fly: true, plane: {vTO: 45, vStall: 30, fw: 2.0}, gun: 'rocket', gun2: 'mg', bonus: true, armor: 0.06, name: 'A-10 Warthog', desc: 'pancerny szturmowiec: rakiety (Spacja) i działko (Ctrl / X / lewy przycisk)'},
  mig29:   {L: 17.3, W: 11.4, top: 210, acc: 26, fly: true, plane: {vTO: 60, vStall: 40, fw: 1.8}, gun: 'rocket', gun2: 'mg', bonus: true, armor: 0.18, name: 'MiG-29', desc: 'myśliwiec: rakiety (Spacja) i karabin (Ctrl / X)'},
  typhoon: {L: 16, W: 11, top: 225, acc: 28, fly: true, plane: {vTO: 60, vStall: 38, fw: 1.8}, gun: 'rocket', gun2: 'mg', bonus: true, armor: 0.15, name: 'Eurofighter Typhoon', desc: 'zwrotny myśliwiec: rakiety i karabin'},
  su57:    {L: 20.1, W: 14.1, top: 240, acc: 30, fly: true, plane: {vTO: 62, vStall: 38, fw: 2.4}, gun: 'rocket', gun2: 'mg', bonus: true, armor: 0.12, name: 'Su-57', desc: 'myśliwiec stealth: rakiety i karabin'},
  f35:     {L: 15.7, W: 10.7, top: 235, acc: 30, fly: true, plane: {vTO: 58, vStall: 36, fw: 2.2}, gun: 'rocket', gun2: 'mg', bonus: true, armor: 0.12, name: 'F-35 Lightning II', desc: 'najnowszy myśliwiec stealth: rakiety i karabin'},
  lancaster: {L: 21.1, W: 31.1, top: 80, acc: 7, fly: true, plane: {vTO: 38, vStall: 28, fw: 2.8}, gun: 'bomb', bombReload: 0.5, bombR: 14.5, gun2: 'mg', bonus: true, armor: 0.2, name: 'Avro Lancaster', desc: 'ciężki bombowiec z II wojny – trzymaj Spację: bomba co pół sekundy prosto spod kadłuba'},
  ac130:   {L: 29.8, W: 40.4, top: 130, acc: 8, fly: true, plane: {vTO: 52, vStall: 38, fw: 4.2}, gun: 'bomb', gun2: 'mg', bonus: true, armor: 0.1, name: 'AC-130 Gunship', desc: 'latająca kanonierka: bomby (Spacja) i ciężkie karabiny (Ctrl / X)'},
  heli:    {L: 9.6, W: 2.6, top: 34, fly: true, armor: 0.3, gun: 'rocket', bonus: true, name: 'Śmigłowiec', desc: 'lata nad wszystkim, odpala rakiety'},
};
for (const k of Object.values(KINDS)) {
  k.R = k.plane ? Math.min(k.W / 2, k.plane.fw / 2 + 0.4) : k.W / 2; const half = k.L / 2 - k.R;   // planes collide by the fuselage, not the wingspan
  if (k === KINDS.car) { k.R = 0.95; k.offs = [-1.4, 0, 1.4]; k.probe = [-1.45, 0, 1.45]; k.side = 0.45; continue; }
  const n = Math.max(3, Math.ceil(2 * half / k.R) + 1); k.offs = Array.from({length: n}, (_, i) => -half + 2 * half * i / (n - 1));
  const ph = k.L / 2 - 0.6, pn = Math.max(3, Math.ceil(2 * ph / 1.4) + 1); k.probe = Array.from({length: pn}, (_, i) => -ph + 2 * ph * i / (pn - 1));
  k.side = Math.max(0.1, (k.plane ? k.R * 2 : k.W) / 2 - 0.6);
}
const K = c => KINDS[c.kind || 'car'];
function spriteFor(c) { if (KINDS[c.kind]?.plane) return null; return !c.kind || c.kind === 'car' ? makeCarSprite(c.color, c.tune) : makeKindSprite(c.kind, c.color, c.tune); }
function makeKindSprite(kind, ci, t) {
  const key = kind + ci + (t ? '|' + (t.stripes | 0) + (t.tint | 0) : '');
  if (spriteCache[key]) return spriteCache[key];
  const k = KINDS[kind], L = k.L, Wd = k.W, [mid, edge, roof] = CAR_COLORS[ci % CAR_COLORS.length];
  const c = document.createElement('canvas'); c.width = Math.ceil(L * SPR); c.height = Math.ceil(Wd * SPR);
  const g = c.getContext('2d'); g.scale(SPR, SPR);
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const body = (x, y, w, h, r, a = mid, b = edge) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, b); gr.addColorStop(.5, a); gr.addColorStop(1, b);
    g.fillStyle = gr; rr(x, y, w, h, r); g.fill(); g.lineWidth = 0.06; g.strokeStyle = 'rgba(0,0,0,.65)'; g.stroke(); };
  const glass = (x, y, w, h, r) => { g.fillStyle = t?.tint ? '#0a0d12' : '#26333d'; rr(x, y, w, h, r); g.fill(); };
  const lights = (fx, w0, h0) => { g.fillStyle = '#fff6c8'; rr(fx, 0.18, w0, h0, 0.06); g.fill(); rr(fx, Wd - 0.18 - h0, w0, h0, 0.06); g.fill();
    g.fillStyle = '#6d0d0a'; rr(0.05, 0.2, 0.15, h0, 0.05); g.fill(); rr(0.05, Wd - 0.2 - h0, 0.15, h0, 0.05); g.fill(); };
  const wheel = (x, y, w, h) => { g.fillStyle = '#111'; rr(x, y, w, h, Math.min(w, h) * 0.3); g.fill(); };
  if (kind === 'bike') {
    g.fillStyle = '#111'; rr(0.0, 0.24, 0.6, 0.12, 0.06); g.fill(); rr(1.2, 0.24, 0.6, 0.12, 0.06); g.fill();
    g.strokeStyle = mid; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0.3, 0.3); g.lineTo(1.5, 0.3); g.stroke();
    g.strokeStyle = '#333'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(1.4, 0.02); g.lineTo(1.4, 0.58); g.stroke();
    g.fillStyle = '#2a2b2e'; g.beginPath(); g.ellipse(0.8, 0.3, 0.22, 0.26, 0, 0, 7); g.fill();
    g.fillStyle = '#7a5a3a'; g.beginPath(); g.arc(0.9, 0.3, 0.13, 0, 7); g.fill();
  } else if (kind === 'escoot') {
    g.fillStyle = '#111'; rr(0.02, 0.2, 0.24, 0.14, 0.06); g.fill(); rr(0.95, 0.2, 0.24, 0.14, 0.06); g.fill();
    g.fillStyle = '#2a2b2e'; rr(0.1, 0.17, 0.95, 0.2, 0.07); g.fill(); g.fillStyle = mid; rr(0.15, 0.2, 0.8, 0.14, 0.05); g.fill();
    g.strokeStyle = '#333'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(1.05, 0.0); g.lineTo(1.05, 0.55); g.stroke();
    g.fillStyle = '#3a3f46'; g.beginPath(); g.ellipse(0.58, 0.27, 0.19, 0.24, 0, 0, 7); g.fill();
    g.fillStyle = '#7a5a3a'; g.beginPath(); g.arc(0.63, 0.27, 0.12, 0, 7); g.fill();
  } else if (kind === 'quad') {
    for (const [x, y] of [[0.05, -0.02], [0.05, 0.92], [1.5, -0.02], [1.5, 0.92]]) wheel(x, y, 0.62, 0.4);
    body(0.3, 0.22, 1.65, 0.86, 0.3); g.fillStyle = '#1a1a1a'; rr(0.55, 0.42, 0.6, 0.46, 0.12); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; rr(1.55, 0.25, 0.45, 0.8, 0.1); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(1.4, 0.15); g.lineTo(1.4, 1.15); g.stroke();
    g.fillStyle = '#2a2b2e'; g.beginPath(); g.ellipse(0.95, 0.65, 0.3, 0.27, 0, 0, 7); g.fill();
    g.fillStyle = mid; g.beginPath(); g.arc(1.2, 0.65, 0.17, 0, 7); g.fill(); g.fillStyle = '#26333d'; g.fillRect(1.27, 0.55, 0.08, 0.2);
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(2.08, 0.38, 0.07, 0, 7); g.arc(2.08, 0.92, 0.07, 0, 7); g.fill();
  } else if (kind === 'kukirin') {
    g.fillStyle = '#111'; rr(0.02, 0.22, 0.3, 0.16, 0.07); g.fill(); rr(1.0, 0.22, 0.3, 0.16, 0.07); g.fill();
    g.fillStyle = '#2a2b2e'; rr(0.12, 0.17, 1.0, 0.26, 0.08); g.fill(); g.fillStyle = mid; rr(0.18, 0.2, 0.85, 0.2, 0.06); g.fill();
    g.strokeStyle = '#333'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(1.12, 0.0); g.lineTo(1.12, 0.6); g.stroke();
    g.fillStyle = '#3a3f46'; g.beginPath(); g.ellipse(0.62, 0.3, 0.2, 0.26, 0, 0, 7); g.fill();
    g.fillStyle = '#7a5a3a'; g.beginPath(); g.arc(0.68, 0.3, 0.13, 0, 7); g.fill();
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(1.2, 0.3, 0.05, 0, 7); g.fill();
  } else if (kind === 'moto') {
    g.fillStyle = '#111'; rr(0.05, 0.25, 0.55, 0.3, 0.12); g.fill(); rr(1.6, 0.27, 0.55, 0.26, 0.12); g.fill();
    body(0.45, 0.18, 1.35, 0.44, 0.2); g.fillStyle = '#1a1a1a'; rr(0.6, 0.26, 0.55, 0.28, 0.1); g.fill();
    g.strokeStyle = '#333'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(1.6, 0.02); g.lineTo(1.6, 0.78); g.stroke();
    g.fillStyle = '#2a2b2e'; g.beginPath(); g.ellipse(1.0, 0.4, 0.32, 0.27, 0, 0, 7); g.fill();                 // rider's back
    g.fillStyle = mid; g.beginPath(); g.arc(1.3, 0.4, 0.17, 0, 7); g.fill(); g.fillStyle = '#26333d'; g.fillRect(1.36, 0.3, 0.08, 0.2);   // helmet
    g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(2.12, 0.4, 0.07, 0, 7); g.fill();
  } else if (kind === 'kart') {                      // go-kart from above: four fat tyres, nose cone, driver in a helmet
    g.fillStyle = '#111'; for (const [x, y] of [[0.05, 0.0], [0.05, 1.0], [1.35, 0.05], [1.35, 0.95]]) { rr(x, y, 0.42, 0.3, 0.08); g.fill(); }
    g.fillStyle = '#3a3d42'; rr(0.2, 0.25, 1.5, 0.8, 0.1); g.fill();
    g.fillStyle = mid; g.beginPath(); g.moveTo(1.3, 0.3); g.lineTo(1.9, 0.45); g.lineTo(1.9, 0.85); g.lineTo(1.3, 1.0); g.closePath(); g.fill();
    rr(0.35, 0.12, 0.9, 0.18, 0.06); g.fill(); rr(0.35, 1.0, 0.9, 0.18, 0.06); g.fill(); g.fillStyle = edge; rr(0.0, 0.3, 0.18, 0.7, 0.05); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.ellipse(0.7, 0.65, 0.3, 0.27, 0, 0, 7); g.fill();
    g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(0.85, 0.65, 0.18, 0, 7); g.fill(); g.fillStyle = mid; g.fillRect(0.75, 0.6, 0.2, 0.1);
  } else if (kind === 'ultrabee') {                  // slim electric dirt bike, knobby tyres
    g.fillStyle = '#111'; rr(0.0, 0.24, 0.55, 0.27, 0.12); g.fill(); rr(1.45, 0.25, 0.55, 0.25, 0.12); g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)'; for (const x0 of [0.05, 1.5]) for (let i = 0; i < 5; i++) g.fillRect(x0 + i * 0.1, 0.25, 0.04, 0.25);
    body(0.4, 0.2, 1.2, 0.35, 0.15); g.fillStyle = '#20252a'; rr(0.55, 0.27, 0.5, 0.21, 0.08); g.fill();
    g.strokeStyle = '#333'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(1.5, 0.0); g.lineTo(1.5, 0.75); g.stroke();
    g.fillStyle = '#f2f2f2'; rr(1.6, 0.27, 0.2, 0.21, 0.05); g.fill();
    g.fillStyle = '#2a2b2e'; g.beginPath(); g.ellipse(0.95, 0.375, 0.3, 0.26, 0, 0, 7); g.fill();
    g.fillStyle = mid; g.beginPath(); g.arc(1.22, 0.375, 0.16, 0, 7); g.fill(); g.fillStyle = '#26333d'; g.fillRect(1.28, 0.28, 0.07, 0.19);
  } else if (kind === 'roadster' || kind === 'roadsterAir') {        // Tesla Roadster: candy red, glass roof, sleek nose, light strips
    for (const [x, y] of [[0.5, -0.04], [0.5, 1.62], [2.85, -0.04], [2.85, 1.62]]) { wheel(x, y, 0.72, 0.32); g.fillStyle = '#d8dde2'; rr(x + 0.2, y + 0.08, 0.32, 0.16, 0.05); g.fill(); }
    const gr = g.createLinearGradient(0, 0, 0, Wd); gr.addColorStop(0, '#5a0008'); gr.addColorStop(0.3, '#e0102a'); gr.addColorStop(0.5, '#ff4a5a'); gr.addColorStop(0.7, '#e0102a'); gr.addColorStop(1, '#5a0008');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0.1, 0.25); g.quadraticCurveTo(0.05, 0.1, 0.4, 0.1); g.lineTo(3.0, 0.12); g.quadraticCurveTo(3.95, 0.25, 3.98, Wd / 2); g.quadraticCurveTo(3.95, Wd - 0.25, 3.0, Wd - 0.12); g.lineTo(0.4, Wd - 0.1); g.quadraticCurveTo(0.05, Wd - 0.1, 0.1, Wd - 0.25); g.closePath(); g.fill();
    g.lineWidth = 0.05; g.strokeStyle = 'rgba(0,0,0,.7)'; g.stroke();
    g.fillStyle = '#0b0f16'; rr(1.05, 0.35, 1.75, Wd - 0.7, 0.4); g.fill();                         // black glass canopy
    g.fillStyle = 'rgba(140,200,255,.35)'; rr(1.2, 0.45, 1.4, 0.22, 0.1); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(3.35, Wd / 2, 0.35, 0.5, 0, 0, 7); g.fill();     // shiny bonnet
    g.fillStyle = '#e8f4ff'; g.beginPath(); g.moveTo(3.55, 0.22); g.lineTo(3.9, 0.55); g.lineTo(3.8, 0.62); g.lineTo(3.45, 0.32); g.fill();          // slim LED headlights
    g.beginPath(); g.moveTo(3.55, Wd - 0.22); g.lineTo(3.9, Wd - 0.55); g.lineTo(3.8, Wd - 0.62); g.lineTo(3.45, Wd - 0.32); g.fill();
    g.fillStyle = '#ff2030'; g.fillRect(0.08, 0.3, 0.09, Wd - 0.6);                               // full-width tail light
    g.fillStyle = '#fff'; g.font = 'bold 0.42px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(3.62, Wd / 2); g.rotate(Math.PI / 2); g.fillText('T', 0, 0); g.restore();
  } else if (kind === 'racer') {
    for (const [x, y] of [[0.55, -0.02], [0.55, 1.7], [3.3, 0], [3.3, 1.7]]) wheel(x, y, 0.85, 0.34);
    body(0.05, 0.12, 4.5, 1.76, 0.75); g.fillStyle = 'rgba(0,0,0,.35)'; rr(3.5, 0.32, 1.0, 0.18, 0.06); g.fill(); rr(3.5, 1.5, 1.0, 0.18, 0.06); g.fill();
    g.fillStyle = ci % 9 === 2 || ci % 9 === 3 ? '#161616' : '#f4f4f0'; g.fillRect(0.1, 0.86, 4.4, 0.1); g.fillRect(0.1, 1.04, 4.4, 0.1);
    glass(2.35, 0.42, 0.85, 1.16, 0.4); g.fillStyle = roof; rr(1.5, 0.45, 0.9, 1.1, 0.3); g.fill(); glass(1.1, 0.5, 0.42, 1.0, 0.2);
    g.fillStyle = '#121212'; rr(-0.02, 0.0, 0.45, 2.0, 0.08); g.fill(); g.fillStyle = mid; rr(0.02, 0.05, 0.35, 1.9, 0.06); g.fill();
    lights(4.35, 0.2, 0.3);
  } else if (kind === 'tractor') {
    g.fillStyle = '#151515'; rr(0.15, -0.05, 1.45, 0.5, 0.12); g.fill(); rr(0.15, Wd - 0.45, 1.45, 0.5, 0.12); g.fill();      // big rear wheels
    rr(2.85, 0.05, 0.85, 0.32, 0.1); g.fill(); rr(2.85, Wd - 0.37, 0.85, 0.32, 0.1); g.fill();
    g.fillStyle = '#333'; for (let x = 0.25; x < 1.55; x += 0.22) { g.fillRect(x, -0.04, 0.08, 0.48); g.fillRect(x, Wd - 0.44, 0.08, 0.48); }
    const col = ci % 2 ? '#2f8f3a' : '#c8261f', dk = ci % 2 ? '#1d5c25' : '#8c1712';
    body(1.7, 0.55, 2.25, 1.0, 0.2, col, dk);                                                         // bonnet
    g.fillStyle = '#222'; g.fillRect(3.1, 0.6, 0.08, 0.9); g.fillRect(3.35, 0.6, 0.08, 0.9);
    g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(2.4, 0.75, 0.1, 0, 7); g.fill();                     // exhaust pipe
    body(0.25, 0.42, 1.5, 1.26, 0.15, col, dk); glass(0.4, 0.55, 1.2, 1.0, 0.1);
    g.fillStyle = col; rr(0.5, 0.68, 0.85, 0.74, 0.08); g.fill();                                      // cab roof
    g.fillStyle = '#fff6c8'; rr(3.85, 0.62, 0.1, 0.2, 0.04); g.fill(); rr(3.85, 1.28, 0.1, 0.2, 0.04); g.fill();
  } else if (kind === 'sport') {
    for (const [x, y] of [[0.6, 0], [0.6, 1.63], [3.2, 0.02], [3.2, 1.63]]) wheel(x, y, 0.75, 0.32);
    body(0.05, 0.1, 4.4, 1.75, 0.6); g.fillStyle = 'rgba(0,0,0,.35)'; rr(3.4, 0.3, 0.9, 0.18, 0.06); g.fill(); rr(3.4, 1.47, 0.9, 0.18, 0.06); g.fill();
    if (t?.stripes !== 0) { g.fillStyle = ci % 9 === 2 || ci % 9 === 3 ? '#161616' : '#f4f4f0'; g.fillRect(0.15, 0.8, 4.2, 0.12); g.fillRect(0.15, 1.03, 4.2, 0.12); }
    glass(2.3, 0.35, 0.95, 1.25, 0.35); g.fillStyle = roof; rr(1.35, 0.38, 1.0, 1.19, 0.25); g.fill(); glass(0.95, 0.45, 0.45, 1.05, 0.2);
    g.fillStyle = '#121212'; rr(0.02, 0.05, 0.32, 1.85, 0.06); g.fill();
    g.fillStyle = 'rgba(0,0,0,.4)'; rr(0.55, 0.62, 0.35, 0.18, 0.05); g.fill(); rr(0.55, 1.15, 0.35, 0.18, 0.05); g.fill();
    lights(4.25, 0.18, 0.32);
  } else if (kind === 'suv' || kind === 'milj') {
    for (const [x, y] of [[0.55, -0.02], [0.55, 1.77], [3.45, -0.02], [3.45, 1.77]]) wheel(x, y, 0.85, 0.35);
    g.fillStyle = '#1e1e1e'; rr(0, 0.15, 4.8, 1.8, 0.2); g.fill();
    body(0.12, 0.15, 4.56, 1.8, 0.28); glass(2.95, 0.3, 0.7, 1.5, 0.12); glass(0.35, 0.35, 0.35, 1.4, 0.1);
    g.fillStyle = roof; rr(0.75, 0.28, 2.2, 1.54, 0.15); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 0.07; for (const y of [0.45, 1.05, 1.65]) { g.beginPath(); g.moveTo(0.95, y); g.lineTo(2.8, y); g.stroke(); }
    g.fillStyle = '#151515'; g.beginPath(); g.arc(0.08, 1.05, 0.38, 0, 7); g.fill(); g.fillStyle = '#555'; g.beginPath(); g.arc(0.08, 1.05, 0.16, 0, 7); g.fill();
    lights(4.55, 0.16, 0.34);
  } else if (kind === 'bus') {
    g.fillStyle = '#111'; for (const [x, y] of [[1.4, 0], [1.4, 2.2], [7.2, 0], [7.2, 2.2]]) { rr(x, y, 0.95, 0.3, 0.08); g.fill(); }
    body(0.05, 0.08, 9.3, 2.34, 0.35, '#f4f4f0', '#c9c9c4');
    g.fillStyle = mid; g.fillRect(0.1, 0.1, 9.2, 0.16); g.fillRect(0.1, 2.24, 9.2, 0.16);
    g.fillStyle = '#26333d'; for (let x = 0.5; x < 8.2; x += 1.05) { g.fillRect(x, 0.27, 0.85, 0.13); g.fillRect(x, 2.1, 0.85, 0.13); }
    glass(8.75, 0.3, 0.45, 1.9, 0.12);
    g.fillStyle = '#d8d8d3'; rr(3.2, 0.75, 2.2, 1.0, 0.12); g.fill(); g.fillStyle = '#999'; for (let i = 0; i < 4; i++) g.fillRect(3.4 + i * 0.5, 0.85, 0.3, 0.8);
    g.fillStyle = 'rgba(0,0,0,.12)'; rr(0.4, 0.55, 2.0, 1.4, 0.1); g.fill();
    lights(9.18, 0.16, 0.36);
  } else if (kind === 'truck') {
    g.fillStyle = '#111'; for (const [x, y] of [[0.8, 0], [0.8, 2.2], [2.0, 0], [2.0, 2.2], [6.6, 0], [6.6, 2.2]]) { rr(x, y, 0.9, 0.3, 0.08); g.fill(); }
    body(0.05, 0.05, 5.9, 2.4, 0.12, '#e8e6df', '#b8b6ae'); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 0.05;
    for (let x = 0.6; x < 5.9; x += 0.6) { g.beginPath(); g.moveTo(x, 0.1); g.lineTo(x, 2.4); g.stroke(); }
    g.fillStyle = '#333'; g.fillRect(5.95, 0.6, 0.25, 1.3);
    body(6.2, 0.12, 2.15, 2.26, 0.3); glass(7.6, 0.3, 0.45, 1.9, 0.12); g.fillStyle = roof; rr(6.4, 0.3, 1.2, 1.9, 0.15); g.fill();
    lights(8.2, 0.15, 0.36);
  } else if (kind === 'monster') {
    for (const [x, y] of [[0.0, 0], [0.0, 2.05], [3.9, 0], [3.9, 2.05]]) { g.fillStyle = '#0d0d0d'; rr(x, y, 1.5, 1.05, 0.35); g.fill();
      g.strokeStyle = '#2b2b2b'; g.lineWidth = 0.1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x + 0.15 + i * 0.24, y + 0.05); g.lineTo(x + 0.15 + i * 0.24, y + 1.0); g.stroke(); } }
    g.fillStyle = '#555'; g.fillRect(0.6, 1.35, 4.2, 0.4);
    body(0.55, 0.75, 4.3, 1.6, 0.4); glass(3.1, 0.92, 0.6, 1.26, 0.15); g.fillStyle = roof; rr(1.6, 0.92, 1.5, 1.26, 0.2); g.fill();
    g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(4.8, 1.0); g.lineTo(3.8, 1.2); g.lineTo(4.3, 1.35); g.lineTo(3.6, 1.55); g.lineTo(4.3, 1.7); g.lineTo(3.8, 1.85); g.lineTo(4.8, 2.1); g.closePath(); g.fill();
    g.fillStyle = '#ccc'; g.fillRect(0.75, 0.82, 0.6, 0.12); g.fillRect(0.75, 2.16, 0.6, 0.12);
    g.fillStyle = '#fff6c8'; rr(4.65, 0.85, 0.16, 0.3, 0.05); g.fill(); rr(4.65, 1.95, 0.16, 0.3, 0.05); g.fill();
  } else if (kind === 'tank' || kind === 'arty' || kind === 'ratte') {
    const olive = kind !== 'arty' ? ['#5b6b3a', '#3c4826', '#6c7d47'] : ['#6b6a45', '#46452c', '#7d7b52'];
    if (kind !== 'arty') { const tw = kind === 'ratte' ? 3.2 : 0.85; for (const y of (kind === 'ratte' ? [0, tw + 0.2, Wd - 2 * tw - 0.2, Wd - tw] : [0, Wd - tw])) { g.fillStyle = '#1c1c1a'; rr(0, y, L, tw, 0.3); g.fill(); g.fillStyle = '#3a3a36';
        for (let x = 0.15; x < L - 0.1; x += 0.32 * (kind === 'ratte' ? 2.5 : 1)) g.fillRect(x, y + 0.06, 0.14 * (kind === 'ratte' ? 2.5 : 1), tw - 0.12); } }
    else { for (const [x, y] of [[0.8, 0], [0.8, Wd - 0.5], [2.4, 0], [2.4, Wd - 0.5], [5.2, 0], [5.2, Wd - 0.5]]) wheel(x, y, 1.1, 0.5); }
    body(0.2, kind === 'tank' ? 0.7 : kind === 'ratte' ? 3.4 : 0.4, L - 0.4, Wd - (kind === 'tank' ? 1.4 : kind === 'ratte' ? 6.8 : 0.8), 0.25, olive[0], olive[1]);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (const [x, y, r] of [[1.2, 1.2, 0.35], [L - 1.4, Wd - 1.1, 0.3], [2.5, Wd - 1.0, 0.25]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = olive[2]; rr(L - 1.2, Wd / 2 - 0.4, 0.6, 0.8, 0.1); g.fill();
    if (kind === 'arty') { g.fillStyle = olive[1]; rr(0.3, 0.6, 2.0, Wd - 1.2, 0.15); g.fill(); g.fillStyle = '#26333d'; rr(L - 0.9, Wd / 2 - 0.55, 0.35, 1.1, 0.08); g.fill(); }
  }
  return spriteCache[key] = c;
}

// ---------------------------------------------------------------- state
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cars = [], npcs = [], posts = [];
function makeCar(x, y, h, color, kind = 'car') {
  const c = {x, y, h, hp: 100, vx: 0, vy: 0, steer: 0, braking: false, reverse: false, vf: 0, lw: null, color, kind,
    ai: null, inp: {up: 0, down: 0, left: 0, right: 0, hand: 0}}; c.sprite = spriteFor(c); return c; }
const SHIRTS = ['#e0322a', '#2f6fd6', '#f2c230', '#2f8f4e', '#eeeeea', '#e46f1f', '#7b3fa0', '#1fa3a3', '#d65aa0', '#555'];
const PANTS = ['#2b3a55', '#3b3b3b', '#5a4632', '#24304a', '#6b6b6b'];
const HAIR = ['#4a2f1d', '#1d1510', '#c9a25a', '#8a5a2b', '#b0b0b0'];
const ped = {x: 0, y: 0, h: 0, vx: 0, vy: 0, walk: 0, shirt: '#e0322a', pants: '#2b3a55', hair: '#4a2f1d', down: 0};
const player = {mode: 'car', car: null, last: null};       // mode: 'car' | 'foot'
const cam = {x: 0, y: 0, z: 8, shake: 0, user: 1, px: 0, py: 0};      // px/py: map dragged away from the player
const keys = {up: 0, down: 0, left: 0, right: 0, hand: 0, run: 0};
const joy = {x: 0, y: 0, on: false};             // phone: virtual stick for walking
const NO_INPUT = {up: 0, down: 0, left: 0, right: 0, hand: 0};
let skids = [], streetTimer = 0, running = false, sound = true, hintMsg = '', hintTimer = 0, worldTimer = 0;
const PED_R = 0.35, ENTER_DIST = 3.6, EXIT_MAX_SPEED = 2.5;
const N_TRAFFIC = 10, N_NPC = 28;

const actor = () => player.mode === 'car' ? player.car : ped;
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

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
    if (b.destroyed || cx + r < b.bb[0] || cx - r > b.bb[2] || cy + r < b.bb[1] || cy - r > b.bb[3]) continue;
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
// trees and lamp posts: circles in their own grid
const pGrid = new Map();
function addPost(p) { posts.push(p); addGrid(pGrid, [p.x - p.r - 1.5, p.y - p.r - 1.5, p.x + p.r + 1.5, p.y + p.r + 1.5], p); }
const postsNear = (x, y) => pGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || [];
function postFree(x, y, d) { for (const p of postsNear(x, y)) if (Math.hypot(p.x - x, p.y - y) < d + p.r) return false; return true; }

const carCircles = c => { const fx = Math.cos(c.h), fy = Math.sin(c.h);
  return K(c).offs.map(o => [c.x + fx * o, c.y + fy * o]); };
function clampToMap(o, m) {
  if (o.x < P.minX + m) { o.x = P.minX + m; if (o.vx < 0) o.vx *= -0.3; }
  if (o.x > P.maxX - m) { o.x = P.maxX - m; if (o.vx > 0) o.vx *= -0.3; }
  if (o.y < P.minY + m) { o.y = P.minY + m; if (o.vy < 0) o.vy *= -0.3; }
  if (o.y > P.maxY - m) { o.y = P.maxY - m; if (o.vy > 0) o.vy *= -0.3; }
}
const isMine = c => c === player.car && player.mode === 'car';
function hitFx(c, strength) { if (strength > 4.5) damage(c, (strength - 4.5) * 3.2); if (isMine(c)) { cam.shake = Math.max(cam.shake, Math.min(strength * 0.12, 1.4)); if (strength > 3.5) bump(strength); } }
function carVsBuildings(c) {
  const k = K(c), fx = Math.cos(c.h), fy = Math.sin(c.h);
  if (k.smash && Math.hypot(c.vx, c.vy) > 0.3) for (const o of k.probe) for (const side of [-k.side, 0, k.side]) {     // the tank goes through walls
    const b = buildingHit(c.x + fx * o - fy * side, c.y + fy * o + fx * side, 0.8);
    if (b && destroyBuilding(b, isMine(c))) { c.vx *= 0.7; c.vy *= 0.7; } }
  for (let it = 0; it < 2; it++) for (const o of k.probe) for (const side of [-k.side, k.side]) {
    const cx = c.x + fx * o - fy * side, cy = c.y + fy * o + fx * side;
    const push = collideCircle(cx, cy, 0.55); if (!push) continue;
    const l = Math.hypot(push[0], push[1]); if (l < 1e-6) continue;
    const nx = push[0] / l, ny = push[1] / l;
    c.x += push[0]; c.y += push[1];
    const vn = c.vx * nx + c.vy * ny;
    if (vn < 0) { c.vx -= 1.3 * vn * nx; c.vy -= 1.3 * vn * ny; c.vx *= .92; c.vy *= .92; hitFx(c, -vn);
      c.h += (o > 0 ? 1 : -1) * Math.sign(fx * -ny + fy * nx) * Math.min(-vn, 15) * 0.004; }
  }
  // trees and lamps
  for (const [cx, cy] of carCircles(c)) for (const p of postsNear(cx, cy)) {
    if (p.broken) continue;
    const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy), R = k.R + p.r;
    if (d >= R || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, vn = c.vx * nx + c.vy * ny, sp = Math.hypot(c.vx, c.vy);
    if ((p.fence || p.bench) && (sp > (p.fence ? 3 : 4.5) || k.smash || k.crush)) { p.broken = true; if (p.fence) p.gone = Math.random() < 0.4; c.vx *= p.fence ? 0.96 : 0.88; c.vy *= p.fence ? 0.96 : 0.88; if (isMine(c) && p.bench) bump(4); continue; }
    if (k.smash && !p.booth && !p.statue && !p.hauntSign && sp > 0.3) { p.broken = true; if (p.lamp) p.fall = Math.atan2(c.vy, c.vx); else p.gone = true; continue; }
    if (k.crush && p.lamp && sp > 2) { p.broken = true; p.fall = Math.atan2(c.vy, c.vx); continue; }
    if (p.lamp && sp > 5) { p.broken = true; p.fall = Math.atan2(c.vy, c.vx); if (isMine(c)) { addScore(100 * prog.mult, p.x, p.y, 'Latarnia'); addWanted(0.5); } c.vx *= 0.8; c.vy *= 0.8; hitFx(c, sp * 0.4); continue; }
    c.x += nx * (R - d); c.y += ny * (R - d);
    if (vn < 0) { c.vx -= 1.3 * vn * nx; c.vy -= 1.3 * vn * ny; c.vx *= .9; c.vy *= .9; hitFx(c, -vn); }
  }
  clampToMap(c, 1.6);
}
function carVsCar(a, b) {
  const ka = K(a), kb = K(b); if (ka.fly || kb.fly) return;
  const reach = (ka.L + kb.L) / 2 + 0.6; if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) return;
  const ma = ka.mass || 1, mb = kb.mass || 1, MM = ma + mb, RR = ka.R + kb.R;
  for (const [ax, ay] of carCircles(a)) for (const [bx, by] of carCircles(b)) {
    const dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy);
    if (d >= RR || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, o = RR - d;
    a.x += nx * o * mb / MM; a.y += ny * o * mb / MM; b.x -= nx * o * ma / MM; b.y -= ny * o * ma / MM;
    const vrel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (vrel < 0) { const j = -1.3 * vrel * ma * mb / MM; a.vx += j / ma * nx; a.vy += j / ma * ny; b.vx -= j / mb * nx; b.vy -= j / mb * ny;
      a.h += (Math.random() - .5) * Math.min(-vrel, 12) * 0.01 / ma;
      hitFx(a, -vrel * Math.min(1, 2 * mb / MM)); hitFx(b, -vrel * Math.min(1, 2 * ma / MM));
      if (ka.crush && !kb.crush && Math.hypot(a.vx, a.vy) > 2.5) crushCar(b, a);
      if (kb.crush && !ka.crush && Math.hypot(b.vx, b.vy) > 2.5) crushCar(a, b);
      const me = isMine(a) ? a : isMine(b) ? b : null, ot = me === a ? b : a;
      if (me && ot.cop && ot.police && Math.hypot(me.vx, me.vy) > 6 && Math.hypot(me.vx, me.vy) > Math.hypot(ot.vx, ot.vy) + 2) addWanted(1); else if ((isMine(a) || isMine(b)) && -vrel > 8) addWanted(0.34);
      for (const c of [a, b]) if (c.ai && -vrel > 3) c.ai.angry = 3;
      if (me && ot.ai && !ot.police && -vrel > 3 && performance.now() - sfxAngryT > 5000) { sfxAngryT = performance.now(); playSfx('kierowca', ot.x, ot.y); } }
  }
}
function crushCar(v, by) {
  if (v.dead) return; damage(v, 5000); v.flat = true;
  if (isMine(by)) { addScore(300 * prog.mult, v.x, v.y, 'Zgniecione!'); bump(12); onCarKill(v); }
}
function pushOutOfCars(p, r) {           // p: any pedestrian; returns the car that hit it hard, if any
  let hitBy = null;
  for (const c of cars) {
    const kc = K(c); if (kc.fly && c.alt > 0.3) continue;
    if (Math.abs(c.x - p.x) > kc.L / 2 + 2 || Math.abs(c.y - p.y) > kc.L / 2 + 2) continue;
    for (const [cx, cy] of carCircles(c)) {
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d < kc.R + r && d > 1e-6) { const k = (kc.R + r - d) / d; p.x += dx * k; p.y += dy * k;
        const cv = Math.hypot(c.vx, c.vy); if (cv > 3) { p.vx += dx / d * cv * 0.6 + c.vx * 0.5; p.vy += dy / d * cv * 0.6 + c.vy * 0.5; hitBy = c; } }
    }
  }
  return hitBy;
}
function pedVsStatic(p, r) {
  const push = collideCircle(p.x, p.y, r);
  if (push) { p.x += push[0]; p.y += push[1]; }
  for (const q of postsNear(p.x, p.y)) { if (q.broken) continue;
    const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
    if (d < r + q.r && d > 1e-6) { const k = (r + q.r - d) / d; p.x += dx * k; p.y += dy * k; } }
}
function pedVsPed(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
  if (d < 2 * PED_R && d > 1e-6) { const k = (2 * PED_R - d) / d / 2; a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k; }
}
function freeSpot(x, y) {
  if (x < P.minX + 1 || x > P.maxX - 1 || y < P.minY + 1 || y > P.maxY - 1) return false;
  if (collideCircle(x, y, PED_R + 0.05) || !postFree(x, y, PED_R)) return false;
  for (const c of cars) { if (K(c).fly && c.alt > 0.3) continue; for (const [cx, cy] of carCircles(c)) if (Math.hypot(x - cx, y - cy) < K(c).R + PED_R) return false; }
  return true;
}

// ---------------------------------------------------------------- physics
function stepCar(c, inp, dt) {
  if (c.kind === 'roadsterAir' && (c.alt || 0) <= 0.01) { c.kind = 'roadster'; c.alt = 0; if (isMine(c)) hint('Tesla na ziemi', 1.2); }
  const k = K(c); if (k.plane) return stepPlane(c, inp, dt); if (k.fly) return stepHeli(c, inp, dt);
  const fx = Math.cos(c.h), fy = Math.sin(c.h);
  let vf = c.vx * fx + c.vy * fy, vr = -c.vx * fy + c.vy * fx;
  if (inp === NO_INPUT && Math.abs(vf) < 0.05 && Math.abs(vr) < 0.05) { c.vx = c.vy = 0; c.vf = 0; c.braking = c.reverse = false; return 0; }
  const sk = surfaceAt(c.x, c.y); let S = SURF[sk];
  if (k.offroad) { const p = SURF.paved, f = k.offroad; S = {acc: S.acc + (p.acc - S.acc) * f, drag: S.drag + (p.drag - S.drag) * f, grip: S.grip + (p.grip - S.grip) * f, brake: S.brake + (p.brake - S.brake) * f}; }
  else if (k.offPenalty && sk !== 'paved') S = {...S, acc: S.acc * 0.55, drag: S.drag * 1.8};
  const T = c.tune, bk = c === player.car && boost.on ? 2 : 1, eng = (1 + 0.18 * (T?.eng | 0)) * (bk > 1 ? 2.2 : 1);
  const thr = inp.up, brk = inp.down, hb = k.gun ? 0 : inp.hand;
  c.braking = false;
  if (thr) { if (vf < -0.5) { vf = Math.min(0, vf + 14 * thr * dt); c.braking = true; }
             else vf += k.acc * eng * thr * S.acc * Math.max(0, 1 - Math.max(vf, 0) / (bk * (k.topRoad && sk === 'paved' ? k.topRoad / 3.6 * 1.1 : k.top) * (1 + 0.09 * (T?.eng | 0)) * (c.tyreFlat ? 0.6 : 1))) * dt; }
  if (k.topRoad && sk === 'paved' && vf > bk * k.topRoad / 3.6) vf -= (vf - bk * k.topRoad / 3.6) * 2.5 * dt;   // the Ultra Bee is limited on tarmac
  if (brk) { if (vf > 0.5) { vf = Math.max(0, vf - 15 * brk * S.brake * dt); c.braking = true; }
             else if (vf > -10) vf -= 5 * brk * S.acc * dt; }
  if (!thr && !brk) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (inp === NO_INPUT ? 3 : 1.1) * dt);
  vf -= vf * S.drag * dt + 0.0024 * vf * Math.abs(vf) * dt;
  let grip = S.grip * (1 + 0.18 * (T?.tyre | 0)) * (k.grip || 1) * (c.tyreFlat ? 0.55 : 1);
  if (hb) { vf -= Math.sign(vf) * Math.min(Math.abs(vf), 5 * dt); grip *= 0.14; c.braking = true; }
  vr *= Math.exp(-grip * dt);
  const target = inp.right - inp.left;
  c.steer += (target - c.steer) * Math.min(1, dt * 9);
  const sp = Math.abs(vf), sf = Math.min(sp / 3.5, 1) / (1 + sp / 19);
  if (k.pivot) c.h += c.steer * 1.25 * (vf < -0.3 ? -1 : 1) * dt;
  else c.h += c.steer * 2.5 * sf * Math.sign(vf) * (hb ? 1.6 : 1) * (k.L > 6 ? 0.62 : 1) * dt;
  c.vx = fx * vf - fy * vr; c.vy = fy * vf + fx * vr;
  c.x += c.vx * dt; c.y += c.vy * dt;
  c.reverse = vf < -0.3 && inp !== NO_INPUT;
  carVsBuildings(c);
  // skid marks from the rear wheels
  const slide = Math.abs(vr) > 2.4 && sp > 3, lock = c.braking && sp > 7 && brk > 0.8;
  const nfx = Math.cos(c.h), nfy = Math.sin(c.h);
  const wo = -(k.L / 2 - 0.85), ws = k.W / 2 - 0.2;
  const w = [[wo, -ws], [wo, ws]].map(([o, s]) => [c.x + nfx * o - nfy * s, c.y + nfy * o + nfx * s]);
  if ((slide || lock || (hb && sp > 3) || (k.smash && sp > 0.8 && sk !== 'paved')) && c.lw) {
    for (let i = 0; i < 2; i++) skids.push([c.lw[i][0], c.lw[i][1], w[i][0], w[i][1]]);
    if (skids.length > 3000) skids.splice(0, skids.length - 3000);
  }
  c.lw = w; c.vf = vf;
  return vf;
}
function stepPed(dt) {
  if (ped.down > 0) {                       // knocked over by a car
    ped.down -= dt; ped.x += ped.vx * dt; ped.y += ped.vy * dt; ped.vx *= Math.exp(-dt * 3); ped.vy *= Math.exp(-dt * 3);
    pedVsStatic(ped, PED_R); clampToMap(ped, 0.5); return; }
  // same controls as the car: up = forward where you face, down = step back, left/right = turn
  let run = keys.run || keys.hand, turn = keys.right - keys.left, fwd = keys.up - keys.down * 0.6;
  const s = surfaceAt(ped.x, ped.y), slow = s === 'water' ? 0.5 : s === 'forest' ? 0.75 : 1, k = Math.min(1, dt * 12);
  if (joy.on) {                             // stick: walk the way you push it, push far to run
    let J = joy;
    if (G3 && G3.on) { const yw = G3.yaw, f = -joy.y, r = joy.x; J = {x: f * Math.cos(yw) - r * Math.sin(yw), y: f * Math.sin(yw) + r * Math.cos(yw)}; }   // stick follows the 3D camera
    const m = Math.min(1, Math.hypot(J.x, J.y)); run = m > 0.85; turn = 0; fwd = m > 0.1 ? 1 : 0;
    const sp = (run ? 6.24 : 2.85) * slow * (m > 0.1 ? Math.max(0.5, m) : 0);
    if (m > 0.1) ped.h += angDiff(Math.atan2(J.y, J.x), ped.h) * Math.min(1, dt * 14);
    ped.vx += (J.x / (m || 1) * sp - ped.vx) * k; ped.vy += (J.y / (m || 1) * sp - ped.vy) * k;
  } else {
    ped.h += turn * (run ? 3.2 : 3.8) * dt;
    const sp = (fwd > 0 ? (run ? 6.24 : 2.85) : 1.95) * slow * Math.abs(fwd), dir = fwd >= 0 ? 1 : -1;
    ped.vx += (Math.cos(ped.h) * sp * dir - ped.vx) * k; ped.vy += (Math.sin(ped.h) * sp * dir - ped.vy) * k;
  }
  ped.x += ped.vx * dt; ped.y += ped.vy * dt;
  const v = Math.hypot(ped.vx, ped.vy) + (turn && !fwd ? 0.6 : 0);     // feet move when turning on the spot too
  ped.walk += v * dt * 3.2;
  pedVsStatic(ped, PED_R);
  const hit = pushOutOfCars(ped, PED_R);
  if (hit && Math.hypot(hit.vx, hit.vy) > 7) { const v = Math.hypot(hit.vx, hit.vy); scream(ped); ped.down = 2.2; if (v > 12) loseLife('POTRĄCONY!', 'Wpadłeś pod rozpędzone auto.'); else hint('Auć!', 1.5); }
  for (const n of npcs) pedVsPed(ped, n);
  clampToMap(ped, 0.5);
}
function step(dt) {
  for (const c of cars) {
    if (player.mode === 'car' && c === player.car) { const v0 = Math.hypot(c.vx, c.vy); if (stepJump(c, dt)) continue; stepCar(c, c.dead ? NO_INPUT : keys, dt);
      if (c.kind === 'kukirin' && v0 > 160 / 3.6 && v0 - Math.hypot(c.vx, c.vy) > 12) { kukirinCrash(c); break; } }
    else if (c.army) stepArmyHeli(c, dt);
    else if (c.police) { policeDrive(c, dt); stepCar(c, c.inp, dt); }
    else if (c.kartNpc && !c.dead) { kartDrive(c, dt); stepCar(c, c.inp, dt); }
    else if (c.ai) { aiDrive(c, dt); stepCar(c, c.inp, dt); }
    else if (c.vx || c.vy) stepCar(c, NO_INPUT, dt);
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) carVsCar(cars[i], cars[j]);
  if (player.mode === 'car') { const c = player.car; c.reload = Math.max(0, (c.reload || 0) - dt);
    if (K(c).gun && keys.hand && c.reload <= 0 && !c.dead) fire(c);
    c.reload2 = Math.max(0, (c.reload2 || 0) - dt); if ((K(c).gun2 || K(c).gun === 'mgj' || K(c).plane) && shotKey && c.reload2 <= 0 && !c.dead) fireMG(c); }
  stepShells(dt);
  for (const n of npcs) stepNpc(n, dt);
  stepLocals(dt); stepRiders(dt);
  if (player.mode === 'foot') stepPed(dt);
  if (running) { stepMissions(dt); stepPolice(dt); stepShop(); stepPickups(dt); stepDayNight(dt); stepBonus(dt); stepHaunt(dt); stepGunShop(); stepDealer(dt); stepFishing(dt); stepBurning(dt); stepKarting(dt); stepPaintball(dt); stepNuke(dt); stepWear(); stepSledWorld(); stepWinterWorld(); stepBunker(dt); stepMFC(dt); stepMBase(dt); stepVitals(dt); stepArmyAir(dt); stepXmasGift(dt); stepBM(); stepBoost(dt); stepAirport(dt); stepHomes(dt); stepCall(dt); stepMGWorld(); }
  stepArms(dt); stepEwa(dt);
  if (running) { stepLife(dt); stepStats(dt); stepPackages(); stepRamps(dt); stepBlocks(dt); stepVillagers(dt); stepPin(); }
}

// ---------------------------------------------------------------- road graph + traffic AI
const TRAFFIC = new Set(['tertiary', 'unclassified', 'residential', 'living_street']);
const G = {nodes: [], adj: [], edges: []};
function buildGraph() { buildGraphInto(G, r => TRAFFIC.has(r.c)); buildGraphInto(PG, r => r.d); }
const PG = {nodes: [], adj: [], edges: []};        // every drivable road, used by the police
function buildGraphInto(G, use) {
  const idx = new Map();
  const nid = (x, y) => { const k = x + ',' + y; let i = idx.get(k);
    if (i === undefined) { i = G.nodes.length; G.nodes.push({x, y}); G.adj.push([]); idx.set(k, i); } return i; };
  const inside = (x, y) => x > P.minX + 8 && x < P.maxX - 8 && y > P.minY + 8 && y < P.maxY - 8;
  for (const r of roads) { if (!use(r)) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x1 = r.p[i], y1 = r.p[i + 1], x2 = r.p[i + 2], y2 = r.p[i + 3];
      if (!inside(x1, y1) || !inside(x2, y2) || (x1 === x2 && y1 === y2)) continue;
      const a = nid(x1, y1), b = nid(x2, y2), e = {r};
      G.adj[a].push({to: b, e}); G.adj[b].push({to: a, e}); G.edges.push([a, b, r]); } }
}
const laneOff = r => Math.min(r.w / 4, 1.7);
function edgeGeom(a, b) {
  const A = G.nodes[a], B = G.nodes[b], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1e-6;
  return {A, B, ux: dx / len, uy: dy / len, len};
}
function edgeRoad(a, b) { for (const n of G.adj[a]) if (n.to === b) return n.e.r; return null; }
function lanePoint(a, b, t) {     // t in metres from a, on the right-hand lane
  const g = edgeGeom(a, b), r = edgeRoad(a, b), o = r ? laneOff(r) : 1.4;
  return [g.A.x + g.ux * t - g.uy * o, g.A.y + g.uy * t + g.ux * o];
}
function chooseNext(a, b) {
  const opts = G.adj[b].filter(n => n.to !== a);
  if (!opts.length) return a;                                   // dead end: U-turn
  const g = edgeGeom(a, b);                                     // prefer going roughly straight
  const w = opts.map(n => { const h = edgeGeom(b, n.to); return 0.35 + Math.max(0, g.ux * h.ux + g.uy * h.uy); });
  let s = Math.random() * w.reduce((p, q) => p + q, 0);
  for (let i = 0; i < opts.length; i++) if ((s -= w[i]) <= 0) return opts[i].to;
  return opts[opts.length - 1].to;
}
function speedFor(r) { return r.c === 'tertiary' ? 13.5 : r.c === 'living_street' ? 6 : 9.5; }
function aiDrive(c, dt) {
  const ai = c.ai, inp = c.inp;
  if (ai.dest === undefined && DEST && !c.farmer) pickDest(c);
  let g = edgeGeom(ai.a, ai.b);
  let t = (c.x - g.A.x) * g.ux + (c.y - g.A.y) * g.uy;
  if (t > g.len - 1.5) { ai.a = ai.b; ai.b = ai.next; ai.next = nextNode(ai); g = edgeGeom(ai.a, ai.b); t = (c.x - g.A.x) * g.ux + (c.y - g.A.y) * g.uy;
    if (ai.dest != null && ai.a === ai.dest) { arrive(c); if (c.ai !== ai) return; } }
  const sp = Math.hypot(c.vx, c.vy), L = 4.5 + sp * 0.45, rem = g.len - t;
  const tp = L < rem ? lanePoint(ai.a, ai.b, t + L) : lanePoint(ai.b, ai.next, Math.min(L - rem, edgeGeom(ai.b, ai.next).len));
  // lost the lane (pushed away)? snap to the nearest edge
  const lp = lanePoint(ai.a, ai.b, Math.max(0, Math.min(g.len, t)));
  if (Math.hypot(lp[0] - c.x, lp[1] - c.y) > 14) { snapToGraph(c); return; }
  // target speed: road, corners, obstacles
  const r = edgeRoad(ai.a, ai.b) || {c: 'residential', w: 6};
  let vt = speedFor(r);
  if (ai.flee > 0) { ai.flee -= dt; vt *= 1.4; }                 // somebody is shooting: get out of here
  const h2 = edgeGeom(ai.b, ai.next), turn = Math.acos(Math.max(-1, Math.min(1, g.ux * h2.ux + g.uy * h2.uy)));
  if (rem < 18) vt = Math.min(vt, turn > 2.5 ? 3 : turn > 1.1 ? 4.5 : turn > 0.5 ? 7 : vt);
  const fx = Math.cos(c.h), fy = Math.sin(c.h), lo = laneOff(r);
  // pulled over at the destination (shop, church…): stand at the kerb for a while
  if (ai.wait > 0) { ai.wait -= dt; vt = 0; tp[0] += -g.uy * 1.2; tp[1] += g.ux * 1.2; if (ai.wait <= 0) pickDest(c); }
  const look = 5 + sp * 1.3;
  let blocker = null, cutBy = false;
  const check = (ox, oy, rad, o) => { const dx = ox - c.x, dy = oy - c.y, al = dx * fx + dy * fy, lat = Math.abs(-dx * fy + dy * fx);
    if (al > 0 && al < look && lat < rad) { const v = Math.max(0, (al - 2 - K(c).L / 2) * 0.9); if (o && o === player.car && player.mode === 'car' && v < sp - 3 && al < 14) cutBy = true; vt = Math.min(vt, v); } };
  if (!(ai.ignore > 0)) {
    for (const o of cars) if (o !== c && Math.abs(o.x - c.x) < 30 && Math.abs(o.y - c.y) < 30) {
      const os = Math.hypot(o.vx, o.vy);
      if ((os < 1 || (os < 2.5 && (!o.ai || o.ai.wait > 0))) && !o.police) { const dx = o.x - c.x, dy = o.y - c.y, al = dx * fx + dy * fy, lat = Math.abs(-dx * fy + dy * fx);
        if (al > 0 && al < 20 && lat < 2) blocker = o;
        if (ai.ovT > 0) continue; }                                   // overtaking: the parked car is beside us, not in front
      check(o.x, o.y, ai.ovT > 0 ? 1.6 : 2.0, o); }
    for (const n of npcs) if (!n.down && !n.inside && Math.abs(n.x - c.x) < 25 && Math.abs(n.y - c.y) < 25) check(n.x, n.y, 1.6);
    for (const n of riders) if (!n.gone && !n.down && !n.flee && Math.abs(n.x - c.x) < 25 && Math.abs(n.y - c.y) < 25) check(n.x, n.y, 1.4);
    for (const n of locals) if (!n.down && !n.gone && Math.abs(n.x - c.x) < 25 && Math.abs(n.y - c.y) < 25) check(n.x, n.y, 1.6);
    if (player.mode === 'foot') check(ped.x, ped.y, 1.8);
  }
  if (cutBy) honk(c);
  // overtake a parked / broken-down car when the other lane is free
  if (ai.ovT > 0) { ai.ovT -= dt; tp[0] += g.uy * lo * 2; tp[1] -= g.ux * lo * 2; vt = Math.max(Math.min(vt, speedFor(r)), Math.min(7, speedFor(r))); }
  else if (blocker && sp < 2 && !(ai.wait > 0)) {
    if ((ai.bT = (ai.bT || 0) + dt) > 1.5 && rem > 22) {
      const clear = !cars.some(o => { if (o === c || o === blocker) return false; const dx = o.x - c.x, dy = o.y - c.y, al = dx * fx + dy * fy, ll = dx * fy - dy * fx;
        return al > -3 && al < 50 && ll > 0.8 && ll < 6 && Math.hypot(o.vx, o.vy) > 0.5; });
      if (clear) { ai.ovT = 5; ai.bT = 0; ai.stuck = 0; }
    }
  } else ai.bT = 0;
  // junctions: give way to the main road, and to traffic from the right
  if (rem < 16 && rem > 3 && G.adj[ai.b].length >= 3 && !(ai.go > 0) && !(ai.ovT > 0)) {
    const B = G.nodes[ai.b], my = roadRank(r), rx = -fy, ry = fx; let give = false;
    for (const o of cars) { if (o === c || (!o.ai && !isMine(o)) || o.police) continue;
      const ox = B.x - o.x, oy = B.y - o.y, od = Math.hypot(ox, oy), os = Math.hypot(o.vx, o.vy);
      if (od > 24 || od < 1 || os < 1.2 || (ox * o.vx + oy * o.vy) <= 0) continue;
      if (Math.abs(angDiff(Math.atan2(o.vy, o.vx), c.h)) < 0.6) continue;            // same way as us
      if (o.ai && o.ai.yT > 0.3 && os < 2) continue;                                    // already waiting for us
      const or = o.ai ? roadRank(edgeRoad(o.ai.a, o.ai.b) || r) : my, right = ((o.x - c.x) * rx + (o.y - c.y) * ry) > 0;
      if (od < 7 || or > my || (or === my && right)) { give = true; break; } }
    if (give) { vt = Math.min(vt, Math.max(0, (rem - 7) * 0.7)); if ((ai.yT = (ai.yT || 0) + dt) > 4) { ai.go = 3; ai.yT = 0; } } else ai.yT = 0;
  } else ai.yT = 0;
  if (ai.go > 0) ai.go -= dt;
  // a police car with the siren on: pull over to the right and let it pass
  if (wanted >= 1) for (const o of cars) if (o.police && Math.abs(o.x - c.x) < 35 && Math.abs(o.y - c.y) < 35 && Math.hypot(o.vx, o.vy) > 4) {
    tp[0] += -g.uy * 1.6; tp[1] += g.ux * 1.6; vt = Math.min(vt, 3); break; }
  if (ai.angry > 0) { ai.angry -= dt; vt = Math.min(vt, 2); }
  if (ai.hornT > 0) ai.hornT -= dt;
  // stuck: wait, then push through; if still stuck, back up
  if (vt > 1 && sp < 0.6) ai.stuck += dt; else if (sp > 2) ai.stuck = 0;
  if (ai.stuck > 4 && !(ai.ignore > 0)) ai.ignore = 2.5;
  if (ai.ignore > 0) ai.ignore -= dt;
  if (ai.stuck > 7) { ai.rev = 1.6; ai.stuck = 0; }
  const want = Math.atan2(tp[1] - c.y, tp[0] - c.x), d = angDiff(want, c.h);
  if (ai.rev > 0) { ai.rev -= dt; inp.up = 0; inp.down = 1; inp.right = d > 0 ? -1 : 1; inp.left = 0; return; }
  inp.left = 0; inp.right = Math.max(-1, Math.min(1, d * 2.4)); inp.hand = 0;
  const vf = c.vx * fx + c.vy * fy;
  if (vf < vt - 0.4) { inp.up = Math.min(1, (vt - vf) * 0.6 + 0.15); inp.down = 0; }
  else if (vf > vt + 0.4) { inp.up = 0; inp.down = Math.min(1, (vf - vt) * 0.35 + (vt < 0.5 ? 0.5 : 0)); }
  else { inp.up = 0.12; inp.down = 0; }
}
const roadRank = r => r.c === 'tertiary' ? 2 : r.c === 'unclassified' ? 1 : 0;
function honk(c) {                    // cut off by the player: horn, and sometimes a shout out of the window
  if (c.ai.hornT > 0) return; c.ai.hornT = 5;
  const a = actor(), d = Math.hypot(c.x - a.x, c.y - a.y); if (d > 60 || !ac || !sound) return;
  const v = 0.05 * Math.max(0.2, 1 - d / 60); beep(392, 0.4, 'square', v); beep(494, 0.4, 'square', v * 0.8);
  if (performance.now() - sfxAngryT > 5000 && Math.random() < 0.6) { sfxAngryT = performance.now(); playSfx('kierowca', c.x, c.y); }
}

// ---- where the villagers go: destinations, routes, the time of day
let DEST = null;
function gNear(x, y) { let best = -1, bd = 1e18; G.nodes.forEach((q, i) => { if (!G.adj[i].length) return; const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = i; } }); return best; }
function setupDest() {
  DEST = {place: {}, exits: []};
  for (const k of ['dino', 'kosciol', 'szkola', 'zaklady', 'przedszkole', 'swietlica', 'paczkomat']) if (PLACE[k]) DEST.place[k] = gNear(PLACE[k].x, PLACE[k].y);
  for (const s of homeSpots) s.node = gNear(s.x, s.y);
  const ends = []; G.nodes.forEach((q, i) => { if (G.adj[i].length === 1) ends.push([Math.min(q.x - P.minX, P.maxX - q.x, q.y - P.minY, P.maxY - q.y), i]); });
  ends.sort((a, b) => a[0] - b[0]); DEST.exits = ends.filter((e, i) => e[0] < 80 || i < 6).map(e => e[1]);
}
function gRoute(src, dst, ban) {      // Dijkstra over the traffic graph, main roads are "shorter"; returns the nodes after src
  const n = G.nodes.length, dist = new Float64Array(n).fill(1e18), prev = new Int32Array(n).fill(-1), hp = [[0, src]]; dist[src] = 0;
  while (hp.length) {
    let bi = 0; for (let i = 1; i < hp.length; i++) if (hp[i][0] < hp[bi][0]) bi = i;
    const [d, u] = hp[bi]; hp[bi] = hp[hp.length - 1]; hp.pop();
    if (d > dist[u]) continue; if (u === dst) break;
    for (const e of G.adj[u]) { if (u === src && e.to === ban && G.adj[u].length > 1) continue;
      const A = G.nodes[u], B = G.nodes[e.to], w = Math.hypot(B.x - A.x, B.y - A.y) / speedFor(e.e.r || {c: 'residential'}), nd = d + w;
      if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u; hp.push([nd, e.to]); } }
  }
  if (dist[dst] >= 1e18) return null;
  const p = []; for (let v = dst; v !== src && v >= 0; v = prev[v]) p.push(v);
  return p.reverse();
}
function nextNode(ai) {
  if (ai.route && ai.route.length) { const nx = ai.route.shift(); if (G.adj[ai.b].some(e => e.to === nx)) return nx; ai.route = null; }
  return chooseNext(ai.a, ai.b);
}
function hourNum() {
  const t = clock % CYCLE; let h;
  if (t < DAY_T) h = 6 + 14 * t / DAY_T;
  else if (t < DAY_T + DUSK_T) h = 20 + 2 * (t - DAY_T) / DUSK_T;
  else if (t < DAY_T + DUSK_T + NIGHT_T) h = 22 + 6 * (t - DAY_T - DUSK_T) / NIGHT_T;
  else h = 4 + 2 * (t - DAY_T - DUSK_T - NIGHT_T) / DAWN_T;
  return h % 24;
}
const DAYS = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];
function dayNum() { return (Math.floor((clock + (DAWN_T + NIGHT_T + DUSK_T)) / CYCLE)) % 7; }      // the day changes at midnight-ish, starts on Monday
const isSunday = () => dayNum() === 6;
function errandKind(forCar) {         // what people go out for at this hour
  const h = hourNum(), r = Math.random(), sun = isSunday(), sat = dayNum() === 5;
  if (sun && h > 8 && h < 12.5 && r < 0.55) return 'kosciol';
  if (!sun && !sat && h >= 6 && h < 9) return r < 0.3 ? (forCar ? 'exit' : 'zaklady') : r < 0.5 ? 'zaklady' : r < 0.68 ? 'szkola' : r < 0.8 ? 'przedszkole' : r < 0.9 ? 'dino' : 'home';
  if (h >= 9 && h < 15) return r < 0.35 ? 'dino' : r < 0.47 ? 'paczkomat' : r < 0.55 ? 'kosciol' : r < 0.78 ? 'home' : forCar ? 'exit' : 'dino';
  if (h >= 15 && h < 21) return r < 0.5 ? 'home' : r < 0.7 ? 'dino' : r < 0.8 ? 'swietlica' : forCar ? 'exit' : 'home';
  return r < 0.6 ? 'home' : forCar ? 'exit' : 'dino';
}
function pickDest(c) {
  const ai = c.ai; if (!ai || !DEST) return;
  let k = errandKind(true), node = null; ai.spot = null;
  if (k === 'home') { const free = homeSpots.filter(s => !s.car && s.node >= 0); const s = free[Math.floor(Math.random() * free.length)]; if (s) { node = s.node; ai.spot = s; } }
  else if (k !== 'exit') node = DEST.place[k];
  if (node == null || node < 0) { k = 'exit'; node = DEST.exits[Math.floor(Math.random() * DEST.exits.length)]; }
  ai.dest = node ?? null; ai.dk = k; ai.wait = 0;
  ai.route = node != null ? gRoute(ai.b, node, ai.a) : null;
  if (ai.route && ai.route.length) ai.next = ai.route.shift(); else ai.route = null;
}
function arrive(c) {
  const ai = c.ai, a = actor(), s = ai.spot;
  if (ai.dk === 'exit') { if (!inView(c.x, c.y, 15) && Math.hypot(c.x - a.x, c.y - a.y) > 60) { spawnTraffic(c, a, 120, 320); return; } pickDest(c); return; }
  if (ai.dk === 'home' && s && !s.car && !inView(s.x, s.y, 10) && !inView(c.x, c.y, 10)) {     // home: put the car on its drive
    Object.assign(c, {x: s.x, y: s.y, h: s.h, vx: 0, vy: 0, steer: 0, ai: null, recycle: false}); c.home = s; s.car = c; s.t = 60 + Math.random() * 300; return; }
  if (G.adj[ai.a].length <= 2 && ai.dk !== 'home') { ai.wait = 6 + Math.random() * 14; ai.dest = null; return; }   // stop at the kerb for a while
  pickDest(c);
}
function snapToGraph(c) {
  let best = null, bd = 1e18;
  for (const [a, b] of G.edges) { const A = G.nodes[a], B = G.nodes[b];
    const [x, y] = closestOnSeg(c.x, c.y, A.x, A.y, B.x, B.y), d = (x - c.x) ** 2 + (y - c.y) ** 2;
    if (d < bd) { bd = d; best = [a, b]; } }
  if (!best) return;
  let [a, b] = best; const g = edgeGeom(a, b);
  if (Math.cos(c.h) * g.ux + Math.sin(c.h) * g.uy < 0) [a, b] = [b, a];
  c.ai = {a, b, next: chooseNext(a, b), stuck: 0, ignore: 0, rev: 0, angry: 0};
}
function spawnTraffic(car, near, minD, maxD) {     // put a car on a random lane, out of sight
  for (let k = 0; k < 60; k++) {
    const [a0, b0] = G.edges[Math.floor(rnd() * G.edges.length)];
    const [a, b] = rnd() < 0.5 ? [a0, b0] : [b0, a0];
    const g = edgeGeom(a, b); if (g.len < 6) continue;
    const [x, y] = lanePoint(a, b, g.len * 0.5), d = Math.hypot(x - near.x, y - near.y);
    if (d < minD || d > maxD || inView(x, y, 12)) continue;
    if (cars.some(o => o !== car && Math.hypot(o.x - x, o.y - y) < 14)) continue;
    Object.assign(car, {x, y, h: Math.atan2(g.uy, g.ux), vx: g.ux * 5, vy: g.uy * 5, steer: 0, lw: null,
      ai: {a, b, next: chooseNext(a, b), stuck: 0, ignore: 0, rev: 0, angry: 0}});
    return true;
  }
  return false;
}

// ---- village life: errands on foot, crossing the street, fear, witnesses, the rhythm of the day
function planErrand(n, kind) {
  if (!DEST) return;
  const k = kind || errandKind(false); let goal = null;
  if (k === 'home') { const s = homeSpots[Math.floor(Math.random() * homeSpots.length)]; if (s) goal = {x: s.x, y: s.y}; }
  else if (PLACE[k]) goal = {x: PLACE[k].x, y: PLACE[k].y};
  if (!goal) { n.path = null; return; }
  const st = gNear(n.x, n.y), en = gNear(goal.x, goal.y), r = st >= 0 && en >= 0 ? gRoute(st, en, -1) : null;
  if (!r || r.length > 80) { n.path = null; return; }
  n.path = [st, ...r]; n.pi = 0; n.goal = {...goal, k}; n.side = n.side || 1;
}
function errandTarget(n) {
  const p = n.path;
  if (n.pi >= p.length) return [n.goal.x, n.goal.y];
  const i = n.pi, B = G.nodes[p[i]], A = i > 0 ? G.nodes[p[i - 1]] : null, C = i + 1 < p.length ? G.nodes[p[i + 1]] : null;
  let ux = 0, uy = 0, r = null;
  if (A) { ux = B.x - A.x; uy = B.y - A.y; r = edgeRoad(p[i - 1], p[i]); } else if (C) { ux = C.x - B.x; uy = C.y - B.y; r = edgeRoad(p[i], p[i + 1]); }
  const l = Math.hypot(ux, uy) || 1, o = ((r ? r.w : 6) / 2 + 1.1) * n.side;
  return [B.x - uy / l * o, B.y + ux / l * o];
}
function enterBuilding(n) {
  const k = n.goal?.k;
  n.ix = n.x; n.iy = n.y; n.path = null; n.vx = n.vy = 0;
  n.inside = k === 'home' ? 40 + Math.random() * 90 : k === 'kosciol' ? 30 + Math.random() * 40 : 8 + Math.random() * 22;
  n.x = n.y = -1e6;
}
function carComing(x, y) {
  return cars.some(c => { const s = Math.hypot(c.vx, c.vy); if (s < 1.5) return false; const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy);
    return d < 32 && (dx * c.vx + dy * c.vy) > 0; });
}
function seen(x, y, ex) {             // somebody saw it?
  for (const L of [npcs, locals, riders]) for (const n of L)
    if (n !== ex && !n.gone && !n.inside && !(n.down > 0) && !n.zombie && Math.abs(n.x - x) < 38 && Math.abs(n.y - y) < 38 && Math.hypot(n.x - x, n.y - y) < 38) return true;
  for (const c of cars) if (c !== ex && (c.ai || c.police) && !c.dead && Math.hypot(c.x - x, c.y - y) < 45) return true;
  return false;
}
let noWitT = 0, talkT = 0, lifeT = 0, popT = 0;
function addWantedSeen(v, x, y, ex) {
  if (seen(x, y, ex)) { addWanted(v); return true; }
  if (noWitT <= 0) { noWitT = 5; hint('Nikt nie widział…', 1.4); }
  return false;
}
function scare(n, x, y, T, loud) {
  n.panic = Math.max(n.panic || 0, T); n.fleeH = Math.atan2(n.y - y, n.x - x) + (Math.random() - .5) * 0.8;
  n.fear = Math.min(3, (n.fear || 0) + 1); n.pause = 0; n.wantCross = false;
  if (loud && Math.random() < 0.5) scream(n);
}
function noise(x, y, R) {             // shots and explosions: people run away, drivers step on it
  for (const n of npcs) if (!n.inside && !(n.down > 0)) { const d = Math.hypot(n.x - x, n.y - y); if (d < R) scare(n, x, y, 3.5 + Math.random() * 2.5, d < R * 0.5); }
  for (const n of locals) if (!n.gone && !(n.down > 0) && !n.zombie && !n.drunk) { const d = Math.hypot(n.x - x, n.y - y); if (d < R) { scare(n, x, y, n.kid ? 2.5 : 3.5, d < R * 0.5); comment(n, false); } }
  for (const c of cars) if (c.ai && !c.police && Math.hypot(c.x - x, c.y - y) < R * 1.3) { c.ai.flee = 6; if (c.ai.wait > 0) { c.ai.wait = 0; c.ai.dest = undefined; } }
}
const LINES = {
  priest: [['Ksiądz: Synu, schowaj tę broń!', 'Ksiądz: Nie w pobliżu kościoła, na litość boską!'], ['Ksiądz: Niech cię Bóg ma w opiece… ale z daleka!', 'Ksiądz: Pomódl się za siebie, synu.']],
  teacher: [['Nauczycielka: Tu są dzieci! Schowaj to natychmiast!', 'Nauczycielka: Zaraz dzwonię na policję!'], ['Nauczycielka: To ten łobuz! Dzieci, do środka!', 'Nauczycielka: Ja cię znam! Uczyłam cię w trzeciej klasie!']],
  drunk: [['Żul: Kierowniku, spokojnie, ja nic nie widziałem!', 'Żul: Schowaj to… lepiej postaw piwo.'], ['Żul: O, znowu ten kozak…', 'Żul: Ja nic nie widziałem, kierowniku.']],
  kid: [['Dziecko: Mamo! On ma pistolet!'], ['Dziecko: To ten pan od strzelania!']],
};
const RECOG = ['To ten, co strzelał!', 'Uciekać, to znowu on!', 'Ratunku, to ten wariat!', 'Nie zbliżaj się do mnie!', 'Dzwonię na policję!'];
function comment(n, gun) {
  const L = LINES[n.kid ? 'kid' : n.drunk ? 'drunk' : n.role]; if (!L || talkT > 0) return;
  const a = gun ? L[0] : L[1]; talkT = 6; hint(a[Math.floor(Math.random() * a.length)], 2.4);
}
const gunOut = () => player.mode === 'foot' && prog.armSel && !prog.holster && prog.arms[prog.armSel] > 0;
function stepLife(dt) {
  talkT -= dt; noWitT -= dt;
  if ((lifeT -= dt) > 0) return; lifeT = 0.25;
  const a = actor(), gun = gunOut();
  if (player.mode === 'foot') {
    for (const n of npcs) { if (n.inside || n.down > 0 || n.panic > 0.5) continue; const d = Math.hypot(n.x - ped.x, n.y - ped.y);
      if (gun && d < 10) scare(n, ped.x, ped.y, 2.5 + Math.random() * 1.5, d < 6);
      else if (n.fear >= 1 && d < 7) { scare(n, ped.x, ped.y, 2.5, true); if (talkT <= 0 && Math.random() < 0.5) { talkT = 7; hint(RECOG[Math.floor(Math.random() * RECOG.length)], 2); } } }
    for (const n of locals) { if (n.gone || n.down > 0 || n.panic > 0.5 || n.zombie) continue; const d = Math.hypot(n.x - ped.x, n.y - ped.y);
      if (gun && d < (n.kid ? 12 : 9)) { if (!n.drunk) scare(n, ped.x, ped.y, n.kid ? 2 : 2.5, false); comment(n, true); }
      else if (n.fear >= 1 && d < 7 && !n.kid) { if (!n.drunk) scare(n, ped.x, ped.y, 2.5, false); comment(n, false); } }
  }
  for (const n of locals) if (n.fear > 0) n.fear = Math.max(0, n.fear - 0.25 * 0.006);
  if ((popT -= 0.25) <= 0) { popT = 1.5; rhythm(a); }
}
function lifeTargets() {              // people and cars out and about at this hour
  const h = hourNum(), sun = isSunday();
  const ppl = h < 5 || h >= 23 ? 6 : h < 6.5 ? 10 : h < 9 ? (sun ? 14 : 30) : h < 13 ? (sun ? 32 : 24) : h < 17 ? 24 : h < 21 ? 20 : 12;
  const car = h < 5 || h >= 23 ? 3 : h < 6 ? 5 : h < 9 ? (sun ? 6 : 13) : h < 15 ? 9 : h < 19 ? 12 : h < 22 ? 8 : 5;
  return [ppl, car];
}
function rhythm(a) {
  const [pt, ct] = lifeTargets();
  if (npcs.length < pt) { const n = makeNpc(); if (spawnNpc(n, a, 70, 230)) npcs.push(n); }
  else if (npcs.length > pt) { const i = npcs.findIndex(n => !n.inside && !(n.down > 0) && !inView(n.x, n.y, 10) && Math.hypot(n.x - a.x, n.y - a.y) > 60); if (i >= 0) npcs.splice(i, 1); }
  const tr = cars.filter(c => c.traffic && c.ai && c !== player.car && c !== player.last);
  if (tr.length < ct) { const c = makeCar(0, 0, 0, Math.floor(Math.random() * 9), ['car', 'car', 'suv', 'sport', 'car', 'bus', 'truck', 'car'][Math.floor(Math.random() * 8)]);
    c.traffic = true; if (spawnTraffic(c, a, 120, 320)) cars.push(c); }
  else if (tr.length > ct + 1) { const c = tr.find(c => !inView(c.x, c.y, 20) && Math.hypot(c.x - a.x, c.y - a.y) > 120); if (c) cars.splice(cars.indexOf(c), 1); }
}

// ---------------------------------------------------------------- pedestrians (NPC)
const WALK_ROADS = new Set(['residential', 'living_street', 'tertiary', 'service', 'unclassified', 'footway', 'path']);
let walkRoads = [];
function prepWalkRoads() {
  walkRoads = roads.filter(r => WALK_ROADS.has(r.c)).map(r => { const cum = [0];
    for (let i = 2; i < r.p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]));
    return {r, cum, len: cum[cum.length - 1]}; }).filter(w => w.len > 20);
}
function roadAt(w, s) {           // point + unit direction at distance s along a road
  s = Math.max(0, Math.min(w.len - 1e-3, s)); let i = 1; while (w.cum[i] < s) i++;
  const p = w.r.p, x1 = p[i * 2 - 2], y1 = p[i * 2 - 1], x2 = p[i * 2], y2 = p[i * 2 + 1], l = w.cum[i] - w.cum[i - 1] || 1e-6, t = (s - w.cum[i - 1]) / l;
  return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, (x2 - x1) / l, (y2 - y1) / l];
}
function walkTarget(n) {
  const [x, y, ux, uy] = roadAt(n.w, n.s), o = (n.w.r.w / 2 + 1.1) * n.side;
  return [x - uy * o, y + ux * o];
}
const builtUp = (x, y) => !!bGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL)));
function spawnNpc(n, near, minD, maxD) {
  for (let k = 0; k < 80; k++) {
    const w = walkRoads[Math.floor(rnd() * walkRoads.length)], s = rnd() * w.len;
    const tmp = {w, s, side: rnd() < 0.5 ? 1 : -1}, [x, y] = walkTarget(tmp), d = Math.hypot(x - near.x, y - near.y);
    if (d < minD || d > maxD || inView(x, y, 6) || !builtUp(x, y)) continue;
    if (x < P.minX + 5 || x > P.maxX - 5 || y < P.minY + 5 || y > P.maxY - 5) continue;
    if (collideCircle(x, y, PED_R + 0.2) || !postFree(x, y, PED_R + 0.2) || surfaceAt(x, y) === 'water') continue;
    Object.assign(n, tmp, {x, y, vx: 0, vy: 0, h: 0, dir: rnd() < 0.5 ? 1 : -1, speed: 1.1 + rnd() * 0.6, down: 0, panic: 0, pause: 0, path: null, inside: 0, wantCross: false, fear: 0});
    if (DEST && Math.random() < 0.6) planErrand(n);
    return true;
  }
  return false;
}
function makeNpc() {
  const pick = a => a[Math.floor(rnd() * a.length)];
  return {x: 0, y: 0, h: 0, vx: 0, vy: 0, walk: rnd() * 6, shirt: pick(SHIRTS), pants: pick(PANTS), hair: pick(HAIR), down: 0, panic: 0, pause: 0};
}
function stepNpc(n, dt) {
  if (n.inside > 0) {                 // in the shop / church / at home
    if ((n.inside -= dt) <= 0) { n.inside = 0; n.x = n.ix; n.y = n.iy; n.vx = n.vy = 0;
      if (inView(n.x, n.y, 4)) planErrand(n, 'home'); else spawnNpc(n, actor(), 60, 220); }
    return; }
  if (n.fear > 0) n.fear = Math.max(0, n.fear - dt * 0.006);
  if (n.down > 0) {
    n.down -= dt; n.x += n.vx * dt; n.y += n.vy * dt; n.vx *= Math.exp(-dt * 3); n.vy *= Math.exp(-dt * 3);
    pedVsStatic(n, PED_R); clampToMap(n, 0.5);
    if (n.down <= 0) { n.panic = 4; n.fleeH = Math.random() * 6.28; }
    return; }
  let tx, ty, sp;
  // dodge cars that come at speed
  for (const c of cars) { const cs = Math.hypot(c.vx, c.vy); if (cs < 6) continue;
    const dx = n.x - c.x, dy = n.y - c.y; if (Math.abs(dx) > 20 || Math.abs(dy) > 20) continue;
    const al = (dx * c.vx + dy * c.vy) / cs, lat = (-dx * c.vy + dy * c.vx) / cs;
    if (al > 0 && al < cs * 1.3 && Math.abs(lat) < 2.6 && !(n.panic > 0.6)) { n.panic = 1.4; n.fleeH = Math.atan2(c.vy, c.vx) + (lat >= 0 ? 1.4 : -1.4); } }
  if (n.panic > 0) {
    n.panic -= dt; sp = 4.6; tx = n.x + Math.cos(n.fleeH) * 5; ty = n.y + Math.sin(n.fleeH) * 5;
    if (n.panic <= 0) {                     // back to walking: continue from the nearest point of its road
      let bs = 0, bd = 1e9; for (let s = 0; s < n.w.len; s += 3) { const [x, y] = roadAt(n.w, s), d = Math.hypot(x - n.x, y - n.y); if (d < bd) { bd = d; bs = s; } }
      if (!n.path) { n.s = bs; if (bd > 40) spawnNpc(n, actor(), 70, 220); } }
  } else if (n.wantCross) {           // look left and right, cross only when no car is coming
    tx = n.x; ty = n.y; sp = 0;
    if (!carComing(n.x, n.y)) { n.wantCross = false; n.side *= -1; }
    else if ((n.crossT = (n.crossT || 0) + dt) > 25) { n.wantCross = false; n.crossT = 0; }
  } else if (n.pause > 0) { n.pause -= dt; tx = n.x; ty = n.y; sp = 0; }
  else if (n.path) {                  // on an errand: along the streets, then in through the door
    sp = n.speed; [tx, ty] = errandTarget(n); n.eT = (n.eT || 0) + dt;
    if (Math.hypot(tx - n.x, ty - n.y) < (n.pi < n.path.length ? 1.6 : 1.0) || n.eT > 15) { n.eT = 0;
      if (n.pi < n.path.length) { n.pi++; if (Math.random() < 0.12 && n.pi < n.path.length) n.wantCross = true; }
      else { enterBuilding(n); return; } }
  } else {
    n.s += n.dir * n.speed * dt;
    if (n.s < 0 || n.s > n.w.len) { n.dir *= -1; n.s = Math.max(0, Math.min(n.w.len, n.s)); if (Math.random() < 0.5) n.wantCross = true; }
    if (Math.random() < dt * 0.03) n.pause = 1 + Math.random() * 3;
    if (Math.random() < dt * 0.004) n.wantCross = true;
    [tx, ty] = walkTarget(n); sp = n.speed;
  }
  const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
  const wantX = d > 0.05 ? dx / d * Math.min(sp * (n.panic > 0 ? 1 : 1.6), d * 3) : 0, wantY = d > 0.05 ? dy / d * Math.min(sp * (n.panic > 0 ? 1 : 1.6), d * 3) : 0;
  const [ax, ay] = avoidZombie(n, wantX, wantY);
  const k = Math.min(1, dt * 8); n.vx += (ax - n.vx) * k; n.vy += (ay - n.vy) * k;
  n.x += n.vx * dt; n.y += n.vy * dt;
  const v = Math.hypot(n.vx, n.vy); if (v > 0.2) n.h += angDiff(Math.atan2(n.vy, n.vx), n.h) * Math.min(1, dt * 10);
  n.walk += v * dt * 3.2;
  pedVsStatic(n, PED_R);
  const hit = pushOutOfCars(n, PED_R);
  if (hit && Math.hypot(hit.vx, hit.vy) > (hit.kind === 'tank' || hit.kind === 'ratte' ? 1.2 : 4)) { if (!(n.down > 0)) scream(n); if (isMine(hit) && !(n.down > 0)) { if (!tankRunOver(hit)) addWantedSeen(1, n.x, n.y, n); n.fear = 3; } n.down = 3.5; if (isMine(hit)) bump(6); }
  clampToMap(n, 0.5);
}

// ---------------------------------------------------------------- village characters: priest, children, teachers, the zombie lady
const locals = [], balls = [], stink = [];
let zombie = null;
const KID_SHIRTS = ['#ff4d4d', '#3a8bff', '#ffd23a', '#38c172', '#ff8a1f', '#b65cff', '#20c5c5', '#ff6fb0', '#ffffff'];
const okSpot = (x, y, r = PED_R + 0.15) => x > P.minX + 2 && x < P.maxX - 2 && y > P.minY + 2 && y < P.maxY - 2 &&
  !collideCircle(x, y, r) && postFree(x, y, r) && surfaceAt(x, y) !== 'water';
function zonePoint(z, tries = 40) {
  for (let k = 0; k < tries; k++) {
    let x, y;
    if (z.R) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * z.R; x = z.cx + Math.cos(a) * d; y = z.cy + Math.sin(a) * d; }
    else { x = z.x0 + Math.random() * (z.x1 - z.x0); y = z.y0 + Math.random() * (z.y1 - z.y0); }
    if (okSpot(x, y) && !(z.offRoad && surfaceAt(x, y) === 'paved')) return [x, y];
  }
  return null;
}
const inZone = (z, x, y, m = 0) => z.R ? Math.hypot(x - z.cx, y - z.cy) < z.R + m : x > z.x0 - m && x < z.x1 + m && y > z.y0 - m && y < z.y1 + m;
function makeLocal(role, zone, o = {}) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const n = Object.assign({x: 0, y: 0, h: rnd() * 6.28, vx: 0, vy: 0, walk: rnd() * 6, down: 0, panic: 0, pause: rnd() * 3,
    role, zone, tx: null, ty: null, stuckT: 0, lastD: 1e9,
    shirt: pick(SHIRTS), pants: pick(PANTS), hair: pick(HAIR), skin: '#e8b48c', S: 1.7, speed: 1.1}, o);
  const p = zonePoint(zone, 200); if (!p) return null;
  [n.x, n.y] = p; locals.push(n); return n;
}
function setupLocals() {
  seed = 5150;
  const church = buildings.find(b => b.lb === 'Kościół'), school = buildings.find(b => b.lb === 'Szkoła Podstawowa'), dino = buildings.find(b => b.lb === 'Dino');
  const ctr = b => [(b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2];
  if (church) { const [cx, cy] = ctr(church);
    makeLocal('priest', {cx, cy, R: 32}, {shirt: '#121214', pants: '#121214', hair: '#6b5a48', S: 2.0, bw: 1.75, speed: 0.75, cross: true}); }
  // children playing ball on the school pitches, south of the school
  const pz = pitches.map(q => { const xs = q.p.filter((_, i) => i % 2 === 0), ys = q.p.filter((_, i) => i % 2 === 1);
    return {x0: Math.min(...xs) + 1, x1: Math.max(...xs) - 1, y0: Math.min(...ys) + 1, y1: Math.max(...ys) - 1, s: q.s}; });
  if (school) { const [sx, sy] = ctr(school);
    const near = pz.filter(z => z.y0 > school.bb[3] - 5 && Math.hypot((z.x0 + z.x1) / 2 - sx, (z.y0 + z.y1) / 2 - sy) < 160).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
    near.slice(0, 2).forEach((z, i) => {
      const ball = {x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2, vx: 0, vy: 0, zone: z, spin: 0, ch: [null, null], sup: [null, null]}; balls.push(ball);
      const team = i === 0 ? ['#e0322a', '#2f6fd6'] : ['#f2c230', '#2f8f4e'];
      for (let k = 0, N = i === 0 ? 14 : 6; k < N; k++) {
        const idx = k >> 1, F = N / 2 - 1, j = idx - 1, rows = F <= 2 ? [0.42] : F <= 4 ? [0.3, 0.6] : [0.24, 0.48, 0.72], row = j % rows.length, perRow = Math.ceil((F - row) / rows.length);
        makeLocal('kid', z, {ball, team: k % 2, idx, slotU: idx ? rows[row] : 0.04, slotV: idx ? (Math.floor(j / rows.length) + 1) / (perRow + 1) : 0.5,
          shirt: idx ? team[k % 2] : ['#1b1b1b', '#e8e8e8'][k % 2], pants: k % 2 ? '#24304a' : '#1d1d1d', S: 1.3, speed: 3 + rnd() * 1.6, ox: (rnd() - .5) * 4, oy: (rnd() - .5) * 4, kid: true});
      }
    });
    // school yard: children and teachers walking around the school
    const yardZ = {x0: school.bb[0] - 10, x1: school.bb[2] + 26, y0: school.bb[1] - 12, y1: Math.min(school.bb[3] + 38, (near[0]?.y0 ?? 1e9) - 2)};
    for (let k = 0; k < 20; k++) makeLocal('kid', yardZ, {shirt: KID_SHIRTS[k % KID_SHIRTS.length], pants: ['#2b3a55', '#3b6fb0', '#5a4632', '#24304a'][k % 4], S: 1.3, speed: 1.4 + rnd() * 1.4, kid: true, bag: k % 3 ? ['#d23', '#25b', '#e90', '#7b3fa0', '#2a7'][k % 5] : null});
    for (let k = 0; k < 3; k++) makeLocal('teacher', yardZ, {shirt: ['#7a5c8f', '#3d6b5e', '#8b3a3a'][k], pants: ['#2b2b33', '#3b3b3b', '#24304a'][k], hair: ['#4a2f1d', '#b0b0b0', '#1d1510'][k], speed: 0.95, folder: k !== 1});
  }
  if (dino) { const [cx, cy] = ctr(dino);
    zombie = makeLocal('zombie', {cx, cy, R: 38}, {shirt: '#c48fb4', pants: '#6a4f63', hair: '#d8d8c8', skin: '#b5dc7c', S: 1.9, speed: 0.5, zombie: true}); }
}
function kidDodge(n) {               // children see cars coming and jump out of the way
  for (const c of cars) { const cs = Math.hypot(c.vx, c.vy); if (cs < 2) continue;
    const dx = n.x - c.x, dy = n.y - c.y; if (Math.abs(dx) > 18 || Math.abs(dy) > 18) continue;
    const al = (dx * c.vx + dy * c.vy) / cs, lat = (-dx * c.vy + dy * c.vx) / cs;
    if (al > -1 && al < 3 + cs * 1.5 && Math.abs(lat) < 3.2) { n.panic = 1.3; n.fleeH = Math.atan2(c.vy, c.vx) + (lat >= 0 ? 1.5 : -1.5); return; } }
}
function avoidZombie(n, vx, vy) {    // everybody keeps well away from the zombie lady (and her smell)
  if (!zombie || n === zombie || zombie.down > 0) return [vx, vy];
  const dx = n.x - zombie.x, dy = n.y - zombie.y, d = Math.hypot(dx, dy);
  if (d > 9 || d < 1e-3) return [vx, vy];
  const k = (9 - d) / 9 * 2.6, ux = dx / d, uy = dy / d, side = (-uy * vx + ux * vy) >= 0 ? 1 : -1;
  return [vx + ux * k - uy * k * 0.7 * side, vy + uy * k + ux * k * 0.7 * side];
}
let ewwT = 0;
function stepLocal(n, dt) {
  if (n.down > 0) {
    n.down -= dt; n.x += n.vx * dt; n.y += n.vy * dt; n.vx *= Math.exp(-dt * 3); n.vy *= Math.exp(-dt * 3);
    pedVsStatic(n, PED_R); clampToMap(n, 0.5); return; }
  const z = n.zone; let tx = n.x, ty = n.y, sp = 0;
  if (n.kid) kidDodge(n);
  if (n.panic > 0) { n.panic -= dt; sp = n.kid ? 5 : 4.2; tx = n.x + Math.cos(n.fleeH) * 5; ty = n.y + Math.sin(n.fleeH) * 5; }
  else if (n.ball) {                 // football: one or two players on the ball, the rest keep their places
    const b = n.ball, [bu, bv] = pitchUV(z, n.team, b.x, b.y), db = Math.hypot(b.x - n.x, b.y - n.y);
    if (Math.random() < dt * 0.2) { n.ox = (Math.random() - .5) * 4; n.oy = (Math.random() - .5) * 4; }
    const keeper = n.idx === 0, sup = n === b.sup[n.team];
    if (n === b.ch[n.team] || (keeper && bu < 0.2 && db < 9) || db < 1.2) { tx = b.x; ty = b.y; sp = n.speed; }
    else {
      let u, v;
      if (keeper) { u = 0.04; v = 0.5 + (bv - 0.5) * 0.35; }
      else if (sup) { u = Math.max(0.06, bu - 0.2); v = bv + (n.slotV - 0.5) * 0.6; }
      else { u = n.slotU + (bu - 0.5) * 0.45; v = n.slotV + (bv - 0.5) * 0.3; }
      [tx, ty] = pitchW(z, n.team, Math.max(0.03, Math.min(0.97, u)), Math.max(0.06, Math.min(0.94, v)));
      if (!keeper) { tx += n.ox; ty += n.oy;
        const ex = tx - b.x, ey = ty - b.y, e = Math.hypot(ex, ey), minD = sup ? 4.5 : 7.5;
        if (e < minD) { const ux = e > 0.01 ? ex / e : 1, uy = e > 0.01 ? ey / e : 0; tx = b.x + ux * minD; ty = b.y + uy * minD; } }
      const dd = Math.hypot(tx - n.x, ty - n.y); sp = n.speed * (dd > 6 ? 0.8 : dd > 1.5 ? 0.45 : 0.2);
    }
    tx = Math.max(z.x0, Math.min(z.x1, tx)); ty = Math.max(z.y0, Math.min(z.y1, ty));
    if (db < 0.55 && !(b.cool > 0)) {    // kick: forward to the other goal, or pass to a team mate further up
      const [mu] = pitchUV(z, n.team, n.x, n.y);
      const mates = locals.filter(q => q.ball === b && q.team === n.team && q !== n && !(q.down > 0) && pitchUV(z, n.team, q.x, q.y)[0] > mu + 0.05 && Math.hypot(q.x - n.x, q.y - n.y) < 26);
      let gx, gy;
      if (mates.length && Math.random() < (keeper ? 0.8 : 0.45)) { const q = mates[Math.floor(Math.random() * mates.length)]; gx = q.x; gy = q.y; }
      else [gx, gy] = pitchW(z, n.team, 1, 0.5 + (Math.random() - .5) * 0.5);
      const a = Math.atan2(gy - b.y, gx - b.x) + (Math.random() - .5) * 0.35, dist = Math.hypot(gx - b.x, gy - b.y);
      const v = keeper ? 10 + Math.random() * 4 : Math.min(12, 4 + dist * 0.38 + Math.random() * 2); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.cool = 0.35; }
  } else if (n.zombie && player.mode === 'foot' && Math.hypot(ped.x - n.x, ped.y - n.y) < 11) {   // she shambles after you
    tx = ped.x; ty = ped.y; sp = n.speed * 1.2;
    if (Math.hypot(ped.x - n.x, ped.y - n.y) < 1.1 && (ewwT -= dt) < 0) { ewwT = 4; hint(['Fuj, co za smród!', 'Bleee…', 'Ona chyba chce przytulasa…'][Math.floor(Math.random() * 3)], 2); }
  } else if (n.drunk) {              // staggering: weaving left and right, sometimes falls over
    n.wob += dt * (0.7 + Math.random() * 0.7);
    if (n.pause > 0) n.pause -= dt;
    else {
      if (n.tx === null || Math.hypot(n.tx - n.x, n.ty - n.y) < 1.2 || n.stuckT > 3) { const p = zonePoint(z); if (p) { [n.tx, n.ty] = p; n.stuckT = 0; n.lastD = 1e9; } }
      if (n.tx !== null) {
        const d = Math.hypot(n.tx - n.x, n.ty - n.y), a = Math.atan2(n.ty - n.y, n.tx - n.x) + Math.sin(n.wob * 1.7) * 1.1 + Math.sin(n.wob * 0.63) * 0.7;
        tx = n.x + Math.cos(a) * 3; ty = n.y + Math.sin(a) * 3; sp = n.speed * (0.5 + 0.6 * Math.abs(Math.sin(n.wob)));
        if (d > n.lastD - 0.1 * dt) n.stuckT += dt; else n.stuckT = Math.max(0, n.stuckT - dt); n.lastD = d; }
      if (Math.random() < dt * 0.045) { n.down = 2.5 + Math.random() * 3; n.vx *= 0.3; n.vy *= 0.3; }
      else if (Math.random() < dt * 0.05) n.pause = 1 + Math.random() * 2.5;
    }
  } else {
    if (n.pause > 0) n.pause -= dt;
    else {
      if (n.tx === null || Math.hypot(n.tx - n.x, n.ty - n.y) < 0.6 || n.stuckT > 3) {
        const p = zonePoint(z); if (p) { [n.tx, n.ty] = p; n.stuckT = 0; n.lastD = 1e9; }
        n.pause = n.role === 'priest' ? 1.5 + Math.random() * 4 : n.role === 'teacher' ? 1 + Math.random() * 5 : Math.random() < 0.4 ? Math.random() * 2.5 : 0;
      }
      if (n.tx !== null && !(n.pause > 0)) { tx = n.tx; ty = n.ty; sp = n.speed;
        const d = Math.hypot(tx - n.x, ty - n.y); if (d > n.lastD - 0.2 * dt) n.stuckT += dt; else n.stuckT = Math.max(0, n.stuckT - dt); n.lastD = d; }
    }
  }
  if (!n.panic && !n.drunk && !inZone(z, n.x, n.y, 6) && !(n.zombie && player.mode === 'foot')) { n.tx = null; const p = zonePoint(z); if (p) { tx = p[0]; ty = p[1]; sp = Math.max(sp, n.speed); } }
  const dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy);
  let wx = d > 0.05 ? dx / d * Math.min(sp, d * 3) : 0, wy = d > 0.05 ? dy / d * Math.min(sp, d * 3) : 0;
  if (!n.ball) [wx, wy] = avoidZombie(n, wx, wy);
  const k = Math.min(1, dt * (n.zombie ? 3 : 8)); n.vx += (wx - n.vx) * k; n.vy += (wy - n.vy) * k;
  n.x += n.vx * dt; n.y += n.vy * dt;
  const v = Math.hypot(n.vx, n.vy); if (v > 0.15) n.h += angDiff(Math.atan2(n.vy, n.vx), n.h) * Math.min(1, dt * (n.zombie ? 2.5 : 10));
  n.walk += v * dt * (n.kid ? 4.5 : n.zombie ? 5.5 : 3.2);
  pedVsStatic(n, PED_R);
  const hit = pushOutOfCars(n, PED_R);
  if (hit) {
    if (n.kid) {                     // children never get run over: they bounce off and run away
      scream(n); n.panic = 1.6; n.fleeH = Math.atan2(n.y - hit.y, n.x - hit.x);
      if (isMine(hit)) { hit.vx *= 0.6; hit.vy *= 0.6; if ((ewwT -= 0.5) < 0) { ewwT = 3; hint('Uważaj na dzieci!', 1.8); } }
    } else if (Math.hypot(hit.vx, hit.vy) > (hit.kind === 'tank' || hit.kind === 'ratte' ? 1.2 : 4)) {
      if (!(n.down > 0)) { scream(n); tankRunOver(hit);
        if (n.drunk) { if (isMine(hit) && (n.hits = (n.hits || 0) + 1) <= 3) addScore(1000 * prog.mult, n.x, n.y, 'Pijaczek'); }
        else if (isMine(hit)) addWantedSeen(1, n.x, n.y, n); }
      n.down = n.drunk ? 4.5 : 3.5; if (isMine(hit)) bump(6); }
  }
  clampToMap(n, 0.5);
}
function pitchW(z, team, u, v) {     // team frame: u 0 = own goal … 1 = the other goal, v across
  const al = team ? 1 - u : u;
  return z.x1 - z.x0 >= z.y1 - z.y0 ? [z.x0 + al * (z.x1 - z.x0), z.y0 + v * (z.y1 - z.y0)] : [z.x0 + v * (z.x1 - z.x0), z.y0 + al * (z.y1 - z.y0)];
}
function pitchUV(z, team, x, y) {
  const lx = z.x1 - z.x0 >= z.y1 - z.y0, al = lx ? (x - z.x0) / (z.x1 - z.x0) : (y - z.y0) / (z.y1 - z.y0), v = lx ? (y - z.y0) / (z.y1 - z.y0) : (x - z.x0) / (z.x1 - z.x0);
  return [team ? 1 - al : al, v];
}
function stepBall(b, dt) {
  b.cool -= dt; b.x += b.vx * dt; b.y += b.vy * dt; const f = Math.exp(-dt * 1.1); b.vx *= f; b.vy *= f;
  b.spin += Math.hypot(b.vx, b.vy) * dt * 4;
  const z = b.zone;
  if (b.x < z.x0) { b.x = z.x0; b.vx = Math.abs(b.vx) * 0.6; } if (b.x > z.x1) { b.x = z.x1; b.vx = -Math.abs(b.vx) * 0.6; }
  if (b.y < z.y0) { b.y = z.y0; b.vy = Math.abs(b.vy) * 0.6; } if (b.y > z.y1) { b.y = z.y1; b.vy = -Math.abs(b.vy) * 0.6; }
  if (player.mode === 'foot' && Math.hypot(ped.x - b.x, ped.y - b.y) < 0.6) { const a = ped.h, v = 4 + Math.hypot(ped.vx, ped.vy) * 1.5; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; }
  for (const c of cars) if (Math.abs(c.x - b.x) < 3 && Math.abs(c.y - b.y) < 3) for (const [cx, cy] of carCircles(c)) { const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    if (d < 1.15 && d > 1e-6) { b.x = cx + dx / d * 1.15; b.y = cy + dy / d * 1.15; const v = Math.max(3, Math.hypot(c.vx, c.vy) * 1.4); b.vx = dx / d * v; b.vy = dy / d * v; } }
  const best = [[], []];                 // the closest outfield player of each team goes for the ball, the second one backs him up
  for (const n of locals) if (n.ball === b && n.idx && !(n.panic > 0) && !(n.down > 0)) best[n.team].push([Math.hypot(n.x - b.x, n.y - b.y), n]);
  b.ch = [null, null]; b.sup = [null, null];
  for (const t of [0, 1]) { best[t].sort((p, q) => p[0] - q[0]); b.ch[t] = best[t][0]?.[1] || null; if (best[t][1] && best[t][1][0] < 14) b.sup[t] = best[t][1][1]; }
}
function stepLocals(dt) {
  const a = actor();
  for (const b of balls) if (Math.hypot(b.x - a.x, b.y - a.y) < 350) stepBall(b, dt);
  for (const n of locals) { if (n.gone || Math.abs(n.x - a.x) > 350 || Math.abs(n.y - a.y) > 350) continue;
    stepLocal(n, dt); if (player.mode === 'foot') pedVsPed(ped, n); }
  for (let i = 0; i < locals.length; i++) { const p = locals[i]; if (p.gone || Math.abs(p.x - a.x) > 350) continue;
    for (let j = i + 1; j < locals.length; j++) { const q = locals[j]; if (!q.gone && Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) < 1) pedVsPed(p, q); } }
  if (zombie && Math.hypot(zombie.x - a.x, zombie.y - a.y) < 150) {         // the smell
    if (Math.random() < dt * 9) { const r = 0.8 + Math.random() * 1.4, an = Math.random() * 6.28;
      stink.push({x: zombie.x + Math.cos(an) * r, y: zombie.y + Math.sin(an) * r, vx: (Math.random() - .5) * 0.5 + zombie.vx * 0.3, vy: (Math.random() - .5) * 0.5 + zombie.vy * 0.3, t: 0, T: 2.5 + Math.random() * 1.5, r0: 0.3 + Math.random() * 0.4}); }
  }
  for (let i = stink.length - 1; i >= 0; i--) { const s = stink[i]; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.t > s.T) stink.splice(i, 1); }
}
function drawLocalsUnder(visP) {     // balls and the stench cloud under the people
  for (const b of balls) if (visP(b.x, b.y)) {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(b.x + 0.08, b.y + 0.1, 0.24, 0, 7); ctx.fill();
    ctx.fillStyle = '#fafafa'; ctx.strokeStyle = '#222'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.arc(b.x, b.y, 0.22, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(b.x + Math.cos(b.spin) * 0.09, b.y + Math.sin(b.spin) * 0.09, 0.07, 0, 7); ctx.fill(); }
  if (zombie && visP(zombie.x, zombie.y)) {
    const g = ctx.createRadialGradient(zombie.x, zombie.y, 0.5, zombie.x, zombie.y, 4.5);
    g.addColorStop(0, 'rgba(140,190,60,.32)'); g.addColorStop(1, 'rgba(140,190,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(zombie.x, zombie.y, 4.5, 0, 7); ctx.fill(); }
  for (const s of stink) { if (!visP(s.x, s.y)) continue; const f = s.t / s.T;
    ctx.fillStyle = `rgba(${150 - f * 40},${200 - f * 30},70,${0.13 * (1 - f) * Math.min(1, s.t * 3)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r0 + f * 1.6, 0, 7); ctx.fill(); }
}
function drawLocalsOver(visP) {      // smell puffs and flies on top
  if (zombie && visP(zombie.x, zombie.y)) { const t = performance.now() / 1000;
    ctx.fillStyle = '#111';
    for (let i = 0; i < 5; i++) { const a = t * (2.5 + i * 0.7) + i * 1.3, r = 0.7 + 0.35 * Math.sin(t * 3.1 + i);
      ctx.beginPath(); ctx.arc(zombie.x + Math.cos(a) * r, zombie.y + Math.sin(a * 1.3) * r, 0.05, 0, 7); ctx.fill(); }
    // wavy "smell lines"
    ctx.strokeStyle = 'rgba(110,160,40,.75)'; ctx.lineWidth = 0.07;
    for (let i = 0; i < 3; i++) { const ph = ((t * 0.6 + i / 3) % 1), x = zombie.x - 0.5 + i * 0.5, y = zombie.y - 0.6 - ph * 1.6;
      ctx.globalAlpha = 1 - ph; ctx.beginPath();
      for (let k = 0; k <= 6; k++) { const yy = y - k * 0.12, xx = x + Math.sin(k * 1.4 + t * 4 + i) * 0.1; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
      ctx.stroke(); }
    ctx.globalAlpha = 1; }
}

// ---------------------------------------------------------------- props: trees and street lamps
function placeProps() {
  seed = 777;
  const ok = (x, y, r) => !(yard && inPoly(yard.p, x, y)) && x > P.minX + 3 && x < P.maxX - 3 && y > P.minY + 3 && y < P.maxY - 3 && !collideCircle(x, y, r) && postFree(x, y, r);
  const clearOfRoads = (x, y, r) => { for (let a = 0; a < 6.28; a += 1.05) { const s = surfaceAt(x + Math.cos(a) * r, y + Math.sin(a) * r); if (s === 'paved' || s === 'track' || s === 'water') return false; } return surfaceAt(x, y) !== 'paved' && surfaceAt(x, y) !== 'track'; };
  for (const l of M.landmarks || []) if (l.k === 'statue') addPost({x: l.x, y: l.y, r: 0.95, statue: true});
  // street lamps along village roads
  for (const r of roads) { if (!['residential', 'tertiary', 'living_street', 'unclassified'].includes(r.c)) continue;
    let acc = 10, side = 1;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x1 = r.p[i], y1 = r.p[i + 1], x2 = r.p[i + 2], y2 = r.p[i + 3], l = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / l, uy = (y2 - y1) / l;
      for (let t = acc; t < l; t += 38) {
        const o = (r.w / 2 + 0.8) * side, x = x1 + ux * t - uy * o, y = y1 + uy * t + ux * o;
        side = -side;
        if (!builtUp(x, y) || !ok(x, y, 1.2)) continue;
        if ((sGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || []).some(s => s.r !== r && s.r.d &&
          Math.hypot(...((q) => [q[0] - x, q[1] - y])(closestOnSeg(x, y, s.x1, s.y1, s.x2, s.y2))) < s.r.w / 2 + 0.6)) continue;
        addPost({x, y, r: 0.18, lamp: true, ang: Math.atan2(y1 + uy * t - y, x1 + ux * t - x), broken: false});
      }
      acc = (acc - l) % 38; if (acc < 0) acc += 38;
    } }
  // avenue trees along the main road outside the village
  for (const r of roads) { if (r.c !== 'tertiary') continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x1 = r.p[i], y1 = r.p[i + 1], x2 = r.p[i + 2], y2 = r.p[i + 3], l = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / l, uy = (y2 - y1) / l;
      for (let t = 4; t < l; t += 13) for (const side of [-1, 1]) {
        const o = (r.w / 2 + 2.6) * side, x = x1 + ux * t - uy * o, y = y1 + uy * t + ux * o;
        if (builtUp(x, y) || !ok(x, y, 2) || !clearOfRoads(x, y, 1.2)) continue;
        addPost({x, y, r: 0.45, tree: true, R: 2.6 + rnd() * 0.9, tone: rnd()});
      } } }
  // garden and roadside trees in the village, a few in meadows
  for (let k = 0; k < 14000; k++) {
    const x = P.minX + rnd() * (P.maxX - P.minX), y = P.minY + rnd() * (P.maxY - P.minY);
    const s = surfaceAt(x, y); if (s !== 'grass') continue;
    const village = builtUp(x, y); if (rnd() > (village ? 0.55 : 0.035)) continue;
    if (!ok(x, y, 2.2) || !clearOfRoads(x, y, 2.4)) continue;
    addPost({x, y, r: 0.4, tree: true, R: 1.8 + rnd() * 1.8, tone: rnd()});
  }
}

// ---------------------------------------------------------------- enter / exit
function nearestEnterable() {
  let best = null, bd = ENTER_DIST;
  for (const c of cars) { if (c.dead || c.forSale || c.kartNpc || c.army) continue; const d = Math.hypot(c.x - ped.x, c.y - ped.y) - Math.max(0, K(c).L / 2 - 2.2); if (d < bd) { bd = d; best = c; } }
  return best;
}
function hint(msg, t = 2.2) { hintMsg = msg; hintTimer = t; }
function doorSpot(c) {
  const fx = Math.cos(c.h), fy = Math.sin(c.h), k = K(c), ex = k.W / 2 + 0.6, el = k.L / 2 + 0.8;
  for (const [o, s] of [[-0.3, -ex], [-0.3, ex], [el, 0], [-el, 0], [0.8, -ex - 0.15], [0.8, ex + 0.15], [0, -ex - 1.5], [0, ex + 1.5]]) {   // [forward, right]; driver door = left
    const x = c.x + fx * o - fy * s, y = c.y + fy * o + fx * s;
    if (freeSpot(x, y)) return [x, y];
  }
  return null;
}
function toggleVehicle() {
  if (!running) return;
  // with the bigger shop range a car right next to you still wins: E gets in instead of opening the shop
  const anyOpen = airShop.open || MFC.open || BUNK.open || SKI.open || SLED.open || wear.open || BM.open || gunShop.open || dealer.open;
  const cc = player.mode === 'foot' && !anyOpen ? nearestEnterable() : null;
  if (!(cc && Math.hypot(cc.x - ped.x, cc.y - ped.y) - Math.max(0, K(cc).L / 2 - 2.2) < 1.8)) {
  if (player.mode === 'foot' && nearAirShop()) { airShop.open ? closeAirShop() : openAirShop(); return; }
  if (nearMFC()) { MFC.open ? closeMFC() : openMFC(); return; }
  if (BUNK.near === 'vault') { BUNK.open ? closeVault() : openVault(); return; }
  if (BUNK.near === 'plane') { takeSR70(); return; }
  if (player.mode === 'foot' && nearSki()) { SKI.open ? closeSki() : openSki(); return; }
  if (player.mode === 'foot' && nearJump()) { openJump(); return; }
  if (player.mode === 'foot' && nearSled()) { SLED.open ? closeSled() : openSled(); return; }
  if (player.mode === 'foot' && nearWear()) { wear.open ? closeWear() : openWear(); return; }
  if (player.mode === 'foot' && nearBM()) { BM.open ? closeBM() : openBM(); return; }
  if (fishAction()) return;
  if (player.mode === 'foot' && nearGunShop()) { gunShop.open ? closeGunShop() : openGunShop(); return; }
  if (player.mode === 'foot' && nearMG()) { openMG(nearMG().k); return; }
  if (player.mode === 'foot' && nearDealer()) { dealer.open ? closeDealer() : openDealer(); return; }
  }
  if (player.mode === 'car') {
    const c = player.car;
    if (Math.hypot(c.vx, c.vy) > EXIT_MAX_SPEED) { hint('Zwolnij, żeby wysiąść'); return; }
    const spot = doorSpot(c); if (!spot) { hint('Nie ma miejsca, żeby wysiąść'); return; }
    Object.assign(ped, {x: spot[0], y: spot[1], vx: 0, vy: 0, down: 0, h: Math.atan2(spot[1] - c.y, spot[0] - c.x)});
    player.mode = 'foot'; player.last = c; c.braking = c.reverse = false; c.steer = 0; setMode();
  } else {
    if (ped.down > 0) return;
    const rd = riders.find(r => !r.gone && !r.flee && Math.hypot(r.x - ped.x, r.y - ped.y) < 2.6);
    const c0 = nearestEnterable();
    if (rd && (!c0 || Math.hypot(rd.x - ped.x, rd.y - ped.y) < Math.hypot(c0.x - ped.x, c0.y - ped.y))) { takeRide(rd); return; }
    const c = c0;
    if (!c) { const ap = cars.find(q => q.forSale && K(q).plane && Math.hypot(q.x - ped.x, q.y - ped.y) < K(q).L / 2 + 5); if (ap) { openAirShop(); hint(ap.offer?.name + ' – kup go w sklepie lotniska', 3); return; }
      hint(cars.some(q => q.forSale && Math.hypot(q.x - ped.x, q.y - ped.y) < 4) ? 'To auto jest na sprzedaż – kup je w budce komisu (E)' : 'Podejdź bliżej do auta'); return; }
    if (c.ai) {                                   // the driver jumps out and runs away
      const spot = doorSpot(c), n = npcs.find(q => !q.inside && !inView(q.x, q.y, 0)) || null;
      if (spot && n) { Object.assign(n, {x: spot[0], y: spot[1], vx: 0, vy: 0, down: 0, panic: 4, fleeH: Math.atan2(spot[1] - c.y, spot[0] - c.x)}); }
      c.ai = null; c.inp = {up: 0, down: 0, left: 0, right: 0, hand: 0}; addWanted(1);
      player.mode = 'car'; player.car = c; player.last = c; c.lw = null; setMode(); hint('Kierowca uciekł!', 1.8); return;
    }
    if (c.police) { dropPolice(c); addWanted(2); hint('Ukradłeś radiowóz!', 1.8); }
    player.mode = 'car'; player.car = c; player.last = c; c.lw = null; setMode();
    if (K(c).desc && !K(c).bonus) hint(K(c).name + ' – ' + K(c).desc, 2.5);
  }
}

// take a bicycle or an e-scooter from its rider (E on foot): the rider runs off on foot
function takeRide(r) {
  const kind = r.kind === 'scooter' ? 'escoot' : 'bike', ci = Math.max(0, ['#e0322a', '#2f6fd6', '#eeeeea', '#f2c230', '#2f8f4e', '#2a2b2e', '#c0c0c0'].indexOf(r.frame));
  const c = makeCar(r.x, r.y, r.h, ci, kind); cars.push(c); r.gone = true;
  const n = npcs.find(q => !q.inside && !inView(q.x, q.y, 0));
  if (n) Object.assign(n, {x: r.x + Math.cos(r.h + 1.6) * 1.2, y: r.y + Math.sin(r.h + 1.6) * 1.2, vx: 0, vy: 0, down: 0, panic: 4, fleeH: r.h + 1.6, shirt: r.shirt, pants: r.pants, hair: r.hair});
  if (!playSfx(kind === 'bike' ? 'rower' : 'kukirin', r.x, r.y)) scream(n || r); addWanted(0.3); stat('rides');
  player.mode = 'car'; player.car = c; player.last = c; c.lw = null; setMode();
  hint(kind === 'bike' ? 'Zabrałeś rower!' : 'Zabrałeś hulajnogę!', 1.8);
}

// ---------------------------------------------------------------- parked cars
function placeParkedCars(n, avoidX, avoidY) {
  seed = 12345;
  const pool = segs.filter(s => ['residential', 'living_street', 'tertiary', 'service'].includes(s.r.c) &&
    Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 14);
  let color = 1; const first = cars.length;
  for (let tries = 0; tries < 4000 && cars.length < first + n; tries++) {
    const s = pool[Math.floor(rnd() * pool.length)], t = 0.2 + rnd() * 0.6;
    const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1), dx = (s.x2 - s.x1) / len, dy = (s.y2 - s.y1) / len;
    const side = rnd() < 0.5 ? 1 : -1, off = s.r.w / 2 + 1.15;
    const x = s.x1 + (s.x2 - s.x1) * t - dy * off * side, y = s.y1 + (s.y2 - s.y1) * t + dx * off * side;
    const h = Math.atan2(dy, dx) + (side < 0 ? Math.PI : 0);
    if (x < P.minX + 20 || x > P.maxX - 20 || y < P.minY + 20 || y > P.maxY - 20) continue;
    if (Math.hypot(x - avoidX, y - avoidY) < 12) continue;
    if (booths.some(b => Math.hypot(b.x - x, b.y - y) < 6)) continue;
    if (cars.some(c => Math.hypot(c.x - x, c.y - y) < 40)) continue;
    const cand = makeCar(x, y, h, color, ['car', 'sport', 'suv'][color % 3]);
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
function clearPostsUnderCars() {          // never start with a lamp or tree inside a parked car
  for (const c of cars) for (const [cx, cy] of carCircles(c)) for (const p of postsNear(cx, cy))
    if (!p.booth && !p.junk && Math.hypot(p.x - cx, p.y - cy) < 1.2 + p.r) p.broken = p.tree ? (p.gone = true) : true;
}

// ---------------------------------------------------------------- Grzechu Serwis: the workshop yard, wrecks and junk
let yard = null;                                  // {p, bb, img, m, sign, sx, sy, sa}
const wrecks = [];
const mixHex = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  return '#' + [16, 8, 0].map(s => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, '0')).join(''); };
const RUST = ['#7a4a22', '#8e5427', '#6b3d1c', '#a0612e'];
function makeWreckSprite(r) {
  const Mg = 0.6, c = document.createElement('canvas'); c.width = Math.ceil((CAR_L + 2 * Mg) * SPR); c.height = Math.ceil((CAR_W + 2 * Mg) * SPR);
  const g = c.getContext('2d'); g.scale(SPR, SPR); g.translate(Mg, Mg);
  const rr = (x, y, w, h, rad) => { g.beginPath(); g.roundRect(x, y, w, h, rad); };
  const base = CAR_COLORS[Math.floor(r() * CAR_COLORS.length)], dull = 0.25 + r() * 0.35;
  const [mid, edge, roof] = base.map(h => mixHex(h, '#857b68', dull));
  const noFront = r() < 0.14, bodyL = noFront ? 3.3 : 4.3;
  // wheels: some gone (car sits on concrete blocks, drawn later on top), some flat
  const gone = [];
  for (const [x, y] of [[0.55, 0.02], [0.55, 1.6], [3.15, 0.02], [3.15, 1.6]]) {
    if (noFront && x > 3) continue;
    const q = r();
    if (q < 0.55) gone.push([x, y]);
    else { const flat = q < 0.72; g.fillStyle = flat ? '#2a2a2a' : '#111'; rr(x - (flat ? 0.04 : 0), y - (flat ? 0.05 : 0), flat ? 0.8 : 0.7, flat ? 0.36 : 0.28, 0.08); g.fill(); }
  }
  const body = new Path2D(); body.roundRect(0.05, 0.1, bodyL, 1.7, noFront ? [0.45, 0.05, 0.05, 0.45] : 0.45);
  const grd = g.createLinearGradient(0, 0, 0, CAR_W); grd.addColorStop(0, edge); grd.addColorStop(.5, mid); grd.addColorStop(1, edge);
  g.fillStyle = grd; g.fill(body);
  g.save(); g.clip(body);
  // primer-grey replacement panels and missing doors
  for (const side of [0, 1]) {
    const y0 = side ? 1.42 : 0.1, q = r();
    if (q < 0.4) { g.fillStyle = '#0e0e0e'; g.fillRect(1.45, y0, 1.15, 0.38); g.fillStyle = '#6b5a45'; g.fillRect(1.6, side ? y0 : y0 + 0.12, 0.8, 0.26); }
    else if (q < 0.62) { g.fillStyle = r() < .5 ? '#9b9b95' : '#b3aea2'; g.fillRect(r() < .5 ? 1.45 : 2.05, y0, 0.6 + r() * 0.5, 0.38); }
  }
  // rust and dirt
  for (let i = 0, n = 4 + Math.floor(r() * 9); i < n; i++) { g.fillStyle = RUST[Math.floor(r() * 4)]; g.globalAlpha = 0.35 + r() * 0.45;
    g.beginPath(); g.ellipse(0.1 + r() * bodyL, 0.1 + (r() < .6 ? (r() < .5 ? r() * 0.35 : 1.45 + r() * 0.35) : r() * 1.7), 0.08 + r() * 0.25, 0.05 + r() * 0.15, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = 'rgba(120,108,85,.22)'; g.fill(body);
  g.restore();
  g.lineWidth = 0.06; g.strokeStyle = 'rgba(0,0,0,.7)'; g.stroke(body);
  for (const [x, y] of gone) { const top = y < 1, yb = top ? -0.3 : 1.62;
    g.fillStyle = '#101010'; g.fillRect(x - 0.02, top ? 0.1 : 1.52, 0.74, 0.28);                         // empty wheel arch
    g.fillStyle = '#b4afa3'; g.strokeStyle = '#4f4b44'; g.lineWidth = 0.04; rr(x + 0.12, yb, 0.46, 0.38, 0.03); g.fill(); g.stroke();
    g.fillStyle = '#6a665e'; g.fillRect(x + 0.2, yb + 0.1, 0.12, 0.18); g.fillRect(x + 0.38, yb + 0.1, 0.12, 0.18); }
  // glass: whole, cracked or gone
  const glass = (x, y, w, h, rad) => { const q = r(); rr(x, y, w, h, rad);
    if (q < 0.25) { g.fillStyle = '#151515'; g.fill(); g.fillStyle = '#5b4a3a'; g.fillRect(x + 0.1, y + 0.15, w - 0.2, 0.35); g.fillRect(x + 0.1, y + h - 0.5, w - 0.2, 0.35); }
    else if (q < 0.6) { g.fillStyle = '#7d93a1'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 0.025;
      const cx = x + w * (0.3 + r() * 0.4), cy = y + h * (0.3 + r() * 0.4); g.beginPath();
      for (let k = 0; k < 7; k++) { const a = r() * 6.3, l = 0.2 + r() * 0.6; g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l * w, cy + Math.sin(a) * l * h); } g.stroke(); }
    else { g.fillStyle = '#26333d'; g.fill(); } };
  glass(2.55, 0.28, 0.75, 1.34, 0.22); glass(0.75, 0.33, 0.5, 1.24, 0.18);
  g.fillStyle = roof; rr(1.2, 0.3, 1.4, 1.3, 0.2); g.fill();
  if (r() < 0.4) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(1.6 + r() * 0.6, 0.95, 0.35, 0.28, 0, 0, 7); g.fill(); }   // dented roof
  if (r() < 0.35) { g.fillStyle = 'rgba(110,140,70,.45)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(1.25 + r() * 1.3, 0.35 + r() * 1.2, 0.04 + r() * 0.07, 0, 7); g.fill(); } }  // moss
  // bonnet: shut, propped open over the windscreen, or gone – engine bay on show
  const hood = noFront ? 'none' : r() < 0.55 ? 'open' : r() < 0.6 ? 'gone' : 'shut';
  const bay = () => { g.fillStyle = '#141414'; rr(3.32, 0.18, 1.0, 1.54, 0.12); g.fill();
    if (r() < 0.75) { g.fillStyle = '#8a8d91'; rr(3.45, 0.48, 0.55, 0.9, 0.06); g.fill(); g.fillStyle = r() < .5 ? '#8e2f22' : '#3d3f42'; rr(3.52, 0.6, 0.4, 0.66, 0.05); g.fill();
      g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(4.12, 0.62, 0.1, 0, 7); g.arc(4.1, 1.24, 0.08, 0, 7); g.fill(); g.fillStyle = '#2b2b2b'; g.fillRect(3.6, 1.42, 0.3, 0.2); }
    else { g.strokeStyle = '#4a4a4a'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(3.4, 0.5); g.bezierCurveTo(3.9, 0.3, 3.8, 1.2, 4.2, 1.1); g.moveTo(3.5, 1.4); g.lineTo(4.1, 0.9); g.stroke(); } };
  if (hood === 'open' || hood === 'gone') bay();
  if (hood === 'open') { g.fillStyle = 'rgba(0,0,0,.45)'; rr(2.5, 0.2, 0.95, 1.58, 0.14); g.fill();
    g.fillStyle = shadeHex(mid, 1.25); rr(2.35, 0.14, 0.92, 1.62, 0.14); g.fill(); g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 0.06; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(2.45, 0.3); g.lineTo(2.45, 1.6); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(3.28, 0.2, 0.06, 1.5); }
  if (hood === 'shut') { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(3.4, 0.2, 0.05, 1.5); }
  if (noFront) { g.fillStyle = '#2a2a2a'; g.fillRect(3.3, 0.35, 0.7, 0.12); g.fillRect(3.3, 1.43, 0.7, 0.12); g.fillStyle = '#3a3a3a'; g.fillRect(3.25, 0.3, 0.12, 1.3); }
  else if (hood !== 'open' || r() < .5) { g.fillStyle = r() < .3 ? '#2b2b2b' : '#fff6c8'; rr(4.1, 0.2, 0.22, 0.38, 0.08); g.fill(); g.fillStyle = r() < .4 ? '#2b2b2b' : '#fff6c8'; rr(4.1, 1.32, 0.22, 0.38, 0.08); g.fill(); }
  // boot lid up, spare wheel inside
  if (r() < 0.3) { g.fillStyle = '#242424'; rr(0.12, 0.25, 0.58, 1.4, 0.1); g.fill(); g.fillStyle = '#151515'; g.beginPath(); g.arc(0.42, 0.95, 0.27, 0, 7); g.fill();
    g.fillStyle = '#777'; g.beginPath(); g.arc(0.42, 0.95, 0.12, 0, 7); g.fill(); g.fillStyle = shadeHex(mid, 1.1); rr(0.72, 0.2, 0.4, 1.5, 0.1); g.fill(); }
  else { g.fillStyle = '#6d0d0a'; rr(0.06, 0.22, 0.16, 0.36, 0.06); g.fill(); if (r() < .6) { rr(0.06, 1.32, 0.16, 0.36, 0.06); g.fill(); } }
  return {img: c, m: Mg, hood, noFront};
}
// loose parts lying on the gravel, drawn once into the yard picture (metres, around 0,0)
function drawPart(g, t, r, col) {
  const rr = (x, y, w, h, rad) => { g.beginPath(); g.roundRect(x, y, w, h, rad); };
  if (t === 'tyre') { g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(0, 0, 0.33, 0, 7); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 0.05; g.beginPath(); g.arc(0, 0, 0.28, 0, 7); g.stroke();
    if (r() < .5) { g.fillStyle = '#b9bcc0'; g.beginPath(); g.arc(0, 0, 0.19, 0, 7); g.fill(); g.fillStyle = '#6d7075'; g.beginPath(); g.arc(0, 0, 0.07, 0, 7); g.fill(); }
    else { g.fillStyle = '#5c584f'; g.beginPath(); g.arc(0, 0, 0.17, 0, 7); g.fill(); } }
  else if (t === 'rim') { g.fillStyle = '#b9bcc0'; g.beginPath(); g.arc(0, 0, 0.24, 0, 7); g.fill(); g.strokeStyle = '#6d7075'; g.lineWidth = 0.03; g.stroke();
    g.strokeStyle = '#7d8085'; g.lineWidth = 0.05; g.beginPath(); for (let k = 0; k < 5; k++) { g.moveTo(0, 0); g.lineTo(Math.cos(k * 1.257) * 0.2, Math.sin(k * 1.257) * 0.2); } g.stroke(); }
  else if (t === 'door') { g.fillStyle = col; rr(-0.55, -0.45, 1.1, 0.9, 0.1); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 0.04; g.stroke();
    g.fillStyle = r() < .5 ? '#2f3d46' : '#5c584f'; rr(-0.45, -0.4, 0.62, 0.36, 0.05); g.fill(); g.fillStyle = RUST[0]; g.globalAlpha = .5; g.beginPath(); g.arc(0.2, 0.25, 0.12, 0, 7); g.fill(); g.globalAlpha = 1; }
  else if (t === 'hood') { g.fillStyle = col; rr(-0.7, -0.72, 1.4, 1.44, 0.22); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 0.04; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.moveTo(-0.6, -0.3); g.lineTo(0.6, -0.3); g.moveTo(-0.6, 0.3); g.lineTo(0.6, 0.3); g.stroke();
    g.fillStyle = RUST[1]; g.globalAlpha = .45; g.beginPath(); g.ellipse(-0.2, 0.4, 0.3, 0.15, 0.4, 0, 7); g.fill(); g.globalAlpha = 1; }
  else if (t === 'bumper') { g.fillStyle = r() < .5 ? '#2a2a2a' : col; rr(-0.9, -0.13, 1.8, 0.26, 0.12); g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 0.03; g.stroke(); }
  else if (t === 'exhaust') { g.strokeStyle = '#77736b'; g.lineWidth = 0.09; g.beginPath(); g.moveTo(-1.1, 0.1); g.lineTo(-0.3, 0); g.lineTo(0.5, 0.05); g.lineTo(1.0, -0.15); g.stroke();
    g.fillStyle = '#6c665c'; g.beginPath(); g.ellipse(0.1, 0.02, 0.3, 0.13, 0, 0, 7); g.fill(); g.fillStyle = RUST[2]; g.globalAlpha = .6; g.beginPath(); g.arc(0.2, 0.03, 0.08, 0, 7); g.fill(); g.globalAlpha = 1; }
  else if (t === 'can') { g.fillStyle = r() < .7 ? '#c8281e' : '#2f7d3a'; rr(-0.18, -0.13, 0.36, 0.26, 0.04); g.fill(); g.fillStyle = '#222'; g.fillRect(0.1, -0.1, 0.07, 0.06); g.fillRect(-0.12, -0.03, 0.18, 0.05); }
  else if (t === 'battery') { g.fillStyle = '#202020'; rr(-0.16, -0.1, 0.32, 0.2, 0.02); g.fill(); g.fillStyle = '#d33'; g.beginPath(); g.arc(-0.1, -0.05, 0.03, 0, 7); g.fill(); g.fillStyle = '#888'; g.beginPath(); g.arc(0.1, -0.05, 0.03, 0, 7); g.fill(); }
  else if (t === 'toolbox') { g.fillStyle = '#c42a22'; rr(-0.3, -0.13, 0.6, 0.26, 0.03); g.fill(); g.fillStyle = '#8a1a14'; g.fillRect(-0.3, -0.02, 0.6, 0.04); g.fillStyle = '#aaa'; g.fillRect(-0.08, -0.16, 0.16, 0.05); }
  else if (t === 'pallet') { g.fillStyle = '#6e5a3c'; g.fillRect(-0.6, -0.4, 1.2, 0.8); g.fillStyle = '#b09060'; for (let k = 0; k < 5; k++) g.fillRect(-0.6, -0.4 + k * 0.18, 1.2, 0.11); }
  else if (t === 'seat') { g.fillStyle = '#3a3a3a'; rr(-0.28, -0.25, 0.56, 0.55, 0.12); g.fill(); g.fillStyle = '#2a2a2a'; rr(-0.3, -0.45, 0.6, 0.22, 0.08); g.fill(); g.fillStyle = '#c8b48a'; g.globalAlpha = .5; g.fillRect(-0.05, -0.1, 0.18, 0.2); g.globalAlpha = 1; }
  else if (t === 'disc') { g.fillStyle = '#8c8e90'; g.beginPath(); g.arc(0, 0, 0.15, 0, 7); g.fill(); g.fillStyle = RUST[3]; g.globalAlpha = .5; g.fill(); g.globalAlpha = 1; g.fillStyle = '#4a4a4a'; g.beginPath(); g.arc(0, 0, 0.06, 0, 7); g.fill(); }
  else if (t === 'spring') { g.strokeStyle = '#9a3f2a'; g.lineWidth = 0.035; g.beginPath(); for (let k = 0; k < 6; k++) { g.moveTo(-0.25 + k * 0.09, -0.1); g.lineTo(-0.2 + k * 0.09, 0.1); } g.stroke(); }
  else if (t === 'bits') { for (let k = 0; k < 14; k++) { g.fillStyle = ['#777', '#555', '#999', '#7a4a22'][k % 4]; g.fillRect((r() - .5) * 1.4, (r() - .5) * 1.4, 0.05 + r() * 0.06, 0.04); } }
  else if (t === 'glass') { g.fillStyle = 'rgba(200,225,235,.75)'; for (let k = 0; k < 24; k++) g.fillRect((r() - .5) * 1.2, (r() - .5) * 1.0, 0.03 + r() * 0.05, 0.03 + r() * 0.04); }
}
function buildWorkshop() {
  const ws = buildings.filter(b => b.k === 'workshop'); if (!ws.length) return;
  let sd = 2024; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const o = obbOf(ws.flatMap(b => b.p)), ca = Math.cos(o.a), sa = Math.sin(o.a);
  const W = (u, v) => [u * ca - v * sa, u * sa + v * ca];
  const uc = (o.u0 + o.u1) / 2, vc = (o.v0 + o.v1) / 2, depth = o.v1 - o.v0;
  const pavedNear = side => { let n = 0; for (let k = -2; k <= 2; k++) for (let d = 1; d < 9; d += 1.5) { const [x, y] = W(uc + k * 3, side < 0 ? o.v0 - d : o.v1 + d); if (surfaceAt(x, y) === 'paved') n++; } return n; };
  const front = pavedNear(-1) >= pavedNear(1) ? -1 : 1, fv = front < 0 ? o.v0 : o.v1, back = -front;
  const Y = (u, f) => W(u, fv + back * f);                       // f: metres from the front wall towards the back
  const U0 = o.u0 - 7, U1 = o.u1 + 7, F0 = -2.6, F1 = depth + 11;
  // ragged outline of the gravel yard
  const ring = [];
  const edge = (ua, fa, ub, fb, jit) => { const n = Math.max(1, Math.round(Math.hypot(ub - ua, fb - fa) / 4));
    for (let i = 0; i < n; i++) { const t = i / n; ring.push([ua + (ub - ua) * t + (r() - .5) * jit, fa + (fb - fa) * t + (r() - .5) * jit]); } };
  edge(U0, F0, U1, F0, 0.3); edge(U1, F0, U1, F1, 2.2); edge(U1, F1, U0, F1, 2.2); edge(U0, F1, U0, F0, 2.2);
  const p = ring.flatMap(([u, f]) => Y(u, f));
  const inYardUF = (u, f) => inPoly(p, ...Y(u, f));
  // picture of the yard, in (u, f) metres
  const PX = 24, iw = Math.ceil((U1 - U0 + 3) * PX), ih = Math.ceil((F1 - F0 + 3) * PX);
  const c = document.createElement('canvas'); c.width = iw; c.height = ih;
  const g = c.getContext('2d'); g.setTransform(PX, 0, 0, PX, (1.5 - U0) * PX, (1.5 - F0) * PX);
  g.beginPath(); ring.forEach(([u, f], i) => i ? g.lineTo(u, f) : g.moveTo(u, f)); g.closePath();
  g.fillStyle = '#8f8a7d'; g.fill(); g.save(); g.clip();
  for (let i = 0; i < 2600; i++) { g.fillStyle = ['#7d786b', '#a29d90', '#6f6a5e', '#b3ad9f'][i % 4]; g.globalAlpha = 0.5; g.fillRect(U0 + r() * (U1 - U0), F0 + r() * (F1 - F0), 0.08 + r() * 0.1, 0.08 + r() * 0.1); }
  g.globalAlpha = 1;
  for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(95,140,60,.5)'; g.beginPath(); g.ellipse(U0 + r() * (U1 - U0), F0 + 3 + r() * (F1 - F0), 0.3 + r() * 0.9, 0.2 + r() * 0.5, r() * 3, 0, 7); g.fill(); }   // weeds
  // concrete apron and roller doors in front, oil everywhere
  g.fillStyle = '#aaa69b'; g.fillRect(o.u0 + 0.5, F0 + 0.2, o.u1 - o.u0 - 1, -F0 - 0.2);
  g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 0.05; for (let u = o.u0 + 3; u < o.u1 - 1; u += 3) { g.beginPath(); g.moveTo(u, F0 + 0.2); g.lineTo(u, 0); g.stroke(); }
  for (const b of ws) { const [bx, by] = b.roof.cx, ub = bx * ca + by * sa;
    g.fillStyle = '#3a3d41'; g.fillRect(ub - 1.7, -0.45, 3.4, 0.45); g.strokeStyle = '#555a60'; g.lineWidth = 0.04;
    for (let k = 1; k < 9; k++) { g.beginPath(); g.moveTo(ub - 1.7 + k * 0.38, -0.45); g.lineTo(ub - 1.7 + k * 0.38, 0); g.stroke(); } }
  const stain = (u, f, s) => { for (let k = 0; k < 3; k++) { const x = u + (r() - .5) * s, y = f + (r() - .5) * s * 0.6, rad = s * (0.35 + r() * 0.4);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(18,16,14,.55)'); gr.addColorStop(1, 'rgba(18,16,14,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); } };
  for (const b of ws) { const [bx, by] = b.roof.cx, ub = bx * ca + by * sa; stain(ub, -1.2, 2.2); stain(ub + 0.8, -2, 1.4); }
  for (let i = 0; i < 26; i++) stain(U0 + 2 + r() * (U1 - U0 - 4), F0 + 1 + r() * (F1 - F0 - 3), 0.8 + r() * 1.8);
  g.strokeStyle = 'rgba(60,55,45,.22)'; g.lineWidth = 0.35;                                          // wheel ruts
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(U0 + 1, F0 + 1.2 + s * 0.8); g.bezierCurveTo(uc, F0 + 1.5 + s * 0.8, o.u1 + 3, 0, o.u1 + 4, depth * 0.6 + s * 0.8); g.lineTo(o.u1 + 4.5, F1 - 2); g.stroke(); }
  g.restore();
  const freeUF = (u, f, m) => !(u > o.u0 - m && u < o.u1 + m && f > -0.3 - m && f < depth + m);
  // wrecks
  for (let tries = 0; tries < 900 && wrecks.length < 9; tries++) {
    const u = U0 + 2.5 + r() * (U1 - U0 - 5), f = -0.5 + r() * (F1 - 1.5);
    if (!freeUF(u, f, 2.4)) continue;
    const ang = (r() < 0.55 ? 0 : Math.PI / 2) + (r() - .5) * 0.5 + (r() < .5 ? Math.PI : 0);
    const du = Math.cos(ang), df = Math.sin(ang), [x, y] = Y(u, f), [x2, y2] = Y(u + du, f + df), h = Math.atan2(y2 - y, x2 - x);
    const fx = Math.cos(h), fy = Math.sin(h), cs = [];
    let ok = true;
    for (const a of [-2.1, -1, 0, 1, 2.1]) for (const s of [-0.85, 0.85]) {
      const px = x + fx * a - fy * s, py = y + fy * a + fx * s;
      if (!inPoly(p, px, py) || collideCircle(px, py, 0.45) || ['paved', 'track', 'water'].includes(surfaceAt(px, py)) || !postFree(px, py, 0.6)) { ok = false; break; } }
    if (!ok) continue;
    const L2 = CAR_L / 2 - 0.05, W2 = CAR_W / 2 - 0.05;
    for (const [a, s] of [[-L2, -W2], [L2, -W2], [L2, W2], [-L2, W2]]) cs.push(x + fx * a - fy * s, y + fy * a + fx * s);
    const box = {p: cs, bb: bboxOf(cs), wreck: true};
    addGrid(bGrid, [box.bb[0] - 2, box.bb[1] - 2, box.bb[2] + 2, box.bb[3] + 2], box);
    wrecks.push({x, y, h, ...makeWreckSprite(r)});
    if (wrecks[wrecks.length - 1].noFront) { const [ex, ey] = [x + fx * 3.3 + fy * 1.6, y + fy * 3.3 - fx * 1.6];      // its engine lies next to it
      if (!collideCircle(ex, ey, 0.6) && postFree(ex, ey, 0.6)) addPost({x: ex, y: ey, r: 0.5, junk: 'engine', a: h + 0.4}); }
  }
  // solid junk: stacks of tyres, engine blocks, oil drums
  const solid = [['tires', 0.42, 9], ['engine', 0.5, 3], ['drum', 0.33, 5]];
  for (const [t, rad, n] of solid) for (let k = 0, tries = 0; k < n && tries < 400; tries++) {
    const u = U0 + 1.5 + r() * (U1 - U0 - 3), f = F0 + 0.8 + r() * (F1 - F0 - 2);
    if (!freeUF(u, f, 0.3 + rad) || !inYardUF(u, f)) continue;
    const [x, y] = Y(u, f);
    if (collideCircle(x, y, rad + 0.25) || !postFree(x, y, rad + 0.25) || ['paved', 'water'].includes(surfaceAt(x, y))) continue;
    addPost({x, y, r: rad, junk: t, a: r() * 6.3, n: 2 + Math.floor(r() * 4), col: ['#2f5f9e', '#7a4a2a', '#b8382a', '#3d6b3a'][Math.floor(r() * 4)]}); k++;
  }
  // loose parts all over the place (no collision)
  const PARTS = ['tyre', 'tyre', 'tyre', 'rim', 'rim', 'door', 'door', 'hood', 'bumper', 'bumper', 'exhaust', 'can', 'can', 'battery', 'toolbox', 'pallet', 'seat', 'disc', 'disc', 'spring', 'bits', 'bits', 'glass'];
  g.setTransform(PX, 0, 0, PX, (1.5 - U0) * PX, (1.5 - F0) * PX);
  for (let k = 0; k < 95; k++) {
    const u = U0 + 1 + r() * (U1 - U0 - 2), f = F0 + 0.4 + r() * (F1 - F0 - 1);
    if (!freeUF(u, f, 0.2) || !inYardUF(u, f)) continue;
    const t = PARTS[Math.floor(r() * PARTS.length)], col = mixHex(CAR_COLORS[Math.floor(r() * CAR_COLORS.length)][0], '#857b68', 0.3 + r() * 0.3);
    g.save(); g.translate(u, f); g.rotate(r() * 6.3);
    drawPart(g, t, r, col); g.restore();
  }
  // world transform of the picture
  const m = new DOMMatrix([ca / PX, sa / PX, -back * sa / PX, back * ca / PX, 0, 0]);
  const [ox, oy] = Y(U0 - 1.5, F0 - 1.5); m.e = ox; m.f = oy;
  // the wrecks and heavy junk never move: bake them into the picture too (shadows first)
  g.setTransform(m.inverse());
  g.fillStyle = 'rgba(0,0,0,.32)';
  for (const w of wrecks) { g.save(); g.translate(w.x + 0.35, w.y + 0.45); g.rotate(w.h); g.beginPath(); g.roundRect(-CAR_L / 2, -CAR_W / 2, w.noFront ? 3.4 : CAR_L, CAR_W, 0.5); g.fill(); g.restore(); }
  for (const w of wrecks) drawWreck(w, g);
  for (const q of posts) if (q.junk && inPoly(p, q.x, q.y)) { drawJunk(q, g); q.baked = true; }
  // the board over the door
  let sa2 = o.a; while (sa2 > Math.PI / 2) sa2 -= Math.PI; while (sa2 <= -Math.PI / 2) sa2 += Math.PI;
  const [sx, sy] = Y(uc, 0.1);
  const doors = ws.map(b => { const [bx, by] = b.roof.cx; return Y(bx * ca + by * sa, -1.6); });
  yard = {p, bb: bboxOf(p), img: c, m, sign: null, sx, sy, sa: sa2, doors};
  const mkSign = () => { const S = 48, w = 7 * S, h = 1.3 * S, s = document.createElement('canvas'); s.width = w; s.height = h;
    const q = s.getContext('2d'); q.fillStyle = '#f2c230'; q.fillRect(0, 0, w, h); q.fillStyle = '#c8281e'; q.fillRect(0, h - 9, w, 9);
    q.strokeStyle = '#1b1b1b'; q.lineWidth = 5; q.strokeRect(2.5, 2.5, w - 5, h - 5);
    q.fillStyle = '#141414'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '36px "Russo One", Impact, sans-serif';
    q.fillText('GRZECHU SERWIS', w / 2, h / 2 - 3, w - 30); yard.sign = s; };
  mkSign(); document.fonts?.ready?.then(mkSign);
  // gravel physics in the yard, nicer label position
  for (let j = Math.floor((yard.bb[1] - P.minY) / SM); j <= Math.floor((yard.bb[3] - P.minY) / SM); j++)
    for (let i = Math.floor((yard.bb[0] - P.minX) / SM); i <= Math.floor((yard.bb[2] - P.minX) / SM); i++) {
      if (i < 0 || j < 0 || i >= sw || j >= sh) continue;
      const x = P.minX + (i + .5) * SM, y = P.minY + (j + .5) * SM, k = (j * sw + i) * 4;
      if (inPoly(p, x, y) && surfaceAt(x, y) !== 'paved') { surf[k] = 255; surf[k + 1] = 255; surf[k + 2] = 0; } }
  const l = labels.find(q => q.k === 'workshop'); if (l) [l.x, l.y] = W(uc, vc);
}
function drawYard() {
  ctx.save(); ctx.transform(yard.m.a, yard.m.b, yard.m.c, yard.m.d, yard.m.e, yard.m.f); ctx.drawImage(yard.img, 0, 0); ctx.restore();
}
function drawWreck(w, ctx) {
  ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.h);
  ctx.drawImage(w.img, -CAR_L / 2 - w.m, -CAR_W / 2 - w.m, CAR_L + 2 * w.m, CAR_W + 2 * w.m); ctx.restore();
}
function drawSign() {
  if (!yard.sign) return;
  ctx.save(); ctx.translate(yard.sx, yard.sy); ctx.rotate(yard.sa);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-3.5 + 0.5, -0.65 + 0.6, 7, 1.3);
  ctx.drawImage(yard.sign, -3.5, -0.65, 7, 1.3); ctx.restore();
}
function drawJunk(p, ctx) {
  ctx.save(); ctx.translate(p.x, p.y);
  if (p.junk === 'tires') {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(0.25 + p.n * 0.1, 0.3 + p.n * 0.12, 0.42, 0, 7); ctx.fill();
    for (let i = 0; i < p.n; i++) { const o = (p.n - 1 - i) * 0.04; ctx.fillStyle = i === p.n - 1 ? '#202020' : '#151515'; ctx.beginPath(); ctx.arc(o, o, 0.42, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.arc(0, 0, 0.36, 0, 7); ctx.stroke();
    ctx.fillStyle = '#0b0b0b'; ctx.beginPath(); ctx.arc(0, 0, 0.2, 0, 7); ctx.fill();
  } else if (p.junk === 'engine') {
    ctx.rotate(p.a);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-0.45 + 0.25, -0.32 + 0.3, 0.9, 0.64);
    ctx.fillStyle = '#5f6266'; ctx.beginPath(); ctx.roundRect(-0.45, -0.32, 0.9, 0.64, 0.06); ctx.fill(); ctx.strokeStyle = '#2f3134'; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.fillStyle = p.n % 2 ? '#8e2f22' : '#3d3f42'; ctx.beginPath(); ctx.roundRect(-0.32, -0.18, 0.62, 0.36, 0.05); ctx.fill();
    ctx.fillStyle = '#1d1d1d'; ctx.beginPath(); ctx.arc(0.5, -0.12, 0.12, 0, 7); ctx.arc(0.48, 0.17, 0.08, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(18,16,14,.5)'; ctx.beginPath(); ctx.ellipse(-0.6, 0.2, 0.4, 0.25, 0, 0, 7); ctx.fill();
  } else if (p.junk === 'drum') {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(0.3, 0.38, 0.33, 0, 7); ctx.fill();
    ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(0, 0, 0.33, 0, 7); ctx.fill(); ctx.strokeStyle = shadeHex(p.col, 0.6); ctx.lineWidth = 0.05; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 0.25, 0, 7); ctx.stroke();
    ctx.fillStyle = '#7a4a22'; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(Math.cos(p.a) * 0.15, Math.sin(p.a) * 0.15, 0.1, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(Math.cos(p.a + 2) * 0.18, Math.sin(p.a + 2) * 0.18, 0.045, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- points, phone booths and missions (like the first GTA games)
const DIFF = {g: {col: '#2fbf4a', base: 10000, name: 'zielona'}, y: {col: '#ffcf1a', base: 25000, name: 'żółta'}, r: {col: '#ff3b30', base: 50000, name: 'czerwona'}};
const GOALS = [100000, 300000, 750000, 1500000, 3000000, 6000000];
const COLOR_NAME = ['czerwone', 'niebieskie', 'białe', 'żółte', 'zielone', 'czarne', 'srebrne', 'pomarańczowe', 'fioletowe'];
const prog = {score: 0, mult: 1, goal: 0, lives: 5, done: {g: 0, y: 0, r: 0}};
let booths = [], mission = null, popups = [], leaving = [], bannerT = 0, ringT = 0, scoreShown = '', mboxT = 0;
const PLACE = {};
const fmt = n => Math.round(n).toLocaleString('pl-PL');
const spd = o => Math.hypot(o.vx, o.vy);
function loadProgress() { try { const s = JSON.parse(localStorage.getItem('ciechow-save') || 'null'); if (s && s.done) Object.assign(prog, s); } catch (e) {} prog.lives ??= 5; }
function saveProgress() { try { localStorage.setItem('ciechow-save', JSON.stringify(prog)); } catch (e) {} }
function beep(f, d, type = 'square', vol = 0.05, at = 0) {
  if (!ac || !sound) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
}
function banner(title, text, t = 4, col = '#ffcf1a') {
  const el = $('banner'); el.innerHTML = ''; const h = document.createElement('h2'); h.textContent = title; h.style.color = col;
  const p = document.createElement('p'); p.textContent = text; el.append(h, p); el.hidden = false; bannerT = t;
}
function addScore(pts, x, y, label) {
  prog.score += pts; popups.push({x, y, t: 1.8, txt: (label ? label + ' ' : '') + '+' + fmt(pts)});
  while (prog.goal < GOALS.length && prog.score >= GOALS[prog.goal]) {
    banner('CEL OSIĄGNIĘTY!', fmt(GOALS[prog.goal]) + ' pkt – cała wieś o tobie gada. Następny cel: ' + fmt(GOALS[prog.goal + 1] || GOALS[prog.goal] * 2) + ' pkt', 5);
    prog.goal++; [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.25, 'triangle', 0.07, i * 0.12));
    if (prog.goal === 2) banner('ROZDZIAŁ 3', 'Pizza dla sołtysa, piłki dla pana Roberta, wyścig polnymi drogami i gorący towar z Leśnej 33. Budki dzwonią!', 7, '#ffcf1a');
    if (prog.goal === 1) banner('ROZDZIAŁ 2', 'Mieszkańcy Ciechowa mają dla ciebie nowe zlecenia: ksiądz, pan Zdzisiu, złodziej na rowerze, szkolny autobus, Nawiedzarka i kukiriniarz. Budki dzwonią!', 7, '#ffcf1a');
  }
  saveProgress();
}
// a point at the edge of the road in front of a place, reachable by car
function spotNear(x, y) {
  const p = nearestRoadPoint(x, y), dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, off = Math.min(d, p.s.r.w / 2 + 0.8);
  return {x: p.x + dx / d * off, y: p.y + dy / d * off};
}
function streetOf(x, y) { const p = nearestRoadPoint(x, y); return p && p.s.r.n; }
function randomHouse(fromX, fromY, dmin, dmax, filter) {
  for (let i = 0; i < 400; i++) {
    const b = buildings[Math.floor(Math.random() * buildings.length)]; if (b.k !== 'house') continue;
    const [x, y] = b.roof.cx, d = Math.hypot(x - fromX, y - fromY); if (d < dmin || d > dmax || (filter && !filter(x, y))) continue;
    const s = spotNear(x, y), n = streetOf(x, y); if (!n) continue;
    return {...s, street: n};
  }
  return {...spotNear(fromX + dmin, fromY), street: 'we wsi'};
}
function addBooth(x, y, k) {
  const p = nearestRoadPoint(x, y), dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, tx = -uy, ty = ux;
  for (const along of [0, 3, -3, 6, -6, 9, -9]) for (const off of [p.s.r.w / 2 + 1.8, p.s.r.w / 2 + 2.8, p.s.r.w / 2 + 4]) {
    const bx = p.x + ux * off + tx * along, by = p.y + uy * off + ty * along;
    if (collideCircle(bx, by, 0.8) || !postFree(bx, by, 0.8) || surfaceAt(bx, by) === 'paved') continue;
    const post = {x: bx, y: by, r: 0.55, booth: k}; addPost(post);
    booths.push({x: bx, y: by, k, wait: 0, a: Math.atan2(uy, ux)}); return;
  }
}
function setupMissions() {
  const L = t => labels.find(l => l.text === t);
  for (const [key, t] of [['paczkomat', 'Paczkomat'], ['dino', 'Dino'], ['swietlica', 'Świetlica Wiejska'], ['kosciol', 'Kościół'], ['przedszkole', 'Przedszkole'], ['zaklady', 'Zakłady Porcelany'], ['szkola', 'Szkoła Podstawowa']]) {
    const l = L(t); if (l) PLACE[key] = {...spotNear(l.x, l.y), lb: t}; }
  if (yard) { PLACE.grzechu = {...spotNear(yard.sx, yard.sy), lb: 'Grzechu Serwis'};
    let best = null, bd = 1e9;                       // a free spot inside the yard to leave cars at
    for (let x = yard.bb[0]; x < yard.bb[2]; x += 1.5) for (let y = yard.bb[1]; y < yard.bb[3]; y += 1.5) {
      if (!inPoly(yard.p, x, y) || collideCircle(x, y, 2.6) || !postFree(x, y, 2.6) || surfaceAt(x, y) === 'paved') continue;
      const d = Math.hypot(x - yard.sx, y - yard.sy); if (d < bd) { bd = d; best = {x, y}; } }
    PLACE.yard = {...(best || PLACE.grzechu), lb: 'plac Grzechu'}; }
  if (!PLACE.szkola) { const b = buildings.find(q => q.lb === 'Szkoła Podstawowa'); if (b) PLACE.szkola = {...spotNear(...b.roof.cx), lb: 'Szkoła Podstawowa'}; }
  const k = L('Kościół'), z = M.stops[1] || [-96, -148];
  if (k) addBooth(k.x, k.y, 'g');
  if (yard) addBooth(yard.sx, yard.sy, 'y');
  addBooth(z[0], z[1], 'r');
  loadProgress();
}
const unlocked = k => k === 'g' || (k === 'y' && prog.done.g >= 1) || (k === 'r' && prog.done.y >= 2);
const ringing = b => !mission && unlocked(b.k) && b.wait <= 0;
// ---- mission steps: {text, target() -> [x, y], r, check() -> bool, onDone()}
function goStep(pt, text, o = {}) {
  const r = o.r || 5;
  return {text, r, cp: o.cp, target: () => [pt.x, pt.y], check: () => { const a = actor(); return Math.hypot(a.x - pt.x, a.y - pt.y) < r && (!o.slow || spd(a) < 4); }, onDone: o.onDone};
}
function tripTime(pts, v, extra = 12) { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) * 1.35; return Math.round(d / v + extra); }
function passengerSteps(m, at, to, who, she) {
  const p = {x: at.x, y: at.y, h: 0, vx: 0, vy: 0, walk: 0, down: 0, shirt: '#d65aa0', pants: '#5a4632', hair: '#b0b0b0', car: null};
  m.pass = p;
  return [
    {text: `Podjedź po ${who} i zatrzymaj się obok`, r: 5, target: () => [p.x, p.y],
      check: () => player.mode === 'car' && Math.hypot(player.car.x - p.x, player.car.y - p.y) < 6 && spd(player.car) < 2,
      onDone: () => { p.car = player.car; hint(she ? 'Pasażerka wsiadła' : 'Pasażer wsiadł', 1.6); beep(880, 0.12); }},
    {text: `Zawieź ${who}: ${to.lb}`, r: 6, target: () => [to.x, to.y],
      check: () => player.mode === 'car' && player.car === p.car && Math.hypot(player.car.x - to.x, player.car.y - to.y) < 6.5 && spd(player.car) < 2.5,
      alt: () => (player.mode !== 'car' || player.car !== p.car) ? (she ? 'Wróć do auta z pasażerką!' : 'Wróć do auta z pasażerem!') : null,
      onDone: () => { const c = p.car, s = doorSpot(c) || [c.x, c.y]; Object.assign(p, {x: s[0], y: s[1], car: null}); leaving.push({p, t: 2.5}); }},
  ];
}
function raceSteps(sx, sy, n, spacing) {
  let cur = 0, bd = 1e18;
  G.nodes.forEach((q, i) => { const d = (q.x - sx) ** 2 + (q.y - sy) ** 2; if (d < bd && G.adj[i].length) { bd = d; cur = i; } });
  let prev = G.adj[cur][Math.floor(Math.random() * G.adj[cur].length)].to, accd = 0; const pts = [];
  for (let guard = 0; pts.length < n && guard < 400; guard++) {
    const nx = chooseNext(prev, cur), A = G.nodes[cur], B = G.nodes[nx];
    accd += Math.hypot(B.x - A.x, B.y - A.y); prev = cur; cur = nx;
    if (accd >= spacing && B.x > P.minX + 30 && B.x < P.maxX - 30 && B.y > P.minY + 30 && B.y < P.maxY - 30) { pts.push({x: B.x, y: B.y}); accd = 0; }
  }
  return pts;
}
function pickColor(exclude) {
  const have = cars.filter(c => !c.ai && !c.cop && c !== player.car && c.color % 9 !== exclude).map(c => c.color % 9);
  return have.length ? have[Math.floor(Math.random() * have.length)] : 3;
}
const MISSIONS = {
  g: [
    () => { const a = PLACE.paczkomat, b = PLACE.swietlica, m = {title: 'Paczka do świetlicy', from: 'Kierowniczka świetlicy',
        brief: 'Czekam na paczkę z Paczkomatu przy Dino. Przywieź mi ją pod Świetlicę Wiejską, tylko szybko!'};
      m.steps = [goStep(a, 'Odbierz paczkę z Paczkomatu przy Dino', {onDone: () => hint('Paczka odebrana!', 1.5)}), goStep(b, 'Zawieź paczkę pod Świetlicę Wiejską', {slow: true})];
      m.time = tripTime([actor(), a, b], 9, 25); return m; },
    () => { const a = PLACE.dino, b = PLACE.kosciol, m = {title: 'Na mszę', from: 'Pani Halinka',
        brief: 'Złociutki, spóźnię się na mszę! Stoję pod Dino z zakupami – zawieź mnie pod kościół.'};
      m.steps = passengerSteps(m, a, b, 'panią Halinkę', true); m.time = tripTime([actor(), a, b], 9, 30); return m; },
    () => { const a = PLACE.dino, h = randomHouse(a.x, a.y, 250, 700), m = {title: 'Zakupy z Dino', from: 'Sąsiad',
        brief: `Zostawiłem zakupy przy kasie w Dino. Przywieź je pod mój dom – ulica ${h.street}.`};
      m.steps = [goStep(a, 'Odbierz zakupy z Dino', {onDone: () => hint('Zakupy w aucie!', 1.5)}), goStep(h, `Zawieź zakupy: ul. ${h.street}`, {slow: true})];
      m.time = tripTime([actor(), a, h], 10, 25); return m; },
    () => { const a = PLACE.kosciol, m = {title: 'Pieniądze z tacy', from: 'Ksiądz proboszcz',
        brief: 'Szczęść Boże… ale nie temu łobuzowi! Kukiriniarz wyrwał ministrantowi tacę z pieniędzmi i ucieka na hulajnodze. Potrąć go, zabierz pieniądze i oddaj je pod kościół!'};
      const r = chaseRider('scooter', a, {shirt: '#ff7a1a', pants: '#2b2b30', hair: '#3a2a1a'}), loot = {x: a.x, y: a.y};
      m.steps = [{text: 'Dogoń kukiriniarza i go potrąć', r: 3, target: () => [r.x, r.y], check: () => r.down > 0,
          onDone: () => { Object.assign(loot, {x: r.x, y: r.y}); r.flee = false; r.mission = false; hint('Wypadła mu taca! Zbierz pieniądze', 2); beep(700, 0.1); }},
        {text: 'Zbierz pieniądze z tacy', r: 4, target: () => [loot.x, loot.y], check: () => Math.hypot(actor().x - loot.x, actor().y - loot.y) < 4, onDone: () => { hint('Pieniądze odzyskane!', 1.5); beep(1100, 0.1); }},
        goStep(a, 'Oddaj pieniądze księdzu pod kościołem', {slow: true, onDone: () => hint('Bóg zapłać, dziecko!', 2)})];
      m.onEnd = () => { r.flee = false; r.mission = false; }; m.time = 160; return m; },
  ],
  y: [
    () => { const ci = pickColor(player.car ? player.car.color % 9 : -1), y0 = PLACE.yard, m = {title: 'Części dla Grzechu', from: 'Grzechu',
        brief: `Potrzebuję części z ${COLOR_NAME[ci].replace(/e$/, 'ego')} auta. Gdzieś we wsi stoi ${COLOR_NAME[ci]} – przyprowadź mi je na plac.`};
      const want = () => cars.filter(c => !c.ai && c.color % 9 === ci).sort((p, q) => Math.hypot(p.x - actor().x, p.y - actor().y) - Math.hypot(q.x - actor().x, q.y - actor().y))[0];
      m.steps = [{text: `Znajdź ${COLOR_NAME[ci]} auto i wsiądź`, r: 3, target: () => { const c = want(); return c ? [c.x, c.y] : [y0.x, y0.y]; },
          check: () => player.mode === 'car' && player.car.color % 9 === ci},
        {text: 'Wjedź tym autem na plac Grzechu i stań', r: 7, target: () => [y0.x, y0.y],
          check: () => player.mode === 'car' && player.car.color % 9 === ci && yard && inPoly(yard.p, player.car.x, player.car.y) && spd(player.car) < 1.5,
          alt: () => player.mode !== 'car' || player.car.color % 9 !== ci ? `Potrzebne jest ${COLOR_NAME[ci]} auto!` : null,
          onDone: () => { const c = player.car, s = doorSpot(c); if (s) { Object.assign(ped, {x: s[0], y: s[1], vx: 0, vy: 0, h: c.h}); player.mode = 'foot'; player.last = c; setMode(); } }}];
      m.time = 160; return m; },
    () => { const y0 = PLACE.grzechu, pts = raceSteps(y0.x, y0.y, 6, 110), m = {title: 'Jazda próbna', from: 'Grzechu',
        brief: 'Sprawdź, jak się prowadzi po naprawie. Przejedź wszystkie punkty kontrolne, zanim skończy się czas.'};
      m.steps = pts.map((p, i) => goStep(p, `Punkt kontrolny ${i + 1} z ${pts.length}`, {r: 7, cp: i + 1, onDone: () => beep(990, 0.1)}));
      m.time = tripTime([actor(), ...pts], 13, 10); return m; },
    () => { const y0 = PLACE.grzechu, h = randomHouse(y0.x, y0.y, 700, 2000, (x, y) => y > 300), m = {title: 'Opony na Buczki', from: 'Grzechu',
        brief: `Klient z Buczek czeka na opony. Weź je z placu i zawieź – ulica ${h.street}. Pospiesz się!`};
      m.steps = [goStep(y0, 'Zabierz opony z placu Grzechu', {r: 7, onDone: () => hint('Opony załadowane!', 1.5)}), goStep(h, `Zawieź opony: ul. ${h.street}`, {slow: true})];
      m.time = tripTime([actor(), y0, h], 12, 20); return m; },
    () => { const y0 = PLACE.grzechu, t = spotNear(AIR.counter.x, AIR.counter.y), m = {title: 'Paliwo na lotnisko', from: 'Kontroler lotów',
        brief: 'Cessna stoi bez paliwa, a pilot już się niecierpliwi. Weź kanistry od Grzechu i przywieź je na lotnisko!'};
      m.steps = [goStep(y0, 'Zabierz kanistry z placu Grzechu', {r: 7, onDone: () => hint('Kanistry załadowane – tylko nie pal!', 1.6)}), goStep(t, 'Zawieź paliwo pod terminal lotniska', {slow: true, r: 7})];
      m.time = tripTime([actor(), y0, t], 12, 25); return m; },
  ],
  r: [
    () => { const vict = cars.filter(c => c.ai).sort(() => Math.random() - .5)[0], y0 = PLACE.yard, m = {title: 'Na zamówienie', from: 'Nieznajomy',
        brief: `Klient chce ${COLOR_NAME[vict.color % 9].replace(/e$/, 'ego')} auta, które właśnie jeździ po wsi. Dogoń je, przejmij i odstaw do Grzechu.`};
      m.steps = [{text: 'Dogoń zaznaczone auto i je przejmij', r: 3, target: () => [vict.x, vict.y], check: () => player.mode === 'car' && player.car === vict, onDone: () => { m.vict = null; }},
        {text: 'Odstaw auto na plac Grzechu', r: 7, target: () => [y0.x, y0.y],
          check: () => player.mode === 'car' && player.car === vict && yard && inPoly(yard.p, vict.x, vict.y) && spd(vict) < 1.5,
          alt: () => player.mode !== 'car' || player.car !== vict ? 'Wróć do zamówionego auta!' : null}];
      m.vict = vict; m.time = 170; return m; },
    () => { const a = actor(), pts = raceSteps(a.x, a.y, 10, 140), m = {title: 'Wielki wyścig Ciechowa', from: 'Chłopaki spod sklepu',
        brief: 'Założyliśmy się, że nie objedziesz wsi w tym czasie. Wszystkie punkty kontrolne po kolei!'};
      m.steps = pts.map((p, i) => goStep(p, `Punkt kontrolny ${i + 1} z ${pts.length}`, {r: 7, cp: i + 1, onDone: () => beep(990, 0.1)}));
      m.time = tripTime([a, ...pts], 15, 6); return m; },
    () => { const a = PLACE.paczkomat, hs = [randomHouse(a.x, a.y, 200, 600), randomHouse(a.x, a.y, 300, 900), randomHouse(a.x, a.y, 300, 1100)], m = {title: 'Kurier ekspres', from: 'Kurier',
        brief: 'Złapałem gumę, a mam trzy paczki na dziś. Odbierz je z Paczkomatu i rozwieź pod trzy adresy.'};
      m.steps = [goStep(a, 'Odbierz trzy paczki z Paczkomatu', {onDone: () => hint('Paczki odebrane!', 1.5)}),
        ...hs.map((h, i) => goStep(h, `Paczka ${i + 1} z 3: ul. ${h.street}`, {slow: true, onDone: () => beep(880, 0.12)}))];
      m.time = tripTime([actor(), a, ...hs], 13, 20); return m; },
    () => { const sw = PLACE.swietlica, m = {title: 'Rower ministranta', from: 'Ministrant Kuba',
        brief: 'Ktoś ukradł mi rower spod świetlicy i właśnie na nim ucieka! Zatrzymaj go, a rower odprowadź z powrotem pod świetlicę.'};
      const r = chaseRider('bike', sw, {shirt: '#4a4a52', pants: '#1f2a3a', hair: '#2a1d12', helmet: null, frame: '#2f7de1'});
      m.steps = [...chaseSteps(m, r, 'złodzieja roweru'), goStep(sw, 'Wróć pod świetlicę z wieściami', {slow: true})];
      m.onEnd = () => { r.flee = false; r.mission = false; }; m.time = 140; return m; },
  ],
};
// ---- chapter 2: unlocked at the first point goal; jobs for the villagers themselves
function chaseRider(kind, from, look) {          // a rider who runs away from you on purpose
  const r = makeRider(kind); Object.assign(r, look, {flee: true, fast: kind === 'scooter' ? 10.5 : 8.2, mission: true});
  if (!spawnRider(r, from, 15, 90, true)) spawnRider(r, actor(), 40, 200, true);
  riders.push(r); return r;
}
function chaseSteps(m, r, what) {
  return [{text: `Dogoń ${what} i go przewróć`, r: 3, target: () => [r.x, r.y], check: () => r.down > 0,
    onDone: () => { r.flee = false; r.mission = false; hint('Mam go!', 1.5); }}];
}
const MISSIONS2 = {
  g: [
    () => { const a = PLACE.kosciol, h = randomHouse(a.x, a.y, 250, 900), m = {title: 'Ksiądz po kolędzie', from: 'Ksiądz proboszcz',
        brief: `Szczęść Boże! Mam kolędę na ulicy ${h.street}, a nogi już nie te. Podwieziesz mnie spod kościoła?`};
      m.steps = passengerSteps(m, a, {...h, lb: 'ul. ' + h.street}, 'księdza', false);
      Object.assign(m.pass, {shirt: '#121214', pants: '#121214', hair: '#6b5a48', bw: 1.75, cross: true});
      const priest = locals.find(n => n.role === 'priest'); if (priest) { priest.gone = true; m.onEnd = () => { priest.gone = false; }; }
      m.time = tripTime([actor(), a, h], 9, 35); return m; },
    () => { const a = PLACE.dino, h = randomHouse(a.x, a.y, 200, 800), m = {title: 'Pijaczek do domu', from: 'Pani kierowniczka z Dino',
        brief: `Pan Zdzisiu znowu zasnął pod sklepem. Odwieź go do domu, na ulicę ${h.street}, zanim żona go znajdzie!`};
      m.steps = passengerSteps(m, a, {...h, lb: 'ul. ' + h.street}, 'pana Zdzisia', false);
      Object.assign(m.pass, {shirt: '#7a6a4a', pants: '#3b3b3b', hair: '#8a8a8a', skin: '#e8a08c', drunk: true, wob: 0, bottle: true});
      m.time = tripTime([actor(), a, h], 9, 35); return m; },
  ],
  y: [
    () => { const a = PLACE.dino, m = {title: 'Złodziej torebki', from: 'Pani Krysia',
        brief: 'Ratunku! Chłopak na rowerze wyrwał mi torebkę pod Dino! Dogoń go i zatrzymaj – jak trzeba, to zderzakiem.'};
      const r = chaseRider('bike', a, {shirt: '#2a2b2e', pants: '#24304a', hair: '#1d1510', helmet: null, frame: '#e0322a'});
      m.steps = [...chaseSteps(m, r, 'złodzieja'), goStep(a, 'Oddaj torebkę pani Krysi pod Dino', {slow: true})];
      m.onEnd = () => { r.flee = false; r.mission = false; }; m.time = 150; return m; },
    () => { const sw = PLACE.swietlica, sc = PLACE.szkola, p = nearestRoadPoint(sw.x + 8, sw.y + 8);
      let h = p.h; const ox = -Math.sin(h) * (p.s.r.w / 2 + 1.6), oy = Math.cos(h) * (p.s.r.w / 2 + 1.6);
      let bus = cars.find(c => c.schoolBus && !c.dead);
      if (!bus) { bus = makeCar(p.x + ox, p.y + oy, h, 5, 'bus'); bus.schoolBus = true; cars.push(bus); }
      const m = {title: 'Szkolny autobus', from: 'Pani dyrektor',
        brief: 'Kierowca autobusu szkolnego się rozchorował, a dzieci czekają! Weź autobus spod świetlicy i podstaw go pod szkołę.'};
      m.steps = [{text: 'Wsiądź do autobusu pod świetlicą', r: 4, target: () => [bus.x, bus.y], check: () => player.mode === 'car' && player.car === bus},
        {text: 'Podstaw autobus pod szkołę i stań', r: 8, target: () => [sc.x, sc.y],
          check: () => player.mode === 'car' && player.car === bus && Math.hypot(bus.x - sc.x, bus.y - sc.y) < 9 && spd(bus) < 1.5,
          alt: () => player.mode !== 'car' || player.car !== bus ? 'Wróć do autobusu!' : null,
          onDone: () => hint('Dzieci wsiadają – brawo!', 2)}];
      m.time = tripTime([actor(), sw, sc], 8, 45); return m; },
  ],
  r: [
    () => { const s = haunt.sign, at = s ? spotNear(s.x, s.y) : PLACE.dino, NEED = 8, m = {title: 'Egzorcyzmy w Nawiedzarce', from: 'Ksiądz proboszcz',
        brief: 'Z tego domu przy Leśnej coś wyłazi po nocach. Jedź tam i wybij przynajmniej osiem potworów. Bóg zapłać!'};
      m.steps = [goStep(at, 'Jedź pod Nawiedzarkę', {r: 10, onDone: () => { if (!haunt.active) awaken(); haunt.kills = 0; }}),
        {text: `Potwory: 0 z ${NEED}`, r: 12, target: () => { const q = monsters.find(z => !z.dead); return q ? [q.x, q.y] : [at.x, at.y]; },
          check: () => (haunt.kills | 0) >= NEED || (!haunt.active && (haunt.kills | 0) > 0),
          alt: () => `Potwory: ${haunt.kills | 0} z ${NEED}`}];
      m.time = 200; return m; },
    () => { const a = PLACE.paczkomat, m = {title: 'Kukiriniarz', from: 'Sołtys',
        brief: 'Jakiś kukiriniarz na hulajnodze rozjeżdża ludziom ogródki i ucieka. Złap go – jest szybki, ale ty masz silnik!'};
      const r = chaseRider('scooter', a, {shirt: '#7ed321', pants: '#2b3a55', hair: '#c9a25a'});
      m.steps = chaseSteps(m, r, 'kukiriniarza');
      m.onEnd = () => { r.flee = false; r.mission = false; }; m.time = 110; return m; },
  ],
};
// ---- chapter 3: unlocked at the second point goal
function trackRace(n) {                     // checkpoints along the dirt roads
  const a = actor(), pts = [], tr = segs.filter(s => s.r.c === 'track' && s.r.d);
  const at = s => ({x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2});
  const inside = p => p.x > P.minX + 30 && p.x < P.maxX - 30 && p.y > P.minY + 30 && p.y < P.maxY - 30;
  let cur = tr.map(at).filter(inside).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
  if (!cur) return raceSteps(a.x, a.y, n, 120);
  pts.push(cur);
  while (pts.length < n) {
    const c = tr.map(at).filter(p => inside(p) && !pts.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 70)).map(p => [p, Math.hypot(p.x - cur.x, p.y - cur.y)]).filter(([, d]) => d > 80 && d < 220);
    if (!c.length) break; c.sort((p, q) => p[1] - q[1]); cur = c[Math.floor(Math.random() * Math.min(3, c.length))][0]; pts.push(cur);
  }
  return pts;
}
const MISSIONS3 = {
  g: [
    () => { const sw = PLACE.swietlica, h = randomHouse(sw.x, sw.y, 300, 900), m = {title: 'Pizza na zebranie', from: 'Pan sołtys',
        brief: `Zebranie wiejskie za chwilę, a pizza czeka na ulicy ${h.street}. Przywieź ją pod świetlicę, zanim wystygnie!`};
      m.steps = [goStep(h, `Odbierz pizzę: ul. ${h.street}`, {onDone: () => hint('Pizza gorąca – gazu!', 1.5)}), goStep(sw, 'Zawieź pizzę pod świetlicę', {slow: true})];
      m.time = tripTime([actor(), h, sw], 12, 8); return m; },
    () => { const a = PLACE.paczkomat, z = locals.find(n => n.ball)?.zone, o = z ? spotNear((z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2) : PLACE.szkola, m = {title: 'Piłki na orlik', from: 'Pan Robert (WF)',
        brief: 'Chłopaki znowu kopnęli piłkę na dach! Odbierz nowe piłki z Paczkomatu i przywieź mi je na orlik. Trening czeka!'};
      m.steps = [goStep(a, 'Odbierz piłki z Paczkomatu', {onDone: () => hint('Piłki w bagażniku!', 1.5)}), goStep(o, 'Zawieź piłki na orlik', {slow: true, r: 7})];
      m.time = tripTime([actor(), a, o], 10, 20); return m; },
  ],
  y: [
    () => { const pts = trackRace(7), m = {title: 'Wyścig polnymi drogami', from: 'Chłopaki spod sklepu',
        brief: 'Asfalt jest dla mięczaków. Objedź nasze punkty po polnych drogach, zanim skończy się czas. Terenówka się przyda!'};
      m.steps = pts.map((p, i) => goStep(p, `Punkt kontrolny ${i + 1} z ${pts.length}`, {r: 8, cp: i + 1, onDone: () => beep(990, 0.1)}));
      m.time = tripTime([actor(), ...pts], 11, 15); return m; },
  ],
  r: [
    () => { const d = gunShop.door ? spotNear(gunShop.door.x, gunShop.door.y) : PLACE.dino, y0 = PLACE.yard, m = {title: 'Towar z Leśnej 33', from: 'Ktoś z Leśnej 33',
        brief: 'Mam skrzynkę dla Grzechu. Tylko uważaj – ktoś zawsze dzwoni na policję. Zgub ogon i dopiero wtedy jedź na plac.'};
      m.steps = [goStep(d, 'Odbierz skrzynkę z Leśnej 33', {r: 6, onDone: () => { wanted = Math.max(wanted, 3.001); unseen = 0; banner('DONOS!', 'Ktoś zadzwonił na policję – trzy gwiazdki!', 3, '#ff5a4a'); }}),
        {text: 'Zgub policję', r: 0, target: () => [y0.x, y0.y], check: () => wanted < 1, alt: () => `Zgub policję (★ ${Math.floor(wanted)})`},
        goStep(y0, 'Zawieź skrzynkę na plac Grzechu', {r: 7, slow: true})];
      m.time = 300; return m; },
  ],
};
function startMission(b) {
  const list = MISSIONS[b.k].concat(prog.goal >= 1 ? MISSIONS2[b.k] : [], prog.goal >= 2 ? MISSIONS3[b.k] : []), m = list[prog.done[b.k] % list.length]();
  Object.assign(m, {k: b.k, booth: b, i: 0, t: m.time});
  mission = m; banner(m.title, `${m.from}: „${m.brief}”`, 6, DIFF[b.k].col);
  [660, 880].forEach((f, i) => beep(f, 0.15, 'square', 0.05, i * 0.15)); mboxT = 0;
}
// ---- random phone calls: a job offer pops up now and then, take it or leave it, no need to drive to a booth
const call = {m: null, b: null, t: 0, next: 50 + Math.random() * 60};
function offerCall() {
  const open = booths.filter(b => unlocked(b.k)); if (!open.length) return;
  const b = open[Math.floor(Math.random() * open.length)];
  const list = MISSIONS[b.k].concat(prog.goal >= 1 ? MISSIONS2[b.k] : [], prog.goal >= 2 ? MISSIONS3[b.k] : []);
  let m; try { m = list[Math.floor(Math.random() * list.length)](); } catch (e) { return; }
  call.m = m; call.b = b; call.t = 15;
  $('callFrom').textContent = m.from; $('callTxt').textContent = '„' + m.brief + '”';
  $('callPay').textContent = 'Nagroda: ' + fmt(DIFF[b.k].base * prog.mult) + ' pkt'; $('callTime').textContent = m.title + ' · ' + Math.round(m.time) + ' s';
  $('call').style.borderTopColor = DIFF[b.k].col; $('call').hidden = false; unlockMouse();
  [1300, 1300, 1500].forEach((f, i) => beep(f, 0.08, 'square', 0.04, i * 0.13));
}
function answerCall(yes) {
  const m = call.m, b = call.b; if (!m) return; call.m = null; $('call').hidden = true;
  call.next = 70 + Math.random() * 110;
  if (!yes || mission) { m.onEnd?.(); hint('Odrzucone. Zadzwonią jeszcze.', 1.6); return; }
  Object.assign(m, {k: b.k, booth: b, i: 0, t: m.time}); mission = m; mboxT = 0;
  banner(m.title, `${m.from}: „${m.brief}”`, 5, DIFF[b.k].col); [660, 880].forEach((f, i) => beep(f, 0.15, 'square', 0.05, i * 0.15));
}
function stepCall(dt) {
  if (call.m) { if ((call.t -= dt) <= 0 || mission) { const m = call.m; call.m = null; $('call').hidden = true; m.onEnd?.(); call.next = 60 + Math.random() * 90; if (!mission) hint('Nieodebrane połączenie', 1.6); }
    else $('callT').textContent = Math.ceil(call.t) + ' s'; return; }
  if (mission || gunShop.open || dealer.open || fishShop.open || airShop.open || menuOpen || bigOn || mg.on || ramp?.on) return;
  if ((call.next -= dt) <= 0) offerCall();
}
function endMission(ok) {
  const m = mission; mission = null; m.booth.wait = ok ? 4 : 10; m.onEnd?.();
  if (m.pass && m.pass.car) leaving.push({p: Object.assign(m.pass, {x: m.pass.car.x + 2, y: m.pass.car.y, car: null}), t: 1.5});
  if (ok) {
    const pts = DIFF[m.k].base * prog.mult, a = actor();
    prog.done[m.k]++; stat('missions'); prog.mult = Math.min(5, prog.mult + 1);
    addScore(pts, a.x, a.y);
    banner('MISJA WYKONANA!', `+${fmt(pts)} pkt · mnożnik ×${prog.mult}` + (m.k === 'g' && prog.done.g === 1 ? ' · dzwoni żółta budka u Grzechu!' : m.k === 'y' && prog.done.y === 2 ? ' · dzwoni czerwona budka!' : ''), 4.5, '#5fd38a');
    [523, 659, 784].forEach((f, i) => beep(f, 0.2, 'triangle', 0.07, i * 0.1));
  } else { banner('MISJA NIEUDANA', 'Czas minął. Telefon zadzwoni znowu.', 3.5, '#ff5a4a'); beep(196, 0.5, 'sawtooth', 0.06); }
  saveProgress(); mboxT = 0;
}
function stepMissions(dt) {
  const a = actor();
  for (const b of booths) if (b.wait > 0) b.wait -= dt;
  for (const l of leaving) l.t -= dt; leaving = leaving.filter(l => l.t > 0);
  for (const p of popups) p.t -= dt; popups = popups.filter(p => p.t > 0);
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').hidden = true;
  if (!mission) {
    for (const b of booths) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (ringing(b) && player.mode === 'foot' && d < 1.6 && ped.down <= 0) { startMission(b); break; }
      if (ringing(b) && player.mode === 'car' && d < 9 && hintTimer <= 0) hint(isTouch ? 'Wysiądź i podejdź do telefonu' : 'E – wysiądź i odbierz telefon', 0.5);
      if (!unlocked(b.k) && player.mode === 'foot' && d < 2.5 && hintTimer <= 0) hint(b.k === 'y' ? 'Milczy – zrób najpierw zieloną misję' : 'Milczy – zrób najpierw dwie żółte misje', 0.5);
    }
    if ((ringT -= dt) <= 0) { ringT = 1.4;
      const near = booths.filter(ringing).some(b => Math.hypot(a.x - b.x, a.y - b.y) < 45);
      if (near) { beep(1300, 0.07, 'square', 0.03); beep(1300, 0.07, 'square', 0.03, 0.12); } }
    return;
  }
  const m = mission, s = m.steps[m.i];
  m.t -= dt;
  if (m.t <= 0) { endMission(false); return; }
  if (m.t < 10 && Math.floor(m.t + dt) !== Math.floor(m.t)) beep(440, 0.06, 'square', 0.03);
  if (s.check()) { s.onDone?.(); m.i++; if (m.i >= m.steps.length) endMission(true); }
}
function missionTarget() {
  if (mission) return mission.steps[mission.i].target();
  return null;
}
function updateMissionHud(dt) {
  const sc = prog.score + '|' + prog.mult + '|' + prog.goal;
  if (sc !== scoreShown) { scoreShown = sc;
    $('pts').textContent = fmt(prog.score); $('mult').textContent = '×' + prog.mult;
    $('goal').textContent = prog.goal < GOALS.length ? 'cel ' + fmt(GOALS[prog.goal]) : 'wszystkie cele!'; }
  const box = $('mbox');
  if (!mission) { if (!box.hidden) box.hidden = true; return; }
  if ((mboxT -= dt) > 0) return; mboxT = 0.1;
  const s = mission.steps[mission.i], t = Math.max(0, Math.ceil(mission.t));
  box.hidden = false; box.style.borderColor = DIFF[mission.k].col;
  $('mtitle').textContent = mission.title;
  $('mtext').textContent = (s.alt && s.alt()) || s.text;
  const te = $('mtime'); te.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); te.classList.toggle('low', t <= 10);
}
// ---- drawing
function drawBooth(b) {
  const col = DIFF[b.k].col, on = ringing(b), now = performance.now() / 1000;
  if (on) for (let i = 0; i < 2; i++) { const f = (now * 0.8 + i * 0.5) % 1;
    ctx.strokeStyle = col; ctx.globalAlpha = (1 - f) * 0.8; ctx.lineWidth = 0.25; ctx.beginPath(); ctx.arc(b.x, b.y, 1 + f * 4, 0, 7); ctx.stroke(); }
  ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-0.55 + 0.5, -0.55 + 0.6, 1.1, 1.1);
  ctx.fillStyle = '#2a2d31'; ctx.fillRect(-0.6, -0.6, 1.2, 1.2);
  ctx.fillStyle = on ? col : shadeHex(col, 0.55); ctx.fillRect(-0.5, -0.5, 1.0, 1.0);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-0.5, -0.5, 1.0, 0.25);
  ctx.rotate(-b.a + (on ? Math.sin(now * 30) * 0.15 : 0));
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect(-0.3, -0.1, 0.6, 0.2, 0.08); ctx.fill();
  ctx.beginPath(); ctx.arc(-0.27, 0, 0.13, 0, 7); ctx.arc(0.27, 0, 0.13, 0, 7); ctx.fill();
  ctx.restore();
}
function drawMissionWorld() {
  for (const b of booths) drawBooth(b);
  const S = 1.7;
  if (mission?.pass && !mission.pass.car && mission.i === 0) { const p = mission.pass; p.h = Math.atan2(actor().y - p.y, actor().x - p.x); drawPerson(p, S); }
  for (const l of leaving) drawPerson(l.p, S);
  if (!mission) return;
  const s = mission.steps[mission.i], [x, y] = s.target(), now = performance.now() / 1000, pulse = 1 + Math.sin(now * 5) * 0.08;
  ctx.strokeStyle = '#ffcf1a'; ctx.lineWidth = 0.45; ctx.setLineDash([1.2, 0.8]); ctx.lineDashOffset = -now * 2;
  ctx.beginPath(); ctx.arc(x, y, s.r * pulse, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,207,26,.16)'; ctx.beginPath(); ctx.arc(x, y, s.r * pulse, 0, 7); ctx.fill();
  if (s.cp) { ctx.save(); ctx.translate(x, y); ctx.scale(0.1, 0.1); ctx.font = '30px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.strokeText(s.cp, 0, 0); ctx.fillStyle = '#ffcf1a'; ctx.fillText(s.cp, 0, 0); ctx.restore(); }
}
function drawGuide() {            // screen space: arrow to the target, score popups
  const z = cam.z;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const p of popups) { const q = scr(p.x, p.y, 2), sx = q[0], sy = q[1] - (1.8 - p.t) * 40; if (!q[2]) continue;
    ctx.globalAlpha = Math.min(1, p.t); ctx.font = '22px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
    ctx.strokeText(p.txt, sx, sy); ctx.fillStyle = '#5fd38a'; ctx.fillText(p.txt, sx, sy); ctx.globalAlpha = 1; }
  drawFishHUD(); drawKartHUD(); drawBoostHUD(); drawPBHUD(); ctx.textAlign = 'left';
  let t = missionTarget(), col = '#ffcf1a', small = false;
  if (!t && pin) { t = [pin.x, pin.y]; col = '#ff3b5a'; }
  if (!t && bonusVeh && !bonusVeh.dead && bonusVeh.armyT === null && player.car !== bonusVeh) { t = [bonusVeh.x, bonusVeh.y]; col = '#ffcf1a'; }
  if (!t) { const a = actor(); let bd = 1e9; for (const b of booths) if (ringing(b)) { const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < bd) { bd = d; t = [b.x, b.y]; col = DIFF[b.k].col; } } small = true; }
  if (!t) return;
  const a = actor(), dist = Math.hypot(t[0] - a.x, t[1] - a.y);
  let [sx, sy, front] = scr(t[0], t[1], 2.5); const m = 46;
  if (!front) { sx = W - sx; sy = H + 200; }                                    // behind the 3D camera: point down/back
  const s = small ? 0.7 : 1;
  if (sx > m && sx < W - m && sy > m + 40 && sy < H - m) {
    const b = Math.sin(performance.now() / 150) * 6;
    ctx.save(); ctx.translate(sx, sy - 34 * s - b); ctx.scale(s, s); ctx.fillStyle = col; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(14, -16); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    return;
  }
  const ang = Math.atan2(sy - H / 2, sx - W / 2), cx = W / 2, cy = H / 2;
  const kx = (W / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), ky = (H / 2 - m) / Math.abs(Math.sin(ang) || 1e-6), k = Math.min(kx, ky);
  const ex = cx + Math.cos(ang) * k, ey = cy + Math.sin(ang) * k;
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang); ctx.scale(s, s); ctx.fillStyle = col; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-10, -16); ctx.lineTo(-4, 0); ctx.lineTo(-10, 16); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  if (!small) { ctx.font = '700 14px Barlow, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
    const tx = ex - Math.cos(ang) * 34, ty = ey - Math.sin(ang) * 30 + 5, txt = dist > 1000 ? (dist / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(dist / 10) * 10 + ' m';
    ctx.strokeText(txt, tx, ty); ctx.fillStyle = '#fff'; ctx.fillText(txt, tx, ty); }
}
function drawMissionMini(k) {
  for (const b of booths) { mctx.fillStyle = unlocked(b.k) ? DIFF[b.k].col : '#777'; mctx.strokeStyle = '#000'; mctx.lineWidth = DPR;
    mctx.fillRect((b.x - P.minX) * k - 3.5 * DPR, (b.y - P.minY) * k - 3.5 * DPR, 7 * DPR, 7 * DPR); mctx.strokeRect((b.x - P.minX) * k - 3.5 * DPR, (b.y - P.minY) * k - 3.5 * DPR, 7 * DPR, 7 * DPR); }
  const t = missionTarget(); if (!t || Math.floor(performance.now() / 300) % 2) return;
  mctx.fillStyle = '#ffcf1a'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5 * DPR;
  mctx.beginPath(); mctx.arc((t[0] - P.minX) * k, (t[1] - P.minY) * k, 5 * DPR, 0, 7); mctx.fill(); mctx.stroke();
}

// ---------------------------------------------------------------- police, wanted level, lives and car damage
let wanted = 0, unseen = 0, bustT = 0, policeT = 0, siren = null, sirenT = 0, wantedShown = '';
const police = [];
let policeSprite = null;
function makePoliceSprite() {
  const base = makeCarSprite(2), c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
  const g = c.getContext('2d'); g.drawImage(base, 0, 0); g.scale(SPR, SPR);
  g.fillStyle = '#1f4fb4'; g.fillRect(0.45, 0.12, 3.55, 0.2); g.fillRect(0.45, 1.58, 3.55, 0.2);     // blue stripes on the sides
  g.fillStyle = '#1f4fb4'; g.beginPath(); g.roundRect(3.45, 0.55, 0.6, 0.8, 0.1); g.fill();            // bonnet badge
  g.fillStyle = '#222'; g.fillRect(1.75, 0.32, 0.32, 1.26);                                            // light bar
  return c;
}
function tankRunOver(c) {                          // running someone over in a tank: everybody sees it, the police come at once
  if (!isMine(c) || (c.kind !== 'tank' && c.kind !== 'ratte')) return false;
  const was = Math.floor(wanted); addWanted(Math.max(2, 3.001 - wanted));
  if (was < 3) banner('POLICJA!', 'Przejechałeś kogoś czołgiem – cała wieś dzwoni na 112!', 3, '#ff5a4a');
  return true;
}
function addWanted(n) {
  const before = Math.floor(wanted); wanted = Math.min(4.99, wanted + n); unseen = 0;
  if (Math.floor(wanted) > before) { hint(before === 0 ? 'Policja cię szuka!' : 'Więcej radiowozów!', 1.6); beep(700, 0.15, 'sawtooth', 0.04); }
}
function nearestNode(x, y) { let best = 0, bd = 1e18; PG.nodes.forEach((q, i) => { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd && PG.adj[i].length) { bd = d; best = i; } }); return best; }
function nearestEdge(x, y) {
  let best = null, bd = 1e18;
  for (const [a, b] of PG.edges) { const A = PG.nodes[a], B = PG.nodes[b], [qx, qy] = closestOnSeg(x, y, A.x, A.y, B.x, B.y), d = (qx - x) ** 2 + (qy - y) ** 2;
    if (d < bd) { bd = d; best = [a, b, qx, qy]; } }
  return best;
}
function graphPath(x1, y1, x2, y2) {             // Dijkstra from the car's road edge to the player's road edge, returns node indices
  const n = PG.nodes.length, dist = new Float64Array(n).fill(1e18), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const E1 = nearestEdge(x1, y1), E2 = nearestEdge(x2, y2); if (!E1 || !E2) return [];
  const nd = (i, x, y) => Math.hypot(PG.nodes[i].x - x, PG.nodes[i].y - y);
  for (const v of [E1[0], E1[1]]) dist[v] = nd(v, E1[2], E1[3]);
  for (;;) { let u = -1, bd = 1e18; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0) break; done[u] = 1;
    for (const e of PG.adj[u]) { const v = e.to, d = bd + nd(v, PG.nodes[u].x, PG.nodes[u].y); if (d < dist[v]) { dist[v] = d; prev[v] = u; } } }
  const t = dist[E2[0]] + nd(E2[0], E2[2], E2[3]) < dist[E2[1]] + nd(E2[1], E2[2], E2[3]) ? E2[0] : E2[1];
  if (dist[t] >= 1e18) return [];
  const path = []; for (let v = t; v >= 0; v = prev[v]) path.push(v);
  return path.reverse();
}
function los(x1, y1, x2, y2) { const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 2.5);
  for (let i = 1; i < n; i++) { const t = i / n; if (collideCircle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 0.3)) return false; } return true; }
function spawnPolice(a) {
  for (let k = 0; k < 80; k++) {
    const [p, q] = G.edges[Math.floor(Math.random() * G.edges.length)], A = G.nodes[p], B = G.nodes[q];
    const x = (A.x + B.x) / 2, y = (A.y + B.y) / 2, d = Math.hypot(x - a.x, y - a.y);
    if (d < 90 || d > 240 || inView(x, y, 15) || cars.some(o => Math.hypot(o.x - x, o.y - y) < 10)) continue;
    const c = makeCar(x, y, Math.atan2(a.y - y, a.x - x), 2);
    c.sprite = policeSprite || (policeSprite = makePoliceSprite());
    c.police = {path: [], pi: 0, repath: 0, stuck: 0, rev: 0}; c.cop = true;
    cars.push(c); police.push(c); return;
  }
}
function giveUp(c) {
  dropPolice(c); snapToGraph(c); c.recycle = true;
  if (wanted >= 1) { policeT = Math.max(policeT, 12); if (hintTimer <= 0) hint('Radiowóz cię zgubił i odpuścił', 1.6); }
}
function dropPolice(c) { const i = police.indexOf(c); if (i >= 0) police.splice(i, 1); c.police = null; }
function policeDrive(c, dt) {
  const S = c.police, inp = c.inp, a = actor(), sp = spd(c), fx = Math.cos(c.h), fy = Math.sin(c.h), vf = c.vx * fx + c.vy * fy;
  inp.left = 0; inp.hand = 0;
  if (wanted < 1) { inp.up = 0; inp.right = 0; inp.down = sp > 0.5 ? 0.6 : 0; return; }
  const dist = Math.hypot(a.x - c.x, a.y - c.y);
  let tx, ty;
  if (dist < 45 && los(c.x, c.y, a.x, a.y)) { tx = a.x + a.vx * 0.5; ty = a.y + a.vy * 0.5; }
  else {
    if ((S.repath -= dt) <= 0) { S.path = graphPath(c.x, c.y, a.x, a.y); S.pi = 0; S.repath = 1.2; }
    const N = i => PG.nodes[S.path[i]], dn = i => Math.hypot(N(i).x - c.x, N(i).y - c.y);
    for (;;) {                                      // skip nodes already reached or left behind
      if (S.pi < S.path.length && dn(S.pi) < 9) { S.pi++; continue; }
      if (S.pi + 1 < S.path.length && dn(S.pi + 1) < Math.hypot(N(S.pi + 1).x - N(S.pi).x, N(S.pi + 1).y - N(S.pi).y)) { S.pi++; continue; }
      break; }
    if (S.pi < S.path.length) { const q = PG.nodes[S.path[S.pi]]; tx = q.x; ty = q.y; } else { const e = nearestEdge(a.x, a.y); tx = e ? e[2] : a.x; ty = e ? e[3] : a.y; }
  }
  const d = angDiff(Math.atan2(ty - c.y, tx - c.x), c.h);
  let vt = dist < 14 ? Math.max(player.mode === 'foot' ? 0 : 3, (dist - 4) * 1.2) : 21;
  if (Math.abs(d) > 0.9) vt = Math.min(vt, 7);
  if (vt > 1 && sp < 0.8) S.stuck += dt; else if (sp > 2.5) S.stuck = 0;
  if (S.stuck > 1.6) { S.rev = 1.1; S.stuck = 0; }
  if (S.rev > 0) { S.rev -= dt; inp.up = 0; inp.down = 1; inp.right = d > 0 ? -1 : 1; return; }
  inp.right = Math.max(-1, Math.min(1, d * 2.6));
  if (vf < vt - 0.4) { inp.up = Math.min(1, (vt - vf) * 0.5 + 0.3); inp.down = 0; } else if (vf > vt + 0.4) { inp.up = 0; inp.down = Math.min(1, (vf - vt) * 0.4); } else { inp.up = 0.15; inp.down = 0; }
}
// Kukirin: hitting a car or a wall above 160 km/h is fatal; you wake up by the church
function kukirinCrash(c) {
  const x = c.x, y = c.y; stat('crashes');
  for (let i = 0; i < 3; i++) beep(90 + i * 40, 0.25, 'sawtooth', 0.08, i * 0.05);
  c.vx = c.vy = 0; c.hp = 0; c.dead = true; c.burnT = 0; igniteBurst(c); player.mode = 'foot'; player.car = null; player.last = c;
  const k = PLACE.kosciol || {x, y};
  Object.assign(ped, {x: k.x, y: k.y, vx: 0, vy: 0, down: 0}); cam.px = cam.py = 0;
  setMode(); loseLife('ROZBITY KUKIRIN!', 'Ponad 160 km/h na hulajnodze to nie był dobry pomysł. Budzisz się pod kościołem.');
}
function loseLife(title, text) {
  prog.lives = (prog.lives ?? 5) - 1; wanted = 0; bustT = 0;
  if (mission) failMission();
  if (prog.lives <= 0) {
    banner('KONIEC GRY', `Wynik: ${fmt(prog.score)} pkt. Punkty i mnożnik od zera, masz znowu 5 żyć. Odblokowane budki zostają.`, 6, '#ff5a4a');
    prog.score = 0; prog.mult = 1; prog.goal = 0; prog.lives = 5;
  } else banner(title, text + ` Zostało żyć: ${prog.lives}.`, 4.5, '#ff5a4a');
  beep(220, 0.3, 'sawtooth', 0.06); beep(165, 0.5, 'sawtooth', 0.06, 0.3);
  saveProgress();
}
// ---- all stars: army helicopters hunt you down (they hold fire near the school, the kindergarten and children)
const armyAir = {cd: 3, hits: 0, tracers: [], told: false};
function stepArmyAir(dt) {
  const four = Math.floor(wanted) >= 4, list = cars.filter(c => c.army);
  if (four && !armyAir.told) { armyAir.told = true; banner('WOJSKO!', 'Wszystkie gwiazdki – lecą helikoptery bojowe. Uciekaj albo je zestrzel!', 3.5, '#ff5a4a'); }
  if (!four) armyAir.told = false;
  if (four && list.filter(c => !c.army.leave).length < 2 && (armyAir.cd -= dt) <= 0) {
    armyAir.cd = 14; const a = actor(), ang = Math.random() * 6.28, c = makeCar(a.x + Math.cos(ang) * 230, a.y + Math.sin(ang) * 230, ang + Math.PI, 2, 'apache');
    c.alt = 1; c.army = {hp: 160, mg: 1, rk: 3 + Math.random() * 2, burst: 0, leave: false}; cars.push(c); }
  for (const t of armyAir.tracers) t.t += dt; armyAir.tracers = armyAir.tracers.filter(t => t.t < 0.08);

}
function armyHitPlayer(dmg, title = 'ZESTRZELONY!', text = 'Wojsko cię dopadło. Budzisz się na lotnisku.') {
  if (player.mode === 'car' && !player.car.dead) { damage(player.car, dmg); return; }
  if (prog.bm?.vest) dmg *= 0.5;
  armyAir.hits += dmg; vit.hitT = 0; ped.down = Math.max(ped.down, dmg > 15 ? 1.2 : 0); cam.shake = Math.max(cam.shake, 0.25);
  if (armyAir.hits >= 100) { armyAir.hits = 0;
    if (player.mode === 'car') { const c = player.car, sp = doorSpot(c) || [c.x + 2, c.y]; player.mode = 'foot'; player.last = c; Object.assign(ped, {x: sp[0], y: sp[1]}); }
    const k = AIR.term ? {x: AIR.term.x - 14, y: AIR.term.y} : PLACE.kosciol || ped; Object.assign(ped, {x: k.x, y: k.y, vx: 0, vy: 0, down: 0}); cam.px = cam.py = 0; setMode();
    for (const c of cars) if (c.army) c.army.leave = true; prog.food = Math.max(prog.food ?? 100, 50);
    loseLife(title, text); }
}
function stepArmyHeli(c, dt) {
  const A = c.army, a = actor(), dx = a.x - c.x, dy = a.y - c.y, d = Math.hypot(dx, dy);
  c.alt = 1; c.rotor = (c.rotor || 0) + dt * 40;
  if (Math.floor(wanted) < 4) A.leave = true;
  let tx, ty;
  if (A.leave) { tx = c.x - dx / (d || 1) * 100; ty = c.y - dy / (d || 1) * 100; if (d > 320) { cars.splice(cars.indexOf(c), 1); return; } }
  else { const o = performance.now() / 4000 + (A.hp % 7); tx = a.x + Math.cos(o) * 32; ty = a.y + Math.sin(o) * 32; }
  const ex = tx - c.x, ey = ty - c.y, e = Math.hypot(ex, ey) || 1, v = Math.min(34, e * 1.2), k = Math.min(1, dt * 1.5);
  c.vx += (ex / e * v - c.vx) * k; c.vy += (ey / e * v - c.vy) * k; c.x += c.vx * dt; c.y += c.vy * dt;
  c.h += angDiff(A.leave ? Math.atan2(c.vy, c.vx) : Math.atan2(dy, dx), c.h) * Math.min(1, dt * 3);
  // the player shoots back
  for (let i = bullets.length - 1; i >= 0; i--) { const b = bullets[i]; if (Math.hypot(b.x - c.x, b.y - c.y) < 3) { A.hp -= b.dmg; spark(b.x, b.y); bullets.splice(i, 1); } }
  for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; if (s.owner !== c && !s.army && Math.hypot(s.x - c.x, s.y - c.y) < 4.5) { A.hp -= 70; shells.splice(i, 1); explode(s.x, s.y, 3, null, false); } }
  if (A.hp <= 0) { cars.splice(cars.indexOf(c), 1); explode(c.x, c.y, 7, null, false); addScore(10000 * prog.mult, c.x, c.y, 'Helikopter'); banner('ZESTRZELONY!', 'Strąciłeś wojskowy helikopter!', 2, '#7ed321'); return; }
  if (A.leave || d > 75) return;
  const safe = !noFireZone(a.x, a.y) && !noFireZone(c.x, c.y);
  if (!safe) return;
  if ((A.mg -= dt) <= 0) { if (A.burst <= 0) { A.burst = 10; } A.burst--; A.mg = A.burst > 0 ? 0.1 : 1.4 + Math.random();
    const hit = Math.random() < (player.mode === 'car' ? 0.55 : 0.35) * (d < 40 ? 1 : 0.6), mx = a.x + (hit ? 0 : (Math.random() - .5) * 6), my = a.y + (hit ? 0 : (Math.random() - .5) * 6);
    armyAir.tracers.push({x0: c.x, y0: c.y, x1: mx, y1: my, t: 0}); spark(mx, my); if (Math.random() < 0.5) beep(140 + Math.random() * 50, 0.03, 'square', 0.03);
    if (hit) armyHitPlayer(player.mode === 'car' ? 7 : 6); }
  if ((A.rk -= dt) <= 0) { A.rk = 4 + Math.random() * 3; const tx2 = a.x + (Math.random() - .5) * 5, ty2 = a.y + (Math.random() - .5) * 5;
    shells.push({x: c.x, y: c.y, x0: c.x, y0: c.y, tx: tx2, ty: ty2, T: 0.7, t: 0, g: GUNS.rocket, owner: c, mine: false, gun: 'armyrocket', army: true}); beep(500, 0.15, 'sawtooth', 0.03); }
}
function drawArmyTracers() {
  if (!armyAir.tracers.length) return; ctx.strokeStyle = 'rgba(255,230,120,.9)'; ctx.lineWidth = 0.12; ctx.beginPath();
  for (const t of armyAir.tracers) { ctx.moveTo(t.x0, t.y0); ctx.lineTo(t.x1, t.y1); } ctx.stroke();
}
function busted() {
  stat('busted');
  prog.mult = Math.max(1, Math.floor(prog.mult / 2));
  if (player.mode === 'car') { const c = player.car, s = doorSpot(c) || [c.x + 2, c.y]; Object.assign(ped, {x: s[0], y: s[1], vx: 0, vy: 0, down: 0, h: c.h}); player.mode = 'foot'; player.last = c; setMode(); }
  loseLife('ZŁAPANY!', `Policja cię zatrzymała: tracisz życie, a mnożnik spada do ×${prog.mult}.`);
}
function stepPolice(dt) {
  const a = actor();
  // seen by any police car? stars drop when nobody sees you for a while
  let seen = false, near = false;
  for (const c of police) { const d = Math.hypot(c.x - a.x, c.y - a.y), sees = d < 55 && los(c.x, c.y, a.x, a.y);
    if (sees) { seen = true; c.police.saw = true; } c.police.lost = sees ? 0 : (c.police.lost || 0) + dt;
    if (d < (player.mode === 'car' ? 5.8 : 4.2) && spd(c) < 3) near = true; }
  if (wanted >= 1) {
    if (seen) unseen = 0; else if ((unseen += dt) > 15) { unseen = 0; wanted = Math.floor(wanted) - 1 + 0.001; hint(wanted < 1 ? 'Policja dała ci spokój' : 'Zgubiłeś jeden radiowóz', 1.8); if (wanted < 1) wanted = 0; }
  } else if (wanted > 0) wanted = Math.max(0, wanted - dt * 0.01);
  // a car that lost you (behind a building, round a corner) for a while gives up and drives off
  for (const c of [...police]) if (wanted < 1 || (c.police.saw && c.police.lost > 9) || c.police.lost > 45) giveUp(c);
  const still = player.mode === 'foot' || spd(player.car) < 1.2 || player.car.dead;
  if (wanted >= 1 && near && still && !(player.mode === 'car' && K(player.car).bonus)) { if ((bustT += dt) > 1.6) busted(); } else bustT = Math.max(0, bustT - dt);
  if ((policeT -= dt) <= 0) { policeT = 1;
    const need = Math.floor(wanted);
    if (police.length < need) spawnPolice(a);
    for (const c of [...police]) if ((wanted < 1 || police.indexOf(c) >= need) && !inView(c.x, c.y, 20)) { dropPolice(c); cars.splice(cars.indexOf(c), 1); }
  }
  // siren
  if ((sirenT -= dt) > 0) return; sirenT = 0.1;
  if (ac && sound) {
    if (!siren) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; g.gain.value = 0; o.connect(g); g.connect(master); o.start(); siren = {o, g}; }
    let dmin = 1e9; for (const c of police) dmin = Math.min(dmin, Math.hypot(c.x - a.x, c.y - a.y));
    const v = wanted >= 1 && dmin < 150 ? 0.035 * (1 - dmin / 150) : 0;
    siren.g.gain.value = v; if (v) siren.o.frequency.value = performance.now() % 1000 < 500 ? 650 : 900;
  } else if (siren) siren.g.gain.value = 0;
}
function damage(c, n) {
  if (c.dead || n <= 0) return; c.hp = (c.hp ?? 100) - n * (1 - 0.3 * (c.tune?.armor | 0)) * (K(c).armor ?? 1);
  if (c.hp <= 0) { c.hp = 0; c.dead = true; c.ai = null; c.burnT = 0; if (c.police) dropPolice(c); igniteBurst(c);
    if (isMine(c)) { hint(isTouch ? 'Auto rozbite – WYSIĄDŹ' : 'Auto rozbite – wysiądź (E)', 3); beep(110, 0.6, 'sawtooth', 0.07); } }
}
// burning wrecks: flames, black smoke and (for battery vehicles) sparks, as fx particles so 2D and 3D both show them
const BATTERY = new Set(['ultrabee', 'kukirin', 'escoot', 'scooter']);
function igniteBurst(c) {
  const k = K(c), small = k.L < 2.6, n = BATTERY.has(c.kind) ? 26 : 12;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * (BATTERY.has(c.kind) ? 9 : 5);
    fx.push({x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, T: 0.4 + Math.random() * 0.5, r0: small ? 0.12 : 0.25, r1: small ? 0.05 : 0.1, col: Math.random() < 0.5 ? '255,230,140' : '255,150,40', a: 1, add: true, h0: 0.6, rise: 1.5}); }
  fx.push({x: c.x, y: c.y, vx: 0, vy: 0, t: 0, T: 0.35, r0: small ? 0.6 : 1.2, r1: small ? 1.8 : 3.2, col: '255,200,90', a: 0.9, add: true, h0: 0.5});
  if (BATTERY.has(c.kind)) { beep(140, 0.3, 'sawtooth', 0.06); beep(2400, 0.05, 'square', 0.03, 0.05); beep(1900, 0.05, 'square', 0.03, 0.15);
    if (isMine(c) || c === player.last) hint('Bateria się zapaliła! Uciekaj!', 2); }
}
function stepBurning(dt) {
  const a = actor();
  for (const c of cars) {
    if (!c.dead || K(c).fly || Math.abs(c.x - a.x) > 140 || Math.abs(c.y - a.y) > 140) continue;
    const k = K(c), small = k.L < 2.6, bat = BATTERY.has(c.kind), T = (c.burnT = (c.burnT ?? 30) + dt);
    const hot = T < 30 ? 1 : T < 70 ? 1 - (T - 30) / 40 : 0, fx0 = Math.cos(c.h), fy0 = Math.sin(c.h);
    c.fE = (c.fE || 0) + dt * (small ? 16 : 26) * hot;
    while (c.fE > 1) { c.fE--; const u = (Math.random() - 0.5) * k.L * 0.7, v = (Math.random() - 0.5) * k.W * 0.6;
      const r = Math.random(), col = r < 0.35 ? '255,210,80' : r < 0.75 ? '255,130,30' : '240,70,20';
      fx.push({x: c.x + fx0 * u - fy0 * v, y: c.y + fy0 * u + fx0 * v, vx: 0.3 + (Math.random() - 0.5) * 0.6, vy: -0.4 + (Math.random() - 0.5) * 0.6, t: 0, T: 0.45 + Math.random() * 0.4,
        r0: (small ? 0.22 : 0.4) * (0.7 + Math.random() * 0.6), r1: small ? 0.5 : 0.95, col, a: 0.95, add: true, h0: small ? 0.35 : 0.7, rise: small ? 1.3 : 2.2}); }
    c.sE = (c.sE || 0) + dt * (2 + 4 * hot + (T < 150 ? 1.5 : 0));
    while (c.sE > 1) { c.sE--; fx.push({x: c.x + (Math.random() - 0.5) * k.L * 0.4, y: c.y + (Math.random() - 0.5) * k.W * 0.4, vx: 0.8 + Math.random() * 0.4, vy: -0.6, t: 0, T: 2.2 + Math.random() * 1.2,
      r0: small ? 0.35 : 0.6, r1: small ? 1.8 : 2.8, col: hot > 0.2 ? '35,32,30' : '90,88,84', a: 0.5, h0: small ? 0.8 : 1.4, rise: 5}); }
    if (bat && hot > 0.3 && Math.random() < dt * 1.5) for (let i = 0; i < 6; i++) { const an = Math.random() * 6.28, sp = 2 + Math.random() * 4;     // battery cells popping
      fx.push({x: c.x, y: c.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, t: 0, T: 0.3 + Math.random() * 0.3, r0: 0.08, r1: 0.04, col: '255,240,180', a: 1, add: true, h0: 0.5, rise: 1}); }
  }
}
function drawSmoke(c) {
  if (c.dead) return;                                 // wrecks burn with fx particles (stepBurning)
  if ((c.hp ?? 100) >= 35) return;
  const now = performance.now() / 1000, fx = Math.cos(c.h), fy = Math.sin(c.h), x0 = c.x + fx * 1.6, y0 = c.y + fy * 1.6;
  for (let i = 0; i < 4; i++) { const f = (now * 0.7 + i / 4 + (c.x % 1)) % 1;
    ctx.fillStyle = c.dead ? `rgba(30,30,30,${0.55 * (1 - f)})` : `rgba(150,150,150,${0.45 * (1 - f)})`;
    ctx.beginPath(); ctx.arc(x0 + f * 3.2, y0 - f * 1.5, 0.35 + f * 1.3, 0, 7); ctx.fill(); }
  if (c.dead && Math.sin(now * 20 + c.x) > -0.3) { ctx.fillStyle = 'rgba(255,140,30,.85)'; ctx.beginPath(); ctx.arc(x0, y0, 0.35 + Math.random() * 0.15, 0, 7); ctx.fill(); }
}
function failMission() { const m = mission; if (!m) return; mission = null; m.booth.wait = 10; mboxT = 0;
  if (m.pass && m.pass.car) leaving.push({p: Object.assign(m.pass, {x: m.pass.car.x + 2, y: m.pass.car.y, car: null}), t: 1.5}); }
function updatePoliceHud() {
  const ck = (isNight() ? '☾ ' : '☀ ') + DAYS[dayNum()] + ' ' + gameHour(); if ($('clock').textContent !== ck) $('clock').textContent = ck;
  const st = Math.floor(wanted), v = st + '|' + (prog.lives ?? 5) + '|' + (player.mode === 'car' ? Math.ceil(player.car.hp ?? 100) : -1);
  if (v === wantedShown) return; wantedShown = v;
  $('wanted').innerHTML = [0, 1, 2, 3].map(i => `<i class="${i < st ? 'on' : ''}">★</i>`).join('');
  $('lives').textContent = '♥ ' + (prog.lives ?? 5);
  const hp = player.mode === 'car' ? (player.car.hp ?? 100) : 100, bar = $('hpb');
  bar.firstChild.style.width = hp + '%'; bar.firstChild.style.background = hp > 60 ? '#5fd38a' : hp > 30 ? '#ffcf1a' : '#ff3b30';
}

// ---------------------------------------------------------------- Grzechu Serwis: repair, respray and tuning, paid with points
let shopOpen = false, shopArmed = true;
const REPAIR_COST = 1000, PAINT_COST = 2000;
const TUNE = [
  {k: 'eng', name: 'Silnik', max: 3, cost: [5000, 12000, 25000], desc: 'szybciej przyspiesza i więcej wyciąga'},
  {k: 'tyre', name: 'Opony sportowe', max: 2, cost: [4000, 10000], desc: 'lepiej trzyma się drogi'},
  {k: 'armor', name: 'Wzmocnienie', max: 2, cost: [6000, 14000], desc: 'mniej się psuje przy stłuczkach'},
  {k: 'spoiler', name: 'Spojler', max: 1, cost: [3000], desc: 'wygląd'},
  {k: 'stripes', name: 'Paski rajdowe', max: 1, cost: [2000], desc: 'wygląd'},
  {k: 'tint', name: 'Przyciemniane szyby', max: 1, cost: [2000], desc: 'wygląd'},
];
const COLOR_LABEL = ['czerwony', 'niebieski', 'biały', 'żółty', 'zielony', 'czarny', 'srebrny', 'pomarańczowy', 'fioletowy'];
function spend(cost) {
  if (prog.score < cost) { hint('Za mało punktów – zrób jakąś misję', 2); beep(160, 0.2, 'square', 0.04); return false; }
  prog.score -= cost; const a = actor(); popups.push({x: a.x, y: a.y, t: 1.5, txt: '−' + fmt(cost)}); saveProgress(); beep(1200, 0.08, 'square', 0.04); return true;
}
function refreshSprite(c) { c.sprite = spriteFor(c); }
function shopAction(act, arg) {
  const c = player.car; if (!c) return;
  if (act === 'repair') { if (c.hp >= 100 && !c.tyreFlat) return; if (!spend(REPAIR_COST)) return; c.hp = 100; c.dead = false; c.tyreFlat = false; hint('Auto jak nowe!', 1.6); }
  else if (act === 'paint') { if (!spend(PAINT_COST)) return; c.color = arg; c.cop = false; refreshSprite(c);
    if (wanted >= 1) { wanted = 0; unseen = 0; hint('Nowy lakier – policja cię nie poznaje!', 2.2); } else hint('Nowy lakier: ' + COLOR_LABEL[arg], 1.6); }
  else if (act === 'tune') { const t = TUNE.find(q => q.k === arg), lv = c.tune?.[arg] | 0; if (lv >= t.max) return; if (!spend(t.cost[lv])) return;
    c.tune = {...(c.tune || {}), [arg]: lv + 1}; refreshSprite(c); hint(t.name + (t.max > 1 ? ' – poziom ' + (lv + 1) : ' zamontowany'), 1.6); }
  if (!K(c).bonus && !c.cop) { prog.myCar = {color: c.color, tune: c.tune || {}, kind: c.kind || 'car'}; saveProgress(); }
  renderShop();
}
function renderShop() {
  const c = player.car, el = $('shop'); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'shead';
  h.innerHTML = '<b>GRZECHU SERWIS</b><span></span><button class="sx" aria-label="Wyjedź z warsztatu">Wyjedź ✕</button>';
  h.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; h.querySelector('.sx').onclick = closeShop; el.append(h);
  const row = (label, sub, btn, cost, act, arg, dis) => { const r = document.createElement('div'); r.className = 'srow';
    const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>'; l.querySelector('b').textContent = label; l.querySelector('small').textContent = sub;
    const bt = document.createElement('button'); bt.textContent = btn + (cost ? ' · ' + fmt(cost) : ''); bt.disabled = !!dis || (cost && prog.score < cost);
    bt.onclick = () => shopAction(act, arg); r.append(l, bt); el.append(r); };
  const hp = Math.round(c.hp ?? 100), fine = hp >= 100 && !c.tyreFlat;
  row('Naprawa', fine ? 'auto jest sprawne' : 'stan auta: ' + hp + '%' + (c.tyreFlat ? ' · przebita opona' : ''), fine ? 'Sprawne' : 'Napraw', fine ? 0 : REPAIR_COST, 'repair', null, fine);
  const pr = document.createElement('div'); pr.className = 'srow paint';
  pr.innerHTML = `<div><b>Lakierowanie · ${fmt(PAINT_COST)}</b><small>${wanted >= 1 ? 'gubi policję!' : 'nowy kolor auta'}</small></div><div class="sw"></div>`;
  CAR_COLORS.forEach((col, i) => { const b = document.createElement('button'); b.style.background = col[0]; b.title = COLOR_LABEL[i]; b.setAttribute('aria-label', 'Lakier ' + COLOR_LABEL[i]);
    b.disabled = prog.score < PAINT_COST; if (i === c.color % 9 && !c.cop) b.classList.add('cur'); b.onclick = () => shopAction('paint', i); pr.querySelector('.sw').append(b); });
  el.append(pr);
  for (const t of TUNE) { const lv = c.tune?.[t.k] | 0, full = lv >= t.max;
    row(t.name + (t.max > 1 ? ' ' + '●'.repeat(lv) + '○'.repeat(t.max - lv) : ''), t.desc, full ? 'Jest' : t.max > 1 ? 'Poziom ' + (lv + 1) : 'Montuj', full ? 0 : t.cost[lv], 'tune', t.k, full); }
}
function openShop() { shopOpen = true; shopArmed = false; renderShop(); $('shop').hidden = false; beep(880, 0.1); beep(1100, 0.1, 'square', 0.05, 0.1); }
function closeShop() { shopOpen = false; $('shop').hidden = true; }
function stepShop() {
  if (!yard?.doors) return;
  const a = actor(), d = Math.min(...yard.doors.map(([x, y]) => Math.hypot(a.x - x, a.y - y)));
  if (shopOpen) { if (player.mode !== 'car' || spd(player.car) > 2 || d > 7) closeShop(); return; }
  if (d > 9) shopArmed = true;
  if (player.mode === 'car' && !K(player.car).bonus && d < 4.2 && spd(player.car) < 1 && shopArmed) openShop();
  else if (player.mode === 'car' && yard && inPoly(yard.p, a.x, a.y) && d > 4.2 && hintTimer <= 0 && !mission) hint('Podjedź pod bramę warsztatu i stań', 0.5);
}
function drawDoorMarks() {
  if (!yard?.doors || player.mode !== 'car') return;
  const now = performance.now() / 1000;
  for (const [x, y] of yard.doors) { ctx.strokeStyle = 'rgba(255,176,32,.9)'; ctx.lineWidth = 0.25; ctx.setLineDash([0.8, 0.6]); ctx.lineDashOffset = -now;
    ctx.beginPath(); ctx.arc(x, y, 2.4 + Math.sin(now * 4) * 0.15, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}

// ---------------------------------------------------------------- pickups scattered around the village (GTA-style crates)
const PICK = {
  cash:   {n: 26, col: '#2fbf4a', icon: '+', label: 'Bonus', respawn: 120},
  repair: {n: 8, col: '#ffb020', icon: '🔧', label: 'Naprawa', respawn: 90},
  bribe:  {n: 8, col: '#3d7bff', icon: '★', label: 'Łapówka', respawn: 120},
  mult:   {n: 4, col: '#ffcf1a', icon: '×', label: 'Mnożnik', respawn: 0},
  life:   {n: 3, col: '#ff3b5a', icon: '♥', label: 'Życie', respawn: 0},
};
const pickups = [];
function placePickups() {
  let sd = 9090; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const pool = segs.filter(s => s.r.d && Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 6);
  let id = 0;
  for (const [k, def] of Object.entries(PICK)) for (let i = 0, tries = 0; i < def.n && tries < 3000; tries++) {
    let x, y;
    const wild = k === 'cash' && i % 4 === 3;                               // some bonuses hide off the road
    if (wild) { x = P.minX + 40 + r() * (P.maxX - P.minX - 80); y = P.minY + 40 + r() * (P.maxY - P.minY - 80); if (surfaceAt(x, y) === 'water') continue; }
    else { const s = pool[Math.floor(r() * pool.length)], t = r(); x = s.x1 + (s.x2 - s.x1) * t; y = s.y1 + (s.y2 - s.y1) * t; }
    if (x < P.minX + 25 || x > P.maxX - 25 || y < P.minY + 25 || y > P.maxY - 25) continue;
    if (collideCircle(x, y, 1.2) || !postFree(x, y, 1.2) || pickups.some(p => Math.hypot(p.x - x, p.y - y) < 70)) continue;
    pickups.push({id: id++, k, x, y, t: 0, ph: r() * 6.3}); i++;
  }
  prog.got ??= [];
}
function stepPickups(dt) {
  const a = actor(), R = player.mode === 'car' ? 2.6 : 1.4;
  for (const p of pickups) {
    if (p.t > 0) { p.t -= dt; continue; }
    if (prog.got.includes(p.id)) continue;
    if (Math.abs(a.x - p.x) > R || Math.abs(a.y - p.y) > R || Math.hypot(a.x - p.x, a.y - p.y) > R) continue;
    const def = PICK[p.k];
    if (p.k === 'cash') addScore(5000 * prog.mult, p.x, p.y, 'Bonus');
    else if (p.k === 'repair') { const c = player.mode === 'car' ? player.car : player.last; if (c) { c.hp = 100; c.dead = false; c.tyreFlat = false; } hint('Auto naprawione!', 1.5); }
    else if (p.k === 'bribe') { if (wanted >= 1) { wanted = Math.floor(wanted) - 1 + 0.001; if (wanted < 1) wanted = 0; hint('Łapówka: jedna gwiazdka mniej', 1.8); } else addScore(2000 * prog.mult, p.x, p.y, 'Łapówka'); }
    else if (p.k === 'mult') { prog.mult = Math.min(5, prog.mult + 1); hint('Mnożnik ×' + prog.mult + '!', 1.8); }
    else if (p.k === 'life') { prog.lives = (prog.lives ?? 5) + 1; hint('Dodatkowe życie! ♥ ' + prog.lives, 1.8); }
    if (def.respawn) p.t = def.respawn; else prog.got.push(p.id);
    saveProgress(); [988, 1319].forEach((f, i) => beep(f, 0.09, 'square', 0.05, i * 0.07));
  }
}
const pickSpr = {};
function pickSprite(k) {                          // crate + glow drawn once per type
  if (pickSpr[k]) return pickSpr[k];
  const def = PICK[k], S = 40, R = 3.2, c = document.createElement('canvas'); c.width = c.height = Math.ceil(2 * R * S);
  const g = c.getContext('2d'); g.translate(R * S, R * S); g.scale(S, S);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, def.col + 'cc'); gr.addColorStop(1, def.col + '00');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  g.scale(1.55, 1.55);
  g.fillStyle = '#9a7045'; g.strokeStyle = '#3d2a17'; g.lineWidth = 0.08; g.fillRect(-0.6, -0.6, 1.2, 1.2); g.strokeRect(-0.6, -0.6, 1.2, 1.2);
  g.strokeStyle = '#6b4a2b'; g.beginPath(); g.moveTo(-0.6, -0.6); g.lineTo(0.6, 0.6); g.moveTo(0.6, -0.6); g.lineTo(-0.6, 0.6); g.stroke();
  g.fillStyle = def.col; g.strokeStyle = '#000'; g.lineWidth = 0.07; g.beginPath(); g.arc(0, 0, 0.42, 0, 7); g.fill(); g.stroke();
  g.scale(0.03, 0.03); g.fillStyle = '#000'; g.font = '22px "Russo One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(def.icon, 0, 1);
  return pickSpr[k] = {img: c, R};
}
function drawPickups(visP) {
  const now = performance.now() / 1000;
  for (const p of pickups) {
    if (p.t > 0 || !visP(p.x, p.y) || prog.got.includes(p.id)) continue;
    const sp = pickSprite(p.k), b = Math.sin(now * 3 + p.ph) * 0.18, sc = 1 + Math.sin(now * 4 + p.ph) * 0.06;
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(p.x + 0.5, p.y + 0.65, 1.2, 0.9, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y - b); ctx.rotate(Math.sin(now * 0.8 + p.ph) * 0.35); ctx.scale(sc, sc);
    ctx.drawImage(sp.img, -sp.R, -sp.R, 2 * sp.R, 2 * sp.R); ctx.restore();
  }
}

// ---------------------------------------------------------------- cyclists and e-scooter riders
const riders = [];
const N_BIKES = 7;
let scooterT = 25;
function spawnRider(r, near, minD, maxD, anyView = false) {
  for (let k = 0; k < 80; k++) {
    const w = walkRoads[Math.floor(Math.random() * walkRoads.length)]; if (!w.r.d && Math.random() < 0.7) continue;
    const s = Math.random() * w.len, side = Math.random() < 0.5 ? 1 : -1, tmp = {w, s, side};
    const [x, y] = riderTarget(tmp), d = Math.hypot(x - near.x, y - near.y);
    if (d < minD || d > maxD || (!anyView && inView(x, y, 8))) continue;
    if (x < P.minX + 5 || x > P.maxX - 5 || y < P.minY + 5 || y > P.maxY - 5 || collideCircle(x, y, 0.6)) continue;
    Object.assign(r, tmp, {x, y, vx: 0, vy: 0, dir: side, down: 0, scored: false, gone: false, life: r.kind === 'scooter' ? 80 : 1e9,
      speed: r.fast || (r.kind === 'scooter' ? 7 + Math.random() * 2 : 4.2 + Math.random() * 1.6)});
    const [, , ux, uy] = roadAt(w, s); r.h = Math.atan2(uy * r.dir, ux * r.dir);
    return true;
  }
  return false;
}
function riderTarget(r) { const [x, y, ux, uy] = roadAt(r.w, r.s), o = Math.max(0.6, r.w.r.w / 2 - 0.7) * r.side; return [x - uy * o, y + ux * o]; }
function makeRider(kind) {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return {kind, x: 0, y: 0, h: 0, vx: 0, vy: 0, walk: Math.random() * 6, down: 0, shirt: pick(SHIRTS), pants: pick(PANTS), hair: pick(HAIR),
    helmet: kind === 'bike' ? pick(['#e0322a', '#2f6fd6', '#f2c230', '#eeeeea', '#2a2b2e']) : null, frame: pick(['#2f6fd6', '#e0322a', '#2a2b2e', '#2f8f4e', '#c0c0c0'])};
}
function setupRiders() { const a = actor(); for (let i = 0; i < N_BIKES; i++) { const r = makeRider('bike'); if (spawnRider(r, a, 30, 300)) riders.push(r); } }
function stepRiders(dt) {
  const a = actor();
  if ((scooterT -= dt) <= 0) {                   // every now and then a couple of e-scooters zip through
    scooterT = 45 + Math.random() * 50;
    const n = riders.filter(r => r.kind === 'scooter' && !r.gone).length;
    for (let i = n; i < Math.min(3, n + 2); i++) { const r = riders.find(q => q.kind === 'scooter' && q.gone) || makeRider('scooter'); if (spawnRider(r, a, 50, 170) && !riders.includes(r)) riders.push(r); }
  }
  for (const r of riders) {
    if (r.gone) continue;
    if (r.kind === 'scooter' && (r.life -= dt) < 0 && !inView(r.x, r.y, 10)) { r.gone = true; continue; }
    if (r.down > 0) { r.down -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vx *= Math.exp(-dt * 2.5); r.vy *= Math.exp(-dt * 2.5); pedVsStatic(r, 0.5); clampToMap(r, 1);
      if (r.down <= 0 && r.scored && !r.flee) { if (r.kind === 'scooter') r.gone = true; else spawnRider(r, a, 120, 300); }
      continue; }
    // ride along the road edge; dodge cars only at the last moment
    const sp = r.speed;
    if (r.flee && (r.flipT = (r.flipT || 0) - dt) <= 0) { const p = actor(), [, , ux, uy] = roadAt(r.w, r.s);   // the chased one turns away from you
      if ((p.x - r.x) * ux * r.dir + (p.y - r.y) * uy * r.dir > 0 && Math.hypot(p.x - r.x, p.y - r.y) < 30) { r.dir *= -1; r.side = r.dir; r.flipT = 5; } }
    r.s += r.dir * sp * dt;
    if (r.s < 0 || r.s > r.w.len) {             // end of the road: carry on along a connecting road if there is one
      const ex = roadAt(r.w, Math.max(0, Math.min(r.w.len, r.s))); let nxt = null;
      for (const w of walkRoads) { if (w === r.w) continue; const p = w.r.p;
        if (Math.hypot(p[0] - ex[0], p[1] - ex[1]) < 3) { nxt = [w, 0, 1]; break; }
        if (Math.hypot(p[p.length - 2] - ex[0], p[p.length - 1] - ex[1]) < 3) { nxt = [w, w.len, -1]; break; } }
      if (nxt && Math.random() < 0.85) { [r.w, r.s, r.dir] = nxt; r.side = r.dir; } else { r.dir *= -1; r.side *= -1; r.s = Math.max(0, Math.min(r.w.len, r.s)); }
    }
    const [tx, ty] = riderTarget(r), dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, dt * 4), v = Math.min(sp * 1.3, d * 3);
    r.vx += (dx / d * v - r.vx) * k; r.vy += (dy / d * v - r.vy) * k;
    r.x += r.vx * dt; r.y += r.vy * dt;
    const vv = Math.hypot(r.vx, r.vy); if (vv > 0.3) r.h += angDiff(Math.atan2(r.vy, r.vx), r.h) * Math.min(1, dt * 8);
    r.walk += vv * dt * 2.2;
    if (d > 25) { if (r.flee) { r.x = tx; r.y = ty; } else spawnRider(r, a, 120, 300); }
    pedVsStatic(r, 0.45);
    const hit = pushOutOfCars(r, 0.55);
    if (hit && Math.hypot(hit.vx, hit.vy) > 4) {
      r.down = 3.5; scream(r); r.fall = r.h + (Math.random() < 0.5 ? 1.3 : -1.3);
      if (isMine(hit) && !r.scored) { r.scored = true; addScore((r.kind === 'scooter' ? 3000 : 2000) * prog.mult, r.x, r.y, r.kind === 'scooter' ? 'Hulajnoga' : 'Rowerzysta'); stat('riders'); addWanted(0.5); bump(6); }
      else if (!isMine(hit)) r.scored = true;
    }
  }
  for (const r of riders) if (!r.gone && r.kind === 'bike' && Math.hypot(r.x - a.x, r.y - a.y) > 320 && !inView(r.x, r.y, 10) && !r.flee) spawnRider(r, a, 80, 260);
}
function drawRider(r) {
  ctx.save(); ctx.translate(r.x, r.y); ctx.scale(1.25, 1.25);
  if (r.down > 0) {                              // bike on its side, rider next to it
    ctx.save(); ctx.rotate(r.fall || r.h); drawRide(r, true); ctx.restore();
    ctx.restore(); const p = {...r, x: r.x + Math.cos(r.h) * 1.1, y: r.y + Math.sin(r.h) * 0.9, down: 1}; drawPerson(p, 1.7); return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0.12, 0.16, 1.0, 0.35, r.h, 0, 7); ctx.fill();
  ctx.rotate(r.h); drawRide(r, false);
  // rider from above
  const S = 1.7, lean = r.kind === 'bike' ? Math.sin(r.walk) * 0.03 : 0; ctx.scale(S, S);
  if (r.kind === 'bike') { ctx.fillStyle = r.pants; const l = Math.sin(r.walk * 2) * 0.08;
    ctx.beginPath(); ctx.roundRect(-0.02 + l, -0.16, 0.18, 0.08, 0.03); ctx.fill(); ctx.beginPath(); ctx.roundRect(-0.02 - l, 0.08, 0.18, 0.08, 0.03); ctx.fill(); }
  ctx.strokeStyle = '#e8b48c'; ctx.lineWidth = 0.06; ctx.lineCap = 'round';
  const hx = r.kind === 'bike' ? 0.3 : 0.26;
  ctx.beginPath(); ctx.moveTo(-0.02, -0.17); ctx.lineTo(hx, -0.2); ctx.moveTo(-0.02, 0.17); ctx.lineTo(hx, 0.2); ctx.stroke();
  ctx.fillStyle = r.shirt; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 0.03;
  ctx.beginPath(); ctx.ellipse(r.kind === 'bike' ? -0.06 : 0, lean, 0.14, 0.24, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = r.helmet || r.hair; ctx.beginPath(); ctx.ellipse(r.kind === 'bike' ? 0.02 : 0.03, lean, r.helmet ? 0.13 : 0.11, r.helmet ? 0.11 : 0.11, 0, 0, 7); ctx.fill();
  if (r.helmet) { ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 0.02; for (const o of [-0.04, 0.04]) { ctx.beginPath(); ctx.moveTo(-0.08, lean + o); ctx.lineTo(0.12, lean + o); ctx.stroke(); } }
  ctx.restore();
}
function drawRide(r, lying) {
  if (r.kind === 'bike') {
    ctx.lineCap = 'round'; ctx.strokeStyle = '#151515'; ctx.lineWidth = 0.13;
    ctx.beginPath(); ctx.moveTo(0.55, 0); ctx.lineTo(1.05, 0); ctx.moveTo(-0.95, 0); ctx.lineTo(-0.45, 0); ctx.stroke();
    ctx.strokeStyle = r.frame; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.moveTo(-0.7, 0); ctx.lineTo(0.8, 0); ctx.stroke();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(0.55, -0.32); ctx.lineTo(0.55, 0.32); ctx.stroke();
    if (lying) { ctx.fillStyle = '#222'; ctx.fillRect(-0.25, -0.06, 0.25, 0.12); }
  } else {
    ctx.fillStyle = '#1d1d1d'; ctx.beginPath(); ctx.roundRect(-0.55, -0.11, 0.95, 0.22, 0.08); ctx.fill();
    ctx.fillStyle = '#7ed321'; ctx.fillRect(-0.5, -0.05, 0.85, 0.1);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-0.6, 0, 0.1, 0, 7); ctx.arc(0.5, 0, 0.1, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 0.07; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0.45, 0); ctx.lineTo(0.5, 0); ctx.moveTo(0.46, -0.3); ctx.lineTo(0.46, 0.3); ctx.stroke();
    ctx.fillStyle = '#7ed321'; ctx.beginPath(); ctx.arc(0.46, 0, 0.06, 0, 7); ctx.fill();
  }
}

// ---------------------------------------------------------------- street names painted on the map, about every 100 m
let streetLabels = [];
function setupStreetLabels() {
  const placed = [];
  for (const r of roads) {
    if (!r.n || !r.d) continue;
    const size = Math.max(1.5, Math.min(2.6, r.w * 0.42)), need = r.n.length * size * 0.55 + 2;
    let acc = 0, next = 45;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x1 = r.p[i], y1 = r.p[i + 1], x2 = r.p[i + 2], y2 = r.p[i + 3], l = Math.hypot(x2 - x1, y2 - y1);
      while (next <= acc + l) {
        const t = (next - acc) / l, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
        if (l >= need && t * l > need / 2 - 1 && (1 - t) * l > need / 2 - 1 && !placed.some(q => q.n === r.n && Math.hypot(q.x - x, q.y - y) < 80)
          && x > P.minX && x < P.maxX && y > P.minY && y < P.maxY) {
          let a = Math.atan2(y2 - y1, x2 - x1); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
          const L0 = {x, y, a, n: r.n, size}; placed.push(L0); streetLabels.push(L0); next += 100;
        } else next += 12;
      }
      acc += l;
    }
  }
}
function drawStreetLabels(visP) {
  if (cam.z < 3.2) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const L of streetLabels) { if (!visP(L.x, L.y)) continue;
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.a); ctx.scale(L.size / 30, L.size / 30); ctx.font = '700 30px Barlow, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillText(L.n, 0, 0); ctx.restore(); }
}

// ---------------------------------------------------------------- fences and benches
function placeFurniture() {
  seed = 2468;
  const free = (x, y, r) => x > P.minX + 3 && x < P.maxX - 3 && y > P.minY + 3 && y < P.maxY - 3 && !collideCircle(x, y, r) && postFree(x, y, r) && !(yard && inPoly(yard.p, x, y));
  // benches by the church, the shop, the bus stops, the school and the community hall
  const anchors = [...M.stops.map(([x, y]) => [x, y])];
  for (const lb of ['Kościół', 'Dino', 'Szkoła Podstawowa', 'Świetlica Wiejska', 'Przedszkole']) { const b = buildings.find(q => q.lb === lb); if (b) anchors.push(b.roof.cx); }
  for (const [ax, ay] of anchors) {
    const p = nearestRoadPoint(ax, ay); if (!p) continue;
    const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy) || 1, ux = Math.cos(p.h), uy = Math.sin(p.h);
    for (const along of [3, -3, 7, -7]) { const off = p.s.r.w / 2 + 2.2, x = p.x + dx / d * off + ux * along, y = p.y + dy / d * off + uy * along;
      if (surfaceAt(x, y) === 'water' || !free(x, y, 0.9)) continue;
      addPost({x, y, r: 0.45, bench: true, ang: p.h + (((-uy) * dx + ux * dy) > 0 ? 0 : Math.PI)}); break; }
  }
  // garden fences along the street in front of some houses, with a gap for the gate
  const FENCES = [['#8a5a32', '#5e3b1e', 'wood'], ['#9a6a3a', '#6b4421', 'wood'], ['#7c838a', '#4d5359', 'metal'], ['#e8e4da', '#a9a49a', 'wood']];
  for (const b of buildings) {
    if (b.k !== 'house' || rnd() > 0.5) continue;
    const [hx, hy] = b.roof.cx, p = nearestRoadPoint(hx, hy); if (!p || !p.s.r.d) continue;
    const dx = hx - p.x, dy = hy - p.y, d = Math.hypot(dx, dy); if (d < 6 || d > 26) continue;
    const ux = Math.cos(p.h), uy = Math.sin(p.h), nx = dx / d, ny = dy / d, off = p.s.r.w / 2 + 2.3;
    const half = Math.max(5, Math.min(11, Math.hypot(b.bb[2] - b.bb[0], b.bb[3] - b.bb[1]) * 0.45)), style = FENCES[Math.floor(rnd() * FENCES.length)];
    const gate = (rnd() - 0.5) * half;
    for (let t = -half; t <= half; t += 1) {
      if (Math.abs(t - gate) < 1.8) continue;
      const x = p.x + nx * off + ux * t, y = p.y + ny * off + uy * t, s = surfaceAt(x, y);
      if (s === 'paved' || s === 'water' || s === 'track' || !free(x, y, 0.3)) continue;
      addPost({x, y, r: 0.15, fence: true, ang: p.h, col: style[0], dark: style[1], style: style[2]});
    }
  }
}
function drawFurniture(vp) {
  for (const p of vp) {
    if (p.fence) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang + (p.broken ? 0.5 : 0));
      if (p.broken) { ctx.fillStyle = p.col; ctx.globalAlpha = 0.7; ctx.fillRect(-0.5, -0.05, 1.0, 0.12); ctx.fillRect(-0.4, 0.15, 0.8, 0.08); ctx.globalAlpha = 1; ctx.restore(); continue; }
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-0.5 + 0.12, 0.12, 1.0, 0.16);
      if (p.style === 'metal') { ctx.strokeStyle = p.col; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.5, 0); ctx.lineTo(0.5, 0); ctx.stroke();
        ctx.fillStyle = p.dark; ctx.fillRect(-0.07, -0.07, 0.14, 0.14); }
      else { ctx.fillStyle = p.col; ctx.fillRect(-0.5, -0.08, 1.0, 0.16); ctx.fillStyle = p.dark; for (const o of [-0.38, -0.13, 0.12, 0.37]) ctx.fillRect(o - 0.04, -0.07, 0.08, 0.14); }
      ctx.restore();
    } else if (p.bench) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang + (p.broken ? 0.7 : 0));
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-0.85 + 0.15, -0.25 + 0.2, 1.7, 0.6);
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-0.8, -0.28, 0.12, 0.6); ctx.fillRect(0.68, -0.28, 0.12, 0.6);
      ctx.fillStyle = '#9a6a3a'; for (const y of [-0.22, -0.06, 0.1]) ctx.fillRect(-0.85, y, 1.7, 0.12);
      ctx.fillStyle = '#7a5028'; ctx.fillRect(-0.85, 0.24, 1.7, 0.1);
      ctx.restore();
    }
  }
}

// ---------------------------------------------------------------- keep life around the player
function inView(x, y, m) { const z = cam.z || 8;
  return Math.abs(x - cam.x) < W / 2 / z + m && Math.abs(y - cam.y) < H / 2 / z + m; }
function recycleWorld() {
  const a = actor();
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.recycle && c !== player.car && c !== player.last && !inView(c.x, c.y, 15)) cars.splice(i, 1); }
  for (const c of cars) if (c.ai && !isMine(c) && Math.hypot(c.x - a.x, c.y - a.y) > 420 && !inView(c.x, c.y, 20)) spawnTraffic(c, a, 120, 320);
  for (const n of npcs) if (!n.inside && Math.hypot(n.x - a.x, n.y - a.y) > 260 && !inView(n.x, n.y, 10)) spawnNpc(n, a, 60, 200);
}

// ---------------------------------------------------------------- audio
let sfxAngryT = 0;
let ac = null, osc, osc2, gain, filt;
// ---- recorded sounds from game/sounds/: name1.mp3, name2.mp3… per group; synth stays as the fallback
const SFX_GROUPS = {krzyk: 1, kierowca: 2, rower: 1, kukirin: 1, zul: 1, ewa: 1}, sfx = {};
function loadSfx() {
  for (const [g, n] of Object.entries(SFX_GROUPS)) for (let i = 1; i <= n; i++)
    fetch('sounds/' + g + i + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && ac.decodeAudioData(b)).then(buf => { if (buf) (sfx[g] ||= []).push(buf); }).catch(() => {});
}
function playSfx(g, x, y, vol = 1) {
  const L = sfx[g]; if (!ac || !sound || !L?.length) return false;
  const d = x == null ? 0 : Math.hypot(x - cam.x, y - cam.y); if (d > 80) return true;
  const src = ac.createBufferSource(), gn = ac.createGain(); src.buffer = L[Math.floor(Math.random() * L.length)];
  src.playbackRate.value = 0.94 + Math.random() * 0.12; gn.gain.value = vol * Math.max(0.12, 1 - d / 80);
  src.connect(gn); gn.connect(master); src.start(); return true;
}
// ---- Ewa Makowiec: sings on the roof of Dino, all day long
const ewa = {x: 0, y: 0, h: 1.6, vx: 0, vy: 0, walk: 0, down: 0, shirt: '#e0408a', pants: '#2b2b55', hair: '#f2c94c', skin: '#e8b48c', name: 'Ewa Makowiec', on: false, t: 0};
let ewaSrc = null, ewaGain = null;
function setupEwa() {
  const d = buildings.find(b => b.lb === 'Dino'); if (!d) return;
  [ewa.x, ewa.y] = d.roof.cx; ewa.b = d; ewa.on = true;
  const rp = nearestRoadPoint(ewa.x, ewa.y);             // stand at the roof edge facing the street, so people see her
  if (rp) { const dx = rp.x - ewa.x, dy = rp.y - ewa.y, l = Math.hypot(dx, dy) || 1; let t = 0;
    while (t < l && inPoly(d.p, ewa.x + dx / l * (t + 2.5), ewa.y + dy / l * (t + 2.5))) t += 0.5;
    ewa.x += dx / l * t; ewa.y += dy / l * t; ewa.face = Math.atan2(dy, dx); }
}
function stepEwa(dt) {
  if (!ewa.on) return;
  ewa.t += dt; ewa.h = (ewa.face || 1.6) + Math.sin(ewa.t * 0.5) * 0.9; ewa.walk = ewa.t * 3;      // sways and turns to the audience
  ewa.vx = Math.cos(ewa.t * 1.4) * 0.3; ewa.vy = 0;
  if (!ac || !sound || !sfx.ewa?.length) return;
  if (!ewaGain) { ewaGain = ac.createGain(); ewaGain.gain.value = 0; ewaGain.connect(master); }
  if ((ewa.next = (ewa.next ?? 0) - dt) <= 0) {           // she sings her song once a minute
    ewa.next = 60; ewaSrc = ac.createBufferSource(); ewaSrc.buffer = sfx.ewa[0]; ewaSrc.connect(ewaGain); ewaSrc.start();
    ewa.singUntil = ewa.t + sfx.ewa[0].duration; }
  const a = actor(), d = Math.hypot(ewa.x - a.x, ewa.y - a.y);
  ewaGain.gain.value = d > 90 ? 0 : 0.85 * (1 - d / 90) ** 1.5;
}
function drawEwaName() {             // screen space, above her head
  if (!ewa.on || Math.hypot(ewa.x - actor().x, ewa.y - actor().y) > (G3 && G3.on ? 160 : 1e9)) return;
  const q = scr(ewa.x, ewa.y, (ewa.b.top3 || 5) + 2.4); if (!q[2] || q[0] < -80 || q[0] > W + 80 || q[1] < -20 || q[1] > H + 20) return;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.font = '700 14px Barlow, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
  const t = '♪ ' + ewa.name + ' ♪'; ctx.strokeText(t, q[0], q[1] - 18); ctx.fillStyle = '#ff8ac4'; ctx.fillText(t, q[0], q[1] - 18);
}
function startAudio() {
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = SET.vol; master.connect(ac.destination); loadSfx();
    osc = ac.createOscillator(); osc.type = 'sawtooth'; osc2 = ac.createOscillator(); osc2.type = 'square';
    filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    gain = ac.createGain(); gain.gain.value = 0;
    osc.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(master);
    osc.start(); osc2.start();
  } catch (e) { ac = null; }
}
function engineSound() {
  if (!ac) return;
  const inCar = player.mode === 'car', vf = inCar ? player.car.vf : 0;
  const v = Math.min(59.9, Math.abs(vf) || 0), bands = [0, 9, 17, 25, 33, 60]; let gi = 0; while (v > bands[gi + 1]) gi++;
  const frac = (v - bands[gi]) / (bands[gi + 1] - bands[gi]);
  const rpm = 0.22 + 0.78 * frac * (keys.up || keys.down ? 1 : 0.7);
  const f = 38 + rpm * 95; const t = ac.currentTime;
  osc.frequency.setTargetAtTime(f, t, 0.05); osc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
  const moving = inCar && !player.car.dead && (Math.hypot(player.car.vx, player.car.vy) > 0.4 || keys.up > 0.05 || keys.down > 0.05);
  gain.gain.setTargetAtTime(sound && running && moving ? 0.035 + (keys.up ? 0.03 : 0) : 0, t, moving ? 0.08 : 0.25);
}
let bumpAt = 0;
function bump(strength) {
  if (!ac || !sound || ac.currentTime - bumpAt < 0.15) return; bumpAt = ac.currentTime;
  const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 0.25, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const g = ac.createGain(); g.gain.value = Math.min(0.5, strength / 25); n.buffer = b; n.connect(g); g.connect(master); n.start();
}

// ---------------------------------------------------------------- day and night
// cycle: day, dusk, ~5 min of night (drunks come out by the shop), dawn
const DAY_T = 420, DUSK_T = 35, NIGHT_T = 300, DAWN_T = 35, CYCLE = DAY_T + DUSK_T + NIGHT_T + DAWN_T;
let clock = 60, nightShown = null;
function darkness() {                        // 0 = day, 1 = full night
  const t = clock % CYCLE;
  if (t < DAY_T) return 0;
  if (t < DAY_T + DUSK_T) return (t - DAY_T) / DUSK_T;
  if (t < DAY_T + DUSK_T + NIGHT_T) return 1;
  return 1 - (t - DAY_T - DUSK_T - NIGHT_T) / DAWN_T;
}
const isNight = () => { const t = clock % CYCLE; return t >= DAY_T + DUSK_T * 0.5 && t < DAY_T + DUSK_T + NIGHT_T + DAWN_T * 0.3; };
function gameHour() {                        // day 6:00–20:00, dusk 20–22, night 22–4, dawn 4–6
  const t = clock % CYCLE; let h;
  if (t < DAY_T) h = 6 + 14 * t / DAY_T;
  else if (t < DAY_T + DUSK_T) h = 20 + 2 * (t - DAY_T) / DUSK_T;
  else if (t < DAY_T + DUSK_T + NIGHT_T) h = 22 + 6 * (t - DAY_T - DUSK_T) / NIGHT_T;
  else h = 4 + 2 * (t - DAY_T - DUSK_T - NIGHT_T) / DAWN_T;
  h %= 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 10) * 10;
  return hh + ':' + String(mm).padStart(2, '0');
}
const drunks = [];
function stepDayNight(dt) {
  clock += dt;
  const n = isNight();
  if (n !== nightShown) {
    if (nightShown !== null) {
      if (n) banner('ZAPADA NOC', 'Spod Dino wytaczają się pijaczki. Za każdego potrąconego są punkty!', 5, '#8fb4ff');
      else banner('ŚWITA', 'Pijaczki rozeszły się do domów.', 3.5, '#ffcf1a');
    }
    nightShown = n;
    if (n) spawnDrunks(); else for (const d of drunks) d.leaving = true;
  }
  for (const d of drunks) if (d.leaving && !d.gone && !inView(d.x, d.y, 4)) d.gone = true;
}
function spawnDrunks() {
  const dino = buildings.find(b => b.lb === 'Dino'); if (!dino) return;
  const cx = (dino.bb[0] + dino.bb[2]) / 2, cy = (dino.bb[1] + dino.bb[3]) / 2, zone = {cx, cy, R: 42};
  const COAT = ['#5b4a3a', '#3f4b3a', '#4a4a55', '#6b3a2a', '#2f3f5a', '#7a6a4a', '#555'];
  for (let k = 0; k < 9; k++) {
    let d = drunks[k];
    if (!d) { d = makeLocal('drunk', zone, {}); if (!d) continue; drunks.push(d); }
    let p = null; for (let i = 0; i < 20 && !p; i++) { const q = zonePoint(zone); if (q && !inView(q[0], q[1], 3)) p = q; }
    p = p || zonePoint(zone) || [d.x, d.y];
    Object.assign(d, {x: p[0], y: p[1], vx: 0, vy: 0, down: 0, panic: 0, pause: 0, gone: false, leaving: false, tx: null,
      shirt: COAT[k % COAT.length], pants: ['#3b3b3b', '#2b3a55', '#4a3c2c'][k % 3], hair: HAIR[k % HAIR.length], S: 1.75,
      speed: 0.55 + Math.random() * 0.35, drunk: true, bottle: k % 3 !== 2, wob: Math.random() * 6, hits: 0});
  }
}
const lightSpr = {};
function glowSprite(kind) {                  // pre-rendered light shapes
  if (lightSpr[kind]) return lightSpr[kind];
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (kind === 'cone') {                     // headlight beam, pointing right, origin at the left middle
    c.width = 128; c.height = 96; const gr = g.createRadialGradient(0, 48, 2, 0, 48, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 42); g.lineTo(128, 0); g.lineTo(128, 96); g.lineTo(0, 54); g.closePath(); g.fill();
  } else {
    c.width = c.height = 64; const col = kind === 'warm' ? '255,214,140' : kind === 'red' ? '255,40,30' : kind === 'blue' ? '60,120,255' : '255,255,255';
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(0.4, `rgba(${col},.55)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  return lightSpr[kind] = c;
}
let lightCv = null, litSpots = null;
function drawNight(vp, vc, visP) {
  const k = darkness(); if (k <= 0.01) return;
  const z = cam.z, sc = 0.35;                // light map at low resolution (soft light anyway)
  if (!lightCv) lightCv = document.createElement('canvas');
  const lw = Math.ceil(W * sc), lh = Math.ceil(H * sc);
  if (lightCv.width !== lw || lightCv.height !== lh) { lightCv.width = lw; lightCv.height = lh; }
  const g = lightCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, lw, lh);
  g.fillStyle = `rgba(6,10,32,${0.76 * k})`; g.fillRect(0, 0, lw, lh);
  g.setTransform(z * sc, 0, 0, z * sc, (W / 2 - cam.x * z) * sc, (H / 2 - cam.y * z) * sc);
  g.globalCompositeOperation = 'destination-out';
  const dot = glowSprite('white'), cone = glowSprite('cone');
  const lamps = vp.filter(p => p.lamp && !p.broken);
  for (const p of lamps) { const x = p.x + Math.cos(p.ang) * 1.5, y = p.y + Math.sin(p.ang) * 1.5; g.globalAlpha = 0.95; g.drawImage(dot, x - 11, y - 11, 22, 22); }
  for (const c of vc) { if (c.dead || K(c).fly || (!c.ai && !c.police && !isMine(c))) continue;
    g.save(); g.translate(c.x + Math.cos(c.h) * K(c).L / 2, c.y + Math.sin(c.h) * K(c).L / 2); g.rotate(c.h); g.globalAlpha = 0.9; g.drawImage(cone, 0, -9, 26, 18); g.restore(); }
  const a = actor(); g.globalAlpha = 0.55; g.drawImage(dot, a.x - 5, a.y - 5, 10, 10);
  litSpots ??= buildings.filter(b => ['Dino', 'Kościół', 'Świetlica Wiejska', 'Szkoła Podstawowa', 'Grzechu Serwis'].includes(b.lb))
    .map(b => ({x: (b.bb[0] + b.bb[2]) / 2, y: (b.bb[1] + b.bb[3]) / 2, R: Math.hypot(b.bb[2] - b.bb[0], b.bb[3] - b.bb[1]) * 0.55 + 14, a: b.lb === 'Dino' ? 0.8 : 0.55}));
  for (const L of litSpots) if (visP(L.x, L.y) || Math.hypot(L.x - cam.x, L.y - cam.y) < L.R + 60) { g.globalAlpha = L.a; g.drawImage(dot, L.x - L.R, L.y - L.R, 2 * L.R, 2 * L.R); }
  g.globalAlpha = 0.5; for (const b of booths) if (visP(b.x, b.y)) g.drawImage(dot, b.x - 4, b.y - 4, 8, 8);
  const homes = buildings.filter(b => !b.destroyed && ['house', 'residential', 'yes', 'apartments', 'detached', 'semidetached_house'].includes(b.t) && visP((b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2));
  g.globalAlpha = 0.45; for (const b of homes) { const x = (b.bb[0] + b.bb[2]) / 2, y = (b.bb[1] + b.bb[3]) / 2, r = Math.min(14, Math.hypot(b.bb[2] - b.bb[0], b.bb[3] - b.bb[1]) * 0.6 + 4); g.drawImage(dot, x - r, y - r, 2 * r, 2 * r); }
  if (yard && visP(yard.sx, yard.sy)) { g.globalAlpha = 0.7; g.drawImage(dot, yard.sx - 8, yard.sy - 8, 16, 16); }
  g.globalAlpha = 1;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lightCv, 0, 0, W * DPR, H * DPR); ctx.restore();
  // coloured glow on top (additive)
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const warm = glowSprite('warm'), red = glowSprite('red'), blue = glowSprite('blue');
  ctx.globalAlpha = 0.28 * k; for (const p of lamps) { const x = p.x + Math.cos(p.ang) * 1.5, y = p.y + Math.sin(p.ang) * 1.5; ctx.drawImage(warm, x - 6, y - 6, 12, 12); }
  for (const c of vc) { if (c.dead || (!c.ai && !c.police && !c.block && !isMine(c))) continue;
    const fx = Math.cos(c.h), fy = Math.sin(c.h);
    ctx.globalAlpha = (c.braking ? 0.7 : 0.35) * k;
    for (const s of [-0.6, 0.6]) ctx.drawImage(red, c.x - fx * 2.3 - fy * s - 0.9, c.y - fy * 2.3 + fx * s - 0.9, 1.8, 1.8);
    if (c.cop && ((c.police && wanted >= 1) || c.block)) { const f = Math.floor(performance.now() / 160) % 2; ctx.globalAlpha = 0.6 * k;
      ctx.drawImage(f ? red : blue, c.x - 5, c.y - 5, 10, 10); } }
  if (XMAS) {                                      // lit windows, fairy lights on the eaves, trees and cars glowing
    ctx.globalAlpha = 0.5 * k;
    for (const b of homes) { const p = b.p, n = p.length / 2;
      for (let i = 0; i < n; i++) { const x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[(i * 2 + 2) % p.length], y1 = p[(i * 2 + 3) % p.length], L = Math.hypot(x1 - x0, y1 - y0), m = Math.floor(L / 0.9);
        for (let j = 0; j < m; j++) { if (!blink(i * 7 + j, 1.6)) continue; const x = x0 + (x1 - x0) * j / m, y = y0 + (y1 - y0) * j / m; ctx.drawImage(glowSprite(['red', 'warm', 'blue', 'white'][(i + j) % 4]), x - 0.6, y - 0.6, 1.2, 1.2); } }
      const cx = (b.bb[0] + b.bb[2]) / 2, cy = (b.bb[1] + b.bb[3]) / 2; ctx.globalAlpha = 0.35 * k; ctx.drawImage(warm, cx - 5, cy - 5, 10, 10); ctx.globalAlpha = 0.5 * k; }
    for (const p of vp) if (isXTree(p)) for (let i = 0; i < 22; i += 2) { if (!blink(i)) continue; const a = i * 0.55, r = p.R * (0.25 + i / 22 * 0.7); ctx.drawImage(glowSprite(['red', 'warm', 'blue', 'white'][i % 4]), p.x + Math.cos(a) * r - 0.8, p.y + Math.sin(a) * r - 0.8, 1.6, 1.6); }
    for (const c of vc) { const pts = carBulbs(c); if (pts) pts.forEach((q, i) => { if (i % 2 || !blink(i, 3)) return; ctx.drawImage(glowSprite(['red', 'warm', 'blue', 'white'][i % 4]), q[0] - 0.7, q[1] - 0.7, 1.4, 1.4); }); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- screams
let screams = 0;
function scream(n) {
  if (!SET.screams) return;
  if (!ac || !sound || n.screamAt > performance.now() - 1500 || screams > 2) return;
  const d = Math.hypot(n.x - cam.x, n.y - cam.y); if (d > 70) return;
  n.screamAt = performance.now();
  if (!n.kid && !n.zombie && playSfx('krzyk', n.x, n.y, 0.9)) return;
  const t = ac.currentTime, vol = 0.16 * Math.max(0.15, 1 - d / 70);
  let f0 = n.kid ? 520 + Math.random() * 120 : n.zombie ? 95 : n.cross ? 130 : n.drunk ? 150 + Math.random() * 40 : (n.voice ??= Math.random() < 0.5 ? 170 + Math.random() * 50 : 290 + Math.random() * 80);
  const dur = n.drunk ? 0.9 : n.zombie ? 1.1 : 0.55 + Math.random() * 0.25;
  const o = ac.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0 * (n.drunk || n.zombie ? 1 : 1.25), t);
  o.frequency.linearRampToValueAtTime(f0 * (n.drunk ? 0.7 : 1.45), t + dur * 0.3);
  o.frequency.exponentialRampToValueAtTime(f0 * (n.drunk ? 0.5 : 0.8), t + dur);
  const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = n.drunk ? 5 : 8 + Math.random() * 3; vg.gain.value = f0 * (n.zombie ? 0.12 : 0.05);
  vib.connect(vg); vg.connect(o.frequency);
  const out = ac.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(vol, t + 0.04);
  out.gain.setValueAtTime(vol, t + dur * 0.6); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const formants = n.zombie ? [[400, 5], [900, 6]] : n.drunk ? [[600, 5], [1000, 6]] : [[850, 4], [1250, 5], [2800, 7]];   // "aaa" / "uuo"
  for (const [fr, q] of formants) { const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr * (n.kid ? 1.25 : 1); bp.Q.value = q; o.connect(bp); bp.connect(out); }
  out.connect(master);
  o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
  screams++; setTimeout(() => screams--, dur * 1000);
}

// ---------------------------------------------------------------- destruction: buildings, explosions, shells
const PROTECTED_LB = new Set(['Szkoła Podstawowa', 'Przedszkole', 'Kościół', 'Kaplica', 'Grzechu Serwis']);
const PROTECTED_K = new Set(['airport', 'hangar', 'school', 'kindergarten', 'church', 'chapel', 'workshop', 'fishery', 'karting']);
const isProtected = b => b.wreck || b.haunted || b.gunshop || b.mfc || PROTECTED_LB.has(b.lb) || PROTECTED_K.has(b.k);
const shells = [], fx = [], decals = [];
let lastSmash = -1e9;
function buildingHit(x, y, r) {          // first building (not rubble) touched by this circle
  for (const b of bGrid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || []) {
    if (b.destroyed || x + r < b.bb[0] || x - r > b.bb[2] || y + r < b.bb[1] || y - r > b.bb[3]) continue;
    if (inPoly(b.p, x, y)) return b;
    for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) { const [qx, qy] = closestOnSeg(x, y, b.p[j], b.p[j + 1], b.p[i], b.p[i + 1]); if (Math.hypot(qx - x, qy - y) < r) return b; }
  }
  return null;
}
function destroyBuilding(b, byPlayer) {
  if (b.destroyed || isProtected(b) || !b.roof) return false;
  b.destroyed = true; lastSmash = clock;
  if (!b.rubble) { const ch = [], A = (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]), n = Math.max(8, Math.min(70, A / 5));
    for (let i = 0, t = 0; i < n && t < 600; t++) { const x = b.bb[0] + Math.random() * (b.bb[2] - b.bb[0]), y = b.bb[1] + Math.random() * (b.bb[3] - b.bb[1]);
      if (!inPoly(b.p, x, y)) continue; i++;
      ch.push([x, y, 0.4 + Math.random() * 1.6, 0.3 + Math.random() * 1.0, Math.random() * 3.14, Math.random() < 0.45 ? (b.roof.col || '#8a4a32') : ['#9a948a', '#b8b0a2', '#6e675d', '#c9c0b0'][i % 4]]); }
    b.rubble = ch; }
  const [cx, cy] = b.roof.cx;
  for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = Math.random() * 4;
    fx.push({x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, t: 0, T: 1.5 + Math.random() * 1.5, r0: 1.5, r1: 4.5, col: '150,140,125', a: 0.35}); }
  boom(cx, cy, 0.7);
  if (byPlayer) addScore(500 * prog.mult, cx, cy, 'Budynek');
  return true;
}
function drawRubble(b) {
  ctx.fillStyle = '#7d766b'; ctx.fill(b.path);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill(b.path);
  for (const [x, y, w, h, a, col] of b.rubble) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = col; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-w / 2, h / 2 - 0.12, w, 0.12); ctx.restore(); }
}
let boomAt = 0;
function boom(x, y, size) {
  const d = Math.hypot(x - cam.x, y - cam.y); cam.shake = Math.max(cam.shake, Math.min(1.6, size * 1.5 * Math.max(0, 1 - d / 120)));
  if (!ac || !sound || ac.currentTime - boomAt < 0.06) return; boomAt = ac.currentTime;
  const vol = Math.min(0.7, size * 0.6) * Math.max(0.05, 1 - d / 200); if (vol < 0.02) return;
  const len = 0.5 + size * 0.7, n = ac.createBufferSource(), b = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), dd = b.getChannelData(0);
  for (let i = 0; i < dd.length; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / dd.length) ** 2.2;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260 + 300 / (1 + size);
  const g = ac.createGain(); g.gain.value = vol; n.buffer = b; n.connect(f); f.connect(g); g.connect(master); n.start();
}
function explode(x, y, R, owner, byPlayer) {
  if (!BUNK.lau.includes(owner)) bunkExplode(x, y, R); mbExplode(x, y, R);
  boom(x, y, R / 6); noise(x, y, 40 + R * 5);
  fx.push({x, y, vx: 0, vy: 0, t: 0, T: 0.25, r0: R * 0.5, r1: R * 1.1, col: '255,240,190', a: 0.95, add: true});
  for (let i = 0; i < 8 + R; i++) { const a = Math.random() * 6.28, s = Math.random() * R * 1.4;
    fx.push({x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, T: 0.5 + Math.random() * 0.5, r0: R * 0.25, r1: R * 0.45, col: Math.random() < 0.5 ? '255,150,40' : '255,90,20', a: 0.9, add: true});
    if (i % 2) fx.push({x, y, vx: Math.cos(a) * s * 0.5, vy: Math.sin(a) * s * 0.5, t: -0.2, T: 1.8 + Math.random() * 1.5, r0: R * 0.2, r1: R * 0.6, col: '60,58,55', a: 0.28}); }
  decals.push({x, y, r: R * 0.45, a: Math.random() * 6.28}); if (decals.length > 90) decals.shift();
  // buildings
  const seen = new Set();
  for (let gx = Math.floor((x - R) / CELL); gx <= Math.floor((x + R) / CELL); gx++) for (let gy = Math.floor((y - R) / CELL); gy <= Math.floor((y + R) / CELL); gy++)
    for (const b of bGrid.get(key(gx, gy)) || []) { if (seen.has(b) || b.destroyed) continue; seen.add(b);
      if (buildingHit(x, y, R * 0.6) === b || inPoly(b.p, x, y)) destroyBuilding(b, byPlayer);
      else { let hit = false; for (let i = 0, j = b.p.length - 2; i < b.p.length && !hit; j = i, i += 2) { const [qx, qy] = closestOnSeg(x, y, b.p[j], b.p[j + 1], b.p[i], b.p[i + 1]); hit = Math.hypot(qx - x, qy - y) < R * 0.6; }
        if (hit) destroyBuilding(b, byPlayer); } }
  // vehicles
  for (const c of cars) { if (c === owner || (K(c).fly && c.alt > 0.3)) continue; const d = Math.hypot(c.x - x, c.y - y); if (d > R + K(c).R) continue;
    const wasDead = c.dead; damage(c, 60 + 260 * Math.max(0, 1 - d / (R + 1)));
    const ux = (c.x - x) / (d || 1), uy = (c.y - y) / (d || 1), push = 12 * Math.max(0, 1 - d / R) / (K(c).mass || 1); c.vx += ux * push; c.vy += uy * push;
    if (c.dead && !wasDead && byPlayer && c !== player.car) { addScore(300 * prog.mult, c.x, c.y, 'Auto'); onCarKill(c); } }
  explodeMonsters(x, y, R, byPlayer);
  // people: knocked over (children always get away)
  const knock = n => { if (n.gone) return; const d = Math.hypot(n.x - x, n.y - y); if (d > R * 0.85) return;
    const ux = (n.x - x) / (d || 1), uy = (n.y - y) / (d || 1);
    if (n.kid) { n.panic = 3; n.fleeH = Math.atan2(uy, ux); return; }
    if (!(n.down > 0)) scream(n); n.down = 4.5; n.vx = ux * 9; n.vy = uy * 9; };
  for (const n of npcs) knock(n); for (const n of locals) knock(n);
  for (const r of riders) if (!r.gone && Math.hypot(r.x - x, r.y - y) < R * 0.85 && !(r.down > 0)) { knock(r); r.down = 3.5; r.fall = r.h + 1.3; if (byPlayer && !r.scored) { r.scored = true; addScore((r.kind === 'scooter' ? 3000 : 2000) * prog.mult, r.x, r.y, r.kind === 'scooter' ? 'Hulajnoga' : 'Rowerzysta'); stat('riders'); } }
  if (player.mode === 'foot' && Math.hypot(ped.x - x, ped.y - y) < R * 0.85) { const d = Math.hypot(ped.x - x, ped.y - y) || 1; scream(ped); ped.down = 2.5; ped.vx = (ped.x - x) / d * 8; ped.vy = (ped.y - y) / d * 8; }
  for (const p of postsNear(x, y)) if (!p.booth && !p.statue && !p.hauntSign && Math.hypot(p.x - x, p.y - y) < R * 0.6) { if (p.lamp && !p.broken) { p.broken = true; p.fall = Math.atan2(p.y - y, p.x - x); } else if (p.tree) { p.broken = p.gone = true; } }
}
const GUNS = {
  cannon:   {speed: 75, range: 95, R: 6.5, reload: 1.1, muzzle: 3.0},
  rocket:   {speed: 60, range: 120, R: 4.8, reload: 0.4, muzzle: 2.0},
  howitzer: {speed: 0, range: 80, R: 10, reload: 2.3, muzzle: 4.2, lob: 1.7},
  bomb:     {speed: 0, range: 22, R: 11, reload: 0.55, muzzle: 0, lob: 1.1},
  mgj:      {speed: 120, range: 70, R: 1.2, reload: 0.09, muzzle: 2.6},
  nuke:     {speed: 0, range: 30, R: 30, reload: 30, muzzle: 0, lob: 2.6},
};
function fire(c) {
  const g = K(c).bombR ? {...GUNS[K(c).gun], R: K(c).bombR} : GUNS[K(c).gun], fx0 = Math.cos(c.h), fy0 = Math.sin(c.h);
  if (isMine(c) && (noFireZone(c.x, c.y) || noFireZone(c.x + fx0 * (g.range || 40) * 0.6, c.y + fy0 * (g.range || 40) * 0.6))) { c.reload = 0.6; hint('Tu są dzieci – tu się nie strzela', 1.5); return; }
  if (K(c).gun === 'mgj') { fireMG(c); c.reload = 0.08; return; }
  if (K(c).gun === 'bomb' || K(c).gun === 'nuke') { c.reload = K(c).bombReload || g.reload;
    if (K(c).gun === 'nuke' && noFireZone(c.x + c.vx * g.lob * 0.9, c.y + c.vy * g.lob * 0.9)) { c.reload = 0.6; hint('Tu są dzieci – tu się nie zrzuca', 1.5); return; }
    if (K(c).gun === 'nuke') banner('☢ BOMBA ZRZUCONA', 'Uciekaj jak najdalej!', 2.4, '#ffcf1a'); const v = Math.hypot(c.vx, c.vy), dl = K(c).bombReload ? 0.35 : 0.9, tx = c.x + c.vx * g.lob * dl, ty = c.y + c.vy * g.lob * dl;
    shells.push({x: c.x, y: c.y, x0: c.x, y0: c.y, tx, ty, T: g.lob, t: 0, g, owner: c, mine: true, gun: K(c).gun}); beep(300, 0.25, 'sine', 0.04); beep(160, 0.4, 'sine', 0.03, 0.2); noise(c.x, c.y, 60); return; }
  c.reload = g.reload; c.recoil = 1; if (isMine(c)) noise(c.x, c.y, 45);
  let sx = c.x + fx0 * g.muzzle, sy = c.y + fy0 * g.muzzle;
  if (K(c).gun === 'rocket') { c.side = -(c.side || 1); sx += -fy0 * c.side * 1.1; sy += fx0 * c.side * 1.1; }
  const s = {x: sx, y: sy, x0: sx, y0: sy, vx: fx0 * g.speed + c.vx, vy: fy0 * g.speed + c.vy, t: 0, g, owner: c, mine: isMine(c), gun: K(c).gun};
  if (g.lob) { s.tx = c.x + fx0 * g.range; s.ty = c.y + fy0 * g.range; s.T = g.lob; }
  shells.push(s);
  fx.push({x: sx + fx0, y: sy + fy0, vx: fx0 * 4, vy: fy0 * 4, t: 0, T: 0.12, r0: 0.8, r1: 1.8, col: '255,230,150', a: 1, add: true});
  for (let i = 0; i < 4; i++) fx.push({x: sx, y: sy, vx: fx0 * 3 + (Math.random() - .5) * 3, vy: fy0 * 3 + (Math.random() - .5) * 3, t: 0, T: 1.2, r0: 0.6, r1: 2.2, col: '190,190,185', a: 0.45});
  if (ac && sound) { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 0.35, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = K(c).gun === 'rocket' ? 1800 : 600;
    const gg = ac.createGain(); gg.gain.value = 0.35; n.buffer = b; n.connect(f); f.connect(gg); gg.connect(master); n.start(); }
}
// ---- the atomic bomb (B-52): a flash, a mushroom cloud and a blast wave that flattens every building that can fall
// (school, kindergarten, church, chapel, Grzechu and the other protected places stand; children always get away)
const nukeS = {on: false, x: 0, y: 0, r: 0, t: 0, list: [], flash: 0};
function nuke(x, y) {
  Object.assign(nukeS, {on: true, x, y, r: 0, t: 0, flash: 1, t0: performance.now()});
  nukeS.list = buildings.filter(b => !b.destroyed && !isProtected(b) && b.roof).map(b => [b, Math.hypot(b.roof.cx[0] - x, b.roof.cx[1] - y)]).sort((a, b) => a[1] - b[1]);
  explode(x, y, 30, null, true); cam.shake = 3;
  for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, sp = 4 + Math.random() * 22;
    fx.push({x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: -Math.random() * 0.4, T: 4 + Math.random() * 5, r0: 8, r1: 26 + Math.random() * 14, col: i % 3 ? '120,110,100' : '255,140,40', a: 0.4, add: i % 3 === 0}); }
  if (ac && sound) { const len = 4, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 1.5;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140; const gg = ac.createGain(); gg.gain.value = 1.2; n.buffer = b; n.connect(f); f.connect(gg); gg.connect(master); n.start(); }
  banner('☢ WYBUCH ATOMOWY', 'Fala uderzeniowa przechodzi przez całą wieś – niszczy budynki i wszystkie auta!', 4, '#ff5a1a');
}
function stepNuke(dt) {
  if (!nukeS.on) return; const N = nukeS; N.t += dt; N.r += dt * 450; N.flash = Math.max(0, N.flash - dt * 0.45);
  let n = 0; while (N.list.length && N.list[0][1] < N.r && n < 25) { destroyBuilding(N.list.shift()[0], true); n++; }
  const knock = p => { if (p.gone || p.down > 0) return; const d = Math.hypot(p.x - N.x, p.y - N.y); if (d > N.r || d < N.r - 30) return;
    if (p.kid) { p.panic = 3; return; } p.down = 4.5; const u = Math.atan2(p.y - N.y, p.x - N.x); p.vx = Math.cos(u) * 6; p.vy = Math.sin(u) * 6; };
  for (const p of npcs) knock(p); for (const p of locals) knock(p); for (const p of drunks) knock(p);
  for (const c of cars) { if (c.nuked === N.t0 || (K(c).fly && c.alt > 0.3)) continue; const d = Math.hypot(c.x - N.x, c.y - N.y); if (d < N.r) { c.nuked = N.t0; damage(c, 1e6); } }
  if (Math.hypot(actor().x - N.x, actor().y - N.y) < N.r) cam.shake = Math.max(cam.shake, 0.6);
  if (!N.list.length && N.r > 2500) N.on = false;
}
function drawNukeFlash() {
  if (nukeS.flash <= 0) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgba(255,250,235,${Math.min(1, nukeS.flash * 1.4)})`; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
}
function stepShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i]; s.t += dt; let hit = false;
    if (s.T) {                                          // howitzer: lobbed, lands at the target
      const f = Math.min(1, s.t / s.T); s.x = s.x0 + (s.tx - s.x0) * f; s.y = s.y0 + (s.ty - s.y0) * f; s.h = Math.sin(f * Math.PI);
      if (f >= 1) hit = true;
    } else {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.gun === 'rocket' && Math.random() < 0.6) fx.push({x: s.x, y: s.y, vx: 0, vy: 0, t: 0, T: 0.8, r0: 0.3, r1: 1.2, col: '220,220,215', a: 0.5});
      if (Math.hypot(s.x - s.x0, s.y - s.y0) > s.g.range) hit = true;
      else if (s.owner.alt > 0.3 ? false : buildingHit(s.x, s.y, 0.3)) hit = true;
      else if (s.owner.alt > 0.3 && Math.hypot(s.x - s.x0, s.y - s.y0) > 12 && buildingHit(s.x, s.y, 0.3)) hit = true;
      else { for (const c of cars) if (c !== s.owner && !(K(c).fly && c.alt > 0.3) && Math.hypot(c.x - s.x, c.y - s.y) < K(c).R + 0.4) { hit = true; break; }
        if (!hit) for (const n of npcs) if (!n.down && Math.hypot(n.x - s.x, n.y - s.y) < 0.8) { hit = true; break; }
        if (!hit) for (const n of locals) if (!n.down && !n.gone && !n.kid && Math.hypot(n.x - s.x, n.y - s.y) < 0.8) { hit = true; break; }
        if (!hit && s.x < P.minX || s.x > P.maxX || s.y < P.minY || s.y > P.maxY) hit = true; }
    }
    if (hit) { shells.splice(i, 1); if (s.army) { explode(s.x, s.y, 4, s.owner, false); const a = actor(); if (Math.hypot(a.x - s.x, a.y - s.y) < 5) (s.bunk ? bunkerHitPlayer : armyHitPlayer)(player.mode === 'car' ? 45 : 30); } else if (s.gun === 'nuke') nuke(s.x, s.y); else explode(s.x, s.y, s.g.R, s.owner, s.mine); }
  }
  for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.t += dt; if (p.t >= p.T) { fx.splice(i, 1); continue; }
    if (p.t > 0) { p.x += p.vx * dt; p.y += p.vy * dt; const k = Math.exp(-dt * 2.5); p.vx *= k; p.vy *= k; } }
  if (fx.length > 500) fx.splice(0, fx.length - 500);
}
function drawDecals(vis) {
  for (const d of decals) { if (!vis([d.x - d.r, d.y - d.r, d.x + d.r, d.y + d.r])) continue;
    ctx.fillStyle = d.slime ? 'rgba(90,170,40,.6)' : 'rgba(25,22,18,.55)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.8, d.a, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(25,22,18,.18)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 1.5, d.r * 1.2, d.a, 0, 7); ctx.fill(); }
}
function drawShellsFx(visP) {
  for (const s of shells) { if (!visP(s.x, s.y)) continue;
    if (s.T) { const r = 0.35 + s.h * 0.5; ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(s.x + s.h * 6, s.y + s.h * 7, 0.35, 0, 7); ctx.fill();
      ctx.fillStyle = '#2a2a28'; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill(); continue; }
    const a = Math.atan2(s.vy, s.vx); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a);
    ctx.fillStyle = s.gun === 'rocket' ? '#e8e8e0' : '#ffd23a'; ctx.fillRect(-0.7, -0.12, 1.4, 0.24); ctx.fillStyle = 'rgba(255,200,80,.5)'; ctx.fillRect(-2.2, -0.08, 1.5, 0.16); ctx.restore(); }
  for (const p of fx) { if (p.t < 0 || !visP(p.x, p.y)) continue; const f = p.t / p.T;
    if (p.add) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${p.col},${p.a * (1 - f)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * f, 0, 7); ctx.fill();
    if (p.add) ctx.globalCompositeOperation = 'source-over'; }
}

// ---------------------------------------------------------------- the gun shop at Leśna 33 and hand weapons for walking
const ARMS = [
  {k: 'pistol',  name: 'Pistolet',      desc: 'celny, 30 naboi',                 cost: 8000,  ammo: 30, ammoCost: 2000,  per: 30, reload: 0.32, dmg: 14, pellets: 1, spread: 0.025, range: 55},
  {k: 'shotgun', name: 'Strzelba',      desc: 'śrut z bliska, 16 naboi',          cost: 20000, ammo: 16, ammoCost: 4000,  per: 16, reload: 0.85, dmg: 10, pellets: 7, spread: 0.16, range: 30},
  {k: 'smg',     name: 'Pistolet maszynowy', desc: 'seria, trzymaj spust, 120 naboi', cost: 35000, ammo: 120, ammoCost: 6000, per: 120, reload: 0.085, dmg: 7, pellets: 1, spread: 0.07, range: 45},
  {k: 'grenade', name: 'Granatnik',     desc: 'wybucha, rozwala auta i domy, 8 granatów', cost: 80000, ammo: 8, ammoCost: 15000, per: 8, reload: 1.1, lob: true},
  {k: 'rpg',     name: 'RPG-7',         desc: 'rakieta prosto przed siebie', cost: 300000, ammo: 6, ammoCost: 60000, per: 6, reload: 1.4, rocket: true, bm: true},
  {k: 'dynamite', name: 'Dynamit',      desc: 'laska dynamitu, ogromny wybuch', cost: 200000, ammo: 5, ammoCost: 80000, per: 5, reload: 1.2, lob: true, g: 'dynamite', bm: true},
];
const ARM = k => ARMS.find(a => a.k === k);
const ammoPrice = a => Math.round(a.ammoCost * (1 - (prog.ammoDisc || 0)) / 100) * 100;
GUNS.grenade = {speed: 0, range: 34, R: 5.5, reload: 1.1, muzzle: 0.8, lob: 0.85};
GUNS.dynamite = {speed: 0, range: 22, R: 13, reload: 1.2, muzzle: 0.8, lob: 1.3};
GUNS.ratte = {speed: 80, range: 150, R: 12, reload: 2.2, muzzle: 15};
const bullets = [];
const gunShop = {b: null, door: null, sign: null, open: false, armed: true};
let fireCD = 0, shotKey = 0;
function pressShot() { if (shotKey) return; if (fireCD <= 0 && player.mode === 'foot') { shootArm(); shotKey = 2; } else shotKey = 1; }
function setupGunShop() {
  let best = null, bd = 1e9;
  for (const b of buildings) { const [x, y] = b.roof.cx, d = Math.hypot(x - 196, y - 555); if (d < bd) { bd = d; best = b; } }
  if (!best || bd > 12) return;
  gunShop.b = best; best.gunshop = true;
  const [hx, hy] = best.roof.cx, rp = nearestRoadPoint(hx, hy), dx = hx - rp.x, dy = hy - rp.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  // the door: where the line from the road meets the wall, one step outside
  let t = 0; while (t < d && !inPoly(best.p, rp.x + ux * t, rp.y + uy * t)) t += 0.25;
  gunShop.door = {x: rp.x + ux * (t - 1.3), y: rp.y + uy * (t - 1.3)};
  const off = rp.s.r.w / 2 + 1.5, along = 3.2, tx = -uy, ty = ux;
  gunShop.sign = {x: rp.x + ux * off + tx * along, y: rp.y + uy * off + ty * along, a: -0.06};     // readable, facing the street
  addPost({x: gunShop.sign.x, y: gunShop.sign.y, r: 0.22, hauntSign: true});
  labels.push({x: hx, y: hy, text: 'Broń – Leśna 33', k: 'gunshop', color: '#ff8a3a'});
  prog.arms ??= {}; prog.armSel ??= null;
}
let gunSignImg = null;
document.fonts?.ready.then(() => { gunSignImg = null; });
function makeGunSign() {
  const c = document.createElement('canvas'), S = 40; c.width = 4.2 * S; c.height = 1.3 * S;
  const g = c.getContext('2d'); g.scale(S, S);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0.15, 0.2, 4.0, 1.05);
  g.fillStyle = '#1d1f22'; g.beginPath(); g.roundRect(0.05, 0.05, 4.0, 1.05, 0.12); g.fill();
  g.strokeStyle = '#ff8a3a'; g.lineWidth = 0.07; g.beginPath(); g.roundRect(0.13, 0.13, 3.84, 0.89, 0.08); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '0.5px "Russo One", sans-serif';
  g.fillStyle = '#ff8a3a'; g.fillText('BROŃ', 2.05, 0.44);
  g.font = '700 0.26px Barlow, sans-serif'; g.fillStyle = '#e8e4da'; g.fillText('LEŚNA 33 · ZA PUNKTY', 2.05, 0.82);
  return c;
}
function drawGunShop(visP) {
  const s = gunShop.sign;
  if (s && visP(s.x, s.y)) {
    gunSignImg ??= makeGunSign();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(s.x + 0.15, s.y + 0.2, 0.25, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a2d31'; ctx.beginPath(); ctx.arc(s.x, s.y, 0.2, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(s.x, s.y - 0.4); ctx.rotate(s.a); ctx.drawImage(gunSignImg, -2.1, -0.65, 4.2, 1.3); ctx.restore();
  }
  const dr = gunShop.door;
  if (dr && player.mode === 'foot' && visP(dr.x, dr.y)) { const now = performance.now() / 1000;
    ctx.strokeStyle = 'rgba(255,138,58,.95)'; ctx.lineWidth = 0.18; ctx.setLineDash([0.6, 0.45]); ctx.lineDashOffset = -now;
    ctx.beginPath(); ctx.arc(dr.x, dr.y, 1.2 + Math.sin(now * 4) * 0.1, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
const nearGunShop = () => gunShop.door && player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - gunShop.door.x, ped.y - gunShop.door.y) < 8;
function openGunShop() { unlockMouse(); gunShop.open = true; renderGunShop(); $('shop').hidden = false; beep(520, 0.1); beep(780, 0.12, 'square', 0.05, 0.1); }
function closeGunShop() { gunShop.open = false; $('shop').hidden = true; }
function renderGunShop() {
  const el = $('shop'); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'shead';
  h.innerHTML = '<b style="color:#ff8a3a">BROŃ · LEŚNA 33</b><span></span><button class="sx" aria-label="Wyjdź ze sklepu">Wyjdź ✕</button>';
  h.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; h.querySelector('.sx').onclick = closeGunShop; el.append(h);
  const note = document.createElement('div'); note.className = 'srow';
  note.innerHTML = `<small>Broń działa pieszo. ${isTouch ? 'Przycisk STRZAŁ strzela, BROŃ zmienia broń.' : 'Ctrl albo X strzela, Q zmienia broń.'} Przy szkole i przedszkolu się nie strzela.</small>`; el.append(note);
  for (const a of ARMS) { if (a.bm) continue;
    const have = prog.arms[a.k] != null, r = document.createElement('div'); r.className = 'srow';
    const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>';
    l.querySelector('b').textContent = a.name + (have ? ` · ${prog.arms[a.k]} szt.` : '');
    l.querySelector('small').textContent = have ? 'dokup amunicję: +' + a.per : a.desc;
    const cost = have ? ammoPrice(a) : a.cost, bt = document.createElement('button');
    bt.textContent = (have ? 'Amunicja' : 'Kup') + ' · ' + fmt(cost); bt.disabled = prog.score < cost;
    bt.onclick = () => buyArm(a.k); r.append(l, bt); el.append(r);
  }
}
function buyArm(k) {
  const a = ARM(k), have = prog.arms[k] != null, cost = have ? ammoPrice(a) : a.cost;
  if (prog.score < cost) return;
  prog.score -= cost; prog.arms[k] = (prog.arms[k] | 0) + (have ? a.per : a.ammo); prog.armSel = k; prog.holster = false; saveProgress();
  hint(have ? 'Amunicja: ' + a.name : 'Kupione: ' + a.name, 1.8); beep(990, 0.08); beep(1320, 0.1, 'square', 0.05, 0.08);
  renderGunShop(); updateWeapHud();
}
function stepGunShop() {
  if (!gunShop.door) return;
  if (gunShop.open) { if (!nearGunShop()) closeGunShop(); return; }
  if (nearGunShop() && hintTimer <= 0) hint(isTouch ? 'Sklep z bronią – naciśnij WEJDŹ' : 'E – wejdź do sklepu z bronią', 0.5);
}
function cycleArm() {
  const own = ARMS.filter(a => prog.arms?.[a.k] != null);
  if (!own.length) { hint('Nie masz broni – kup ją na Leśnej 33', 2); return; }
  const i = own.findIndex(a => a.k === prog.armSel); prog.armSel = own[(i + 1) % own.length].k;
  prog.holster = false; hint(ARM(prog.armSel).name, 1); updateWeapHud(); beep(700, 0.05); closeArmPick();
}
function toggleHolster() {               // L: put the gun away or take it out again
  const own = ARMS.filter(a => prog.arms?.[a.k] != null);
  if (!own.length) { hint('Nie masz broni – kup ją na Leśnej 33', 2); return; }
  if (!prog.armSel || prog.arms[prog.armSel] == null) prog.armSel = own[0].k;
  prog.holster = !prog.holster; hint(prog.holster ? 'Broń schowana' : ARM(prog.armSel).name + ' w ręku', 1.2);
  beep(prog.holster ? 420 : 700, 0.06); updateWeapHud(); saveProgress(); closeArmPick();
}
function selectArm(k) { prog.armSel = k; prog.holster = false; updateWeapHud(); saveProgress(); beep(700, 0.05); hint(ARM(k).name + ' w ręku', 1); closeArmPick(); }
function closeArmPick() { const el = $('armpick'); if (el) el.hidden = true; }
function openArmPick() {                 // phone: tap the gun icon to choose a weapon or put it away
  const el = $('armpick'), own = ARMS.filter(a => prog.arms?.[a.k] != null);
  if (!own.length) { hint('Nie masz broni – kup ją na Leśnej 33', 2); return; }
  if (!el.hidden) { closeArmPick(); return; }
  el.innerHTML = '';
  for (const a of own) { const b = document.createElement('button'); b.textContent = a.name + ' · ' + prog.arms[a.k];
    if (a.k === prog.armSel && !prog.holster) b.className = 'on'; b.onclick = () => selectArm(a.k); el.append(b); }
  const h = document.createElement('button'); h.textContent = prog.holster ? 'Broń schowana ✓' : 'Schowaj broń'; h.className = 'hol' + (prog.holster ? ' on' : '');
  h.onclick = () => { if (!prog.holster) toggleHolster(); else closeArmPick(); }; el.append(h); el.hidden = false;
}
// no shooting by the school and the kindergarten, nor anywhere near children
function noFireZone(x, y) {
  for (const b of buildings) if ((b.lb === 'Szkoła Podstawowa' || b.lb === 'Przedszkole') && Math.hypot(b.roof.cx[0] - x, b.roof.cx[1] - y) < 75) return true;
  for (const n of locals) if (n.kid && !n.gone && Math.hypot(n.x - x, n.y - y) < 22) return true;
  return false;
}
function aimDir() {                       // gentle auto-aim: the nearest target in front of you
  let best = null, bs = 1e9; const h = ped.h, rng = ARM(prog.armSel).range || 34;
  const consider = (x, y, w) => { const dx = x - ped.x, dy = y - ped.y, d = Math.hypot(dx, dy); if (d < 1 || d > rng) return;
    const da = Math.abs(angDiff(Math.atan2(dy, dx), h)); if (da > 0.35) return; const s = d * (1 + da * 3) * w; if (s < bs) { bs = s; best = Math.atan2(dy, dx); } };
  for (const m of monsters) if (!m.dead && m.wait <= 0) consider(m.x, m.y, 0.6);
  for (const c of cars) if (!c.dead && c !== player.last && !(K(c).fly && c.alt > 0.3)) consider(c.x, c.y, 1);
  for (const n of npcs) if (!(n.down > 0)) consider(n.x, n.y, 1.2);
  return best ?? h;
}
function shootArm() {
  if (!running || player.mode !== 'foot' || ped.down > 0 || gunShop.open) return;
  if (pbPlayerShot()) { fireCD = 0.16; return; }
  if (prog.holster && prog.armSel) { hint(isTouch ? 'Broń schowana – dotknij ikonki broni' : 'Broń schowana – wciśnij L', 1.5); fireCD = 0.4; return; }
  const k = prog.armSel, a = k && ARM(k);
  if (!a || !prog.arms[k]) { if (!a) hint('Nie masz broni – kup ją na Leśnej 33', 1.5); else { hint('Brak amunicji – dokup na Leśnej 33', 1.5); beep(220, 0.05); } fireCD = 0.4; return; }
  if (noFireZone(ped.x, ped.y)) { hint('Tu są dzieci – tu się nie strzela', 1.5); fireCD = 0.6; return; }
  prog.arms[k]--; fireCD = a.reload; updateWeapHud(); stat('shots');
  const h = aimDir(); ped.h = h; ped.shotT = performance.now();
  const mx = ped.x + Math.cos(h) * 0.9, my = ped.y + Math.sin(h) * 0.9;
  if (a.rocket) { const g = GUNS.rocket; shells.push({x: mx, y: my, x0: mx, y0: my, vx: Math.cos(h) * g.speed, vy: Math.sin(h) * g.speed, t: 0, g, owner: ped, mine: true, gun: 'rocket'}); gunSound(0.35, 900); }
  else if (a.lob) {
    const g = GUNS[a.g || 'grenade']; if (noFireZone(ped.x + Math.cos(h) * g.range, ped.y + Math.sin(h) * g.range)) { prog.arms[k]++; hint('Tu są dzieci – tu się nie rzuca', 1.5); return; }
    shells.push({x: mx, y: my, x0: mx, y0: my, tx: ped.x + Math.cos(h) * g.range, ty: ped.y + Math.sin(h) * g.range, T: g.lob, t: 0, g, owner: ped, mine: true, gun: a.g || 'grenade'});
    gunSound(0.25, 500);
  } else {
    for (let i = 0; i < a.pellets; i++) { const hh = h + (Math.random() - 0.5) * 2 * a.spread, sp = 140;
      bullets.push({x: mx, y: my, x0: mx, y0: my, vx: Math.cos(hh) * sp, vy: Math.sin(hh) * sp, dmg: a.dmg, range: a.range * (0.85 + Math.random() * 0.3), t: 0}); }
    gunSound(k === 'shotgun' ? 0.22 : 0.09, k === 'shotgun' ? 1400 : 2600);
  }
  fx.push({x: mx, y: my, vx: 0, vy: 0, t: 0, T: 0.07, r0: 0.35, r1: 0.7, col: '255,220,120', a: 1, add: true});
  noise(ped.x, ped.y, a.lob ? 20 : 45);
  if (saveT <= 0) { saveT = 3; saveProgress(); }
}
let saveT = 0;
function gunSound(len, freq) {
  if (!ac || !sound) return;
  const n = ac.createBufferSource(), b = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const gg = ac.createGain(); gg.gain.value = 0.3; n.buffer = b; n.connect(f); f.connect(gg); gg.connect(master); n.start();
}
function knockPerson(n, ux, uy) {         // adults fall over and get up again; no points for people
  if (n.kid || n.gone || n.down > 0) return false;
  scream(n); n.down = 3.5; n.vx = ux * 4; n.vy = uy * 4; n.fear = 3; addWantedSeen(0.25, n.x, n.y, n); return true;
}
function stepArms(dt) {
  fireCD -= dt; saveT -= dt;
  if (player.mode === 'foot' && shotKey && fireCD <= 0 && (ARM(prog.armSel || '')?.k === 'smg' || shotKey === 1)) { shootArm(); if (shotKey === 1) shotKey = 2; }
  for (let i = bullets.length - 1; i >= 0; i--) {
    const s = bullets[i], px = s.x, py = s.y; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const ux = s.vx / 140, uy = s.vy / 140; let hit = false;
    // check along the step so fast bullets don't skip things
    for (let f = 0.25; f <= 1 && !hit; f += 0.25) {
      const x = px + (s.x - px) * f, y = py + (s.y - py) * f;
      if (buildingHit(x, y, 0.1)) { hit = true; spark(x, y); break; }
      if (bunkBulletHit(x, y, s.dmg) || mbBulletHit(x, y, s.dmg)) { hit = true; break; }
      for (const m of monsters) if (!m.dead && m.wait <= 0 && Math.hypot(m.x - x, m.y - y) < MONSTER[m.k].R + 0.3) { killMonster(m, true); hit = true; break; }
      if (hit) break;
      for (const c of cars) { if (K(c).fly && c.alt > 0.3) continue; if (Math.abs(c.x - x) > 4 || Math.abs(c.y - y) > 4) continue;
        if (carCircles(c).some(([cx, cy]) => Math.hypot(cx - x, cy - y) < K(c).R)) { const was = c.dead; damage(c, s.dmg); spark(x, y);
          if (c.dead && !was) { explode(c.x, c.y, 4, ped, true); addScore(300 * prog.mult, c.x, c.y, 'Auto'); onCarKill(c); } if (c.police || c.ai) addWantedSeen(0.08, c.x, c.y, c); hit = true; break; } }
      if (hit) break;
      for (const list of [npcs, locals, riders]) { for (const n of list) if (!n.gone && !n.kid && !(n.down > 0) && Math.hypot(n.x - x, n.y - y) < 0.55) { knockPerson(n, ux, uy); if (list === riders) n.fall = n.h + 1.3; hit = true; break; } if (hit) break; }
    }
    if (hit || Math.hypot(s.x - s.x0, s.y - s.y0) > s.range || s.x < P.minX || s.x > P.maxX || s.y < P.minY || s.y > P.maxY) bullets.splice(i, 1);
  }
}
function spark(x, y) { for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; fx.push({x, y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, t: 0, T: 0.18, r0: 0.12, r1: 0.05, col: '255,210,120', a: 1, add: true}); } }
function drawArms(visP) {
  ctx.lineCap = 'round';
  for (const s of bullets) { if (!visP(s.x, s.y)) continue; const l = Math.min(1, s.t * 8) * 2.2;
    ctx.strokeStyle = 'rgba(255,225,140,.85)'; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.moveTo(s.x - s.vx / 140 * l, s.y - s.vy / 140 * l); ctx.lineTo(s.x, s.y); ctx.stroke(); }
}
function drawPedGun() {                   // the weapon in the walker's hands
  const k = prog.armSel; if (!k || prog.holster || player.mode !== 'foot' || ped.down > 0 || prog.arms?.[k] == null) return;
  const L = {pistol: 0.45, shotgun: 1.0, smg: 0.7, grenade: 0.95}[k], W = {pistol: 0.12, shotgun: 0.14, smg: 0.16, grenade: 0.24}[k];
  ctx.save(); ctx.translate(ped.x, ped.y); ctx.rotate(ped.h);
  ctx.fillStyle = '#1a1a1c'; ctx.fillRect(0.35, -W / 2 + 0.05, L, W);
  if (k === 'shotgun' || k === 'grenade') { ctx.fillStyle = '#6b4421'; ctx.fillRect(0.2, -W / 2 + 0.05, 0.35, W); }
  ctx.restore();
}
function updateWeapHud() {
  const el = $('weap'), k = prog.armSel, a = k && ARM(k);
  const show = !!a && player.mode === 'foot' && prog.arms?.[k] != null;
  el.hidden = !show; if (show) el.textContent = prog.holster ? 'Broń schowana (L)' : a.name + ' · ' + prog.arms[k];
  document.body.classList.toggle('armed', !!a && prog.arms?.[k] != null && !prog.holster);
  document.body.classList.toggle('hasarms', ARMS.some(q => prog.arms?.[q.k] != null));
  if (player.mode !== 'foot') closeArmPick();
}

// ================================================================ 0.16: stats, settings, big map, packages, rampages, tougher police, villagers
// ---- settings (kept apart from the save, so "Nowa gra" doesn't reset them)
const SET = Object.assign({vol: 0.8, joy: 1, screams: true, mini: true}, (() => { try { return JSON.parse(localStorage.getItem('ciechow-set') || '{}'); } catch (e) { return {}; } })());
function saveSet() { try { localStorage.setItem('ciechow-set', JSON.stringify(SET)); } catch (e) {} if (master) master.gain.value = SET.vol; }
let master = null;
// ---- statistics and records
const STAT_DEF = [
  ['dist', 'Przejechane', v => (v / 1000).toFixed(1).replace('.', ',') + ' km'],
  ['top', 'Najwyższa prędkość', v => Math.round(v) + ' km/h'],
  ['drift', 'Najdłuższy poślizg', v => Math.round(v) + ' m'],
  ['missions', 'Wykonane misje', v => v],
  ['cars', 'Zniszczone auta', v => v],
  ['monsters', 'Rozjechane i zastrzelone potwory', v => v],
  ['riders', 'Potrąceni rowerzyści i kukiriniarze', v => v],
  ['shots', 'Oddane strzały', v => v],
  ['packages', 'Znalezione paczki', v => v + ' z ' + PKG_N],
  ['rampages', 'Wygrane szały', v => v],
  ['busted', 'Złapany przez policję', v => v + ' razy'],
  ['best', 'Najlepszy wynik', v => fmt(v) + ' pkt'],
];
const ST = () => (prog.stats ??= {});
function stat(k, n = 1) { const s = ST(); s[k] = (s[k] || 0) + n; }
function record(k, v) { const s = ST(); if (v > (s[k] || 0)) { s[k] = v; return true; } return false; }
let driftLen = 0, statSaveT = 5;
function startPoint() {          // a new game starts somewhere random in the village, in the car or next to it
  if (prog.pos) return nearestRoadPoint(prog.pos.car[0], prog.pos.car[1]) || nearestRoadPoint(150, -520);
  const pool = segs.filter(s => s.r.d && TRAFFIC.has(s.r.c) && Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 10);
  for (let k = 0; k < 300; k++) { const s = pool[Math.floor(Math.random() * pool.length)], t = 0.2 + Math.random() * 0.6, x = s.x1 + (s.x2 - s.x1) * t, y = s.y1 + (s.y2 - s.y1) * t;
    if (x < P.minX + 60 || x > P.maxX - 60 || y < P.minY + 60 || y > P.maxY - 60 || !builtUp(x, y)) continue;
    const h = Math.atan2(s.y2 - s.y1, s.x2 - s.x1) + (Math.random() < 0.5 ? Math.PI : 0), nx = -Math.sin(h), ny = Math.cos(h), o = s.r.w / 4;
    return {x: x + nx * o, y: y + ny * o, h, foot: Math.random() < 0.5}; }
  return nearestRoadPoint(150, -520);
}
function stepStats(dt) {
  const s = ST();
  { const c = player.mode === 'car' ? player.car : player.last; if (c && !K(c).bonus && !c.dead) prog.pos = {car: [c.x, c.y, c.h], ped: [ped.x, ped.y, ped.h], mode: player.mode === 'car' && c === player.car ? 'car' : 'foot'}; }
  if (player.mode === 'car' && !player.car.dead) {
    const c = player.car, v = spd(c); s.dist = (s.dist || 0) + v * dt; record('top', v * 3.6);
    const fx = Math.cos(c.h), fy = Math.sin(c.h), lat = Math.abs(-c.vx * fy + c.vy * fx);
    if (lat > 2.6 && v > 6) driftLen += v * dt;
    else if (driftLen > 0) { if (driftLen > 25 && record('drift', driftLen)) hint('Rekord poślizgu: ' + Math.round(driftLen) + ' m!', 1.8); driftLen = 0; }
  } else driftLen = 0;
  record('best', prog.score);
  if ((statSaveT -= dt) <= 0) { statSaveT = 5; saveProgress(); }
}
function onCarKill(c) { stat('cars'); if (ramp.on) rampKill(c); }

// ---- menu panel: statistics + settings; the game pauses while it is open
let menuOpen = false, menuTab = 'stats';
function openMenu(tab = menuTab) { unlockMouse(); menuOpen = true; menuTab = tab; renderMenu(); $('menu').hidden = false; }
function closeMenu() { menuOpen = false; $('menu').hidden = true; saveSet(); }
function renderMenu() {
  const el = $('menu'); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'mhead';
  h.innerHTML = '<button data-t="stats">Statystyki</button><button data-t="set">Ustawienia</button><span></span><button class="mx" aria-label="Zamknij">✕</button>';
  for (const b of h.querySelectorAll('[data-t]')) { b.classList.toggle('on', b.dataset.t === menuTab); b.onclick = () => { menuTab = b.dataset.t; renderMenu(); }; }
  h.querySelector('.mx').onclick = closeMenu; el.append(h);
  if (menuTab === 'stats') {
    const t = document.createElement('div'); t.className = 'stats';
    for (const [k, name, f] of STAT_DEF) { const r = document.createElement('div'); r.innerHTML = '<span></span><b></b>'; r.firstChild.textContent = name; r.lastChild.textContent = f(ST()[k] || 0); t.append(r); }
    el.append(t);
  } else {
    const row = (label, input) => { const r = document.createElement('label'); r.className = 'setr'; const s = document.createElement('span'); s.textContent = label; r.append(s, input); el.append(r); };
    const range = (k, min, max, step) => { const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = SET[k];
      i.oninput = () => { SET[k] = +i.value; saveSet(); }; return i; };
    const check = (k, after) => { const i = document.createElement('input'); i.type = 'checkbox'; i.checked = SET[k]; i.onchange = () => { SET[k] = i.checked; saveSet(); after?.(); }; return i; };
    row('Głośność', range('vol', 0, 1, 0.05));
    row('Czułość gałki (telefon)', range('joy', 0.6, 1.8, 0.1));
    row('Krzyki ludzi', check('screams'));
    SET.tex ??= true; SET.hq ??= !matchMedia('(pointer: coarse)').matches;
    row('3D: tekstury ziemi i dróg', check('tex'));
    SET.orto ??= true; row('3D: prawdziwe zdjęcie lotnicze Ciechowa', check('orto', () => G3 && G3.reground && G3.reground()));
    row('3D: cienie i chmury (wolniejsze; po przeładowaniu)', check('hq'));
    row('Minimapa w rogu', check('mini', () => { miniOn = SET.mini; mini.style.display = miniOn ? '' : 'none'; buildMinimap(); }));
    const n = document.createElement('p'); n.className = 'setn'; n.textContent = 'Ustawienia zapisują się w przeglądarce i zostają po „Nowej grze”.'; el.append(n);
  }
}

// ---- big map: look around and drop your own pin; the arrow then leads to it
let bigOn = false, pin = null, bigView = null;
const big = $('big'), bctx = big.getContext('2d');
const bv = {cx: 0, cy: 0, z: 1}, bptr = new Map(); let bdrag = null, bpinch = null, bsel = null;
const BIG_FILL = {farmland: '#d9d29a', forest: '#3f6b35', residential: '#a9c47f', industrial: '#b4b0a6', water: '#5b95cf', grass: '#8fb86a', meadow: '#a7c77c', cemetery: '#7fa36a', park: '#86b866'};
const KIND_DESC = {airport: 'lotnisko – samoloty cywilne i wojskowe na sprzedaż (E przy terminalu)', hangar: 'hangar lotniska', bikepark: 'bike park pod lasem – hopy i skocznie; Spacja = skok, w powietrzu ←/→ = obrót', karting: 'tor kartingowy – NPC jeżdżą cały czas, wyścig co 5 minut, gokarty do wypożyczenia', fishery: 'przystań wędkarska – darmowa wędka i skup ryb', church: 'kościół – tu kręci się ksiądz', school: 'szkoła – pani dyrektor i dzieci; tu się nie strzela', kindergarten: 'przedszkole – tu się nie strzela', shop: 'sklep – pani kierowniczka, wieczorem pijaczki, w okolicy pani zombi',
  community: 'świetlica – pan sołtys', workshop: 'warsztat – naprawa, lakier i tuning za punkty', gunshop: 'sklep z bronią – wejdź pieszo i wciśnij E', dealer: 'Komis u Franka, Leśna 39 – kradzione wypasione auta i motory za punkty; podejdź pieszo do budki i wciśnij E', haunt: 'nawiedzony dom – czasem wychodzą potwory', pitch: 'boisko', industrial: 'zakład'};
function openBig() { unlockMouse();
  if (bigOn) return closeBig();
  bigOn = true; big.hidden = false; $('bigui').hidden = false; bsel = null; $('biginfo').hidden = true;
  const a = actor(), fit = Math.min(innerWidth / (P.maxX - P.minX), innerHeight / (P.maxY - P.minY));
  bv.cx = a.x; bv.cy = a.y; bv.z = Math.max(fit, isTouch ? 0.9 : 1.1); drawBig();
}
function closeBig() { bigOn = false; big.hidden = true; $('bigui').hidden = true; }
function clampBig() {
  const fit = Math.min(innerWidth / (P.maxX - P.minX), innerHeight / (P.maxY - P.minY)) * 0.9;
  bv.z = Math.max(fit, Math.min(8, bv.z));
  bv.cx = Math.max(P.minX, Math.min(P.maxX, bv.cx)); bv.cy = Math.max(P.minY, Math.min(P.maxY, bv.cy));
}
const bigS = (x, y) => [(x - bv.cx) * bv.z + innerWidth / 2, (y - bv.cy) * bv.z + innerHeight / 2];
const bigW = (sx, sy) => [(sx - innerWidth / 2) / bv.z + bv.cx, (sy - innerHeight / 2) / bv.z + bv.cy];
function bigFeatures() {               // everything you can tap on, in world coordinates
  const f = [];
  const a = actor(); f.push({x: a.x, y: a.y, t: 'Ty', d: player.mode === 'car' ? 'w aucie' : 'pieszo', r: 9});
  const t = missionTarget(); if (t && mission) f.push({x: t[0], y: t[1], t: 'Cel misji', d: mission.title + ' – ' + ((mission.steps[mission.i].alt && mission.steps[mission.i].alt()) || mission.steps[mission.i].text), col: '#ffcf1a', r: 9});
  for (const b of booths) f.push({x: b.x, y: b.y, t: 'Budka telefoniczna (' + DIFF[b.k].name + ')', d: unlocked(b.k) ? (ringing(b) ? 'dzwoni – podejdź pieszo, dostaniesz misję' : 'czeka na następny telefon') : (b.k === 'y' ? 'milczy – zrób najpierw zieloną misję' : 'milczy – zrób najpierw dwie żółte misje'), col: unlocked(b.k) ? DIFF[b.k].col : '#888', r: 7, sq: true});
  for (const r of RAMPS) if (!prog.ramp?.includes(r.id) && !(ramp.on && ramp.r === r)) f.push({x: r.x, y: r.y, t: 'Szał', d: `podejdź pieszo: ${ARM(r.arm).name.toLowerCase()}, zniszcz ${r.need} aut w 60 s`, col: '#ff3b30', r: 7});
  if (bonusVeh && !bonusVeh.dead && player.car !== bonusVeh) f.push({x: bonusVeh.x, y: bonusVeh.y, t: KINDS[bonusVeh.kind].name, d: 'bonusowy pojazd czeka – wsiadaj', col: '#ffcf1a', r: 8});
  for (const c of police) f.push({x: c.x, y: c.y, t: 'Radiowóz', d: 'szuka cię', col: '#3d7bff', r: 6});
  if (pin) f.push({x: pin.x, y: pin.y, t: 'Twoja pinezka', d: (streetOf(pin.x, pin.y) ? 'ul. ' + streetOf(pin.x, pin.y) + ' · ' : '') + 'dotknij „Usuń”, żeby zdjąć', col: '#ff3b5a', r: 10, pin: true});
  for (const l of labels) f.push({x: l.x, y: l.y, t: l.text, d: KIND_DESC[l.k] || (streetOf(l.x, l.y) ? 'ul. ' + streetOf(l.x, l.y) : ''), r: 8, label: l});
  return f;
}
function drawBig() {
  if (!bigOn) return;
  const w = innerWidth, h = innerHeight; if (big.width !== Math.round(w * DPR) || big.height !== Math.round(h * DPR)) { big.width = Math.round(w * DPR); big.height = Math.round(h * DPR); }
  big.style.width = w + 'px'; big.style.height = h + 'px';
  clampBig();
  const g = bctx, z = bv.z;
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#20261b'; g.fillRect(0, 0, w, h);
  g.setTransform(DPR * z, 0, 0, DPR * z, DPR * (w / 2 - bv.cx * z), DPR * (h / 2 - bv.cy * z));
  g.fillStyle = '#9cc072'; g.fillRect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY);
  for (const a of areas) { const c = BIG_FILL[a.k]; if (c) { g.fillStyle = c; g.fill(a.path); } }
  g.lineCap = g.lineJoin = 'round';
  for (const wt of water) { g.strokeStyle = '#3f7fbf'; g.lineWidth = Math.max(wt.w + 1, 2.5 / z); g.stroke(wt.path); }
  for (const r of roads) { if (!r.d) continue; g.strokeStyle = '#1e1e1e'; g.lineWidth = Math.max(r.c === 'track' ? 2.6 : r.w + 1.6, (r.c === 'track' ? 2.5 : 4.5) / z); g.stroke(r.path); }
  for (const r of roads) { if (!r.d) continue; g.strokeStyle = r.c === 'track' ? '#b89a68' : '#f4f1e6'; g.lineWidth = Math.max(r.c === 'track' ? 1.6 : r.w, (r.c === 'track' ? 1.5 : 3) / z); g.stroke(r.path); }
  for (const b of buildings) { g.fillStyle = b.destroyed ? '#8a8378' : b.lb ? '#c9583c' : b.k === 'house' ? '#b8735a' : '#9a8d80'; g.fill(b.path); }
  g.strokeStyle = '#000'; g.lineWidth = 3 / z; g.strokeRect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY);
  // screen space from here: street names, places, icons
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (z > 0.8) { g.font = `600 ${Math.min(15, 9 + z * 2.2)}px Barlow, sans-serif`; g.fillStyle = 'rgba(40,40,40,.85)';
    const seen = [];
    for (const L of streetLabels) { const [sx, sy] = bigS(L.x, L.y); if (sx < -60 || sy < -20 || sx > w + 60 || sy > h + 20) continue;
      if (seen.some(q => q.n === L.n && Math.hypot(q.x - sx, q.y - sy) < 220)) continue; seen.push({n: L.n, x: sx, y: sy});
      g.save(); g.translate(sx, sy); g.rotate(L.a); g.fillText(L.n, 0, 0); g.restore(); } }
  const feats = bigFeatures();
  for (const f of feats) { const [sx, sy] = bigS(f.x, f.y); if (sx < -40 || sy < -40 || sx > w + 40 || sy > h + 40) continue;
    if (f.label) { const ic = MINI_ICON[f.label.k] || (f.label.k === 'gunshop' ? 'B' : f.label.k === 'haunt' ? 'N' : f.label.k === 'dealer' ? 'A' : null);
      g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 9, 0, 7); g.fill(); g.stroke();
      g.font = 'bold 11px sans-serif'; g.fillStyle = f.label.color === '#fff' ? '#000' : shadeHex(f.label.color, 0.6); g.fillText(ic || '•', sx, sy + 0.5);
      if (z > 0.6) { g.font = '700 13px Barlow, sans-serif'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.85)'; g.textAlign = 'left'; g.strokeText(f.t, sx + 13, sy); g.fillStyle = '#fff'; g.fillText(f.t, sx + 13, sy); g.textAlign = 'center'; }
      continue; }
    if (f.t === 'Ty' || f.pin) continue;
    g.fillStyle = f.col; g.strokeStyle = '#000'; g.lineWidth = 2;
    if (f.sq) { g.fillRect(sx - 7, sy - 7, 14, 14); g.strokeRect(sx - 7, sy - 7, 14, 14); } else { g.beginPath(); g.arc(sx, sy, f.r - 1, 0, 7); g.fill(); g.stroke(); }
  }
  if (pin) { const [px, py] = bigS(pin.x, pin.y); g.fillStyle = '#ff3b5a'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px, py); g.arc(px, py - 20, 10, Math.PI * 0.72, Math.PI * 2.28); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py - 20, 4, 0, 7); g.fill(); }
  const a = actor(), [ax, ay] = bigS(a.x, a.y); g.save(); g.translate(ax, ay); g.rotate(player.mode === 'car' ? player.car.h : ped.h);
  g.fillStyle = '#ffcf1a'; g.strokeStyle = '#000'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(14, 0); g.lineTo(-9, -9); g.lineTo(-4, 0); g.lineTo(-9, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
  if (bsel) { const [sx, sy] = bigS(bsel.x, bsel.y); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([4, 3]); g.beginPath(); g.arc(sx, sy, 16, 0, 7); g.stroke(); g.setLineDash([]); }
}
function bigTap(sx, sy) {
  const [x, y] = bigW(sx, sy);
  let best = null, bd = 24;
  for (const f of bigFeatures()) { const [fx, fy] = bigS(f.x, f.y), d = Math.hypot(fx - sx, fy - sy - (f.pin ? 20 : 0)); if (d < bd) { bd = d; best = f; } }
  if (!best) for (const b of buildings) if (x > b.bb[0] && x < b.bb[2] && y > b.bb[1] && y < b.bb[3] && inPoly(b.p, x, y)) {
    const n = streetOf(x, y); best = {x, y, t: b.lb || (b.destroyed ? 'Gruzy' : {house: 'Dom', shed: 'Szopa', farm: 'Zabudowania gospodarcze', garage: 'Garaż', industrial: 'Budynek przemysłowy', apartments: 'Blok'}[b.k] || 'Budynek'), d: n ? 'ul. ' + n : ''}; break; }
  if (!best) { const n = streetOf(x, y), s = surfaceAt(x, y);
    best = {x, y, t: n && nearestRoadPoint(x, y, false) && Math.hypot(nearestRoadPoint(x, y, false).x - x, nearestRoadPoint(x, y, false).y - y) < 12 ? 'ul. ' + n : ({forest: 'Las', field: 'Pole', water: LAKE.n(x, y) < 1.05 ? LAKE.name : 'Rów z wodą', track: 'Droga polna', paved: 'Teren utwardzony'}[s] || 'Łąka'), d: n ? 'najbliższa ulica: ' + n : '', spot: true}; }
  bsel = best; showBigInfo(); drawBig();
}
function showBigInfo() {
  const el = $('biginfo'), f = bsel; if (!f) { el.hidden = true; return; }
  el.hidden = false; el.querySelector('b').textContent = f.t; el.querySelector('span').textContent = f.d || '';
  const d = Math.hypot(f.x - actor().x, f.y - actor().y); el.querySelector('small').textContent = 'odległość: ' + (d > 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m');
  const bt = el.querySelector('button'); bt.textContent = f.pin ? 'Usuń pinezkę' : 'Postaw tu pinezkę';
}
$('bigpin').addEventListener('click', () => { if (!bsel) return;
  if (bsel.pin) { pin = null; bsel = null; hint('Pinezka usunięta', 1.2); }
  else { pin = {x: bsel.x, y: bsel.y}; hint('Pinezka postawiona – strzałka cię poprowadzi', 1.8); beep(880, 0.06); closeBig(); return; }
  showBigInfo(); drawBig(); });
$('bigplus').addEventListener('click', () => { bv.z *= 1.5; drawBig(); });
$('bigminus').addEventListener('click', () => { bv.z /= 1.5; drawBig(); });
$('bigme').addEventListener('click', () => { const a = actor(); bv.cx = a.x; bv.cy = a.y; drawBig(); });
big.addEventListener('wheel', e => { e.preventDefault(); const [wx, wy] = bigW(e.clientX, e.clientY); bv.z *= Math.exp(-e.deltaY * 0.0018); clampBig();
  bv.cx = wx - (e.clientX - innerWidth / 2) / bv.z; bv.cy = wy - (e.clientY - innerHeight / 2) / bv.z; drawBig(); }, {passive: false});
big.addEventListener('pointerdown', e => { bptr.set(e.pointerId, [e.clientX, e.clientY]); try { big.setPointerCapture(e.pointerId); } catch (_) {}
  if (bptr.size === 1) bdrag = {x: e.clientX, y: e.clientY, moved: 0};
  else if (bptr.size === 2) { const [p, q] = [...bptr.values()]; bpinch = {d: Math.hypot(p[0] - q[0], p[1] - q[1]), z: bv.z}; bdrag = null; } });
big.addEventListener('pointermove', e => { if (!bptr.has(e.pointerId)) return; bptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (bpinch && bptr.size >= 2) { const [p, q] = [...bptr.values()]; bv.z = bpinch.z * Math.hypot(p[0] - q[0], p[1] - q[1]) / bpinch.d; drawBig(); return; }
  if (bdrag) { const dx = e.clientX - bdrag.x, dy = e.clientY - bdrag.y; bdrag.moved += Math.abs(dx) + Math.abs(dy); bdrag.x = e.clientX; bdrag.y = e.clientY;
    if (bdrag.moved > 6) { bv.cx -= dx / bv.z; bv.cy -= dy / bv.z; drawBig(); } } });
for (const ev of ['pointerup', 'pointercancel']) big.addEventListener(ev, e => { bptr.delete(e.pointerId);
  if (ev === 'pointerup' && bdrag && bdrag.moved <= 6 && !bpinch) bigTap(e.clientX, e.clientY);
  if (bptr.size < 2) bpinch = null; if (!bptr.size) bdrag = null; });
function stepPin() { if (!pin) return; const a = actor(); if (Math.hypot(a.x - pin.x, a.y - pin.y) < 9) { pin = null; hint('Jesteś na miejscu!', 1.5); beep(990, 0.08); beep(1320, 0.1, 'square', 0.05, 0.08); } }

// ---- 15 hidden packages: each one gives a lasting bonus
const PKG_N = 15, pkgs = [];
function placePackages() {
  let sd = 31337; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const ok = (x, y) => x > P.minX + 30 && x < P.maxX - 30 && y > P.minY + 30 && y < P.maxY - 30 && !collideCircle(x, y, 1) && postFree(x, y, 1)
    && surfaceAt(x, y) !== 'water' && !pkgs.some(p => Math.hypot(p.x - x, p.y - y) < 120) && !pickups.some(p => Math.hypot(p.x - x, p.y - y) < 20);
  const roadD = (x, y) => { const p = nearestRoadPoint(x, y, false); return p ? Math.hypot(p.x - x, p.y - y) : 1e9; };
  // behind barns and sheds (the side away from the road), in the woods, by the ditches
  const sheds = buildings.filter(b => ['shed', 'farm', 'garage'].includes(b.k));
  const spots = [];
  for (let t = 0; t < 400 && spots.length < 7; t++) { const b = sheds[Math.floor(r() * sheds.length)]; if (!b) break;
    const [cx, cy] = b.roof.cx, rp = nearestRoadPoint(cx, cy); if (!rp) continue;
    const dx = cx - rp.x, dy = cy - rp.y, d = Math.hypot(dx, dy) || 1, half = Math.hypot(b.bb[2] - b.bb[0], b.bb[3] - b.bb[1]) / 2 + 2;
    const x = cx + dx / d * half, y = cy + dy / d * half; if (ok(x, y) && roadD(x, y) > 10) { spots.push([x, y, 'za budynkiem']); pkgs.push({x, y}); } }
  for (let t = 0; t < 4000 && pkgs.length < 11; t++) { const x = P.minX + r() * (P.maxX - P.minX), y = P.minY + r() * (P.maxY - P.minY);
    if (surfaceAt(x, y) === 'forest' && ok(x, y) && roadD(x, y) > 25) pkgs.push({x, y}); }
  for (let t = 0; t < 600 && pkgs.length < PKG_N; t++) { const w = water[Math.floor(r() * water.length)]; if (!w) break;
    const i = 2 * Math.floor(r() * (w.p.length / 2)), x = w.p[i] + (r() - .5) * 6, y = w.p[i + 1] + (r() - .5) * 6; if (ok(x, y)) pkgs.push({x, y}); }
  for (let t = 0; t < 4000 && pkgs.length < PKG_N; t++) { const x = P.minX + r() * (P.maxX - P.minX), y = P.minY + r() * (P.maxY - P.minY);
    if ((surfaceAt(x, y) === 'field' || surfaceAt(x, y) === 'grass') && ok(x, y) && roadD(x, y) > 40) pkgs.push({x, y}); }
  pkgs.forEach((p, i) => { p.id = i; p.ph = r() * 6; });
  prog.pkg ??= [];
}
const PKG_REWARD = [
  n => { prog.lives = (prog.lives ?? 5) + 1; return 'dodatkowe życie (♥ ' + prog.lives + ')'; },
  n => { prog.ammoDisc = Math.min(0.5, (prog.ammoDisc || 0) + 0.1); return 'amunicja na Leśnej 33 taniej o ' + Math.round(prog.ammoDisc * 100) + '%'; },
  n => { addScore(10000 * prog.mult, ped.x, ped.y, 'Paczka'); return fmt(10000 * prog.mult) + ' pkt'; },
];
function stepPackages() {
  const a = actor(), R = player.mode === 'car' ? 2.6 : 1.4;
  for (const p of pkgs) { if (prog.pkg.includes(p.id) || Math.abs(a.x - p.x) > R || Math.abs(a.y - p.y) > R) continue;
    prog.pkg.push(p.id); stat('packages'); const n = prog.pkg.length;
    let txt = PKG_REWARD[(n - 1) % 3](n);
    if (n === PKG_N) { addScore(200000, a.x, a.y, 'Wszystkie paczki!'); txt += ' · i 200 000 pkt za komplet!'; }
    banner('PACZKA ' + n + ' z ' + PKG_N, 'Ukryta paczka: ' + txt, 4, '#c8915a');
    [660, 880, 1100, 1320].forEach((f, i) => beep(f, 0.1, 'square', 0.05, i * 0.08)); saveProgress(); }
}
function drawPackages(visP) {
  const t = performance.now() / 1000;
  for (const p of pkgs) { if (prog.pkg?.includes(p.id) || !visP(p.x, p.y)) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(0.3);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-0.45, -0.3, 1.0, 0.8);
    ctx.fillStyle = '#b88550'; ctx.strokeStyle = '#4a3017'; ctx.lineWidth = 0.06; ctx.fillRect(-0.55, -0.4, 1.0, 0.8); ctx.strokeRect(-0.55, -0.4, 1.0, 0.8);
    ctx.fillStyle = '#e8d6a8'; ctx.fillRect(-0.1, -0.4, 0.12, 0.8); ctx.fillRect(-0.55, -0.06, 1.0, 0.12); ctx.restore();
    const f = (t * 0.7 + p.ph) % 1; if (f < 0.25) { ctx.fillStyle = `rgba(255,255,220,${1 - f * 4})`; ctx.beginPath(); ctx.arc(p.x + 0.3, p.y - 0.3, 0.15 + f * 1.2, 0, 7); ctx.fill(); } }
}

// ---- rampages: grab the red token on foot, then wreck as many cars as you can in 60 s with the weapon it gives
const RAMPS = [], ramp = {on: false, r: null, t: 0, kills: 0, extra: []};
const RAMP_KINDS = [{arm: 'smg', need: 8}, {arm: 'grenade', need: 10}, {arm: 'shotgun', need: 6}, {arm: 'smg', need: 10}];
function placeRamps() {
  let sd = 4711; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const pool = segs.filter(s => s.r.d && TRAFFIC.has(s.r.c) && Math.hypot(s.x2 - s.x1, s.y2 - s.y1) > 8);
  for (let t = 0; t < 3000 && RAMPS.length < RAMP_KINDS.length; t++) {
    const s = pool[Math.floor(r() * pool.length)], u = r(), nx = -(s.y2 - s.y1), ny = s.x2 - s.x1, l = Math.hypot(nx, ny);
    const x = s.x1 + (s.x2 - s.x1) * u + nx / l * (s.r.w / 2 + 3), y = s.y1 + (s.y2 - s.y1) * u + ny / l * (s.r.w / 2 + 3);
    if (x < P.minX + 60 || x > P.maxX - 60 || y < P.minY + 60 || y > P.maxY - 60 || collideCircle(x, y, 1) || !postFree(x, y, 1) || noFireZone(x, y)) continue;
    if (RAMPS.some(q => Math.hypot(q.x - x, q.y - y) < 350) || booths.some(b => Math.hypot(b.x - x, b.y - y) < 60)) continue;
    RAMPS.push({id: RAMPS.length, x, y, ...RAMP_KINDS[RAMPS.length], wait: 0});
  }
  prog.ramp ??= [];
}
function startRamp(r) {
  Object.assign(ramp, {on: true, r, t: 60, kills: 0, prevSel: prog.armSel});
  prog.arms[r.arm] ??= 0; prog.armSel = r.arm; updateWeapHud();
  banner('SZAŁ!', `Zniszcz ${r.need} aut w 60 sekund – ${ARM(r.arm).name.toLowerCase()} z nieskończoną amunicją.`, 4, '#ff3b30');
  [440, 330, 440, 660].forEach((f, i) => beep(f, 0.12, 'sawtooth', 0.05, i * 0.12));
  const a = actor();                              // more traffic for the occasion
  for (let i = 0; i < 6; i++) { const c = makeCar(0, 0, 0, 2 + i, ['car', 'suv', 'sport'][i % 3]); if (spawnTraffic(c, a, 35, 130)) { cars.push(c); ramp.extra.push(c); } }
}
function endRamp(ok) {
  const r = ramp.r; ramp.on = false;
  if (ok) { prog.ramp.push(r.id); stat('rampages'); addScore(25000 * prog.mult, actor().x, actor().y, 'Szał'); banner('SZAŁ ZALICZONY!', `${ramp.kills} aut · +${fmt(25000 * prog.mult)} pkt`, 4, '#5fd38a'); }
  else { r.wait = 90; banner('SZAŁ NIEUDANY', `Tylko ${ramp.kills} z ${r.need}. Wróć tu za półtorej minuty.`, 3.5, '#ff5a4a'); }
  if (prog.arms[r.arm] === 0 && ramp.prevSel !== r.arm) delete prog.arms[r.arm];
  prog.armSel = ramp.prevSel && prog.arms[ramp.prevSel] != null ? ramp.prevSel : prog.arms[r.arm] != null ? r.arm : null; updateWeapHud();
  for (const c of ramp.extra) if (!c.dead && c !== player.car) c.recycle = true;
  ramp.extra = []; saveProgress();
}
function rampKill(c) { ramp.kills++; popups.push({x: c.x, y: c.y - 2, t: 1.2, txt: ramp.kills + ' / ' + ramp.r.need}); if (ramp.kills >= ramp.r.need) endRamp(true); }
function stepRamps(dt) {
  for (const r of RAMPS) if (r.wait > 0) r.wait -= dt;
  if (ramp.on) {
    prog.arms[ramp.r.arm] = Math.max(prog.arms[ramp.r.arm] | 0, 99);        // endless ammo while it lasts
    if ((ramp.t -= dt) <= 0) endRamp(false);
    return;
  }
  if (player.mode !== 'foot' || mission) return;
  for (const r of RAMPS) if (!prog.ramp.includes(r.id) && r.wait <= 0 && Math.hypot(ped.x - r.x, ped.y - r.y) < 1.4) { startRamp(r); break; }
}
function drawRamps(visP) {
  const t = performance.now() / 1000;
  for (const r of RAMPS) { if (prog.ramp?.includes(r.id) || (ramp.on && ramp.r === r) || r.wait > 0 || !visP(r.x, r.y)) continue;
    const s = 1 + Math.sin(t * 4) * 0.08; ctx.save(); ctx.translate(r.x, r.y); ctx.scale(s, s);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 2.6); g.addColorStop(0, 'rgba(255,40,30,.6)'); g.addColorStop(1, 'rgba(255,40,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, 7); ctx.fill();
    ctx.rotate(t * 1.5); ctx.fillStyle = '#d8231b'; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.1; ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, rr = i % 2 ? 0.62 : 0.95; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.rotate(-t * 1.5); ctx.scale(0.028, 0.028); ctx.font = '22px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('!', 0, 1);
    ctx.restore(); }
}
function updateRampHud() {
  const el = $('ramp'); if (!ramp.on) { if (!el.hidden) el.hidden = true; return; }
  el.hidden = false; const s = Math.max(0, Math.ceil(ramp.t)); el.textContent = `SZAŁ ${ramp.kills}/${ramp.r.need} · 0:${String(s).padStart(2, '0')}`;
}

// ---- police at 3+ stars: roadblocks ahead of you; at 4 stars they shoot at your tyres
const blocks = [], copShots = [];
let blockT = 0;
function stepBlocks(dt) {
  const a = actor();
  if ((blockT -= dt) <= 0) { blockT = 2;
    for (let i = blocks.length - 1; i >= 0; i--) { const b = blocks[i];
      if ((wanted < 3 || Math.hypot(b.x - a.x, b.y - a.y) > 380) && !inView(b.x, b.y, 15)) { for (const c of b.cars) { const j = cars.indexOf(c); if (j >= 0) cars.splice(j, 1); } blocks.splice(i, 1); } }
    if (wanted >= 3 && blocks.length < (wanted >= 4 ? 2 : 1) && player.mode === 'car' && spd(player.car) > 6) placeBlock(a);
  }
  if (wanted >= 4 && player.mode === 'car') for (const c of police) {
    c.gunT = (c.gunT ?? 1) - dt; const d = Math.hypot(c.x - a.x, c.y - a.y);
    if (c.gunT > 0 || c.dead || d > 38 || d < 3 || !los(c.x, c.y, a.x, a.y)) continue;
    c.gunT = 1.1 + Math.random() * 0.8;
    const h = Math.atan2(a.y + a.vy * d / 120 - c.y, a.x + a.vx * d / 120 - c.x) + (Math.random() - .5) * 0.16, sx = c.x + Math.cos(h) * 2.4, sy = c.y + Math.sin(h) * 2.4;
    copShots.push({x: sx, y: sy, x0: sx, y0: sy, vx: Math.cos(h) * 120, vy: Math.sin(h) * 120, t: 0}); gunSound(0.08, 2200);
  }
  for (let i = copShots.length - 1; i >= 0; i--) { const s = copShots[i]; s.t += dt; const px = s.x, py = s.y; s.x += s.vx * dt; s.y += s.vy * dt; let hit = false;
    for (let f = 0.25; f <= 1 && !hit; f += 0.25) { const x = px + (s.x - px) * f, y = py + (s.y - py) * f;
      if (buildingHit(x, y, 0.1)) { spark(x, y); hit = true; break; }
      if (player.mode === 'car') { const c = player.car; if (carCircles(c).some(([cx, cy]) => Math.hypot(cx - x, cy - y) < K(c).R)) { spark(x, y); hit = true;
        damage(c, 3); if (!K(c).bonus && Math.random() < 0.35 && !c.tyreFlat) { c.tyreFlat = true; hint('Przebita opona! Napraw u Grzechu albo kluczem', 2.2); bump(8); } } } }
    if (hit || Math.hypot(s.x - s.x0, s.y - s.y0) > 45) copShots.splice(i, 1); }
}
function placeBlock(a) {
  const h = Math.atan2(a.vy, a.vx);
  let best = null, bs = 1e9;
  PG.nodes.forEach((q, i) => { if (!PG.adj[i].length) return; const dx = q.x - a.x, dy = q.y - a.y, d = Math.hypot(dx, dy);
    if (d < 110 || d > 220 || inView(q.x, q.y, 20)) return; const da = Math.abs(angDiff(Math.atan2(dy, dx), h)); if (da > 0.6) return;
    if (blocks.some(b => Math.hypot(b.x - q.x, b.y - q.y) < 60)) return;
    const s = da * 100 + Math.abs(d - 150); if (s < bs) { bs = s; best = i; } });
  if (best === null) return;
  const q = PG.nodes[best], e = PG.adj[best][0], o = PG.nodes[e.to], rh = Math.atan2(o.y - q.y, o.x - q.x), nx = -Math.sin(rh), ny = Math.cos(rh);
  const b = {x: q.x, y: q.y, cars: []};
  for (const s of [-1.4, 1.4]) { const c = makeCar(q.x + nx * s * 1.6, q.y + ny * s * 1.6, rh + Math.PI / 2 + s * 0.25, 2);
    c.sprite = policeSprite || (policeSprite = makePoliceSprite()); c.cop = true; c.block = true; cars.push(c); b.cars.push(c); }
  blocks.push(b); hint('Blokada policji przed tobą!', 2);
}
function drawBlocks(visP) {
  const on = Math.floor(performance.now() / 250) % 2;
  for (const b of blocks) for (const c of b.cars) { if (c.dead || !visP(c.x, c.y)) continue;
    ctx.fillStyle = on ? 'rgba(60,120,255,.55)' : 'rgba(255,40,40,.55)'; ctx.beginPath(); ctx.arc(c.x, c.y, 2.2, 0, 7); ctx.fill(); }
  ctx.lineCap = 'round';
  for (const s of copShots) { if (!visP(s.x, s.y)) continue; ctx.strokeStyle = 'rgba(255,120,90,.9)'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.moveTo(s.x - s.vx / 60, s.y - s.vy / 60); ctx.lineTo(s.x, s.y); ctx.stroke(); }
}

// ---- villagers with a name: say hello when you walk past
const NAMED = [];
const SAYS = {
  manager: ['Dzień dobry! Promocja na kiełbasę do soboty!', 'Tylko proszę nie parkować na wejściu…', 'Pan Zdzisiu znowu śpi pod sklepem.'],
  director: ['Dzień dobry. Proszę zwolnić przy szkole!', 'Autobus szkolny znowu się spóźnia…', 'Dzieci, do klas!'],
  coach: ['Dawaj, dawaj, podaj do boku!', 'Na orlik tylko w halówkach!', 'Trzy kółka wokół boiska, marsz!'],
  soltys: ['Witam, witam! Zebranie wiejskie w czwartek.', 'Ta droga do Buczek to się sama nie naprawi…', 'Fundusz sołecki pójdzie na ławki!'],
  postman: ['Polecony dla pana!', 'Ten pies spod piętnastki znowu mnie gonił.'],
  farmer: ['Panie, ja tu do pola jadę!', 'Nie trąbić, traktor szybciej nie pojedzie.'],
};
let sayT = 0;
function setupVillagers() {
  seed = 6262;
  const ctr = b => [(b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2], B = lb => buildings.find(b => b.lb === lb);
  const dino = B('Dino'), school = B('Szkoła Podstawowa'), sw = B('Świetlica Wiejska');
  const add = (role, name, zone, o) => { const n = makeLocal(role, zone, {name, ...o}); if (n) NAMED.push(n); return n; };
  if (dino) { const [cx, cy] = ctr(dino); add('manager', 'Pani kierowniczka', {cx, cy, R: 16}, {shirt: '#2f8f4e', pants: '#24304a', hair: '#8a5a2b', speed: 1.0, folder: true, vest: '#e8e4da'}); }
  if (school) { const [cx, cy] = ctr(school); add('director', 'Pani dyrektor', {cx, cy, R: 22}, {shirt: '#5a2a3a', pants: '#2b2b33', hair: '#c9a25a', speed: 0.9, folder: true}); }
  const orlik = locals.find(n => n.ball)?.zone;
  if (orlik) add('coach', 'Pan Robert (WF)', orlik, {shirt: '#1f4fb4', pants: '#1f4fb4', hair: '#1d1510', speed: 1.6, whistle: true, stripes: true});
  if (sw) { const [cx, cy] = ctr(sw); add('soltys', 'Pan sołtys', {cx, cy, R: 20}, {shirt: '#6b5a3a', pants: '#3b3b3b', hair: '#b0b0b0', speed: 0.8, bw: 1.25}); }
  // the postman on a bike, stopping at houses
  const pm = makeRider('bike'); Object.assign(pm, {shirt: '#2a4f8f', pants: '#24304a', helmet: null, hair: '#4a2f1d', frame: '#f2c230', postman: true, name: 'Listonosz', bag: '#c8915a', stopT: 8});
  if (spawnRider(pm, actor(), 20, 400, true)) riders.push(pm);
}
function stepVillagers(dt) {
  sayT -= dt;
  const pm = riders.find(r => r.postman);
  if (pm && !(pm.down > 0)) { if ((pm.stopT -= dt) <= 0) { if (pm.speed > 0) { pm.keep = pm.speed; pm.speed = 0; pm.stopT = 2.5; } else { pm.speed = pm.keep || 4.5; pm.stopT = 6 + Math.random() * 10; } } }
  // whistle on the pitch now and then
  const coach = NAMED.find(n => n.role === 'coach');
  if (coach && Math.random() < dt * 0.06 && Math.hypot(coach.x - cam.x, coach.y - cam.y) < 60) { beep(2600, 0.25, 'sine', 0.035); beep(2700, 0.15, 'sine', 0.03, 0.3); coach.blowT = 0.6; }
  if (coach) coach.blowT = (coach.blowT || 0) - dt;
  if (player.mode !== 'foot' || sayT > 0) return;
  for (const n of [...NAMED, ...riders.filter(r => r.postman), ...cars.filter(c => c.farmer && !isMine(c))]) {
    if (n.gone || n.down > 0 || Math.hypot(n.x - ped.x, n.y - ped.y) > 3.2) continue;
    const role = n.role || (n.postman ? 'postman' : 'farmer'), l = SAYS[role]; hint((n.name || 'Rolnik') + ': „' + l[Math.floor(Math.random() * l.length)] + '”', 3); sayT = 9; break;
  }
}
function drawNames(visP) {        // names above the villagers once you're close
  const a = actor(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const list = [...NAMED, ...riders.filter(r => r.postman && !r.gone), ...cars.filter(c => c.farmer && !c.dead && !isMine(c))];
  for (const n of list) { if (n.gone || !visP(n.x, n.y) || Math.hypot(n.x - a.x, n.y - a.y) > 22) continue;
    const txt = n.name || 'Rolnik'; ctx.save(); ctx.translate(n.x, n.y - (n.kind ? 2.4 : 1.35)); ctx.scale(0.04, 0.04);
    ctx.font = '700 22px Barlow, sans-serif'; const w = ctx.measureText(txt).width + 14;
    ctx.fillStyle = 'rgba(14,16,14,.75)'; ctx.beginPath(); ctx.roundRect(-w / 2, -14, w, 28, 8); ctx.fill(); ctx.fillStyle = '#ffe08a'; ctx.fillText(txt, 0, 1); ctx.restore();
    if (n.whistle && n.blowT > 0) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.08; for (let i = 1; i <= 2; i++) { ctx.beginPath(); ctx.arc(n.x + 0.4, n.y - 0.4, 0.3 * i, -1, 0.2); ctx.stroke(); } }
  }
}

// ---------------------------------------------------------------- the car dealer on Leśna: fancy stolen motors for points
const dealer = {spots: [], office: null, sign: null, open: false, sellT: 60};
const DEAL = [
  {kind: 'racer', price: 120000, name: 'Wyścigówka'},
  {kind: 'racer', price: 140000, name: 'Wyścigówka GT', tune: {eng: 3, tyre: 2, stripes: 1, spoiler: 1}},
  {kind: 'sport', price: 60000, name: 'Sportowe'},
  {kind: 'sport', price: 85000, name: 'Sportowe po tuningu', tune: {eng: 2, tyre: 1, spoiler: 1, tint: 1}},
  {kind: 'suv', price: 45000, name: 'Terenówka'},
  {kind: 'suv', price: 65000, name: 'Terenówka na wyprawy', tune: {eng: 2, armor: 2}},
  {kind: 'moto', price: 35000, name: 'Motor'},
  {kind: 'kukirin', price: 12000, name: 'Kukirin'},
  {kind: 'quad', price: 40000, name: 'Kład'},
  {kind: 'ultrabee', price: 55000, name: 'Surron Ultra Bee T'},
  {kind: 'moto', price: 55000, name: 'Ścigacz', tune: {eng: 3}},
];
function setupDealer() {
  let best = null, bd = 1e9;
  for (const b of buildings) { const d = Math.hypot(b.roof.cx[0] - 246, b.roof.cx[1] - 489); if (d < bd) { bd = d; best = b; } }
  if (!best || bd > 15) return;
  best.dealer = true;
  const [hx, hy] = best.roof.cx, rp = nearestRoadPoint(hx, hy), ux = Math.cos(rp.h), uy = Math.sin(rp.h);
  let nx = -uy, ny = ux; if ((hx - rp.x) * nx + (hy - rp.y) * ny < 0) { nx = -nx; ny = -ny; }
  const off = rp.s.r.w / 2 + 3.4;
  for (const t of [-15, -9, -3, 3, 9, 15]) {
    const x = rp.x + ux * t + nx * off, y = rp.y + uy * t + ny * off;
    if (collideCircle(x, y, 2.3)) continue;
    for (const q of posts) if (!q.hauntSign && Math.hypot(q.x - x, q.y - y) < 3.5) q.gone = q.broken = true;   // clear fences and trees off the lot
    dealer.spots.push({x, y, h: rp.h, car: null, wait: 0});
  }
  dealer.lot = {x: rp.x + nx * off, y: rp.y + ny * off, h: rp.h, len: 36};
  dealer.office = {x: rp.x + nx * (off + 4.2) - ux * 20, y: rp.y + ny * (off + 4.2) - uy * 20};
  if (collideCircle(dealer.office.x, dealer.office.y, 0.6)) dealer.office = {x: rp.x + nx * (off + 0.5) - ux * 20, y: rp.y + ny * (off + 0.5) - uy * 20};
  dealer.sign = {x: rp.x + nx * (rp.s.r.w / 2 + 1.2) - ux * 20, y: rp.y + ny * (rp.s.r.w / 2 + 1.2) - uy * 20};
  addPost({x: dealer.sign.x, y: dealer.sign.y, r: 0.22, hauntSign: true});
  labels.push({x: dealer.office.x, y: dealer.office.y, text: 'Komis u Franka – Leśna 39', k: 'dealer', color: '#5fd3ff'});
  for (const s of dealer.spots) stockSpot(s);
}
function stockSpot(s) {
  const used = dealer.spots.map(q => q.car?.offer);
  const pool = DEAL.filter(o => !used.includes(o)), kuk = DEAL.find(d => d.kind === 'kukirin'), qd = DEAL.find(d => d.kind === 'quad'), ub = DEAL.find(d => d.kind === 'ultrabee'), o = !used.includes(kuk) ? kuk : !used.includes(ub) ? ub : !used.includes(qd) ? qd : pool[Math.floor(Math.random() * pool.length)] || DEAL[0];
  const c = makeCar(s.x, s.y, s.h, Math.floor(Math.random() * 9), o.kind); c.tune = o.tune ? {...o.tune} : null; refreshSprite(c);
  c.forSale = o.price; c.offer = o; cars.push(c); s.car = c;
}
const nearDealer = () => dealer.office && player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - dealer.office.x, ped.y - dealer.office.y) < 8;
function openDealer() { unlockMouse(); dealer.open = true; renderDealer(); $('shop').hidden = false; beep(660, 0.1); beep(990, 0.12, 'square', 0.05, 0.1); }
function closeDealer() { dealer.open = false; $('shop').hidden = true; }
function renderDealer() {
  const el = $('shop'); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'shead';
  h.innerHTML = '<b style="color:#5fd3ff">KOMIS U FRANKA · LEŚNA 39</b><span></span><button class="sx" aria-label="Wyjdź z komisu">Wyjdź ✕</button>';
  h.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; h.querySelector('.sx').onclick = closeDealer; el.append(h);
  const n = document.createElement('div'); n.className = 'srow'; n.innerHTML = '<small>Towar „z pewnego źródła”. Kupione auto od razu jest twoje i zostaje w zapisie gry. Co jakiś czas ktoś coś kupuje, a na plac przyjeżdża nowy towar.</small>'; el.append(n);
  if (hotAtDealer()) { const r = document.createElement('div'); r.className = 'srow';
    r.innerHTML = '<div><b style="color:#ffcf1a"></b><small>Auto, które „znalazłeś” we wsi. Komis odkupi je od ręki.</small></div>'; r.querySelector('b').textContent = 'Sprzedaj: ' + superC.car.offer.name;
    const bt = document.createElement('button'); bt.textContent = 'Sprzedaj · +' + fmt(HOT_PRICE); bt.onclick = sellHot; r.append(bt); el.append(r); }
  else if (superC.car?.taken) { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = '<small>Masz „znalezione” super auto? Zaparkuj je przy komisie, a odkupimy je.</small>'; el.append(r); }
  { const r = document.createElement('div'); r.className = 'srow';                // the tank: too big for the lot, delivered onto the street
    r.innerHTML = '<div><b style="color:#9fd36a">Czołg · z demobilu</b><small></small></div>';
    r.querySelector('small').textContent = 'Pancerny, burzy budynki, strzela z działa (Spacja). Do ' + Math.round(KINDS.tank.top * 3.6) + ' km/h.' + (prog.tank ? ' Twój – Franek podstawi go na ulicę.' : '');
    const bt = document.createElement('button');
    if (prog.tank) { bt.textContent = 'Wyprowadź czołg'; bt.onclick = takeTank; }
    else { bt.textContent = 'Kup · ' + fmt(TANK_PRICE); bt.disabled = prog.score < TANK_PRICE; bt.onclick = () => { if (prog.score < TANK_PRICE || !spend(TANK_PRICE)) return; prog.tank = 1; saveProgress(); banner('KUPIONE!', 'Czołg jest twój. Franek nie pyta, ty nie mówisz.', 3.5, '#9fd36a'); takeTank(); }; }
    r.append(bt); el.append(r); }
  { const r = document.createElement('div'); r.className = 'srow';
    r.innerHTML = '<div><b style="color:#ff5a5a">Tesla Roadster</b><small></small></div>';
    r.querySelector('small').textContent = 'Elektryczny supersamochód do 250 km/h. Spacja – wzlatuje i wznosi się wysoko jak samolot, Q – w dół i lądowanie.' + (prog.tesla ? ' Twoja – Franek podstawi ją na ulicę.' : '');
    const bt = document.createElement('button');
    if (prog.tesla) { bt.textContent = 'Wyprowadź Teslę'; bt.onclick = takeTesla; }
    else { bt.textContent = 'Kup · ' + fmt(TESLA_PRICE); bt.disabled = prog.score < TESLA_PRICE; bt.onclick = () => { if (prog.score < TESLA_PRICE || !spend(TESLA_PRICE)) return; prog.tesla = 1; saveProgress(); banner('KUPIONE!', 'Tesla Roadster jest twoja. Spacja – i lecisz!', 3.5, '#ff5a5a'); takeTesla(); }; }
    r.append(bt); el.append(r); }
  const list = dealer.spots.filter(s => s.car && s.car.forSale && !s.car.dead);
  if (!list.length) { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = '<small>Plac pusty – nowe auta zaraz przyjadą.</small>'; el.append(r); }
  for (const s of list) { const c = s.car, k = KINDS[c.kind], r = document.createElement('div'); r.className = 'srow';
    const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>'; l.querySelector('b').textContent = c.offer.name + ' · ' + COLOR_LABEL[c.color % 9];
    l.querySelector('small').textContent = (k.desc || k.name) + ' · do ' + (k.kmh || Math.round(k.top * 3.6 * (1 + 0.09 * (c.tune?.eng | 0)))) + ' km/h';
    const bt = document.createElement('button'); bt.textContent = 'Kup · ' + fmt(c.forSale); bt.disabled = prog.score < c.forSale; bt.onclick = () => buyCar(s);
    r.append(l, bt); el.append(r); }
}
const TANK_PRICE = 5000000, TESLA_PRICE = 2000000;
function takeTesla() {
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.ownTesla && !(player.mode === 'car' && c === player.car)) { cars.splice(i, 1); if (player.last === c) player.last = null; } }
  const rp = nearestRoadPoint(dealer.lot.x, dealer.lot.y), c = makeCar(rp.x, rp.y, rp.h, 0, 'roadster'); c.ownTesla = true; cars.push(c);
  closeDealer(); Object.assign(player, {car: c, last: c, mode: 'car'}); setMode();
  hint('Tesla Roadster: Spacja – w górę (wysoko jak samolot), Q – w dół i lądowanie', 4);
}
function toggleRoadsterFly(c) {
  if (c.kind === 'roadster') { c.kind = 'roadsterAir'; c.alt = 0.06; beep(300, 0.3, 'sawtooth', 0.05); hint('Lecisz! Trzymaj Spację – w górę, Q – w dół i lądowanie', 3); }
}
function takeTank() {
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.ownTank && !(player.mode === 'car' && c === player.car)) { cars.splice(i, 1); if (player.last === c) player.last = null; } }
  const rp = nearestRoadPoint(dealer.lot.x, dealer.lot.y), c = makeCar(rp.x, rp.y, rp.h, 3, 'tank'); c.ownTank = true; cars.push(c);
  closeDealer(); Object.assign(player, {car: c, last: c, mode: 'car'}); setMode();
  hint('Czołg: gaz – jazda, Spacja – strzał z działa', 3);
}
function buyCar(s) {
  const c = s.car; if (!c || !c.forSale || prog.score < c.forSale) return;
  if (!spend(c.forSale)) return;
  c.forSale = 0; s.car = null; s.wait = 30 + Math.random() * 30;
  prog.myCar = {color: c.color, tune: c.tune || {}, kind: c.kind}; saveProgress();
  closeDealer();
  Object.assign(player, {car: c, last: c, mode: 'car'}); setMode();
  banner('KUPIONE!', `${c.offer.name} jest twoje. Tylko nie pytaj, skąd się wzięło.`, 3.5, '#5fd3ff');
}
function stepDealer(dt) {
  if (!dealer.office) return;
  if (dealer.open && !nearDealer()) closeDealer();
  if (!dealer.open && nearDealer() && hintTimer <= 0) hint(isTouch ? 'Komis – naciśnij WEJDŹ' : 'E – wejdź do komisu u Franka', 0.5);
  const near = nearDealer() || nearGunShop() || !!nearMG(); if (near !== gunShop.wasNear) { gunShop.wasNear = near; $('tE').textContent = near ? 'WEJDŹ' : player.mode === 'foot' ? 'WSIĄDŹ' : 'WYSIĄDŹ'; }
  for (const s of dealer.spots) {
    if (s.car && (s.car.dead || (!s.car.forSale && Math.hypot(s.car.x - s.x, s.car.y - s.y) > 4))) { if (s.car.forSale) s.car.forSale = 0; s.car = null; s.wait = 30; }
    if (!s.car && (s.wait -= dt) <= 0 && !inView(s.x, s.y, 6) && !cars.some(c => Math.hypot(c.x - s.x, c.y - s.y) < 4)) stockSpot(s);
  }
  if ((dealer.sellT -= dt) <= 0) {               // somebody buys a car and drives off
    dealer.sellT = 50 + Math.random() * 50;
    const s = dealer.spots.filter(q => q.car?.forSale && !q.car.dead)[Math.floor(Math.random() * 6)];
    if (s && !dealer.open) { const c = s.car; c.forSale = 0; snapToGraph(c); c.recycle = true; c.sold = 2; s.car = null; s.wait = 35 + Math.random() * 30;
      if (Math.hypot(c.x - actor().x, c.y - actor().y) < 80) hint('Ktoś kupił ' + c.offer.name.toLowerCase() + ' w komisie i odjeżdża', 2.2); }
  }
}
function drawDealerGround(vis) {
  const L = dealer.lot; if (!L || !vis([L.x - 25, L.y - 25, L.x + 25, L.y + 25])) return;
  ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.h);
  ctx.fillStyle = '#8f8a80'; ctx.fillRect(-L.len / 2 - 5, -3.2, L.len + 10, 6.4);
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.12;
  for (let t = -18; t <= 18; t += 6) { ctx.beginPath(); ctx.moveTo(t, -3); ctx.lineTo(t, 3); ctx.stroke(); }
  // bunting with little flags along the back of the lot
  const now = performance.now() / 1000, cols = ['#ff3b30', '#ffcf1a', '#2f6fd6', '#2fbf4a'];
  ctx.strokeStyle = '#333'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-L.len / 2 - 5, 3.3); ctx.lineTo(L.len / 2 + 5, 3.3); ctx.stroke();
  for (let i = 0, t = -L.len / 2 - 4.5; t < L.len / 2 + 5; t += 1.2, i++) { ctx.fillStyle = cols[i % 4]; const w = Math.sin(now * 3 + i) * 0.08;
    ctx.beginPath(); ctx.moveTo(t, 3.3); ctx.lineTo(t + 0.7, 3.3); ctx.lineTo(t + 0.35 + w, 3.9); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const o = dealer.office;            // the little office cabin
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(L.h);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-1.3, -0.9, 3, 2.1);
  ctx.fillStyle = '#e8e4da'; ctx.strokeStyle = '#333'; ctx.lineWidth = 0.08; ctx.fillRect(-1.6, -1.1, 3, 2.1); ctx.strokeRect(-1.6, -1.1, 3, 2.1);
  ctx.fillStyle = '#5fd3ff'; ctx.fillRect(-1.6, -1.1, 3, 0.35); ctx.restore();
  if (player.mode === 'foot') { ctx.strokeStyle = 'rgba(95,211,255,.95)'; ctx.lineWidth = 0.18; ctx.setLineDash([0.6, 0.45]); ctx.lineDashOffset = -now;
    ctx.beginPath(); ctx.arc(o.x, o.y, 2.2 + Math.sin(now * 4) * 0.1, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
let dealerSignImg = null;
document.fonts?.ready.then(() => { dealerSignImg = null; });
function drawDealerTop(visP) {
  const s = dealer.sign;
  if (s && visP(s.x, s.y)) {
    if (!dealerSignImg) { const c = document.createElement('canvas'), S = 40; c.width = 4.6 * S; c.height = 1.3 * S; const g = c.getContext('2d'); g.scale(S, S);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0.15, 0.2, 4.4, 1.05); g.fillStyle = '#10232c'; g.beginPath(); g.roundRect(0.05, 0.05, 4.4, 1.05, 0.12); g.fill();
      g.strokeStyle = '#5fd3ff'; g.lineWidth = 0.07; g.beginPath(); g.roundRect(0.13, 0.13, 4.24, 0.89, 0.08); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '0.5px "Russo One", sans-serif'; g.fillStyle = '#5fd3ff'; g.fillText('U FRANKA', 2.25, 0.44);
      g.font = '700 0.24px Barlow, sans-serif'; g.fillStyle = '#e8e4da'; g.fillText('KOMIS · LEŚNA 39', 2.25, 0.82); dealerSignImg = c; }
    ctx.fillStyle = '#2a2d31'; ctx.beginPath(); ctx.arc(s.x, s.y, 0.2, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(s.x, s.y - 0.4); ctx.rotate(-0.05); ctx.drawImage(dealerSignImg, -2.3, -0.65, 4.6, 1.3); ctx.restore();
  }
  if (cam.z < 5) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const sp of dealer.spots) { const c = sp.car; if (!c?.forSale || !visP(c.x, c.y)) continue;
    const txt = fmt(c.forSale) + ' pkt'; ctx.save(); ctx.translate(c.x, c.y - 1.4); ctx.scale(0.026, 0.026); ctx.font = '22px "Russo One", sans-serif';
    const w = ctx.measureText(txt).width + 14; ctx.fillStyle = '#ffcf1a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-w / 2, -15, w, 30, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.fillText(txt, 0, 1); ctx.restore(); }
}

// ---------------------------------------------------------------- cars parked at family houses: they come and go; plus one free super car to steal
const homeSpots = [], HOME_KINDS = ['car', 'car', 'car', 'car', 'suv', 'suv', 'sport'];
const superC = {car: null, t: 0, told: false};
function setupHomeParking() {
  for (const b of buildings) {
    if (!['house', 'detached', 'yes', 'semidetached_house'].includes(b.t) || b.dealer || b.gunshop || b.haunt) continue;
    const area = (b.bb[2] - b.bb[0]) * (b.bb[3] - b.bb[1]); if (area < 70 || area > 420) continue;
    const [hx, hy] = b.roof.cx, rp = nearestRoadPoint(hx, hy); if (!rp || !['residential', 'living_street', 'tertiary', 'unclassified', 'service'].includes(rp.s.r.c)) continue;
    const dd = Math.hypot(hx - rp.x, hy - rp.y); if (dd > 32 || dd < 6) continue;
    const nx = (hx - rp.x) / dd, ny = (hy - rp.y) / dd, ux = -ny, uy = nx;
    let spot = null;
    for (const side of [5, -5, 0, 8, -8]) for (const o of [rp.s.r.w / 2 + 3.2, rp.s.r.w / 2 + 4.5]) {     // driveway beside the house, nose to the road
      if (spot || o > dd - 2 && side === 0) continue;
      const x = rp.x + nx * o + ux * side, y = rp.y + ny * o + uy * side, h = Math.atan2(-ny, -nx) + (Math.random() < 0.3 ? Math.PI : 0);
      const c = makeCar(x, y, h, 0, 'car');
      if (carCircles(c).some(([cx, cy]) => collideCircle(cx, cy, 1.2)) || surfaceAt(x, y) === 'paved' || surfaceAt(x, y) === 'water') continue;
      if (cars.some(q => Math.hypot(q.x - x, q.y - y) < 6) || homeSpots.some(q => Math.hypot(q.x - x, q.y - y) < 7)) continue;
      if (dealer.lot && Math.hypot(x - dealer.lot.x, y - dealer.lot.y) < 30) continue;
      spot = {x, y, h, car: null, t: 0};
    }
    if (spot) homeSpots.push(spot);
  }
  for (const s of homeSpots) if (Math.random() < 0.45) parkAt(s);
  for (const s of homeSpots) s.t = 20 + Math.random() * 200;
  placeHotCar();
}
function parkAt(s) {
  const c = makeCar(s.x, s.y, s.h + (Math.random() < 0.5 ? 0 : Math.PI), Math.floor(Math.random() * 9), HOME_KINDS[Math.floor(Math.random() * HOME_KINDS.length)]);
  for (const p of postsNear(s.x, s.y)) if (!p.booth && Math.hypot(p.x - s.x, p.y - s.y) < 2.6) p.broken = p.tree ? (p.gone = true) : true;
  c.home = s; s.car = c; cars.push(c); return c;
}
function stepHomes(dt) {
  for (const s of homeSpots) {
    const c = s.car;
    if (c && (c.dead || c === player.car || c === player.last || Math.hypot(c.x - s.x, c.y - s.y) > 3)) { if (c !== superC.car) c.home = null; s.car = null; s.t = 40 + Math.random() * 160; continue; }
    if ((s.t -= dt) > 0) continue;
    if (c) {                                // the owner drives off somewhere
      if (c === superC.car) { s.t = 30; continue; }
      snapToGraph(c); c.recycle = true; c.home = null; s.car = null; s.t = 30 + Math.random() * 240;
    } else if (!inView(s.x, s.y, 10) && !cars.some(q => Math.hypot(q.x - s.x, q.y - s.y) < 5)) { parkAt(s); s.t = 60 + Math.random() * 300; }
    else s.t = 5;
  }
  // the free super car: when it is gone (sold or wrecked), a new one turns up somewhere else later
  if (superC.car && superC.car.dead && superC.car !== player.car) { superC.car = null; superC.t = 90; }
  if (!superC.car && (superC.t -= dt) <= 0) placeHotCar();
  const h = superC.car;
  if (h && !h.taken && player.mode === 'foot' && Math.hypot(h.x - ped.x, h.y - ped.y) < 12 && !superC.told) { superC.told = true; hint('Kluczyki w stacyjce! Bierz to auto – w komisie dadzą za nie ' + fmt(HOT_PRICE) + ' pkt', 4); }
  if (h && player.car === h && !h.taken) { h.taken = true; banner('SUPER AUTO!', 'Masz je za darmo. Zostaw je u Franka na Leśnej 39 i sprzedaj (E przy budce) albo jeździj, ile chcesz.', 5, '#5fd3ff'); }
}
const HOT_PRICE = 70000, HOT_OFFERS = [{kind: 'racer', name: 'Wyścigówka GT', tune: {eng: 3, tyre: 2, stripes: 1, spoiler: 1}}, {kind: 'sport', name: 'Sportowe po tuningu', tune: {eng: 3, tyre: 2, spoiler: 1, tint: 1}}, {kind: 'suv', name: 'Terenówka wyprawowa', tune: {eng: 3, armor: 2}}];
function placeHotCar() {
  const free = homeSpots.filter(s => !s.car && !inView(s.x, s.y, 20));
  const s = free[Math.floor(Math.random() * free.length)]; if (!s) { superC.t = 20; return; }
  const o = HOT_OFFERS[Math.floor(Math.random() * HOT_OFFERS.length)];
  const c = makeCar(s.x, s.y, s.h, Math.floor(Math.random() * 9), o.kind); c.tune = {...o.tune}; refreshSprite(c);
  c.superC = true; c.offer = {name: o.name}; c.home = s; s.car = c; cars.push(c); superC.car = c; superC.told = false;
}
function sellHot() {
  const c = superC.car; if (!c || !hotAtDealer()) return;
  const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1);
  if (player.last === c) player.last = null; if (c.home) c.home.car = null;
  superC.car = null; superC.t = 120 + Math.random() * 120;
  if (prog.myCar && c.kind === prog.myCar.kind) prog.myCar = null;
  addScore(HOT_PRICE, dealer.office.x, dealer.office.y, 'Sprzedane'); saveProgress(); renderDealer();
  banner('SPRZEDANE!', 'Komis wziął auto bez pytań. Gdzieś we wsi zaraz pojawi się następne…', 4, '#5fd3ff');
}
const hotAtDealer = () => superC.car && !superC.car.dead && superC.car.taken && Math.hypot(superC.car.x - dealer.office.x, superC.car.y - dealer.office.y) < 30;
function drawHotGlint(visP) {
  const c = superC.car; if (!c || c.taken || !visP(c.x, c.y)) return;
  const t = performance.now() / 1000, a = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#fff6b0';
  for (const [dx, dy, r] of [[1.2, -0.5, 0.35], [-1.0, 0.4, 0.25]]) { const x = c.x + dx * Math.cos(c.h) - dy * Math.sin(c.h), y = c.y + dx * Math.sin(c.h) + dy * Math.cos(c.h);
    ctx.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * 0.3 : r, an = k * Math.PI / 4 + t; ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } ctx.fill(); }
  ctx.restore();
}

// ================================================================ 0.25: mini games at the church, the school, Dino and the Nawiedzarka
const DINO_SHELF = [{k: 'dairy', n: 'Nabiał', icons: ['milk', 'cheese']}, {k: 'bread', n: 'Pieczywo', icons: ['bread', 'roll']}, {k: 'drinks', n: 'Napoje', icons: ['can', 'water']}, {k: 'veg', n: 'Warzywa', icons: ['apple', 'carrot']}];
const DINO_PROD = [{k: 'milk', n: 'Mleko', d: 'dairy'}, {k: 'cheese', n: 'Ser', d: 'dairy'}, {k: 'yogurt', n: 'Jogurt', d: 'dairy'}, {k: 'bread', n: 'Chleb', d: 'bread'}, {k: 'roll', n: 'Bułka', d: 'bread'},
  {k: 'can', n: 'Piwo', d: 'drinks'}, {k: 'water', n: 'Woda', d: 'drinks'}, {k: 'juice', n: 'Sok', d: 'drinks'}, {k: 'apple', n: 'Jabłko', d: 'veg'}, {k: 'carrot', n: 'Marchew', d: 'veg'}, {k: 'tomato', n: 'Pomidor', d: 'veg'}];
function drawProd(g, k, x, y, s) {
  const u = s / 2; g.save(); g.translate(x, y);
  const R = (c, ax, ay, w, h) => { g.fillStyle = c; g.fillRect(ax * u, ay * u, w * u, h * u); };
  if (k === 'milk') { R('#fff', -0.5, -1, 1, 2); R('#2f6fd6', -0.5, -0.2, 1, 0.6); R('#ddd', -0.5, -1.25, 1, 0.3); }
  else if (k === 'cheese') { g.fillStyle = '#ffcf1a'; g.beginPath(); g.moveTo(-u, 0.6 * u); g.lineTo(u, 0.6 * u); g.lineTo(u, -0.5 * u); g.fill(); g.fillStyle = '#e0a800'; g.beginPath(); g.arc(0.5 * u, 0.2 * u, 0.15 * u, 0, 7); g.fill(); }
  else if (k === 'yogurt') { R('#f4f4f4', -0.5, -0.6, 1, 1.2); R('#d65aa0', -0.5, -0.6, 1, 0.3); }
  else if (k === 'bread') { g.fillStyle = '#c8873a'; g.beginPath(); g.ellipse(0, 0, u, 0.55 * u, 0, 0, 7); g.fill(); g.strokeStyle = '#8a5520'; g.lineWidth = 2; for (const t of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo((t - 0.15) * u, -0.35 * u); g.lineTo((t + 0.15) * u, 0.2 * u); g.stroke(); } }
  else if (k === 'roll') { g.fillStyle = '#d89a4a'; g.beginPath(); g.arc(0, 0, 0.6 * u, 0, 7); g.fill(); g.strokeStyle = '#9a6020'; g.lineWidth = 2; g.beginPath(); g.moveTo(-0.4 * u, 0); g.lineTo(0.4 * u, 0); g.stroke(); }
  else if (k === 'can') { R('#e0a020', -0.4, -0.8, 0.8, 1.6); R('#ccc', -0.4, -0.9, 0.8, 0.15); R('#fff', -0.3, -0.2, 0.6, 0.3); }
  else if (k === 'water') { R('#9fd0ff', -0.35, -0.9, 0.7, 1.8); R('#2f6fd6', -0.2, -1.15, 0.4, 0.3); R('#fff', -0.35, -0.1, 0.7, 0.3); }
  else if (k === 'juice') { R('#ff8a3a', -0.45, -0.9, 0.9, 1.8); R('#3c3', -0.2, -0.3, 0.4, 0.4); }
  else if (k === 'apple') { g.fillStyle = '#d33'; g.beginPath(); g.arc(0, 0, 0.6 * u, 0, 7); g.fill(); R('#6a3', 0, -0.85, 0.1, 0.3); }
  else if (k === 'carrot') { g.fillStyle = '#ff8a1a'; g.beginPath(); g.moveTo(-0.25 * u, -0.6 * u); g.lineTo(0.25 * u, -0.6 * u); g.lineTo(0, 0.9 * u); g.fill(); R('#3a3', -0.2, -1, 0.4, 0.4); }
  else if (k === 'tomato') { g.fillStyle = '#e02a20'; g.beginPath(); g.arc(0, 0, 0.55 * u, 0, 7); g.fill(); R('#3a3', -0.15, -0.65, 0.3, 0.15); }
  g.restore();
}
function drawShopper(g, x, y, u, shirt, anger) {
  g.fillStyle = shirt; g.fillRect(x - u * 0.5, y - u * 0.2, u, u * 1.1);
  g.fillStyle = anger > 0.6 ? '#e06050' : '#f0c8a0'; g.beginPath(); g.arc(x, y - u * 0.6, u * 0.45, 0, 7); g.fill();
  if (anger > 0.6) { g.fillStyle = '#c00'; g.font = `bold ${u * 0.7}px sans-serif`; g.textAlign = 'center'; g.fillText('!', x + u * 0.7, y - u * 0.8); }
}
function changeLayout(s) {
  const {W, H} = s;
  const set = [2000, 1000, 500, 200, 100, 50, 20, 10], cw = Math.min(110, W / 4.6), ch = cw * 0.62, gx = (W - cw * 4 - 30) / 2;
  const coins = set.map((v, i) => ({v, x: gx + (i % 4) * (cw + 10), y: H * 0.42 + Math.floor(i / 4) * (ch + 12), w: cw, h: ch}));
  const by = H * 0.42 + 2 * (ch + 12) + 10, bw = Math.min(220, W * 0.4);
  return {coins, btns: [{k: 'undo', x: W / 2 - bw - 8, y: by, w: bw, h: ch}, {k: 'give', x: W / 2 + 8, y: by, w: bw, h: ch}]};
}
const MG_FEE = 2000, MG_COOL = 150;
const MGAMES = {
  bats: {name: 'Nietoperze na wieży', at: 'kosciol', col: '#9b7cff', dur: 40, tiers: [6, 16, 26],
    rules: 'W wieży kościoła zagnieździły się nietoperze. Celuj i strzelaj (klik / dotknij, albo strzałki + spacja). Nie traf w gołębia!',
    init(s) { s.bats = []; s.spawn = 0; s.cx = s.W / 2; s.cy = s.H / 2; s.fx = []; },
    step(s, dt, inp) {
      if (inp.ptr) { s.cx = inp.px; s.cy = inp.py; }
      s.cx = Math.max(0, Math.min(s.W, s.cx + inp.dx * 520 * dt)); s.cy = Math.max(0, Math.min(s.H, s.cy + inp.dy * 520 * dt));
      if ((s.spawn -= dt) <= 0) { s.spawn = Math.max(0.35, 1.1 - s.time * 0.018); const dove = Math.random() < 0.14, l = Math.random() < 0.5;
        s.bats.push({x: l ? -40 : s.W + 40, y: s.H * (0.15 + Math.random() * 0.6), vx: (l ? 1 : -1) * (130 + Math.random() * 120 + s.time * 4), ph: Math.random() * 6, amp: 30 + Math.random() * 60, dove}); }
      for (const b of s.bats) { b.x += b.vx * dt; b.ph += dt * 4; b.yy = b.y + Math.sin(b.ph) * b.amp; }
      s.bats = s.bats.filter(b => b.x > -60 && b.x < s.W + 60 && !b.hit);
      if (inp.fire) { beep(900, 0.04, 'square', 0.04); s.fx.push({x: s.cx, y: s.cy, t: 0.15});
        const r = Math.min(s.W, s.H) * 0.06;
        for (const b of s.bats) if (Math.hypot(b.x - s.cx, b.yy - s.cy) < r) { b.hit = true; if (b.dove) { s.score -= 3; s.msg('Gołąb! −3', '#ff5a4a'); beep(200, 0.2, 'sawtooth'); } else { s.score++; beep(1200, 0.06, 'triangle'); } break; } }
      for (const f of s.fx) f.t -= dt; s.fx = s.fx.filter(f => f.t > 0);
    },
    draw(s, g) { const {W, H} = s;
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#120d2a'); gr.addColorStop(1, '#3b2a55'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f4efd0'; g.beginPath(); g.arc(W * 0.8, H * 0.2, Math.min(W, H) * 0.08, 0, 7); g.fill();
      g.fillStyle = '#0b0816'; g.beginPath(); g.moveTo(W * 0.42, H); g.lineTo(W * 0.42, H * 0.45); g.lineTo(W * 0.5, H * 0.18); g.lineTo(W * 0.58, H * 0.45); g.lineTo(W * 0.58, H); g.fill();
      g.fillRect(W * 0.495, H * 0.08, W * 0.01, H * 0.12); g.fillRect(W * 0.48, H * 0.11, W * 0.04, H * 0.015);
      g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(W * 0.5, H * 0.55, W * 0.025, Math.PI, 0); g.lineTo(W * 0.525, H * 0.65); g.lineTo(W * 0.475, H * 0.65); g.fill();
      const u = Math.min(W, H) / 22;
      for (const b of s.bats) { g.save(); g.translate(b.x, b.yy); g.scale(b.vx < 0 ? -1 : 1, 1); const f = Math.sin(b.ph * 3);
        if (b.dove) { g.fillStyle = '#e8e8e8'; g.beginPath(); g.ellipse(0, 0, u * 0.9, u * 0.5, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-u * 0.2, -u * 0.3 * f, u * 0.8, u * 0.3, -0.5 * f, 0, 7); g.fill(); g.fillStyle = '#f0a030'; g.fillRect(u * 0.85, -u * 0.1, u * 0.3, u * 0.15); }
        else { g.fillStyle = '#111'; g.beginPath(); g.ellipse(0, 0, u * 0.45, u * 0.35, 0, 0, 7); g.fill();
          for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(sd * u * 0.6, -u * 0.8 * f); g.lineTo(sd * u * 1.5, -u * 0.3 * f); g.lineTo(sd * u * 1.0, u * 0.2); g.fill(); }
          g.fillStyle = '#ff3b30'; g.fillRect(u * 0.12, -u * 0.12, u * 0.1, u * 0.1); g.fillRect(-u * 0.22, -u * 0.12, u * 0.1, u * 0.1); }
        g.restore(); }
      for (const f of s.fx) { g.fillStyle = `rgba(255,230,120,${f.t * 5})`; g.beginPath(); g.arc(f.x, f.y, u * 0.8, 0, 7); g.fill(); }
      const r = Math.min(W, H) * 0.06; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(s.cx, s.cy, r, 0, 7);
      g.moveTo(s.cx - r * 1.4, s.cy); g.lineTo(s.cx - r * 0.5, s.cy); g.moveTo(s.cx + r * 0.5, s.cy); g.lineTo(s.cx + r * 1.4, s.cy);
      g.moveTo(s.cx, s.cy - r * 1.4); g.lineTo(s.cx, s.cy - r * 0.5); g.moveTo(s.cx, s.cy + r * 0.5); g.lineTo(s.cx, s.cy + r * 1.4); g.stroke();
    }},
  cheat: {name: 'Ściąganie na klasówce', at: 'szkola', col: '#5fd3ff', dur: 45, tiers: [30, 60, 90], unit: '%',
    rules: 'Przepisuj ze ściągi: TRZYMAJ spację albo palec na ekranie. Gdy pani zaczyna się odwracać (drgnie, pojawi się „!”), PUŚĆ. Złapie cię 3 razy – koniec.',
    init(s) { s.pct = 0; s.state = 'board'; s.st = 2 + Math.random() * 2; s.caught = 0; s.score = 0; s.grace = 0; },
    step(s, dt, inp) {
      s.st -= dt; s.grace -= dt;
      if (s.state === 'board' && s.st <= 0) { s.state = 'warn'; s.st = 0.85 + Math.random() * 0.3; }
      else if (s.state === 'warn' && s.st <= 0) { s.state = 'look'; s.st = 0.9 + Math.random() * 1.2; }
      else if (s.state === 'look' && s.st <= 0) { s.state = 'board'; s.st = 1.2 + Math.random() * 2.8 - Math.min(1, s.time / 40); }
      if (inp.hold) { if (s.state === 'look') { if (s.grace <= 0) { s.caught++; s.grace = 1.2; s.pct = Math.max(0, s.pct - 10); s.msg(s.caught >= 3 ? 'PAŁA! Złapana trzeci raz' : 'Złapany! −10%', '#ff5a4a'); beep(180, 0.3, 'sawtooth'); if (s.caught >= 3) s.end(); } }
        else { s.pct = Math.min(100, s.pct + dt * 5.5); if (Math.random() < dt * 8) beep(2000 + Math.random() * 400, 0.01, 'square', 0.015); } }
      s.score = Math.floor(s.pct); if (s.pct >= 100) s.end();
    },
    draw(s, g) { const {W, H} = s, u = Math.min(W, H) / 20;
      g.fillStyle = '#e9e1c8'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f5d3a'; g.fillRect(W * 0.15, H * 0.08, W * 0.7, H * 0.32);
      g.strokeStyle = '#7a5a3a'; g.lineWidth = u * 0.3; g.strokeRect(W * 0.15, H * 0.08, W * 0.7, H * 0.32);
      g.fillStyle = '#eee'; g.font = `${u * 0.9}px Barlow, sans-serif`; g.textAlign = 'left'; g.fillText('Sprawdzian: 2x + 7 = 15', W * 0.2, H * 0.17); g.fillText('Stolica Polski to…', W * 0.2, H * 0.27);
      const tx = W * 0.5, ty = H * 0.47, look = s.state === 'look', warn = s.state === 'warn';
      g.fillStyle = '#7a3e8e'; g.fillRect(tx - u * 1.3, ty, u * 2.6, u * 3.4);
      g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(tx + (warn ? Math.sin(performance.now() / 30) * u * 0.15 : 0), ty - u * 0.6, u * 0.95, 0, 7); g.fill();
      g.fillStyle = '#6b4226'; if (look) { g.beginPath(); g.arc(tx, ty - u * 0.9, u * 1.0, Math.PI, 0); g.fill(); g.fillStyle = '#000'; g.fillRect(tx - u * 0.45, ty - u * 0.7, u * 0.2, u * 0.2); g.fillRect(tx + u * 0.25, ty - u * 0.7, u * 0.2, u * 0.2); g.fillRect(tx - u * 0.3, ty - u * 0.2, u * 0.6, u * 0.1); }
      else { g.beginPath(); g.arc(tx, ty - u * 0.6, u * 1.0, 0, 7); g.fill(); }
      if (warn) { g.fillStyle = '#ff3b30'; g.font = `bold ${u * 2}px "Russo One", sans-serif`; g.textAlign = 'center'; g.fillText('!', tx + u * 1.8, ty - u); }
      g.fillStyle = '#a07a4a'; g.fillRect(W * 0.1, H * 0.72, W * 0.8, H * 0.3);
      g.fillStyle = '#fff'; g.fillRect(W * 0.2, H * 0.75, W * 0.32, H * 0.2); g.fillStyle = '#fffbd0'; g.fillRect(W * 0.58, H * 0.78, W * 0.18, H * 0.12);
      g.fillStyle = '#334'; for (let i = 0; i < 6; i++) g.fillRect(W * 0.6, H * (0.8 + i * 0.016), W * 0.14 * (0.6 + 0.4 * ((i * 37) % 10) / 10), 2);
      g.fillStyle = '#226'; const lines = Math.floor(s.pct / 100 * 10); for (let i = 0; i < lines; i++) g.fillRect(W * 0.22, H * (0.77 + i * 0.017), W * 0.28 * (0.5 + 0.5 * ((i * 53) % 10) / 10), 2);
      g.fillStyle = '#0006'; g.fillRect(W * 0.2, H * 0.68, W * 0.6, u * 0.6); g.fillStyle = '#5fd38a'; g.fillRect(W * 0.2, H * 0.68, W * 0.6 * s.pct / 100, u * 0.6);
      g.fillStyle = '#c33'; g.font = `${u}px "Russo One", sans-serif`; g.textAlign = 'right'; g.fillText('✖'.repeat(s.caught), W * 0.95, H * 0.1);
      if (s.hold) { g.fillStyle = '#f0c8a0'; g.beginPath(); g.ellipse(W * 0.62, H * 0.86, u * 0.8, u * 0.5, 0.3, 0, 7); g.fill(); }
    }},
  shelf: {name: 'Układanie na półkach', at: 'dino', col: '#ff8a3a', dur: 40, tiers: [12, 24, 36],
    rules: 'Na górze pojawia się produkt – wstaw go na właściwą półkę: kliknij / dotknij dział albo wciśnij 1–4. Pomyłka −2, za wolno −1.',
    init(s) { s.cur = null; s.t = 0; s.flash = 0; s.fc = '#5fd38a'; },
    step(s, dt, inp) {
      const P = DINO_PROD, lim = Math.max(1.3, 3.2 - s.time * 0.05);
      if (!s.cur) { s.cur = P[Math.floor(Math.random() * P.length)]; s.t = lim; }
      s.t -= dt; s.flash -= dt;
      let pick = inp.num && inp.num <= 4 ? inp.num - 1 : -1;
      if (pick < 0 && inp.fire && inp.ptr && inp.py > s.H * 0.55) pick = Math.min(3, Math.floor(inp.px / (s.W / 4)));
      if (pick >= 0) { if (DINO_SHELF[pick].k === s.cur.d) { s.score++; s.fc = '#5fd38a'; beep(1000, 0.05, 'triangle'); } else { s.score = Math.max(0, s.score - 2); s.fc = '#ff5a4a'; s.msg('Zła półka! −2', '#ff5a4a'); beep(180, 0.2, 'sawtooth'); } s.flash = 0.2; s.cur = null; }
      else if (s.t <= 0) { s.score = Math.max(0, s.score - 1); s.msg('Za wolno! −1', '#ffcf1a'); s.cur = null; }
    },
    draw(s, g) { const {W, H} = s, u = Math.min(W, H) / 14;
      g.fillStyle = '#f3e9d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff8a3a'; g.fillRect(0, 0, W, H * 0.1);
      if (s.cur) { const lim = Math.max(1.3, 3.2 - s.time * 0.05); drawProd(g, s.cur.k, W / 2, H * 0.32, u * 2.2);
        g.fillStyle = '#333'; g.font = `${u * 0.7}px "Russo One", sans-serif`; g.textAlign = 'center'; g.fillText(s.cur.n, W / 2, H * 0.47);
        g.fillStyle = '#0003'; g.fillRect(W * 0.3, H * 0.13, W * 0.4, u * 0.3); g.fillStyle = '#ff8a3a'; g.fillRect(W * 0.3, H * 0.13, W * 0.4 * Math.max(0, s.t / lim), u * 0.3); }
      DINO_SHELF.forEach((sh, i) => { const x = i * W / 4, y = H * 0.58, w = W / 4;
        g.fillStyle = s.flash > 0 ? s.fc + '55' : '#c8a878'; g.fillRect(x + 6, y, w - 12, H * 0.4 - 6); g.fillStyle = '#8a6a3a'; g.fillRect(x + 6, y + H * 0.26, w - 12, u * 0.25);
        sh.icons.forEach((k, j) => drawProd(g, k, x + w * (0.3 + j * 0.4), y + H * 0.2, u * 0.9));
        g.fillStyle = '#222'; g.font = `${u * 0.55}px "Russo One", sans-serif`; g.textAlign = 'center'; g.fillText((i + 1) + '. ' + sh.n, x + w / 2, y + H * 0.36); });
    }},
  promo: {name: 'Łap promocje', at: 'dino', col: '#ffcf1a', dur: 40, tiers: [8, 18, 28],
    rules: 'Przesuwaj koszyk (mysz / palec albo strzałki) i łap produkty z żółtą metką PROMOCJA (+1). Zgniłe jajka i przeterminowany jogurt omijaj (−2). Zwykłe produkty nic nie dają.',
    init(s) { s.bx = s.W / 2; s.items = []; s.spawn = 0.3; },
    step(s, dt, inp) {
      if (inp.ptr) s.bx += (inp.px - s.bx) * Math.min(1, dt * 18); s.bx = Math.max(40, Math.min(s.W - 40, s.bx + inp.dx * 620 * dt));
      if ((s.spawn -= dt) <= 0) { s.spawn = Math.max(0.28, 0.75 - s.time * 0.011); const r = Math.random(), t = r < 0.4 ? 'promo' : r < 0.65 ? 'bad' : 'norm';
        s.items.push({x: 30 + Math.random() * (s.W - 60), y: -30, vy: 150 + Math.random() * 90 + s.time * 5, t, k: t === 'bad' ? (Math.random() < 0.5 ? 'egg' : 'yog') : DINO_PROD[Math.floor(Math.random() * DINO_PROD.length)].k}); }
      const by = s.H * 0.86, bw = Math.min(s.W, s.H) * 0.14;
      for (const it of s.items) { it.y += it.vy * dt;
        if (!it.done && it.y > by - 20 && it.y < by + 20 && Math.abs(it.x - s.bx) < bw) { it.done = true;
          if (it.t === 'promo') { s.score++; beep(1300, 0.05, 'triangle'); } else if (it.t === 'bad') { s.score = Math.max(0, s.score - 2); s.msg(it.k === 'egg' ? 'Zgniłe jajko! −2' : 'Przeterminowany! −2', '#ff5a4a'); beep(160, 0.2, 'sawtooth'); } else beep(500, 0.03); } }
      s.items = s.items.filter(i => !i.done && i.y < s.H + 40);
    },
    draw(s, g) { const {W, H} = s, u = Math.min(W, H) / 18, by = H * 0.86, bw = Math.min(W, H) * 0.14;
      g.fillStyle = '#f3e9d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#e4d6bd'; for (let y = H * 0.15; y < H * 0.75; y += H * 0.15) g.fillRect(0, y, W, 6);
      for (const it of s.items) { if (it.k === 'egg') { g.fillStyle = '#d9d0b0'; g.beginPath(); g.ellipse(it.x, it.y, u * 0.55, u * 0.7, 0, 0, 7); g.fill(); g.fillStyle = '#6a8a2a'; g.beginPath(); g.arc(it.x + u * 0.15, it.y - u * 0.1, u * 0.2, 0, 7); g.fill(); }
        else if (it.k === 'yog') { g.fillStyle = '#eee'; g.fillRect(it.x - u * 0.5, it.y - u * 0.6, u, u * 1.2); g.fillStyle = '#7a9a3a'; g.fillRect(it.x - u * 0.5, it.y - u * 0.6, u, u * 0.3); g.fillStyle = '#900'; g.font = `bold ${u * 0.35}px Barlow`; g.textAlign = 'center'; g.fillText('2019', it.x, it.y + u * 0.3); }
        else drawProd(g, it.k, it.x, it.y, u * 1.4);
        if (it.t === 'promo') { g.fillStyle = '#ffe14a'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.fillRect(it.x - u * 0.9, it.y - u * 1.3, u * 1.8, u * 0.55); g.strokeRect(it.x - u * 0.9, it.y - u * 1.3, u * 1.8, u * 0.55);
          g.fillStyle = '#d00'; g.font = `bold ${u * 0.4}px Barlow`; g.textAlign = 'center'; g.fillText('PROMOCJA', it.x, it.y - u * 0.88); } }
      g.fillStyle = '#c02a20'; g.beginPath(); g.moveTo(s.bx - bw, by - u * 0.5); g.lineTo(s.bx + bw, by - u * 0.5); g.lineTo(s.bx + bw * 0.8, by + u * 1.2); g.lineTo(s.bx - bw * 0.8, by + u * 1.2); g.fill();
      g.strokeStyle = '#7a1a14'; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(s.bx + i * bw * 0.35, by - u * 0.4); g.lineTo(s.bx + i * bw * 0.3, by + u * 1.1); g.stroke(); }
      g.beginPath(); g.arc(s.bx, by - u * 0.5, bw * 0.6, Math.PI, 0); g.stroke();
    }},
  change: {name: 'Wydaj resztę', at: 'dino', col: '#5fd38a', dur: 50, tiers: [4, 8, 12], msgY: 0.88,
    rules: 'Klient płaci – wydaj dokładnie tyle reszty, ile trzeba. Klikaj monety i banknoty (albo 1–8), potem WYDAJ (spacja). COFNIJ (Backspace) zeruje. Dobrze: +1, szybko (do 8 s): +1 extra. Źle: −1.',
    init(s) { s.cust = null; },
    step(s, dt, inp) {
      if (!s.cust) { const price = Math.round((1 + Math.random() * (s.time < 20 ? 25 : 70)) * 10) / 10, paid = [10, 20, 50, 100].find(b => b > price);
        s.cust = {price, paid, due: Math.round((paid - price) * 100), t: 0}; s.given = 0; }
      s.cust.t += dt;
      const L = changeLayout(s); let act = null;
      if (inp.num && inp.num <= 8) act = L.coins[inp.num - 1];
      if (inp.back) act = {k: 'undo'};
      if (inp.fire && !inp.ptr) act = {k: 'give'};
      if (inp.fire && inp.ptr) act = L.coins.concat(L.btns).find(b => inp.px > b.x && inp.px < b.x + b.w && inp.py > b.y && inp.py < b.y + b.h) || null;
      if (!act) return;
      if (act.v) { s.given += act.v; beep(1500 + act.v / 10, 0.03, 'square', 0.03); }
      else if (act.k === 'undo') { s.given = 0; beep(400, 0.05); }
      else if (act.k === 'give') { if (s.given === s.cust.due) { const fast = s.cust.t < 8; s.score += fast ? 2 : 1; s.msg(fast ? 'Szybko i dokładnie! +2' : 'Dziękuję! +1', '#5fd38a'); beep(1200, 0.08, 'triangle'); beep(1600, 0.1, 'triangle', 0.05, 0.08); }
        else { s.score = Math.max(0, s.score - 1); s.msg((s.given > s.cust.due ? 'Za dużo' : 'Za mało') + '! −1', '#ff5a4a'); beep(180, 0.25, 'sawtooth'); } s.cust = null; }
    },
    draw(s, g) { const {W, H} = s, u = Math.min(W, H) / 16, L = changeLayout(s), zl = v => (v / 100).toFixed(2).replace('.', ',') + ' zł';
      g.fillStyle = '#f3e9d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#5fd38a'; g.fillRect(0, 0, W, H * 0.09);
      if (s.cust) { const c = s.cust; g.fillStyle = '#222'; g.textAlign = 'center';
        g.font = `${u * 0.7}px Barlow, sans-serif`; g.fillText(`Zakupy: ${zl(Math.round(c.price * 100))}   ·   Klient daje: ${c.paid} zł`, W / 2, H * 0.17);
        g.font = `${u * 1.1}px "Russo One", sans-serif`; g.fillStyle = '#0a6a3a'; g.fillText('Reszta: ' + zl(c.due), W / 2, H * 0.27);
        g.font = `${u * 0.9}px "Russo One", sans-serif`; g.fillStyle = s.given > c.due ? '#c33' : '#333'; g.fillText('Wydajesz: ' + zl(s.given), W / 2, H * 0.36); }
      g.textAlign = 'center'; L.coins.forEach((b, i) => { const note = b.v >= 1000; g.fillStyle = note ? (b.v === 1000 ? '#c8a06a' : '#6a8ac8') : b.v >= 100 ? '#e0c060' : '#c8c8c8';
        g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); if (note) g.roundRect(b.x, b.y, b.w, b.h, 6); else g.arc(b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#222'; g.font = `${Math.min(u * 0.6, b.w * 0.2)}px "Russo One", sans-serif`; g.fillText(b.v >= 100 ? b.v / 100 + ' zł' : b.v + ' gr', b.x + b.w / 2, b.y + b.h / 2 + u * 0.2);
        g.font = `${u * 0.35}px Barlow`; g.fillText(i + 1, b.x + b.w / 2, b.y + b.h - 2); });
      for (const b of L.btns) { g.fillStyle = b.k === 'give' ? '#5fd38a' : '#d9d4c8'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 10); g.fill(); g.stroke();
        g.fillStyle = '#000'; g.font = `${u * 0.7}px "Russo One", sans-serif`; g.fillText(b.k === 'give' ? 'WYDAJ' : 'COFNIJ', b.x + b.w / 2, b.y + b.h / 2 + u * 0.25); }
    }},
  queue: {name: 'Kolejka do kasy', at: 'dino', col: '#5fd3ff', dur: 50, tiers: [10, 18, 26],
    rules: 'Klienci wchodzą z zakupami. Kieruj ich do jednej z 3 kas (klik / dotknij kasę albo 1–3), żeby kolejki były krótkie. Obsłużony klient +1. Kto czeka w kolejce ponad 12 s albo za długo stoi w drzwiach – wychodzi wściekły (−2).',
    init(s) { s.tills = [[], [], []]; s.door = []; s.spawn = 0.5; s.prog = [0, 0, 0]; },
    step(s, dt, inp) {
      if ((s.spawn -= dt) <= 0) { s.spawn = Math.max(1.1, 2.6 - s.time * 0.03) * (0.6 + Math.random() * 0.8); if (s.door.length < 4) s.door.push({n: 1 + Math.floor(Math.random() * (s.time < 15 ? 6 : 12)), w: 0, q: 0, c: SHIRTS[Math.floor(Math.random() * SHIRTS.length)]}); }
      for (const c of s.door) c.w += dt;
      const out = s.door.findIndex(c => c.w > 5); if (out >= 0) { s.door.splice(out, 1); s.score = Math.max(0, s.score - 2); s.msg('Wyszedł z drzwi! −2', '#ff5a4a'); beep(180, 0.2, 'sawtooth'); }
      let pick = inp.num && inp.num <= 3 ? inp.num - 1 : -1;
      if (pick < 0 && inp.fire && inp.ptr && inp.py > s.H * 0.25) pick = Math.min(2, Math.floor(inp.px / (s.W / 3)));
      if (pick >= 0 && s.door.length) { const c = s.door.shift(); s.tills[pick].push(c); beep(800, 0.04); }
      s.tills.forEach((q, i) => { for (const c of q) c.q += dt;
        if (q.length) { q[0].n -= dt * 1.6; if (q[0].n <= 0) { q.shift(); s.score++; beep(1400, 0.05, 'triangle'); } }
        const bad = q.findIndex((c, j) => j > 0 && c.q > 12); if (bad > 0) { q.splice(bad, 1); s.score = Math.max(0, s.score - 2); s.msg('Kolejka za długa! −2', '#ff5a4a'); beep(180, 0.2, 'sawtooth'); } });
    },
    draw(s, g) { const {W, H} = s, u = Math.min(W, H) / 18;
      g.fillStyle = '#f3e9d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff8a3a'; g.fillRect(0, 0, W, H * 0.07);
      g.fillStyle = '#bbb'; g.fillRect(W * 0.05, H * 0.1, W * 0.9, H * 0.13); g.fillStyle = '#333'; g.font = `${u * 0.6}px "Russo One", sans-serif`; g.textAlign = 'left'; g.fillText('DRZWI', W * 0.06, H * 0.13);
      s.door.forEach((c, i) => { const x = W * 0.2 + i * u * 2.6, y = H * 0.18; drawShopper(g, x, y, u, c.c, Math.min(1, c.w / 5));
        g.fillStyle = '#000'; g.font = `${u * 0.55}px Barlow`; g.textAlign = 'center'; g.fillText('🛒' + Math.ceil(c.n), x, y + u * 1.4); });
      s.tills.forEach((q, i) => { const x = i * W / 3, w = W / 3;
        g.fillStyle = '#ddd2bd'; g.fillRect(x + 8, H * 0.27, w - 16, H * 0.7); g.fillStyle = '#555'; g.fillRect(x + w * 0.2, H * 0.86, w * 0.6, H * 0.08);
        g.fillStyle = '#fff'; g.font = `${u * 0.7}px "Russo One", sans-serif`; g.textAlign = 'center'; g.fillText('KASA ' + (i + 1), x + w / 2, H * 0.92);
        q.slice(0, 6).forEach((c, j) => { const y = H * 0.78 - j * u * 2.1; drawShopper(g, x + w / 2, y, u, c.c, j > 0 ? Math.min(1, c.q / 12) : 0);
          g.fillStyle = '#000'; g.font = `${u * 0.5}px Barlow`; g.fillText('🛒' + Math.ceil(c.n), x + w / 2 + u * 1.5, y + u * 0.2); });
        if (q.length > 6) { g.fillStyle = '#c33'; g.fillText('+' + (q.length - 6), x + w / 2, H * 0.3); } });
    }},
  torch: {name: 'Latarka w Nawiedzarce', at: 'haunt', col: '#9b5cff', dur: 40, tiers: [6, 14, 22],
    rules: 'Ciemno jak w grobie. Świeć latarką (mysz / palec albo strzałki) i klikaj duchy (spacja), zanim znikną. Nie klikaj w lustro!',
    init(s) { s.lx = s.W / 2; s.ly = s.H / 2; s.ghosts = []; s.spawn = 0.8; },
    step(s, dt, inp) {
      if (inp.ptr) { s.lx = inp.px; s.ly = inp.py; }
      s.lx = Math.max(0, Math.min(s.W, s.lx + inp.dx * 480 * dt)); s.ly = Math.max(0, Math.min(s.H, s.ly + inp.dy * 480 * dt));
      if ((s.spawn -= dt) <= 0) { s.spawn = Math.max(0.5, 1.3 - s.time * 0.02); const mir = Math.random() < 0.15;
        s.ghosts.push({x: s.W * (0.08 + Math.random() * 0.84), y: s.H * (0.15 + Math.random() * 0.75), t: 2.6 - Math.min(1.2, s.time * 0.03), ph: Math.random() * 6, mir}); }
      for (const q of s.ghosts) { q.t -= dt; q.ph += dt * 3; }
      const R = Math.min(s.W, s.H) * 0.16;
      if (inp.fire) { const q = s.ghosts.find(q => Math.hypot(q.x - s.lx, q.y - s.ly) < R && Math.hypot(q.x - (inp.ptr ? inp.px : s.lx), q.y - (inp.ptr ? inp.py : s.ly)) < R * 0.6);
        if (q) { q.t = 0; if (q.mir) { s.score = Math.max(0, s.score - 2); s.msg('Lustro! −2', '#ff5a4a'); beep(150, 0.3, 'sawtooth'); } else { s.score++; beep(600, 0.15, 'sine'); beep(300, 0.2, 'sine', 0.05, 0.08); } } }
      s.ghosts = s.ghosts.filter(q => q.t > 0);
    },
    draw(s, g) { const {W, H} = s, u = Math.min(W, H) / 14, R = Math.min(W, H) * 0.16;
      g.fillStyle = '#2a2230'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#3a2f40'; for (let x = 0; x < W; x += W / 8) g.fillRect(x, 0, 3, H);
      for (const q of s.ghosts) { const bob = Math.sin(q.ph) * u * 0.2, a = Math.min(1, q.t * 2);
        if (q.mir) { g.fillStyle = '#8a6a3a'; g.fillRect(q.x - u * 0.7, q.y - u * 1.0, u * 1.4, u * 2); g.fillStyle = `rgba(170,200,220,${a})`; g.fillRect(q.x - u * 0.55, q.y - u * 0.85, u * 1.1, u * 1.7); continue; }
        g.fillStyle = `rgba(240,240,255,${a})`; g.beginPath(); g.arc(q.x, q.y - u * 0.3 + bob, u * 0.6, Math.PI, 0); g.lineTo(q.x + u * 0.6, q.y + u * 0.5 + bob);
        for (let i = 0; i < 4; i++) g.lineTo(q.x + u * (0.45 - i * 0.3), q.y + u * (i % 2 ? 0.5 : 0.3) + bob); g.fill();
        g.fillStyle = '#000'; g.beginPath(); g.arc(q.x - u * 0.2, q.y - u * 0.35 + bob, u * 0.1, 0, 7); g.arc(q.x + u * 0.2, q.y - u * 0.35 + bob, u * 0.1, 0, 7); g.fill(); }
      g.save(); g.fillStyle = 'rgba(0,0,0,.97)'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(s.lx + R, s.ly); g.arc(s.lx, s.ly, R, 0, Math.PI * 2, true); g.fill('evenodd');
      const rg = g.createRadialGradient(s.lx, s.ly, R * 0.5, s.lx, s.ly, R); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,.9)'); g.fillStyle = rg; g.beginPath(); g.arc(s.lx, s.ly, R, 0, 7); g.fill(); g.restore();
    }},
};
const mg = {on: false, k: null, s: null, phase: 'intro', spots: []};
function setupMiniGames() {
  for (const [k, d] of Object.entries(MGAMES)) {
    let p = d.at === 'haunt' ? (haunt.sign && {x: haunt.sign.x, y: haunt.sign.y}) : PLACE[d.at]; if (!p) continue;
    let q = null; for (let r = 4; r < 22 && !q; r += 2) for (let a = 0; a < 6.28 && !q; a += 0.5) { const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (!collideCircle(x, y, 0.8) && surfaceAt(x, y) !== 'paved' && mg.spots.every(o => Math.hypot(o.x - x, o.y - y) > 3.2)) q = {x, y}; }
    mg.spots.push({k, ...(q || p)});
  }
}
const nearMG = () => player.mode === 'foot' && !(ped.down > 0) && mg.spots.find(s => Math.hypot(s.x - ped.x, s.y - ped.y) < 5);
let drunkT = 6;
function stepMGWorld() {
  if ((drunkT -= 1 / 120) <= 0) { drunkT = 9 + Math.random() * 10; const a = actor(), d = drunks.find(d => !d.gone && Math.hypot(d.x - a.x, d.y - a.y) < 30); if (d) playSfx('zul', d.x, d.y, 0.8); }
  if (player.mode === 'foot' && hintTimer <= 0 && !(ped.down > 0)) { const r = riders.find(r => !r.gone && !r.flee && Math.hypot(r.x - ped.x, r.y - ped.y) < 2.6); if (r) hint((isTouch ? 'WSIĄDŹ' : 'E') + (r.kind === 'scooter' ? ' – zabierz hulajnogę' : ' – zabierz rower'), 0.4); }
  const s = nearMG(); if (s && hintTimer <= 0) { const cd = mgCool(s.k);
    hint(cd > 0 ? `${MGAMES[s.k].name} – zagrasz za ${Math.ceil(cd)} s` : `${isTouch ? 'WEJDŹ' : 'E'} – mini gra: ${MGAMES[s.k].name} (wpisowe ${fmt(MG_FEE)})`, 0.5); }
}
const mgCool = k => Math.max(0, ((prog.mgT || {})[k] || 0) + MG_COOL - (Date.now() / 1000));
function drawMGSpots(visP) {
  const t = performance.now() / 1000;
  for (const s of mg.spots) { if (!visP(s.x, s.y)) continue; const d = MGAMES[s.k], ready = mgCool(s.k) <= 0;
    ctx.save(); ctx.translate(s.x, s.y); ctx.globalAlpha = ready ? 1 : 0.45;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(0.15, 0.2, 1.0, 0, 7); ctx.fill();
    ctx.fillStyle = d.col; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.arc(0, 0, 0.95 + (ready ? Math.sin(t * 4) * 0.06 : 0), 0, 7); ctx.fill(); ctx.stroke();
    ctx.scale(0.04, 0.04); ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎮', 0, 2); ctx.restore(); }
}
function openMG(k) {
  if (mgCool(k) > 0) { hint('Jeszcze nie – zagrasz za ' + Math.ceil(mgCool(k)) + ' s', 1.6); return; }
  unlockMouse(); mg.on = true; mg.k = k; mg.phase = 'intro'; for (const q in keys) keys[q] = 0;
  const d = MGAMES[k], el = $('mg'); el.hidden = false; el.style.setProperty('--mgc', d.col);
  $('mgTitle').textContent = d.name; mgPanel(`<p>${d.rules}</p><p class="pay">Wpisowe: <b>${fmt(MG_FEE)} pkt</b> · słabo: <b>−${fmt(MG_FEE + 3000)}</b> · dobrze: <b>+${fmt(10000 * prog.mult)}</b> · rewelacyjnie: <b>+${fmt(25000 * prog.mult)}</b></p>` +
    (prog.mgBest?.[k] != null ? `<p>Twój rekord: <b>${prog.mgBest[k]}${d.unit || ''}</b></p>` : ''), [['Graj!', () => startMG()], ['Wyjdź', closeMG]]);
  mgResize(); mgDraw();
}
function mgPanel(html, btns) { const p = $('mgPanel'); p.innerHTML = '<div class="in">' + html + '</div>'; const b = document.createElement('div'); b.className = 'bb';
  for (const [t, f] of btns) { const x = document.createElement('button'); x.textContent = t; x.onclick = f; b.append(x); } p.append(b); p.hidden = false; b.querySelector('button').focus(); }
function startMG() {
  if (prog.score < MG_FEE) { hint('Za mało punktów na wpisowe', 2); closeMG(); return; }
  prog.score -= MG_FEE; saveProgress();
  const d = MGAMES[mg.k], cv2 = $('mgc');
  const s = mg.s = {W: cv2.clientWidth, H: cv2.clientHeight, time: 0, left: d.dur, score: 0, msgs: [], done: false};
  s.msg = (t, c) => s.msgs.push({t, c, life: 1.2}); s.end = () => { s.done = true; };
  d.init(s); mg.phase = 'play'; $('mgPanel').hidden = true; mgInp.fire = false;
}
function finishMG() {
  if (mg.k === 'sled') return sledFinish();
  if (mg.k === 'jump') return jumpFinish();
  const d = MGAMES[mg.k], s = mg.s, [t1, t2, t3] = d.tiers; mg.phase = 'end';
  prog.mgT = prog.mgT || {}; prog.mgT[mg.k] = Date.now() / 1000; prog.mgBest = prog.mgBest || {};
  const rec = prog.mgBest[mg.k] == null || s.score > prog.mgBest[mg.k]; if (rec) prog.mgBest[mg.k] = s.score;
  let pts, head, col;
  if (s.score < t1) { pts = -3000; head = 'SŁABO…'; col = '#ff5a4a'; }
  else if (s.score < t2) { pts = Math.round(MG_FEE * 1.5); head = 'MOŻE BYĆ'; col = '#ffcf1a'; }
  else if (s.score < t3) { pts = 10000 * prog.mult; head = 'DOBRZE!'; col = '#5fd38a'; }
  else { pts = 25000 * prog.mult; head = 'REWELACJA!'; col = '#5fd3ff'; }
  if (rec && s.score >= t2) pts += 5000;
  if (pts < 0) { prog.score = Math.max(0, prog.score + pts); } else { const a = actor(); addScore(pts, a.x, a.y, d.name); }
  stat('minigames'); saveProgress();
  [523, 659, 784].forEach((f, i) => beep(pts > 0 ? f : 300 - i * 60, 0.18, 'triangle', 0.06, i * 0.1));
  mgPanel(`<h3 style="color:${col}">${head}</h3><p>Wynik: <b>${s.score}${d.unit || ''}</b>${rec ? ' · <b>nowy rekord!</b>' : ''}</p><p class="pay">${pts >= 0 ? '+' + fmt(pts) : '−' + fmt(-pts + MG_FEE)} pkt ${pts >= 0 ? '' : '(z wpisowym)'}</p><p><small>Progi: ${t1} / ${t2} / ${t3}${d.unit || ''}. Następna gra tutaj za ${Math.round(MG_COOL / 60 * 10) / 10} min.</small></p>`, [['Wróć do gry', closeMG]]);
}
function closeMG() { if (r3mod && r3mod.rideHide) r3mod.rideHide(); mg.on = false; mg.s = null; $('mg').hidden = true; $('mgPanel').hidden = true; }
const mgInp = {px: 0, py: 0, ptr: false, fire: false, hold: false};
function mgResize() { const c = $('mgc'), r = c.getBoundingClientRect(); c.width = r.width * DPR; c.height = r.height * DPR; if (mg.s) { mg.s.W = r.width; mg.s.H = r.height; } }
function stepMG(dt) {
  const s = mg.s; if (!s || mg.phase !== 'play') return;
  const inp = {dx: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy: (keys.down ? 1 : 0) - (keys.up ? 1 : 0), num: mgInp.num, back: mgInp.back, fire: mgInp.fire, hold: mgInp.hold || mgKeyHold, ptr: mgInp.ptr, px: mgInp.px, py: mgInp.py};
  mgInp.fire = false; mgInp.num = 0; mgInp.back = false; s.hold = inp.hold; s.time += dt; s.left -= dt;
  MGAMES[mg.k].step(s, dt, inp);
  for (const m of s.msgs) m.life -= dt; s.msgs = s.msgs.filter(m => m.life > 0);
  if (s.left <= 0 || s.done) finishMG();
}
function mgDraw() {
  const c = $('mgc'), g = c.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const s = mg.s || {W: c.clientWidth, H: c.clientHeight, time: 0, score: 0, msgs: []};
  if (!mg.s) { const d = MGAMES[mg.k]; const tmp = {...s, msg() {}, end() {}}; d.init(tmp); d.draw(tmp, g); return; }
  const ride3 = mg.k === 'sled' || mg.k === 'jump';
  if (ride3 && !r3mod && !r3loading) { r3loading = true; import('./game3d.js?v=0.93').then(m => { r3mod = m; }).catch(() => {}); }
  s.r3 = ride3 && r3mod && r3mod.rideDraw ? r3mod.rideDraw(mg.k, s, c) : false; if (!s.r3 && r3mod && r3mod.rideHide) r3mod.rideHide();
  MGAMES[mg.k].draw(s, g);
  $('mgScore').textContent = s.score + (MGAMES[mg.k].unit || ''); $('mgTime').textContent = mg.k === 'jump' ? '' : mg.k === 'sled' ? s.time.toFixed(1).replace('.', ',') + ' s' : Math.max(0, Math.ceil(s.left)) + ' s';
  g.textAlign = 'center'; g.font = `${Math.min(s.W, s.H) / 18}px "Russo One", sans-serif`;
  const my = MGAMES[mg.k].msgY || 0.3; s.msgs.forEach((m, i) => { g.globalAlpha = Math.min(1, m.life * 2); g.fillStyle = m.c; g.strokeStyle = '#000'; g.lineWidth = 4; g.strokeText(m.t, s.W / 2, s.H * my + i * 40 - (1.2 - m.life) * 30); g.fillText(m.t, s.W / 2, s.H * my + i * 40 - (1.2 - m.life) * 30); });
  g.globalAlpha = 1;
}
let mgKeyHold = false;
{
  const c = document.getElementById('mgc');
  const pos = e => { const r = c.getBoundingClientRect(); mgInp.px = e.clientX - r.left; mgInp.py = e.clientY - r.top; };
  c.addEventListener('pointerdown', e => { e.preventDefault(); pos(e); mgInp.ptr = true; mgInp.fire = true; mgInp.hold = true; try { c.setPointerCapture(e.pointerId); } catch (_) {} });
  c.addEventListener('pointermove', e => { pos(e); if (e.pointerType === 'mouse' || mgInp.hold) mgInp.ptr = true; });
  for (const ev of ['pointerup', 'pointercancel']) c.addEventListener(ev, () => { mgInp.hold = false; });
  addEventListener('resize', () => { if (mg.on) mgResize(); });
}

// ---------------------------------------------------------------- helicopter
function fireMG(c) {                                // helicopter chin gun: fast bullets (same as the hand guns), no explosions
  const fx0 = Math.cos(c.h), fy0 = Math.sin(c.h), sx = c.x + fx0 * 3, sy = c.y + fy0 * 3;
  if (noFireZone(c.x, c.y) || noFireZone(c.x + fx0 * 40, c.y + fy0 * 40)) { c.reload2 = 0.6; hint('Tu są dzieci – tu się nie strzela', 1.5); return; }
  c.reload2 = 0.07; const hh = c.h + (Math.random() - 0.5) * 0.05;
  bullets.push({x: sx, y: sy, x0: sx, y0: sy, vx: Math.cos(hh) * 150 + c.vx, vy: Math.sin(hh) * 150 + c.vy, dmg: 9, range: 75, t: 0});
  fx.push({x: sx, y: sy, vx: 0, vy: 0, t: 0, T: 0.06, r0: 0.5, r1: 0.9, col: '255,230,150', a: 1, add: true});
  if (Math.random() < 0.5) beep(150 + Math.random() * 60, 0.03, 'square', 0.035); noise(c.x, c.y, 40);
}
const heliKey = {up: 0, down: 0}, teslaKey = {up: 0, down: 0};
addEventListener('blur', () => { heliKey.up = heliKey.down = teslaKey.up = teslaKey.down = 0; });
function stepHeli(c, inp, dt) {
  const mine = isMine(c);
  if (mine) {                                       // Q climbs, F descends; holding gas on the ground lifts off a little (touch screens)
    const tz = c.kind === 'roadsterAir', v = tz ? (teslaKey.up ? 0.3 : 0) - (teslaKey.down ? 0.35 : 0) + (inp.up && c.alt < 0.05 ? 0.4 : 0) : (heliKey.up ? 0.55 : 0) - (heliKey.down ? 0.55 : 0) + (!tz && inp.up && c.alt < 0.3 ? 0.4 : 0);
    let a = Math.max(0, Math.min(1, (c.alt || 0) + v * dt));
    if (a < 0.12 && v < 0 && buildingHit(c.x, c.y, 2.5)) { a = 0.12; if (hintTimer <= 0) hint('Tu nie wylądujesz – znajdź płaski teren', 1.2); }
    if (a === 0 && (c.alt || 0) > 0.02) { const sp = Math.hypot(c.vx, c.vy); hint(sp < 9 || c.kind === 'roadsterAir' ? 'Wylądowałeś!' : 'Twarde lądowanie!', 1.4); if (sp >= 9 && c.kind !== 'roadsterAir') damage(c, sp * 3); beep(200, 0.1); }
    c.alt = a;
  } else c.alt = Math.max(0, Math.min(1, (c.alt || 0) - 0.5 * dt));
  c.rotor = (c.rotor || 0) + dt * (8 + 30 * (mine ? 1 : c.alt));
  if (c.alt < 0.15 && (!mine || c.alt < 0.04)) { c.vx *= Math.exp(-dt * 3); c.vy *= Math.exp(-dt * 3); c.x += c.vx * dt; c.y += c.vy * dt; c.vf = 0; return 0; }
  const fx0 = Math.cos(c.h), fy0 = Math.sin(c.h);
  c.h += (inp.right - inp.left) * 1.7 * dt * Math.max(0.3, c.alt);
  const want = (inp.up * K(c).top * (mine && boost.on ? 2 : 1) - inp.down * 12) * c.alt, k = Math.min(1, dt * 1.1);
  c.vx += (fx0 * want - c.vx) * k; c.vy += (fy0 * want - c.vy) * k;
  c.x += c.vx * dt; c.y += c.vy * dt; clampToMap(c, 4);
  c.vf = c.vx * fx0 + c.vy * fy0; c.braking = false; c.reverse = false;
  return c.vf;
}
function drawHeli(c) {
  if (K(c).plane) return drawPlane(c);
  const a = c.alt || 0, sh = a * 5;
  if (c.kind === 'roadsterAir') { const k = K(c), sh = a * 14; ctx.save(); ctx.translate(c.x + 0.6 + sh, c.y + 0.7 + sh * 1.2); ctx.rotate(c.h); ctx.fillStyle = `rgba(0,0,0,${0.35 - a * 0.15})`; ctx.beginPath(); ctx.roundRect(-k.L / 2, -k.W / 2, k.L, k.W, 0.6); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h); const sc = 1 + a * 0.5; ctx.scale(sc, sc); if (c.sprite) ctx.drawImage(c.sprite, -k.L / 2, -k.W / 2, k.L, k.W);
    for (const [wx, wy] of [[-1.2, -0.95], [-1.2, 0.95], [1.25, -0.95], [1.25, 0.95]]) {   // flames shooting out of the wheels
      const f = 0.8 + Math.random() * 0.5, gr = ctx.createRadialGradient(wx, wy, 0, wx, wy, 0.75 * f);
      gr.addColorStop(0, 'rgba(255,255,210,.95)'); gr.addColorStop(0.35, 'rgba(255,190,40,.85)'); gr.addColorStop(0.75, 'rgba(255,80,10,.5)'); gr.addColorStop(1, 'rgba(255,40,0,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(wx, wy, 0.75 * f, 0, 7); ctx.fill(); }
    ctx.restore(); return; }
  ctx.save(); ctx.translate(c.x + 0.6 + sh, c.y + 0.7 + sh * 1.2); ctx.rotate(c.h); ctx.fillStyle = `rgba(0,0,0,${0.35 - a * 0.12})`;
  ctx.beginPath(); ctx.ellipse(0.6, 0, 2.6, 1.15, 0, 0, 7); ctx.fill(); ctx.fillRect(-4.6, -0.25, 4, 0.5); ctx.beginPath(); ctx.arc(0.6, 0, 5.2, 0, 7); ctx.fillStyle = `rgba(0,0,0,${0.08})`; ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h); const s = (1 + a * 0.12) * K(c).L / 9.6; ctx.scale(s, s);
  if (c.kind === 'apache') { ctx.fillStyle = '#3a4228'; ctx.fillRect(-0.6, -2.3, 1.2, 4.6); ctx.fillStyle = '#c03a2a'; for (const y of [-2.1, -1.7, 1.7, 2.1]) ctx.fillRect(-0.9, y - 0.15, 1.9, 0.3); ctx.fillStyle = '#222'; ctx.fillRect(2.4, -0.08, 1.4, 0.16); }
  ctx.fillStyle = '#3f4a2e'; ctx.fillRect(-4.6, -0.22, 4.2, 0.44); ctx.fillRect(-4.9, -0.9, 0.5, 1.8);
  ctx.fillStyle = '#4d5a37'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 0.08;
  ctx.beginPath(); ctx.ellipse(0.6, 0, 2.5, 1.1, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#26333d'; ctx.beginPath(); ctx.ellipse(2.2, 0, 0.9, 0.75, 0, -1.4, 1.4); ctx.fill();
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(-0.2, -1.55, 1.4, 0.3); ctx.fillRect(-0.2, 1.25, 1.4, 0.3);
  ctx.fillStyle = '#d8d8d0'; ctx.fillRect(0.2, -1.6, 0.9, 0.12); ctx.fillRect(0.2, 1.48, 0.9, 0.12);
  ctx.fillStyle = 'rgba(30,30,30,.85)'; const r = c.rotor || 0;
  for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(0.4, 0); ctx.rotate(r + i * Math.PI / 2); ctx.fillRect(0, -0.16, 5.2, 0.32); ctx.restore(); }
  ctx.fillStyle = 'rgba(80,80,80,.18)'; ctx.beginPath(); ctx.arc(0.4, 0, 5.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0.4, 0, 0.35, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(-4.65, 0); ctx.rotate(r * 2.3); ctx.fillStyle = 'rgba(30,30,30,.8)'; ctx.fillRect(-0.9, -0.08, 1.8, 0.16); ctx.restore();
  if (c.dead) { ctx.fillStyle = 'rgba(20,15,10,.6)'; ctx.beginPath(); ctx.ellipse(0.6, 0, 2.5, 1.1, 0, 0, 7); ctx.fill(); }
  ctx.restore(); drawSmoke(c);
}

// ---------------------------------------------------------------- bonus vehicles and the army
const BONUS_ORDER = ['tank', 'monster', 'tank', 'heli', 'tank', 'arty'], BONUS_STEP = 120000, BONUS_FIRST = 60000;
let bonusVeh = null, jets = [], bombs = [], armyShown = '';
const ARMY_T = {tank: 75, monster: 60, heli: 55, arty: 70};
function bonusSpot() {
  const dino = buildings.find(b => b.lb === 'Dino'); const cx = dino ? dino.roof.cx[0] : 0, cy = dino ? dino.roof.cx[1] : 0;
  for (let t = 0; t < 600; t++) {
    const a = Math.random() * 6.28, d = 12 + Math.random() * 40, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, h = Math.random() * 6.28;
    const tmp = {x, y, h, kind: 'tank'};
    if (carCircles(tmp).some(([qx, qy]) => collideCircle(qx, qy, KINDS.tank.R + 0.3) || !postFree(qx, qy, KINDS.tank.R) || cars.some(o => Math.hypot(o.x - qx, o.y - qy) < 6))) continue;
    if (surfaceAt(x, y) === 'water') continue;
    return [x, y, h];
  }
  return [cx + 20, cy + 20, 0];
}
function spawnBonus(kind, announce = true) {
  const [x, y, h] = bonusSpot();
  const c = makeCar(x, y, h, 4, kind); c.hp = 100; cars.push(c); bonusVeh = c; c.armyT = null; c.reload = 0;
  prog.bonusReady = kind; saveProgress();
  if (announce) { banner('BONUS!', `Pod Dino czeka ${KINDS[kind].name.toLowerCase()} – ${KINDS[kind].desc}. Jedź po niego!`, 5, '#ffcf1a'); [392, 523, 659, 784].forEach((f, i) => beep(f, 0.18, 'square', 0.06, i * 0.1)); }
}
function stepBonus(dt) {
  prog.bonusNext ??= BONUS_FIRST; prog.bonusIdx ??= 0;
  if (!bonusVeh && prog.bonusReady) spawnBonus(prog.bonusReady, false);
  if (!bonusVeh && prog.score >= prog.bonusNext) {
    const kind = BONUS_ORDER[prog.bonusIdx % BONUS_ORDER.length]; prog.bonusIdx++; prog.bonusNext = prog.score + BONUS_STEP; spawnBonus(kind);
  }
  const c = bonusVeh;
  if (c && !c.dead) {
    for (const o of [c]) o.reload = Math.max(0, (o.reload || 0) - dt), o.recoil = Math.max(0, (o.recoil || 0) - dt * 3);
    if (c.armyT === null && isMine(c)) { c.armyT = ARMY_T[c.kind] || 60; prog.bonusReady = null; saveProgress();
      hint(KINDS[c.kind].name + ' – ' + KINDS[c.kind].desc + (K(c).gun ? (isTouch ? ' · OGIEŃ strzela' : ' · Spacja strzela') : ''), 4); }
    if (c.armyT !== null) {
      const before = c.armyT; c.armyT -= dt;
      if (before > 8 && c.armyT <= 8) { banner('NALOT!', 'Wojsko wysłało samoloty. Zaraz rozwalą twój ' + KINDS[c.kind].name.toLowerCase() + '!', 4, '#ff5a4a'); for (let i = 0; i < 6; i++) beep(i % 2 ? 660 : 880, 0.25, 'sawtooth', 0.05, i * 0.3); }
      if (before > 0 && c.armyT <= 0) airStrike(c);
    }
  }
  // jets and bombs
  for (let i = jets.length - 1; i >= 0; i--) { const j = jets[i]; j.t += dt; j.x += j.vx * dt; j.y += j.vy * dt;
    for (const b of j.drops) if (!b.done && j.t >= b.at) { b.done = true; bombs.push({x: j.x, y: j.y, tx: b.tx(), ty: b.ty(), t: 0, T: 0.9, kill: b.kill}); }
    if (j.t > j.T) jets.splice(i, 1); }
  for (let i = bombs.length - 1; i >= 0; i--) { const b = bombs[i]; b.t += dt; const f = Math.min(1, b.t / b.T); b.cx = b.x + (b.tx - b.x) * f; b.cy = b.y + (b.ty - b.y) * f;
    if (f >= 1) { bombs.splice(i, 1); explode(b.tx, b.ty, 7.5, null, false); if (b.kill && bonusVeh && !bonusVeh.dead) killBonus(); } }
  if (c && c.dead && !isMine(c) && (c.deadT = (c.deadT || 0) + dt) > 12 && !inView(c.x, c.y, 8)) { cars.splice(cars.indexOf(c), 1); bonusVeh = null; }
  // the village rebuilds itself once the shooting is over
  if (!(bonusVeh && !bonusVeh.dead && bonusVeh.armyT !== null) && clock - lastSmash > 40 && Math.random() < dt * 2)
    for (const b of buildings) if (b.destroyed && !inView(b.roof.cx[0], b.roof.cx[1], 20)) { b.destroyed = false; break; }
}
function airStrike(c) {
  const a = Math.random() * 6.28, ux = Math.cos(a), uy = Math.sin(a), sp = 150;
  for (const off of [-9, 9]) {
    const px = -uy * off, py = ux * off, sx = c.x - ux * 320 + px, sy = c.y - uy * 320 + py;
    const j = {x: sx, y: sy, vx: ux * sp, vy: uy * sp, h: a, t: 0, T: 640 / sp, drops: []};
    for (const d of [-36, -18, 0, 18]) { const lead = 0.9;          // release so the bomb lands on the line through the target
      j.drops.push({at: (320 + d) / sp - lead, tx: () => (d === 0 && off < 0 ? bonusVeh?.x ?? c.x : c.x + ux * d + px * 0.6), ty: () => (d === 0 && off < 0 ? bonusVeh?.y ?? c.y : c.y + uy * d + py * 0.6), kill: d === 0 && off < 0}); }
    jets.push(j);
  }
  if (ac && sound) { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length) ** 2;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(400, ac.currentTime); f.frequency.linearRampToValueAtTime(1600, ac.currentTime + 1.5); f.frequency.linearRampToValueAtTime(300, ac.currentTime + 3);
    const g = ac.createGain(); g.gain.value = 0.4; n.buffer = b; n.connect(f); f.connect(g); g.connect(master); n.start(); }
}
function killBonus() {
  const c = bonusVeh; explode(c.x, c.y, 9, null, false); c.dead = true; c.hp = 0; c.alt = 0; c.armyT = null;
  if (isMine(c)) {
    let spot = null; for (const [o, s] of [[0, -K(c).W / 2 - 2], [0, K(c).W / 2 + 2], [-K(c).L / 2 - 2, 0], [K(c).L / 2 + 2, 0], [0, -6], [0, 6]]) {
      const x = c.x + Math.cos(c.h) * o - Math.sin(c.h) * s, y = c.y + Math.sin(c.h) * o + Math.cos(c.h) * s; if (freeSpot(x, y)) { spot = [x, y]; break; } }
    spot = spot || [c.x + 6, c.y];
    Object.assign(ped, {x: spot[0], y: spot[1], vx: 0, vy: 0, down: 2.5}); player.mode = 'foot'; player.last = null; setMode();
  }
  banner('ROZWALONY!', 'Wojsko zniszczyło twój ' + KINDS[c.kind].name.toLowerCase() + '. Zbieraj punkty na następny bonus!', 4.5, '#ff5a4a');
}
function drawAir(visP) {
  for (const b of bombs) { const f = b.t / b.T;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(b.tx, b.ty, 0.3 + f * 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(b.cx, b.cy, 0.9 * (1.6 - f * 0.6), 0.35 * (1.6 - f * 0.6), Math.atan2(b.ty - b.y, b.tx - b.x), 0, 7); ctx.fill(); }
  for (const j of jets) { if (!visP(j.x, j.y) && !visP(j.x + 30, j.y + 30)) continue;
    ctx.save(); ctx.translate(j.x + 18, j.y + 22); ctx.rotate(j.h); ctx.fillStyle = 'rgba(0,0,0,.25)'; jetShape(); ctx.restore();
    ctx.save(); ctx.translate(j.x, j.y); ctx.rotate(j.h); ctx.fillStyle = '#6f7a80'; ctx.strokeStyle = '#2a2f33'; ctx.lineWidth = 0.2; jetShape(true); ctx.restore(); }
}
function jetShape(stroke) {
  const S = 1.6; ctx.beginPath(); ctx.moveTo(8 * S, 0); ctx.lineTo(1 * S, -1 * S); ctx.lineTo(-1.5 * S, -6 * S); ctx.lineTo(-3 * S, -6 * S); ctx.lineTo(-2.5 * S, -1 * S);
  ctx.lineTo(-5.5 * S, -1 * S); ctx.lineTo(-7 * S, -3 * S); ctx.lineTo(-7.8 * S, -3 * S); ctx.lineTo(-7.4 * S, 0);
  ctx.lineTo(-7.8 * S, 3 * S); ctx.lineTo(-7 * S, 3 * S); ctx.lineTo(-5.5 * S, 1 * S); ctx.lineTo(-2.5 * S, 1 * S); ctx.lineTo(-3 * S, 6 * S); ctx.lineTo(-1.5 * S, 6 * S); ctx.lineTo(1 * S, 1 * S); ctx.closePath(); ctx.fill();
  if (stroke) { ctx.stroke(); ctx.fillStyle = '#26333d'; ctx.beginPath(); ctx.ellipse(4 * S, 0, 1.4 * S, 0.45 * S, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,160,60,.8)'; ctx.beginPath(); ctx.arc(-7.6 * S, 0, 0.5 * S, 0, 7); ctx.fill(); }
}
function drawTurret(c) {          // tank turret / howitzer barrel over the hull
  const k = K(c), r = (c.recoil || 0) * 0.6;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h);
  if (c.kind === 'ratte') {                          // one huge turret with twin 280 mm guns
    ctx.fillStyle = '#2f3820'; for (const y of [-1.1, 0.5]) ctx.fillRect(2 - r * 3, y, 16, 0.6);
    ctx.fillStyle = '#4d5c30'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.roundRect(-5, -4.2, 9.5, 8.4, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3c4826'; ctx.beginPath(); ctx.roundRect(-11, -2.5, 4.5, 5, 1); ctx.fill(); ctx.fillStyle = '#20261a'; ctx.beginPath(); ctx.arc(-2, 2, 1.1, 0, 7); ctx.fill();
  } else if (c.kind === 'tank') {
    ctx.fillStyle = '#2f3820'; ctx.fillRect(0.6 - r, -0.16, 4.2, 0.32); ctx.fillStyle = '#20261a'; ctx.fillRect(4.4 - r, -0.24, 0.55, 0.48);
    ctx.fillStyle = '#4d5c30'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.roundRect(-1.4, -1.1, 2.8, 2.2, 0.7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3c4826'; ctx.beginPath(); ctx.arc(-0.4, 0.45, 0.42, 0, 7); ctx.fill(); ctx.fillStyle = '#20261a'; ctx.beginPath(); ctx.arc(-0.4, 0.45, 0.22, 0, 7); ctx.fill();
  } else if (c.kind === 'arty') {
    ctx.fillStyle = '#3a3a28'; ctx.fillRect(-0.5 - r, -0.2, 5.6, 0.4); ctx.fillStyle = '#26261a'; ctx.fillRect(4.7 - r, -0.28, 0.6, 0.56);
    ctx.fillStyle = '#5b5a3c'; ctx.beginPath(); ctx.roundRect(-1.3, -0.8, 2.0, 1.6, 0.3); ctx.fill();
  }
  ctx.restore();
}
function drawBonusMarks() {
  const c = bonusVeh; if (!c || c.dead || c.armyT !== null) return;
  const t = performance.now() / 1000, r = K(c).L / 2 + 1.5 + Math.sin(t * 4) * 0.4;
  ctx.strokeStyle = 'rgba(255,207,26,.9)'; ctx.lineWidth = 0.35; ctx.setLineDash([1.2, 0.8]); ctx.beginPath(); ctx.arc(c.x, c.y, r, t, t + 6.28); ctx.stroke(); ctx.setLineDash([]);
}
function updateArmyHud() {
  const c = bonusVeh, on = c && !c.dead && c.armyT !== null && c.armyT > 0;
  const txt = on ? '✈ Wojsko za ' + Math.ceil(c.armyT) + ' s' : '';
  if (txt !== armyShown) { armyShown = txt; const el = $('army'); el.textContent = txt; el.hidden = !on; el.classList.toggle('low', on && c.armyT < 10); }
}

// ---------------------------------------------------------------- the haunted house ("Nawiedzarka")
// about one visit in five, monsters crawl out of the house and come for you
const haunt = {b: null, sign: null, near: false, active: false, visits: 0, away: 0, ewwT: 0, biteT: 0};
const monsters = [];
const MONSTER = {
  crawler: {sp: 0.75, R: 0.55, pts: 1500, name: 'zombiak'},
  snake:   {sp: 1.5, R: 0.5, pts: 2000, name: 'wąż'},
  blob:    {sp: 0.55, R: 0.75, pts: 1500, name: 'glut'},
  spider:  {sp: 2.1, R: 0.9, pts: 2500, name: 'pająk'},
};
function setupHaunt() {
  let best = null, bd = 1e9;
  for (const b of buildings) { const [x, y] = b.roof.cx, d = Math.hypot(x - 337, y - 625); if (d < bd) { bd = d; best = b; } }
  if (!best || bd > 15) return;
  haunt.b = best; best.haunted = true;
  const [hx, hy] = best.roof.cx, rp = nearestRoadPoint(hx, hy), dx = hx - rp.x, dy = hy - rp.y, d = Math.hypot(dx, dy) || 1;
  const off = rp.s.r.w / 2 + 1.6, sx = rp.x + dx / d * off, sy = rp.y + dy / d * off;
  haunt.sign = {x: sx, y: sy, a: Math.atan2(rp.s.y2 - rp.s.y1, rp.s.x2 - rp.s.x1)};
  if (Math.cos(haunt.sign.a) < 0) haunt.sign.a += Math.PI;
  addPost({x: sx, y: sy, r: 0.22, hauntSign: true});
  labels.push({x: hx, y: hy, text: 'Nawiedzarka', k: 'haunt', color: '#9b5cff'});
}
let hauntSignImg = null;
document.fonts?.ready.then(() => { hauntSignImg = null; });
function makeHauntSign() {
  const c = document.createElement('canvas'), S = 40; c.width = 4.6 * S; c.height = 1.4 * S;
  const g = c.getContext('2d'); g.scale(S, S);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0.18, 0.22, 4.3, 1.05);
  const gr = g.createLinearGradient(0, 0, 0, 1.1); gr.addColorStop(0, '#5a3b22'); gr.addColorStop(1, '#3a2414'); g.fillStyle = gr;
  g.beginPath(); g.moveTo(0.05, 0.1); g.lineTo(4.4, 0.02); g.lineTo(4.35, 1.1); g.lineTo(0.1, 1.15); g.closePath(); g.fill();
  g.strokeStyle = '#24160b'; g.lineWidth = 0.05; for (const y of [0.4, 0.75]) { g.beginPath(); g.moveTo(0.1, y); g.lineTo(4.35, y - 0.03); g.stroke(); }
  g.fillStyle = '#c8b9a0'; for (const [x, y] of [[0.25, 0.25], [4.15, 0.2], [0.25, 0.95], [4.15, 0.9]]) { g.beginPath(); g.arc(x, y, 0.05, 0, 7); g.fill(); }
  g.font = '0.62px "Russo One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(2.22, 0.62); g.rotate(-0.03);
  g.fillStyle = '#7a0d0d'; g.fillText('NAWIEDZARKA', 0.04, 0.04); g.fillStyle = '#e0262a'; g.fillText('NAWIEDZARKA', 0, 0);
  g.fillStyle = '#b3161a'; for (const [x, l] of [[-1.55, 0.3], [-0.6, 0.45], [0.35, 0.22], [1.3, 0.38]]) g.fillRect(x, 0.2, 0.05, l);
  g.restore();
  return c;
}
function awaken() {
  const b = haunt.b; haunt.active = true;
  const p = b.p, per = [];
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) per.push([p[j], p[j + 1], p[i], p[i + 1]]);
  const [cx, cy] = b.roof.cx, kinds = ['crawler', 'crawler', 'crawler', 'crawler', 'snake', 'snake', 'snake', 'blob', 'blob', 'spider', 'spider', 'crawler', 'snake', 'blob'];
  for (let n = 0; n < kinds.length; n++) {
    let x, y; for (let t = 0; t < 40; t++) { const e = per[Math.floor(Math.random() * per.length)], f = Math.random();
      x = e[0] + (e[2] - e[0]) * f; y = e[1] + (e[3] - e[1]) * f; const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1; x += dx / d * 1.5; y += dy / d * 1.5;
      if (!collideCircle(x, y, 0.5)) break; }
    const k = kinds[n];
    monsters.push({k, x, y, vx: 0, vy: 0, h: Math.random() * 6.28, t: Math.random() * 10, wait: n * 0.35, hp: 1, col: k === 'snake' ? ['#5b2a7a', '#2f6b2a', '#7a1f2a'][n % 3] : null});
  }
  banner('NAWIEDZARKA SIĘ OBUDZIŁA!', 'Z domu pełzną potwory. Rozjedź je albo ostrzelaj – za każdego są punkty!', 5, '#b07cff');
  for (let i = 0; i < 5; i++) setTimeout(() => scream({x: cx, y: cy, zombie: true, screamAt: 0}), i * 450);
}
function killMonster(m, byPlayer) {
  if (m.dead) return; m.dead = true;
  decals.push({x: m.x, y: m.y, r: 0.9 + Math.random() * 0.5, a: Math.random() * 6.28, slime: true}); if (decals.length > 90) decals.shift();
  for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 4;
    fx.push({x: m.x, y: m.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, T: 0.6 + Math.random() * 0.4, r0: 0.25, r1: 0.6, col: m.k === 'blob' ? '120,220,60' : '150,90,200', a: 0.8}); }
  if (byPlayer) { haunt.kills = (haunt.kills | 0) + 1; stat('monsters'); }
  if (byPlayer) addScore(MONSTER[m.k].pts * prog.mult, m.x, m.y, MONSTER[m.k].name[0].toUpperCase() + MONSTER[m.k].name.slice(1));
  scream({x: m.x, y: m.y, zombie: true, screamAt: 0});
}
function stepHaunt(dt) {
  if (!haunt.b) return;
  const a = actor(), [hx, hy] = haunt.b.roof.cx, d = Math.hypot(a.x - hx, a.y - hy);
  if (!haunt.near && d < 38) {
    haunt.near = true; haunt.visits++;
    if (!haunt.active && monsters.length === 0) {
      if (Math.random() < 0.2) awaken();
      else hint(['Cisza… Dom wygląda na pusty.', 'Coś skrzypnęło w środku…', 'W oknie mignął cień… i zniknął.', 'Nic. Może następnym razem…'][Math.floor(Math.random() * 4)], 2.5);
    }
  } else if (haunt.near && d > 90) haunt.near = false;
  haunt.biteT -= dt;
  for (const m of monsters) {
    if (m.dead) continue;
    m.t += dt; if (m.wait > 0) { m.wait -= dt; continue; }
    const M = MONSTER[m.k], hunt = Math.hypot(a.x - hx, a.y - hy) < 160;
    const tx = hunt ? a.x : hx, ty = hunt ? a.y : hy, dx = tx - m.x, dy = ty - m.y, dd = Math.hypot(dx, dy) || 1;
    let want = Math.atan2(dy, dx);
    if (m.k === 'snake') want += Math.sin(m.t * 3) * 0.6;
    if (m.k === 'spider') want += Math.sin(m.t * 1.3 + m.x) * 0.5;
    m.h += angDiff(want, m.h) * Math.min(1, dt * (m.k === 'spider' ? 6 : 2.5));
    let sp = M.sp;
    if (m.k === 'crawler') sp *= 0.55 + 0.45 * Math.max(0, Math.sin(m.t * 2.6));     // pulls itself forward with its arms
    if (m.k === 'blob') sp *= 0.4 + 0.6 * Math.abs(Math.sin(m.t * 2));
    if (m.k === 'spider' && Math.sin(m.t * 0.9 + m.y) > 0.6) sp *= 0.15;                // stops, then scuttles on
    if (!hunt && dd < 4) sp = 0;
    const k = Math.min(1, dt * 5); m.vx += (Math.cos(m.h) * sp - m.vx) * k; m.vy += (Math.sin(m.h) * sp - m.vy) * k;
    m.x += m.vx * dt; m.y += m.vy * dt;
    pedVsStatic(m, M.R); clampToMap(m, 1);
    // cars run them over
    for (const c of cars) { const kc = K(c); if (kc.fly && c.alt > 0.3) continue; if (Math.abs(c.x - m.x) > kc.L / 2 + 2 || Math.abs(c.y - m.y) > kc.L / 2 + 2) continue;
      for (const [cx, cy] of carCircles(c)) if (Math.hypot(cx - m.x, cy - m.y) < kc.R + M.R) {
        if (Math.hypot(c.vx, c.vy) > 2.5) { killMonster(m, isMine(c)); if (isMine(c)) bump(5); }
        else { const ex = m.x - cx, ey = m.y - cy, e = Math.hypot(ex, ey) || 1; m.x = cx + ex / e * (kc.R + M.R); m.y = cy + ey / e * (kc.R + M.R);
          if (isMine(c)) { damage(c, dt * 4); if (haunt.biteT < 0) { haunt.biteT = 2.5; hint('Potwory gryzą auto! Ruszaj!', 1.5); } } }
        break; } }
    if (m.dead) continue;
    // on foot: they get you
    if (player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - m.x, ped.y - m.y) < M.R + PED_R) {
      ped.down = 2; ped.vx = Math.cos(m.h) * 4; ped.vy = Math.sin(m.h) * 4; scream(ped);
      if (haunt.biteT < -3) { haunt.biteT = 6; loseLife('POŻARTY!', 'Potwory z Nawiedzarki cię dopadły.'); }
      else hint('Uciekaj do auta!', 1.5);
    }
  }
  for (let i = 0; i < monsters.length; i++) { const p = monsters[i]; if (p.dead) continue;
    for (let j = i + 1; j < monsters.length; j++) { const q = monsters[j]; if (q.dead) continue; const dx = p.x - q.x, dy = p.y - q.y, dd = Math.hypot(dx, dy), R = MONSTER[p.k].R + MONSTER[q.k].R;
      if (dd < R && dd > 1e-6) { const f = (R - dd) / dd / 2; p.x += dx * f; p.y += dy * f; q.x -= dx * f; q.y -= dy * f; } } }
  // all gone, or you left them alone long enough: the house goes quiet again
  if (haunt.active) {
    const alive = monsters.filter(m => !m.dead);
    if (!alive.length) { haunt.active = false; monsters.length = 0; banner('CISZA', 'Wszystkie potwory z Nawiedzarki rozjechane. Na razie…', 3.5, '#b07cff'); }
    else if (d > 200) { if ((haunt.away += dt) > 30) { haunt.active = false; monsters.length = 0; haunt.away = 0; } } else haunt.away = 0;
  }
}
function explodeMonsters(x, y, R, byPlayer) { for (const m of monsters) if (!m.dead && Math.hypot(m.x - x, m.y - y) < R) killMonster(m, byPlayer); }
function drawHaunt(visP) {
  const s = haunt.sign;
  if (s && visP(s.x, s.y)) {
    hauntSignImg ??= makeHauntSign();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(s.x + 0.15, s.y + 0.2, 0.25, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2414'; ctx.beginPath(); ctx.arc(s.x, s.y, 0.2, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(s.x, s.y - 0.4); ctx.rotate(s.a + Math.sin(performance.now() / 900) * 0.02); ctx.drawImage(hauntSignImg, -2.3, -0.7, 4.6, 1.4); ctx.restore();
  }
  if (haunt.active && haunt.b) { const [hx, hy] = haunt.b.roof.cx, t = performance.now() / 1000;
    if (visP(hx, hy) || visP(hx + 20, hy + 20)) { const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, 22); g.addColorStop(0, `rgba(150,60,255,${0.22 + Math.sin(t * 3) * 0.06})`); g.addColorStop(1, 'rgba(150,60,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, 22, 0, 7); ctx.fill(); } }
  for (const m of monsters) if (!m.dead && m.wait <= 0 && visP(m.x, m.y)) { drawMonster(m); if (XMAS) drawSantaHat(m); }
}
// ---------------------------------------------------------------- Christmas: snow, lights on trees, houses and cars, Santa hats
const XCOL = ['#ff3030', '#ffd21a', '#3ad1ff', '#4cff5a', '#ff5ad8', '#ffffff'];
const isXTree = p => p.tree && ((p.x * 7.13 + p.y * 3.71) % 4 + 4) % 4 < 1.1;
const blink = (i, sp = 2.2) => (Math.floor(performance.now() / 1000 * sp + i * 0.37) + i) % 3 !== 0;
function xmasTree(p) {
  const R = p.R; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.arc(p.x - R * 0.28, p.y - R * 0.3, R * 0.5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + R * 0.35, p.y + R * 0.2, R * 0.28, 0, 7); ctx.fill();
  if (!isXTree(p)) return;
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + p.tone * 6, r = R * (0.45 + (i % 3) * 0.15);       // baubles
    ctx.fillStyle = ['#d81e1e', '#e8b81a', '#2a5ad8', '#c0c0c8'][i % 4]; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 0.32, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r - 0.1, p.y + Math.sin(a) * r - 0.1, 0.1, 0, 7); ctx.fill(); }
  for (let i = 0; i < 22; i++) { const a = i * 0.55, r = R * (0.25 + i / 22 * 0.7);                      // spiral of lights
    if (!blink(i)) continue; ctx.fillStyle = XCOL[i % XCOL.length]; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 0.16, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffd21a'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 0.25 : 0.6; ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } ctx.fill();
}
const XMAS_CAR = new Set(['car', 'taxi', 'van', 'pickup', 'suv', 'sport', 'super', 'bus', 'truck', 'cop', 'police', 'jeep', 'combi', 'hatch', 'sedan', 'monster', 'quad', 'tank']);
function carBulbs(c) {                             // points around the roof edge and along the bonnet, in world coords
  const k = K(c); if (k.fly || k.L < 2.6 || c.dead) return null;
  const hl = k.L * 0.36, hw = k.W * 0.42, ca = Math.cos(c.h), sa = Math.sin(c.h), pts = [];
  const per = 2 * (2 * hl + 2 * hw), n = Math.max(10, Math.round(per / 0.55));
  for (let i = 0; i < n; i++) { let d = i / n * per, u, v;
    if (d < 2 * hl) { u = -hl + d; v = -hw; } else if ((d -= 2 * hl) < 2 * hw) { u = hl; v = -hw + d; } else if ((d -= 2 * hw) < 2 * hl) { u = hl - d; v = hw; } else { d -= 2 * hl; u = -hl; v = hw - d; }
    pts.push([c.x + u * ca - v * sa, c.y + u * sa + v * ca]); }
  return pts;
}
function drawCarXmas(c) {
  const pts = carBulbs(c); if (!pts) return; const k = K(c);
  ctx.strokeStyle = 'rgba(30,90,40,.9)'; ctx.lineWidth = 0.12; ctx.beginPath(); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.stroke();
  pts.forEach((q, i) => { ctx.fillStyle = blink(i, 3) ? XCOL[i % XCOL.length] : '#555'; ctx.beginPath(); ctx.arc(q[0], q[1], 0.11, 0, 7); ctx.fill(); });
  const fx = Math.cos(c.h), fy = Math.sin(c.h), wx = c.x + fx * k.L * 0.43, wy = c.y + fy * k.L * 0.43;      // a little wreath on the bonnet
  ctx.strokeStyle = '#1f6b2a'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.arc(wx, wy, 0.28, 0, 7); ctx.stroke();
  ctx.fillStyle = '#d81e1e'; ctx.beginPath(); ctx.arc(wx - fx * 0.28, wy - fy * 0.28, 0.12, 0, 7); ctx.fill();
}
function drawSantaHat(m) {
  const S = (MONSTER[m.k].R || 0.6) * 0.9, hx = m.x + Math.cos(m.h) * S * 0.15, hy = m.y + Math.sin(m.h) * S * 0.15, bx = -Math.cos(m.h), by = -Math.sin(m.h);
  ctx.fillStyle = '#d81e1e'; ctx.beginPath(); ctx.moveTo(hx - by * S * 0.45, hy + bx * S * 0.45); ctx.quadraticCurveTo(hx + bx * S * 1.2, hy + by * S * 1.2, hx + bx * S * 1.1 + by * S * 0.5, hy + by * S * 1.1 - bx * S * 0.5); ctx.lineTo(hx + by * S * 0.45, hy - bx * S * 0.45); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx + bx * S * 1.1 + by * S * 0.5, hy + by * S * 1.1 - bx * S * 0.5, S * 0.2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = S * 0.22; ctx.beginPath(); ctx.moveTo(hx - by * S * 0.5, hy + bx * S * 0.5); ctx.lineTo(hx + by * S * 0.5, hy - bx * S * 0.5); ctx.stroke();
}
let flakes = null;
function drawSnowfall() {                          // screen-space snowflakes drifting down
  if (!XMAS) return; const w = W, h = H;
  flakes ??= Array.from({length: 140}, () => ({x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2.2, v: 0.03 + Math.random() * 0.05, p: Math.random() * 6}));
  const t = performance.now() / 1000; ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (const f of flakes) { const y = ((f.y + t * f.v) % 1) * h, x = ((f.x + Math.sin(t * 0.6 + f.p) * 0.01 + 1) % 1) * w; ctx.beginPath(); ctx.arc(x, y, f.s, 0, 7); ctx.fill(); }
  ctx.restore();
}
function drawMonster(m) {
  const t = m.t; ctx.save(); ctx.translate(m.x, m.y);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0.12, 0.15, MONSTER[m.k].R * 1.3, MONSTER[m.k].R, m.h, 0, 7); ctx.fill();
  ctx.rotate(m.h);
  if (m.k === 'crawler') {                    // zombie dragging itself along the ground
    const pull = Math.sin(t * 2.6), S = 1.7; ctx.scale(S, S);
    ctx.fillStyle = '#4a3f38'; ctx.beginPath(); ctx.roundRect(-0.72, -0.13, 0.38, 0.11, 0.04); ctx.fill(); ctx.beginPath(); ctx.roundRect(-0.7, 0.03, 0.36, 0.11, 0.04); ctx.fill();
    ctx.fillStyle = '#5d6b4a'; ctx.beginPath(); ctx.roundRect(-0.38, -0.17, 0.5, 0.34, 0.1); ctx.fill();
    ctx.fillStyle = '#3c4430'; ctx.fillRect(-0.3, -0.06, 0.12, 0.08); ctx.fillRect(-0.1, 0.05, 0.1, 0.06);
    ctx.strokeStyle = '#8fae6a'; ctx.lineWidth = 0.08; ctx.lineCap = 'round';
    for (const sd of [-1, 1]) { const r = 0.25 + 0.17 * (sd > 0 ? pull : -pull); ctx.beginPath(); ctx.moveTo(0.05, sd * 0.15); ctx.lineTo(0.12 + r, sd * 0.24); ctx.stroke(); }
    ctx.fillStyle = '#8fae6a'; ctx.beginPath(); ctx.arc(0.2, 0, 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a4a3a'; ctx.beginPath(); ctx.arc(0.17, 0, 0.1, 1.2, 5.1); ctx.fill();
    ctx.fillStyle = '#ff3020'; ctx.beginPath(); ctx.arc(0.29, -0.04, 0.02, 0, 7); ctx.arc(0.29, 0.04, 0.02, 0, 7); ctx.fill();
  } else if (m.k === 'snake') {               // two-headed snake
    const n = 12, seg = 0.28, col = m.col; ctx.lineCap = 'round';
    const pts = []; for (let i = 0; i < n; i++) pts.push([-i * seg, Math.sin(t * 6 - i * 0.7) * 0.28 * Math.min(1, i / 3)]);
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 0.42; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 0.34; ctx.stroke();
    ctx.strokeStyle = '#e8d24a'; ctx.lineWidth = 0.07; ctx.setLineDash([0.12, 0.2]); ctx.stroke(); ctx.setLineDash([]);
    for (const sd of [-1, 1]) { const ang = sd * (0.5 + Math.sin(t * 4 + sd) * 0.2), hx = Math.cos(ang) * 0.55, hy = Math.sin(ang) * 0.55;
      ctx.strokeStyle = col; ctx.lineWidth = 0.26; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0.1, 0, 0.24, 0.17, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffde2a'; ctx.beginPath(); ctx.arc(0.18, -0.08, 0.04, 0, 7); ctx.arc(0.18, 0.08, 0.04, 0, 7); ctx.fill();
      if (Math.sin(t * 9 + sd * 2) > 0) { ctx.strokeStyle = '#ff2a4a'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(0.33, 0); ctx.lineTo(0.5, 0); ctx.lineTo(0.56, -0.05); ctx.moveTo(0.5, 0); ctx.lineTo(0.56, 0.05); ctx.stroke(); }
      ctx.restore(); }
  } else if (m.k === 'blob') {                // green slime blob with eyes
    const w = 1 + Math.sin(t * 4) * 0.12, h = 1 - Math.sin(t * 4) * 0.1;
    ctx.fillStyle = 'rgba(110,210,60,.85)'; ctx.beginPath();
    for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.28, r = 0.75 * (1 + Math.sin(a * 3 + t * 3) * 0.08); const x = Math.cos(a) * r * w, y = Math.sin(a) * r * h; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.fill(); ctx.fillStyle = 'rgba(200,255,150,.5)'; ctx.beginPath(); ctx.arc(-0.2, -0.2, 0.22, 0, 7); ctx.fill();
    for (const [x, y, r] of [[0.3, -0.2, 0.13], [0.35, 0.18, 0.1], [0.05, 0.02, 0.08]]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x + r * 0.35, y, r * 0.5, 0, 7); ctx.fill(); }
  } else if (m.k === 'spider') {              // big hairy spider
    ctx.scale(1.5, 1.5);
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.09; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { const ph = Math.sin(t * 14 + i * 1.6 + (sd > 0 ? 0 : 3.1)) * 0.25, a0 = (0.9 - i * 0.55) * sd;
      const kx = Math.cos(a0 + ph * sd) * 0.6, ky = Math.sin(a0 + ph * sd) * 0.6 * 1.3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(kx, ky); ctx.lineTo(kx * 1.5 + (i < 2 ? 0.25 : -0.25), ky * 1.55); ctx.stroke(); }
    ctx.fillStyle = '#231a14'; ctx.beginPath(); ctx.ellipse(-0.35, 0, 0.45, 0.36, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#b0201a'; ctx.beginPath(); ctx.moveTo(-0.55, 0); ctx.lineTo(-0.35, -0.12); ctx.lineTo(-0.15, 0); ctx.lineTo(-0.35, 0.12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e241b'; ctx.beginPath(); ctx.arc(0.15, 0, 0.24, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff2a2a'; for (const [x, y] of [[0.3, -0.08], [0.3, 0.08], [0.34, -0.02], [0.34, 0.02]]) { ctx.beginPath(); ctx.arc(x, y, 0.035, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}


// ---------------------------------------------------------------- roofs, labels, pitches
const PX_M = 32;                                   // roof texture pixels per metre
const patCache = {};
function shadeHex(hex, f) {                        // f<1 darker, f>1 lighter
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
function roofPattern(mat, col) {
  const k = mat + col; if (patCache[k]) return patCache[k];
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, S, S);
  let sd = 99; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const dark = shadeHex(col, 0.72), light = shadeHex(col, 1.18);
  if (mat === 'tile') {                            // ceramic tiles: rows along the eave, staggered joints
    for (let y = 0; y < S; y += 10) {
      for (let x = (y / 10) % 2 ? 4 : 0; x < S + 8; x += 8) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${0.04 + r() * 0.07})`; g.fillRect(x, y, 8, 10); g.fillStyle = dark; g.fillRect(x, y + 2, 1, 7); }
      g.fillStyle = dark; g.fillRect(0, y + 8, S, 2); g.fillStyle = light; g.fillRect(0, y, S, 1);
    }
  } else if (mat === 'mtile') {                    // metal "blachodachówka": wavy rows, glossy
    for (let y = 0; y < S; y += 16) { g.fillStyle = dark; g.fillRect(0, y + 13, S, 3); g.fillStyle = light; g.fillRect(0, y + 1, S, 2);
      for (let x = 0; x < S; x += 8) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y, 2, 13); } }
  } else if (mat === 'seam') {                     // standing-seam metal: lines down the slope
    for (let x = 0; x < S; x += 16) { g.fillStyle = light; g.fillRect(x, 0, 2, S); g.fillStyle = dark; g.fillRect(x + 2, 0, 1, S); }
  } else if (mat === 'corr') {                     // corrugated sheet / old eternit
    for (let x = 0; x < S; x += 6) { g.fillStyle = light; g.fillRect(x, 0, 2, S); g.fillStyle = dark; g.fillRect(x + 3, 0, 2, S); }
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(60,50,30,${r() * 0.12})`; g.fillRect(r() * S, r() * S, 6 + r() * 14, 4 + r() * 10); }
  } else if (mat === 'wood') {
    for (let x = 0; x < S; x += 7) { g.fillStyle = dark; g.fillRect(x, 0, 1, S); g.fillStyle = `rgba(255,220,170,${r() * 0.12})`; g.fillRect(x + 1, 0, 6, S); }
  } else {                                         // flat roof: tar paper / gravel speckle
    for (let i = 0; i < 500; i++) { g.fillStyle = r() < .5 ? dark : light; g.globalAlpha = 0.35; g.fillRect(r() * S, r() * S, 1.5, 1.5); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < S; y += 32) g.fillRect(0, y, S, 1);
  }
  return patCache[k] = ctx.createPattern(c, 'repeat');
}
function obbOf(p) {
  let best = null;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length, a = Math.atan2(p[j + 1] - p[i + 1], p[j] - p[i]), c = Math.cos(a), s = Math.sin(a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let k = 0; k < p.length; k += 2) { const u = p[k] * c + p[k + 1] * s, v = -p[k] * s + p[k + 1] * c;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const ar = (u1 - u0) * (v1 - v0); if (!best || ar < best.ar) best = {a, u0, u1, v0, v1, ar};
  }
  if (best.u1 - best.u0 < best.v1 - best.v0) best = {a: best.a + Math.PI / 2, u0: best.v0, u1: best.v1, v0: -best.u1, v1: -best.u0, ar: best.ar};
  return best;
}
const LIGHT = [-0.6, -0.8];                         // sun from the north-west, like the shadows
const ROOF_STYLE = {
  house:  {roof: ['hip', 'hip', 'gable'], mats: [['tile', '#b4553d'], ['tile', '#9a4632'], ['tile', '#7a4a33'], ['tile', '#5a5c61'], ['mtile', '#6b2e26'], ['mtile', '#3c3f44'], ['mtile', '#5a3b2a'], ['tile', '#c0663f']]},
  school: {roof: ['hip'], mats: [['tile', '#a34e36']]},
  kindergarten: {roof: ['hip'], mats: [['tile', '#c8643c']]},
  community: {roof: ['gable'], mats: [['tile', '#a8503a']]},
  church: {roof: ['gable'], mats: [['tile', '#9e4430']]},
  chapel: {roof: ['gable'], mats: [['tile', '#8e4a3a']]},
  shop:   {roof: ['flat'], mats: [['flat', '#c3c6c8']]},
  retail: {roof: ['flat'], mats: [['flat', '#b0b3b5']]},
  apartments: {roof: ['flat'], mats: [['flat', '#6f7276']]},
  garage: {roof: ['mono'], mats: [['corr', '#6a6d70'], ['corr', '#7b7f83'], ['seam', '#4f5a4c']]},
  farm:   {roof: ['gable'], mats: [['corr', '#8d9092'], ['corr', '#8a5c3c'], ['seam', '#5e6e5a'], ['tile', '#9a4632'], ['corr', '#9a9c98']]},
  shed:   {roof: ['mono', 'gable'], mats: [['corr', '#8d9092'], ['corr', '#7d5a3e'], ['seam', '#5b5f63'], ['wood', '#7a5a3a']]},
  industrial: {roof: ['gable'], mats: [['seam', '#9aa3ab'], ['corr', '#a3a6a8'], ['seam', '#7f8b92']]},
  transformer: {roof: ['pyramid'], mats: [['tile', '#5a5d62']]},
  construction: {roof: ['flat'], mats: [['flat', '#c9c0a8']]},
  shelter: {roof: ['gable'], mats: [['wood', '#8a6a44']]},
  locker: {roof: ['flat'], mats: [['flat', '#f2c230']]},
};
function prepRoof(b, idx) {
  let sd = idx * 7919 + 17; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; r(); r();
  const st = ROOF_STYLE[b.k] || ROOF_STYLE.house, o = obbOf(b.p), c = Math.cos(o.a), s = Math.sin(o.a);
  let type = st.roof[Math.floor(r() * st.roof.length)];
  const [mat, col] = st.mats[Math.floor(r() * st.mats.length)];
  const L = o.u1 - o.u0, Wd = o.v1 - o.v0, vc = (o.v0 + o.v1) / 2, uc = (o.u0 + o.u1) / 2;
  if (type !== 'flat' && Wd > 26 && b.k !== 'industrial' && b.k !== 'farm') type = 'flat';   // huge footprints: flat
  const W = (u, v) => [u * c - v * s, u * s + v * c];
  const P2 = pts => { const q = new Path2D(); pts.forEach(([u, v], i) => { const [x, y] = W(u, v); i ? q.lineTo(x, y) : q.moveTo(x, y); }); q.closePath(); return q; };
  const pat = (along) => { const [x, y] = W(uc, vc); return new DOMMatrix().translate(x, y).rotate((o.a + (along ? Math.PI / 2 : 0)) * 180 / Math.PI).scale(1 / PX_M); };
  const shade = (nu, nv) => { const nx = nu * c - nv * s, ny = nu * s + nv * c; return nx * LIGHT[0] + ny * LIGHT[1]; };
  const e = 0.5, u0 = o.u0 - e, u1 = o.u1 + e, v0 = o.v0 - e, v1 = o.v1 + e;       // planes reach a bit past the walls, clipped later
  const planes = [], lines = new Path2D(), det = [];
  const lineUV = (a1, b1, a2, b2) => { const [x1, y1] = W(a1, b1), [x2, y2] = W(a2, b2); lines.moveTo(x1, y1); lines.lineTo(x2, y2); };
  if (type === 'flat') planes.push({path: b.path, m: pat(false), sh: 0});
  else if (type === 'mono') { const dir = r() < .5 ? 1 : -1; planes.push({path: P2([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), m: pat(false), sh: shade(0, dir) * 0.6}); }
  else if (type === 'pyramid') {
    const C = [uc, vc], cs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], ns = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let i = 0; i < 4; i++) { planes.push({path: P2([cs[i], cs[(i + 1) % 4], C]), m: pat(i % 2 === 1), sh: shade(...ns[i])}); lineUV(cs[i][0], cs[i][1], uc, vc); }
  } else if (type === 'gable' || L - Wd < 1) {
    planes.push({path: P2([[u0, v0], [u1, v0], [u1, vc], [u0, vc]]), m: pat(false), sh: shade(0, -1)});
    planes.push({path: P2([[u0, vc], [u1, vc], [u1, v1], [u0, v1]]), m: pat(false), sh: shade(0, 1)});
    lineUV(o.u0, vc, o.u1, vc); type = 'gable';
  } else {                                          // hip roof
    const h = Wd / 2;
    planes.push({path: P2([[u0, v0], [u1, v0], [o.u1 - h, vc], [o.u0 + h, vc]]), m: pat(false), sh: shade(0, -1)});
    planes.push({path: P2([[u0, v1], [u1, v1], [o.u1 - h, vc], [o.u0 + h, vc]]), m: pat(false), sh: shade(0, 1)});
    planes.push({path: P2([[u0, v0], [o.u0 + h, vc], [u0, v1]]), m: pat(true), sh: shade(-1, 0)});
    planes.push({path: P2([[u1, v0], [o.u1 - h, vc], [u1, v1]]), m: pat(true), sh: shade(1, 0)});
    lineUV(o.u0 + h, vc, o.u1 - h, vc);
    for (const [cu, cv, eu] of [[o.u0, o.v0, o.u0 + h], [o.u0, o.v1, o.u0 + h], [o.u1, o.v0, o.u1 - h], [o.u1, o.v1, o.u1 - h]]) lineUV(cu, cv, eu, vc);
  }
  b.r3 = {type, col, o, ridge: r()};
  const inB = (u, v) => { const [x, y] = W(u, v); return inPoly(b.p, x, y); };
  const rectIn = (ua, va, ub, vb) => inB(ua, va) && inB(ub, va) && inB(ub, vb) && inB(ua, vb);
  const pitched = type === 'hip' || type === 'gable';
  // chimneys on houses and older buildings
  if (pitched && ['house', 'community', 'school', 'kindergarten'].includes(b.k) && Wd > 5) {
    const n = b.k === 'house' ? 1 + (r() < .35 ? 1 : 0) : 2;
    for (let i = 0; i < n; i++) for (let t = 0; t < 6; t++) {
      const u = o.u0 + L * (0.25 + r() * 0.5), v = vc + (r() < .5 ? -1 : 1) * Wd * (0.08 + r() * 0.15);
      if (inB(u - .5, v - .5) && inB(u + .5, v + .5)) { const [x, y] = W(u, v); det.push({t: 'chimney', x, y, a: o.a, s: b.k === 'house' ? 0.62 : 0.8}); break; }
    }
  }
  // roof windows and solar panels on houses
  if (pitched && b.k === 'house') {
    const h = type === 'hip' ? Wd / 2 : 0, uA = o.u0 + h + 0.6, uB = o.u1 - h - 0.6;
    const sunSide = Math.cos(o.a) > 0 ? 1 : -1;            // the roof plane whose normal points south (+y) gets the panels
    if (r() < 0.32 && uB - uA > 4) {
      const side = r() < .5 ? 1 : -1, vm = vc + side * Wd * 0.25;
      for (let i = 0; i < 1 + (r() < .5 ? 1 : 0); i++) {
        const u = uA + 0.5 + r() * (uB - uA - 1.5);
        if (rectIn(u, vm - 0.55, u + 0.8, vm + 0.55)) det.push({t: 'window', path: P2([[u, vm - 0.55], [u + 0.8, vm - 0.55], [u + 0.8, vm + 0.55], [u, vm + 0.55]])});
      }
    }
    if (r() < 0.2 && uB - uA > 4) {
      const vE = sunSide > 0 ? o.v1 - 0.5 : o.v0 + 0.5, vR = vc + sunSide * 0.4, rows = Math.min(2, Math.floor(Math.abs(vE - vR) / 1.75));
      const cols = Math.min(10, Math.floor((uB - uA) / 1.1));
      if (rows >= 1 && cols >= 3) {
        const q = new Path2D(), ustart = (uA + uB) / 2 - cols * 1.1 / 2;
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
          const ua = ustart + j * 1.1, va = vR + sunSide * i * 1.75, ub = ua + 1.05, vb = va + sunSide * 1.7;
          if (!rectIn(ua, Math.min(va, vb), ub, Math.max(va, vb))) continue;
          const pts = [[ua, va], [ub, va], [ub, vb], [ua, vb]].map(([u, v]) => W(u, v));
          q.moveTo(...pts[0]); q.lineTo(...pts[1]); q.lineTo(...pts[2]); q.lineTo(...pts[3]); q.closePath();
        }
        det.push({t: 'solar', path: q});
      }
    }
  }
  // flat roofs: rooftop units and vents
  if (type === 'flat' && ['shop', 'retail', 'apartments'].includes(b.k)) {
    const n = b.k === 'apartments' ? 4 : 3;
    for (let i = 0; i < n * 3 && det.length < n; i++) {
      const u = o.u0 + 1.5 + r() * (L - 4), v = o.v0 + 1.5 + r() * (Wd - 4), w = b.k === 'apartments' ? 0.9 : 1.6, h = b.k === 'apartments' ? 0.9 : 1.1;
      if (rectIn(u, v, u + w, v + h)) det.push({t: 'unit', path: P2([[u, v], [u + w, v], [u + w, v + h], [u, v + h]]), x: W(u + w / 2, v + h / 2), r: Math.min(w, h) * 0.3});
    }
  }
  // skylight strips on halls
  if (pitched && b.k === 'industrial' && L > 12 && Wd > 8) {
    const q = new Path2D();
    for (let u = o.u0 + 3; u < o.u1 - 4; u += 5) for (const sgn of [-1, 1]) {
      const va = vc + sgn * 1.2, vb = vc + sgn * 3.2;
      if (!rectIn(u, Math.min(va, vb), u + 1.6, Math.max(va, vb))) continue;
      const pts = [[u, va], [u + 1.6, va], [u + 1.6, vb], [u, vb]].map(([a, bb]) => W(a, bb));
      q.moveTo(...pts[0]); q.lineTo(...pts[1]); q.lineTo(...pts[2]); q.lineTo(...pts[3]); q.closePath();
    }
    det.push({t: 'skylight', path: q});
  }
  // church: tower with a copper spire and a cross, on the western end
  if (b.k === 'church') {
    const [xa] = W(o.u0, vc), [xb] = W(o.u1, vc), west = xa < xb, sz = Math.min(Wd * 0.75, 7);
    const ua = west ? o.u0 - 0.5 : o.u1 - sz + 0.5, ub = ua + sz, va = vc - sz / 2, vb = vc + sz / 2;
    const cs = [[ua, va], [ub, va], [ub, vb], [ua, vb]], C = [(ua + ub) / 2, vc], ns = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    det.push({t: 'tower', base: P2(cs), tris: cs.map((p, i) => ({path: P2([p, cs[(i + 1) % 4], C]), sh: shade(...ns[i])})), x: W(...C), a: o.a, sz});
  }
  if (b.k === 'chapel') { det.push({t: 'cross', x: W(uc, vc), a: o.a, s: 1.4}); }
  b.roof = {planes, lines: type === 'flat' || type === 'mono' ? null : lines, det, mat, col, type, flat: type === 'flat', cx: W(uc, vc)};
}
function drawCross(x, y, a, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = 0.34; ctx.beginPath(); ctx.moveTo(-s * 0.5, 0); ctx.lineTo(s * 0.5, 0); ctx.moveTo(s * 0.18, -s * 0.32); ctx.lineTo(s * 0.18, s * 0.32); ctx.stroke();
  ctx.strokeStyle = '#f0c63a'; ctx.lineWidth = 0.2; ctx.stroke(); ctx.restore();
}
function drawRoof(b) {
  const R = b.roof, lod = cam.z < 6.5, pat = lod ? null : roofPattern(R.mat, R.col);
  if (lod) {                                      // zoomed out: plain colours, no textures or small details
    ctx.save(); ctx.clip(b.path);
    for (const pl of R.planes) { ctx.fillStyle = R.col; ctx.fill(pl.path);
      if (pl.sh < -0.03) { ctx.fillStyle = `rgba(0,0,0,${0.32 * -pl.sh})`; ctx.fill(pl.path); } }
    for (const d of R.det) if (d.t === 'solar') { ctx.fillStyle = '#1c2a4a'; ctx.fill(d.path); }
    ctx.restore(); ctx.lineWidth = 0.3; ctx.strokeStyle = '#231d18'; ctx.stroke(b.path);
    for (const d of R.det) if (d.t === 'tower') for (const tr of d.tris) { ctx.fillStyle = '#4e8c73'; ctx.fill(tr.path); }
    return;
  }
  ctx.save(); ctx.clip(b.path);
  for (const pl of R.planes) {
    pat.setTransform(pl.m); ctx.fillStyle = pat; ctx.fill(pl.path);
    if (pl.sh > 0.03) { ctx.fillStyle = `rgba(255,244,225,${0.2 * pl.sh})`; ctx.fill(pl.path); }
    else if (pl.sh < -0.03) { ctx.fillStyle = `rgba(0,0,0,${0.32 * -pl.sh})`; ctx.fill(pl.path); }
  }
  if (R.lines) { ctx.strokeStyle = 'rgba(30,20,15,.5)'; ctx.lineWidth = 0.22; ctx.stroke(R.lines); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 0.08; ctx.stroke(R.lines); }
  if (R.flat) { ctx.strokeStyle = shadeHex(R.col, 1.25); ctx.lineWidth = 1.0; ctx.stroke(b.path); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5; ctx.stroke(b.path); ctx.globalAlpha = 1; }
  for (const d of R.det) {
    if (d.t === 'window') { ctx.fillStyle = '#34495a'; ctx.fill(d.path); ctx.strokeStyle = '#e3ddd0'; ctx.lineWidth = 0.1; ctx.stroke(d.path); }
    else if (d.t === 'solar') { ctx.fillStyle = '#1c2a4a'; ctx.fill(d.path); ctx.strokeStyle = '#8a9cc2'; ctx.lineWidth = 0.06; ctx.stroke(d.path); }
    else if (d.t === 'skylight') { ctx.fillStyle = 'rgba(205,225,236,.85)'; ctx.fill(d.path); ctx.strokeStyle = 'rgba(60,70,80,.6)'; ctx.lineWidth = 0.08; ctx.stroke(d.path); }
    else if (d.t === 'unit') { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.save(); ctx.translate(0.35, 0.45); ctx.fill(d.path); ctx.restore();
      ctx.fillStyle = '#d5d7d8'; ctx.fill(d.path); ctx.strokeStyle = '#6d7072'; ctx.lineWidth = 0.08; ctx.stroke(d.path);
      ctx.fillStyle = '#55595c'; ctx.beginPath(); ctx.arc(d.x[0], d.x[1], d.r, 0, 7); ctx.fill(); }
  }
  ctx.restore();
  ctx.lineWidth = 0.22; ctx.strokeStyle = '#231d18'; ctx.stroke(b.path);
  for (const d of R.det) {
    if (d.t === 'chimney') {
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); const s = d.s;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-s / 2 + 0.35, -s / 2 + 0.45, s, s);
      ctx.fillStyle = '#8b4a3a'; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeStyle = '#3d2019'; ctx.lineWidth = 0.07; ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.fillStyle = '#b9b2a6'; ctx.fillRect(-s / 2 - 0.06, -s / 2 - 0.06, s + 0.12, 0.14);
      ctx.fillStyle = '#231a16'; ctx.fillRect(-s * 0.22, -s * 0.22, s * 0.44, s * 0.44); ctx.restore();
    } else if (d.t === 'tower') {
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.save(); ctx.translate(2.6, 3.2); ctx.fill(d.base); ctx.restore();
      for (const tr of d.tris) { ctx.fillStyle = '#4e8c73'; ctx.fill(tr.path); ctx.fillStyle = tr.sh > 0 ? `rgba(255,255,240,${0.25 * tr.sh})` : `rgba(0,0,0,${0.35 * -tr.sh})`; ctx.fill(tr.path); }
      ctx.strokeStyle = '#24453a'; ctx.lineWidth = 0.15; for (const tr of d.tris) ctx.stroke(tr.path);
      drawCross(d.x[0], d.x[1], d.a, 1.8);
    } else if (d.t === 'cross') drawCross(d.x[0], d.x[1], d.a, d.s);
  }
}
function prepPitch(q) {
  const o = obbOf(q.p), c = Math.cos(o.a), s = Math.sin(o.a), W = (u, v) => [u * c - v * s, u * s + v * c];
  const path = new Path2D(), L = o.u1 - o.u0, Wd = o.v1 - o.v0, uc = (o.u0 + o.u1) / 2, vc = (o.v0 + o.v1) / 2, m = Math.min(1.2, Wd * 0.05);
  const rect = (ua, va, ub, vb) => { const p = [[ua, va], [ub, va], [ub, vb], [ua, vb]].map(([u, v]) => W(u, v)); path.moveTo(...p[0]); p.slice(1).forEach(x => path.lineTo(...x)); path.closePath(); };
  const u0 = o.u0 + m, u1 = o.u1 - m, v0 = o.v0 + m, v1 = o.v1 - m;
  rect(u0, v0, u1, v1);
  const [a1, b1] = W(uc, v0), [a2, b2] = W(uc, v1); path.moveTo(a1, b1); path.lineTo(a2, b2);
  const goals = new Path2D();
  if (q.s === 'soccer' || q.s === 'handball') {
    const cr = Math.min(9.15, Wd * 0.14), [cx, cy] = W(uc, vc); path.moveTo(cx + cr, cy); path.arc(cx, cy, cr, 0, 7);
    const bd = Math.min(16.5, L * 0.16), bw = Math.min(40, Wd * 0.6), gw = Math.min(7.3, Wd * 0.14);
    rect(u0, vc - bw / 2, u0 + bd, vc + bw / 2); rect(u1 - bd, vc - bw / 2, u1, vc + bw / 2);
    const p1 = [[u0 - 1.5, vc - gw / 2], [u0, vc - gw / 2], [u0, vc + gw / 2], [u0 - 1.5, vc + gw / 2]].map(([u, v]) => W(u, v));
    const p2 = [[u1 + 1.5, vc - gw / 2], [u1, vc - gw / 2], [u1, vc + gw / 2], [u1 + 1.5, vc + gw / 2]].map(([u, v]) => W(u, v));
    for (const p of [p1, p2]) { goals.moveTo(...p[0]); p.slice(1).forEach(x => goals.lineTo(...x)); }
  } else if (q.s === 'volleyball') {
    const [n1, n2] = [W(uc, v0 - 1), W(uc, v1 + 1)]; goals.moveTo(...n1); goals.lineTo(...n2);
  }
  q.lines = path; q.goals = goals; q.bb = bboxOf(q.p);
  q.stripes = (() => { const st = new Path2D(); const n = Math.max(4, Math.round(L / 6)); for (let i = 0; i < n; i += 2) { const ua = o.u0 + L * i / n, ub = o.u0 + L * (i + 1) / n; const p = [[ua, o.v0], [ub, o.v0], [ub, o.v1], [ua, o.v1]].map(([u, v]) => W(u, v)); st.moveTo(...p[0]); p.slice(1).forEach(x => st.lineTo(...x)); st.closePath(); }
    return st; })();
  q.path = pathOf(q.p, true);
}
function drawPitch(q) {
  ctx.save(); ctx.clip(q.path); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fill(q.stripes); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.14; ctx.stroke(q.lines);
  ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = 0.22; ctx.stroke(q.goals);
}
function drawStatue(l) {
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(l.x - 0.8 + 0.6, l.y - 0.8 + 0.8, 1.6, 1.6);
  ctx.fillStyle = '#bdb6a6'; ctx.fillRect(l.x - 0.8, l.y - 0.8, 1.6, 1.6); ctx.strokeStyle = '#6f685a'; ctx.lineWidth = 0.08; ctx.strokeRect(l.x - 0.8, l.y - 0.8, 1.6, 1.6);
  ctx.fillStyle = '#e2dccd'; ctx.beginPath(); ctx.arc(l.x, l.y, 0.42, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f0c63a'; ctx.beginPath(); ctx.arc(l.x, l.y - 0.1, 0.16, 0, 7); ctx.fill();
}
let labels = [], pitches = [];
function drawLabels() {
  const z = cam.z;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.font = '600 13px Barlow, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of labels) {
    const q = scr(l.x, l.y, l.h3 || 0), sx = q[0], sy = q[1]; if (!q[2]) continue;
    if (G3 && G3.on && Math.hypot(l.x - cam.x, l.y - cam.y) > 160) continue;
    if (sx < -100 || sx > W + 100 || sy < -30 || sy > H + 30) continue;
    const w = ctx.measureText(l.text).width + 16;
    ctx.fillStyle = 'rgba(14,16,14,.78)'; ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 11, w, 22, 6); ctx.fill();
    ctx.fillStyle = l.color; ctx.fillRect(sx - w / 2 + 5, sy - 4, 4, 8);
    ctx.fillStyle = '#fff'; ctx.fillText(l.text, sx + 3, sy + 1);
  }
}
const LABEL_COLOR = {airport: '#7fc8ff', hangar: '#7fc8ff', bikepark: '#ff8a3a', karting: '#ffcf1a', fishery: '#5fd3ff', church: '#b98cff', chapel: '#b98cff', school: '#5aa0ff', kindergarten: '#ff9a4a', shop: '#ff5a4a', community: '#5fd38a',
  shelter: '#d9b27a', workshop: '#ffb020', industrial: '#c9c9c9', locker: '#ffd21a', cemetery: '#b0b0b0', pitch: '#5fd38a', statue: '#f0c63a'};
const MINI_ICON = {church: 'K', school: 'S', kindergarten: 'P', shop: 'D', community: 'Ś', cemetery: 'C', pitch: 'B', industrial: 'Z', workshop: 'W'};

// ---------------------------------------------------------------- rendering
function baseZoom() { return Math.max(8, Math.min(14, Math.min(W, H) / 56)); }
function drawCar(c) {
  const k = K(c); if (k.fly) { drawHeli(c); return; }
  const L = k.L, Wd = k.W;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h);
  if (c.flat) ctx.scale(1.04, 1.12);
  if (c.z > 0.05) ctx.scale(1 + c.z * 0.09, 1 + c.z * 0.09);
  if (c.kind === 'roadster') { ctx.shadowColor = 'rgba(40,200,255,.9)'; ctx.shadowBlur = 18; ctx.fillStyle = 'rgba(40,200,255,.5)'; ctx.beginPath(); ctx.roundRect(-L / 2 - 0.45, -Wd / 2 - 0.45, L + 0.9, Wd + 0.9, 0.9); ctx.fill(); ctx.shadowBlur = 0; }
  ctx.drawImage(c.sprite, -L / 2, -Wd / 2, L, Wd);
  if (c.braking || c.reverse) { ctx.fillStyle = c.reverse && !c.braking ? '#fff' : '#ff2a1a';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
    ctx.fillRect(-L / 2 + 0.05, -Wd / 2 + 0.23, 0.18, 0.36); ctx.fillRect(-L / 2 + 0.05, Wd / 2 - 0.59, 0.18, 0.36); ctx.shadowBlur = 0; }
  if (c.ai || c.police) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(L / 2 - 1.65, -Wd / 2 + 0.57, 0.22, 0, 7); ctx.fill(); }   // driver's head
  if (c.cop) { const on = (c.police && wanted >= 1) || (c.block && !c.dead), f = Math.floor(performance.now() / 160) % 2;
    ctx.fillStyle = on && f ? '#3d7bff' : '#1a2a55'; ctx.fillRect(-0.45, -0.62, 0.3, 0.6); ctx.fillStyle = on && !f ? '#ff2a2a' : '#5a1a1a'; ctx.fillRect(-0.45, 0.02, 0.3, 0.6);
    if (on) { ctx.fillStyle = f ? 'rgba(61,123,255,.18)' : 'rgba(255,42,42,.18)'; ctx.beginPath(); ctx.arc(-0.3, 0, 3.2, 0, 7); ctx.fill(); } }
  if (c.dead) { ctx.fillStyle = 'rgba(20,15,10,.55)'; ctx.beginPath(); ctx.roundRect(-L / 2 + 0.05, -Wd / 2 + 0.1, L - 0.1, Wd - 0.2, 0.45); ctx.fill(); }
  ctx.restore(); if (c.kind === 'tank' || c.kind === 'arty' || c.kind === 'ratte') drawTurret(c); drawSmoke(c);
}
function drawPerson(p, S) {
  ctx.save(); ctx.translate(p.x, p.y);
  if (p.down > 0) {                                                               // lying on the ground
    ctx.rotate(p.h + 1.2); ctx.scale(S, S);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0.06, 0.08, 0.5, 0.22, 0, 0, 7); ctx.fill();
    ctx.fillStyle = p.pants; ctx.beginPath(); ctx.roundRect(-0.5, -0.12, 0.35, 0.24, 0.08); ctx.fill();
    ctx.fillStyle = p.shirt; ctx.beginPath(); ctx.roundRect(-0.18, -0.16, 0.42, 0.32, 0.1); ctx.fill();
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0.33, 0, 0.11, 0, 7); ctx.fill();
    ctx.restore(); return; }
  const moving = Math.hypot(p.vx, p.vy) > 0.2, leg = moving ? Math.sin(p.walk) * 0.22 : 0, skin = p.skin || '#e8b48c', bw = p.bw || 1;
  let sway = 0;
  if (p.zombie || p.drunk) { sway = p.drunk ? Math.sin(p.wob * 1.3) * 0.2 + Math.sin(p.wob * 3.1) * 0.06 : Math.sin(p.walk * 0.5) * 0.16; ctx.translate(-Math.sin(p.h) * sway * S, Math.cos(p.h) * sway * S); }
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0.12, 0.16, 0.3 * S * bw, 0.3 * S * bw, 0, 0, 7); ctx.fill();
  ctx.rotate(p.h + sway * 0.9); ctx.scale(S, S);
  ctx.fillStyle = p.pants;
  ctx.beginPath(); ctx.roundRect(-0.07 + leg, -0.17, 0.2, 0.11, 0.05); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-0.07 - leg, 0.06, 0.2, 0.11, 0.05); ctx.fill();
  if (p.shoes) { ctx.fillStyle = p.shoes; ctx.beginPath(); ctx.ellipse(0.14 + leg, -0.115, 0.075, 0.055, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(0.14 - leg, 0.115, 0.075, 0.055, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = skin;
  if (p.zombie) {                                      // arms stretched forward, wobbling
    ctx.strokeStyle = p.shirt; ctx.lineWidth = 0.09; ctx.lineCap = 'round';
    for (const sd of [-1, 1]) { const w = Math.sin(p.walk * 0.7 + sd) * 0.04;
      ctx.beginPath(); ctx.moveTo(0.02, sd * 0.19); ctx.lineTo(0.3, sd * (0.15 + w)); ctx.stroke();
      ctx.beginPath(); ctx.arc(0.34, sd * (0.15 + w), 0.055, 0, 7); ctx.fill(); }
  } else if (p.cross) {                                // priest holds a cross in front of him
    ctx.beginPath(); ctx.arc(0.22, -0.12, 0.06, 0, 7); ctx.arc(0.22, 0.12, 0.06, 0, 7); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(-leg * 0.8, -0.27 * bw, 0.06, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(leg * 0.8, 0.27 * bw, 0.06, 0, 7); ctx.fill();
  }
  if (p.bottle) { ctx.fillStyle = '#2f7a3a'; ctx.beginPath(); ctx.roundRect(0.05 + leg * 0.8, 0.27, 0.24, 0.09, 0.03); ctx.fill(); ctx.fillStyle = '#9fd09a'; ctx.fillRect(0.27 + leg * 0.8, 0.295, 0.07, 0.04); }
  if (p.bag) { ctx.fillStyle = p.bag; ctx.beginPath(); ctx.roundRect(-0.27, -0.15, 0.14, 0.3, 0.05); ctx.fill(); }
  ctx.fillStyle = p.shirt; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 0.03;
  ctx.beginPath(); ctx.ellipse(0, 0, 0.14 * bw, 0.25 * (p.cross ? 1.15 : 1), 0, 0, 7); ctx.fill(); ctx.stroke();
  if (p.cross) {                                       // white collar, round belly, golden cross
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(0.05, -0.05, 0.05, 0.1, 0.02); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.ellipse(0.08, 0, 0.12, 0.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b4a1f'; ctx.fillRect(0.2, -0.025, 0.36, 0.05); ctx.fillRect(0.42, -0.11, 0.05, 0.22);
    ctx.fillStyle = '#e8c04a'; ctx.fillRect(0.21, -0.015, 0.34, 0.03); ctx.fillRect(0.43, -0.1, 0.03, 0.2);
  }
  if (p === ped) drawOutfitTop(p);
  if (p.folder) { ctx.fillStyle = '#2c5fa8'; ctx.save(); ctx.rotate(0.3); ctx.fillRect(0.05, 0.12, 0.16, 0.2); ctx.restore(); }
  if (p.zombie) { ctx.fillStyle = '#4a3d55'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(-0.1 + k * 0.06, (k % 2 ? 1 : -1) * 0.2, 0.035, 0, 7); ctx.fill(); } }
  ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0.01, 0, 0.11, 0, 7); ctx.fill();
  if (p.cross) { ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0.025, 0, 0.075, 0, 7); ctx.fill(); }   // bald patch
  if (p.zombie) { ctx.strokeStyle = p.hair; ctx.lineWidth = 0.025; for (let k = 0; k < 7; k++) { const a = k * 0.9; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.08, Math.sin(a) * 0.08); ctx.lineTo(Math.cos(a) * 0.16, Math.sin(a) * 0.16); ctx.stroke(); } }
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0.07, 0, 0.05, 0, 7); ctx.fill();
  if (p === ped) drawOutfitHead(p);
  ctx.restore();
}
const TREE_DARK = ['#2f5a26', '#355f2a', '#3b6a2c', '#466f2a'], TREE_LIGHT = ['#4f8a3a', '#57923f', '#63a043', '#78a83f'];
function draw() {
  if (G3 && G3.on) {                  // 3D: the ground comes from this same drawing, everything standing up from three.js
    G3.render();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    drawSnowfall(); drawNukeFlash(); drawLabels(); drawEwaName(); drawGuide(); drawMinimap(); return;
  }
  draw2D();
}
// ---- photo textures (CC0, Poly Haven) laid over the 3D ground as detail: asphalt on roads, snow / grass / forest floor / concrete on areas
const TEXI = {}, TEXM = {asphalt: 5, snow: 4, grass: 7, forest: 5, concrete: 4};
for (const k in TEXM) { const im = new Image(); im.onload = () => { TEXI[k] = im; texReady++; }; im.src = 'tex/' + k + '.jpg'; }
let texReady = 0; const texPC = new WeakMap();
function texPat(k) { const im = TEXI[k]; if (!im) return null; let m = texPC.get(ctx); if (!m) texPC.set(ctx, m = {});
  if (!m[k]) { m[k] = ctx.createPattern(im, 'repeat'); const sc = TEXM[k] / im.width; m[k].setTransform(new DOMMatrix([sc, 0, 0, sc, 0, 0])); } return m[k]; }
// aerial photo of Ciechów (Geoportal ortophoto, GUGiK) under the 3D ground; snowed over in winter
const ORTO = {img: null, L0: 16.5534, L1: 16.5816, B0: 51.11545, B1: 51.13985};
{ const im = new Image(); im.onload = () => { ORTO.img = im; if (G3 && G3.reground) G3.reground(); }; im.src = 'tex/orto.jpg'; }
const ortoOn = () => GROUND && ORTO.img && SET.orto !== false;
function drawOrto(vx0, vy0, vx1, vy1) {
  const MLON = 111320 * Math.cos(51.128 * Math.PI / 180), x0 = (ORTO.L0 - 16.569) * MLON, x1 = (ORTO.L1 - 16.569) * MLON, y0 = -(ORTO.B1 - 51.128) * 111320, y1 = -(ORTO.B0 - 51.128) * 111320;
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(ORTO.img, x0, y0, x1 - x0, y1 - y0);
  if (XMAS) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(200,208,218,.32)'; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0); ctx.restore(); }
}
const texDetail = () => GROUND === 1 && SET.tex !== false && texReady > 0;
function drawGround3D(g, cx, cy, ppm, size, stat) {
  const sv = [ctx, W, H, DPR, cam.x, cam.y, cam.z, cam.shake];
  ctx = g; W = H = size; DPR = 1; cam.x = cx; cam.y = cy; cam.z = ppm; cam.shake = 0; GROUND = stat ? 2 : 1;
  try { ctx.setTransform(1, 0, 0, 1, 0, 0); draw2D(); } finally { [ctx, W, H, DPR, cam.x, cam.y, cam.z, cam.shake] = sv; GROUND = 0; }
}
function draw2D() {
  const z = cam.z, sx = (Math.random() - .5) * cam.shake * 6, sy = (Math.random() - .5) * cam.shake * 6;
  ctx.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2 - cam.x * z + sx), DPR * (H / 2 - cam.y * z + sy));
  const vx0 = cam.x - W / 2 / z - 10, vy0 = cam.y - H / 2 / z - 10, vx1 = cam.x + W / 2 / z + 10, vy1 = cam.y + H / 2 / z + 10;
  const vis = bb => !(bb[2] < vx0 || bb[0] > vx1 || bb[3] < vy0 || bb[1] > vy1);
  const visP = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
  ctx.fillStyle = FILL.ground; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  if (ortoOn()) drawOrto(vx0, vy0, vx1, vy1);
  else for (const a of areas) if (vis(a.bb)) { ctx.fillStyle = GROUND && a.k === 'cemetery' ? '#7c9a68' : FILL[a.k] || FILL.grass; ctx.fill(a.path); }   // 3D stands the graves up
  if (ortoOn() && texDetail() && texPat('snow')) { ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.3; ctx.fillStyle = texPat('snow'); ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0); ctx.restore(); }
  if (texDetail() && !ortoOn()) { ctx.save(); ctx.globalCompositeOperation = 'overlay'; const sn = texPat('snow');
    if (sn) { ctx.globalAlpha = 0.6; ctx.fillStyle = sn; ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0); }
    for (const a of areas) if (vis(a.bb)) { const k = a.k === 'forest' || a.k === 'scrub' ? 'forest' : a.k === 'parking' || a.k === 'industrial' ? 'concrete' : a.k === 'grass' || a.k === 'farmland' || a.k === 'allotments' || a.k === 'pitch' ? 'grass' : null; const pt = k && texPat(k);
      if (pt) { ctx.globalAlpha = k === 'grass' ? 0.4 : 0.6; ctx.fillStyle = pt; ctx.fill(a.path); } }
    ctx.restore(); }
  for (const q of pitches) if (vis(q.bb)) drawPitch(q);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const l of lines) if (vis(l.bb)) { ctx.strokeStyle = l.k === 'barrier_hedge' ? '#2d5524' : '#6b6b6b'; ctx.lineWidth = l.k === 'barrier_hedge' ? 1.6 : 0.5; ctx.stroke(l.path); }
  for (const w of water) if (vis(w.bb)) { ctx.strokeStyle = '#2f6aa3'; ctx.lineWidth = w.w + 1.2; ctx.stroke(w.path); ctx.strokeStyle = '#4a8fd1'; ctx.lineWidth = w.w; ctx.stroke(w.path); }
  if (yard && vis(yard.bb)) drawYard();
  ctx.setLineDash([2.5, 2]);
  for (const r of rails) if (vis(r.bb)) { ctx.strokeStyle = '#7d705e'; ctx.lineWidth = 1.6; ctx.stroke(r.path); }
  ctx.setLineDash([]);
  const vr = roads.filter(r => vis(r.bb));
  for (const r of vr) if (PAVED.has(r.c)) { ctx.strokeStyle = '#6d6c66'; ctx.lineWidth = r.w + 1.4; ctx.stroke(r.path); }
  for (const r of vr) { ctx.strokeStyle = ROAD_FILL[r.c] || '#444'; ctx.lineWidth = r.w; ctx.stroke(r.path); }
  if (texDetail() && texPat('asphalt')) { ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.85; ctx.strokeStyle = texPat('asphalt'); for (const r of vr) { ctx.lineWidth = r.w; ctx.stroke(r.path); } ctx.restore(); }
  ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(235,230,190,.75)'; ctx.lineWidth = 0.15;
  for (const r of vr) if (r.c === 'tertiary' || r.c === 'unclassified') ctx.stroke(r.path);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(18,18,18,.42)'; ctx.lineWidth = 0.32; ctx.lineCap = 'butt'; ctx.beginPath();
  for (const s of skids) if (visP(s[0], s[1])) { ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); }
  ctx.stroke(); ctx.lineCap = 'round';
  for (const [x, y] of M.stops) if (visP(x, y)) { ctx.fillStyle = '#ffcf1a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.2; ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); ctx.strokeRect(x - 0.9, y - 0.9, 1.8, 1.8); }
  for (const l of M.landmarks || []) if (l.k === 'statue' && visP(l.x, l.y)) drawStatue(l);
  drawStreetLabels(visP);
  const vp = posts.filter(p => !p.gone && visP(p.x, p.y));
  // knocked-over lamps lie on the ground
  ctx.lineWidth = 0.22; ctx.strokeStyle = '#4b4f55';
  for (const p of vp) if (p.lamp && p.broken) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(p.fall) * 5, p.y + Math.sin(p.fall) * 5); ctx.stroke(); }
  const vc = cars.filter(c => visP(c.x, c.y) || (K(c).L > 6 && visP(c.x + 5, c.y + 5)));
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  const real3 = GROUND === 1 && window.__hq3;            // 3D with real shadows: skip the painted ones
  if (GROUND !== 2 && !real3) for (const c of vc) { const k = K(c); if (k.fly) continue; ctx.save(); ctx.translate(c.x + 0.55 + (c.z || 0) * 0.8, c.y + 0.7 + (c.z || 0) * 1.1); ctx.rotate(c.h); ctx.beginPath(); ctx.roundRect(-k.L / 2, -k.W / 2, k.L, k.W, 0.5); ctx.fill(); ctx.restore(); }
  const vb = buildings.filter(b => vis(b.bb));
  drawDecals(vis); drawDealerGround(vis); drawLakeGround(vis); drawKartGround(vis); drawBikeParkGround(vis); drawAirGround(vis); drawPBGround(vis); drawCredits(vis); drawWearSpots(visP); drawBMGround(vis); drawSledGround(vis); drawWinterGround(vis); drawBunkerGround(vis, visP); drawMFC(visP); drawMBase(vis, visP); if (BM.seller && !GROUND && visP(BM.seller.x, BM.seller.y)) drawPerson(BM.seller, 1.75);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; if (!real3) for (const b of vb) if (!b.destroyed) ctx.fill(b.shadow);
  ctx.fillStyle = 'rgba(0,0,0,.24)';                                             // tree shadows
  if (!real3) for (const p of vp) if (p.tree) { ctx.beginPath(); ctx.arc(p.x + p.R * 0.45, p.y + p.R * 0.55, p.R * 0.95, 0, 7); ctx.fill(); }
  for (const p of vp) if (p.junk && !p.baked) drawJunk(p, ctx);
  drawFurniture(vp);
  drawPickups(visP); drawPackages(visP); drawRamps(visP); drawMissionWorld(); drawDoorMarks();
  for (const b of vb) b.destroyed ? drawRubble(b) : GROUND ? 0 : drawRoof(b);
  if (XMAS && !GROUND) { ctx.fillStyle = 'rgba(250,252,255,.62)'; for (const b of vb) if (!b.destroyed) ctx.fill(b.path); }
  if (GROUND) { if (GROUND === 1) { drawMGSpots(visP); drawCrosshair(); drawShellsFx(visP); drawArms(visP); drawNight(vp, vc, visP); }
    ctx.fillStyle = 'rgba(8,10,6,.5)'; ctx.beginPath(); ctx.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); ctx.rect(P.minX, P.minY, P.maxX - P.minX, P.maxY - P.minY); ctx.fill('evenodd');
    return; }
  if (yard && vis(yard.bb)) drawSign();
  for (const c of vc) if (!(K(c).fly && c.alt > 0.3)) { drawCar(c); if (XMAS) drawCarXmas(c); }
  drawBonusMarks(); drawBlocks(visP);
  drawLocalsUnder(visP);
  for (const n of npcs) if (!n.inside && visP(n.x, n.y)) drawPerson(n, 1.7);
  for (const r of riders) if (!r.gone && visP(r.x, r.y)) drawRider(r);
  for (const n of locals) if (!n.gone && visP(n.x, n.y)) drawPerson(n, n.S);
  if (player.mode === 'foot') { drawPerson(ped, 1.8); drawPedGun(); }
  drawPB(visP);
  drawLocalsOver(visP); drawNames(visP); if (ewa.on && visP(ewa.x, ewa.y)) drawPerson(ewa, 2.1);
  // lamp posts (seen from above: pole cap + arm with the lamp over the road)
  for (const p of vp) if (p.lamp && !p.broken) {
    ctx.strokeStyle = '#3c4046'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(p.ang) * 1.3, p.y + Math.sin(p.ang) * 1.3); ctx.stroke();
    ctx.fillStyle = '#2a2d31'; ctx.beginPath(); ctx.arc(p.x, p.y, 0.32, 0, 7); ctx.fill();
    ctx.fillStyle = '#f3efd2'; ctx.strokeStyle = '#2a2d31'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.ellipse(p.x + Math.cos(p.ang) * 1.5, p.y + Math.sin(p.ang) * 1.5, 0.5, 0.26, p.ang, 0, 7); ctx.fill(); ctx.stroke();
  }
  // tree crowns on top of everything
  for (const p of vp) if (p.tree) {
    const i = Math.floor(p.tone * 4);
    ctx.fillStyle = TREE_DARK[i]; ctx.beginPath(); ctx.arc(p.x, p.y, p.R, 0, 7); ctx.fill();
    ctx.fillStyle = TREE_LIGHT[i]; ctx.beginPath(); ctx.arc(p.x - p.R * 0.22, p.y - p.R * 0.25, p.R * 0.62, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(p.x - p.R * 0.35, p.y - p.R * 0.38, p.R * 0.28, 0, 7); ctx.fill();
    if (XMAS) xmasTree(p);
  }
  drawHaunt(visP); drawGunShop(visP); drawDealerTop(visP); drawLakeTop(); drawHotGlint(visP); drawMGSpots(visP); drawCrosshair();
  drawShellsFx(visP); drawArms(visP);
  for (const c of vc) if (K(c).fly && c.alt > 0.3) drawHeli(c);
  drawArmyTracers();
  drawAir(visP);
  drawNight(vp, vc, visP);
  if (player.mode === 'foot') {
    const c = nearestEnterable();
    if (c && ped.down <= 0) {                                                    // bouncing marker over the car you can enter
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
  drawSnowfall(); drawNukeFlash(); drawLabels(); drawEwaName();
  drawGuide();
  drawMinimap();
}

// ---------------------------------------------------------------- minimap
let miniImg = null, miniScale = 1, miniOn = SET.mini;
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
  g.setTransform(1, 0, 0, 1, 0, 0); g.font = `bold ${8 * DPR}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const l of labels) { const ic = MINI_ICON[l.k]; if (!ic) continue;
    const x = (l.x - P.minX) * k, y = (l.y - P.minY) * k, rr = 5.5 * DPR;
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = DPR; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.stroke();
    g.fillStyle = l.color === '#fff' ? '#000' : shadeHex(l.color, 0.6); g.fillText(ic, x, y + 0.5 * DPR); }
  miniImg = c;
}
function drawMinimap() {
  if (!miniOn || !miniImg) return;
  mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.drawImage(miniImg, 0, 0);
  const k = miniScale * DPR, a = actor();
  for (const c of cars) {                     // free cars as dots, your last car highlighted
    if ((player.mode === 'car' && c === player.car) || c.ai) continue;
    const mine = c === player.last;
    mctx.fillStyle = mine ? '#ff3b30' : '#f4f4f0'; mctx.strokeStyle = '#000'; mctx.lineWidth = DPR;
    mctx.beginPath(); mctx.arc((c.x - P.minX) * k, (c.y - P.minY) * k, (mine ? 3.4 : 2.2) * DPR, 0, 7); mctx.fill(); mctx.stroke();
  }
  drawMissionMini(k);
  for (const c of police) { mctx.fillStyle = Math.floor(performance.now() / 200) % 2 ? '#3d7bff' : '#ff2a2a'; mctx.beginPath(); mctx.arc((c.x - P.minX) * k, (c.y - P.minY) * k, 3 * DPR, 0, 7); mctx.fill(); }
  if (bonusVeh && !bonusVeh.dead) { mctx.fillStyle = '#ffcf1a'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5 * DPR; mctx.beginPath(); mctx.arc((bonusVeh.x - P.minX) * k, (bonusVeh.y - P.minY) * k, 4.5 * DPR, 0, 7); mctx.fill(); mctx.stroke(); }
  const vict = mission?.vict; if (vict) { mctx.fillStyle = '#ff3b30'; mctx.beginPath(); mctx.arc((vict.x - P.minX) * k, (vict.y - P.minY) * k, 3.5 * DPR, 0, 7); mctx.fill(); }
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
  else if (running && player.mode === 'foot' && ped.down <= 0 && nearHut() && !fishShop.open) h = (isTouch ? 'Dotknij AKCJA' : 'E') + ' – przystań wędkarska';
  else if (running && player.mode === 'foot' && ped.down <= 0 && nearAirShop() && !airShop.open) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – salon samolotów';
  else if (running && player.mode === 'foot' && ped.down <= 0 && nearBM() && !BM.open) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – czarny rynek';
  else if (running && nearMFC() && !MFC.open) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – wejdź do MFC (jedzenie, kucharze)';
  else if (running && BUNK.near === 'vault' && !BUNK.open) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – otwórz skarbiec';
  else if (running && BUNK.near === 'plane') h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – zdobądź SR-70 Blackbird (edycja limitowana)';
  else if (running && player.mode === 'foot' && ped.down <= 0 && nearSki() && !SKI.open) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – stok narciarski (narty, snowboardy)';
  else if (running && player.mode === 'foot' && ped.down <= 0 && nearJump()) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – skocznia narciarska';
  else if (running && player.mode === 'foot' && ped.down <= 0 && nearSled() && !SLED.open) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – górka saneczkowa (wypożycz / kup sanki)';
  else if (running && player.mode === 'foot' && ped.down <= 0 && nearWear() && !wear.open) h = (isTouch ? 'Dotknij WEJDŹ' : 'E') + ' – przebieralnia (stroje, kolory, buty)';
  else if (running && player.mode === 'foot' && nearSpin() && !fishing.st) h = prog.spin ? (isTouch ? 'Dotknij AKCJA' : 'E') + ' – rzuć przynętę (spinning)' : 'Stanowisko spinningowe – wędkę weź w przystani';
  else if (running && player.mode === 'foot' && ped.down <= 0 && prog.rod && !fishing.st && (LAKE.n(ped.x, ped.y) < 1.6 || onJetty(ped.x, ped.y)) && castSpot()) h = (isTouch ? 'Dotknij AKCJA' : 'E') + ' – zarzuć wędkę';
  else if (running && player.mode === 'foot' && ped.down <= 0) { const c = nearestEnterable();
    if (c) h = (isTouch ? 'Dotknij WSIĄDŹ' : 'E – wsiądź') + (c.ai ? ' (zabierz auto)' : ''); }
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
    if (yard && inPoly(yard.p, a.x, a.y)) title = 'Plac warsztatu';
    if (BP.in(a.x, a.y)) title = 'Bike park';
    if (LAKE.n(a.x, a.y) < 1.05 || onJetty(a.x, a.y)) title = onJetty(a.x, a.y) ? 'Pomost' : LAKE.name;
    sub = player.mode === 'car' ? 'poza drogą' : ''; }
  let near = null, nd = 32; for (const l of labels) { const d = Math.hypot(l.x - a.x, l.y - a.y); if (d < nd) { nd = d; near = l; } }
  if (near) sub = (sub ? sub + ' · ' : '') + 'przy: ' + near.text;
  if (player.mode === 'foot') sub = sub ? sub + ' · pieszo' : 'pieszo';
  const v = title + '|' + sub;
  if (streetEl.dataset.v !== v) { streetEl.dataset.v = v; streetEl.textContent = title;
    const sm = document.createElement('small'); sm.textContent = sub || '\u00a0'; streetEl.appendChild(sm); }
}
function setMode() { unlockMouse();
  const foot = player.mode === 'foot';
  document.body.classList.toggle('foot', foot);
  document.body.classList.toggle('gun2', !foot && !!(player.car && K(player.car).gun2));
  $('tE').textContent = foot ? 'WSIĄDŹ' : 'WYSIĄDŹ';
  $('tH').textContent = foot ? 'BIEG' : K(player.car).gun ? 'OGIEŃ' : 'RĘCZNY';
  for (const k in keys) keys[k] = 0;
  joy.on = false; joy.x = joy.y = 0; $('knob').style.transform = '';
  for (const el of document.querySelectorAll('.tb.on')) el.classList.remove('on');
  streetTimer = 0; hintTimer = Math.min(hintTimer, 0.01); shotKey = 0;
  if (!foot && gunShop.open) closeGunShop(); if (!foot && dealer?.open) closeDealer(); updateWeapHud();
}

// ---------------------------------------------------------------- loop
let last = 0, acc = 0;
let lastDt = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; lastDt = dt;
  if (mg.on) { stepMG(dt); mgDraw(); }
  if (running && !bigOn && !menuOpen && !mg.on) { acc += dt; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; }
    if ((worldTimer -= dt) <= 0) { worldTimer = 1; recycleWorld(); } }
  const a = actor(), foot = player.mode === 'foot';
  const speed = Math.hypot(a.vx, a.vy);
  const look = foot ? 0.25 : Math.min(1, speed / 25) * 0.9;
  if (keys.up || keys.down || keys.left || keys.right || keys.hand || keys.run || joy.on) { cam.px *= Math.exp(-dt * 6); cam.py *= Math.exp(-dt * 6); }
  const tx = a.x + a.vx * look + cam.px, ty = a.y + a.vy * look + cam.py;
  const follow = (cam.px || cam.py) && drag.on ? 1 : Math.min(1, dt * (foot ? 5 : 3.5));
  cam.x += (tx - cam.x) * follow; cam.y += (ty - cam.y) * follow;
  const active = keys.up || keys.down || keys.left || keys.right || joy.on || speed > (foot ? 0.8 : 2);
  if (active && !pinch.on) cam.user += (1 - cam.user) * Math.min(1, dt * 2.5);        // moving: back to the default view
  const tz = (foot ? Math.min(32, baseZoom() * 2.6) : baseZoom() * (1 - 0.38 * Math.min(speed / 30, 1)) * (K(player.car).bonus ? 1 : 1 + 0.35 * (1 - Math.min(speed / 10, 1))) * (K(player.car).plane ? 0.62 * Math.min(1, Math.sqrt(10 / K(player.car).L)) / (1 + (player.car.alt || 0) * 0.8) : player.car.kind === 'roadsterAir' ? 0.72 / (1 + (player.car.alt || 0) * 0.8) : K(player.car).fly ? 0.72 : K(player.car).bonus ? 0.82 : 1)) * cam.user;
  cam.z += (tz - cam.z) * Math.min(1, dt * (pinch.on || zoomT > 0 ? 12 : 2)); zoomT -= dt;
  cam.shake *= Math.exp(-dt * 8);
  draw(); updateRampHud(); updateHud(dt); updateMissionHud(dt); updatePoliceHud(); updateArmyHud(); engineSound();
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
  if (mg.on) { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (mg.phase === 'play') { if (!e.repeat) mgInp.fire = true; mgKeyHold = true; mgInp.ptr = false; } }
    if (mg.phase === 'play') { const m = /^(Digit|Numpad)([1-9])$/.exec(e.code); if (m && !e.repeat) mgInp.num = +m[2]; if (e.code === 'Backspace') { e.preventDefault(); mgInp.back = true; } }
    if (e.code === 'Escape' && mg.phase !== 'play') closeMG(); return; }
  if (e.repeat) return;
  if (call.m && (e.code === 'Digit1' || e.code === 'Numpad1')) { answerCall(true); return; }
  if (call.m && (e.code === 'Digit2' || e.code === 'Numpad2')) { answerCall(false); return; }
  if (!$('how').hidden) { if (e.code === 'Escape') howOpen(false); return; }
  if (!running && (e.code === 'Enter' || e.code === 'Space') && !$('go').disabled) { start(); return; }
  const inHeli = player.mode === 'car' && K(player.car).fly && !K(player.car).plane;
  if (e.code === 'Space' && running && !e.repeat && player.mode === 'car' && !player.car.dead && (player.car.kind === 'roadster' || player.car.kind === 'roadsterAir')) { if (player.car.kind === 'roadster') toggleRoadsterFly(player.car); teslaKey.up = 1; keys.hand = 0; e.preventDefault(); return; }
  if (e.code === 'KeyQ' && player.mode === 'car' && player.car.kind === 'roadsterAir') { teslaKey.down = 1; return; }
  if ((e.code === 'KeyQ' || e.code === 'KeyF') && inHeli) { heliKey[e.code === 'KeyQ' ? 'up' : 'down'] = 1; return; }
  if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') toggleVehicle();
  if (e.code === 'Escape' && shopOpen) closeShop();
  if (e.code === 'Escape' && gunShop.open) closeGunShop();
  if (e.code === 'Escape' && dealer.open) closeDealer();
  if (e.code === 'Escape' && fishShop.open) closeFishShop();
  if (e.code === 'Escape' && airShop.open) closeAirShop();
  if (e.code === 'Escape' && wear.open) closeWear();
  if (e.code === 'Escape' && BM.open) closeBM();
  if (e.code === 'Escape' && SLED.open) closeSled();
  if (e.code === 'Escape' && SKI.open) closeSki();
  if (e.code === 'Escape' && BUNK.open) closeVault();
  if (e.code === 'Escape' && MFC.open) closeMFC();
  if ((e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyX') && running) { pressShot(); e.preventDefault(); }
  if (e.code === 'KeyQ') cycleArm();
  if (e.code === 'KeyL') toggleHolster();
  if (e.code === 'KeyR') respawn();
  if (e.code === 'KeyM') openBig();
  if (e.code === 'KeyV' && G3 && G3.on) { G3.cycle(); hint(['Kamera: za autem', 'Kamera: dalej', 'Kamera: z góry'][G3.view], 1.4); }
  if (e.code === 'KeyT') toggle3D();
  if (e.code === 'KeyO') menuOpen ? closeMenu() : openMenu();
  if (e.code === 'Escape') { if (bigOn) closeBig(); else if (menuOpen) closeMenu(); }
  if (e.code === 'KeyN') toggleSound();
});
addEventListener('keyup', e => { if (e.code === 'Space') teslaKey.up = 0; if (e.code === 'KeyQ') { heliKey.up = 0; teslaKey.down = 0; } if (e.code === 'KeyF') heliKey.down = 0; if (e.code === 'Space' || e.code === 'Enter') mgKeyHold = false; if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = 0; if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyX') shotKey = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; shotKey = 0; });
$('tF').addEventListener('pointerdown', e => { e.preventDefault(); pressShot(); try { $('tF').setPointerCapture(e.pointerId); } catch (_) {} });
for (const ev of ['pointerup', 'pointercancel']) $('tF').addEventListener(ev, () => { shotKey = 0; });
$('tW').addEventListener('pointerdown', e => { e.preventDefault(); openArmPick(); });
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
    let x = (e.clientX - r.left - R) / R * SET.joy, y = (e.clientY - r.top - R) / R * SET.joy; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    joy.x = Math.abs(x) < 0.12 ? 0 : x; joy.y = Math.abs(y) < 0.12 ? 0 : y; knob.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`; };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; joy.on = true; try { pad.setPointerCapture(id); } catch (_) {} move(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  const end = e => { if (e.pointerId !== id) return; id = null; joy.on = false; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
}
// zoom: mouse wheel and two-finger pinch
const ZMIN = 0.22, ZMAX = 2.2, pinch = {on: false, d0: 0, u0: 1}, ptrs = new Map(); let zoomT = 0;
const setUserZoom = v => { cam.user = Math.max(ZMIN, Math.min(ZMAX, v)); zoomT = 0.25; };
cv.addEventListener('wheel', e => { e.preventDefault(); setUserZoom(cam.user * Math.exp(-e.deltaY * 0.0016)); }, {passive: false});
// mouse look on foot (computer): click the street to grab the mouse, move it to turn, left button shoots, right button = E; Esc lets go
const mouseLook = () => document.pointerLockElement === cv;
function unlockMouse() { if (mouseLook()) document.exitPointerLock?.(); }
let lookHinted = false;
document.addEventListener('pointerlockchange', () => { if (mouseLook()) { if (!lookHinted) { lookHinted = true; hint(G3 && G3.on ? 'Mysz: rozglądanie kamerą · lewy – strzał · prawy – akcja (E) · kółko – kamera za plecy · Esc – puść mysz' : 'Mysz: obrót · lewy – strzał · prawy – akcja (E) · Esc – puść mysz', 5); } } else shotKey = 0; });
document.addEventListener('mousemove', e => { if (!mouseLook()) return; const mx = Math.max(-80, Math.min(80, e.movementX)), my = Math.max(-80, Math.min(80, e.movementY)), k = 0.0055 * (SET.sens || 1);
  if (G3 && G3.on) { const L = G3.look || (G3.look = {yaw: 0, pitch: 0}); L.yaw = Math.atan2(Math.sin(L.yaw + mx * k), Math.cos(L.yaw + mx * k)); L.pitch = Math.max(-0.35, Math.min(1.1, L.pitch + my * k)); return; }   // 3D: mouse moves only the camera
  if (player.mode === 'foot' && !(ped.down > 0)) ped.h += mx * k; });
cv.addEventListener('mousedown', e => {
  if (!running || isTouch) return;
  if (!mouseLook() && e.button === 0 && player.mode === 'car' && !bigOn && !menuOpen) { shotKey = 1; if (G3 && G3.on) cv.requestPointerLock?.(); e.preventDefault(); return; }
  if (!mouseLook()) { if (e.button === 0 && player.mode === 'foot' && !bigOn && !menuOpen && !gunShop.open && !dealer.open) { cv.requestPointerLock?.(); e.preventDefault(); } return; }
  e.preventDefault();
  if (e.button === 0) pressShot();
  else if (e.button === 2) toggleVehicle();
  else if (e.button === 1 && G3 && G3.look) { G3.look.yaw = 0; G3.look.pitch = 0; }
});
cv.addEventListener('mouseup', e => { if (e.button === 0) shotKey = 0; });
// in a vehicle the left button fires the gun wherever the click lands (the 3D view sits over the map canvas)
document.addEventListener('mousedown', e => { if (!running || isTouch || e.button !== 0 || e.target === cv || player.mode !== 'car' || bigOn || menuOpen) return; if (e.target.closest?.('button, a, input, select, .panel, #menu, #hud, [role=dialog]')) return; shotKey = 1; });
document.addEventListener('mouseup', e => { if (e.button === 0 && player.mode === 'car') shotKey = 0; });
cv.addEventListener('contextmenu', e => { if (running) e.preventDefault(); });
function drawCrosshair() {           // thin aim line from the gun while armed on foot; it bends to what auto-aim picks
  if (player.mode !== 'foot' || ped.down > 0 || !document.body.classList.contains('armed')) return;
  const h = aimDir(), rng = Math.min(ARM(prog.armSel)?.range || 30, 30), mx = Math.cos(h), my = Math.sin(h);
  const sx = ped.x + mx * 0.7, sy = ped.y + my * 0.7, ex = ped.x + mx * rng, ey = ped.y + my * rng;
  const locked = Math.abs(angDiff(h, ped.h)) > 0.01, gr = ctx.createLinearGradient(sx, sy, ex, ey);
  gr.addColorStop(0, locked ? 'rgba(255,80,60,.75)' : 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); ctx.strokeStyle = gr; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  if (mouseLook()) { const x = ped.x + mx * 7, y = ped.y + my * 7; ctx.strokeStyle = locked ? 'rgba(255,80,60,.9)' : 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.1;
    ctx.beginPath(); ctx.arc(x, y, 0.5, 0, 7); ctx.stroke(); }
  ctx.restore();
}
const drag = {on: false, x: 0, y: 0, id: null};          // drag the map with the mouse or one finger to look around
cv.addEventListener('pointerdown', e => { if (mouseLook() || (e.pointerType === 'mouse' && player.mode === 'foot' && e.button === 0 && !isTouch)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 1 && running) { drag.on = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
  if (ptrs.size === 2) { drag.on = false; const [a, b] = [...ptrs.values()]; pinch.on = true; pinch.d0 = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; pinch.u0 = cam.user; } });
cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (drag.on && e.pointerId === drag.id && ptrs.size === 1) { const z = cam.z || 8;
    cam.px -= (e.clientX - drag.x) / z; cam.py -= (e.clientY - drag.y) / z; drag.x = e.clientX; drag.y = e.clientY;
    const a = actor(); cam.px = Math.max(P.minX - a.x, Math.min(P.maxX - a.x, cam.px)); cam.py = Math.max(P.minY - a.y, Math.min(P.maxY - a.y, cam.py)); }
  if (pinch.on && ptrs.size >= 2) { const [a, b] = [...ptrs.values()]; setUserZoom(pinch.u0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d0); } });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(ev, e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch.on = false; if (e.pointerId === drag.id) drag.on = false; });
addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') setUserZoom(cam.user * 1.25); if (e.key === '-') setUserZoom(cam.user / 1.25); });
function toggleMap() { miniOn = !miniOn; mini.style.display = miniOn ? '' : 'none'; buildMinimap(); }
function toggleSound() { sound = !sound; $('bSnd').style.opacity = sound ? 1 : .45; }
$('bMap').addEventListener('click', openBig);
mini.addEventListener('click', openBig);
$('bigx').addEventListener('click', closeBig);
$('bigx2')?.addEventListener('click', closeBig);
$('bOpt').addEventListener('click', () => menuOpen ? closeMenu() : openMenu());
addEventListener('resize', () => { if (bigOn) drawBig(); });
$('bSnd').addEventListener('click', toggleSound);
$('bRes').addEventListener('click', () => { cam.px = cam.py = 0; respawn(); });
function start() { $('start').classList.add('hide'); if (SET.r3d) toggle3D(true); running = true; if (!ac) startAudio(); else ac.resume?.(); hint(player.mode === 'foot' ? (isTouch ? 'WSIĄDŹ – wsiadasz do auta obok' : 'E – wsiądź do auta obok') : (isTouch ? 'WYSIĄDŹ – wyjście z auta' : 'E – wysiądź z auta'), 3); }
$('go').addEventListener('click', start);
let r3mod = null, r3loading = false;
function toggle3D(force) {
  const on = force ?? !(G3 && G3.on); SET.r3d = on; saveSet(); updateBtn3D();
  if (!on) { if (r3mod) r3mod.off(); document.body.classList.remove('r3'); return; }
  if (!P) return;
  hint('Ładuję 3D…', 2);
  import('./game3d.js?v=0.93').then(m => { r3mod = m; m.init(); document.body.classList.add('r3'); hint('Tryb 3D · V – zmiana kamery · T – wróć do 2D', 3.5); })
    .catch(e => { console.error(e); SET.r3d = false; saveSet(); updateBtn3D(); hint('Twoje urządzenie nie obsługuje 3D', 3); });
}
function updateBtn3D() { const b = $('btn3d'); if (b) b.textContent = SET.r3d ? '🧊 TRYB 3D: WŁ.' : '🧊 TRYB 3D (TEST): WYŁ.'; }
$('bCam')?.addEventListener('click', () => { if (G3 && G3.on) { G3.cycle(); hint(['Kamera: za autem', 'Kamera: dalej', 'Kamera: z góry'][G3.view], 1.4); } });
$('btn3d')?.addEventListener('click', () => { SET.r3d = !SET.r3d; saveSet(); updateBtn3D(); });
updateBtn3D();
$('callYes').addEventListener('click', () => answerCall(true)); $('callNo').addEventListener('click', () => answerCall(false));
const howOpen = v => { $('how').hidden = !v; if (!v) $('howbtn').focus(); else $('howx').focus(); };
$('howbtn').addEventListener('click', () => howOpen(true));
$('howx').addEventListener('click', () => howOpen(false)); $('howgo').addEventListener('click', () => howOpen(false));
$('newgame').addEventListener('click', () => {
  if (!confirm('Zacząć od nowa? Punkty, misje, rozdziały i tuning zostaną skasowane.')) return;
  try { localStorage.removeItem('ciechow-save'); } catch (e) {} location.reload();
});

// ---------------------------------------------------------------- boot
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({v: 3, mode: player.mode, car: [player.car.x, player.car.y, player.car.h], ped: [ped.x, ped.y, ped.h]}));
function boot(saved) {
  resize(); makePatterns();
  fetch('map.json?v=0.16').then(r => r.json()).then(m => {
    prepare(m); buildGraph(); prepWalkRoads(); buildWorkshop(); setupMissions();
    const p = startPoint();
    cars.push(makeCar(p.x, p.y, p.h, 0));
    placeParkedCars(10, p.x, p.y);
    placeProps(); placeFurniture(); clearPostsUnderCars(); placePickups(); setupLocals(); setupHaunt(); setupGunShop(); setupDealer(); setupKarting(); setupAirport(); setupPaintball(); wearSpots(); applyLook(); bmSetup(); sledSetup(); winterSetup(); bunkSetup(); setupMFC(); mbSetup(); setupStreetLabels();
    player.car = player.last = cars[0];
    if (prog.myCar) { const m = prog.myCar, c0 = cars[0]; if (KINDS[m.kind] && !KINDS[m.kind].bonus) c0.kind = m.kind; c0.color = m.color | 0; c0.tune = {...(m.tune || {})}; refreshSprite(c0); }
    if (prog.pos && !(saved?.v === 3)) { const q = prog.pos; [cars[0].x, cars[0].y, cars[0].h] = q.car; [ped.x, ped.y, ped.h] = q.ped; player.mode = q.mode === 'foot' ? 'foot' : 'car'; }
    else if (!prog.pos && p.foot) { const c = cars[0], s = doorSpot(c); if (s) { [ped.x, ped.y] = s; ped.h = c.h; player.mode = 'foot'; } }
    if (saved?.v === 3) { [cars[0].x, cars[0].y, cars[0].h] = saved.car; [ped.x, ped.y, ped.h] = saved.ped; player.mode = saved.mode === 'foot' ? 'foot' : 'car'; }
    const a = actor(); cam.x = a.x; cam.y = a.y; cam.z = baseZoom(); W = innerWidth; H = innerHeight;
    seed = 4242;
    for (let i = 0; i < N_TRAFFIC; i++) { const c = makeCar(0, 0, 0, 2 + (i * 3) % 8, ['bus', 'truck', 'sport', 'suv', 'car', 'car', 'sport', 'car', 'suv', 'car'][i % 10]); c.traffic = true; if (spawnTraffic(c, a, 40, 400)) cars.push(c); }
    for (let i = 0; i < N_NPC; i++) { const n = makeNpc(); if (spawnNpc(n, a, 15, 220)) npcs.push(n); }
    setupHomeParking(); setupEwa(); setupDest(); for (const n of npcs) if (Math.random() < 0.5) planErrand(n); setupMiniGames(); setupRiders(); setupVillagers(); placePackages(); placeRamps();
    { const t = makeCar(0, 0, 0, 1, 'tractor'); t.farmer = true; if (spawnTraffic(t, a, 60, 400)) cars.push(t); }
    if (!miniOn) mini.style.display = 'none';
    setMode();
    const go = $('go'); go.disabled = false; go.textContent = 'Jedź!'; go.focus();
    requestAnimationFrame(frame);
  }).catch(e => { console.error(e); $('go').textContent = 'Nie udało się wczytać mapy'; });
}
hot?.ready ? hot.ready(d => boot(d)) : boot(hot?.data ?? {});
// ---------------------------------------------------------------- the airfield west of the village: runway, terminal, plane shop
// Planes are KINDS with fly + plane: accelerate on the ground past vTO and they lift off; below vStall in the air they sink;
// touch down slower than 1.5 × vTO on the runway or a field, faster or into a wall = crash.
const AIR = {x: -600, y0: 170, y1: 770, w: 30, alt: 40};
AIR.term = {x: -545, y: 440}; AIR.hangar = {x: -545, y: 330}; AIR.counter = {x: -567, y: 440};
AIR.apron = {x0: -588, x1: -566, y0: 380, y1: 520};
AIR.slots = [{x: -572, y: 395}, {x: -572, y: 425}, {x: -572, y: 470}, {x: -572, y: 505}, {x: -572, y: 545}, {x: -556, y: 600}, {x: -556, y: 665}];
AIR.pad = {x0: -588, x1: -528, y0: 520, y1: 700}; AIR.heliSpawn = {x: -572, y: 560};
const onRunway = (x, y) => Math.abs(x - AIR.x) < AIR.w / 2 + 2 && y > AIR.y0 && y < AIR.y1;
const PLANES = [
  {kind: 'cessna', price: 50000, name: 'Cessna 172', mil: false},
  {kind: 'b737', price: 200000, name: 'Boeing 737', mil: false},
  {kind: 'f16', price: 300000, name: 'F-16 Fighting Falcon', mil: true},
  {kind: 'f22', price: 500000, name: 'F-22 Raptor', mil: true},
  {kind: 'apache', price: 350000, name: 'AH-64 Apache', mil: true, heli: true},
  {kind: 'b2', price: 800000, name: 'B-2 Spirit', mil: true},
  {kind: 'b52', price: 5000000, name: 'B-52 Stratofortress', mil: true},
  {kind: 'spitfire', price: 150000, name: 'Supermarine Spitfire', mil: true},
  {kind: 'p51', price: 180000, name: 'P-51 Mustang', mil: true},
  {kind: 'mig29', price: 450000, name: 'MiG-29', mil: true},
  {kind: 'a10', price: 600000, name: 'A-10 Warthog', mil: true},
  {kind: 'typhoon', price: 650000, name: 'Eurofighter Typhoon', mil: true},
  {kind: 'su57', price: 750000, name: 'Su-57', mil: true},
  {kind: 'f35', price: 900000, name: 'F-35 Lightning II', mil: true},
  {kind: 'lancaster', price: 1000000, name: 'Avro Lancaster', mil: true},
  {kind: 'ac130', price: 1500000, name: 'AC-130 Gunship', mil: true},
];
// shapes in metres: x forward from the centre, y to the right; wings/tails are half-outlines mirrored
const PSHAPE = {
  cessna: {fw: 1.2, nose: 3.6, tailX: -4.1, wing: [[0.6, 0.5], [0.6, 5.5], [-0.9, 5.5], [-0.9, 0.5]], stab: [[-3.3, 0.3], [-3.3, 1.7], [-4.0, 1.7], [-4.1, 0.3]], col: ['#f4f4f0', '#c8282a', '#26333d'], fin: 1.6, high: true},
  b737:   {fw: 3.8, nose: 19, tailX: -19, wing: [[3, 1.9], [-6, 17.9], [-8, 17.9], [-6, 1.9]], stab: [[-14, 1.2], [-18.5, 6.5], [-19.5, 6.5], [-18, 1.2]], col: ['#f4f4f6', '#1f4fb0', '#26333d'], fin: 7, eng: [[0.5, 5.2], [0.5, -5.2]]},
  f16:    {fw: 1.6, nose: 7.5, tailX: -7, wing: [[1.5, 0.8], [-3.2, 4.9], [-4.5, 4.9], [-4.4, 0.8]], stab: [[-5.2, 0.7], [-6.8, 2.8], [-7.4, 2.8], [-7.2, 0.7]], col: ['#9aa3ab', '#6f7880', '#c9a830'], fin: 3},
  b52:    {fw: 3.2, nose: 15, tailX: -15.5, wing: [[3.5, 1.5], [-5.5, 24], [-8.5, 24], [-3.5, 1.5]], stab: [[-11.5, 1], [-14.5, 7.5], [-16, 7.5], [-15, 1]], col: ['#8d9399', '#6f757b', '#26333d'], fin: 6, eng: [[0.5, 7.5], [0.5, -7.5], [-2.2, 13], [-2.2, -13], [-4.4, 18.5], [-4.4, -18.5]]},
  b2:     {fw: 3.4, nose: 10.5, tailX: -8, wing: [[10, 1.2], [-3, 26], [-6, 26], [-4, 19.5], [-9, 13.5], [-6, 8.5], [-10.5, 3], [-9.5, 1.2]], stab: [], col: ['#3d4045', '#2e3136', '#1c2228'], fin: 0},
  sr70:   {fw: 2.6, nose: 16, tailX: -16, wing: [[3, 1.3], [-11, 8.5], [-14.5, 8.5], [-13.5, 1.3]], stab: [], col: ['#b5652a', '#fff6e8', '#26333d'], fin: 3, twin: true, eng: [[-7, 4.2], [-7, -4.2]]},
  spitfire: {fw: 1.3, nose: 4.5, tailX: -4.6, wing: [[1.2, 0.5], [0.4, 5.6], [-1.0, 5.6], [-1.4, 0.5]], stab: [[-3.6, 0.3], [-3.9, 1.9], [-4.5, 1.9], [-4.6, 0.3]], col: ['#6b7a4a', '#c8282a', '#26333d'], fin: 1.4},
  p51:    {fw: 1.4, nose: 4.8, tailX: -5, wing: [[1, 0.6], [0.3, 5.6], [-0.8, 5.6], [-1.6, 0.6]], stab: [[-3.9, 0.3], [-4.3, 2.0], [-4.9, 2.0], [-5, 0.3]], col: ['#c9ccd0', '#2a5cc8', '#26333d'], fin: 1.5},
  a10:    {fw: 2.0, nose: 8, tailX: -8.2, wing: [[1.2, 1], [0.6, 8.7], [-1.6, 8.7], [-2, 1]], stab: [[-6.6, 0.6], [-6.8, 3.4], [-8.2, 3.4], [-8.2, 0.6]], col: ['#7a8288', '#5e666c', '#26333d'], fin: 2.4, twin: true, eng: [[-4.5, 1.8], [-4.5, -1.8]]},
  mig29:  {fw: 1.8, nose: 8.6, tailX: -8.6, wing: [[2, 1.2], [-4, 5.7], [-6, 5.7], [-5.4, 1.2]], stab: [[-6.4, 1], [-8, 3.6], [-8.7, 3.6], [-8.6, 1]], col: ['#8fa0ae', '#5a6c7a', '#c9a830'], fin: 2.6, twin: true},
  typhoon: {fw: 1.8, nose: 8, tailX: -8, wing: [[-0.5, 1.1], [-6.5, 5.5], [-7.6, 5.5], [-7.4, 1.1]], stab: [[4.2, 0.6], [3.4, 2.2], [2.8, 2.2], [3.0, 0.6]], col: ['#9aa3ab', '#6f7880', '#26333d'], fin: 2.8},
  su57:   {fw: 2.4, nose: 10, tailX: -10, wing: [[2.5, 1.4], [-5, 7], [-7.2, 7], [-6.4, 1.4]], stab: [[-7.6, 1.2], [-9.6, 4.4], [-10.3, 4.4], [-10, 1.2]], col: ['#6f7f8c', '#3f4d58', '#c9a830'], fin: 2.4, twin: true},
  f35:    {fw: 2.2, nose: 7.8, tailX: -7.8, wing: [[2, 1.2], [-3.4, 5.3], [-5.4, 5.3], [-5, 1.2]], stab: [[-5.8, 1.1], [-7.4, 3.6], [-8, 3.6], [-7.8, 1.1]], col: ['#7d858c', '#5f676e', '#c9a830'], fin: 2.4, twin: true},
  lancaster: {fw: 2.8, nose: 10.5, tailX: -10.5, wing: [[2.2, 1.6], [1.4, 15.5], [-1.4, 15.5], [-2.4, 1.6]], stab: [[-8.8, 0.8], [-9.3, 4.4], [-10.6, 4.4], [-10.6, 0.8]], col: ['#3f4a33', '#23271f', '#1a1a1a'], fin: 2.8, twin: true, eng: [[1.9, 5], [1.9, -5], [1.9, 9.8], [1.9, -9.8]]},
  ac130:  {fw: 4.2, nose: 15, tailX: -15, wing: [[2.5, 2], [1.5, 20.2], [-1.8, 20.2], [-2.6, 2]], stab: [[-11, 1], [-12, 7.8], [-14.5, 7.8], [-15, 1]], col: ['#5d6660', '#454d48', '#26333d'], fin: 6, high: true, eng: [[1.6, 6], [1.6, -6], [1.6, 12.5], [1.6, -12.5]]},
  f22:    {fw: 2.6, nose: 9, tailX: -9, wing: [[3, 1.3], [-4, 6.8], [-6.2, 6.8], [-5.6, 1.3]], stab: [[-6.6, 1.2], [-8.6, 4.2], [-9.4, 4.2], [-9.2, 1.2]], col: ['#8a9096', '#70767c', '#c9a830'], fin: 2.6, twin: true},
};
function drawPlane(c) {
  const S = PSHAPE[c.kind], a = c.alt || 0, sc = 1 + a * 0.5, sh = a * 14;
  const body = (g, flat) => {
    const poly = (pts, mir) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y * mir) : g.moveTo(x, y * mir)); g.closePath(); g.fill(); if (!flat) g.stroke(); };
    for (const m of [1, -1]) { poly(S.wing, m); poly(S.stab, m); }
    g.beginPath(); g.moveTo(S.nose, 0); g.quadraticCurveTo(S.nose * 0.8, S.fw / 2, S.nose * 0.55, S.fw / 2); g.lineTo(S.tailX * 0.85, S.fw / 2 * 0.8); g.lineTo(S.tailX, S.fw * 0.15);
    g.lineTo(S.tailX, -S.fw * 0.15); g.lineTo(S.tailX * 0.85, -S.fw / 2 * 0.8); g.lineTo(S.nose * 0.55, -S.fw / 2); g.quadraticCurveTo(S.nose * 0.8, -S.fw / 2, S.nose, 0); g.fill(); if (!flat) g.stroke();
  };
  ctx.save(); ctx.translate(c.x + 0.6 + sh, c.y + 0.7 + sh * 1.2); ctx.rotate(c.h); ctx.fillStyle = `rgba(0,0,0,${0.3 - a * 0.12})`; body(ctx, true); ctx.restore();
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.h); ctx.scale(sc, sc);
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 0.08; ctx.fillStyle = c.dead ? '#2a2622' : S.col[0]; body(ctx, false);
  if (!c.dead) {
    ctx.fillStyle = S.col[1]; ctx.fillRect(S.tailX * 0.9, -S.fw * 0.12, -S.tailX * 0.9 + S.nose * 0.5, S.fw * 0.24);           // stripe / spine
    ctx.fillStyle = S.col[2]; ctx.beginPath(); ctx.ellipse(S.nose * 0.68, 0, S.nose * 0.12, S.fw * 0.3, 0, 0, 7); ctx.fill(); // canopy / cockpit
    if (c.kind === 'sr70') { ctx.strokeStyle = '#fff6e8'; ctx.lineWidth = 0.35; ctx.beginPath(); for (let x = -12; x < 12; x += 1.2) ctx.lineTo(x, (x * 10 | 0) % 2 ? 0.7 : -0.7); ctx.stroke();      // icing zigzag
      for (const m of [1, -1]) { ctx.beginPath(); ctx.moveTo(-3, m * 2); ctx.lineTo(-10, m * 6.5); ctx.stroke(); }
      ctx.fillStyle = '#e33'; ctx.beginPath(); ctx.arc(S.nose + 0.2, 0, 0.75, 0, 7); ctx.fill();                                // reindeer nose
      ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 0.4; for (const m of [1, -1]) { ctx.beginPath(); ctx.moveTo(S.nose * 0.62, m * 0.9); ctx.lineTo(S.nose * 0.5, m * 3); ctx.lineTo(S.nose * 0.42, m * 3.8); ctx.moveTo(S.nose * 0.5, m * 3); ctx.lineTo(S.nose * 0.6, m * 3.9); ctx.stroke(); } }
    if (S.eng) { ctx.fillStyle = '#9aa0a6'; for (const [x, y] of S.eng) { ctx.fillRect(x - 1.8, y - 0.9, 3.6, 1.8); } }
    if (S.twin) { ctx.fillStyle = S.col[1]; for (const m of [1, -1]) ctx.fillRect(S.tailX * 0.9, m * S.fw * 0.42 - 0.12, 2.2, 0.24); }
    else if (S.fin) { ctx.fillStyle = S.col[1]; ctx.fillRect(S.tailX, -0.12, Math.abs(S.tailX) * 0.25, 0.24); }
    if (KINDS[c.kind].gun === 'rocket') { ctx.fillStyle = '#c03a2a'; for (const m of [1, -1]) ctx.fillRect(-1, m * S.wing[1][1] * 0.6 - 0.12, 2.4, 0.24); }
    if (boost.on && c === player.car || c.thr > 0.6) { ctx.fillStyle = 'rgba(255,170,60,.8)'; ctx.beginPath(); ctx.ellipse(S.tailX - 1, 0, 1.2 + Math.random(), S.fw * 0.18, 0, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}
function stepPlane(c, inp, dt) {
  const k = K(c), P = k.plane, mine = isMine(c), fx0 = Math.cos(c.h), fy0 = Math.sin(c.h);
  let v = Math.max(0, c.vx * fx0 + c.vy * fy0); c.alt = c.alt || 0;
  if (!mine) { v *= Math.exp(-dt * 0.8); if (c.alt > 0) c.alt = Math.max(0, c.alt - dt * 0.2); }
  else {
    const bk = boost.on ? 2 : 1; c.thr = inp.up;
    if (inp.up) v += k.acc * bk * Math.max(0, 1 - v / (k.top * bk)) * dt;
    else v -= (c.alt > 0 ? 3 : 0.8) * dt;
    if (inp.down) v -= (c.alt > 0 ? Math.max(14, v * 0.25) : 14) * dt;
    v = Math.max(0, v);
    const turn = inp.right - inp.left;
    c.bank = (c.bank || 0) + (turn * (c.alt > 0 ? 0.8 : 0) - (c.bank || 0)) * Math.min(1, dt * 3);
    c.h += turn * (c.alt > 0 ? 0.55 + 20 / (v + 20) : Math.min(1, v / 3 + 0.3) * 0.7 * (v > 30 ? 0.25 : 1)) * dt;
    if (c.alt <= 0) {
      if (v > P.vTO && inp.up) { c.alt = 0.01; beep(140, 0.4, 'sawtooth', 0.05); hint('Startujesz! ↓ = zniżanie i lądowanie', 2.5); }
      const s = surfaceAt(c.x, c.y); if (s !== 'paved' && v > 15) v -= (s === 'forest' ? 30 : 5) * dt;
      for (const off of [P.fw, 0, -P.fw]) if (collideCircle(c.x + fx0 * (k.L / 2 - 1 + off), c.y + fy0 * (k.L / 2 - 1 + off), 1.2)) { if (v > 12) return crashPlane(c, 'Samolot wbił się w budynek!'); v = 0; c.x -= fx0 * 0.5; c.y -= fy0 * 0.5; break; }
    } else {
      const climb = inp.down ? -0.18 : v > P.vStall ? 0.25 : -0.35;
      c.alt = Math.min(1, c.alt + climb * dt);
      if (v < P.vStall * 0.7) v = Math.max(v, P.vStall * 0.7);
      if (v < P.vStall && c.alt > 0.05 && !c.stallMsg) { c.stallMsg = 1; hint('PRZECIĄGNIĘCIE! Dodaj gazu', 1.5); beep(600, 0.1); } else if (v > P.vStall) c.stallMsg = 0;
      if (c.alt <= 0) { c.alt = 0; const s = surfaceAt(c.x, c.y);
        if (v > P.vTO * 1.5 || s === 'water' || s === 'forest' || collideCircle(c.x, c.y, 2)) return crashPlane(c, v > P.vTO * 1.5 ? 'Za szybkie lądowanie!' : 'Lądowanie w złym miejscu!');
        beep(120, 0.2, 'sine', 0.06); if (onRunway(c.x, c.y)) { addScore(Math.round(P.vTO * 20 / 10) * 10, c.x, c.y, 'Lądowanie'); stat('landings'); } else hint('Lądowanie w polu – nieźle!', 1.6); }
    }
  }
  c.vx = fx0 * v; c.vy = fy0 * v; c.x += c.vx * dt; c.y += c.vy * dt; clampToMap(c, 20);
  c.vf = v; c.braking = !!inp.down && c.alt <= 0; c.reverse = false; c.rotor = (c.rotor || 0) + dt * (5 + v);
  return v;
}
function crashPlane(c, msg) {
  explode(c.x, c.y, Math.min(14, 5 + K(c).L * 0.2), isMine(c) ? ped : null, false);
  c.dead = true; c.hp = 0; c.vx = c.vy = 0; c.alt = 0; c.burnT = 0;
  if (isMine(c)) { banner('KATASTROFA!', msg + ' Cudem uszedłeś z życiem.', 3.5, '#ff3b30'); stat('planeCrash'); }
  return 0;
}
const airShop = {open: false, slots: []};
function setupAirport() {
  labels.push({x: AIR.x + 22, y: AIR.y0 + 10, text: 'Pas startowy', k: 'airport', color: '#e8e4da'});
  for (let i = 0; i < AIR.slots.length; i++) stockPlane(i, PLANES[i]);
}
function stockPlane(i, o) {
  const s = AIR.slots[i], c = makeCar(s.x, s.y, Math.PI, 2, o.kind); c.forSale = o.price; c.offer = o; c.alt = 0; cars.push(c); airShop.slots[i] = {c, o, wait: 0};
}
const nearAirShop = () => player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - AIR.counter.x, ped.y - AIR.counter.y) < 8;
function openAirShop() { unlockMouse(); airShop.open = true; renderAirShop(); $('shop').hidden = false; beep(660, 0.1); }
function closeAirShop() { airShop.open = false; $('shop').hidden = true; }
function renderAirShop() {
  const el = $('shop'); el.innerHTML = ''; prog.planes ??= [];
  const hd = document.createElement('div'); hd.className = 'shead';
  hd.innerHTML = '<b style="color:#7fc8ff">LOTNISKO CIECHÓW</b><span></span><button class="sx" aria-label="Wyjdź">Wyjdź ✕</button>';
  hd.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; hd.querySelector('.sx').onclick = closeAirShop; el.append(hd);
  const row = html => { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = html; el.append(r); return r; };
  row('<small>Samoloty z placu przed terminalem. Kupiony samolot stanie na początku pasa. Gaz – rozbieg i start, ↓ – zniżanie i lądowanie, ←/→ – skręt, Shift – dopalacz. Myśliwce strzelają rakietami lub z karabinów (Spacja), a każdy samolot strzela z karabinu lewym przyciskiem myszy (albo Ctrl / X).</small>');
  for (const o of (prog.planes.includes('sr70') ? [...PLANES, {kind: 'sr70', price: 0, name: 'SR-70 Blackbird 🦌 (piernikowy)', mil: true}] : PLANES)) { const k = KINDS[o.kind], own = prog.planes.includes(o.kind), r = document.createElement('div'); r.className = 'srow';
    const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>'; l.querySelector('b').textContent = o.name + (o.mil ? ' · wojskowy' : ' · cywilny');
    l.querySelector('small').textContent = k.desc + ' · do ' + Math.round(k.top * 3.6) + ' km/h' + (k.plane ? ' · start od ' + Math.round(k.plane.vTO * 3.6) + ' km/h' : ' · startuje w miejscu');
    const bt = document.createElement('button');
    if (own) { bt.textContent = 'Wyprowadź na pas'; bt.onclick = () => takePlane(o.kind); }
    else { bt.textContent = fmt(o.price) + ' pkt'; bt.disabled = prog.score < o.price; bt.onclick = () => buyPlane(o); }
    r.append(l, bt); el.append(r); }
}
function takePlane(kind) {
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i];       // only one of your aircraft at a time: the previous one goes back to the hangar
    if (c.ownPlane && !(player.mode === 'car' && c === player.car)) { cars.splice(i, 1); if (player.last === c) player.last = null; } }
  const hs = !KINDS[kind].plane, c = hs ? makeCar(AIR.heliSpawn.x, AIR.heliSpawn.y, -Math.PI / 2, 2, kind) : makeCar(AIR.x, AIR.y1 - 25, -Math.PI / 2, 2, kind); c.alt = 0; c.ownPlane = true; cars.push(c);
  closeAirShop(); Object.assign(player, {car: c, last: c, mode: 'car'}); setMode();
  hint(hs ? 'Śmigłowiec: Q – w górę, F – w dół (lądowanie), gaz – lot, Spacja – rakiety, Ctrl/X – karabin' : 'Na pasie! Trzymaj gaz, żeby wystartować', 3);
}
function buyPlane(o) {
  if (prog.score < o.price || !spend(o.price)) return;
  prog.planes ??= []; if (!prog.planes.includes(o.kind)) prog.planes.push(o.kind); saveProgress();
  const i = airShop.slots.findIndex(s => s.o === o); if (i >= 0) { const s = airShop.slots[i]; s.c.recycle = true; cars.splice(cars.indexOf(s.c), 1); s.wait = 1; }
  banner('KUPIONE!', o.name + ' jest twój. Zawsze możesz go wyprowadzić z terminalu.', 3.5, '#7fc8ff');
  takePlane(o.kind);
}
function stepAirport(dt) {
  if (airShop.open && !nearAirShop()) closeAirShop();
  airShop.slots.forEach((s, i) => { if (s.wait > 0 && (s.wait += dt) > 30 && !inView(AIR.slots[i].x, AIR.slots[i].y, 20)) stockPlane(i, s.o); });
}
function drawAirGround(vis) {
  if (!vis([AIR.x - 60, AIR.y0 - 10, AIR.x + 80, AIR.y1 + 10])) return;
  const x0 = AIR.x - AIR.w / 2, L = AIR.y1 - AIR.y0;
  ctx.fillStyle = '#8a8a80'; const A = AIR.apron; ctx.fillRect(A.x0, A.y0, A.x1 - A.x0 + 6, A.y1 - A.y0); const Q = AIR.pad; ctx.fillRect(Q.x0, Q.y0, Q.x1 - Q.x0, Q.y1 - Q.y0);
  { const h = AIR.heliSpawn; ctx.strokeStyle = '#f4f4f0'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.arc(h.x, h.y, 7, 0, 7); ctx.stroke(); ctx.font = 'bold 8px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#f4f4f0'; ctx.fillText('H', h.x, h.y + 3); } ctx.fillRect(x0 + AIR.w, 450, A.x0 - x0 - AIR.w, 18);
  ctx.fillStyle = '#4a4c50'; ctx.fillRect(x0, AIR.y0, AIR.w, L);
  ctx.fillStyle = '#f4f4f0';
  for (let y = AIR.y0 + 40; y < AIR.y1 - 40; y += 24) ctx.fillRect(AIR.x - 0.4, y, 0.8, 12);                     // centreline
  ctx.fillRect(x0 + 0.8, AIR.y0, 0.5, L); ctx.fillRect(x0 + AIR.w - 1.3, AIR.y0, 0.5, L);
  for (const [y, d] of [[AIR.y0 + 4, 1], [AIR.y1 - 4, -1]]) for (let i = 0; i < 8; i++) { const xx = x0 + 3 + i * 3.2 + (i > 3 ? 1.5 : 0); ctx.fillRect(xx, d > 0 ? y : y - 22, 1.6, 22); }
  ctx.save(); ctx.font = 'bold 9px "Russo One", sans-serif'; ctx.textAlign = 'center';
  ctx.translate(AIR.x, AIR.y1 - 34); ctx.fillText('36', 0, 0); ctx.restore();
  ctx.save(); ctx.translate(AIR.x, AIR.y0 + 34); ctx.rotate(Math.PI); ctx.font = 'bold 9px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('18', 0, 0); ctx.restore();
  ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(AIR.x + 8, 459); ctx.lineTo(A.x0 + 4, 459); ctx.lineTo(A.x0 + 4, A.y0 + 4); ctx.moveTo(A.x0 + 4, 459); ctx.lineTo(A.x0 + 4, A.y1 - 4); ctx.stroke();
  const night = isNight();
  for (let y = AIR.y0; y <= AIR.y1; y += 30) for (const x of [x0 - 1, x0 + AIR.w + 1]) { ctx.fillStyle = night ? '#fff6c8' : '#dcdcd0'; ctx.beginPath(); ctx.arc(x, y, night ? 0.5 : 0.3, 0, 7); ctx.fill(); }
  const now = performance.now() / 1000;                                   // windsock
  ctx.fillStyle = '#555'; ctx.fillRect(x0 - 12, 300, 0.3, 0.3); ctx.save(); ctx.translate(x0 - 12, 300); ctx.rotate(0.6 + Math.sin(now * 0.7) * 0.15);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#f4f4f0' : '#ff6a1a'; ctx.fillRect(i * 0.7, -0.35 + i * 0.04, 0.7, 0.7 - i * 0.08); } ctx.restore();
  if (player.mode === 'foot') { const o = AIR.counter; ctx.strokeStyle = 'rgba(127,200,255,.95)'; ctx.lineWidth = 0.18; ctx.setLineDash([0.6, 0.45]); ctx.lineDashOffset = -now;
    ctx.beginPath(); ctx.arc(o.x, o.y, 2.2 + Math.sin(now * 4) * 0.1, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
function addAirportToMap(m) {
  const b = (x, y, w, h, k, lb, l) => m.buildings.push({t: 'yes', l, k, lb, p: [x - w / 2, y - h / 2, x + w / 2, y - h / 2, x + w / 2, y + h / 2, x - w / 2, y + h / 2]});
  b(AIR.term.x, AIR.term.y, 26, 40, 'airport', 'Lotnisko Ciechów', 2); b(AIR.hangar.x, AIR.hangar.y, 30, 34, 'hangar', 'Hangar', 3);
}

// ---------------------------------------------------------------- bike park under the forest at Leśna / Dębowa
// Dirt lines with wooden kickers. In the park Space makes any ground vehicle jump; kickers launch you higher.
// In the air ←/→ spin the vehicle (360 = bonus); land straight or you crash.
const BP = {x0: 404, x1: 470, y0: 528, y1: 632};
BP.in = (x, y) => x > BP.x0 && x < BP.x1 && y > BP.y0 && y < BP.y1;
// kickers: centre, heading (direction you ride over them), length, width, lip height
BP.ramps = [
  ...[612, 588, 564, 540].map((y, i) => ({x: 455, y, h: -Math.PI / 2, len: 4.5, w: 3.2, top: 1.0 + i * 0.25})),
  ...[548, 574, 600].map((y, i) => ({x: 420, y, h: Math.PI / 2, len: 4.5, w: 3.2, top: 1.1 + i * 0.3})),
  {x: 437, y: 622, h: Math.PI, len: 7, w: 5, top: 2.4, big: true},
];
for (const r of BP.ramps) { r.c = Math.cos(r.h); r.s = Math.sin(r.h); }
function rampAt(x, y) {                               // [ramp, height of its surface here, 0..1 along it] or null
  for (const r of BP.ramps) { const dx = x - r.x, dy = y - r.y, u = dx * r.c + dy * r.s, v = -dx * r.s + dy * r.c;
    if (Math.abs(u) < r.len / 2 && Math.abs(v) < r.w / 2) { const t = (u + r.len / 2) / r.len; return [r, r.top * t * t * 0.6 + r.top * t * 0.4, t]; } }
  return null;
}
function addBikeParkToMap(m) {
  (m.landmarks ||= []).push({x: (BP.x0 + BP.x1) / 2, y: BP.y0 - 3, lb: 'Bike park', k: 'bikepark'});
}
const NOJUMP = new Set(['ratte', 'tank', 'arty', 'heli', 'truck', 'bus']);
const jumpState = {prev: 0};
// nitro: Shift (or 🔥 on a phone) in any vehicle doubles top speed and pulls much harder for 4 s, then recharges in 8 s
const boost = {e: 1, on: false, lock: false};
function stepBoost(dt) {
  const c = player.mode === 'car' ? player.car : null, want = c && !c.dead && keys.run && (keys.up || K(c).fly);
  if (boost.e <= 0) boost.lock = true; if (boost.lock && boost.e > 0.3) boost.lock = false;
  boost.on = !!(want && !boost.lock && boost.e > 0);
  if (boost.on) { if (!boost.was) { beep(180, 0.25, 'sawtooth', 0.05); beep(90, 0.4, 'sawtooth', 0.04, 0.05); } boost.e = Math.max(0, boost.e - dt / 4);
    const k = K(c), fx0 = Math.cos(c.h), fy0 = Math.sin(c.h), bx = c.x - fx0 * k.L * 0.55, by = c.y - fy0 * k.L * 0.55;
    for (let i = 0; i < 2; i++) fx.push({x: bx + (Math.random() - .5) * 0.3, y: by + (Math.random() - .5) * 0.3, vx: c.vx * 0.6 - fx0 * 6, vy: c.vy * 0.6 - fy0 * 6, t: 0, T: 0.18 + Math.random() * 0.12,
      r0: k.L < 2.6 ? 0.25 : 0.4, r1: 0.1, col: Math.random() < 0.5 ? '120,190,255' : '255,170,60', a: 0.95, add: true, h0: 0.45 + (c.z || 0), rise: 0}); }
  else boost.e = Math.min(1, boost.e + dt / 8);
  boost.was = boost.on;
}
function drawBoostHUD() {
  if (player.mode !== 'car') return;
  const w = 120, x = W - w - 16, y = H - 112;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.roundRect(x - 6, y - 18, w + 12, 30, 8); ctx.fill();
  ctx.font = '11px "Russo One", sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = boost.on ? '#7fc8ff' : '#e8e4da'; ctx.fillText(isTouch ? 'DOPALACZ 🔥' : 'DOPALACZ (Shift)', x, y - 5);
  ctx.fillStyle = '#23384a'; ctx.fillRect(x, y, w, 7); ctx.fillStyle = boost.lock ? '#8a5a3a' : boost.on ? '#7fc8ff' : '#ff8a3a'; ctx.fillRect(x, y, w * boost.e, 7);
}
function stepJump(c, dt) {                            // true while the vehicle is airborne (then stepCar is skipped)
  const k = K(c); if (k.fly || NOJUMP.has(c.kind)) return false;
  const press = keys.hand && !jumpState.prev; jumpState.prev = keys.hand;
  c.z ||= 0;
  if (c.air) {
    c.vz -= 15 * dt; c.z += c.vz * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.airT += dt; c.maxZ = Math.max(c.maxZ, c.z);
    const spin = (keys.right - keys.left) * 5.5 * dt; c.h += spin; c.spin += spin; c.vf = c.vx * Math.cos(c.h) + c.vy * Math.sin(c.h);
    if (collideCircle(c.x, c.y, k.W / 2)) { c.vx *= -0.3; c.vy *= -0.3; }
    if (c.z <= 0 && c.vz < 0) land(c);
    return true;
  }
  const ra = BP.in(c.x, c.y) ? rampAt(c.x, c.y) : null, v = Math.hypot(c.vx, c.vy);
  if (ra) { const [r, hz] = ra, along = (c.vx * r.c + c.vy * r.s) / Math.max(v, 0.01);
    c.z = hz; c.onRamp = r;
    return false; }
  if (c.onRamp) { const r = c.onRamp; c.onRamp = null;            // just rolled off a kicker's lip
    const along = (c.vx * r.c + c.vy * r.s);
    if (along > 3) { launch(c, along * (r.big ? 0.62 : 0.5) + (keys.hand ? 2.5 : 0) + 1, c.z); return true; } }
  c.z = 0;
  if (press && BP.in(c.x, c.y) && !c.dead) { launch(c, 5.2, 0); return true; }
  return false;
}
function launch(c, vz, z) { Object.assign(c, {air: true, vz, z: z + 0.05, airT: 0, maxZ: z, spin: 0}); beep(220, 0.06, 'sine', 0.05); }
function land(c) {
  c.air = false; c.z = 0; c.vz = 0; const v = Math.hypot(c.vx, c.vy), dir = v > 1 ? Math.atan2(c.vy, c.vx) : c.h;
  let off = Math.abs(Math.atan2(Math.sin(c.h - dir), Math.cos(c.h - dir))); if (off > Math.PI / 2 && v < 3) off = 0;
  const turns = Math.floor((Math.abs(c.spin) + 0.6) / (Math.PI * 2));
  if (off > 0.75 && v > 3) {                          // sideways landing: crash
    c.vx *= 0.2; c.vy *= 0.2; damage(c, 12); beep(90, 0.3, 'sawtooth', 0.07); hint(['Gleba!', 'Ała! Krzywo wylądowałeś', 'Glebnięcie!'][Math.floor(Math.random() * 3)], 1.4); stat('bpCrash'); return; }
  c.h = turns || off < 0.3 ? dir : c.h; beep(140, 0.08, 'sine', 0.06);
  if (c.airT < 0.35) return;
  const pts = Math.round((c.airT * 300 + c.maxZ * 120) * (1 + turns) / 10) * 10;
  addScore(pts, c.x, c.y, turns ? (turns > 1 ? turns + '×360!' : '360!') : c.maxZ > 3 ? 'Wielki skok' : 'Skok');
  stat('bpJumps'); if (c.maxZ > (prog.bpBest || 0)) { prog.bpBest = +c.maxZ.toFixed(1); }
}
function drawBikeParkGround(vis) {
  if (!vis([BP.x0 - 5, BP.y0 - 5, BP.x1 + 5, BP.y1 + 5])) return;
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  const line = (pts, w) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); ctx.stroke(); };
  const loop = [[455, 628], [455, 534], [448, 528], [427, 528], [420, 534], [420, 616], [428, 626], [447, 628], [455, 628]];
  ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = 6.5; line(loop); ctx.strokeStyle = '#9a7448'; ctx.lineWidth = 4.8; line(loop);
  ctx.strokeStyle = 'rgba(60,40,20,.35)'; ctx.lineWidth = 0.2; ctx.setLineDash([1.5, 2.5]); line(loop); ctx.setLineDash([]);
  for (const r of BP.ramps) { ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.h);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-r.len / 2 + 0.4, -r.w / 2 + 0.5, r.len, r.w);
    const g = ctx.createLinearGradient(-r.len / 2, 0, r.len / 2, 0); g.addColorStop(0, '#b08a58'); g.addColorStop(1, r.big ? '#e8c890' : '#d8b47c');
    ctx.fillStyle = g; ctx.fillRect(-r.len / 2, -r.w / 2, r.len, r.w);
    ctx.strokeStyle = 'rgba(80,55,30,.6)'; ctx.lineWidth = 0.06; for (let u = -r.len / 2 + 0.4; u < r.len / 2; u += 0.4) { ctx.beginPath(); ctx.moveTo(u, -r.w / 2); ctx.lineTo(u, r.w / 2); ctx.stroke(); }
    ctx.fillStyle = '#5a3f22'; ctx.fillRect(r.len / 2 - 0.25, -r.w / 2, 0.25, r.w);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(-0.5, -0.5); ctx.lineTo(0.5, 0); ctx.lineTo(-0.5, 0.5); ctx.fill(); ctx.restore(); }
  ctx.restore();
}

// ---------------------------------------------------------------- the karting track south of the lake
// A closed asphalt loop with kerbs. NPC karts lap it all the time; every 5 minutes there is a 3-lap race.
// The player can take a free rental kart from the pit and join: be on the grid (or near it) when the countdown starts.
// ---------------------------------------------------------------- paintball field between the karting track and the airfield
// Two teams of NPCs (and you, if you stand on the field when a match starts) shoot paint, hide behind inflatable bunkers.
// A paint hit only means "out": the player raises a hand and walks to the side. Nobody gets hurt.
const PB = {x0: -706, x1: -634, y0: 108, y1: 160, every: 180};
PB.cx = (PB.x0 + PB.x1) / 2; PB.cy = (PB.y0 + PB.y1) / 2;
PB.base = {blue: {x: PB.x0 + 4, y: PB.cy}, red: {x: PB.x1 - 4, y: PB.cy}};
PB.hut = {x: PB.cx, y: PB.y1 + 7};
PB.bunk = [];                                          // inflatable bunkers: circles, mirrored left/right
{ const half = [[10, 0, 1.4], [14, -14, 1.1], [14, 14, 1.1], [22, -7, 1.6], [22, 7, 1.6], [27, -19, 1.2], [27, 19, 1.2], [8, -20, 1.0], [8, 20, 1.0], [31, 0, 1.0]];
  for (const [dx, dy, r] of half) for (const s of [-1, 1]) PB.bunk.push({x: PB.cx + s * (36 - dx), y: PB.cy + dy, r, col: r > 1.3 ? '#f2c230' : r > 1.05 ? '#2fa36a' : '#e46f1f'});
  PB.bunk.push({x: PB.cx, y: PB.cy, r: 2.1, col: '#7b3fa0'}, {x: PB.cx, y: PB.cy - 15, r: 1.3, col: '#1fa3a3'}, {x: PB.cx, y: PB.cy + 15, r: 1.3, col: '#1fa3a3'}); }
const inPB = (x, y, m = 0) => x > PB.x0 - m && x < PB.x1 + m && y > PB.y0 - m && y < PB.y1 + m;
const PBCOL = {blue: '#2f6fd6', red: '#d8342a'}, PAINT = {blue: '#ffe23a', red: '#ff3fbf'};
const pb = {st: 'idle', next: 60, t: 0, players: [], balls: [], splats: [], youIn: false, you: null, hits: 0, ann: false, cd: 0};
function addPaintballToMap(m) {
  const h = PB.hut; m.buildings.push({t: 'yes', l: 1, k: 'paintball', lb: 'Paintball Ciechów', p: [h.x - 5, h.y - 2.5, h.x + 5, h.y - 2.5, h.x + 5, h.y + 2.5, h.x - 5, h.y + 2.5]});
}
const PBN = ['Rambo', 'Zośka', 'Snajper Heniek', 'Kamil', 'Pani Basia', 'Wiktor', 'Gosia', 'Ziomek', 'Major', 'Tomek'];
function setupPaintball() {
  for (let i = 0; i < 10; i++) { const team = i < 5 ? 'blue' : 'red';
    pb.players.push({team, name: PBN[i], x: 0, y: 0, h: 0, vx: 0, vy: 0, walk: 0, down: 0, shirt: PBCOL[team], pants: '#3d4a32', hair: '#222', skin: ['#e8b48c', '#d79c74', '#f0c4a0', '#b07a52'][i % 4], helmet: '#222', pb: true}); }
  pbLineUp();
  labels.push({x: PB.hut.x, y: PB.hut.y - 4.5, text: 'Paintball', k: 'paintball', color: '#ff3fbf'});
}
function pbLineUp() {
  const per = {blue: 0, red: 0};
  for (const p of pb.players) { const k = per[p.team]++, b = PB.base[p.team], s = p.team === 'blue' ? 1 : -1;
    Object.assign(p, {x: b.x + (k % 2) * 1.5 * s, y: b.y - 8 + k * 4, h: p.team === 'blue' ? 0 : Math.PI, out: false, goal: null, wait: 1 + Math.random() * 2, fire: 0.5 + Math.random(), raise: 0}); }
}
const pbBlocked = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
  for (const b of PB.bunk) { const t = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.y - y0) * dy) / L2)), px = x0 + dx * t, py = y0 + dy * t;
    if ((px - b.x) ** 2 + (py - b.y) ** 2 < b.r * b.r * 0.8 && t > 0.05 && t < 0.95) return true; } return false; };
function pbActors() { const l = pb.players.filter(p => !p.out); if (pb.youIn && !pb.you.out) l.push(pb.you); return l; }
function pbShoot(p, h) {
  const mx = p.x + Math.cos(h) * 0.8, my = p.y + Math.sin(h) * 0.8;
  pb.balls.push({x: mx, y: my, vx: Math.cos(h) * 55, vy: Math.sin(h) * 55, team: p.team, t: 0, from: p});
  if (Math.hypot(p.x - actor().x, p.y - actor().y) < 60) beep(240 + Math.random() * 60, 0.03, 'triangle', 0.025);
}
function pbOut(p, by) {
  p.out = true; p.raise = 1; p.goal = null;
  if (p === pb.you) { banner('TRAFIONY!', 'Dostałeś farbą – zejdź z boiska i kibicuj drużynie.', 3, PAINT[by.team]); }
  else if (by === pb.you) { pb.hits++; popups.push({x: p.x, y: p.y, t: 1.4, txt: 'Trafienie!'}); beep(990, 0.08); }
}
function pbStart() {
  pbLineUp(); pb.balls.length = 0; pb.st = 'play'; pb.t = 120; pb.hits = 0;
  pb.youIn = player.mode === 'foot' && inPB(ped.x, ped.y, 6);
  if (pb.youIn) { pb.you = {team: 'blue', get x() { return ped.x; }, get y() { return ped.y; }, out: false};
    Object.assign(ped, {x: PB.base.blue.x + 3, y: PB.cy, h: 0}); banner('PAINTBALL!', 'Grasz w niebieskiej drużynie. Strzelaj jak zwykle (LPM / Ctrl) – trafiony = koniec gry. Chowaj się za bunkrami!', 5, PBCOL.blue); }
  else if (Math.hypot(actor().x - PB.cx, actor().y - PB.cy) < 220) hint('Mecz paintballa się zaczął!', 2);
}
function pbEnd(win) {
  pb.st = 'idle'; pb.next = PB.every; pb.balls.length = 0;
  const near = Math.hypot(actor().x - PB.cx, actor().y - PB.cy) < 250;
  if (pb.youIn) { const prize = win === 'blue' ? 5000 + pb.hits * 800 : pb.hits * 400;
    if (prize) addScore(prize, ped.x, ped.y, 'Paintball');
    banner(win === 'blue' ? 'WYGRANA!' : win === 'red' ? 'PRZEGRANA' : 'REMIS', `Twoje trafienia: ${pb.hits}${prize ? ` · +${fmt(prize)} pkt` : ''}`, 4, win === 'blue' ? '#7ed321' : '#ff5a4a'); }
  else if (near) hint(win ? `Paintball: wygrali ${win === 'blue' ? 'niebiescy' : 'czerwoni'}` : 'Paintball: remis', 2.5);
  pb.youIn = false; pb.you = null;
  setTimeout(() => { if (pb.st === 'idle') pbLineUp(); }, 4000);
}
function stepPaintball(dt) {
  pb.cd -= dt;
  if (pb.st === 'idle') { pb.next -= dt;
    if (pb.next < 15 && !pb.ann && Math.hypot(actor().x - PB.cx, actor().y - PB.cy) < 400) { pb.ann = true; hint('Za 15 s mecz paintballa! Wejdź pieszo na boisko, żeby zagrać', 3); }
    if (pb.next <= 0) { pb.ann = false; pbStart(); }
  } else {
    pb.t -= dt;
    if (pb.youIn && !pb.you.out && (player.mode !== 'foot' || !inPB(ped.x, ped.y, 3))) { pb.you.out = true; hint('Zszedłeś z boiska – odpadasz', 2); }
    const act = pbActors();
    for (const p of pb.players) {
      if (p.out) { const tx = p.team === 'blue' ? PB.x0 - 3 : PB.x1 + 3, ty = PB.y0 + 6 + pb.players.indexOf(p) * 1.4; pbMove(p, tx, ty, 2, dt); p.raise = Math.max(0, p.raise - dt * 0.15); continue; }
      const foes = act.filter(q => q.team !== p.team);
      let tgt = null, bd = 42; for (const q of foes) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd && !pbBlocked(p.x, p.y, q.x, q.y)) { bd = d; tgt = q; } }
      if (!p.goal || (p.wait -= dt) < -6) {                // pick the next bunker, a bit further toward the enemy
        const dir = p.team === 'blue' ? 1 : -1, ex = foes.length ? foes.reduce((s, q) => s + q.x, 0) / foes.length : PB.cx, ey = foes.length ? foes.reduce((s, q) => s + q.y, 0) / foes.length : PB.cy;
        const opts = PB.bunk.filter(b => (b.x - p.x) * dir > -2 && (b.x - p.x) * dir < 18 && Math.abs(b.y - p.y) < 16);
        const b = opts.length ? opts[Math.floor(Math.random() * opts.length)] : PB.bunk[Math.floor(Math.random() * PB.bunk.length)];
        const a = Math.atan2(b.y - ey, b.x - ex); p.goal = {x: b.x + Math.cos(a) * (b.r + 0.7), y: b.y + Math.sin(a) * (b.r + 0.7)}; p.wait = 2 + Math.random() * 4; }
      const atGoal = Math.hypot(p.goal.x - p.x, p.goal.y - p.y) < 0.6;
      if (!atGoal) pbMove(p, p.goal.x, p.goal.y, tgt ? 2.2 : 3.6, dt); else { p.vx = p.vy = 0; if ((p.wait -= dt) <= 0) p.goal = null; }
      if (tgt) { p.h = Math.atan2(tgt.y - p.y, tgt.x - p.x); if (pb.t < 117 && (p.fire -= dt * (atGoal ? 1 : 0.35)) <= 0) { p.fire = 0.35 + Math.random() * 0.5; pbShoot(p, p.h + (Math.random() - 0.5) * (0.16 + bd * 0.008)); } }
    }
    for (let i = pb.balls.length - 1; i >= 0; i--) { const b = pb.balls[i], ox = b.x, oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
      let hit = b.t > 0.85 || !inPB(b.x, b.y, 8);
      if (!hit) for (const k of PB.bunk) if ((b.x - k.x) ** 2 + (b.y - k.y) ** 2 < k.r * k.r) { hit = true; break; }
      if (!hit) for (const q of act) if (q.team !== b.team && !q.out && (b.x - q.x) ** 2 + (b.y - q.y) ** 2 < 0.25) { pbOut(q, b.from); hit = true; break; }
      if (hit) { pb.splats.push({x: b.x, y: b.y, c: PAINT[b.team], r: 0.25 + Math.random() * 0.25, a: Math.random() * 6}); if (pb.splats.length > 300) pb.splats.shift(); pb.balls.splice(i, 1); } }
    const alive = t => act.some(q => q.team === t && !q.out);
    if (!alive('blue') || !alive('red') || pb.t <= 0) { const nb = act.filter(q => q.team === 'blue' && !q.out).length, nr = act.filter(q => q.team === 'red' && !q.out).length; pbEnd(nb > nr ? 'blue' : nr > nb ? 'red' : null); }
  }
  if (player.mode === 'foot') for (const k of PB.bunk) { const dx = ped.x - k.x, dy = ped.y - k.y, d = Math.hypot(dx, dy); if (d < k.r + 0.35 && d > 0.01) { ped.x = k.x + dx / d * (k.r + 0.35); ped.y = k.y + dy / d * (k.r + 0.35); } }
}
function pbMove(p, tx, ty, v, dt) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (d < 0.3) { p.vx = p.vy = 0; return; }
  p.vx = dx / d * v; p.vy = dy / d * v; let nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  for (const k of PB.bunk) { const ex = nx - k.x, ey = ny - k.y, e = Math.hypot(ex, ey); if (e < k.r + 0.35) { nx = k.x + ex / e * (k.r + 0.35); ny = k.y + ey / e * (k.r + 0.35); } }
  p.x = nx; p.y = ny; p.walk += d > 0 ? v * dt : 0; if (!p.out || true) p.h = p.goal || p.out ? Math.atan2(dy, dx) : p.h;
}
function pbPlayerShot() {                              // your marker replaces your gun while you play
  if (!pb.youIn || pb.you.out) return false;
  if (pb.cd > 0) return true; pb.cd = 0.16;
  let h = ped.h, best = 1e9; for (const q of pb.players) if (q.team === 'red' && !q.out) { const a = Math.atan2(q.y - ped.y, q.x - ped.x), da = Math.abs(angDiff(a, ped.h)), d = Math.hypot(q.x - ped.x, q.y - ped.y); if (da < 0.3 && d < 45 && d * (1 + da * 3) < best) { best = d * (1 + da * 3); h = a; } }
  ped.h = h; ped.shotT = performance.now(); pbShoot(pb.you, h + (Math.random() - 0.5) * 0.04); return true;
}
function drawCredits(vis) {                       // the creators' names painted on the ground in the map's top-left corner
  const x = P.minX + 6, y = P.minY + 6;
  if (!vis([x - 2, y - 2, x + 30, y + 14])) return;
  ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const t = (dx, dy) => { ctx.font = 'bold 2px Barlow, sans-serif'; ctx.fillText('TWÓRCY GRY', x + dx, y + dy);
    ctx.font = '4px "Russo One", sans-serif'; ctx.fillText('Filip K', x + dx, y + 2.6 + dy); ctx.fillText('Franek H', x + dx, y + 7 + dy); };
  ctx.fillStyle = 'rgba(0,0,0,.4)'; t(0.25, 0.25); ctx.fillStyle = '#ffcf1a'; t(0, 0);
  ctx.restore();
}
function drawPBGround(vis) {
  if (!vis([PB.x0 - 3, PB.y0 - 3, PB.x1 + 3, PB.y1 + 3])) return;
  ctx.fillStyle = '#7a9a4a'; ctx.fillRect(PB.x0, PB.y0, PB.x1 - PB.x0, PB.y1 - PB.y0);
  ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 0.25; ctx.setLineDash([1.2, 0.6]); ctx.strokeRect(PB.x0 - 1.5, PB.y0 - 1.5, PB.x1 - PB.x0 + 3, PB.y1 - PB.y0 + 3); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(PB.cx, PB.y0); ctx.lineTo(PB.cx, PB.y1); ctx.stroke();
  for (const t of ['blue', 'red']) { const b = PB.base[t]; ctx.fillStyle = PBCOL[t]; ctx.globalAlpha = 0.35; ctx.fillRect(b.x - 3, PB.cy - 10, 6, 20); ctx.globalAlpha = 1;
    ctx.fillStyle = PBCOL[t]; ctx.fillRect(t === 'blue' ? PB.x0 + 0.3 : PB.x1 - 1.1, PB.cy - 0.4, 0.8, 0.8); }
  for (const s of pb.splats) { ctx.fillStyle = s.c; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 1.4, s.r, s.a, 0, 7); ctx.fill(); }
}
function drawPB(visP) {
  if (Math.hypot(cam.x - PB.cx, cam.y - PB.cy) > 400) return;
  for (const k of PB.bunk) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(k.x + 0.35, k.y + 0.35, k.r, 0, 7); ctx.fill();
    const gr = ctx.createRadialGradient(k.x - k.r * 0.3, k.y - k.r * 0.3, 0.1, k.x, k.y, k.r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, k.col); gr.addColorStop(1, k.col);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, 7); ctx.fill(); }
  for (const s of pb.splats) if (PB.bunk.some(k => (s.x - k.x) ** 2 + (s.y - k.y) ** 2 < (k.r + 0.3) ** 2)) { ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
  for (const p of pb.players) { ctx.globalAlpha = p.out ? 0.6 : 1; drawPerson(p, 1.7);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.h); ctx.fillStyle = '#111'; ctx.fillRect(0.2, 0.12, 0.75, 0.12); ctx.fillStyle = PAINT[p.team]; ctx.beginPath(); ctx.arc(0.3, 0.18, 0.13, 0, 7); ctx.fill(); ctx.restore();
    if (p.out && p.raise > 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y - 0.9, 0.18, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; }
  for (const b of pb.balls) { ctx.fillStyle = PAINT[b.team]; ctx.beginPath(); ctx.arc(b.x, b.y, 0.11, 0, 7); ctx.fill(); }
}
function drawPBHUD() {
  if (pb.st !== 'play' || Math.hypot(actor().x - PB.cx, actor().y - PB.cy) > 160) return;
  const act = pbActors(), nb = act.filter(q => q.team === 'blue').length, nr = act.filter(q => q.team === 'red').length;
  const s = `PAINTBALL  🔵 ${nb}  :  ${nr} 🔴   ${Math.ceil(pb.t)} s${pb.youIn ? '   twoje trafienia: ' + pb.hits : ''}`;
  ctx.font = '16px "Russo One", sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(s).width + 24;
  ctx.fillStyle = 'rgba(10,10,14,.75)'; ctx.fillRect(W / 2 - w / 2, 70, w, 30); ctx.fillStyle = '#fff'; ctx.fillText(s, W / 2, 91);
}
// ---------------------------------------------------------------- the dressing room: costumes, clothes colours and shoes
const OUTFITS = [
  {id: 'mikolaj', name: 'Święty Mikołaj', price: 20000, shirt: '#c81e1e', pants: '#c81e1e', shoes: '#151515', hat: 'santa', beard: true, belt: true, bw: 1.25},
  {id: 'elf', name: 'Elf', price: 10000, shirt: '#2f9a3a', pants: '#c81e1e', shoes: '#2f9a3a', hat: 'elf', belt: true},
  {id: 'renifer', name: 'Renifer Rudolf', price: 12000, shirt: '#7a5232', pants: '#5a3a22', shoes: '#2a1a10', hat: 'antlers', nose: true},
  {id: 'balwan', name: 'Bałwan', price: 12000, shirt: '#f4f4f4', pants: '#f4f4f4', shoes: '#222', hat: 'top', nose: 'carrot', bw: 1.3},
  {id: 'garnitur', name: 'Garnitur', price: 8000, shirt: '#1d1f24', pants: '#1d1f24', shoes: '#111', tie: true},
  {id: 'dres', name: 'Dres z paskami', price: 5000, shirt: '#2a2a8a', pants: '#2a2a8a', shoes: '#f4f4f4', stripes: true},
  {id: 'strazak', name: 'Strażak', price: 9000, shirt: '#2b2f3a', pants: '#2b2f3a', shoes: '#111', hat: 'fire', stripes: '#e8d020'},
];
const WEAR_COL = ['#e0322a', '#2f6fd6', '#f2c230', '#2f8f4e', '#eeeeea', '#e46f1f', '#7b3fa0', '#1fa3a3', '#d65aa0', '#555', '#111', '#2b3a55', '#7a5232', '#c9b48a'];
const SHOES_PRICE = 3000;
const wear = {open: false, spots: null};
function wearSpots() {
  if (wear.spots) return wear.spots;
  wear.spots = [PLACE.dino, PLACE.swietlica].filter(Boolean).map((p, i) => {      // beside the road, on whichever side is free
    const r = nearestRoadPoint(p.x, p.y), nx = -Math.sin(r.h), ny = Math.cos(r.h), off = r.s.r.w / 2 + 3;
    let best = null; for (const sd of [1, -1]) for (const d of [0, 6, -6, 12]) { const x = r.x + nx * off * sd + Math.cos(r.h) * d, y = r.y + ny * off * sd + Math.sin(r.h) * d;
      if (!best && !collideCircle(x, y, 1.6) && surfaceAt(x, y) !== 'paved') best = {x, y}; }
    best ??= {x: r.x + nx * off, y: r.y + ny * off}; return {...best, lb: i ? 'przy świetlicy' : 'przy Dino'}; });
  for (const s of wear.spots) labels.push({x: s.x, y: s.y - 3, text: 'Przebieralnia', k: 'wear', color: '#ff8ad8'});
  return wear.spots;
}
const nearWear = () => player.mode === 'foot' && !(ped.down > 0) && wearSpots().some(s => Math.hypot(ped.x - s.x, ped.y - s.y) < 6);
function applyLook() {
  const L = prog.look ??= {shirt: '#e0322a', pants: '#2b3a55', shoes: null, outfit: null};
  const o = OUTFITS.find(q => q.id === L.outfit);
  for (const k of ['hat', 'beard', 'belt', 'nose', 'tie', 'stripes', 'bw']) delete ped[k];
  Object.assign(ped, {shirt: L.shirt, pants: L.pants, shoes: L.shoes || null});
  if (o) Object.assign(ped, {shirt: o.shirt, pants: o.pants, shoes: o.shoes, hat: o.hat, beard: o.beard, belt: o.belt, nose: o.nose, tie: o.tie, stripes: o.stripes, bw: o.bw});
  ped.lookV = (ped.lookV || 0) + 1;
}
function openWear() { unlockMouse(); wear.open = true; renderWear(); $('shop').hidden = false; beep(720, 0.1); }
function closeWear() { wear.open = false; $('shop').hidden = true; }
function renderWear() {
  const el = $('shop'), L = prog.look ??= {shirt: '#e0322a', pants: '#2b3a55', shoes: null, outfit: null}; prog.outfits ??= []; el.innerHTML = '';
  const hd = document.createElement('div'); hd.className = 'shead';
  hd.innerHTML = '<b style="color:#ff8ad8">PRZEBIERALNIA</b><span></span><button class="sx" aria-label="Wyjdź">Wyjdź ✕</button>';
  hd.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; hd.querySelector('.sx').onclick = closeWear; el.append(hd);
  const sec = t => { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = '<small></small>'; r.querySelector('small').textContent = t; el.append(r); };
  const set = f => { f(); applyLook(); saveProgress(); renderWear(); beep(900, 0.06); };
  sec('Stroje (kupujesz raz, zakładasz kiedy chcesz):');
  for (const o of [{id: null, name: 'Moje ciuchy (kolory poniżej)', price: 0}, ...OUTFITS]) { const own = !o.id || prog.outfits.includes(o.id), on = L.outfit === o.id;
    const r = document.createElement('div'); r.className = 'srow'; const l = document.createElement('div'); l.innerHTML = '<b></b>'; l.querySelector('b').textContent = o.name + (on ? ' ✓' : '');
    if (o.shirt) { const sw = document.createElement('span'); sw.style.cssText = `display:inline-block;width:14px;height:14px;border-radius:3px;margin-left:8px;vertical-align:middle;background:linear-gradient(90deg,${o.shirt} 50%,${o.pants} 50%)`; l.querySelector('b').after(sw); }
    const bt = document.createElement('button');
    if (on) { bt.textContent = 'Założone'; bt.disabled = true; }
    else if (own) { bt.textContent = 'Załóż'; bt.onclick = () => set(() => { L.outfit = o.id; }); }
    else { bt.textContent = fmt(o.price) + ' pkt'; bt.disabled = prog.score < o.price; bt.onclick = () => { if (!spend(o.price)) return; prog.outfits.push(o.id); set(() => { L.outfit = o.id; }); banner('NOWY STRÓJ!', o.name + ' – wyglądasz świetnie!', 2.5, '#ff8ad8'); }; }
    r.append(l, bt); el.append(r); }
  const pal = (title, key, list, allowNone) => { sec(title); const r = document.createElement('div'); r.className = 'srow'; r.style.flexWrap = 'wrap'; r.style.gap = '6px';
    if (allowNone) { const b = document.createElement('button'); b.textContent = 'boso'; b.style.cssText = 'padding:4px 8px'; b.onclick = () => set(() => { L[key] = null; L.outfit = null; }); r.append(b); }
    for (const c of list) { const b = document.createElement('button'); b.setAttribute('aria-label', c); b.style.cssText = `width:30px;height:30px;padding:0;border-radius:6px;background:${c};border:${L[key] === c && !L.outfit ? '3px solid #fff' : '2px solid #000'}`;
      b.onclick = () => set(() => { L[key] = c; L.outfit = null; }); r.append(b); }
    el.append(r); };
  pal('Kolor koszulki / kurtki:', 'shirt', WEAR_COL); pal('Kolor spodni:', 'pants', WEAR_COL);
  if (prog.shoes) pal('Buty:', 'shoes', WEAR_COL, true);
  else { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = '<div><b>Buty</b><small>potem wybierasz im dowolny kolor</small></div>'; const bt = document.createElement('button'); bt.textContent = fmt(SHOES_PRICE) + ' pkt'; bt.disabled = prog.score < SHOES_PRICE;
    bt.onclick = () => { if (!spend(SHOES_PRICE)) return; prog.shoes = 1; set(() => { L.shoes = '#151515'; }); }; r.append(bt); el.append(r); }
}
// ---- Christmas Day gift: 10 000 000 pkt once on 25 December (player's own calendar), never on any other day
let xmasGiftT = 2;
function stepXmasGift(dt) {
  if ((xmasGiftT -= dt) > 0) return; xmasGiftT = 10;
  const d = new Date(); if (d.getMonth() !== 11 || d.getDate() !== 25 || prog.xmasGift === d.getFullYear()) return;
  prog.xmasGift = d.getFullYear(); addScore(10000000, actor().x, actor().y, 'Prezent');
  banner('🎄 WESOŁYCH ŚWIĄT! 🎄', 'Od twórców gry, Filipa K i Franka H: 10 000 000 pkt pod choinkę!', 7, '#ffcf1a');
  [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.25, 'sine', 0.05, i * 0.18)); saveProgress();
}
function stepWear() { if (wear.open && !nearWear()) closeWear(); }
function drawWearSpots(visP) {
  for (const s of wearSpots()) { if (!visP(s.x, s.y)) continue;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(s.x - 1.1, s.y - 0.5, 2.6, 1.4);
    ctx.fillStyle = '#7a4a8a'; ctx.fillRect(s.x - 1.3, s.y - 0.7, 2.6, 1.4); ctx.fillStyle = '#ff8ad8'; ctx.fillRect(s.x - 1.3, s.y - 0.7, 2.6, 0.3);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(s.x - 0.45, s.y + 0.35); ctx.lineTo(s.x, s.y - 0.05); ctx.lineTo(s.x + 0.45, s.y + 0.35); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y - 0.2, 0.12, Math.PI, 0); ctx.stroke(); }
}
function drawOutfitTop(p) {                         // called inside drawPerson, in the person's rotated & scaled frame
  if (p.stripes) { ctx.fillStyle = p.stripes === true ? '#fff' : p.stripes; ctx.fillRect(-0.12, -0.235, 0.24, 0.03); ctx.fillRect(-0.12, 0.205, 0.24, 0.03); }
  if (p.belt) { ctx.fillStyle = '#151515'; ctx.fillRect(-0.03, -0.24 * (p.bw || 1), 0.06, 0.48 * (p.bw || 1)); ctx.fillStyle = '#e8c04a'; ctx.fillRect(-0.035, -0.04, 0.07, 0.08); }
  if (p.tie) { ctx.fillStyle = '#c81e1e'; ctx.fillRect(0.08, -0.025, 0.07, 0.05); ctx.fillStyle = '#fff'; ctx.fillRect(0.06, -0.06, 0.04, 0.12); }
}
function drawOutfitHead(p) {
  if (p.beard) { ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.ellipse(0.1, 0, 0.09, 0.12, 0, 0, 7); ctx.fill(); }
  const h = p.hat;
  if (h === 'santa' || h === 'elf') { ctx.fillStyle = h === 'santa' ? '#c81e1e' : '#2f9a3a'; ctx.beginPath(); ctx.moveTo(0.02, -0.12); ctx.lineTo(-0.3, h === 'elf' ? 0.08 : 0.02); ctx.lineTo(0.02, 0.12); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 0.11, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.arc(0, 0, 0.115, 0, 7); ctx.stroke();
    ctx.fillStyle = h === 'santa' ? '#fff' : '#e8c04a'; ctx.beginPath(); ctx.arc(-0.3, h === 'elf' ? 0.08 : 0.02, 0.05, 0, 7); ctx.fill(); }
  if (h === 'antlers') { ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 0.04; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-0.02, s * 0.07); ctx.lineTo(-0.08, s * 0.28); ctx.moveTo(-0.05, s * 0.18); ctx.lineTo(0.04, s * 0.24); ctx.moveTo(-0.07, s * 0.24); ctx.lineTo(-0.18, s * 0.3); ctx.stroke(); } }
  if (h === 'top') { ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.arc(0, 0, 0.15, 0, 7); ctx.fill(); ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(0, 0, 0.1, 0, 7); ctx.fill(); ctx.fillStyle = '#c81e1e'; ctx.fillRect(-0.1, -0.015, 0.2, 0.03); }
  if (h === 'fire') { ctx.fillStyle = '#e8d020'; ctx.beginPath(); ctx.ellipse(-0.02, 0, 0.15, 0.13, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#b89a10'; ctx.fillRect(-0.12, -0.015, 0.22, 0.03); }
  if (p.nose === true) { ctx.fillStyle = '#ff2020'; ctx.beginPath(); ctx.arc(0.13, 0, 0.04, 0, 7); ctx.fill(); }
  if (p.nose === 'carrot') { ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.moveTo(0.1, -0.025); ctx.lineTo(0.24, 0); ctx.lineTo(0.1, 0.025); ctx.fill(); }
}
// ---------------------------------------------------------------- the black market, deep in the forest
const BM = {open: false, spot: null};
const BM_ITEMS = [
  {k: 'ratte', name: 'Landkreuzer P.1000 Ratte', desc: 'superciężki czołg: 35 m długości, dwa działa 280 mm (Spacja), karabin (Ctrl/X), miażdży wszystko', price: 15000000, veh: true},
  {k: 'rpg', name: 'Granatnik RPG-7', desc: 'pieszo: rakieta leci prosto i wybucha, 6 rakiet', arm: true},
  {k: 'dynamite', name: 'Dynamit', desc: 'pieszo: rzucasz laskę dynamitu – ogromny wybuch, 5 lasek', arm: true},
  {k: 'vest', name: 'Kamizelka kuloodporna', desc: 'pieszo przyjmujesz o połowę mniej trafień od wojska', price: 250000},
  {k: 'milj', name: 'Wojskowy łazik', desc: 'terenowy, pancerny, z karabinem na dachu (Spacja)', price: 400000, veh: true},
];
function bmSetup() {                                 // the forest point farthest from any road, inside the map
  let best = null, bd = 0;
  for (const a of areas) { if (a.k !== 'forest') continue; const [x0, y0, x1, y1] = a.bb;
    for (let y = Math.max(y0, P.minY + 40); y < Math.min(y1, P.maxY - 40); y += 12) for (let x = Math.max(x0, P.minX + 40); x < Math.min(x1, P.maxX - 40); x += 12) {
      if (!inPoly(a.p, x, y) || collideCircle(x, y, 3)) continue; const r = nearestRoadPoint(x, y), d = Math.hypot(r.x - x, r.y - y); if (d > bd) { bd = d; best = {x, y}; } } }
  BM.spot = best || {x: P.minX + 60, y: P.minY + 60};
  for (const q of posts) if (q.tree && Math.hypot(q.x - BM.spot.x, q.y - BM.spot.y) < 13) q.gone = true;
  labels.push({x: BM.spot.x, y: BM.spot.y - 4, text: 'Czarny rynek', k: 'bm', color: '#9a9a9a'});
  BM.seller = {x: BM.spot.x, y: BM.spot.y + 1.9, h: Math.PI / 2, vx: 0, vy: 0, walk: 0, down: 0, shirt: '#3a4426', pants: '#2a2a22', hair: '#1a1a1a', skin: '#d79c74'};
}
const nearBM = () => BM.spot && player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - BM.spot.x, ped.y - (BM.spot.y + 4.5)) < 6;
function openBM() { unlockMouse(); BM.open = true; renderBM(); $('shop').hidden = false; beep(300, 0.15, 'sawtooth', 0.04); }
function closeBM() { BM.open = false; $('shop').hidden = true; }
function renderBM() {
  const el = $('shop'); el.innerHTML = ''; prog.bm ??= {};
  const hd = document.createElement('div'); hd.className = 'shead';
  hd.innerHTML = '<b style="color:#c8c8c8">CZARNY RYNEK</b><span></span><button class="sx" aria-label="Wyjdź">Wyjdź ✕</button>';
  hd.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; hd.querySelector('.sx').onclick = closeBM; el.append(hd);
  const n = document.createElement('div'); n.className = 'srow'; n.innerHTML = '<small>„Nikt cię tu nie widział.” Towar z demobilu. Pojazdy podstawiamy na leśną drogę, zostają twoje w zapisie gry.</small>'; el.append(n);
  for (const o of BM_ITEMS) { const r = document.createElement('div'), a = o.arm && ARM(o.k); r.className = 'srow';
    const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>'; l.querySelector('b').textContent = o.name + (a && prog.arms[o.k] != null ? ` · ${prog.arms[o.k]} szt.` : '') + (o.k === 'vest' && prog.bm.vest ? ' ✓' : '');
    l.querySelector('small').textContent = o.desc; const bt = document.createElement('button');
    if (a) { const have = prog.arms[o.k] != null, cost = have ? ammoPrice(a) : a.cost; bt.textContent = fmt(cost) + ' pkt'; bt.disabled = prog.score < cost; bt.onclick = () => { buyArm(o.k); renderBM(); }; }
    else if (o.veh && prog.bm[o.k]) { bt.textContent = 'Wyprowadź'; bt.onclick = () => bmTake(o.k); }
    else if (o.k === 'vest' && prog.bm.vest) { bt.textContent = 'Masz'; bt.disabled = true; }
    else { bt.textContent = fmt(o.price) + ' pkt'; bt.disabled = prog.score < o.price;
      bt.onclick = () => { if (prog.score < o.price || !spend(o.price)) return; prog.bm[o.k] = 1; saveProgress(); banner('KUPIONE', o.name + ' – i nikomu ani słowa.', 3, '#c8c8c8'); if (o.veh) bmTake(o.k); else renderBM(); }; }
    r.append(l, bt); el.append(r); }
}
function bmTake(kind) {
  for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.bmOwn === kind && !(player.mode === 'car' && c === player.car)) { cars.splice(i, 1); if (player.last === c) player.last = null; } }
  const L = KINDS[kind].L, ang = Math.atan2(PLACE.dino ? PLACE.dino.y - BM.spot.y : 0, PLACE.dino ? PLACE.dino.x - BM.spot.x : 1);
  const c = makeCar(BM.spot.x + Math.cos(ang) * (L / 2 + 5), BM.spot.y + Math.sin(ang) * (L / 2 + 5), ang, 3, kind); c.bmOwn = kind; cars.push(c);
  closeBM(); Object.assign(player, {car: c, last: c, mode: 'car'}); setMode();
  hint(kind === 'ratte' ? 'Ratte: gaz – jazda (do 70 km/h), Spacja – działa 280 mm, Ctrl/X – karabin' : 'Łazik: Spacja – karabin', 3);
}
function stepBM() { if (BM.open && !nearBM()) closeBM(); }
function drawBMGround(vis) {
  const s = BM.spot; if (!s || !vis([s.x - 10, s.y - 10, s.x + 10, s.y + 10])) return;
  ctx.fillStyle = '#6b5a44'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 9, 7, 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#3f4a2a'; ctx.fillRect(s.x - 3.5, s.y - 2.2, 7, 4.4); ctx.fillStyle = '#2f3820'; ctx.fillRect(s.x - 3.5, s.y - 2.2, 7, 0.6);   // camo tent
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 0.15; ctx.beginPath(); ctx.moveTo(s.x - 3.5, s.y); ctx.lineTo(s.x + 3.5, s.y); ctx.stroke();
  for (const [dx, dy] of [[4.5, 2.5], [5.2, 1.2], [-4.6, 2.6]]) { ctx.fillStyle = '#5a6a3a'; ctx.fillRect(s.x + dx - 0.6, s.y + dy - 0.4, 1.2, 0.8); ctx.fillStyle = '#e8d020'; ctx.fillRect(s.x + dx - 0.2, s.y + dy - 0.1, 0.4, 0.2); }   // crates
  ctx.fillStyle = '#ff7a1a'; ctx.globalAlpha = 0.6 + Math.sin(performance.now() / 150) * 0.2; ctx.beginPath(); ctx.arc(s.x - 5.5, s.y - 2.5, 0.6, 0, 7); ctx.fill(); ctx.globalAlpha = 1;   // campfire
}
// ---------------------------------------------------------------- sledding hill: 2000 m high, 2000 m run; rent or buy sleds, upgrade them, earn per run
const SLED = {spot: null, open: false, cur: null};
const SLEDS = [
  {id: 'jablko', name: 'Jabłuszko', desc: 'plastikowy krążek – kręci się, ale jedzie', v: 55, mu: 0.42, th: 0, rent: 200, buy: 2000, col: '#e33'},
  {id: 'drew', name: 'Sanki drewniane', desc: 'klasyka z płozami', v: 75, mu: 0.36, th: 0, rent: 500, buy: 6000, col: '#a0662e'},
  {id: 'bob', name: 'Bobslej sportowy', desc: 'opływowy, szybki', v: 110, mu: 0.28, th: 0, rent: 2000, buy: 30000, col: '#2a6fd6'},
  {id: 'skuter', name: 'Sanki z silnikiem', desc: 'mały silnik spalinowy – strzałka w górę = gaz', v: 150, mu: 0.26, th: 6, rent: 5000, buy: 90000, col: '#f0a020'},
  {id: 'rakieta', name: 'Sanki rakietowe', desc: 'silnik rakietowy – strzałka w górę = ciąg', v: 230, mu: 0.2, th: 14, rent: 15000, buy: 350000, col: '#9b5cff'},
  {id: 'kometa', name: 'Odrzutowe sanki „Kometa”', desc: 'silnik odrzutowy, najszybsze na górce', v: 330, mu: 0.15, th: 26, rent: 40000, buy: 1500000, col: '#1ad0c8'},
];
const SLED_UP = [['r', 'Płozy', 'mniej tarcia'], ['a', 'Aerodynamika', '+ prędkość maks.'], ['e', 'Napęd', '+ moc silnika']];
const sledProg = () => prog.sled ??= {own: {}};
const sledUpCost = (d, lv) => Math.round(d.buy * 0.25 * (lv + 1));
function sledStats(d, up) { up = up || {}; return {v: d.v * (1 + 0.1 * (up.a | 0)) / 3.6, mu: d.mu * (1 - 0.15 * (up.r | 0)), th: d.th * (1 + 0.35 * (up.e | 0)) + (d.th ? 0 : 0)}; }
function sledSetup() {
  const cx = (P.minX + P.maxX) / 2, cy = P.minY + 140;
  let best = null, bd = 1e9;
  for (let i = 0; i < 400; i++) { const x = cx + (Math.random() - 0.5) * 900, y = cy + Math.random() * 300; if (x < P.minX + 60 || x > P.maxX - 60) continue;
    if (surfaceAt(x, y) === 'paved' || collideCircle(x, y, 30)) continue; const r = nearestRoadPoint(x, y); const d = Math.abs(Math.hypot(r.x - x, r.y - y) - 40) + Math.abs(y - cy) * 0.2; if (d < bd) { bd = d; best = {x, y, r}; } }
  if (!best) return;
  const r = best.r, dx = best.x - r.x, dy = best.y - r.y, dl = Math.hypot(dx, dy) || 1;
  SLED.hill = {x: best.x, y: best.y, R: 26};
  SLED.spot = {x: r.x + dx / dl * (r.s.r.w / 2 + 3), y: r.y + dy / dl * (r.s.r.w / 2 + 3)};
  if (collideCircle(SLED.spot.x, SLED.spot.y, 1)) SLED.spot = {x: best.x - dx / dl * 28, y: best.y - dy / dl * 28};
  for (const q of posts) if (!q.hauntSign && Math.hypot(q.x - best.x, q.y - best.y) < 30) q.gone = q.broken = true;
  labels.push({x: SLED.spot.x, y: SLED.spot.y - 3, text: 'Górka saneczkowa · 2000 m', k: 'sled', color: '#bfe8ff'});
}
const nearSled = () => SLED.spot && player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - SLED.spot.x, ped.y - SLED.spot.y) < 6;
function stepSledWorld() { if (SLED.open && !nearSled()) closeSled(); }
function drawSledGround(vis) {
  const H = SLED.hill, S = SLED.spot; if (!H || !vis(H.x - 40, H.y - 40, H.x + 40, H.y + 40)) return;
  const gr = ctx.createRadialGradient(H.x - 6, H.y - 6, 2, H.x, H.y, H.R); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e4eef6'); gr.addColorStop(1, 'rgba(200,215,230,0.6)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(H.x, H.y, H.R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(120,150,180,.5)'; ctx.lineWidth = 0.4; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(H.x, H.y, H.R * (0.3 + k * 0.22), 0, 7); ctx.stroke(); }
  ctx.strokeStyle = '#444'; ctx.lineWidth = 0.15; ctx.beginPath(); ctx.moveTo(S.x, S.y); ctx.lineTo(H.x, H.y); ctx.stroke();               // the lift cable
  ctx.fillStyle = '#3a6fb0'; ctx.fillRect(S.x - 1.6, S.y - 1.1, 3.2, 2.2); ctx.fillStyle = '#fff'; ctx.fillRect(S.x - 1.4, S.y - 0.3, 2.8, 0.25);
  ctx.save(); ctx.translate(S.x, S.y); ctx.scale(0.05, 0.05); ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🛷', 0, -4); ctx.restore();
}
function openSled() { unlockMouse(); SLED.open = true; renderSled(); $('shop').hidden = false; beep(660, 0.1); }
function closeSled() { SLED.open = false; $('shop').hidden = true; }
function renderSled() {
  const el = $('shop'), sp = sledProg(); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'shead';
  h.innerHTML = '<b style="color:#bfe8ff">🛷 GÓRKA SANECZKOWA · 2000 m</b><span></span><button class="sx" aria-label="Wyjdź">Wyjdź ✕</button>';
  h.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; h.querySelector('.sx').onclick = closeSled; el.append(h);
  const n = document.createElement('div'); n.className = 'srow'; n.innerHTML = '<small>Wyciąg wwozi cię na szczyt (2000 m wysokości), a zjazd ma 2 km. Za każdy zjazd dostajesz punkty – im szybciej i czyściej, tym więcej. Sanki możesz wypożyczyć na jeden zjazd albo kupić na zawsze i ulepszać.</small>'; el.append(n);
  for (const d of SLEDS) {
    const own = sp.own[d.id], st = sledStats(d, own), r = document.createElement('div'); r.className = 'srow';
    const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>'; l.querySelector('b').textContent = d.name + (own ? ' ✓' : ''); l.querySelector('b').style.color = d.col;
    l.querySelector('small').textContent = d.desc + ' · do ' + Math.round(st.v * 3.6) + ' km/h' + (own ? ' · ulepszenia: ' + SLED_UP.filter(u => u[0] !== 'e' || d.th).map(u => u[1] + ' ' + (own[u[0]] | 0) + '/3').join(', ') : '');
    r.append(l); const bb = document.createElement('div'); bb.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end';
    const btn = (t, f, dis) => { const b = document.createElement('button'); b.textContent = t; b.disabled = !!dis; b.onclick = f; bb.append(b); };
    if (own) { btn('Jedź!', () => sledRide(d, false));
      for (const [k, nm] of SLED_UP) { if (k === 'e' && !d.th) continue; const lv = own[k] | 0; if (lv >= 3) continue; const c = sledUpCost(d, lv);
        btn(nm + ' +1 · ' + fmt(c), () => { if (!spend(c)) return; own[k] = lv + 1; saveProgress(); beep(900, 0.1); renderSled(); }, prog.score < c); } }
    else { btn('Wypożycz · ' + fmt(d.rent), () => sledRide(d, true), prog.score < d.rent);
      btn('Kup · ' + fmt(d.buy), () => { if (!spend(d.buy)) return; sp.own[d.id] = {r: 0, a: 0, e: 0}; saveProgress(); banner('KUPIONE!', d.name + ' – twoje na zawsze.', 2.5, d.col); renderSled(); }, prog.score < d.buy); }
    r.append(bb); el.append(r); }
}
function sledRide(d, rent, cfg) {
  if (rent && !spend(d.rent)) return;
  closeSled(); closeSki(); SLED.cur = {d, rent, cfg: cfg || {len: 2000, alt: 2000}};
  unlockMouse(); for (const q in keys) keys[q] = 0;
  mg.on = true; mg.k = 'sled'; const el = $('mg'); el.hidden = false; el.style.setProperty('--mgc', d.col); $('mgTitle').textContent = 'Zjazd: ' + d.name;
  mgResize(); const cv2 = $('mgc');
  const s = mg.s = {W: cv2.clientWidth, H: cv2.clientHeight, time: 0, left: 1e9, score: 0, msgs: [], done: false};
  s.msg = (t, c) => s.msgs.push({t, c, life: 1.2}); s.end = () => { s.done = true; };
  MGAMES.sled.init(s); mg.phase = 'play'; $('mgPanel').hidden = true; mgInp.fire = false;
}
function sledFinish() {
  const s = mg.s, c = SLED.cur; mg.phase = 'end';
  const pay = Math.max(300, Math.round((s.ski ? 2500 : 1500) + s.maxV * 3.6 * 25 + s.gates * 600 + s.jumps * 300 - s.crashes * 400 + Math.max(0, 150 - s.time) * 40));
  const a = actor(); addScore(pay, a.x, a.y, s.ski ? 'Zjazd na stoku' : 'Zjazd na sankach'); stat(s.ski ? 'ski' : 'sled');
  const bk = s.ski ? 'skiBest' : 'sledBest', rec = !(prog[bk] <= s.time); if (rec) prog[bk] = Math.round(s.time * 10) / 10; saveProgress();
  [523, 659, 784].forEach((f, i) => beep(f, 0.18, 'triangle', 0.06, i * 0.1));
  mgPanel(`<h3 style="color:${c.d.col}">META!</h3><p>Czas: <b>${s.time.toFixed(1).replace('.', ',')} s</b>${rec ? ' · <b>rekord!</b>' : ''} · prędkość maks.: <b>${Math.round(s.maxV * 3.6)} km/h</b></p><p>Bramki: <b>${s.gates}</b> · skoki: <b>${s.jumps}</b> · wywrotki: <b>${s.crashes}</b></p><p class="pay">+${fmt(pay)} pkt</p>`,
    [[c.rent ? 'Jeszcze raz · ' + fmt(c.d.rent) : 'Jeszcze raz', () => { closeMG(); sledRide(c.d, c.rent, c.cfg); }], ['Wyjdź', () => { closeMG(); }]]);
}
MGAMES.sled = {name: 'Górka saneczkowa', at: '-', col: '#bfe8ff', dur: 1e9, tiers: [0, 0, 0], unit: ' pkt',
  init(s) {
    const c = SLED.cur || {d: SLEDS[0], cfg: {len: 2000, alt: 2000}}, own = c.cfg.ski ? skiProg().own[c.d.id] : !c.rent && sledProg().own[c.d.id];
    s.st = sledStats(c.d, own); s.d = c.d; s.pos = 0; s.v = 2; s.x = 0; s.vx = 0; s.air = 0; s.maxV = 0; s.gates = 0; s.jumps = 0; s.crashes = 0; s.hurt = 0; s.LEN = c.cfg.len; s.ALT = c.cfg.alt; s.ski = !!c.cfg.ski; s.HALF = s.ski ? 24 : 16; const hyp = Math.hypot(s.LEN, s.ALT); s.sin = s.ALT / hyp; s.cos = s.LEN / hyp;
    s.obs = []; let rs = 12345 + Math.floor(Math.random() * 1e6); const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
    for (let y = 40; y < s.LEN - 30; y += (s.ski ? 12 : 9) + rnd() * 14) { const t = rnd(), x = (rnd() * 2 - 1) * (s.HALF - 2);
      if (s.ski && t > 0.45 && t < 0.85) { s.obs.push({y, x, k: 'gate', r: 2.6}); continue; }
      s.obs.push(t < 0.45 ? {y, x, k: 'tree', r: 1.2} : t < 0.65 ? {y, x, k: 'rock', r: 0.9} : t < 0.85 ? {y, x, k: 'gate', r: 2.6} : {y, x, k: 'ramp', r: 1.8}); }
    s.trees = []; for (let y = 0; y < s.LEN + 60; y += 3 + rnd() * 4) for (const sd of [-1, 1]) s.trees.push({y, x: sd * (s.HALF + 2 + rnd() * 10)});
  },
  step(s, dt, inp) {
    if (s.pos >= s.LEN) { s.v *= Math.exp(-dt * 2); if (s.v < 3) s.end(); return; }
    const gA = 9.81 * (s.sin - s.st.mu * s.cos);
    const thr = inp.dy < 0 && s.st.th ? s.st.th : 0, brake = inp.dy > 0 ? 9 : 0, drag = (gA + s.st.th) / (s.st.v * s.st.v);
    s.thr = !!thr; s.v += (gA + thr - brake - drag * s.v * s.v * (thr ? 1 : (gA + 0) / (gA + s.st.th))) * dt; s.v = Math.max(1, s.v);
    if (s.hurt > 0) s.hurt -= dt;
    s.vx += (inp.dx * 26 - s.vx * 3) * dt; s.x += s.vx * dt * (s.air > 0 ? 0.4 : 1);
    if (Math.abs(s.x) > s.HALF - 0.6) { s.x = Math.sign(s.x) * (s.HALF - 0.6); s.vx = 0; s.v *= Math.exp(-dt * 1.5); }
    const p0 = s.pos; s.pos += s.v * dt; s.maxV = Math.max(s.maxV, s.v); if (s.air > 0) s.air -= dt;
    if (thr && Math.random() < 0.3) beep(90 + s.v, 0.03, 'sawtooth', 0.02);
    for (const o of s.obs) { if (o.hit || o.y < p0 - 1 || o.y > s.pos + 1) continue; if (Math.abs(o.x - s.x) > o.r + 0.6) continue; o.hit = true;
      if (o.k === 'gate') { s.gates++; s.v *= 1.08; s.msg('BRAMKA! +600', '#5fd38a'); beep(1000, 0.08, 'triangle'); }
      else if (o.k === 'ramp') { if (s.air <= 0) { s.air = 0.6 + Math.min(1.6, s.v / 40); s.jumps++; s.msg('SKOK!', '#ffcf1a'); beep(500, 0.15, 'triangle'); } }
      else if (s.air <= 0) { s.crashes++; s.v *= 0.35; s.hurt = 1; s.msg(o.k === 'tree' ? 'DRZEWO! Wywrotka' : 'KAMIEŃ! Wywrotka', '#ff5a4a'); beep(140, 0.3, 'sawtooth'); } }
    s.score = Math.round(1500 + s.maxV * 3.6 * 25 + s.gates * 600 + s.jumps * 300 - s.crashes * 400);
  },
  draw(s, g) {
    const {W, H} = s, u = Math.min(W / (s.HALF * 2 + 14), H / 40), cx = W / 2 - s.x * u * 0.25, sy = H * 0.72, Y = y => sy - (y - s.pos) * u;
    if (s.r3) g.clearRect(0, 0, W, H); else {
    g.fillStyle = '#eef4fa'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.fillRect(cx - s.HALF * u, 0, s.HALF * 2 * u, H);
    g.strokeStyle = 'rgba(150,180,210,.5)'; g.lineWidth = 2; for (let y = Math.floor(s.pos / 10) * 10 - 20; y < s.pos + 60; y += 10) { const py = Y(y); g.beginPath(); g.moveTo(cx - s.HALF * u, py); g.lineTo(cx - s.HALF * u + 10, py); g.moveTo(cx + s.HALF * u, py); g.lineTo(cx + s.HALF * u - 10, py); g.stroke(); }
    g.fillStyle = '#e33'; for (let y = Math.floor(s.pos / 5) * 5 - 20; y < s.pos + 60; y += 5) { const py = Y(y); g.fillRect(cx - s.HALF * u - 3, py, 6, u * 1.2); g.fillRect(cx + s.HALF * u - 3, py, 6, u * 1.2); }
    const tree = (x, y, r) => { g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.arc(x + r * 0.3, y + r * 0.3, r, 0, 7); g.fill(); g.fillStyle = '#2f5a35'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.5, 0, 7); g.fill(); };
    for (const t of s.trees) { const py = Y(t.y); if (py < -40 || py > H + 40) continue; tree(cx + t.x * u, py, u * 1.6); }
    for (const o of s.obs) { const py = Y(o.y), px = cx + o.x * u; if (py < -40 || py > H + 40) continue;
      if (o.k === 'tree') tree(px, py, u * o.r * 1.1);
      else if (o.k === 'rock') { g.fillStyle = '#6a6e74'; g.beginPath(); g.ellipse(px, py, u * o.r, u * o.r * 0.7, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(px - u * 0.4, py - u * 0.5, u * 0.7, u * 0.2); }
      else if (o.k === 'gate') { g.fillStyle = o.hit ? '#9ad' : '#2a7'; g.fillRect(px - u * o.r, py - 4, 6, 8); g.fillRect(px + u * o.r - 6, py - 4, 6, 8); g.strokeStyle = o.hit ? 'rgba(150,200,220,.5)' : 'rgba(40,170,110,.8)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(px - u * o.r, py); g.lineTo(px + u * o.r, py); g.stroke(); g.setLineDash([]); }
      else { g.fillStyle = '#b8d4ee'; g.beginPath(); g.moveTo(px - u * o.r, py + u); g.lineTo(px + u * o.r, py + u); g.lineTo(px + u * o.r * 0.7, py - u); g.lineTo(px - u * o.r * 0.7, py - u); g.fill(); g.fillStyle = '#ffcf1a'; g.fillRect(px - u * o.r * 0.7, py - u - 2, u * o.r * 1.4, 4); } }
    if (s.pos > s.LEN - 80) { const py = Y(s.LEN); g.fillStyle = '#111'; for (let i = 0; i < 16; i++) g.fillRect(cx - s.HALF * u + i * s.HALF * 2 * u / 16, py, s.HALF * 2 * u / 32, 8); g.font = `${u * 2}px "Russo One", sans-serif`; g.textAlign = 'center'; g.fillText('META', cx, py - 10); }
    const px = cx + s.x * u, sc = 1 + (s.air > 0 ? 0.35 : 0), d = s.d;
    g.save(); g.translate(px, sy); g.rotate(s.hurt > 0 ? s.hurt * 6 : s.vx * 0.02); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(u * 0.4 * (sc - 1) * 3, u * 0.4 * (sc - 1) * 3 + u * 0.3, u * 0.9, u * 1.5, 0, 0, 7); g.fill();
    if (d.type === 'narty') { g.fillStyle = d.col; g.fillRect(-u * 0.5, -u * 1.7, u * 0.22, u * 3.2); g.fillRect(u * 0.28, -u * 1.7, u * 0.22, u * 3.2); g.strokeStyle = '#555'; g.lineWidth = 2; g.beginPath(); g.moveTo(-u * 0.9, -u * 0.2); g.lineTo(-u * 0.9, u * 1.1); g.moveTo(u * 0.9, -u * 0.2); g.lineTo(u * 0.9, u * 1.1); g.stroke(); }
    else if (d.type === 'snowboard') { g.save(); g.rotate(Math.PI / 2 * 0.85); g.fillStyle = d.col; g.beginPath(); g.roundRect(-u * 0.45, -u * 1.6, u * 0.9, u * 3.2, u * 0.45); g.fill(); g.restore(); }
    else if (d.id === 'jablko') { g.fillStyle = d.col; g.beginPath(); g.arc(0, 0, u * 0.95, 0, 7); g.fill(); }
    else { g.fillStyle = '#333'; g.fillRect(-u * 0.75, -u * 1.4, u * 0.18, u * 2.8); g.fillRect(u * 0.57, -u * 1.4, u * 0.18, u * 2.8); g.fillStyle = d.col; g.beginPath(); g.roundRect(-u * 0.65, -u * 1.5, u * 1.3, u * 2.8, u * 0.5); g.fill(); }
    g.fillStyle = '#3a6fb0'; g.beginPath(); g.arc(0, u * 0.2, u * 0.5, 0, 7); g.fill(); g.fillStyle = '#e0322a'; g.beginPath(); g.arc(0, -u * 0.2, u * 0.32, 0, 7); g.fill();
    if (d.th && keys.up) { g.fillStyle = `rgba(255,${150 + Math.random() * 90 | 0},40,.9)`; g.beginPath(); g.moveTo(-u * 0.4, u * 1.4); g.lineTo(u * 0.4, u * 1.4); g.lineTo(0, u * (2.2 + Math.random() * 1.2)); g.fill(); }
    g.restore();
    }
    const alt = Math.max(0, s.ALT * (1 - s.pos / s.LEN));                // HUD: altitude bar and speed
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(12, H * 0.15, 16, H * 0.6); g.fillStyle = '#5fd3ff'; g.fillRect(12, H * 0.15 + H * 0.6 * (1 - alt / s.ALT), 16, H * 0.6 * alt / s.ALT);
    g.fillStyle = '#123'; g.font = `bold ${Math.max(14, u * 0.9)}px Barlow, sans-serif`; g.textAlign = 'left';
    g.fillText(Math.round(alt) + ' m wysokości · ' + Math.round(s.pos) + ' / ' + s.LEN + ' m', 36, H * 0.15 + 12);
    g.font = `${Math.max(22, u * 1.8)}px "Russo One", sans-serif`; g.textAlign = 'right'; g.fillText(Math.round(s.v * 3.6) + ' km/h', W - 14, H - 20);
    g.font = `${Math.max(12, u * 0.7)}px Barlow, sans-serif`; g.fillText('← → skręt · ↓ hamulec' + (s.d.th ? ' · ↑ napęd' : ''), W - 14, H - 20 - Math.max(26, u * 2));
  }};

// ---------------------------------------------------------------- ski & snowboard slope (5000 m high, 3 km run) and the giant ski jump (2000 m tower)
const SKI = {spot: null, open: false}, JUMP = {spot: null};
const GEAR = [
  {id: 'n1', type: 'narty', name: 'Narty dla początkujących', desc: 'miękkie, łatwe', v: 60, mu: 0.34, th: 0, buy: 3000, col: '#2a7fd6', jump: 0},
  {id: 'n2', type: 'narty', name: 'Narty sportowe', desc: 'szybkie i stabilne', v: 95, mu: 0.27, th: 0, buy: 25000, col: '#e0322a', jump: 0.06},
  {id: 'n3', type: 'narty', name: 'Narty zjazdowe PRO', desc: 'do wyścigów', v: 140, mu: 0.2, th: 0, buy: 150000, col: '#ffcf1a', jump: 0.12},
  {id: 'n4', type: 'narty', name: 'Narty odrzutowe', desc: 'z małymi silnikami – ↑ = ciąg', v: 260, mu: 0.16, th: 18, buy: 900000, col: '#9b5cff', jump: 0.2},
  {id: 's1', type: 'snowboard', name: 'Snowboard szkolny', desc: 'szeroka, spokojna deska', v: 55, mu: 0.33, th: 0, buy: 3000, col: '#5fd38a', jump: 0},
  {id: 's2', type: 'snowboard', name: 'Snowboard freestyle', desc: 'zwrotny, lubi skocznie', v: 90, mu: 0.27, th: 0, buy: 30000, col: '#ff8ad8', jump: 0.05},
  {id: 's3', type: 'snowboard', name: 'Snowboard freeride PRO', desc: 'długi i bardzo szybki', v: 135, mu: 0.2, th: 0, buy: 180000, col: '#ff7a1a', jump: 0.1},
  {id: 's4', type: 'snowboard', name: 'Snowboard elektryczny', desc: 'z silnikiem – ↑ = gaz', v: 250, mu: 0.16, th: 16, buy: 1000000, col: '#1ad0c8', jump: 0.18},
];
const skiProg = () => prog.ski ??= {own: {}};
function winterSetup() {                            // the slope and the jump stand on either side of the sled hill
  const Hh = SLED.hill; if (!Hh) return;
  const place = (dx) => { let best = null, bd = 1e9;
    for (let i = 0; i < 300; i++) { const x = Hh.x + dx + (Math.random() - 0.5) * 60, y = Hh.y + (Math.random() - 0.5) * 60;
      if (x < P.minX + 40 || x > P.maxX - 40 || y < P.minY + 30) continue; if (surfaceAt(x, y) === 'paved' || collideCircle(x, y, 22)) continue;
      const d = Math.hypot(x - Hh.x - dx, y - Hh.y); if (d < bd) { bd = d; best = {x, y}; } }
    return best || {x: Hh.x + dx, y: Hh.y}; };
  const sk = place(80), jp = place(165);
  SKI.hill = {x: sk.x, y: sk.y, R: 34}; JUMP.hill = {x: jp.x, y: jp.y};
  const boothAt = (h, r) => { const S = SLED.spot, dx = S.x - SLED.hill.x, dy = S.y - SLED.hill.y; let p = {x: h.x + dx, y: h.y + dy};
    if (collideCircle(p.x, p.y, 1)) for (let a = 0; a < 6.3; a += 0.4) { const q = {x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r}; if (!collideCircle(q.x, q.y, 1)) { p = q; break; } } return p; };
  SKI.spot = boothAt(SKI.hill, 38); JUMP.spot = boothAt(JUMP.hill, 30);
  for (const h of [SKI.hill, JUMP.hill]) for (const q of posts) if (!q.hauntSign && Math.hypot(q.x - h.x, q.y - h.y) < 38) q.gone = q.broken = true;
  labels.push({x: SKI.spot.x, y: SKI.spot.y - 3, text: 'Stok narciarski · 5000 m', k: 'ski', color: '#bfe8ff'});
  labels.push({x: JUMP.spot.x, y: JUMP.spot.y - 3, text: 'Skocznia · 2000 m', k: 'jump', color: '#bfe8ff'});
}
const nearSki = () => SKI.spot && player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - SKI.spot.x, ped.y - SKI.spot.y) < 6;
const nearJump = () => JUMP.spot && player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - JUMP.spot.x, ped.y - JUMP.spot.y) < 6;
function stepWinterWorld() { if (SKI.open && !nearSki()) closeSki(); }
function drawWinterGround(vis) {
  const booth = (S, col, ic) => { ctx.fillStyle = col; ctx.fillRect(S.x - 1.6, S.y - 1.1, 3.2, 2.2); ctx.save(); ctx.translate(S.x, S.y); ctx.scale(0.05, 0.05); ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ic, 0, -2); ctx.restore(); };
  const K = SKI.hill; if (K && vis(K.x - 50, K.y - 50, K.x + 50, K.y + 50)) {
    const gr = ctx.createRadialGradient(K.x - 8, K.y - 8, 2, K.x, K.y, K.R); gr.addColorStop(0, '#fff'); gr.addColorStop(0.75, '#e2ecf6'); gr.addColorStop(1, 'rgba(200,215,230,.6)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(K.x, K.y, K.R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,130,200,.45)'; ctx.lineWidth = 0.6; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(K.x, K.y); ctx.lineTo(K.x + Math.cos(i * 1.05) * K.R, K.y + Math.sin(i * 1.05) * K.R); ctx.stroke(); }
    ctx.strokeStyle = '#444'; ctx.lineWidth = 0.15; ctx.beginPath(); ctx.moveTo(SKI.spot.x, SKI.spot.y); ctx.lineTo(K.x, K.y); ctx.stroke(); booth(SKI.spot, '#c03a2a', '⛷️'); }
  const J = JUMP.hill; if (J && vis(J.x - 50, J.y - 50, J.x + 50, J.y + 50)) {
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(J.x - 3, J.y - 30, 9, 60);
    ctx.fillStyle = '#eef4fa'; ctx.beginPath(); ctx.moveTo(J.x - 10, J.y + 4); ctx.lineTo(J.x + 10, J.y + 4); ctx.lineTo(J.x + 14, J.y + 34); ctx.lineTo(J.x - 14, J.y + 34); ctx.fill();   // landing hill
    ctx.fillStyle = '#8a9aaa'; ctx.fillRect(J.x - 2.2, J.y - 28, 4.4, 32); ctx.fillStyle = '#fff'; ctx.fillRect(J.x - 1.2, J.y - 28, 2.4, 32);   // in-run
    ctx.fillStyle = '#c03a2a'; ctx.fillRect(J.x - 3, J.y - 31, 6, 3.5);                                                      // the tower top
    ctx.strokeStyle = '#e33'; ctx.lineWidth = 0.3; for (const k of [14, 22, 30]) { ctx.beginPath(); ctx.moveTo(J.x - 12, J.y + k); ctx.lineTo(J.x + 12, J.y + k); ctx.stroke(); }
    booth(JUMP.spot, '#2a6fd6', '🎿'); }
}
function openSki() { unlockMouse(); SKI.open = true; renderSki(); $('shop').hidden = false; beep(660, 0.1); }
function closeSki() { if (!SKI.open) return; SKI.open = false; $('shop').hidden = true; }
function renderSki() {
  const el = $('shop'), sp = skiProg(); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'shead';
  h.innerHTML = '<b style="color:#bfe8ff">⛷️ STOK NARCIARSKI · 5000 m</b><span></span><button class="sx" aria-label="Wyjdź">Wyjdź ✕</button>';
  h.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; h.querySelector('.sx').onclick = closeSki; el.append(h);
  const n = document.createElement('div'); n.className = 'srow'; n.innerHTML = '<small>Wyciąg krzesełkowy wwozi na szczyt – 5000 m wysokości, zjazd 3 km slalomem przez bramki. Kup narty albo snowboard i ulepszaj je. Za każdy zjazd dostajesz punkty. Lepsze narty dają też dłuższe skoki na skoczni.</small>'; el.append(n);
  for (const typ of ['narty', 'snowboard']) { const t = document.createElement('div'); t.className = 'srow'; t.innerHTML = '<b>' + (typ === 'narty' ? '🎿 NARTY' : '🏂 SNOWBOARDY') + '</b>'; el.append(t);
    for (const d of GEAR.filter(q => q.type === typ)) {
      const own = sp.own[d.id], st = sledStats(d, own), r = document.createElement('div'); r.className = 'srow';
      const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>'; l.querySelector('b').textContent = d.name + (own ? ' ✓' : ''); l.querySelector('b').style.color = d.col;
      l.querySelector('small').textContent = d.desc + ' · do ' + Math.round(st.v * 3.6) + ' km/h' + (own ? ' · ' + SLED_UP.filter(u => u[0] !== 'e' || d.th).map(u => u[1] + ' ' + (own[u[0]] | 0) + '/3').join(', ') : '');
      r.append(l); const bb = document.createElement('div'); bb.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end';
      const btn = (tx, f, dis) => { const b = document.createElement('button'); b.textContent = tx; b.disabled = !!dis; b.onclick = f; bb.append(b); };
      if (own) { btn('Jedź!', () => sledRide(d, false, {len: 3000, alt: 5000, ski: true}));
        for (const [k, nm] of SLED_UP) { if (k === 'e' && !d.th) continue; const lv = own[k] | 0; if (lv >= 3) continue; const c = sledUpCost(d, lv);
          btn(nm + ' +1 · ' + fmt(c), () => { if (!spend(c)) return; own[k] = lv + 1; saveProgress(); beep(900, 0.1); renderSki(); }, prog.score < c); } }
      else btn('Kup · ' + fmt(d.buy), () => { if (!spend(d.buy)) return; sp.own[d.id] = {r: 0, a: 0, e: 0}; saveProgress(); banner('KUPIONE!', d.name + ' – twoje.', 2.5, d.col); renderSki(); }, prog.score < d.buy);
      r.append(bb); el.append(r); } }
}
// ---- the ski jump: side view. Tower 2000 m high, short and steep like a real hill.
function bestSkis() { const sp = skiProg(); let b = null; for (const d of GEAR) { const o = sp.own[d.id]; if (o && d.type === 'narty' && (!b || d.jump + 0.02 * ((o.a | 0) + (o.r | 0)) > b.v)) b = {d, v: d.jump + 0.02 * ((o.a | 0) + (o.r | 0))}; } return b; }
function openJump() {
  unlockMouse(); for (const q in keys) keys[q] = 0;
  mg.on = true; mg.k = 'jump'; const el = $('mg'); el.hidden = false; el.style.setProperty('--mgc', '#bfe8ff'); $('mgTitle').textContent = 'Skocznia narciarska · 2000 m';
  const b = bestSkis();
  mgPanel(`<p>Zjeżdżasz z belki na szczycie wieży (2000 m) po rozbiegu. <b>Spacja</b> na samym progu = odbicie (im bliżej krawędzi, tym lepiej). W locie <b>↑ / ↓</b> trzymaj sylwetkę w zielonym polu. Tuż przed ziemią <b>Spacja</b> = lądowanie telemarkiem.</p><p>Narty: <b>${b ? b.d.name : 'pożyczone ze skoczni'}</b>${b ? '' : ' – lepsze kupisz na stoku i polecisz dalej'}.</p><p class="pay">Za każdy metr: <b>100 pkt</b> · telemark: <b>+3000</b></p>`,
    [['Skacz!', () => jumpStart()], ['Wyjdź', closeMG]]);
  mgResize(); mg.s = null; mgDraw();
}
function jumpStart() {
  const cv2 = $('mgc'); const s = mg.s = {W: cv2.clientWidth, H: cv2.clientHeight, time: 0, left: 1e9, score: 0, msgs: [], done: false};
  s.msg = (t, c) => s.msgs.push({t, c, life: 1.4}); s.end = () => { s.done = true; };
  MGAMES.jump.init(s); mg.phase = 'play'; $('mgPanel').hidden = true; mgInp.fire = false;
}
function jumpFinish() {
  const s = mg.s; mg.phase = 'end';
  const pay = s.fell ? Math.round(s.dist * 30) : Math.round(s.dist * 100 + (s.tele ? 3000 : 0));
  const a = actor(); if (pay > 0) addScore(pay, a.x, a.y, 'Skok narciarski'); stat('jump');
  const rec = !s.fell && !(prog.jumpBest >= s.dist); if (rec) prog.jumpBest = Math.round(s.dist * 10) / 10; saveProgress();
  [523, 659, 784].forEach((f, i) => beep(s.fell ? 300 - i * 60 : f, 0.18, 'triangle', 0.06, i * 0.1));
  mgPanel(`<h3 style="color:${s.fell ? '#ff5a4a' : '#5fd3ff'}">${s.fell ? 'UPADEK!' : s.tele ? 'TELEMARK!' : 'WYLĄDOWAŁEŚ'}</h3><p>Odległość: <b>${s.dist.toFixed(1).replace('.', ',')} m</b>${rec ? ' · <b>rekord skoczni!</b>' : ''} · prędkość na progu: <b>${Math.round(s.v0 * 3.6)} km/h</b></p><p class="pay">+${fmt(pay)} pkt</p>`,
    [['Jeszcze raz', () => jumpStart()], ['Wyjdź', closeMG]]);
}
const JH = {inA: 0.6, inLen: 120, land: x => x < 0 ? 0 : x < 40 ? -3 - x * 0.35 * (x / 40) : x < 190 ? -3 - 14 - (x - 40) * 0.62 : -3 - 14 - 93 - (x - 190) * 0.62 * Math.max(0, 1 - (x - 190) / 60), K: 110};
MGAMES.jump = {name: 'Skocznia', at: '-', col: '#bfe8ff', dur: 1e9, tiers: [0, 0, 0], unit: ' m',
  init(s) { const b = bestSkis(); s.bonus = b ? b.v : 0; s.ph = 'inrun'; s.d = 0; s.v = 0; s.x = 0; s.y = 0; s.vx = 0; s.vy = 0; s.pose = 0; s.dist = 0; s.tele = false; s.fell = false; s.teleT = 0; s.intro = 2.2; s.spT = -1; s.v0 = 0; },
  step(s, dt, inp) {
    if (s.intro > 0) { s.intro -= dt; return; }
    if (s.ph === 'inrun') {
      s.v += (9.81 * Math.sin(JH.inA) * 0.9 - 0.0028 * s.v * s.v) * dt; s.d += s.v * dt;
      const left = JH.inLen - s.d; if (inp.fire && s.spT < 0) s.spT = left;
      if (left <= 0) { s.v0 = s.v; const q = s.spT < 0 ? 0 : Math.max(0, 1 - Math.abs(s.spT) / 6);
        s.ph = 'fly'; s.x = 0; s.y = 0; s.vx = s.v * Math.cos(-0.18); s.vy = s.v * Math.sin(0.18) * -1 + 2.8 * q; s.jq = q; s.msg(q > 0.8 ? 'IDEALNE ODBICIE!' : q > 0.4 ? 'Dobre odbicie' : 'Spóźnione odbicie', q > 0.8 ? '#5fd38a' : q > 0.4 ? '#ffcf1a' : '#ff8a3a'); }
      s.score = 0; return; }
    if (s.ph === 'fly') {
      s.pose += ((Math.random() - 0.5) * 2.2 + (Math.sin(s.time * 1.7) * 0.8)) * dt + inp.dy * 1.6 * dt;   // the body wobbles; ↑/↓ correct it
      s.pose = Math.max(-1, Math.min(1, s.pose));
      const ql = Math.max(0, 1 - Math.abs(s.pose) * 1.6), sp = Math.hypot(s.vx, s.vy), lift = (0.0018 + 0.0016 * ql + s.bonus * 0.004) * sp * sp, drag = (0.0016 - 0.0006 * ql) * sp * sp;
      s.vy += (-9.81 + lift) * dt; s.vx -= drag * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (inp.fire) s.teleT = 0.45; else s.teleT -= dt;
      s.dist = Math.max(0, s.x); s.score = Math.round(s.dist);
      if (s.y <= JH.land(s.x)) { s.y = JH.land(s.x); s.ph = 'land'; const bad = Math.abs(s.pose) > 0.65;
        s.fell = bad; s.tele = !bad && s.teleT > 0; s.msg(bad ? 'UPADEK!' : s.tele ? 'TELEMARK!' : 'Wylądował', bad ? '#ff5a4a' : '#5fd3ff'); beep(bad ? 140 : 700, 0.2, 'triangle'); s.endT = 1.6; } return; }
    s.x += s.vx * dt * 0.6; s.vx *= Math.exp(-dt * 2); s.y = JH.land(s.x); if ((s.endT -= dt) <= 0) s.end();
  },
  draw(s, g) {
    const {W, H} = s;
    if (s.r3) { g.clearRect(0, 0, W, H); if (s.intro > 0) { g.fillStyle = '#123'; g.font = `bold ${Math.max(16, H / 26)}px Barlow, sans-serif`; g.textAlign = 'center'; g.fillText('Wieża startowa: 2000 m wysokości', W / 2, H * 0.16); return; } }
    else { g.fillStyle = '#cfe4f6'; g.fillRect(0, 0, W, H);
    if (s.intro > 0 || !s.ph) {                      // wide shot of the whole structure: 2000 m tower, short landing hill
      const u = H * 0.85 / 2000, bx = W * 0.62, by = H * 0.92;
      g.fillStyle = '#eef4fa'; g.fillRect(0, by, W, H - by);
      g.fillStyle = '#7a8a9a'; g.fillRect(bx - 2000 * 0.42 * u - 6, by - 2000 * u, 12, 2000 * u);
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 2000 * 0.42 * u, by - 2000 * u); g.lineTo(bx, by - 40 * u); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(bx, by - 40 * u); g.lineTo(bx + 160 * u * 3, by); g.lineTo(bx, by); g.fill();
      g.fillStyle = '#c03a2a'; g.fillRect(bx - 2000 * 0.42 * u - 12, by - 2000 * u - 12, 24, 14);
      g.fillStyle = '#123'; g.font = `bold ${Math.max(14, H / 30)}px Barlow, sans-serif`; g.textAlign = 'left'; g.fillText('← wieża startowa: 2000 m', bx - 2000 * 0.42 * u + 20, by - 2000 * u + 4);
      g.fillText('próg', bx + 8, by - 40 * u - 8); return; }
    let wx, wy; if (s.ph === 'inrun') { wx = -(JH.inLen - s.d) * Math.cos(JH.inA); wy = (JH.inLen - s.d) * Math.sin(JH.inA); } else { wx = s.x; wy = s.y; }
    const u = H / 70, ox = W * 0.4 - wx * u, oy = H * 0.45 + wy * u, X = x => ox + x * u, Y = y => oy - y * u;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X(-1000), Y(-400)); for (let x = -2; x <= 400; x += 2) g.lineTo(X(x), Y(JH.land(x))); g.lineTo(X(400), Y(-400)); g.fill();
    g.strokeStyle = '#9ab'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= 400; x += 2) g.lineTo(X(x), Y(JH.land(x))); g.stroke();
    for (const m of [50, 80, JH.K, 130, 150]) { g.fillStyle = m === JH.K ? '#e33' : '#2a6fd6'; g.fillRect(X(m) - 2, Y(JH.land(m)) - 14, 4, 14); g.font = '12px Barlow'; g.textAlign = 'center'; g.fillText(m === JH.K ? 'K ' + m : m, X(m), Y(JH.land(m)) - 18); }
    g.fillStyle = '#8a9aaa'; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(-1200 * Math.cos(JH.inA)), Y(1200 * Math.sin(JH.inA))); g.lineTo(X(-1200 * Math.cos(JH.inA)), Y(-30)); g.lineTo(X(0), Y(-3)); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(-1200 * Math.cos(JH.inA)), Y(1200 * Math.sin(JH.inA))); g.stroke();
    const ang = s.ph === 'inrun' ? JH.inA : s.ph === 'fly' ? -Math.atan2(s.vy, s.vx) * 0.5 + s.pose * 0.5 : 0.5;
    g.save(); g.translate(X(wx), Y(wy) - 4); g.rotate(ang);
    g.strokeStyle = '#ffcf1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.stroke();
    if (s.fell && s.ph === 'land') g.rotate(1.2);
    g.fillStyle = '#e0322a'; g.beginPath(); g.ellipse(2, s.ph === 'fly' ? -6 : -11, s.ph === 'fly' ? 13 : 5, s.ph === 'fly' ? 4 : 10, s.ph === 'fly' ? -0.2 : 0.3, 0, 7); g.fill();
    g.fillStyle = '#f1c27d'; g.beginPath(); g.arc(s.ph === 'fly' ? 15 : 6, s.ph === 'fly' ? -9 : -23, 4.5, 0, 7); g.fill(); g.restore(); }
    if (s.ph === 'fly') { const bw = 160, bx = W / 2 - bw / 2, by = H - 46; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(bx, by, bw, 14); g.fillStyle = '#5fd38a'; g.fillRect(bx + bw / 2 - bw * 0.2, by, bw * 0.4, 14);
      g.fillStyle = '#fff'; g.fillRect(bx + bw / 2 + s.pose * bw / 2 - 2, by - 3, 4, 20); g.font = '12px Barlow'; g.textAlign = 'center'; g.fillText('sylwetka ↑/↓', W / 2, by - 6); }
    g.fillStyle = '#123'; g.font = `${Math.max(20, H / 22)}px "Russo One", sans-serif`; g.textAlign = 'right';
    g.fillText(s.ph === 'inrun' ? Math.round(s.v * 3.6) + ' km/h' : s.dist.toFixed(1).replace('.', ',') + ' m', W - 14, H - 20);
    if (s.ph === 'inrun') { g.font = '14px Barlow'; g.fillText('Spacja na progu = odbicie!', W - 14, H - 20 - 34); }
  }};

// ---------------------------------------------------------------- the forest bunker: armed guards, rocket launchers, vehicles inside, a vault with game codes and the limited SR-70
const BUNK = {c: null, guards: [], lau: [], alert: false, reset: 0, vault: null, plane: null, open: false, told: false};
const BW = 25, BH = 15;                               // bunker half size (50 x 30 m); door on the south wall
const SR70_UNTIL = new Date(2026, 11, 31, 23, 59, 59);
const sr70Open = () => new Date() <= SR70_UNTIL;
function bunkSetup() {
  let best = null, bd = 0;
  for (const a of areas) { if (a.k !== 'forest') continue; const [x0, y0, x1, y1] = a.bb;
    for (let y = Math.max(y0, P.minY + 70); y < Math.min(y1, P.maxY - 70); y += 14) for (let x = Math.max(x0, P.minX + 70); x < Math.min(x1, P.maxX - 70); x += 14) {
      if (!inPoly(a.p, x, y) || collideCircle(x, y, 30)) continue; if (BM.spot && Math.hypot(x - BM.spot.x, y - BM.spot.y) < 260) continue;
      const r = nearestRoadPoint(x, y), d = Math.min(Math.hypot(r.x - x, r.y - y), 150); if (d > bd) { bd = d; best = {x, y}; } } }
  if (!best) { const r = nearestRoadPoint(P.maxX - 120, P.maxY - 120); best = {x: P.maxX - 120, y: P.maxY - 120}; }
  const C = BUNK.c = best;
  for (const q of posts) if (Math.hypot(q.x - C.x, q.y - C.y) < 55) q.gone = q.broken = true;
  BUNK.vault = {x: C.x, y: C.y - BH + 3.5};
  BUNK.plane = {x: C.x + 4, y: C.y - 1, h: 0, kind: 'sr70', alt: 0, vx: 0, vy: 0, color: 0};
  BUNK.lau = [];                                   // no rocket launchers (removed on request)
  labels.push({x: C.x, y: C.y - BH - 6, text: 'Bunkier ☠', k: 'bunk', color: '#ff5a4a'});
  for (const [dx, dy, k] of [[-17, 6, 'milj'], [-11, 6, 'milj'], [-18, -6, 'tank']]) { const c = makeCar(C.x + dx, C.y + dy, -Math.PI / 2, 3, k); c.bunker = true; cars.push(c); }
  bunkGuards();
}
function bunkGuards() {
  const C = BUNK.c; BUNK.guards = [];
  const mk = (x, y, inside) => BUNK.guards.push({x, y, h: Math.random() * 6.3, vx: 0, vy: 0, walk: 0, down: 0, hp: 100, ko: false, inside, cd: 1 + Math.random(), home: {x, y}, ph: Math.random() * 6.3,
    shirt: '#1d1d22', pants: '#111114', hair: '#111', skin: ['#d79c74', '#c88a62', '#e8b48c'][Math.floor(Math.random() * 3)], gun: true});
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = 30 + (i % 3) * 4; mk(C.x + Math.cos(a) * r, C.y + Math.sin(a) * r, false); }
  for (const [dx, dy] of [[-3, -BH + 6], [6, -BH + 5], [14, 2], [-6, 8], [3, BH - 3]]) mk(C.x + dx, C.y + dy, true);
  for (const l of BUNK.lau) { l.dead = false; l.hp = 3; }
}
const inBunker = (x, y) => BUNK.c && Math.abs(x - BUNK.c.x) < BW && Math.abs(y - BUNK.c.y) < BH;
function bunkerHitPlayer(dmg) { armyHitPlayer(dmg, 'POKONANY!', 'Strażnicy bunkra cię dopadli. Budzisz się na lotnisku.'); }
function stepBunker(dt) {
  const C = BUNK.c; if (!C) return; const a = actor(), d = Math.hypot(a.x - C.x, a.y - C.y);
  if (d > 300) { if (BUNK.alert || BUNK.guards.some(g => g.ko)) { if ((BUNK.reset += dt) > 120) { BUNK.reset = 0; BUNK.alert = false; bunkGuards(); } } return; }
  BUNK.reset = 0;
  if (!BUNK.alert && d < 75) { BUNK.alert = true; banner('BUNKIER!', 'Strażnicy otwierają ogień. W środku: pojazdy, skarbiec z kodami i limitowany SR-70.', 4, '#ff5a4a'); beep(300, 0.3, 'square', 0.05); }
  const inCar = player.mode === 'car', air = inCar && K(player.car).fly && player.car.alt > 0.3;
  for (const g of BUNK.guards) {
    if (g.ko) continue; g.walk = 0;
    if (g.down > 0) { g.down -= dt; continue; }
    const dx = a.x - g.x, dy = a.y - g.y, dd = Math.hypot(dx, dy);
    if (inCar && !air && !player.car.dead && Math.hypot(player.car.vx, player.car.vy) > 4 && dd < K(player.car).R + 0.7) { bunkKO(g, 'Strażnik przejechany'); continue; }
    const range = g.inside ? (inBunker(a.x, a.y) ? 30 : 0) : 38;
    if (BUNK.alert && dd < range) { g.h = Math.atan2(dy, dx);
      if (!g.inside && dd > 10) { const sp = 2.2; g.x += Math.cos(g.h) * sp * dt; g.y += Math.sin(g.h) * sp * dt; g.walk = 1; }
      if ((g.cd -= dt) <= 0) { g.cd = 0.8 + Math.random() * 0.9;
        const hitP = (air ? 0.15 : inCar ? 0.5 : 0.42) * Math.max(0.3, 1 - dd / 45), hit = Math.random() < hitP, mx = a.x + (hit ? 0 : (Math.random() - 0.5) * 4), my = a.y + (hit ? 0 : (Math.random() - 0.5) * 4);
        armyAir.tracers.push({x0: g.x, y0: g.y, x1: mx, y1: my, t: 0}); beep(700 + Math.random() * 200, 0.03, 'square', 0.025);
        if (hit) bunkerHitPlayer(inCar ? 6 : 8); else spark(mx, my); } }
    else { g.ph += dt * 0.4; const tx = g.home.x + Math.cos(g.ph) * 4, ty = g.home.y + Math.sin(g.ph) * 4; const ex = tx - g.x, ey = ty - g.y, el = Math.hypot(ex, ey);
      if (el > 0.3) { g.h = Math.atan2(ey, ex); g.x += ex / el * 1.1 * dt; g.y += ey / el * 1.1 * dt; g.walk = 1; } }
  }
  for (const l of BUNK.lau) { if (l.dead || !BUNK.alert) continue; const dd = Math.hypot(a.x - l.x, a.y - l.y); if (dd > 140) continue;
    if ((l.cd -= dt) <= 0) { l.cd = 3.5 + Math.random() * 2; const lead = 0.6, tx = a.x + (inCar ? player.car.vx * lead : 0), ty = a.y + (inCar ? player.car.vy * lead : 0);
      shells.push({x: l.x, y: l.y, x0: l.x, y0: l.y, tx, ty, T: Math.max(0.5, dd / 70), t: 0, g: GUNS.rocket, owner: l, mine: false, gun: 'armyrocket', army: true, bunk: true}); beep(420, 0.2, 'sawtooth', 0.04); } }
  BUNK.near = player.mode === 'foot' && !(ped.down > 0) && (Math.hypot(ped.x - BUNK.vault.x, ped.y - BUNK.vault.y) < 5 ? 'vault' : BUNK.plane && Math.hypot(ped.x - BUNK.plane.x, ped.y - BUNK.plane.y) < 7 && !prog.planes?.includes('sr70') ? 'plane' : null);
}
function bunkKO(g, why) { g.ko = true; g.down = 1e9; beep(200, 0.15, 'triangle'); addScore(1500 * prog.mult, g.x, g.y, why || 'Strażnik pokonany');
  if (BUNK.guards.every(q => q.ko) && !BUNK.cleared) { BUNK.cleared = true; banner('BUNKIER OCZYSZCZONY!', 'Wszyscy strażnicy pokonani. Zajrzyj do skarbca na końcu bunkra.', 4, '#5fd38a'); } }
function bunkBulletHit(x, y, dmg) {                 // player bullets vs guards and launchers
  if (!BUNK.c || Math.abs(x - BUNK.c.x) > 60 || Math.abs(y - BUNK.c.y) > 60) return false;
  for (const g of BUNK.guards) if (!g.ko && Math.hypot(g.x - x, g.y - y) < 0.6) { g.hp -= Math.max(25, dmg * 2); g.down = 0.25; spark(x, y); if (g.hp <= 0) bunkKO(g); BUNK.alert = true; return true; }
  return false;
}
function bunkExplode(x, y, R) {
  if (!BUNK.c || Math.abs(x - BUNK.c.x) > 70 || Math.abs(y - BUNK.c.y) > 70) return;
  for (const g of BUNK.guards) if (!g.ko && Math.hypot(g.x - x, g.y - y) < R + 0.5) bunkKO(g);
  for (const l of BUNK.lau) if (!l.dead && Math.hypot(l.x - x, l.y - y) < R + 2) { l.dead = true; addScore(5000 * prog.mult, l.x, l.y, 'Wyrzutnia zniszczona'); }
  BUNK.alert = true;
}
const BUNK_CODES = [['milion', '+1 000 000 punktów (ile razy chcesz)'], ['gwiazdki', 'policja przestaje cię gonić'], ['tesla', 'darmowa Tesla Roadster u Franka'], ['czolg', 'darmowy czołg u Franka'], ['zycie', '+1 życie'], ['bunkier', 'teleport pod bramę bunkra']];
function openVault() {
  const inside = BUNK.guards.filter(g => g.inside && !g.ko).length;
  if (inside) { hint(`Skarbiec zamknięty – w bunkrze jest jeszcze ${inside} strażników`, 2.5); return; }
  unlockMouse(); BUNK.open = true; const el = $('shop'); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'shead'; h.innerHTML = '<b style="color:#ffcf1a">🔓 SKARBIEC BUNKRA</b><span></span><button class="sx" aria-label="Zamknij">Zamknij ✕</button>'; h.querySelector('.sx').onclick = closeVault; el.append(h);
  if (!prog.vault) { prog.vault = 1; addScore(500000, ped.x, ped.y, 'Skarbiec'); prog.bm ??= {}; prog.bm.vest = 1; saveProgress(); }
  const r0 = document.createElement('div'); r0.className = 'srow'; r0.innerHTML = '<small>Łup: 500 000 pkt i kamizelka kuloodporna (tylko za pierwszym razem). Poniżej <b>kody do gry</b> – wpisz je na klawiaturze w dowolnym momencie gry.</small>'; el.append(r0);
  for (const [c, t] of BUNK_CODES) { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = '<b style="font-family:monospace;color:#5fd3ff"></b><small></small>'; r.querySelector('b').textContent = c; r.querySelector('small').textContent = t; el.append(r); }
  const rp = document.createElement('div'); rp.className = 'srow';
  rp.innerHTML = prog.planes?.includes('sr70') ? '<small>✈️ SR-70 Blackbird w malowaniu piernikowym jest już twój – czeka na lotnisku.</small>' : sr70Open() ? '<small>✈️ Obok stoi <b>SR-70 Blackbird</b> w edycji piernikowej – podejdź i naciśnij E, żeby go zdobyć (tylko do 31 grudnia)!</small>' : '<small>Edycja limitowana SR-70 skończyła się 31 grudnia.</small>';
  el.append(rp); $('shop').hidden = false; beep(880, 0.1); beep(1320, 0.15, 'triangle', 0.05, 0.1);
}
function bunkCode(t) {                              // codes from the bunker vault (typed anywhere in the game)
  const a = actor();
  if (t.endsWith('gwiazdki')) { wanted = 0; unseen = 0; hint('Kod: policja daje ci spokój', 2); }
  else if (t.endsWith('tesla')) { prog.tesla = 1; saveProgress(); hint('Kod: Tesla Roadster czeka u Franka', 2.5); }
  else if (t.endsWith('czolg')) { prog.tank = 1; saveProgress(); hint('Kod: czołg czeka u Franka', 2.5); }
  else if (t.endsWith('zycie')) { prog.lives = (prog.lives ?? 5) + 1; saveProgress(); hint('Kod: +1 życie (masz ' + prog.lives + ')', 2); }
  else if (t.endsWith('bunkier') && BUNK.c) { const o = player.mode === 'car' ? player.car : ped; o.x = BUNK.c.x; o.y = BUNK.c.y + 85; o.vx = o.vy = 0; hint('Kod: jesteś pod bunkrem. Uważaj!', 2.5); }
  else return false;
  beep(1200, 0.08, 'triangle'); beep(1600, 0.1, 'triangle', 0.05, 0.08); return true;
}
function closeVault() { BUNK.open = false; $('shop').hidden = true; }
function takeSR70() {
  if (!sr70Open()) { hint('Edycja limitowana skończyła się 31 grudnia', 2.5); return; }
  const inside = BUNK.guards.filter(g => g.inside && !g.ko).length; if (inside) { hint(`Najpierw pokonaj strażników w bunkrze (zostało ${inside})`, 2.5); return; }
  prog.planes ??= []; if (!prog.planes.includes('sr70')) prog.planes.push('sr70'); saveProgress();
  banner('SR-70 BLACKBIRD ZDOBYTY!', 'Limitowana edycja piernikowa z ozdobami renifera. Odbierzesz go na lotnisku – „Wyprowadź na pas”.', 5, '#c98a4a');
  [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.2, 'triangle', 0.06, i * 0.12));
}
function drawBunkerGround(vis, visP) {
  const C = BUNK.c; if (!C || !vis(C.x - 60, C.y - 60, C.x + 60, C.y + 60)) return;
  ctx.fillStyle = '#d9d2c4'; ctx.beginPath(); ctx.arc(C.x, C.y, 52, 0, 7); ctx.fill();                                        // trampled clearing
  ctx.strokeStyle = '#6a6a6a'; ctx.lineWidth = 0.25; ctx.setLineDash([0.6, 0.5]); ctx.beginPath(); ctx.arc(C.x, C.y, 46, Math.PI * 0.55, Math.PI * 2.45); ctx.stroke(); ctx.setLineDash([]);   // wire fence, gate to the south
  ctx.fillStyle = '#555'; for (let a = Math.PI * 0.55; a < Math.PI * 2.45; a += 0.12) ctx.fillRect(C.x + Math.cos(a) * 46 - 0.15, C.y + Math.sin(a) * 46 - 0.15, 0.3, 0.3);
  ctx.fillStyle = '#8a8a86'; ctx.fillRect(C.x - BW, C.y - BH, BW * 2, BH * 2);                                               // floor
  ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 0.08; for (let x = -BW; x < BW; x += 4) { ctx.beginPath(); ctx.moveTo(C.x + x, C.y - BH); ctx.lineTo(C.x + x, C.y + BH); ctx.stroke(); }
  ctx.fillStyle = '#4b4d4a'; const w = 1.4;                                                                                     // thick walls, door gap in the south wall
  ctx.fillRect(C.x - BW - w, C.y - BH - w, BW * 2 + 2 * w, w); ctx.fillRect(C.x - BW - w, C.y - BH, w, BH * 2 + w); ctx.fillRect(C.x + BW, C.y - BH, w, BH * 2 + w);
  ctx.fillRect(C.x - BW, C.y + BH, BW - 4, w); ctx.fillRect(C.x + 4, C.y + BH, BW - 4, w);
  ctx.fillStyle = '#e8c020'; for (let x = -4; x < 4; x += 1) if ((x + 4) % 2 === 0) ctx.fillRect(C.x + x, C.y + BH + 0.2, 1, 0.9);
  const V = BUNK.vault; ctx.fillStyle = '#2a2a2a'; ctx.fillRect(V.x - 2, V.y - 1.6, 4, 2.4); ctx.fillStyle = '#c9a830'; ctx.beginPath(); ctx.arc(V.x, V.y - 0.4, 0.7, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(V.x, V.y + 1.6); ctx.scale(0.05, 0.05); ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffcf1a'; ctx.fillText('SKARBIEC', 0, 0); ctx.restore();
  if (!prog.planes?.includes('sr70') && sr70Open()) drawPlane(BUNK.plane);
  for (const l of BUNK.lau) { ctx.save(); ctx.translate(l.x, l.y); ctx.fillStyle = l.dead ? '#2a2622' : '#4a5530'; ctx.fillRect(-1.6, -1.6, 3.2, 3.2);
    if (!l.dead) { const a = actor(); ctx.rotate(Math.atan2(a.y - l.y, a.x - l.x)); ctx.fillStyle = '#3a4426'; ctx.fillRect(-0.4, -1.1, 2.6, 0.8); ctx.fillRect(-0.4, 0.3, 2.6, 0.8); ctx.fillStyle = '#c03a2a'; ctx.fillRect(2.1, -1.0, 0.3, 0.6); ctx.fillRect(2.1, 0.4, 0.3, 0.6); } ctx.restore(); }
  for (const g of BUNK.guards) if (visP(g.x, g.y)) { drawPerson(g, 1.75); if (!g.ko && !(g.down > 0)) { ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.h); ctx.fillStyle = '#111'; ctx.fillRect(0.3, 0.12, 0.5, 0.12); ctx.restore(); } }
}

// ---------------------------------------------------------------- MFC: the TikTok-famous diner between Dębowa, Malinowa and Jagodowa – eat the signature dishes, meet the cooks
const MFC = {b: null, door: null, open: false, cooks: [], eatT: 0};
const MFC_MENU = [
  {id: 'cuponesa', name: 'Spaghetti cuponesa', desc: 'firmowe danie MFC – makaron z sosem „cuponesa”', price: 900, ic: '🍝', eff: 'boost', txt: 'Najedzony! Dopalacz naładowany do pełna.'},
  {id: 'boxmix', name: 'Box mix', desc: 'wszystkiego po trochu w jednym pudełku – frytki, mięsko, sosy', price: 1200, ic: '🍱', eff: 'mult', txt: 'Box mix daje kopa: ×2 punkty przez 60 s!'},
  {id: 'frytki', name: 'Frytki z serem', desc: 'na szybko, na wynos', price: 400, ic: '🍟', eff: 'heal', txt: 'Auto naprawione – zjadłeś frytki, a mechanik w tym czasie je załatał.'},
  {id: 'zestaw', name: 'Zestaw szefa', desc: 'cuponesa + box mix + napój – na wielki głód', price: 3000, ic: '👨‍🍳', eff: 'all', txt: 'Zestaw szefa: dopalacz pełny, ×2 punkty przez 90 s i auto jak nowe!'},
];
const MFC_COOKS = [
  {name: 'Szef kuchni', shirt: '#f4f4f0', pants: '#222', hair: '#2a1a10', skin: '#e0a882', lines: ['Cuponesa? Robię ją od rana, sos się gotuje trzy godziny!', 'W MFC wszystko robimy na świeżo, na oczach klientów.', 'Nagrywamy, gotujemy, karmimy całą wieś!', 'Box mix to nasz hit – ludzie przyjeżdżają z daleka.']},
  {name: 'Kucharz od boxów', shirt: '#f4f4f0', pants: '#2b3a55', hair: '#c9a060', skin: '#f0c49c', lines: ['Box mix składam w 40 sekund – chcesz zobaczyć?', 'Najlepiej smakuje z podwójnym sosem.', 'Pozdrawiam wszystkich, którzy nas oglądają!', 'Sekret? Dużo serca i jeszcze więcej sera.']},
  {name: 'Pomocnik kuchni', shirt: '#e33', pants: '#222', hair: '#111', skin: '#c88a62', lines: ['Ja obieram ziemniaki. Tysiąc dziennie!', 'Zamówienie dla ciebie zaraz będzie gotowe.', 'Kiedyś też będę szefem kuchni.', 'Spróbuj frytek z serem, nie pożałujesz.']},
];
function setupMFC() {
  const tx = 352, ty = 846; let best = null, bd = 1e9;
  for (const b of buildings) { if (isProtected(b) || !b.roof) continue; const [x, y] = b.roof.cx, d = Math.hypot(x - tx, y - ty); if (d < bd && polyArea(b.p) > 60) { bd = d; best = b; } }
  if (!best) return; MFC.b = best; best.mfc = true;
  const [hx, hy] = best.roof.cx, rp = nearestRoadPoint(hx, hy), dx = hx - rp.x, dy = hy - rp.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  let t = 0; while (t < d && !inPoly(best.p, rp.x + ux * t, rp.y + uy * t)) t += 0.25;
  MFC.door = {x: rp.x + ux * (t - 1.3), y: rp.y + uy * (t - 1.3), ux, uy};
  MFC.cooks = MFC_COOKS.map((c, i) => ({...c, x: MFC.door.x - uy * (i - 1) * 1.6 - ux * 0.6, y: MFC.door.y + ux * (i - 1) * 1.6 - uy * 0.6, h: Math.atan2(-uy, -ux), vx: 0, vy: 0, walk: 0, down: 0, chef: true}));
  MFC.cooks[1].x = MFC.door.x - uy * 2.2 - ux * 1.2; MFC.cooks[1].y = MFC.door.y + ux * 2.2 - uy * 1.2;
  MFC.cooks.splice(0, 1, {...MFC.cooks[0], x: MFC.door.x + uy * 2.2 - ux * 1.2, y: MFC.door.y - ux * 2.2 - uy * 1.2});
  MFC.cooks[2].x = MFC.door.x - ux * 3.2; MFC.cooks[2].y = MFC.door.y - uy * 3.2;
  labels.push({x: hx, y: hy, text: 'MFC – Dębowa / Malinowa / Jagodowa', k: 'mfc', color: '#ff3a3a'});
}
function polyArea(p) { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += (p[j] + p[i]) * (p[j + 1] - p[i + 1]); return Math.abs(a / 2); }
const nearMFC = () => MFC.door && player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - MFC.door.x, ped.y - MFC.door.y) < 8;
function stepMFC(dt) {
  if (MFC.open && !nearMFC()) closeMFC();
  if (MFC.eatT > 0 && (MFC.eatT -= dt) <= 0) { prog.mult = Math.max(1, prog.mult / 2); hint('Efekt box mixa minął', 1.6); }
  for (const c of MFC.cooks) { c.wave = (c.wave || 0) + dt; const a = actor(); if (Math.hypot(a.x - c.x, a.y - c.y) < 12) c.h = Math.atan2(a.y - c.y, a.x - c.x); }
}
function drawMFC(visP) {
  const D = MFC.door; if (!D || !visP(D.x, D.y)) return;
  ctx.save(); ctx.translate(D.x - D.ux * 0.3, D.y - D.uy * 0.3); ctx.rotate(Math.atan2(D.uy, D.ux) + Math.PI / 2);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-2.9, -0.6, 6, 1.3); ctx.fillStyle = '#d81e1e'; ctx.beginPath(); ctx.roundRect(-3, -0.7, 6, 1.3, 0.25); ctx.fill();
  ctx.fillStyle = '#ffcf1a'; ctx.font = '0.9px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('MFC', 0, 0); ctx.restore();
  for (const c of MFC.cooks) { drawPerson(c, 1.75); ctx.save(); ctx.translate(c.x, c.y); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 0.28, 0, 7); ctx.fill(); ctx.fillRect(-0.2, -0.05, 0.4, 0.12); ctx.restore(); }   // chef hats
}
function openMFC() { unlockMouse(); MFC.open = true; renderMFC(); $('shop').hidden = false; beep(660, 0.1); beep(880, 0.1, 'triangle', 0.05, 0.1); }
function closeMFC() { if (!MFC.open) return; MFC.open = false; $('shop').hidden = true; }
function renderMFC(talk) {
  const el = $('shop'); el.innerHTML = '';
  const h = document.createElement('div'); h.className = 'shead'; h.innerHTML = '<b style="color:#ff3a3a">🍝 MFC · słynne z TikToka</b><span></span><button class="sx" aria-label="Wyjdź">Wyjdź ✕</button>';
  h.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; h.querySelector('.sx').onclick = closeMFC; el.append(h);
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 170; cv.style.cssText = 'width:100%;border-radius:10px;display:block;margin:4px 0'; drawMFCInside(cv.getContext('2d'), talk); el.append(cv);
  if (talk) { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = '<div><b></b><small></small></div>'; r.querySelector('b').textContent = talk.c.name + ':'; r.querySelector('small').textContent = '„' + talk.line + '”'; el.append(r); }
  const tr = document.createElement('div'); tr.className = 'srow'; tr.innerHTML = '<small>Poznaj kucharzy:</small>'; const bb = document.createElement('div'); bb.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end';
  MFC.cooks.forEach(c => { const b = document.createElement('button'); b.textContent = '👋 ' + c.name; b.onclick = () => { stat('mfcTalk'); beep(500 + Math.random() * 300, 0.08, 'triangle'); renderMFC({c, line: c.lines[Math.floor(Math.random() * c.lines.length)]}); }; bb.append(b); });
  tr.append(bb); el.append(tr);
  for (const m of MFC_MENU) { const r = document.createElement('div'); r.className = 'srow'; const l = document.createElement('div'); l.innerHTML = '<b></b><small></small>';
    l.querySelector('b').textContent = m.ic + ' ' + m.name; l.querySelector('small').textContent = m.desc; const b = document.createElement('button'); b.textContent = 'Zjedz · ' + fmt(m.price); b.disabled = prog.score < m.price; b.onclick = () => eatMFC(m); r.append(l, b); el.append(r); }
}
function drawMFCInside(g, talk) {
  const W = 640, H = 170; g.fillStyle = '#f3e6d0'; g.fillRect(0, 0, W, H); g.fillStyle = '#d81e1e'; g.fillRect(0, 0, W, 34); g.fillStyle = '#ffcf1a'; g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.fillText('M F C', W / 2, 25);
  for (let x = 0; x < W; x += 40) { g.fillStyle = (x / 40) % 2 ? '#fff' : '#d81e1e'; g.fillRect(x, 34, 40, 8); }
  g.fillStyle = '#8a8a86'; g.fillRect(0, 118, W, 52); g.fillStyle = '#b9b6ae'; g.fillRect(40, 100, W - 80, 22);   // counter
  g.fillStyle = '#555'; g.fillRect(70, 60, 90, 40); g.fillStyle = '#e33'; g.fillRect(78, 66, 74, 6); g.fillStyle = '#ff9a3a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(90 + i * 16, 58, 6 + Math.random() * 3, Math.PI, 0); g.fill(); }   // stove flames
  g.fillStyle = '#2a2a2a'; g.fillRect(480, 50, 110, 46); g.fillStyle = '#ffcf1a'; g.font = 'bold 12px sans-serif'; g.textAlign = 'left'; ['Cuponesa 900', 'Box mix 1200', 'Frytki 400'].forEach((t, i) => g.fillText(t, 488, 66 + i * 13));
  MFC.cooks.forEach((c, i) => { const x = 230 + i * 85, y = 98, act = talk && talk.c === c;
    g.fillStyle = c.shirt; g.fillRect(x - 14, y - 34, 28, 34); g.fillStyle = c.skin; g.beginPath(); g.arc(x, y - 44, 11, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.fillRect(x - 11, y - 64, 22, 10); g.beginPath(); g.arc(x, y - 66, 12, Math.PI, 0); g.fill();
    g.fillStyle = '#222'; g.fillRect(x - 5, y - 47, 3, 3); g.fillRect(x + 2, y - 47, 3, 3); g.beginPath(); g.arc(x, y - 40, act ? 4 : 3, 0, Math.PI); g.fill();
    if (act) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 20, y - 100, 40, 22, 6); g.fill(); g.fillStyle = '#222'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('💬', x, y - 84); } });
  g.font = '28px sans-serif'; g.textAlign = 'center'; g.fillText('🍝', 210, 112); g.fillText('🍱', 430, 112);
}
// ---- health and hunger: health = 100 − hits taken; hunger drops as you move (walking most), at 0 you start starving
const vit = {hitT: 99, lx: null, ly: null, warn: 0};
function stepVitals(dt) {
  prog.food ??= 100; vit.hitT += dt;
  const a = actor(); if (vit.lx !== null) { const d = Math.min(60, Math.hypot(a.x - vit.lx, a.y - vit.ly)); prog.food -= d * (player.mode === 'foot' ? 0.03 : 0.004); }
  vit.lx = a.x; vit.ly = a.y; prog.food = Math.max(0, prog.food - dt * 0.02);
  if (prog.food <= 0) { armyAir.hits += dt * 2.5; vit.hitT = 0; if ((vit.warn -= dt) <= 0) { vit.warn = 12; banner('UMIERASZ Z GŁODU!', 'Jedź do MFC (Dębowa / Malinowa / Jagodowa) i coś zjedz!', 3, '#ff9a1a'); }
    if (armyAir.hits >= 100) { if (player.mode === 'car') { const c = player.car; c.vx = c.vy = 0; player.mode = 'foot'; player.car = null; player.last = c; Object.assign(ped, {x: c.x + 2, y: c.y}); } armyHitPlayer(0, 'ZMARŁEŚ Z GŁODU', 'Trzeba było zajrzeć do MFC. Budzisz się na lotnisku.'); } }
  else if (prog.food < 20 && (vit.warn -= dt) <= 0) { vit.warn = 40; hint('Burczy ci w brzuchu – czas na MFC 🍝', 3); }
  if (vit.hitT > 5 && prog.food > 0 && Math.floor(wanted) < 4) armyAir.hits = Math.max(0, armyAir.hits - dt * 3);
  const h = Math.max(0, 100 - armyAir.hits), f = prog.food, el = $('vit');
  if (el) { el.children[0].firstElementChild.style.width = h + '%'; el.children[1].firstElementChild.style.width = f + '%'; el.children[1].classList.toggle('low', f < 20); el.children[0].classList.toggle('low', h < 30); }
}
const FOOD = {cuponesa: 45, boxmix: 55, frytki: 25, zestaw: 100};
function eatMFC(m) {
  if (!spend(m.price)) return; stat('mfcEat'); const e = m.eff; prog.food = Math.min(100, (prog.food ?? 100) + (FOOD[m.id] || 30)); armyAir.hits = Math.max(0, armyAir.hits - 30); saveProgress();
  if (e === 'boost' || e === 'all') boost.e = 1;
  if (e === 'mult' || e === 'all') { if (MFC.eatT <= 0) prog.mult *= 2; MFC.eatT = e === 'all' ? 90 : 60; }
  if ((e === 'heal' || e === 'all') && player.last && !player.last.dead) { player.last.hp = 100; player.last.flat = false; player.last.tyreFlat = false; }
  banner(m.ic + ' ' + m.name.toUpperCase(), m.txt, 3, '#ff3a3a'); [660, 880, 1100].forEach((f, i) => beep(f, 0.1, 'triangle', 0.05, i * 0.08)); renderMFC();
}

// ---------------------------------------------------------------- military base far from the village: tanks, vehicles, a short military airstrip (A-10, F-35, F-16), sharp-shooting soldiers in green, anti-aircraft missiles (5 hits bring a plane down)
const MB = {c: null, sold: [], aa: [], mis: [], alert: false, reset: 0, told: false, BX: 150, BY: 85};
function mbSetup() {
  const B = buildings.map(b => [(b.bb[0] + b.bb[2]) / 2, (b.bb[1] + b.bb[3]) / 2]), cands = [];
  const bad = (x, y) => { for (const a of areas) if ((a.k === 'water' || a.k === 'forest' || a.k === 'residential') && x > a.bb[0] && x < a.bb[2] && y > a.bb[1] && y < a.bb[3] && inPoly(a.p, x, y)) return true; return collideCircle(x, y, 6); };
  for (let i = 0; i < 1500; i++) {
    const x = P.minX + 170 + Math.random() * (P.maxX - P.minX - 340), y = P.minY + 110 + Math.random() * (P.maxY - P.minY - 220);
    let nb = 1e9; for (const [bx, by] of B) nb = Math.min(nb, Math.hypot(bx - x, by - y)); if (nb < 180) continue;
    if ([BUNK.c, SLED.hill, BM.spot, LAKE, {x: KART.cx, y: KART.cy}].some(o => o && Math.hypot(o.x - x, o.y - y) < 280)) continue;
    if (x > AIR.x - 280 && x < AIR.x + 280 && y > AIR.y0 - 200 && y < AIR.y1 + 200) continue;
    let ok = true; for (let gx = -MB.BX; gx <= MB.BX && ok; gx += 30) for (let gy = -MB.BY; gy <= MB.BY && ok; gy += 28) if (bad(x + gx, y + gy)) ok = false;
    if (ok) cands.push({x, y, nb}); }
  cands.sort((a, b) => b.nb - a.nb); const pick = cands.length ? cands[Math.floor(Math.random() * Math.min(6, cands.length))] : {x: P.maxX - 200, y: P.minY + 150};
  const C = MB.c = {x: pick.x, y: pick.y}, BX = MB.BX, BY = MB.BY;
  for (const q of posts) if (Math.abs(q.x - C.x) < BX + 8 && Math.abs(q.y - C.y) < BY + 8) q.gone = q.broken = true;
  MB.rw = {x0: C.x - BX + 12, x1: C.x + BX - 12, y: C.y + BY - 22, w: 20};          // airstrip along the south fence, take off to the east
  MB.hangars = [{x: C.x - 95, y: C.y - 45, w: 30, h: 20}, {x: C.x - 55, y: C.y - 45, w: 30, h: 20}];
  MB.barracks = [{x: C.x + 30, y: C.y - 55, w: 34, h: 12}, {x: C.x + 75, y: C.y - 55, w: 34, h: 12}, {x: C.x + 120, y: C.y - 50, w: 16, h: 16}];
  labels.push({x: C.x, y: C.y - BY - 6, text: 'Baza wojskowa ★', k: 'mbase', color: '#9fd36a'});
  const put = (dx, dy, h, k) => { const c = makeCar(C.x + dx, C.y + dy, h, 4, k); c.mbase = true; c.alt = 0; cars.push(c); return c; };
  for (const dx of [-120, -105, -90, -75]) put(dx, 8, -Math.PI / 2, 'tank');
  for (const dx of [-40, -30, -20, -10]) put(dx, 10, -Math.PI / 2, 'milj');
  put(10, -15, 0, 'apache');
  const ry = MB.rw.y - 22; put(-110, ry, 0, 'a10'); put(-80, ry, 0, 'f35'); put(-50, ry, 0, 'f16'); put(-20, ry, 0, 'a10');
  MB.aa = [[-BX + 10, -BY + 10], [BX - 10, -BY + 10], [-BX + 10, BY - 45], [BX - 10, BY - 45], [0, -BY + 8]].map(([dx, dy]) => ({x: C.x + dx, y: C.y + dy, dead: false, cd: Math.random() * 2, h: 0}));
  mbSoldiers();
}
function mbSoldiers() {
  const C = MB.c; MB.sold = [];
  const mk = (x, y) => MB.sold.push({x, y, h: Math.random() * 6.3, vx: 0, vy: 0, walk: 0, down: 0, hp: 100, ko: false, cd: 0.5 + Math.random(), home: {x, y}, ph: Math.random() * 6.3,
    shirt: '#4b5e2c', pants: '#3a4a22', hair: '#3f4f25', skin: ['#d79c74', '#c88a62', '#e8b48c'][Math.floor(Math.random() * 3)], gun: true});
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; mk(C.x + Math.cos(a) * (MB.BX - 18) * 0.9, C.y + Math.sin(a) * (MB.BY - 18) * 0.8); }
  for (const [dx, dy] of [[-60, -10], [0, 0], [40, -30], [90, -25], [-100, 25], [60, 20]]) mk(C.x + dx, C.y + dy);
  for (const a of MB.aa) a.dead = false;
}
const inMB = (x, y, m = 0) => MB.c && Math.abs(x - MB.c.x) < MB.BX + m && Math.abs(y - MB.c.y) < MB.BY + m;
function mbHitPlayer(dmg) { armyHitPlayer(dmg, 'POLEGŁEŚ!', 'Żołnierze z bazy wojskowej cię dopadli. Budzisz się na lotnisku.'); }
function stepMBase(dt) {
  const C = MB.c; if (!C) return; const a = actor(), d = Math.hypot(a.x - C.x, a.y - C.y);
  for (let i = MB.mis.length - 1; i >= 0; i--) { const m = MB.mis[i]; m.t += dt; const c = m.tgt;
    if (!c || c.dead || !(K(c).fly && c.alt > 0.3) || m.t > 7) { MB.mis.splice(i, 1); fx.push({x: m.x, y: m.y, vx: 0, vy: 0, t: 0, T: 0.4, r0: 1, r1: 3, col: '200,200,200', a: 0.5}); continue; }
    const want = Math.atan2(c.y - m.y, c.x - m.x); let dh = want - m.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); m.h += Math.max(-3 * dt, Math.min(3 * dt, dh));
    m.x += Math.cos(m.h) * 95 * dt; m.y += Math.sin(m.h) * 95 * dt;
    if (Math.random() < 0.7) fx.push({x: m.x, y: m.y, vx: 0, vy: 0, t: 0, T: 0.9, r0: 0.5, r1: 1.8, col: '230,230,230', a: 0.45});
    if (Math.hypot(c.x - m.x, c.y - m.y) < 4) { MB.mis.splice(i, 1); c.aaHits = (c.aaHits || 0) + 1; cam.shake = Math.max(cam.shake, 0.5);
      for (let k = 0; k < 8; k++) { const an = Math.random() * 6.28; fx.push({x: c.x, y: c.y, vx: Math.cos(an) * 8, vy: Math.sin(an) * 8, t: 0, T: 0.5, r0: 1.4, r1: 0.3, col: '255,150,40', a: 1, add: true}); }
      beep(120, 0.4, 'sawtooth', 0.08);
      if (c.aaHits >= 5) { banner('ZESTRZELONY!', 'Obrona przeciwlotnicza bazy trafiła cię 5 razy.', 3.5, '#ff5a4a'); c.aaHits = 0; damage(c, 1e6); }
      else { c.hp = Math.max(1, (c.hp ?? 100) - 18); hint(`Trafienie rakietą! ${c.aaHits}/5`, 2); } } }
  if (d > 500) { if (MB.alert || MB.sold.some(s => s.ko) || MB.aa.some(q => q.dead)) { if ((MB.reset += dt) > 120) { MB.reset = 0; MB.alert = false; mbSoldiers(); } } return; }
  MB.reset = 0;
  const inCar = player.mode === 'car', air = inCar && K(player.car).fly && player.car.alt > 0.3;
  if (!MB.alert && inMB(a.x, a.y, air ? 120 : 25)) { MB.alert = true; banner('BAZA WOJSKOWA!', air ? 'Obrona przeciwlotnicza namierza cel – 5 trafień i spadasz!' : 'Żołnierze otwierają ogień. Czołgi, wojskowe auta i odrzutowce czekają na pasie.', 4, '#ff5a4a'); beep(300, 0.3, 'square', 0.05); }
  if (MB.alert && air && inMB(a.x, a.y, 220)) for (const q of MB.aa) { if (q.dead) continue; q.h = Math.atan2(a.y - q.y, a.x - q.x);
    if ((q.cd -= dt) <= 0 && MB.mis.length < 3) { q.cd = 3 + Math.random() * 1.5; MB.mis.push({x: q.x, y: q.y, h: q.h, t: 0, tgt: player.car}); beep(380, 0.35, 'sawtooth', 0.05); } }
  for (const g of MB.sold) {
    if (g.ko) continue; g.walk = 0; if (g.down > 0) { g.down -= dt; continue; }
    const dx = a.x - g.x, dy = a.y - g.y, dd = Math.hypot(dx, dy);
    if (inCar && !air && !player.car.dead && Math.hypot(player.car.vx, player.car.vy) > 4 && dd < K(player.car).R + 0.7) { mbKO(g, 'Żołnierz przejechany'); continue; }
    if (MB.alert && dd < 60 && !air) { g.h = Math.atan2(dy, dx);
      if (dd > 14) { g.x += Math.cos(g.h) * 2.6 * dt; g.y += Math.sin(g.h) * 2.6 * dt; g.walk = 1; }
      if ((g.cd -= dt) <= 0) { g.cd = 0.55 + Math.random() * 0.5;
        const hit = Math.random() < (inCar ? 0.8 : 0.75) * Math.max(0.55, 1 - dd / 90), mx = a.x + (hit ? 0 : (Math.random() - 0.5) * 3), my = a.y + (hit ? 0 : (Math.random() - 0.5) * 3);
        armyAir.tracers.push({x0: g.x, y0: g.y, x1: mx, y1: my, t: 0}); beep(760 + Math.random() * 200, 0.03, 'square', 0.025);
        if (hit) mbHitPlayer(inCar ? 7 : 9); else spark(mx, my); } }
    else { g.ph += dt * 0.35; const tx = g.home.x + Math.cos(g.ph) * 5, ty = g.home.y + Math.sin(g.ph) * 5, ex = tx - g.x, ey = ty - g.y, el = Math.hypot(ex, ey);
      if (el > 0.3) { g.h = Math.atan2(ey, ex); g.x += ex / el * 1.2 * dt; g.y += ey / el * 1.2 * dt; g.walk = 1; } }
  }
}
function mbKO(g, why) { g.ko = true; g.down = 1e9; beep(200, 0.15, 'triangle'); addScore(2000 * prog.mult, g.x, g.y, why || 'Żołnierz pokonany');
  if (MB.sold.every(q => q.ko) && !MB.told) { MB.told = true; banner('BAZA ZDOBYTA!', 'Wszyscy żołnierze pokonani. Bierz czołg albo odrzutowiec z pasa!', 4, '#5fd38a'); } }
function mbBulletHit(x, y, dmg) {
  if (!inMB(x, y, 70)) return false;
  for (const g of MB.sold) if (!g.ko && Math.hypot(g.x - x, g.y - y) < 0.6) { g.hp -= Math.max(25, dmg * 2); g.down = 0.25; spark(x, y); if (g.hp <= 0) mbKO(g); MB.alert = true; return true; }
  return false;
}
function mbExplode(x, y, R) {
  if (!inMB(x, y, 80)) return;
  for (const g of MB.sold) if (!g.ko && Math.hypot(g.x - x, g.y - y) < R + 0.5) mbKO(g);
  for (const q of MB.aa) if (!q.dead && Math.hypot(q.x - x, q.y - y) < R + 2.5) { q.dead = true; addScore(6000 * prog.mult, q.x, q.y, 'Wyrzutnia przeciwlotnicza zniszczona'); }
  MB.alert = true;
}
function drawMBase(vis, visP) {
  const C = MB.c; if (!C) return; const BX = MB.BX, BY = MB.BY;
  if (!GROUND) for (const m of MB.mis) if (visP(m.x, m.y)) { ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.h); ctx.fillStyle = '#eee'; ctx.fillRect(-1.4, -0.22, 2.8, 0.44); ctx.fillStyle = '#c03a2a'; ctx.fillRect(1.2, -0.22, 0.4, 0.44); ctx.fillStyle = '#ffb030'; ctx.fillRect(-2, -0.18, 0.6, 0.36); ctx.restore(); }
  if (!vis(C.x - BX - 10, C.y - BY - 10, C.x + BX + 10, C.y + BY + 10)) return;
  ctx.fillStyle = '#b9b6a6'; ctx.fillRect(C.x - BX, C.y - BY, BX * 2, BY * 2);
  const R = MB.rw; ctx.fillStyle = '#3d3f42'; ctx.fillRect(R.x0, R.y - R.w / 2, R.x1 - R.x0, R.w); ctx.fillStyle = '#e8e4da';
  for (let x = R.x0 + 8; x < R.x1 - 8; x += 12) ctx.fillRect(x, R.y - 0.25, 6, 0.5);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { ctx.fillRect(R.x0 + 2, R.y + s * (2 + k * 1.3) - 0.3, 5, 0.6); ctx.fillRect(R.x1 - 7, R.y + s * (2 + k * 1.3) - 0.3, 5, 0.6); }
  ctx.fillStyle = '#56584f'; ctx.fillRect(C.x - BX + 12, R.y - 32, 130, 18);                                  // apron
  for (const h of MB.hangars) { ctx.fillStyle = '#5d6650'; ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h); ctx.strokeStyle = '#3c4334'; ctx.lineWidth = 0.4; for (let x = -h.w / 2 + 2; x < h.w / 2; x += 3) { ctx.beginPath(); ctx.moveTo(h.x + x, h.y - h.h / 2); ctx.lineTo(h.x + x, h.y + h.h / 2); ctx.stroke(); } }
  for (const b of MB.barracks) { ctx.fillStyle = '#6b6a55'; ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h); ctx.fillStyle = '#4a4a3a'; ctx.fillRect(b.x - b.w / 2, b.y - 0.4, b.w, 0.8); }
  ctx.fillStyle = '#2c4a1e'; ctx.beginPath(); ctx.arc(C.x + 120, C.y - 50, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', C.x + 120, C.y - 50);
  ctx.strokeStyle = '#555'; ctx.lineWidth = 0.3; ctx.setLineDash([0.7, 0.5]); ctx.strokeRect(C.x - BX, C.y - BY, BX * 2, BY * 2); ctx.setLineDash([]);
  ctx.fillStyle = '#444'; for (let x = -BX; x <= BX; x += 4) { ctx.fillRect(C.x + x - 0.15, C.y - BY - 0.15, 0.3, 0.3); ctx.fillRect(C.x + x - 0.15, C.y + BY - 0.15, 0.3, 0.3); } for (let y = -BY; y <= BY; y += 4) { ctx.fillRect(C.x - BX - 0.15, C.y + y - 0.15, 0.3, 0.3); ctx.fillRect(C.x + BX - 0.15, C.y + y - 0.15, 0.3, 0.3); }
  if (GROUND) return;
  for (const q of MB.aa) { ctx.save(); ctx.translate(q.x, q.y); ctx.fillStyle = q.dead ? '#2a2622' : '#4a5530'; ctx.fillRect(-2, -2, 4, 4);
    if (!q.dead) { ctx.rotate(q.h); ctx.fillStyle = '#39431f'; for (const o of [-1.1, -0.35, 0.4]) ctx.fillRect(-0.6, o, 3.4, 0.6); ctx.fillStyle = '#e8e8e8'; for (const o of [-1.1, -0.35, 0.4]) ctx.fillRect(2.8, o, 0.5, 0.6); } ctx.restore(); }
  for (const g of MB.sold) if (visP(g.x, g.y)) { drawPerson(g, 1.75); if (!g.ko && !(g.down > 0)) { ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.h); ctx.fillStyle = '#111'; ctx.fillRect(0.3, 0.1, 0.75, 0.14); ctx.restore(); } }
}

const KART = {cx: -700, cy: 62, laps: 3, every: 300, grid: 6};
{ const C = [[-62, -18], [-30, -26], [10, -27], [48, -26], [66, -12], [64, 8], [44, 18], [22, 10], [4, 22], [-18, 28], [-46, 26], [-64, 10]];
  let p = C.map(([x, y]) => [KART.cx + x, KART.cy + y]);
  for (let it = 0; it < 4; it++) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length];
    q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } p = q; }
  const X = [], Y = [], S = []; let acc = 0, carry = 0;                 // resample every 2 m
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = carry; t < l; t += 2) { X.push(a[0] + (b[0] - a[0]) * t / l); Y.push(a[1] + (b[1] - a[1]) * t / l); S.push(acc + t); }
    carry = (carry - l) % 2; if (carry < 0) carry += 2; acc += l; }
  KART.X = X; KART.Y = Y; KART.N = X.length; KART.len = acc;
  KART.path = null; }
const kIdx = i => ((i % KART.N) + KART.N) % KART.N;
const kHead = i => Math.atan2(KART.Y[kIdx(i + 1)] - KART.Y[kIdx(i - 1)], KART.X[kIdx(i + 1)] - KART.X[kIdx(i - 1)]);
function kNearest(x, y, hint) {
  let best = 0, bd = 1e9; const from = hint == null ? 0 : hint - 25, to = hint == null ? KART.N : hint + 25;
  for (let j = from; j < to; j++) { const i = kIdx(j), d = (KART.X[i] - x) ** 2 + (KART.Y[i] - y) ** 2; if (d < bd) { bd = d; best = i; } }
  return [best, Math.sqrt(bd)];
}
const onTrack = (x, y) => kNearest(x, y)[1] < 6;
function addKartToMap(m) {
  const h = kHead(0), nx = -Math.sin(h), ny = Math.cos(h);                // pit hut on the outside of the start straight
  const hx = KART.X[0] + nx * -14 - Math.cos(h) * 6, hy = KART.Y[0] + ny * -14 - Math.sin(h) * 6;
  KART.pit = {x: hx, y: hy, h};
  m.buildings.push({t: 'yes', l: 1, k: 'karting', lb: 'Tor kartingowy', p: [hx - 4, hy - 2.2, hx + 4, hy - 2.2, hx + 4, hy + 2.2, hx - 4, hy + 2.2]});
}
const KART_COLORS = [0, 1, 3, 4, 6, 7, 2, 5];
const KART_NAMES = ['Szybki Zbyszek', 'Kasia Turbo', 'Mietek', 'Bartek Bolid', 'Pani Halinka', 'Młody Kowalski', 'Jurek', 'Ola'];
const kartRace = {st: 'idle', next: 120, t: 0, racers: [], npcs: [], rentals: [], youIn: false, ann: false};
function kartSlot(k) {                                // grid slot k: two columns behind the start line
  const i = kIdx(-3 - Math.floor(k / 2) * 3), h = kHead(i), off = (k % 2 ? 1 : -1) * 1.8;
  return {x: KART.X[i] - Math.sin(h) * off, y: KART.Y[i] + Math.cos(h) * off, h};
}
function setupKarting() {
  for (let k = 0; k < 5; k++) { const i = kIdx(k * Math.floor(KART.N / 5)), h = kHead(i);
    const c = makeCar(KART.X[i], KART.Y[i], h, KART_COLORS[k], 'kart'); c.kartNpc = {name: KART_NAMES[k], skill: 0.9 + Math.random() * 0.08, lane: (Math.random() - 0.5) * 2.4, ki: i,
      drv: {shirt: SHIRTS[(k * 3) % SHIRTS.length], pants: '#222', hair: '#222', skin: '#e8b48c', x: 0, y: 0, h: 0}}; cars.push(c); kartRace.npcs.push(c); }
  placeRentals();
  labels.push({x: KART.pit.x, y: KART.pit.y - 4, text: 'Wypożyczalnia gokartów', k: 'karting', color: '#ffcf1a'});
}
function placeRentals() {
  for (let k = 0; k < 2; k++) { let c = kartRace.rentals[k];
    if (c && !c.dead && c !== player.car && Math.hypot(c.x - KART.pit.x, c.y - KART.pit.y) < 20) continue;
    if (c && (c === player.car || c === player.last) && !c.dead) continue;
    const h = KART.pit.h, x = KART.pit.x + Math.cos(h) * (k * 3 - 1.5) + Math.sin(h) * 4.5, y = KART.pit.y + Math.sin(h) * (k * 3 - 1.5) - Math.cos(h) * 4.5;
    c = makeCar(x, y, h, 3 + k * 4, 'kart'); c.rental = true; cars.push(c); kartRace.rentals[k] = c; }
}
function kartDrive(c, dt) {
  const A = c.kartNpc, inp = c.inp, R = kartRace;
  if (R.st === 'count' && A.racing) { inp.up = inp.left = inp.right = 0; inp.down = 1; return; }
  const [i] = kNearest(c.x, c.y, A.ki); A.ki = i;
  const v = Math.hypot(c.vx, c.vy), look = kIdx(i + Math.round(3 + v * 0.25));
  const h = kHead(look), lane = A.lane * (A.racing ? 1 : 0.6);
  const tx = KART.X[look] - Math.sin(h) * lane, ty = KART.Y[look] + Math.cos(h) * lane;
  let d = Math.atan2(ty - c.y, tx - c.x) - c.h; d = Math.atan2(Math.sin(d), Math.cos(d));
  let curv = Math.abs(Math.atan2(Math.sin(kHead(i + 12) - kHead(i)), Math.cos(kHead(i + 12) - kHead(i))));
  const vmax = (A.racing ? 31 * A.skill : 15) * (1 - Math.min(0.55, curv * 0.9));
  inp.left = 0; inp.right = Math.max(-1, Math.min(1, d * 2.6)); inp.hand = 0;
  inp.up = v < vmax ? 1 : 0; inp.down = v > vmax + 2 ? 0.6 : 0;
  if (A.stuck = (v < 1 && inp.up ? (A.stuck || 0) + dt : 0), A.stuck > 2.5) { const [j] = kNearest(c.x, c.y); Object.assign(c, {x: KART.X[j], y: KART.Y[j], h: kHead(j), vx: 0, vy: 0}); A.ki = j; A.stuck = 0; }
}
function kartProg(r) {                                // laps done + position along the lap
  const c = r.car, [i] = kNearest(c.x, c.y, r.ki); 
  if (r.ki != null) { if (r.ki > KART.N * 0.8 && i < KART.N * 0.2) r.lap++; else if (r.ki < KART.N * 0.2 && i > KART.N * 0.8) r.lap--; }
  r.ki = i; return r.lap * KART.N + i;
}
function stepKarting(dt) {
  const R = kartRace, a = actor(), near = Math.hypot(a.x - KART.cx, a.y - KART.cy) < 450;
  for (const c of R.npcs) { const d = c.kartNpc.drv; d.x = c.x; d.y = c.y; d.h = c.h; if (c.dead && (c.deadT = (c.deadT || 0) + dt) > 20 && !inView(c.x, c.y, 5)) { const [j] = kNearest(KART.pit.x, KART.pit.y);
      Object.assign(c, {dead: false, hp: 100, x: KART.X[j], y: KART.Y[j], h: kHead(j), vx: 0, vy: 0, deadT: 0, burnT: undefined}); } }
  if (R.st === 'idle') {
    R.next -= dt;
    if (R.next < 30 && !R.ann && near) { R.ann = true; hint('Za 30 s wyścig gokartów! Weź gokarta z wypożyczalni i stań na starcie', 4); beep(880, 0.08); }
    if (R.next <= 0) startKartRace();
  } else if (R.st === 'count') {
    R.t -= dt; const n = Math.ceil(R.t);
    if (n !== R.lastN) { R.lastN = n; if (n > 0 && R.youIn) beep(600, 0.12); }
    if (R.youIn && player.car) { const s = R.youSlot; if (Math.hypot(player.car.x - s.x, player.car.y - s.y) > 1) Object.assign(player.car, {x: s.x, y: s.y, h: s.h, vx: 0, vy: 0}); }
    if (R.t <= 0) { R.st = 'race'; R.t = 0; if (R.youIn) { beep(1200, 0.3); banner('START!', 'Trzy okrążenia. Powodzenia!', 1.5, '#5fd38a'); } for (const c of R.npcs) c.kartNpc.racing = true; }
  } else if (R.st === 'race') {
    R.t += dt;
    for (const r of R.racers) { if (r.done) continue; r.p = kartProg(r);
      if (r.lap >= KART.laps) { r.done = R.t; r.place = R.racers.filter(q => q.done).length;
        if (r.you) finishYou(r); } }
    if (R.youIn) { const me = R.racers.find(r => r.you); if (player.car !== me.car || me.car.dead) { R.youIn = false; me.done = 1e9; hint('Odpadłeś z wyścigu', 2); } }
    const leader = R.racers.find(r => r.place === 1);
    if (R.racers.every(r => r.done) || (leader && R.t - leader.done > 40) || R.t > 400) endKartRace();
  }
}
function startKartRace() {
  const R = kartRace; placeRentals();
  R.racers = []; R.st = 'count'; R.t = 4; R.lastN = null; R.ann = false;
  const pc = player.mode === 'car' && player.car && player.car.kind === 'kart' && !player.car.dead && !player.car.kartNpc ? player.car : null;
  R.youIn = !!(pc && Math.hypot(pc.x - KART.X[0], pc.y - KART.Y[0]) < 120);
  const all = [...R.npcs.filter(c => !c.dead)]; if (R.youIn) all.push(pc);
  all.forEach((c, k) => { const s = kartSlot(k); Object.assign(c, {x: s.x, y: s.y, h: s.h, vx: 0, vy: 0});
    if (c.kartNpc) { c.kartNpc.racing = true; c.kartNpc.ki = kNearest(s.x, s.y)[0]; c.kartNpc.skill = 0.86 + Math.random() * 0.12; }
    R.racers.push({car: c, you: c === pc, lap: 0, ki: null, p: 0, done: 0, name: c.kartNpc ? c.kartNpc.name : 'Ty'}); if (c === pc) R.youSlot = s; });
  for (const r of R.racers) kartProg(r);           // the grid is just behind the line: start on lap 0, not -1
  for (const r of R.racers) r.lap = r.ki > KART.N * 0.5 ? -1 : 0;
  if (R.youIn) banner('WYŚCIG GOKARTÓW', 'Trzy okrążenia, ' + R.racers.length + ' zawodników. Nagrody: 15 000 / 7 000 / 3 000 pkt.', 3.5, '#ffcf1a');
  else if (Math.hypot(actor().x - KART.cx, actor().y - KART.cy) < 300) hint('Wyścig gokartów się zaczyna! (następny za 5 minut)', 2.5);
}
function finishYou(r) {
  const prize = [15000, 7000, 3000][r.place - 1] || 0, tt = r.done.toFixed(1).replace('.', ',');
  if (prize) addScore(prize, r.car.x, r.car.y, r.place + '. miejsce');
  banner(r.place === 1 ? 'WYGRANA!' : r.place + '. MIEJSCE', 'Czas: ' + tt + ' s' + (prize ? ' · nagroda ' + fmt(prize) + ' pkt' : ' · bez nagrody'), 4, r.place === 1 ? '#ffcf1a' : '#5fd3ff');
  stat('karts'); if (r.place === 1) stat('kartWins'); saveProgress(); beep(r.place === 1 ? 1320 : 880, 0.2);
}
function endKartRace() {
  const R = kartRace; R.st = 'idle'; R.next = KART.every; R.youIn = false;
  for (const c of R.npcs) c.kartNpc.racing = false;
  const w = R.racers.filter(r => r.place).sort((a, b) => a.place - b.place)[0];
  if (w && !w.you && Math.hypot(actor().x - KART.cx, actor().y - KART.cy) < 300) hint('Wyścig wygrał(a): ' + w.name, 2.5);
}
function drawKartGround(vis) {
  if (!vis([KART.cx - 80, KART.cy - 40, KART.cx + 80, KART.cy + 40])) return;
  if (!KART.path) { KART.path = new Path2D(); KART.path.moveTo(KART.X[0], KART.Y[0]); for (let i = 1; i < KART.N; i++) KART.path.lineTo(KART.X[i], KART.Y[i]); KART.path.closePath(); }
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#7c8a5a'; ctx.lineWidth = 13; ctx.stroke(KART.path);                  // gravel / grass run-off
  ctx.strokeStyle = '#d23a2a'; ctx.lineWidth = 9.2; ctx.stroke(KART.path);                  // kerbs: red and white stripes
  ctx.strokeStyle = '#f4f4f0'; ctx.setLineDash([1.6, 1.6]); ctx.stroke(KART.path); ctx.setLineDash([]);
  ctx.strokeStyle = '#4d5054'; ctx.lineWidth = 8; ctx.stroke(KART.path);
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 0.15; ctx.setLineDash([2, 3]); ctx.stroke(KART.path); ctx.setLineDash([]);
  const h = kHead(0), nx = -Math.sin(h), ny = Math.cos(h);                // chequered start/finish line
  for (let r = 0; r < 2; r++) for (let j = -8; j < 8; j++) { ctx.fillStyle = (j + r) % 2 ? '#111' : '#fff';
    const bx = KART.X[0] + nx * j * 0.5 + Math.cos(h) * r * 0.5, by = KART.Y[0] + ny * j * 0.5 + Math.sin(h) * r * 0.5;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(h); ctx.fillRect(0, 0, 0.5, 0.5); ctx.restore(); }
  for (let k = 0; k < 8; k++) { const s = kartSlot(k); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.h); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 0.12;
    ctx.beginPath(); ctx.moveTo(1.2, -0.8); ctx.lineTo(1.2, 0.8); ctx.stroke(); ctx.restore(); }
  for (let i = 0; i < KART.N; i += 9) { const hh = kHead(i), d = 7.2; for (const sgn of [-1, 1]) {     // tyre walls
      const x = KART.X[i] - Math.sin(hh) * d * sgn, y = KART.Y[i] + Math.cos(hh) * d * sgn; if (onTrack(x, y)) continue;
      ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.arc(x, y, 0.45, 0, 7); ctx.fill(); ctx.fillStyle = (i / 9) % 2 ? '#d23a2a' : '#f4f4f0'; ctx.beginPath(); ctx.arc(x, y, 0.2, 0, 7); ctx.fill(); } }
  ctx.restore();
}
function drawKartHUD() {
  const R = kartRace; if (!R.youIn || (R.st !== 'count' && R.st !== 'race')) return;
  ctx.textAlign = 'center';
  if (R.st === 'count') { const n = Math.ceil(R.t); ctx.font = '72px "Russo One", sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = '#000'; const t = n > 3 ? 'GOTOWI?' : String(n);
    ctx.strokeText(t, W / 2, H * 0.4); ctx.fillStyle = n > 3 ? '#ffcf1a' : '#ff3b30'; ctx.fillText(t, W / 2, H * 0.4); return; }
  const me = R.racers.find(r => r.you); if (!me || me.done) return;
  const order = [...R.racers].sort((a, b) => (a.done && b.done) ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.p - a.p), pos = order.indexOf(me) + 1;
  const txt = 'Okrążenie ' + Math.max(1, Math.min(KART.laps, me.lap + 1)) + '/' + KART.laps + '  ·  Pozycja ' + pos + '/' + R.racers.length + '  ·  ' + R.t.toFixed(1).replace('.', ',') + ' s';
  ctx.font = '20px "Russo One", sans-serif'; const w = ctx.measureText(txt).width + 30;
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 64, w, 36, 10); ctx.fill(); ctx.fillStyle = '#ffcf1a'; ctx.fillText(txt, W / 2, 89);
}

// ---------------------------------------------------------------- the lake and fishing
// Jezioro Ciechowskie: an empty field west of the village, by the forest. Free rod at the angling hut,
// cast with E on the shore or the jetty, strike when the float dips, reel with E, sell the catch at the hut.
const LAKE = {x: -705, y: -40, sx: 1.3, name: 'Jezioro Ciechowskie'};
LAKE.R = a => 30 + 5 * Math.sin(3 * a + 1) + 3 * Math.cos(5 * a + 2);
LAKE.n = (x, y) => { const u = (x - LAKE.x) / LAKE.sx, v = y - LAKE.y; return Math.hypot(u, v) / LAKE.R(Math.atan2(v, u)); };
LAKE.poly = (() => { const p = []; for (let i = 0; i < 56; i++) { const a = i / 56 * Math.PI * 2, r = LAKE.R(a); p.push(+(LAKE.x + Math.cos(a) * r * LAKE.sx).toFixed(1), +(LAKE.y + Math.sin(a) * r).toFixed(1)); } return p; })();
{ const sy = LAKE.y - LAKE.R(-Math.PI / 2);                      // the north shore: jetty sticks 11 m into the water, hut behind it
  LAKE.jetty = {x0: LAKE.x - 1.1, x1: LAKE.x + 1.1, y0: sy - 1.5, y1: sy + 11};
  LAKE.hut = {x: LAKE.x + 5.5, y: sy - 6.5}; LAKE.counter = {x: LAKE.x + 5.5, y: sy - 4.4};
  const ss = LAKE.y + LAKE.R(Math.PI / 2), sx = LAKE.x + 8;         // the spinning stand on the south shore: a small deck over the water
  LAKE.plat = {x0: sx - 2, x1: sx + 2, y0: ss - 3.5, y1: ss + 1}; LAKE.spinC = {x: sx, y: ss - 1.5}; }
const inRect = (J, x, y) => x > J.x0 && x < J.x1 && y > J.y0 && y < J.y1;
const onJetty = (x, y) => inRect(LAKE.jetty, x, y) || inRect(LAKE.plat, x, y);
const nearSpin = () => player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - LAKE.spinC.x, ped.y - LAKE.spinC.y) < 5;
function addLakeToMap(m) {
  m.areas.push({k: 'water', p: LAKE.poly, lake: true});
  const {x, y} = LAKE.hut;
  (m.landmarks ||= []).push({x: LAKE.spinC.x, y: LAKE.spinC.y + 2.5, lb: 'Stanowisko spinningowe', k: 'fishery'});
  m.buildings.push({t: 'yes', l: 1, k: 'fishery', lb: 'Przystań wędkarska', p: [x - 2.4, y - 1.7, x + 2.4, y - 1.7, x + 2.4, y + 1.7, x - 2.4, y + 1.7]});
}
// species: body colours, shape (h = height / length), pattern, tail, weights in kg, points per kg, how common
const FISH = [
  {n: 'Płoć',            back: '#4f6a78', body: '#b9c7cf', belly: '#eef2f2', fin: '#d8503a', h: .32, pat: 'scales', tail: 'fork', eye: '#d83a2a', w: [0.1, 0.6],  kg: 2200, p: 24},
  {n: 'Okoń',            back: '#3d5a2a', body: '#8fa84a', belly: '#e8e2b0', fin: '#e8762a', h: .33, pat: 'stripes', tail: 'fork', dors: 'spiky', w: [0.1, 0.9], kg: 3000, p: 20, pred: 26},
  {n: 'Karaś',           back: '#6b5a22', body: '#c9a640', belly: '#efe0a0', fin: '#a8802e', h: .46, pat: 'scales', tail: 'round', w: [0.2, 1.2], kg: 2500, p: 17},
  {n: 'Leszcz',          back: '#4a4a3c', body: '#9a8f6c', belly: '#d8d2b8', fin: '#5a5548', h: .5,  pat: 'none', tail: 'fork', w: [0.5, 3.5], kg: 2000, p: 12},
  {n: 'Karp',            back: '#5a4418', body: '#b08a3a', belly: '#e8cf8a', fin: '#8a5a2a', h: .38, pat: 'bigscales', tail: 'fork', whisk: 1, w: [1, 9], kg: 3500, p: 10},
  {n: 'Lin',             back: '#2f4220', body: '#5f7a32', belly: '#c8c890', fin: '#3a4a26', h: .36, pat: 'none', tail: 'round', eye: '#e0402a', w: [0.4, 2.5], kg: 4000, p: 7},
  {n: 'Szczupak',        back: '#2e4a26', body: '#6c8a44', belly: '#e6e8c8', fin: '#8a6a3a', h: .2,  pat: 'spots', tail: 'fork', dx: 0.27, snout: 1, w: [1, 9], kg: 4500, p: 7, pred: 18},
  {n: 'Sandacz',         back: '#3a4a40', body: '#8a9a88', belly: '#e8ece0', fin: '#6a7468', h: .24, pat: 'bars', tail: 'fork', dors: 'spiky', eye: '#e8e8d0', snout: 1, w: [0.8, 7], kg: 6500, p: 0, pred: 14},
  {n: 'Boleń',           back: '#3a4c5a', body: '#b8c4cc', belly: '#f4f6f6', fin: '#9aa4a8', h: .25, pat: 'none', tail: 'fork', w: [0.8, 5], kg: 5000, p: 0, pred: 12},
  {n: 'Pstrąg tęczowy',  back: '#3c5a52', body: '#b8c4b0', belly: '#f2eee6', fin: '#9aa088', h: .27, pat: 'rainbow', tail: 'fork', w: [0.3, 2.5], kg: 6000, p: 5},
  {n: 'Sum',             back: '#262a26', body: '#4c524a', belly: '#b8b8a8', fin: '#2e322e', h: .2,  pat: 'mottled', tail: 'round', whisk: 2, dors: 'tiny', w: [5, 35], kg: 3000, p: 2, pred: 5},
  {n: 'Złota rybka',     back: '#e05a10', body: '#ff8a1a', belly: '#ffd27a', fin: '#ffb04a', h: .4,  pat: 'none', tail: 'fan', w: [0.05, 0.25], fixed: 25000, p: 1},
  {n: 'Stary kalosz',    junk: 'boot', w: [1.2, 1.8], fixed: 50, p: 3},
  {n: 'Zaczepiona gałąź', junk: 'branch', w: [0.3, 1], fixed: 20, p: 0, pred: 4},
];
const fishPrice = (s, w) => Math.round((s.fixed || s.kg * w) / 10) * 10;
function drawFishPic(g, s, cx, cy, L) {
  g.save(); g.lineJoin = 'round';
  if (s.junk === 'branch') { g.strokeStyle = '#5a4026'; g.lineCap = 'round'; g.lineWidth = L * .05; g.beginPath(); g.moveTo(cx - L * .45, cy + L * .05); g.lineTo(cx + L * .4, cy - L * .04); g.moveTo(cx - L * .05, cy); g.lineTo(cx + L * .15, cy - L * .2); g.moveTo(cx + L * .15, cy - L * .02); g.lineTo(cx + L * .3, cy + L * .15); g.stroke();
    g.fillStyle = '#5f8a3a'; for (const [a, b] of [[.15, -.2], [.3, .15], [.4, -.04]]) { g.beginPath(); g.ellipse(cx + L * a, cy + L * b, L * .05, L * .025, .5, 0, 7); g.fill(); } g.restore(); return; }
  if (s.junk) {                                      // a muddy wellington boot
    g.fillStyle = '#2f3a2a'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = L * 0.02;
    g.beginPath(); g.moveTo(cx - L * .25, cy - L * .32); g.lineTo(cx + L * .02, cy - L * .32); g.lineTo(cx + L * .04, cy + L * .05); g.lineTo(cx + L * .3, cy + L * .08);
    g.quadraticCurveTo(cx + L * .36, cy + L * .2, cx + L * .28, cy + L * .22); g.lineTo(cx - L * .26, cy + L * .22); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#6b5a3a'; g.fillRect(cx - L * .26, cy + L * .17, L * .55, L * .05); g.fillStyle = 'rgba(120,160,80,.6)'; g.fillRect(cx - L * .2, cy - L * .1, L * .08, L * .05); g.restore(); return; }
  const H = L * s.h, x0 = cx - L / 2, x1 = cx + L * 0.3, tx = cx + L / 2;
  g.fillStyle = s.fin; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, L * 0.008);
  g.beginPath();                                     // tail
  if (s.tail === 'fork') { g.moveTo(x1 - L * .05, cy); g.lineTo(tx, cy - H * .62); g.quadraticCurveTo(tx - L * .1, cy, tx, cy + H * .62); }
  else if (s.tail === 'fan') { g.moveTo(x1 - L * .05, cy); g.bezierCurveTo(tx + L * .15, cy - H * 1.1, tx + L * .2, cy + H * .2, tx + L * .05, cy + H * .1); g.bezierCurveTo(tx + L * .2, cy + H * .5, tx + L * .1, cy + H * 1.1, x1 - L * .05, cy); }
  else { g.moveTo(x1 - L * .05, cy); g.quadraticCurveTo(tx + L * .05, cy - H * .7, tx, cy); g.quadraticCurveTo(tx + L * .05, cy + H * .7, x1 - L * .05, cy); }
  g.closePath(); g.fill(); g.stroke();
  const dx = cx + L * (s.dx || -0.05), dw = L * (s.dors === 'tiny' ? .06 : s.dx ? .12 : .22), top = cy - H * .46;
  g.beginPath(); g.moveTo(dx - dw / 2, top + H * .05);                 // dorsal fin
  if (s.dors === 'spiky') { for (let i = 0; i <= 6; i++) g.lineTo(dx - dw / 2 + dw * i / 6, top - H * (i % 2 ? .45 : .2)); }
  else g.quadraticCurveTo(dx - dw * .2, top - H * (s.tail === 'fan' ? .7 : .45), dx + dw / 2, top + H * .05);
  g.lineTo(dx + dw / 2, top + H * .1); g.closePath(); g.fill(); g.stroke();
  for (const [fx, fw] of [[cx - L * .12, .1], [cx + L * .12, .1]]) { g.beginPath(); g.moveTo(fx - L * fw / 2, cy + H * .4); g.lineTo(fx + L * fw * .1, cy + H * .72); g.lineTo(fx + L * fw / 2, cy + H * .38); g.closePath(); g.fill(); g.stroke(); }
  const body = new Path2D(), nose = s.snout ? L * .06 : 0;      // body
  body.moveTo(x0 - nose, cy + H * .04);
  body.bezierCurveTo(x0 - nose * .5, cy - H * .62, x1 - L * .18, cy - H * .64, x1, cy - H * .14);
  body.lineTo(x1, cy + H * .14);
  body.bezierCurveTo(x1 - L * .18, cy + H * .64, x0 - nose * .5, cy + H * .6, x0 - nose, cy + H * .04);
  const gr = g.createLinearGradient(0, cy - H / 2, 0, cy + H / 2); gr.addColorStop(0, s.back); gr.addColorStop(0.45, s.body); gr.addColorStop(1, s.belly);
  g.fillStyle = gr; g.fill(body);
  g.save(); g.clip(body);
  if (s.pat === 'stripes') { g.fillStyle = 'rgba(30,40,20,.55)'; for (let i = 0; i < 6; i++) { const x = x0 + L * (.22 + i * .1); g.beginPath(); g.moveTo(x, cy - H); g.lineTo(x + L * .045, cy - H); g.lineTo(x + L * .02, cy + H * .15); g.lineTo(x - L * .02, cy + H * .15); g.fill(); } }
  if (s.pat === 'bars') { g.fillStyle = 'rgba(25,35,28,.45)'; for (let i = 0; i < 7; i++) { const x = x0 + L * (.2 + i * .085); g.fillRect(x, cy - H, L * .035, H * .95); } }
  if (s.pat === 'scales' || s.pat === 'bigscales') { const r = L * (s.pat === 'bigscales' ? .045 : .028); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = Math.max(.7, L * .004);
    for (let y = cy - H / 2, row = 0; y < cy + H / 2; y += r * .9, row++) for (let x = x0 + L * .2 + (row % 2) * r; x < x1 + r; x += r * 1.6) { g.beginPath(); g.arc(x, y, r, -1.2, 1.2); g.stroke(); } }
  if (s.pat === 'spots') { g.fillStyle = 'rgba(240,240,190,.7)'; let k = 7; for (let i = 0; i < 26; i++) { k = (k * 9301 + 49297) % 233280; const u = k / 233280; k = (k * 9301 + 49297) % 233280; const v = k / 233280;
      g.beginPath(); g.ellipse(x0 + L * (.2 + u * .6), cy + H * (v - .55) * .9, L * .018, L * .01, 0, 0, 7); g.fill(); } }
  if (s.pat === 'rainbow') { const rg = g.createLinearGradient(0, cy - H * .12, 0, cy + H * .16); rg.addColorStop(0, 'rgba(230,90,140,0)'); rg.addColorStop(.5, 'rgba(230,90,140,.85)'); rg.addColorStop(1, 'rgba(230,90,140,0)');
    g.fillStyle = rg; g.fillRect(x0, cy - H * .12, L, H * .28); g.fillStyle = 'rgba(20,20,20,.6)'; let k = 3; for (let i = 0; i < 40; i++) { k = (k * 9301 + 49297) % 233280; const u = k / 233280; k = (k * 9301 + 49297) % 233280; const v = k / 233280;
      g.beginPath(); g.arc(x0 + L * (.15 + u * .95), cy + H * (v - .7) * .8, L * .007, 0, 7); g.fill(); } }
  if (s.pat === 'mottled') { g.fillStyle = 'rgba(20,24,20,.35)'; let k = 5; for (let i = 0; i < 18; i++) { k = (k * 9301 + 49297) % 233280; const u = k / 233280; k = (k * 9301 + 49297) % 233280; const v = k / 233280;
      g.beginPath(); g.ellipse(x0 + L * (.15 + u * .7), cy + H * (v - .6) * .7, L * .05, L * .025, u * 3, 0, 7); g.fill(); } }
  g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = Math.max(1, L * .006); g.beginPath(); g.moveTo(x0 + L * .2, cy - H * .05); g.quadraticCurveTo(cx, cy - H * .12, x1, cy); g.stroke();   // lateral line
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, L * .008); g.stroke(body);
  g.strokeStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(x0 + L * .15, cy, H * .34, -1.1, 1.1); g.stroke();                       // gill
  const ex = x0 + L * .07 - nose * .3, ey = cy - H * .12, er = Math.max(1.5, L * .028);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, er, 0, 7); g.fill(); g.fillStyle = s.eye || '#d8b020'; g.beginPath(); g.arc(ex, ey, er * .75, 0, 7); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.arc(ex + er * .1, ey, er * .45, 0, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.moveTo(x0 - nose, cy + H * .06); g.lineTo(x0 - nose + L * .05, cy + H * .1); g.stroke();   // mouth
  if (s.whisk) { g.strokeStyle = s.back; g.lineWidth = Math.max(1, L * .007); for (let i = 0; i < s.whisk; i++) { g.beginPath(); g.moveTo(x0 + L * .01, cy + H * .08); g.quadraticCurveTo(x0 - L * .08, cy + H * (.3 + i * .25), x0 - L * (.05 + .12 * s.whisk), cy + H * (.5 + i * .35)); g.stroke(); } }
  g.restore();
}
const fishing = {mode: '', st: '', t: 0, bx: 0, by: 0, ax: 0, ay: 0, sp: null, w: 0, taps: 0, need: 0, flash: 0};
const nearHut = () => player.mode === 'foot' && !(ped.down > 0) && Math.hypot(ped.x - LAKE.counter.x, ped.y - LAKE.counter.y) < 7;
function castSpot() {                                 // first open water 3–14 m ahead, then a bit further out
  if (surfaceAt(ped.x, ped.y) === 'water' && !onJetty(ped.x, ped.y)) return null;
  const h = ped.h, c = Math.cos(h), s = Math.sin(h);
  for (let d = 2; d < 14; d += 0.5) { const x = ped.x + c * d, y = ped.y + s * d;
    if (surfaceAt(x, y) === 'water' && !onJetty(x, y)) { const e = Math.min(d + 4 + Math.random() * 4, 16); let ex = ped.x + c * e, ey = ped.y + s * e;
      if (surfaceAt(ex, ey) !== 'water' || onJetty(ex, ey)) { ex = x + c; ey = y + s; } return [ex, ey]; } }
  return null;
}
function pickFish() {
  const night = isNight(), spin = fishing.mode === 'spin', pool = FISH.map(f => (spin ? (f.pred || 0) : f.p) * (f.n === 'Sum' && night ? 4 : 1));
  let r = Math.random() * pool.reduce((a, b) => a + b, 0), i = 0; while ((r -= pool[i]) > 0) i++;
  const s = FISH[i], k = Math.pow(Math.random(), 2.2);   // big ones are rare
  return {s, w: +(s.w[0] + (s.w[1] - s.w[0]) * k).toFixed(2)};
}
function fishAction() {                               // E / PPM / the action button; true when it handled the press
  if (!running || player.mode !== 'foot') return false;
  if (nearHut()) { fishShop.open ? closeFishShop() : openFishShop(); return true; }
  const F = fishing;
  if (F.st === 'wait' && F.mode === 'spin') {         // each press reels the lure in a bit; a predator may grab it on the way
    const d = Math.hypot(F.bx - ped.x, F.by - ped.y), k = Math.min(1, 1.6 / d); F.bx += (ped.x - F.bx) * k; F.by += (ped.y - F.by) * k; F.flash = 0.1;
    beep(260, 0.02, 'sine', 0.03);
    if (d < 4) { F.st = ''; hint('Przynęta wróciła – rzuć jeszcze raz', 1.3); return true; }
    if (Math.random() < 0.09 + (d > 10 ? 0.04 : 0)) { F.st = 'bite'; F.t = 0.9; beep(1250, 0.05); beep(1250, 0.05, 'square', 0.05, 0.09); hint('UDERZENIE! Wciśnij E!', 0.9); }
    return true; }
  if (F.st === 'wait') { F.st = ''; hint('Zwinąłeś wędkę', 1); return true; }
  if (F.st === 'bite') { const c = pickFish(); F.sp = c.s; F.w = c.w; F.st = 'reel'; F.t = 4 + Math.min(3, c.w / 6); F.taps = 0; F.need = Math.round(3 + Math.min(9, c.w * 1.1)); beep(500, 0.05); hint('Zacięta! Klikaj E, żeby wyciągnąć!', 1.4); return true; }
  if (F.st === 'reel') { F.taps++; F.flash = 0.12; beep(300 + F.taps * 40, 0.03, 'sine', 0.04); if (F.taps >= F.need) landFish(); return true; }
  if (nearSpin()) { if (!prog.spin) { hint('Wędka spinningowa – weź ją w przystani wędkarskiej', 1.8); return true; }
    const c = Math.cos(ped.h), s0 = Math.sin(ped.h); let ok = null;
    for (let d = 22; d > 8; d -= 1) { const x = ped.x + c * d, y = ped.y + s0 * d; if (surfaceAt(x, y) === 'water' && !onJetty(x, y)) { ok = [x, y]; break; } }
    if (!ok) { hint('Obróć się przodem do jeziora', 1.4); return true; }
    Object.assign(F, {mode: 'spin', st: 'cast', t: 0.7, bx: ok[0], by: ok[1], ax: ped.x, ay: ped.y}); prog.armSel && (prog.holster = true);
    beep(1100, 0.05, 'sine', 0.04); hint('Klikaj E, żeby prowadzić przynętę', 1.6); return true; }
  if (!prog.rod) return false;
  const nc = nearestEnterable(); if (nc && Math.hypot(nc.x - ped.x, nc.y - ped.y) < 3.5) return false;
  if (LAKE.n(ped.x, ped.y) > 1.6 && !onJetty(ped.x, ped.y)) return false;
  const sp = castSpot(); if (!sp) { hint('Stań na brzegu albo na pomoście, przodem do wody', 1.6); return true; }
  Object.assign(F, {mode: 'float', st: 'cast', t: 0.6, bx: sp[0], by: sp[1], ax: ped.x, ay: ped.y});
  prog.armSel && (prog.holster = true); beep(900, 0.04, 'sine', 0.04); beep(500, 0.08, 'sine', 0.03, 0.12); return true;
}
function landFish() {
  const F = fishing, s = F.sp; F.st = '';
  prog.fish ??= [];
  if (prog.fish.length >= 25) { hint('Siatka pełna – sprzedaj ryby w przystani', 2); return; }
  prog.fish.push({i: FISH.indexOf(s), w: F.w}); prog.fishLog ??= {}; prog.fishLog[s.n] = Math.max(prog.fishLog[s.n] || 0, F.w); saveProgress(); stat('fish');
  beep(880, 0.08); beep(1320, 0.12, 'square', 0.05, 0.1);
  showCatch(s, F.w);
}
let catchEl = null, catchT = 0;
function showCatch(s, w) {
  if (!catchEl) { catchEl = document.createElement('div'); catchEl.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);background:rgba(16,35,44,.92);border:2px solid #5fd3ff;border-radius:14px;padding:10px 16px 12px;text-align:center;color:#e8e4da;font:600 15px Barlow,sans-serif;z-index:30;pointer-events:none;box-shadow:0 8px 30px rgba(0,0,0,.5)';
    catchEl.innerHTML = '<div style="font:20px \'Russo One\',sans-serif;color:#5fd3ff"></div><canvas width="440" height="200" style="width:220px;height:100px;display:block;margin:4px auto"></canvas><div></div>'; document.body.append(catchEl); }
  const [t, c, d] = catchEl.children; t.textContent = s.junk ? 'Ups… ' + s.n : 'Złowione: ' + s.n;
  const g = c.getContext('2d'); g.clearRect(0, 0, 440, 200); drawFishPic(g, s, 220, 100, 330);
  d.textContent = (s.junk ? '' : w.toFixed(2).replace('.', ',') + ' kg · ') + 'skup: ' + fmt(fishPrice(s, w)) + ' pkt';
  catchEl.style.display = 'block'; catchT = 3.2;
}
function stepFishing(dt) {
  if (catchEl && catchT > 0 && (catchT -= dt) <= 0) catchEl.style.display = 'none';
  if (fishShop.open && !nearHut()) closeFishShop();
  const F = fishing; if (!F.st) return;
  F.flash = Math.max(0, F.flash - dt);
  if (player.mode !== 'foot' || ped.down > 0 || Math.hypot(ped.x - F.ax, ped.y - F.ay) > 1.5) { if (F.st === 'reel') hint('Ryba uciekła – nie ruszaj się, jak łowisz', 1.6); F.st = ''; return; }
  if (F.st === 'cast' && (F.t -= dt) <= 0) { F.st = 'wait'; F.t = F.mode === 'spin' ? 99 : 3 + Math.random() * 8; fx.push({x: F.bx, y: F.by, vx: 0, vy: 0, t: 0, T: 0.6, r0: 0.3, r1: 1.4, col: '225,240,255', a: 0.7}); beep(180, 0.06, 'sine', 0.05); }
  else if (F.st === 'wait' && F.mode !== 'spin' && (F.t -= dt) <= 0) { F.st = 'bite'; F.t = 1.15; beep(1250, 0.05); beep(1250, 0.05, 'square', 0.05, 0.09); hint('BIERZE! Wciśnij E!', 1.1); }
  else if (F.st === 'bite' && (F.t -= dt) <= 0) { F.st = 'wait'; F.t = 2 + Math.random() * 6; hint(F.mode === 'spin' ? 'Pusto… drapieżnik spadł, prowadź dalej' : 'Spławik wypłynął… ryba zerwała przynętę', 1.4); }
  else if (F.st === 'reel' && (F.t -= dt) <= 0) { F.st = ''; hint('Ryba się wyrwała! Klikaj szybciej', 1.8); beep(200, 0.15); }
}
const fishShop = {open: false};
function openFishShop() { unlockMouse(); fishShop.open = true; fishing.st = ''; renderFishShop(); $('shop').hidden = false; beep(660, 0.1); }
function closeFishShop() { fishShop.open = false; $('shop').hidden = true; }
function fishThumb(s, w = 120, h = 54) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.style.cssText = `width:${w}px;height:${h}px;flex:none`; drawFishPic(c.getContext('2d'), s, w, h, w * 1.45); return c; }
function renderFishShop() {
  const el = $('shop'); el.innerHTML = ''; prog.fish ??= [];
  const hd = document.createElement('div'); hd.className = 'shead';
  hd.innerHTML = '<b style="color:#5fd3ff">PRZYSTAŃ WĘDKARSKA</b><span></span><button class="sx" aria-label="Wyjdź">Wyjdź ✕</button>';
  hd.querySelector('span').textContent = 'Masz ' + fmt(prog.score) + ' pkt'; hd.querySelector('.sx').onclick = closeFishShop; el.append(hd);
  const row = (html) => { const r = document.createElement('div'); r.className = 'srow'; r.innerHTML = html; el.append(r); return r; };
  if (!prog.rod) { const r = row('<div><b>Wędka spławikowa</b><small>Od pana Zbyszka z przystani, za darmo. Łów z brzegu albo z pomostu.</small></div>');
    const bt = document.createElement('button'); bt.textContent = 'Weź wędkę'; bt.onclick = () => { prog.rod = true; saveProgress(); renderFishShop(); banner('MASZ WĘDKĘ!', 'Stań przodem do wody i wciśnij E. Gdy spławik zanurkuje – E, a potem klikaj E, aż wyciągniesz rybę.', 5, '#5fd3ff'); closeFishShop(); }; r.append(bt); }
  if (prog.rod && !prog.spin) { const r = row('<div><b>Wędka spinningowa</b><small>Na drapieżniki: szczupak, sandacz, okoń, boleń, sum. Łowi się tylko ze stanowiska spinningowego na południowym brzegu.</small></div>');
    const bt = document.createElement('button'); bt.textContent = 'Weź'; bt.onclick = () => { prog.spin = true; saveProgress(); banner('MASZ SPINNING!', 'Idź na stanowisko spinningowe po drugiej stronie jeziora. E – rzut, potem klikaj E, żeby prowadzić przynętę. Uderzenie – E i holuj!', 5, '#5fd3ff'); closeFishShop(); }; r.append(bt); }
  if (prog.rod) row('<small>Jak łowić: stań na brzegu lub pomoście przodem do wody i wciśnij E (zarzucasz). Kiedy spławik zanurkuje – szybko E, a potem klikaj E, aż ryba wyjdzie z wody. Nie ruszaj się, jak łowisz. Nocą biorą sumy.</small>');
  if (prog.fish.length) {
    const tot = prog.fish.reduce((a, f) => a + fishPrice(FISH[f.i], f.w), 0);
    const r = row('<div><b></b><small>Pan Zbyszek skupuje wszystko, nawet kalosze.</small></div>'); r.querySelector('b').textContent = 'W siatce: ' + prog.fish.length + (prog.fish.length === 1 ? ' sztuka' : ' sztuk');
    const bt = document.createElement('button'); bt.textContent = 'Sprzedaj wszystko · +' + fmt(tot); bt.onclick = () => sellFish(-1); r.append(bt);
    prog.fish.forEach((f, i) => { const s = FISH[f.i], r = document.createElement('div'); r.className = 'srow'; r.style.gap = '10px';
      const l = document.createElement('div'); l.style.flex = '1'; l.innerHTML = '<b></b><small></small>'; l.querySelector('b').textContent = s.n; l.querySelector('small').textContent = s.junk ? 'śmieć z dna' : f.w.toFixed(2).replace('.', ',') + ' kg';
      const bt = document.createElement('button'); bt.textContent = 'Sprzedaj · +' + fmt(fishPrice(s, f.w)); bt.onclick = () => sellFish(i);
      r.append(fishThumb(s), l, bt); el.append(r); });
  }
  if (prog.spin) row('<small>Spinning: na stanowisku na południowym brzegu E – rzut, klikaj E – prowadzisz przynętę. Kiedy drapieżnik uderzy – szybko E i holuj.</small>');
  if (!prog.fish.length && prog.rod) row('<small>Siatka pusta. Do wody!</small>');
  const atlas = document.createElement('div'); atlas.className = 'srow'; atlas.style.cssText = 'flex-wrap:wrap;gap:6px;justify-content:center';
  const tl = document.createElement('div'); tl.style.cssText = 'width:100%;text-align:center'; tl.innerHTML = '<b>Atlas ryb jeziora</b><small style="display:block">Rekordy twoich połowów. Szare – jeszcze nie złowione.</small>'; atlas.append(tl);
  for (const s of FISH) { if (s.junk) continue; const rec = prog.fishLog?.[s.n], b = document.createElement('div'); b.style.cssText = 'width:96px;text-align:center;font-size:12px;line-height:1.2';
    const c = fishThumb(s, 96, 44); if (!rec) c.style.filter = 'grayscale(1) brightness(.45)'; b.append(c); const t = document.createElement('div'); t.textContent = rec ? s.n + ' · ' + rec.toFixed(2).replace('.', ',') + ' kg' : '???'; b.append(t); atlas.append(b); }
  el.append(atlas);
}
function sellFish(i) {
  const list = i < 0 ? prog.fish.splice(0) : prog.fish.splice(i, 1); let sum = 0;
  for (const f of list) sum += fishPrice(FISH[f.i], f.w);
  if (sum) addScore(sum, LAKE.counter.x, LAKE.counter.y, 'Ryby'); beep(990, 0.08); saveProgress(); renderFishShop();
}
function drawLakeGround(vis) {
  const J = LAKE.jetty; if (!vis([LAKE.x - 70, LAKE.y - 60, LAKE.x + 70, LAKE.y + 60])) return;
  const now = performance.now() / 1000;
  if (GROUND !== 2) for (let i = 0; i < 5; i++) {      // rings where fish rise
    const ph = (now * 0.23 + i * 0.37) % 1, k = Math.floor(now * 0.23 + i * 0.37) * 7 + i * 13, a = (k * 2.39) % 6.28, r = ((k * 0.618) % 1) * 0.75;
    const x = LAKE.x + Math.cos(a) * LAKE.R(a) * r * LAKE.sx, y = LAKE.y + Math.sin(a) * LAKE.R(a) * r;
    ctx.strokeStyle = `rgba(230,245,255,${0.5 * (1 - ph)})`; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.ellipse(x, y, 0.3 + ph * 2.2, 0.2 + ph * 1.6, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(J.x0 + 0.3, J.y0 + 0.4, J.x1 - J.x0, J.y1 - J.y0);
  ctx.fillStyle = '#9a7448'; ctx.fillRect(J.x0, J.y0, J.x1 - J.x0, J.y1 - J.y0);
  ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 0.06;
  for (let y = J.y0 + 0.45; y < J.y1; y += 0.45) { ctx.beginPath(); ctx.moveTo(J.x0, y); ctx.lineTo(J.x1, y); ctx.stroke(); }
  ctx.fillStyle = '#5a3f22'; for (let y = J.y0 + 1; y < J.y1; y += 3) for (const x of [J.x0 - 0.1, J.x1 + 0.1]) { ctx.beginPath(); ctx.arc(x, y, 0.16, 0, 7); ctx.fill(); }
  const Q = LAKE.plat; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(Q.x0 + 0.3, Q.y0 + 0.4, Q.x1 - Q.x0, Q.y1 - Q.y0);
  ctx.fillStyle = '#8a6440'; ctx.fillRect(Q.x0, Q.y0, Q.x1 - Q.x0, Q.y1 - Q.y0); ctx.strokeStyle = 'rgba(60,40,20,.55)'; ctx.lineWidth = 0.06;
  for (let x = Q.x0 + 0.45; x < Q.x1; x += 0.45) { ctx.beginPath(); ctx.moveTo(x, Q.y0); ctx.lineTo(x, Q.y1); ctx.stroke(); }
  if (player.mode === 'foot' && prog.spin) { ctx.strokeStyle = 'rgba(255,176,32,.9)'; ctx.lineWidth = 0.16; ctx.setLineDash([0.6, 0.45]); ctx.lineDashOffset = -now;
    ctx.beginPath(); ctx.arc(LAKE.spinC.x, LAKE.spinC.y, 1.6, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  const o = LAKE.counter;
  if (player.mode === 'foot') { ctx.strokeStyle = 'rgba(95,211,255,.95)'; ctx.lineWidth = 0.18; ctx.setLineDash([0.6, 0.45]); ctx.lineDashOffset = -now;
    ctx.beginPath(); ctx.arc(o.x, o.y, 1.8 + Math.sin(now * 4) * 0.1, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
function rodTip() { const h = ped.h; return [ped.x + Math.cos(h) * 2.6, ped.y + Math.sin(h) * 2.6]; }
function drawLakeTop() {                             // 2D: the rod, the line and the float
  const F = fishing; if (!F.st || (G3 && G3.on)) return;
  const [tx, ty] = rodTip(), now = performance.now() / 1000;
  ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 0.09; ctx.beginPath(); ctx.moveTo(ped.x + Math.cos(ped.h) * 0.3, ped.y + Math.sin(ped.h) * 0.3); ctx.lineTo(tx, ty); ctx.stroke();
  if (F.st === 'cast') { const k = 1 - F.t / 0.6; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + (F.bx - tx) * k, ty + (F.by - ty) * k); ctx.stroke(); return; }
  let bx = F.bx, by = F.by; if (F.st === 'reel') { const k = Math.min(1, F.taps / F.need); bx += (tx - bx) * k * 0.8 + Math.sin(now * 20) * 0.3; by += (ty - by) * k * 0.8 + Math.cos(now * 17) * 0.3; }
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by); ctx.stroke();
  if (F.st === 'bite' || F.st === 'reel') { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.arc(bx, by, 0.5 + (now * 3 % 1) * 1.2, 0, 7); ctx.stroke(); }
  if (F.mode === 'spin') { ctx.fillStyle = '#e8eef2'; ctx.beginPath(); ctx.ellipse(bx, by, 0.18, 0.09, Math.atan2(ty - by, tx - bx), 0, 7); ctx.fill(); return; }
  const dip = F.st === 'bite' ? 0.5 + 0.5 * Math.sin(now * 25) : 1;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(bx, by, 0.2 * dip, Math.PI, 0); ctx.fill();
}
function drawFishHUD() {                             // screen space: the reeling meter
  const F = fishing; if (F.st !== 'reel') return;
  const w = Math.min(320, W * 0.6), x = (W - w) / 2, y = H * 0.7, k = Math.min(1, F.taps / F.need);
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.roundRect(x - 8, y - 30, w + 16, 52, 10); ctx.fill();
  ctx.fillStyle = '#e8e4da'; ctx.font = '15px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(isTouch ? 'Stukaj w przycisk akcji!' : 'Klikaj E!', W / 2, y - 10);
  ctx.fillStyle = '#23384a'; ctx.fillRect(x, y, w, 12); ctx.fillStyle = F.flash > 0 ? '#bff0ff' : '#5fd3ff'; ctx.fillRect(x, y, w * k, 12);
  ctx.fillStyle = '#ffcf1a'; ctx.fillRect(x, y + 14, w * Math.max(0, F.t / 7), 3);
}

// ---------------------------------------------------------------- creators' gift: type "milion" (or tap the score 7 times) = +1 000 000 pkt, as many times as you like
{ let typed = '', taps = 0, tapT = 0;
  const gift = () => { prog.milion = (prog.milion || 0) + 1; addScore(1000000, actor().x, actor().y, 'Prezent');
    banner('🎁 PREZENT OD TWÓRCÓW', '+1 000 000 pkt na zakupy. Wesołych Świąt!', 4, '#ffcf1a'); beep(880, 0.15); beep(1320, 0.2, 'sine', 0.05, 0.15); saveProgress(); };
  addEventListener('keydown', e => { if (e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-8); if (typed.endsWith('milion')) { typed = ''; gift(); } else if (bunkCode(typed)) typed = ''; });
  document.getElementById('score')?.addEventListener('pointerdown', () => { const n = performance.now(); taps = n - tapT < 600 ? taps + 1 : 1; tapT = n; if (taps >= 7) { taps = 0; gift(); } }); }
window.__game = {MB, mbSoldiers, MFC, openMFC, BUNK, bunkGuards, openVault, takeSR70, SKI, JUMP, GEAR, openSki, openJump, jumpStart, SLED, SLEDS, openSled, sledRide, takeTesla, TESLA_PRICE, openDealer, BM, openBM, bmTake, armyAir, wear, openWear, applyLook, OUTFITS, nearWear, nuke, nukeS, XMAS, isXTree, XCOL, P, PB, pb, startMission, booths, getMission: () => mission, riders, PLACE, boost, AIR, PSHAPE, airShop, openAirShop, takePlane, BP, rampAt, KART, kartRace, startKartRace, kNearest, LAKE, fishing, FISH, drawFishPic, onJetty, openFishShop, sfx, playSfx, mg, openMG, MGAMES, mgInp, call, offerCall, answerCall, dealer, buyCar, homeSpots, superC, sellHot, get buildings() { return buildings; }, streetOf, pkgs, RAMPS, ramp, blocks, copShots, NAMED, SET, openBig, openMenu, get pin() { return pin; }, set pin(v) { pin = v; }, get bigOn() { return bigOn; }, get menuOpen() { return menuOpen; }, onCarKill, startRamp, set wanted(v) { wanted = v; }, gunShop, buyArm, shootArm, bullets, cycleArm, get shotKey() { return shotKey; }, set shotKey(v) { shotKey = v; }, shopAction, riders, streetLabels: () => streetLabels, haunt, monsters, awaken, KINDS, spawnBonus, explode, get bonusVeh() { return bonusVeh; }, get jets() { return jets; }, makeCar, joy, drunks, get clock() { return clock; }, set clock(v) { clock = v; }, isNight, locals, balls, get zombie() { return zombie; }, cars, npcs, posts, pickups, police, addWanted, get wanted() { return wanted; }, damage, booths, prog, get mission() { return mission; }, startMission, PLACE, wrecks, get yard() { return yard; }, ped, player, keys, cam, respawn, toggleVehicle, G, get __labels() { return labels; }, K, CAR_COLORS, darkness, actor, fx, shells, nearestEnterable, missionTarget, drawGround3D, get P() { return P; }, get W() { return W; }, get H() { return H; }, get G3() { return G3; }, set G3(v) { G3 = v; }, get roads() { return roads; }, get pitches() { return pitches; }, TREE_DARK, TREE_LIGHT, get dt3() { return lastDt; }, ewa, get areas() { return areas; }, surfaceAt, collideCircle};
}
