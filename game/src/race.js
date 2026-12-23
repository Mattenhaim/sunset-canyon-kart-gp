// Sunset Canyon GP — race rules: kart physics, rival AI, items, laps.
// Pure simulation with no DOM access, so the screenshot scenes and the
// headless full-race test drive exactly the code a player races against.

import { SEGMENT_LENGTH, TOTAL_LAPS, findSegment } from './track.js';

export const MAX_SPEED = 12000;
export const BOOST_SPEED = 17400;
const ACCEL = 6200;
const BRAKE = 11500;
const DECEL = 2600;
const OFFROAD_LIMIT = 4300;
const OFFROAD_DECEL = 8200;
const CENTRIFUGAL = 0.30;

export const RIVALS = [
  { name: 'RUBY', color: '#e63b4e', dark: '#9c1f30', base: 10450 },
  { name: 'SOL', color: '#f5b921', dark: '#b57e0a', base: 10280 },
  { name: 'VIOLET', color: '#8b5cf6', dark: '#5b34b8', base: 10120 },
  { name: 'MINT', color: '#2fbf71', dark: '#177a45', base: 9960 },
  { name: 'CORAL', color: '#ff7a45', dark: '#c24e22', base: 9820 },
  { name: 'SKY', color: '#35a7e8', dark: '#1c6ea3', base: 9680 },
  { name: 'ROSE', color: '#ef6fb0', dark: '#b83d7c', base: 9540 },
];
export const PLAYER_COLOR = { color: '#14c8b8', dark: '#0a7d72' };
export const ITEMS = ['boost', 'shield', 'comet'];

