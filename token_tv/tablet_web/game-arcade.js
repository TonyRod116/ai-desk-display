/* PIXEL ARCADE — Studio-Grade 16-bit Hi-Bit 1994 Akihabara Game Center (267 x 427, 30 Hz).
 *
 * Studio Pass 1 (Prompts 1 -> 2 -> 3 -> 4):
 *  - P1 Real Depth Occluders: `occ_window_night/day` clips the passing glowing Tokyo commuter train & rain streaks
 *    100% BEHIND the real dark window mullions! `occ_cabs_night/day` clips the TRUE-SCALE background strolling visitor
 *    smoothly BEHIND the 3 foreground Sega Astro-City candy cabinets as he walks past the 58px drink vending machine!
 *  - P2 True Architectural Proportions & Bounce Lighting: Full-scale 24x32 seated 90s teens sitting SOLIDLY across
 *    the 26px red vinyl stools at Claude & Gemini, head top right below the CRT glass so 95% of every live mini-game
 *    stays clear, elbows reaching directly onto y=215 arcade joysticks, sneakers on footrests, with animated coral/emerald
 *    CRT bounce-light & floor glow pools! True-scale 14x26 strolling visitor proportional to the 58px drink machine!
 *  - P3 Choreographed Living Micro-Stories: All 3 hero CRT mini-games trigger real KO/combo celebration flashes making
 *    the seated gamers pump their fists in victory; the background visitor pauses at the glowing cyan vending machine
 *    to buy a canned soda, then walks over to watch the matches & rhythm machine; the mechanical UFO claw grabs pink
 *    plushies inside the glass chamber!
 *  - P4 Arcade-Exclusive Diegetic Quotas (ZERO pasted bar!): Integrated DIRECTLY inside each Astro-City cabinet's
 *    actual backlit marquee lightbox (`y=159..168`) with glowing credit power-ticks + CRT low-quota `INSERT COIN` flash
 *    (unpowered cool slate marquee glass when quota is unknown!).
 */
