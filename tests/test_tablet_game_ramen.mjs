import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const engine = require('../token_tv/tablet_web/stage-game.js');
globalThis.TabletGames = engine;
const mod = require('../token_tv/tablet_web/game-ramen.js');
const {scene, dayPhase, quotaColor} = mod;

function fakeCtx() {
  let calls = 0;
  return {
    get calls() { return calls; },
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, imageSmoothingEnabled: false,
    fillRect() { calls++; },
    strokeRect() { calls++; },
    drawImage() { calls++; },
    beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, closePath() {},
    fill() { calls++; },
    stroke() { calls++; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    save() {}, restore() {},
  };
}

function makeApi(hour, readings, weather) {
  let seed = 77;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const api = {
    name: 'ramen', size: [267, 427], atlas: null, json: null, time: 0, tier: 'high',
    random: rand, view: { top: 0, bottom: 427 },
    readings: () => readings || null,
    weather: () => weather || null,
    sprite() { return false; },
  };
  scene.init(api);
  api._s.clock = () => new Date(2026, 11, 25, Math.floor(hour), Math.round((hour % 1) * 60), 0);
  return api;
}

test('ramen registers as a 267x427 crt-clear scene', () => {
  assert.equal(engine.registry.ramen, scene);
  assert.deepEqual(scene.size, [267, 427]);
  assert.equal(scene.post, 'crt-clear');
});

test('day phases smoothly cover dawn, day, dusk, and night', () => {
  assert.ok(dayPhase(6.3).dawn > 0.7);
  assert.ok(dayPhase(13).day > 0.9);
  assert.ok(dayPhase(18.5).dusk > 0.7);
  assert.ok(dayPhase(23).night > 0.9);
});

test('unknown quota stays slate and never fakes zero', () => {
  assert.equal(quotaColor(null), '#566880');
  assert.notEqual(quotaColor(8), quotaColor(88));
});

test('all phases, weather, quotas, and multi-zone pokes work cleanly', () => {
  const readings = {
    providers: {
      codex: { weekly: { remaining: 72, resets_at: Date.now() / 1000 + 86400 } },
      claude: { weekly: { remaining: 18, resets_at: Date.now() / 1000 + 86400 } },
      gemini: { weekly: { remaining: 94, resets_at: Date.now() / 1000 + 86400 } },
    },
  };
  for (const hour of [6.3, 13, 18.5, 23]) {
    const api = makeApi(hour, readings, { kind: hour === 23 ? 'rain' : 'clear' });
    for (let i = 0; i < 40; i++) scene.step(api, 1 / 30);
    scene.poke(api, 12, 195);  // vending machine flash
    scene.poke(api, 212, 192); // calico cat
    scene.poke(api, 133, 178); // chef noodle toss + wok flame
    scene.poke(api, 90, 120);  // lantern sway + sparkles
    scene.poke(api, 120, 275); // cyclist + puddle splash
    scene.poke(api, 133, 45);  // neon buzz
    assert.ok(api._s.vendingFlash > 0 && api._s.cat.awake > 0 && api._s.chef.flame > 0 && Math.abs(api._s.lanternVel) > 1 && api._s.cyclist.active && api._s.neonPulse > 0);
    const g = fakeCtx();
    scene.draw(api, g);
    assert.ok(g.calls > 80 && g.calls < 1600, `draw calls reasonable (${g.calls})`);
  }
});
