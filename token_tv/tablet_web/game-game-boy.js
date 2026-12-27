/* GAME BOY for the tablet: the whole portrait screen is a handheld console, and on its LCD a platformer plays itself. 200 x 320 art pixels (x4 on the panel), 30 Hz.
 *
 * What you see: a grey casing with its dark bezel, power lamp, speaker grille, cross, A and B buttons, Start and Select, all drawn once in code (crisp, with plastic shading
 * and a little wear); in the bezel a 160 x 144 LCD at exactly one art pixel per LCD pixel, in four greens, with a faint ghost of the previous frame. On the LCD a small plumber
 * runs through a generated level (ground, bricks, ? blocks that bump, pipes, clouds, pyramids, palms, coins, walkers, shells, a flagpole), then through the next one. The
 * console's buttons press in time with the play. A touch on a button makes him jump or run faster for a moment; a touch on the LCD makes him jump.
 *
 * Quota INSIDE the picture (Tony's rule: only the isometric city, this console and Neon City's bridge show it): the top rows of the LCD are the game's own HUD, rewritten
 * with the board's Game Boy page: each provider's WEEK left as a number and a ten-part gauge, its saved resets as three hearts (unknown or old: one dot after them), the reset
 * as a short countdown, Claude's five hours as two five-part lines (quota above, time below; nothing at all while unknown), and the REAL TIME where the game keeps its clock.
 * Unknown is never zero: it is `--`, hearts without a count and a dotted, empty gauge.
 *
 * Files: the engine is stage-game.js (window.TabletGames, with `post: 'handheld'`). An optional compatible sprite atlas can be supplied locally; this file contains no game artwork. The console is drawn in code. Without an atlas the scene still draws the
 * console and a calm, plain LCD with the HUD in a tiny font of its own.
 *
 * The file is also a Node module: the readings-to-HUD mapping, the clock, the level, the physics and the auto-player are pure and have tests
 * (tests/test_tablet_game_game_boy.mjs).
 */