(function (global) {
  'use strict';

  const W = 267, H = 427;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function roomPhase(hour) {
    const h = ((hour % 24) + 24) % 24;
    const dawn = Math.exp(-Math.pow((h - 6.3) / 1.1, 2));
    const dusk = Math.exp(-Math.pow((h - 18.5) / 1.1, 2));
    const day = smoothstep(5.9, 8.3, h) * (1 - smoothstep(17.1, 19.5, h));
    const night = clamp(1 - day - 0.55 * (dawn + dusk), 0, 1);
    return { dawn, day, dusk, night };
  }

  function quotaColor(pct) {
    if (typeof pct !== 'number' || !Number.isFinite(pct)) return '#50627A';
    if (pct >= 60) return '#39F2A4';
    if (pct >= 28) return '#FFBA49';
    return '#FF5566';
  }

  function providerPct(readings, key) {
    const p = readings && readings.providers && readings.providers[key];
    if (!p || typeof p !== 'object') return null;
    const w = p.weekly && typeof p.weekly.remaining === 'number' ? p.weekly.remaining : null;
    const f = p.five_hour && typeof p.five_hour.remaining === 'number' ? p.five_hour.remaining : null;
    return Number.isFinite(w) ? clamp(w, 0, 100) : Number.isFinite(f) ? clamp(f, 0, 100) : null;
  }

  const CABS = [
    { key: 'codex',  x: 63,  y: 179, w: 32, h: 27, mx: 60,  my: 159, mw: 38, mh: 10, stoolX: 77,  accent: '#42E6FF', rgb: '66,230,255',  game: 'shmup' },
    { key: 'claude', x: 117, y: 179, w: 32, h: 27, mx: 114, my: 159, mw: 38, mh: 10, stoolX: 133, accent: '#FF9E44', rgb: '255,158,68',  game: 'fighter' },
    { key: 'gemini', x: 171, y: 179, w: 32, h: 27, mx: 168, my: 159, mw: 38, mh: 10, stoolX: 189, accent: '#48F2A2', rgb: '72,242,162',  game: 'runner' },
  ];

  const CEILING_CRTS = [
    [17, 42, 13, 8, '#42E6FF'],
    [60, 61, 9,  6, '#FF7AD9'],
    [196, 61, 9, 6, '#FFAE44'],
    [236, 42, 13, 8, '#48F2A2'],
  ];

  // Background visitor choreographed stops across the arcade aisle (behind the 3 candy cabinets!)
  const VISITOR_STOPS = [
    { x: 76,  dwell: 4.5, act: 'vending' }, // pauses at glowing cyan drink vending machine to buy a soda!
    { x: 132, dwell: 5.0, act: 'watch'   }, // watches the intense Claude fighting match!
    { x: 202, dwell: 4.2, act: 'rhythm'  }, // checks out the glowing dance-rhythm machine!
    { x: 104, dwell: 3.5, act: 'change'  }, // stops at coin changer!
  ];

  function drawFrame(api, g, name, dx, dy, alpha) {
    const fr = api.json && api.json.frames && api.json.frames[name];
    if (!api.atlas || !fr) return false;
    const ox = fr.length >= 6 ? fr[4] : dx;
    const oy = fr.length >= 6 ? fr[5] : dy;
    if (alpha !== undefined && alpha < 0.999) {
      g.save();
      g.globalAlpha = clamp(alpha, 0, 1);
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], Math.round(ox), Math.round(oy), fr[2], fr[3]);
      g.restore();
    } else {
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], Math.round(ox), Math.round(oy), fr[2], fr[3]);
    }
    return true;
  }

  function drawSprite(api, g, name, cx, cy, flipX, scale) {
    const fr = api.json && api.json.frames && api.json.frames[name];
    if (!api.atlas || !fr) return false;
    const sc = scale || 1;
    const dw = Math.max(3, Math.round(fr[2] * sc));
    const dh = Math.max(3, Math.round(fr[3] * sc));
    const x = Math.round(cx - dw / 2);
    const y = Math.round(cy - dh / 2);
    if (flipX) {
      g.save();
      g.translate(x + dw, y);
      g.scale(-1, 1);
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], 0, 0, dw, dh);
      g.restore();
    } else {
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], x, y, dw, dh);
    }
    return true;
  }

  function drawCrtHud(g, c, t, pct) {
    if (pct !== null && pct < 18 && (Math.floor(t * 4.5) & 1)) {
      g.fillStyle = 'rgba(20, 8, 14, 0.80)';
      g.fillRect(c.x + 3, c.y + c.h - 9, c.w - 6, 6);
      g.fillStyle = '#FF5566';
      for (let bx = c.x + 5; bx < c.x + c.w - 6; bx += 4) g.fillRect(bx, c.y + c.h - 7, 2, 2);
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.08)';
    g.fillRect(c.x + 2, c.y + 1, c.w - 4, 1);
  }

  function drawShmup(g, c, t, combo, pct) {
    const { x, y, w, h } = c;
    g.fillStyle = '#070E1E';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#5898C8';
    for (let i = 0; i < 8; i++) {
      const sx = x + ((Math.round(i * 11 - t * (12 + (i % 3) * 8)) % w) + w) % w;
      const sy = y + 4 + ((i * 7) % (h - 6));
      g.fillRect(sx, sy, 1, 1);
    }
    const py = y + 12 + Math.round(Math.sin(t * 3.1) * 7);
    g.fillStyle = '#42E6FF';
    g.fillRect(x + 4, py, 5, 3);
    g.fillStyle = '#FFFFFF';
    g.fillRect(x + 8, py + 1, 2, 1);
    for (let b = 0; b < 3; b++) {
      const bx = x + 10 + ((Math.round(t * 36 + b * 9)) % (w - 12));
      g.fillStyle = combo > 0 ? '#FFE878' : '#74F8FF';
      g.fillRect(bx, py + 1, 4, 1);
    }
    const ey = y + 11 + Math.round(Math.cos(t * 2.4) * 6);
    g.fillStyle = '#FF5876';
    g.fillRect(x + w - 8, ey, 4, 4);
    g.fillStyle = '#FFCF58';
    g.fillRect(x + w - 7, ey + 1, 2, 2);
    // Pass 1: Return boss plasma orb & tiny twin wingman drone!
    const orbX = x + w - 10 - ((Math.round(t * 22)) % (w - 12));
    g.fillStyle = '#FF7AD9';
    g.fillRect(orbX, ey + 2, 2, 2);
    g.fillStyle = '#58F6FF';
    g.fillRect(x + 3, py - 4, 2, 1);
    if (Math.sin(t * 6.5) > 0.72 || combo > 0) {
      g.fillStyle = '#FFF4A8';
      g.fillRect(x + w - 10, ey - 1, 6, 6);
      g.fillStyle = '#FF6E38';
      g.fillRect(x + w - 9, ey, 4, 4);
    }
    drawCrtHud(g, c, t, pct);
  }

  function drawFighter(g, c, t, combo, pct) {
    const { x, y, w, h } = c;
    g.fillStyle = '#241432';
    g.fillRect(x, y, w, h - 7);
    g.fillStyle = '#522238';
    g.fillRect(x, y + 12, w, 8);
    g.fillStyle = '#382218';
    g.fillRect(x, y + h - 7, w, 7);
    g.fillStyle = '#784830';
    g.fillRect(x, y + h - 7, w, 1);
    g.fillStyle = '#FFAE44';
    g.fillRect(x + 2, y + 2, 11, 2);
    g.fillStyle = '#48D8FF';
    g.fillRect(x + w - 13, y + 2, 11, 2);

    const lunge = Math.sin(t * 4.2) > 0.45 ? 2 : 0;
    const f1x = x + 5 + lunge;
    const f2x = x + w - 10 - (lunge ? 0 : 1);
    const fy = y + h - 14;
    g.fillStyle = '#F6F4EC'; g.fillRect(f1x, fy, 4, 7);
    g.fillStyle = '#FF4858'; g.fillRect(f1x, fy, 4, 1);
    g.fillStyle = '#4890FF'; g.fillRect(f2x, fy, 4, 7);
    g.fillStyle = '#FFE068'; g.fillRect(f2x, fy, 4, 1);

    const fCycle = (t * 1.15) % 1;
    if (fCycle < 0.72 || combo > 0) {
      const fx = x + 10 + Math.round((fCycle / 0.72) * (w - 20));
      g.fillStyle = '#4CF6FF'; g.fillRect(fx, fy + 2, 5, 3);
      g.fillStyle = '#FFFFFF'; g.fillRect(fx + 2, fy + 3, 2, 1);
      // Pass 1: Charging energy aura around P1 during fireball cast!
      if (fCycle < 0.22) {
        g.fillStyle = '#8CF8FF';
        g.fillRect(f1x - 1, fy - 1, 6, 1);
      }
    } else {
      g.fillStyle = '#FFE878'; g.fillRect(f2x - 2, fy + 1, 5, 5);
      g.fillStyle = '#FFFFFF'; g.fillRect(f2x - 1, fy + 2, 3, 3);
    }
    drawCrtHud(g, c, t, pct);
  }

  function drawRunner(g, c, t, combo, pct) {
    const { x, y, w, h } = c;
    g.fillStyle = '#0D2234'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1B4B5A'; g.fillRect(x, y + 11, w, 9);
    const scroll = Math.floor(t * 24) % 8;
    g.fillStyle = '#2B8A56'; g.fillRect(x, y + h - 7, w, 2);
    g.fillStyle = '#523426'; g.fillRect(x, y + h - 5, w, 5);
    g.fillStyle = '#38B86E';
    for (let bx = -scroll; bx < w; bx += 8) g.fillRect(x + Math.max(0, bx), y + h - 7, 4, 2);

    const jumpArc = Math.max(0, Math.sin(t * 4.4)) * 7;
    const hy = Math.round(y + h - 12 - jumpArc);
    g.fillStyle = '#48F5A6'; g.fillRect(x + 7, hy, 4, 5);
    g.fillStyle = '#FFF088'; g.fillRect(x + 8, hy, 2, 2);
    for (let i = 0; i < 3; i++) {
      const cx = x + ((Math.round(w - ((t * 20 + i * 11) % w))) % w);
      const cy = y + 9 + (i % 2) * 4;
      g.fillStyle = (Math.floor(t * 8 + i) & 1) ? '#FFE458' : '#FFA834';
      g.fillRect(cx, cy, 2, 3);
    }
    if (combo > 0) { g.fillStyle = '#FFFFFF'; g.fillRect(x + 12, hy - 3, 4, 2); }
    drawCrtHud(g, c, t, pct);
  }

  function drawPuzzle(g, c, t, combo, pct) {
    const { x, y, w, h } = c;
    g.fillStyle = '#0B0F22'; g.fillRect(x, y, w, h);
    const cols = ['#42E6FF', '#FF68A8', '#FFE458', '#48F5A6', '#B478FF'];
    // Stacked tetromino well at bottom
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 7; col++) {
        if (((row * 5 + col * 3) % 4) === 0 && row === 2) continue;
        g.fillStyle = cols[(row + col) % cols.length];
        g.fillRect(x + 2 + col * 4, y + h - 4 - row * 4, 3, 3);
      }
    }
    // Falling active piece
    const fx = x + 6 + (Math.floor(t * 0.9) % 5) * 4;
    const fy = y + 3 + Math.floor(((t * 14) % 12));
    g.fillStyle = combo > 0 ? '#FFFFFF' : '#58F6FF';
    g.fillRect(fx, fy, 6, 3); g.fillRect(fx + 3, fy - 3, 3, 3);
    drawCrtHud(g, c, t, pct);
  }

  function drawContinueScreen(g, c, t) {
    const { x, y, w, h } = c;
    g.fillStyle = '#090F2A'; g.fillRect(x, y, w, h);
    g.fillStyle = '#162862'; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    // Flashing arcade "CONTINUE?" bar + ticking 9..0 countdown pixel digit!
    if ((Math.floor(t * 3.5) & 1) === 0) {
      g.fillStyle = '#FF5868';
      g.fillRect(x + 4, y + 4, w - 8, 3);
      g.fillStyle = '#FFE46B';
      g.fillRect(x + 6, y + 5, w - 12, 1);
    }
    const sec = 9 - (Math.floor(t * 1.1) % 10);
    const dx = x + 13, dy = y + 11;
    // 5x7 crisp pixel digits 0..9
    const GLYPHS = [
      ['111','101','101','101','111'], ['010','110','010','010','111'], ['111','001','111','100','111'],
      ['111','001','111','001','111'], ['101','101','111','001','001'], ['111','100','111','001','111'],
      ['111','100','111','101','111'], ['111','001','001','010','010'], ['111','101','111','101','111'],
      ['111','101','111','001','111'],
    ];
    const pat = GLYPHS[sec];
    g.fillStyle = sec <= 3 ? '#FF5566' : '#FFF498';
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 3; col++) {
        if (pat[r][col] === '1') g.fillRect(dx + col * 2, dy + r * 2, 2, 2);
      }
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.08)';
    g.fillRect(x + 2, y + 1, w - 4, 1);
  }

  const GAME_MODES = ['shmup', 'fighter', 'runner', 'puzzle'];

  const scene = {
    size: [W, H],
    post: 'crt-clear',

    init(api) {
      const r = api.random;
      const winRain = [];
      for (let i = 0; i < 26; i++) winRain.push({ x: 50 + r() * 164, y: 70 + r() * 48, sp: 45 + r() * 35 });
      const skyLights = [];
      for (let i = 0; i < 24; i++) {
        skyLights.push({ x: 52 + Math.floor(r() * 160), y: 74 + Math.floor(r() * 38), ph: r() * 6.28, col: r() < 0.4 ? '#FF78C8' : r() < 0.75 ? '#5CE8FF' : '#FFE084' });
      }

      api._s = {
        clock: () => new Date(),
        t: 0,
        winRain,
        skyLights,
        sparks: [],
        combo: [0, 0, 0],
        cabGame: [0, 1, 2], // clickable per-cabinet live mini-game selector!
        popups: [],          // floating +1UP / WIN! pixel badges!
        nextAutoWin: 9.0,
        train: { active: false, x: 42, nextAt: 7.5 },
        claw: { x: 22, dir: 1, y: 136, dropping: false, phase: 0, grabbed: false, won: false, drops: 0, plushCol: '#FF7AD9', nextDrop: 6.5 },
        visitor: { x: 84, dir: 1, stopIdx: 0, dwell: 3.5, moving: false },
        vendPulse: 0,
        gachaDrop: 0,
        gachaCol: '#FF6898',
        pinballX: 250,
        pinballY: 196,
      };
    },

    step(api, dt) {
      const s = api._s;
      s.t += dt;
      const r = api.random;

      for (const dr of s.winRain) {
        dr.y += dr.sp * dt; dr.x -= 8 * dt;
        if (dr.y > 120) { dr.y = 70; dr.x = 50 + r() * 164; }
        if (dr.x < 48) dr.x = 214;
      }

      if (!s.train.active) {
        s.train.nextAt -= dt;
        if (s.train.nextAt <= 0) { s.train.active = true; s.train.x = 40; s.train.nextAt = 13 + r() * 11; }
      } else {
        s.train.x += 48 * dt;
        if (s.train.x > 224) s.train.active = false;
      }

      // Autonomous arcade KO / victory celebration micro-story!
      s.nextAutoWin -= dt;
      if (s.nextAutoWin <= 0) {
        const who = r() < 0.5 ? 1 : 2;
        s.combo[who] = 1.6;
        s.nextAutoWin = 11 + r() * 8;
      }

      // Working mechanical UFO Catcher Claw inside left glass prize chamber (wins a real plushie every 3rd drop!)
      if (!s.claw.dropping) {
        s.claw.x += s.claw.dir * 6.5 * dt;
        if (s.claw.x > 28) s.claw.dir = -1;
        if (s.claw.x < 18) s.claw.dir = 1;
        s.claw.y = 136; s.claw.grabbed = false; s.claw.won = false;
        s.claw.nextDrop -= dt;
        if (s.claw.nextDrop <= 0) { s.claw.dropping = true; s.claw.phase = 0; s.claw.drops++; s.claw.won = (s.claw.drops % 3) === 0; s.claw.plushCol = ['#FF7AD9', '#56F0FF', '#FFE46B'][s.claw.drops % 3]; s.claw.nextDrop = 8.5 + r() * 6.0; }
      } else {
        s.claw.phase += dt;
        if (s.claw.phase < 1.1) s.claw.y = lerp(136, 158, s.claw.phase / 1.1);
        else if (s.claw.phase < 1.45) { s.claw.y = 158; s.claw.grabbed = true; }
        else if (s.claw.phase < 2.6) s.claw.y = lerp(158, 136, (s.claw.phase - 1.45) / 1.15);
        else if (s.claw.won && s.claw.phase < 3.4) {
          s.claw.y = 136;
          s.claw.x = lerp(s.claw.x, 16, Math.min(1, dt * 4.5));
        } else {
          if (s.claw.won) {
            s.popups.push({ x: 22, y: 132, life: 1.4, col: '#FFE46B' });
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2;
              s.sparks.push({ x: 22, y: 146, vx: Math.cos(a) * 22, vy: Math.sin(a) * 20 - 12, life: 0.75, col: ['#FFE46B', '#FF7AD9', '#56F0FF', '#72FFA8'][k % 4] });
            }
          }
          s.claw.dropping = false; s.claw.grabbed = false; s.claw.won = false;
        }
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        s.popups[i].y -= 10 * dt;
        s.popups[i].life -= dt;
        if (s.popups[i].life <= 0) s.popups.splice(i, 1);
      }

      // Choreographed TRUE-SCALE background visitor (vending machine -> watch Claude -> rhythm -> coin changer!)
      const vStop = VISITOR_STOPS[s.visitor.stopIdx];
      const vdx = vStop.x - s.visitor.x;
      if (Math.abs(vdx) > 2) {
        s.visitor.moving = true;
        s.visitor.dir = vdx > 0 ? 1 : -1;
        s.visitor.x += s.visitor.dir * 13 * dt;
      } else {
        s.visitor.moving = false;
        s.visitor.dwell -= dt;
        if (vStop.act === 'vending' && s.visitor.dwell > 1.5 && s.visitor.dwell < 2.2) s.vendPulse = 1.0;
        if (s.visitor.dwell <= 0) {
          s.visitor.stopIdx = (s.visitor.stopIdx + 1) % VISITOR_STOPS.length;
          s.visitor.dwell = VISITOR_STOPS[s.visitor.stopIdx].dwell;
        }
      }
      s.vendPulse = Math.max(0, s.vendPulse - dt * 1.6);

      s.pinballX = 248 + Math.sin(s.t * 9.2) * 8;
      s.pinballY = 198 + Math.cos(s.t * 11.4) * 9;

      for (let i = 0; i < 3; i++) s.combo[i] = Math.max(0, s.combo[i] - dt * 0.9);
      s.gachaDrop = Math.max(0, s.gachaDrop - dt * 0.85);
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 28 * dt; sp.life -= dt;
        if (sp.life <= 0) s.sparks.splice(i, 1);
      }
    },

    poke(api, x, y) {
      const s = api._s;
      const burst = (cx, cy, col, n) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          s.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * 20, vy: Math.sin(a) * 20 - 10, life: 0.65, col });
        }
      };

      if (y < 122 && x >= 44 && x <= 220) {
        s.train.active = true; s.train.x = 42;
        burst(x, y, '#76EEFF', 6);
      } else if (x < 46 && y >= 115 && y <= 215) {
        s.gachaDrop = 1.0;
        s.gachaCol = ['#FF6898', '#42E6FF', '#FFE068', '#48F2A2'][Math.floor(s.t * 7) % 4];
        s.claw.dropping = true; s.claw.phase = 0; s.claw.won = true; s.claw.plushCol = s.gachaCol;
        burst(26, 168, s.gachaCol, 7);
      } else if (x > 218 && y >= 115 && y <= 230) {
        s.claw.dropping = true; s.claw.phase = 0; s.claw.won = true;
        burst(x, y, '#FF78D8', 8);
      } else {
        let idx = 1;
        if (x < 106) idx = 0;
        else if (x > 160) idx = 2;
        s.combo[idx] = 2.0;
        s.cabGame[idx] = (s.cabGame[idx] + 1) % GAME_MODES.length; // switch live CRT game on click!
        s.popups.push({ x: CABS[idx].stoolX, y: 174, life: 1.3, col: CABS[idx].accent });
        burst(CABS[idx].stoolX, 192, CABS[idx].accent, 9);
      }
    },

    draw(api, g) {
      const s = api._s;
      const qh = global.location && global.location.search ? parseFloat(new URLSearchParams(global.location.search).get('hour')) : NaN;
      const now = s.clock();
      const hour = Number.isFinite(qh) ? qh : now.getHours() + now.getMinutes() / 60;
      const ph = roomPhase(hour);
      const t = s.t;
      const readings = typeof api.readings === 'function' ? api.readings() : null;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const rainy = wObj && (wObj.kind === 'rain' || wObj.kind === 'storm');

      g.imageSmoothingEnabled = false;

      // 1. Baked 4-phase Hi-Bit Akihabara game center plate
      const drewAtlas = drawFrame(api, g, 'night', 0, 0, 1);
      if (drewAtlas) {
        if (ph.day > 0.02) drawFrame(api, g, 'day', 0, 0, ph.day);
        if (ph.dawn > 0.02) drawFrame(api, g, 'dawn', 0, 0, ph.dawn * 0.88);
        if (ph.dusk > 0.02) drawFrame(api, g, 'dusk', 0, 0, ph.dusk * 0.88);
      } else {
        g.fillStyle = '#121028';
        g.fillRect(0, 0, W, H);
      }

      // 2. PANORAMIC BACK WINDOW (occluded behind real mullions via `occ_window` below!)
      for (const sl of s.skyLights) {
        if (Math.sin(t * 2.2 + sl.ph) > 0.1) { g.globalAlpha = 0.72; g.fillStyle = sl.col; g.fillRect(sl.x, sl.y, 2, 1); }
      }
      g.globalAlpha = 1;
      if (s.train.active) drawSprite(api, g, 'train', s.train.x, 111, false, 1.0);
      g.strokeStyle = 'rgba(182, 224, 255, 0.30)';
      g.lineWidth = 1;
      for (const dr of s.winRain) {
        g.beginPath();
        g.moveTo(Math.round(dr.x), Math.round(dr.y));
        g.lineTo(Math.round(dr.x - 1), Math.round(dr.y + (rainy ? 6 : 4)));
        g.stroke();
      }
      if (drewAtlas) {
        drawFrame(api, g, 'occ_window_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_window_day', 0, 0, ph.day);
      }

      // 3. Animated Overhead Ceiling CRT Tournament Monitors
      for (let i = 0; i < CEILING_CRTS.length; i++) {
        const [cx, cy, cw, ch, col] = CEILING_CRTS[i];
        g.globalAlpha = 0.82;
        g.fillStyle = col;
        const px = cx + ((Math.floor(t * 11 + i * 5)) % Math.max(2, cw - 3));
        const py = cy + 2 + Math.round(Math.sin(t * 4 + i * 2) * 1.5 + 1.5);
        g.fillRect(px, py, 2, 2);
        g.fillStyle = '#FFFFFF';
        g.fillRect(cx, cy, Math.max(2, Math.round((Math.sin(t * 2.5 + i) * 0.5 + 0.5) * (cw - 2))), 1);
      }
      g.globalAlpha = 1;

      // 4. TRUE-SCALE 14x26 Strolling Background Visitor (walks BEHIND the 3 foreground candy cabinets!)
      if (s.vendPulse > 0.05) {
        const vg = g.createRadialGradient(71, 134, 2, 71, 134, 22);
        vg.addColorStop(0, `rgba(118, 240, 255, ${(s.vendPulse * 0.38).toFixed(2)})`);
        vg.addColorStop(1, 'rgba(118, 240, 255, 0)');
        g.fillStyle = vg;
        g.fillRect(49, 112, 44, 44);
      }
      const vFrame = s.visitor.moving ? `visitor_${Math.floor(t * 5.2) % 4}` : 'visitor_1';
      drawSprite(api, g, vFrame, s.visitor.x, 146, s.visitor.dir < 0, 1.0);

      // REAL FOREGROUND CANDY CABINETS OCCLUDER (clips background visitor's legs naturally behind cabinets!)
      if (drewAtlas) {
        drawFrame(api, g, 'occ_cabs_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_cabs_day', 0, 0, ph.day);
      }

      // 5. Rhythm Dance Machine + Pinball + Mechanical UFO Catcher Claw!
      const beat = Math.floor(t * 4.0) % 4;
      const padCols = ['#FF55B8', '#42E6FF', '#FFE058', '#48F2A2'];
      g.fillStyle = padCols[beat];
      g.globalAlpha = 0.72;
      g.fillRect(212 + (beat % 2) * 8, 162 + Math.floor(beat / 2) * 5, 6, 3);
      g.globalAlpha = 1;
      for (let eb = 0; eb < 4; eb++) {
        const eh = 2 + Math.round((Math.sin(t * 9 + eb * 1.4) * 0.5 + 0.5) * 6);
        g.globalAlpha = 0.85;
        g.fillStyle = padCols[eb];
        g.fillRect(221 + eb * 3, 136 - eh, 2, eh);
      }
      g.globalAlpha = 1;
      g.fillStyle = (Math.floor(t * 8) & 1) ? '#FFE868' : '#FF58A8';
      g.fillRect(246, 192, 3, 3);
      g.fillStyle = '#FFFFFF';
      g.fillRect(Math.round(s.pinballX), Math.round(s.pinballY), 2, 2);

      const cx = Math.round(s.claw.x), cy = Math.round(s.claw.y);
      g.fillStyle = '#B8D4E8';
      g.fillRect(cx, 130, 1, Math.max(2, cy - 130));
      drawSprite(api, g, s.claw.grabbed ? 'claw_grab' : 'claw_open', cx, cy, false, 1.0);
      if (s.claw.grabbed && s.claw.won) {
        // Cute prize plushie dangling triumphantly inside the claw!
        g.fillStyle = s.claw.plushCol;
        g.fillRect(cx - 2, cy + 3, 5, 5);
        g.fillStyle = '#FFFFFF';
        g.fillRect(cx - 1, cy + 4, 1, 1); g.fillRect(cx + 1, cy + 4, 1, 1);
      }
      if (s.gachaDrop > 0.05) {
        const gy = Math.round(lerp(156, 176, 1 - s.gachaDrop));
        g.fillStyle = s.gachaCol; g.fillRect(42, gy, 4, 4);
        g.fillStyle = '#FFFFFF';  g.fillRect(42, gy, 2, 2);
      }

      // 6. THREE HERO SEGA ASTRO-CITY CANDY CABINETS: Reactive Live Mini-Games + CONTINUE? 9..8..7 + Backlit Marquee Quota!
      for (let i = 0; i < CABS.length; i++) {
        const c = CABS[i];
        const pct = providerPct(readings, c.key);
        const col = quotaColor(pct);
        const mode = GAME_MODES[s.cabGame[i] % GAME_MODES.length];

        if (pct !== null && pct <= 5) {
          drawContinueScreen(g, c, t);
        } else if (mode === 'shmup') drawShmup(g, c, t, s.combo[i], pct);
        else if (mode === 'fighter') drawFighter(g, c, t, s.combo[i], pct);
        else if (mode === 'runner') drawRunner(g, c, t, s.combo[i], pct);
        else drawPuzzle(g, c, t, s.combo[i], pct);

        // ARCADE-EXCLUSIVE DIEGETIC QUOTA: Directly inside the cabinet's illuminated top marquee lightbox (y=159..168)!
        if (pct === null) {
          // Honest unknown: unpowered dim slate marquee glass (never fakes zero!)
          g.globalAlpha = 0.72;
          g.fillStyle = '#202A3A';
          g.fillRect(c.mx, c.my, c.mw, c.mh);
          g.globalAlpha = 1;
        } else {
          // Dim the unfilled right half of the backlit marquee naturally so glowing marquee width = remaining quota!
          const litW = Math.max(pct > 0 ? 4 : 0, Math.round((pct / 100) * c.mw));
          if (litW < c.mw) {
            g.globalAlpha = 0.68;
            g.fillStyle = '#121526';
            g.fillRect(c.mx + litW, c.my, c.mw - litW, c.mh);
            g.globalAlpha = 1;
          }
          // Crisp 2px arcade status trim directly along bottom edge of marquee glass + soft backlit bloom!
          g.fillStyle = col;
          g.fillRect(c.mx + 1, c.my + c.mh - 2, Math.max(2, litW - 2), 2);
          const mg = g.createRadialGradient(c.mx + litW / 2, c.my + 5, 2, c.mx + litW / 2, c.my + 5, 22);
          mg.addColorStop(0, `rgba(${c.rgb}, ${(0.12 + ph.night * 0.08).toFixed(2)})`);
          mg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = mg;
          g.fillRect(c.mx - 10, c.my - 12, c.mw + 20, 32);
        }

        // Synchronized CRT screen radiance flickering onto joystick deck & carpet + Pass 2: coin-slot LED & carpet neon bounce!
        const gA = 0.13 + ph.night * 0.08 + (s.combo[i] > 0 ? 0.18 : 0) + 0.02 * Math.sin(t * 14 + i);
        const cg = g.createRadialGradient(c.stoolX, 200, 3, c.stoolX, 204, 26);
        cg.addColorStop(0, `rgba(${c.rgb}, ${gA.toFixed(2)})`);
        cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = cg;
        g.fillRect(c.stoolX - 26, 178, 52, 52);
        // Glowing red coin-return slot LED on every Astro-City cabinet front panel!
        g.fillStyle = (Math.sin(t * 3.2 + i * 1.9) > -0.3) ? '#FF4858' : '#7A1A28';
        g.fillRect(c.stoolX - 1, 232, 2, 2);
        // Subtle neon reflection pool shimmering across dark 90s checkerboard carpet beneath stools
        g.globalAlpha = 0.12 + 0.04 * Math.sin(t * 5.2 + i * 2.1);
        g.fillStyle = c.accent;
        g.fillRect(c.stoolX - 12, 262 + (i % 2) * 3, 24, 2);
        g.globalAlpha = 1;
      }

      // 7. TRUE-PERSPECTIVE Seated 90s Gamers (26x45 — hips seated cleanly ON TOP of red vinyl cushions at y=245..249,
      //    leaving 100% of the red stool front rims, chrome posts & bases completely clear — ZERO legs in front of stools!)
      const gbFrame = s.combo[1] > 0.2 ? 'gamer_b_win' : ((Math.floor(t * 6.5 + 1) & 1) ? 'gamer_b_1' : 'gamer_b_0');
      // Soft seated contact shadow directly on top of the red vinyl cushion
      g.globalAlpha = 0.34;
      g.fillStyle = '#180A18';
      g.fillRect(124, 247, 18, 2);
      g.fillRect(182, 247, 18, 2);
      g.globalAlpha = 1;
      drawSprite(api, g, gbFrame, 133, 226, false, 1.0);

      const gaFrame = s.combo[2] > 0.2 ? 'gamer_a_win' : ((Math.floor(t * 7.5) & 1) ? 'gamer_a_1' : 'gamer_a_0');
      drawSprite(api, g, gaFrame, 191, 226, false, 1.0);

      // 8. Ceiling Neon Flicker Halos, Pass 3: Drifting Neon Dust Motes & Combo Sparkles
      const neonA = 0.14 + ph.night * 0.10 + 0.03 * Math.sin(t * 8.5);
      for (const [nx, ny, rgb] of [
        [48, 8, '255, 92, 212'], [218, 8, '255, 184, 78'],
        [74, 34, '72, 232, 255'], [192, 34, '72, 232, 255'],
      ]) {
        const ng = g.createRadialGradient(nx, ny, 2, nx, ny, 24);
        ng.addColorStop(0, `rgba(${rgb}, ${neonA.toFixed(2)})`);
        ng.addColorStop(1, `rgba(${rgb}, 0)`);
        g.fillStyle = ng;
        g.fillRect(nx - 24, ny - 24, 48, 48);
      }
      // Pass 3: Lazy neon-tinted dust motes catching ceiling CRT beams across the Akihabara arcade!
      for (let dm = 0; dm < 8; dm++) {
        const dmx = Math.round(36 + ((dm * 31 + t * (2.6 + (dm % 3) * 0.8)) % 198));
        const dmy = Math.round(52 + (dm % 4) * 34 + Math.sin(t * 1.1 + dm * 1.7) * 6);
        g.globalAlpha = 0.28 + 0.18 * Math.sin(t * 2.8 + dm);
        g.fillStyle = (dm % 3 === 0) ? '#76EEFF' : (dm % 3 === 1) ? '#FF8CD8' : '#FFE494';
        g.fillRect(dmx, dmy, 1, 1);
      }
      g.globalAlpha = 1;
      for (const sp of s.sparks) {
        g.globalAlpha = clamp(sp.life * 1.5, 0, 1);
        g.fillStyle = sp.col;
        g.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
      }
      // Crisp floating "+1UP" pixel popups above cabinets & claw machine!
      for (const pop of s.popups) {
        g.globalAlpha = clamp(pop.life, 0, 1);
        const px = Math.round(pop.x - 6), py = Math.round(pop.y);
        g.fillStyle = '#0C1022'; g.fillRect(px - 1, py - 1, 14, 7);
        g.fillStyle = pop.col;
        // "+1UP" compact pixel glyphs
        g.fillRect(px + 1, py + 1, 1, 3); g.fillRect(px, py + 2, 3, 1); // +
        g.fillRect(px + 4, py + 1, 1, 4); // 1
        g.fillRect(px + 6, py + 1, 1, 4); g.fillRect(px + 8, py + 1, 1, 4); g.fillRect(px + 6, py + 4, 3, 1); // U
        g.fillRect(px + 10, py + 1, 1, 4); g.fillRect(px + 10, py + 1, 3, 1); g.fillRect(px + 12, py + 1, 1, 2); g.fillRect(px + 10, py + 3, 3, 1); // P
      }
      g.globalAlpha = 1;
    },
  };

  if (global.TabletGames && typeof global.TabletGames.define === 'function') {
    global.TabletGames.define('arcade', scene);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { scene, roomPhase, quotaColor, CABS };
  }
})(typeof window !== 'undefined' ? window : globalThis);
