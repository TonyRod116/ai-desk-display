/* ALPINE PEAK — Studio-Grade 16-bit Hi-Bit Swiss Glacier Village & Matterhorn (267 x 427, 30 Hz).
 *
 * Studio Pass 1 (Prompts 1 -> 2 -> 3 -> 4):
 *  - P1 Real Depth Occluders: `occ_peaks_night/day` masks the exact jagged Matterhorn peak silhouette so stars,
 *    transparent crescent moon, silky night aurora, drifting 16-bit cumulus clouds & golden eagle glide 100% BEHIND
 *    the granite summit! `occ_station_night/day` lets red Swiss aerial gondolas glide physically INTO the portal!
 *  - P2 True Architectural Proportions: Slender 9x15 lantern hiker matching the 16px chalet doorway, 10x6 St. Bernard
 *    dog (~40% hiker height!), slender carving skiers scaling cleanly with piste depth + grounded snow contact shadows!
 *  - P3 Choreographed Living Micro-Stories: Skiers carve S-turns down the slope, launch trick jumps, and occasionally
 *    tumble in a funny snow-poof before getting back up; the St. Bernard runs over to greet the lantern hiker near the
 *    stone footbridge; snow groomer patrols at dusk/night; 6 chimneys puff curling smoke & cedar hot-spring steams!
 *  - P4 Alpine-Exclusive Diegetic Quotas (ZERO generic black bar!): Three authentic circular Swiss Ski-Lift Status
 *    Medallion Beacons + tiny elevation rings nestled cleanly into the timber gable of the red gondola station
 *    (100% visible even on narrow 310x582 windows, unknown stays dim slate!), plus daytime snow legibility grounding.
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

  function alpinePhase(hour) {
    const h = ((hour % 24) + 24) % 24;
    const dawn = Math.exp(-Math.pow((h - 6.4) / 1.1, 2));
    const dusk = Math.exp(-Math.pow((h - 18.4) / 1.1, 2));
    const day = smoothstep(5.9, 8.3, h) * (1 - smoothstep(17.1, 19.5, h));
    const night = clamp(1 - day - 0.55 * (dawn + dusk), 0, 1);
    return { dawn, day, dusk, night };
  }

  function cablePos(u) {
    const t = clamp(u, 0, 1);
    const x = lerp(2, 224, t);
    const baseY = lerp(74, 122, t);
    const sag = Math.sin(t * Math.PI) * 16;
    return { x, y: baseY + sag };
  }

  function pistePos(u) {
    const t = clamp(u, 0, 1);
    const x = lerp(164, 146, t) + Math.sin(t * Math.PI * 2.15) * 16;
    const y = lerp(152, 232, t);
    return { x, y };
  }

  function quotaColor(pct) {
    if (typeof pct !== 'number' || !Number.isFinite(pct)) return '#566982';
    if (pct >= 60) return '#39F2A4';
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

  const CHIMNEYS = [[46, 168], [186, 174], [96, 206], [244, 188], [32, 232], [254, 224]];
  const STREETLAMPS = [[181, 214], [134, 240], [104, 266], [254, 314], [14, 316]];
  const FAIRY_LIGHTS = [[194, 248], [202, 250], [210, 252], [218, 252], [226, 250], [234, 248], [242, 246], [250, 248]];

  // Alpine-exclusive Swiss Lift-Status Circular Medallion Beacons mounted cleanly on gondola station gable (x=207..241)
  const LIFT_MEDALLIONS = [
    { key: 'codex',  cx: 211, cy: 132, rim: '#42E6FF' },
    { key: 'claude', cx: 224, cy: 132, rim: '#FFA046' },
    { key: 'gemini', cx: 237, cy: 132, rim: '#48F2A2' },
  ];

  const scene = {
    size: [W, H],
    post: 'crt-clear',

    init(api) {
      const r = api.random;
      const stars = [];
      for (let i = 0; i < 42; i++) {
        stars.push({ x: r() * W, y: 3 + r() * 98, ph: r() * 6.28, sp: 1.4 + r() * 2.8 });
      }
      const snow = [];
      for (let i = 0; i < 72; i++) {
        snow.push({ x: r() * W, y: r() * H, sp: 14 + r() * 26, sway: r() * 6.28, r: r() < 0.24 ? 2 : 1 });
      }
      const smoke = [];
      for (let i = 0; i < 24; i++) {
        const ch = CHIMNEYS[i % CHIMNEYS.length];
        smoke.push({ idx: i % CHIMNEYS.length, x: ch[0], y: ch[1] - r() * 24, age: r() });
      }
      const steam = [];
      for (let i = 0; i < 14; i++) {
        steam.push({ x: 202 + r() * 34, y: 256 + r() * 14, vy: 5 + r() * 5, life: r() });
      }
      const clouds = [
        { x: 22, y: 34, sp: 2.2, kind: 'cloud_a' },
        { x: 184, y: 50, sp: 1.7, kind: 'cloud_b' },
      ];
      const skiers = [
        { u: 0.14, sp: 0.082, jump: 0, flip: 0, tumble: 0, kind: 'skier', lastX: 160 },
        { u: 0.56, sp: 0.070, jump: 0, flip: 0, tumble: 0, kind: 'boarder', lastX: 140 },
        { u: 0.84, sp: 0.066, jump: 0, flip: 0, tumble: 0, kind: 'skier', lastX: 150 },
      ];

      api._s = {
        clock: () => new Date(),
        t: 0,
        stars,
        snow,
        smoke,
        steam,
        clouds,
        skiers,
        powder: [],
        pineDust: [],
        sparks: [],
        gondola: { u: 0.34, dir: 1, swing: 0, swingVel: 0, flash: 0, brake: 0 },
        gondola2: { u: 0.84, dir: -1 },
        dog: { x: 112, y: 252, dir: 1, bound: 0, greet: 0 },
        hiker: { x: 148, y: 244, dir: 1 },
        groomer: { u: 0.22, dir: 1 },
        eagle: { active: true, x: 34, y: 38, vx: 11, nextAt: 0 },
        hearthBoost: 0,
        alpenglowBoost: 0,
        // Rare WOW events: Shy Mini-Yeti peeking from pines + Alpine Summit Fireworks!
        yeti: { active: false, phase: 0, nextAt: 32 + r() * 26 },
        fireworks: [],
      };
    },

    step(api, dt) {
      const s = api._s;
      s.t += dt;
      const r = api.random;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const snowBoost = wObj && (wObj.kind === 'snow' || wObj.kind === 'storm') ? 1.8 : 1.0;

      // Twin aerial gondolas gliding into & out of the red Swiss station portal (pauses & sways on brake tap!)
      if (s.gondola.brake > 0) s.gondola.brake = Math.max(0, s.gondola.brake - dt);
      const gSpeed = s.gondola.brake > 0 ? 0.008 : 0.044;
      s.gondola.u += s.gondola.dir * gSpeed * dt;
      if (s.gondola.u >= 0.99) { s.gondola.u = 0.99; s.gondola.dir = -1; }
      if (s.gondola.u <= 0.04) { s.gondola.u = 0.04; s.gondola.dir = 1; }
      s.gondola2.u += s.gondola2.dir * 0.044 * dt;
      if (s.gondola2.u >= 0.99) { s.gondola2.u = 0.99; s.gondola2.dir = -1; }
      if (s.gondola2.u <= 0.04) { s.gondola2.u = 0.04; s.gondola2.dir = 1; }

      const swForce = -16 * s.gondola.swing - 2.4 * s.gondola.swingVel;
      s.gondola.swingVel += swForce * dt;
      s.gondola.swing += s.gondola.swingVel * dt;
      s.gondola.flash = Math.max(0, s.gondola.flash - dt * 1.4);

      // Carving skiers: S-turns + jumps + occasional comical snow-poof tumble & stand-up!
      for (const sk of s.skiers) {
        const prev = pistePos(sk.u);
        sk.lastX = prev.x;
        if (sk.tumble > 0) {
          sk.tumble = Math.max(0, sk.tumble - dt);
          continue;
        }
        sk.u += sk.sp * dt;
        if (sk.u > 1.02) { sk.u = 0.0; sk.jump = 0; sk.flip = 0; }
        if (sk.jump > 0) {
          sk.jump = Math.max(0, sk.jump - dt);
          if (sk.flip > 0) sk.flip = Math.max(0, sk.flip - dt);
        } else if (Math.abs(sk.u - 0.46) < 0.012 && r() < 0.34) {
          sk.jump = 0.78;
          sk.flip = r() < 0.55 ? 0.78 : 0; // pro freestyle backflip!
        } else if (Math.abs(sk.u - 0.72) < 0.008 && r() < 0.08) {
          sk.tumble = 1.6;
          const pos = pistePos(sk.u);
          for (let k = 0; k < 6; k++) {
            s.powder.push({ x: pos.x, y: pos.y, vx: (r() - 0.5) * 18, vy: -8 - r() * 8, life: 0.65 });
          }
        }
        if (r() < 0.28) {
          const pos = pistePos(sk.u);
          s.powder.push({ x: pos.x, y: pos.y + 3, vx: (r() - 0.5) * 10, vy: -4 - r() * 6, life: 0.42 });
        }
      }

      // Lantern Hiker & St. Bernard Rescue Dog greeting each other near the stone footbridge!
      s.hiker.x += s.hiker.dir * 4.8 * dt;
      if (s.hiker.x > 184) s.hiker.dir = -1;
      if (s.hiker.x < 138) s.hiker.dir = 1;
      s.hiker.y = 245 - Math.sin(clamp((s.hiker.x - 138) / 46, 0, 1) * Math.PI) * 5;

      const nearHiker = Math.abs(s.hiker.x - s.dog.x) < 26;
      if (nearHiker && s.dog.greet <= 0) s.dog.greet = 1.5;
      if (s.dog.greet > 0) {
        s.dog.greet = Math.max(0, s.dog.greet - dt);
      } else {
        s.dog.x += s.dog.dir * 9.5 * dt;
        if (s.dog.x > 144) s.dog.dir = -1;
        if (s.dog.x < 98)  s.dog.dir = 1;
      }
      s.dog.y = 252 + Math.sin((s.dog.x - 98) * 0.08) * 5;

      s.groomer.u += s.groomer.dir * 0.022 * dt;
      if (s.groomer.u > 0.92) { s.groomer.u = 0.92; s.groomer.dir = -1; }
      if (s.groomer.u < 0.08) { s.groomer.u = 0.08; s.groomer.dir = 1; }

      if (s.eagle.active) {
        s.eagle.x += s.eagle.vx * dt;
        s.eagle.y = 34 + Math.sin(s.t * 1.1) * 9;
        if (s.eagle.x > W + 24 || s.eagle.x < -24) { s.eagle.active = false; s.eagle.nextAt = 6 + r() * 8; }
      } else {
        s.eagle.nextAt -= dt;
        if (s.eagle.nextAt <= 0) {
          s.eagle.active = true;
          const fromLeft = r() < 0.5;
          s.eagle.x = fromLeft ? -16 : W + 16;
          s.eagle.vx = fromLeft ? 12 : -12;
        }
      }

      for (const cl of s.clouds) { cl.x += cl.sp * dt; if (cl.x > W + 30) cl.x = -46; }
      for (const sm of s.smoke) {
        sm.age += dt * (0.28 + s.hearthBoost * 0.35);
        sm.y -= (6.5 + s.hearthBoost * 5) * dt;
        sm.x += (2.5 + Math.sin(s.t * 1.6 + sm.idx) * 1.8) * dt;
        if (sm.age >= 1.0) { const ch = CHIMNEYS[sm.idx]; sm.x = ch[0]; sm.y = ch[1]; sm.age = 0; }
      }
      for (const st of s.steam) {
        st.y -= st.vy * dt;
        st.x += Math.sin(s.t * 2.1 + st.y * 0.15) * 2.2 * dt;
        st.life -= dt * 0.45;
        if (st.life <= 0) { st.x = 200 + r() * 38; st.y = 264 + r() * 6; st.life = 0.8 + r() * 0.25; }
      }
      for (const fl of s.snow) {
        fl.y += fl.sp * dt * snowBoost;
        fl.x += Math.sin(s.t * 1.4 + fl.sway) * 8 * dt + (snowBoost > 1.2 ? 12 * dt : 0);
        if (fl.y > H) { fl.y = -4; fl.x = r() * W; }
        if (fl.x < -2) fl.x = W + 2;
        if (fl.x > W + 2) fl.x = -2;
      }

      for (const list of [s.powder, s.pineDust, s.sparks]) {
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 18 * dt; p.life -= dt;
          if (p.life <= 0) list.splice(i, 1);
        }
      }
      s.hearthBoost = Math.max(0, s.hearthBoost - dt * 0.7);
      s.alpenglowBoost = Math.max(0, s.alpenglowBoost - dt * 0.6);

      // Rare Event: Shy Mini-Yeti peeking out from behind snow-laden pines!
      if (!s.yeti.active) {
        s.yeti.nextAt -= dt;
        if (s.yeti.nextAt <= 0) { s.yeti.active = true; s.yeti.phase = 0; s.yeti.nextAt = 42 + r() * 28; }
      } else {
        s.yeti.phase += dt;
        if (s.yeti.phase >= 3.4) s.yeti.active = false;
      }

      // Quota reset celebration launches Alpine summit fireworks behind Matterhorn!
      const mood = typeof api.mood === 'function' ? api.mood() : null;
      if (mood && mood.celebrate > 0.05 && r() < 0.08 && s.fireworks.length < 5) {
        const fx = 55 + r() * 155, fy = 18 + r() * 44;
        const col = ['#FFE26A', '#62F4FF', '#FF78B4', '#72FFA8'][Math.floor(r() * 4)];
        s.fireworks.push({ x: fx, y: fy, age: 0, col });
      }
      for (let i = s.fireworks.length - 1; i >= 0; i--) {
        s.fireworks[i].age += dt;
        if (s.fireworks[i].age > 1.25) s.fireworks.splice(i, 1);
      }
    },

    poke(api, x, y) {
      const s = api._s;
      const gp = cablePos(s.gondola.u);
      const burst = (cx, cy, col, n) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          s.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * 18, vy: Math.sin(a) * 18 - 8, life: 0.65, col });
        }
      };

      if (Math.hypot(x - gp.x, y - (gp.y + 8)) < 24) {
        s.gondola.flash = 1.0; s.gondola.swingVel = 5.4; s.gondola.brake = 1.6;
        burst(gp.x, gp.y + 8, '#FFE678', 7);
      } else if (x < 46 && y >= 215 && y <= 345) {
        s.yeti.active = true; s.yeti.phase = 0;
        for (let i = 0; i < 12; i++) {
          s.pineDust.push({ x: 8 + (i % 6) * 6, y: y - 10 + (i % 4) * 5, vx: (i % 2 === 0 ? -1 : 1) * (6 + i), vy: -8 - (i % 5) * 3, life: 0.9 });
        }
      } else if (y < 105) {
        s.eagle.active = true;
        s.eagle.x = x < W / 2 ? 12 : W - 12;
        s.eagle.vx = x < W / 2 ? 18 : -18;
        s.alpenglowBoost = 1.0;
        // Playful Matterhorn summit snow puff + sky firework!
        for (let k = 0; k < 10; k++) {
          s.powder.push({ x: 132 + (k - 5) * 3, y: 56 + (k % 3) * 4, vx: (k - 5) * 3.5, vy: 8 + (k % 4) * 4, life: 0.9 });
        }
        s.fireworks.push({ x: clamp(x, 38, 228), y: clamp(y, 16, 62), age: 0, col: '#FFE47A' });
        burst(x, y, '#FFD894', 6);
      } else if (x >= 180 && y >= 195 && y <= 290) {
        s.hearthBoost = 1.2;
        burst(218, 250, '#FFAE4C', 7);
      } else {
        s.skiers[0].jump = 0.85;
        s.skiers[0].flip = 0.85;
        s.dog.bound = 0.8;
        burst(x, y, '#A6F0FF', 6);
      }
    },

    draw(api, g) {
      const s = api._s;
      const qh = global.location && global.location.search ? parseFloat(new URLSearchParams(global.location.search).get('hour')) : NaN;
      const now = s.clock();
      const hour = Number.isFinite(qh) ? qh : now.getHours() + now.getMinutes() / 60;
      const ph = alpinePhase(hour);
      const t = s.t;
      const readings = typeof api.readings === 'function' ? api.readings() : null;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const snowing = wObj && (wObj.kind === 'snow' || wObj.kind === 'storm');

      g.imageSmoothingEnabled = false;

      // 1. Baked 4-phase Hi-Bit pixel-art Matterhorn ski village base
      const drewAtlas = drawFrame(api, g, 'night', 0, 0, 1);
      if (drewAtlas) {
        if (ph.day > 0.02) drawFrame(api, g, 'day', 0, 0, ph.day);
        if (ph.dawn > 0.02) drawFrame(api, g, 'dawn', 0, 0, ph.dawn * 0.88);
        if (ph.dusk > 0.02) drawFrame(api, g, 'dusk', 0, 0, ph.dusk * 0.88);
      } else {
        g.fillStyle = '#182448';
        g.fillRect(0, 0, W, H);
      }

      // 2. SKY LAYER BEHIND MATTERHORN (occluded pixel-accurately by `occ_peaks` below!)
      if (ph.night > 0.15 || ph.dusk > 0.35) {
        const starVis = clamp(ph.night + ph.dusk * 0.4, 0, 1);
        for (const st of s.stars) {
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * st.sp + st.ph));
          g.globalAlpha = starVis * tw;
          g.fillStyle = '#EBF6FF';
          g.fillRect(Math.round(st.x), Math.round(st.y), 1, 1);
        }
        // Silky continuous Aurora Borealis gliding seamlessly BEHIND the Matterhorn silhouette!
        const aur = clamp((ph.night - 0.22) * 0.82 + s.alpenglowBoost * 0.45, 0, 0.72);
        if (aur > 0.08) {
          for (let ax = 6; ax < 260; ax += 2) {
            const fade = Math.sin(clamp((ax - 6) / 254, 0, 1) * Math.PI);
            const ay = 18 + Math.sin(ax * 0.045 + t * 0.85) * 8;
            const ah = Math.max(3, Math.round((5 + (Math.sin(ax * 0.075 - t * 1.2) * 0.5 + 0.5) * 9) * fade));
            g.globalAlpha = aur * 0.22 * fade;
            g.fillStyle = '#48F4B4';
            g.fillRect(ax, Math.round(ay), 2, ah);
            g.globalAlpha = aur * 0.14 * fade;
            g.fillStyle = '#74D8FF';
            g.fillRect(ax, Math.round(ay - 2), 2, 3);
          }
        }
        g.save();
        g.globalAlpha = starVis * 0.94;
        drawSprite(api, g, 'moon', 34, 20, false, 1.0);
        g.restore();
        g.globalAlpha = 1;
      }

      const cloudA = clamp(0.28 + ph.day * 0.55 + ph.dawn * 0.35 + ph.dusk * 0.3, 0, 0.88);
      for (const cl of s.clouds) {
        g.save();
        g.globalAlpha = cloudA;
        drawSprite(api, g, cl.kind, cl.x, cl.y, false, 1);
        g.restore();
      }
      if (s.eagle.active) {
        drawSprite(api, g, (Math.floor(t * 4.5) & 1) ? 'eagle_1' : 'eagle_0', s.eagle.x, s.eagle.y, s.eagle.vx < 0, 0.85);
      }
      // Alpine summit fireworks bursting cleanly behind Matterhorn silhouette!
      for (const fw of s.fireworks) {
        const u = clamp(fw.age / 1.25, 0, 1);
        const rad = 4 + u * 22;
        g.globalAlpha = (1 - u) * 0.92;
        g.fillStyle = fw.col;
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2 + u * 0.5;
          g.fillRect(Math.round(fw.x + Math.cos(ang) * rad), Math.round(fw.y + Math.sin(ang) * rad + u * u * 6), 2, 2);
        }
      }
      g.globalAlpha = 1;

      // 3. REAL MATTERHORN MOUNTAIN SILHOUETTE OCCLUDER + Pass 3: Dawn/Dusk rose-gold alpenglow kiss on high ridge!
      if (drewAtlas) {
        drawFrame(api, g, 'occ_peaks_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_peaks_day', 0, 0, ph.day);
      }
      if (ph.dawn > 0.15 || ph.dusk > 0.15 || s.alpenglowBoost > 0.05) {
        const alpA = clamp(Math.max(ph.dawn, ph.dusk) * 0.22 + s.alpenglowBoost * 0.24, 0, 0.34);
        const ag = g.createLinearGradient(96, 42, 168, 128);
        ag.addColorStop(0, `rgba(255, 162, 124, ${alpA.toFixed(3)})`);
        ag.addColorStop(0.6, `rgba(255, 118, 146, ${(alpA * 0.45).toFixed(3)})`);
        ag.addColorStop(1, 'rgba(255, 118, 146, 0)');
        g.fillStyle = ag;
        g.beginPath();
        g.moveTo(132, 46); g.lineTo(166, 118); g.lineTo(104, 116);
        g.closePath();
        g.fill();
      }

      // 4. Taut Steel Cable + Twin Swinging Red Swiss Aerial Gondolas (occluded as they enter station portal!)
      g.strokeStyle = 'rgba(20, 26, 42, 0.78)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= 20; i++) {
        const pt = cablePos(i / 20);
        if (i === 0) g.moveTo(Math.round(pt.x), Math.round(pt.y));
        else g.lineTo(Math.round(pt.x), Math.round(pt.y));
      }
      g.stroke();

      const gSprite = (ph.night > 0.35 || ph.dusk > 0.35 || s.gondola.flash > 0.1) ? 'gondola_night' : 'gondola_day';
      const gp2 = cablePos(s.gondola2.u);
      drawSprite(api, g, gSprite, gp2.x, gp2.y + 6, false, 0.85);
      const gp1 = cablePos(s.gondola.u);
      const swayX = Math.sin(t * 1.8) * 0.9 + s.gondola.swing * 2.2;
      drawSprite(api, g, gSprite, gp1.x + swayX, gp1.y + 7, false, 1.0);
      if (gSprite === 'gondola_night') {
        const gg = g.createRadialGradient(gp1.x + swayX, gp1.y + 8, 1, gp1.x + swayX, gp1.y + 8, 14);
        gg.addColorStop(0, `rgba(255, 214, 108, ${(0.28 + s.gondola.flash * 0.45).toFixed(2)})`);
        gg.addColorStop(1, 'rgba(255, 214, 108, 0)');
        g.fillStyle = gg;
        g.fillRect(Math.round(gp1.x - 14), Math.round(gp1.y - 6), 28, 28);
      }

      // Gondola station facade occluder so arriving cabins glide into the doorway
      if (drewAtlas) {
        drawFrame(api, g, 'occ_station_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_station_day', 0, 0, ph.day);
      }

      // 5. ALPINE-EXCLUSIVE DIEGETIC QUOTA: 3 Swiss Ski-Lift Status Medallion Beacons in Carved Timber (x=204..244)
      g.fillStyle = '#3E271A';
      g.fillRect(204, 127, 40, 10);
      g.fillStyle = '#E6F2FC';
      g.fillRect(204, 126, 40, 1); // crisp snow cap on timber chalet sign
      for (const m of LIFT_MEDALLIONS) {
        const pct = providerPct(readings, m.key);
        const col = quotaColor(pct);
        // Dark circular Swiss lift indicator bezel
        g.fillStyle = '#121824';
        g.fillRect(m.cx - 4, m.cy - 4, 8, 8);
        // Thin provider rim pip on top
        g.fillStyle = m.rim;
        g.fillRect(m.cx - 2, m.cy - 4, 4, 1);
        if (pct === null) {
          // Honest unknown: quiet dim slate medallion (never fakes zero!)
          g.fillStyle = '#4A5B72';
          g.fillRect(m.cx - 2, m.cy - 1, 4, 3);
        } else {
          // Vertical snow-elevation fill inside circular medallion!
          const fillH = Math.max(pct > 0 ? 1 : 0, Math.round((pct / 100) * 6));
          g.fillStyle = col;
          g.fillRect(m.cx - 3, m.cy + 3 - fillH, 6, fillH);
          g.fillStyle = '#FFFFFF';
          g.globalAlpha = 0.45;
          g.fillRect(m.cx - 2, m.cy + 3 - fillH, 2, 1);
          g.globalAlpha = 1;
          if (ph.night > 0.25 || ph.dusk > 0.25) {
            const mg = g.createRadialGradient(m.cx, m.cy, 1, m.cx, m.cy, 8);
            mg.addColorStop(0, pct >= 60 ? 'rgba(57,242,164,0.22)' : pct >= 28 ? 'rgba(255,186,73,0.24)' : 'rgba(255,90,95,0.26)');
            mg.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = mg;
            g.fillRect(m.cx - 8, m.cy - 8, 16, 16);
          }
        }
      }

      // 6. Snow Groomer (Pass 1: sweeping headlight beam at twilight/night!) + TRUE-SCALE Slender Carving Skiers + Powder!
      if (ph.night > 0.25 || ph.dusk > 0.25 || snowing) {
        const gx = lerp(126, 174, s.groomer.u);
        const gy = lerp(164, 154, s.groomer.u);
        const dir = s.groomer.dir;
        const beamX = gx + dir * 22;
        const bg = g.createLinearGradient(gx, gy, beamX, gy + 4);
        bg.addColorStop(0, 'rgba(255, 240, 172, 0.44)');
        bg.addColorStop(1, 'rgba(255, 232, 140, 0)');
        g.fillStyle = bg;
        g.beginPath();
        g.moveTo(Math.round(gx), Math.round(gy - 1));
        g.lineTo(Math.round(beamX), Math.round(gy - 6));
        g.lineTo(Math.round(beamX), Math.round(gy + 7));
        g.closePath();
        g.fill();
        drawSprite(api, g, (Math.floor(t * 6) & 1) ? 'groomer_1' : 'groomer_0', gx, gy, dir < 0, 0.85);
      }

      // Pass 1: Sunlit snow-crystal diamond dust sparkling across the crisp alpine slope!
      for (let sd = 0; sd < 10; sd++) {
        const sx = 34 + ((sd * 29 + 17) % 198);
        const sy = 158 + ((sd * 37) % 112);
        const tw = Math.sin(t * 4.4 + sd * 2.3);
        if (tw > 0.65) {
          g.globalAlpha = (tw - 0.65) * (ph.day > 0.4 ? 2.2 : 1.3);
          g.fillStyle = '#FFFFFF';
          g.fillRect(sx, sy, 1, 1);
        }
      }
      g.globalAlpha = 1;

      for (const sk of s.skiers) {
        const pos = pistePos(sk.u);
        const goingRight = pos.x >= sk.lastX;
        const sc = lerp(0.62, 0.96, sk.u);
        const jumpLift = sk.jump > 0 ? Math.sin(clamp(sk.jump / 0.9, 0, 1) * Math.PI) * 9 : 0;
        // Faint curved ski carving track behind each skier on the white piste!
        g.globalAlpha = 0.22;
        g.strokeStyle = '#6E92BC';
        g.lineWidth = 1;
        g.beginPath();
        for (let step = 0; step <= 4; step++) {
          const tp = pistePos(Math.max(0, sk.u - step * 0.025));
          if (step === 0) g.moveTo(Math.round(tp.x), Math.round(tp.y + 4 * sc));
          else g.lineTo(Math.round(tp.x), Math.round(tp.y + 4 * sc));
        }
        g.stroke();
        // Soft blue snow contact shadow under skis!
        g.globalAlpha = 0.28;
        g.fillStyle = '#182A4A';
        g.fillRect(Math.round(pos.x - 3 * sc), Math.round(pos.y + 4 * sc), Math.round(6 * sc), 2);
        g.globalAlpha = 1;
        const spName = sk.tumble > 0 ? 'skier_tumble'
          : sk.jump > 0.08 ? 'skier_jump'
          : sk.kind === 'boarder' ? 'boarder_0'
          : goingRight ? 'skier_r' : 'skier_l';
        if (sk.flip > 0.05 && typeof g.rotate === 'function') {
          g.save();
          g.translate(Math.round(pos.x), Math.round(pos.y - jumpLift));
          g.rotate(-((1 - sk.flip / 0.85) * Math.PI * 2));
          drawSprite(api, g, spName, 0, 0, sk.kind === 'boarder' && !goingRight, sc);
          g.restore();
        } else {
          drawSprite(api, g, spName, pos.x, pos.y - jumpLift, sk.kind === 'boarder' && !goingRight, sc);
        }
      }
      // Night aurora tint softly reflected onto the snowy ski slope!
      if (ph.night > 0.3) {
        g.globalAlpha = (ph.night - 0.3) * 0.14;
        g.fillStyle = '#48F4B4';
        g.fillRect(118, 168, 56, 42);
        g.globalAlpha = 1;
      }
      // Rare Event: Shy Mini-Yeti peeking out from behind snow-laden pine trees on the left!
      if (s.yeti.active) {
        const peek = Math.sin(clamp(s.yeti.phase / 3.4, 0, 1) * Math.PI);
        const yx = Math.round(14 + peek * 14);
        const yy = 248;
        g.fillStyle = '#DCEEFF'; g.fillRect(yx - 4, yy - 12, 8, 12); // fuzzy white body
        g.fillStyle = '#FFFFFF'; g.fillRect(yx - 3, yy - 15, 6, 4);  // furry head
        g.fillStyle = '#9EC2E0'; g.fillRect(yx - 2, yy - 14, 4, 2);  // face patch
        g.fillStyle = '#182438'; g.fillRect(yx - 1, yy - 13, 1, 1); g.fillRect(yx + 1, yy - 13, 1, 1); // blinking eyes
        if (peek > 0.65 && (Math.floor(t * 7) & 1)) {
          g.fillStyle = '#FFFFFF'; g.fillRect(yx + 4, yy - 12, 2, 3); // cute waving paw!
        }
      }
      g.fillStyle = '#F2FAFF';
      for (const p of s.powder) {
        g.globalAlpha = clamp(p.life * 2, 0, 0.9);
        g.fillRect(Math.round(p.x), Math.round(p.y), 2, 1);
      }
      g.globalAlpha = 1;

      // 7. Curling Chimney Smoke, Sparkling Glacial Brook, Hot-Spring Thermal Steam & Fairy String Lights!
      for (const sm of s.smoke) {
        g.globalAlpha = clamp((1 - sm.age) * 0.45, 0, 0.45);
        g.fillStyle = ph.day > 0.5 ? '#EEF6FF' : '#C6D4EC';
        const rad = 2 + Math.floor(sm.age * 2.5);
        g.fillRect(Math.round(sm.x), Math.round(sm.y), rad, rad);
      }
      for (let i = 0; i < 8; i++) {
        const bx = 148 + Math.round(Math.sin(t * 1.7 + i * 1.9) * 10);
        const by = 258 + ((Math.round(t * 14 + i * 9)) % 46);
        g.globalAlpha = 0.55;
        g.fillStyle = '#B8F6FF';
        g.fillRect(bx, by, 3, 1);
      }
      for (const st of s.steam) {
        g.globalAlpha = clamp(st.life * 0.48, 0, 0.48);
        g.fillStyle = '#E8FAFF';
        g.fillRect(Math.round(st.x), Math.round(st.y), 2, 2);
      }
      for (let i = 0; i < FAIRY_LIGHTS.length; i++) {
        const [fx, fy] = FAIRY_LIGHTS[i];
        g.globalAlpha = (0.55 + 0.45 * Math.sin(t * 3.8 + i * 1.3)) * (0.55 + ph.night * 0.45);
        g.fillStyle = (i & 1) ? '#FFE588' : '#FFC05C';
        g.fillRect(fx, fy, 2, 2);
      }
      // Subtle warm terrace ember motes drifting gently above cedar hot-spring patio
      for (let e = 0; e < 4; e++) {
        const ex = 212 + e * 8 + Math.round(Math.sin(t * 2.2 + e * 2) * 3);
        const ey = 262 - ((Math.round(t * 9 + e * 11)) % 22);
        g.globalAlpha = 0.55 * (0.4 + ph.night * 0.6);
        g.fillStyle = '#FFBE62';
        g.fillRect(ex, ey, 1, 1);
      }
      g.globalAlpha = 1;

      // 8. TRUE-SCALE Village Characters: Slender 9x15 Lantern Hiker + True-Proportioned 10x6 St. Bernard Dog!
      // Grounded snow shadows
      g.globalAlpha = 0.30;
      g.fillStyle = '#142038';
      g.fillRect(Math.round(s.hiker.x - 3), Math.round(s.hiker.y + 7), 7, 2);
      g.fillRect(Math.round(s.dog.x - 4), Math.round(s.dog.y + 3), 8, 2);
      g.globalAlpha = 1;

      drawSprite(api, g, `hiker_${Math.floor(t * 5) % 4}`, s.hiker.x, s.hiker.y, s.hiker.dir < 0, 1.0);
      // Warm lantern glow pool moving with the hiker across the bridge!
      const hg = g.createRadialGradient(s.hiker.x + (s.hiker.dir > 0 ? 4 : -4), s.hiker.y, 1, s.hiker.x, s.hiker.y, 13);
      hg.addColorStop(0, `rgba(255, 214, 108, ${(0.18 + ph.night * 0.22).toFixed(2)})`);
      hg.addColorStop(1, 'rgba(255, 198, 92, 0)');
      g.fillStyle = hg;
      g.fillRect(Math.round(s.hiker.x - 13), Math.round(s.hiker.y - 13), 26, 26);

      // Pass 2: Warm hearth firelight breathing subtly inside Alpine chalet windows at dusk/night!
      if (ph.night > 0.2 || ph.dusk > 0.2 || s.hearthBoost > 0.05) {
        const fireA = clamp((ph.night * 0.24 + ph.dusk * 0.16 + s.hearthBoost * 0.20) * (0.85 + 0.15 * Math.sin(t * 7.8)), 0, 0.42);
        for (const [wx, wy] of [[52, 196], [96, 224], [192, 198], [234, 214]]) {
          const wg = g.createRadialGradient(wx, wy, 1, wx, wy, 11);
          wg.addColorStop(0, `rgba(255, 194, 88, ${fireA.toFixed(2)})`);
          wg.addColorStop(1, 'rgba(255, 168, 64, 0)');
          g.fillStyle = wg;
          g.fillRect(wx - 11, wy - 11, 22, 22);
        }
      }

      const dogHop = s.dog.greet > 0 ? Math.abs(Math.sin(t * 14)) * 3 : Math.abs(Math.sin(t * 7.5)) * 1.5;
      drawSprite(api, g, `dog_${Math.floor(t * 6) % 3}`, s.dog.x, s.dog.y - dogHop, s.dog.dir < 0, 1.0);
      // Pass 3: Tiny snow puffs kicked up behind St. Bernard paws!
      if (s.dog.greet <= 0 && (Math.floor(t * 8) & 1)) {
        g.globalAlpha = 0.65;
        g.fillStyle = '#EEF8FF';
        g.fillRect(Math.round(s.dog.x - s.dog.dir * 6), Math.round(s.dog.y + 2), 2, 1);
        g.globalAlpha = 1;
      }

      // 9. Streetlamp Warm Halos, Falling Wind-Swept Snowflakes & Daytime Clock Contrast Grounding!
      const lampA = 0.10 + ph.night * 0.20 + ph.dusk * 0.12 + s.hearthBoost * 0.12;
      for (const [lx, ly] of STREETLAMPS) {
        const rg = g.createRadialGradient(lx, ly, 1, lx, ly, 15);
        rg.addColorStop(0, `rgba(255, 208, 108, ${lampA.toFixed(2)})`);
        rg.addColorStop(1, 'rgba(255, 198, 92, 0)');
        g.fillStyle = rg;
        g.fillRect(lx - 15, ly - 15, 30, 30);
      }
      for (const fl of s.snow) {
        g.globalAlpha = snowing ? 0.85 : 0.58;
        g.fillStyle = '#F4FAFF';
        g.fillRect(Math.round(fl.x), Math.round(fl.y), fl.r, fl.r);
      }
      for (const pd of s.pineDust) {
        g.globalAlpha = clamp(pd.life, 0, 1);
        g.fillStyle = '#FFFFFF';
        g.fillRect(Math.round(pd.x), Math.round(pd.y), 2, 2);
      }
      for (const sp of s.sparks) {
        g.globalAlpha = clamp(sp.life * 1.5, 0, 1);
        g.fillStyle = sp.col;
        g.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
      }
      g.globalAlpha = 1;

      if (ph.day > 0.15 || ph.dawn > 0.25) {
        const gA = clamp(ph.day * 0.36 + ph.dawn * 0.18, 0, 0.38);
        const dg = g.createLinearGradient(0, 232, 0, 344);
        dg.addColorStop(0, 'rgba(10, 18, 36, 0)');
        dg.addColorStop(0.55, `rgba(10, 18, 36, ${(gA * 0.78).toFixed(2)})`);
        dg.addColorStop(1, `rgba(10, 18, 36, ${gA.toFixed(2)})`);
        g.fillStyle = dg;
        g.fillRect(0, 232, W, 114);
      }
    },
  };

  if (global.TabletGames && typeof global.TabletGames.define === 'function') {
    global.TabletGames.define('alpine', scene);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { scene, alpinePhase, cablePos, quotaColor };
  }
})(typeof window !== 'undefined' ? window : globalThis);
