/* Sea Dragon — a snake game on a tropical lagoon.
 * Plain JS, no dependencies. Records and settings are kept in localStorage.
 */
(() => {
  'use strict';

  // ================================================================ config
  const W = 3600, H = 2400;          // world size (world units)
  const EDGE = 60;                    // outer reef wall
  const SPACING = 10;                 // distance between body segments
  const START_LEN = 10;
  const TILE = 512;                   // background tile size (world units)
  const COMBO_WINDOW = 3, MAX_COMBO = 5;
  const BOOST_EVERY = 15;             // seconds of play per booster
  const BOOST_MAX = 3;                // boosters you can hold
  const BOOST_FUEL = 5;               // seconds of dive per booster
  // sea creatures unlock as you catch more fish
  const CREATURES = {
    star:    { unlock: 10, pts: 20,  name: 'Starfish',  color: '#ffd0a8', nightName: 'Seahorse',      nightColor: '#ffcf7a' },
    jelly:   { unlock: 20, pts: 50,  name: 'Jellyfish', color: '#ffc2e0', nightName: 'Glowing jelly', nightColor: '#7fe7ff' },
    octopus: { unlock: 50, pts: 100, name: 'Octopus',   color: '#e2c4ff', nightName: 'Squid',         nightColor: '#ff8fb8' },
  };
  const BIG_FISH_EVERY = 100;         // a big gold fish appears every 100 fish caught
  const BIG_FISH_PTS = 500;
  const isNight = () => !!store.data.settings.night;
  const creatureName = (t) => (isNight() ? CREATURES[t].nightName : CREATURES[t].name);
  const creatureColor = (t) => (isNight() ? CREATURES[t].nightColor : CREATURES[t].color);
  const STORE_KEY = 'seaDragon.records.v1';

  const DIFFS = {
    calm:  { label: 'Calm',  speed: 120, turn: 3.6, islands: 15, islets: 8,  boatSpeed: 0.85, fish: 24 },
    tides: { label: 'Tides', speed: 145, turn: 4.0, islands: 20, islets: 12, boatSpeed: 1,    fish: 22 },
    storm: { label: 'Storm', speed: 170, turn: 4.5, islands: 25, islets: 16, boatSpeed: 1.2,  fish: 20 },
  };

  // boats: the fleet is always 3 small, 2 medium and 1 big
  const BOAT_KINDS = {
    small:  { len: 32, wid: 12, speed: 64, turn: 1.7 },
    medium: { len: 50, wid: 16, speed: 44, turn: 1.0 },
    big:    { len: 84, wid: 24, speed: 30, turn: 0.55 },
  };
  const FLEET = ['small', 'small', 'small', 'medium', 'medium', 'big'];

  // 10 scale skins
  const SKINS = [
    { id: 'ember',    name: 'Ember',    base: '#ff6b3d', dark: '#b8391a', fin: '#ffd27a', pattern: 'scales' },
    { id: 'jade',     name: 'Jade',     base: '#2fbf71', dark: '#12693b', fin: '#f3e27a', pattern: 'scales' },
    { id: 'sapphire', name: 'Sapphire', base: '#3a78e6', dark: '#173c8a', fin: '#8fe6ff', pattern: 'scales' },
    { id: 'amethyst', name: 'Amethyst', base: '#9a6cf5', dark: '#4e2ba8', fin: '#ffc6f0', pattern: 'diamond' },
    { id: 'gold',     name: 'Gold',     base: '#f5bd22', dark: '#a86f05', fin: '#fff3c4', pattern: 'scales' },
    { id: 'obsidian', name: 'Obsidian', base: '#363b48', dark: '#0f1117', fin: '#ff5a3c', pattern: 'diamond' },
    { id: 'coral',    name: 'Coral',    base: '#ff7aa8', dark: '#b8335f', fin: '#fff1b8', pattern: 'spots' },
    { id: 'glacier',  name: 'Glacier',  base: '#e3f6ff', dark: '#6ea6c8', fin: '#7fd3ff', pattern: 'scales' },
    { id: 'venom',    name: 'Venom',    base: '#9be22d', dark: '#3f6b06', fin: '#2b2f3a', pattern: 'stripes' },
    { id: 'koi',      name: 'Koi',      base: '#fff4ea', dark: '#cdb8a6', fin: '#ff8a3d', pattern: 'koi', accent: '#ff7a2f' },
  ];
  const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

  const C = {
    sand: '#f4e4c1', shallow: '#6fe0d2', grass: '#3f9c44', eye: '#13212a',
    fish: '#ffd257', fishTail: '#f2a93b', gold: '#ffc21a', goldTail: '#e58a12',
    silhouette: 'rgba(3,40,54,0.55)',
  };

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrapAngle = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ================================================================ storage
  const store = {
    data: null,
    load() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { d = null; }
      if (!d || typeof d !== 'object') d = {};
      d.best = d.best || 0;
      d.bestByDiff = d.bestByDiff || {};
      d.bestLength = d.bestLength || 0;
      d.games = d.games || 0;
      d.totalFish = d.totalFish || 0;
      d.totalTime = d.totalTime || 0;
      d.history = Array.isArray(d.history) ? d.history : [];
      const old = d.settings || {};
      if (old.sound !== undefined && old.sfx === undefined) { old.sfx = old.sound; old.ambient = old.sound; }
      delete old.sound; delete old.name;
      d.settings = Object.assign({ sfx: true, ambient: true, night: false, diff: 'tides', skin: 'ember', speed: 1 }, old);
      if (![1, 2, 3].includes(d.settings.speed)) d.settings.speed = 1;
      if (!DIFFS[d.settings.diff]) d.settings.diff = 'tides';
      if (!SKINS.some((s) => s.id === d.settings.skin)) d.settings.skin = 'ember';
      this.data = d;
      return d;
    },
    save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); } catch (e) { /* private mode / full */ }
    },
    reset() {
      const settings = this.data.settings;
      try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
      this.load();
      this.data.settings = settings;
      this.save();
    },
  };

  // ================================================================ DOM
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d', { alpha: false });
  const mm = $('minimap');
  const mctx = mm.getContext('2d');
  const mmStatic = document.createElement('canvas');

  const isTouch = window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  document.body.classList.toggle('touch', isTouch);

  const el = {
    hud: $('hud'), score: $('score'), length: $('length'), levelLabel: $('levelLabel'), levelCount: $('levelCount'),
    levelBar: $('levelBar'), best: $('best'), combo: $('combo'), comboVal: $('comboVal'),
    fishCount: $('fishCount'), banner: $('banner'), stick: $('stick'), knob: $('stickKnob'),
    boostBtn: $('boostBtn'), boostRing: $('boostRing'), boostBadge: $('boostBadge'), boostBar: $('boostBar'), boostNext: $('boostNext'),
    boostCard: $('boostCard'), boostStatus: $('boostStatus'), skins: $('skins'),
    speedBtn: $('speedBtn'), speedLabel: $('speedLabel'),
    ambientToggle: $('ambientToggle'), sfxToggle: $('sfxToggle'), nightToggle: $('nightToggle'), skinName: $('skinName'),
    skinToggle: $('skinToggle'), skinPanel: $('skinPanel'), skinCurrent: $('skinCurrent'), skinToggleText: $('skinToggleText'),
  };
  const boostSlots = Array.from(document.querySelectorAll('#boostSlots i'));

  // ================================================================ state
  let dpr = 1, cssW = 0, cssH = 0, zoom = 1;
  const cam = { x: W / 2, y: H / 2 };
  let islands = [], islets = [], reefs = [], ripples = [], boats = [], edgeRocks = [];
  let nav = [], lighthouses = [], birds = [], crabs = [];
  let fish = [], creatures = [], pops = [], splashes = [];
  let state = 'menu';            // menu | playing | paused | dying | over
  let diffKey = 'tides', diff = DIFFS.tides;
  let skin = SKINS[0], sprites = null;
  let dragon = null;
  let score = 0, fishEaten = 0, creaturesEaten = 0, level = 1, levelProg = 0, levelNeed = 15;
  let combo = 1, comboTimer = 0, runTime = 0, speedMul = 1;
  let goldenTimer = 15, creatureTimer = 6, creaturesOn = false;
  let shake = 0, dyingTimer = 0, deathReason = 'land';
  // booster cells: each holds 0..1 of a dive; one cell recharges at a time
  let cells = [0, 0, 0], chargeIdx = -1, chargeT = 0, drainIdx = -1, boosting = false, sub = 0, bubbleTimer = 0, boostsUsed = 0;
  let clock = 0, hudTimer = 0, mmTimer = 0, bannerTimer = null, frameNo = 0;
  let needsRender = true;
  let nightK = 0;                // 0 = day, 1 = night (eased)

  // ================================================================ islands, islets, boats
  function makeIsland(rng, x, y, r, kind) {
    const rot = rng() * TAU;
    const bar = kind === 'bar';
    const is = {
      x, y, r, kind, rot,
      sx: bar ? 1.9 + rng() * 0.7 : 1 + rng() * 0.35,
      sy: bar ? 0.55 : 1,
      ph: [rng() * TAU, rng() * TAU, rng() * TAU],
      am: [0.07 + rng() * 0.08, 0.04 + rng() * 0.06, 0.02 + rng() * 0.03],
      cos: Math.cos(rot), sin: Math.sin(rot),
      wph: rng(),
    };
    is.bound = r * Math.max(is.sx, is.sy) * 1.35;
    return is;
  }
  function shapeR(is, a) {
    return is.r * (1 + is.am[0] * Math.sin(2 * a + is.ph[0]) + is.am[1] * Math.sin(3 * a + is.ph[1]) + is.am[2] * Math.sin(5 * a + is.ph[2]));
  }
  function islandRatio(is, px, py) {
    const dx = px - is.x, dy = py - is.y;
    const lx = (dx * is.cos + dy * is.sin) / is.sx;
    const ly = (-dx * is.sin + dy * is.cos) / is.sy;
    return Math.hypot(lx, ly) / shapeR(is, Math.atan2(ly, lx));
  }
  function localToWorld(is, a, k) {
    const rr = shapeR(is, a) * k;
    const lx = Math.cos(a) * rr * is.sx, ly = Math.sin(a) * rr * is.sy;
    return [is.x + lx * is.cos - ly * is.sin, is.y + lx * is.sin + ly * is.cos];
  }
  function buildOutline(is) {
    const N = Math.max(32, Math.min(80, Math.round(is.r * Math.max(is.sx, is.sy) / 3)));
    const o = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const p = localToWorld(is, (i / N) * TAU, 1);
      o[i * 2] = p[0]; o[i * 2 + 1] = p[1];
    }
    is.outline = o;
  }
  // outline scaled about the island centre: same as localToWorld at factor k
  function outlinePath(c, is, k) {
    const o = is.outline, cx = is.x, cy = is.y;
    c.beginPath();
    c.moveTo(cx + (o[0] - cx) * k, cy + (o[1] - cy) * k);
    for (let i = 2; i < o.length; i += 2) c.lineTo(cx + (o[i] - cx) * k, cy + (o[i + 1] - cy) * k);
    c.closePath();
  }

  function islandHit(px, py, k) {
    for (let i = 0; i < islands.length; i++) {
      const is = islands[i], br = is.bound * k;
      if (dist2(px, py, is.x, is.y) > br * br) continue;
      if (islandRatio(is, px, py) < k) return true;
    }
    return false;
  }
  function isletHit(px, py, pad) {
    for (let i = 0; i < islets.length; i++) {
      const it = islets[i], b = it.bound + pad;
      if (dist2(px, py, it.x, it.y) > b * b) continue;
      for (const r of it.rocks) { const rr = r.r + pad; if (dist2(px, py, r.x, r.y) < rr * rr) return true; }
    }
    return false;
  }
  function boatHit(px, py, pad) {
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      const half = b.len / 2 - b.wid / 2;
      const ca = Math.cos(b.a), sa = Math.sin(b.a);
      const dx = px - b.x, dy = py - b.y;
      const t = clamp(dx * ca + dy * sa, -half, half);
      const ex = dx - ca * t, ey = dy - sa * t;
      const rr = b.wid / 2 + pad;
      if (ex * ex + ey * ey < rr * rr) return true;
    }
    return false;
  }
  const inBounds = (x, y, pad) => x > EDGE + pad && x < W - EDGE - pad && y > EDGE + pad && y < H - EDGE - pad;
  const openWater = (x, y, k, pad) => inBounds(x, y, pad) && !islandHit(x, y, k) && !isletHit(x, y, pad) && !boatHit(x, y, pad);

  function newWorld(seed) {
    const rng = mulberry32(seed);
    const cx = W / 2, cy = H / 2;
    islands = []; islets = []; boats = [];

    // islands and sandbars
    for (let tries = 0; islands.length < diff.islands && tries < 2000; tries++) {
      const bar = rng() < 0.25;
      const r = bar ? 38 + rng() * 36 : 60 + rng() * 135;
      const x = EDGE + 90 + rng() * (W - 2 * EDGE - 180);
      const y = EDGE + 90 + rng() * (H - 2 * EDGE - 180);
      const is = makeIsland(rng, x, y, r, bar ? 'bar' : 'isle');
      if (Math.hypot(x - cx, y - cy) < is.bound + 260) continue;
      if (x - is.bound < EDGE + 50 || x + is.bound > W - EDGE - 50 || y - is.bound < EDGE + 50 || y + is.bound > H - EDGE - 50) continue;
      if (islands.some((o) => Math.hypot(x - o.x, y - o.y) < is.bound + o.bound + 80)) continue;
      islands.push(is);
    }
    for (const is of islands) {
      buildOutline(is);
      is.palms = [];
      const gk = is.kind === 'bar' ? 0.42 : 0.72;
      const area = Math.PI * Math.pow(is.r * gk, 2) * is.sx * is.sy;
      const n = Math.min(44, Math.round(area / (is.kind === 'bar' ? 900 : 780)));
      for (let i = 0; i < n; i++) {
        const p = localToWorld(is, rng() * TAU, Math.sqrt(rng()) * gk * 0.85);
        is.palms.push({ x: p[0], y: p[1], s: 0.75 + rng() * 0.5, rot: rng() * TAU });
      }
      is.rocks = [];
      const nr = is.kind === 'bar' ? 3 + Math.floor(rng() * 3) : Math.floor(rng() * 3);
      const ra = rng() * TAU;
      for (let i = 0; i < nr; i++) {
        const p = localToWorld(is, ra + (rng() - 0.5) * 0.6, 0.82 + rng() * 0.12);
        is.rocks.push({ x: p[0], y: p[1], r: 3 + rng() * 4 });
      }
    }

    // fireflies that drift around each island at night
    for (const is of islands) {
      is.flies = [];
      const nf = clamp(Math.round((is.r * Math.max(is.sx, 1)) / 13), 5, 16);
      for (let i = 0; i < nf; i++) {
        is.flies.push({ a: rng() * TAU, k: 0.8 + rng() * 0.65, sp: (0.04 + rng() * 0.1) * (rng() < 0.5 ? -1 : 1), ph: rng() * TAU, f: 0.5 + rng() * 1.1 });
      }
    }

    // rocky islets: little clusters of bare rock
    for (let tries = 0; islets.length < diff.islets && tries < 1500; tries++) {
      const x = EDGE + 80 + rng() * (W - 2 * EDGE - 160);
      const y = EDGE + 80 + rng() * (H - 2 * EDGE - 160);
      const n = 2 + Math.floor(rng() * 5);
      const rocks = [];
      let bound = 0;
      for (let i = 0; i < n; i++) {
        const a = rng() * TAU, d = i === 0 ? 0 : 10 + rng() * 22;
        const r = i === 0 ? 14 + rng() * 10 : 6 + rng() * 11;
        rocks.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r, ph: rng() });
        bound = Math.max(bound, d + r);
      }
      if (Math.hypot(x - cx, y - cy) < bound + 260) continue;
      if (islands.some((o) => Math.hypot(x - o.x, y - o.y) < bound + o.bound + 90)) continue;
      if (islets.some((o) => Math.hypot(x - o.x, y - o.y) < bound + o.bound + 110)) continue;
      islets.push({ x, y, rocks, bound });
    }

    // sea routes, lighthouses, the boat fleet, birds and crabs
    buildNav();
    lighthouses = pickLighthouses(rng);
    for (const lh of lighthouses) lh.island.palms = lh.island.palms.filter((pm) => Math.hypot(pm.x - lh.x, pm.y - lh.y) > 42);
    for (const kind of FLEET) { const bt = makeBoat(kind, rng); if (bt) boats.push(bt); }
    birds = [];
    for (let i = 0; i < 7 && islands.length > 1; i++) {
      const home = islands[Math.floor(rng() * islands.length)];
      birds.push({ x: home.x + (rng() - 0.5) * 80, y: home.y + (rng() - 0.5) * 80, a: rng() * TAU, to: home, circling: 2 + rng() * 5, orbit: rng() < 0.5 ? 1 : -1, flap: rng() * TAU, size: 0.8 + rng() * 0.5 });
    }
    crabs = [];
    for (const is of islands) {
      if (is.kind !== 'isle' || rng() < 0.3) continue;
      const n = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        const shy = rng() < 0.65;
        crabs.push({ is, ang: rng() * TAU, shy, e: shy ? 0 : 1, ph: rng() * TAU, moving: 0, size: 0.85 + rng() * 0.4 });
      }
    }

    // decorations
    reefs = [];
    for (let i = 0; i < 90; i++) {
      const x = EDGE + rng() * (W - 2 * EDGE), y = EDGE + rng() * (H - 2 * EDGE);
      if (islandHit(x, y, 1.35)) continue;
      reefs.push({ x, y, r: 22 + rng() * 52, p: rng() * TAU, q: rng() * TAU });
    }
    ripples = [];
    for (let i = 0; i < 260; i++) {
      const x = EDGE + rng() * (W - 2 * EDGE), y = EDGE + rng() * (H - 2 * EDGE);
      if (islandHit(x, y, 1.3)) continue;
      ripples.push({ x, y, ph: rng() * TAU, s: 0.7 + rng() * 0.7 });
    }
    edgeRocks = [];
    const er = mulberry32(seed ^ 0x5eed);
    for (let x = 10; x < W; x += 22 + er() * 10) {
      edgeRocks.push({ x, y: EDGE - 10 + er() * 6, r: 7 + er() * 9 });
      edgeRocks.push({ x, y: H - EDGE + 10 - er() * 6, r: 7 + er() * 9 });
    }
    for (let y = EDGE; y < H - EDGE; y += 22 + er() * 10) {
      edgeRocks.push({ x: EDGE - 10 + er() * 6, y, r: 7 + er() * 9 });
      edgeRocks.push({ x: W - EDGE + 10 - er() * 6, y, r: 7 + er() * 9 });
    }

    clearTiles();
    renderMinimapStatic();
    needsRender = true;
  }

  // ---------------------------------------------------------------- sea routes
  // waypoints ring every island; boats travel along clear straight hops between them
  function segClear(ax, ay, bx, by, pad) {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 22));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (!inBounds(x, y, 40) || islandHit(x, y, 1.3) || isletHit(x, y, pad)) return false;
    }
    return true;
  }
  function buildNav() {
    nav = [];
    islands.forEach((is, idx) => {
      is.nodes = [];
      for (let i = 0; i < 8; i++) {
        const p = localToWorld(is, (i / 8) * TAU, 1.75);
        if (inBounds(p[0], p[1], 50) && !islandHit(p[0], p[1], 1.35) && !isletHit(p[0], p[1], 30)) { is.nodes.push(nav.length); nav.push({ x: p[0], y: p[1], is: idx, nb: [] }); }
      }
    });
    for (let y = EDGE + 200; y < H - EDGE - 100; y += 400) {
      for (let x = EDGE + 200; x < W - EDGE - 100; x += 400) {
        if (!islandHit(x, y, 1.6) && !isletHit(x, y, 60)) nav.push({ x, y, is: -1, nb: [] });
      }
    }
    for (let i = 0; i < nav.length; i++) {
      for (let j = i + 1; j < nav.length; j++) {
        const na = nav[i], nb = nav[j], d = Math.hypot(na.x - nb.x, na.y - nb.y);
        if (d > 520 || !segClear(na.x, na.y, nb.x, nb.y, 30)) continue;
        na.nb.push({ j, d }); nb.nb.push({ j: i, d });
      }
    }
  }
  // shortest route with a little randomness, so boats don't all take the same lane
  function route(from, to) {
    const n = nav.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    dist[from] = 0;
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0 || u === to) break;
      done[u] = 1;
      for (const e of nav[u].nb) {
        const nd = dist[u] + e.d * (0.8 + Math.random() * 0.5);
        if (nd < dist[e.j]) { dist[e.j] = nd; prev[e.j] = u; }
      }
    }
    if (!isFinite(dist[to])) return null;
    const path = [];
    for (let v = to; v !== -1; v = prev[v]) path.unshift(v);
    return path;
  }
  function pickLighthouses(rng) {
    const big = islands.filter((is) => is.kind === 'isle' && is.r > 75 && is.nodes.length);
    if (big.length < 2) return [];
    let pair = null, bd = -1;
    for (const ia of big) for (const ib of big) {
      if (ia === ib) continue;
      const d = Math.hypot(ia.x - ib.x, ia.y - ib.y);
      if (d > bd) { bd = d; pair = [ia, ib]; }
    }
    return pair.map((is) => {
      const p = localToWorld(is, rng() * TAU, 0.86);
      return { island: is, x: p[0], y: p[1], ph: rng() * TAU };
    });
  }

  // ---------------------------------------------------------------- boats
  const HULLS = ['#ffffff', '#ffffff', '#ffe9c7', '#e9f4ff'];
  const STRIPES = ['#e0541f', '#2f6fdb', '#2fbf71', '#9a6cf5', '#f5bd22'];
  function makeBoat(kind, rng) {
    const K = BOAT_KINDS[kind];
    for (let t = 0; t < 80; t++) {
      const is = kind === 'big' && lighthouses.length ? lighthouses[0].island : islands[Math.floor(rng() * islands.length)];
      if (!is || !is.nodes.length) continue;
      const ni = is.nodes[Math.floor(rng() * is.nodes.length)], nd = nav[ni];
      if (Math.hypot(nd.x - W / 2, nd.y - H / 2) < 450) continue;
      if (boats.some((o) => Math.hypot(o.x - nd.x, o.y - nd.y) < 120)) continue;
      const bt = {
        kind, len: K.len, wid: K.wid, turn: K.turn, speed: K.speed * diff.boatSpeed * (0.85 + rng() * 0.3),
        x: nd.x, y: nd.y, a: rng() * TAU, v: 0, node: ni, dest: ni, path: [], wait: rng() * 3, leg: 1,
        hull: HULLS[Math.floor(rng() * HULLS.length)], stripe: STRIPES[Math.floor(rng() * STRIPES.length)],
        funnel: STRIPES[Math.floor(rng() * STRIPES.length)],
      };
      return bt;
    }
    return null;
  }
  function planBoat(bt) {
    let stops;
    const cur = nav[bt.node] ? nav[bt.node].is : -1;
    if (bt.kind === 'big' && lighthouses.length === 2) {
      // lighthouse to lighthouse, wandering past one or two other islands
      const target = lighthouses[bt.leg % 2].island;
      const others = islands.filter((is) => is.nodes.length && is !== target && islands.indexOf(is) !== cur);
      stops = [];
      const n = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n && others.length; i++) stops.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
      stops.push(target);
    } else {
      const others = islands.filter((is, i) => is.nodes.length && i !== cur);
      if (!others.length) return;
      stops = [others[Math.floor(Math.random() * others.length)]];
    }
    let at = bt.node, path = [];
    for (const is of stops) {
      const free = is.nodes.filter((n) => !boats.some((o) => o !== bt && o.dest === n));
      const pool = free.length ? free : is.nodes;
      const tgt = pool[Math.floor(Math.random() * pool.length)];
      const r = route(at, tgt);
      if (!r) continue;
      path = path.concat(path.length ? r.slice(1) : r);
      at = tgt;
    }
    bt.path = path.slice(1).map((i) => nav[i]);
    bt.dest = at;
    if (!bt.path.length) bt.wait = 2;
  }
  function moveBoat(bt, dt) {
    if (bt.wait > 0) {
      bt.wait -= dt;
      bt.v = Math.max(0, bt.v - bt.speed * dt);
      bt.x += Math.cos(bt.a) * bt.v * dt; bt.y += Math.sin(bt.a) * bt.v * dt;
      if (bt.wait <= 0) planBoat(bt);
      return;
    }
    if (!bt.path.length) {
      bt.node = bt.dest;
      bt.wait = 2 + Math.random() * 4;
      if (bt.kind === 'big') bt.leg += 1;
      return;
    }
    const wp = bt.path[0];
    const da = wrapAngle(Math.atan2(wp.y - bt.y, wp.x - bt.x) - bt.a);
    bt.a = wrapAngle(bt.a + clamp(da, -bt.turn * dt, bt.turn * dt));
    const want = bt.speed * (0.4 + 0.6 * Math.max(0, Math.cos(da)));
    bt.v += (want - bt.v) * Math.min(1, dt * 1.5);
    bt.x += Math.cos(bt.a) * bt.v * dt; bt.y += Math.sin(bt.a) * bt.v * dt;
    if (Math.hypot(wp.x - bt.x, wp.y - bt.y) < 24 + bt.len * 0.35) bt.path.shift();
  }

  // boats never overlap: the one behind eases off, and any overlap is pushed apart
  function hullPoint(b, t) { const h = b.len / 2 - b.wid / 2; return [b.x + Math.cos(b.a) * h * t, b.y + Math.sin(b.a) * h * t]; }
  function separateBoats(dt) {
    for (let i = 0; i < boats.length; i++) {
      for (let j = i + 1; j < boats.length; j++) {
        const A = boats[i], B = boats[j];
        const far = (A.len + B.len) / 2 + 40;
        if (Math.abs(A.x - B.x) > far || Math.abs(A.y - B.y) > far) continue;
        let best = Infinity, pa = null, pb = null;
        for (const ta of [-1, 0, 1]) for (const tb of [-1, 0, 1]) {
          const qa = hullPoint(A, ta), qb = hullPoint(B, tb);
          const d = Math.hypot(qa[0] - qb[0], qa[1] - qb[1]);
          if (d < best) { best = d; pa = qa; pb = qb; }
        }
        const clear = (A.wid + B.wid) / 2 + 10;
        // the boat that has the other ahead of it slows down
        for (const [me, other] of [[A, B], [B, A]]) {
          const dx = other.x - me.x, dy = other.y - me.y, L = Math.hypot(dx, dy) || 1;
          const ahead = (dx * Math.cos(me.a) + dy * Math.sin(me.a)) / L;
          if (ahead > 0.3 && best < clear + 30) me.v *= Math.exp(-dt * 4);
        }
        if (best < clear) {
          const nx = (pa[0] - pb[0]) / (best || 1), ny = (pa[1] - pb[1]) / (best || 1);
          const push = clear - best, wa = B.len / (A.len + B.len), wb = 1 - wa;
          A.x += nx * push * wa; A.y += ny * push * wa;
          B.x -= nx * push * wb; B.y -= ny * push * wb;
        }
      }
    }
  }

  // ---------------------------------------------------------------- birds + crabs
  function updateBirds(dt) {
    for (const bd of birds) {
      bd.flap += dt * (bd.circling > 0 ? 7 : 11);
      if (bd.circling > 0) {
        bd.circling -= dt;
        const r = Math.max(50, bd.to.r * 0.8);
        bd.a += bd.orbit * (62 / r) * dt;
        bd.x += Math.cos(bd.a) * 62 * dt; bd.y += Math.sin(bd.a) * 62 * dt;
        // drift back towards the island centre so the circle stays over it
        bd.x += (bd.to.x - bd.x) * 0.15 * dt; bd.y += (bd.to.y - bd.y) * 0.15 * dt;
        if (bd.circling <= 0) {
          const others = islands.filter((is) => is !== bd.to);
          bd.to = others[Math.floor(Math.random() * others.length)] || bd.to;
        }
      } else {
        const want = Math.atan2(bd.to.y - bd.y, bd.to.x - bd.x) + Math.sin(clock * 0.8 + bd.flap * 0.05) * 0.25;
        bd.a = wrapAngle(bd.a + clamp(wrapAngle(want - bd.a), -1.6 * dt, 1.6 * dt));
        bd.x += Math.cos(bd.a) * 85 * dt; bd.y += Math.sin(bd.a) * 85 * dt;
        if (Math.hypot(bd.to.x - bd.x, bd.to.y - bd.y) < Math.max(60, bd.to.r * 0.7)) { bd.circling = 4 + Math.random() * 7; bd.orbit = Math.random() < 0.5 ? 1 : -1; }
      }
    }
  }
  const crabPos = (cb) => localToWorld(cb.is, cb.ang, cb.shy ? 1.22 - 0.34 * cb.e : 0.9 + 0.04 * Math.sin(clock * 0.4 + cb.ph));
  function updateCrabs(dt) {
    for (const cb of crabs) {
      if (cb.shy) {
        const p = crabPos(cb);
        const near = dragon && dist2(dragon.x, dragon.y, p[0], p[1]) < 280 * 280;
        const target = near ? 1 : 0;
        const step = clamp(target - cb.e, -0.55 * dt, 0.55 * dt);
        cb.e += step;
        cb.moving = Math.abs(step) > 0.0001 ? 1 : Math.max(0, cb.moving - dt * 3);
      } else {
        const s = Math.sin(clock * 0.35 + cb.ph);
        cb.ang += s * 0.025 * dt;
        cb.moving = Math.abs(s) > 0.6 ? 1 : Math.max(0, cb.moving - dt * 3);
      }
    }
  }

  // ================================================================ background tiles
  // The static world (ocean, reefs, islands, palms, rocks) is drawn into 512-unit
  // tiles on demand and cached, so a large map never needs one huge canvas.
  const tiles = new Map();
  let tileScale = 1, maxTiles = 30;
  const NTX = Math.ceil(W / TILE), NTY = Math.ceil(H / TILE);
  function clearTiles() { tiles.clear(); }

  function getTile(tx, ty) {
    const key = tx + ty * 64;
    let t = tiles.get(key);
    if (!t) {
      const c = document.createElement('canvas');
      c.width = c.height = Math.ceil((TILE + 2) * tileScale);
      renderTile(c, tx, ty);
      t = { c, used: frameNo };
      tiles.set(key, t);
      if (tiles.size > maxTiles) evictTile();
    }
    t.used = frameNo;
    return t.c;
  }
  function evictTile() {
    let oldK = null, oldU = Infinity;
    for (const [k, t] of tiles) if (t.used < oldU) { oldU = t.used; oldK = k; }
    if (oldK !== null && oldU < frameNo) tiles.delete(oldK);
  }

  function drawPalm(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#3a9a40' : '#2e8a39';
      c.beginPath(); c.ellipse(14, 0, 15, 4.5, 0, 0, TAU); c.fill();
      c.rotate(TAU / 5);
    }
    c.fillStyle = '#67bd4e';
    for (let i = 0; i < 3; i++) { c.rotate(2.1); c.beginPath(); c.ellipse(10, 0, 10, 3, 0, 0, TAU); c.fill(); }
    c.fillStyle = '#6b4a2a'; c.beginPath(); c.arc(0, 0, 3.2, 0, TAU); c.fill();
    c.restore();
  }
  function palmShadowPath(c, x, y, s, rot) {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * TAU) / 5;
      const cx = x + Math.cos(a) * 14 * s, cy = y + Math.sin(a) * 14 * s;
      c.moveTo(cx + Math.cos(a) * 15 * s, cy + Math.sin(a) * 15 * s);
      c.ellipse(cx, cy, 15 * s, 4.5 * s, a, 0, TAU);
    }
  }
  function drawRock(c, x, y, r, light) {
    c.fillStyle = 'rgba(4,58,68,0.3)'; c.beginPath(); c.arc(x + r * 0.25, y + r * 0.35, r, 0, TAU); c.fill();
    c.fillStyle = light ? '#6f6a63' : '#35575c'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = light ? '#8e887f' : '#4f7478'; c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.6, 0, TAU); c.fill();
  }

  function renderTile(cv, tx, ty) {
    const c = cv.getContext('2d');
    const x0 = tx * TILE - 1, y0 = ty * TILE - 1, x1 = x0 + TILE + 2, y1 = y0 + TILE + 2;
    const s = cv.width / (TILE + 2);
    c.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    const hit = (x, y, r) => x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1;

    const g = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, Math.hypot(W, H) * 0.55);
    g.addColorStop(0, '#2ec6c1'); g.addColorStop(0.55, '#1aa6ad'); g.addColorStop(1, '#0c6c85');
    c.fillStyle = g; c.fillRect(x0, y0, TILE + 2, TILE + 2);

    c.fillStyle = 'rgba(11,103,114,0.26)';
    for (const r of reefs) {
      if (!hit(r.x, r.y, r.r * 1.4)) continue;
      c.beginPath();
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * TAU;
        const rr = r.r * (1 + 0.25 * Math.sin(3 * a + r.p) + 0.12 * Math.sin(5 * a + r.q));
        const px = r.x + Math.cos(a) * rr, py = r.y + Math.sin(a) * rr * 0.8;
        if (k) c.lineTo(px, py); else c.moveTo(px, py);
      }
      c.fill();
    }

    // outer reef wall
    if (x0 < EDGE || y0 < EDGE || x1 > W - EDGE || y1 > H - EDGE) {
      c.fillStyle = 'rgba(5,52,66,0.6)';
      c.fillRect(-10, -10, W + 20, EDGE + 10); c.fillRect(-10, H - EDGE, W + 20, EDGE + 10);
      c.fillRect(-10, EDGE, EDGE + 10, H - 2 * EDGE); c.fillRect(W - EDGE, EDGE, EDGE + 10, H - 2 * EDGE);
      for (const r of edgeRocks) if (hit(r.x, r.y, r.r + 4)) drawRock(c, r.x, r.y, r.r, false);
    }

    const near = islands.filter((is) => hit(is.x, is.y, is.bound * 1.6));
    const nearIslets = islets.filter((it) => hit(it.x, it.y, it.bound * 2.2 + 10));

    // shallows (islands, then islets), then beaches: layered so rings never cover a neighbour's beach
    c.fillStyle = 'rgba(120,230,215,0.30)';
    for (const is of near) { outlinePath(c, is, 1.5); c.fill(); }
    for (const it of nearIslets) { c.beginPath(); for (const r of it.rocks) { c.moveTo(r.x + r.r * 2.2, r.y); c.arc(r.x, r.y, r.r * 2.2, 0, TAU); } c.fill(); }
    c.fillStyle = C.shallow;
    for (const is of near) { outlinePath(c, is, 1.27); c.fill(); }
    c.fillStyle = 'rgba(111,224,210,0.85)';
    for (const it of nearIslets) { c.beginPath(); for (const r of it.rocks) { c.moveTo(r.x + r.r * 1.6, r.y); c.arc(r.x, r.y, r.r * 1.6, 0, TAU); } c.fill(); }
    c.fillStyle = C.sand;
    for (const is of near) { outlinePath(c, is, 1); c.fill(); }
    c.strokeStyle = 'rgba(200,170,120,0.45)'; c.lineWidth = 2;
    for (const is of near) { outlinePath(c, is, 1); c.stroke(); }

    for (const is of near) {
      for (const r of is.rocks) { c.fillStyle = '#7b6a5a'; c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.fill(); }
      if (is.kind === 'bar' && is.r < 50) continue;
      const gk = is.kind === 'bar' ? 0.42 : 0.74;
      c.save(); c.translate(5, 6); outlinePath(c, is, gk); c.fillStyle = 'rgba(30,90,40,0.35)'; c.fill(); c.restore();
      outlinePath(c, is, gk); c.fillStyle = C.grass; c.fill();
    }
    c.fillStyle = 'rgba(16,70,40,0.32)';
    c.beginPath();
    for (const is of near) for (const p of is.palms) palmShadowPath(c, p.x + 7, p.y + 9, p.s, p.rot);
    c.fill();
    for (const is of near) for (const p of is.palms) drawPalm(c, p.x, p.y, p.s, p.rot);

    for (const it of nearIslets) for (const r of it.rocks) drawRock(c, r.x, r.y, r.r, true);
  }

  // ================================================================ minimap
  function setupMinimap() {
    const w = Math.max(60, Math.round(mm.getBoundingClientRect().width || 180));
    const h = Math.round((w * H) / W);
    mm.style.height = h + 'px';
    mm.width = Math.round(w * dpr); mm.height = Math.round(h * dpr);
    mmStatic.width = mm.width; mmStatic.height = mm.height;
    renderMinimapStatic();
  }
  function renderMinimapStatic() {
    if (!mmStatic.width) return;
    const c = mmStatic.getContext('2d');
    const k = mmStatic.width / W;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#1aa3a8'; c.fillRect(0, 0, mmStatic.width, mmStatic.height);
    c.setTransform(k, 0, 0, k, 0, 0);
    c.fillStyle = 'rgba(5,52,66,0.7)';
    c.fillRect(0, 0, W, EDGE); c.fillRect(0, H - EDGE, W, EDGE); c.fillRect(0, 0, EDGE, H); c.fillRect(W - EDGE, 0, EDGE, H);
    c.fillStyle = 'rgba(111,224,210,0.6)';
    for (const is of islands) { outlinePath(c, is, 1.27); c.fill(); }
    c.fillStyle = C.sand;
    for (const is of islands) { outlinePath(c, is, 1); c.fill(); }
    c.fillStyle = '#6f6a63';
    for (const it of islets) { c.beginPath(); c.arc(it.x, it.y, Math.max(it.bound, 22), 0, TAU); c.fill(); }
    for (const lh of lighthouses) {
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(lh.x, lh.y, 34, 0, TAU); c.fill();
      c.fillStyle = '#e0541f'; c.beginPath(); c.arc(lh.x, lh.y, 18, 0, TAU); c.fill();
    }
  }
  function drawMinimap() {
    if (!mm.width) return;
    const k = mm.width / W;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.drawImage(mmStatic, 0, 0);
    mctx.setTransform(k, 0, 0, k, 0, 0);
    const u = (1 / k) * dpr;
    const vw = cssW / zoom, vh = cssH / zoom;
    mctx.strokeStyle = 'rgba(255,255,255,0.55)'; mctx.lineWidth = u;
    mctx.setLineDash([3 * u, 3 * u]);
    mctx.strokeRect(cam.x - vw / 2, cam.y - vh / 2, vw, vh);
    mctx.setLineDash([]);
    mctx.fillStyle = '#ffffff';
    for (const b of boats) { mctx.beginPath(); mctx.arc(b.x, b.y, (b.kind === 'big' ? 4.5 : b.kind === 'medium' ? 3.2 : 2.4) * u, 0, TAU); mctx.fill(); }
    for (const f of fish) {
      mctx.fillStyle = f.golden || f.big ? C.gold : C.fish;
      mctx.beginPath(); mctx.arc(f.x, f.y, (f.big ? 5.5 : f.golden ? 3.4 : 2.2) * u, 0, TAU); mctx.fill();
    }
    mctx.fillStyle = '#ff9ad0';
    for (const cr of creatures) { mctx.beginPath(); mctx.arc(cr.x, cr.y, 2.8 * u, 0, TAU); mctx.fill(); }
    if (dragon) {
      const s = dragon.segs, n = s.length / 2;
      mctx.strokeStyle = skin.base; mctx.lineWidth = 3 * u; mctx.lineCap = 'round'; mctx.lineJoin = 'round';
      mctx.beginPath(); mctx.moveTo(s[0], s[1]);
      for (let i = 3; i < n; i += 3) mctx.lineTo(s[i * 2], s[i * 2 + 1]);
      mctx.stroke();
      mctx.fillStyle = skin.base; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.3 * u;
      mctx.beginPath(); mctx.arc(s[0], s[1], 3.6 * u, 0, TAU); mctx.fill(); mctx.stroke();
    }
  }

  // ================================================================ skins (scale textures)
  const SPR = 64, SPR_R = 28;
  function makeSegSprite(sk, variant) {
    const c = document.createElement('canvas');
    c.width = c.height = SPR;
    const g = c.getContext('2d');
    g.translate(SPR / 2, SPR / 2);
    g.beginPath(); g.arc(0, 0, SPR_R, 0, TAU);
    g.fillStyle = sk.base; g.fill();
    g.save(); g.clip();
    const rng = mulberry32(variant * 97 + sk.id.length * 13);
    const scales = (alpha) => {
      g.strokeStyle = sk.dark; g.lineWidth = 2.2; g.globalAlpha = alpha;
      for (let row = -4; row <= 4; row++) {
        const y = row * 8, off = row & 1 ? 6 : 0;
        for (let x = -40 + off; x <= 40; x += 12) { g.beginPath(); g.arc(x, y, 7, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); }
      }
      g.globalAlpha = 1;
    };
    if (sk.pattern === 'scales') scales(0.55);
    if (sk.pattern === 'diamond') {
      g.strokeStyle = sk.dark; g.lineWidth = 2; g.globalAlpha = 0.6;
      for (let k = -60; k <= 60; k += 11) {
        g.beginPath(); g.moveTo(k - 40, -40); g.lineTo(k + 40, 40); g.stroke();
        g.beginPath(); g.moveTo(k - 40, 40); g.lineTo(k + 40, -40); g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (sk.pattern === 'spots') {
      scales(0.3);
      g.fillStyle = sk.dark; g.globalAlpha = 0.65;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((rng() - 0.5) * 44, (rng() - 0.5) * 44, 3 + rng() * 4, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }
    if (sk.pattern === 'stripes') {
      scales(0.35);
      if (variant % 2 === 0) { g.fillStyle = sk.dark; g.globalAlpha = 0.85; g.fillRect(-6, -SPR_R, 12, SPR_R * 2); g.globalAlpha = 1; }
    }
    if (sk.pattern === 'koi') {
      scales(0.35);
      g.fillStyle = sk.accent;
      const n = variant % 3 === 0 ? 0 : 1 + (variant % 2);
      for (let i = 0; i < n; i++) {
        g.beginPath();
        g.ellipse((rng() - 0.5) * 30, (rng() - 0.5) * 34, 12 + rng() * 10, 9 + rng() * 8, rng() * 3, 0, TAU);
        g.fill();
      }
    }
    // spine ridge + rim shading (rotation-symmetric, light is added per frame)
    g.fillStyle = sk.dark; g.globalAlpha = 0.45;
    g.beginPath(); g.ellipse(0, 0, 13, 2.6, 0, 0, TAU); g.fill();
    g.globalAlpha = 1;
    const rim = g.createRadialGradient(0, 0, SPR_R * 0.55, 0, 0, SPR_R);
    rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(0,0,0,0.28)');
    g.fillStyle = rim; g.fillRect(-SPR_R, -SPR_R, SPR_R * 2, SPR_R * 2);
    g.restore();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,0,0,0.2)';
    g.beginPath(); g.arc(0, 0, SPR_R - 0.75, 0, TAU); g.stroke();
    return c;
  }
  const spriteCache = {};
  function spritesFor(sk) {
    if (!spriteCache[sk.id]) spriteCache[sk.id] = [0, 1, 2, 3, 4, 5].map((v) => makeSegSprite(sk, v));
    return spriteCache[sk.id];
  }
  function setSkin(id) {
    skin = skinById(id);
    sprites = spritesFor(skin);
    store.data.settings.skin = skin.id;
    store.save();
    el.skins.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.skin === skin.id)));
    el.skinName.textContent = skin.name + ' scales';
    drawSkinPreview(el.skinCurrent, skin);
    needsRender = true;
  }
  function drawSkinPreview(cv, sk) {
    const g = cv.getContext('2d');
    const w = cv.width, h = cv.height, k = w / 72;
    g.clearRect(0, 0, w, h);
    const sp = spritesFor(sk);
    for (let i = 5; i >= 0; i--) {
      const x = (12 + (5 - i) * 9) * k, y = (h / k / 2 + Math.sin(i * 0.9) * 3) * k, r = (5 + Math.min(i, 3)) * k;
      g.drawImage(sp[i % sp.length], x - r * SPR / SPR_R / 2, y - r * SPR / SPR_R / 2, (r * SPR) / SPR_R, (r * SPR) / SPR_R);
    }
    const hx = 62 * k, hy = (h / k / 2 + Math.sin(-0.9) * 3) * k;
    g.fillStyle = sk.fin;
    g.beginPath(); g.moveTo(hx - 4 * k, hy - 5 * k); g.lineTo(hx - 12 * k, hy - 11 * k); g.lineTo(hx - 7 * k, hy - 1 * k); g.fill();
    g.beginPath(); g.moveTo(hx - 4 * k, hy + 5 * k); g.lineTo(hx - 12 * k, hy + 11 * k); g.lineTo(hx - 7 * k, hy + 1 * k); g.fill();
    g.fillStyle = sk.base;
    g.beginPath(); g.ellipse(hx, hy, 9 * k, 7 * k, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = k; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(hx + 3 * k, hy - 3.5 * k, 2 * k, 0, TAU); g.arc(hx + 3 * k, hy + 3.5 * k, 2 * k, 0, TAU); g.fill();
    g.fillStyle = C.eye; g.beginPath(); g.arc(hx + 3.8 * k, hy - 3.5 * k, 1 * k, 0, TAU); g.arc(hx + 3.8 * k, hy + 3.5 * k, 1 * k, 0, TAU); g.fill();
  }
  function buildSkinPicker() {
    el.skins.textContent = '';
    const pr = Math.min(2, window.devicePixelRatio || 1);
    for (const sk of SKINS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.skin = sk.id;
      b.setAttribute('aria-label', sk.name + ' skin');
      b.title = sk.name;
      const cv = document.createElement('canvas');
      cv.width = Math.round(72 * pr); cv.height = Math.round(36 * pr);
      drawSkinPreview(cv, sk);
      b.append(cv);
      b.addEventListener('click', () => setSkin(sk.id));
      el.skins.append(b);
    }
  }

  // ================================================================ dragon
  function makeDragon() {
    const d = { x: W / 2, y: H / 2, angle: 0, target: 0, len: START_LEN, grow: 0, trail: [], segs: [] };
    const back = START_LEN * SPACING + 40;
    for (let i = back; i >= 0; i -= 2) d.trail.push({ x: d.x - i, y: d.y });
    computeSegs(d);
    return d;
  }

  function computeSegs(d) {
    const n = Math.floor(d.len);
    const s = d.segs; s.length = 0;
    s.push(d.x, d.y);
    const tr = d.trail;
    let acc = 0, next = SPACING, px = d.x, py = d.y, i = tr.length - 1;
    for (; i >= 0 && s.length / 2 <= n; i--) {
      const q = tr[i];
      const dx = px - q.x, dy = py - q.y, L = Math.hypot(dx, dy);
      while (L > 0 && acc + L >= next && s.length / 2 <= n) {
        const t = (next - acc) / L;
        s.push(px - dx * t, py - dy * t);
        next += SPACING;
      }
      acc += L; px = q.x; py = q.y;
    }
    while (s.length / 2 <= n) {
      const k = s.length;
      const ax = k >= 4 ? s[k - 2] - s[k - 4] : -Math.cos(d.angle);
      const ay = k >= 4 ? s[k - 1] - s[k - 3] : -Math.sin(d.angle);
      const L = Math.hypot(ax, ay) || 1;
      s.push(s[k - 2] + (ax / L) * SPACING, s[k - 1] + (ay / L) * SPACING);
    }
    if (i > 1200) tr.splice(0, i - 500);
  }

  // thickness never grows: only the length does
  const segR = (i, n) => 4.5 + 7.5 * Math.min(1, (1 - i / (n + 1)) * 1.8);

  function steer(d, dt, turnRate) {
    const diffA = wrapAngle(d.target - d.angle);
    const m = turnRate * dt;
    d.angle = wrapAngle(d.angle + clamp(diffA, -m, m));
  }
  function moveDragon(d, dt, speed) {
    d.x += Math.cos(d.angle) * speed * dt;
    d.y += Math.sin(d.angle) * speed * dt;
    d.trail.push({ x: d.x, y: d.y });
    if (d.grow > 0) { const g = Math.min(d.grow, dt * 5); d.len += g; d.grow -= g; }
    computeSegs(d);
  }
  function headTip(d) { return [d.x + Math.cos(d.angle) * 14, d.y + Math.sin(d.angle) * 14]; }

  function checkDeath(d, submerged) {
    const [tx, ty] = headTip(d);
    if (tx < EDGE || tx > W - EDGE || ty < EDGE || ty > H - EDGE) return 'edge';
    if (islandHit(tx, ty, 1) || islandHit(d.x, d.y, 1)) return 'land';
    if (isletHit(tx, ty, 2)) return 'rock';
    if (submerged < 0.5 && boatHit(tx, ty, 2)) return 'boat';
    const s = d.segs, n = s.length / 2 - 1;
    for (let i = 8; i <= n; i++) {
      const r = segR(i, n) * 0.8 + 4;
      if (dist2(s[i * 2], s[i * 2 + 1], tx, ty) < r * r) return 'self';
    }
    return null;
  }

  const PILOT_OFFS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 2.8];
  function autopilot(d) {
    let desired = d.angle, bd = Infinity;
    for (const list of [fish, creatures]) for (const f of list) {
      const dd = dist2(f.x, f.y, d.x, d.y);
      if (dd < bd) { bd = dd; desired = Math.atan2(f.y - d.y, f.x - d.x); }
    }
    let choice = null, cd = Infinity;
    for (const off of PILOT_OFFS) {
      const a = d.angle + off;
      let free = true;
      for (let L = 35; L <= 125; L += 45) {
        const px = d.x + Math.cos(a) * L, py = d.y + Math.sin(a) * L;
        if (!inBounds(px, py, 30) || islandHit(px, py, 1.15) || isletHit(px, py, 22) || boatHit(px, py, 30)) { free = false; break; }
      }
      if (free) {
        const e = Math.abs(wrapAngle(a - desired)) + Math.abs(off) * 0.15;
        if (e < cd) { cd = e; choice = a; }
      }
    }
    d.target = choice === null ? d.angle + 2.5 : choice;
  }

  // ================================================================ fish + sea creatures
  function randomWaterSpot(minFromDragon) {
    for (let t = 0; t < 60; t++) {
      const x = EDGE + 70 + Math.random() * (W - 2 * EDGE - 140);
      const y = EDGE + 70 + Math.random() * (H - 2 * EDGE - 140);
      if (!openWater(x, y, 1.45, 40)) continue;
      if (dragon && dist2(x, y, dragon.x, dragon.y) < minFromDragon * minFromDragon) continue;
      return [x, y];
    }
    return null;
  }
  function spawnFish(golden) {
    const p = randomWaterSpot(200);
    if (!p) return false;
    fish.push({ x: p[0], y: p[1], a: Math.random() * TAU, wob: Math.random() * TAU, golden: !!golden, ttl: golden ? 10 : Infinity });
    return true;
  }
  function spawnBigFish() {
    const p = randomWaterSpot(320);
    if (!p) return;
    fish.push({ x: p[0], y: p[1], a: Math.random() * TAU, wob: 0, golden: false, big: true, ttl: 25 });
    showBanner(isNight() ? 'Giant gold shrimp!' : 'Big gold fish!', `Worth +${BIG_FISH_PTS}, find it on the reef map`);
    sfx.gold();
  }
  const fishTarget = () => Math.min(32, diff.fish + level - 1);

  const swimBlocked = (x, y) => !inBounds(x, y, 30) || islandHit(x, y, 1.2) || isletHit(x, y, 14);

  function updateFish(dt, flee) {
    for (let i = fish.length - 1; i >= 0; i--) {
      const f = fish[i];
      f.wob += dt * (f.fast ? 16 : 8);
      let spd = 22;
      f.fast = false;
      if (flee && dragon && dist2(dragon.x, dragon.y, f.x, f.y) < 140 * 140 && sub < 0.5) {
        f.a = Math.atan2(f.y - dragon.y, f.x - dragon.x) + Math.sin(f.wob * 0.3) * 0.5;
        spd = f.big ? 52 : f.golden ? 80 : 62; f.fast = true;
      } else f.a += (Math.random() - 0.5) * dt * 2.4;
      const nx = f.x + Math.cos(f.a) * spd * dt, ny = f.y + Math.sin(f.a) * spd * dt;
      if (swimBlocked(nx, ny)) f.a += Math.PI * (0.6 + Math.random() * 0.8);
      else { f.x = nx; f.y = ny; }
      if (f.golden || f.big) { f.ttl -= dt; if (f.ttl <= 0) fish.splice(i, 1); }
    }
  }

  function spawnCreature() {
    const types = Object.keys(CREATURES).filter((t) => fishEaten >= CREATURES[t].unlock);
    if (!types.length) return;
    const p = randomWaterSpot(260);
    if (!p) return;
    const type = types[Math.floor(Math.random() * types.length)];
    creatures.push({ type, x: p[0], y: p[1], a: Math.random() * TAU, t: Math.random() * 10, ttl: 12 + Math.random() * 8, vx: 0, vy: 0, dart: 1 + Math.random() * 2, born: 0 });
  }
  function updateCreatures(dt) {
    for (let i = creatures.length - 1; i >= 0; i--) {
      const c = creatures[i];
      c.t += dt; c.ttl -= dt; c.born = Math.min(1, c.born + dt * 2);
      if (c.ttl <= 0) { creatures.splice(i, 1); continue; }
      let mx = 0, my = 0;
      if (c.type === 'jelly') {
        c.a += (Math.random() - 0.5) * dt * 0.8;
        const sp = 6 + 16 * Math.max(0, Math.sin(c.t * 2.6));
        mx = Math.cos(c.a) * sp * dt; my = Math.sin(c.a) * sp * dt;
      } else if (c.type === 'octopus') {
        c.dart -= dt;
        if (c.dart <= 0) {
          c.dart = 1.4 + Math.random() * 1.8;
          let a = Math.random() * TAU;
          if (dragon && dist2(dragon.x, dragon.y, c.x, c.y) < 180 * 180) a = Math.atan2(c.y - dragon.y, c.x - dragon.x) + (Math.random() - 0.5);
          c.a = a; c.vx = Math.cos(a) * 85; c.vy = Math.sin(a) * 85;
        }
        c.vx *= Math.exp(-dt * 2.5); c.vy *= Math.exp(-dt * 2.5);
        mx = c.vx * dt; my = c.vy * dt;
      } else {
        c.a += dt * 0.5;
      }
      if (mx || my) {
        if (swimBlocked(c.x + mx, c.y + my)) { c.a += Math.PI; c.vx = -c.vx; c.vy = -c.vy; }
        else { c.x += mx; c.y += my; }
      }
    }
  }

  // ================================================================ audio
  let actx = null;
  function initAudio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { try { actx = new AC(); } catch (e) { actx = null; } }
    }
    if (actx && actx.state === 'suspended') actx.resume();
    if (actx) startAmbient();
  }
  function tone(f1, f2, dur, type = 'sine', vol = 0.1, delay = 0) {
    if (!actx || !store.data.settings.sfx) return;
    const t = actx.currentTime + delay;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  const sfx = {
    eat: () => tone(520 + combo * 70, 900 + combo * 90, 0.12, 'triangle', 0.12),
    gold: () => { tone(660, 990, 0.1, 'triangle', 0.12); tone(880, 1320, 0.1, 'triangle', 0.12, 0.08); tone(1100, 1760, 0.16, 'triangle', 0.12, 0.16); },
    creature: () => { tone(380, 760, 0.14, 'sine', 0.14); tone(760, 1140, 0.12, 'sine', 0.08, 0.07); },
    level: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.01, 0.14, 'square', 0.05, i * 0.09)),
    booster: () => [440, 660, 880].forEach((f, i) => tone(f, f * 1.5, 0.12, 'triangle', 0.08, i * 0.07)),
    dive: () => tone(360, 110, 0.35, 'sine', 0.14),
    surface: () => tone(160, 520, 0.25, 'sine', 0.1),
    die: () => { tone(320, 60, 0.6, 'sawtooth', 0.07); tone(160, 40, 0.7, 'sine', 0.12); },
    start: () => tone(392, 784, 0.18, 'triangle', 0.08),
  };
  const buzz = (ms) => { if (isTouch && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } };

  // ================================================================ game flow
  function setDiff(key) {
    diffKey = DIFFS[key] ? key : 'tides';
    diff = DIFFS[diffKey];
    store.data.settings.diff = diffKey;
    store.save();
    document.querySelectorAll('#diffs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.diff === diffKey)));
    $('menuDiff').textContent = diff.label;
    $('menuBest').textContent = fmt(store.data.bestByDiff[diffKey] || 0);
  }
  function setSkinPanel(open) {
    el.skinPanel.hidden = !open;
    el.skinToggle.setAttribute('aria-expanded', String(open));
    el.skinToggleText.textContent = open ? 'Done' : 'Change';
  }
  el.skinToggle.addEventListener('click', () => setSkinPanel(el.skinPanel.hidden));

  function resetRun() {
    dragon = makeDragon();
    fish = []; creatures = []; pops = []; splashes = [];
    score = 0; fishEaten = 0; creaturesEaten = 0; level = 1; levelProg = 0; levelNeed = 15;
    combo = 1; comboTimer = 0; runTime = 0; speedMul = 1;
    goldenTimer = 12 + Math.random() * 8;
    creatureTimer = 4; creaturesOn = false;
    cells = [0, 0, 0]; chargeIdx = -1; chargeT = 0; drainIdx = -1; boosting = false; sub = 0; boostsUsed = 0;
    while (fish.length < fishTarget()) if (!spawnFish(false)) break;
    cam.x = dragon.x; cam.y = dragon.y;
    for (const k in hudCache) delete hudCache[k];
  }

  function showScreen(name) {
    $('startScreen').hidden = name !== 'start';
    $('pauseScreen').hidden = name !== 'pause';
    $('overScreen').hidden = name !== 'over';
    el.hud.hidden = !(name === null || name === 'pause');
  }

  function toMenu() {
    state = 'menu';
    newWorld((Math.random() * 2 ** 31) | 0);
    resetRun();
    renderRecords();
    showScreen('start');
    setSkinPanel(false);
  }

  function startGame() {
    initAudio();
    newWorld((Math.random() * 2 ** 31) | 0);
    resetRun();
    keys.clear();
    state = 'playing';
    showScreen(null);
    setupMinimap();
    updateHud(true);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    sfx.start();
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    endSteer();
    setBoostHeld(false);
    showScreen('pause');
    needsRender = true;
    if (!isTouch) $('resumeBtn').focus({ preventScroll: true });
  }
  function resume() {
    if (state !== 'paused') return;
    state = 'playing';
    keys.clear();
    showScreen(null);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function die(reason) {
    state = 'dying';
    deathReason = reason;
    dyingTimer = 1.0;
    shake = 14;
    boosting = false;
    endSteer();
    setBoostHeld(false);
    sfx.die();
    buzz([60, 40, 90]);
  }

  const REASONS = {
    land: ['Washed ashore', 'swam into the sand'],
    rock: ['Hit the rocks', 'smashed into a rocky islet'],
    boat: ['Rammed a boat', 'crashed into a boat'],
    self: ['Tangled up', 'bit its own tail'],
    edge: ['Hit the outer reef', 'ran into the reef wall'],
  };

  function finishRun() {
    const s = store.data;
    const len = Math.floor(dragon.len);
    const prev = s.bestByDiff[diffKey] || 0;
    const isBest = score > prev && score > 0;
    if (isBest) s.bestByDiff[diffKey] = score;
    s.best = Math.max(s.best, score);
    s.bestLength = Math.max(s.bestLength, len);
    s.games += 1;
    s.totalFish += fishEaten;
    s.totalTime += Math.round(runTime);
    s.history.unshift({
      score, fish: fishEaten, creatures: creaturesEaten, len, time: Math.round(runTime), diff: diffKey, level,
      reason: deathReason, skin: skin.id, date: Date.now(),
    });
    if (s.history.length > 20) s.history.length = 20;
    store.save();

    const [title, line] = REASONS[deathReason] || REASONS.land;
    $('overTitle').textContent = title;
    $('overReason').textContent = `Your dragon ${line} at Level ${level}.`;
    $('newBest').hidden = !isBest;
    $('oScore').textContent = fmt(score);
    $('oFish').textContent = fmt(fishEaten + creaturesEaten);
    $('oLen').textContent = len;
    $('oTime').textContent = fmtTime(runTime);
    state = 'over';
    showScreen('over');
    if (!isTouch) $('againBtn').focus({ preventScroll: true });
  }

  function registerCatch() {
    combo = comboTimer > 0 ? Math.min(MAX_COMBO, combo + 1) : 1;
    comboTimer = COMBO_WINDOW;
  }

  function eatFish(f, idx, scoring) {
    fish.splice(idx, 1);
    splashes.push({ x: f.x, y: f.y, t: 0, life: 0.5, r0: 6, r1: f.big ? 80 : f.golden ? 46 : 32, w: 3 });
    dragon.grow += f.big ? 5 : f.golden ? 3 : 1;
    if (!scoring) { if (dragon.len + dragon.grow > 30) dragon.grow = 0; return; }
    registerCatch();
    const pts = f.big ? BIG_FISH_PTS : (f.golden ? 50 : 10) * combo;
    score += pts;
    fishEaten += 1;
    pops.push({ x: f.x, y: f.y - 10, t: 0, text: '+' + pts, color: f.golden || f.big ? '#ffe48a' : '#ffffff' });
    if (f.golden || f.big) { sfx.gold(); buzz(30); } else { sfx.eat(); buzz(8); }
    levelProg += f.big ? 5 : f.golden ? 3 : 1;
    if (levelProg >= levelNeed) {
      level += 1; levelProg = 0; levelNeed = 10 + level * 5;
      speedMul = Math.min(1.5, 1 + (level - 1) * 0.05);
      showBanner(`Level ${level}`, 'The tide picks up');
      sfx.level();
    }
    for (const t in CREATURES) {
      if (fishEaten === CREATURES[t].unlock) {
        creaturesOn = true;
        creatureTimer = 1;
        showBanner(creatureName(t) + (t === 'jelly' && isNight() ? 'fish appear!' : ' appear!'), `Catch one for +${CREATURES[t].pts}`);
      }
    }
    if (fishEaten % BIG_FISH_EVERY === 0) spawnBigFish();
  }

  function eatCreature(c, idx) {
    creatures.splice(idx, 1);
    splashes.push({ x: c.x, y: c.y, t: 0, life: 0.55, r0: 6, r1: 38, w: 3 });
    dragon.grow += 1;
    registerCatch();
    const info = CREATURES[c.type];
    score += info.pts;
    creaturesEaten += 1;
    pops.push({ x: c.x, y: c.y - 10, t: 0, text: '+' + info.pts, color: creatureColor(c.type) });
    sfx.creature(); buzz(12);
  }

  function showBanner(big, small) {
    el.banner.textContent = '';
    el.banner.append(big);
    const sm = document.createElement('small'); sm.textContent = small; el.banner.append(sm);
    el.banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.banner.classList.remove('show'), 1700);
  }

  // ================================================================ input
  const keys = new Set();
  const DIR_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Enter') { e.target.blur(); }
      return;
    }
    const k = e.key.toLowerCase();
    const onButton = tag === 'BUTTON' || tag === 'SUMMARY';
    if (state === 'playing') {
      if (k === ' ' || DIR_KEYS.includes(k)) e.preventDefault();
      if (k === 'escape') { pause(); return; }
      if (k === 's') { if (!e.repeat) cycleSpeed(); return; }
    } else if (state === 'paused') {
      if (k === 'escape' && !e.repeat) { e.preventDefault(); resume(); return; }
    } else if (state === 'menu' || state === 'over') {
      if ((k === 'enter' || k === ' ') && !onButton && !e.repeat) { e.preventDefault(); startGame(); return; }
    }
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => { keys.clear(); endSteer(); setBoostHeld(false); });

  function keyDir() {
    let x = 0, y = 0;
    if (keys.has('arrowleft')) x -= 1;
    if (keys.has('arrowright')) x += 1;
    if (keys.has('arrowup')) y -= 1;
    if (keys.has('arrowdown')) y += 1;
    return x || y ? Math.atan2(y, x) : null;
  }

  // floating joystick: press anywhere, drag to steer
  let steerPtr = null;
  const STICK_R = 46;
  let lastTap = null, tapBoostPtr = null, tapBoostUntil = 0;
  const DOUBLE_TAP_MS = 320, TAP_BURST = 1.2;
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    if (e.pointerType !== 'mouse') {
      const now = performance.now();
      if (lastTap && now - lastTap.t < DOUBLE_TAP_MS && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 70) {
        tapBoostPtr = e.pointerId; tapBoostUntil = clock + TAP_BURST; lastTap = null;
      } else lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
    if (steerPtr) return;
    initAudio();
    steerPtr = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    el.stick.style.left = e.clientX + 'px';
    el.stick.style.top = e.clientY + 'px';
    el.knob.style.transform = 'translate(0,0)';
    el.stick.hidden = false;
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!steerPtr || e.pointerId !== steerPtr.id) return;
    let dx = e.clientX - steerPtr.ox, dy = e.clientY - steerPtr.oy;
    let L = Math.hypot(dx, dy);
    if (L > STICK_R + 20) {
      steerPtr.ox = e.clientX - (dx / L) * (STICK_R + 20);
      steerPtr.oy = e.clientY - (dy / L) * (STICK_R + 20);
      el.stick.style.left = steerPtr.ox + 'px';
      el.stick.style.top = steerPtr.oy + 'px';
      dx = e.clientX - steerPtr.ox; dy = e.clientY - steerPtr.oy; L = Math.hypot(dx, dy);
    }
    if (L > 8 && dragon) dragon.target = Math.atan2(dy, dx);
    const k = Math.min(1, STICK_R / (L || 1));
    el.knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  });
  function endSteer(e) {
    if (e && e.pointerId === tapBoostPtr) tapBoostPtr = null;
    if (!e) tapBoostPtr = null;
    if (e && steerPtr && e.pointerId !== steerPtr.id) return;
    steerPtr = null;
    el.stick.hidden = true;
  }
  canvas.addEventListener('pointerup', endSteer);
  canvas.addEventListener('pointercancel', endSteer);

  let boostBtnHeld = false;
  function setBoostHeld(v) {
    boostBtnHeld = v;
    el.boostBtn.classList.toggle('held', v);
  }
  el.boostBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    try { el.boostBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    setBoostHeld(true);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => el.boostBtn.addEventListener(ev, () => setBoostHeld(false)));
  el.boostBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  $('playBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', startGame);
  $('restartBtn').addEventListener('click', startGame);
  $('menuBtn').addEventListener('click', toMenu);
  $('quitBtn').addEventListener('click', toMenu);
  $('resumeBtn').addEventListener('click', resume);
  $('pauseBtn').addEventListener('click', () => pause());
  // swim speed: 1x → 2x → 3x → 1x
  function applySpeed() {
    const sp = store.data.settings.speed;
    el.speedLabel.textContent = sp + '×';
    el.speedBtn.dataset.speed = sp;
    el.speedBtn.setAttribute('aria-label', `Swim speed ${sp}x, tap to change`);
  }
  function cycleSpeed() {
    store.data.settings.speed = (store.data.settings.speed % 3) + 1;
    store.save();
    applySpeed();
    tone(440 + store.data.settings.speed * 160, 520 + store.data.settings.speed * 200, 0.08, 'triangle', 0.08);
  }
  el.speedBtn.addEventListener('click', (e) => { cycleSpeed(); e.currentTarget.blur(); });
  el.ambientToggle.addEventListener('click', () => flipSetting('ambient'));
  el.sfxToggle.addEventListener('click', () => flipSetting('sfx'));
  el.nightToggle.addEventListener('click', () => flipSetting('night'));
  document.querySelectorAll('#diffs button').forEach((b) => b.addEventListener('click', () => setDiff(b.dataset.diff)));


  let resetArmed = false;
  $('resetBtn').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!resetArmed) {
      resetArmed = true; b.textContent = 'Tap again to erase all records'; b.classList.add('confirm');
      setTimeout(() => { resetArmed = false; b.textContent = 'Reset records'; b.classList.remove('confirm'); }, 3000);
      return;
    }
    resetArmed = false; b.textContent = 'Reset records'; b.classList.remove('confirm');
    store.reset();
    setDiff(diffKey);
    renderRecords();
  });

  // ---------------------------------------------------------------- settings
  function applySettings() {
    const st = store.data.settings;
    el.ambientToggle.setAttribute('aria-pressed', String(!!st.ambient));
    el.sfxToggle.setAttribute('aria-pressed', String(!!st.sfx));
    el.nightToggle.setAttribute('aria-pressed', String(!!st.night));
    document.body.classList.toggle('night', !!st.night);
    updateAmbientVolume();
  }
  function flipSetting(key) {
    store.data.settings[key] = !store.data.settings[key];
    store.save();
    initAudio();
    applySettings();
    if (key === 'sfx' && store.data.settings.sfx) tone(660, 880, 0.08, 'triangle', 0.08);
  }

  // ---------------------------------------------------------------- beach soundscape
  // Everything is synthesised with Web Audio: no sound files to download.
  let amb = null;
  function noiseBuffer(seconds, brown) {
    const len = Math.floor(actx.sampleRate * seconds);
    const buf = actx.createBuffer(1, len, actx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }
  function startAmbient() {
    if (!actx || amb) return;
    const master = actx.createGain(); master.gain.value = 0; master.connect(actx.destination);
    const surf = actx.createBufferSource(); surf.buffer = noiseBuffer(6, true); surf.loop = true;
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
    const swell = actx.createGain(); swell.gain.value = 0.12;
    surf.connect(lp); lp.connect(swell); swell.connect(master);
    const hiss = actx.createBufferSource(); hiss.buffer = noiseBuffer(3, false); hiss.loop = true;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.6;
    const foam = actx.createGain(); foam.gain.value = 0;
    hiss.connect(bp); bp.connect(foam); foam.connect(master);
    surf.start(); hiss.start();
    const now = actx.currentTime;
    amb = { master, lp, swell, foam, nextWave: now + 0.1, nextCall: now + 4, nextCricket: now + 1, nextFrog: now + 3 };
    updateAmbientVolume();
  }
  function updateAmbientVolume() {
    if (!amb) return;
    amb.master.gain.setTargetAtTime(store.data.settings.ambient ? 0.55 : 0, actx.currentTime, 0.4);
  }
  // one wave: the swell builds, breaks with a burst of foam, then draws back
  function scheduleWave(t0) {
    const dur = 6 + Math.random() * 3, rise = dur * 0.4;
    const peak = (store.data.settings.night ? 0.45 : 0.6) * (0.8 + Math.random() * 0.4);
    const sw = amb.swell.gain, lf = amb.lp.frequency, fo = amb.foam.gain;
    sw.setValueAtTime(0.12, t0); sw.linearRampToValueAtTime(peak, t0 + rise); sw.linearRampToValueAtTime(0.12, t0 + dur);
    lf.setValueAtTime(380, t0); lf.linearRampToValueAtTime(1100, t0 + rise); lf.exponentialRampToValueAtTime(380, t0 + dur);
    fo.setValueAtTime(0, t0); fo.linearRampToValueAtTime(0, t0 + rise * 0.85); fo.linearRampToValueAtTime(0.07 * peak, t0 + rise + 0.3); fo.linearRampToValueAtTime(0, t0 + dur * 0.9);
    return t0 + dur;
  }
  function ambTone(f1, f2, dur, type, vol, delay = 0) {
    const t = actx.currentTime + delay;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(amb.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // seabirds (day): gull cries, a laughing gull series and quick tern calls
  const gulls = () => {
    const n = 1 + Math.floor(Math.random() * 3), f = 1250 + Math.random() * 350, vol = 0.025 + Math.random() * 0.02;
    for (let i = 0; i < n; i++) {
      const d = i * (0.42 + Math.random() * 0.15);
      ambTone(f * 0.8, f * 1.15, 0.08, 'triangle', vol, d);
      ambTone(f * 1.15, f * 0.72, 0.28, 'triangle', vol, d + 0.08);
      ambTone(f * 2.3, f * 1.5, 0.2, 'sine', vol * 0.3, d + 0.09);
    }
  };
  const laughingGull = () => {
    const f = 1100 + Math.random() * 200;
    for (let i = 0; i < 5; i++) ambTone(f * (1 - i * 0.04), f * 0.8 * (1 - i * 0.04), 0.13, 'triangle', 0.022, i * 0.17);
  };
  const terns = () => {
    const f = 2600 + Math.random() * 500, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) ambTone(f, f * 1.25, 0.06, 'sine', 0.016, i * 0.14);
  };
  const crickets = () => {
    const f = 4200 + Math.random() * 700, n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) ambTone(f, f * 1.01, 0.035, 'sine', 0.014, i * 0.06);
  };
  const frog = () => {
    const f = 140 + Math.random() * 50;
    ambTone(f, f * 0.7, 0.14, 'triangle', 0.06); ambTone(f * 1.05, f * 0.72, 0.12, 'triangle', 0.05, 0.22);
  };
  const owl = () => { ambTone(420, 390, 0.32, 'sine', 0.05); ambTone(440, 360, 0.55, 'sine', 0.05, 0.6); };
  const nightBird = () => { ambTone(1300, 1900, 0.18, 'sine', 0.025); ambTone(1900, 1100, 0.25, 'sine', 0.025, 0.2); ambTone(1500, 1700, 0.12, 'sine', 0.02, 0.6); };
  function ambientTick() {
    if (!amb || !store.data.settings.ambient || actx.state !== 'running') return;
    const now = actx.currentTime;
    if (now > amb.nextWave - 1) amb.nextWave = scheduleWave(Math.max(amb.nextWave, now));
    if (!store.data.settings.night) {
      if (now > amb.nextCall) { if (Math.random() < 0.75) gulls(); else laughingGull(); amb.nextCall = now + 4 + Math.random() * 7; }
      if (now > amb.nextCricket) { terns(); amb.nextCricket = now + 3 + Math.random() * 6; }
    } else {
      if (now > amb.nextCricket) { crickets(); amb.nextCricket = now + 0.45 + Math.random() * 0.9; }
      if (now > amb.nextFrog) { frog(); amb.nextFrog = now + 2.5 + Math.random() * 5; }
      if (now > amb.nextCall) { if (Math.random() < 0.5) owl(); else nightBird(); amb.nextCall = now + 8 + Math.random() * 14; }
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    if (actx) { if (document.hidden) actx.suspend(); else actx.resume(); }
  });

  // ================================================================ records UI
  function ago(ts) {
    const m = (Date.now() - ts) / 60000;
    if (m < 1) return 'just now';
    if (m < 60) return Math.floor(m) + 'm ago';
    if (m < 1440) return Math.floor(m / 60) + 'h ago';
    return Math.floor(m / 1440) + 'd ago';
  }
  function renderRecords() {
    const s = store.data;
    $('statGames').textContent = fmt(s.games);
    $('statFish').textContent = fmt(s.totalFish);
    $('statLongest').textContent = fmt(s.bestLength);
    $('menuBest').textContent = fmt(s.bestByDiff[diffKey] || 0);
    const list = $('recentList');
    list.textContent = '';
    if (!s.history.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No runs yet. Your records are saved on this device.';
      list.append(li);
      return;
    }
    for (const r of s.history.slice(0, 6)) {
      const li = document.createElement('li');
      const b = document.createElement('b'); b.textContent = fmt(r.score);
      const sp = document.createElement('span');
      sp.textContent = `${(DIFFS[r.diff] || DIFFS.tides).label} · ${r.len} long · ${fmtTime(r.time)}`;
      const t = document.createElement('time'); t.textContent = ago(r.date);
      t.dateTime = new Date(r.date).toISOString();
      li.append(b, sp, t);
      list.append(li);
    }
  }

  // ================================================================ HUD
  const hudCache = {};
  const RING_LEN = 2 * Math.PI * 46;
  function setText(node, key, v) {
    if (hudCache[key] === v) return;
    hudCache[key] = v;
    node.textContent = v;
  }
  function updateHud(force) {
    if (force) for (const k in hudCache) delete hudCache[k];
    setText(el.score, 'score', fmt(score));
    setText(el.length, 'len', String(Math.floor(dragon.len)));
    setText(el.levelLabel, 'lvl', 'LEVEL ' + level);
    setText(el.levelCount, 'lvlc', `${levelProg} / ${levelNeed} FISH`);
    const pct = Math.round((levelProg / levelNeed) * 100) + '%';
    if (hudCache.bar !== pct) { hudCache.bar = pct; el.levelBar.style.width = pct; }
    setText(el.best, 'best', fmt(Math.max(store.data.bestByDiff[diffKey] || 0, score)));
    setText(el.fishCount, 'fc', fish.length + ' FISH');
    const showCombo = combo > 1 && comboTimer > 0;
    if (hudCache.comboShow !== showCombo) { hudCache.comboShow = showCombo; el.combo.hidden = !showCombo; }
    if (showCombo) setText(el.comboVal, 'combo', '×' + combo);

    // booster cells, each in its own slot
    for (let i = 0; i < BOOST_MAX; i++) {
      const f = cells[i], cell = boostSlots[i];
      let st, lv = f;
      if (boosting && i === drainIdx) st = 'draining';
      else if (i === chargeIdx) { st = 'charging'; lv = f + (1 - f) * (chargeT / BOOST_EVERY); }
      else st = f >= 0.999 ? 'full' : f > 0.001 ? 'partial' : 'empty';
      if (hudCache['cs' + i] !== st) {
        if (st === 'full' && hudCache['cs' + i] === 'charging') { cell.classList.remove('pop'); void cell.offsetWidth; cell.classList.add('pop'); }
        hudCache['cs' + i] = st; cell.dataset.state = st;
      }
      const v = lv.toFixed(3);
      if (hudCache['cv' + i] !== v) { hudCache['cv' + i] = v; cell.firstElementChild.style.transform = `scaleX(${v})`; }
    }
    const usable = cells.filter((f) => f > 0.001).length;
    if (hudCache.usable !== usable) { hudCache.usable = usable; el.boostBadge.textContent = usable; }
    // the bar is only the timer for the cell being recharged, shown until all cells are full
    const charging = chargeIdx >= 0;
    const bw = (charging ? (chargeT / BOOST_EVERY) * 100 : 100).toFixed(1) + '%';
    if (hudCache.bw !== bw) {
      hudCache.bw = bw; el.boostBar.style.width = bw;
      el.boostRing.style.strokeDashoffset = (RING_LEN * (1 - parseFloat(bw) / 100)).toFixed(1);
      el.boostBtn.classList.toggle('charged', !charging);
    }
    setText(el.boostNext, 'bnext', charging ? fmtTime(BOOST_EVERY - chargeT) : 'full');
    const mode = boosting ? 'diving' : 'gliding';
    if (hudCache.bmode !== mode) { hudCache.bmode = mode; el.boostCard.dataset.mode = mode; el.boostStatus.textContent = boosting ? 'Diving' : 'Gliding'; }
    const ready = usable > 0;
    if (hudCache.ready !== ready) { hudCache.ready = ready; el.boostBtn.classList.toggle('empty', !ready); }
  }

  function pickChargeCell() {
    let i = cells.findIndex((f) => f <= 0.001);
    if (i < 0) { let lo = 2; cells.forEach((f, j) => { if (f < 0.999 && f < lo) { lo = f; i = j; } }); }
    return i;
  }
  // dive from the most-used cell first (never the one being recharged, unless it's all that's left)
  function pickDrainCell() {
    let best = -1, lo = 2;
    cells.forEach((f, j) => { if (f > 0.001 && j !== chargeIdx && f < lo) { lo = f; best = j; } });
    if (best < 0) best = cells.findIndex((f) => f > 0.001);
    return best;
  }

  // ================================================================ update
  function update(dt) {
    clock += dt;
    nightK += ((store.data.settings.night ? 1 : 0) - nightK) * Math.min(1, dt * 3);
    ambientTick();
    for (const b of boats) moveBoat(b, dt);
    separateBoats(dt);
    updateBirds(dt);
    updateCrabs(dt);

    if (state === 'playing') {
      runTime += dt;
      const ka = keyDir();
      if (ka !== null) dragon.target = ka;
      else if (window.seaDragon && window.seaDragon.bot) autopilot(dragon);

      // recharge: empty cells first, then the most-used one; a refill always takes BOOST_EVERY seconds
      if (chargeIdx < 0) chargeIdx = pickChargeCell();
      if (chargeIdx >= 0) {
        chargeT += dt;
        if (chargeT >= BOOST_EVERY) {
          cells[chargeIdx] = 1; chargeIdx = -1; chargeT = 0;
          showBanner('Booster charged', isTouch ? 'Hold BOOST to dive and speed up' : 'Hold SPACE to dive and speed up');
          sfx.booster();
        }
      }
      const held = boostBtnHeld || keys.has(' ') || tapBoostPtr !== null || clock < tapBoostUntil || (window.seaDragon && window.seaDragon.botBoost);
      const wasBoosting = boosting;
      boosting = held && cells.some((f) => f > 0.001);
      if (boosting) {
        if (drainIdx < 0 || cells[drainIdx] <= 0.001) { drainIdx = pickDrainCell(); if (cells[drainIdx] >= 0.999) boostsUsed += 1; }
        cells[drainIdx] = Math.max(0, cells[drainIdx] - dt / BOOST_FUEL);
      }
      if (boosting && !wasBoosting) { sfx.dive(); splashes.push({ x: dragon.x, y: dragon.y, t: 0, life: 0.6, r0: 8, r1: 44, w: 3 }); }
      if (!boosting && wasBoosting) { sfx.surface(); splashes.push({ x: dragon.x, y: dragon.y, t: 0, life: 0.6, r0: 8, r1: 40, w: 3 }); }

      if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 1; }

      goldenTimer -= dt;
      if (goldenTimer <= 0) {
        if (!fish.some((f) => f.golden)) spawnFish(true);
        goldenTimer = 14 + Math.random() * 10;
      }
      if (creaturesOn) {
        creatureTimer -= dt;
        if (creatureTimer <= 0) {
          if (creatures.length < 6) spawnCreature();
          creatureTimer = 3 + Math.random() * 4;
        }
      }
    } else {
      boosting = false;
    }

    // dive / surface is eased, never instant
    const underBoat = state === 'playing' && sub > 0.2 && dragon && (boatHit(dragon.x, dragon.y, 10) || boatHit(headTip(dragon)[0], headTip(dragon)[1], 10));
    sub += ((boosting || underBoat ? 1 : 0) - sub) * Math.min(1, dt * 5);
    if (sub < 0.001) sub = 0;

    if (state === 'playing') {
      // move in small steps so fast speeds never skip past a rock or boat
      const sm = store.data.settings.speed || 1;
      const spd = diff.speed * speedMul * (sm + sub);   // dash adds +1x: 1x→2x, 2x→3x, 3x→4x
      const steps = Math.max(1, Math.ceil((spd * dt) / 8));
      const sdt = dt / steps;
      let reason = null;
      for (let i = 0; i < steps && !reason; i++) {
        steer(dragon, sdt, diff.turn * (1 - 0.12 * sub) * (1 + (sm - 1) * 0.6));
        moveDragon(dragon, sdt, spd);
        reason = checkDeath(dragon, sub);
      }

      if (sub > 0.3) {
        bubbleTimer -= dt;
        if (bubbleTimer <= 0) {
          bubbleTimer = 0.06;
          splashes.push({ x: dragon.x + (Math.random() - 0.5) * 12, y: dragon.y + (Math.random() - 0.5) * 12, t: 0, life: 0.5, r0: 1.5, r1: 5, w: 1.2 });
        }
      }

      if (reason) die(reason);

      updateFish(dt, true);
      updateCreatures(dt);
      if (state === 'playing') {
        const [tx, ty] = headTip(dragon);
        for (let i = fish.length - 1; i >= 0; i--) {
          const f = fish[i], r = f.big ? 44 : f.golden ? 28 : 22;
          if (dist2(f.x, f.y, tx, ty) < r * r) eatFish(f, i, true);
        }
        for (let i = creatures.length - 1; i >= 0; i--) {
          const c = creatures[i];
          if (dist2(c.x, c.y, tx, ty) < 24 * 24) eatCreature(c, i);
        }
        while (fish.filter((f) => !f.golden && !f.big).length < fishTarget()) if (!spawnFish(false)) break;
      }

      hudTimer -= dt;
      if (hudTimer <= 0) { hudTimer = 0.08; updateHud(false); }
    } else if (state === 'menu') {
      autopilot(dragon);
      steer(dragon, dt, 3.2);
      moveDragon(dragon, dt, 115);
      const r = checkDeath(dragon, 0);
      if (r && r !== 'self') { dragon = makeDragon(); cam.x = dragon.x; cam.y = dragon.y; }
      updateFish(dt, true);
      const [tx, ty] = headTip(dragon);
      for (let i = fish.length - 1; i >= 0; i--) {
        if (dist2(fish[i].x, fish[i].y, tx, ty) < 22 * 22) eatFish(fish[i], i, false);
      }
      while (fish.length < fishTarget()) if (!spawnFish(false)) break;
    } else if (state === 'dying') {
      dyingTimer -= dt;
      updateFish(dt, false);
      updateCreatures(dt);
      if (dyingTimer <= 0) finishRun();
    } else if (state === 'over') {
      updateFish(dt, false);
      updateCreatures(dt);
    }

    for (let i = pops.length - 1; i >= 0; i--) { pops[i].t += dt; if (pops[i].t > 0.9) pops.splice(i, 1); }
    for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].t += dt; if (splashes[i].t > splashes[i].life) splashes.splice(i, 1); }
    shake = Math.max(0, shake - dt * 30);

    const k = 1 - Math.exp(-dt * 6);
    cam.x += (dragon.x - cam.x) * k;
    cam.y += (dragon.y - cam.y) * k;
    const vw = cssW / zoom, vh = cssH / zoom;
    cam.x = vw >= W ? W / 2 : clamp(cam.x, vw / 2, W - vw / 2);
    cam.y = vh >= H ? H / 2 : clamp(cam.y, vh / 2, H - vh / 2);

    if (state === 'playing') {
      mmTimer -= dt;
      if (mmTimer <= 0) { mmTimer = 0.1; drawMinimap(); }
    }
  }

  // ================================================================ render
  let RS = 1, RVX = 0, RVY = 0;     // current world→screen transform
  const setWorld = () => ctx.setTransform(RS, 0, 0, RS, -RVX * RS, -RVY * RS);

  function render() {
    frameNo++;
    const vw = cssW / zoom, vh = cssH / zoom;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    const vx = cam.x - vw / 2 + sx, vy = cam.y - vh / 2 + sy;
    RS = dpr * zoom; RVX = vx; RVY = vy;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b5f73';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setWorld();

    // background tiles
    const tx0 = clamp(Math.floor(vx / TILE), 0, NTX - 1), tx1 = clamp(Math.floor((vx + vw) / TILE), 0, NTX - 1);
    const ty0 = clamp(Math.floor(vy / TILE), 0, NTY - 1), ty1 = clamp(Math.floor((vy + vh) / TILE), 0, NTY - 1);
    const before = tiles.size;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      ctx.drawImage(getTile(tx, ty), tx * TILE - 1, ty * TILE - 1, TILE + 2, TILE + 2);
    }
    if (tiles.size === before) prefetchTile(tx0, tx1, ty0, ty1);

    const inView = (x, y, r) => x + r > vx && x - r < vx + vw && y + r > vy && y - r < vy + vh;

    drawWaves(inView);
    for (const cb of crabs) if (inView(cb.is.x, cb.is.y, cb.is.bound * 1.5)) drawCrab(cb);
    drawRipples(vx, vy, vw, vh);

    for (const p of splashes) {
      const t = p.t / p.life;
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = p.w;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * t, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // the dragon's looming silhouette sits below the surface layer
    if (dragon && sub > 0.01) drawSilhouette(dragon, sub);

    for (const c of creatures) if (inView(c.x, c.y, 40)) drawCreature(c);
    for (const f of fish) if (inView(f.x, f.y, 90)) drawFish(f);

    if (dragon && sub < 0.99) {
      if (sub > 0.01) ctx.globalAlpha = 1 - sub;
      drawDragon(dragon);
      ctx.globalAlpha = 1;
    }
    for (const lh of lighthouses) if (inView(lh.x, lh.y, 60)) drawLighthouse(lh);
    for (const b of boats) if (inView(b.x, b.y, b.len + 120)) drawBoat(b);
    if (nightK < 0.98) {
      ctx.globalAlpha = 1 - nightK;
      for (const bd of birds) if (inView(bd.x, bd.y, 80)) drawBird(bd);
      ctx.globalAlpha = 1;
    }


    if (nightK > 0.01) drawNight(inView);

    if (pops.length) {
      const size = Math.max(22, 20 / zoom);
      ctx.font = `700 ${size}px Fredoka, Nunito, sans-serif`;
      ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      for (const p of pops) {
        const t = p.t / 0.9;
        ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        const y = p.y - 46 * t;
        ctx.lineWidth = size * 0.22; ctx.strokeStyle = '#0b3a4a';
        ctx.strokeText(p.text, p.x, y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, y);
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- night
  const glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color); gr.addColorStop(0.3, color + '88'); gr.addColorStop(1, color + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (glowCache[color] = c);
  }
  function glow(color, x, y, r, a) {
    if (a <= 0.005) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  }
  function flyPos(is, f, t) {
    const ang = f.a + f.sp * t + 0.3 * Math.sin(t * f.f + f.ph);
    const kk = f.k + 0.14 * Math.sin(t * f.f * 1.3 + f.ph * 2);
    const p = localToWorld(is, ang, kk);
    p[0] += Math.sin(t * 2.1 + f.ph) * 4; p[1] += Math.cos(t * 1.7 + f.ph) * 4;
    return p;
  }
  function drawNight(inView) {
    const k = nightK;
    // darken the whole scene, then a soft vignette
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = k;
    ctx.fillStyle = '#3a4c86';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
    const cw = canvas.width, ch = canvas.height;
    const vg = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    vg.addColorStop(0, 'rgba(4,10,30,0)'); vg.addColorStop(1, 'rgba(4,10,30,0.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
    setWorld();

    // lights
    ctx.globalCompositeOperation = 'lighter';
    for (const f of fish) if (inView(f.x, f.y, 90)) glow(f.big || f.golden ? '#ffd23a' : '#ffb39a', f.x, f.y, f.big ? 95 : f.golden ? 46 : 24, (f.big ? 0.75 : f.golden ? 0.6 : 0.32) * k);
    for (const c of creatures) if (inView(c.x, c.y, 40)) glow(creatureColor(c.type), c.x, c.y, c.type === 'jelly' ? 44 : 34, (c.type === 'jelly' ? 0.7 : 0.45) * k * Math.min(c.born, c.ttl / 1.5, 1));
    for (const b of boats) {
      if (!inView(b.x, b.y, 90)) continue;
      const ca = Math.cos(b.a), sa = Math.sin(b.a);
      glow('#ffcf73', b.x + ca * b.len * 0.4, b.y + sa * b.len * 0.4, 18 + b.len * 0.35, 0.7 * k);
      glow('#ffcf73', b.x - ca * b.len * 0.35, b.y - sa * b.len * 0.35, 12 + b.len * 0.2, 0.45 * k);
      if (b.kind === 'big') glow('#ffe3a0', b.x, b.y, 40, 0.35 * k);
    }
    if (dragon && sub < 0.9) glow(skin.fin, dragon.x + Math.cos(dragon.angle) * 8, dragon.y + Math.sin(dragon.angle) * 8, 36, 0.28 * (1 - sub) * k);

    // fireflies drifting around the islands
    const t = clock;
    for (const is of islands) {
      if (!is.flies || !inView(is.x, is.y, is.bound * 1.7)) continue;
      for (const f of is.flies) {
        const p = flyPos(is, f, t), q = flyPos(is, f, t - 0.18);
        const blink = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(t * f.f * 2.4 + f.ph * 3), 2);
        glow('#d6ff6e', q[0], q[1], 7, 0.25 * blink * k);
        glow('#d6ff6e', p[0], p[1], 12 + 6 * blink, 0.75 * blink * k);
        ctx.globalAlpha = Math.min(1, blink * k);
        ctx.fillStyle = '#f6ffd0';
        ctx.fillRect(p[0] - 1.2, p[1] - 1.2, 2.4, 2.4);
      }
    }
    // lighthouses: a rotating double beam and a flashing lamp
    for (const lh of lighthouses) {
      if (!inView(lh.x, lh.y, 620)) continue;
      const base = clock * 0.75 + lh.ph;
      for (const s of [0, Math.PI]) {
        const a = base + s;
        const gr = ctx.createRadialGradient(lh.x, lh.y, 8, lh.x, lh.y, 580);
        gr.addColorStop(0, 'rgba(255,246,205,0.45)'); gr.addColorStop(0.5, 'rgba(255,246,205,0.14)'); gr.addColorStop(1, 'rgba(255,246,205,0)');
        ctx.globalAlpha = k; ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(lh.x, lh.y); ctx.arc(lh.x, lh.y, 580, a - 0.13, a + 0.13); ctx.closePath(); ctx.fill();
      }
      const flash = Math.pow(Math.max(0, Math.cos((base % Math.PI) * 2)), 6);
      glow('#fff4c8', lh.x, lh.y, 34 + 46 * flash, (0.55 + 0.45 * flash) * k);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function prefetchTile(tx0, tx1, ty0, ty1) {
    for (let ty = ty0 - 1; ty <= ty1 + 1; ty++) for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
      if (tx < 0 || ty < 0 || tx >= NTX || ty >= NTY) continue;
      if (!tiles.has(tx + ty * 64)) { getTile(tx, ty); return; }
    }
  }

  // waves roll in from the shallows and break on the beach
  function drawWaves(inView) {
    ctx.strokeStyle = '#ffffff'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const is of islands) {
      if (!inView(is.x, is.y, is.bound * 1.6)) continue;
      for (let j = 0; j < 2; j++) {
        const p = (clock * 0.22 + is.wph + j * 0.5) % 1;
        ctx.globalAlpha = Math.pow(Math.sin(p * Math.PI), 1.4) * 0.5;
        ctx.lineWidth = 1.5 + 3 * p;
        outlinePath(ctx, is, 1.42 - 0.36 * p);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.45 + 0.2 * Math.sin(clock * 2.2 + is.wph * 9);
      ctx.lineWidth = 3.2;
      outlinePath(ctx, is, 1.035 + 0.025 * Math.sin(clock * 2.2 + is.wph * 9));
      ctx.stroke();
    }
    for (const it of islets) {
      if (!inView(it.x, it.y, it.bound * 2.4)) continue;
      for (const r of it.rocks) {
        const p = (clock * 0.3 + r.ph) % 1;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.45;
        ctx.lineWidth = 1.2 + 2 * p;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (2.2 - 0.95 * p), 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.32 + 0.15 * Math.sin(clock * 2.6 + r.ph * 9);
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1.18 + 0.05 * Math.sin(clock * 2.6 + r.ph * 9)), 0, TAU); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRipples(vx, vy, vw, vh) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (const r of ripples) {
      if (r.x < vx - 60 || r.x > vx + vw + 10 || r.y < vy - 10 || r.y > vy + vh + 10) continue;
      ctx.globalAlpha = 0.1 + 0.12 * (0.5 + 0.5 * Math.sin(clock * 1.3 + r.ph));
      const ox = Math.sin(clock * 0.5 + r.ph) * 6;
      ctx.beginPath();
      ctx.moveTo(r.x + ox, r.y);
      ctx.quadraticCurveTo(r.x + ox + 9 * r.s, r.y - 4 * r.s, r.x + ox + 18 * r.s, r.y);
      ctx.quadraticCurveTo(r.x + ox + 27 * r.s, r.y + 4 * r.s, r.x + ox + 36 * r.s, r.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawBoat(b) {
    const L = b.len, hw = b.wid / 2, sp = b.v / Math.max(1, b.speed);
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    // wake: longer and wider for bigger, faster boats, fading when the boat slows
    if (sp > 0.05) {
      const wl = L * 1.1 + b.v * 0.9, ws = hw + L * 0.35;
      ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const p = (clock * (0.6 + sp * 0.8) + i / 4) % 1;
        ctx.globalAlpha = (1 - p) * 0.55 * sp; ctx.lineWidth = 1.5 + L / 40;
        ctx.beginPath();
        ctx.moveTo(-L / 2 - p * wl, -hw - p * ws); ctx.lineTo(-L / 2 + 4, -hw + 2);
        ctx.moveTo(-L / 2 - p * wl, hw + p * ws); ctx.lineTo(-L / 2 + 4, hw - 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.16 * sp; ctx.lineWidth = hw * 0.9;
      ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.lineTo(-L / 2 - wl * 0.35, 0); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(4,58,68,0.28)';
    ctx.beginPath(); ctx.ellipse(6 + L * 0.05, 8 + L * 0.05, L / 2, hw + 1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = b.hull;
    ctx.beginPath();
    if (b.kind === 'small') {
      ctx.moveTo(-L / 2, -hw); ctx.lineTo(L * 0.15, -hw); ctx.quadraticCurveTo(L * 0.45, -hw * 0.6, L / 2 + 2, 0);
      ctx.quadraticCurveTo(L * 0.45, hw * 0.6, L * 0.15, hw); ctx.lineTo(-L / 2, hw); ctx.closePath(); ctx.fill();
      ctx.fillStyle = b.stripe; ctx.fillRect(-L / 2, -hw, L * 0.18, hw * 2);
      ctx.fillStyle = 'rgba(120,190,220,0.9)'; ctx.beginPath(); ctx.moveTo(L * 0.05, -hw + 2); ctx.quadraticCurveTo(L * 0.18, 0, L * 0.05, hw - 2); ctx.lineTo(0, hw - 2); ctx.lineTo(0, -hw + 2); ctx.fill();
      ctx.fillStyle = '#3b4650'; ctx.fillRect(-L / 2 - 5, -3, 6, 6);
    } else if (b.kind === 'medium') {
      ctx.moveTo(-L / 2, -hw); ctx.lineTo(L / 2 - 12, -hw); ctx.quadraticCurveTo(L / 2 + 6, 0, L / 2 - 12, hw); ctx.lineTo(-L / 2, hw); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = b.stripe; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-L / 2 + 2, -hw + 2); ctx.lineTo(L / 2 - 12, -hw + 2); ctx.moveTo(-L / 2 + 2, hw - 2); ctx.lineTo(L / 2 - 12, hw - 2); ctx.stroke();
      ctx.fillStyle = '#cfd8dc'; ctx.fillRect(-L / 2 + 8, -hw + 4, L * 0.38, hw * 2 - 8);
      ctx.fillStyle = '#8fa4ad'; ctx.fillRect(-L / 2 + 10, -hw + 6, L * 0.12, hw * 2 - 12);
    } else {
      ctx.moveTo(-L / 2 + 6, -hw); ctx.lineTo(L / 2 - 18, -hw); ctx.quadraticCurveTo(L / 2 + 8, -hw * 0.2, L / 2 + 4, 0);
      ctx.quadraticCurveTo(L / 2 + 8, hw * 0.2, L / 2 - 18, hw); ctx.lineTo(-L / 2 + 6, hw); ctx.quadraticCurveTo(-L / 2 - 4, 0, -L / 2 + 6, -hw); ctx.fill();
      ctx.fillStyle = '#26333b'; ctx.fillRect(-L / 2 + 4, -hw, L - 20, 3); ctx.fillRect(-L / 2 + 4, hw - 3, L - 20, 3);
      ctx.fillStyle = '#e8eef1'; ctx.fillRect(-L * 0.36, -hw + 5, L * 0.55, hw * 2 - 10);
      ctx.fillStyle = '#cbd6dc'; ctx.fillRect(-L * 0.3, -hw + 8, L * 0.38, hw * 2 - 16);
      ctx.fillStyle = b.funnel; ctx.beginPath(); ctx.arc(-L * 0.2, 0, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#26333b'; ctx.beginPath(); ctx.arc(-L * 0.2, 0, 2.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ff8a3d'; ctx.fillRect(-L * 0.05, -hw + 1.5, 10, 3); ctx.fillRect(-L * 0.05, hw - 4.5, 10, 3);
    }
    ctx.restore();
  }

  function drawLighthouse(lh) {
    const night = nightK > 0.5;
    ctx.save(); ctx.translate(lh.x, lh.y); ctx.scale(1.6, 1.6);
    ctx.fillStyle = 'rgba(30,60,50,0.3)'; ctx.beginPath(); ctx.ellipse(9, 12, 15, 13, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#9c968c'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill();
    ctx.fillStyle = '#b9b2a6'; ctx.beginPath(); ctx.arc(-1.5, -1.5, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d8392b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#2b3138'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
    const base = clock * 0.75 + lh.ph;
    const flash = night ? Math.pow(Math.max(0, Math.cos((base % Math.PI) * 2)), 6) : 0;
    ctx.fillStyle = night ? `rgba(255,240,170,${0.7 + 0.3 * flash})` : '#ffe9a8';
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2b3138'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawBird(bd) {
    const s = bd.size, f = Math.sin(bd.flap);
    // shadow far below on the water
    ctx.save(); ctx.translate(bd.x + 34, bd.y + 48); ctx.rotate(bd.a); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(4,58,68,0.18)';
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-3, -9 - f * 3); ctx.lineTo(-5, 0); ctx.lineTo(-3, 9 + f * 3); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(bd.x, bd.y); ctx.rotate(bd.a); ctx.scale(s, s);
    const span = 10 + f * 3, sweep = -2 - f * 2.5;
    ctx.fillStyle = '#e9eef2';
    ctx.beginPath();
    ctx.moveTo(2, -1.5); ctx.quadraticCurveTo(0, -span * 0.6, sweep, -span); ctx.quadraticCurveTo(-3, -span * 0.4, -3, -1.5);
    ctx.moveTo(2, 1.5); ctx.quadraticCurveTo(0, span * 0.6, sweep, span); ctx.quadraticCurveTo(-3, span * 0.4, -3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#5b6670';
    ctx.beginPath(); ctx.arc(sweep, -span, 1.4, 0, TAU); ctx.arc(sweep, span, 1.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 1.9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2a93b'; ctx.beginPath(); ctx.moveTo(5, -0.6); ctx.lineTo(7.5, 0); ctx.lineTo(5, 0.6); ctx.fill();
    ctx.restore();
  }

  function drawCrab(cb) {
    const p = crabPos(cb);
    const out = Math.atan2(p[1] - cb.is.y, p[0] - cb.is.x);
    const k = cb.shy ? 1.22 - 0.34 * cb.e : 0.9;
    const wet = clamp((k - 1.0) / 0.2, 0, 1);    // 0 on the sand, 1 under the water
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(out); ctx.scale(cb.size, cb.size);
    ctx.globalAlpha = 1 - wet * 0.7;
    const wig = cb.moving ? Math.sin(clock * 22 + cb.ph) * 1.4 : 0;
    ctx.strokeStyle = wet > 0.5 ? '#9a6a5e' : '#b8402a'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      const x = i * 2.6, w = (i % 2 ? wig : -wig);
      ctx.moveTo(x, -3.5); ctx.lineTo(x - 1.5 + w, -8);
      ctx.moveTo(x, 3.5); ctx.lineTo(x - 1.5 - w, 8);
    }
    ctx.stroke();
    ctx.fillStyle = wet > 0.5 ? '#b77a6c' : '#e8553a';
    ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 5.8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(6.2, -4.2, 2.2, 0, TAU); ctx.arc(6.2, 4.2, 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1b2a33';
    ctx.beginPath(); ctx.arc(3.8, -1.6, 0.9, 0, TAU); ctx.arc(3.8, 1.6, 0.9, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function fishShape(gold, wob) {
    ctx.save(); ctx.translate(-8, 0); ctx.rotate(Math.sin(wob) * 0.4);
    ctx.fillStyle = gold ? C.goldTail : C.fishTail;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -6); ctx.lineTo(-7, 0); ctx.lineTo(-9, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = gold ? C.gold : C.fish;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = gold ? C.goldTail : C.fishTail;
    ctx.beginPath(); ctx.moveTo(-2, -4.6); ctx.quadraticCurveTo(2, -8, 5, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b2a33';
    ctx.beginPath(); ctx.arc(5.5, -1.2, 1.4, 0, TAU); ctx.fill();
  }
  // top-down shrimp, head towards +x
  function shrimpShape(gold, wob) {
    const col = gold ? '#ffc21a' : '#ff8f73', light = gold ? '#fff0a8' : '#ffc6b0';
    ctx.save(); ctx.translate(-13, 0); ctx.rotate(Math.sin(wob) * 0.3);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(-6, -5); ctx.lineTo(-4, 0); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const x = -10 + i * 3.8, y = Math.sin(wob + i * 0.7) * 0.7, r = 2.4 + i * 0.35;
      ctx.fillStyle = i % 2 ? light : col;
      ctx.beginPath(); ctx.ellipse(x, y, 2.5, r, 0, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = col; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { const x = -4 + i * 4; ctx.moveTo(x, 3); ctx.lineTo(x - 1.5, 6 + Math.sin(wob * 2 + i) * 1); ctx.moveTo(x, -3); ctx.lineTo(x - 1.5, -6 - Math.sin(wob * 2 + i) * 1); }
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(9, 0, 5, 3.8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(13, -1); ctx.lineTo(18, 0); ctx.lineTo(13, 1); ctx.fill();
    ctx.fillStyle = '#1b2a33';
    ctx.beginPath(); ctx.arc(11, -2.8, 1.1, 0, TAU); ctx.arc(11, 2.8, 1.1, 0, TAU); ctx.fill();
    ctx.strokeStyle = light; ctx.lineWidth = 0.7;
    const s = Math.sin(wob * 0.7) * 3;
    ctx.beginPath();
    ctx.moveTo(13, -2); ctx.quadraticCurveTo(22, -6 + s, 30, -12 + s);
    ctx.moveTo(13, 2); ctx.quadraticCurveTo(22, 6 - s, 30, 12 - s);
    ctx.stroke();
  }
  function drawFish(f) {
    if ((f.golden || f.big) && f.ttl < 3 && Math.floor(f.ttl * 6) % 2 === 0) return;
    const night = isNight();
    if (f.big) {
      ctx.save(); ctx.translate(f.x, f.y);
      ctx.fillStyle = 'rgba(255,236,150,0.22)';
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.fill();
      ctx.save(); ctx.rotate(clock * 1.2);
      ctx.setLineDash([7, 7]); ctx.strokeStyle = 'rgba(255,228,138,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU, r = 54, s = 3 + Math.sin(clock * 5 + i) * 1.5;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, TAU); ctx.fill();
      }
      ctx.restore();
      ctx.rotate(f.a); ctx.scale(2.6, 2.6);
      if (night) shrimpShape(true, f.wob); else fishShape(true, f.wob);
      ctx.restore();
      return;
    }
    if (night) {
      ctx.save(); ctx.translate(f.x, f.y);
      if (f.golden) {
        ctx.save(); ctx.rotate(clock * 1.5);
        ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,228,138,0.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.rotate(f.a);
      if (f.golden) ctx.scale(1.5, 1.5);
      shrimpShape(f.golden, f.wob);
      ctx.restore();
      return;
    }
    drawDayFish(f);
  }
  function drawDayFish(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.golden) {
      ctx.fillStyle = 'rgba(255,244,194,0.28)';
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
      ctx.save(); ctx.rotate(clock * 1.5);
      ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,228,138,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.fill();
    }
    ctx.rotate(f.a);
    if (f.golden) ctx.scale(1.5, 1.5);
    ctx.save(); ctx.translate(-8, 0); ctx.rotate(Math.sin(f.wob) * 0.4);
    ctx.fillStyle = f.golden ? C.goldTail : C.fishTail;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -6); ctx.lineTo(-7, 0); ctx.lineTo(-9, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = f.golden ? C.gold : C.fish;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = f.golden ? C.goldTail : C.fishTail;
    ctx.beginPath(); ctx.moveTo(-2, -4.6); ctx.quadraticCurveTo(2, -8, 5, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b2a33';
    ctx.beginPath(); ctx.arc(5.5, -1.2, 1.4, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawCreature(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.globalAlpha = Math.max(0, Math.min(c.born, c.ttl / 1.5, 1));
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
    if (isNight()) { drawNightCreature(c); ctx.restore(); ctx.globalAlpha = 1; return; }
    if (c.type === 'jelly') {
      ctx.rotate(c.a);
      const pulse = 1 + 0.12 * Math.sin(c.t * 5.2);
      ctx.strokeStyle = 'rgba(255,180,220,0.8)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const y = (i - 2) * 3.2;
        ctx.moveTo(-6, y);
        ctx.bezierCurveTo(-14, y + Math.sin(c.t * 4 + i) * 4, -20, y - Math.sin(c.t * 4 + i) * 4, -28, y + Math.sin(c.t * 3 + i) * 3);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,160,205,0.72)';
      ctx.beginPath(); ctx.ellipse(0, 0, 11 * pulse, 11 / pulse, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(236,84,150,0.85)';
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.785; ctx.beginPath(); ctx.arc(Math.cos(a) * 4.2, Math.sin(a) * 4.2, 2.6, 0, TAU); ctx.fill(); }
    } else if (c.type === 'octopus') {
      ctx.strokeStyle = '#8a49c9'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + c.a;
        const w = Math.sin(c.t * 5 + i) * 0.5;
        ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
        ctx.quadraticCurveTo(Math.cos(a + w) * 15, Math.sin(a + w) * 15, Math.cos(a - w * 0.6) * 21, Math.sin(a - w * 0.6) * 21);
      }
      ctx.stroke();
      ctx.fillStyle = '#a463d8';
      ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c99af0';
      ctx.beginPath(); ctx.arc(-3, -4, 2, 0, TAU); ctx.arc(3.5, 2.5, 1.6, 0, TAU); ctx.arc(-2, 4, 1.3, 0, TAU); ctx.fill();
      const ea = c.a;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(Math.cos(ea - 0.6) * 6, Math.sin(ea - 0.6) * 6, 2.6, 0, TAU); ctx.arc(Math.cos(ea + 0.6) * 6, Math.sin(ea + 0.6) * 6, 2.6, 0, TAU); ctx.fill();
      ctx.fillStyle = C.eye;
      ctx.beginPath(); ctx.arc(Math.cos(ea - 0.6) * 6.8, Math.sin(ea - 0.6) * 6.8, 1.2, 0, TAU); ctx.arc(Math.cos(ea + 0.6) * 6.8, Math.sin(ea + 0.6) * 6.8, 1.2, 0, TAU); ctx.fill();
    } else {
      ctx.rotate(c.a);
      const s = 1 + 0.05 * Math.sin(c.t * 3);
      ctx.scale(s, s);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 6 : 15;
        if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#ff8a4c'; ctx.fill();
      ctx.strokeStyle = '#c95a22'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = '#ffd0a8';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU - Math.PI / 2;
        for (const r of [4.5, 8, 11]) { ctx.moveTo(Math.cos(a) * r + 1.1, Math.sin(a) * r); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1.1, 0, TAU); }
      }
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // night versions: starfish → seahorse, jellyfish → glowing jelly, octopus → squid
  function drawNightCreature(c) {
    if (c.type === 'star') {
      const bob = Math.sin(c.t * 2.2) * 2.5;
      ctx.translate(0, bob);
      ctx.rotate(Math.sin(c.t * 1.3) * 0.15);
      ctx.scale(1.45, 1.45);
      ctx.fillStyle = '#ffb347'; ctx.strokeStyle = '#e07b20';
      ctx.save(); ctx.translate(-4.5, -1); ctx.rotate(Math.sin(c.t * 14) * 0.25);
      ctx.fillStyle = 'rgba(255,214,150,0.8)';
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-6, -2); ctx.lineTo(-6, 3); ctx.lineTo(0, 4); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 8, 0.15, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(1, -10, 4.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(3.5, -12); ctx.lineTo(10, -11.5); ctx.lineTo(10, -9.5); ctx.lineTo(3.5, -8.5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1, -13.5); ctx.lineTo(0, -17); ctx.lineTo(2.5, -13.5); ctx.fill();
      ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#ffb347';
      ctx.beginPath(); ctx.moveTo(0, 7); ctx.quadraticCurveTo(-1, 12, 2, 14); ctx.arc(4, 12, 2.8, Math.PI * 0.9, Math.PI * 2.6); ctx.stroke();
      ctx.strokeStyle = '#e07b20'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let i = -4; i <= 5; i += 2.2) { ctx.moveTo(1.5, i); ctx.lineTo(4.4, i); } ctx.stroke();
      ctx.fillStyle = '#1b2a33'; ctx.beginPath(); ctx.arc(2.4, -10.6, 1.1, 0, TAU); ctx.fill();
    } else if (c.type === 'jelly') {
      ctx.rotate(c.a);
      const pulse = 1 + 0.14 * Math.sin(c.t * 5.2);
      ctx.strokeStyle = 'rgba(140,235,255,0.85)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const y = (i - 2.5) * 3;
        ctx.moveTo(-6, y);
        ctx.bezierCurveTo(-15, y + Math.sin(c.t * 4 + i) * 4, -22, y - Math.sin(c.t * 4 + i) * 4, -32, y + Math.sin(c.t * 3 + i) * 3);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(120,230,255,0.55)';
      ctx.beginPath(); ctx.ellipse(0, 0, 12 * pulse, 12 / pulse, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(220,250,255,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(235,255,255,0.95)';
      ctx.beginPath(); ctx.arc(0, 0, 4 + Math.sin(c.t * 5.2) * 0.8, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(160,120,255,0.8)';
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.785; ctx.beginPath(); ctx.arc(Math.cos(a) * 7, Math.sin(a) * 7, 1.8, 0, TAU); ctx.fill(); }
    } else {
      // squid swims tail-first: mantle points along its motion
      ctx.rotate(c.a);
      ctx.strokeStyle = '#d9577f'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const y = (i - 3.5) * 1.6, w = Math.sin(c.t * 6 + i) * 2;
        ctx.moveTo(-6, y); ctx.quadraticCurveTo(-11, y + w, -15, y * 1.4 - w);
      }
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, -2); ctx.bezierCurveTo(-14, -4 + Math.sin(c.t * 4) * 3, -20, -2, -26, -5 + Math.sin(c.t * 4) * 3);
      ctx.moveTo(-6, 2); ctx.bezierCurveTo(-14, 4 - Math.sin(c.t * 4) * 3, -20, 2, -26, 5 - Math.sin(c.t * 4) * 3);
      ctx.stroke();
      ctx.fillStyle = '#f06f97';
      ctx.beginPath(); ctx.moveTo(-6, -5); ctx.quadraticCurveTo(10, -6, 16, 0); ctx.quadraticCurveTo(10, 6, -6, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9fbd';
      const fl = Math.sin(c.t * 8) * 1.5;
      ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(17, -8 - fl); ctx.lineTo(15, 0); ctx.lineTo(17, 8 + fl); ctx.lineTo(9, 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,235,0.8)';
      ctx.beginPath(); ctx.arc(2, -1.5, 1, 0, TAU); ctx.arc(6, 1.5, 1, 0, TAU); ctx.arc(9, -0.5, 0.9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-4, -3.6, 2, 0, TAU); ctx.arc(-4, 3.6, 2, 0, TAU); ctx.fill();
      ctx.fillStyle = C.eye;
      ctx.beginPath(); ctx.arc(-4.5, -3.6, 1, 0, TAU); ctx.arc(-4.5, 3.6, 1, 0, TAU); ctx.fill();
    }
  }

  function segAngle(s, i) { return Math.atan2(s[(i - 1) * 2 + 1] - s[i * 2 + 1], s[(i - 1) * 2] - s[i * 2]); }

  function drawFinPair(x, y, ang, r) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(2, -r * 0.5); ctx.lineTo(-r * 0.9, -r * 2.0); ctx.quadraticCurveTo(r * 0.5, -r * 1.7, r * 0.8, -r * 0.6);
    ctx.moveTo(2, r * 0.5); ctx.lineTo(-r * 0.9, r * 2.0); ctx.quadraticCurveTo(r * 0.5, r * 1.7, r * 0.8, r * 0.6);
    ctx.fill();
    ctx.restore();
  }

  // dark, slightly deeper copy of the dragon's outline: seen through the water while diving
  function drawSilhouette(d, k) {
    const s = d.segs, n = s.length / 2 - 1;
    const ox = 4 + 6 * k, oy = 6 + 8 * k;
    const wob = Math.sin(clock * 3) * 1.5 * k;
    ctx.globalAlpha = Math.min(1, k * 1.15);
    ctx.fillStyle = C.silhouette;
    ctx.beginPath();
    for (let i = n; i >= 1; i--) {
      const r = segR(i, n) * 1.08, x = s[i * 2] + ox + wob, y = s[i * 2 + 1] + oy;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.moveTo(d.x + ox + 16, d.y + oy);
    ctx.ellipse(d.x + ox + Math.cos(d.angle) * 3, d.y + oy + Math.sin(d.angle) * 3, 17, 12, d.angle, 0, TAU);
    ctx.fill();
    if (n >= 5) {
      const a1 = Math.max(2, Math.round(n * 0.22));
      ctx.save(); ctx.translate(ox + wob, oy);
      drawFinPair(s[a1 * 2], s[a1 * 2 + 1], segAngle(s, a1), segR(a1, n));
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawDragon(d) {
    const s = d.segs, n = s.length / 2 - 1;
    const baseAlpha = ctx.globalAlpha;

    // shadow on the sea floor
    ctx.fillStyle = 'rgba(4,58,68,0.22)';
    ctx.beginPath();
    for (let i = n; i >= 1; i--) {
      const r = segR(i, n), x = s[i * 2] + 7, y = s[i * 2 + 1] + 10;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.moveTo(d.x + 7 + 16, d.y + 10);
    ctx.ellipse(d.x + 7 + Math.cos(d.angle) * 3, d.y + 10 + Math.sin(d.angle) * 3, 17, 12, d.angle, 0, TAU);
    ctx.fill();

    // tail fin
    ctx.fillStyle = skin.base;
    {
      const a = segAngle(s, n), x = s[n * 2], y = s[n * 2 + 1];
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.sin(clock * 8) * 0.25);
      ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(-17, -11); ctx.quadraticCurveTo(-11, 0, -18, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = skin.fin; ctx.globalAlpha = baseAlpha * 0.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -7); ctx.lineTo(-10, 0); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = baseAlpha;
      ctx.restore();
    }
    ctx.fillStyle = skin.fin;
    if (n >= 5) {
      const a1 = Math.max(2, Math.round(n * 0.22));
      drawFinPair(s[a1 * 2], s[a1 * 2 + 1], segAngle(s, a1), segR(a1, n));
      const a2 = Math.round(n * 0.55);
      if (a2 > a1 + 3) drawFinPair(s[a2 * 2], s[a2 * 2 + 1], segAngle(s, a2), segR(a2, n) * 0.85);
    }

    // textured body segments, tail to head
    const nv = sprites.length;
    for (let i = n; i >= 1; i--) {
      const r = segR(i, n), a = segAngle(s, i);
      const size = (r * SPR) / SPR_R;
      const ca = Math.cos(a) * RS, sa = Math.sin(a) * RS;
      ctx.setTransform(ca, sa, -sa, ca, (s[i * 2] - RVX) * RS, (s[i * 2 + 1] - RVY) * RS);
      ctx.drawImage(sprites[i % nv], -size / 2, -size / 2, size, size);
    }
    setWorld();
    // light from the top-left, fixed in the world
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    for (let i = 1; i <= n; i++) {
      const r = segR(i, n) * 0.32, x = s[i * 2] - r * 1.1, y = s[i * 2 + 1] - r * 1.5;
      ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();

    // head (0.72 scale of the original design)
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.angle); ctx.scale(0.72, 0.72);
    ctx.fillStyle = skin.fin;
    ctx.beginPath();
    ctx.moveTo(-8, -12); ctx.lineTo(-34, -26); ctx.lineTo(-14, -4); ctx.closePath();
    ctx.moveTo(-8, 12); ctx.lineTo(-34, 26); ctx.lineTo(-14, 4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = skin.base; ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(2, 0, 24, 18, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(22, 0, 14, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = skin.dark; ctx.globalAlpha = baseAlpha * 0.5; ctx.lineWidth = 2;
    ctx.beginPath();
    for (const y of [-7, 0, 7]) { ctx.moveTo(-6, y - 5); ctx.arc(-6, y, 5, -Math.PI / 2, Math.PI / 2, true); }
    ctx.stroke();
    ctx.globalAlpha = baseAlpha;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.arc(31, -4, 1.6, 0, TAU); ctx.arc(31, 4, 1.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(10, -10, 5.5, 0, TAU); ctx.moveTo(15.5, 10); ctx.arc(10, 10, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = C.eye;
    ctx.beginPath(); ctx.arc(12, -10, 2.8, 0, TAU); ctx.moveTo(14.8, 10); ctx.arc(12, 10, 2.8, 0, TAU); ctx.fill();
    const wv = Math.sin(clock * 6) * 4;
    ctx.strokeStyle = skin.fin; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(32, -8); ctx.bezierCurveTo(46, -18, 54, -8 + wv, 66, -20 + wv);
    ctx.moveTo(32, 8); ctx.bezierCurveTo(46, 18, 54, 8 - wv, 66, 20 - wv);
    ctx.stroke();
    ctx.restore();
  }

  // ================================================================ sizing + loop
  let resizeTimer = null;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cssW = window.innerWidth; cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    zoom = clamp(Math.min(cssW, cssH) / 720, 0.6, 1.15);
    const ts = clamp(zoom * dpr, 0.6, 1.3);
    if (Math.abs(ts - tileScale) > 0.05) { tileScale = ts; clearTiles(); }
    const vw = cssW / zoom, vh = cssH / zoom;
    maxTiles = (Math.ceil(vw / TILE) + 3) * (Math.ceil(vh / TILE) + 3) + 4;
    setupMinimap();
    needsRender = true;
  }
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (state !== 'paused') { update(dt); render(); }
    else if (needsRender) render();
    needsRender = false;
    requestAnimationFrame(frame);
  }

  // ================================================================ boot
  const VERSION = window.SEA_DRAGON_VERSION || 'dev';
  const BUILD = window.SEA_DRAGON_BUILD || 'local';
  const versionLabel = 'v' + VERSION + (BUILD && BUILD !== 'local' ? ' · ' + BUILD : '');
  document.querySelectorAll('.version').forEach((n) => { n.textContent = versionLabel; });
  store.load();
  nightK = store.data.settings.night ? 1 : 0;
  applySettings();
  applySpeed();
  // browsers only allow sound after the first tap or key press
  const unlockAudio = () => initAudio();
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  diffKey = store.data.settings.diff;
  diff = DIFFS[diffKey];
  buildSkinPicker();
  setSkin(store.data.settings.skin);
  resize();
  setDiff(diffKey);
  toMenu();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { needsRender = true; });
  requestAnimationFrame((t) => { last = t; frame(t); });

  // exposed for debugging in the console
  window.seaDragon = {
    version: VERSION, build: BUILD,
    bot: false, botBoost: false,
    get state() { return state; },
    get stats() { return { score, fishEaten, creaturesEaten, level, len: Math.floor(dragon.len), combo, boosters: cells.filter((f) => f >= 0.999).length, cells: cells.map((f) => +f.toFixed(2)), chargeIdx, sub: +sub.toFixed(2), creatures: creatures.length, tiles: tiles.size }; },
    giveBooster() { const i = cells.findIndex((f) => f < 0.999); if (i >= 0) { cells[i] = 1; if (i === chargeIdx) { chargeIdx = -1; chargeT = 0; } } },
    get underBoatTest() { return { sub }; },
    spawnBigFish() { spawnBigFish(); },
    get boats() { return boats.map((b) => ({ kind: b.kind, x: Math.round(b.x), y: Math.round(b.y), v: Math.round(b.v), path: b.path.length, wait: +b.wait.toFixed(1) })); },
    get world() { return { nav: nav.length, lighthouses: lighthouses.length, birds: birds.length, crabs: crabs.length }; },
    unlockCreatures() { fishEaten = Math.max(fishEaten, CREATURES.octopus.unlock); creaturesOn = true; creatureTimer = 0; },
    get ambient() { return amb ? { running: actx.state, nextWave: +amb.nextWave.toFixed(1) } : null; },
    store, startGame, toMenu,
  };
})();
