/* BLUE LIGHTNING: a self-flying Lynx-style aerial scene for the tablet.
 * Original sprites, when available, are a separately prepared private atlas;
 * this file contains no cartridge bytes or account data. The picture adapts
 * to the normal dock and picture mode, and all action is decorative. */
(function (global) {
  'use strict';

  const W = 200, H = 320, STEP = 1 / 30, CYCLE = 32, OVERSCAN = 16, PROJECTION = 120000;
  const CRUISE_SPEED = 6900, BOOST_SPEED = 9000;
  const finite = Number.isFinite;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (v, period) => { const n = v % period; return n < 0 ? n + period : n; };

  /** The jet stays above the clock and quota overlay in both layouts. */
  function layout(bottom, bounds) {
    bottom = clamp(finite(bottom) ? bottom : H, 110, H);
    const full = ease((bottom - 190) / 100);
    let horizon = Math.round(bottom * .34);
    let planeY = Math.round(Math.max(horizon + 38, bottom - mix(70, 100, full)));
    if (!bounds) return { horizon, bottom, planeY };
    const side = Math.max(bounds.left, bounds.right), height = bounds.top + bounds.bottom;
    const baseScale = Math.min(1, (W / 2 - 25) / side, (bottom - 26) / height);
    const baseMin = bounds.top * baseScale + 1, baseMax = bottom - bounds.bottom * baseScale - 1;
    const basePlaneY = clamp(planeY, baseMin + 12, baseMax - 12);
    horizon = Math.min(horizon, Math.floor(basePlaneY - 23));
    // Compact layouts reserve a small strip of sky above the full plane
    // envelope. One scale is shared by every pose and stays unchanged at 150+.
    const sky = bottom < 150 ? 18 : 0;
    const planeScale = Math.min(baseScale, (bottom - 26 - sky) / height);
    const minPlaneY = bounds.top * planeScale + 1 + sky, maxPlaneY = bottom - bounds.bottom * planeScale - 1;
    planeY = clamp(planeY, minPlaneY + 12, maxPlaneY - 12);
    return { horizon, bottom, planeY, planeScale, minPlaneY, maxPlaneY, horizonOffset: planeY - basePlaneY };
  }

  // Each slot chooses its own destination, start and duration. A seeded hash
  // gives random-access, repeatable tests without a growing event history or a
  // short repeating choreography during a long-running scene.
  const FLIGHT_SLOT = 7.2, DEFAULT_SEED = 0x41b17;
  const ALTITUDE_ORDERS = [[-12, 0, 12], [-12, 12, 0], [0, -12, 12], [0, 12, -12], [12, -12, 0], [12, 0, -12]];
  function flightRandom(seed, slot, salt) {
    let n = (seed ^ Math.imul(slot + 1, 0x9e3779b9) ^ Math.imul(salt, 0x85ebca6b)) >>> 0;
    n ^= n >>> 16; n = Math.imul(n, 0x7feb352d); n ^= n >>> 15; n = Math.imul(n, 0x846ca68b); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function flightTarget(seed, slot, vertical) {
    const key = vertical ? Math.floor(slot / 2) : slot;
    if (key < 0) return 0;
    if (vertical) {
      return ALTITUDE_ORDERS[Math.floor(flightRandom(seed, Math.floor(key / 3), 3) * ALTITUDE_ORDERS.length)][key % 3];
    }
    return (flightRandom(seed, key, 1) < .5 ? -1 : 1) * (12 + flightRandom(seed, key, 2) * 12);
  }
  function flightPath(time, seed) {
    const slot = Math.floor(Math.max(0, time) / FLIGHT_SLOT), elapsed = Math.max(0, time) - slot * FLIGHT_SLOT;
    const start = .6 + flightRandom(seed, slot, 4) * 2.5, duration = .45 + flightRandom(seed, slot, 5) * 1.8;
    const u = clamp((elapsed - start) / duration, 0, 1);
    const verticalDuration = Math.max(2.7, duration * 1.5), v = clamp((elapsed - start) / verticalDuration, 0, 1);
    const curve = u * u * u * (u * (u * 6 - 15) + 10), pulse = Math.pow(Math.sin(Math.PI * u), 2);
    const verticalCurve = v * v * v * (v * (v * 6 - 15) + 10), verticalPulse = Math.pow(Math.sin(Math.PI * v), 2);
    const x0 = flightTarget(seed, slot - 1, false), x1 = flightTarget(seed, slot, false);
    const y0 = flightTarget(seed, slot - 1, true), y1 = flightTarget(seed, slot, true);
    const vx = (x1 - x0) * 30 * u * u * (u - 1) * (u - 1) / duration;
    const y = mix(y0, y1, verticalCurve);
    return { x: mix(x0, x1, curve), y, altitude: clamp((12 - y) / 24, 0, 1), vx,
      bank: clamp((x1 - x0) / 8, -1, 1) * pulse, pitch: clamp((y0 - y1) / 10, -1, 1) * verticalPulse };
  }

  /** Continuous, seeded flight with occasional coordinated diagonal moves. */
  function aircraft(time, geo, seed = DEFAULT_SEED) {
    const flight = flightPath(time, seed), x = 100 + flight.x, bank = flight.bank;
    const rawY = geo.planeY + flight.y;
    const y = clamp(rawY, finite(geo.minPlaneY) ? geo.minPlaneY : geo.horizon + 23,
      finite(geo.maxPlaneY) ? geo.maxPlaneY : geo.bottom - 20);
    return { x, y, bank, pitch: flight.pitch, altitude: flight.altitude, vx: flight.vx, frame: Math.min(5, Math.floor(Math.abs(bank) * 6)) };
  }

  /** One camera moves sky, ground and ground objects with the flight path. */
  function cameraAt(time, geo, player = aircraft(time, geo)) {
    const altitude = finite(player.altitude) ? clamp(player.altitude, 0, 1) : .5;
    return {
      player, altitude, groundProjection: PROJECTION * (.9 + altitude * .2), groundZoom: 1.18 - altitude * .36,
      horizon: Math.min(geo.horizon - (player.y - geo.planeY) * .6, player.y - (geo.horizonOffset || 0) - 22),
      lateral: -(player.x - 100) * .9,
      lateralVelocity: -player.vx * .9,
      roll: player.bank * .085,
    };
  }

  const MISSIONS = [
    { offset: 0, side: -1, hit: true, drift: .8, model: 0 },
    { offset: 3, side: 1, hit: false, drift: 1.1, model: 1 },
    { offset: 4.5, side: -1, hit: false, drift: .9, model: 0 },
    { offset: 6, side: 1, hit: true, drift: .6, model: 0 },
    { offset: 9, side: -1, hit: false, drift: 1.3, model: 1 },
    { offset: 12, side: -1, hit: true, drift: .7, model: 1 },
    { offset: 13.5, side: 1, hit: false, drift: 1.2, model: 1 },
    { offset: 15, side: 1, hit: true, drift: .9, model: 0 },
    { offset: 18, side: -1, hit: false, drift: 1.2, model: 1 },
    { offset: 21, side: 1, hit: true, drift: .8, model: 0 },
    { offset: 22.5, side: -1, hit: false, drift: .7, model: 0 },
    { offset: 24, side: -1, hit: false, drift: 1.1, model: 0 },
    { offset: 27, side: 1, hit: true, drift: .7, model: 1 },
    { offset: 30, side: -1, hit: false, drift: 1.0, model: 0 },
  ];
  const HIT = 6.2, SHOT = .56, EXPLOSION = 1, LIFE = 9.5;

  /** An attacker comes out of the distance, grows in perspective, and either
   * exits through an edge or is hit at the exact end of its shot. */
  function enemyAt(time, spec, geo, camera, seed = DEFAULT_SEED) {
    let cycle = Math.floor(time / CYCLE);
    const event = n => {
      const jitter = n === 0 ? 0 : (flightRandom(seed, n, 90 + spec.offset * 2) - .5) * 1.8;
      return n * CYCLE + clamp(spec.offset + jitter, 0, CYCLE - .001);
    };
    if (time < event(cycle)) cycle--;
    const age = time - event(cycle), side = flightRandom(seed, cycle, 190 + spec.offset * 2) < .5 ? spec.side : -spec.side;
    const rear = flightRandom(seed, cycle, 220 + spec.offset * 2) < .45;
    if (age >= LIFE || (spec.hit && age >= HIT + EXPLOSION)) return null;
    const p = clamp(age / LIFE, 0, 1), retreat = clamp(age / 7.4, 0, 1);
    const depth = rear ? 1 - ease(retreat) : Math.pow(p, 1.35);
    const depthRate = rear ? -6 * retreat * (1 - retreat) / 7.4 : (p ? 1.35 / LIFE * Math.pow(p, .35) : 0);
    const exitProgress = !spec.hit ? clamp((age - 6.7) / (LIFE - 6.7), 0, 1) : 0;
    const depart = ease(exitProgress), departRate = 6 * exitProgress * (1 - exitProgress) / (LIFE - 6.7);
    const salt = 260 + spec.offset * 2;
    const phaseX = flightRandom(seed, cycle, salt) * Math.PI * 2;
    const phaseY = flightRandom(seed, cycle, salt + 1) * Math.PI * 2;
    const rateX = .8 + flightRandom(seed, cycle, salt + 2) * .9;
    const rateY = 1.1 + flightRandom(seed, cycle, salt + 3) * 1.1;
    const amplitudeX = 8 + flightRandom(seed, cycle, salt + 4) * 10;
    const amplitudeY = 7 + flightRandom(seed, cycle, salt + 5) * 10;
    const weaveX = Math.sin(age * rateX + phaseX) - Math.sin(phaseX);
    const weaveY = Math.sin(age * rateY + phaseY) - Math.sin(phaseY);
    let x = 100 + side * (10 + 55 * depth + 165 * depart) + amplitudeX * weaveX * (.3 + .7 * depth);
    let vx = side * (55 * depthRate + 165 * departRate) + amplitudeX *
      (rateX * Math.cos(age * rateX + phaseX) * (.3 + .7 * depth) + weaveX * .7 * depthRate);
    const verticalSpan = rear ? geo.bottom + 45 - geo.horizon - 3 : geo.planeY - geo.horizon - 24;
    let y = geo.horizon + 3 + verticalSpan * depth + amplitudeY * weaveY * (.25 + .75 * depth);
    y = clamp(y, geo.horizon + 2, Math.max(geo.horizon + 2, rear ? geo.bottom + 45 : geo.planeY - 18));
    if (camera) {
      x -= camera.lateral * (.5 + depth * 2);
      vx -= (finite(camera.lateralVelocity) ? camera.lateralVelocity : 0) * (.5 + depth * 2) + camera.lateral * 2 * depthRate;
      y += camera.roll * (x - 100);
    }
    const width = 5 + 32 * depth;
    const opacity = ease(age / .8);
    return { x, y, width, age, opacity, side, rear, cycle, bank: clamp(vx / 45, -1, 1), exploding: spec.hit && age >= HIT,
      blast: clamp((age - HIT) / EXPLOSION, 0, 1), hit: spec.hit };
  }

  function shotAt(time, spec, geo, player, camera, seed, currentTarget) {
    const target = currentTarget || enemyAt(time, spec, geo, camera, seed);
    if (!target || !spec.hit || target.age < HIT - SHOT || target.age >= HIT) return null;
    const t = clamp((target.age - (HIT - SHOT)) / SHOT, 0, 1);
    return { x: mix(player.x, target.x, t), y: mix(player.y - 7, target.y, t),
      tailX: mix(player.x, target.x, Math.max(0, t - .16)), tailY: mix(player.y - 7, target.y, Math.max(0, t - .16)), target, t };
  }

  function makeWorld(seed = DEFAULT_SEED) {
    return { time: 0, distance: 0, boost: 0, seed: seed >>> 0 };
  }
  function stepWorld(world, dt) {
    dt = clamp(finite(dt) ? dt : STEP, 0, .1);
    world.time += dt;
    world.boost = Math.max(0, world.boost - dt);
    // The plane moves quickly even without changing the render frame rate.
    world.distance += dt * (world.boost > 0 ? BOOST_SPEED : CRUISE_SPEED);
  }

  // The ground is anchored to world distance, so shorelines and field edges
  // travel towards the viewer instead of the entire screen changing colour.
  const SPAN = CRUISE_SPEED * 55, TRANSITION = CRUISE_SPEED * 5;
  const TERRAIN = [
    { kind: 'fields', sky: [105, 200, 226], colors: [[73,126,64],[105,151,68],[145,170,75],[173,160,88],[205,186,125],[52,104,59]] },
    { kind: 'desert', sky: [76, 200, 229], colors: [[220,164,94],[235,181,110],[202,141,74],[244,194,122],[179,111,52],[248,207,147]] },
    { kind: 'water', sky: [91, 197, 226], colors: [[38,126,157],[37,124,155],[36,122,153],[57,147,171],[177,218,215],[22,92,137]] },
  ];
  function terrainAtDistance(distance) {
    const cycle = wrap(distance, SPAN * TERRAIN.length), index = Math.floor(cycle / SPAN);
    const blend = ease((cycle - index * SPAN - (SPAN - TRANSITION)) / TRANSITION);
    const a = TERRAIN[index], b = TERRAIN[(index + 1) % TERRAIN.length], out = { kind: a.kind, index, blend };
    out.sky = a.sky.map((v, i) => Math.round(mix(v, b.sky[i], blend)));
    for (const [key, n] of [['far', 0], ['near', 1], ['shade', 2]]) {
      out[key] = a.colors[n].map((v, i) => Math.round(mix(v, b.colors[n][i], blend)));
    }
    for (const terrain of TERRAIN) out[terrain.kind] = (a === terrain ? 1 - blend : 0) + (b === terrain ? blend : 0);
    return out;
  }
  function terrainAt(time) { return terrainAtDistance(time * CRUISE_SPEED); }
  const packed = (c) => (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
  function shade(colour, factor) { return colour.map(v => clamp(Math.round(v * factor), 0, 255)); }

  // Six colours per terrain and precomputed cross-fade steps keep the inner
  // pixel loop free of colour allocation and avoid a full-screen fade.
  const BLEND_STEPS = 128;
  const SOLID = TERRAIN.map(t => t.colors.map(packed));
  const BLENDS = TERRAIN.map((a, index) => Array.from({ length: BLEND_STEPS + 1 }, (_, step) => {
    const b = TERRAIN[(index + 1) % TERRAIN.length];
    return a.colors.flatMap(c => b.colors.map(d => packed(c.map((v, i) => Math.round(mix(v, d[i], step / BLEND_STEPS))))));
  }));

  // The horizon sees a much wider slice of ground than the foreground. Cache
  // that slice so the perspective does not flatten into a fixed-width strip.
  const PATTERN_WIDTH = 2048, PATTERN_CENTER = PATTERN_WIDTH / 2, fieldPatterns = new Map();
  const roadPattern = new Uint8Array(PATTERN_WIDTH).fill(4);
  const dunes = Array.from({ length: 65 }, (_, phase) => {
    const pattern = new Uint8Array(PATTERN_WIDTH);
    for (let i = 0; i < PATTERN_WIDTH; i++) {
      const ridge = (i - PATTERN_CENTER + 100000 + phase - 32 + 200) % 135;
      pattern[i] = ridge < 14 ? 2 : ridge < 52 ? 0 : ridge < 64 ? 3 : ridge < 115 ? 1 : 2;
    }
    return pattern;
  });
  const CREST_WIDTH = [0, .45, 1, .8, .4], CREST_SHIFT = [0, -2, 0, 2, 3];
  const waves = Array.from({ length: 30 }, (_, n) => {
    const pattern = new Uint8Array(PATTERN_WIDTH), stripe = n % 5, parity = Math.floor(n / 5) % 2, band = Math.floor(n / 10);
    for (let i = 0; i < PATTERN_WIDTH; i++) {
      const x = i - PATTERN_CENTER + 100000;
      const shifted = x + parity * 23, cell = Math.floor(shifted / 48), within = shifted % 48;
      const hash = (Math.imul(cell, 374761393) ^ Math.imul(parity + 1, 668265263)) >>> 0;
      const start = (hash >>> 5) % 12 + CREST_SHIFT[stripe];
      const length = Math.max(1, Math.round((5 + (hash >>> 11) % 9) * CREST_WIDTH[stripe]));
      // Small irregular crests are anchored to the ground, never re-randomized per frame.
      pattern[i] = stripe && within >= start && within < start + length ? 3 : band;
    }
    return pattern;
  });
  function groundPattern(kind, longitudinal, dune, depth) {
    if (kind === 1) return dunes[clamp(Math.round(dune) + 32, 0, 64)];
    if (kind === 2) {
      const parity = Math.floor(longitudinal / 1000) % 2, band = Math.min(2, Math.floor(depth / 80));
      const phase = longitudinal % 1000, stripe = phase < 80 ? 1 + Math.floor(phase / 20) : 0;
      return waves[band * 10 + parity * 5 + stripe];
    }
    if (longitudinal % 2100 < 36) return roadPattern;
    const row = Math.floor(longitudinal / 2100);
    let patterns = fieldPatterns.get(row);
    if (!patterns) {
      patterns = [new Uint8Array(PATTERN_WIDTH), new Uint8Array(PATTERN_WIDTH)];
      for (let i = 0; i < PATTERN_WIDTH; i++) {
        const x = i - PATTERN_CENTER + 100000, column = Math.floor(x / 65);
        const hash = (Math.imul(column, 73856093) ^ Math.imul(row, 19349663)) >>> 0;
        const field = hash % 4, stripe = (field + 1) % 4, edge = x % 65 < 1.4;
        patterns[0][i] = edge ? 4 : (hash & 8) && x % 11 < 1.4 ? stripe : field;
        patterns[1][i] = edge ? 4 : (hash & 8) ? (x % 11 < 1.4 ? stripe : field) : stripe;
      }
      if (fieldPatterns.size >= 24) fieldPatterns.delete(fieldPatterns.keys().next().value);
      fieldPatterns.set(row, patterns);
    }
    return patterns[longitudinal % 1300 < 400 ? 1 : 0];
  }

  /** A pixel surface with a perspective-moving terrain, stable sky stipple and
   * no per-pixel allocations. Everything outside the private atlas is original. */
  function paintBackdrop(buf, world, geo, camera = cameraAt(world.time, geo, aircraft(world.time, geo, world.seed))) {
    const colors = terrainAtDistance(world.distance + 4000), sky = packed(colors.sky), skyLight = packed(shade(colors.sky, 1.08));
    const rows = Math.floor(buf.length / W), margin = (rows - H) / 2;
    const horizon = Math.round(camera.horizon + margin);
    for (let y = 0; y < horizon; y++) {
      const dither = y < horizon * .58;
      const row = y * W;
      for (let x = 0; x < W; x++) buf[row + x] = dither && ((x + (y & 1)) & 1) === 0 && ((x + y * 3) & 7) < 2 ? skyLight : sky;
    }
    for (let y = horizon; y < rows; y++) {
      const depth = 1 + y - horizon, ahead = camera.groundProjection / (depth + 9), longitudinal = world.distance + ahead;
      const cycle = wrap(longitudinal, SPAN * TERRAIN.length), kind = Math.floor(cycle / SPAN);
      const blend = Math.round(ease((cycle - kind * SPAN - (SPAN - TRANSITION)) / TRANSITION) * BLEND_STEPS);
      const palette = blend ? BLENDS[kind][blend] : SOLID[kind];
      const row = y * W, scale = Math.min(9.5, ahead / (1404 * camera.groundZoom));
      const left = camera.lateral - 100 * scale;
      const dune = Math.sin(longitudinal / 1700) * 32;
      const a = groundPattern(kind, longitudinal, dune, depth), x0 = left + PATTERN_CENTER;
      if (!blend) {
        for (let x = 0; x < W; x++) buf[row + x] = palette[a[(x0 + x * scale) | 0]];
      } else {
        const b = groundPattern((kind + 1) % 3, longitudinal, dune, depth);
        for (let x = 0; x < W; x++) {
          const at = (x0 + x * scale) | 0;
          buf[row + x] = palette[a[at] * 6 + b[at]];
        }
      }
    }
    return colors;
  }

  function readAtlas(json) {
    if (!json || !json.frames || typeof json.frames !== 'object') return null;
    return function (name) {
      const box = json.frames[name], a = json.anchors && json.anchors[name];
      if (!Array.isArray(box) || box.length !== 4 || !box.every(finite) || !Array.isArray(a) || a.length !== 2 || !a.every(finite)) return null;
      return { x: box[0], y: box[1], w: box[2], h: box[3], ax: a[0], ay: a[1] };
    };
  }
  function atlasFrameFits(frame, atlas, name) {
    if (!frame || !atlas || typeof name !== 'string') return false;
    const width = finite(atlas.naturalWidth) ? atlas.naturalWidth : atlas.width;
    const height = finite(atlas.naturalHeight) ? atlas.naturalHeight : atlas.height;
    const f = frame(name);
    return finite(width) && finite(height) && width > 0 && height > 0 && !!f && f.x >= 0 && f.y >= 0 &&
      f.w > 0 && f.h > 0 && f.x + f.w <= width && f.y + f.h <= height &&
      f.ax >= 0 && f.ax <= f.w && f.ay >= 0 && f.ay <= f.h;
  }
  /** Optional, evidence-mapped five-angle pose families; old atlases still work. */
  function readPoseGrid(json, frame, atlas) {
    const poses = json && json.aircraft_poses, angles = [0, 22.5, 45, 67.5, 90];
    if (!poses || poses.version !== 1 || poses.right_flip !== true || !Array.isArray(poses.bank_angles) ||
        poses.bank_angles.length !== angles.length || !poses.bank_angles.every((n, i) => n === angles[i]) || !frame) return null;
    const fits = name => atlasFrameFits(frame, atlas, name);
    for (const key of ['level', 'up', 'down']) {
      if (!Array.isArray(poses[key]) || poses[key].length !== angles.length ||
          !poses[key].every(fits)) return null;
    }
    if (!fits(poses.up_transition) || !fits(poses.down_transition)) return null;
    return poses;
  }
  function readEnemyPoseGrid(json, frame, atlas) {
    const grid = json && json.enemy_poses, widths = [5, 7, 10, 14, 18, 24, 32, 42, 54], sequence = [4, 5, 6, 7, 8, 7, 6, 5, 4];
    if (!grid || grid.version !== 1 || grid.reference_width !== 72 || !Array.isArray(grid.widths) || grid.widths.length !== widths.length ||
        !grid.widths.every((n, i) => n === widths[i]) || !Array.isArray(grid.poses) || grid.poses.length !== 12 ||
        !Array.isArray(grid.sequence) || grid.sequence.length !== sequence.length ||
        !grid.sequence.every((index, i) => index === sequence[i])) return null;
    for (const pose of grid.poses) {
      if (!pose || !Array.isArray(pose.frames) || pose.frames.length !== widths.length ||
          !pose.frames.every(name => atlasFrameFits(frame, atlas, name)) || !Array.isArray(pose.flips) || !pose.flips.length ||
          !pose.flips.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(value => typeof value === 'boolean'))) return null;
    }
    // Sign describes the measured visible wing slope, not a claim about the
    // original game's flight physics. Near-vertical 09 is used only in the
    // traced sequence; the other strong silhouettes are used only at high bank.
    const slopes = {1: 1, 2: 1, 3: -1, 5: 1, 6: 1, 7: 1, 10: 1, 11: 1};
    const observed = (index, x) => grid.poses[index].flips.some(pair => pair[0] === x && pair[1] === false);
    const neutral = [0, 4, 9].map(index => ({index, flipX: observed(index, true) ? true : false}))
      .filter(pose => observed(pose.index, pose.flipX));
    const choices = (indices, direction) => indices.flatMap(index => {
      const flipX = slopes[index] !== direction;
      return observed(index, flipX) ? [{index, flipX}] : [];
    });
    const left = {medium: choices([1, 5], -1), strong: choices([2, 3, 6, 7, 10, 11], -1)};
    const right = {medium: choices([1, 5], 1), strong: choices([2, 3, 6, 7, 10, 11], 1)};
    if (!neutral.length || !left.medium.length || !right.medium.length) return null;
    const leftSequence = grid.sequence.every(index => observed(index, true)) ? grid.sequence : null;
    const rightSequence = [5, 6, 7, 6, 5].every(index => observed(index, false)) ? [5, 6, 7, 6, 5] : null;
    return { widths: grid.widths, poses: grid.poses, neutral, left, right, leftSequence, rightSequence };
  }
  function readCloudPoseGrid(json, frame, atlas) {
    const grid = json && json.cloud_poses, widths = [16, 24, 36, 54, 80, 120, 180];
    if (!grid || grid.version !== 1 || grid.anchor_mode !== 'visual_center' || grid.reference_width !== 159 ||
        !Array.isArray(grid.widths) || grid.widths.length !== widths.length || !grid.widths.every((n, i) => n === widths[i]) ||
        !Array.isArray(grid.poses) || grid.poses.length !== 2) return null;
    for (const pose of grid.poses) {
      if (!pose || !Array.isArray(pose.source_size) || pose.source_size.length !== 2 ||
          !pose.source_size.every(n => finite(n) && n > 0) || !Array.isArray(pose.frames) || pose.frames.length !== widths.length ||
          !pose.frames.every(name => atlasFrameFits(frame, atlas, name)) || !Array.isArray(pose.flips) || !pose.flips.length ||
          !pose.flips.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(value => typeof value === 'boolean'))) return null;
    }
    return { widths: grid.widths, poses: grid.poses,
      shapes: grid.poses.map(pose => ({width: pose.source_size[0] / 159, height: pose.source_size[1] / 159})) };
  }
  function enemyPose(enemy, spec, grid, seed) {
    const salt = 420 + spec.offset * 2, amount = Math.abs(enemy.bank), direction = enemy.bank < 0 ? -1 : 1;
    const start = 1.6 + flightRandom(seed, enemy.cycle, salt + 1) * .8;
    const duration = 2 + flightRandom(seed, enemy.cycle, salt + 2) * .8;
    const trace = direction < 0 ? grid.leftSequence : grid.rightSequence;
    const sequence = amount >= .2 && trace && flightRandom(seed, enemy.cycle, salt) < .35 &&
      enemy.age >= start && enemy.age <= start + duration;
    let choice;
    if (sequence) {
      const phase = clamp((enemy.age - start) / duration, 0, 1);
      const selected = trace[Math.min(trace.length - 1, Math.floor(phase * trace.length))];
      const cap = 4 + Math.min(4, Math.floor(amount * 5));
      choice = { index: Math.max(direction > 0 ? 5 : 4, Math.min(selected, cap)), flipX: direction < 0 };
    } else {
      const directionGrid = direction < 0 ? grid.left : grid.right;
      const pool = amount < .2 ? grid.neutral : (amount >= .65 && directionGrid.strong.length ? directionGrid.strong : directionGrid.medium);
      choice = pool[Math.floor(flightRandom(seed, enemy.cycle, salt + 3) * pool.length)];
    }
    const index = choice.index, pair = [choice.flipX, false];
    const nominal = rung(enemy.width, grid.widths), name = grid.poses[index].frames[grid.widths.indexOf(nominal)];
    return { name, index, flipX: pair[0], flipY: pair[1], sequence };
  }
  function poseEnvelope(poses, frame) {
    const bounds = { left: 0, right: 0, top: 0, bottom: 10 };
    for (const name of [...poses.level, ...poses.up, ...poses.down, poses.up_transition, poses.down_transition]) {
      const f = frame(name);
      if (!f || f.w <= 0 || f.h <= 0 || f.ax < 0 || f.ax > f.w || f.ay < 0 || f.ay > f.h) return null;
      const side = Math.max(f.ax, f.w - f.ax);
      bounds.left = Math.max(bounds.left, side); bounds.right = Math.max(bounds.right, side);
      bounds.top = Math.max(bounds.top, f.ay); bounds.bottom = Math.max(bounds.bottom, f.h - f.ay);
    }
    return bounds;
  }
  function aircraftLayers(player, poses) {
    const bankIndex = clamp(Math.round(Math.abs(player.bank) * 4), 0, 4);
    const level = poses.level[bankIndex], direction = player.pitch >= 0 ? 'up' : 'down';
    const amount = Math.abs(player.pitch);
    if (amount < .2) return [{ name: level, opacity: 1 }];
    if (bankIndex === 0 && amount < .65) return [{ name: poses[direction + '_transition'], opacity: 1 }];
    return [{ name: amount < .45 ? level : poses[direction][bankIndex], opacity: 1 }];
  }
  function drawSprite(g, state, name, x, y, flip = false, opacity = 1, flipY = false) {
    const frame = state.frame && state.frame(name);
    if (!frame || !state.atlas || opacity <= 0) return false;
    g.save(); g.globalAlpha = clamp(opacity, 0, 1);
    g.translate(Math.round(x), Math.round(y));
    if (flip || flipY) g.scale(flip ? -1 : 1, flipY ? -1 : 1);
    g.drawImage(state.atlas, frame.x, frame.y, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
    g.restore();
    return true;
  }
  function rung(value, options) {
    let best = options[0], error = Infinity;
    for (const n of options) { const d = Math.abs(value - n); if (d < error) { best = n; error = d; } }
    return best;
  }

  // A bounded ceiling above the aircraft mirrors the ground's inverse-depth
  // projection. Every cloud keeps a fixed world position and height.
  const CLOUD_GAP = 5000, CLOUD_FAR = 26000, CLOUD_OFFSETS = [200, 1600, 3000, 900, 2300, 3700];
  const CLOUD_SHAPES = [{width: 1, height: .3}, {width: 1, height: .3}];
  function cloudCeiling(geo, camera, planeTop = 18) {
    // Use the lowest safe horizon and highest plane position over the whole
    // altitude range. The ceiling stays fixed while clouds move vertically.
    const minPlaneY = Math.max(geo.planeY - 12, finite(geo.minPlaneY) ? geo.minPlaneY : geo.horizon + 23);
    const minHorizon = Math.min(geo.horizon - 7.2, minPlaneY - (geo.horizonOffset || 0) - 22);
    return Math.max(0, Math.min(geo.bottom, minHorizon, minPlaneY - planeTop) - 1);
  }
  function cloudFeatures(world, geo, camera = cameraAt(world.time, geo, aircraft(world.time, geo, world.seed)), shapes = CLOUD_SHAPES, planeTop = 18) {
    const seed = finite(world.seed) ? world.seed : DEFAULT_SEED, clouds = [], first = Math.floor(world.distance / CLOUD_GAP);
    const ceiling = cloudCeiling(geo, camera, planeTop);
    if (ceiling < 2) return clouds;
    const step = (world.boost > 0 ? BOOST_SPEED : CRUISE_SPEED) * STEP;
    for (let cell = first; cell <= first + Math.ceil(CLOUD_FAR / CLOUD_GAP); cell++) for (let lane = 0; lane < CLOUD_OFFSETS.length; lane++) {
      const salt = 600 + lane * 10, position = cell * CLOUD_GAP + CLOUD_OFFSETS[lane] + flightRandom(seed, cell, salt) * 900;
      const ahead = position - world.distance;
      if (ahead <= 100 || ahead >= CLOUD_FAR) continue;
      const spread = flightRandom(seed, cell, salt + 1);
      const lateral = lane === 0 ? -(55 + spread * 500) : lane === 2 ? 55 + spread * 500 :
        lane === 3 ? -(35 + spread * 260) : lane === 4 ? 35 + spread * 260 : (spread * 2 - 1) * (lane === 5 ? 320 : 180);
      const cloudLevel = 1.3 + flightRandom(seed, cell, salt + 2) * .7;
      const altitude = (cloudLevel - camera.altitude) * 10000 * geo.horizon / 109;
      const layerOffset = flightRandom(seed, cell, salt + 5) * ceiling * .35;
      const flightOffset = (1 - camera.altitude) * ceiling * .5;
      const sizeChoice = flightRandom(seed, cell, salt + 3);
      const span = 90 + sizeChoice * 110 + (sizeChoice > .85 ? 20 : 0);
      const style = flightRandom(seed, cell, salt + 4) < .5 ? 0 : 1, scale = 1404 / ahead;
      const x = 100 + (lateral - camera.lateral) * scale;
      const nominal = span * scale, width = nominal * shapes[style].width, height = nominal * shapes[style].height;
      const bankMargin = Math.abs(camera.roll) * (Math.abs(x - 100) + width / 2);
      const groundMargin = ceiling - camera.horizon + height / 2 + Math.abs(camera.roll) * width;
      const y = ceiling - .01 - flightOffset - Math.max(height / 2 + bankMargin, groundMargin, layerOffset + altitude / ahead);
      const screenY = y + camera.roll * (x - 100);
      if (x + width / 2 < 0 || x - width / 2 > W || screenY + height / 2 + Math.abs(camera.roll) * width / 2 < 0) continue;
      const next = Math.max(1, ahead - step), nextX = 100 + (lateral - camera.lateral) * 1404 / next;
      const nextWidth = span * shapes[style].width * 1404 / next, nextHeight = span * shapes[style].height * 1404 / next;
      const nextMargin = Math.max(nextHeight / 2 + Math.abs(camera.roll) * (Math.abs(nextX - 100) + nextWidth / 2),
        ceiling - camera.horizon + nextHeight / 2 + Math.abs(camera.roll) * nextWidth);
      const nextY = ceiling - .01 - flightOffset - Math.max(nextMargin, layerOffset + altitude / next);
      const shift = Math.max(Math.abs(nextX - x), Math.abs(nextY - y)) + Math.abs(nextWidth - width) * .5;
      const minimumFade = clamp(ceiling * .12, 3, 12), fade = clamp(minimumFade + shift * 6, minimumFade, 300);
      const edge = Math.min(x + width / 2, W - x + width / 2, screenY + height / 2 + Math.abs(camera.roll) * width / 2);
      const opacity = ease((CLOUD_FAR - ahead) / 3500) * ease((ahead - 900) / 1200) * ease(edge / fade) *
        ease((32 - shift) / 18) * ease((layerOffset + flightOffset + altitude / ahead) / 3);
      clouds.push({ id: cell + ':' + lane, x, y, width, height, nominal, opacity, ahead, lateral, style, lane, cloudLevel });
    }
    return clouds.sort((a, b) => b.ahead - a.ahead);
  }
  function makeCloudArt() {
    if (typeof document === 'undefined') return null;
    const art = document.createElement('canvas'); art.width = 64; art.height = 16;
    const ctx = art.getContext('2d');
    if (!ctx) return null;
    for (let i = 0; i < 2; i++) {
      const x = i * 32;
      ctx.fillStyle = '#bcdde5'; ctx.fillRect(x + 2, 11, 28, 3);
      ctx.fillStyle = '#f3fbff'; ctx.fillRect(x + 1, 8, 30, 4);
      ctx.fillRect(x + (i ? 7 : 5), 5, i ? 20 : 23, 4);
      ctx.fillRect(x + (i ? 13 : 11), 2, i ? 8 : 10, 4);
    }
    return art;
  }
  function drawClouds(g, s, clouds, camera, ceiling) {
    if (ceiling <= 0) return;
    g.save();
    if (s.surfaceContext) g.transform(1, -camera.roll, 0, 1, 0, 100 * camera.roll);
    g.beginPath(); g.rect(0, 0, W, ceiling); g.clip();
    if (s.surfaceContext) g.transform(1, camera.roll, 0, 1, 0, -100 * camera.roll);
    g.imageSmoothingEnabled = false;
    for (const cloud of clouds) {
      if (cloud.opacity <= .005) continue;
      const w = Math.max(2, Math.round(cloud.width)), h = Math.max(1, Math.round(cloud.height));
      const x = Math.round(cloud.x - w / 2), y = Math.round(cloud.y - h / 2);
      g.save(); g.globalAlpha = cloud.opacity;
      if (s.cloudPoses) {
        const pose = s.cloudPoses.poses[cloud.style], nominal = rung(cloud.nominal, s.cloudPoses.widths);
        const f = s.frame(pose.frames[s.cloudPoses.widths.indexOf(nominal)]);
        const wanted = cloud.lane === 0, pair = pose.flips.find(([flipX, flipY]) => flipX === wanted && !flipY) || pose.flips[0];
        const flipY = !pair[1]; // Atlas cloud sprites have flat base on top; invert vertically so flat base is at bottom and puffy domes face up.
        g.translate(Math.round(cloud.x), Math.round(cloud.y));
        if (pair[0] || flipY) g.scale(pair[0] ? -1 : 1, flipY ? -1 : 1);
        g.drawImage(s.atlas, f.x, f.y, f.w, f.h, -w / 2, -h / 2, w, h);
      } else if (s.cloudArt) g.drawImage(s.cloudArt, cloud.style * 32, 0, 32, 16, x, y, w, h);
      else { g.fillStyle = '#f3fbff'; g.fillRect(x, y, w, h); }
      g.restore();
    }
    g.restore();
  }
  function projectGround(ahead, lateral, camera) {
    if (ahead <= 0) return null;
    const depth = camera.groundProjection / ahead - 10, scale = Math.min(9.5, ahead / (1404 * camera.groundZoom));
    return { x: 100 + (lateral - camera.lateral) / scale, y: Math.round(camera.horizon) + depth, depth };
  }
  const GROUND_LANES = [45, 120, 250];
  const GROUND_TYPES = [['tree', 'tree', 'farm'], ['mesa', 'cactus', 'mesa'], ['ship', 'buoy', 'ship']];
  /** Features are fixed to the ground, and use the same projection as its pixels. */
  function groundFeatures(world, geo, camera = cameraAt(world.time, geo, aircraft(world.time, geo, world.seed))) {
    const features = [], seed = finite(world.seed) ? world.seed : DEFAULT_SEED;
    const first = Math.floor(world.distance / 1800);
    for (let cell = first; cell <= first + 5; cell++) for (const side of [-1, 1]) for (let lane = 0; lane < 2; lane++) {
      const salt = side > 0 ? 20 : 30;
      const firstLane = Math.floor(flightRandom(seed, cell, salt) * GROUND_LANES.length);
      const laneIndex = lane ? (firstLane + 1 + Math.floor(flightRandom(seed, cell, salt + 1) * 2)) % 3 : firstLane;
      const position = cell * 1800 + (side > 0 ? 600 : 0) + lane * 300 + Math.floor(flightRandom(seed, cell, salt + 2 + lane) * 180);
      const ahead = position - world.distance;
      if (ahead <= 0 || ahead > 7500) continue;
      const lateral = side * (GROUND_LANES[laneIndex] + (flightRandom(seed, cell, salt + 4 + lane) - .5) * 18);
      const { x, y, depth } = projectGround(ahead, lateral, camera);
      const screenY = y + camera.roll * (x - 100);
      if (depth <= 0 || screenY >= H) continue;
      if (x < -45 || x > W + 45) continue;
      // At high speed an object can cross the bottom in one frame. Begin its
      // fade earlier in proportion to its projected approach for that frame.
      const stepDistance = (world.boost > 0 ? BOOST_SPEED : CRUISE_SPEED) * STEP;
      const approach = camera.groundProjection / Math.max(1, ahead - stepDistance) - camera.groundProjection / ahead;
      const fadeSpan = 32 + Math.min(H, approach) * 4;
      const edge = ease((x + 45) / 40) * ease((W + 45 - x) / 40);
      const info = terrainAtDistance(position), visibility = edge * ease((7500 - ahead) / 900) * ease((H - screenY) / fadeSpan);
      const add = (index, alpha) => {
        if (alpha <= .01) return;
        const type = GROUND_TYPES[index][wrap(cell + lane + (side > 0 ? 1 : 0), 3)];
        const size = 4 + Math.max(0, PROJECTION / ahead - 10) * .15 * camera.groundZoom;
        features.push({ id: cell + ':' + side + ':' + lane + ':' + index, type, position, lateral,
          x, y, size, opacity: visibility * alpha, side });
      };
      add(info.index, 1 - info.blend);
      add((info.index + 1) % 3, info.blend);
    }
    return features.sort((a, b) => a.y - b.y);
  }
  function drawGroundFeatures(g, s, world, geo, camera) {
    for (const f of groundFeatures(world, geo, camera)) {
      const x = Math.round(f.x), y = Math.round(f.y), size = Math.max(3, Math.round(f.size));
      if (f.type === 'mesa' && drawSprite(g, s, 'mesa-' + rung(size * 2.7, [12, 18, 26, 38, 55, 80, 110]), x, y, f.side < 0, f.opacity)) continue;
      if (f.type === 'ship' && drawSprite(g, s, 'ship-' + rung(size * 2, [10, 16, 24, 36, 52, 72]), x, y, f.side < 0, f.opacity)) continue;
      g.save(); g.globalAlpha = f.opacity;
      if (f.type === 'tree') {
        g.fillStyle = '#735033'; g.fillRect(x - 1, y, 2, Math.max(2, size >> 1));
        g.fillStyle = '#285d3f'; g.fillRect(x - size / 2, y - size / 2, size, size / 2);
        g.fillStyle = '#43834a'; g.fillRect(x - size / 3, y - size, size * 2 / 3, size * .65);
        g.fillStyle = '#6a9c55'; g.fillRect(x - size / 4, y - size, size / 3, Math.max(1, size / 4));
      } else if (f.type === 'farm') {
        g.fillStyle = '#e5c79b'; g.fillRect(x - size / 2, y - size / 2, size, size / 2);
        g.fillStyle = '#aa513a'; g.fillRect(x - size * .6, y - size * .7, size * 1.2, size / 4);
        g.fillStyle = '#5c5744'; g.fillRect(x - 1, y - size / 4, 2, Math.max(2, size / 4));
      } else if (f.type === 'cactus') {
        g.fillStyle = '#47774d'; g.fillRect(x - 1, y - size, 3, size); g.fillRect(x - size / 3, y - size * .65, size * .7, 2);
      } else if (f.type === 'buoy') {
        g.fillStyle = '#efc958'; g.fillRect(x - size / 4, y - size / 2, size / 2, size / 2);
        g.fillStyle = '#fff0c0'; g.fillRect(x - 1, y - size * .8, 2, size / 3);
      } else if (f.type === 'mesa') {
        g.fillStyle = '#b76d38'; g.fillRect(x - size, y - size / 2, size * 2, size / 2);
        g.fillStyle = '#d59759'; g.fillRect(x - size * .65, y - size, size * 1.3, size / 2);
      } else {
        g.fillStyle = '#d9e3df'; g.fillRect(x - size, y - size / 4, size * 2, Math.max(2, size / 3));
        g.fillStyle = '#6e8993'; g.fillRect(x - size / 3, y - size / 2, size * .7, size / 3);
      }
      g.restore();
    }
  }
  function drawExplosion(g, e) {
    const t = e.blast, r = 3 + 13 * Math.sin(Math.PI * t), alpha = (1 - t) * e.opacity;
    g.save(); g.globalAlpha = alpha;
    const x = Math.round(e.x), y = Math.round(e.y), size = Math.max(2, Math.round(r));
    const burst = (radius, colour) => {
      g.fillStyle = colour; g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * i / 8, reach = radius * (i % 2 ? .58 : 1);
        const px = Math.round(x + Math.cos(a) * reach), py = Math.round(y + Math.sin(a) * reach);
        if (i) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.closePath(); g.fill();
    };
    burst(size, '#d8441f'); burst(size * .75, '#ff922c'); burst(size * .48, '#ffe075');
    g.fillStyle = '#fff4c1'; g.fillRect(x - Math.max(1, size >> 3), y - Math.max(1, size >> 3), Math.max(2, size >> 2), Math.max(2, size >> 2));
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + t, dist = size * (1 + t * .9);
      g.fillStyle = i & 1 ? '#ffd65c' : '#e84a21';
      g.fillRect(Math.round(x + Math.cos(a) * dist), Math.round(y + Math.sin(a) * dist), 2, 2);
    }
    g.restore();
  }
  function drawShot(g, shot) {
    g.save(); g.lineWidth = 2; g.strokeStyle = '#ffd046'; g.beginPath();
    g.moveTo(Math.round(shot.tailX), Math.round(shot.tailY)); g.lineTo(Math.round(shot.x), Math.round(shot.y)); g.stroke();
    g.fillStyle = '#fff7c0'; g.fillRect(Math.round(shot.x) - 1, Math.round(shot.y) - 1, 3, 3);
    const x = Math.round(shot.target.x), y = Math.round(shot.target.y), r = Math.max(4, shot.target.width * .6);
    g.strokeStyle = 'rgba(255,238,146,.9)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x-r,y-r+3); g.lineTo(x-r,y-r); g.lineTo(x-r+3,y-r);
    g.moveTo(x+r-3,y-r); g.lineTo(x+r,y-r); g.lineTo(x+r,y-r+3);
    g.moveTo(x-r,y+r-3); g.lineTo(x-r,y+r); g.lineTo(x-r+3,y+r);
    g.moveTo(x+r-3,y+r); g.lineTo(x+r,y+r); g.lineTo(x+r,y+r-3); g.stroke();
    g.restore();
  }

  /* ---------------------------------------------------------------- Atari Lynx real-hardware engine (Blue Lightning) */
  const LYNX_ROM_URL = '/assets/lynx-blue-lightning.lnx';
  const LYNX_STATE_URLS = [
    '/assets/lynx-blue-lightning-0.state',
    '/assets/lynx-blue-lightning-1.state',
    '/assets/lynx-blue-lightning-2.state',
    '/assets/lynx-blue-lightning-3.state',
  ];
  const LYNX_MISSION_FRAMES = 46 * 68; // ~46s per iconic mission at smooth 68 Hz cruise
  const LYNX_VW = 160, LYNX_VH = 256;  // exact 5:8 portrait grid aligned 1:1 with the 160px Atari Lynx pixel columns!
  const LYNX_CORE_SRC_Y = 11;
  const LYNX_CORE_H = 91;              // full real Lynx playfield rows 11..101 (trims only the top 11px HUD bar)
  const LYNX_HOR_REL = 46;             // real horizon sits at sy = 57 (46 rows below sy = 11)
  const LYNX_GND_EDGE_DY = 44;         // sy = 101 is 44 rows below horizon sy = 57
  const BAYER4 = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
  ];

  function lynxHash2(ix, iz) {
    let n = (Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1)) >>> 0;
    n ^= n >>> 15;
    n = Math.imul(n, 0x85ebca6b) >>> 0;
    return ((n ^ (n >>> 13)) >>> 0);
  }

  function lynxClassifyBiome(fb) {
    let ocean = 0, snow = 0, canyon = 0, farm = 0, tarmac = 0;
    for (let y = 72; y <= 96; y += 3) {
      for (let x = 2; x <= 26; x += 4) {
        for (const xx of [x, 159 - x]) {
          const o = (y * 160 + xx) * 4;
          const r = fb[o], g = fb[o + 1], b = fb[o + 2];
          if (r > 220 && g > 220 && b > 220) snow++;
          else if (b > 170 && r < 45 && g >= 120) ocean++;
          else if (r > 180 && g >= 70 && g <= 175 && b < 95) canyon++;
          else if (g > 110 && g > r + 20 && g > b + 20) farm += 2;
          else if (r > 180 && g > 125 && b < 35) farm++;
          else if (r >= 60 && r <= 125 && g >= 60 && g <= 125 && b > r && b <= 155) tarmac++;
        }
      }
    }
    let centerTarmac = 0;
    for (let x = 56; x <= 104; x += 6) {
      const o = (88 * 160 + x) * 4;
      const r = fb[o], g = fb[o + 1], b = fb[o + 2];
      if (r >= 60 && r <= 125 && Math.abs(r - g) < 20 && b > r && b <= 155) centerTarmac++;
    }
    let kind = 'farmland';
    let best = farm;
    if (canyon > best) { best = canyon; kind = 'canyon'; }
    if (ocean > best) { best = ocean; kind = 'ocean'; }
    if (snow > best) { best = snow; kind = 'snow'; }
    return { kind, runway: centerTarmac >= 5 || tarmac >= 18 };
  }

  function lynxIsJetOrFx(r, g, b, x, biome) {
    if (x >= 18 && x <= 142) {
      if (r < 24 && g < 24 && b < 24) return true;
      if (b > r + 24 && b > 75 && g < 118) return true;
      if (r > 225 && g > 210 && b < 110) return true;
      if (r > 210 && g < 65 && b < 65) return true;
      if (r > 240 && g > 240 && b > 240 && (biome === 'farmland' || biome === 'canyon')) return true;
    }
    return false;
  }

  /** Exact continuation of bluelightning.lnx's stepped 4x2 / 2x2 horizontal dither bands above sy = 11. */
  function lynxSkyPixel(out, o, x, y, skyH) {
    const h = skyH - y; // 1 right above sy=11, growing upward to skyH at y=0
    const dot18 = ((y & 1) === 1) && ((x & 3) === ((y & 2) ? 2 : 0));
    const dot14 = (x & 3) === ((y & 1) ? 0 : 2);
    const dot12 = ((x + y) & 1) === 0;
    let r = 0, g = 187, b = 255; // #00BBFF base sky (exact row 11 background)
    if (h <= 4) {
      if (dot18) { r = 68; g = 221; b = 255; }
    } else if (h <= 16) {
      // Solid #00BBFF
    } else if (h <= 24) {
      if (dot18) { r = 0; g = 153; b = 255; }
    } else if (h <= 34) {
      if (dot14) { r = 0; g = 153; b = 255; }
    } else if (h <= 46) {
      if (dot12) { r = 0; g = 153; b = 255; }
    } else if (h <= 56) {
      if (!dot14) { r = 0; g = 153; b = 255; }
    } else if (h <= 66) {
      if (!dot18) { r = 0; g = 153; b = 255; }
    } else {
      r = 0; g = (h > 72 && dot18) ? 119 : 153; b = (h > 72 && dot18) ? 238 : 255;
    }
    out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
  }

  /** Extract ONE clean, sprite-free bottom edge row (sy = 101) directly from the real Atari Lynx framebuffer. */
  function lynxExtractCleanEdgeRow(fb, biome, runway, prevRow) {
    const rgb = new Uint8Array(160 * 3);
    const bad = new Uint8Array(160);
    const sy = 101;
    let greyRow = 0;
    for (let x = 0; x < 160; x += 2) {
      const o = (sy * 160 + x) * 4;
      if (fb[o] >= 55 && fb[o] <= 190 && Math.abs(fb[o] - fb[o + 1]) < 18 && fb[o + 2] >= fb[o]) greyRow += 2;
    }
    const isRoadRow = runway || greyRow >= 65;

    for (let x = 0; x < 160; x++) {
      const o = (sy * 160 + x) * 4;
      const cr = fb[o], cg = fb[o + 1], cb = fb[o + 2];
      let isFx = lynxIsJetOrFx(cr, cg, cb, x, biome);
      if (!isFx && biome === 'ocean' && (cb < 145 || (cr > 235 && cg > 235 && cb > 235))) isFx = true;
      else if (!isFx && biome === 'farmland' && !isRoadRow && cr < 105 && cg < 105 && cb < 135 && Math.abs(cr - cg) < 22) isFx = true;
      if (isFx) bad[x] = 1;
    }

    for (let x = 0; x < 160; x++) {
      const o = (sy * 160 + x) * 4;
      let cr = fb[o], cg = fb[o + 1], cb = fb[o + 2];
      if (bad[x]) {
        let found = false;
        for (let dx = 1; dx <= 10; dx++) {
          if (x - dx >= 0 && !bad[x - dx]) {
            const oL = (sy * 160 + (x - dx)) * 4;
            cr = fb[oL]; cg = fb[oL + 1]; cb = fb[oL + 2]; found = true; break;
          }
          if (x + dx < 160 && !bad[x + dx]) {
            const oR = (sy * 160 + (x + dx)) * 4;
            cr = fb[oR]; cg = fb[oR + 1]; cb = fb[oR + 2]; found = true; break;
          }
        }
        if (!found && prevRow) {
          cr = prevRow[x * 3]; cg = prevRow[x * 3 + 1]; cb = prevRow[x * 3 + 2]; found = true;
        }
        if (!found) {
          for (let y2 = 99; y2 >= 64; y2 -= 2) {
            const rx = clamp(Math.round(80 + (x - 80) * ((y2 - 57) / 44)), 0, 159);
            const o2 = (y2 * 160 + rx) * 4;
            if (!lynxIsJetOrFx(fb[o2], fb[o2 + 1], fb[o2 + 2], rx, biome) && (biome !== 'ocean' || fb[o2 + 2] >= 145)) {
              cr = fb[o2]; cg = fb[o2 + 1]; cb = fb[o2 + 2]; break;
            }
          }
        }
      }
      rgb[x * 3] = cr; rgb[x * 3 + 1] = cg; rgb[x * 3 + 2] = cb;
    }
    return rgb;
  }

  /** Detect how cloudy the real Atari Lynx sky currently is (rows 11..42 -> 0 on clear farmland, ~1 on cloudy missions). */
  function lynxMeasureClouds(fb) {
    let px = 0;
    for (let y = 11; y <= 42; y += 2) {
      let run = 0;
      for (let x = 0; x < 160; x++) {
        const o = (y * 160 + x) * 4;
        const isC = (fb[o] === 255 && fb[o + 1] === 255 && fb[o + 2] === 255) || (fb[o] === 170 && fb[o + 1] === 170 && fb[o + 2] === 187);
        if (isC) run++;
        else { if (run >= 8) px += run; run = 0; }
      }
      if (run >= 8) px += run;
    }
    return clamp(px / 320, 0, 1);
  }

  /** Reset live 3D continuation trackers on mission load/switch. */
  function lynxResetTapes(lx, fb) {
    lx.worldZ = 0;
    lx.worldX = 0;
    lx.cloudPhase = 0;
    lx.cloudDensity = 0;
    lx.passBands = [];
    lx.lastBandZ = -10;
    lx.edgeRow = null;
    if (!fb) return;
    const b = lynxClassifyBiome(fb);
    lx.biome = b.kind;
    lx.runway = b.runway;
    lx.cloudDensity = lynxMeasureClouds(fb);
    let nonBlack = 0;
    for (let x = 4; x < 156; x += 8) {
      const o = (99 * 160 + x) * 4;
      if (fb[o] + fb[o + 1] + fb[o + 2] > 10) nonBlack++;
    }
    if (nonBlack >= 10) lx.edgeRow = lynxExtractCleanEdgeRow(fb, lx.biome, lx.runway, null);
  }

  /** Track live real-Lynx bottom edge colors, road/creek pass-throughs, and sky cloud density (zero scanline tearing!). */
  function lynxUpdateTapes(lx, fb, steerHint) {
    if (!lx.passBands) lynxResetTapes(lx, fb);
    let nonBlack = 0;
    for (let x = 4; x < 156; x += 8) {
      const o = (99 * 160 + x) * 4;
      if (fb[o] + fb[o + 1] + fb[o + 2] > 10) nonBlack++;
    }
    if (nonBlack < 10) return;

    lx.edgeRow = lynxExtractCleanEdgeRow(fb, lx.biome || 'farmland', !!lx.runway, lx.edgeRow);

    // Detect real horizontal highway roads & blue creeks hitting sy = 100..101 so they glide seamlessly into 3D below!
    if ((lx.biome || 'farmland') === 'farmland' && !lx.runway && lx.worldZ - (lx.lastBandZ || -10) > 1.35) {
      let grey = 0, creek = 0;
      for (let x = 4; x < 156; x += 3) {
        const o = (100 * 160 + x) * 4;
        const r = fb[o], g = fb[o + 1], b = fb[o + 2];
        if (r >= 65 && r <= 115 && Math.abs(r - g) < 16 && b > r && b <= 145) grey++;
        else if (r < 40 && g >= 165 && b > 220) creek++;
      }
      if (grey >= 26) {
        lx.passBands.push({ kind: 'road', zWorld: lx.worldZ + 180 / LYNX_GND_EDGE_DY });
        lx.lastBandZ = lx.worldZ;
      } else if (creek >= 20) {
        lx.passBands.push({ kind: 'creek', zWorld: lx.worldZ + 180 / LYNX_GND_EDGE_DY });
        lx.lastBandZ = lx.worldZ;
      }
    }
    // Prune bands that have passed behind the bottom edge of the portrait screen
    const zMin = lx.worldZ + 180 / 150;
    while (lx.passBands.length && lx.passBands[0].zWorld < zMin) lx.passBands.shift();

    // Gently track live cloud density in the real Atari Lynx sky
    const cMeas = lynxMeasureClouds(fb);
    lx.cloudDensity = (lx.cloudDensity || 0) * 0.92 + cMeas * 0.08;
    // Gentle lateral coupling hint
    lx.lastSteer = steerHint || 0;
  }

  /** Paint authentic wide, flat-bottomed wispy Atari Lynx cloud (#FFFFFF top + #AAAABB shadow base) matching bluelightning.lnx! */
  function drawWispyLynxCloud(out, cx, cy, halfW, halfH, skyH, seed) {
    const ix = Math.round(cx), iy = Math.round(cy);
    if (iy + halfH < 0 || iy - halfH >= skyH) return;
    for (let dy = -halfH; dy <= halfH; dy++) {
      const py = iy + dy;
      if (py < 0 || py >= skyH) continue;
      // Wide, low, jagged-topped, flat-bottomed Atari Lynx stratocumulus profile (aspect ~5:1, never round Mario bubbles!)
      const t = (dy + halfH) / Math.max(1, halfH * 2); // 0 top -> 1 flat bottom
      const baseSpan = Math.round(halfW * (t < 0.78 ? Math.pow(t / 0.78, 0.72) : 1.0 - (t - 0.78) * 0.55));
      if (baseSpan < 2) continue;
      const isBase = dy >= halfH - Math.max(0, Math.floor(halfH * 0.38));
      // Add authentic Atari Lynx stepped wispy side-lobes along the wide ribbon
      const lobeShift = Math.round(Math.sin(seed * 3.1 + dy * 0.9) * Math.min(4, halfW * 0.16));
      const x0 = Math.max(0, ix - baseSpan + lobeShift);
      const x1 = Math.min(LYNX_VW - 1, ix + baseSpan + lobeShift);
      for (let px = x0; px <= x1; px++) {
        // Organic ragged cloud-edge gaps near the top ridge so it blends into the exact Lynx wispy aesthetic
        if (dy < 0) {
          const edgeDist = Math.min(px - x0, x1 - px);
          const ridge = (lynxHash2((px >> 1) + seed * 17, dy + seed * 7) & 7);
          if (edgeDist < 3 && ridge < 3) continue;
        }
        const shadow = isBase || (dy === halfH - Math.max(1, Math.floor(halfH * 0.38)) - 1 && ((px + py) & 1) === 0);
        const o = (py * LYNX_VW + px) * 4;
        out[o] = shadow ? 170 : 255;
        out[o + 1] = shadow ? 170 : 255;
        out[o + 2] = shadow ? 187 : 255;
        out[o + 3] = 255;
      }
    }
  }

  /** Paint 160x256 vertical Atari Lynx portrait frame: unbroken true 3D perspective sky, wispy clouds & edge-anchored 3D terrain! */
  function composeLynxPortrait(out, fb, lx) {
    const skyH = Math.round(lx.skyH);
    const horY = skyH + LYNX_HOR_REL;
    const coreBot = skyH + LYNX_CORE_H - 1;
    const biome = lx.biome || 'farmland';
    const runway = !!lx.runway;
    const worldZ = lx.worldZ || 0;
    const worldX = lx.worldX || 0;

    // 1. UPPER CONTINUATION (y = 0 .. skyH - 1): exact stepped Atari Lynx sky + smooth 3D wispy clouds (only if sky is cloudy!)
    for (let y = 0; y < skyH; y++) {
      let o = y * LYNX_VW * 4;
      for (let x = 0; x < LYNX_VW; x++) {
        lynxSkyPixel(out, o, x, y, skyH);
        o += 4;
      }
    }

    // Smooth 60 FPS 3D ceiling wispy Atari Lynx clouds (ONLY when the real Lynx sky has clouds -> zero fake clouds on clear M0!)
    const cloudDen = lx.cloudDensity != null ? lx.cloudDensity : lynxMeasureClouds(fb);
    if (cloudDen > 0.10) {
      const count = cloudDen > 0.45 ? 6 : 3;
      const cPhase = lx.cloudPhase || 0;
      for (let i = 0; i < count; i++) {
        // Gentle, calm 3D overhead ceiling progression from upper Lynx edge (y=skyH) toward zenith (y=0)
        const prog = ((cPhase + i / count) % 1);
        const depth = prog * prog;
        const lane = (((i * 5 + 2) % 7) - 3);
        const rawX = 80 + lane * (20 + depth * 32) - worldX * (0.9 + depth * 1.4);
        const cx = ((rawX % (LYNX_VW + 70)) + (LYNX_VW + 70)) % (LYNX_VW + 70) - 35;
        const cy = skyH - 2 - depth * (skyH + 10);
        const hw = Math.round(12 + depth * 22); // authentic ~5:1 wide wispy Lynx cloud ratio!
        const hh = Math.round(2 + depth * 3.5);
        drawWispyLynxCloud(out, cx, cy, hw, hh, skyH, i + 1);
      }
    }

    // Complete natural rounded tops for any real Lynx clouds clipped flat at sy = 11 (eliminates top-edge chop!)
    let runStart = -1;
    for (let x = 0; x <= 160; x++) {
      let isC = false;
      if (x < 160) {
        const o = (LYNX_CORE_SRC_Y * 160 + x) * 4;
        isC = (fb[o] === 255 && fb[o + 1] === 255 && fb[o + 2] === 255) || (fb[o] === 170 && fb[o + 1] === 170 && fb[o + 2] === 187);
      }
      if (isC && runStart < 0) runStart = x;
      else if (!isC && runStart >= 0) {
        const w = x - runStart;
        if (w >= 6) {
          const capH = Math.min(4, Math.max(1, Math.floor(w / 8)));
          for (let h = 1; h <= capH; h++) {
            const py = skyH - h;
            if (py < 0) break;
            const inset = Math.round(h * 1.8);
            const x0 = runStart + inset, x1 = x - 1 - inset;
            for (let px = x0; px <= x1; px++) {
              const o = (py * LYNX_VW + px) * 4;
              out[o] = 255; out[o + 1] = 255; out[o + 2] = 255; out[o + 3] = 255;
            }
          }
        }
        runStart = -1;
      }
    }

    // 2. REAL 160x91 ATARI LYNX HARDWARE PLAYFIELD (y = skyH .. skyH + 90 -> exact 1:1 copy of fb rows 11..101!)
    for (let ry = 0; ry < LYNX_CORE_H; ry++) {
      const sy = LYNX_CORE_SRC_Y + ry;
      const dy = skyH + ry;
      if (dy < 0 || dy >= LYNX_VH) continue;
      let sOff = sy * 160 * 4;
      let dOff = dy * LYNX_VW * 4;
      for (let i = 0; i < 160 * 4; i++) out[dOff + i] = fb[sOff + i];
    }

    // 3. LOWER CONTINUATION (y = coreBot + 1 .. 255): UNBROKEN, 60 FPS TRUE 3D PERSPECTIVE ANCHORED TO REAL EDGE ROW!
    const edgeRow = lx.edgeRow || lynxExtractCleanEdgeRow(fb, biome, runway, null);
    const passBands = lx.passBands || [];

    for (let y = coreBot + 1; y < LYNX_VH; y++) {
      const dy = y - horY; // 45 .. ~136
      const scale = LYNX_GND_EDGE_DY / dy;
      const z = 180 / dy; // smooth continuous 3D depth -> ZERO horizontal slice tears!
      const wz = z + worldZ;
      const by = (y & 3) << 2;
      const blend = clamp((dy - LYNX_GND_EDGE_DY) / 10, 0, 1);
      const blendT = Math.floor(blend * 16);

      // Check if a real horizontal highway road or blue creek that just exited sy=101 is at this 3D depth
      let bandKind = null, bandPos = 0;
      for (let bi = 0; bi < passBands.length; bi++) {
        const b = passBands[bi];
        const halfThick = b.kind === 'road' ? 0.14 : 0.18;
        const d = wz - b.zWorld;
        if (Math.abs(d) < halfThick) {
          bandKind = b.kind;
          bandPos = (d + halfThick) / (2 * halfThick); // 0..1 across width
          break;
        }
      }

      let o = y * LYNX_VW * 4;
      for (let x = 0; x < LYNX_VW; x++) {
        // Exact unbroken 3D perspective ray back to sy = 101 of the real Atari Lynx frame
        const sx = clamp(Math.round(80 + (x - 80) * scale), 0, 159);
        const eOff = sx * 3;
        let r = edgeRow[eOff], g = edgeRow[eOff + 1], b = edgeRow[eOff + 2];
        const wx = (x - 80) * (z * 0.082) + worldX;
        const bayer = BAYER4[by | (x & 3)];

        if (bandKind === 'road') {
          if (bandPos < 0.16 || bandPos > 0.84) { r = 170; g = 170; b = 187; }
          else { r = 85; g = 85; b = 119; }
        } else if (bandKind === 'creek') {
          if (bandPos < 0.20 || bandPos > 0.80) { r = 221; g = 153; b = 0; }
          else { r = 0; g = 187; b = 255; }
        } else if (runway && r >= 55 && r <= 125 && Math.abs(r - g) < 20 && b >= r && b <= 155) {
          // Real angled grey runway tarmac continues smoothly in true 3D perspective with scrolling white dashes!
          const dashOn = (Math.floor(wz * 1.6) & 3) < 2;
          if (dashOn && Math.abs(sx - 80) < 4) { r = 255; g = 255; b = 255; }
        } else if (biome === 'canyon') {
          // Unbroken 3D perspective Atari Lynx stippled desert sand anchored to real mesa-shadow/sand brightness!
          const isShadow = (r < 215 && g < 120);
          const grain = lynxHash2(Math.floor(wx * 2.8), Math.floor(wz * 5.2)) & 7;
          const rip = Math.sin(wz * 5.4 + wx * 0.45) * 0.5 + 0.5 + (grain - 3.5) * 0.085;
          if (bayer < blendT) {
            if (isShadow) {
              if (rip < 0.36 || grain === 0) { r = 136; g = 68; b = 0; }
              else if (rip < 0.78) { r = 204; g = 102; b = 0; }
              else { r = 221; g = 102; b = 0; }
            } else {
              if (rip < 0.24 && grain < 3) { r = 204; g = 102; b = 0; }
              else if (rip < 0.54) { r = 221; g = 102; b = 0; }
              else { r = 255; g = 153; b = 68; }
            }
          }
        } else if (biome === 'ocean') {
          // Unbroken 3D perspective Atari Lynx sparkling sapphire waves (#0099FF / #00BBFF / #44DDFF — exact bl_final_m2!)
          if (bayer < blendT) {
            const w1 = Math.sin(wz * 6.4 + Math.sin(wx * 1.1) * 1.5) * 0.5 + 0.5;
            const h = lynxHash2(Math.floor(wx * 2.8), Math.floor(wz * 5.6)) & 15;
            if ((w1 > 0.78 && h > 9) || h === 15) { r = 68; g = 221; b = 255; }
            else if (w1 > 0.44 || h > 9) { r = 0; g = 187; b = 255; }
            else { r = 0; g = 153; b = 255; }
          }
        } else if (biome === 'snow') {
          // Unbroken 3D perspective Atari Lynx snowfield (#FFFFFF with crisp horizontal #44DDFF snow flecks!)
          if (bayer < blendT && !(r >= 55 && r <= 125 && Math.abs(r - g) < 20 && b >= r)) {
            const h = lynxHash2(Math.floor(wx * 1.2), Math.floor(wz * 6.8)) & 31;
            if (h === 0) { r = 0; g = 187; b = 255; }
            else if (h < 5) { r = 68; g = 221; b = 255; }
            else { r = 255; g = 255; b = 255; }
          }
        } else {
          // Farmland: exact wide trapezoidal fields from sy=101 fanning continuously in true 3D + smooth depth cross-plots!
          if (bayer < blendT) {
            const band = Math.floor(wz * 0.34) & 1;
            const isGold = r > 170 && g > 85 && b < 40;
            const isGreen = g > r + 15 && g > b + 15;
            if (isGold) {
              if (band) { r = 204; g = 102; b = 0; }
              else { r = 221; g = 153; b = 0; }
            } else if (isGreen) {
              const isDark = g < 115;
              const flip = (band === 1) && ((Math.floor(wx * 0.14) & 1) === 0);
              if (isDark !== flip) { r = 34; g = 85; b = 34; }
              else { r = 68; g = 153; b = 51; }
            }
          }
        }

        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
        o += 4;
      }
    }

    // 4. COMPOSITE UNCLIPPED HARDWARE SUZY OVERSCAN SPRITES (y = 102..145) OVER LOWER 3D GROUND!
    // Renders the real Atari Lynx F/A-18 lower wingtip, Sidewinder missile & tail fins completely whole when banking/rolling!
    const overFb = lx.emu && lx.emu.overFb ? lx.emu.overFb : lx.overFb;
    if (overFb && overFb.length >= 160 * 4) {
      const overH = Math.min(44, Math.floor(overFb.length / (160 * 4)));
      for (let oy = 0; oy < overH; oy++) {
        const dy = coreBot + 1 + oy;
        if (dy < 0 || dy >= LYNX_VH) break;
        let sOff = oy * 160 * 4;
        let dOff = dy * LYNX_VW * 4;
        for (let x = 0; x < 160; x++) {
          if (overFb[sOff + 3] > 128) {
            const r = overFb[sOff], g = overFb[sOff + 1], b = overFb[sOff + 2];
            const isSnowFill = biome === 'snow' && ((r === 255 && g === 255 && b === 255) || (r === 68 && g === 221 && b === 255) || (r === 0 && g === 187 && b === 255));
            if (!isSnowFill) {
              out[dOff] = r; out[dOff + 1] = g; out[dOff + 2] = b; out[dOff + 3] = 255;
            }
          }
          sOff += 4;
          dOff += 4;
        }
      }
    }

    // 5. OPTIONAL CLASSIC 1989 ATARI LYNX TOP HUD BAR (when toggled via top-strip tap)
    if (lx.showHud) {
      for (let y = 0; y < 11; y++) {
        const sOff = y * 160 * 4;
        const dOff = y * LYNX_VW * 4;
        for (let i = 0; i < 160 * 4; i++) out[dOff + i] = fb[sOff + i];
      }
    }
  }

  function createLynxPilotAi() {
    return {
      tick: 0, steerDir: 0, steerTimer: 72, pitchDir: 0, pitchTimer: 60,
      rollTimer: 0, rollSide: 1, missileCd: 20, pokeRoll: 0,
    };
  }

  /** Smooth, calm, cinematic Top-Gun pilot for real Atari Lynx Blue Lightning (zero twitching, zero dizziness!). */
  function lynxPilotStep(emu, ai, btn, boostActive) {
    ai.tick++;
    const fb = emu.fb;
    let lockX = 0, lockN = 0;
    let foeX = 0, foeY = 0, foeN = 0;
    let tarmacGrey = 0;

    // Scan sky combat zone (y=16..58) for real red target lock-on brackets & dark enemy fighters
    for (let y = 16; y <= 58; y += 3) {
      for (let x = 14; x <= 146; x += 3) {
        const off = (y * 160 + x) * 4;
        const r = fb[off], g = fb[off + 1], b = fb[off + 2];
        if (r > 200 && g < 60 && b < 60) { lockX += x; lockN++; }
        else if (r < 40 && g < 40 && b < 50) { foeX += x; foeY += y; foeN++; }
      }
    }
    for (let x = 55; x <= 105; x += 5) {
      const off = (88 * 160 + x) * 4;
      const r = fb[off], g = fb[off + 1], b = fb[off + 2];
      if (r > 60 && r < 140 && Math.abs(r - g) < 22 && b > r && b < 160) tarmacGrey++;
    }

    if (ai.steerTimer > 0) ai.steerTimer--;
    if (ai.pitchTimer > 0) ai.pitchTimer--;
    if (ai.missileCd > 0) ai.missileCd--;
    if (ai.rollTimer > 0) ai.rollTimer--;

    // Rare, special 360-degree barrel roll (~every 18s) or immediately when user taps!
    if (ai.rollTimer === 0 && (ai.pokeRoll !== 0 || (ai.tick % 1200 === 520 && tarmacGrey < 5))) {
      ai.rollTimer = 28;
      ai.rollSide = ai.pokeRoll !== 0 ? ai.pokeRoll : (((ai.tick >> 10) & 1) ? 1 : -1);
      ai.pokeRoll = 0;
    }

    let mask = 0;
    // Steady real Atari Lynx Afterburner (OPT1) for brisk arcade cruise without hyper-speed nausea
    if (boostActive || (ai.tick % 160) < 138) mask |= btn.OPT1;

    if (tarmacGrey >= 5) {
      mask |= btn.DOWN | btn.OPT1;
      return mask;
    }

    if (ai.rollTimer > 0) {
      mask |= btn.OPT2 | (ai.rollSide > 0 ? btn.RIGHT : btn.LEFT);
      if ((ai.tick & 3) < 2) mask |= btn.A;
      if (ai.rollTimer === 24 && ai.missileCd === 0) { mask |= btn.B; ai.missileCd = 32; }
      return mask;
    }

    if (lockN >= 2) {
      // Wide smooth deadzone & gentle tracking -> locks targets cleanly without jerking left-right-left
      const cx = lockX / lockN;
      if (cx < 62) mask |= btn.LEFT;
      else if (cx > 98) mask |= btn.RIGHT;
      mask |= btn.A;
      if (ai.missileCd === 0) { mask |= btn.B; ai.missileCd = 34; }
    } else if (foeN >= 3) {
      const cx = foeX / foeN, cy = foeY / foeN;
      // Gentle pulsed bank toward distant squadrons so the plane glides smoothly instead of twitching
      if ((ai.tick & 1) === 0) {
        if (cx < 56) mask |= btn.LEFT;
        else if (cx > 104) mask |= btn.RIGHT;
      }
      if (cy < 32 && (ai.tick & 3) === 0) mask |= btn.DOWN;
      if ((ai.tick % 8) < 4) mask |= btn.A;
      if (Math.abs(cx - 80) < 28 && ai.missileCd === 0) { mask |= btn.B; ai.missileCd = 44; }
    } else {
      // Calm, confident level flight (~60% straight) with long graceful gliding banks (~40%)
      if (ai.steerTimer === 0) {
        const r = (ai.tick * 7) % 5;
        ai.steerDir = r === 0 ? -1 : r === 1 ? 1 : 0;
        ai.steerTimer = ai.steerDir === 0 ? (75 + ((ai.tick * 13) % 60)) : (48 + ((ai.tick * 11) % 36));
      }
      if (ai.pitchTimer === 0) {
        ai.pitchDir = (ai.tick % 4) === 0 ? 1 : 0;
        ai.pitchTimer = 50 + ((ai.tick * 11) % 40);
      }
      if (ai.steerDir < 0 && (ai.tick & 1) === 0) mask |= btn.LEFT;
      else if (ai.steerDir > 0 && (ai.tick & 1) === 0) mask |= btn.RIGHT;
      if (ai.pitchDir > 0 && (ai.tick % 5) === 0) mask |= btn.DOWN;
      if ((ai.tick % 12) < 4) mask |= btn.A;
      if ((ai.tick % 96) === 0 && ai.missileCd === 0) { mask |= btn.B; ai.missileCd = 46; }
    }
    return mask;
  }

  function lynxFrameAlive(fb) {
    // Check top-right white score bar border (y=1, x=118..156) and non-black playfield
    let white = 0;
    for (let x = 118; x <= 156; x += 2) {
      const off = (1 * 160 + x) * 4;
      if (fb[off] > 200 && fb[off + 1] > 200 && fb[off + 2] > 200) white++;
    }
    return white >= 8;
  }

  const scene = {
    size: [W, H],
    init(api) {
      const seed = finite(api.flightSeed) ? api.flightSeed : Math.floor(Math.random() * 4294967296);
      const world = makeWorld(seed);
      const image = typeof ImageData === 'function' ? new ImageData(W, H + 2 * OVERSCAN) : null;
      const surface = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (surface) { surface.width = W; surface.height = H + 2 * OVERSCAN; }
      const frame = readAtlas(api.json);
      let poses = api.atlas ? readPoseGrid(api.json, frame, api.atlas) : null;
      const poseBounds = poses && poseEnvelope(poses, frame);
      if (!poseBounds) poses = null;
      let legacyTop = 8;
      if (api.atlas && frame) for (let i = 0; i < 6; i++) {
        const f = frame('player-' + i);
        if (f) legacyTop = Math.max(legacyTop, f.ay * 1.12);
      }
      const cloudPoses = api.atlas ? readCloudPoseGrid(api.json, frame, api.atlas) : null;
      this.s = { world, image, pixels: image ? new Uint32Array(image.data.buffer) : null,
        surface, surfaceContext: surface && surface.getContext('2d'), cloudArt: cloudPoses ? null : makeCloudArt(), cloudPoses, frame, poses, poseBounds, legacyTop,
        enemyPoses: api.atlas ? readEnemyPoseGrid(api.json, frame, api.atlas) : null, atlas: api.atlas || null,
        missiles: [], rollFx: 0, lynx: null };
      if (global.LynxEmu && typeof api.loadBytes === 'function') this.initLynx(api);
    },
    initLynx(api) {
      const LynxEmu = global.LynxEmu;
      const lx = {
        active: false, loading: true, emu: null, states: [], slot: 0,
        ai: createLynxPilotAi(), acc: 0, missionFrames: 0, deadFrames: 0,
        fade: 0, fadeDir: 0, pendingSlot: -1, showHud: false,
        skyH: 62, lastMask: 0,
        biome: 'farmland', biomeHold: 0, runway: false,
        worldZ: 0, worldX: 0, cloudPhase: 0, cloudDensity: 0, passBands: [], lastBandZ: -10, edgeRow: null,
        vCanvas: null, vCtx: null, vImg: null,
      };
      this.s.lynx = lx;
      if (typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = LYNX_VW; c.height = LYNX_VH;
        const x = c.getContext('2d');
        if (x && typeof x.createImageData === 'function') {
          x.imageSmoothingEnabled = false;
          lx.vCanvas = c; lx.vCtx = x; lx.vImg = x.createImageData(LYNX_VW, LYNX_VH);
        }
      }
      Promise.all([
        api.loadBytes(LYNX_ROM_URL),
        ...LYNX_STATE_URLS.map((u) => api.loadBytes(u).catch(() => null)),
      ]).then(async ([rom, ...states]) => {
        lx.loading = false;
        if (!rom || rom.byteLength < 65536) return;
        const valid = states.filter((b) => b && b.byteLength > 10000);
        if (!valid.length) return;
        try {
          const emu = await LynxEmu.create(rom);
          if (!this.s || this.s.lynx !== lx) { emu.destroy(); return; }
          lx.emu = emu;
          lx.states = valid;
          lx.slot = 0;
          emu.loadState(valid[0]);
          lx.ai = createLynxPilotAi();
          lynxResetTapes(lx, emu.fb);
          lx.active = true;
        } catch (_) {
          lx.active = false;
        }
      }).catch(() => { lx.loading = false; });
    },
    switchLynxMission(nextSlot) {
      const lx = this.s && this.s.lynx;
      if (!lx || !lx.active || !lx.states.length) return;
      lx.pendingSlot = ((nextSlot % lx.states.length) + lx.states.length) % lx.states.length;
      lx.fadeDir = 1;
    },
    step(api, dt) {
      if (!this.s) return;
      stepWorld(this.s.world, dt);
      const s = this.s;
      if (s.rollFx > 0) s.rollFx = Math.max(0, s.rollFx - dt);
      for (let i = s.missiles.length - 1; i >= 0; i--) {
        s.missiles[i].age += dt;
        if (s.missiles[i].age > 1.25) s.missiles.splice(i, 1);
      }
      const lx = s.lynx;
      if (lx && lx.active && lx.emu) {
        const emu = lx.emu;
        const btn = global.LynxEmu.Button;
        const stepDt = finite(dt) ? Math.min(dt, 0.1) : STEP;
        if (lx.fadeDir !== 0) {
          lx.fade = clamp(lx.fade + lx.fadeDir * stepDt * 4.4, 0, 1);
          if (lx.fadeDir > 0 && lx.fade >= 1) {
            if (lx.pendingSlot >= 0 && lx.states[lx.pendingSlot]) {
              lx.slot = lx.pendingSlot;
              emu.loadState(lx.states[lx.slot]);
              lx.ai = createLynxPilotAi();
              lx.missionFrames = 0;
              lx.deadFrames = 0;
              lx.biomeHold = 0;
              lynxResetTapes(lx, emu.fb);
            }
            lx.pendingSlot = -1;
            lx.fadeDir = -1;
          } else if (lx.fadeDir < 0 && lx.fade <= 0) {
            lx.fadeDir = 0;
          }
        }
        // Smooth, comfortable arcade pace (68 Hz cruise + steady OPT1 afterburner, surging to 86 Hz on tap boost — zero nausea!)
        const mood = api && typeof api.mood === 'function' ? api.mood() : null;
        const overdrive = s.world.boost > 0 || (mood && mood.pcHeat > 0.38);
        const speedHz = overdrive ? 86 : 68;
        lx.acc += stepDt * speedHz;
        let ran = 0;
        const maxSteps = overdrive ? 4 : 3;
        while (lx.acc >= 1 && ran < maxSteps) {
          lx.acc -= 1;
          ran++;
          const mask = lynxPilotStep(emu, lx.ai, btn, overdrive);
          lx.lastMask = mask;
          emu.setButtons(mask);
          emu.stepFrame(true);
          lx.missionFrames++;
          const steer = (mask & btn.RIGHT) ? 1 : (mask & btn.LEFT) ? -1 : 0;
          lynxUpdateTapes(lx, emu.fb, steer);
          if (lynxFrameAlive(emu.fb)) lx.deadFrames = 0;
          else lx.deadFrames++;
          if (lx.fadeDir === 0 && (lx.deadFrames > 40 || lx.missionFrames > LYNX_MISSION_FRAMES)) {
            this.switchLynxMission(lx.slot + 1);
          }
        }

        // Smooth 60 FPS 3D perspective ground & ceiling cloud motion synchronized with flight pace (zero scanline jumps!)
        lx.worldZ = (lx.worldZ || 0) + stepDt * (overdrive ? 15.5 : 11.2);
        const steerSmooth = (lx.lastMask & btn.RIGHT) ? 1 : (lx.lastMask & btn.LEFT) ? -1 : 0;
        lx.worldX = (lx.worldX || 0) + steerSmooth * stepDt * (overdrive ? 9.5 : 6.5);
        lx.cloudPhase = (lx.cloudPhase || 0) + stepDt * (overdrive ? 0.14 : 0.095);

        if ((lx.missionFrames & 7) === 0) {
          const det = lynxClassifyBiome(emu.fb);
          lx.runway = det.runway;
          if (det.kind === lx.biome) lx.biomeHold = 0;
          else if (++lx.biomeHold >= 3) { lx.biome = det.kind; lx.biomeHold = 0; }
        }

        // Smoothly position the real Lynx playfield for Dock Mode vs Picture Mode (leaving full vertical room for 90-degree banked wingtips!)
        const vb = (api && api.view && finite(api.view.bottom)) ? clamp(api.view.bottom, 110, H) : H;
        const vbV = Math.round((vb / H) * LYNX_VH);
        const wantSkyH = vbV < 185 ? clamp(vbV - LYNX_CORE_H - 14, 18, 54) : 70;
        lx.skyH += (wantSkyH - lx.skyH) * 0.22;
      }
    },
    drawLynx(api, g) {
      const s = this.s, lx = s && s.lynx;
      if (!lx || !lx.active || !lx.emu || !lx.vCanvas || !lx.vCtx || !lx.vImg) return false;
      const world = s.world;
      const vb = (api && api.view && finite(api.view.bottom)) ? clamp(api.view.bottom, 110, H) : H;
      const mood = api && typeof api.mood === 'function' ? api.mood() : null;
      const turbo = world.boost > 0 || (mood && mood.pcHeat > 0.38);

      // Compose the unified 160x256 vertical Atari Lynx portrait frame (exact 1:1 continuation of real Lynx sky, clouds & ground!)
      composeLynxPortrait(lx.vImg.data, lx.emu.fb, lx);
      lx.vCtx.putImageData(lx.vImg, 0, 0);
      g.imageSmoothingEnabled = false;

      // Single crisp full-bleed blit onto 200x320 portrait stage (rock-steady horizon — zero nauseating canvas wobble!)
      g.drawImage(lx.vCanvas, 0, 0, LYNX_VW, LYNX_VH, 0, 0, W, H);

      // Subtle atmospheric horizon glow at exact live Lynx horizon
      const horizonY = Math.round(((lx.skyH + 46) / LYNX_VH) * H);
      g.fillStyle = 'rgba(204, 236, 255, 0.10)';
      g.fillRect(0, Math.max(0, horizonY - 2), W, 4);

      // Subtle peripheral speed cues (calm in cruise, brisk during tap overdrive)
      const lineCount = turbo ? 6 : 3;
      g.fillStyle = turbo ? 'rgba(200, 244, 255, 0.34)' : 'rgba(200, 240, 255, 0.14)';
      for (let k = 0; k < lineCount; k++) {
        const sp = ((world.time * (turbo ? 7.5 : 4.2) + k * 0.19) % 1);
        const mx = (k & 1) ? W - 2 - Math.round((1 - sp) * (turbo ? 18 : 10)) : Math.round((1 - sp) * (turbo ? 18 : 10));
        const my = Math.round(14 + ((k * 37 + world.time * (turbo ? 115 : 65)) % Math.max(40, vb - 28)));
        g.fillRect(mx, my, 2, turbo ? 10 : 6);
      }

      // Interactive Twin Homing Missiles + mid-air detonation on tap!
      if (s.missiles && s.missiles.length) {
        for (const m of s.missiles) {
          const u = clamp(m.age / 0.75, 0, 1);
          const tx = 100 + m.tx * 42;
          const ty = Math.max(26, horizonY - 8);
          if (m.age < 0.75) {
            const mx = Math.round(mix(m.sx, tx, u));
            const my = Math.round(mix(m.sy, ty, u));
            g.fillStyle = 'rgba(232, 248, 255, ' + (0.72 * (1 - u * 0.35)).toFixed(2) + ')';
            g.fillRect(mx, my + 2, 2, Math.max(4, Math.round(12 * (1 - u * 0.5))));
            g.fillStyle = '#FFE478';
            g.fillRect(mx, my, 2, 2);
          } else {
            const bu = (m.age - 0.75) / 0.40;
            const br = Math.round(5 + bu * 16);
            g.fillStyle = bu < 0.45 ? '#FFF4A8' : '#FF7836';
            g.fillRect(Math.round(tx - br / 2), Math.round(ty - br / 2), br, br);
            g.fillStyle = '#FFFFFF';
            g.fillRect(Math.round(tx - 2), Math.round(ty - 2), 4, 4);
          }
        }
      }

      if (lx.fade > 0.01) {
        g.globalAlpha = clamp(lx.fade, 0, 1);
        g.fillStyle = '#061426';
        g.fillRect(0, 0, W, H);
        g.globalAlpha = 1;
      }
      return true;
    },
    draw(api, g) {
      const s = this.s;
      if (!s) return;
      if (this.drawLynx(api, g)) return;
      if (!s.pixels) return;
      const world = s.world, geo = layout(api.view && api.view.bottom, s.poseBounds), player = aircraft(world.time, geo, world.seed);
      const camera = cameraAt(world.time, geo, player), enemyGeo = Object.assign({}, geo, {
        horizon: camera.horizon, planeY: geo.planeY - (geo.horizonOffset || 0),
      });
      const planeTop = s.poseBounds ? s.poseBounds.top * geo.planeScale : s.legacyTop;
      const ceiling = cloudCeiling(geo, camera, planeTop);
      const clouds = cloudFeatures(world, geo, camera, s.cloudPoses ? s.cloudPoses.shapes : CLOUD_SHAPES, planeTop);
      paintBackdrop(s.pixels, world, geo, camera);
      g.save();
      if (s.surfaceContext) {
        s.surfaceContext.putImageData(s.image, 0, 0);
        g.transform(1, camera.roll, 0, 1, 0, -100 * camera.roll);
        g.imageSmoothingEnabled = false;
        g.drawImage(s.surface, 0, -OVERSCAN);
      } else g.putImageData(s.image, 0, -OVERSCAN);
      drawClouds(g, s, clouds, camera, ceiling);
      drawGroundFeatures(g, s, world, geo, camera);
      // Dynamic rotating biome wash over terrain: 0=Farmland, 1=Red Desert Canyon, 2=Deep Ocean + Carrier, 3=Golden Sunset Coast!
      const biomePhase = (world.time / 75) % 4;
      const biomeIdx = Math.floor(biomePhase);
      const biomeBlend = Math.sin((biomePhase - biomeIdx) * Math.PI);
      const hy = Math.max(0, Math.round(camera.horizon));
      if (biomeIdx === 1 && biomeBlend > 0.08) {
        g.fillStyle = 'rgba(196, 94, 42, ' + (0.28 * biomeBlend).toFixed(3) + ')';
        g.fillRect(0, hy, W, H - hy + OVERSCAN);
      } else if (biomeIdx === 2 && biomeBlend > 0.08) {
        g.fillStyle = 'rgba(18, 76, 152, ' + (0.36 * biomeBlend).toFixed(3) + ')';
        g.fillRect(0, hy, W, H - hy + OVERSCAN);
        // Distant pixel aircraft carrier cruising across the ocean horizon!
        const cx = Math.round(40 + ((world.time * 4) % 120)), cy = hy + 18;
        g.fillStyle = 'rgba(216, 240, 255, ' + (0.55 * biomeBlend).toFixed(2) + ')';
        g.fillRect(cx - 14, cy + 3, 28, 1); // wake
        g.fillStyle = 'rgba(54, 68, 86, ' + (0.85 * biomeBlend).toFixed(2) + ')';
        g.fillRect(cx - 11, cy, 22, 3);
        g.fillRect(cx + 4, cy - 3, 4, 3); // carrier tower
      } else if (biomeIdx === 3 && biomeBlend > 0.08) {
        g.fillStyle = 'rgba(220, 128, 66, ' + (0.20 * biomeBlend).toFixed(3) + ')';
        g.fillRect(0, 0, W, hy);
        g.fillStyle = 'rgba(138, 74, 48, ' + (0.22 * biomeBlend).toFixed(3) + ')';
        g.fillRect(0, hy, W, H - hy + OVERSCAN);
      }
      // Blue Lightning Pass 3: subtle crisp atmospheric horizon glow band
      g.fillStyle = 'rgba(204, 236, 255, 0.10)';
      g.fillRect(0, Math.max(0, Math.round(camera.horizon) - 2), W, 4);
      g.restore();
      const shots = [];
      // Rear entrants emerge from beneath the visible area without painting
      // over the clock or readings in the dock.
      g.save(); g.beginPath(); g.rect(0, 0, W, geo.bottom); g.clip();
      for (const spec of MISSIONS) {
        const e = enemyAt(world.time, spec, enemyGeo, camera, world.seed);
        if (!e) continue;
        if (e.exploding) drawExplosion(g, e);
        else {
          // The traced sequence is decorative: its frame numbers are not
          // assigned an unverified left/right or roll meaning.
          const pose = s.enemyPoses && enemyPose(e, spec, s.enemyPoses, world.seed);
          g.save(); g.translate(Math.round(e.x), Math.round(e.y));
          if (!pose) g.rotate(e.bank * .25);
          g.imageSmoothingEnabled = false;
          const name = pose ? pose.name : 'enemy-' + spec.model + '-' + rung(e.width, [5, 7, 10, 14, 18, 24, 32, 42, 54]);
          if (!drawSprite(g, s, name, 0, 0, pose ? pose.flipX : e.side < 0, e.opacity, pose && pose.flipY)) {
            g.save(); g.globalAlpha = e.opacity; g.fillStyle = spec.model ? '#f3b3a1' : '#d9e3df';
            g.fillRect(Math.round(-e.width / 2), 0, Math.round(e.width), 2);
            g.fillRect(-1, Math.round(-e.width / 4), 3, Math.max(3, Math.round(e.width / 2))); g.restore();
          }
          g.restore();
          const shot = shotAt(world.time, spec, enemyGeo, player, camera, world.seed, e);
          if (shot) shots.push(shot);
        }
      }
      for (const shot of shots) drawShot(g, shot);
      // Interactive Twin Homing Missiles + retro mid-air detonation!
      if (s.missiles && s.missiles.length) {
        for (const m of s.missiles) {
          const u = clamp(m.age / 0.85, 0, 1);
          const tx = 100 + m.tx * 34;
          const ty = Math.max(24, camera.horizon + 8);
          if (m.age < 0.85) {
            const mx = Math.round(mix(m.sx, tx, u));
            const my = Math.round(mix(m.sy, ty, u));
            // White smoke contrail + bright missile head
            g.fillStyle = 'rgba(232, 244, 255, ' + (0.65 * (1 - u * 0.4)).toFixed(2) + ')';
            g.fillRect(mx, my + 2, 2, Math.max(3, Math.round(10 * (1 - u * 0.5))));
            g.fillStyle = '#FFE478';
            g.fillRect(mx, my, 2, 2);
          } else {
            const bu = (m.age - 0.85) / 0.40;
            const br = Math.round(4 + bu * 14);
            g.fillStyle = bu < 0.45 ? '#FFF4A8' : '#FF7836';
            g.fillRect(Math.round(tx - br / 2), Math.round(ty - br / 2), br, br);
            g.fillStyle = '#FFFFFF';
            g.fillRect(Math.round(tx - 2), Math.round(ty - 2), 4, 4);
          }
        }
      }
      // PC Heat / Afterburner crisp peripheral Mach speed lines!
      const mood = typeof api.mood === 'function' ? api.mood() : null;
      const turbo = world.boost > 0 || (mood && mood.pcHeat > 0.38);
      if (turbo) {
        g.fillStyle = 'rgba(182, 236, 255, 0.34)';
        for (let k = 0; k < 6; k++) {
          const sp = ((world.time * 6.5 + k * 0.17) % 1);
          const lx = (k & 1) ? W - 2 - Math.round((1 - sp) * 18) : Math.round((1 - sp) * 18);
          const ly = Math.round(24 + ((k * 43 + world.time * 90) % (geo.bottom - 44)));
          g.fillRect(lx, ly, 2, 10);
        }
      }
      g.restore();
      // Old atlases use a restrained pitch adaptation. Evidence-mapped pose
      // families use their own anchors and are never deformed.
      g.save(); g.translate(Math.round(player.x), Math.round(player.y));
      if (s.rollFx > 0 && typeof g.rotate === 'function') {
        g.rotate(Math.sin((s.rollFx / 0.75) * Math.PI * 2) * 0.38);
      }
      const planeScale = geo.planeScale || 1;
      g.imageSmoothingEnabled = false;
      g.scale(planeScale, planeScale * (s.poses ? 1 : 1 + player.pitch * .12));
      // Blue Lightning Pass 1 & 2: crisp wingtip condensation vapor trails on high-G banks/boost + incandescent afterburner core!
      const bankMag = Math.abs(player.bank || 0);
      if (bankMag > 0.22 || world.boost > 0) {
        const vapA = Math.min(0.42, (bankMag - 0.12) * 0.45 + (world.boost > 0 ? 0.24 : 0));
        const tipX = 18, tipTilt = Math.round((player.bank || 0) * 5);
        g.fillStyle = 'rgba(232, 248, 255, ' + vapA.toFixed(2) + ')';
        g.fillRect(-tipX, 3 - tipTilt, 1, 7);
        g.fillRect(tipX, 3 + tipTilt, 1, 7);
        g.fillStyle = 'rgba(216, 240, 255, ' + (vapA * 0.5).toFixed(2) + ')';
        g.fillRect(-tipX - 1, 10 - tipTilt, 1, 5);
        g.fillRect(tipX + 1, 10 + tipTilt, 1, 5);
      }
      if (s.poses || (s.atlas && s.frame && s.frame('player-' + player.frame))) {
        const layers = s.poses ? aircraftLayers(player, s.poses) : [{ name: 'player-' + player.frame, opacity: 1 }];
        for (const layer of layers) drawSprite(g, s, layer.name, 0, 0, player.bank > 0, layer.opacity);
        // Short afterburner pulses stay attached to the engines (with crisp white-hot inner flame core!)
        if (!s.poses && player.frame < 3) {
          const flame = world.boost > 0 ? 7 : 2 + ((world.time * 7) | 0) % 3;
          for (const dx of [-4, 4]) {
            g.fillStyle = '#ffb436'; g.fillRect(dx, 3, 2, flame);
            g.fillStyle = '#fff6d8'; g.fillRect(dx, 3, 2, Math.max(1, flame - 2));
          }
        } else if (turbo) {
          const bPulse = 4 + ((world.time * 16) | 0) % 4;
          g.fillStyle = 'rgba(72, 214, 255, 0.78)'; g.fillRect(-4, 5, 2, bPulse + 2); g.fillRect(3, 5, 2, bPulse + 2);
          g.fillStyle = 'rgba(255, 252, 232, 0.90)'; g.fillRect(-4, 5, 2, Math.max(1, bPulse - 1)); g.fillRect(3, 5, 2, Math.max(1, bPulse - 1));
        }
      } else {
        g.fillStyle = '#113080'; g.fillRect(-20, 0, 40, 3);
        g.fillStyle = '#2464c8'; g.fillRect(-3, -8, 6, 15);
      }
      g.restore();
    },
    poke(api, x, y) {
      if (!this.s || !finite(x) || !finite(y)) return;
      this.s.world.boost = 3;
      this.s.rollFx = 0.75;
      const lx = this.s.lynx;
      if (lx && lx.active) {
        if (x < 34) { this.switchLynxMission(lx.slot + 1); return; }
        if (y < 28) { lx.showHud = !lx.showHud; return; }
        lx.ai.pokeRoll = x >= W / 2 ? 1 : -1;
        lx.ai.missileCd = 0;
      }
      const geo = layout(api && api.view && api.view.bottom, this.s.poseBounds);
      const pl = aircraft(this.s.world.time, geo, this.s.world.seed);
      const tx = clamp((x - 100) / 50, -1.4, 1.4);
      if (this.s.missiles.length < 6) {
        this.s.missiles.push({ sx: pl.x - 14, sy: pl.y - 4, tx: tx - 0.15, age: 0 });
        this.s.missiles.push({ sx: pl.x + 14, sy: pl.y - 4, tx: tx + 0.15, age: 0 });
      }
    },
  };

  const logic = { W, H, STEP, CYCLE, HIT, SHOT, EXPLOSION, LIFE, MISSIONS, layout, aircraft, cameraAt, enemyAt, shotAt, makeWorld, stepWorld, terrainAt, terrainAtDistance, projectGround, groundFeatures, cloudCeiling, cloudFeatures, paintBackdrop, readAtlas, readPoseGrid, readEnemyPoseGrid, readCloudPoseGrid, enemyPose, poseEnvelope, aircraftLayers, rung, createLynxPilotAi, lynxPilotStep, lynxClassifyBiome, lynxResetTapes, lynxUpdateTapes, composeLynxPortrait, scene };
  if (global.TabletGames && typeof global.TabletGames.define === 'function') global.TabletGames.define('blue-lightning', scene);
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
}(typeof window !== 'undefined' ? window : globalThis));