export function createRace(track, seed = 7) {
  let rngState = seed >>> 0;
  const rand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  const state = {
    mode: 'title', // title -> countdown -> race -> finished
    time: 0,
    raceTime: 0,
    countdown: 3.6,
    countShown: 4,
    banner: '',
    bannerUntil: 0,
    events: [],
    particles: [],
    comet: null,
    player: {
      name: 'YOU', total: 0, x: 0.42, speed: 0, steer: 0,
      item: null, roulette: 0, boost: 0, shield: 0, spin: 0,
      drifting: false, driftDir: 0, driftCharge: 0, coins: 0,
      lap: 1, position: 8, finished: false, finishTime: 0,
      bumpCooldown: 0, offroad: false, onShortcut: false,
    },
    rivals: RIVALS.map((r, i) => ({
      ...r,
      total: 2050 - Math.floor(i / 2) * 420,
      x: i % 2 === 0 ? -0.45 : 0.45,
      speed: 0, spin: 0, phase: rand() * Math.PI * 2,
      finished: false, finishTime: 0, wobble: 0.75 + rand() * 0.5,
    })),
  };

  function banner(text, seconds = 1.6) {
    state.banner = text;
    state.bannerUntil = state.time + seconds;
  }
  function event(type) { state.events.push(type); }

  function positionOf(total) {
    let pos = 1;
    for (const r of state.rivals) if (r.total > total) pos++;
    return pos;
  }

  function spawnParticles(kind, count) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        kind,
        x: 0.5 + (rand() - 0.5) * 0.16,
        y: 0.95 + (rand() - 0.5) * 0.02,
        vx: (rand() - 0.5) * 0.35,
        vy: rand() * 0.10,
        life: 0.45 + rand() * 0.4,
        size: 3 + rand() * 7,
      });
    }
  }

  function useItem() {
    const p = state.player;
    if (!p.item || p.spin > 0 || state.mode !== 'race') return;
    const item = p.item;
    p.item = null;
    if (item === 'boost') {
      p.boost = Math.max(p.boost, 2.8);
      banner('TURBO BOOST!', 1.1);
      event('boost');
    } else if (item === 'shield') {
      p.shield = 9;
      banner('BUBBLE SHIELD UP!', 1.1);
      event('shield');
    } else if (item === 'comet') {
      let target = null;
      let bestGap = 14000;
      for (const r of state.rivals) {
        const gap = r.total - p.total;
        if (gap > 300 && gap < bestGap && !r.finished) { bestGap = gap; target = r; }
      }
      if (target) {
        state.comet = { target, gap: 0, x: p.x };
        banner('COMET AWAY!', 1.0);
      } else {
        p.boost = Math.max(p.boost, 1.6);
        banner('COMET BOOST!', 1.0);
      }
      event('comet');
    }
  }

  function updatePlayer(dt, input) {
    const p = state.player;
    const seg = findSegment(track, p.total + 1150 * 0.84);
    const speedPercent = p.speed / MAX_SPEED;
    const dx = dt * 2.35 * Math.min(1, speedPercent + 0.12);

    p.steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const wasDrifting = p.drifting;
    p.drifting = input.drift && p.steer !== 0 && p.speed > 6400 && p.spin <= 0;
    if (p.drifting) {
      p.driftDir = p.steer;
      p.driftCharge = Math.min(1.6, p.driftCharge + dt);
      if (Math.random() < 0.75) spawnParticles(p.driftCharge > 0.55 ? 'spark' : 'smoke', 2);
    } else if (wasDrifting) {
      if (p.driftCharge > 0.55) {
        p.boost = Math.max(p.boost, 0.9 + p.driftCharge * 0.8);
        banner('DRIFT BOOST!', 0.9);
        event('boost');
      }
      p.driftCharge = 0;
    }

    if (p.spin > 0) {
      p.spin -= dt;
      p.speed = Math.max(0, p.speed - BRAKE * 0.55 * dt);
    } else {
      const steerPower = p.drifting ? 1.55 : 1;
      p.x += dx * p.steer * steerPower;
      p.x -= dx * speedPercent * seg.curve * CENTRIFUGAL * (p.drifting ? 0.55 : 1);

      const topSpeed = p.boost > 0 ? BOOST_SPEED : MAX_SPEED;
      if (input.up) p.speed += ACCEL * (p.boost > 0 ? 1.5 : 1) * dt;
      else if (input.down) p.speed -= BRAKE * dt;
      else p.speed -= DECEL * dt;
      if (p.speed > topSpeed) p.speed = Math.max(topSpeed, p.speed - DECEL * 1.6 * dt);
    }

    p.onShortcut = seg.shortcut && p.x > 1.02 && p.x < 2.05;
    p.offroad = Math.abs(p.x) > 1.02 && !p.onShortcut;
    if (p.offroad && p.speed > OFFROAD_LIMIT) {
      p.speed -= OFFROAD_DECEL * dt;
      if (Math.random() < 0.6) spawnParticles('dust', 2);
    }
    p.x = Math.max(-2.35, Math.min(2.35, p.x));
    p.speed = Math.max(0, p.speed);
    if (p.boost > 0) { p.boost -= dt; spawnParticles('flame', 2); }
    if (p.shield > 0) p.shield -= dt;
    if (p.bumpCooldown > 0) p.bumpCooldown -= dt;
    p.total += p.speed * dt;

    // Lap bookkeeping.
    const lapNow = Math.floor(p.total / track.trackLength) + 1;
    if (!p.finished && lapNow > p.lap && lapNow <= TOTAL_LAPS) {
      p.lap = lapNow;
      banner(lapNow === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${lapNow} / ${TOTAL_LAPS}`, 1.8);
      event('lap');
    }
    if (!p.finished && p.total >= TOTAL_LAPS * track.trackLength) {
      p.finished = true;
      p.finishTime = state.raceTime;
      p.lap = TOTAL_LAPS;
      state.mode = 'finished';
      event('finish');
    }
    p.position = positionOf(p.total);
  }

  function updatePickups(dt) {
    const p = state.player;
    const seg = findSegment(track, p.total + 1150 * 0.84);
    for (const box of seg.itemBoxes) {
      if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; continue; }
      if (Math.abs(p.x - box.x) < 0.34 && !p.item && p.roulette <= 0 && state.mode === 'race') {
        box.active = false;
        box.respawn = 9;
        p.roulette = 0.75;
        event('pickup');
      }
    }
    if (p.roulette > 0) {
      p.roulette -= dt;
      if (p.roulette <= 0) {
        // Comeback weighting: the further back you are, the stronger the item.
        const roll = rand();
        if (p.position >= 6) p.item = roll < 0.45 ? 'boost' : roll < 0.8 ? 'comet' : 'shield';
        else if (p.position >= 3) p.item = roll < 0.4 ? 'boost' : roll < 0.65 ? 'comet' : 'shield';
        else p.item = roll < 0.35 ? 'shield' : roll < 0.7 ? 'boost' : 'comet';
        banner({ boost: 'GOT: TURBO BOOST!', shield: 'GOT: BUBBLE SHIELD!', comet: 'GOT: HOMING COMET!' }[p.item], 1.2);
        event('item');
      }
    }
    for (const coin of seg.coins) {
      if (!coin.active) { coin.respawn -= dt; if (coin.respawn <= 0) coin.active = true; continue; }
      if (Math.abs(p.x - coin.x) < 0.3 && state.mode === 'race') {
        coin.active = false;
        coin.respawn = 12;
        p.coins++;
        p.speed = Math.min(BOOST_SPEED, p.speed + 260);
        event('coin');
      }
    }
    for (const pad of seg.pads) {
      if (Math.abs(p.x - pad.x) < 0.38 && p.speed > 3000 && state.mode === 'race') {
        if (p.boost < 0.4) { banner('BOOST PAD!', 0.8); event('boost'); }
        p.boost = Math.max(p.boost, 1.25);
      }
    }
  }

  function updateRivals(dt) {
    const p = state.player;
    for (const r of state.rivals) {
      if (r.finished) { r.speed = Math.max(0, r.speed - DECEL * dt); r.total += r.speed * dt; continue; }
      const seg = findSegment(track, r.total + 900);
      let target = r.base * (1 - Math.min(0.30, Math.abs(seg.curve) * 0.045));
      // Gentle rubber-banding keeps the pack in sight without deciding the race.
      const gap = r.total - p.total;
      if (gap > 16000) target *= 0.94;
      else if (gap < -16000) target *= 1.045;
      if (r.spin > 0) {
        r.spin -= dt;
        target = 1400;
      }
      const rate = r.speed < target ? 4300 : 7800;
      r.speed += Math.max(-rate * dt, Math.min(rate * dt, target - r.speed));
      const racingLine = Math.max(-0.62, Math.min(0.62, -seg.curve * 0.13 + Math.sin(state.time * r.wobble + r.phase) * 0.34));
      r.x += Math.max(-dt * 0.85, Math.min(dt * 0.85, racingLine - r.x));
      r.total += r.speed * dt;
      if (r.total >= TOTAL_LAPS * track.trackLength) {
        r.finished = true;
        r.finishTime = state.raceTime;
      }
      // Contact with the player: a shield or a boost turns the tables.
      if (state.mode === 'race' && p.bumpCooldown <= 0 && Math.abs(r.total - p.total) < 300 && Math.abs(r.x - p.x) < 0.40) {
        p.bumpCooldown = 1.4;
        if (p.shield > 0 || p.boost > 0.35) {
          if (r.spin <= 0) { r.spin = 2.1; banner(`${r.name} SPINS OUT!`, 1.2); event('spin'); }
        } else if (p.spin <= 0 && p.speed > 2500) {
          p.spin = 1.05;
          p.speed *= 0.42;
          banner('YOU SPIN!', 1.1);
          event('spin');
        }
      }
    }
  }

  function updateComet(dt) {
    const c = state.comet;
    if (!c) return;
    c.gap += 21000 * dt;
    c.x += (c.target.x - c.x) * Math.min(1, dt * 5);
    if (c.gap >= c.target.total - state.player.total - 200 || c.target.finished) {
      if (c.target.spin <= 0) {
        c.target.spin = 2.3;
        banner(`COMET HIT! ${c.target.name} SPINS!`, 1.5);
      }
      event('hit');
      state.comet = null;
    }
  }

  function update(dt, input) {
    state.time += dt;
    state.events.length = 0;
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += dt * 0.12;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);

    if (state.mode === 'title') return;
    if (state.mode === 'countdown') {
      state.countdown -= dt;
      const shown = Math.ceil(state.countdown - 0.6);
      if (shown !== state.countShown && shown >= 0) {
        state.countShown = shown;
        event(shown === 0 ? 'go' : 'count');
      }
      if (state.countdown <= 0.6) {
        state.mode = 'race';
        banner('GO!', 1.0);
      }
      return;
    }
    if (state.mode === 'finished') {
      // Let the pack roll on behind the results board.
      updateRivals(dt);
      return;
    }
    state.raceTime += dt;
    if (input.itemPressed) useItem();
    updatePlayer(dt, input);
    updateRivals(dt);
    updatePickups(dt);
    updateComet(dt);
  }

  function standings() {
    const rows = [
      { name: 'YOU', color: PLAYER_COLOR.color, total: state.player.total, finished: state.player.finished, finishTime: state.player.finishTime, you: true },
      ...state.rivals.map((r) => ({ name: r.name, color: r.color, total: r.total, finished: r.finished, finishTime: r.finishTime, you: false })),
    ];
    rows.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.total - a.total;
    });
    return rows;
  }

  return { state, update, standings, banner };
}

export { SEGMENT_LENGTH, TOTAL_LAPS };
