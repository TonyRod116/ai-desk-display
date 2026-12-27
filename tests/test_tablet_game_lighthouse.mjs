import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const engine = require('../token_tv/tablet_web/stage-game.js');
globalThis.TabletGames = engine;
const mod = require('../token_tv/tablet_web/game-lighthouse.js');
const {scene, seaPhase, quotaColor} = mod;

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
  let seed = 131;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const api = {
    name: 'lighthouse', size: [267, 427], atlas: null, json: null, time: 0, tier: 'high',
    random: rand, view: { top: 0, bottom: 427 },
    readings: () => readings || null,
    weather: () => weather || null,
    sprite() { return false; },
  };
  scene.init(api);
  api._s.clock = () => new Date(2026, 11, 25, Math.floor(hour), Math.round((hour % 1) * 60), 0);
  return api;
}

test('lighthouse registers as a 267x427 crt-clear scene', () => {
  assert.equal(engine.registry.lighthouse, scene);
  assert.deepEqual(scene.size, [267, 427]);
  assert.equal(scene.post, 'crt-clear');
});

test('sea phases smoothly cover dawn, day, dusk, and storm night', () => {
  assert.ok(seaPhase(6.3).dawn > 0.7);
  assert.ok(seaPhase(13).day > 0.9);
  assert.ok(seaPhase(18.5).dusk > 0.7);
  assert.ok(seaPhase(23).night > 0.9);
});

test('unknown quota stays slate and never fakes zero', () => {
  assert.equal(quotaColor(null), '#566A84');
  assert.notEqual(quotaColor(6), quotaColor(86));
});

test('all phases, storm weather, quotas, and multi-zone pokes work cleanly', () => {
  const readings = {
    providers: {
      codex: { weekly: { remaining: 68, resets_at: Date.now() / 1000 + 86400 } },
      claude: { weekly: { remaining: 38, resets_at: Date.now() / 1000 + 86400 } },
      gemini: { weekly: { remaining: 84, resets_at: Date.now() / 1000 + 86400 } },
    },
  };
  for (const hour of [6.3, 13, 18.5, 23]) {
    const api = makeApi(hour, readings, { kind: hour === 23 ? 'storm' : 'clear' });
    for (let i = 0; i < 40; i++) scene.step(api, 1 / 30);
    scene.poke(api, 208, 79);                // lighthouse foghorn + super-beam
    scene.poke(api, 244, 182);               // keeper's cottage hearth boost
    scene.poke(api, api._s.boat.x + 18, 196);// trawler distress flare
    scene.poke(api, 90, 56);                 // forked lightning bolt
    scene.poke(api, 72, 224);                // breaching whale fluke + splash
    assert.ok(api._s.hornRing > 0 && api._s.cottageBoost > 0 && api._s.flare && api._s.bolt && api._s.whale.active);
    const g = fakeCtx();
    scene.draw(api, g);
    assert.ok(g.calls > 70 && g.calls < 1400, `draw calls reasonable (${g.calls})`);
  }
});
