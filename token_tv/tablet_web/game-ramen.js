/* MIDNIGHT RAMEN — Studio-Grade 16-bit Hi-Bit Rainy Tokyo Shinjuku Yokocho Alley (267 x 427, 30 Hz).
 *
 * Studio Pass 1 (Prompts 1 -> 2 -> 3 -> 4):
 *  - P1 Real Depth Occluders: `occ_counter_night/day` puts our TRUE-SCALE 18x20 Ramen Chef genuinely BEHIND the
 *    wooden counter, boiling copper cauldron & bamboo steamers; `occ_lanterns_night/day` lets tall TRUE-SCALE
 *    umbrella pedestrians walk organically BEHIND the hanging chochin lanterns!
 *  - P2 True Architectural Proportions, 4-Frame Stride & Wet Reflections: 42px-tall umbrella walkers scaled
 *    truthfully to the 36px parked bicycle & 56px doorways, 34px seated customer resting solidly on the wooden
 *    stool, petite 11x9 calico cat, grounded wet contact shadows, real vertical rippling cobblestone reflections,
 *    and subtle wind-fluttering noren curtain hem!
 *  - P3 Living Micro-Story Choreography: Chef stirs broth -> fires golden wok flame -> tosses steaming noodles ->
 *    slides fresh bowl warmth toward the seated customer who nods & slurps; calico cat watches & pounces raindrops;
 *    delivery scooter splashes through wet puddles with warm headlight cone!
 *  - P4 Ramen-Exclusive Diegetic Quotas (ZERO black LED box!): The THREE real hanging paper Chochin Lanterns
 *    across the alley string (`136,136`, `160,140`, `183,139`) act as living glowing quota lanterns — filling from
 *    bottom up with warm paper glow + delicate colored silk tassel underneath (dim unlit slate paper when unknown!),
 *    plus synchronized golden wok-fire bounce lighting over the counter and wet alley cobbles!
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

  function dayPhase(hour) {
    const h = ((hour % 24) + 24) % 24;
    const dawn = Math.exp(-Math.pow((h - 6.3) / 1.1, 2));
    const dusk = Math.exp(-Math.pow((h - 18.5) / 1.15, 2));
    const day = smoothstep(5.9, 8.3, h) * (1 - smoothstep(17.1, 19.5, h));
    const night = clamp(1 - day - 0.55 * (dawn + dusk), 0, 1);
    return { dawn, day, dusk, night };
  }

  function quotaColor(pct) {
    if (typeof pct !== 'number' || !Number.isFinite(pct)) return '#566880';
    if (pct >= 60) return '#3BF29C';
    if (pct >= 28) return '#FFBA49';
    return '#FF5A5F';
  }

  function providerPct(readings, key) {
    const p = readings && readings.providers && readings.providers[key];
    if (!p || typeof p !== 'object') return null;
    const w = p.weekly && typeof p.weekly.remaining === 'number' ? p.weekly.remaining : null;
    const f = p.five_hour && typeof p.five_hour.remaining === 'number' ? p.five_hour.remaining : null;
    return Number.isFinite(w) ? clamp(w, 0, 100) : Number.isFinite(f) ? clamp(f, 0, 100) : null;
  }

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

  function drawSpriteScaled(api, g, name, cx, footY, scale, flipX, alpha) {
    const fr = api.json && api.json.frames && api.json.frames[name];
    if (!api.atlas || !fr) return false;
    const dw = Math.max(4, Math.round(fr[2] * scale));
    const dh = Math.max(4, Math.round(fr[3] * scale));
    const x = Math.round(cx - dw / 2);
    const y = Math.round(footY - dh);
    g.save();
    if (alpha !== undefined && alpha < 0.999) g.globalAlpha = clamp(alpha, 0, 1);
    if (flipX) {
      g.translate(x + dw, y);
      g.scale(-1, 1);
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], 0, 0, dw, dh);
    } else {
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], x, y, dw, dh);
    }
    g.restore();
    return true;
  }

  // Real alley perspective: far misty doors (y=218, scale 0.44 -> 40px) -> mid alley (68px doors) -> foreground beside 63px bike & 92px vending machine (y=288, scale 1.0 -> 92px!)
  function alleyPos(z) {
    const xCenter = lerp(196, 174, z);
    const yFoot = lerp(218, 290, z);
    const scale = lerp(0.44, 1.0, z);
    return { xCenter, yFoot, scale };
  }

  // Ramen-exclusive diegetic quotas: THE 3 REAL HANGING CHOCHIN PAPER LANTERNS across the alley!
  const QUOTA_LANTERNS = [
    { key: 'codex',  x: 136, y: 136, tassel: '#42E6FF' },
    { key: 'claude', x: 160, y: 140, tassel: '#FFA046' },
    { key: 'gemini', x: 183, y: 139, tassel: '#48F2A2' },
  ];

  const EXTRA_LANTERNS = [
    [206, 135, '#FFC85C', 0.9],
    [229, 127, '#FF763A', 0.9],
    [142, 191, '#FF7838', 1.15],
  ];

  const WALKER_TYPES = ['walk_red', 'walk_yel', 'walk_cyn', 'walk_clr'];

  const scene = {
    size: [W, H],
    post: 'crt-clear',

    init(api) {
      const r = api.random;
      const rain = [];
      for (let i = 0; i < 68; i++) {
        rain.push({ x: r() * W, y: r() * H, len: 5 + r() * 7, sp: 118 + r() * 82, alpha: 0.16 + r() * 0.24 });
      }
      const steam = [];
      for (let i = 0; i < 20; i++) {
        const isBowl = i >= 15;
        steam.push({
          isBowl,
          x: isBowl ? 98 + r() * 8 : 50 + r() * 14,
          y: isBowl ? 216 + r() * 10 : 192 + r() * 18,
          vy: isBowl ? 4 + r() * 4 : 7 + r() * 7,
          vx: (r() - 0.35) * 3.5,
          size: isBowl ? 2 : (2 + Math.floor(r() * 3)),
          life: r(),
        });
      }
      const ripples = [];
      for (let i = 0; i < 14; i++) {
        ripples.push({ x: 64 + r() * 172, y: 256 + r() * 98, age: r() * 1.4, maxAge: 0.9 + r() * 0.7 });
      }
      const walkers = [
        { type: 'walk_red', z: 0.10, vz:  0.048, lane: -13, phase: 0.2, stepAccum: 0, lastStep: -1, glance: 0, glanced: false },
        { type: 'walk_yel', z: 0.90, vz: -0.044, lane:  12, phase: 2.1, stepAccum: 0, lastStep: -1, glance: 0, glanced: false },
        { type: 'walk_clr', z: 0.52, vz:  0.040, lane:  -1, phase: 4.0, stepAccum: 0, lastStep: -1, glance: 0, glanced: false },
      ];
      const skyWindows = [];
      for (let i = 0; i < 18; i++) {
        skyWindows.push({ x: 142 + Math.floor(r() * 82), y: 52 + Math.floor(r() * 68), phase: r() * 6.28, col: r() < 0.65 ? '#FFE09A' : '#A6EEFF' });
      }

      api._s = {
        clock: () => new Date(),
        t: 0,
        rain,
        steam,
        ripples,
        walkers,
        skyWindows,
        sparks: [],
        chef: { toss: 0, flame: 0, nextToss: 5.0 },
        cat: { awake: 0, jump: 0, nextAct: 6.2 },
        cyclist: { active: false, z: 0.05, vz: 0.24, nextAt: 9.0 },
        crow: { x: 158, hop: 0, nextHop: 4.8 },
        lanternAng: 0,
        lanternVel: 0,
        vendingFlash: 0,
        neonPulse: 0,
        shojiShadow: { x: 56, dir: 1 },
        // Rare WOW events: Alley lightning, visiting salaryman at stool 2, & counter cat chashu toss!
        lightning: 0,
        nextLightning: 19 + r() * 16,
        visitor: { state: 'away', timer: 14 + r() * 14, x: 162 },
        catToss: { active: false, phase: 0, nextAt: 26 + r() * 20 },
      };
    },

    step(api, dt) {
      const s = api._s;
      s.t += dt;
      const r = api.random;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const rainBoost = wObj && (wObj.kind === 'rain' || wObj.kind === 'storm') ? 1.5 : 1.0;

      for (const drop of s.rain) {
        drop.x -= 24 * dt * rainBoost;
        drop.y += drop.sp * dt * rainBoost;
        if (drop.y > H) { drop.y = -drop.len; drop.x = r() * (W + 30); }
        if (drop.x < -8) drop.x = W + 4;
      }

      for (const p of s.steam) {
        p.y -= p.vy * (1 + (!p.isBowl ? s.chef.flame * 0.9 : 0)) * dt;
        p.x += (p.vx + Math.sin(s.t * 2.4 + p.y * 0.14) * 3.0) * dt;
        p.life -= dt * 0.42;
        if (p.life <= 0 || p.y < (p.isBowl ? 196 : 166)) {
          p.x = p.isBowl ? 98 + r() * 8 : 48 + r() * 16;
          p.y = p.isBowl ? 220 + r() * 4 : 206 + r() * 4;
          p.life = 0.8 + r() * 0.3;
        }
      }

      for (const rp of s.ripples) {
        rp.age += dt * rainBoost;
        if (rp.age >= rp.maxAge) { rp.age = 0; rp.x = 64 + r() * 172; rp.y = 256 + r() * 96; }
      }

      for (const w of s.walkers) {
        // Living micro-story: pedestrians passing right beside the glowing ramen stall briefly decelerate & peek inside!
        if (w.glance > 0) {
          w.glance = Math.max(0, w.glance - dt);
        } else {
          if (!w.glanced && w.vz > 0 && w.z > 0.58 && w.z < 0.72 && r() < 0.015) {
            w.glance = 1.6 + r() * 1.1;
            w.glanced = true;
          }
          const nearStallSlow = (w.z > 0.52 && w.z < 0.74 && !w.glanced) ? 0.84 : 1.0;
          const speed = w.vz * nearStallSlow * (0.94 + 0.08 * Math.sin(s.t * 1.3 + w.phase));
          w.z += speed * dt;
          w.stepAccum += Math.abs(speed) * dt * 152;
          const stepBeat = Math.floor(w.stepAccum) % 8;
          // Grounded boot-strike puddle ripple + tiny raindrop splash droplets every heel contact!
          if (stepBeat !== w.lastStep && (stepBeat === 0 || stepBeat === 4) && w.z > 0.20 && w.z < 0.98) {
            const p = alleyPos(clamp(w.z, 0, 1));
            const wx = p.xCenter + w.lane * p.scale;
            const fx = wx + (stepBeat === 0 ? -2.5 : 2.5) * p.scale;
            s.ripples.push({ x: fx, y: p.yFoot, age: 0, maxAge: 0.72 });
            if (s.ripples.length > 22) s.ripples.shift();
            if (s.sparks.length < 28 && p.scale > 0.58) {
              for (let k = 0; k < 2; k++) {
                s.sparks.push({ x: fx, y: p.yFoot - 1, vx: (k === 0 ? -1 : 1) * (6 + r() * 7), vy: -10 - r() * 8, life: 0.26, col: '#B8ECFF' });
              }
            }
          }
          w.lastStep = stepBeat;
        }
        if (w.z > 1.06) {
          w.z = 0.02;
          w.type = WALKER_TYPES[Math.floor(r() * WALKER_TYPES.length)];
          w.lane = (r() - 0.5) * 20;
          w.vz = 0.036 + r() * 0.020;
          w.glanced = false;
        } else if (w.z < -0.02) {
          w.z = 1.02;
          w.type = WALKER_TYPES[Math.floor(r() * WALKER_TYPES.length)];
          w.lane = (r() - 0.5) * 20;
          w.vz = -(0.036 + r() * 0.018);
          w.glanced = false;
        }
      }

      if (!s.cyclist.active) {
        s.cyclist.nextAt -= dt;
        if (s.cyclist.nextAt <= 0) { s.cyclist.active = true; s.cyclist.z = 0.02; s.cyclist.nextAt = 16 + r() * 14; }
      } else {
        s.cyclist.z += s.cyclist.vz * dt;
        if (r() < 0.35) {
          const p = alleyPos(clamp(s.cyclist.z, 0, 1));
          s.ripples.push({ x: p.xCenter + 4, y: p.yFoot, age: 0, maxAge: 0.7 });
          if (s.ripples.length > 20) s.ripples.shift();
        }
        if (s.cyclist.z > 1.12) s.cyclist.active = false;
      }

      s.chef.nextToss -= dt;
      if (s.chef.nextToss <= 0) { s.chef.toss = 1.45; s.chef.flame = 1.0; s.chef.nextToss = 8.0 + r() * 6.0; }
      if (s.chef.toss > 0) s.chef.toss = Math.max(0, s.chef.toss - dt);
      if (s.chef.flame > 0) s.chef.flame = Math.max(0, s.chef.flame - dt * 1.05);

      s.cat.nextAct -= dt;
      if (s.cat.nextAct <= 0) { s.cat.awake = 2.0; s.cat.jump = 0.45; s.cat.nextAct = 9.0 + r() * 7.0; }
      if (s.cat.awake > 0) s.cat.awake = Math.max(0, s.cat.awake - dt);
      if (s.cat.jump > 0) s.cat.jump = Math.max(0, s.cat.jump - dt);

      s.crow.nextHop -= dt;
      if (s.crow.nextHop <= 0) { s.crow.hop = 0.35; s.crow.x = clamp(s.crow.x + (r() < 0.5 ? -8 : 8), 132, 186); s.crow.nextHop = 5 + r() * 6; }
      if (s.crow.hop > 0) s.crow.hop = Math.max(0, s.crow.hop - dt);

      const spring = -14 * s.lanternAng - 2.6 * s.lanternVel;
      s.lanternVel += spring * dt;
      s.lanternAng += s.lanternVel * dt;

      s.shojiShadow.x += s.shojiShadow.dir * 3.0 * dt;
      if (s.shojiShadow.x > 84) s.shojiShadow.dir = -1;
      if (s.shojiShadow.x < 50) s.shojiShadow.dir = 1;

      s.vendingFlash = Math.max(0, s.vendingFlash - dt * 1.4);
      s.neonPulse = Math.max(0, s.neonPulse - dt * 1.5);

      // Storm lightning flash illuminating the wet Tokyo alley & puddles!
      s.nextLightning -= dt;
      if (s.nextLightning <= 0) {
        s.lightning = 0.24;
        s.nextLightning = (rainBoost > 1.2 ? 12 : 24) + r() * 18;
      }
      if (s.lightning > 0) s.lightning = Math.max(0, s.lightning - dt);

      // Visiting Salaryman micro-story: walks up, sits on 2nd wooden stool, eats steaming ramen & leaves happy!
      s.visitor.timer -= dt;
      if (s.visitor.state === 'away' && s.visitor.timer <= 0) {
        s.visitor.state = 'enter'; s.visitor.timer = 2.4; s.visitor.x = 154;
      } else if (s.visitor.state === 'enter') {
        s.visitor.x = lerp(124, 154, clamp(s.visitor.timer / 2.4, 0, 1));
        if (s.visitor.timer <= 0) { s.visitor.state = 'eat'; s.visitor.timer = 9.0; s.visitor.x = 124; }
      } else if (s.visitor.state === 'eat') {
        if (s.visitor.timer <= 0) { s.visitor.state = 'leave'; s.visitor.timer = 2.4; }
      } else if (s.visitor.state === 'leave') {
        s.visitor.x = lerp(156, 124, clamp(s.visitor.timer / 2.4, 0, 1));
        if (s.visitor.timer <= 0) { s.visitor.state = 'away'; s.visitor.timer = 22 + r() * 18; }
      }

      // Rare Event: Cheeky alley cat leaps onto the counter while chef tosses a sizzling chashu tidbit!
      if (!s.catToss.active) {
        s.catToss.nextAt -= dt;
        if (s.catToss.nextAt <= 0) { s.catToss.active = true; s.catToss.phase = 0; s.chef.toss = 1.2; s.catToss.nextAt = 34 + r() * 22; }
      } else {
        s.catToss.phase += dt;
        if (s.catToss.phase >= 3.2) s.catToss.active = false;
      }
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 26 * dt; sp.life -= dt;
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

      if ((x < 34 && y >= 165 && y <= 250) || (x > 224 && y >= 175 && y <= 275)) {
        s.vendingFlash = 1.0;
        burst(x > 130 ? 244 : 18, 224, '#7CEEFF', 7);
      } else if ((x > 192 && y >= 175 && y <= 220) || Math.hypot(x - 134, y - 242) < 18) {
        s.cat.awake = 3.2; s.cat.jump = 0.65;
        s.catToss.active = true; s.catToss.phase = 0; s.chef.toss = 1.1;
        burst(134, 234, '#FF9EBA', 6);
      } else if (x >= 35 && x <= 160 && y >= 155 && y <= 238) {
        s.chef.toss = 1.6; s.chef.flame = 1.3;
        burst(62, 198, '#FFBE44', 8);
      } else if (y < 95) {
        s.neonPulse = 1.0; s.crow.hop = 0.5; s.lightning = 0.22;
        burst(x, y, '#FFE27A', 5);
      } else if (y >= 95 && y < 155) {
        s.lanternVel = 4.6;
        burst(x, y, '#FF9442', 7);
      } else {
        s.cyclist.active = true; s.cyclist.z = 0.08;
        s.ripples.push({ x: clamp(x, 60, 240), y: clamp(y, 240, 345), age: 0, maxAge: 1.1 });
        if (s.ripples.length > 20) s.ripples.shift();
        burst(x, y, '#8CE8FF', 6);
      }
    },

    draw(api, g) {
      const s = api._s;
      const qh = global.location && global.location.search ? parseFloat(new URLSearchParams(global.location.search).get('hour')) : NaN;
      const now = s.clock();
      const hour = Number.isFinite(qh) ? qh : now.getHours() + now.getMinutes() / 60;
      const ph = dayPhase(hour);
      const t = s.t;
      const readings = typeof api.readings === 'function' ? api.readings() : null;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const rainGain = wObj && (wObj.kind === 'rain' || wObj.kind === 'storm') ? 1.3 : 0.85;

      g.imageSmoothingEnabled = false;

      // 1. Baked 4-phase Hi-Bit pixel-art Shinjuku alley base
      const drewAtlas = drawFrame(api, g, 'night', 0, 0, 1);
      if (drewAtlas) {
        if (ph.day > 0.02) drawFrame(api, g, 'day', 0, 0, ph.day);
        if (ph.dawn > 0.02) drawFrame(api, g, 'dawn', 0, 0, ph.dawn * 0.88);
        if (ph.dusk > 0.02) drawFrame(api, g, 'dusk', 0, 0, ph.dusk * 0.88);
      } else {
        g.fillStyle = '#0D1422';
        g.fillRect(0, 0, W, H);
      }

      // 2. Distant Tokyo skyline twinkling windows, perched crow, upstairs shoji silhouette & spinning AC fan
      const winAlpha = clamp(0.25 + ph.night * 0.75 + ph.dusk * 0.45, 0, 1);
      for (const sw of s.skyWindows) {
        if (Math.sin(t * 0.9 + sw.phase) > 0.15) {
          g.globalAlpha = winAlpha * 0.75;
          g.fillStyle = sw.col;
          g.fillRect(sw.x, sw.y, 2, 1);
        }
      }
      g.globalAlpha = 1;
      const crowY = 66 - Math.sin(clamp(s.crow.hop / 0.35, 0, 1) * Math.PI) * 5;
      drawSpriteScaled(api, g, s.crow.hop > 0 ? 'crow_1' : 'crow_0', s.crow.x, crowY, 1, false, 1);

      g.globalAlpha = 0.20 * (0.4 + ph.night * 0.6);
      g.fillStyle = '#522810';
      g.fillRect(Math.round(s.shojiShadow.x), 74, 8, 18);
      g.fillRect(Math.round(s.shojiShadow.x + 1), 69, 6, 5);
      g.globalAlpha = 1;

      const fanAng = t * 9.0;
      g.strokeStyle = 'rgba(28, 36, 48, 0.75)';
      g.lineWidth = 1;
      for (let b = 0; b < 3; b++) {
        const a = fanAng + (b * Math.PI * 2) / 3;
        g.beginPath();
        g.moveTo(20, 102);
        g.lineTo(Math.round(20 + Math.cos(a) * 6), Math.round(102 + Math.sin(a) * 6));
        g.stroke();
      }

      // 3. TRUE-SCALE 28x42 RAMEN MASTER drawn BEHIND `occ_counter` so he stands genuinely behind counter, cauldron & under noren!
      const chefFrame = s.chef.toss > 0
        ? ((Math.floor(t * 10) & 1) ? 'chef_1' : 'chef_2')
        : ((Math.floor(t * 2.2) & 1) ? 'chef_0' : 'chef_2');
      drawSpriteScaled(api, g, chefFrame, 72, 232, 1.0, false, 1);

      // REAL FOREGROUND COUNTER + CAULDRON + STEAMERS OCCLUDER (clips chef's waist cleanly behind the wooden counter!)
      if (drewAtlas) {
        drawFrame(api, g, 'occ_counter_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_counter_day', 0, 0, ph.day);
      }

      // 4. Dramatic Golden Wok Fire Burst + Synchronized Counter/Alley Bounce Glow + Cauldron & Bowl Steam!
      if (s.chef.flame > 0.05) {
        const fl = clamp(s.chef.flame, 0, 1);
        const rg = g.createRadialGradient(56, 200, 2, 56, 198, 32);
        rg.addColorStop(0, `rgba(255, 228, 120, ${(fl * 0.70).toFixed(2)})`);
        rg.addColorStop(0.5, `rgba(255, 118, 36, ${(fl * 0.42).toFixed(2)})`);
        rg.addColorStop(1, 'rgba(255, 96, 24, 0)');
        g.fillStyle = rg;
        g.fillRect(24, 166, 64, 64);
        for (let i = 0; i < 6; i++) {
          const fx = 50 + i * 2 + Math.round(Math.sin(t * 26 + i) * 2);
          const fh = Math.round((6 + ((i * 5) % 9)) * fl);
          g.fillStyle = i % 2 === 0 ? '#FFF2A0' : '#FF7E26';
          g.fillRect(fx, 204 - fh, 2, fh);
        }
        // Synchronized warm fire reflection shimmering onto the wet cobbles below + Pass 1 sizzling wok ember sparks!
        g.globalAlpha = fl * 0.22;
        g.fillStyle = '#FF9C3E';
        g.fillRect(58, 286, 24, 6);
        g.fillRect(62, 296, 18, 4);
        g.globalAlpha = fl * 0.85;
        for (let k = 0; k < 4; k++) {
          const ex = Math.round(52 + k * 4 + Math.sin(t * 21 + k * 2.1) * 4);
          const ey = Math.round(196 - ((t * 28 + k * 9) % 18));
          g.fillStyle = k % 2 ? '#FFE894' : '#FF8432';
          g.fillRect(ex, ey, 1, 1);
        }
        g.globalAlpha = 1;
      }

      for (const p of s.steam) {
        g.globalAlpha = clamp(p.life * 0.52, 0, 0.52);
        g.fillStyle = '#FFF3DC';
        g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      // Pass 1: Rainwater dripping steadily off the wooden ramen awning eaves (x=48..130, y=189..230)
      g.fillStyle = '#C8EEFF';
      for (let d = 0; d < 5; d++) {
        const dx = 52 + d * 18;
        const dropPhase = (t * (1.2 + (d % 3) * 0.25) + d * 0.7) % 1;
        const dy = Math.round(189 + dropPhase * dropPhase * 46);
        g.globalAlpha = (1 - dropPhase * 0.6) * 0.45 * rainGain;
        g.fillRect(dx, dy, 1, 2);
      }
      g.globalAlpha = 1;

      // Subtle wind flutter along lower hem of the burgundy/cream noren curtain (x=48..126, y=186..190)
      const nWave = Math.round(Math.sin(t * 2.8) * 1.2);
      g.globalAlpha = 0.22;
      g.fillStyle = '#521E24';
      g.fillRect(50 + nWave, 188, 18, 2);
      g.fillRect(72 - nWave, 188, 16, 2);
      g.fillRect(108 + nWave, 188, 16, 2);
      // Pass 2: Warm misty alley haze depth at the far alley vanishing point + multi-color Tokyo neon wet cobble reflections!
      const farMist = g.createRadialGradient(196, 210, 4, 196, 210, 28);
      farMist.addColorStop(0, `rgba(255, 168, 108, ${(0.09 + ph.night * 0.08).toFixed(2)})`);
      farMist.addColorStop(1, 'rgba(120, 180, 255, 0)');
      g.fillStyle = farMist;
      g.fillRect(168, 182, 56, 56);
      const neonRefl = [
        [82, 294, 14, '#FF8A3D'], [114, 308, 16, '#FF5C7A'],
        [168, 298, 14, '#54E4FF'], [212, 316, 18, '#6CEEFF'], [142, 326, 20, '#FFC65C'],
      ];
      for (let i = 0; i < neonRefl.length; i++) {
        const [rx, ry, rw, rcol] = neonRefl[i];
        const shimmer = 0.14 + 0.08 * Math.sin(t * 4.5 + i * 1.7) + ph.night * 0.08;
        g.globalAlpha = shimmer;
        g.fillStyle = rcol;
        const shift = Math.round(Math.sin(t * 3.8 + i * 2.3) * 1.5);
        g.fillRect(rx + shift, ry, rw, 2);
        g.fillRect(rx - shift + 2, ry + 4, Math.max(4, rw - 4), 1);
      }
      g.globalAlpha = 1;

      // 5. TRUE-SCALE Seated Customer + Visiting Salaryman on 2nd Stool + Counter-Jumping Calico Cat!
      const slurp = Math.sin(t * 1.7) > 0.55;
      drawSpriteScaled(api, g, slurp ? 'cust_1' : 'cust_0', 101, 282, 1.0, false, 1);

      if (s.visitor.state !== 'away') {
        const vx = Math.round(s.visitor.x);
        const eating = s.visitor.state === 'eat';
        const vBob = eating ? (Math.sin(t * 5.2) > 0.4 ? -1 : 0) : Math.abs(Math.sin(t * 8)) * -2;
        const vy = Math.round(284 + vBob);
        // Compact 16-bit salaryman in charcoal suit + necktie + steaming ramen bowl when seated!
        g.fillStyle = '#1B2230'; g.fillRect(vx - 5, vy - 28, 10, 16); // suit jacket
        g.fillStyle = '#121622'; g.fillRect(vx - 4, vy - 12, 3, 12); g.fillRect(vx + 1, vy - 12, 3, 12); // trousers
        g.fillStyle = '#F2C6A0'; g.fillRect(vx - 3, vy - 34, 6, 6); // head
        g.fillStyle = '#1D1A24'; g.fillRect(vx - 3, vy - 35, 6, 2); // hair
        g.fillStyle = '#E0485A'; g.fillRect(vx - 1, vy - 26, 2, 7); // necktie
        if (eating) {
          g.fillStyle = '#F0D2A2'; g.fillRect(vx - 10, vy - 24, 6, 3); // ramen bowl
          g.fillStyle = '#FFF5E0'; g.globalAlpha = 0.55;
          g.fillRect(vx - 8 + Math.round(Math.sin(t * 4)), vy - 29 - (Math.floor(t * 8) % 6), 2, 2);
          g.globalAlpha = 1;
        }
      }

      const catTossJump = s.catToss.active ? Math.sin(clamp(s.catToss.phase / 1.4, 0, 1) * Math.PI) * 18 : 0;
      const catTossX = s.catToss.active ? lerp(138, 118, Math.sin(clamp(s.catToss.phase / 3.2, 0, 1) * Math.PI)) : 138;
      const catBounce = (s.cat.jump > 0 ? Math.sin(clamp(s.cat.jump / 0.65, 0, 1) * Math.PI) * 6 : 0) + catTossJump;
      const catFrame = (s.cat.jump > 0.08 || catTossJump > 4) ? 'cat_jump' : ((Math.floor(t * (s.cat.awake > 0 ? 5 : 2)) & 1) ? 'cat_1' : 'cat_0');
      drawSpriteScaled(api, g, catFrame, catTossX, 250 - catBounce, 1.0, false, 1);
      // Flying golden chashu tidbit tossed by the chef straight to the cat!
      if (s.catToss.active && s.catToss.phase > 0.4 && s.catToss.phase < 1.55) {
        const u = (s.catToss.phase - 0.4) / 1.15;
        const mx = Math.round(lerp(76, catTossX, u));
        const my = Math.round(lerp(208, 232, u) - Math.sin(u * Math.PI) * 20);
        g.fillStyle = '#FFB85C'; g.fillRect(mx - 1, my - 1, 3, 2);
        g.fillStyle = '#FFF0B8'; g.fillRect(mx, my - 1, 1, 1);
      }
      // Pass 3: Calico cat happy warm heart glint when awake + animated glowing drink buttons on vending machine!
      if (s.cat.awake > 0.5 && (Math.floor(t * 4) & 1)) {
        g.fillStyle = '#FF9EB8';
        g.fillRect(137, Math.round(234 - catBounce), 2, 2);
      }
      for (let vb = 0; vb < 4; vb++) {
        g.fillStyle = ((Math.floor(t * 3 + vb) % 4) === 0) ? '#FFFFFF' : (vb % 2 ? '#5CEEFF' : '#FF7888');
        g.fillRect(236 + vb * 4, 218, 2, 2);
      }

      // 6. Wet Alley TRUE-SCALE Living Traffic (4-frame umbrella pedestrians & scooter + wet contact shadows & puddle reflections!)
      const actors = [];
      for (const w of s.walkers) {
        if (w.z >= 0 && w.z <= 1.04) actors.push({ kind: 'walker', z: w.z, ref: w });
      }
      if (s.cyclist.active) actors.push({ kind: 'scooter', z: s.cyclist.z, ref: s.cyclist });
      actors.sort((a, b) => a.z - b.z);

      for (const act of actors) {
        const pos = alleyPos(clamp(act.z, 0, 1.04));
        if (act.kind === 'walker') {
          const w = act.ref;
          const wx = pos.xCenter + w.lane * pos.scale;
          const stepIdx = Math.floor(w.stepAccum + w.phase * 2) % 8;
          const goingAway = w.vz < 0;
          const spriteKey = w.glance > 0 ? `${w.type}_glance` : `${w.type}_${goingAway ? 'b' : 'f'}_${stepIdx}`;
          // Smooth atmospheric mist fade at far alley entry & foreground exit
          const edgeFade = smoothstep(0.0, 0.14, w.z) * (1 - smoothstep(0.98, 1.06, w.z));
          // Grounded wet contact shadow under shoes (shifts smoothly with stride!)
          const strideShift = w.glance > 0 ? 0 : Math.sin((stepIdx / 8) * Math.PI * 2) * 1.6 * pos.scale;
          g.globalAlpha = 0.36 * edgeFade;
          g.fillStyle = '#090D16';
          g.fillRect(Math.round(wx - 6 * pos.scale + strideShift), Math.round(pos.yFoot - 1), Math.round(12 * pos.scale), 2);
          // Rippling elongated vertical cobblestone reflection below feet!
          const rCol = w.type === 'walk_red' ? '#FF5E5E' : w.type === 'walk_yel' ? '#FFD466' : w.type === 'walk_cyn' ? '#6EE4FF' : '#B8DEFA';
          g.globalAlpha = 0.24 * edgeFade;
          g.fillStyle = rCol;
          for (let ry = 0; ry < 4; ry++) {
            const rw = Math.max(2, Math.round((8 - ry) * pos.scale));
            const rxOff = Math.round(Math.sin(t * 6 + ry * 1.4 + w.phase) * 1.2);
            g.fillRect(Math.round(wx - rw / 2 + rxOff), Math.round(pos.yFoot + 2 + ry * 3), rw, 2);
          }
          g.globalAlpha = 1;
          const windSway = Math.sin(t * 2.9 + w.phase * 1.7) * 0.75 * pos.scale;
          drawSpriteScaled(api, g, spriteKey, wx + windSway, pos.yFoot, pos.scale, false, 0.96 * edgeFade);
          // Warm ramen-stall glow catching walker's face & umbrella when they pause to peek inside!
          if (w.glance > 0 && edgeFade > 0.4) {
            const gg = g.createRadialGradient(wx - 4 * pos.scale, pos.yFoot - 58 * pos.scale, 1, wx - 4 * pos.scale, pos.yFoot - 58 * pos.scale, Math.round(16 * pos.scale));
            gg.addColorStop(0, 'rgba(255, 206, 114, 0.26)');
            gg.addColorStop(1, 'rgba(255, 180, 74, 0)');
            g.fillStyle = gg;
            const gr = Math.round(16 * pos.scale);
            g.fillRect(Math.round(wx - 4 * pos.scale - gr), Math.round(pos.yFoot - 58 * pos.scale - gr), gr * 2, gr * 2);
          }
          // Crisp falling raindrops bouncing off the top of the walker's umbrella canopy!
          if (edgeFade > 0.5 && Math.sin(t * 14 + w.phase * 5) > 0.35) {
            const umbTopY = Math.round(pos.yFoot - 88 * pos.scale);
            const dropX = Math.round(wx + Math.sin(t * 9.3 + w.phase) * 11 * pos.scale);
            g.globalAlpha = 0.55 * edgeFade;
            g.fillStyle = '#D6F2FF';
            g.fillRect(dropX, umbTopY - 1, 1, 1);
            g.fillRect(dropX + 2, umbTopY - 2, 1, 1);
            g.globalAlpha = 1;
          }
        } else {
          const sx = pos.xCenter + 4;
          const sFrame = (Math.floor(t * 10) & 1) ? 'scooter_1' : 'scooter_0';
          const hr = Math.round(20 * pos.scale);
          const rg = g.createRadialGradient(sx + 6, pos.yFoot - 2, 1, sx + 8, pos.yFoot + 2, hr);
          rg.addColorStop(0, 'rgba(255, 240, 168, 0.58)');
          rg.addColorStop(1, 'rgba(255, 210, 110, 0)');
          g.fillStyle = rg;
          g.fillRect(sx - hr, pos.yFoot - hr, hr * 2, hr * 2);
          drawSpriteScaled(api, g, sFrame, sx, pos.yFoot, pos.scale * 1.0, false, 1);
        }
      }

      // 7. REAL FOREGROUND HANGING LANTERNS OCCLUDER (pedestrians pass cleanly BEHIND the chochin string!)
      if (drewAtlas) {
        drawFrame(api, g, 'occ_lanterns_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_lanterns_day', 0, 0, ph.day);
      }

      // 8. RAMEN-EXCLUSIVE DIEGETIC QUOTA: Curved Paper Chochin Lantern Glow Levels (zero boxy mask!)
      const swayPx = Math.sin(t * 1.9) * 0.8 + s.lanternAng * 2.2;
      for (const ql of QUOTA_LANTERNS) {
        const pct = providerPct(readings, ql.key);
        const col = quotaColor(pct);
        const lx = Math.round(ql.x + swayPx);
        const ly = ql.y;
        // Rounded chochin silhouette row widths for dy = -6..+6
        const halfW = [3, 4, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 3];
        if (pct === null) {
          // Honest unknown state: quiet unlit slate-paper oval lantern (never fakes zero!)
          g.globalAlpha = 0.74;
          g.fillStyle = '#364458';
          for (let r = 0; r < halfW.length; r++) {
            g.fillRect(lx - halfW[r], ly - 6 + r, halfW[r] * 2, 1);
          }
          g.globalAlpha = 1;
        } else {
          // Low quota (<15%): dying tungsten filament flicker on that specific paper chochin lantern!
          const dyingFlicker = pct <= 15 && Math.sin(t * 27 + lx) * Math.sin(t * 13.7) > 0.35;
          const fillRows = dyingFlicker ? 1 : Math.max(pct > 0 ? 2 : 0, Math.round((pct / 100) * halfW.length));
          const dimRows = halfW.length - fillRows;
          if (dimRows > 0) {
            // Soft curved unlit upper paper ribs so glowing remaining fill looks 100% hand-painted!
            g.globalAlpha = 0.58;
            g.fillStyle = '#2A1A20';
            for (let r = 0; r < dimRows; r++) {
              g.fillRect(lx - halfW[r], ly - 6 + r, halfW[r] * 2, 1);
            }
            g.globalAlpha = 1;
          }
          const rg = g.createRadialGradient(lx, ly + 2, 1, lx, ly + 1, 15);
          rg.addColorStop(0, pct >= 60 ? 'rgba(96, 255, 174, 0.24)' : pct >= 28 ? 'rgba(255, 198, 76, 0.28)' : 'rgba(255, 86, 86, 0.34)');
          rg.addColorStop(1, 'rgba(255, 140, 50, 0)');
          g.fillStyle = rg;
          g.fillRect(lx - 15, ly - 14, 30, 30);
          // Subtle glowing wooden lantern base collar tinted by quota health + warm cobblestone reflection shimmer!
          g.fillStyle = col;
          g.fillRect(lx - 3, ly + 7, 6, 1);
          g.globalAlpha = 0.16 + 0.06 * Math.sin(t * 4 + lx);
          g.fillStyle = col;
          g.fillRect(lx - 4 + Math.round(Math.sin(t * 3 + lx)), 304 + (lx % 18), 8, 2);
          g.globalAlpha = 1;
        }
        // Tiny hanging silk tassel underneath lantern in provider accent color
        g.fillStyle = ql.tassel;
        g.fillRect(lx - 1, ly + 8, 2, 3);
      }

      // Warm halos on extra alley lanterns + cyan drink vending machine pulse
      const glowGain = 0.14 + ph.night * 0.14 + ph.dusk * 0.08 + s.neonPulse * 0.15;
      for (const [lx, ly, col, mul] of EXTRA_LANTERNS) {
        const gx = Math.round(lx + swayPx);
        const rad = Math.round(16 * mul);
        const rg = g.createRadialGradient(gx, ly, 1, gx, ly, rad);
        rg.addColorStop(0, `rgba(255, 166, 74, ${(glowGain * mul).toFixed(2)})`);
        rg.addColorStop(1, 'rgba(255, 140, 50, 0)');
        g.fillStyle = rg;
        g.fillRect(gx - rad, ly - rad, rad * 2, rad * 2);
      }

      const vendGlow = 0.10 + ph.night * 0.08 + s.vendingFlash * 0.35 + (Math.sin(t * 11) > 0.92 ? 0.06 : 0);
      const vg = g.createRadialGradient(246, 222, 4, 246, 222, 28);
      vg.addColorStop(0, `rgba(110, 232, 255, ${vendGlow.toFixed(2)})`);
      vg.addColorStop(1, 'rgba(110, 232, 255, 0)');
      g.fillStyle = vg;
      g.fillRect(218, 194, 56, 56);

      // 9. Puddle Ripples, Layered 16-Bit Pixel Rain & Tap Sparkles!
      for (const rp of s.ripples) {
        const u = rp.age / rp.maxAge;
        const rx = Math.round(2 + u * 6);
        const ry = Math.max(1, Math.round(rx * 0.38));
        g.globalAlpha = (1 - u) * 0.42;
        g.strokeStyle = rp.x < 170 ? '#FFE2B8' : '#A6EEFF';
        g.strokeRect(Math.round(rp.x - rx), Math.round(rp.y - ry), rx * 2, ry * 2);
      }
      g.globalAlpha = 1;

      g.strokeStyle = '#B8DEFA';
      g.lineWidth = 1;
      for (const drop of s.rain) {
        g.globalAlpha = clamp(drop.alpha * rainGain, 0, 0.55);
        g.beginPath();
        g.moveTo(Math.round(drop.x), Math.round(drop.y));
        g.lineTo(Math.round(drop.x - 1.6), Math.round(drop.y + drop.len));
        g.stroke();
      }
      for (const sp of s.sparks) {
        g.globalAlpha = clamp(sp.life * 1.5, 0, 1);
        g.fillStyle = sp.col;
        g.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
      }
      // 2-frame electric alley storm lightning wash illuminating rain & wet cobbles!
      if (s.lightning > 0.02) {
        const la = (s.lightning > 0.14 || (s.lightning > 0.03 && s.lightning < 0.09)) ? 0.24 : 0.06;
        g.globalAlpha = la;
        g.fillStyle = '#CFE8FF';
        g.fillRect(0, 0, W, H);
      }
      g.globalAlpha = 1;
    },
  };

  if (global.TabletGames && typeof global.TabletGames.define === 'function') {
    global.TabletGames.define('ramen', scene);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { scene, dayPhase, quotaColor };
  }
})(typeof window !== 'undefined' ? window : globalThis);
