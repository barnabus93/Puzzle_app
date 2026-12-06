// Turbo Dash — pure game logic (no DOM). Loaded by index.html before app.js
// (as window.RacerLogic) and required directly by tools/turbo-dash-bot.js, so
// the game and its verification bot run exactly the same code.
//
// World units: the road is ROAD_W wide and runs "up" the screen; `d` is the
// distance along the track and `x` is the sideways position. The road gently
// curves: roadCenter(track, d) gives its center x at any distance.
(function (root) {
  'use strict';

  const ROAD_W = 200, LANES = 4, LANE_W = ROAD_W / LANES;
  const EDGE = 124;       // how far from the road center a car can drift (onto the grass)
  const VIEW_W = 330;     // world width shown across the screen

  // Three vehicles: faster ones are a little wider/longer and steer slower.
  const CARS = {
    scooter: { name: 'Zippy Scooter', top: 250, accel: 300, steer: 330, w: 16, len: 26, speedStars: 1, handleStars: 3,
      body: '#ffc93c', dark: '#d69a10', accent: '#ff6b9a' },
    coupe: { name: 'Blue Coupe', top: 325, accel: 320, steer: 300, w: 20, len: 32, speedStars: 2, handleStars: 2,
      body: '#3aa8ff', dark: '#1f6fbf', accent: '#ffffff' },
    rocket: { name: 'Red Rocket', top: 400, accel: 340, steer: 275, w: 22, len: 36, speedStars: 3, handleStars: 1,
      body: '#ff4d5e', dark: '#b8283a', accent: '#ffd23f' },
  };
  const CAR_ORDER = ['scooter', 'coupe', 'rocket'];

  // Obstacles: footprint (w x dep) and drawn height h. Oil is flat and only
  // makes you slide; boost pads speed you up; everything else is a bump.
  const OBST = {
    cone: { w: 14, dep: 14, h: 14 },
    barrel: { w: 20, dep: 20, h: 22 },
    crate: { w: 26, dep: 24, h: 22 },
    rock: { w: 28, dep: 22, h: 16 },
    tires: { w: 22, dep: 22, h: 16 },
    log: { w: 30, dep: 16, h: 12 },
    cactus: { w: 16, dep: 16, h: 30 },
    snowman: { w: 18, dep: 18, h: 28 },
    oil: { w: 30, dep: 22, h: 0, slick: true },
    ice: { w: 32, dep: 24, h: 0, slick: true },
  };

  // Circuits: one lap is `loop` long and you drive it `laps` times, crossing
  // the start/finish line each lap. Each lap has the same obstacle layout.
  const TRACKS = {
    meadow: { name: 'Sunny Meadow', level: 'Easy', theme: 'meadow', loop: 4600, laps: 2, gap: 330, jitter: 40, minBlocked: 1, maxBlocked: 2, twoChance: 0.25, curve: 22, seed: 11,
      pool: ['cone', 'cone', 'barrel', 'tires', 'oil'] },
    woods: { name: 'Autumn Woods', level: 'Medium', theme: 'forest', loop: 3900, laps: 3, gap: 290, jitter: 40, minBlocked: 1, maxBlocked: 2, twoChance: 0.55, curve: 32, seed: 73,
      pool: ['crate', 'log', 'cone', 'rock', 'oil', 'barrel'] },
    frosty: { name: 'Frosty Pass', level: 'Tricky', theme: 'frosty', loop: 4300, laps: 3, gap: 270, jitter: 35, minBlocked: 1, maxBlocked: 2, twoChance: 0.75, curve: 34, seed: 31,
      pool: ['snowman', 'cone', 'barrel', 'ice', 'ice', 'tires'] },
    canyon: { name: 'Canyon Rush', level: 'Hard', theme: 'canyon', loop: 7000, laps: 2, gap: 250, jitter: 30, minBlocked: 2, maxBlocked: 3, twoChance: 0.75, curve: 38, seed: 47,
      pool: ['rock', 'cactus', 'barrel', 'crate', 'tires', 'oil'] },
  };
  for (const k in TRACKS) TRACKS[k].length = TRACKS[k].loop * TRACKS[k].laps; // whole race
  const TRACK_ORDER = ['meadow', 'woods', 'frosty', 'canyon'];

  const START_CLEAR = 760;   // no obstacles this soon after the start/finish line
  const END_CLEAR = 600;     // ...or this close before it

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function smooth(e0, e1, v) { const t = clamp((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }

  function lapOf(track, d) { return Math.floor(d / track.loop); }
  function localD(track, d) { return d - Math.floor(d / track.loop) * track.loop; }

  // Gentle S-curves, straight around the start/finish line (so every lap
  // joins up seamlessly).
  function roadCenter(track, d) {
    const l = localD(track, d);
    const ramp = smooth(0, 700, l) * smooth(0, 700, track.loop - l);
    return track.curve * ramp * (0.6 * Math.sin(l / 900 + track.seed) + 0.4 * Math.sin(l / 430 + track.seed * 1.7));
  }
  function laneX(track, d, lane) { return roadCenter(track, d) + (lane - (LANES - 1) / 2) * LANE_W; }

  // Build a track: rows of obstacles that always leave a lane open, where an
  // open lane in the next row is never more than one lane away from an open
  // lane you could already be in (so a lane change between rows is enough).
  function generate(trackKey, seedOverride) {
    const track = TRACKS[trackKey];
    const R = mulberry(seedOverride == null ? track.seed * 7919 : seedOverride);
    const L = track.loop; // obstacles, pickups and scenery are laid out for one lap
    const obstacles = [], coins = [], boosts = [], rows = [], scenery = [];
    let reach = [0, 1, 2, 3];
    let d = START_CLEAR;
    while (d < L - END_CLEAR) {
      let n = R() < track.twoChance ? Math.min(track.maxBlocked, track.minBlocked + 1) : track.minBlocked;
      if (track.maxBlocked === 3 && n === 3 && R() < 0.5) n = 2;
      let blocked = null, free = null, nextReach = null;
      for (let tries = 0; tries < 60; tries++) {
        const lanes = [0, 1, 2, 3];
        for (let i = lanes.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
        const b = lanes.slice(0, n).sort(), f = lanes.slice(n).sort();
        const nr = f.filter((l) => reach.some((p) => Math.abs(l - p) <= 1));
        if (nr.length) { blocked = b; free = f; nextReach = nr; break; }
        if (tries === 30 && n > 1) n--; // can't fit: ease off this row
      }
      if (!blocked) { blocked = []; free = [0, 1, 2, 3]; nextReach = [0, 1, 2, 3]; }
      for (const lane of blocked) {
        const type = track.pool[Math.floor(R() * track.pool.length)];
        const o = OBST[type];
        const slack = (LANE_W - o.w) / 2;
        const rel = (lane - (LANES - 1) / 2) * LANE_W + (R() * 2 - 1) * slack * 0.5;
        obstacles.push({ type, d: d + (R() * 2 - 1) * 6, rel, lane, hitLap: -1 });
      }
      rows.push({ d, blocked, free, reach: nextReach });
      // a boost pad sometimes sits in an open lane of this row
      if (R() < 0.16) {
        const lane = nextReach[Math.floor(R() * nextReach.length)];
        boosts.push({ d, rel: (lane - (LANES - 1) / 2) * LANE_W, lane, usedMask: 0 });
      }
      reach = nextReach;
      const gap = track.gap + (R() * 2 - 1) * track.jitter;
      // coins float between rows (nothing to hit there)
      if (R() < 0.55 && d + gap < L - END_CLEAR) {
        const lane = Math.floor(R() * LANES);
        for (let k = 0; k < 3; k++) coins.push({ d: d + gap * (0.32 + k * 0.17), rel: (lane - (LANES - 1) / 2) * LANE_W, gotMask: 0 });
      }
      d += gap;
    }
    // roadside scenery (out of reach of the cars)
    const kinds = { meadow: ['tree', 'tree', 'bush', 'flowers'], forest: ['pine', 'pine', 'oak', 'bush'],
      canyon: ['cactusS', 'boulder', 'shrub', 'mesa'], frosty: ['snowpine', 'snowpine', 'snowmanS', 'iceRock'] }[track.theme];
    for (let sd = 0; sd < L; sd += 46 + R() * 50) {
      const side = R() < 0.5 ? -1 : 1;
      scenery.push({ d: sd, rel: side * (EDGE + 22 + R() * 60), kind: kinds[Math.floor(R() * kinds.length)], s: 0.8 + R() * 0.5 });
    }
    for (let sd = 0; sd < L; sd += 70 + R() * 90) { // a farther ring for wide screens
      const side = R() < 0.5 ? -1 : 1;
      scenery.push({ d: sd, rel: side * (EDGE + 110 + R() * 280), kind: kinds[Math.floor(R() * kinds.length)], s: 0.9 + R() * 0.6 });
    }
    obstacles.sort((a, b) => a.d - b.d);
    return { key: trackKey, track, loop: L, laps: track.laps, length: track.length, obstacles, coins, boosts, rows, scenery };
  }

  function newCar(game, carKey) {
    return { key: carKey, x: roadCenter(game.track, 0), d: 0, speed: 0, vx: 0,
      crashT: 0, invT: 0, oilT: 0, boostT: 0, spin: 0, crashes: 0, coins: 0, bonus: 0, lap: 0, finished: false };
  }

  // Speed boost from coins, in whole percent of the car's base top speed:
  // each coin adds 3, each bump takes 6 away, capped at 45 so the track
  // stays dodgeable.
  const COIN_BONUS = 3, BUMP_PENALTY = 6, COIN_BONUS_MAX = 45;
  function coinSpeed(car) { return 1 + (car.bonus || 0) / 100; }

  // One physics tick. input: { targetX } (drag steering) or { steer: -1..1 } (keys).
  function stepCar(car, game, input, dt) {
    const spec = CARS[car.key], track = game.track;
    const center = roadCenter(track, car.d);
    const offRoad = Math.abs(car.x - center) > ROAD_W / 2 - spec.w * 0.25;
    const top = spec.top * coinSpeed(car) * (car.boostT > 0 ? 1.25 : 1) * (offRoad ? 0.6 : 1);
    if (car.crashT > 0) {
      car.crashT -= dt; car.spin += dt * 14;
      car.speed = Math.max(0, car.speed - 420 * dt);
    } else {
      car.spin = 0;
      if (car.speed < top) car.speed = Math.min(top, car.speed + spec.accel * dt);
      else car.speed = Math.max(top, car.speed - 380 * dt);
    }
    let want = 0;
    if (car.crashT <= 0) {
      if (input && input.targetX != null) want = clamp((input.targetX - car.x) * 9, -spec.steer, spec.steer);
      else if (input && input.steer) want = clamp(input.steer, -1, 1) * spec.steer;
    }
    const resp = car.oilT > 0 ? 2.2 : 16; // on oil the car is slow to answer the wheel
    car.vx += (want - car.vx) * Math.min(1, resp * dt);
    car.x = clamp(car.x + car.vx * dt, center - EDGE, center + EDGE);
    car.d += car.speed * dt;
    if (car.invT > 0) car.invT -= dt;
    if (car.oilT > 0) car.oilT -= dt;
    if (car.boostT > 0) car.boostT -= dt;
    return { offRoad };
  }

  // Resolve what the car touches this tick. Returns a list of events.
  // Resolve what the car touches this tick. Returns a list of events.
  // Obstacles/pickups are stored per lap (local distance); a knocked-over
  // obstacle or collected coin is back again on the next lap.
  function interact(car, game) {
    const spec = CARS[car.key], track = game.track, ev = [];
    const lap = lapOf(track, car.d), ld = car.d - lap * track.loop, bit = 1 << lap;
    if (!car.finished && lap > car.lap && lap < track.laps) { car.lap = lap; ev.push({ type: 'lap', lap }); }
    const near = (o, w, dep) => Math.abs(o.d - ld) < (dep + spec.len) / 2 &&
      Math.abs(roadCenter(track, o.d) + o.rel - car.x) < (w + spec.w) / 2;
    if (lap < track.laps) {
      for (const o of game.obstacles) {
        if (o.d > ld + 60) break;
        if (o.hitLap === lap || o.d < ld - 60) continue;
        const t = OBST[o.type];
        if (!near(o, t.w, t.dep)) continue;
        if (t.slick) { if (car.oilT <= 0) { car.oilT = 0.9; car.speed *= 0.85; ev.push({ type: 'oil', o }); } continue; }
        if (car.invT > 0) continue;
        o.hitLap = lap; o.flyT = 0; o.hitDir = Math.sign(roadCenter(track, o.d) + o.rel - car.x) || 1;
        car.crashT = 0.75; car.invT = 1.7; car.speed *= 0.35; car.crashes++;
        const before = car.bonus || 0;
        car.bonus = Math.max(0, before - BUMP_PENALTY);
        ev.push({ type: 'crash', o, lost: before - car.bonus });
      }
      for (const b of game.boosts) {
        if (Math.abs(b.d - ld) > 40 || (b.usedMask & bit)) continue;
        if (near(b, 30, 26)) { b.usedMask |= bit; car.boostT = 1.1; ev.push({ type: 'boost', b }); }
      }
      for (const c of game.coins) {
        if ((c.gotMask & bit) || Math.abs(c.d - ld) > 30) continue;
        if (near(c, 14, 14)) { c.gotMask |= bit; car.coins++; car.bonus = Math.min(COIN_BONUS_MAX, (car.bonus || 0) + COIN_BONUS); ev.push({ type: 'coin', c }); }
      }
    }
    if (!car.finished && car.d >= game.length) { car.finished = true; ev.push({ type: 'finish' }); }
    return ev;
  }


  // Medal targets scale with the car, so every car can earn gold.
  function parTime(trackKey, carKey) { return TRACKS[trackKey].length / CARS[carKey].top + 0.6; }
  function medalFor(trackKey, carKey, time) {
    const par = parTime(trackKey, carKey);
    if (time <= par * 1.06 + 0.4) return 'gold';
    if (time <= par * 1.25 + 1.5) return 'silver';
    return 'bronze';
  }

  const api = { COIN_BONUS, BUMP_PENALTY, COIN_BONUS_MAX, coinSpeed, ROAD_W, LANES, LANE_W, EDGE, VIEW_W, CARS, CAR_ORDER, OBST, TRACKS, TRACK_ORDER, START_CLEAR, END_CLEAR,
    mulberry, clamp, lapOf, localD, roadCenter, laneX, generate, newCar, stepCar, interact, parTime, medalFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RacerLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
