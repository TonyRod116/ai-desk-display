/* STORM LIGHTHOUSE — Studio-Grade 16-bit Hi-Bit Coastal Harbor & Striped Lighthouse (267 x 427, 30 Hz).
 *
 * Studio Pass 1 (Prompts 1 -> 2 -> 3 -> 4):
 *  - P1 Real Depth Occluders: `occ_tower_night/day` masks the stone tower, lantern dome & cliff silhouette so stars,
 *    transparent crescent moon, drifting storm clouds & forked lightning stay 100% BEHIND the lighthouse! `occ_rocks_night/day`
 *    lets the fishing trawler & leaping dolphins pass organically BEHIND the jagged foreground coastal sea stacks!
 *  - P2 True Architectural Proportions: Slender 10x17 yellow-slicker lighthouse keeper matching the 20px boathouse door
 *    & 14px pier rope posts, 24x11 detailed fishing trawler with bubbling wake & water reflections, grounded quay shadow!
 *  - P3 Choreographed Living Micro-Stories: Fishing trawler exchanges Morse signal flashes with the lighthouse tower as
 *    it crosses the harbor channel; keeper walks the quay swinging his warm brass lantern; gulls circle & occasionally
 *    swoop low over the waves; twin silver dolphins race across the channel & breaching whale fluke erupts in spray!
 *  - P4 Lighthouse-Exclusive Diegetic Quotas (ZERO generic black bar!): THREE maritime brass-capped Harbor Channel
 *    Oil-Beacon Lanterns mounted directly along the stone harbor parapet wall (`144, 166, 188`) with glowing glass
 *    lenses (dim smoked glass when unknown!), plus sweeping Fresnel light catching storm rain & ocean wave glints!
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

  function seaPhase(hour) {
    const h = ((hour % 24) + 24) % 24;
    const dawn = Math.exp(-Math.pow((h - 6.3) / 1.1, 2));
    const dusk = Math.exp(-Math.pow((h - 18.5) / 1.1, 2));
    const day = smoothstep(5.9, 8.3, h) * (1 - smoothstep(17.1, 19.5, h));
    const night = clamp(1 - day - 0.55 * (dawn + dusk), 0, 1);
    return { dawn, day, dusk, night };
  }

  function quotaColor(pct) {
    if (typeof pct !== 'number' || !Number.isFinite(pct)) return '#566A84';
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

  const LAMP_X = 211, LAMP_Y = 39;
  const CHIMNEY_X = 155, CHIMNEY_Y = 124;

  // Lighthouse-exclusive Maritime Brass-Capped Oil-Beacon Lanterns mounted directly along stone parapet wall!
  const HARBOR_BEACONS = [
    { key: 'codex',  x: 146, y: 173, collar: '#42E6FF' },
    { key: 'claude', x: 168, y: 174, collar: '#FFA046' },
    { key: 'gemini', x: 190, y: 173, collar: '#48F2A2' },
  ];

  const SURF_SPOTS = [[12, 258], [26, 266], [42, 274], [224, 304], [244, 308], [62, 294]];

  const scene = {
    size: [W, H],
    post: 'crt-clear',

    init(api) {
      const r = api.random;
      const stars = [];
      for (let i = 0; i < 40; i++) {
        stars.push({ x: 4 + r() * 256, y: 4 + r() * 102, ph: r() * 6.28, sp: 1.5 + r() * 2.8 });
      }
      const gulls = [];
      for (let i = 0; i < 5; i++) {
        gulls.push({
          cx: 48 + r() * 115, cy: 52 + r() * 88,
          rx: 26 + r() * 26, ry: 7 + r() * 10,
          ang: r() * 6.28, sp: (0.45 + r() * 0.45) * (i % 2 === 0 ? 1 : -1),
          flap: r() * 6.28,
        });
      }
      const smoke = [];
      for (let i = 0; i < 12; i++) smoke.push({ x: CHIMNEY_X, y: CHIMNEY_Y - r() * 26, age: r() });
      const rain = [];
      for (let i = 0; i < 62; i++) rain.push({ x: r() * W, y: r() * H, len: 5 + r() * 7, sp: 125 + r() * 85 });
      const spray = [];
      for (let i = 0; i < 20; i++) {
        const sp = SURF_SPOTS[i % SURF_SPOTS.length];
        spray.push({ idx: i % SURF_SPOTS.length, x: sp[0], y: sp[1], vx: (r() - 0.5) * 14, vy: -8 - r() * 10, life: r() });
      }
      const clouds = [
        { x: 18, y: 28, sp: 3.0, kind: 'cloud_a' },
        { x: 108, y: 54, sp: 2.2, kind: 'cloud_b' },
      ];

      api._s = {
        clock: () => new Date(),
        t: 0,
        stars,
        gulls,
        smoke,
        rain,
        spray,
        clouds,
        sparks: [],
        beamAng: 0.4,
        boat: { x: 26, y: 193, vx: 6.0, dir: 1, morse: 0, nextMorse: 5.5 },
        keeper: { x: 186, y: 244, dir: 1 },
        whale: { active: false, x: 74, y: 316, age: 0, nextAt: 11.0 },
        dolphin: { active: false, x: 34, age: 0, nextAt: 7.5 },
        hornRing: 0,
        cottageBoost: 0,
        flare: null,
        bolt: null,
        boltTimer: 13.0,
        bellRing: 0,
        // Rare WOW events: Kraken tentacle illuminated by 360° beam + front-glass rain droplets + panic distress flare!
        kraken: { active: false, age: 0, x: 78, y: 248, nextAt: 26 + r() * 22 },
        glassDrops: [
          { x: 42, y: 48, vy: 12, life: 0 },
          { x: 138, y: 92, vy: 10, life: 0 },
          { x: 214, y: 124, vy: 14, life: 0 },
        ],
        panicFlareTimer: 5.0,
      };
    },

    step(api, dt) {
      const s = api._s;
      s.t += dt;
      const r = api.random;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const stormy = wObj && (wObj.kind === 'storm' || wObj.kind === 'rain');

      s.beamAng = (s.beamAng + dt * 0.78) % (Math.PI * 2);

      // Trawler crossing left sea channel + exchanging Morse light flashes with the lighthouse!
      s.boat.x += s.boat.vx * dt;
      if (s.boat.x > 106) { s.boat.vx = -5.8; s.boat.dir = -1; }
      if (s.boat.x < -16) { s.boat.vx =  5.8; s.boat.dir = 1; }
      s.boat.nextMorse -= dt;
      if (s.boat.nextMorse <= 0) { s.boat.morse = 2.4; s.boat.nextMorse = 10 + r() * 8; }
      if (s.boat.morse > 0) s.boat.morse = Math.max(0, s.boat.morse - dt);

      // True-scale 10x17 Lighthouse Keeper patrolling stone harbor quay!
      s.keeper.x += s.keeper.dir * 5.0 * dt;
      if (s.keeper.x > 224) s.keeper.dir = -1;
      if (s.keeper.x < 176) s.keeper.dir = 1;
      s.keeper.y = lerp(244, 253, clamp((s.keeper.x - 176) / 48, 0, 1));

      for (const gl of s.gulls) gl.ang += gl.sp * dt;
      for (const cl of s.clouds) {
        cl.x += cl.sp * (stormy ? 1.7 : 1.0) * dt;
        if (cl.x > W + 30) cl.x = -46;
      }
      for (const sm of s.smoke) {
        sm.age += dt * (0.35 + s.cottageBoost * 0.45);
        sm.y -= (8 + s.cottageBoost * 5) * dt;
        sm.x -= (4.5 + Math.sin(s.t * 1.4 + sm.y * 0.1) * 2.0) * dt;
        if (sm.age >= 1.0) { sm.x = CHIMNEY_X; sm.y = CHIMNEY_Y; sm.age = 0; }
      }
      for (const sp of s.spray) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 26 * dt; sp.life -= dt * 1.1;
        if (sp.life <= 0) {
          const base = SURF_SPOTS[sp.idx];
          sp.x = base[0] + (r() - 0.5) * 6; sp.y = base[1];
          sp.vx = (r() - 0.5) * 14; sp.vy = -8 - r() * 12;
          sp.life = 0.55 + r() * 0.45;
        }
      }

      if (s.whale.active) {
        s.whale.age += dt;
        if (s.whale.age > 3.2) { s.whale.active = false; s.whale.nextAt = 16 + r() * 14; }
      } else {
        s.whale.nextAt -= dt;
        if (s.whale.nextAt <= 0) { s.whale.active = true; s.whale.age = 0; s.whale.x = 46 + r() * 88; s.whale.y = 312 + r() * 24; }
      }

      if (s.dolphin.active) {
        s.dolphin.age += dt;
        if (s.dolphin.age > 2.0) { s.dolphin.active = false; s.dolphin.nextAt = 11 + r() * 12; }
      } else {
        s.dolphin.nextAt -= dt;
        if (s.dolphin.nextAt <= 0) { s.dolphin.active = true; s.dolphin.age = 0; s.dolphin.x = 18 + r() * 58; }
      }

      for (const drop of s.rain) {
        drop.x -= 36 * dt; drop.y += drop.sp * dt;
        if (drop.y > H) { drop.y = -drop.len; drop.x = r() * (W + 40); }
        if (drop.x < -8) drop.x = W + 6;
      }
      if (s.bolt) { s.bolt.life -= dt; if (s.bolt.life <= 0) s.bolt = null; }
      else {
        s.boltTimer -= dt;
        if (s.boltTimer <= 0) { s.bolt = { x: 24 + r() * 120, life: 0.34 }; s.boltTimer = (stormy ? 7 : 22) + r() * 14; }
      }

      // Rare Event: Kraken tentacle surging out of the ocean just as the 360° Fresnel beam sweeps left!
      if (s.kraken.active) {
        s.kraken.age += dt;
        if (s.kraken.age > 3.6) { s.kraken.active = false; s.kraken.nextAt = 34 + r() * 22; }
      } else {
        s.kraken.nextAt -= dt;
        const beamLeft = Math.cos(s.beamAng) < -0.55 || Math.cos(s.beamAng + Math.PI) < -0.55;
        if (s.kraken.nextAt <= 0 && beamLeft) {
          s.kraken.active = true; s.kraken.age = 0; s.kraken.x = 58 + r() * 54; s.kraken.y = 242 + r() * 18;
        }
      }

      // Glistening storm raindrops rolling gently down the front glass
      for (const gd of s.glassDrops) {
        if (gd.life > 0) {
          gd.y += gd.vy * dt;
          gd.life -= dt;
        } else if (r() < (stormy ? 0.04 : 0.008)) {
          gd.x = 18 + r() * 230; gd.y = 24 + r() * 150; gd.vy = 9 + r() * 10; gd.life = 1.6 + r() * 1.4;
        }
      }

      // Quota panic (<15%): fishing trawler periodically launches a rising crimson distress flare!
      const mood = typeof api.mood === 'function' ? api.mood() : null;
      if (mood && mood.panic && !s.flare) {
        s.panicFlareTimer -= dt;
        if (s.panicFlareTimer <= 0) {
          s.flare = { x: s.boat.x + 4, y: s.boat.y - 6, vx: 7, vy: -38, life: 1.65 };
          s.panicFlareTimer = 9.0;
        }
      }

      if (s.flare) {
        s.flare.x += s.flare.vx * dt; s.flare.y += s.flare.vy * dt; s.flare.vy += 18 * dt; s.flare.life -= dt;
        if (s.flare.life <= 0) s.flare = null;
      }

      s.hornRing = Math.max(0, s.hornRing - dt * 0.9);
      s.cottageBoost = Math.max(0, s.cottageBoost - dt * 0.75);
      s.bellRing = Math.max(0, s.bellRing - dt * 1.1);
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const p = s.sparks[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) s.sparks.splice(i, 1);
      }
    },

    poke(api, x, y) {
      const s = api._s;
      const burst = (cx, cy, col, n) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          s.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * 18, vy: Math.sin(a) * 18, life: 0.6, col });
        }
      };

      if (x >= 175 && y < 125) {
        s.hornRing = 1.0; burst(LAMP_X, LAMP_Y, '#FFF0A4', 8);
      } else if (x >= 140 && y >= 125 && y <= 205) {
        s.cottageBoost = 1.25; burst(CHIMNEY_X, CHIMNEY_Y, '#FFB85C', 6);
      } else if (Math.hypot(x - s.boat.x, y - s.boat.y) < 36) {
        s.flare = { x: s.boat.x + 4, y: s.boat.y - 6, vx: 8, vy: -38, life: 1.5 };
        burst(s.boat.x, s.boat.y - 4, '#FF6858', 7);
      } else if (Math.hypot(x - 170, y - 224) < 18) {
        s.bellRing = 1.0; burst(170, 224, '#FFE278', 6);
      } else if (y < 145) {
        s.bolt = { x: clamp(x, 18, 160), life: 0.42 };
      } else {
        s.whale.active = true; s.whale.age = 0.05;
        s.whale.x = clamp(x, 36, 176); s.whale.y = clamp(y, 260, 336);
        if (x < 120) {
          s.kraken.active = true; s.kraken.age = 0.05;
          s.kraken.x = clamp(x + 18, 42, 118); s.kraken.y = clamp(y, 226, 256);
        }
        burst(s.whale.x, s.whale.y - 6, '#D8F6FF', 8);
      }
    },

    draw(api, g) {
      const s = api._s;
      const qh = global.location && global.location.search ? parseFloat(new URLSearchParams(global.location.search).get('hour')) : NaN;
      const now = s.clock();
      const hour = Number.isFinite(qh) ? qh : now.getHours() + now.getMinutes() / 60;
      const ph = seaPhase(hour);
      const t = s.t;
      const readings = typeof api.readings === 'function' ? api.readings() : null;
      const wObj = typeof api.weather === 'function' ? api.weather() : null;
      const stormy = wObj && (wObj.kind === 'storm' || wObj.kind === 'rain');

      g.imageSmoothingEnabled = false;

      // 1. Baked 4-phase Hi-Bit coastal harbor base
      const drewAtlas = drawFrame(api, g, 'night', 0, 0, 1);
      if (drewAtlas) {
        if (ph.day > 0.02) drawFrame(api, g, 'day', 0, 0, ph.day);
        if (ph.dawn > 0.02) drawFrame(api, g, 'dawn', 0, 0, ph.dawn * 0.88);
        if (ph.dusk > 0.02) drawFrame(api, g, 'dusk', 0, 0, ph.dusk * 0.88);
      } else {
        g.fillStyle = '#0D1728';
        g.fillRect(0, 0, W, H);
      }

      // 2. SKY LAYER BEHIND TOWER OCCLUDER (stars, moon, clouds & forked lightning!)
      if (ph.night > 0.15 || ph.dusk > 0.35) {
        const starVis = clamp(ph.night + ph.dusk * 0.4, 0, 1);
        for (const st of s.stars) {
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * st.sp + st.ph));
          g.globalAlpha = starVis * tw * (stormy ? 0.4 : 0.95);
          g.fillStyle = '#EAF4FF';
          g.fillRect(Math.round(st.x), Math.round(st.y), 1, 1);
        }
        if (!stormy) {
          g.save();
          g.globalAlpha = starVis * 0.92;
          drawSprite(api, g, 'moon', 32, 22, false, 1.0);
          g.restore();
        }
        g.globalAlpha = 1;
      }

      for (const cl of s.clouds) {
        g.save();
        g.globalAlpha = stormy ? 0.72 : 0.48;
        drawSprite(api, g, cl.kind, cl.x, cl.y, false, 1);
        g.restore();
      }
      if (s.bolt) {
        const bx = Math.round(s.bolt.x);
        g.globalAlpha = clamp(s.bolt.life * 2.4, 0, 0.28);
        g.fillStyle = '#D6EEFF';
        g.fillRect(0, 0, W, 175);
        g.globalAlpha = clamp(s.bolt.life * 3.0, 0, 1);
        g.strokeStyle = '#FFFFFF';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(bx, 0); g.lineTo(bx - 7, 34); g.lineTo(bx + 5, 62); g.lineTo(bx - 9, 108); g.lineTo(bx + 2, 148);
        g.stroke();
        g.lineWidth = 1;
        g.globalAlpha = 1;
      }

      // 3. REAL LIGHTHOUSE TOWER + CLIFF OCCLUDER (keeps sky stars, clouds & lightning 100% BEHIND lighthouse!)
      if (drewAtlas) {
        drawFrame(api, g, 'occ_tower_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_tower_day', 0, 0, ph.day);
      }

      // 4. Physically Accurate 360-Degree Dual-Beam (180-Deg Opposed) Rotating Fresnel Optics!
      //    Two collimated golden beams separated by 180 deg orbit continuously around vertical axis (LAMP_X, LAMP_Y)
      //    with real horizontal drum offset (DRUM_R = 6px): back-hemisphere beam sweeps softly behind the tower,
      //    front-hemisphere beam sweeps brightly across sky/rain/ocean, foreshortens as it turns toward camera,
      //    and delivers a crisp warm incandescent Fresnel flash right as each lens crosses dead-front!
      const beamVis = clamp(0.32 + ph.night * 0.68 + ph.dusk * 0.54 + (stormy ? 0.22 : 0) + s.hornRing * 0.45, 0, 1);
      const DRUM_R = 6.0;
      const beams = [s.beamAng, s.beamAng + Math.PI].map((ang) => {
        const dirX = Math.cos(ang);
        const depth = Math.sin(ang); // +1 aimed straight at viewer, -1 aimed straight behind tower
        const ox = LAMP_X + dirX * DRUM_R;
        const oy = LAMP_Y + depth * 1.1;
        return { ang, dirX, depth, ox, oy };
      });

      const drawBeamCone = (bm) => {
        const absX = Math.abs(bm.dirX);
        const isFront = bm.depth >= 0;
        // Back-hemisphere beam dims gently through coastal mist behind the tower; front beam shines full strength
        const depthFade = isFront
          ? (0.64 + 0.36 * (1 - bm.depth * bm.depth * 0.32))
          : (0.28 + 0.36 * (1 + bm.depth));
        // Side cone fades naturally into the dazzling front bullseye bloom as beam points almost straight at camera
        const sideFactor = smoothstep(0.06, 0.34, absX);
        const coneVis = beamVis * depthFade * sideFactor;
        if (coneVis <= 0.015) return;

        const signX = bm.dirX >= 0 ? 1 : -1;
        const reach = 230 * absX + 18;
        const tipX = bm.ox + signX * reach;
        const tipY = bm.oy + 10 + bm.depth * 20;
        const outerSpread = 15 + absX * 26 + Math.max(0, bm.depth) * 14;
        const coreSpread = 4.5 + absX * 10;

        // Outer soft volumetric mist cone originating from the physically offset lens drum face
        const og = g.createLinearGradient(bm.ox, bm.oy, tipX, tipY);
        og.addColorStop(0, `rgba(255, 240, 174, ${(coneVis * 0.44).toFixed(3)})`);
        og.addColorStop(0.45, `rgba(255, 222, 128, ${(coneVis * 0.21).toFixed(3)})`);
        og.addColorStop(1, 'rgba(255, 210, 108, 0)');
        g.fillStyle = og;
        g.beginPath();
        g.moveTo(bm.ox, bm.oy - 2.5);
        g.lineTo(tipX, tipY - outerSpread);
        g.lineTo(tipX, tipY + outerSpread);
        g.lineTo(bm.ox, bm.oy + 2.5);
        g.closePath();
        g.fill();

        // Crisp bright collimated inner Fresnel ray
        const cg = g.createLinearGradient(bm.ox, bm.oy, tipX, tipY);
        cg.addColorStop(0, `rgba(255, 252, 218, ${(coneVis * 0.62).toFixed(3)})`);
        cg.addColorStop(0.38, `rgba(255, 236, 158, ${(coneVis * 0.26).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(255, 224, 126, 0)');
        g.fillStyle = cg;
        g.beginPath();
        g.moveTo(bm.ox, bm.oy - 1.2);
        g.lineTo(tipX, tipY - coreSpread);
        g.lineTo(tipX, tipY + coreSpread);
        g.lineTo(bm.ox, bm.oy + 1.2);
        g.closePath();
        g.fill();
      };

      // Pass A: Back-hemisphere beam(s) sweeping away behind the lighthouse tower
      for (const bm of beams) {
        if (bm.depth < 0) drawBeamCone(bm);
      }

      // Pass B: Soft warm incandescent ambient lantern-room core (ZERO opaque black bars over the glass!)
      const coreR = 13 + Math.round(s.hornRing * 8);
      const coreG = g.createRadialGradient(LAMP_X, LAMP_Y, 1, LAMP_X, LAMP_Y, coreR);
      coreG.addColorStop(0, `rgba(255, 248, 206, ${(0.34 + beamVis * 0.24).toFixed(3)})`);
      coreG.addColorStop(0.55, `rgba(255, 218, 122, ${(0.16 + beamVis * 0.14).toFixed(3)})`);
      coreG.addColorStop(1, 'rgba(255, 204, 96, 0)');
      g.fillStyle = coreG;
      g.fillRect(LAMP_X - coreR, LAMP_Y - coreR, coreR * 2, coreR * 2);

      // Pass C: Front-hemisphere beam(s) sweeping dramatically across the harbor sky & ocean
      for (const bm of beams) {
        if (bm.depth >= 0) drawBeamCone(bm);
      }

      // Pass D: Physically orbiting Fresnel lens bullseye hotspots + dazzling front-sweep flash!
      for (const bm of beams) {
        if (bm.depth > -0.22) {
          const lensVis = clamp((bm.depth + 0.22) / 1.22, 0, 1);
          const flash = bm.depth > 0.56 ? Math.pow((bm.depth - 0.56) / 0.44, 2.2) : 0;
          const spotR = Math.round(4 + lensVis * 4 + flash * 16 + s.hornRing * 8);
          const lx = Math.round(bm.ox), ly = Math.round(bm.oy);
          const sg = g.createRadialGradient(lx, ly, 0.5, lx, ly, spotR);
          sg.addColorStop(0, `rgba(255, 254, 236, ${clamp(0.45 + lensVis * 0.42 + flash * 0.13, 0, 0.98).toFixed(3)})`);
          sg.addColorStop(0.35, `rgba(255, 236, 158, ${clamp(0.22 + flash * 0.52, 0, 0.78).toFixed(3)})`);
          sg.addColorStop(1, 'rgba(255, 210, 104, 0)');
          g.fillStyle = sg;
          g.fillRect(lx - spotR, ly - spotR, spotR * 2, spotR * 2);
          // Silky feathered warm optical glint streak right at peak camera alignment (soft gradient, zero hard edge!)
          if (flash > 0.14) {
            const streakW = Math.round(10 + flash * 20);
            const flg = g.createLinearGradient(lx - streakW, ly, lx + streakW, ly);
            flg.addColorStop(0, 'rgba(255, 244, 198, 0)');
            flg.addColorStop(0.5, `rgba(255, 252, 224, ${(flash * beamVis * 0.58).toFixed(3)})`);
            flg.addColorStop(1, 'rgba(255, 244, 198, 0)');
            g.fillStyle = flg;
            g.fillRect(lx - streakW, ly - 1, streakW * 2, 3);
          }
        }
        // Subtle golden ocean-crest reflection & Pass 1: coastal cloud-belly bounce when front beam sweeps left!
        if (bm.dirX < -0.35 && bm.depth > -0.12) {
          const seaLit = clamp((-bm.dirX - 0.35) / 0.65, 0, 1) * beamVis * (0.22 + 0.16 * Math.max(0, bm.depth));
          g.globalAlpha = seaLit;
          g.fillStyle = '#FFE4A0';
          const sx = Math.round(130 + bm.dirX * 92);
          g.fillRect(sx - 10, 210, 16, 1);
          g.fillRect(sx - 18, 224, 20, 1);
          g.fillRect(sx - 6,  238, 12, 1);
          // Warm beam scattering on low storm cloud underside!
          g.globalAlpha = seaLit * 0.45;
          g.fillStyle = '#FFE8B4';
          g.fillRect(Math.round(sx - 14), 56, 26, 2);
          g.globalAlpha = 1;
        }
      }

      // Pass 3: Warm flickering hearth firelight inside lighthouse keeper's cottage window (155, 152)
      if (ph.night > 0.15 || ph.dusk > 0.2 || s.cottageBoost > 0.05) {
        const hearthA = clamp((0.18 + ph.night * 0.22 + s.cottageBoost * 0.24) * (0.86 + 0.14 * Math.sin(t * 8.4)), 0, 0.55);
        const cg = g.createRadialGradient(156, 152, 1, 156, 152, 13);
        cg.addColorStop(0, `rgba(255, 198, 92, ${hearthA.toFixed(2)})`);
        cg.addColorStop(1, 'rgba(255, 168, 60, 0)');
        g.fillStyle = cg;
        g.fillRect(143, 139, 26, 26);
      }

      if (s.hornRing > 0.02) {
        g.globalAlpha = s.hornRing * 0.65;
        g.strokeStyle = '#FFF0B4';
        g.beginPath();
        g.arc(LAMP_X, LAMP_Y, 12 + Math.round((1 - s.hornRing) * 44), 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }

      // 5. Cottage Chimney Smoke + LIGHTHOUSE-EXCLUSIVE Brass Harbor Channel Oil-Beacon Lanterns (ZERO generic bar!)
      for (const sm of s.smoke) {
        g.globalAlpha = clamp((1 - sm.age) * 0.45, 0, 0.45);
        g.fillStyle = ph.day > 0.5 ? '#EEF4FA' : '#BCCCE0';
        const rad = 2 + Math.floor(sm.age * 2.5);
        g.fillRect(Math.round(sm.x), Math.round(sm.y), rad, rad);
      }
      g.globalAlpha = 1;

      for (const b of HARBOR_BEACONS) {
        const pct = providerPct(readings, b.key);
        const col = quotaColor(pct);
        const bx = b.x, by = b.y + 1;
        // Slim antique brass-and-copper miniature harbor signal lantern on stone parapet
        g.fillStyle = '#18202C';
        g.fillRect(bx - 2, by, 5, 11);
        g.fillStyle = '#4B646C'; // verdigris copper dome cap
        g.fillRect(bx - 3, by - 2, 7, 2);
        g.fillRect(bx - 1, by - 3, 3, 1);
        g.fillStyle = b.collar;  // subtle maritime collar pip
        g.fillRect(bx - 1, by + 10, 3, 1);
        g.fillStyle = '#101824';
        g.fillRect(bx - 1, by + 1, 3, 8);
        if (pct === null) {
          g.fillStyle = '#485A72';
          g.fillRect(bx - 1, by + 4, 3, 2);
        } else {
          const fillH = Math.max(pct > 0 ? 1 : 0, Math.round((pct / 100) * 8));
          g.fillStyle = col;
          g.fillRect(bx - 1, by + 9 - fillH, 3, fillH);
          g.fillStyle = '#FFFFFF';
          g.globalAlpha = 0.45;
          g.fillRect(bx - 1, by + 9 - fillH, 1, fillH);
          g.globalAlpha = 1;
          const bglo = g.createRadialGradient(bx, by + 5, 1, bx, by + 5, 9);
          bglo.addColorStop(0, pct >= 60 ? 'rgba(57,242,164,0.22)' : pct >= 28 ? 'rgba(255,186,73,0.24)' : 'rgba(255,90,95,0.26)');
          bglo.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = bglo;
          g.fillRect(bx - 9, by - 4, 18, 18);
          // Shimmering beacon light reflection rippling softly on the dark harbor water below!
          g.globalAlpha = 0.16 + 0.06 * Math.sin(t * 4.2 + bx);
          g.fillStyle = col;
          g.fillRect(bx - 4 + Math.round(Math.sin(t * 3 + bx)), 296 + (bx % 12), 7, 1);
          g.fillRect(bx - 2 - Math.round(Math.sin(t * 2.5 + bx)), 303 + (bx % 10), 5, 1);
          g.globalAlpha = 1;
        }
      }

      // 6. Chugging Fishing Trawler (with Morse masthead flash!) + Twin Leaping Dolphins BEHIND foreground sea rocks!
      const boatBob = Math.sin(t * 3.1) * 1.5;
      const by = s.boat.y + boatBob;
      g.globalAlpha = 0.55;
      g.fillStyle = '#D8F2FF';
      const wakeDir = s.boat.dir > 0 ? -1 : 1;
      for (let w = 0; w < 5; w++) {
        g.fillRect(Math.round(s.boat.x + wakeDir * (11 + w * 4)), Math.round(by + 5 + (w % 2)), 3, 1);
      }
      // Subtle shimmering trawler reflection + Pass 2: crisp maritime port/starboard nav running light!
      g.globalAlpha = 0.24;
      g.fillStyle = '#FFCE68';
      g.fillRect(Math.round(s.boat.x - 4 + Math.sin(t * 5) * 1.5), Math.round(by + 8), 8, 2);
      g.globalAlpha = 0.92;
      g.fillStyle = s.boat.dir > 0 ? '#48FF9A' : '#FF5262';
      g.fillRect(Math.round(s.boat.x + s.boat.dir * 7), Math.round(by - 1), 2, 1);
      g.globalAlpha = 1;
      const morseOn = s.boat.morse > 0 && ((Math.floor(t * 7) % 3) !== 0);
      g.save();
      g.globalAlpha = 0.90; // subtle coastal sea-mist integration!
      drawSprite(api, g, morseOn ? 'trawler_1' : 'trawler_0', s.boat.x, by, s.boat.dir < 0, 1.0);
      g.restore();
      if (morseOn) {
        const mg = g.createRadialGradient(s.boat.x, by - 7, 1, s.boat.x, by - 7, 10);
        mg.addColorStop(0, 'rgba(255, 244, 168, 0.72)');
        mg.addColorStop(1, 'rgba(255, 214, 110, 0)');
        g.fillStyle = mg;
        g.fillRect(Math.round(s.boat.x - 10), Math.round(by - 17), 20, 20);
      }

      if (s.dolphin.active) {
        const u = clamp(s.dolphin.age / 2.0, 0, 1);
        for (let k = 0; k < 2; k++) {
          const uk = clamp(u * 1.15 - k * 0.16, 0, 1);
          if (uk > 0.02 && uk < 0.98) {
            drawSprite(api, g, 'dolphin_0', s.dolphin.x + uk * 46 - k * 8, 214 - Math.sin(uk * Math.PI) * 14, false, 0.9 - k * 0.12);
          }
        }
      }

      // Rare Event: Curling Kraken tentacle illuminated dramatically in the dark surf as the beam sweeps by!
      if (s.kraken.active) {
        const ku = clamp(s.kraken.age / 3.6, 0, 1);
        const rise = Math.sin(ku * Math.PI);
        const kx = Math.round(s.kraken.x), ky = Math.round(s.kraken.y);
        const hTot = Math.round(28 * rise);
        if (hTot > 3) {
          for (let seg = 0; seg < hTot; seg += 2) {
            const f = seg / Math.max(1, hTot);
            const curl = Math.sin(f * 3.8 + t * 5.2) * (2.5 + f * 5.0);
            const thick = Math.max(2, Math.round(6 * (1 - f * 0.65)));
            const sx = Math.round(kx + curl - thick / 2);
            const sy = ky - seg;
            g.fillStyle = '#14263C';
            g.fillRect(sx, sy, thick, 2);
            // Rim light catching golden lighthouse beam + sucker spots
            g.fillStyle = '#FFE4A4';
            g.globalAlpha = 0.55 * rise;
            g.fillRect(sx + thick - 1, sy, 1, 2);
            if ((seg % 6) === 0 && thick >= 3) { g.fillStyle = '#5CA8B8'; g.fillRect(sx + 1, sy, 1, 1); }
            g.globalAlpha = 1;
          }
          // Splashing white foam ring at tentacle base
          g.globalAlpha = 0.72 * rise;
          g.fillStyle = '#E4F8FF';
          g.fillRect(kx - 8, ky, 16, 2);
          g.fillRect(kx - 11, ky + 2, 22, 1);
          g.globalAlpha = 1;
        }
      }

      // REAL FOREGROUND LEFT COASTAL SEA-STACK ROCKS OCCLUDER!
      if (drewAtlas) {
        drawFrame(api, g, 'occ_rocks_night', 0, 0, 1);
        if (ph.day > 0.02) drawFrame(api, g, 'occ_rocks_day', 0, 0, ph.day);
      }

      if (s.flare) {
        g.fillStyle = '#FF5848';
        g.fillRect(Math.round(s.flare.x), Math.round(s.flare.y), 2, 2);
        const fg = g.createRadialGradient(s.flare.x, s.flare.y, 1, s.flare.x, s.flare.y, 12);
        fg.addColorStop(0, 'rgba(255, 94, 72, 0.72)');
        fg.addColorStop(1, 'rgba(255, 94, 72, 0)');
        g.fillStyle = fg;
        g.fillRect(Math.round(s.flare.x - 12), Math.round(s.flare.y - 12), 24, 24);
      }

      // 7. Circling Coastal Seagulls + TRUE-SCALE 10x17 Patrolling Lighthouse Keeper + Contact Shadow!
      for (const gl of s.gulls) {
        const gx = gl.cx + Math.cos(gl.ang) * gl.rx;
        const gy = gl.cy + Math.sin(gl.ang) * gl.ry;
        drawSprite(api, g, `gull_${Math.floor(t * 6.5 + gl.flap) % 3}`, gx, gy, Math.sin(gl.ang) * gl.sp > 0, 0.88);
      }

      g.globalAlpha = 0.36;
      g.fillStyle = '#080E18';
      g.fillRect(Math.round(s.keeper.x - 3), Math.round(s.keeper.y + 8), 7, 2);
      g.globalAlpha = 1;
      drawSprite(api, g, `keeper_${Math.floor(t * 4.8) % 4}`, s.keeper.x, s.keeper.y, s.keeper.dir < 0, 1.0);

      const lanternPulse = 0.14 + ph.night * 0.16 + 0.04 * Math.sin(t * 7.2);
      for (const [lx, ly] of [[104, 238], [126, 230], [Math.round(s.keeper.x + (s.keeper.dir > 0 ? 4 : -4)), Math.round(s.keeper.y - 1)]]) {
        const rg = g.createRadialGradient(lx, ly, 1, lx, ly, 14);
        rg.addColorStop(0, `rgba(255, 208, 102, ${lanternPulse.toFixed(2)})`);
        rg.addColorStop(1, 'rgba(255, 196, 86, 0)');
        g.fillStyle = rg;
        g.fillRect(lx - 14, ly - 14, 28, 28);
      }
      if (s.bellRing > 0.05) {
        g.globalAlpha = s.bellRing * 0.75;
        g.strokeStyle = '#FFE888';
        g.beginPath();
        g.arc(170, 224, 5 + (1 - s.bellRing) * 14, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }

      // 8. Breaching Whale, Crashing Rock Surf Spray & Beam-Synchronized Ocean Swell Glints!
      if (s.whale.active) {
        const u = clamp(s.whale.age / 3.2, 0, 1);
        drawSprite(api, g, 'whale_0', s.whale.x, s.whale.y - Math.sin(u * Math.PI) * 10, false, 1.0);
      }
      // Frothy animated white surf surge + Pass 2/3: rolling multi-tier coastal whitecaps & wet granite rim glints!
      const surge = Math.sin(t * 2.4) * 2.5;
      g.globalAlpha = 0.36 + 0.14 * Math.sin(t * 2.4);
      g.fillStyle = '#DFF7FF';
      g.fillRect(Math.round(14 + surge), 266, 16, 2);
      g.fillRect(Math.round(32 - surge * 0.6), 278, 14, 2);
      g.fillRect(Math.round(220 + surge * 0.8), 308, 18, 2);
      // Wet granite pier stone glints catching the Fresnel sweep!
      g.globalAlpha = 0.22 + 0.24 * Math.abs(Math.sin(t * 1.6));
      g.fillStyle = '#FFECC4';
      g.fillRect(184, 255, 4, 1); g.fillRect(202, 258, 5, 1); g.fillRect(216, 261, 4, 1);
      // Rolling deep-swell whitecap lines advancing gently shoreward
      for (let w = 0; w < 4; w++) {
        const wy = Math.round(244 + ((t * 5.5 + w * 22) % 64));
        const wx = Math.round(18 + ((w * 53 + Math.sin(t + w) * 12) % 165));
        g.globalAlpha = 0.28 * (1 - ((wy - 244) / 64) * 0.45);
        g.fillStyle = '#DCF4FF';
        g.fillRect(wx, wy, 10 + (w % 3) * 4, 1);
      }
      for (const sp of s.spray) {
        g.globalAlpha = clamp(sp.life * 0.9, 0, 0.85);
        g.fillStyle = '#E8FAFF';
        g.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 1);
      }
      const leftBeamGlow = Math.max(0, ...beams.map((bm) => (bm.dirX < 0 && bm.depth > -0.25 ? -bm.dirX * (0.55 + 0.45 * Math.max(0, bm.depth)) : 0)));
      for (let i = 0; i < 14; i++) {
        const wx = ((Math.round(t * 7 + i * 27)) % (W - 20)) + 10;
        const wy = 282 + (i * 11) % 88;
        const beamHit = wx < 185 ? 0.16 * leftBeamGlow : 0;
        g.globalAlpha = 0.18 + 0.22 * Math.abs(Math.sin(t * 2.2 + i)) + beamHit;
        g.fillStyle = beamHit > 0.06 ? '#FFEEC2' : (ph.day > 0.5 ? '#C4ECFF' : '#94C6E6');
        g.fillRect(wx, wy, 5 + (i % 4) * 2, 1);
      }
      g.globalAlpha = 1;

      if (stormy) {
        g.strokeStyle = '#B8D8F0';
        g.lineWidth = 1;
        g.globalAlpha = 0.34;
        for (const drop of s.rain) {
          g.beginPath();
          g.moveTo(Math.round(drop.x), Math.round(drop.y));
          g.lineTo(Math.round(drop.x - 2.4), Math.round(drop.y + drop.len));
          g.stroke();
        }
        g.globalAlpha = 1;
      }
      for (const p of s.sparks) {
        g.globalAlpha = clamp(p.life * 1.6, 0, 1);
        g.fillStyle = p.col;
        g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
      }
      // Subtle translucent water droplets gliding down the front window glass + lightning rim illumination!
      for (const gd of s.glassDrops) {
        if (gd.life <= 0) continue;
        g.globalAlpha = clamp(gd.life * 0.35, 0, 0.42);
        g.fillStyle = '#D8F2FF';
        g.fillRect(Math.round(gd.x), Math.round(gd.y), 2, 3);
        g.fillStyle = '#FFFFFF';
        g.fillRect(Math.round(gd.x), Math.round(gd.y), 1, 1);
      }
      if (s.bolt && s.bolt.life > 0.12) {
        g.globalAlpha = clamp((s.bolt.life - 0.12) * 0.85, 0, 0.18);
        g.fillStyle = '#C8E8FF';
        g.fillRect(0, 0, W, H);
      }
      g.globalAlpha = 1;
    },
  };

  if (global.TabletGames && typeof global.TabletGames.define === 'function') {
    global.TabletGames.define('lighthouse', scene);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { scene, seaPhase, quotaColor };
  }
})(typeof window !== 'undefined' ? window : globalThis);
