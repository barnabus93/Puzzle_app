#!/usr/bin/env node
// Verification bot for Turbo Dash (racer.js).
//
// 1. Track rules, on the real tracks and on many random seeds:
//    - every obstacle row leaves at least one lane open,
//    - an open lane in each row is at most one lane away from an open lane
//      you could already be in,
//    - open lanes really are wide enough for the widest car to pass,
//    - obstacles stay on the road; scenery stays out of the cars' reach;
//      coins and boost pads never sit on an obstacle.
// 2. Driving: for every track x car, a planner picks a lane path and steers
//    with the game's own stepCar()/interact() (the same "drag to a spot"
//    steering a player uses). It must finish with zero crashes, both when
//    ignoring boost pads and when deliberately taking every boost it can.
//    The same is then repeated on random seeds, and again on the real
//    tracks with every car already at the coin-speed cap (+45%; coins add 3%,
//    bumps take 6% away).
//
//   node tools/turbo-dash-bot.js [randomSeedsPerTrack=60]
'use strict';
const path = require('path');
const R = require(process.env.RACER_JS || path.join(__dirname, '..', 'racer.js')); // RACER_JS: test a modified copy
const SEEDS = parseInt(process.argv[2] || '60', 10);
const DT = 1 / 60;
const maxCarW = Math.max(...R.CAR_ORDER.map((k) => R.CARS[k].w));

let fail = false;
const check = (ok, msg) => { if (!ok) { fail = true; console.log('FAIL  ' + msg); } return ok; };

function structural(game, label) {
  let ok = true;
  let reach = [0, 1, 2, 3];
  for (const row of game.rows) {
    ok = check(row.free.length >= 1, `${label}: row at ${row.d.toFixed(0)} has an open lane`) && ok;
    const nr = row.free.filter((l) => reach.some((p) => Math.abs(l - p) <= 1));
    ok = check(nr.length >= 1, `${label}: row at ${row.d.toFixed(0)} reachable with one lane change`) && ok;
    reach = nr;
    // physical gap for each open lane, from the actual obstacle footprints in this row
    const inRow = game.obstacles.filter((o) => Math.abs(o.d - row.d) < 12 && !R.OBST[o.type].slick);
    for (const lane of row.free) {
      const c = (lane - 1.5) * R.LANE_W;
      let left = -R.ROAD_W / 2 - 40, right = R.ROAD_W / 2 + 40;
      for (const o of inRow) {
        const hw = R.OBST[o.type].w / 2;
        if (o.rel < c) left = Math.max(left, o.rel + hw); else right = Math.min(right, o.rel - hw);
      }
      ok = check(right - left >= maxCarW + 16, `${label}: open lane ${lane} at ${row.d.toFixed(0)} is ${(right - left).toFixed(0)} wide (need ${maxCarW + 16})`) && ok;
    }
  }
  for (const o of game.obstacles) {
    ok = check(Math.abs(o.rel) + R.OBST[o.type].w / 2 <= R.ROAD_W / 2, `${label}: ${o.type} at ${o.d.toFixed(0)} stays on the road`) && ok;
    ok = check(o.d >= R.START_CLEAR - 10 && o.d <= game.loop - R.END_CLEAR + 10, `${label}: obstacle clear of the start/finish line`) && ok;
  }
  for (const s of game.scenery) ok = check(Math.abs(s.rel) - 10 > R.EDGE + maxCarW / 2, `${label}: scenery out of reach`) && ok;
  for (const it of game.coins.concat(game.boosts)) {
    const clash = game.obstacles.some((o) => Math.abs(o.d - it.d) < 34 && Math.abs(o.rel - it.rel) < (R.OBST[o.type].w + 30) / 2);
    ok = check(!clash, `${label}: coin/boost at ${it.d.toFixed(0)} is clear of obstacles`) && ok;
  }
  return ok;
}

// The rows of every lap, in race order (absolute distance).
function raceRows(game) {
  const out = [];
  for (let k = 0; k < game.laps; k++) for (const r of game.rows) out.push({ d: k * game.loop + r.d, free: r.free, local: r.d });
  return out;
}

// Lane path through all rows of all laps: each row's lane must be open and
// within one lane of the previous one (any lane across the long, empty
// stretch around the start/finish line). preferBoost: aim for boost pads.
function planLanes(game, preferBoost) {
  const rows = raceRows(game), n = rows.length;
  const cost = [], from = [];
  for (let i = 0; i < n; i++) {
    cost.push([Infinity, Infinity, Infinity, Infinity]); from.push([-1, -1, -1, -1]);
    const maxStep = i === 0 || rows[i].d - rows[i - 1].d >= 1000 ? 3 : 1;
    for (const l of rows[i].free) {
      const bonus = preferBoost && game.boosts.some((b) => Math.abs(b.d - rows[i].local) < 1 && b.lane === l) ? -5 : 0;
      if (i === 0) { cost[i][l] = Math.abs(l - 1.5) + bonus; continue; }
      for (let p = 0; p < 4; p++) {
        if (Math.abs(l - p) > maxStep || cost[i - 1][p] === Infinity) continue;
        const c = cost[i - 1][p] + (l !== p ? 1 : 0) + bonus;
        if (c < cost[i][l]) { cost[i][l] = c; from[i][l] = p; }
      }
    }
  }
  let best = -1;
  for (let l = 0; l < 4; l++) if (best < 0 || cost[n - 1][l] < cost[n - 1][best]) best = l;
  if (cost[n - 1][best] === Infinity) return null;
  const lanes = new Array(n);
  for (let i = n - 1; i >= 0; i--) { lanes[i] = best; best = from[i][best]; }
  return lanes;
}