(function (global) {
  'use strict';

  /* ---- sizes and helpers */
  const W = 200, H = 320;
  const LCD = { x: 20, y: 30, w: 160, h: 144 };
  const TILE = 8, ROWS = 18, GROUND = 16, HUD_ROWS = 4;
  const GROUND_Y = GROUND * TILE;                   // the row where the feet stand (128)
  const STEP = 1 / 30;
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  function seeded(seed) {                           // the engine's own mulberry32, so the pure logic needs no engine
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- the colours: the four shades of the LCD, lightest first (a DMG's yellow-greens, a little richer than the classic four so the two lightest stay apart), and the casing */
  const SHADES = [[190, 208, 90], [140, 172, 52], [56, 104, 56], [16, 54, 26]];
  const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  const SHADE_CSS = SHADES.map(rgb);

  /* ==================================================================================================== the HUD: readings to what the LCD shows */

  const STALE_MS = 45000;                            // the page asks every 5 s; a reading not renewed for this long is not shown (unknown, never old numbers)
  const isPercent = (v) => finite(v) && v >= 0 && v <= 100;
  const future = (epoch, nowMs) => finite(epoch) && epoch * 1000 > nowMs;

  /** The number for a quota left: `87%`. Rounded DOWN like the number on the dock, but a positive fraction shows 1 (a real zero is the only 0). Anything that is not a percentage is null. */
  function percentText(v) {
    if (!isPercent(v)) return null;
    if (v > 0 && v < 1) return '1%';
    return Math.floor(v + 1e-9) + '%';
  }
  /** A reset as at most four characters: days with a tenth (`6.5D`), whole hours from ten (`12H`), hours with a tenth (`5.3H`), minutes (`45M`). Floored, so it never promises more time
   *  than there is. Null for a reset that is missing or already past. */
  function resetText(epoch, nowMs) {
    if (!future(epoch, nowMs)) return null;
    const hours = (epoch * 1000 - nowMs) / 3600000;
    if (hours >= 240) return Math.floor(hours / 24) + 'D';
    if (hours >= 24) return (Math.floor(hours * 10 / 24 + 1e-9) / 10).toFixed(1) + 'D';
    if (hours >= 10) return Math.floor(hours) + 'H';
    if (hours >= 1) return (Math.floor(hours * 10 + 1e-9) / 10).toFixed(1) + 'H';
    return Math.max(1, Math.floor(hours * 60)) + 'M';
  }
  /** The saved resets as hearts, like the board's `hearts(..., quiet=True)`: a heart for each of the first three, a `+` beyond three, and ONE dot when the count is unknown or old.
   *  A real zero is three empty hearts and no dot. */
  function heartsModel(resets, known) {
    const count = resets && Number.isInteger(resets.count) && resets.count >= 0 && resets.count <= 999 ? resets.count : null;
    return { full: count === null ? 0 : Math.min(3, count), plus: count !== null && count > 3, dot: count === null || !known || !!(resets && resets.old) };
  }
  const creditBalance = (row, remaining) => remaining === 0 && typeof row.credits === 'string'
    && (row.credits === '<0.01' || (/^\d{1,10}(?:\.\d{1,2})?$/.test(row.credits) && Number(row.credits) > 0)) ? row.credits : null;
  const emptyProvider = () => ({ known: false, text: '--', fill: null, hearts: { full: 0, plus: false, dot: true }, reset: '--' });
  /** What the HUD shows for the page's latest readings. `ageMs` is how long ago the page last renewed them (older than 45 s: unknown). A week is known only with a percentage left and a
   *  reset still ahead; Claude's five hours only with both too (nothing at all otherwise). */
  function hudModel(readings, nowMs, ageMs) {
    const out = { codex: emptyProvider(), claude: emptyProvider(), session: null, key: '' };
    const live = readings && typeof readings === 'object' && !(ageMs > STALE_MS) && readings.providers && typeof readings.providers === 'object';
    if (live) {
      for (const name of ['codex', 'claude']) {
        const row = readings.providers[name];
        if (!row || typeof row !== 'object') continue;
        const week = row.weekly;
        const known = !!week && typeof week === 'object' && isPercent(week.remaining) && future(week.resets_at, nowMs);
        const credit = known ? creditBalance(row, week.remaining) : null;
        out[name] = {
          known, text: credit !== null ? 'CR ' + credit : known ? percentText(week.remaining) : '--', fill: known ? clamp(week.remaining, 0, 100) / 100 : null,
          hearts: heartsModel(row.resets, true), reset: known ? resetText(week.resets_at, nowMs) || '--' : '--',
        };
      }
      const session = readings.providers.claude && readings.providers.claude.session;
      if (session && typeof session === 'object' && isPercent(session.remaining) && future(session.resets_at, nowMs)) {
        const hours = clamp((session.resets_at * 1000 - nowMs) / 3600000, 0, 5);
        out.session = { text: percentText(session.remaining), quota: Math.max(0, Math.ceil(session.remaining / 5 - 1e-9)) / 4, time: Math.round(hours * 4) / 4 };
      }
    }
    out.key = ['codex', 'claude'].map((n) => { const p = out[n]; return [p.text, p.reset, p.hearts.full, p.hearts.plus ? 1 : 0, p.hearts.dot ? 1 : 0, p.fill === null ? '-' : Math.round(p.fill * 1000)].join(','); }).join('|')
      + '|' + (out.session ? [out.session.text, out.session.quota, out.session.time].join(',') : '-');
    return out;
  }
  /** The real time as the HUD writes it: `HH:MM`, 24 hours, the colon dark on odd seconds (a digital clock's blink) when `blink`. */
  function clockText(date, blink) {
    const colon = !blink || date.getSeconds() % 2 === 0;
    return pad2(date.getHours()) + (colon ? ':' : ' ') + pad2(date.getMinutes());
  }
  /** The fill of segment k (0-based) of a gauge of `n` equal segments for a fraction 0-1: 0 to 1 (a partial segment is partly filled). */
  const segmentFill = (fraction, n, k) => clamp(fraction * n - k, 0, 1);
  /** World and stage names of the level cards (WORLD 1-1, 1-2, 1-3, 1-4, 2-1, ...). */
  const worldLabel = (n) => 'WORLD ' + (1 + Math.floor(n / 4)) + '-' + (1 + (n % 4));

  /* ==================================================================================================== the level */

  const T = { AIR: 0, GROUND_TOP: 1, GROUND: 2, BRICK: 3, Q: 4, USED: 5, HARD: 6, PIPE: 7 };
  const SOLID = [0, 1, 1, 1, 1, 1, 1, 1];
  const FEATURES = [['pipe', 3], ['wall', 1], ['stairs', 1], ['pit', 2], ['blocks', 3], ['coinrow', 1], ['coinarc', 1], ['blobs', 3], ['tall', 2]];
  const BIOMES = [
    { name: 'sand', bias: {} },
    { name: 'coast', bias: { pipe: 1, pit: 3, coinarc: 4, coinrow: 3 } },
    { name: 'grotto', bias: { pipe: 1, wall: 3, stairs: 4, blocks: 4, coinarc: 2 } },
    { name: 'forest', bias: { pipe: 2, tall: 4, blobs: 4, stairs: 2, coinrow: 3 } },
  ];

  function buildWorldRoute(level, put, coin, start) {
    const platform = (offset, width, row, kind = T.HARD) => {
      for (let i = 0; i < width; i++) put(start + offset + i, row, kind);
    };
    const collect = (offset, row) => coin(start + offset, row);
    if (level.biome === 'sand') {
      for (const [offset, height] of [[0, 1], [1, 2], [2, 3], [3, 2], [4, 1]]) {
        for (let r = GROUND - height; r < GROUND; r++) put(start + offset, r, T.HARD);
        collect(offset, GROUND - height - 2);
      }
    } else if (level.biome === 'coast') {
      for (const [offset, width] of [[1, 2], [6, 3], [12, 2]]) {
        platform(offset, width, GROUND, T.AIR);
        platform(offset, width, GROUND + 1, T.AIR);
        level.pits.push({col: start + offset, width});
        for (let i = 0; i < width; i++) collect(offset + i, 12 - i % 2);
      }
    } else if (level.biome === 'grotto') {
      platform(0, 2, 14); platform(3, 4, 12); platform(8, 2, 10); platform(11, 3, 12);
      for (const [offset, row] of [[1, 12], [4, 10], [5, 10], [8, 8], [9, 8], [12, 14]]) collect(offset, row);
    } else {
      platform(1, 3, 13); platform(5, 3, 12); platform(10, 3, 10);
      for (const [offset, row] of [[2, 11], [5, 10], [6, 10], [10, 8], [11, 8]]) collect(offset, row);
    }
    level.route = {col: start, length: 15};
  }

  /** A level is a map of 8 x 8 cells (18 rows: the HUD, the sky, two rows of ground), the coins, the walkers, the scenery behind it and a goal. Everything comes from `rand`. */
  function buildLevel(rand, options) {
    const o = Object.assign({ cols: 288, number: 0 }, options);
    const cols = o.cols, tiles = new Uint8Array(cols * ROWS), coins = new Uint8Array(cols * ROWS);
    const biome = BIOMES[o.number % BIOMES.length], features = FEATURES.map(([kind, weight]) => [kind, biome.bias[kind] ?? weight]);
    const level = { cols, width: cols * TILE, tiles, coins, enemies: [], features: [], pits: [], biome: biome.name, decor: { clouds: [], pyramids: [], palms: [] }, goal: null, number: o.number, start: { x: 36, y: GROUND_Y } };
    const put = (c, r, t) => { if (c >= 0 && c < cols && r >= 0 && r < ROWS) tiles[r * cols + c] = t; };
    const coin = (c, r) => { if (c >= 0 && c < cols && r >= 0 && r < ROWS && !tiles[r * cols + c]) coins[r * cols + c] = 1; };
    const between = (a, b) => a + Math.floor(rand() * (b - a + 1));
    for (let c = 0; c < cols; c++) { put(c, GROUND, T.GROUND_TOP); put(c, GROUND + 1, T.GROUND); }
    const total = features.reduce((s, f) => s + f[1], 0);
    const pick = () => { let r = rand() * total; for (const [name, w] of features) { r -= w; if (r < 0) return name; } return 'pipe'; };
    const goalCol = cols - 28, last = goalCol - 12;
    const walker = (kind) => kind === 'blobs' || kind === 'tall';
    let c = 22, previous = '', kind = pick();
    if (last >= c + 25) {
      buildWorldRoute(level, put, coin, c);
      c += 25;
    }
    while (c < last) {
      if (kind === previous && (kind === 'pit' || kind === 'pipe')) kind = 'blocks';
      previous = kind;
      let width = 0;
      if (kind === 'pipe') {
        const h = rand() < 0.65 ? 2 : 3;
        for (let r = GROUND - h; r < GROUND; r++) { put(c, r, T.PIPE); put(c + 1, r, T.PIPE); }
        level.features.push({ kind, col: c, h });
        width = 2;
      } else if (kind === 'wall') {
        for (let r = GROUND - 2; r < GROUND; r++) { put(c, r, T.BRICK); put(c + 1, r, T.BRICK); }
        level.features.push({ kind, col: c, h: 2 });
        width = 2;
      } else if (kind === 'stairs') {
        const k = between(1, 2);
        for (let i = 0; i < k; i++) for (let r = GROUND - 1 - i; r < GROUND; r++) { put(c + i, r, T.HARD); put(c + 2 * k + 1 - i, r, T.HARD); }
        for (let i = 0; i < 2; i++) for (let r = GROUND - k; r < GROUND; r++) put(c + k + i, r, T.HARD);
        level.features.push({ kind, col: c, h: k });
        width = 2 * k + 2;
      } else if (kind === 'pit') {
        width = between(2, 3);
        for (let i = 0; i < width; i++) { put(c + i, GROUND, T.AIR); put(c + i, GROUND + 1, T.AIR); }
        level.pits.push({ col: c, width });
        level.features.push({ kind, col: c, w: width });
      } else if (kind === 'blocks') {
        width = between(3, 5);
        let hasQ = false;
        for (let i = 0; i < width; i++) { const q = rand() < 0.45 || (i === width - 1 && !hasQ); hasQ = hasQ || q; put(c + i, 12, q ? T.Q : T.BRICK); }
        if (rand() < 0.5) for (let i = 1; i < width - 1; i++) coin(c + i, 10);
        level.features.push({ kind, col: c, w: width });
      } else if (kind === 'coinrow') {
        width = between(4, 6);
        for (let i = 0; i < width; i++) coin(c + i, 14);
        level.features.push({ kind, col: c, w: width });
      } else if (kind === 'coinarc') {
        width = 5;
        [12, 11, 10, 11, 12].forEach((r, i) => coin(c + i, r));
        level.features.push({ kind, col: c, w: width });
      } else if (kind === 'blobs') {
        const n = between(1, 2);
        for (let i = 0; i < n; i++) level.enemies.push({ kind: 'round', x: (c + 4 * i) * TILE + 4, y: GROUND_Y, dir: -1, home: (c + 4 * i) * TILE + 4 });
        width = 4 * n - 1;
        level.features.push({ kind, col: c, w: width });
      } else {
        level.enemies.push({ kind: 'tall', x: c * TILE + 4, y: GROUND_Y, dir: -1, home: c * TILE + 4 });
        width = 2;
        level.features.push({ kind, col: c, w: width });
      }
      const next = pick();
      c += width + (walker(kind) || walker(next) ? between(11, 14) : between(7, 11));       // walkers keep their distance from everything else: their beat is short
      kind = next;
    }
    level.goal = { col: goalCol, x: goalCol * TILE + 4, top: GROUND_Y - 56 };
    // scenery behind everything: clouds high up, pyramids with palms in front of their feet
    for (let x = between(0, 40); x < level.width; x += between(52, 100)) level.decor.clouds.push({ x, y: between(36, 62), kind: ['cloud-s', 'cloud-m', 'cloud-l'][between(0, 2)] });
    for (let k = between(2, 8); k < cols - 10; k += between(14, 28)) level.decor.pyramids.push({ col: k, h: between(3, 6) });
    for (let k = between(4, 12); k < cols - 4; k += between(9, 22)) level.decor.palms.push({ col: k, h: between(2, 4) });
    return level;
  }
  const solidAt = (level, c, r) => {
    if (c < 0 || c >= level.cols) return true;
    if (r < 0) return false;
    if (r >= ROWS) return false;
    return SOLID[level.tiles[r * level.cols + c]] === 1;
  };
  const solidColumn = (level, c, y0, y1) => { for (let r = Math.floor(y0 / TILE); r <= Math.floor((y1 - 1e-6) / TILE); r++) if (solidAt(level, c, r)) return true; return false; };
  const solidRow = (level, r, x0, x1) => { for (let c = Math.floor(x0 / TILE); c <= Math.floor((x1 - 1e-6) / TILE); c++) if (solidAt(level, c, r)) return true; return false; };

  /* ==================================================================================================== the physics, the walkers and the auto-player */

  const PHY = { speed: 2, boost: 3, gravity: 0.42, high: -5.6, low: -4.4, maxFall: 6.5, halfW: 5, height: 14, bounce: -3.6, walker: 0.5, beat: 34 };
  const INTRO = 50, FADE = 22;

  /** One step of the player's body against the level's cells. `ctl` = {speed, jump: 0 | 'high' | 'low'}; `ev` is filled with what happened. Whole cells only, 8 x 8. */
  function stepPlayer(level, p, ctl, ev) {
    ev.bump = null; ev.landed = false; ev.blocked = false; ev.jumped = false;
    p.vx = ctl.speed;
    if (ctl.jump && p.onGround) { p.vy = ctl.jump === 'low' ? PHY.low : PHY.high; p.onGround = false; ev.jumped = true; }
    p.vy = Math.min(PHY.maxFall, p.vy + PHY.gravity);
    let nx = p.x + p.vx;
    if (p.vx > 0) {
      const col = Math.floor((nx + PHY.halfW - 1e-6) / TILE);
      if (solidColumn(level, col, p.y - PHY.height, p.y)) { nx = col * TILE - PHY.halfW; ev.blocked = true; }
    }
    p.x = nx;
    let ny = p.y + p.vy, landed = false;
    if (p.vy >= 0) {
      const r = Math.floor(ny / TILE);
      if (r * TILE >= p.y - 1e-6 && solidRow(level, r, p.x - PHY.halfW, p.x + PHY.halfW)) { ny = r * TILE; p.vy = 0; landed = true; }
    } else {
      const r = Math.floor((ny - PHY.height) / TILE);
      if (r >= 0 && solidRow(level, r, p.x - PHY.halfW, p.x + PHY.halfW)) {
        ny = (r + 1) * TILE + PHY.height; p.vy = 0;
        const cx = Math.floor(p.x / TILE);
        ev.bump = solidAt(level, cx, r) ? [cx, r] : [solidAt(level, cx - 1, r) ? cx - 1 : cx + 1, r];
      }
    }
    p.y = ny;
    ev.landed = landed && !p.onGround;
    p.onGround = landed;
  }
  const walkerBox = (e) => ({ hw: 3.5, h: e.kind === 'tall' ? 14 : 7 });
  /** A walker's step: straight ahead, turning at a wall or at the edge of a pit; a stomped one counts down and goes. */
  function stepEnemy(level, e) {
    if (!e.alive) return;
    if (e.state !== 'walk') { if (--e.t <= 0) e.alive = false; return; }
    const nx = e.x + e.dir * PHY.walker, edge = nx + e.dir * 4, c = Math.floor(edge / TILE);
    const wall = solidAt(level, c, Math.floor((e.y - 3) / TILE)) || (e.kind === 'tall' && solidAt(level, c, Math.floor((e.y - 12) / TILE)));
    if (wall || !solidAt(level, c, GROUND) || edge < 4 || (e.home !== undefined && Math.abs(nx - e.home) > PHY.beat)) e.dir = -e.dir; else e.x = nx;
    e.anim = (e.anim || 0) + 1;
  }
  /** Does the player touch a walker, and how: 'stomp' (falling onto its top) or 'hurt' (anything else). */
  function touch(p, e) {
    if (!e.alive || e.state !== 'walk') return null;
    const b = walkerBox(e);
    if (Math.abs(p.x - e.x) >= PHY.halfW + b.hw) return null;
    const top = e.y - b.h;
    if (p.y <= top + 0.001 || p.y - PHY.height >= e.y) return null;
    return p.vy > 0 && p.y - p.vy <= top + 3 ? 'stomp' : 'hurt';
  }
  const makeWalker = (d) => ({ kind: d.kind, x: d.x, y: d.y, dir: d.dir, home: d.home, alive: true, state: 'walk', t: 0, anim: 0 });
  const newPlayer = (x, y) => ({ x, y, vx: 0, vy: 0, onGround: true, dead: false, anim: 0, face: 1, hold: 0 });

  /** Look ahead without touching the real world: the player's body and the walkers near it, `horizon` steps, running or starting a jump now. `out.ok` is false for a wall, a pit or a
   *  walker's side; `out.landed` says the body was back on the ground afterwards (and `tail` steps clean beyond), `out.bump` the first ? block it would hit, `out.coins` the coins it
   *  would pick up and `out.stomp` the walkers it would land on. */
  function look(game, mode, horizon, tail) {
    const level = game.level, p0 = game.p;
    const p = { x: p0.x, y: p0.y, vx: 0, vy: p0.vy, onGround: p0.onGround };
    const walkers = [];
    for (const e of game.enemies) if (e.alive && e.state === 'walk' && Math.abs(e.x - p0.x) < 170) walkers.push({ kind: e.kind, x: e.x, y: e.y, dir: e.dir, home: e.home, alive: true, state: 'walk', t: 0 });
    const out = { ok: true, landed: false, bump: null, coins: 0, stomp: 0, steps: 0 };
    const ev = {}, seen = [];
    let boost = game.boost, airborne = !p0.onGround, after = 0;
    for (let k = 0; k < horizon; k++) {
      const spd = boost > 0 ? PHY.boost : PHY.speed;
      if (boost > 0) boost--;
      stepPlayer(level, p, { speed: spd, jump: k === 0 && mode !== 'run' ? mode : 0 }, ev);
      out.steps = k + 1;
      if (ev.blocked || p.y > GROUND_Y + 22) { out.ok = false; break; }
      if (ev.bump && !out.bump && level.tiles[ev.bump[1] * level.cols + ev.bump[0]] === T.Q) out.bump = ev.bump;
      for (let r = Math.floor((p.y - PHY.height) / TILE); r <= Math.floor((p.y - 1e-6) / TILE); r++) {
        for (let c = Math.floor((p.x - PHY.halfW) / TILE); c <= Math.floor((p.x + PHY.halfW - 1e-6) / TILE); c++) {
          const i = r * level.cols + c;
          if (r >= 0 && r < ROWS && c >= 0 && c < level.cols && level.coins[i] && seen.indexOf(i) < 0) { seen.push(i); out.coins++; }
        }
      }
      for (const e of walkers) {
        stepEnemy(level, e);
        const t = touch(p, e);
        if (t === 'stomp') { e.alive = false; p.vy = PHY.bounce; p.onGround = false; out.stomp++; } else if (t === 'hurt') { out.ok = false; break; }
      }
      if (!out.ok) break;
      if (!p.onGround) airborne = true; else if (airborne) { out.landed = true; airborne = false; }
      if (out.landed && ++after >= tail) break;
    }
    return out;
  }
  const runSafe = (game, n) => look(game, 'run', n, 99).ok;
  const jumpSafe = (game, variant, tail) => { const o = look(game, variant, 90, tail === undefined ? 5 : tail); return o.ok && o.landed ? o : null; };

  /** The auto-player: what to do this step. 'high', 'low' (a jump) or 0 (keep running). It runs the level in its head: when running on would meet a wall, a pit or a walker within a
   *  second it jumps as soon as a jump is safe; now and then it jumps for a ? block or a coin it can reach; it jumps for the flagpole. Never touches the real world. */
  function plan(game) {
    const p = game.p;
    if (!p.onGround || game.phase !== 'play') return 0;
    if (game.pendingJump > 0) { for (const v of ['high', 'low']) if (jumpSafe(game, v)) return v; return 0; }
    if (!runSafe(game, 28)) {
      for (const v of ['high', 'low']) if (jumpSafe(game, v)) return v;
      return runSafe(game, 6) ? 0 : 'high';
    }
    const goal = game.level.goal;
    if (goal && goal.x - p.x < 30 && goal.x - p.x > 14 && jumpSafe(game, 'high', 0)) return 'high';
    if (game.steps % 3 === 0) {
      const col = Math.floor(p.x / TILE), level = game.level;
      let wantQ = false, wantCoin = false;
      for (let c = col + 1; c <= col + 5; c++) {
        if (level.tiles[12 * level.cols + c] === T.Q) wantQ = true;
        for (let r = 9; r <= 13; r++) if (level.coins[r * level.cols + c]) wantCoin = true;
      }
      if (wantQ || wantCoin) {
        const o = jumpSafe(game, 'high');
        if (o && ((wantQ && o.bump && game.rand() < 0.8) || (wantCoin && o.coins >= 2 && game.rand() < 0.55))) return 'high';
      }
    }
    return 0;
  }

  /** The whole game: a level after a level, the player, the walkers, the events the picture needs. `step()` is one 30 Hz tick. */
  function createGame(options) {
    const o = Object.assign({ rand: seeded(1), cols: 288, number: 0, intro: true }, options);
    const game = { rand: o.rand, cols: o.cols, number: o.number, steps: 0, phase: 'intro', t: 0, events: [], ev: {}, level: null, enemies: [], p: null, cam: 0, boost: 0, boostNext: 0, pendingJump: 0,
      invul: 0, bumps: [], pops: [], flag: 0, stall: 0, lastX: 0, stats: { deaths: 0, rescues: 0, jumps: 0, stomps: 0, bumped: 0, coins: 0, levels: 0 }, fade: 0, buttons: { a: 0, b: 0 } };

    game.startLevel = function (number) {
      game.number = number;
      game.level = buildLevel(game.rand, { cols: game.cols, number });
      game.enemies = game.level.enemies.map(makeWalker);
      game.p = newPlayer(game.level.start.x, game.level.start.y);
      game.cam = 0; game.boost = 0; game.boostNext = 0; game.pendingJump = 0; game.invul = 0; game.bumps = []; game.pops = []; game.flag = 0; game.stall = 0; game.lastX = game.p.x; game.fade = 0;
      game.phase = game.skipIntro ? 'play' : 'intro'; game.t = 0; game.skipIntro = false;               // the very first level may start playing at once (a still picture shows the game, not a card)
      game.events.push({ t: 'level' });
    };
    const bumpCell = (c, r) => {
      const i = r * game.level.cols + c, code = game.level.tiles[i];
      if (code !== T.Q && code !== T.BRICK) return;
      if (game.bumps.some((b) => b.c === c && b.r === r)) return;
      game.bumps.push({ c, r, t: 0, code });
      game.events.push({ t: 'cell', c, r });                              // the picture hides the cell while it hops
      if (code === T.Q) { game.level.tiles[i] = T.USED; game.pops.push({ x: c * TILE + 4, y: r * TILE - 2, t: 0, kind: 'coin' }); game.stats.coins++; }
      game.stats.bumped++;
    };
    const collect = () => {
      const p = game.p, level = game.level;
      for (let r = Math.floor((p.y - PHY.height) / TILE); r <= Math.floor((p.y - 1e-6) / TILE); r++) {
        for (let c = Math.floor((p.x - PHY.halfW) / TILE); c <= Math.floor((p.x + PHY.halfW - 1e-6) / TILE); c++) {
          const i = r * level.cols + c;
          if (r >= 0 && r < ROWS && c >= 0 && c < level.cols && level.coins[i]) { level.coins[i] = 0; game.events.push({ t: 'cell', c, r }); game.pops.push({ x: c * TILE + 4, y: r * TILE, t: 0, kind: 'spark' }); game.stats.coins++; }
        }
      }
    };
    const die = () => { const p = game.p; p.dead = true; p.vy = -5; p.t = 0; game.stats.deaths++; };
    /** Put the player on the nearest safe ground at or before x (for a respawn or a rescue): flat ground, no wall within three cells ahead. */
    const safeSpot = (x, forward) => {
      const level = game.level, dir = forward ? 1 : -1;
      for (let c = Math.floor(x / TILE); c > 2 && c < level.cols - 4; c += dir) {
        let ok = true;
        for (let k = -1; k <= 4; k++) if (!solidAt(level, c + k, GROUND) || solidAt(level, c + k, GROUND - 1) || solidAt(level, c + k, GROUND - 2)) ok = false;
        if (ok && !game.enemies.some((e) => e.alive && Math.abs(e.x - (c * TILE + 4)) < 30)) return c * TILE + 4;
      }
      return level.start.x;
    };
    const playStep = () => {
      const p = game.p;
      if (p.dead) {
        p.t++; p.vy = Math.min(PHY.maxFall, p.vy + PHY.gravity); p.y += p.vy;
        if (p.t > 55) { p.dead = false; p.x = safeSpot(p.x - 60, false); p.y = GROUND_Y; p.vy = 0; p.onGround = true; game.invul = 60; game.pendingJump = 0; }
        return;
      }
      if (game.boost > 0) game.boost--;
      if (p.onGround && game.boostNext > 0) { game.boost = game.boostNext; game.boostNext = 0; }          // a touch in the air waits for the ground: the planner's lookahead keeps its speed
      const speed = game.boost > 0 ? PHY.boost : PHY.speed;
      const jump = p.onGround ? plan(game) : 0;
      if (game.pendingJump > 0) game.pendingJump--;
      stepPlayer(game.level, p, { speed, jump }, game.ev);
      if (game.ev.jumped) { game.stats.jumps++; game.pendingJump = 0; p.hold = 14; }
      if (game.ev.bump) bumpCell(game.ev.bump[0], game.ev.bump[1]);
      collect();
      if (game.invul > 0) game.invul--;
      for (const e of game.enemies) stepEnemy(game.level, e);
      for (const e of game.enemies) {
        const t = touch(p, e);
        if (t === 'stomp') { e.state = e.kind === 'tall' ? 'shell' : 'flat'; e.t = e.kind === 'tall' ? 80 : 26; p.vy = PHY.bounce; p.onGround = false; game.stats.stomps++; game.pops.push({ x: e.x, y: e.y - 8, t: 0, kind: 'spark' }); }
        else if (t === 'hurt' && game.invul === 0) { die(); break; }
      }
      p.anim += speed;
      if (p.hold > 0) p.hold--;
      // never stuck: no progress for three seconds means the planner is lost; put the player on safe ground a little ahead
      if (Math.abs(p.x - game.lastX) < 0.3) { if (++game.stall > 90) { p.x = safeSpot(p.x + 24, true); p.y = GROUND_Y; p.vy = 0; p.onGround = true; game.stall = 0; game.stats.rescues++; game.invul = 40; } }
      else { game.stall = 0; game.lastX = p.x; }
      if (p.x >= game.level.goal.x - 7) { game.phase = 'grab'; game.t = 0; p.x = game.level.goal.x - 7; p.vy = 0; p.vx = 0; p.onGround = false; game.events.push({ t: 'goal' }); }
    };
    game.step = function () {
      game.steps++;
      const p = game.p;
      for (let i = game.bumps.length - 1; i >= 0; i--) { const b = game.bumps[i]; if (++b.t > 8) { game.bumps.splice(i, 1); game.events.push({ t: 'cell', c: b.c, r: b.r }); } }
      for (let i = game.pops.length - 1; i >= 0; i--) if (++game.pops[i].t > (game.pops[i].kind === 'coin' ? 22 : 8)) game.pops.splice(i, 1);
      if (game.buttons.a > 0) game.buttons.a--;
      if (game.buttons.b > 0) game.buttons.b--;
      if (game.phase === 'intro') { if (++game.t >= INTRO) { game.phase = 'play'; game.t = 0; } }
      else if (game.phase === 'play') playStep();
      else if (game.phase === 'grab') {                                  // down the pole, the flag with him
        p.y = Math.min(GROUND_Y, p.y + 1.6); game.flag = clamp((p.y - (game.level.goal.top + 14)) / (GROUND_Y - game.level.goal.top - 14), 0, 1);
        if (p.y >= GROUND_Y) { p.y = GROUND_Y; game.phase = 'win'; game.t = 0; game.flag = 1; }
      } else if (game.phase === 'win') { if (++game.t >= 18) { game.phase = 'walk'; game.t = 0; } }
      else if (game.phase === 'walk') { p.x += 1.6; p.anim += 1.6; p.onGround = true; if (++game.t >= 46) { game.phase = 'fade'; game.t = 0; } }
      else if (game.phase === 'fade') { game.fade = ++game.t / FADE; if (game.t >= FADE) { game.stats.levels++; game.startLevel(game.number + 1); } }
      const target = clamp(Math.round(p.x) - 108, 0, game.level.width - LCD.w);
      game.cam += clamp(target - game.cam, -4, 4);
    };
    /** A touch: 'jump' (the next safe jump, within a moment) or 'boost' (faster for two seconds). */
    game.poke = function (kind) {
      if (game.phase !== 'play') return false;
      if (kind === 'jump') { game.pendingJump = 24; game.buttons.a = 9; return true; }
      if (kind === 'boost') { if (game.p.onGround) game.boost = 66; else game.boostNext = 66; game.buttons.b = 9; return true; }
      return false;
    };
    game.skipIntro = !o.intro;
    game.startLevel(o.number);
    return game;
  }

  /* ==================================================================================================== the console: where things are */

  const LAYOUT = {
    bezel: { x: 6, y: 12, w: 188, h: 172 },
    dpad: { cx: 40, cy: 248, arm: 17, thick: 6 },
    a: { cx: 168, cy: 236, r: 11 }, b: { cx: 139, cy: 252, r: 11 },
    select: { x: 66, y: 290, w: 21, h: 6 }, start: { x: 98, y: 290, w: 21, h: 6 },
    speaker: { x: 154, y: 291 },
    led: { x: 11, y: 62 },
  };
  /** What a touch at native (x, y) is: a button of the console, the LCD, or nothing. */
  function hitTest(x, y) {
    const L = LAYOUT, near = (c, r) => Math.hypot(x - c.cx, y - c.cy) <= r;
    if (near(L.a, L.a.r + 4)) return 'a';
    if (near(L.b, L.b.r + 4)) return 'b';
    const d = L.dpad;
    if (Math.abs(x - d.cx) <= d.arm + 1 && Math.abs(y - d.cy) <= d.arm + 1) {
      const dx = x - d.cx, dy = y - d.cy;
      if (Math.abs(dx) < d.thick && Math.abs(dy) < d.thick) return 'dpad';
      return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
    for (const name of ['select', 'start']) { const b = L[name]; if (x >= b.x - 3 && x < b.x + b.w + 3 && y >= b.y - 8 && y < b.y + b.h + 4) return name; }
    if (x >= LCD.x && x < LCD.x + LCD.w && y >= LCD.y && y < LCD.y + LCD.h) return 'lcd';
    return null;
  }
  /** What a touch does to the game: 'jump', 'boost' or null. */
  const pokeAction = (hit) => (hit === 'a' || hit === 'up' || hit === 'lcd' ? 'jump' : hit === 'b' || hit === 'right' ? 'boost' : null);
  /** Where the console sits: with the page's dock up the LCD is above it (rows 0-185 stay visible); a shorter visible area slides the whole console up so the LCD's last row stays in view. */
  const shiftFor = (viewBottom) => clamp(Math.round((finite(viewBottom) ? viewBottom : H) - (LCD.y + LCD.h + 12)), -24, 0);
  function easeShift(current, target) { const d = target - current; return Math.abs(d) <= 2 ? target : Math.round(current + Math.sign(d) * Math.max(2, Math.min(Math.abs(d) * 0.35, 12))); }

  /* ---- a tiny 3 x 5 font of its own: the casing's lettering, and the HUD when the atlas is missing */
  const MINI = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110',
    6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110', ':': '000010000010000', '-': '000000111000000', '%': '101001010100101', '.': '000000000000010',
    '/': '001001010100100', '<': '001010100010001', '?': '110001010000010', ' ': '000000000000000',
  };
  const miniWidth = (text, scale) => text.length * 4 * scale - scale;
  function drawMini(g, text, x, y, color, scale = 1, lean = 0, scaleY = scale) {          // `lean`: pixels the top row is pushed right, in steps down the letter (an italic); `scaleY`: a different height
    g.fillStyle = color;
    for (let k = 0; k < text.length; k++) {
      const bits = MINI[text[k].toUpperCase()];
      if (!bits) continue;
      for (let i = 0; i < 15; i++) if (bits[i] === '1') g.fillRect(x + (k * 4 + (i % 3)) * scale + Math.round(lean * (4 - Math.floor(i / 3)) / 4 * scale), y + Math.floor(i / 3) * scaleY, scale, scaleY);
    }
  }
  const pxRect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function disc(g, cx, cy, r, color) {                      // a filled circle of diameter 2r + 1: flat top and bottom rows, no pointed tip
    g.fillStyle = color;
    for (let y = -r; y <= r; y++) { const half = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - y * y)); g.fillRect(cx - half, cy + y, half * 2 + 1, 1); }
  }
  function ring(g, cx, cy, r, color) {                      // the one-pixel outline of that disc
    g.fillStyle = color;
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt((r + 0.5) * (r + 0.5) - y * y));
      if (Math.abs(y) === r) { g.fillRect(cx - half, cy + y, half * 2 + 1, 1); continue; }
      const inner = Math.floor(Math.sqrt((r - 0.5) * (r - 0.5) - y * y));
      g.fillRect(cx - half, cy + y, Math.max(1, half - inner), 1); g.fillRect(cx + inner + 1, cy + y, Math.max(1, half - inner), 1);
    }
  }
  function line(g, x0, y0, x1, y1, color, thick = 1) {
    g.fillStyle = color;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0;
    for (let guard = 0; guard < 400; guard++) {
      g.fillRect(x, y, thick, 1);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  const mixHex = (a, b, t) => rgb([0, 1, 2].map((i) => Math.round(lerp(parseInt(a.slice(1 + 2 * i, 3 + 2 * i), 16), parseInt(b.slice(1 + 2 * i, 3 + 2 * i), 16), t))));

  /** The casing, the bezel and everything fixed on the console's face, once (crisp: whole pixels only). `lcdHole` is left to the LCD. */
  function paintCasing(g, rnd) {
    const bands = 40;
    for (let k = 0; k < bands; k++) pxRect(g, 0, k * 8, W, 8, mixHex('#d4d2c8', '#b9b7ad', k / (bands - 1)));              // the plastic, a little lighter at the top
    pxRect(g, 0, 0, W, 1, '#ebe9e0'); pxRect(g, 0, 1, W, 1, '#dedcd2'); pxRect(g, 0, 0, 2, H, '#e2e0d6'); pxRect(g, 2, 0, 1, H, '#d8d6cc');           // the lit edges
    pxRect(g, W - 2, 0, 2, H, '#a3a198'); pxRect(g, W - 3, 0, 1, H, '#aeaca3'); pxRect(g, 0, H - 2, W, 2, '#9f9d94');                                  // the shaded ones
    pxRect(g, 5, 0, 1, H, 'rgba(255,255,255,.10)'); pxRect(g, W - 6, 0, 1, H, 'rgba(0,0,0,.07)');                                                   // the shell's seams
    pxRect(g, 0, 8, W, 1, 'rgba(0,0,0,.08)'); pxRect(g, 0, 9, W, 1, 'rgba(255,255,255,.14)');
    // the bezel: dark plastic with a lit top-left rim, a dark bottom-right one and a recessed frame round the LCD
    const b = LAYOUT.bezel;
    pxRect(g, b.x - 1, b.y - 1, b.w + 2, b.h + 2, '#8e8d96');
    pxRect(g, b.x, b.y, b.w, b.h, '#6e6d78');
    pxRect(g, b.x, b.y, b.w, 1, '#9a99a3'); pxRect(g, b.x, b.y, 1, b.h, '#8d8c97');
    pxRect(g, b.x, b.y + b.h - 1, b.w, 1, '#53525d'); pxRect(g, b.x + b.w - 1, b.y, 1, b.h, '#5a5964');
    for (const [cx, cy] of [[b.x, b.y], [b.x + b.w - 1, b.y], [b.x, b.y + b.h - 1]]) { pxRect(g, cx, cy, 1, 1, '#c9c6bb'); }                      // rounded corners: the casing shows
    pxRect(g, b.x + b.w - 3, b.y + b.h - 3, 3, 3, '#c0beb4'); pxRect(g, b.x + b.w - 5, b.y + b.h - 1, 5, 1, '#c0beb4'); pxRect(g, b.x + b.w - 1, b.y + b.h - 5, 1, 5, '#c0beb4');
    pxRect(g, LCD.x - 3, LCD.y - 3, LCD.w + 6, LCD.h + 6, '#2d3027');
    pxRect(g, LCD.x - 3, LCD.y - 3, LCD.w + 6, 1, '#1f221b'); pxRect(g, LCD.x - 3, LCD.y - 3, 1, LCD.h + 6, '#1f221b');
    pxRect(g, LCD.x - 3, LCD.y + LCD.h + 2, LCD.w + 6, 1, '#4b4f43'); pxRect(g, LCD.x + LCD.w + 2, LCD.y - 3, 1, LCD.h + 6, '#4b4f43');
    pxRect(g, LCD.x - 1, LCD.y - 1, LCD.w + 2, LCD.h + 2, '#171a14');
    // the lettering between the two coloured lines, in the bezel's top margin
    const title = 'DOT MATRIX WITH STEREO SOUND', tx = Math.round((W - miniWidth(title, 1)) / 2);
    drawMini(g, title, tx, 17, '#e3e1dc');
    for (const x of [14, 160]) { pxRect(g, x, 17, 26, 2, '#9a3a68'); pxRect(g, x, 20, 26, 1, '#3b4676'); }
    // the power lamp, in the left margin
    const led = LAYOUT.led;
    pxRect(g, led.x - 1, led.y - 1, 6, 6, '#3a2a31'); pxRect(g, led.x, led.y, 4, 4, '#a3283a'); pxRect(g, led.x + 1, led.y, 2, 2, '#ff6a78');
    // the lettering under the bezel: the project's own name and a model name of its own
    drawMini(g, 'DESK DISPLAY', 14, 189, '#363f6c');
    drawMini(g, 'TOKEN PAL', 84, 187, '#363f6c', 2, 1);
    // the speaker's slots, slanted
    const sp = LAYOUT.speaker;
    for (let k = 0; k < 6; k++) { const x = sp.x + k * 7; line(g, x, sp.y, x - 6, sp.y + 17, '#7f7e76', 3); line(g, x + 3, sp.y + 1, x - 3, sp.y + 18, '#e6e4da', 1); }
    // the buttons' sockets
    const d = LAYOUT.dpad;
    disc(g, d.cx, d.cy, 25, '#b1afa5'); ring(g, d.cx, d.cy, 25, '#c9c7bd'); ring(g, d.cx, d.cy, 24, '#9d9b92');
    for (const btn of [LAYOUT.a, LAYOUT.b]) { disc(g, btn.cx, btn.cy, btn.r + 3, '#a9a79d'); ring(g, btn.cx, btn.cy, btn.r + 3, '#9b998f'); }
    drawMini(g, 'B', LAYOUT.b.cx - 1, LAYOUT.b.cy + 17, '#363f6c'); drawMini(g, 'A', LAYOUT.a.cx - 1, LAYOUT.a.cy + 17, '#363f6c');
    drawMini(g, 'SELECT', LAYOUT.select.x - 2, LAYOUT.select.y + 13, '#363f6c'); drawMini(g, 'START', LAYOUT.start.x, LAYOUT.start.y + 13, '#363f6c');
    // wear: scuffs and a few scratches, seeded (the same every time)
    for (let k = 0; k < 90; k++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
      if (x > LCD.x - 4 && x < LCD.x + LCD.w + 4 && y > LCD.y - 4 && y < LCD.y + LCD.h + 4) continue;
      pxRect(g, x, y, rnd() < 0.3 ? 2 : 1, 1, rnd() < 0.5 ? 'rgba(255,255,255,.28)' : 'rgba(40,38,30,.22)');
    }
    for (let k = 0; k < 7; k++) { const x = 10 + Math.floor(rnd() * 180), y = 196 + Math.floor(rnd() * 120), len = 3 + Math.floor(rnd() * 5); line(g, x, y, x + len, y - Math.floor(len / 2), 'rgba(255,255,255,.22)', 1); line(g, x, y + 1, x + len, y + 1 - Math.floor(len / 2), 'rgba(40,38,30,.16)', 1); }
    for (let k = 0; k < 10; k++) { const x = b.x + 4 + Math.floor(rnd() * (b.w - 8)), y = b.y + b.h - 6 + Math.floor(rnd() * 5); pxRect(g, x, y, 2, 1, 'rgba(255,255,255,.14)'); }
  }
  /** Shadow from the LCD recess; the engine adds a fine pixel grid inside the LCD only. */
  function paintOverlay(g) {
    for (let k = 0; k < 4; k++) pxRect(g, LCD.x, LCD.y + k, LCD.w, 1, 'rgba(10,20,10,' + [0.34, 0.22, 0.12, 0.06][k] + ')');
    for (let k = 0; k < 2; k++) pxRect(g, LCD.x + k, LCD.y, 1, LCD.h, 'rgba(10,20,10,' + [0.22, 0.10][k] + ')');
  }
  /** The cross with one arm pressed (or none): arms `thick` x 2 and `arm` long each way, a lit top-left edge, a dark bottom-right one and a dimple in the middle. */
  function paintDpad(g, ox, oy, pressed) {
    const d = LAYOUT.dpad, cx = ox + d.arm + 1, cy = oy + d.arm + 1, t = d.thick, a = d.arm;
    const arm = (x, y, w, h, on) => { pxRect(g, x, y, w, h, on ? '#262733' : '#3b3c4f'); pxRect(g, x, y, w, 1, on ? '#1e1f29' : '#5b5d76'); pxRect(g, x, y, 1, h, on ? '#1e1f29' : '#53556d'); pxRect(g, x, y + h - 1, w, 1, '#1f202b'); pxRect(g, x + w - 1, y, 1, h, '#1f202b'); };
    arm(cx - a, cy - t, 2 * a + 1, 2 * t, false); arm(cx - t, cy - a, 2 * t, 2 * a + 1, false);
    const on = { left: [cx - a, cy - t, a - t + 1, 2 * t], right: [cx + t, cy - t, a - t + 1, 2 * t], up: [cx - t, cy - a, 2 * t, a - t + 1], down: [cx - t, cy + t, 2 * t, a - t + 1] }[pressed];
    if (on) arm(on[0], on[1], on[2], on[3], true);
    pxRect(g, cx - t, cy - t, 2 * t, 2 * t, '#3b3c4f'); pxRect(g, cx - t, cy - t, 2 * t, 1, '#5b5d76'); pxRect(g, cx - t, cy - t, 1, 2 * t, '#53556d');
    disc(g, cx, cy, 4, '#2c2d3b'); disc(g, cx, cy + 1, 3, '#23242f');
    for (const [x, y, w, h] of [[cx - a + 3, cy - 1, 4, 1], [cx + a - 6, cy - 1, 4, 1], [cx - 1, cy - a + 3, 1, 4], [cx - 1, cy + a - 6, 1, 4]]) pxRect(g, x, y, w, h, 'rgba(0,0,0,.35)');
  }
  /** A round button, up or pressed (a pixel lower, its lit rim gone): burgundy with a highlight arc and a shadow. */
  function paintRound(g, ox, oy, r, pressed) {
    const cx = ox + r + 1, cy = oy + r + 1 + (pressed ? 1 : 0);
    disc(g, cx, cy, r, pressed ? '#6d2145' : '#7e2a50'); disc(g, cx - 1, cy - 1, r - 2, pressed ? '#823055' : '#97385f');
    if (!pressed) { line(g, cx - r + 3, cy - 3, cx - 4, cy - r + 3, '#bd6a8b', 2); pxRect(g, cx - 3, cy - r + 2, 3, 1, '#c98099'); }
    ring(g, cx, cy, r, '#4f1832');
  }
  /** Start or Select: a slanted pill of dark rubber. */
  function paintPill(g, ox, oy, w, h, pressed) {
    for (let i = 0; i < w; i++) {
      const y = oy + Math.round((w - 1 - i) * 0.26), top = i === 0 || i === w - 1 ? 1 : 0, rows = h - top * 2;
      pxRect(g, ox + i, y + top + (pressed ? 1 : 0), 1, rows, pressed ? '#5b5a68' : '#6e6d7d');
      if (!top) { pxRect(g, ox + i, y + (pressed ? 1 : 0), 1, 1, pressed ? '#6a6978' : '#8c8b9c'); pxRect(g, ox + i, y + h - 1 + (pressed ? 1 : 0), 1, 1, '#454452'); }
    }
  }

  /* ==================================================================================================== the art: the atlas, re-coloured with the LCD's greens */

  const REQUIRED_FRAMES = ['hero-stand', 'hero-walk-0', 'hero-walk-1', 'hero-walk-2', 'hero-jump', 'hero-dead', 'walker-a-0', 'walker-a-1', 'walker-a-flat', 'walker-b-0', 'walker-b-1', 'shell-0', 'shell-1',
    'coin-0', 'coin-1', 'coin-2', 'ground-top', 'ground', 'brick', 'block-q', 'block-used', 'block-hard', 'coin-tile', 'band-fill', 'band-lines', 'pyr-left', 'pyr-right',
    'pyr-peak', 'palm-crown', 'palm-trunk', 'pipe-top', 'pipe-body', 'cloud-s', 'cloud-m', 'cloud-l', 'flag-ball', 'flag-pole', 'flag-cloth'];
  /** The atlas's JSON as the scene needs it: frames by name, the glyphs of the HUD font, the grey step of the four shades. Null when anything the scene draws is missing. */
  function readArt(json) {
    if (!json || typeof json !== 'object' || !json.frames || typeof json.frames !== 'object') return null;
    const frames = {};
    for (const [name, f] of Object.entries(json.frames)) if (Array.isArray(f) && f.length === 4 && f.every(finite) && f[2] > 0 && f[3] > 0) frames[name] = f;
    for (const name of REQUIRED_FRAMES) if (!frames[name]) return null;
    const glyphs = {};
    if (json.glyphs && typeof json.glyphs === 'object') for (const [ch, name] of Object.entries(json.glyphs)) if (ch.length === 1 && frames[name]) glyphs[ch] = frames[name];
    const titles = Array.isArray(json.titles) && json.titles.every((t) => typeof t === 'string') ? json.titles.slice(0, 5) : null;
    return { frames, glyphs, titles, step: finite(json.step) && json.step > 0 ? json.step : 85 };
  }
  /** Re-colour RGBA pixels whose grey is shade x `step` with the LCD's greens, in place (transparent pixels stay transparent). */
  function recolorPixels(data, step, shades) {
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const c = shades[clamp(Math.round(data[i] / step), 0, shades.length - 1)];
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
    }
    return data;
  }
  function makeCanvas(w, h, opaque) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', opaque ? { alpha: false } : undefined);
    if (g) g.imageSmoothingEnabled = false;
    return { canvas: c, g };
  }
  function recolorAtlas(image, art) {
    const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height, m = makeCanvas(w, h);
    if (!m) return null;
    m.g.drawImage(image, 0, 0);
    try { const data = m.g.getImageData(0, 0, w, h); recolorPixels(data.data, art.step, SHADES); m.g.putImageData(data, 0, 0); } catch (_) { return null; }
    return m.canvas;
  }

  /* ==================================================================================================== drawing: the level's layers, the sprites, the HUD, the console */

  function blit(g, sheet, art, name, x, y, flip) {
    const f = art.frames[name];
    if (!f) return false;
    x = Math.round(x); y = Math.round(y);
    if (flip) { g.save(); g.translate(x + f[2], y); g.scale(-1, 1); g.drawImage(sheet, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); g.restore(); }
    else g.drawImage(sheet, f[0], f[1], f[2], f[3], x, y, f[2], f[3]);
    return true;
  }
  /** Draw text in the game's font (8 x 8 a letter) from the glyph frames; a character it has no glyph for is skipped. */
  function drawText(g, sheet, art, text, x, y) {
    for (let k = 0; k < text.length; k++) { const f = art.glyphs[text[k].toUpperCase()]; if (f && text[k] !== ' ') g.drawImage(sheet, f[0], f[1], f[2], f[3], x + 8 * k, y, f[2], f[3]); }
  }
  /** One cell of the level's foreground (ground, blocks, coins); pipes are drawn as wholes. */
  function drawCell(g, sheet, art, level, c, r) {
    const code = level.tiles[r * level.cols + c], x = c * TILE, y = r * TILE;
    g.clearRect(x, y, TILE, TILE);
    const name = { 1: 'ground-top', 2: 'ground', 3: 'brick', 4: 'block-q', 5: 'block-used', 6: 'block-hard' }[code];
    if (name) blit(g, sheet, art, name, x, y);
    else if (code === T.AIR && level.coins[r * level.cols + c]) blit(g, sheet, art, 'coin-tile', x, y);
  }
  /** The scenery behind the level and the level itself, drawn once into two long pictures (each as tall as the LCD). */
  function paintLevel(back, front, sheet, art, level) {
    back.clearRect(0, 0, level.width, LCD.h); front.clearRect(0, 0, level.width, LCD.h);
    back.fillStyle = SHADE_CSS[0]; back.fillRect(0, 0, level.width, LCD.h);
    paintTerritory(back, level);
    for (const p of level.biome === 'sand' ? level.decor.pyramids : []) {
      const top = GROUND - p.h;
      blit(back, sheet, art, 'pyr-peak', p.col * TILE, top * TILE);
      for (let k = 1; k < p.h; k++) { blit(back, sheet, art, 'pyr-left', (p.col - k) * TILE, (top + k) * TILE); blit(back, sheet, art, 'pyr-right', (p.col + 1 + k) * TILE, (top + k) * TILE); }
    }
    for (const p of level.biome === 'sand' || level.biome === 'coast' ? level.decor.palms : []) {
      const top = GROUND - 1 - p.h;
      blit(back, sheet, art, 'palm-crown', p.col * TILE, top * TILE);
      for (let r = top + 1; r < GROUND; r++) blit(back, sheet, art, 'palm-trunk', p.col * TILE, r * TILE);
    }
    if (level.biome !== 'grotto') for (const c of level.decor.clouds) blit(back, sheet, art, c.kind, c.x, c.y);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < level.cols; c++) if (level.tiles[r * level.cols + c] !== T.PIPE) drawCell(front, sheet, art, level, c, r);
    for (const f of level.features) if (f.kind === 'pipe') {
      blit(front, sheet, art, 'pipe-top', f.col * TILE, (GROUND - f.h) * TILE);
      for (let r = GROUND - f.h + 2; r < GROUND; r++) blit(front, sheet, art, 'pipe-body', f.col * TILE, r * TILE);
    }
  }
  function paintTerritory(g, level) {
    const pick = seeded(913 + level.number * 23), w = level.width;
    if (level.biome === 'coast') {
      g.fillStyle = SHADE_CSS[1]; g.fillRect(0, 91, w, LCD.h - 91);
      for (let x = 0; x < w; x += 6 + Math.floor(pick() * 28)) {
        const y = 94 + Math.floor(pick() * 31);
        g.fillStyle = SHADE_CSS[0]; g.fillRect(x, y, 2 + Math.floor(pick() * 9), 1);
        if (x % 5 === 0) { g.fillStyle = SHADE_CSS[2]; g.fillRect(x + 3, y + 2, 9, 1); }
      }
    } else if (level.biome === 'grotto') {
      g.fillStyle = SHADE_CSS[1]; g.fillRect(0, 32, w, 36);
      for (let x = 0; x < w; x += 12 + Math.floor(pick() * 20)) {
        const tall = 4 + Math.floor(pick() * 22);
        g.fillStyle = SHADE_CSS[2]; g.fillRect(x, 33, 4, tall); g.fillRect(x + 1, 33 + tall, 2, 3);
        const y = 112 - Math.floor(pick() * 13);
        g.fillStyle = SHADE_CSS[1]; g.fillRect(x + 4, y, 7, 128 - y); g.fillRect(x + 6, y - 4, 3, 4);
        g.fillStyle = SHADE_CSS[0]; g.fillRect(x + 7, y, 1, 6);
      }
    } else if (level.biome === 'forest') {
      for (let x = -5; x < w; x += 18 + Math.floor(pick() * 21)) {
        const y = 60 + Math.floor(pick() * 22);
        g.fillStyle = SHADE_CSS[1]; g.fillRect(x + 6, y, 4, 128 - y);
        g.fillRect(x, y + 2, 17, 6); g.fillRect(x - 4, y + 8, 25, 5); g.fillRect(x - 1, y + 13, 20, 6);
        g.fillStyle = SHADE_CSS[2]; g.fillRect(x + 5, y + 19, 2, 128 - y - 19);
      }
    }
  }
  /** One cell of the plain stand-in for the foreground: flat shapes in the four greens. */
  function drawCellPlain(g, level, c, r) {
    const code = level.tiles[r * level.cols + c], x = c * TILE, y = r * TILE;
    g.clearRect(x, y, TILE, TILE);
    if (code) {
      g.fillStyle = SHADE_CSS[code === T.PIPE ? 2 : 3]; g.fillRect(x, y, TILE, TILE);
      if (code !== T.GROUND && code !== T.GROUND_TOP) { g.fillStyle = SHADE_CSS[code === T.Q ? 0 : 1]; g.fillRect(x + 2, y + 2, 4, 4); }
    } else if (level.coins[r * level.cols + c]) { g.fillStyle = SHADE_CSS[2]; g.fillRect(x + 2, y + 1, 4, 6); }
  }
  /** The plain stand-in when the atlas is missing: flat shapes in the four greens, the same level. */
  function paintLevelPlain(back, front, level) {
    back.clearRect(0, 0, level.width, LCD.h); front.clearRect(0, 0, level.width, LCD.h);
    back.fillStyle = SHADE_CSS[0]; back.fillRect(0, 0, level.width, LCD.h);
    paintTerritory(back, level);
    if (level.biome !== 'grotto') for (const c of level.decor.clouds) { back.fillStyle = SHADE_CSS[1]; back.fillRect(c.x, c.y + 4, c.kind === 'cloud-l' ? 40 : 24, 6); back.fillRect(c.x + 6, c.y, 12, 6); }
    if (level.biome === 'sand') for (const p of level.decor.pyramids) { back.fillStyle = SHADE_CSS[2]; for (let k = 0; k < p.h; k++) back.fillRect((p.col - k) * TILE + 4, (GROUND - p.h + k) * TILE, 2 * k * TILE + 8, 1); }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < level.cols; c++) if (level.tiles[r * level.cols + c] || level.coins[r * level.cols + c]) drawCellPlain(front, level, c, r);
  }
  /** A gauge of `n` segments `w` wide with a one-pixel gap: filled segments dark, the rest an empty track; unknown draws only a dotted track. */
  function drawGauge(g, x, y, w, h, n, fraction) {
    for (let k = 0; k < n; k++) {
      const left = x + k * (w + 1);
      if (fraction === null) { g.fillStyle = SHADE_CSS[1]; for (let i = 0; i < w; i += 2) g.fillRect(left + i, y + (h >> 1), 1, 1); continue; }
      g.fillStyle = SHADE_CSS[1]; g.fillRect(left, y, w, h);
      g.fillStyle = SHADE_CSS[0]; g.fillRect(left + 1, y + 1, w - 2, h - 2);
      const fill = segmentFill(fraction, n, k);
      if (fill > 0) { g.fillStyle = SHADE_CSS[3]; g.fillRect(left, y, Math.max(1, Math.round(w * fill)), h); }
    }
  }
  function hudText(g, sheet, art, text, x, y) {
    if (art && sheet) drawText(g, sheet, art, text, x, y);
    else drawMini(g, text, x, y + 1, SHADE_CSS[3], 2, 0, 1);              // twice as wide as high: six by five pixels in an eight-pixel cell
  }
  function hudNumber(g, sheet, art, text, x, y) {
    // Full-size game glyphs fit seven characters per player. Use the compact
    // local font for long balances or symbols missing from the original atlas.
    if (text.length > 7 || /[<?]/.test(text)) drawMini(g, text, x, y + 1, SHADE_CSS[3], 1, 0, 1);
    else hudText(g, sheet, art, text, x, y);
  }
  const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  const HEART_EDGE = HEART.map((row, r) => Array.from(row, (cell, c) => cell === '#' && [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([nr, nc]) => !(HEART[nr] && HEART[nr][nc] === '#'))));
  /** Three hearts for the saved resets: a filled one for each available (dark), an outline (light inside) for the rest; then ONE dot when the count is unknown or old, and a plus for more than three. */
  function drawHeartRow(g, hearts, x, y) {
    for (let k = 0; k < 3; k++) {
      for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
        if (HEART[r][c] !== '#') continue;
        g.fillStyle = SHADE_CSS[HEART_EDGE[r][c] || k < hearts.full ? 3 : 0];
        g.fillRect(x + 8 * k + c, y + 1 + r, 1, 1);
      }
    }
    g.fillStyle = SHADE_CSS[3];
    if (hearts.dot) g.fillRect(x + 24, y + 5, 2, 2);                                  // unknown or old: ONE dot, like the board's quiet hearts
    if (hearts.plus) { const px = x + (hearts.dot ? 26 : 25); g.fillRect(px, y + 3, 3, 1); g.fillRect(px + 1, y + 2, 1, 3); }        // more than three
  }
  /** The HUD into its own 160 x 32 picture: labels and numbers in the game's font, the hearts, the countdowns, the gauges and the real time. */
  function paintHud(g, sheet, art, model, clock) {
    g.fillStyle = SHADE_CSS[0]; g.fillRect(0, 0, LCD.w, 32);
    g.fillStyle = SHADE_CSS[1]; g.fillRect(0, 16, LCD.w, 8);
    g.fillStyle = SHADE_CSS[2]; g.fillRect(0, 31, LCD.w, 1);
    hudText(g, sheet, art, 'CODEX', 0, 0); hudText(g, sheet, art, 'CLAUDE', 64, 0); hudText(g, sheet, art, clock, 120, 0);
    hudNumber(g, sheet, art, model.codex.text, 0, 8); hudNumber(g, sheet, art, model.claude.text, 64, 8);
    drawHeartRow(g, model.codex.hearts, 0, 16); drawHeartRow(g, model.claude.hearts, 64, 16);
    hudText(g, sheet, art, model.codex.reset, 30, 16); hudText(g, sheet, art, model.claude.reset, 94, 16);
    drawGauge(g, 2, 26, 5, 4, 10, model.codex.fill); drawGauge(g, 66, 26, 5, 4, 10, model.claude.fill);
    const s = model.session;
    if (s) {
      hudText(g, sheet, art, '5H', 104, 8); hudText(g, sheet, art, s.text, 160 - 8 * s.text.length, 8);
      drawGauge(g, 130, 18, 5, 4, 5, s.quota / 5 > 1 ? 1 : s.quota / 5); drawGauge(g, 130, 26, 5, 4, 5, s.time / 5);
    }
  }
  const HERO_WALK = ['hero-walk-0', 'hero-walk-1', 'hero-walk-2', 'hero-walk-1'];
  /** Which picture of the player: dead, in the air, running (a faster cycle when he runs faster) or standing. */
  function playerFrame(game) {
    const p = game.p;
    if (p.dead) return 'hero-dead';
    if (game.phase === 'grab') return 'hero-jump';
    if (!p.onGround) return 'hero-jump';
    if (game.phase === 'intro' || game.phase === 'win') return 'hero-stand';
    return HERO_WALK[Math.floor(p.anim / 5) % 4];
  }
  function walkerFrame(e) {
    if (e.kind === 'round') return e.state === 'walk' ? ['walker-a-' + (Math.floor((e.anim || 0) / 8) % 2), false] : ['walker-a-flat', false];
    return e.state === 'walk' ? ['walker-b-' + (Math.floor((e.anim || 0) / 10) % 2), e.dir > 0] : ['shell-' + (Math.floor((e.t || 0) / 8) % 2), false];
  }
  const BUMP_UP = [0, 2, 3, 3, 2, 1, 1, 0, 0];

  /** The moving things on the LCD, far to near: coins and sparks popping, walkers, hopping blocks, the flag, the player. Positions in whole pixels. */
  function drawActors(g, sheet, art, game) {
    const cam = Math.round(game.cam), level = game.level;
    if (!art) {                                                             // plain stand-ins
      g.fillStyle = SHADE_CSS[3];
      for (const e of game.enemies) if (e.alive) g.fillRect(Math.round(e.x - cam - 4), Math.round(e.y - (e.kind === 'tall' ? 14 : 7)), 8, e.kind === 'tall' ? 14 : 7);
      const p = game.p; g.fillRect(Math.round(p.x - cam - 6), Math.round(p.y - 16), 12, 16); g.fillStyle = SHADE_CSS[1]; g.fillRect(Math.round(p.x - cam - 3), Math.round(p.y - 14), 6, 5);
      return;
    }
    const g0 = level.goal, gx = g0.x - cam;
    if (gx > -16 && gx < LCD.w + 16) {
      for (let y = g0.top + 8; y < GROUND_Y; y += 8) blit(g, sheet, art, 'flag-pole', gx - 4, y);
      blit(g, sheet, art, 'flag-ball', gx - 4, g0.top);
      blit(g, sheet, art, 'flag-cloth', gx + 1, g0.top + 8 + Math.round(game.flag * (GROUND_Y - g0.top - 24)));
      blit(g, sheet, art, 'block-hard', gx - 4, GROUND_Y - 8);
    }
    for (const b of game.bumps) {
      const up = BUMP_UP[Math.min(b.t, BUMP_UP.length - 1)], x = b.c * TILE - cam;
      blit(g, sheet, art, b.code === T.Q ? (b.t < 3 ? 'block-q' : 'block-used') : 'brick', x, b.r * TILE - up);
    }
    for (const pop of game.pops) {
      const x = pop.x - cam;
      if (pop.kind === 'coin') { if (pop.t < 17 || (pop.t & 1)) blit(g, sheet, art, ['coin-0', 'coin-1', 'coin-2', 'coin-1'][Math.floor(pop.t / 2) % 4], x - 4, pop.y - 6 - Math.round(Math.sin(Math.min(1, pop.t / 16) * Math.PI / 2) * 22)); }
      else { g.fillStyle = SHADE_CSS[3]; g.fillRect(Math.round(x) - 3 - pop.t, Math.round(pop.y) - pop.t, 2, 2); g.fillRect(Math.round(x) + 2 + pop.t, Math.round(pop.y) - pop.t, 2, 2); g.fillRect(Math.round(x) - 1, Math.round(pop.y) - 4 - pop.t, 2, 2); }
    }
    for (const e of game.enemies) {
      if (!e.alive || e.x - cam < -16 || e.x - cam > LCD.w + 16) continue;
      if (e.state !== 'walk' && e.t < 10 && (e.t & 1)) continue;             // blinks out
      const [name, flip] = walkerFrame(e), f = art.frames[name];
      blit(g, sheet, art, name, e.x - cam - (f[2] >> 1), e.y - f[3], flip);
    }
    const p = game.p;
    if (!(game.invul > 0 && !p.dead && (game.steps & 2))) blit(g, sheet, art, playerFrame(game), p.x - cam - 8, p.y - 16 + (p.dead ? 0 : 0), false);
  }

  /* ==================================================================================================== extra cartridges (1..4): self-playing DMG-01 games + crisp original fallback sprites */

  const CART_COUNT = 5;
  const DEFAULT_CART_TITLES = ['WORLD 1-1', 'BLOCK STACK', 'STAR WING', 'ISLE QUEST', 'BUNNY LAND'];
  const CART_BANNER_TICKS = 16;

  /** Original 4-shade DMG-01 pixel art used when optional extra atlas sprites are absent (never blocky rectangles). */
  const FALLBACK_PATTERNS = {
    't-wall': ['33333333', '31123112', '31223122', '33333333', '31231123', '32231223', '33333333', '31123112'],
    't-wall-r': ['33333333', '21132113', '22132213', '33333333', '32113213', '32213223', '33333333', '21132113'],
    't-b0': ['33333333', '30000003', '30111103', '30111103', '30111103', '30111103', '30222203', '33333333'],
    't-b1': ['33333333', '30000003', '30333303', '30333303', '30333303', '30333303', '30000003', '33333333'],
    't-b2': ['33333333', '30000013', '30222213', '30211213', '30211213', '30222213', '31111113', '33333333'],
    't-b3': ['33333333', '31111113', '31333313', '31300313', '31300313', '31333313', '31111113', '33333333'],
    't-b4': ['33333333', '32222223', '32222223', '32233223', '32233223', '32222223', '32222223', '33333333'],
    't-b5': ['33333333', '30000003', '30333303', '30300303', '30300303', '30333303', '30000003', '33333333'],
    't-b6': ['33333333', '30202023', '32020203', '30202023', '32020203', '30202023', '32020203', '33333333'],
    't-flash-0': ['11111111', '11111111', '11111111', '11111111', '11111111', '11111111', '11111111', '33333333'],
    't-flash-1': ['22222222', '22222222', '22222222', '22222222', '22222222', '22222222', '22222222', '11111111'],
    't-flame-0': ['.321123.', '.321123.', '..3223..', '..3123..', '...33...', '...32...', '....3...', '........'],
    't-flame-1': ['..3123..', '..3223..', '...33...', '...23...', '....3...', '........', '........', '........'],
    't-rocket': [
      '.......33.......', '......3113......', '.....311223.....', '.....312223.....', '....31122223....', '....31133223....',
      '....31311323....', '....31311323....', '....31133223....', '....31122223....', '...3311222233...', '..313112222323..',
      '..313112222323..', '..313113322323..', '..313113322323..', '..313112222323..', '.31131122223223.', '.31131122223223.',
      '3112311222232223', '3122311222232223', '3222333333332223', '3333.323323.3333', '.....33..33.....', '................',
    ],
    's-ship': ['....33..........', '...3123.........', '..31122333......', '3311112211333...', '322111111112233.', '3311112211333...', '..31122333......', '...3123.........', '....33..........'],
    's-opt-0': ['..3333..', '.312213.', '31233213', '32311323', '32311323', '31233213', '.312213.', '..3333..'],
    's-opt-1': ['..2332..', '.231132.', '23122132', '31233213', '31233213', '23122132', '.231132.', '..2332..'],
    's-cap-0': ['.333333.', '31211213', '32311323', '31133113', '31133113', '32311323', '31211213', '.333333.'],
    's-cap-1': ['.233332.', '23122132', '31322313', '32211223', '32211223', '31322313', '23122132', '.233332.'],
    's-core': ['..3333..', '.321123.', '32100123', '31033013', '31033013', '32100123', '.321123.', '..3333..'],
    's-laser': ['........', '11111111', '33333333', '11111111', '........', '........', '........', '........'],
    's-shot': ['........', '..3333..', '.310013.', '.303303.', '..3333..', '........', '........', '........'],
    's-en-a': ['.....33.', '...3323.', '.331223.', '3112233.', '.331223.', '...3323.', '.....33.', '........'],
    's-en-b': ['..333...', '.31223..', '3123223.', '.322323.', '..3223..', '...33...', '........', '........'],
    's-saucer-0': ['....33333333....', '..331122221133..', '.31122333322113.', '3223311001133223', '3332222222222333', '.32211333311223.', '..332222222233..', '....33333333....'],
    's-saucer-1': ['....33333333....', '..332211112233..', '.32211333311223.', '3113322112233113', '3331122222211333', '.31122333322113.', '..331122221133..', '....33333333....'],
    's-boom-0': ['...3....', '.3.2.3..', '..212...', '3210123.', '..212...', '.3.2.3..', '...3....', '........'],
    's-boom-1': ['.3....3.', '..2332..', '.321123.', '..3113..', '.321123.', '..2332..', '.3....3.', '........'],
    's-boom-2': ['3..2...3', '....3...', '.2....2.', '........', '2....2..', '...3....', '3...2..3', '........'],
    's-rock-0': ['33233323', '32223223', '22122233', '32233222', '33222123', '32123223', '22233322', '33222233'],
    's-rock-1': ['22332333', '23222323', '33221222', '22233223', '32122233', '32232123', '22333222', '33222233'],
    's-rock-top': ['11111111', '33233233', '32223223', '22122233', '32233222', '33222123', '32123223', '33222233'],
    's-stal-top': ['3333333333333333', '3223332332233323', '.323.323.323.323', '.323..33..32..3.', '..3...3...3.....', '..3.......3.....', '................', '................'],
    's-turret': ['.....333333.....', '....31122113....', '...3123333213...', '..322310013223..', '.32223333332223.', '3333333333333333', '3223223223223223', '3333333333333333'],
    's-boss': [
      '......33333333333333333333......', '....332222222222222222222233....', '..3311122222233333322222111133..', '33112222333332211223333322221133',
      '32223333221122333322112233332223', '33332222231133211233113222223333', '....333332101310013101233333....', '......33321013100131012333......',
      '......33321013100131012333......', '....333332101310013101233333....', '33332222231133211233113222223333', '32223333221122333322112233332223',
      '33112222333332211223333322221133', '..3311122222233333322222111133..', '....332222222222222222222233....', '......33333333333333333333......',
    ],
    'q-down-0': ['....33333333....', '...3222222223...', '..321122221123..', '..313111111313..', '..311111111113..', '...3331111333...', '..33333222233...', '.331113222223...', '.331313222223...', '.331113222223...', '.333333222233...', '...322233223....', '...3223..323....', '...333....33....', '................', '................'],
    'q-down-1': ['....33333333....', '...3222222223...', '..321122221123..', '..313111111313..', '..311111111113..', '...3331111333...', '..33333222233...', '.331113222223...', '.331313222223...', '.331113222223...', '.333333222233...', '...322332223....', '...323..3223....', '...33....333....', '................', '................'],
    'q-up-0': ['....33333333....', '...3222222223...', '..322222222223..', '..322211112223..', '..322222222223..', '...3322222233...', '..322222222233..', '..322222222313..', '..322222222313..', '..322222222333..', '...3222222233...', '...3223..323....', '...333....33....', '................', '................', '................'],
    'q-left-0': ['....3333333.....', '...322222223....', '..31122222223...', '..31312222223...', '..3111222223....', '...33322223.....', '..333322223.....', '.33113222223....', '.33133222223....', '.33113222223....', '.3333322223.....', '...3223.323.....', '...333...33.....', '................', '................', '................'],
    'q-octo-0': ['....33333333....', '..332222222233..', '.32211222211223.', '.32131222213123.', '3222223333222223', '3222231001322223', '.32222333322223.', '..332222222233..', '.323.323323.323.', '323..33..33..323', '33............33', '................', '................', '................', '................', '................'],
    'q-mob-0': ['...3333..3333...', '..322233332223..', '.32211222211223.', '.32131222213123.', '.32222333322223.', '..322312213223..', '...3333333333...', '..322232232223..', '.32222233222223.', '.32322222222323.', '..3.32222223.3..', '....323..323....', '....33....33....', '................', '................', '................'],
    'q-bush': ['...3333333333...', '..322111111223..', '.32112211221123.', '3212211111122123', '3211112112111123', '3221122222211223', '3222112222112223', '3212211111122123', '3211222112221123', '3221122222211223', '.32222233222223.', '..332233332233..', '....33333333....', '................', '................', '................'],
    'q-palm': ['........3333333333333333........', '.....333221122222211222333......', '...332211223322223322112233.....', '..32112233221122112233221123....', '.3212233222112332112223322123...', '322233.3222223333222223.332223..', '3333...3322332222332233...3333..', '.......3223.322223.3223.........', '.......333..321123..333.........', '............322223..............', '............332233..............', '............321123..............', '............322223..............', '............332233..............', '............322223..............', '............333333..............'],
    'q-wall': ['3333333333333333', '3222222332222223', '3211112332111123', '3212222332122223', '3222222332222223', '3333333333333333', '3223322222233223', '3123321111233123', '3223321222233223', '3223322222233223', '3333333333333333', '3222222332222223', '3211112332111123', '3222222332222223', '3333333333333333', '3333333333333333'],
    'q-chest': ['3333333333333333', '3111111111111113', '3122222222222213', '3123333333333213', '3123111111113213', '3333331001333333', '3222231331322223', '3211231111321123', '3211233333321123', '3222222222222223', '3222222222222223', '3222222222222223', '3333333333333333', '................', '................', '................'],
    'q-rupee': ['...33...', '..3113..', '.310123.', '.310123.', '.311223.', '..3223..', '...33...', '........'],
    'q-heart': ['.33..33.', '31233223', '31122223', '32222223', '.322223.', '..3223..', '...33...', '........'],
    'q-sw-r': ['........', '........', '.3.3333.', '33311113', '.3.3333.', '........', '........', '........'],
    'q-sw-u': ['...3....', '..313...', '..313...', '..313...', '..313...', '.33333..', '...3....', '...3....'],
    'q-spark': ['...3....', '.3.1.3..', '..101...', '3100013.', '..101...', '.3.1.3..', '...3....', '........'],
    'q-flower-0': ['..33....33......', '.3113..3113.....', '313313313313....', '.3113..3113.....', '..33....33......', '...3.....3......', '..333...333.....', '................'],
    'q-flower-1': ['...33....33.....', '..3113..3113....', '.312213312213...', '..3113..3113....', '...33....33.....', '...3.....3......', '..333...333.....', '................'],
    'q-water-0': ['1111111111111111', '1100011111100011', '1002201111002201', '1122221111122221', '1111111111111111', '1110001111110001', '1100220111100220', '1112222111112222'],
    'q-water-1': ['1111111111111111', '1110001111110001', '1100220111100220', '1112222111112222', '1111111111111111', '1100011111100011', '1002201111002201', '1122221111122221'],
    'q-tuft': ['........', '........', '.1..1.1.', '..1.11..', '...11...', '........', '........', '........'],
    'q-pebble': ['........', '..222...', '.21012..', '.21122..', '..222...', '........', '........', '........'],
    'q-owl': ['3333333333333333', '3111111111111113', '3133311111333113', '3130311111303113', '3133311111333113', '3111113331111113', '3111111311111113', '3333333333333333', '3211322222311223', '3211321112311223', '3222322222322223', '3333333333333333', '................', '................', '................', '................'],
    'q-hedge': ['3333333333333333', '3211111111111123', '3212211221122123', '3222222222222223', '3333333333333333', '3223322222233223', '3223321111233223', '3333333333333333', '3222223333222223', '3211123333211123', '3333333333333333', '3223322222233223', '3333333333333333', '................', '................', '................'],
    'q-stump': ['....33333333....', '..331111111133..', '.31122111122113.', '.31211122111213.', '.31122222222113.', '.33221111112233.', '.32233333333223.', '.32223222232223.', '.32223222232223.', '.32223222232223.', '..322322223223..', '...3333333333...', '................', '................', '................', '................'],
    'q-bridge': ['3333333333333333', '3112222222222113', '3222222222222223', '3333333333333333', '3112222222222113', '3222222222222223', '3333333333333333', '3112222222222113', '3222222222222223', '3333333333333333', '3112222222222113', '3222222222222223', '3333333333333333', '3112222222222113', '3222222222222223', '3333333333333333'],
    'q-lily': ['1111111111111111', '1133331111111111', '1322223111111111', '1321223111111111', '1322223111111111', '1133331111111111', '1111111111333111', '1111111113222311', '1111111113212311', '1111111111333111', '1111111111111111', '1113331111111111', '1132223111111111', '1113331111111111', '1111111111111111', '1111111111111111'],
    'q-trunk': ['....33333333....', '....31122233....', '....31222233....', '....33222233....', '....31122233....', '....31222233....', '....33222233....', '....31122233....', '....31222233....', '....33222233....', '....31122233....', '....31222233....', '....33222233....', '....31122233....', '....31222233....', '....33333333....'],
    'q-rock': ['..3333..', '.312223.', '31233223', '32232223', '.322223.', '..3333..', '........', '........'],
    'q-leaf': ['...33...', '..3123..', '.313223.', '..3233..', '...33...', '........', '........', '........'],
    'b-space-gnd': ['3333333333333333', '2222222222222222', '2133312222133122', '2310132223101322', '2311232223112322', '2233322222333222', '2222222222222222', '2222133312222222', '2223101132222222', '2223112232222222', '2222333322222222', '2222222222222222', '2133122222213312', '2312322222310232', '2233222222233322', '3333333333333333'],
    'b-pump-gnd': ['3333333333333333', '3222222332222223', '3211112332111123', '3212222332122223', '3333333333333333', '3223322222233223', '3223321111233223', '3333333333333333', '3222222332222223', '3211112332111123', '3333333333333333', '3223322222233223', '3223321111233223', '3333333333333333', '3222222332222223', '3333333333333333'],
    'b-bee-0': ['....33....33....', '...3113..3113...', '..333333333333..', '.33223322332233.', '312223322332233.', '.33223322332233.', '..333333333333..', '................'],
    'b-spiny': ['...3...3...3....', '..333.333.333...', '.3233323332333..', '322222222222223.', '321322222223123.', '333333333333333.', '................', '................'],
    'b-stand': ['....3333333.....', '...3222222233...', '..322222222223..', '..33311311333...', '..32111311113...', '..32111113333...', '...311111113....', '....3333333.....', '...322333223....', '..32231113223...', '..32231313223...', '..32233333223...', '...333333333....', '...333...333....', '..3333...3333...', '................'],
    'b-walk-0': ['....3333333.....', '...3222222233...', '..322222222223..', '..33311311333...', '..32111311113...', '..32111113333...', '...311111113....', '....3333333.....', '..3222333223....', '.322231113223...', '..3333131333....', '...33333333.....', '..333....333....', '.333......333...', '................', '................'],
    'b-jump': ['....3333333..33.', '...322222223313.', '..322222222233..', '..33311311333...', '..32111311113...', '..32111113333...', '...311111113....', '..333333333.....', '.32223111323....', '..333313133.....', '...33333333.....', '..333...3333....', '.333.....333....', '................', '................', '................'],
    'b-ears-up': ['..33........33..', '.3113......3113.', '.3123......3123.', '..3113....3113..', '..3123....3123..', '...323....323...', '...3333333333...', '................'],
    'b-ears-down': ['................', '................', '3333........3333', '31123......32113', '.32223333332223.', '..333333333333..', '................', '................'],
    'b-carrot': ['....33..33......', '...32233223.....', '....332233......', '...33333333.....', '..3111111113....', '..3113111113....', '...31111313.....', '...31111113.....', '....313113......', '....311113......', '.....3113.......', '......33........'],
    'b-foe-0': ['....33333333....', '..332222222233..', '.32222222222223.', '3222332222332223', '3223132222313223', '3223132222313223', '3222222222222223', '.33333333333333.', '....31111113....', '...3333..3333...', '..3333....3333..', '................'],
    'b-boo-0': ['....33333333....', '..331111111133..', '.31100000011113.', '.31003003001113.', '3100030030001113', '3100000000001113', '3100333333001113', '3100303030001113', '.31003333001113.', '.31100000011113.', '..331111111133..', '....33333333....'],
    'b-qblock': ['3333333333333333', '3111111111111113', '3131113333111313', '3111131111311113', '3111131111311113', '3111111113111113', '3111111131111113', '3111111311111113', '3111111311111113', '3111111111111113', '3111111311111113', '3131111311111313', '3111111111111113', '3222222222222223', '3333333333333333', '3333333333333333'],
    'b-tree-gnd': ['3333333333333333', '2222222222222222', '2112221122211222', '3322333223332233', '2111211121112112', '2121212121212122', '1111111111111111', '1221112211122111', '1111111111111111', '2112211122111221', '1111111111111111', '1122111122111122', '1111111111111111', '2211122211122211', '1111111111111111', '3333333333333333'],
    'b-pipe': ['3333333333333333', '3111222222223333', '3101222222222333', '3101222222222333', '3111222222223333', '3333333333333333', '.31122222222333.', '.31022222222233.', '.31022222222233.', '.31022222222233.', '.31022222222233.', '.31022222222233.', '.31022222222233.', '.31022222222233.', '.31022222222233.', '.33333333333333.'],
    'b-bell': ['.....333333.....', '...3311111133...', '..311112222213..', '..311222222223..', '.31122222222223.', '.31222222222223.', '.31222222222223.', '3333333333333333', '3111122222222223', '.33333333333333.', '......3223......', '......3333......'],
    'b-coin': ['..3333..', '.310123.', '31033123', '31033123', '31033123', '31133223', '.312223.', '..3333..'],
    'b-star': ['......33......', '.....3113.....', '....310013....', '33331000013333', '.310030030013.', '..3103003013..', '...31000013...', '..3100110013..', '.31013..31013.', '.333......333.'],
  };
  const FALLBACK_OPAQUE = new Set(['t-wall', 't-wall-r', 't-b0', 't-b1', 't-b2', 't-b3', 't-b4', 't-b5', 't-b6', 't-flash-0', 't-flash-1', 's-rock-0', 's-rock-1', 's-rock-top', 'q-wall', 'q-water-0', 'q-water-1', 'q-bridge', 'q-lily', 'b-qblock', 'b-tree-gnd', 'b-space-gnd', 'b-pump-gnd']);
  const FALLBACK_ALIAS = { 'b-walk-1': 'b-stand', 'b-foe-1': 'b-foe-0', 'b-bee-1': 'b-bee-0', 'b-boo-1': 'b-boo-0', 'b-space-0': 'b-stand', 'b-space-1': 'b-jump', 'q-octo-1': 'q-octo-0', 'q-mob-1': 'q-mob-0', 'q-mob-r0': 'q-mob-0', 'q-mob-r1': 'q-mob-0', 'q-spiny': 'q-octo-0', 'q-sw-d': 'q-sw-u', 'q-sw-l': 'q-sw-r', 'q-sw-diag': 'q-spark', 's-saucer-2': 's-saucer-1' };

  function getFallbackSprite(cache, name) {
    if (!cache) return null;
    if (name in cache) return cache[name];
    const rows = FALLBACK_PATTERNS[name] || FALLBACK_PATTERNS[FALLBACK_ALIAS[name]];
    if (!rows) { cache[name] = null; return null; }
    const h = rows.length, w = rows[0].length;
    const m = makeCanvas(w, h);
    if (!m) { cache[name] = null; return null; }
    const opaque = FALLBACK_OPAQUE.has(name);
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.' && !opaque) continue;
        const sh = ch === '.' ? 0 : clamp(Number(ch) || 0, 0, 3);
        m.g.fillStyle = SHADE_CSS[sh];
        m.g.fillRect(x, y, 1, 1);
      }
    }
    cache[name] = m.canvas;
    return m.canvas;
  }

  /** Draw a sprite from the private atlas if present, else from crisp original 4-shade fallback art. */
  function spriteBlit(g, sheet, art, fb, name, x, y, flipX) {
    if (art && sheet && art.frames[name]) return blit(g, sheet, art, name, x, y, flipX);
    const cv = getFallbackSprite(fb, name);
    if (!cv) return false;
    x = Math.round(x); y = Math.round(y);
    if (flipX) { g.save(); g.translate(x + cv.width, y); g.scale(-1, 1); g.drawImage(cv, 0, 0); g.restore(); }
    else g.drawImage(cv, x, y);
    return true;
  }

  /* ---- Cartridge 1: Block Stacker (7-bag, SRS rotations, lookahead AI, quad-well bias, rocket celebration) */

  const TET_SHAPES = [
    [[[0, 1], [1, 1], [2, 1], [3, 1]], [[2, 0], [2, 1], [2, 2], [2, 3]], [[0, 2], [1, 2], [2, 2], [3, 2]], [[1, 0], [1, 1], [1, 2], [1, 3]]], // I
    [[[1, 0], [2, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [1, 1], [2, 1]]], // O
    [[[1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [1, 1], [2, 1], [1, 2]], [[0, 1], [1, 1], [2, 1], [1, 2]], [[1, 0], [0, 1], [1, 1], [1, 2]]], // T
    [[[1, 0], [2, 0], [0, 1], [1, 1]], [[1, 0], [1, 1], [2, 1], [2, 2]], [[1, 1], [2, 1], [0, 2], [1, 2]], [[0, 0], [0, 1], [1, 1], [1, 2]]], // S
    [[[0, 0], [1, 0], [1, 1], [2, 1]], [[2, 0], [1, 1], [2, 1], [1, 2]], [[0, 1], [1, 1], [1, 2], [2, 2]], [[1, 0], [0, 1], [1, 1], [0, 2]]], // Z
    [[[0, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [2, 0], [1, 1], [1, 2]], [[0, 1], [1, 1], [2, 1], [2, 2]], [[1, 0], [1, 1], [0, 2], [1, 2]]], // J
    [[[2, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [1, 1], [1, 2], [2, 2]], [[0, 1], [1, 1], [2, 1], [0, 2]], [[0, 0], [1, 0], [1, 1], [1, 2]]], // L
  ];
  const TET_W = 10, TET_H = 14;

  function tetFits(board, kind, rot, cx, cy) {
    for (const [dx, dy] of TET_SHAPES[kind][rot]) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || x >= TET_W || y >= TET_H) return false;
      if (y >= 0 && board[y * TET_W + x] >= 0) return false;
    }
    return true;
  }

  function tetChooseMove(board, kind) {
    let best = { rot: 0, x: 3, score: -1e9 };
    const colH0 = new Array(TET_W).fill(0);
    let maxH0 = 0;
    for (let x = 0; x < TET_W; x++) {
      for (let y = 0; y < TET_H; y++) if (board[y * TET_W + x] >= 0) { colH0[x] = TET_H - y; break; }
      if (colH0[x] > maxH0) maxH0 = colH0[x];
    }
    const wantWell = maxH0 < 9;
    for (let rot = 0; rot < 4; rot++) {
      for (let cx = -2; cx < TET_W + 1; cx++) {
        if (!tetFits(board, kind, rot, cx, -1) && !tetFits(board, kind, rot, cx, 0)) continue;
        let cy = -1;
        while (tetFits(board, kind, rot, cx, cy + 1)) cy++;
        if (cy < 0) continue;
        const tmp = board.slice();
        let topViolation = false;
        for (const [dx, dy] of TET_SHAPES[kind][rot]) {
          const y = cy + dy, x = cx + dx;
          if (y < 0) topViolation = true; else tmp[y * TET_W + x] = kind;
        }
        if (topViolation) continue;
        let lines = 0;
        const kept = [];
        for (let y = 0; y < TET_H; y++) {
          let full = true;
          for (let x = 0; x < TET_W; x++) if (tmp[y * TET_W + x] < 0) { full = false; break; }
          if (full) lines++; else kept.push(y);
        }
        const sim = new Int8Array(TET_W * TET_H).fill(-1);
        let dst = TET_H - 1;
        for (let i = kept.length - 1; i >= 0; i--, dst--) {
          const src = kept[i];
          for (let x = 0; x < TET_W; x++) sim[dst * TET_W + x] = tmp[src * TET_W + x];
        }
        const h = new Array(TET_W).fill(0);
        let holes = 0, agg = 0, maxH = 0;
        for (let x = 0; x < TET_W; x++) {
          let seen = false;
          for (let y = 0; y < TET_H; y++) {
            if (sim[y * TET_W + x] >= 0) {
              if (!seen) { h[x] = TET_H - y; seen = true; }
            } else if (seen) holes++;
          }
          agg += h[x];
          if (h[x] > maxH) maxH = h[x];
        }
        let bump = 0;
        for (let x = 0; x < TET_W - 2; x++) bump += Math.abs(h[x] - h[x + 1]);
        if (!wantWell) bump += Math.abs(h[TET_W - 2] - h[TET_W - 1]);
        const wellClear = wantWell && h[TET_W - 1] === 0 && kind !== 0 ? 3.2 : 0;
        const quadBonus = lines === 4 ? 85 : lines * lines * 14;
        const score = quadBonus - holes * 10.5 - agg * 0.52 - bump * 0.44 - maxH * 0.45 + wellClear;
        if (score > best.score) best = { rot, x: cx, score };
      }
    }
    return best;
  }

  function createBlocksGame(seed) {
    const rand = seeded(seed || 101);
    const g = {
      board: new Int8Array(TET_W * TET_H).fill(-1),
      bag: [],
      cur: null,
      next: 0,
      target: { rot: 0, x: 3 },
      score: 1200,
      lines: 4,
      level: 1,
      clearRows: [],
      clearTimer: 0,
      rocket: { active: false, y: 120, t: 0 },
      popup: null,
      tick: 0,
      ai: { dir: 'none', a: false, b: false },
      nextFromBag() {
        if (!this.bag.length) {
          this.bag = [0, 1, 2, 3, 4, 5, 6];
          for (let i = 6; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = this.bag[i]; this.bag[i] = this.bag[j]; this.bag[j] = t; }
        }
        return this.bag.pop();
      },
      seedStarter() {
        this.board.fill(-1);
        // Clean 3-row starter stack with an open right well (col 9) so frame 1 looks alive immediately
        const preset = [
          [6, 6, 3, 3, 1, 1, 5, 2, 2, -1],
          [6, 4, 4, 3, 1, 1, 5, 5, 2, -1],
          [2, 2, 4, 4, 0, 0, 0, 0, 5, -1],
        ];
        for (let r = 0; r < preset.length; r++) for (let c = 0; c < TET_W; c++) this.board[(TET_H - 3 + r) * TET_W + c] = preset[r][c];
      },
      spawn() {
        const kind = this.next;
        this.next = this.nextFromBag();
        this.cur = { kind, rot: 0, x: 3, y: 0, moveCd: 3, dropCd: 5 };
        if (!tetFits(this.board, kind, 0, 3, 0)) {
          this.launchRocket();
          this.seedStarter();
        }
        this.target = tetChooseMove(this.board, kind);
      },
      launchRocket() {
        this.rocket = { active: true, y: 126, t: 0 };
      },
      lockPiece() {
        const p = this.cur;
        for (const [dx, dy] of TET_SHAPES[p.kind][p.rot]) {
          const x = p.x + dx, y = p.y + dy;
          if (y >= 0 && y < TET_H && x >= 0 && x < TET_W) this.board[y * TET_W + x] = p.kind;
        }
        const full = [];
        for (let y = 0; y < TET_H; y++) {
          let ok = true;
          for (let x = 0; x < TET_W; x++) if (this.board[y * TET_W + x] < 0) { ok = false; break; }
          if (ok) full.push(y);
        }
        if (full.length) {
          this.clearRows = full;
          this.clearTimer = 14;
          const pts = [0, 100, 300, 500, 1200][Math.min(4, full.length)];
          this.score = (this.score + pts) % 99990;
          this.lines += full.length;
          this.level = 1 + Math.floor(this.lines / 8);
          this.popup = { text: full.length >= 4 ? 'QUAD!' : String(pts), y: 32 + full[0] * 8, t: 26 };
          if (full.length >= 4 || this.lines % 8 < full.length) this.launchRocket();
          this.cur = null;
        } else {
          this.score = (this.score + 10) % 99990;
          this.spawn();
        }
      },
      special() {
        if (this.cur) {
          while (tetFits(this.board, this.cur.kind, this.cur.rot, this.cur.x, this.cur.y + 1)) this.cur.y++;
          this.lockPiece();
        }
        this.launchRocket();
        this.ai.b = true;
      },
      aHold: 0,
      bHold: 0,
      step() {
        this.tick++;
        if (this.aHold > 0) this.aHold--;
        if (this.bHold > 0) this.bHold--;
        this.ai = { dir: 'none', a: this.aHold > 0, b: this.bHold > 0 };
        if (this.popup && --this.popup.t <= 0) this.popup = null;
        if (this.rocket.active) {
          this.rocket.t++;
          if (this.rocket.t > 12) this.rocket.y -= 1.8 + (this.rocket.t - 12) * 0.08;
          if (this.rocket.y < 8) this.rocket.active = false;
        }
        if (this.clearTimer > 0) {
          if (--this.clearTimer === 0) {
            const set = new Set(this.clearRows);
            const nextB = new Int8Array(TET_W * TET_H).fill(-1);
            let dst = TET_H - 1;
            for (let y = TET_H - 1; y >= 0; y--) {
              if (set.has(y)) continue;
              for (let x = 0; x < TET_W; x++) nextB[dst * TET_W + x] = this.board[y * TET_W + x];
              dst--;
            }
            this.board = nextB;
            this.clearRows = [];
            this.spawn();
          }
          return;
        }
        if (!this.cur) this.spawn();
        const p = this.cur;
        // AI steers rotation first, then horizontal alignment, then fast soft-drop
        if (--p.moveCd <= 0) {
          if (p.rot !== this.target.rot) {
            const nr = (p.rot + 1) & 3;
            for (const kick of [0, -1, 1, -2, 2]) {
              if (tetFits(this.board, p.kind, nr, p.x + kick, p.y)) { p.rot = nr; p.x += kick; this.aHold = 4; this.ai.a = true; break; }
            }
            p.moveCd = 4;
          } else if (p.x < this.target.x && tetFits(this.board, p.kind, p.rot, p.x + 1, p.y)) {
            p.x++; this.ai.dir = 'right'; p.moveCd = 3;
          } else if (p.x > this.target.x && tetFits(this.board, p.kind, p.rot, p.x - 1, p.y)) {
            p.x--; this.ai.dir = 'left'; p.moveCd = 3;
          }
        }
        const aligned = p.rot === this.target.rot && p.x === this.target.x;
        if (aligned) this.ai.dir = 'down';
        if (--p.dropCd <= 0) {
          if (tetFits(this.board, p.kind, p.rot, p.x, p.y + 1)) {
            p.y++;
            p.dropCd = aligned ? 2 : 7;
          } else {
            this.lockPiece();
          }
        }
      },
    };
    g.seedStarter();
    g.next = g.nextFromBag();
    g.spawn();
    return g;
  }

  function drawBlocksGame(g, sheet, art, fb, tg) {
    const BX = 20, BY = 32;
    g.fillStyle = SHADE_CSS[0]; g.fillRect(0, 32, LCD.w, LCD.h - 32);
    // Left decorative DMG arch strip + climbing level pips + brick well walls
    g.fillStyle = SHADE_CSS[1]; g.fillRect(0, 32, 12, LCD.h - 32);
    g.fillStyle = SHADE_CSS[2]; g.fillRect(11, 32, 1, LCD.h - 32);
    for (let y = 35; y < LCD.h - 6; y += 8) {
      g.fillStyle = SHADE_CSS[0]; g.fillRect(2, y, 7, 5);
      g.fillStyle = SHADE_CSS[2]; g.fillRect(3, y + 1, 5, 3);
      const lit = (LCD.h - y) / 8 <= (tg.lines % 12) + 1;
      g.fillStyle = SHADE_CSS[lit ? 3 : 0]; g.fillRect(4, y + 2, 3, 1);
    }
    for (let r = 0; r < TET_H; r++) {
      spriteBlit(g, sheet, art, fb, 't-wall', 12, BY + r * 8, false);
      spriteBlit(g, sheet, art, fb, 't-wall-r', BX + TET_W * 8, BY + r * 8, false);
    }
    // Subtle well column guide dots
    g.fillStyle = SHADE_CSS[1];
    for (let r = 1; r < TET_H; r += 2) for (let c = 1; c < TET_W; c += 2) g.fillRect(BX + c * 8, BY + r * 8, 1, 1);
    // Locked board blocks (flashing on clearing lines)
    const clearSet = tg.clearTimer > 0 ? new Set(tg.clearRows) : null;
    for (let r = 0; r < TET_H; r++) {
      const clearing = clearSet && clearSet.has(r);
      for (let c = 0; c < TET_W; c++) {
        const cell = tg.board[r * TET_W + c];
        if (cell < 0) continue;
        const frame = clearing ? ((Math.floor(tg.clearTimer / 3) & 1) ? 't-flash-0' : 't-flash-1') : ('t-b' + cell);
        spriteBlit(g, sheet, art, fb, frame, BX + c * 8, BY + r * 8, false);
      }
    }
    // Ghost drop preview (subtle shade-1 outline) + active falling piece
    if (tg.cur) {
      const p = tg.cur;
      let gy = p.y;
      while (tetFits(tg.board, p.kind, p.rot, p.x, gy + 1)) gy++;
      if (gy > p.y) {
        g.fillStyle = SHADE_CSS[1];
        for (const [dx, dy] of TET_SHAPES[p.kind][p.rot]) {
          const px = BX + (p.x + dx) * 8, py = BY + (gy + dy) * 8;
          g.fillRect(px + 1, py + 1, 6, 1); g.fillRect(px + 1, py + 6, 6, 1);
          g.fillRect(px + 1, py + 1, 1, 6); g.fillRect(px + 6, py + 1, 1, 6);
        }
      }
      for (const [dx, dy] of TET_SHAPES[p.kind][p.rot]) {
        if (p.y + dy >= 0) spriteBlit(g, sheet, art, fb, 't-b' + p.kind, BX + (p.x + dx) * 8, BY + (p.y + dy) * 8, false);
      }
    }
    // Right DMG sidebar: SCORE, LINES, LVL, and double-framed NEXT / LAUNCH PAD box
    const SX = 112;
    g.fillStyle = SHADE_CSS[1]; g.fillRect(SX - 3, 32, 51, LCD.h - 32);
    const box = (x, y, w, h, title, val) => {
      g.fillStyle = SHADE_CSS[3]; g.fillRect(x, y, w, h);
      g.fillStyle = SHADE_CSS[0]; g.fillRect(x + 1, y + 1, w - 2, h - 2);
      g.fillStyle = SHADE_CSS[1]; g.fillRect(x + 1, y + 1, w - 2, 7);
      drawMini(g, title, x + 3, y + 2, SHADE_CSS[3], 1);
      if (val !== null) drawMini(g, String(val), x + w - 2 - miniWidth(String(val), 1), y + 10, SHADE_CSS[3], 1);
    };
    box(SX, 35, 45, 18, 'SCORE', tg.score);
    box(SX, 56, 45, 18, 'LINES', tg.lines);
    box(SX, 77, 45, 17, 'LVL', tg.level);
    box(SX, 97, 45, 43, tg.rocket.active ? 'LAUNCH' : 'NEXT', null);
    if (tg.rocket.active) {
      // Dedicated Launch Pad window: gantry tower + billowing exhaust + soaring rocket!
      g.fillStyle = SHADE_CSS[2]; g.fillRect(SX + 5, 108, 3, 30); g.fillRect(SX + 8, 114, 4, 2); g.fillRect(SX + 8, 124, 4, 2);
      g.fillStyle = SHADE_CSS[3]; g.fillRect(SX + 3, 136, 39, 3);
      const rx = SX + 14 + (tg.rocket.t < 12 ? ((tg.rocket.t & 1) ? 1 : -1) : 0);
      const ry = Math.round(tg.rocket.y);
      const puff = Math.min(18, tg.rocket.t);
      g.fillStyle = SHADE_CSS[1]; g.fillRect(SX + 6, 131, 33, 5);
      g.fillStyle = SHADE_CSS[0]; g.fillRect(rx - Math.min(6, puff >> 1), 130, 16 + Math.min(12, puff), 5);
      spriteBlit(g, sheet, art, fb, 't-rocket', rx, ry, false);
      spriteBlit(g, sheet, art, fb, (tg.rocket.t & 2) ? 't-flame-0' : 't-flame-1', rx + 4, ry + 23, false);
    } else {
      // Draw next piece centered cleanly inside NEXT box
      const shape = TET_SHAPES[tg.next][0];
      let minX = 4, maxX = 0, minY = 4, maxY = 0;
      for (const [dx, dy] of shape) { if (dx < minX) minX = dx; if (dx > maxX) maxX = dx; if (dy < minY) minY = dy; if (dy > maxY) maxY = dy; }
      const pw = (maxX - minX + 1) * 8, ph = (maxY - minY + 1) * 8;
      const nx = SX + Math.floor((45 - pw) / 2), ny = 107 + Math.floor((31 - ph) / 2);
      for (const [dx, dy] of shape) spriteBlit(g, sheet, art, fb, 't-b' + tg.next, nx + (dx - minX) * 8, ny + (dy - minY) * 8, false);
    }
    if (tg.popup) {
      const tw = miniWidth(tg.popup.text, 1) + 6, px = BX + Math.floor((80 - tw) / 2), py = clamp(Math.round(tg.popup.y), 38, 126);
      g.fillStyle = SHADE_CSS[3]; g.fillRect(px, py - 1, tw, 9);
      g.fillStyle = SHADE_CSS[0]; g.fillRect(px + 1, py, tw - 2, 7);
      drawMini(g, tg.popup.text, px + 3, py + 1, SHADE_CSS[3], 1);
    }
  }

  /* ---- Cartridge 2: Side-Scrolling Space Shooter (cavern terrain, 2 Options, capsules, squadrons & Big Core boss) */

  function createShooterGame(seed) {
    const rand = seeded(seed || 202);
    const stars = [];
    for (let i = 0; i < 24; i++) stars.push({ x: Math.floor(rand() * LCD.w), y: 36 + Math.floor(rand() * 100), sp: i < 14 ? 0.6 : 1.4, sh: i < 14 ? 1 : 2 });
    const cols = 24;
    const ceil = new Uint8Array(cols), floor = new Uint8Array(cols);
    for (let i = 0; i < cols; i++) { ceil[i] = 1; floor[i] = 1; }
    const sg = {
      scroll: 0,
      tick: 0,
      stars,
      ceil,
      floor,
      ship: { x: 30, y: 86, vy: 0, inv: 0 },
      hist: [],
      weapon: 1, // 0=single, 1=twin, 2=laser, 3=ripple
      powerMeter: 2,
      shots: [],
      ebullets: [],
      enemies: [],
      caps: [],
      booms: [],
      boss: null,
      waveCd: 18,
      fireCd: 0,
      superLaser: 0,
      ai: { dir: 'none', a: false, b: false },
      addBoom(x, y) { this.booms.push({ x, y, t: 0 }); },
      spawnWave() {
        const kind = Math.floor(rand() * 3);
        if (kind === 0) {
          // Sine-wave dart squadron (leader drops power capsule)
          const baseY = 58 + Math.floor(rand() * 44);
          for (let i = 0; i < 4; i++) {
            this.enemies.push({ kind: 'dart', x: LCD.w + 8 + i * 14, y: baseY, by: baseY, phase: i * 0.55, vx: -1.75, hp: 1, cap: i === 3 });
          }
        } else if (kind === 1) {
          // Pair of armored saucers weaving in
          for (let i = 0; i < 2; i++) {
            const sy = 56 + i * 36 + Math.floor(rand() * 12);
            this.enemies.push({ kind: 'saucer', x: LCD.w + 10 + i * 24, y: sy, by: sy, phase: i * 1.4, vx: -1.15, hp: 3, fire: 28 + i * 18, cap: i === 1 });
          }
        } else {
          // Diving formation + canyon turret
          for (let i = 0; i < 3; i++) {
            this.enemies.push({ kind: 'dive', x: LCD.w + 8 + i * 16, y: 52 + i * 18, by: 60 + i * 14, phase: i, vx: -1.6, hp: 1, cap: false });
          }
          if (!this.boss) {
            const fh = this.floor[cols - 2] || 1;
            this.enemies.push({ kind: 'turret', x: LCD.w + 4, y: LCD.h - 7 - fh * 8 - 8, by: 0, phase: 0, vx: -1.0, hp: 2, fire: 22, cap: true });
          }
        }
      },
      spawnBoss() {
        this.boss = { x: LCD.w + 4, y: 78, vy: 0.75, hp: 18, maxHp: 18, fire: 22, hit: 0, dying: 0 };
      },
      special() {
        this.superLaser = 26;
        this.weapon = 2;
        this.ai.b = true;
        // Fire immediate piercing volley from ship & both Options
        const pts = [{ x: this.ship.x + 14, y: this.ship.y + 4 }];
        if (this.hist.length >= 10) pts.push({ x: this.hist[this.hist.length - 10].x + 6, y: this.hist[this.hist.length - 10].y + 4 });
        if (this.hist.length >= 20) pts.push({ x: this.hist[this.hist.length - 20].x + 6, y: this.hist[this.hist.length - 20].y + 4 });
        for (const pt of pts) this.shots.push({ x: pt.x, y: pt.y, vx: 6.0, vy: 0, laser: true, pierce: 4 });
      },
      aHold: 0,
      bHold: 0,
      step() {
        this.tick++;
        if (this.aHold > 0) this.aHold--;
        if (this.bHold > 0) this.bHold--;
        this.ai = { dir: 'none', a: this.aHold > 0, b: this.bHold > 0 };
        if (this.superLaser > 0) { this.superLaser--; this.ai.b = true; }
        // Scroll stars & rocky cavern terrain
        for (const st of this.stars) { st.x -= st.sp; if (st.x < 0) st.x += LCD.w; }
        this.scroll += 1.0;
        if (this.scroll >= 8) {
          this.scroll -= 8;
          for (let i = 0; i < cols - 1; i++) { this.ceil[i] = this.ceil[i + 1]; this.floor[i] = this.floor[i + 1]; }
          if (this.boss || (this.tick % 460) > 390) {
            this.ceil[cols - 1] = Math.max(0, this.ceil[cols - 2] - 1);
            this.floor[cols - 1] = Math.max(0, this.floor[cols - 2] - 1);
          } else {
            const nc = clamp(this.ceil[cols - 2] + Math.floor(rand() * 3) - 1, 1, 3);
            const nf = clamp(this.floor[cols - 2] + Math.floor(rand() * 3) - 1, 1, 3);
            this.ceil[cols - 1] = nc;
            this.floor[cols - 1] = (nc + nf > 5) ? 5 - nc : nf;
          }
        }
        // Safe corridor bounds around the ship (looking 2..5 columns ahead)
        const cIdx = clamp(Math.floor((this.ship.x + this.scroll) / 8), 0, cols - 4);
        let safeTop = 38, safeBot = LCD.h - 16;
        for (let k = 0; k <= 4; k++) {
          const ct = 32 + this.ceil[cIdx + k] * 8 + 7;
          const fb = LCD.h - 7 - this.floor[cIdx + k] * 8 - 13;
          if (ct > safeTop) safeTop = ct;
          if (fb < safeBot) safeBot = fb;
        }
        if (safeBot < safeTop + 10) { safeTop = 64; safeBot = 104; }

        // Smart pilot AI: dodge bullets, chase capsules, align with enemies/boss
        let goalY = (safeTop + safeBot) * 0.5;
        let goalX = 28;
        let threat = null;
        for (const b of this.ebullets) {
          if (b.x > this.ship.x - 4 && b.x < this.ship.x + 54 && Math.abs(b.y - (this.ship.y + 4)) < 16) { threat = b; break; }
        }
        if (threat) {
          goalY = threat.y > (safeTop + safeBot) * 0.5 ? safeTop + 4 : safeBot - 4;
        } else if (this.caps.length) {
          goalY = clamp(this.caps[0].y - 2, safeTop, safeBot);
          goalX = clamp(this.caps[0].x - 6, 20, 56);
        } else if (this.boss && !this.boss.dying) {
          goalY = clamp(this.boss.y + 4, safeTop, safeBot);
          goalX = 26;
        } else if (this.enemies.length) {
          let best = this.enemies[0];
          for (const e of this.enemies) if (e.x > this.ship.x + 12 && e.x < best.x) best = e;
          goalY = clamp(best.y, safeTop, safeBot);
        }
        const dy = goalY - this.ship.y, dx = goalX - this.ship.x;
        const vy = clamp(dy * 0.22, -2.0, 2.0), vx = clamp(dx * 0.14, -1.2, 1.2);
        this.ship.y = clamp(this.ship.y + vy, safeTop, safeBot);
        this.ship.x = clamp(this.ship.x + vx, 16, 58);
        if (Math.abs(vy) > 0.45) this.ai.dir = vy < 0 ? 'up' : 'down';
        else if (Math.abs(vx) > 0.45) this.ai.dir = vx < 0 ? 'left' : 'right';

        // Record trail history for 2 authentic Options
        const last = this.hist[this.hist.length - 1];
        if (!last || Math.hypot(this.ship.x - last.x, this.ship.y - last.y) >= 1.2 || (this.tick & 1) === 0) {
          this.hist.push({ x: this.ship.x, y: this.ship.y });
          if (this.hist.length > 26) this.hist.shift();
        }
        const opt1 = this.hist[Math.max(0, this.hist.length - 10)] || this.ship;
        const opt2 = this.hist[Math.max(0, this.hist.length - 20)] || this.ship;

        // Synchronized firing from starfighter + both Options
        if (this.fireCd > 0) this.fireCd--;
        const hasTarget = this.enemies.length > 0 || (this.boss && !this.boss.dying) || this.superLaser > 0;
        if (hasTarget && this.fireCd === 0) {
          this.aHold = 4; this.ai.a = true;
          this.fireCd = this.weapon === 2 ? 7 : 9;
          const emitters = [{ x: this.ship.x + 15, y: this.ship.y + 4 }, { x: opt1.x + 6, y: opt1.y + 4 }, { x: opt2.x + 6, y: opt2.y + 4 }];
          for (const em of emitters) {
            if (this.weapon === 2 || this.superLaser > 0) {
              this.shots.push({ x: em.x, y: em.y, vx: 5.5, vy: 0, laser: true, pierce: 2 });
            } else if (this.weapon === 3) {
              this.shots.push({ x: em.x, y: em.y, vx: 4.5, vy: -0.55, laser: false, pierce: 1 });
              this.shots.push({ x: em.x, y: em.y, vx: 4.5, vy: 0.55, laser: false, pierce: 1 });
            } else {
              this.shots.push({ x: em.x, y: em.y, vx: 4.8, vy: 0, laser: false, pierce: 1 });
            }
          }
        }

        // Spawn waves & periodic Big Core mini-boss
        if (!this.boss && this.tick > 180 && this.tick % 460 === 0) this.spawnBoss();
        if (!this.boss && --this.waveCd <= 0) { this.spawnWave(); this.waveCd = 46 + Math.floor(rand() * 24); }

        // Update player shots
        for (let i = this.shots.length - 1; i >= 0; i--) {
          const s = this.shots[i];
          s.x += s.vx; s.y += s.vy;
          if (s.x > LCD.w + 8 || s.y < 32 || s.y > LCD.h) { this.shots.splice(i, 1); continue; }
          let spent = false;
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j], ew = e.kind === 'saucer' || e.kind === 'turret' ? 14 : 9;
            if (Math.abs(s.x - (e.x + ew * 0.5)) < ew * 0.65 && Math.abs(s.y - (e.y + 4)) < 8) {
              e.hp--;
              if (e.hp <= 0) {
                this.addBoom(e.x, e.y);
                if (e.cap) this.caps.push({ x: e.x, y: e.y, t: 0 });
                this.enemies.splice(j, 1);
              }
              if (--s.pierce <= 0) { spent = true; break; }
            }
          }
          if (!spent && this.boss && !this.boss.dying && s.x >= this.boss.x && s.x <= this.boss.x + 30 && Math.abs(s.y - (this.boss.y + 8)) < 10) {
            this.boss.hp--; this.boss.hit = 4;
            if (this.boss.hp <= 0) { this.boss.dying = 28; this.addBoom(this.boss.x + 8, this.boss.y + 4); }
            spent = true;
          }
          if (spent) this.shots.splice(i, 1);
        }

        // Update enemies & enemy fire
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          e.x += e.vx;
          if (e.kind === 'dart') e.y = clamp(e.by + Math.sin(this.tick * 0.12 + e.phase) * 14, 42, 120);
          else if (e.kind === 'saucer') {
            e.y = clamp(e.by + Math.cos(this.tick * 0.08 + e.phase) * 10, 44, 118);
            if (--e.fire <= 0 && e.x < LCD.w - 8 && e.x > 40) {
              this.ebullets.push({ x: e.x, y: e.y + 4, vx: -2.2, vy: clamp((this.ship.y - e.y) * 0.025, -0.9, 0.9) });
              e.fire = 48;
            }
          } else if (e.kind === 'dive') {
            e.y = clamp(e.y + (e.x < 105 ? (this.ship.y > e.y ? 0.6 : -0.6) : 0), 42, 122);
          } else if (e.kind === 'turret') {
            if (--e.fire <= 0 && e.x < LCD.w - 10 && e.x > 30) {
              this.ebullets.push({ x: e.x + 4, y: e.y, vx: -1.6, vy: -1.2 });
              e.fire = 42;
            }
          }
          if (e.x < -18) this.enemies.splice(i, 1);
        }

        // Update Big Core boss
        if (this.boss) {
          const b = this.boss;
          if (b.hit > 0) b.hit--;
          if (b.dying > 0) {
            if (b.dying % 5 === 0) this.addBoom(b.x + Math.floor(rand() * 24), b.y + Math.floor(rand() * 12));
            if (--b.dying === 0) { this.caps.push({ x: b.x + 8, y: b.y + 4, t: 0 }); this.boss = null; }
          } else {
            if (b.x > 114) b.x -= 1.8;
            else {
              b.y += b.vy;
              if (b.y < 44 || b.y > 112) b.vy = -b.vy;
              if (--b.fire <= 0) {
                this.ebullets.push({ x: b.x, y: b.y + 3, vx: -2.4, vy: -0.25 });
                this.ebullets.push({ x: b.x, y: b.y + 13, vx: -2.4, vy: 0.25 });
                b.fire = 34;
              }
            }
          }
        }

        // Enemy bullets, power capsules & explosions
        for (let i = this.ebullets.length - 1; i >= 0; i--) {
          const b = this.ebullets[i];
          b.x += b.vx; b.y += b.vy;
          if (b.x < -6 || b.y < 32 || b.y > LCD.h) this.ebullets.splice(i, 1);
        }
        for (let i = this.caps.length - 1; i >= 0; i--) {
          const c = this.caps[i];
          c.x -= 0.7; c.t++;
          if (Math.abs(c.x - this.ship.x) < 14 && Math.abs(c.y - this.ship.y) < 12) {
            this.powerMeter = (this.powerMeter + 1) % 5;
            this.weapon = (this.weapon % 3) + 1;
            this.caps.splice(i, 1);
          } else if (c.x < -10) this.caps.splice(i, 1);
        }
        for (let i = this.booms.length - 1; i >= 0; i--) if (++this.booms[i].t >= 12) this.booms.splice(i, 1);
      },
    };
    // Pre-populate history & an active squadron so frame 1 looks thrilling immediately
    for (let i = 0; i < 22; i++) sg.hist.push({ x: 30 - (21 - i) * 0.4, y: 86 + Math.sin(i * 0.25) * 3 });
    sg.spawnWave();
    for (const e of sg.enemies) e.x -= 48;
    return sg;
  }

  function drawShooterGame(g, sheet, art, fb, sg) {
    g.fillStyle = SHADE_CSS[0]; g.fillRect(0, 32, LCD.w, LCD.h - 32);
    // 2-layer parallax starfield
    for (const st of sg.stars) {
      g.fillStyle = SHADE_CSS[st.sh];
      g.fillRect(Math.round(st.x), Math.round(st.y), st.sp > 1 ? 2 : 1, 1);
    }
    // Rocky cavern ceiling & floor terrain
    const sc = Math.round(sg.scroll);
    for (let i = 0; i < sg.ceil.length; i++) {
      const tx = i * 8 - sc;
      if (tx < -8 || tx > LCD.w) continue;
      for (let r = 0; r < sg.ceil[i]; r++) spriteBlit(g, sheet, art, fb, (r + i) & 1 ? 's-rock-0' : 's-rock-1', tx, 32 + r * 8, false);
      if (sg.ceil[i] > 0 && (i % 5 === 2)) spriteBlit(g, sheet, art, fb, 's-stal-top', tx, 32 + sg.ceil[i] * 8, false);
      for (let r = 0; r < sg.floor[i]; r++) {
        const ty = LCD.h - 7 - (r + 1) * 8;
        spriteBlit(g, sheet, art, fb, r === sg.floor[i] - 1 ? 's-rock-top' : 's-rock-0', tx, ty, false);
      }
    }
    // Power capsules
    for (const c of sg.caps) spriteBlit(g, sheet, art, fb, (Math.floor(c.t / 4) & 1) ? 's-cap-0' : 's-cap-1', c.x, c.y, false);
    // Player shots / lasers
    for (const s of sg.shots) {
      if (s.laser) {
        spriteBlit(g, sheet, art, fb, 's-laser', s.x, s.y - 2, false);
        spriteBlit(g, sheet, art, fb, 's-laser', s.x + 8, s.y - 2, false);
      } else {
        g.fillStyle = SHADE_CSS[3]; g.fillRect(Math.round(s.x), Math.round(s.y), 6, 2);
        g.fillStyle = SHADE_CSS[1]; g.fillRect(Math.round(s.x) - 2, Math.round(s.y), 2, 2);
      }
    }
    // Enemies & Big Core boss
    for (const e of sg.enemies) {
      if (e.kind === 'saucer') spriteBlit(g, sheet, art, fb, (Math.floor(sg.tick / 6) & 1) ? 's-saucer-0' : 's-saucer-1', e.x, e.y, false);
      else if (e.kind === 'turret') spriteBlit(g, sheet, art, fb, 's-turret', e.x, e.y, false);
      else spriteBlit(g, sheet, art, fb, e.kind === 'dive' ? 's-en-b' : 's-en-a', e.x, e.y, false);
    }
    if (sg.boss) {
      const b = sg.boss;
      if (!(b.hit > 0 && (b.hit & 1))) spriteBlit(g, sheet, art, fb, 's-boss', b.x, b.y, false);
      spriteBlit(g, sheet, art, fb, 's-core', b.x + 8, b.y + 4, false);
      // Classic shield barrier wafers protecting the Big Core + Boss HP gauge
      const wafers = Math.ceil((b.hp / b.maxHp) * 4);
      g.fillStyle = SHADE_CSS[3];
      for (let w = 0; w < wafers; w++) g.fillRect(Math.round(b.x) + 1 + w * 2, Math.round(b.y) + 5, 1, 6);
      if (!b.dying) {
        const bw = 28, fill = Math.max(1, Math.round((b.hp / b.maxHp) * bw));
        g.fillStyle = SHADE_CSS[3]; g.fillRect(Math.round(b.x) + 2, Math.round(b.y) - 5, bw + 2, 4);
        g.fillStyle = SHADE_CSS[0]; g.fillRect(Math.round(b.x) + 3, Math.round(b.y) - 4, bw, 2);
        g.fillStyle = SHADE_CSS[2]; g.fillRect(Math.round(b.x) + 3, Math.round(b.y) - 4, fill, 2);
      }
    }
    // Trailing 2 Options & starfighter + nose shield arc + thruster flame
    const optFrame = (Math.floor(sg.tick / 4) & 1) ? 's-opt-0' : 's-opt-1';
    const opt1 = sg.hist[Math.max(0, sg.hist.length - 10)] || sg.ship;
    const opt2 = sg.hist[Math.max(0, sg.hist.length - 20)] || sg.ship;
    spriteBlit(g, sheet, art, fb, optFrame, opt2.x - 10, opt2.y, false);
    spriteBlit(g, sheet, art, fb, optFrame, opt1.x - 6, opt1.y, false);
    spriteBlit(g, sheet, art, fb, 's-ship', sg.ship.x, sg.ship.y, false);
    if (sg.powerMeter >= 3 || sg.superLaser > 0) {
      // Iconic nose force-field shield arc
      const shx = Math.round(sg.ship.x) + 16, shy = Math.round(sg.ship.y);
      g.fillStyle = (sg.tick & 2) ? SHADE_CSS[2] : SHADE_CSS[3];
      g.fillRect(shx, shy + 1, 1, 7); g.fillRect(shx - 1, shy, 1, 2); g.fillRect(shx - 1, shy + 7, 1, 2);
    }
    g.fillStyle = (sg.tick & 2) ? SHADE_CSS[3] : SHADE_CSS[2];
    g.fillRect(Math.round(sg.ship.x) - 3 - (sg.tick & 1), Math.round(sg.ship.y) + 3, 3 + (sg.tick & 1), 3);
    // Enemy bullets & multi-frame pixel explosions
    for (const b of sg.ebullets) spriteBlit(g, sheet, art, fb, 's-shot', b.x - 3, b.y - 3, false);
    for (const ex of sg.booms) spriteBlit(g, sheet, art, fb, 's-boom-' + Math.min(2, Math.floor(ex.t / 4)), ex.x, ex.y, false);
    // Authentic 7px bottom weapon power-up bar with legible DMG labels
    g.fillStyle = SHADE_CSS[3]; g.fillRect(0, LCD.h - 7, LCD.w, 7);
    const slots = ['SPD', 'MSL', 'DBL', 'LSR', 'OPT'];
    for (let i = 0; i < 5; i++) {
      const sx = 2 + i * 31, active = i === sg.powerMeter;
      g.fillStyle = SHADE_CSS[active ? 0 : 2]; g.fillRect(sx, LCD.h - 6, 29, 5);
      drawMini(g, slots[i], sx + 7, LCD.h - 6, SHADE_CSS[active ? 3 : 0], 1);
    }
  }

  /* ---- Cartridge 3: Island Quest (3 connected island rooms, slide-scroll transitions, bushes, sword, shield, scouts & rock-spitters) */

  // 10 x 7 tile rooms (16x16 tiles = 160x112): '.' grass, 'W' wall, 'B' cuttable bush, 'F' flower, 'O' owl, 'C' chest, 'P' palm, '~' water, 'H' hedge, 'S' stump, '=' bridge, 'L' lily
  const QUEST_ROOMS = [
    {
      name: 'meadow',
      grid: [
        'WWWF..FWWW',
        'W..B..B..W',
        'W.O....C..',
        '...BB.....',
        'W..B...F..',
        'W.F...BB.W',
        'WWWWWWWWWW',
      ],
      enemies: [{ kind: 'octo', x: 108, y: 52 }, { kind: 'mob', x: 76, y: 92 }],
    },
    {
      name: 'shore',
      grid: [
        'WW......WW',
        'W..B.P.B.W',
        '...F......',
        '..P..B..F.',
        'W.B.......',
        '~~~~~~~~~~',
        '~~~~~~~~~~',
      ],
      enemies: [{ kind: 'spiny', x: 64, y: 68 }, { kind: 'octo', x: 118, y: 80 }],
    },
    {
      name: 'woods',
      grid: [
        'HHHHHHHHHH',
        'H.S..B..SH',
        '..B..=..B.',
        'H..LL=LL.H',
        'H.B..=..F.',
        'H...S.B..H',
        'HHHHHHHHHH',
      ],
      enemies: [{ kind: 'mob', x: 42, y: 52 }, { kind: 'mob', x: 112, y: 88 }],
    },
  ];
  const QUEST_SOLID = new Set(['W', 'B', 'O', 'C', 'P', '~', 'H', 'S', 'L']);

  function createQuestGame(seed) {
    const rand = seeded(seed || 303);
    const makeRoom = (idx) => {
      const def = QUEST_ROOMS[idx];
      return {
        idx,
        name: def.name,
        tiles: def.grid.map((r) => Array.from(r)),
        enemies: def.enemies.map((e, i) => ({ kind: e.kind, x: e.x, y: e.y, dir: i & 1 ? 'left' : 'down', cd: 20 + i * 16, hp: 2, hurt: 0, fire: 45 + i * 25 })),
      };
    };
    const qg = {
      roomIdx: 0,
      room: makeRoom(0),
      prevRoom: null,
      scroll: null, // { dir: 1|-1, t: 0..16 }
      hero: { x: 40, y: 68, dir: 'right', anim: 0, slash: 0, spin: 0 },
      drops: [],
      rocks: [],
      sparks: [],
      leaves: [],
      rupees: 12,
      stayTicks: 0,
      tick: 0,
      ai: { dir: 'none', a: false, b: false },
      tileAt(room, px, py) {
        const c = Math.floor(px / 16), r = Math.floor((py - 32) / 16);
        if (r < 0 || r >= 7 || c < 0 || c >= 10) return '.';
        return room.tiles[r][c];
      },
      walkable(room, x, y) {
        for (const [ox, oy] of [[3, 6], [12, 6], [3, 14], [12, 14]]) {
          if (QUEST_SOLID.has(this.tileAt(room, x + ox, y + oy))) return false;
        }
        return true;
      },
      cutAt(cx, cy) {
        const c = Math.floor(cx / 16), r = Math.floor((cy - 32) / 16);
        if (r >= 0 && r < 7 && c >= 0 && c < 10 && this.room.tiles[r][c] === 'B') {
          this.room.tiles[r][c] = '.';
          const bx = c * 16 + 4, by = 32 + r * 16 + 4;
          this.sparks.push({ x: bx - 4, y: by - 4, t: 10 });
          for (let k = 0; k < 3; k++) this.leaves.push({ x: bx, y: by, vx: (k - 1) * 1.1, vy: -1.4 - k * 0.25, t: 14 });
          if (rand() < 0.72) this.drops.push({ kind: rand() < 0.7 ? 'rupee' : 'heart', x: bx, y: by, vy: -2.2, t: 140 });
        }
        for (let i = this.room.enemies.length - 1; i >= 0; i--) {
          const e = this.room.enemies[i];
          if (e.hurt === 0 && Math.hypot((e.x + 8) - cx, (e.y + 8) - cy) < 16) {
            e.hp--; e.hurt = 12;
            this.sparks.push({ x: e.x, y: e.y, t: 10 });
            if (e.hp <= 0) {
              this.drops.push({ kind: rand() < 0.65 ? 'rupee' : 'heart', x: e.x + 4, y: e.y + 4, vy: -2.0, t: 160 });
              this.room.enemies.splice(i, 1);
            }
          }
        }
      },
      special() {
        this.hero.spin = 16;
        this.ai.b = true;
        for (const [dx, dy] of [[0, -14], [14, 0], [0, 14], [-14, 0], [10, -10], [-10, 10]]) {
          this.cutAt(this.hero.x + 8 + dx, this.hero.y + 8 + dy);
        }
      },
      startScroll(dir) {
        this.prevRoom = this.room;
        this.roomIdx = (this.roomIdx + (dir > 0 ? 1 : QUEST_ROOMS.length - 1)) % QUEST_ROOMS.length;
        this.room = makeRoom(this.roomIdx);
        this.scroll = { dir, t: 0 };
        this.drops = []; this.rocks = []; this.leaves = []; this.sparks = [];
        this.stayTicks = 0;
      },
      aHold: 0,
      bHold: 0,
      step() {
        this.tick++;
        if (this.aHold > 0) this.aHold--;
        if (this.bHold > 0) this.bHold--;
        this.ai = { dir: 'none', a: this.aHold > 0, b: this.bHold > 0 };
        if (this.scroll) {
          this.scroll.t++;
          if (this.scroll.t >= 16) {
            this.hero.x = this.scroll.dir > 0 ? 8 : 136;
            this.hero.y = 66;
            this.prevRoom = null;
            this.scroll = null;
          }
          return;
        }
        this.stayTicks++;
        const h = this.hero;
        if (h.spin > 0) {
          h.spin--; this.ai.b = true;
          const dirs = ['down', 'left', 'up', 'right'];
          h.dir = dirs[Math.floor((16 - h.spin) / 4) % 4];
          if (h.spin % 4 === 0) this.cutAt(h.x + 8 + (h.dir === 'right' ? 14 : h.dir === 'left' ? -14 : 0), h.y + 8 + (h.dir === 'down' ? 14 : h.dir === 'up' ? -14 : 0));
        } else if (h.slash > 0) {
          h.slash--; this.ai.a = true;
          if (h.slash === 6) this.cutAt(h.x + 8 + (h.dir === 'right' ? 14 : h.dir === 'left' ? -14 : 0), h.y + 8 + (h.dir === 'down' ? 14 : h.dir === 'up' ? -14 : 0));
        } else {
          // Explorer & combat AI target selection: drops -> enemies -> bushes -> room exit
          let tx = 148, ty = 66, wantSlash = false;
          if (this.drops.length) {
            tx = this.drops[0].x - 4; ty = this.drops[0].y - 4;
          } else if (this.room.enemies.length && this.stayTicks < 210) {
            let near = this.room.enemies[0], bestD = 1e9;
            for (const e of this.room.enemies) { const d = Math.hypot(e.x - h.x, e.y - h.y); if (d < bestD) { bestD = d; near = e; } }
            tx = near.x; ty = near.y;
            if (bestD < 22) wantSlash = true;
          } else if (this.stayTicks < 175) {
            let bestB = null, bestD = 1e9;
            for (let r = 0; r < 7; r++) for (let c = 0; c < 10; c++) {
              if (this.room.tiles[r][c] !== 'B') continue;
              const bx = c * 16, by = 32 + r * 16, d = Math.hypot(bx - h.x, by - h.y);
              if (d < bestD) { bestD = d; bestB = { x: bx, y: by }; }
            }
            if (bestB) { tx = bestB.x; ty = bestB.y; if (bestD < 22) wantSlash = true; }
          }
          const dx = tx - h.x, dy = ty - h.y;
          if (wantSlash) {
            h.dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up');
            h.slash = 10;
            this.ai.a = true;
          } else {
            const sp = 1.25;
            const tryOrder = Math.abs(dx) >= Math.abs(dy)
              ? [[dx >= 0 ? sp : -sp, 0, dx >= 0 ? 'right' : 'left'], [0, dy >= 0 ? sp : -sp, dy >= 0 ? 'down' : 'up'], [0, dy >= 0 ? -sp : sp, dy >= 0 ? 'up' : 'down']]
              : [[0, dy >= 0 ? sp : -sp, dy >= 0 ? 'down' : 'up'], [dx >= 0 ? sp : -sp, 0, dx >= 0 ? 'right' : 'left'], [dx >= 0 ? -sp : sp, 0, dx >= 0 ? 'left' : 'right']];
            for (const [mx, my, md] of tryOrder) {
              const nx = h.x + mx, ny = h.y + my;
              if (nx > 142 && this.stayTicks > 150) { this.startScroll(1); return; }
              if (nx >= 2 && nx <= 142 && ny >= 34 && ny <= 126 && this.walkable(this.room, nx, ny)) {
                h.x = nx; h.y = ny; h.dir = md; h.anim++; this.ai.dir = md;
                break;
              }
            }
            // If stuck in a corner while heading to exit, slide cleanly toward corridor y=66
            if (this.ai.dir === 'none' && this.stayTicks > 190) this.startScroll(1);
          }
        }

        // Update foes & hurled rocks (shield blocks incoming rocks!)
        for (const e of this.room.enemies) {
          if (e.hurt > 0) e.hurt--;
          if (--e.cd <= 0) {
            e.dir = ['up', 'down', 'left', 'right'][Math.floor(rand() * 4)];
            e.cd = 28 + Math.floor(rand() * 28);
          }
          const es = e.kind === 'spiny' ? 0.5 : 0.7;
          const mx = e.dir === 'right' ? es : e.dir === 'left' ? -es : 0;
          const my = e.dir === 'down' ? es : e.dir === 'up' ? -es : 0;
          if (e.x + mx > 8 && e.x + mx < 136 && e.y + my > 38 && e.y + my < 118 && this.walkable(this.room, e.x + mx, e.y + my)) {
            e.x += mx; e.y += my;
          } else e.cd = 0;
          if (e.kind === 'octo' && --e.fire <= 0) {
            const rdx = h.x - e.x, rdy = h.y - e.y;
            const len = Math.max(1, Math.hypot(rdx, rdy));
            this.rocks.push({ x: e.x + 6, y: e.y + 6, vx: (rdx / len) * 1.9, vy: (rdy / len) * 1.9, deflected: false });
            e.fire = 66 + Math.floor(rand() * 34);
          }
        }
        for (let i = this.rocks.length - 1; i >= 0; i--) {
          const rk = this.rocks[i];
          rk.x += rk.vx; rk.y += rk.vy;
          if (!rk.deflected && Math.hypot(rk.x - (h.x + 8), rk.y - (h.y + 8)) < 11) {
            // Shield clinks the hurled rock away!
            rk.vx = -rk.vx * 1.2; rk.vy = -rk.vy * 1.2 - 0.8; rk.deflected = true;
            this.sparks.push({ x: rk.x - 6, y: rk.y - 6, t: 8 });
          } else if (rk.x < -8 || rk.x > LCD.w + 8 || rk.y < 32 || rk.y > LCD.h + 8) this.rocks.splice(i, 1);
        }
        for (let i = this.drops.length - 1; i >= 0; i--) {
          const d = this.drops[i];
          if (d.vy < 0 || d.t > 125) { d.y += d.vy; d.vy = Math.min(0, d.vy + 0.35); }
          if (Math.hypot(d.x - (h.x + 8), d.y - (h.y + 8)) < 12) { this.rupees++; this.drops.splice(i, 1); }
          else if (--d.t <= 0) this.drops.splice(i, 1);
        }
        for (let i = this.sparks.length - 1; i >= 0; i--) if (--this.sparks[i].t <= 0) this.sparks.splice(i, 1);
        for (let i = this.leaves.length - 1; i >= 0; i--) {
          const lf = this.leaves[i]; lf.x += lf.vx; lf.y += lf.vy; lf.vy += 0.18;
          if (--lf.t <= 0) this.leaves.splice(i, 1);
        }
      },
    };
    return qg;
  }

  function drawQuestRoom(g, sheet, art, fb, room, ox, tick) {
    // Ground texture (grass tufts in meadow/woods, pebbles in shore)
    g.fillStyle = SHADE_CSS[0]; g.fillRect(ox, 32, LCD.w, LCD.h - 32);
    const wave = (Math.floor(tick / 12) & 1);
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 10; c++) {
        const ch = room.tiles[r][c], tx = ox + c * 16, ty = 32 + r * 16;
        if (ch === '.') {
          if (((r * 7 + c * 13) % 5) === 0) spriteBlit(g, sheet, art, fb, room.name === 'shore' ? 'q-pebble' : 'q-tuft', tx + 4, ty + 4, false);
        } else if (ch === 'W') spriteBlit(g, sheet, art, fb, 'q-wall', tx, ty, false);
        else if (ch === 'B') spriteBlit(g, sheet, art, fb, 'q-bush', tx, ty, false);
        else if (ch === 'O') spriteBlit(g, sheet, art, fb, 'q-owl', tx, ty, false);
        else if (ch === 'C') spriteBlit(g, sheet, art, fb, 'q-chest', tx, ty, false);
        else if (ch === 'H') spriteBlit(g, sheet, art, fb, 'q-hedge', tx, ty, false);
        else if (ch === 'S') spriteBlit(g, sheet, art, fb, 'q-stump', tx, ty, false);
        else if (ch === '=') spriteBlit(g, sheet, art, fb, 'q-bridge', tx, ty, false);
        else if (ch === 'L') spriteBlit(g, sheet, art, fb, 'q-lily', tx, ty, false);
        else if (ch === 'F') {
          spriteBlit(g, sheet, art, fb, wave ? 'q-flower-1' : 'q-flower-0', tx, ty + 4, false);
        } else if (ch === '~') {
          spriteBlit(g, sheet, art, fb, wave ? 'q-water-1' : 'q-water-0', tx, ty, false);
          spriteBlit(g, sheet, art, fb, wave ? 'q-water-0' : 'q-water-1', tx, ty + 8, false);
        } else if (ch === 'P') {
          spriteBlit(g, sheet, art, fb, 'q-trunk', tx, ty, false);
          spriteBlit(g, sheet, art, fb, 'q-palm', tx - 8, ty - 14, false);
        }
      }
    }
    if (room.name === 'shore') spriteBlit(g, sheet, art, fb, 'q-shell', ox + 122, 92, false);
  }

  function drawQuestGame(g, sheet, art, fb, qg) {
    if (qg.scroll) {
      const p = qg.scroll.t / 16, off = Math.round(p * LCD.w) * qg.scroll.dir;
      drawQuestRoom(g, sheet, art, fb, qg.prevRoom, -off, qg.tick);
      drawQuestRoom(g, sheet, art, fb, qg.room, LCD.w * qg.scroll.dir - off, qg.tick);
      return;
    }
    drawQuestRoom(g, sheet, art, fb, qg.room, 0, qg.tick);
    for (const d of qg.drops) spriteBlit(g, sheet, art, fb, d.kind === 'heart' ? 'q-heart' : 'q-rupee', d.x, d.y, false);
    for (const e of qg.room.enemies) {
      if (e.hurt > 0 && (e.hurt & 1)) continue;
      const step = (Math.floor(qg.tick / 8) & 1);
      if (e.kind === 'octo') spriteBlit(g, sheet, art, fb, step ? 'q-octo-1' : 'q-octo-0', e.x, e.y, false);
      else if (e.kind === 'spiny') spriteBlit(g, sheet, art, fb, 'q-spiny', e.x, e.y, false);
      else spriteBlit(g, sheet, art, fb, e.dir === 'right' ? (step ? 'q-mob-r1' : 'q-mob-r0') : (step ? 'q-mob-1' : 'q-mob-0'), e.x, e.y, false);
    }
    const h = qg.hero, step = (Math.floor(h.anim / 6) & 1);
    const slashing = h.slash > 0 || h.spin > 0;
    const hFrame = slashing ? ('q-slash-' + h.dir[0]) : ('q-' + h.dir + '-' + step);
    // Fallback if directional slash/right frame not in fallback dictionary
    if (!spriteBlit(g, sheet, art, fb, hFrame, h.x, h.y, false)) {
      spriteBlit(g, sheet, art, fb, h.dir === 'up' ? 'q-up-0' : (h.dir === 'left' || h.dir === 'right') ? 'q-left-0' : 'q-down-0', h.x, h.y, h.dir === 'right');
    }
    if (slashing) {
      const sw = h.dir === 'up' ? ['q-sw-u', h.x + 4, h.y - 8] : h.dir === 'down' ? ['q-sw-d', h.x + 4, h.y + 15]
        : h.dir === 'left' ? ['q-sw-l', h.x - 8, h.y + 5] : ['q-sw-r', h.x + 15, h.y + 5];
      spriteBlit(g, sheet, art, fb, sw[0], sw[1], sw[2], false);
      if (h.spin > 0) {
        spriteBlit(g, sheet, art, fb, 'q-sw-diag', h.x + (h.dir === 'right' ? 12 : -6), h.y + (h.dir === 'down' ? 12 : -6), false);
        // Crisp 360-degree spin-attack slash ring particles
        g.fillStyle = SHADE_CSS[3];
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2 + qg.tick * 0.45;
          g.fillRect(Math.round(h.x + 8 + Math.cos(ang) * 14), Math.round(h.y + 8 + Math.sin(ang) * 14), 2, 2);
        }
      }
    }
    for (const rk of qg.rocks) spriteBlit(g, sheet, art, fb, 'q-rock', rk.x - 3, rk.y - 3, false);
    for (const lf of qg.leaves) spriteBlit(g, sheet, art, fb, 'q-leaf', lf.x, lf.y, false);
    for (const sp of qg.sparks) spriteBlit(g, sheet, art, fb, 'q-spark', sp.x, sp.y, false);
    // Compact DMG Rupee badge in bottom-right corner of the overworld playfield
    const rtxt = String(qg.rupees);
    const rw = 12 + miniWidth(rtxt, 1);
    g.fillStyle = SHADE_CSS[3]; g.fillRect(LCD.w - rw - 3, LCD.h - 11, rw + 2, 10);
    g.fillStyle = SHADE_CSS[0]; g.fillRect(LCD.w - rw - 2, LCD.h - 10, rw, 8);
    spriteBlit(g, sheet, art, fb, 'q-rupee', LCD.w - rw - 1, LCD.h - 10, false);
    drawMini(g, rtxt, LCD.w - miniWidth(rtxt, 1) - 3, LCD.h - 8, SHADE_CSS[3], 1);
  }

  /* ---- Cartridge 4: Bunny Land (3 iconic zones: Tree, Space low-G, Pumpkin; Bunny Ears glide, enemies, blocks & bell) */

  function createBunnyGame(seed) {
    const rand = seeded(seed || 404);
    const bg = {
      zone: 0, // 0=Tree, 1=Space, 2=Pumpkin
      cam: 0,
      tick: 0,
      hero: { x: 34, y: 128, vy: 0, onGround: true, bunny: true, flutter: 0, anim: 0, jumpCd: 0 },
      pits: [],
      blocks: [],
      pipes: [],
      coins: [],
      enemies: [],
      items: [],
      plats: [],
      bell: { x: 320, rung: 0 },
      pops: [],
      nextX: 110,
      aHold: 0,
      ai: { dir: 'right', a: false, b: false },
      enterZone(z) {
        this.zone = z;
        this.bell = { x: this.cam + LCD.w + 90, rung: 0 };
        const ax = this.cam + LCD.w - 28;
        if (z === 1) {
          this.plats.push({ x: ax - 18, y: 92, w: 32 });
          this.coins.push({ x: ax - 10, y: 76, got: false }, { x: ax, y: 76, got: false });
          this.enemies.push({ kind: 'spiny', x: ax + 12, y: 128, vx: -0.65, alive: true, shy: false, phase: 0 });
        } else if (z === 2) {
          this.enemies.push({ kind: 'boo', x: ax - 6, y: 88, vx: -0.5, alive: true, shy: false, phase: 0.4 });
          this.enemies.push({ kind: 'boo', x: ax + 34, y: 100, vx: -0.55, alive: true, shy: false, phase: 2.1 });
        } else {
          this.items.push({ kind: 'carrot', x: ax - 10, y: 96, vx: 0.25, got: false });
          this.enemies.push({ kind: 'bee', x: ax + 16, y: 90, vx: -0.7, alive: true, shy: false, phase: 1.0 });
        }
      },
      spawnChunk() {
        const x = this.nextX;
        const r = rand();
        if (r < 0.28) {
          const pw = 24 + (rand() < 0.5 ? 12 : 0);
          this.pits.push({ x, w: pw });
          for (let k = 0; k < 3; k++) this.coins.push({ x: x + 4 + k * 10, y: 82 - (k === 1 ? 6 : 0), got: false });
          this.nextX = x + pw + 48;
        } else if (r < 0.62) {
          this.blocks.push({ x: x + 16, y: 86, hit: 0, used: false, carrot: rand() < 0.5 });
          this.plats.push({ x: x + 36, y: 96, w: 32 });
          this.coins.push({ x: x + 42, y: 82, got: false }, { x: x + 54, y: 82, got: false });
          const ekind = this.zone === 2 ? 'boo' : this.zone === 1 ? 'spiny' : (rand() < 0.55 ? 'foe' : 'bee');
          this.enemies.push({ kind: ekind, x: x + 34, y: ekind === 'boo' || ekind === 'bee' ? 92 : 128, vx: ekind === 'boo' ? -0.55 : -0.65, alive: true, shy: false, phase: rand() * 6 });
          this.nextX = x + 78;
        } else {
          this.pipes.push({ x: x + 10, y: 112 });
          this.coins.push({ x: x + 14, y: 92, got: false });
          const ekind = this.zone === 2 ? 'boo' : this.zone === 1 ? 'spiny' : 'foe';
          this.enemies.push({ kind: ekind, x: x + 46, y: ekind === 'boo' ? 94 : 128, vx: -0.6, alive: true, shy: false, phase: rand() * 6 });
          this.nextX = x + 74;
        }
      },
      special() {
        this.hero.bunny = true;
        this.hero.vy = this.zone === 1 ? -3.4 : -4.4;
        this.hero.onGround = false;
        this.hero.flutter = 34;
        this.pops.push({ x: this.hero.x, y: this.hero.y - 24, t: 18 });
        this.ai.b = true;
      },
      step() {
        this.tick++;
        if (this.aHold > 0) this.aHold--;
        this.ai = { dir: 'right', a: this.aHold > 0, b: false };
        const h = this.hero;
        // Cycle Tree -> Space -> Pumpkin zones smoothly every 360 ticks
        const nextZone = Math.floor(this.tick / 360) % 3;
        if (nextZone !== this.zone) this.enterZone(nextZone);
        while (this.nextX < this.cam + LCD.w + 90) this.spawnChunk();

        // Advance hero & camera smoothly
        const speed = this.zone === 1 ? 1.15 : 1.35;
        h.x += speed;
        this.cam = h.x - 36;
        if (h.onGround) h.anim++;

        // Smart platformer AI: look ahead for pits, pipes, enemies, ? blocks, elevated platforms & bell
        const overPit = (wx) => this.pits.some((pt) => wx >= pt.x - 4 && wx <= pt.x + pt.w + 2);
        const nearPipe = this.pipes.some((pp) => pp.x > h.x && pp.x - h.x < 26);
        const nearEnemy = this.enemies.some((e) => e.alive && e.x > h.x - 2 && e.x - h.x < 32 && e.y > 100);
        const nearBlock = this.blocks.some((b) => !b.used && b.x > h.x && b.x - h.x < 22);
        const nearPlat = this.plats.some((pl) => pl.x > h.x && pl.x - h.x < 24);
        const nearPit = overPit(h.x + 12);
        if (h.jumpCd > 0) h.jumpCd--;
        if (h.onGround && h.jumpCd === 0 && (nearPit || nearPipe || nearEnemy || nearBlock || nearPlat)) {
          h.vy = this.zone === 1 ? -3.3 : -4.4;
          h.onGround = false;
          h.jumpCd = 10;
          this.aHold = 5; this.ai.a = true;
        }
        // Bunny Ears fluttering descent when falling over a pit or long jump!
        const grav = this.zone === 1 ? 0.12 : 0.26;
        if (!h.onGround && h.vy > 0 && (h.bunny && (overPit(h.x + 8) || h.flutter > 0))) {
          h.vy = Math.min(h.vy + grav * 0.35, 0.72);
          h.flutter = Math.max(0, h.flutter - 1);
          if ((this.tick & 2) === 0) { this.aHold = 2; this.ai.a = true; }
        } else {
          h.vy = Math.min(h.vy + grav, 4.2);
        }
        h.y += h.vy;

        // Elevated platform & pipe top landing + solid ground landing
        let landed = false;
        for (const pl of this.plats) {
          if (h.x + 10 > pl.x && h.x < pl.x + pl.w && h.vy >= 0 && h.y >= pl.y && h.y <= pl.y + 8) {
            h.y = pl.y; h.vy = 0; h.onGround = true; landed = true; break;
          }
        }
        if (!landed) {
          for (const pp of this.pipes) {
            if (h.x + 10 > pp.x && h.x < pp.x + 16 && h.vy >= 0 && h.y >= pp.y && h.y <= pp.y + 8) {
              h.y = pp.y; h.vy = 0; h.onGround = true; landed = true; break;
            }
          }
        }
        if (!landed && h.y >= 128) {
          if (overPit(h.x + 4) && h.y < 134) {
            // Emergency flutter boost out of pit so demo never dies
            h.vy = -3.4; h.flutter = 14; h.onGround = false; this.ai.a = true;
          } else {
            h.y = 128; h.vy = 0; h.onGround = true;
          }
        }

        // Bump ? blocks from below -> spawn Super Carrot or coin pop
        for (const b of this.blocks) {
          if (b.hit > 0) b.hit--;
          if (!b.used && h.vy < 0 && Math.abs((h.x + 6) - (b.x + 8)) < 14 && h.y - 22 <= b.y + 16 && h.y - 22 >= b.y) {
            b.used = true; b.hit = 8; h.vy = 0.4;
            if (b.carrot) this.items.push({ kind: 'carrot', x: b.x, y: b.y - 16, vx: 0.45, got: false });
            else this.pops.push({ x: b.x + 4, y: b.y - 8, t: 18 });
          }
        }
        // Collect coins, carrots & ring checkpoint bell
        for (const c of this.coins) if (!c.got && Math.hypot(c.x - (h.x + 8), c.y - (h.y - 12)) < 14) { c.got = true; this.pops.push({ x: c.x, y: c.y - 6, t: 14 }); }
        for (const it of this.items) {
          if (it.got) continue;
          it.x += it.vx;
          if (Math.hypot(it.x - h.x, it.y - (h.y - 16)) < 16) { it.got = true; h.bunny = true; this.pops.push({ x: it.x, y: it.y - 8, t: 18 }); }
        }
        if (this.bell && !this.bell.rung && Math.abs(h.x - this.bell.x) < 16 && h.y < 118) {
          this.bell.rung = 18;
          this.pops.push({ x: this.bell.x, y: 74, t: 22 });
        }
        if (this.bell && this.bell.rung > 1) this.bell.rung--;

        // Update enemies & stomp checks
        for (const e of this.enemies) {
          if (!e.alive) continue;
          e.x += e.vx;
          if (e.kind === 'bee' || e.kind === 'boo') e.y = 94 + Math.sin(this.tick * 0.1 + e.phase) * 10;
          if (e.kind === 'boo') e.shy = h.x > e.x + 6;
          if (Math.abs((h.x + 8) - (e.x + 8)) < 12 && Math.abs((h.y - 10) - (e.y - 8)) < 13) {
            if (e.kind !== 'boo') { e.alive = false; h.vy = -3.2; h.onGround = false; this.pops.push({ x: e.x, y: e.y - 12, t: 16 }); }
          }
        }
        // Prune behind camera
        const minX = this.cam - 48;
        this.pits = this.pits.filter((p) => p.x + p.w > minX);
        this.plats = this.plats.filter((p) => p.x + p.w > minX);
        this.blocks = this.blocks.filter((b) => b.x > minX);
        this.pipes = this.pipes.filter((p) => p.x > minX);
        this.coins = this.coins.filter((c) => !c.got && c.x > minX);
        this.enemies = this.enemies.filter((e) => e.alive && e.x > minX);
        this.items = this.items.filter((it) => !it.got && it.x > minX);
        for (let i = this.pops.length - 1; i >= 0; i--) { this.pops[i].y -= 0.7; if (--this.pops[i].t <= 0) this.pops.splice(i, 1); }
      },
    };
    for (let i = 0; i < 4; i++) bg.spawnChunk();
    return bg;
  }

  function drawBunnyGame(g, sheet, art, fb, bg) {
    const cam = Math.round(bg.cam);
    g.fillStyle = SHADE_CSS[0]; g.fillRect(0, 32, LCD.w, LCD.h - 32);
    // Zone-specific parallax background scenery
    if (bg.zone === 0) {
      // Tree Zone: floating clouds & giant background mushrooms
      g.fillStyle = SHADE_CSS[1];
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 54 - Math.floor(cam * 0.35)) % (LCD.w + 32) + (LCD.w + 32)) % (LCD.w + 32) - 24;
        g.fillRect(cx, 44 + (i % 2) * 14, 22, 5); g.fillRect(cx + 4, 41 + (i % 2) * 14, 12, 4);
      }
      for (let i = 0; i < 3; i++) {
        const mx = ((i * 78 - Math.floor(cam * 0.6)) % (LCD.w + 32) + (LCD.w + 32)) % (LCD.w + 32) - 16;
        spriteBlit(g, sheet, art, fb, 'b-tree-mush', mx, 112, false);
      }
    } else if (bg.zone === 1) {
      // Space Zone: twinkling stars + crescent moon + spinning big stars
      g.fillStyle = SHADE_CSS[1]; g.fillRect(0, 32, LCD.w, 96);
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 31 - Math.floor(cam * 0.3)) % LCD.w + LCD.w) % LCD.w;
        const sy = 38 + ((i * 19) % 74);
        g.fillStyle = ((bg.tick + i) & 8) ? SHADE_CSS[0] : SHADE_CSS[2];
        g.fillRect(sx, sy, 2, 2);
      }
      spriteBlit(g, sheet, art, fb, 'b-moon', 124 - (Math.floor(cam * 0.15) % 40), 40, false);
      spriteBlit(g, sheet, art, fb, 'b-star', ((70 - Math.floor(cam * 0.45)) % 180 + 180) % 180 - 16, 60 + Math.round(Math.sin(bg.tick * 0.08) * 5), false);
    } else {
      // Pumpkin Zone: giant Jack-o'-lantern & haunted crescent moon!
      spriteBlit(g, sheet, art, fb, 'b-moon', 128 - (Math.floor(cam * 0.12) % 30), 38, false);
      const px = ((96 - Math.floor(cam * 0.45)) % 200 + 200) % 200 - 32;
      spriteBlit(g, sheet, art, fb, 'b-pumpkin', px, 96, false);
    }
    // Zone-specific ground tiles (Tree mossy grass, Space cratered moon, Pumpkin haunted brick!)
    const gTile = bg.zone === 2 ? 'b-pump-gnd' : bg.zone === 1 ? 'b-space-gnd' : 'b-tree-gnd';
    const startCol = Math.floor(cam / 16) - 1;
    for (let c = startCol; c <= startCol + 12; c++) {
      const wx = c * 16;
      if (bg.pits.some((pt) => wx + 8 >= pt.x && wx + 8 <= pt.x + pt.w)) continue;
      spriteBlit(g, sheet, art, fb, gTile, wx - cam, 128, false);
    }
    // Floating platforms, pipes, ? blocks, checkpoint bell, coins & items
    for (const pl of bg.plats) {
      const px = Math.round(pl.x - cam);
      if (px < -40 || px > LCD.w + 8) continue;
      g.fillStyle = SHADE_CSS[3]; g.fillRect(px, pl.y, pl.w, 6);
      g.fillStyle = SHADE_CSS[bg.zone === 1 ? 0 : 1]; g.fillRect(px + 1, pl.y + 1, pl.w - 2, 3);
      g.fillStyle = SHADE_CSS[2]; for (let k = 8; k < pl.w; k += 8) g.fillRect(px + k, pl.y + 1, 1, 4);
    }
    for (const pp of bg.pipes) spriteBlit(g, sheet, art, fb, 'b-pipe', pp.x - cam, pp.y, false);
    for (const b of bg.blocks) spriteBlit(g, sheet, art, fb, 'b-qblock', b.x - cam, b.y - (b.hit > 0 ? 3 : 0), false);
    if (bg.bell && bg.bell.x - cam > -20 && bg.bell.x - cam < LCD.w + 20) {
      const bx = bg.bell.x - cam + (bg.bell.rung > 1 ? ((bg.bell.rung & 2) ? 1 : -1) : 0);
      g.fillStyle = SHADE_CSS[3]; g.fillRect(bx + 7, 74, 2, 54);
      spriteBlit(g, sheet, art, fb, 'b-bell', bx, 82, false);
    }
    for (const c of bg.coins) spriteBlit(g, sheet, art, fb, 'b-coin', c.x - cam, c.y, false);
    for (const it of bg.items) spriteBlit(g, sheet, art, fb, 'b-carrot', it.x - cam, it.y, false);
    // Enemies
    for (const e of bg.enemies) {
      const ex = e.x - cam;
      if (ex < -20 || ex > LCD.w + 20) continue;
      const step = (Math.floor(bg.tick / 7) & 1);
      if (e.kind === 'foe') spriteBlit(g, sheet, art, fb, step ? 'b-foe-1' : 'b-foe-0', ex, e.y - 16, false);
      else if (e.kind === 'bee') spriteBlit(g, sheet, art, fb, step ? 'b-bee-1' : 'b-bee-0', ex, e.y - 8, false);
      else if (e.kind === 'spiny') spriteBlit(g, sheet, art, fb, 'b-spiny', ex, e.y - 8, false);
      else spriteBlit(g, sheet, art, fb, e.shy ? 'b-boo-1' : 'b-boo-0', ex, e.y - 16, false);
    }
    // Large Hero sprite (Space Suit in Space Zone, Big/Bunny elsewhere), height-aware so feet plant flush in BOTH atlas & fallback!
    const h = bg.hero, hx = h.x - cam;
    let hFrame;
    if (bg.zone === 1 && art && art.frames['b-space-0']) {
      hFrame = h.onGround ? ((Math.floor(h.anim / 5) & 1) ? 'b-space-1' : 'b-space-0') : 'b-space-1';
    } else if (!h.onGround) {
      hFrame = 'b-jump';
    } else {
      hFrame = ['b-stand', 'b-walk-0', 'b-walk-1', 'b-walk-0'][Math.floor(h.anim / 4) % 4];
    }
    const heroH = (art && art.frames[hFrame]) ? art.frames[hFrame][3] : 16;
    const hy = h.y - heroH;
    spriteBlit(g, sheet, art, fb, hFrame, hx, hy, false);
    if (h.bunny && bg.zone !== 1) {
      const flapping = !h.onGround && h.vy > 0 && ((Math.floor(bg.tick / 3) & 1) === 1);
      spriteBlit(g, sheet, art, fb, flapping ? 'b-ears-down' : 'b-ears-up', hx, hy - 6, false);
    }
    for (const pop of bg.pops) spriteBlit(g, sheet, art, fb, 'b-coin', pop.x - cam, pop.y, false);
  }

  /** Classic 0.5 s DMG-01 cartridge title card inside the 160x112 playfield when switching cartridges. */
  function drawCartBanner(g, sheet, art, idx, hasEmu) {
    const titles = (art && art.titles) || DEFAULT_CART_TITLES;
    const title = (titles[idx] || DEFAULT_CART_TITLES[idx] || 'CART').toUpperCase();
    const sub = 'CART ' + (idx + 1) + '/' + CART_COUNT;
    g.fillStyle = SHADE_CSS[0]; g.fillRect(0, 32, LCD.w, LCD.h - 32);
    // Double classic DMG pixel frame
    g.fillStyle = SHADE_CSS[3]; g.fillRect(8, 50, LCD.w - 16, 74);
    g.fillStyle = SHADE_CSS[0]; g.fillRect(10, 52, LCD.w - 20, 70);
    g.fillStyle = SHADE_CSS[2]; g.fillRect(12, 54, LCD.w - 24, 66);
    g.fillStyle = SHADE_CSS[0]; g.fillRect(13, 55, LCD.w - 26, 64);
    // Subtle header ribbon & centered title
    g.fillStyle = SHADE_CSS[1]; g.fillRect(15, 58, LCD.w - 30, 11);
    drawMini(g, sub, Math.round((LCD.w - miniWidth(sub, 1)) / 2), 61, SHADE_CSS[3], 1);
    if (art && sheet && title.length <= 16) {
      drawText(g, sheet, art, title, Math.round((LCD.w - title.length * 8) / 2), 82);
    } else {
      const sc = title.length <= 12 ? 2 : 1;
      drawMini(g, title, Math.round((LCD.w - miniWidth(title, sc)) / 2), sc === 2 ? 80 : 84, SHADE_CSS[3], sc);
    }
    const hint = hasEmu ? 'START:FULL  A:NEXT' : 'B:SPECIAL  A:NEXT';
    drawMini(g, hint, Math.round((LCD.w - miniWidth(hint, 1)) / 2), 104, SHADE_CSS[2], 1);
  }

  /* ==================================================================================================== real DMG-01 hardware emulator bridge & RAM-reading AIs */

  const EMU_BTN = { Right: 0, Left: 1, Up: 2, Down: 3, A: 4, B: 5, Select: 6, Start: 7 };
  const EMU_BLOCKS_SHAPES = [
    [[[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [1, 1], [1, 2]]],
    [[[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [1, 0], [0, 1], [0, 2]], [[0, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [1, 1], [0, 2], [1, 2]]],
    [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]]],
    [[[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]]],
    [[[0, 0], [1, 0], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [0, 2]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [0, 2]]],
    [[[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [1, 1], [1, 2]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [1, 1], [1, 2]]],
    [[[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 1], [0, 2]], [[1, 0], [0, 1], [1, 1], [2, 1]], [[1, 0], [0, 1], [1, 1], [1, 2]]],
  ];
  const EMU_QUEST_WALK = new Set([0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f, 0x44]);
  const EMU_QUEST_HOSTILE = new Set([0x09, 0x0b, 0x0d, 0x0e, 0x0f, 0x10, 0x11, 0x12, 0x14, 0x18, 0x1b, 0x1c, 0x1d, 0x1e, 0x20, 0x21, 0x23, 0x24, 0x25, 0x26, 0x28, 0x2c]);
  const EMU_QUEST_PICKUP = new Set([0x2d, 0x2e, 0x2f, 0x30]);
  const EMU_RUN2_AIR = new Set([0xff, 0x00, 0x20, 0x21, 0x22, 0x23, 0x59, 0x5a, 0x5b, 0x5c, 0x5d, 0x5e, 0x5f, 0x60, 0x61, 0x62, 0x63, 0x68, 0x69, 0x6a, 0x6b, 0x6c, 0x6d, 0x6e, 0x6f]);

  /** Live RAM/VRAM/OAM auto-player factory for each supported DMG-01 cartridge profile. */
  function createEmuAI(profile) {
    if (profile === 'blocks') {
      const st = { targetRot: 0, targetCol: 4, planned: false, lastY: 255, tick: 0, rotWait: 0, moveWait: 0, overTicks: 0 };
      const plan = (vram, type) => {
        const board = new Uint8Array(180);
        for (let r = 0; r < 18; r++) for (let c = 0; c < 10; c++) board[r * 10 + c] = vram[0x1800 + r * 32 + c + 2] !== 0x2f ? 1 : 0;
        let maxBoardH = 0;
        for (let r = 0; r < 18; r++) for (let c = 0; c < 10; c++) if (board[r * 10 + c]) { maxBoardH = Math.max(maxBoardH, 18 - r); break; }
        const wantWell = maxBoardH < 10;
        let best = { rot: 0, col: 3, score: -1e9 };
        const rots = EMU_BLOCKS_SHAPES[type] || EMU_BLOCKS_SHAPES[0];
        for (let rot = 0; rot < 4; rot++) {
          const cells = rots[rot];
          let maxDx = 0, maxDy = 0;
          for (const [dx, dy] of cells) { if (dx > maxDx) maxDx = dx; if (dy > maxDy) maxDy = dy; }
          for (let col = 0; col <= 9 - maxDx; col++) {
            let dropY = 0, blocked = false;
            for (const [dx, dy] of cells) if (board[dy * 10 + col + dx]) { blocked = true; break; }
            if (blocked) continue;
            while (dropY + maxDy + 1 < 18) {
              let hit = false;
              for (const [dx, dy] of cells) if (board[(dropY + 1 + dy) * 10 + col + dx]) { hit = true; break; }
              if (hit) break;
              dropY++;
            }
            const sim = new Uint8Array(board);
            for (const [dx, dy] of cells) sim[(dropY + dy) * 10 + col + dx] = 1;
            const kept = [];
            let cleared = 0;
            for (let r = 0; r < 18; r++) {
              let full = true;
              for (let c = 0; c < 10; c++) if (!sim[r * 10 + c]) { full = false; break; }
              if (full) cleared++; else kept.push(r);
            }
            const after = new Uint8Array(180);
            let dst = 17;
            for (let i = kept.length - 1; i >= 0; i--) {
              const src = kept[i];
              for (let c = 0; c < 10; c++) after[dst * 10 + c] = sim[src * 10 + c];
              dst--;
            }
            const h = new Int32Array(10);
            let holes = 0, agg = 0, maxH = 0, wells = 0;
            for (let c = 0; c < 10; c++) {
              let seen = false;
              for (let r = 0; r < 18; r++) {
                if (after[r * 10 + c]) { if (!seen) { h[c] = 18 - r; seen = true; } }
                else if (seen) holes++;
              }
              agg += h[c];
              if (h[c] > maxH) maxH = h[c];
            }
            let bump = 0;
            for (let c = 0; c < 8; c++) bump += Math.abs(h[c] - h[c + 1]);
            if (!wantWell) bump += Math.abs(h[8] - h[9]);
            for (let c = 0; c < (wantWell ? 9 : 10); c++) {
              const l = c === 0 ? 18 : h[c - 1], rr = c === 9 ? 18 : h[c + 1];
              const d = Math.min(l, rr) - h[c];
              if (d >= 3) wells += d;
            }
            const lineScore = cleared === 4 ? 120 : cleared === 3 ? 42 : cleared === 2 ? 22 : cleared === 1 ? 10 : 0;
            const wellBonus = wantWell && h[9] === 0 && type !== 2 ? 3.5 : 0;
            const score = lineScore - holes * 11.5 - agg * 0.52 - bump * 0.48 - maxH * 0.65 - wells * 1.6 + wellBonus;
            if (score > best.score) best = { rot, col, score };
          }
        }
        return best;
      };
      return (emu) => {
        st.tick++;
        const w = emu.mmu.wram, v = emu.mmu.vram, o = emu.mmu.oam, h = emu.mmu.hram;
        if (h[0x61] >= 4) { st.overTicks++; return { mask: 0, reset: st.overTicks > 90 }; }
        st.overTicks = 0;
        const py = w[0x201], pid = w[0x203];
        if (pid >= 28 || py === 0) return { mask: 0, reset: false };
        if (py < st.lastY - 12 || !st.planned) {
          const b = plan(v, pid >> 2);
          st.targetRot = b.rot; st.targetCol = b.col; st.planned = true;
          st.rotWait = 2; st.moveWait = 2;
        }
        st.lastY = py;
        let minCol = 99, maxRow = -1;
        for (let i = 4; i < 8; i++) {
          const oy = o[i * 4], ox = o[i * 4 + 1];
          if (oy > 0 && oy < 160 && ox > 0) {
            const col = ((ox - 8) >> 3) - 2, row = (oy - 16) >> 3;
            if (col < minCol) minCol = col;
            if (row > maxRow) maxRow = row;
          }
        }
        if (minCol > 12) return { mask: 0, reset: false };
        const curRot = pid & 3;
        let mask = 0;
        if (curRot !== st.targetRot) {
          if (st.rotWait <= 0) {
            const diff = (st.targetRot - curRot + 4) & 3;
            mask |= (diff === 1) ? (1 << EMU_BTN.B) : (1 << EMU_BTN.A);
            st.rotWait = 4;
          } else st.rotWait--;
        } else if (minCol !== st.targetCol) {
          if (st.moveWait <= 0) {
            mask |= (minCol < st.targetCol) ? (1 << EMU_BTN.Right) : (1 << EMU_BTN.Left);
            st.moveWait = 3;
          } else st.moveWait--;
        } else if ((st.tick % 14) !== 0 && maxRow < 17) {
          mask |= (1 << EMU_BTN.Down);
        }
        return { mask, reset: false };
      };
    }

    if (profile === 'shooter') {
      const st = { tick: 0, missing: 0, powCooldown: 0, upgrades: 0 };
      const isSolidBg = (t) => t !== 0 && (t < 0xd0 || t > 0xf5);
      return (emu) => {
        st.tick++;
        const o = emu.mmu.oam, v = emu.mmu.vram, io = emu.mmu.io;
        const scx = io[0x43], bgBase = (io[0x40] & 0x08) ? 0x1c00 : 0x1800;
        let ship = null;
        const threats = [];
        for (let i = 0; i < 40; i++) {
          const oy = o[i * 4], ox = o[i * 4 + 1], t = o[i * 4 + 2];
          if (oy <= 8 || oy >= 152 || ox <= 0 || ox >= 168) continue;
          const sx = ox - 8, sy = oy - 16;
          if (t === 0x00) { ship = { x: sx, y: sy }; continue; }
          if (t === 0x02) continue;
          threats.push({ x: sx, y: sy, t });
        }
        if (!ship) { st.missing++; return { mask: 0, reset: st.missing > 150 }; }
        st.missing = 0;
        const shipCol = Math.max(0, ship.x >> 3);
        let safeTop = 20, safeBot = 120;
        for (let dc = 0; dc <= 7; dc++) {
          const mc = (shipCol + dc + (scx >> 3)) & 31;
          for (let r = 0; r < 7; r++) if (isSolidBg(v[bgBase + r * 32 + mc])) safeTop = Math.max(safeTop, (r + 1) * 8 + 10);
          for (let r = 16; r >= 9; r--) if (isSolidBg(v[bgBase + r * 32 + mc])) safeBot = Math.min(safeBot, r * 8 - 14);
        }
        safeTop = clamp(safeTop, 36, 92);
        safeBot = Math.min(114, Math.max(safeBot, safeTop + 14));
        let goalY = (safeTop + safeBot) * 0.5, goalX = 34;
        let danger = null, dangerDist = 1e9, target = null, targetDist = 1e9;
        for (const e of threats) {
          if (e.x >= ship.x + 10 && e.x <= ship.x + 28 && Math.abs(e.y - ship.y) <= 4 && e.t < 0x30) continue;
          const dx = e.x - ship.x, dy = e.y - ship.y;
          if (dx > -10 && dx < 46 && Math.abs(dy) < 20) {
            const d = Math.hypot(dx, dy);
            if (d < dangerDist) { dangerDist = d; danger = e; }
          } else if (dx >= 40 && dx < 148 && e.y >= safeTop - 4 && e.y <= safeBot + 4) {
            if (dx < targetDist) { targetDist = dx; target = e; }
          }
        }
        if (danger) {
          goalY = (danger.y - safeTop > safeBot - danger.y) ? Math.max(safeTop, danger.y - 24) : Math.min(safeBot, danger.y + 24);
          if (danger.x > ship.x && danger.x < ship.x + 24) goalX = 18;
        } else if (target) {
          goalY = clamp(target.y, safeTop, safeBot);
        }
        let mask = 0;
        if (ship.y > goalY + 3) mask |= (1 << EMU_BTN.Up);
        else if (ship.y < goalY - 3) mask |= (1 << EMU_BTN.Down);
        if (ship.x > goalX + 4) mask |= (1 << EMU_BTN.Left);
        else if (ship.x < goalX - 4) mask |= (1 << EMU_BTN.Right);
        if ((st.tick % 10) < 8) mask |= (1 << EMU_BTN.A);
        if (st.powCooldown > 0) st.powCooldown--;
        else {
          for (let s = 0; s < 6; s++) {
            const wt = v[0x1c00 + s * 2];
            if (wt !== 0xda && wt !== 0x00) {
              if ((s === 0 && st.upgrades < 1) || s >= 1) { mask |= (1 << EMU_BTN.B); st.powCooldown = 30; st.upgrades++; }
              break;
            }
          }
        }
        return { mask, reset: false };
      };
    }

    if (profile === 'quest') {
      const st = { tick: 0, dir: EMU_BTN.Right, dirTimer: 0, lastX: 0, lastY: 0, stuck: 0, slashCd: 0, roomTicks: 0, lastRoom: -1, exploreIdx: 0 };
      const DIRS = [
        { btn: EMU_BTN.Right, dx: 1, dy: 0, la: 0 },
        { btn: EMU_BTN.Left, dx: -1, dy: 0, la: 1 },
        { btn: EMU_BTN.Up, dx: 0, dy: -1, la: 2 },
        { btn: EMU_BTN.Down, dx: 0, dy: 1, la: 3 },
      ];
      return (emu) => {
        st.tick++;
        const w = emu.mmu.wram, h = emu.mmu.hram;
        const lx = h[0x18], ly = h[0x19], ldir = h[0x1e], room = h[0x76];
        if (w[0x1ba5] !== 0 || w[0x1b5a] === 0) return { mask: 0, reset: true };
        if (w[0x019f] !== 0) return { mask: (st.tick % 8 < 4) ? (1 << EMU_BTN.B) : 0, reset: false };
        if (room !== st.lastRoom) { st.lastRoom = room; st.roomTicks = 0; st.dirTimer = 0; }
        st.roomTicks++;
        if (Math.abs(lx - st.lastX) + Math.abs(ly - st.lastY) < 1) st.stuck++;
        else { st.stuck = 0; st.lastX = lx; st.lastY = ly; }
        if (st.slashCd > 0) st.slashCd--;
        const tile = (c, r) => (c >= 0 && c < 10 && r >= 0 && r < 8) ? w[0x1700 + (r + 1) * 16 + (c + 1)] : 0xff;
        const lc = clamp(Math.floor(lx / 16), 0, 9), lr = clamp(Math.floor((ly - 8) / 16), 0, 7);
        let targetEnt = null, targetDist = 999, isHostile = false;
        for (let i = 0; i < 16; i++) {
          if (w[0x280 + i] !== 5) continue;
          const et = w[0x3a0 + i], host = EMU_QUEST_HOSTILE.has(et), pick = EMU_QUEST_PICKUP.has(et);
          if (!host && !pick) continue;
          const ex = w[0x200 + i], ey = w[0x210 + i], d = Math.hypot(ex - lx, ey - ly);
          if (d < 52 && d < targetDist) { targetDist = d; targetEnt = { x: ex, y: ey, d }; isHostile = host; }
        }
        if (targetEnt) {
          const dx = targetEnt.x - lx, dy = targetEnt.y - ly;
          const aim = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? EMU_BTN.Right : EMU_BTN.Left) : (dy > 0 ? EMU_BTN.Down : EMU_BTN.Up);
          let mask = 1 << aim;
          if (isHostile && targetEnt.d < 26 && st.slashCd === 0) { mask |= (1 << EMU_BTN.A); st.slashCd = 16; }
          return { mask, reset: false };
        }
        for (const d of DIRS) {
          if (tile(lc + d.dx, lr + d.dy) === 0x5c && st.slashCd === 0) {
            let mask = 1 << d.btn;
            if (ldir === d.la) { mask |= (1 << EMU_BTN.A); st.slashCd = 18; }
            return { mask, reset: false };
          }
        }
        if (st.dirTimer <= 0 || st.stuck > 16) {
          let targetC = -1, targetR = -1, bestD = 999;
          if (st.roomTicks < 420) {
            for (let r = 0; r < 8; r++) for (let c = 0; c < 10; c++) {
              if (tile(c, r) === 0x5c) { const d = Math.abs(c - lc) + Math.abs(r - lr); if (d < bestD) { bestD = d; targetC = c; targetR = r; } }
            }
          }
          const cands = [];
          for (const d of DIRS) {
            const nc = lc + d.dx, nr = lr + d.dy, t = tile(nc, nr);
            const canEdge = (nc < 0 || nc >= 10 || nr < 0 || nr >= 8) && st.roomTicks > 360;
            if (EMU_QUEST_WALK.has(t) || canEdge) {
              let score = canEdge ? 55 : 10;
              if (targetC >= 0) score += 24 - (Math.abs(nc - targetC) + Math.abs(nr - targetR)) * 3;
              if (d.btn === st.dir && st.stuck <= 16) score += 5;
              if (st.stuck > 16 && d.btn === st.dir) score -= 45;
              score += ((st.exploreIdx + d.la) & 3);
              cands.push({ btn: d.btn, score });
            }
          }
          st.exploreIdx++;
          cands.sort((a, b) => b.score - a.score);
          st.dir = cands.length ? cands[0].btn : DIRS[st.exploreIdx & 3].btn;
          st.dirTimer = 16; st.stuck = 0;
        } else st.dirTimer--;
        return { mask: 1 << st.dir, reset: false };
      };
    }

    if (profile === 'run2') {
      const st = { tick: 0, jumpHold: 0, jumpCd: 0, lastScx: -1, stale: 0 };
      return (emu) => {
        st.tick++;
        const o = emu.mmu.oam, v = emu.mmu.vram, io = emu.mmu.io;
        const scx = io[0x43], scy = io[0x42], bgBase = (io[0x40] & 0x08) ? 0x1c00 : 0x1800;
        let mx = 999, my = 0, found = false;
        for (let i = 0; i < 6; i++) {
          const oy = o[i * 4], ox = o[i * 4 + 1];
          if (oy > 0 && oy < 152 && ox > 0 && ox < 168) { found = true; if (ox - 8 < mx) mx = ox - 8; if (oy - 8 > my) my = oy - 8; }
        }
        if (!found || my > 136) return { mask: 0, reset: true };
        if (st.lastScx >= 0) {
          const delta = (scx - st.lastScx + 256) & 255;
          if (delta > 0 && delta < 30) st.stale = 0; else st.stale++;
        }
        st.lastScx = scx;
        if (st.stale > 180) return { mask: 0, reset: true };
        const tileAt = (sx, sy) => v[bgBase + (((Math.floor(sy) + scy) >> 3) & 31) * 32 + (((Math.floor(sx) + scx) >> 3) & 31)];
        const onGround = !EMU_RUN2_AIR.has(tileAt(mx + 4, my + 2)) || !EMU_RUN2_AIR.has(tileAt(mx + 12, my + 2));
        let mask = (1 << EMU_BTN.Right) | (1 << EMU_BTN.B);
        if (st.jumpCd > 0) st.jumpCd--;
        if (st.jumpHold > 0) { st.jumpHold--; mask |= (1 << EMU_BTN.A); }
        else if (st.jumpCd === 0) {
          if (st.stale >= 12) {
            if ((st.stale % 30) < 22) mask |= (1 << EMU_BTN.A);
          } else if (onGround) {
            const pit = EMU_RUN2_AIR.has(tileAt(mx + 18, my + 4)) && EMU_RUN2_AIR.has(tileAt(mx + 26, my + 4));
            const wall = !EMU_RUN2_AIR.has(tileAt(mx + 18, my - 6)) || !EMU_RUN2_AIR.has(tileAt(mx + 24, my - 6)) || !EMU_RUN2_AIR.has(tileAt(mx + 20, my - 16));
            let enemy = false;
            for (let i = 6; i < 40; i++) {
              const oy = o[i * 4], ox = o[i * 4 + 1];
              if (oy <= 16 || oy >= 148 || ox <= 8 || ox >= 168) continue;
              if (ox - 8 > mx + 6 && ox - 8 < mx + 44 && Math.abs((oy - 16) - (my - 14)) < 26) { enemy = true; break; }
            }
            const tHead = tileAt(mx + 12, my - 26);
            if (pit || wall) { st.jumpHold = 24; st.jumpCd = 5; mask |= (1 << EMU_BTN.A); }
            else if (enemy) { st.jumpHold = 20; st.jumpCd = 5; mask |= (1 << EMU_BTN.A); }
            else if (tHead >= 0xf0 && tHead <= 0xf3) { st.jumpHold = 13; st.jumpCd = 8; mask |= (1 << EMU_BTN.A); }
          }
        }
        return { mask, reset: false };
      };
    }

    // Default / 'run1' classic DMG side-scrolling platformer profile
    const st = { tick: 0, jumpHold: 0, jumpCd: 0, lastScx: -1, stale: 0 };
    return (emu) => {
      st.tick++;
      const o = emu.mmu.oam, v = emu.mmu.vram, io = emu.mmu.io;
      const scx = io[0x43], bgBase = (io[0x40] & 0x08) ? 0x1c00 : 0x1800;
      let mx = 999, my = 0, found = false;
      for (let i = 0; i < 4; i++) {
        const oy = o[i * 4], ox = o[i * 4 + 1];
        if (oy > 0 && oy < 152 && ox > 0 && ox < 168) { found = true; if (ox - 8 < mx) mx = ox - 8; if (oy - 8 > my) my = oy - 8; }
      }
      if (!found || my > 138) return { mask: 0, reset: true };
      if (st.lastScx >= 0) {
        const delta = (scx - st.lastScx + 256) & 255;
        if (delta > 0 && delta < 25) st.stale = 0; else st.stale++;
      }
      st.lastScx = scx;
      if (st.stale > 180) return { mask: 0, reset: true };
      const isSky = (t) => t === 0x2c || t === 0x2f || t === 0x00 || (t >= 0x40 && t <= 0x5f);
      const tileAt = (sx, sy) => v[bgBase + (((Math.floor(sy)) >> 3) & 31) * 32 + (((Math.floor(sx) + scx) >> 3) & 31)];
      const onGround = !isSky(tileAt(mx + 4, my + 2)) || !isSky(tileAt(mx + 12, my + 2));
      let mask = (1 << EMU_BTN.Right) | (1 << EMU_BTN.B);
      if (st.jumpCd > 0) st.jumpCd--;
      if (st.jumpHold > 0) { st.jumpHold--; mask |= (1 << EMU_BTN.A); }
      else if (st.jumpCd === 0) {
        if (st.stale >= 12) { if ((st.stale % 28) < 20) mask |= (1 << EMU_BTN.A); }
        else if (onGround) {
          const pit = isSky(tileAt(mx + 18, my + 4)) && isSky(tileAt(mx + 26, my + 4));
          const wall = !isSky(tileAt(mx + 18, my - 6)) || !isSky(tileAt(mx + 24, my - 12));
          let enemy = false;
          for (let i = 4; i < 40; i++) {
            const oy = o[i * 4], ox = o[i * 4 + 1];
            if (oy <= 24 || oy >= 148 || ox <= 8 || ox >= 168) continue;
            if (ox - 8 > mx + 6 && ox - 8 < mx + 40 && Math.abs((oy - 16) - (my - 12)) < 24) { enemy = true; break; }
          }
          if (pit || wall || enemy) { st.jumpHold = 20; st.jumpCd = 5; mask |= (1 << EMU_BTN.A); }
        }
      }
      return { mask, reset: false };
    };
  }

  /** Parse optional private ROM descriptors from scene-game-boy.json (strict allowlist). */
  function readRomSpecs(json) {
    const out = Object.create(null);
    if (!json || !Array.isArray(json.roms)) return out;
    for (const r of json.roms) {
      if (!r || typeof r !== 'object') continue;
      const slot = r.slot;
      if (!Number.isInteger(slot) || slot < 0 || slot >= CART_COUNT) continue;
      if (typeof r.rom !== 'string' || !/^\/assets\/gb-cart-[0-4]\.gb$/.test(r.rom)) continue;
      const stateUrl = typeof r.state === 'string' && /^\/assets\/gb-cart-[0-4]\.state$/.test(r.state) ? r.state : null;
      const profile = typeof r.profile === 'string' ? r.profile : ['run1', 'blocks', 'shooter', 'quest', 'run2'][slot];
      const hudCropY = finite(r.hudCropY) ? clamp(Math.round(r.hudCropY), 0, 32) : 32;
      out[slot] = { slot, profile, romUrl: r.rom, stateUrl, hudCropY, status: 'idle', emu: null, romBytes: null, stateBytes: null, ai: null, fb: null, mask: 0, userMask: 0, userTicks: 0, sig: 0, staticTicks: 0 };
    }
    return out;
  }

  function applyEmuMask(emu, mask) {
    for (let b = 0; b < 8; b++) {
      if (mask & (1 << b)) emu.pressButton(b); else emu.releaseButton(b);
    }
  }

  function emuFrameSig(fb) {
    if (!fb || fb.length < 160 * 144 * 4) return 0;
    let h = 2166136261 >>> 0;
    for (let i = 32 * 160 * 4; i < fb.length; i += 257 * 4) h = Math.imul(h ^ fb[i], 16777619) >>> 0;
    return h;
  }

  function restoreEmuEntry(entry, GBEmu) {
    if (!entry || !entry.romBytes || !GBEmu) return false;
    try {
      entry.emu = entry.stateBytes ? GBEmu.Emulator.deserialize(entry.romBytes, entry.stateBytes) : new GBEmu.Emulator(entry.romBytes);
      entry.ai = createEmuAI(entry.profile);
      entry.fb = entry.emu.runFrame();
      entry.mask = 0; entry.userMask = 0; entry.userTicks = 0; entry.staticTicks = 0;
      entry.sig = emuFrameSig(entry.fb);
      entry.status = 'ready';
      return true;
    } catch (_) {
      entry.emu = null;
      entry.status = 'error';
      return false;
    }
  }

  function renderEmuBuffer(s, entry) {
    const cv = s.canvases && s.canvases.emu;
    if (!cv || !entry || !entry.fb) return false;
    if (!s.emuImg && cv.g && typeof cv.g.createImageData === 'function') s.emuImg = cv.g.createImageData(LCD.w, LCD.h);
    if (!s.emuImg) return false;
    const src = entry.fb, dst = s.emuImg.data;
    const n = LCD.w * LCD.h * 4;
    for (let i = 0; i < n; i += 4) {
      const r = src[i];
      const sh = r > 220 ? SHADES[0] : r > 140 ? SHADES[1] : r > 48 ? SHADES[2] : SHADES[3];
      dst[i] = sh[0]; dst[i + 1] = sh[1]; dst[i + 2] = sh[2]; dst[i + 3] = 255;
    }
    cv.g.putImageData(s.emuImg, 0, 0);
    return true;
  }

  /* ==================================================================================================== the scene */

  const now = (s) => { const d = s.dbg || {}; return d.now !== undefined ? (typeof d.now === 'function' ? d.now() : d.now) : Date.now(); };
  const viewBottom = (api) => (api && api.view && finite(api.view.bottom) ? api.view.bottom : H);
  const scene = {
    size: [W, H],
    post: 'handheld',
    pixelRect() { return [LCD.x, LCD.y + (this.s ? this.s.shift : 0), LCD.w, LCD.h]; },
    dbg: {},
    init(api) {
      const s = { api, art: null, sheet: null, game: null, hud: null, hudKey: '', clockKey: '', model: null, readingObj: undefined, readingSeen: 0, shift: shiftFor(viewBottom(api)), taps: {}, step: 0, level: -1,
        canvases: {}, ghostOn: true, quality: 1, cartMode: 0, cartBanner: 0, carts: null, fbSprites: {}, roms: Object.create(null), emuImg: null, fullLcd: false };
      this.s = s;
      const rand = typeof api.random === 'function' ? api.random : seeded(7);
      const day = Math.floor(now(this) / 86400000);
      const base = Math.floor(rand() * 4294967296);
      s.game = createGame({ cols: 216, rand: seeded((base ^ Math.imul(day, 2654435761)) >>> 0), number: Number.isFinite(this.dbg.number) ? this.dbg.number : 0, intro: false });
      s.carts = {
        1: createBlocksGame((base ^ 0x1111) >>> 0),
        2: createShooterGame((base ^ 0x2222) >>> 0),
        3: createQuestGame((base ^ 0x3333) >>> 0),
        4: createBunnyGame((base ^ 0x4444) >>> 0),
      };
      const art = api.json && api.atlas ? readArt(api.json) : null;
      s.art = art; s.sheet = art ? recolorAtlas(api.atlas, art) : null;
      if (!s.sheet) s.art = null;
      const cv = s.canvases, mk = (name, w, h, opaque) => { const m = makeCanvas(w, h, opaque); cv[name] = m; return m; };
      mk('casing', W, H); mk('overlay', W, H); mk('lcd', LCD.w, LCD.h, true); mk('ghost', LCD.w, LCD.h, true); mk('hud', LCD.w, 32);
      mk('emu', LCD.w, LCD.h, true);
      mk('back', s.game.level.width, LCD.h); mk('front', s.game.level.width, LCD.h);
      const rnd = seeded(0x6b0b);
      if (cv.casing) paintCasing(cv.casing.g, rnd);
      if (cv.overlay) paintOverlay(cv.overlay.g);
      cv.parts = {};
      const part = (name, w, h, paint) => { const m = makeCanvas(w, h); if (m) { paint(m.g); cv.parts[name] = m.canvas; } };
      for (const dir of ['none', 'up', 'down', 'left', 'right']) part('dpad-' + dir, 2 * LAYOUT.dpad.arm + 3, 2 * LAYOUT.dpad.arm + 3, (g) => paintDpad(g, 0, 0, dir === 'none' ? null : dir));
      for (const [name, r] of [['a', LAYOUT.a.r], ['b', LAYOUT.b.r]]) for (const on of [0, 1]) part(name + on, 2 * r + 3, 2 * r + 4, (g) => paintRound(g, 0, 0, r, !!on));
      for (const name of ['select', 'start']) for (const on of [0, 1]) part(name + on, LAYOUT[name].w + 2, LAYOUT[name].h + 8, (g) => paintPill(g, 0, 0, LAYOUT[name].w, LAYOUT[name].h, !!on));
      this.layers(s);
      this.hudRefresh(s, true);
      // Optionally hydrate private local DMG-01 cartridges asynchronously via stage-game.js (same-origin loadBytes)
      s.roms = readRomSpecs(api.json);
      if (global.GBEmu && typeof api.loadBytes === 'function') {
        for (const slotKey of Object.keys(s.roms)) this.loadRomSlot(s, Number(slotKey));
      }
    },
    loadRomSlot(s, slot) {
      const entry = s && s.roms && s.roms[slot];
      const GBEmu = global.GBEmu;
      if (!entry || entry.status !== 'idle' || !GBEmu || !s.api || typeof s.api.loadBytes !== 'function') return;
      entry.status = 'loading';
      Promise.all([
        s.api.loadBytes(entry.romUrl),
        entry.stateUrl ? s.api.loadBytes(entry.stateUrl) : Promise.resolve(null),
      ]).then(([romBytes, stateBytes]) => {
        if (this.s !== s || !romBytes || romBytes.length < 32768) { entry.status = 'error'; return; }
        entry.romBytes = romBytes;
        entry.stateBytes = stateBytes && stateBytes.length > 64 ? stateBytes : null;
        restoreEmuEntry(entry, GBEmu);
      }).catch(() => { entry.status = 'error'; });
    },
    activeEmu(s) {
      const entry = s && s.roms && s.roms[s.cartMode || 0];
      return entry && entry.status === 'ready' && entry.emu ? entry : null;
    },
    /** (Re)paint the long pictures of the current level. */
    layers(s) {
      const cv = s.canvases;
      if (!cv.back || !cv.front) return;
      if (cv.back.canvas.width !== s.game.level.width) { cv.back.canvas.width = s.game.level.width; cv.front.canvas.width = s.game.level.width; cv.back.g.imageSmoothingEnabled = false; cv.front.g.imageSmoothingEnabled = false; }
      if (s.art) paintLevel(cv.back.g, cv.front.g, s.sheet, s.art, s.game.level); else paintLevelPlain(cv.back.g, cv.front.g, s.game.level);
      s.level = s.game.level.number;
    },
    hudRefresh(s, force) {
      const t = now(this), date = new Date(t);
      const readings = s.api.readings ? s.api.readings() : null;
      if (readings !== s.readingObj) { s.readingObj = readings; s.readingSeen = Date.now(); }
      const age = this.dbg.noStale ? 0 : Date.now() - s.readingSeen;
      s.model = hudModel(readings, t, age);
      const clock = clockText(date, true), key = s.model.key + '|' + clock;
      if (!force && key === s.hudKey) return;
      s.hudKey = key;
      const m = s.canvases.hud;
      if (m) paintHud(m.g, s.sheet, s.art, s.model, clock);
    },
    step(api, dt) {
      const s = this.s;
      if (!s) return;
      const game = s.game;
      s.step++;
      const cart = s.cartMode || 0;
      if (s.cartBanner > 0) s.cartBanner--;
      const emuEntry = this.activeEmu(s);
      if (emuEntry && s.cartBanner <= 4) {
        // Step real DMG-01 hardware twice per 30 Hz tick -> exact 60.0 FPS original speed!
        for (let sub = 0; sub < 2; sub++) {
          const decision = emuEntry.ai ? emuEntry.ai(emuEntry.emu) : { mask: 0, reset: false };
          if (decision.reset) {
            restoreEmuEntry(emuEntry, global.GBEmu);
            break;
          }
          let mask = decision.mask;
          if (emuEntry.userTicks > 0) { emuEntry.userTicks--; mask |= emuEntry.userMask; }
          emuEntry.mask = mask;
          applyEmuMask(emuEntry.emu, mask);
          emuEntry.fb = emuEntry.emu.runFrame();
        }
        if (s.step % 15 === 0) {
          const sig = emuFrameSig(emuEntry.fb);
          if (sig === emuEntry.sig) {
            emuEntry.staticTicks += 15;
            if (emuEntry.staticTicks >= 360) restoreEmuEntry(emuEntry, global.GBEmu);
          } else {
            emuEntry.sig = sig; emuEntry.staticTicks = 0;
          }
        }
      } else if (cart === 0) {
        game.step();
        for (const ev of game.events.splice(0)) {
          if (ev.t === 'level') this.layers(s);
          else if (ev.t === 'cell' && s.canvases.front && !game.bumps.some((b) => b.c === ev.c && b.r === ev.r)) { if (s.art) drawCell(s.canvases.front.g, s.sheet, s.art, game.level, ev.c, ev.r); else drawCellPlain(s.canvases.front.g, game.level, ev.c, ev.r); }
          else if (ev.t === 'cell' && s.canvases.front) s.canvases.front.g.clearRect(ev.c * TILE, ev.r * TILE, TILE, TILE);
        }
      } else if (s.carts && s.carts[cart] && s.cartBanner <= 4) {
        s.carts[cart].step();
      }
      if (s.step % 6 === 0) this.hudRefresh(s, false);
      s.mood = typeof api.mood === 'function' ? api.mood() : null;
      if (s.popups && s.popups.length) {
        for (let i = s.popups.length - 1; i >= 0; i--) {
          s.popups[i].y -= 0.45;
          if (--s.popups[i].t <= 0) s.popups.splice(i, 1);
        }
      }
      s.shift = easeShift(s.shift, shiftFor(viewBottom(api)));
      for (const k of Object.keys(s.taps)) if (--s.taps[k] <= 0) delete s.taps[k];
      s.ghostOn = !(api.tier === 'low' || api.tier === 'light');
    },
    draw(api, g) {
      const s = this.s;
      if (!s) return;
      const cv = s.canvases, game = s.game;
      if (!cv.casing || !cv.lcd) { g.fillStyle = '#c7c5bc'; g.fillRect(0, 0, W, H); return; }
      this.drawLcd(s);
      g.save();
      g.translate(0, s.shift);
      g.drawImage(cv.casing.canvas, 0, 0);
      g.drawImage(cv.lcd.canvas, LCD.x, LCD.y);
      // Game Boy Pass 1: authentic recessed DMG-01 LCD inner shadow & slowly drifting diagonal acrylic glass sheen
      g.fillStyle = 'rgba(15, 56, 15, 0.16)';
      g.fillRect(LCD.x, LCD.y, LCD.w, 2);
      g.fillRect(LCD.x, LCD.y, 2, LCD.h);
      const sheenX = ((Math.floor((s.step || 0) * 0.4)) % (LCD.w + 40)) - 20;
      g.fillStyle = 'rgba(255, 255, 240, 0.065)';
      g.fillRect(LCD.x + clamp(sheenX, 2, LCD.w - 36), LCD.y + 4, 34, 2);
      g.fillRect(LCD.x + clamp(sheenX - 4, 2, LCD.w - 24), LCD.y + 6, 22, 2);
      if (cv.overlay) g.drawImage(cv.overlay.canvas, 0, 0);
      this.drawControls(s, g, game);
      g.restore();
      if (s.shift < 0) { g.fillStyle = '#9f9d94'; g.fillRect(0, H + s.shift, W, -s.shift); }          // the casing continues below
    },
    drawLcd(s) {
      const cv = s.canvases, g = cv.lcd.g, game = s.game, cam = Math.round(game.cam);
      if (!cv.hud) return;
      g.fillStyle = SHADE_CSS[0]; g.fillRect(0, 0, LCD.w, LCD.h);
      const cart = s.cartMode || 0;
      const emuEntry = this.activeEmu(s);
      let hideHud = false;
      if (s.cartBanner > 0) {
        drawCartBanner(g, s.sheet, s.art, cart, !!emuEntry);
      } else if (emuEntry && renderEmuBuffer(s, emuEntry)) {
        if (s.fullLcd) {
          g.drawImage(cv.emu.canvas, 0, 0);
          hideHud = true;
        } else {
          let cropY = emuEntry.hudCropY;
          if (emuEntry.profile === 'quest' && emuEntry.emu && emuEntry.emu.mmu && emuEntry.emu.mmu.hram) {
            cropY = clamp(Math.round(emuEntry.emu.mmu.hram[0x19] - 56), 0, 16);
          }
          g.drawImage(cv.emu.canvas, 0, cropY, LCD.w, LCD.h - 32, 0, 32, LCD.w, LCD.h - 32);
        }
      } else if (cart === 1 && s.carts && s.carts[1]) {
        drawBlocksGame(g, s.sheet, s.art, s.fbSprites, s.carts[1]);
      } else if (cart === 2 && s.carts && s.carts[2]) {
        drawShooterGame(g, s.sheet, s.art, s.fbSprites, s.carts[2]);
      } else if (cart === 3 && s.carts && s.carts[3]) {
        drawQuestGame(g, s.sheet, s.art, s.fbSprites, s.carts[3]);
      } else if (cart === 4 && s.carts && s.carts[4]) {
        drawBunnyGame(g, s.sheet, s.art, s.fbSprites, s.carts[4]);
      } else if (game.phase === 'intro') {
        g.fillStyle = SHADE_CSS[0]; g.fillRect(0, 32, LCD.w, LCD.h - 32);
        const text = worldLabel(game.number);
        if (s.art && s.sheet) drawText(g, s.sheet, s.art, text, Math.round((LCD.w - text.length * 8) / 2), 80);
        else drawMini(g, text, Math.round((LCD.w - miniWidth(text, 2)) / 2), 80, SHADE_CSS[3], 2);
      } else if (cv.back && cv.front) {
        g.drawImage(cv.back.canvas, cam, 0, LCD.w, LCD.h, 0, 0, LCD.w, LCD.h);
        g.drawImage(cv.front.canvas, cam, 0, LCD.w, LCD.h, 0, 0, LCD.w, LCD.h);
        drawActors(g, s.sheet, s.art, game);
        if (s.popups && s.popups.length) {
          for (const pop of s.popups) drawMini(g, '+100', Math.round(pop.x), Math.round(pop.y), SHADE_CSS[3], 1);
        }
        if (game.phase === 'fade') { g.globalAlpha = clamp(game.fade, 0, 1); g.fillStyle = SHADE_CSS[3]; g.fillRect(0, 32, LCD.w, LCD.h - 32); g.globalAlpha = 1; }
      }
      if (!hideHud) g.drawImage(cv.hud.canvas, 0, 0);
      if (s.ghostOn && cv.ghost) {                                              // the previous frame, a little: dark pixels fade slowly on an LCD
        g.globalCompositeOperation = 'darken'; g.globalAlpha = 0.14; g.drawImage(cv.ghost.canvas, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      if (cv.ghost) cv.ghost.g.drawImage(cv.lcd.canvas, 0, 0);
    },
    drawControls(s, g, game) {
      const L = LAYOUT, parts = s.canvases.parts || {}, p = game.p, running = (game.phase === 'play' || game.phase === 'walk') && !p.dead;
      const cart = s.cartMode || 0, emuEntry = this.activeEmu(s);
      const ai = cart > 0 && s.carts && s.carts[cart] ? s.carts[cart].ai : null;
      const emuMask = emuEntry ? (emuEntry.mask || 0) : 0;
      const tap = (name) => s.taps[name] > 0;
      const down = (name) => (name === 'a' ? (emuEntry ? !!(emuMask & (1 << EMU_BTN.A)) : (ai ? ai.a : (game.buttons.a > 0 || (game.phase === 'play' && p.hold > 0 && !p.onGround)))) || tap('a')
        : name === 'b' ? (emuEntry ? !!(emuMask & (1 << EMU_BTN.B)) : (ai ? ai.b : game.boost > 0)) || tap('b')
        : name === 'start' ? (cart === 0 && !emuEntry && game.phase === 'intro' && game.t > 20 && game.t < 34) || tap('start')
        : name === 'select' ? tap('select') : false);
      let dir = 'none';
      for (const d of ['up', 'down', 'left', 'right']) if (tap(d)) dir = d;
      if (dir === 'none') {
        if (emuEntry) {
          if (emuMask & (1 << EMU_BTN.Up)) dir = 'up';
          else if (emuMask & (1 << EMU_BTN.Down)) dir = 'down';
          else if (emuMask & (1 << EMU_BTN.Left)) dir = 'left';
          else if (emuMask & (1 << EMU_BTN.Right)) dir = 'right';
        } else {
          dir = ai ? (ai.dir || 'none') : (running ? 'right' : 'none');
        }
      }
      const dp = parts['dpad-' + dir];
      if (dp) g.drawImage(dp, L.dpad.cx - L.dpad.arm - 1, L.dpad.cy - L.dpad.arm - 1);
      for (const [name, b] of [['a', L.a], ['b', L.b]]) {
        const pressed = down(name);
        const part = parts[name + (pressed ? 1 : 0)];
        if (part) g.drawImage(part, b.cx - b.r - 1, b.cy - b.r - 1);
        // Game Boy Pass 3: subtle tactile bevel highlight glint on pressed magenta buttons
        if (pressed) { g.fillStyle = 'rgba(255, 220, 232, 0.22)'; g.fillRect(b.cx - 3, b.cy - 3, 4, 2); }
      }
      for (const name of ['select', 'start']) { const part = parts[name + (down(name) ? 1 : 0)]; if (part) g.drawImage(part, L[name].x - 1, L[name].y - 1); }
      // Game Boy Pass 2: organic battery power LED (blinks urgently when any quota is low/panic!)
      const led = L.led;
      const panicBlink = s.mood && s.mood.panic;
      const pulse = panicBlink ? (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin((s.step || 0) * 0.36), 2)) : (0.88 + 0.12 * Math.sin((s.step || 0) * 0.09));
      g.fillStyle = 'rgba(255,56,78,' + ((panicBlink ? 0.34 : 0.17) * pulse).toFixed(3) + ')'; g.fillRect(led.x - 4, led.y - 4, 12, 12);
      g.fillStyle = 'rgba(255,96,116,' + ((panicBlink ? 0.55 : 0.28) * pulse).toFixed(3) + ')'; g.fillRect(led.x - 1, led.y - 1, 6, 6);
      g.fillStyle = 'rgba(255,228,228,0.75)'; g.fillRect(led.x + 1, led.y + 1, 1, 1);
    },
    poke(api, x, y) {
      const s = this.s;
      if (!s) return;
      const hit = hitTest(x, y - s.shift);
      if (!hit) return;
      const label = hit === 'dpad' ? null : hit === 'lcd' ? 'a' : hit;
      if (label) s.taps[label] = 8;
      const emuEntry = this.activeEmu(s);
      if (hit === 'select' || hit === 'a') {
        s.cartMode = ((s.cartMode || 0) + 1) % CART_COUNT;
        s.cartBanner = CART_BANNER_TICKS;
        this.loadRomSlot(s, s.cartMode);
      } else if ((hit === 'start' || (hit === 'lcd' && (y - s.shift) < LCD.y + 32)) && emuEntry) {
        s.fullLcd = !s.fullLcd;
      } else if (hit === 'b' || hit === 'lcd') {
        if (emuEntry) {
          if (emuEntry.profile === 'blocks') { emuEntry.userMask = 1 << EMU_BTN.Down; emuEntry.userTicks = 12; }
          else if (emuEntry.profile === 'shooter') { emuEntry.userMask = (1 << EMU_BTN.B) | (1 << EMU_BTN.A); emuEntry.userTicks = 12; }
          else if (emuEntry.profile === 'quest') { emuEntry.userMask = 1 << EMU_BTN.A; emuEntry.userTicks = 10; }
          else { emuEntry.userMask = (1 << EMU_BTN.A) | (1 << EMU_BTN.Right); emuEntry.userTicks = 14; }
        } else if ((s.cartMode || 0) > 0 && s.carts && s.carts[s.cartMode]) {
          s.carts[s.cartMode].special();
        }
      }
      if (hit === 'a' || hit === 'lcd') {
        if (!s.popups) s.popups = [];
        s.popups.push({ x: clamp((s.game.p ? s.game.p.x - s.game.cam : 60), 16, LCD.w - 30), y: clamp((s.game.p ? s.game.p.y - 14 : 76), 40, LCD.h - 20), t: 24 });
        if (s.popups.length > 6) s.popups.shift();
      }
      const action = pokeAction(hit);
      if (action) s.game.poke(action);
    },
  };

  const logic = {
    W, H, LCD, TILE, ROWS, GROUND, GROUND_Y, HUD_ROWS, STEP, SHADES, STALE_MS, T, SOLID, PHY, INTRO, FADE, LAYOUT, MINI, REQUIRED_FRAMES, FEATURES, CART_COUNT, DEFAULT_CART_TITLES, EMU_BTN,
    seeded, percentText, resetText, heartsModel, hudModel, clockText, segmentFill, worldLabel, buildLevel, solidAt, stepPlayer, stepEnemy, touch, look, runSafe, jumpSafe, plan, createGame,
    createBlocksGame, createShooterGame, createQuestGame, createBunnyGame, drawBlocksGame, drawShooterGame, drawQuestGame, drawBunnyGame, drawCartBanner,
    createEmuAI, readRomSpecs, applyEmuMask, restoreEmuEntry, renderEmuBuffer,
    hitTest, pokeAction, shiftFor, easeShift, readArt, recolorPixels, playerFrame, walkerFrame, paintHud, drawGauge, drawText, drawMini, miniWidth, blit, drawCell, drawCellPlain, paintLevel, paintLevelPlain,
  };
  if (global.TabletGames && typeof global.TabletGames.define === 'function') global.TabletGames.define('game-boy', scene);
  if (typeof module !== 'undefined' && module.exports) module.exports = Object.assign({ scene }, logic);
}(typeof window !== 'undefined' ? window : globalThis));
