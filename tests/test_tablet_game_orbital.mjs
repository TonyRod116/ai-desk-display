import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const engine = require('../token_tv/tablet_web/stage-game.js');
globalThis.TabletGames = engine;
const mod = require('../token_tv/tablet_web/game-orbital.js');
const {scene, solarPhase, horizonY, quotaColor} = mod;

function fakeCtx() {
  let calls = 0;
  return {
    get calls() { return calls; },
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', globalAlpha: 1, imageSmoothingEnabled: false,
    fillRect() { calls++; },
    strokeRect() { calls++; },
    drawImage() { calls++; },
    beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, closePath() {}, clip() {},
    fill() { calls++; },
    stroke() { calls++; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    save() {}, restore() {},
  };
}

function makeApi(hour, readings, weather) {
  let seed = 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const api = {
    name: 'orbital', size: [267, 427], atlas: null, json: null, time: 0, tier: 'high',
    random: rand, view: { top: 0, bottom: 427 },
    readings: () => readings || null,
    weather: () => weather || null,
    sprite() { return false; },
  };
  scene.init(api);
  api._s.clock = () => new Date(2026, 11, 25, Math.floor(hour), Math.round((hour % 1) * 60), 0);
  return api;
}

test('orbital registers as a 267x427 crt-clear scene with curved spherical horizon', () => {
  assert.equal(engine.registry.orbital, scene);
  assert.deepEqual(scene.size, [267, 427]);
  assert.equal(scene.post, 'crt-clear');
  assert.ok(horizonY(133) < horizonY(0) && horizonY(133) < horizonY(266), 'Earth horizon curves downward at edges');
});

test('solar phases smoothly separate dawn, day, dusk, and night', () => {
  assert.ok(solarPhase(6.4).dawn > 0.7 && solarPhase(6.4).warm > 0.7);
  assert.ok(solarPhase(13).day > 0.9 && solarPhase(13).night < 0.1);
  assert.ok(solarPhase(18.6).dusk > 0.7 && solarPhase(18.6).warm > 0.7);
  assert.ok(solarPhase(23).night > 0.9 && solarPhase(23).day < 0.1);
});

test('unknown quota never fakes zero and valid quotas map to distinct colors', () => {
  assert.equal(quotaColor(null), '#52647A');
  assert.notEqual(quotaColor(5), quotaColor(85));
});

test('all phases, weather, quota states, and multi-zone pokes step and draw cleanly', () => {
  const readings = {
    providers: {
      codex: { weekly: { remaining: 78, resets_at: Date.now() / 1000 + 86400 } },
      claude: { weekly: { remaining: 22, resets_at: Date.now() / 1000 + 86400 } },
      gemini: { weekly: { remaining: 91, resets_at: Date.now() / 1000 + 86400 } },
    },
  };
  for (const hour of [6.4, 13, 18.6, 23]) {
    const api = makeApi(hour, readings, { kind: hour === 23 ? 'storm' : 'clear' });
    for (let i = 0; i < 45; i++) scene.step(api, 1 / 30);
    scene.poke(api, 140, 56);   // space meteors + shuttle RCS
    scene.poke(api, 133, 140);  // horizon aurora + corona flare
    scene.poke(api, 133, 240);  // Earth scan + lightning
    assert.ok(api._s.meteors.length > 0 && api._s.shuttle.boost > 0.5 && api._s.auroraBoost > 0.5 && api._s.scanBeam);
    const g = fakeCtx();
    scene.draw(api, g);
    assert.ok(g.calls > 80 && g.calls < 900, `draw calls reasonable (${g.calls})`);
  }
});
