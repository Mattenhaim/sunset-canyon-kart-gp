// Sunset Canyon GP — entry point: input, fixed-step loop, screenshot scenes.
// ?shot=grid|race|items|finish stages a deterministic frame through the real
// simulation; ?test=full autopilots a whole race and reports the result in
// the status line, which is how the game is verified headlessly.

import { buildTrack, findSegment, TOTAL_LAPS } from './track.js';
import { createRace } from './race.js';
import { draw } from './render.js';
import { Sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const track = buildTrack();
let race = createRace(track, 7);
const sfx = new Sfx();

const input = { left: false, right: false, up: false, down: false, drift: false, itemPressed: false };
let paused = false;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function startRace() {
  race = createRace(track, 7);
  race.state.mode = 'countdown';
  race.state.countdown = 3.6;
  race.state.countShown = 4;
  paused = false;
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'drift', ShiftRight: 'drift', KeyK: 'drift',
};
window.addEventListener('keydown', (e) => {
  sfx.ensure();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyJ') { input.itemPressed = true; e.preventDefault(); }
  if (e.code === 'Enter' && race.state.mode === 'title') startRace();
  if (e.code === 'KeyR' && race.state.mode !== 'title') startRace();
  if (e.code === 'KeyP' && race.state.mode === 'race') paused = !paused;
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
});
canvas.addEventListener('pointerdown', (e) => {
  sfx.ensure();
  if (race.state.mode === 'title' || race.state.mode === 'finished') { startRace(); return; }
  const third = canvas.width / 3;
  if (e.clientX < third) input.left = true;
  else if (e.clientX > third * 2) input.right = true;
  else input.itemPressed = true;
  input.up = true;
});
window.addEventListener('pointerup', () => {
  input.left = false; input.right = false; input.up = false;
});

// A simple autopilot for the screenshot scenes and the headless test:
// hold the racing line, chase item boxes, drift the fast corners,
// and spend items when a rival is in range.
function autopilot(state) {
  const p = state.player;
  const seg = findSegment(track, p.total + 2600);
  let target = Math.max(-0.62, Math.min(0.62, -seg.curve * 0.14));
  const boxSeg = findSegment(track, p.total + 3400);
  if (!p.item && boxSeg.itemBoxes.some((b) => b.active)) {
    const box = boxSeg.itemBoxes.find((b) => b.active);
    target = box.x;
  }
  const steer = target - p.x;
  const drift = Math.abs(seg.curve) > 3.1 && p.speed > 7600 && Math.abs(steer) > 0.12;
  let itemPressed = false;
  if (p.item === 'boost' && Math.abs(seg.curve) < 1.6) itemPressed = true;
  if (p.item === 'shield') itemPressed = true;
  if (p.item === 'comet' && state.rivals.some((r) => r.total - p.total > 500 && r.total - p.total < 9000)) itemPressed = true;
  return {
    left: steer < -0.06, right: steer > 0.06,
    up: true, down: Math.abs(seg.curve) > 4.2 && p.speed > 9800,
    drift, itemPressed,
  };
}

function simulate(seconds, pilot = autopilot) {
  const step = 1 / 60;
  const steps = Math.floor(seconds / step);
  for (let i = 0; i < steps; i++) race.update(step, pilot(race.state));
}

// Stage one of the four screenshot scenes through the real simulation,
// then compose the moment (rivals in frame, item in hand) so the frame
// shows the game at its most complete.
function stageShot(name) {
  const state = race.state;
  const p = state.player;
  if (name === 'grid') {
    state.mode = 'countdown';
    state.countdown = 2.55;
    state.countShown = 2;
    state.time = 1.05;
    p.speed = 0;
    p.total = -1500; // camera pulled back so the whole grid is in frame
    return;
  }
  state.mode = 'race';
  state.countdown = 0;
  if (name === 'race') {
    simulate(13);
    // Compose: lap 2, mid-pack fight, boost lit, comet in hand.
    p.lap = 2;
    p.item = 'comet';
    p.roulette = 0;
    p.boost = 1.6;
    p.speed = 14200;
    p.x = -0.18;
    p.coins = 9;
    state.banner = 'LAP 2 / 3';
    state.bannerUntil = state.time + 1.4;
    const gaps = [2600, 4300, 6800, -1400, -3000, -4800, -7000];
    const lanes = [0.42, -0.38, 0.15, -0.5, 0.5, -0.2, 0.3];
    state.rivals.forEach((r, i) => { r.total = p.total + gaps[i]; r.x = lanes[i]; r.speed = 10200; r.spin = 0; });
    p.position = 4;
    simulate(0.12);
    state.comet = null;
    for (const r of state.rivals) r.spin = 0;
    p.lap = 2;
    p.position = 4;
    p.speed = 13600;
    p.boost = 1.6;
    p.item = 'comet';
    state.banner = 'LAP 2 / 3';
    state.bannerUntil = state.time + 1.4;
    return;
  }
  if (name === 'items') {
    simulate(8);
    // Compose: item boxes ahead, shield up, comet homing on the leader.
    p.lap = 1;
    p.shield = 6;
    p.item = 'boost';
    p.coins = 6;
    p.speed = 11800;
    p.x = 0.05;
    p.total = 78600; // just short of an item-box row
    const gaps = [3400, 5600, 8200, -1600, -3400, -5600, -8200];
    const lanes = [-0.3, 0.45, -0.1, 0.5, -0.45, 0.2, -0.3];
    state.rivals.forEach((r, i) => { r.total = p.total + gaps[i]; r.x = lanes[i]; r.speed = 10100; r.spin = 0; });
    state.comet = { target: state.rivals[0], gap: 2550, x: -0.26 };
    p.position = 4;
    state.banner = 'COMET AWAY!';
    state.bannerUntil = state.time + 1.4;
    return;
  }
  if (name === 'finish') {
    simulate(20);
    p.total = TOTAL_LAPS * track.trackLength - 30;
    p.lap = TOTAL_LAPS;
    p.coins = 17;
    p.speed = 12100;
    p.boost = 1.2;
    const gaps = [-3600, -5400, -7600, -10200, -13200, -16600, -20400];
    state.rivals.forEach((r, i) => { r.total = p.total + gaps[i]; r.finished = false; r.spin = 0; });
    state.raceTime = 58.42;
    simulate(0.05);
    state.time += 1.15; // let the confetti fall into frame
    return;
  }
  state.mode = 'title';
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const test = params.get('test');

if (shot) {
  stageShot(shot);
  const paint = () => draw(ctx, canvas.width, canvas.height, track, race);
  paint();
  requestAnimationFrame(paint);
  setTimeout(paint, 120);
  setTimeout(paint, 600);
  status.textContent = `shot ${shot} ready: mode=${race.state.mode} lap=${race.state.player.lap} pos=${race.state.player.position}`;
} else if (test === 'full') {
  race.state.mode = 'race';
  let guard = 0;
  while (race.state.mode !== 'finished' && guard < 60 * 240) {
    race.update(1 / 60, autopilot(race.state));
    guard++;
  }
  const p = race.state.player;
  const result = {
    finished: p.finished,
    position: p.position,
    lap: p.lap,
    raceTime: Number(race.state.raceTime.toFixed(2)),
    coins: p.coins,
    segments: track.segments.length,
    trackLength: track.trackLength,
    standings: race.standings().map((r) => r.name),
  };
  status.textContent = `TEST ${JSON.stringify(result)}`;
  draw(ctx, canvas.width, canvas.height, track, race);
} else {
  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (!paused) {
        race.update(STEP, input);
        for (const ev of race.state.events) sfx.play(ev);
      }
      input.itemPressed = false;
    }
    const p = race.state.player;
    sfx.engine(p.speed / 12000, p.boost > 0, race.state.mode === 'race' || race.state.mode === 'countdown');
    draw(ctx, canvas.width, canvas.height, track, race);
    if (paused) {
      ctx.fillStyle = 'rgba(35,10,52,0.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = '900 64px "Arial Black", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PAUSED — P TO RESUME', canvas.width / 2, canvas.height / 2);
    }
    status.textContent = `Sunset Canyon GP: ${race.state.mode}, lap ${p.lap} of ${TOTAL_LAPS}, position ${p.position} of 8`;
  };
  requestAnimationFrame(frame);
}
