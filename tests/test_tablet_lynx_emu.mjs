import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const lynxPath = new URL('../token_tv/tablet_web/lynx-emu.js', import.meta.url);
const LynxEmu = require('../token_tv/tablet_web/lynx-emu.js');
const blue = require('../token_tv/tablet_web/game-blue-lightning.js');

test('lynx-emu.js preserves upstream zlib attribution and stays CSP-clean without WASM or eval', () => {
  const src = fs.readFileSync(lynxPath, 'utf8');
  assert.match(src, /K\. Wilkins/);
  assert.match(src, /Permission is granted to anyone to use this software/);
  assert.equal(src.includes('eval('), false, 'must not contain eval(');
  assert.equal(src.includes('new Function'), false, 'must not contain new Function');
  assert.equal(src.includes('fetch('), false, 'must not contain fetch(');
  assert.equal(src.includes('/home/'), false, 'must not contain local home paths');
  assert.equal(LynxEmu.WIDTH, 160);
  assert.equal(LynxEmu.HEIGHT, 102);
  assert.equal(typeof LynxEmu.create, 'function');
  assert.ok(LynxEmu.Button.A && LynxEmu.Button.B && LynxEmu.Button.OPT1 && LynxEmu.Button.OPT2);
});

test('Blue Lightning Lynx ace pilot AI locks onto red reticles, fires missiles, and triggers barrel rolls', () => {
  const fb = new Uint8Array(160 * 102 * 4);
  const emu = { fb };
  const ai = blue.createLynxPilotAi();
  const btn = LynxEmu.Button;

  // Place a synthetic bright-red target lock-on cluster on the right side of the sky
  for (let y = 28; y <= 36; y++) {
    for (let x = 110; x <= 118; x++) {
      const off = (y * 160 + x) * 4;
      fb[off] = 240; fb[off + 1] = 10; fb[off + 2] = 10; fb[off + 3] = 255;
    }
  }
  ai.missileCd = 0;
  const maskLock = blue.lynxPilotStep(emu, ai, btn, true);
  assert.ok(maskLock & btn.RIGHT, 'steers right toward locked target');
  assert.ok(maskLock & btn.A, 'fires Vulcan cannon');
  assert.ok(maskLock & btn.B, 'launches homing missile on target lock');
  assert.ok(maskLock & btn.OPT1, 'holds afterburner');

  // Trigger user tap barrel roll
  ai.pokeRoll = -1;
  const maskRoll = blue.lynxPilotStep(emu, ai, btn, true);
  assert.ok(maskRoll & btn.OPT2, 'engages OPT2 for 360-degree barrel roll');
  assert.ok(maskRoll & btn.LEFT, 'rolls in requested direction');
});

test('Blue Lightning 160x256 vertical portrait compositor classifies all 4 biomes and extends sky and 3D terrain cleanly', () => {
  const mkFb = (r, g, b) => {
    const fb = new Uint8Array(160 * 102 * 4);
    for (let y = 0; y < 102; y++) for (let x = 0; x < 160; x++) {
      const o = (y * 160 + x) * 4;
      if (y >= 11 && y < 56) { fb[o] = 0; fb[o + 1] = 187; fb[o + 2] = 255; fb[o + 3] = 255; }
      else if (y >= 56) { fb[o] = r; fb[o + 1] = g; fb[o + 2] = b; fb[o + 3] = 255; }
    }
    return fb;
  };
  assert.equal(blue.lynxClassifyBiome(mkFb(68, 153, 51)).kind, 'farmland');
  assert.equal(blue.lynxClassifyBiome(mkFb(255, 153, 68)).kind, 'canyon');
  assert.equal(blue.lynxClassifyBiome(mkFb(0, 153, 255)).kind, 'ocean');
  assert.equal(blue.lynxClassifyBiome(mkFb(255, 255, 255)).kind, 'snow');

  const out = new Uint8ClampedArray(160 * 256 * 4);
  blue.composeLynxPortrait(out, mkFb(255, 153, 68), {
    skyH: 74, groundDist: 12.5, groundLat: 4.0, biome: 'canyon', runway: false, showHud: false,
  }, 3.2, true);
  // Top zenith pixel is deep cobalt blue, bottom extended pixel is opaque desert orange!
  assert.equal(out[3], 255);
  assert.ok(out[2] > out[0] + 80, 'upper extended sky is blue');
  const botOff = (250 * 160 + 80) * 4;
  assert.equal(out[botOff + 3], 255);
  assert.ok(out[botOff] > 120 && out[botOff] > out[botOff + 2], 'lower extended canyon ground is warm orange');
});
