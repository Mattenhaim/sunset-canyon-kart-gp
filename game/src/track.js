// Sunset Canyon GP — the circuit: a pseudo-3D road built from segments.
// Each segment carries its curve, height, roadside sprites, item boxes,
// sun coins and boost pads. The layout is fixed (no randomness at load
// beyond a seeded scatter), so every race and screenshot is reproducible.

export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2000;
export const RUMBLE_LENGTH = 3;
export const DRAW_DISTANCE = 170;
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const TOTAL_LAPS = 3;

const COLORS = {
  light: { road: '#4a4a58', grass: '#e8a558', rumble: '#f4f1e6', lane: '#ffd76a' },
  dark: { road: '#434350', grass: '#dd9450', rumble: '#d64541', lane: null },
  start: { road: '#4a4a58', grass: '#e8a558', rumble: '#f4f1e6', lane: null },
};

// Small deterministic PRNG so the roadside scatter is the same every load.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

export function buildTrack() {
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      shortcut: false,
      sprites: [],
      itemBoxes: [],
      coins: [],
      pads: [],
      p1: { world: { x: 0, y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      color: Math.floor(n / RUMBLE_LENGTH) % 2 ? COLORS.dark : COLORS.light,
      fog: 0,
      clip: 0,
      looped: false,
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, hillY) {
    const startY = lastY;
    const endY = startY + hillY * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  // The lap, in order: grid straight, canyon sweep, hairpin, the shortcut
  // shelf, S-curves over the ridge, and the run home past the grandstand.
  addRoad(28, 28, 28, 0, 0); // start / finish straight
  addRoad(30, 34, 30, 2.2, 6); // gentle right, climbing
  addRoad(26, 26, 26, -1.4, -4); // left kink over the crest
  addRoad(34, 30, 34, -4.6, -8); // hairpin left, dropping
  addRoad(24, 30, 24, 0.8, 2); // item-box straight
  const shortcutStart = segments.length + 18;
  addRoad(36, 44, 36, 3.4, 4); // long right sweep — shortcut shelf outside
  const shortcutEnd = segments.length - 18;
  addRoad(28, 24, 28, -3.2, 10); // S-curve left, up the ridge
  addRoad(28, 24, 28, 3.0, -6); // S-curve right, off the ridge
  addRoad(30, 30, 30, -2.0, -8); // fast left downhill
  addRoad(26, 26, 26, 1.6, 4); // last right onto the home straight
  // Close the loop back to the start height.
  addRoad(24, 20, 24, 0, -lastY / SEGMENT_LENGTH);

  for (let i = shortcutStart; i < shortcutEnd; i++) segments[i].shortcut = true;
  for (let i = 0; i < RUMBLE_LENGTH; i++) segments[i].color = COLORS.start;

  const rand = mulberry32(20261223);
  const spriteKinds = ['cactus', 'rock', 'cactus', 'bush', 'sign', 'rock', 'totem'];
  for (let i = 8; i < segments.length; i++) {
    const seg = segments[i];
    if (rand() < 0.62) {
      seg.sprites.push({ kind: spriteKinds[Math.floor(rand() * spriteKinds.length)], offset: -(1.7 + rand() * 2.6), scale: 0.8 + rand() * 0.9 });
    }
    if (rand() < 0.62 && !seg.shortcut) {
      seg.sprites.push({ kind: spriteKinds[Math.floor(rand() * spriteKinds.length)], offset: 1.7 + rand() * 2.6, scale: 0.8 + rand() * 0.9 });
    }
    if (i % 47 === 0) seg.sprites.push({ kind: 'billboard', offset: i % 94 === 0 ? -2.5 : 2.5, scale: 1.15, text: ['TURBO!', 'DRIFT = BOOST', 'SUNSET GP', 'GO! GO! GO!'][Math.floor(i / 47) % 4] });
  }
  // Grandstand, start gantry and the shortcut arch are placed by hand.
  for (let i = 2; i < 22; i += 4) {
    segments[i].sprites.push({ kind: 'grandstand', offset: -3.1, scale: 1.5 });
    segments[i].sprites.push({ kind: 'grandstand', offset: 3.1, scale: 1.5 });
  }
  segments[3].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });
  segments[shortcutStart - 2].sprites.push({ kind: 'arch', offset: 1.55, scale: 1 });
  segments[shortcutStart - 6].sprites.push({ kind: 'billboard', offset: 2.4, scale: 1.2, text: 'SHORTCUT →' });

  // Item boxes in rows of three, sun coins in arcs, boost pads in pairs.
  for (let i = 70; i < segments.length - 30; i += 86) {
    for (const x of [-0.55, 0, 0.55]) segments[i].itemBoxes.push({ x, active: true, respawn: 0 });
  }
  for (let i = 40; i < segments.length - 20; i += 64) {
    for (let k = 0; k < 5; k++) {
      segments[i + k * 2].coins.push({ x: Math.sin(k / 4 * Math.PI) * 0.7 - 0.35, active: true, respawn: 0 });
    }
  }
  for (let i = 120; i < segments.length - 30; i += 150) {
    segments[i].pads.push({ x: -0.45 });
    segments[i].pads.push({ x: 0.45 });
  }
  // A boost pad waits on the shortcut shelf — the reward for taking it.
  segments[Math.floor((shortcutStart + shortcutEnd) / 2)].pads.push({ x: 1.5 });

  const trackLength = segments.length * SEGMENT_LENGTH;

  // Minimap outline: a stylised closed circuit (the pseudo-3D road itself
  // never closes geometrically), sampled once per segment so a kart's
  // progress maps straight onto it. The notch is the hairpin.
  const control = [
    [0.50, 0.94], [0.80, 0.90], [0.96, 0.68], [0.89, 0.45], [0.69, 0.53],
    [0.61, 0.31], [0.79, 0.15], [0.53, 0.06], [0.29, 0.12], [0.14, 0.31],
    [0.31, 0.49], [0.12, 0.67], [0.21, 0.89],
  ];
  const minimap = [];
  const catmull = (p0, p1, p2, p3, t) => {
    const t2 = t * t; const t3 = t2 * t;
    return [0, 1].map((axis) => 0.5 * (
      2 * p1[axis]
      + (-p0[axis] + p2[axis]) * t
      + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2
      + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3
    ));
  };
  for (let i = 0; i < segments.length; i++) {
    const f = (i / segments.length) * control.length;
    const idx = Math.floor(f) % control.length;
    const pt = catmull(
      control[(idx + control.length - 1) % control.length],
      control[idx],
      control[(idx + 1) % control.length],
      control[(idx + 2) % control.length],
      f - Math.floor(f),
    );
    minimap.push({ x: pt[0], y: pt[1] });
  }

  return { segments, trackLength, shortcutStart, shortcutEnd, minimap };
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(idx + n) % n];
}
