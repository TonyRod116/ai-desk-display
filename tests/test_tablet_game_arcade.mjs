import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const engine = require('../token_tv/tablet_web/stage-game.js');
globalThis.TabletGames = engine;
const mod = require('../token_tv/tablet_web/game-arcade.js');
const {scene, roomPhase, quotaColor, CABS} = mod;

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
  let seed = 173;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const api = {
    name: 'arcade', size: [267, 427], atlas: null, json: null, time: 0, tier: 'high',
    random: rand, view: { top: 0, bottom: 427 },
    readings: () => readings || null,
    weather: () => weather || null,
    sprite() { return false; },
  };
  scene.init(api);
  api._s.clock = () => new Date(2026, 11, 25, Math.floor(hour), Math.round((hour % 1) * 60), 0);
  return api;
}

test('arcade registers as a 267x427 crt-clear scene with 3 provider cabinets', () => {
  assert.equal(engine.registry.arcade, scene);
  assert.deepEqual(scene.size, [267, 427]);
  assert.equal(scene.post, 'crt-clear');
  assert.deepEqual(CABS.map((c) => c.key), ['codex', 'claude', 'gemini']);
});

test('room phases smoothly cover dawn, day, dusk, and night', () => {
  assert.ok(roomPhase(6.3).dawn > 0.7);
  assert.ok(roomPhase(13).day > 0.9);
  assert.ok(roomPhase(18.5).dusk > 0.7);
  assert.ok(roomPhase(23).night > 0.9);
});

test('unknown quota stays slate and never fakes zero', () => {
  assert.equal(quotaColor(null), '#50627A');
  assert.notEqual(quotaColor(10), quotaColor(90));
});

test('all phases, weather, low/unknown quotas, and multi-zone pokes work cleanly', () => {
  const readings = {
    providers: {
      codex: { weekly: { remaining: 68, resets_at: Date.now() / 1000 + 86400 } },
      claude: { weekly: { remaining: 11, resets_at: Date.now() / 1000 + 86400 } }, // triggers INSERT COIN!
      gemini: { weekly: { remaining: 84, resets_at: Date.now() / 1000 + 86400 } },
    },
  };
  for (const hour of [6.3, 13, 18.5, 23]) {
    const api = makeApi(hour, hour === 13 ? null : readings, { kind: hour === 23 ? 'rain' : 'clear' });
    for (let i = 0; i < 45; i++) scene.step(api, 1 / 30);
    scene.poke(api, 130, 70);  // bullet train across window
    scene.poke(api, 14, 180);  // gachapon capsule
    scene.poke(api, 250, 175); // UFO claw drop
    scene.poke(api, 62, 165);  // Codex cabinet coin + combo
    scene.poke(api, 133, 165); // Claude cabinet coin + combo
    scene.poke(api, 200, 165); // Gemini cabinet coin + combo
    assert.ok(api._s.train.active && api._s.gachaDrop > 0 && api._s.claw.dropping && api._s.combo[0] > 0 && api._s.combo[1] > 0 && api._s.combo[2] > 0);
    const g = fakeCtx();
    scene.draw(api, g);
    assert.ok(g.calls > 80 && g.calls < 1600, `draw calls reasonable (${g.calls})`);
  }
});