function drive(game, carKey, lanes) {
  const car = R.newCar(game, carKey);
  const spec = R.CARS[carKey];
  const rows = raceRows(game);
  let t = 0, i = 0, boosts = 0, laps = 0;
  const maxObsDep = Math.max(...Object.values(R.OBST).map((o) => o.dep));
  while (!car.finished && t < 300) {
    while (i < rows.length && car.d - spec.len / 2 > rows[i].d + maxObsDep / 2 + 2) i++;
    const target = i < rows.length ? R.laneX(game.track, rows[i].d, lanes[i]) : R.roadCenter(game.track, car.d + 100);
    R.stepCar(car, game, { targetX: target }, DT);
    for (const e of R.interact(car, game)) { if (e.type === 'boost') boosts++; if (e.type === 'lap') laps++; }
    t += DT;
  }
  return { finished: car.finished, time: t, crashes: car.crashes, boosts, coins: car.coins, laps };
}

// Obstacles and coins come back every lap: drive straight into the same
// obstacle and through the same coin on each lap.
function lapResetCheck(game) {
  const o = game.obstacles.find((x) => !R.OBST[x.type].slick), c = game.coins[0];
  let crashes = 0, coins = 0;
  for (let k = 0; k < game.laps; k++) {
    const car = R.newCar(game, 'coupe');
    car.d = k * game.loop + o.d - 70; car.x = R.roadCenter(game.track, o.d) + o.rel; car.speed = 200; car.lap = k;
    for (let f = 0; f < 60; f++) { R.stepCar(car, game, { targetX: car.x }, DT); for (const e of R.interact(car, game)) if (e.type === 'crash') crashes++; }
    if (c) {
      const car2 = R.newCar(game, 'coupe');
      car2.d = k * game.loop + c.d - 50; car2.x = R.roadCenter(game.track, c.d) + c.rel; car2.speed = 200; car2.lap = k;
      for (let f = 0; f < 30; f++) { R.stepCar(car2, game, { targetX: car2.x }, DT); for (const e of R.interact(car2, game)) if (e.type === 'coin' && e.c === c) coins++; }
    }
  }
  return { crashes, coins };
}

// Speed boost: each coin adds 3% of the car's base top speed, each bump takes
// 6% away, never below 0 or above 45%.
{
  const g = R.generate('meadow');
  const topAt = (bonus) => {
    const car = R.newCar(g, 'coupe'); car.bonus = bonus;
    for (let f = 0; f < 600; f++) R.stepCar(car, g, { targetX: R.roadCenter(g.track, car.d) }, DT);
    return car.speed / R.CARS.coupe.top;
  };
  const got = [0, 3, 15, 45].map(topAt), want = [1, 1.03, 1.15, 1.45];
  let ok = got.every((v, i) => Math.abs(v - want[i]) < 0.005);
  // drive through real coins and into a real obstacle via interact()
  const pickUp = (start) => {
    const gg = R.generate('meadow'), c = gg.coins[0], car = R.newCar(gg, 'coupe');
    car.bonus = start; car.d = c.d - 30; car.x = R.roadCenter(gg.track, c.d) + c.rel; car.speed = 200;
    for (let f = 0; f < 40; f++) { R.stepCar(car, gg, { targetX: car.x }, DT); if (R.interact(car, gg).some((e) => e.type === 'coin')) break; }
    return car.bonus;
  };
  const bump = (start) => {
    const gg = R.generate('meadow'), o = gg.obstacles.find((x) => !R.OBST[x.type].slick), car = R.newCar(gg, 'coupe');
    car.bonus = start; car.d = o.d - 70; car.x = R.roadCenter(gg.track, o.d) + o.rel; car.speed = 200;
    let lost = null;
    for (let f = 0; f < 60; f++) { R.stepCar(car, gg, { targetX: car.x }, DT); for (const e of R.interact(car, gg)) if (e.type === 'crash') lost = e.lost; }
    return [car.bonus, lost];
  };
  const coinRes = [pickUp(0), pickUp(30), pickUp(45)], bumpRes = [bump(30), bump(3), bump(0)];
  ok = ok && coinRes.join() === '3,33,45' && JSON.stringify(bumpRes) === '[[24,6],[0,3],[0,0]]';
  check(ok, `speed boost: top x${got.map((v) => v.toFixed(3)).join(',')}; coin 0/30/45 -> ${coinRes}; bump 30/3/0 -> ${JSON.stringify(bumpRes)}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  speed boost: +3% per coin (max 45%), -6% per bump (min 0%); +45% boost -> x${got[3].toFixed(2)} top speed`);
}

