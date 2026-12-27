import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const engine = require('../token_tv/tablet_web/stage-game.js');
globalThis.TabletGames = engine;
const mod = require('../token_tv/tablet_web/game-alpine.js');
const {scene, alpinePhase, cablePos, quotaColor} = mod;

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
  let seed = 109;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const api = {
    name: 'alpine', size: [267, 427], atlas: null, json: null, time: 0, tier: 'high',
    random: rand, view: { top: 0, bottom: 427 },
    readings: () => readings || null,
    weather: () => weather || null,
    sprite() { return false; },
  };
  scene.init(api);
  api._s.clock = () => new Date(2026, 11, 25, Math.floor(hour), Math.round((hour % 1) * 60), 0);
  return api;
}

test('alpine registers as a 267x427 crt-clear scene with sagging catenary cable', () => {
  assert.equal(engine.registry.alpine, scene);
  assert.deepEqual(scene.size, [267, 427]);
  assert.equal(scene.post, 'crt-clear');
  const mid = cablePos(0.5);
  assert.ok(mid.y > (cablePos(0).y + cablePos(1).y) * 0.5, 'cable sags naturally at midpoint');
});

test('alpine phases cleanly cover dawn alpenglow, day, dusk, and night', () => {
  assert.ok(alpinePhase(6.4).dawn > 0.7);
  assert.ok(alpinePhase(13).day > 0.9);
  assert.ok(alpinePhase(18.4).dusk > 0.7);
  assert.ok(alpinePhase(23).night > 0.9);
});

test('unknown quota stays slate and never fakes zero', () => {
  assert.equal(quotaColor(null), '#566982');
  assert.notEqual(quotaColor(8), quotaColor(88));
});

test('all phases, snow weather, quotas, and multi-zone pokes work cleanly', () => {
  const readings = {
    providers: {
      codex: { weekly: { remaining: 68, resets_at: Date.now() / 1000 + 86400 } },
      claude: { weekly: { remaining: 34, resets_at: Date.now() / 1000 + 86400 } },
      gemini: { weekly: { remaining: 89, resets_at: Date.now() / 1000 + 86400 } },
    },
  };
  for (const hour of [6.4, 13, 18.4, 23]) {
    const api = makeApi(hour, readings, { kind: hour === 23 ? 'snow' : 'clear' });
    for (let i = 0; i < 40; i++) scene.step(api, 1 / 30);
    const gp = cablePos(api._s.gondola.u);
    scene.poke(api, gp.x, gp.y + 12); // gondola flash + swing
    scene.poke(api, 206, 214);        // chalet hearth boost
    scene.poke(api, 18, 240);         // shake snowy pines
    scene.poke(api, 120, 60);         // launch golden eagle + alpenglow
    scene.poke(api, 110, 212);        // skier 360 jump
    assert.ok(api._s.gondola.flash > 0 && api._s.hearthBoost > 0 && api._s.pineDust.length > 0 && api._s.eagle.active && api._s.skiers[0].jump > 0);
    const g = fakeCtx();
    scene.draw(api, g);
    assert.ok(g.calls > 60 && g.calls < 1600, `draw calls reasonable (${g.calls})`);
  }
});
