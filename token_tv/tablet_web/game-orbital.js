/* ORBITAL DECK — Studio-Grade 16-bit Hi-Bit Space Station Observation Bay (267 x 427, 30 Hz).
 *
 * Studio Pass 1 (Prompts 1 -> 2 -> 3 -> 4):
 *  - P1 Depth Occlusion: Pixel-exact riveted steel cupola window frame occluder (`occ_cupola_night/day`) drawn OVER
 *    stars, shooting meteors, satellite, cruising cargo pod, EVA spacewalk welder, aurora & Earth cloud bands!
 *  - P2 True Architectural Proportions & Bounce Light: Properly proportioned 18x25 cabin astronaut (~40% of airlock
 *    door height!), compact 10x10 maintenance drone, petite 11x8 bubble-helmet space cat & floating wrench, all
 *    shaded with cyan console underside bounce-light and subtle cabin drop-glow.
 *  - P3 Choreographed Living Micro-Stories: Astronaut cycles smoothly between (a) floating to the console coffee mug
 *    to sip zero-G coffee droplets, (b) studying the spinning holographic Earth globe, and (c) checking the overhead
 *    radar screen; meanwhile the repair drone fixes a sparking bulkhead panel and the space cat chases a floating
 *    golden wrench!
 *  - P4 Orbital-Exclusive Diegetic Quotas & Reactive Atmosphere: Three VERTICAL glowing sci-fi glass plasma energy
 *    vials recessed cleanly into the left/center/right steel bulkhead pillars (bubbling plasma fill; unknown = dim
 *    slate standby vial — zero generic black bar!), plus aurora-tinted metallic deck reflections & storm lightning!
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

  function horizonY(x) {
    const dx = (x - 133) / 133;
    return 78 + dx * dx * 44;
  }

  function solarPhase(hour) {
    const h = ((hour % 24) + 24) % 24;
    const dawn = Math.exp(-Math.pow((h - 6.3) / 1.15, 2));
    const dusk = Math.exp(-Math.pow((h - 18.6) / 1.15, 2));
    const day = smoothstep(5.8, 8.2, h) * (1 - smoothstep(17.2, 19.6, h));
    const night = clamp(1 - day - 0.55 * (dawn + dusk), 0, 1);
    const warm = clamp(Math.max(dawn, dusk), 0, 1);
    return { dawn, day, dusk, night, warm };
  }

  function quotaColor(pct) {
    if (typeof pct !== 'number' || !Number.isFinite(pct)) return '#52647A';
    if (pct >= 60) return '#39F2A4';
    if (pct >= 28) return '#FFB84A';
    return '#FF5566';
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

  function drawSprite(api, g, name, cx, cy, flipX, angle) {
    const fr = api.json && api.json.frames && api.json.frames[name];
    if (!api.atlas || !fr) return false;
    const rot = angle && Math.abs(angle) > 0.005 && typeof g.rotate === 'function';
    if (flipX || rot) {
      g.save();
      g.translate(Math.round(cx), Math.round(cy));
      if (rot) g.rotate(angle);
      if (flipX) g.scale(-1, 1);
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], -Math.round(fr[2] / 2), -Math.round(fr[3] / 2), fr[2], fr[3]);
      g.restore();
    } else {
      const x = Math.round(cx - fr[2] / 2);
      const y = Math.round(cy - fr[3] / 2);
      g.drawImage(api.atlas, fr[0], fr[1], fr[2], fr[3], x, y, fr[2], fr[3]);
    }
    return true;
  }

  // Orbital-exclusive vertical sci-fi glass plasma containment vials embedded in cupola steel structural pillars!
  const PLASMA_VIALS = [
    { key: 'codex',  x: 42,  y: 162, h: 20, ring: '#42E6FF' },
    { key: 'claude', x: 130, y: 161, h: 16, ring: '#FFA046' },
    { key: 'gemini', x: 218, y: 162, h: 20, ring: '#48F2A2' },
  ];

  // Astronaut choreographed living micro-story waypoints inside the cupola (38x56 full human scale!)
  const ASTRO_STORY = [
    { x: 132, y: 234, act: 'sip',   dur: 5.5, flip: false }, // floats by coffee mug catching zero-G droplets!
    { x: 150, y: 232, act: 'holo',  dur: 6.0, flip: false }, // studies spinning holographic Earth globe!
    { x: 102, y: 230, act: 'radar', dur: 5.5, flip: true  }, // checks overhead green radar & telemetry CRT!
    { x: 124, y: 224, act: 'drift', dur: 4.5, flip: false }, // weightless mid-cabin observation drift!
  ];

  const DRONE_STOPS = [
    { x: 58,  y: 214, scan: [24, 226],  repair: false }, // inspecting emerald hydroponic sprouts
    { x: 204, y: 212, scan: [216, 206], repair: true  }, // repairing sparking bulkhead junction panel!
    { x: 116, y: 198, scan: [132, 230], repair: false }, // scanning center console CRT
    { x: 184, y: 210, scan: [166, 224], repair: false }, // recalibrating holographic Earth emitter
  ];

  const LEDS = [
    [60, 214, '#38F0A0', 1.7], [64, 214, '#FFB84A', 2.3], [68, 214, '#42E6FF', 3.1],
    [72, 218, '#FF5A68', 1.3], [86, 224, '#42E6FF', 2.7], [90, 224, '#38F0A0', 1.9],
    [104, 244, '#FFB84A', 2.1], [116, 244, '#42E6FF', 3.4], [142, 242, '#38F0A0', 2.6],
    [156, 244, '#FF5A68', 1.5], [180, 242, '#42E6FF', 2.9], [190, 242, '#FFB84A', 2.2],
    [206, 218, '#38F0A0', 1.4], [206, 222, '#FF5A68', 2.8], [16, 266, '#46F5A2', 2.0],
    [24, 266, '#42E6FF', 3.2], [32, 266, '#FFB84A', 1.6],
  ];

  const scene = {
    size: [W, H],
    post: 'crt-clear',

    init(api) {
      const r = api.random;
      const stars = [];
      for (let i = 0; i < 46; i++) {
        stars.push({
          x: 4 + r() * 259,
          y: 4 + r() * 94,
          phase: r() * Math.PI * 2,
          speed: 1.5 + r() * 3.0,
          col: r() < 0.25 ? '#A8E8FF' : r() < 0.45 ? '#FFE6B0' : '#FFFFFF',
          big: r() < 0.24,
        });
      }
      const clouds = [];
      for (let i = 0; i < 12; i++) {
        clouds.push({
          x: 20 + r() * 224,
          y: 90 + r() * 58,
          w: 10 + r() * 18,
          sp: 1.4 + r() * 1.8,
          alpha: 0.16 + r() * 0.16,
        });
      }
      const cityLights = [];
      for (let i = 0; i < 26; i++) {
        const cx = 46 + r() * 176;
        const cy = Math.max(horizonY(cx) + 12, 96 + r() * 54);
        cityLights.push({ x: cx, y: cy, phase: r() * 6.28, warm: r() < 0.72 });
      }
      const bubbles = [];
      for (let i = 0; i < 14; i++) {
        bubbles.push({ x: 8 + r() * 34, y: 212 + r() * 44, sp: 5 + r() * 7, sway: r() * 6.28, r: r() < 0.3 ? 2 : 1 });
      }
      const coffeeDrops = [];
      for (let i = 0; i < 6; i++) {
        coffeeDrops.push({ x: 148 + (r() - 0.5) * 6, y: 216 + r() * 20, vy: 2.2 + r() * 2.4, phase: r() * 6.28 });
      }

      api._s = {
        clock: () => new Date(),
        t: 0,
        stars,
        clouds,
        cityLights,
        bubbles,
        coffeeDrops,
        meteors: [],
        sparks: [],
        weldingSparks: [],
        pod: { x: 16, y: 26, vx: 7.5 },
        sat: { x: 245, y: 18, vx: -5.2 },
        shuttle: { boost: 0 },
        eva: { x: 142, y: 34, welding: 0 },
        astro: { x: 132, y: 234, vx: 0, vy: 0, tilt: 0, stopIdx: 0, dwell: 5.0, wave: 0, nextWave: 16.0, push: 0, flip: false, catSpark: 0 },
        drone: { x: 64, y: 212, stopIdx: 0, dwell: 3.0, scanTimer: 0, spin: 0 },
        cat: { x: 82, y: 254, vx: 4.5, flip: false, happy: 0 },
        wrench: { x: 100, y: 250, vx: 4.5 },
        auroraBoost: 0,
        scanBeam: null,
        earthFlash: 0,
        portholePulse: 0,
        solarPass: 0,
        nextMeteor: 4.5,
        nextWeld: 2.4,
        nextPorthole: 11.0,
        nextSolarPass: 18.0,
        // Rare WOW events: Miniature UFO visitor + Zero-G espresso hunt!
        ufo: { active: false, x: -24, y: 26, phase: 0, nextAt: 28 + r() * 24 },
        coffeeHunt: [],
      };
    },

    step(api, dt) {
      const s = api._s;
      s.t += dt;
      const r = api.random;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const stormy = wObj && (wObj.kind === 'storm' || wObj.kind === 'rain');

      // Drifting Earth clouds
      for (const c of s.clouds) {
        c.x += c.sp * dt;
        if (c.x > 258) c.x = 6 - c.w;
      }

      // Cruising orbital cargo pod & orbiting satellite (pass behind steel mullions!)
      s.pod.x += s.pod.vx * (1 + s.shuttle.boost * 1.4) * dt;
      if (s.pod.x > 278) { s.pod.x = -24; s.pod.y = 14 + r() * 28; }
      s.sat.x += s.sat.vx * dt;
      if (s.sat.x < -20) { s.sat.x = 282; s.sat.y = 10 + r() * 26; }

      // EVA welder on upper truss near shuttle
      s.nextWeld -= dt;
      if (s.nextWeld <= 0) {
        s.eva.welding = 1.2 + r() * 0.9;
        s.nextWeld = 4.2 + r() * 4.5;
      }
      if (s.eva.welding > 0) {
        s.eva.welding = Math.max(0, s.eva.welding - dt);
        if (r() < 0.55) {
          s.weldingSparks.push({
            x: s.eva.x + 6, y: s.eva.y + 1,
            vx: (r() - 0.3) * 28, vy: (r() - 0.5) * 24,
            life: 0.32 + r() * 0.25, col: r() < 0.5 ? '#FFF8B8' : '#FFAE42',
          });
        }
      }
      for (let i = s.weldingSparks.length - 1; i >= 0; i--) {
        const p = s.weldingSparks[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) s.weldingSparks.splice(i, 1);
      }

      // Choreographed Zero-G Cabin Astronaut with spring-damped inertia, weightless body tilt & handrail push-off!
      const aStop = ASTRO_STORY[s.astro.stopIdx];
      const adx = aStop.x - s.astro.x;
      const ady = aStop.y - s.astro.y;
      const adist = Math.hypot(adx, ady);
      if (adist > 2.4) {
        const ax = clamp(adx * 0.95, -14, 14);
        const ay = clamp(ady * 0.95, -10, 10);
        s.astro.vx += (ax - s.astro.vx) * Math.min(1, dt * 2.2);
        s.astro.vy += (ay - s.astro.vy) * Math.min(1, dt * 2.2);
        s.astro.x += s.astro.vx * dt;
        s.astro.y += s.astro.vy * dt;
        if (Math.abs(s.astro.vx) > 2.2) s.astro.flip = s.astro.vx < 0;
      } else {
        s.astro.vx *= Math.pow(0.18, dt);
        s.astro.vy *= Math.pow(0.18, dt);
        s.astro.x += s.astro.vx * dt;
        s.astro.y += s.astro.vy * dt;
        s.astro.flip = aStop.flip;
        s.astro.dwell -= dt;
        if (s.astro.dwell <= 0) {
          s.astro.stopIdx = (s.astro.stopIdx + 1) % ASTRO_STORY.length;
          s.astro.dwell = ASTRO_STORY[s.astro.stopIdx].dur;
          s.astro.push = 0.65;
          // Delicate handrail push-off micro-glint
          s.sparks.push({ x: s.astro.x + (s.astro.flip ? 8 : -8), y: s.astro.y + 4, vx: (r() - 0.5) * 8, vy: -4, life: 0.45, col: '#9CF8FF' });
        }
      }
      const targetTilt = clamp(s.astro.vx * 0.015, -0.17, 0.17) + Math.sin(s.t * 1.15) * 0.055;
      s.astro.tilt += (targetTilt - s.astro.tilt) * Math.min(1, dt * 3.0);
      if (s.astro.wave > 0) s.astro.wave = Math.max(0, s.astro.wave - dt);
      else {
        s.astro.nextWave -= dt;
        if (s.astro.nextWave <= 0 && ASTRO_STORY[s.astro.stopIdx].act === 'drift') {
          s.astro.wave = 2.2;
          s.astro.nextWave = 22 + r() * 14;
        }
      }
      if (s.astro.push > 0) s.astro.push = Math.max(0, s.astro.push - dt);
      if (s.astro.catSpark > 0) s.astro.catSpark = Math.max(0, s.astro.catSpark - dt);
      // Playful zero-G bonding moment when the space cat floats near the astronaut!
      if (Math.hypot(s.cat.x - s.astro.x, s.cat.y - s.astro.y) < 28 && s.astro.catSpark <= 0) {
        s.astro.catSpark = 7.0;
        s.cat.happy = 1.6;
        s.sparks.push({ x: (s.cat.x + s.astro.x) * 0.5, y: s.astro.y - 12, vx: 0, vy: -9, life: 0.9, col: '#FFA8C8' });
      }

      // Helper Maintenance Drone visiting 4 inspection/repair stations (sparks on bulkhead repair!)
      const dStop = DRONE_STOPS[s.drone.stopIdx];
      const ddx = dStop.x - s.drone.x;
      const ddy = dStop.y - s.drone.y;
      const ddist = Math.hypot(ddx, ddy);
      if (ddist > 2.5) {
        s.drone.x += (ddx / ddist) * 22 * dt;
        s.drone.y += (ddy / ddist) * 22 * dt;
        s.drone.scanTimer = 0;
      } else {
        s.drone.dwell -= dt;
        s.drone.scanTimer += dt;
        if (dStop.repair && r() < 0.28) {
          s.sparks.push({
            x: dStop.scan[0], y: dStop.scan[1],
            vx: (r() - 0.7) * 20, vy: -6 + (r() - 0.5) * 18,
            life: 0.35, col: r() < 0.5 ? '#FFF4A8' : '#FFAE42',
          });
        }
        if (s.drone.dwell <= 0) {
          s.drone.stopIdx = (s.drone.stopIdx + 1) % DRONE_STOPS.length;
          s.drone.dwell = 3.6 + r() * 2.4;
          s.drone.scanTimer = 0;
        }
      }
      if (s.drone.spin > 0) s.drone.spin = Math.max(0, s.drone.spin - dt);

      // Zero-G Orange Tabby Space Cat playfully chasing floating golden wrench across the cabin!
      s.wrench.x += s.wrench.vx * dt;
      if (s.wrench.x > 192) s.wrench.vx = -5.2;
      if (s.wrench.x < 64)  s.wrench.vx =  5.2;
      const cdx = (s.wrench.x - (s.wrench.vx > 0 ? 15 : -15)) - s.cat.x;
      s.cat.x += clamp(cdx * 1.4, -7.5, 7.5) * dt;
      s.cat.flip = cdx < -1;
      if (s.cat.happy > 0) s.cat.happy = Math.max(0, s.cat.happy - dt);

      // Hydroponic rising oxygen bubbles & zero-G coffee droplets
      for (const b of s.bubbles) {
        b.y -= b.sp * dt;
        if (b.y < 208) { b.y = 256; b.x = 8 + r() * 34; }
      }
      // Zero-G coffee droplets drifting upward from mug (curving straight to astronaut's straw when sipping!)
      const sippingNow = ASTRO_STORY[s.astro.stopIdx].act === 'sip' && Math.hypot(ASTRO_STORY[s.astro.stopIdx].x - s.astro.x, ASTRO_STORY[s.astro.stopIdx].y - s.astro.y) < 5;
      for (const d of s.coffeeDrops) {
        d.y -= d.vy * (sippingNow ? 1.35 : 1.0) * dt;
        if (sippingNow) {
          d.x += ((s.astro.x + (s.astro.flip ? -10 : 10)) - d.x) * Math.min(1, dt * 1.8);
        }
        if (d.y < (sippingNow ? s.astro.y - 14 : 206)) {
          if (sippingNow && r() < 0.35) s.sparks.push({ x: d.x, y: d.y, vx: (r() - 0.5) * 6, vy: -4, life: 0.35, col: '#FFE49E' });
          d.y = 236; d.x = 148 + (r() - 0.5) * 6;
        }
      }

      // Rare orbital solar-pass cabin light sweep & meteors
      s.nextSolarPass -= dt;
      if (s.nextSolarPass <= 0) {
        s.solarPass = 3.8;
        s.nextSolarPass = 24 + r() * 18;
      }
      if (s.solarPass > 0) s.solarPass = Math.max(0, s.solarPass - dt);

      s.nextMeteor -= dt;
      if (s.nextMeteor <= 0) {
        s.meteors.push({
          x: 16 + r() * 210, y: 6 + r() * 34,
          vx: (r() < 0.5 ? 1 : -1) * (54 + r() * 34), vy: 22 + r() * 18,
          life: 0.72,
        });
        s.nextMeteor = 7.5 + r() * 9.0;
      }
      for (let i = s.meteors.length - 1; i >= 0; i--) {
        const m = s.meteors[i];
        m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt;
        if (m.life <= 0) s.meteors.splice(i, 1);
      }

      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.life -= dt;
        if (sp.life <= 0) s.sparks.splice(i, 1);
      }

      s.shuttle.boost = Math.max(0, s.shuttle.boost - dt * 0.45);
      s.auroraBoost = Math.max(0, s.auroraBoost - dt * 0.35);
      s.earthFlash = Math.max(0, s.earthFlash - dt * 3.0);
      if (stormy && r() < 0.018) s.earthFlash = 1.0;
      if (s.scanBeam) { s.scanBeam.life -= dt; if (s.scanBeam.life <= 0) s.scanBeam = null; }

      s.nextPorthole -= dt;
      if (s.nextPorthole <= 0) { s.portholePulse = 2.6; s.nextPorthole = 14 + r() * 10; }
      if (s.portholePulse > 0) s.portholePulse = Math.max(0, s.portholePulse - dt);

      // Rare Event: Miniature UFO peeking past upper cupola viewport while space cat hisses at the glass!
      if (!s.ufo.active) {
        s.ufo.nextAt -= dt;
        if (s.ufo.nextAt <= 0) {
          s.ufo.active = true; s.ufo.x = -24; s.ufo.y = 24 + r() * 16; s.ufo.phase = 0;
          s.ufo.nextAt = 46 + r() * 24;
        }
      } else {
        s.ufo.phase += dt;
        if (s.ufo.phase < 2.2) {
          s.ufo.x = lerp(-24, 134, smoothstep(0, 2.2, s.ufo.phase));
        } else if (s.ufo.phase < 4.6) {
          s.ufo.x = 134 + Math.sin((s.ufo.phase - 2.2) * 3.8) * 14;
          s.cat.happy = Math.max(s.cat.happy, 0.4);
        } else if (s.ufo.phase < 6.1) {
          s.ufo.x = lerp(134, 295, smoothstep(4.6, 6.1, s.ufo.phase));
        } else {
          s.ufo.active = false;
        }
      }

      // Interactive Zero-G Espresso droplets bob-chased by astronaut!
      for (let i = s.coffeeHunt.length - 1; i >= 0; i--) {
        const d = s.coffeeHunt[i];
        d.x += (s.astro.x - d.x) * Math.min(1, dt * 1.4) + Math.sin(s.t * 4 + i) * 6 * dt;
        d.y += ((s.astro.y - 10) - d.y) * Math.min(1, dt * 1.4) + Math.cos(s.t * 3 + i) * 5 * dt;
        d.life -= dt;
        if (d.life <= 0 || Math.hypot(d.x - s.astro.x, d.y - (s.astro.y - 10)) < 5) {
          s.sparks.push({ x: d.x, y: d.y, vx: (r() - 0.5) * 10, vy: -8, life: 0.4, col: '#FFE49E' });
          s.coffeeHunt.splice(i, 1);
        }
      }

      // Quota reset celebration triggers golden orbital meteor shower!
      const mood = typeof api.mood === 'function' ? api.mood() : null;
      if (mood && mood.celebrate > 0.05 && r() < 0.16 && s.meteors.length < 8) {
        s.meteors.push({ x: 18 + r() * 220, y: 6 + r() * 28, vx: (r() < 0.5 ? 1 : -1) * (62 + r() * 34), vy: 24 + r() * 18, life: 0.78 });
      }
    },

    poke(api, x, y) {
      const s = api._s;
      const burst = (cx, cy, col, n) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + s.t;
          s.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * 18, vy: Math.sin(a) * 18, life: 0.65, col });
        }
      };

      if (Math.hypot(x - s.astro.x, y - s.astro.y) < 30) {
        s.astro.wave = 2.6;
        // Release playful floating zero-G coffee droplets for the astronaut to catch!
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          s.coffeeHunt.push({ x: s.astro.x + Math.cos(a) * 18, y: s.astro.y - 6 + Math.sin(a) * 12, life: 3.2 });
        }
        burst(s.astro.x, s.astro.y - 14, '#FFE87A', 6);
        return;
      }
      if (Math.hypot(x - s.drone.x, y - s.drone.y) < 16) {
        s.drone.spin = 1.8;
        s.drone.dwell = 0;
        burst(s.drone.x, s.drone.y, '#42E6FF', 6);
        return;
      }
      if (Math.hypot(x - s.cat.x, y - s.cat.y) < 16) {
        s.cat.happy = 2.4;
        burst(s.cat.x, s.cat.y - 4, '#FF9EBA', 5);
        return;
      }
      if (x < 50 && y >= 198 && y <= 268) {
        for (let i = 0; i < 6; i++) s.bubbles.push({ x: 10 + i * 5, y: 254, sp: 16, sway: i, r: 2 });
        if (s.bubbles.length > 26) s.bubbles.splice(0, s.bubbles.length - 26);
        burst(25, 224, '#46F5A2', 6);
        return;
      }
      if (y < 85) {
        s.shuttle.boost = 1.0;
        s.eva.welding = 1.4;
        if (x < 95 && !s.ufo.active) { s.ufo.active = true; s.ufo.x = -22; s.ufo.y = clamp(y, 16, 46); s.ufo.phase = 0; }
        s.meteors.push({ x: clamp(x, 24, 240), y: clamp(y, 8, 42), vx: 62, vy: 26, life: 0.85 });
        burst(x, y, '#A8E8FF', 5);
      } else if (y < 162) {
        s.auroraBoost = 1.0;
        s.earthFlash = 0.85;
        s.scanBeam = { x: clamp(x, 68, 200), y: clamp(y, 92, 152), life: 1.8 };
        burst(x, y, '#46F5A2', 6);
      } else {
        s.scanBeam = { x: clamp(x, 76, 194), y: 122, life: 2.0 };
        s.earthFlash = 0.9;
        s.astro.wave = 1.8;
        burst(x, y, '#42E6FF', 6);
      }
    },

    draw(api, g) {
      const s = api._s;
      const qh = global.location && global.location.search ? parseFloat(new URLSearchParams(global.location.search).get('hour')) : NaN;
      const now = s.clock();
      const hour = Number.isFinite(qh) ? qh : now.getHours() + now.getMinutes() / 60;
      const ph = solarPhase(hour);
      const t = s.t;
      const readings = typeof api.readings === 'function' ? api.readings() : null;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const stormy = wObj && (wObj.kind === 'storm' || wObj.kind === 'rain');

      g.imageSmoothingEnabled = false;

      // 1. Baked 4-phase Hi-Bit pixel-art cupola base
      const drewAtlas = drawFrame(api, g, 'night', 0, 0, 1);
      if (drewAtlas) {
        if (ph.day > 0.02) drawFrame(api, g, 'day', 0, 0, ph.day);
        if (ph.dawn > 0.02) drawFrame(api, g, 'dawn', 0, 0, ph.dawn * 0.88);
        if (ph.dusk > 0.02) drawFrame(api, g, 'dusk', 0, 0, ph.dusk * 0.88);
      } else {
        g.fillStyle = '#091020';
        g.fillRect(0, 0, W, H);
      }

      // 2. OUTSIDE SPACE & EARTH LAYER (drawn BEFORE `occ_cupola` so steel window struts occlude EVERYTHING naturally!)
      for (const st of s.stars) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * st.speed + st.phase));
        g.globalAlpha = tw * (0.45 + 0.55 * (1 - ph.day * 0.45));
        g.fillStyle = st.col;
        const sx = Math.round(st.x), sy = Math.round(st.y);
        g.fillRect(sx, sy, 1, 1);
        if (st.big && tw > 0.78) { g.fillRect(sx - 1, sy, 3, 1); g.fillRect(sx, sy - 1, 1, 3); }
      }
      g.globalAlpha = 1;

      // Orbiting satellite (with blinking nav strobe) & cruising cargo pod (with pulsing ion plume) passing smoothly BEHIND cupola steel struts!
      drawSprite(api, g, (Math.floor(t * 2) & 1) ? 'sat_1' : 'sat_0', s.sat.x, s.sat.y, false);
      if (Math.sin(t * 6.0) > 0.45) {
        g.fillStyle = '#FF6478';
        g.fillRect(Math.round(s.sat.x + 2), Math.round(s.sat.y - 2), 1, 1);
      }
      drawSprite(api, g, (Math.floor(t * 5) & 1) ? 'pod_1' : 'pod_0', s.pod.x, s.pod.y, false);
      const podPlume = 3 + Math.round((Math.sin(t * 18) * 0.5 + 0.5) * 3 + s.shuttle.boost * 6);
      g.globalAlpha = 0.65 + s.shuttle.boost * 0.35;
      g.fillStyle = '#5CF2FF';
      g.fillRect(Math.round(s.pod.x - 6 - podPlume), Math.round(s.pod.y), podPlume, 2);
      g.fillStyle = '#FFFFFF';
      g.fillRect(Math.round(s.pod.x - 7), Math.round(s.pod.y), 2, 1);
      g.globalAlpha = 1;

      // Tethered EVA Spacewalk Welder near shuttle + flying sparks
      const evaY = s.eva.y + Math.sin(t * 1.9) * 2.0;
      g.strokeStyle = 'rgba(200, 224, 245, 0.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(156, 28);
      g.quadraticCurveTo(148, 39, Math.round(s.eva.x), Math.round(evaY));
      g.stroke();
      drawSprite(api, g, s.eva.welding > 0 && (Math.floor(t * 12) & 1) ? 'eva_1' : 'eva_0', s.eva.x, evaY, false);
      if (s.eva.welding > 0) { g.fillStyle = '#FFFDF0'; g.fillRect(Math.round(s.eva.x + 5), Math.round(evaY), 2, 2); }
      for (const sp of s.weldingSparks) { g.fillStyle = sp.col; g.fillRect(Math.round(sp.x), Math.round(sp.y), 1, 1); }

      // Rare Event: Miniature UFO peeking past upper cupola window (drawn behind cupola struts!)
      if (s.ufo.active) {
        const ux = Math.round(s.ufo.x);
        const uy = Math.round(s.ufo.y + Math.sin(t * 6.5) * 2.2);
        // Translucent cyan tractor glow underneath when hovering mid-window
        if (s.ufo.phase > 2.0 && s.ufo.phase < 4.7) {
          g.globalAlpha = 0.22 + 0.12 * Math.sin(t * 14);
          g.fillStyle = '#5CF8FF';
          g.beginPath();
          g.moveTo(ux - 3, uy + 3); g.lineTo(ux + 3, uy + 3); g.lineTo(ux + 11, uy + 24); g.lineTo(ux - 11, uy + 24);
          g.closePath();
          g.fill();
          g.globalAlpha = 1;
        }
        // Glass dome + metallic saucer rim + cycling rainbow alien lights
        g.fillStyle = '#9CF8FF';
        g.fillRect(ux - 3, uy - 4, 6, 3);
        g.fillStyle = '#FFFFFF';
        g.fillRect(ux - 2, uy - 3, 2, 1);
        g.fillStyle = '#7E94AE';
        g.fillRect(ux - 8, uy - 1, 16, 3);
        g.fillStyle = '#384A60';
        g.fillRect(ux - 6, uy + 2, 12, 1);
        const uCols = ['#FF5CA8', '#56F2FF', '#FFE46B', '#66FF9E'];
        for (let i = 0; i < 4; i++) {
          g.fillStyle = uCols[(i + Math.floor(t * 8)) % 4];
          g.fillRect(ux - 6 + i * 4, uy, 2, 1);
        }
      }

      // Shooting meteors
      for (const m of s.meteors) {
        g.globalAlpha = clamp(m.life * 1.4, 0, 1);
        g.strokeStyle = '#D8F8FF';
        g.beginPath();
        g.moveTo(Math.round(m.x), Math.round(m.y));
        g.lineTo(Math.round(m.x - m.vx * 0.14), Math.round(m.y - m.vy * 0.14));
        g.stroke();
        g.fillStyle = '#FFFFFF';
        g.fillRect(Math.round(m.x), Math.round(m.y), 2, 2);
      }
      g.globalAlpha = 1;

      // Silky Painterly Aurora Borealis Ribbon along Earth's curved horizon (passes cleanly behind struts!)
      const aurStrength = clamp(ph.night * 0.68 + ph.dusk * 0.36 + s.auroraBoost * 0.9 + (stormy ? 0.35 : 0), 0, 1);
      if (aurStrength > 0.08) {
        for (let ax = 12; ax <= 254; ax += 2) {
          const hy = horizonY(ax);
          const edgeFade = Math.sin(clamp((ax - 12) / 242, 0, 1) * Math.PI);
          const wave = Math.sin(ax * 0.055 + t * 1.4) * 3.5 + Math.cos(ax * 0.11 - t * 0.9) * 2.0;
          const hCol = Math.max(2, Math.round((4 + (Math.sin(ax * 0.075 + t * 1.8) * 0.5 + 0.5) * 7) * edgeFade));
          const topY = Math.round(hy - hCol - 1 + wave * 0.3);
          g.globalAlpha = aurStrength * 0.24 * edgeFade;
          g.fillStyle = '#38F2B2';
          g.fillRect(ax, topY + 2, 2, Math.max(1, hCol - 1));
          g.globalAlpha = aurStrength * 0.14 * edgeFade;
          g.fillStyle = '#6AE4FF';
          g.fillRect(ax, topY, 2, 3);
          if ((ax & 2) === 0 && hCol > 5) {
            g.globalAlpha = aurStrength * 0.12 * edgeFade;
            g.fillStyle = '#B878FF';
            g.fillRect(ax, topY - 2, 2, 2);
          }
        }
        g.globalAlpha = 1;
      }

      // Orbital Pass 1: Iridescent curved atmospheric limb refraction hugging Earth's horizon!
      for (let lx = 10; lx <= 256; lx += 3) {
        const hy = Math.round(horizonY(lx));
        const edge = Math.sin(clamp((lx - 10) / 246, 0, 1) * Math.PI);
        g.globalAlpha = (0.18 + ph.day * 0.14 + ph.warm * 0.14) * edge;
        g.fillStyle = ph.warm > 0.4 ? '#FFAE74' : '#64E6FF';
        g.fillRect(lx, hy - 1, 3, 2);
      }
      g.globalAlpha = 1;

      // Drifting Earth clouds, rotating day/night city-light terminator & golden orbital clusters (occluded by cupola frame!)
      for (const c of s.clouds) {
        if (c.y < horizonY(c.x) + 4) continue;
        g.globalAlpha = c.alpha * (0.55 + ph.day * 0.45);
        g.fillStyle = ph.warm > 0.4 ? '#FFE4C4' : '#EBF7FF';
        g.fillRect(Math.round(c.x), Math.round(c.y), Math.round(c.w), 2);
        g.fillRect(Math.round(c.x + 2), Math.round(c.y - 1), Math.max(3, Math.round(c.w * 0.6)), 1);
      }
      const termX = 40 + ((t * 2.2) % 210);
      const cityAlpha = clamp(0.32 + ph.night * 0.68 + ph.dusk * 0.45, 0, 1);
      for (let idx = 0; idx < s.cityLights.length; idx++) {
        const cl = s.cityLights[idx];
        const rx = 24 + (((cl.x - 24 + t * 1.1) % 218 + 218) % 218);
        const inShadow = smoothstep(termX - 24, termX + 24, rx) * 0.65 + 0.35;
        const pulse = 0.45 + 0.55 * Math.sin(t * 2.6 + cl.phase);
        g.globalAlpha = cityAlpha * pulse * inShadow;
        g.fillStyle = cl.warm ? '#FFD36B' : '#FFF4C8';
        g.fillRect(Math.round(rx), Math.round(cl.y), 1, 1);
        if ((idx & 3) === 0) {
          g.globalAlpha = cityAlpha * 0.28 * pulse * inShadow;
          g.fillStyle = '#FFBE58';
          g.fillRect(Math.round(rx + 1), Math.round(cl.y), 3, 1);
        }
      }
      g.globalAlpha = 1;
      if (s.earthFlash > 0.05) {
        g.globalAlpha = s.earthFlash * 0.65;
        g.fillStyle = '#D6F6FF';
        g.fillRect(102, 114, 6, 3);
        g.fillRect(104, 112, 3, 6);
        g.globalAlpha = 1;
      }
      if (s.scanBeam) {
        const ba = clamp(s.scanBeam.life, 0, 1);
        g.globalAlpha = ba * 0.55;
        g.strokeStyle = '#4CF6FF';
        g.beginPath();
        g.moveTo(133, 158);
        g.lineTo(Math.round(s.scanBeam.x), Math.round(s.scanBeam.y));
        g.stroke();
        const rad = 4 + Math.round((2 - s.scanBeam.life) * 8);
        g.strokeRect(Math.round(s.scanBeam.x - rad), Math.round(s.scanBeam.y - rad / 2), rad * 2, rad);
        g.globalAlpha = 1;
      }

      // 3. REAL FOREGROUND OCCLUDER LAYER: Riveted Steel Cupola Struts (clean pixel-exact depth mask!)
      if (drewAtlas) {
        drawFrame(api, g, 'occ_cupola_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_cupola_day', 0, 0, ph.day);
      }

      // 4. ORBITAL-EXCLUSIVE DIEGETIC QUOTA: 3 VERTICAL Sci-Fi Glass Plasma Containment Vials Bolted to Cupola Pillars!
      for (const vial of PLASMA_VIALS) {
        const pct = providerPct(readings, vial.key);
        const col = quotaColor(pct);
        const vx = vial.x, vy = vial.y, vh = vial.h;
        // Heavy riveted titanium vial housing with micro-bolts
        g.fillStyle = '#0B111C';
        g.fillRect(vx - 1, vy - 1, 9, vh + 2);
        g.fillStyle = '#4B5E74';
        g.fillRect(vx - 2, vy - 2, 11, 2);
        g.fillRect(vx - 2, vy + vh + 1, 11, 2);
        g.fillStyle = '#8FA6BE';
        g.fillRect(vx - 1, vy - 2, 1, 1); g.fillRect(vx + 7, vy - 2, 1, 1);
        g.fillRect(vx - 1, vy + vh + 1, 1, 1); g.fillRect(vx + 7, vy + vh + 1, 1, 1);
        // Provider color identity collar ring
        g.fillStyle = vial.ring;
        g.fillRect(vx + 1, vy - 1, 5, 1);
        // Glass tube interior
        g.fillStyle = '#142030';
        g.fillRect(vx + 1, vy + 1, 5, vh - 2);
        if (pct === null) {
          const scanY = vy + 2 + (Math.floor(t * 4) % Math.max(2, vh - 4));
          g.fillStyle = '#52647A';
          g.fillRect(vx + 2, scanY, 3, 2);
        } else {
          const innerH = vh - 2;
          const fillH = Math.max(pct > 0 ? 1 : 0, Math.round((pct / 100) * innerH));
          const topY = vy + 1 + (innerH - fillH);
          g.fillStyle = col;
          g.fillRect(vx + 1, topY, 5, fillH);
          if (fillH >= 4) {
            const by = topY + ((Math.round(innerH - t * 6)) % fillH + fillH) % fillH;
            g.fillStyle = '#FFFFFF';
            g.globalAlpha = 0.65;
            g.fillRect(vx + 2, by, 1, 1);
            g.globalAlpha = 1;
          }
          const vg = g.createRadialGradient(vx + 3, topY + fillH / 2, 1, vx + 3, topY + fillH / 2, 12);
          vg.addColorStop(0, pct >= 60 ? 'rgba(57,242,164,0.22)' : pct >= 28 ? 'rgba(255,184,74,0.22)' : 'rgba(255,85,102,0.24)');
          vg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = vg;
          g.fillRect(vx - 9, vy - 4, 24, vh + 8);
        }
        // Crisp 1px vertical glass specular reflection
        g.globalAlpha = 0.42;
        g.fillStyle = '#E0F6FF';
        g.fillRect(vx + 1, vy + 1, 1, vh - 2);
        g.globalAlpha = 1;
      }

      // 5. Living Cupola Interior: Radar Sweep, Glass-Snapped CRT Waveforms, Hydroponics, Holo Globe & LEDs
      const rcx = 70, rcy = 191, radAng = t * 1.9;
      g.strokeStyle = 'rgba(72, 255, 168, 0.82)';
      g.beginPath();
      g.moveTo(rcx, rcy);
      g.lineTo(Math.round(rcx + Math.cos(radAng) * 7), Math.round(rcy + Math.sin(radAng) * 7));
      g.stroke();
      if (Math.sin(t * 4) > 0.2) { g.fillStyle = '#B8FFD8'; g.fillRect(rcx + 3, rcy - 3, 2, 2); }

      g.fillStyle = '#50FFD0';
      for (let wx = 0; wx < 16; wx += 2) g.fillRect(92 + wx, 197 + Math.round(Math.sin(wx * 0.5 + t * 5.0) * 2), 2, 1);
      g.fillStyle = '#4AE8FF';
      for (let wx = 0; wx < 14; wx += 2) g.fillRect(125 + wx, 232 + Math.round(Math.cos(wx * 0.55 - t * 4.4) * 2.2), 2, 1);
      for (let row = 0; row < 3; row++) {
        const bw = 3 + Math.round((Math.sin(t * 3.1 + row * 1.8) * 0.5 + 0.5) * 8);
        g.fillStyle = row === 0 ? '#46F5A2' : row === 1 ? '#42E6FF' : '#FFB84A';
        g.fillRect(166, 201 + row * 2, bw, 1);
      }

      // Hydroponics rising oxygen bubbles + Pass 2: emerald mist micro-sparkle on leaves!
      for (const b of s.bubbles) {
        g.fillStyle = b.r > 1 ? '#B8FFEE' : '#58F5B4';
        g.fillRect(Math.round(b.x + Math.sin(t * 2.4 + b.sway) * 1.5), Math.round(b.y), b.r, b.r);
      }
      if (Math.sin(t * 3.6) > 0.35) {
        g.globalAlpha = 0.52;
        g.fillStyle = '#A8FFD8';
        g.fillRect(14 + Math.round(Math.sin(t * 2.1) * 8), 226 + Math.round(Math.cos(t * 2.7) * 6), 1, 1);
        g.fillRect(28 + Math.round(Math.cos(t * 1.8) * 6), 238, 1, 1);
        g.globalAlpha = 1;
      }

      // Spinning Holographic Earth Globe scanline + wireframe latitude pulse + orbiting satellite dot
      const holoInspect = ASTRO_STORY[s.astro.stopIdx].act === 'holo' && Math.hypot(ASTRO_STORY[s.astro.stopIdx].x - s.astro.x, ASTRO_STORY[s.astro.stopIdx].y - s.astro.y) < 5;
      const hscan = Math.round(215 + ((t * (holoInspect ? 22 : 14)) % 18));
      g.globalAlpha = holoInspect ? 0.78 : 0.55;
      g.fillStyle = '#9CF8FF';
      g.fillRect(158, hscan, 16, 1);
      // Pass 2: delicate rotating equatorial ring & telemetry bars flanking hologram!
      g.globalAlpha = holoInspect ? 0.44 : 0.24;
      g.fillStyle = '#5CF2FF';
      g.fillRect(156, 224, 20, 1);
      g.globalAlpha = 0.95;
      g.fillStyle = '#FFFFFF';
      const orbSp = holoInspect ? 4.4 : 2.8;
      g.fillRect(Math.round(166 + Math.cos(t * orbSp) * 11), Math.round(224 + Math.sin(t * orbSp) * 4), 2, 2);
      // Pass 3: tiny zero-G floating silver stylus drifting lazily near center console + airlock status LEDs
      const penX = Math.round(122 + Math.sin(t * 0.95) * 6);
      const penY = Math.round(209 + Math.cos(t * 1.35) * 3);
      g.fillStyle = '#D8EEFF';
      g.fillRect(penX, penY, 4, 1);
      g.fillStyle = '#42E6FF';
      g.fillRect(penX + 3, penY, 1, 1);
      g.fillStyle = (Math.floor(t * 2.5) & 1) ? '#46F5A2' : '#42E6FF';
      g.fillRect(236, 214, 2, 1);
      g.fillRect(236, 218, 2, 1);
      if (holoInspect) {
        g.globalAlpha = 0.32 + 0.16 * Math.sin(t * 6);
        g.strokeStyle = '#6CF8FF';
        g.beginPath();
        g.arc(166, 224, 12, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalAlpha = 1;

      // Zero-G coffee droplets drifting upward from mug + interactive espresso hunt droplets!
      for (const d of s.coffeeDrops) {
        g.fillStyle = '#E0B488';
        g.fillRect(Math.round(d.x + Math.sin(t * 2 + d.phase)), Math.round(d.y), 1, 1);
      }
      for (const d of s.coffeeHunt) {
        g.fillStyle = '#6E3B1E';
        g.fillRect(Math.round(d.x), Math.round(d.y), 2, 2);
        g.fillStyle = '#FFE4A8';
        g.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
      }

      // Low-quota (<15%) rotating red airlock beacon strobe!
      const mood = typeof api.mood === 'function' ? api.mood() : null;
      if (mood && mood.panic) {
        const alarm = Math.pow(0.5 + 0.5 * Math.sin(t * 7.5), 2);
        const rg = g.createRadialGradient(232, 198, 2, 232, 198, 38);
        rg.addColorStop(0, `rgba(255, 58, 72, ${(0.38 * alarm).toFixed(2)})`);
        rg.addColorStop(1, 'rgba(255, 40, 56, 0)');
        g.fillStyle = rg;
        g.fillRect(194, 160, 76, 76);
        g.fillStyle = alarm > 0.5 ? '#FF5566' : '#6A1C26';
        g.fillRect(230, 196, 4, 3);
      }

      for (const [lx, ly, col, sp] of LEDS) {
        if (Math.sin(t * sp + lx) > -0.15) { g.fillStyle = col; g.fillRect(lx, ly, 2, 1); }
      }
      if (s.portholePulse > 0) {
        g.globalAlpha = Math.abs(Math.sin(t * 8)) * 0.75;
        g.fillStyle = '#FFAE44';
        g.fillRect(229, 231, 6, 6);
        g.globalAlpha = 1;
      }

      // 6. TRUE-SCALE LIVING CABIN CREW (Floating Wrench + Space Cat + Helper Drone + Properly Proportioned Astronaut!)
      const wrenchY = s.wrench.y + Math.sin(t * 3.1) * 2.2;
      drawSprite(api, g, 'wrench', s.wrench.x, wrenchY, (Math.floor(t * 2) & 1) === 0);

      const catLift = s.ufo.active && s.ufo.phase > 2.0 && s.ufo.phase < 4.8 ? -26 * Math.sin(clamp((s.ufo.phase - 2.0) / 2.8, 0, 1) * Math.PI) : 0;
      const catBob = Math.sin(t * 2.3) * 2.2 + (s.cat.happy > 0 ? Math.sin(t * 16) * 2 : 0) + catLift;
      drawSprite(api, g, (Math.floor(t * 3) & 1) ? 'spacecat_1' : 'spacecat_0', s.cat.x, s.cat.y + catBob, s.cat.flip);
      if (catLift < -8 && (Math.floor(t * 8) & 1)) {
        g.fillStyle = '#FFE46B';
        g.fillRect(Math.round(s.cat.x), Math.round(s.cat.y + catBob - 10), 1, 3);
        g.fillRect(Math.round(s.cat.x), Math.round(s.cat.y + catBob - 6), 1, 1);
      }

      // Compact Maintenance Drone + cyan holo scan cone
      const droneY = s.drone.y + Math.sin(t * 4.2) * 1.8;
      const curStop = DRONE_STOPS[s.drone.stopIdx];
      if (s.drone.scanTimer > 0.25 && s.drone.scanTimer < 2.6) {
        g.globalAlpha = 0.20 + 0.08 * Math.sin(t * 18);
        g.fillStyle = curStop.repair ? '#FFBE58' : '#42E6FF';
        g.beginPath();
        g.moveTo(Math.round(s.drone.x), Math.round(droneY));
        g.lineTo(curStop.scan[0] - 5, curStop.scan[1] + 5);
        g.lineTo(curStop.scan[0] + 5, curStop.scan[1] - 5);
        g.closePath();
        g.fill();
        g.globalAlpha = 1;
      }
      const dFlip = s.drone.spin > 0 ? (Math.floor(t * 16) & 1) === 0 : false;
      drawSprite(api, g, `drone_${Math.floor(t * 5) % 3}`, s.drone.x, droneY, dFlip);

      // TRUE-SCALE 38x56 Cabin Astronaut with 8-frame zero-G float, tilt rotation & zone-reactive bounce light!
      const astroY = s.astro.y + Math.sin(t * 1.45) * 3.2 + Math.cos(t * 0.85) * 1.1;
      const bounceRgb = s.astro.x < 105 ? '70, 245, 162' : s.astro.x > 165 ? '255, 198, 108' : '66, 228, 255';
      const ag = g.createRadialGradient(s.astro.x, astroY + 16, 3, s.astro.x, astroY + 16, 24);
      ag.addColorStop(0, `rgba(${bounceRgb}, 0.20)`);
      ag.addColorStop(1, `rgba(${bounceRgb}, 0)`);
      g.fillStyle = ag;
      g.fillRect(Math.round(s.astro.x - 24), Math.round(astroY - 6), 48, 48);
      // Soft floating contact shadow on grated metal deck below boots (scales subtly with height!)
      const shW = Math.round(20 - (240 - astroY) * 0.25);
      g.globalAlpha = 0.22;
      g.fillStyle = '#060A14';
      g.fillRect(Math.round(s.astro.x - shW / 2), 273, Math.max(12, shW), 3);
      g.globalAlpha = 1;

      const curStory = ASTRO_STORY[s.astro.stopIdx];
      const atStop = Math.hypot(curStory.x - s.astro.x, curStory.y - s.astro.y) < 4.5;
      const bit2 = (Math.floor(t * 2.8) & 1);
      let astroFrame;
      if (s.astro.wave > 0) {
        astroFrame = (Math.floor(t * 7.5) & 1) ? 'astro_wave_1' : 'astro_wave_0';
      } else if (s.astro.push > 0.1) {
        astroFrame = 'astro_push';
      } else if (atStop && curStory.act === 'sip') {
        astroFrame = bit2 ? 'astro_sip_1' : 'astro_sip_0';
      } else if (atStop && curStory.act === 'holo') {
        astroFrame = bit2 ? 'astro_holo_1' : 'astro_holo_0';
      } else if (atStop && curStory.act === 'radar') {
        astroFrame = bit2 ? 'astro_tablet_1' : 'astro_tablet_0';
      } else {
        astroFrame = `astro_${Math.floor(t * 4.2) % 8}`;
      }
      drawSprite(api, g, astroFrame, s.astro.x, astroY, s.astro.flip, s.astro.tilt);
      // Subtle blinking green/cyan life-support chest LED glint + drifting zero-G cabin dust motes!
      if (Math.sin(t * 4.5) > 0.25) {
        g.fillStyle = '#56FFA8';
        g.fillRect(Math.round(s.astro.x + (s.astro.flip ? -2 : 2)), Math.round(astroY - 3), 1, 1);
      }
      g.globalAlpha = 0.32;
      g.fillStyle = '#C8F4FF';
      for (let m = 0; m < 6; m++) {
        const mx = Math.round(72 + ((m * 29 + t * (2.2 + (m % 3) * 0.6)) % 126));
        const my = Math.round(188 + Math.sin(t * 0.9 + m * 1.7) * 18 + (m % 3) * 22);
        g.fillRect(mx, my, 1, 1);
      }
      g.globalAlpha = 1;
      // Interactive holographic Earth globe brightens & spins faster when astronaut reaches out to inspect it!
      if (atStop && curStory.act === 'holo') {
        const hg = g.createRadialGradient(166, 224, 2, 166, 224, 18);
        hg.addColorStop(0, 'rgba(92, 244, 255, 0.34)');
        hg.addColorStop(1, 'rgba(92, 244, 255, 0)');
        g.fillStyle = hg;
        g.fillRect(148, 206, 36, 36);
      }

      // Interactive / repair sparks
      for (const sp of s.sparks) {
        g.globalAlpha = clamp(sp.life * 1.6, 0, 1);
        g.fillStyle = sp.col;
        g.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
      }
      g.globalAlpha = 1;

      // 7. Synchronized Atmospheric Lighting: Tungsten Cabin Lamps + Aurora Deck Glint + Solar Wing Sparkle!
      const lampPulse = 0.14 + 0.04 * Math.sin(t * 6.5) + ph.night * 0.08;
      for (const [gx, gy] of [[202, 200], [258, 198]]) {
        const rg = g.createRadialGradient(gx, gy, 1, gx, gy, 18);
        rg.addColorStop(0, `rgba(255, 198, 96, ${lampPulse.toFixed(2)})`);
        rg.addColorStop(1, 'rgba(255, 198, 96, 0)');
        g.fillStyle = rg;
        g.fillRect(gx - 18, gy - 18, 36, 36);
      }
      // Subtle synchronized emerald/cyan aurora & hologram sheen shimmering on grated metal deck (y=276..316)!
      const deckGlow = 0.06 + aurStrength * 0.07 + 0.02 * Math.sin(t * 3.2);
      const dg = g.createRadialGradient(158, 294, 4, 158, 294, 42);
      dg.addColorStop(0, `rgba(74, 232, 214, ${deckGlow.toFixed(2)})`);
      dg.addColorStop(1, 'rgba(74, 232, 214, 0)');
      g.fillStyle = dg;
      g.fillRect(116, 252, 84, 84);
      // Periodic sunlight glint sparkling off the golden solar array wing outside!
      if (Math.sin(t * 1.4) > 0.82) {
        g.fillStyle = '#FFF9D6';
        g.fillRect(14, 74, 3, 1); g.fillRect(15, 73, 1, 3);
      }
      if (s.solarPass > 0.05) {
        const spA = Math.sin(clamp(s.solarPass / 3.8, 0, 1) * Math.PI) * 0.14;
        const sg = g.createLinearGradient(0, 175, W, 320);
        sg.addColorStop(0, `rgba(255, 224, 152, ${spA.toFixed(3)})`);
        sg.addColorStop(1, 'rgba(92, 232, 255, 0)');
        g.fillStyle = sg;
        g.fillRect(0, 175, W, 145);
      }
    },
  };

  if (global.TabletGames && typeof global.TabletGames.define === 'function') {
    global.TabletGames.define('orbital', scene);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { scene, solarPhase, horizonY, quotaColor };
  }
})(typeof window !== 'undefined' ? window : globalThis);