// Worst case for dodging: every car already at the coin cap from the start.
function atCoinCap(fn) {
  const orig = R.newCar;
  R.newCar = (g, k) => { const c = orig(g, k); c.bonus = R.COIN_BONUS_MAX; return c; };
  try { return fn(); } finally { R.newCar = orig; }
}

const table = [];
for (const tk of R.TRACK_ORDER) {
  const T = R.TRACKS[tk];
  const base = R.generate(tk);
  console.log(`\n=== ${T.name} (${tk}): ${T.laps} laps x ${T.loop} = ${T.length} long; per lap ${base.rows.length} obstacle rows, ${base.obstacles.length} obstacles, ${base.boosts.length} boost pads, ${base.coins.length} coins`);
  check(T.laps >= 2 && T.laps <= 3, `${tk}: 2-3 laps (${T.laps})`);
  const lr = lapResetCheck(R.generate(tk));
  console.log(`${check(lr.crashes === T.laps && lr.coins === T.laps, `${tk}: obstacles and coins reset every lap (crashes ${lr.crashes}/${T.laps}, coins ${lr.coins}/${T.laps})`) ? 'PASS' : 'FAIL'}  the same obstacle and coin are back on every lap`);
  const sOk = structural(base, `${tk}`);
  console.log(`${sOk ? 'PASS' : 'FAIL'}  track rules (open lanes, one-lane-change reach, lane width >= ${maxCarW + 16}, on-road, scenery, pickups)`);
  for (const ck of R.CAR_ORDER) {
    const res = [];
    for (const preferBoost of [false, true]) {
      const g = R.generate(tk);
      const lanes = planLanes(g, preferBoost);
      check(!!lanes, `${tk}/${ck}: lane plan exists`);
      const r = lanes ? drive(g, ck, lanes) : { finished: false, time: 0, crashes: -1, boosts: 0, coins: 0 };
      res.push(r);
      check(r.finished && r.crashes === 0, `${tk}/${ck}${preferBoost ? ' (taking boosts)' : ''}: clean finish (finished=${r.finished}, crashes=${r.crashes})`);
      check(!lanes || r.laps === T.laps - 1, `${tk}/${ck}: a lap event for each new lap (${r.laps}/${T.laps - 1})`);
    }
    const medal = R.medalFor(tk, ck, res[0].time);
    check(medal === 'gold', `${tk}/${ck}: a clean run earns gold (time ${res[0].time.toFixed(2)}s, par ${R.parTime(tk, ck).toFixed(2)}s)`);
    const ok = res.every((r) => r.finished && r.crashes === 0) && medal === 'gold';
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${R.CARS[ck].name.padEnd(14)} ${T.laps} laps clean in ${res[0].time.toFixed(1)}s (gold), taking ${res[1].boosts} boosts ${res[1].time.toFixed(1)}s, 0 crashes`);
    table.push({ track: T.name, laps: T.laps, car: R.CARS[ck].name, time: res[0].time.toFixed(1) + 's', ok });
  }
  let capOk = true;
  for (const ck of R.CAR_ORDER) {
    const g = R.generate(tk), lanes = planLanes(g, false);
    const r = lanes ? atCoinCap(() => drive(g, ck, lanes)) : { finished: false, crashes: -1 };
    capOk = check(r.finished && r.crashes === 0, `${tk}/${ck} at max coin speed: clean finish (crashes=${r.crashes})`) && capOk;
  }
  console.log(`${capOk ? 'PASS' : 'FAIL'}  all 3 cars still finish clean at max coin speed (+${R.COIN_BONUS_MAX}%)`);
  // random seeds: same rules + every car drives clean
  let seedFails = 0;
  for (let s = 1; s <= SEEDS; s++) {
    const g = R.generate(tk, s * 104729 + 17);
    let ok = structural(g, `${tk} seed ${s}`);
    const lanes = planLanes(g, s % 2 === 0);
    ok = check(!!lanes, `${tk} seed ${s}: lane plan exists`) && ok;
    if (lanes) for (const ck of R.CAR_ORDER) {
      const r = drive(R.generate(tk, s * 104729 + 17), ck, lanes);
      ok = check(r.finished && r.crashes === 0, `${tk} seed ${s} ${ck}: clean finish (crashes=${r.crashes})`) && ok;
    }
    if (!ok) seedFails++;
  }
  console.log(`${seedFails ? 'FAIL' : 'PASS'}  ${SEEDS} random seeds: track rules hold and all 3 cars finish clean (${seedFails} failing seeds)`);
}

console.log('\n| Track | Laps | Car | Clean-run time | Result |');
console.log('|---|---|---|---|---|');
for (const r of table) console.log(`| ${r.track} | ${r.laps} | ${r.car} | ${r.time} | ${r.ok ? 'PASS' : 'FAIL'} |`);
console.log(fail ? '\nRESULT: FAIL' : '\nRESULT: ALL PASS');
process.exit(fail ? 1 : 0);
