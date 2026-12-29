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
  assert.equal(LynxEmu.OVER_HEIGHT, 44);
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

test('Blue Lightning 160x256 vertical portrait compositor continues real sky, clouds & 3D ground cleanly without invented sprites', () => {
  const mkFb = (r, g, b, withCloud = false) => {
    const fb = new Uint8Array(160 * 102 * 4);
    for (let y = 0; y < 102; y++) for (let x = 0; x < 160; x++) {
      const o = (y * 160 + x) * 4;
      if (y >= 11 && y < 57) { fb[o] = 0; fb[o + 1] = 187; fb[o + 2] = 255; fb[o + 3] = 255; }
      else if (y >= 57) { fb[o] = r; fb[o + 1] = g; fb[o + 2] = b; fb[o + 3] = 255; }
      if (withCloud && y >= 11 && y <= 24 && x >= 40 && x <= 100) {
        fb[o] = 255; fb[o + 1] = 255; fb[o + 2] = 255; fb[o + 3] = 255;
      }
    }
    return fb;
  };
  assert.equal(blue.lynxClassifyBiome(mkFb(68, 153, 51)).kind, 'farmland');
  assert.equal(blue.lynxClassifyBiome(mkFb(255, 153, 68)).kind, 'canyon');
  assert.equal(blue.lynxClassifyBiome(mkFb(0, 153, 255)).kind, 'ocean');
  assert.equal(blue.lynxClassifyBiome(mkFb(255, 255, 255)).kind, 'snow');

  // 1. Clear-sky Canyon frame: upper sky stays pure Atari Lynx blue (zero invented clouds!), lower ground continues real canyon orange!
  const fbClear = mkFb(255, 153, 68, false);
  const lxClear = { skyH: 72, showHud: false };
  blue.lynxResetTapes(lxClear, fbClear);
  const out = new Uint8ClampedArray(160 * 256 * 4);
  blue.composeLynxPortrait(out, fbClear, lxClear);
  assert.equal(out[3], 255);
  assert.ok(out[2] > out[0] + 80, 'upper extended sky is blue');
  let upperWhite = 0;
  for (let y = 0; y < 72; y++) for (let x = 0; x < 160; x++) {
    const o = (y * 160 + x) * 4;
    if (out[o] === 255 && out[o + 1] === 255 && out[o + 2] === 255) upperWhite++;
  }
  assert.equal(upperWhite, 0, 'clear-sky missions must not invent fake clouds above row 11');
  const botOff = (250 * 160 + 80) * 4;
  assert.equal(out[botOff], 255);
  assert.equal(out[botOff + 1], 153);
  assert.equal(out[botOff + 2], 68);

  // 2. Cloudy Ocean frame with a dark battleship sprite on row 98: real clouds continue upward and dark ship does not smear into ocean!
  const fbOcean = mkFb(0, 153, 255, true);
  for (let x = 72; x <= 84; x++) {
    const o = (98 * 160 + x) * 4;
    fbOcean[o] = 20; fbOcean[o + 1] = 20; fbOcean[o + 2] = 30; fbOcean[o + 3] = 255;
  }
  const lxOcean = { skyH: 72, showHud: false };
  blue.lynxResetTapes(lxOcean, fbOcean);
  const outOcean = new Uint8ClampedArray(160 * 256 * 4);
  blue.composeLynxPortrait(outOcean, fbOcean, lxOcean);
  let oceanCloud = 0;
  for (let y = 0; y < 72; y++) for (let x = 0; x < 160; x++) {
    const o = (y * 160 + x) * 4;
    if (outOcean[o] === 255 && outOcean[o + 1] === 255 && outOcean[o + 2] === 255) oceanCloud++;
  }
  assert.ok(oceanCloud > 100, 'real Atari Lynx cloud ribbons continue upward above row 11');
  const oceanBot = (230 * 160 + 80) * 4;
  assert.ok(outOcean[oceanBot + 2] > 200 && outOcean[oceanBot] <= 72, 'extended ocean stays pure Atari Lynx blue/cyan water without dark ship smear');

  // 3. Hardware Suzy overscan buffer (y = 102..145) composites unclipped lower jet wingtip directly over lower 3D ground!
  const overFb = new Uint8Array(160 * 44 * 4);
  const wingOff = (10 * 160 + 80) * 4; // y = 112 (10px below original 102px hardware edge)
  overFb[wingOff] = 0; overFb[wingOff + 1] = 51; overFb[wingOff + 2] = 204; overFb[wingOff + 3] = 255;
  const lxOver = { skyH: 70, showHud: false, overFb };
  blue.lynxResetTapes(lxOver, fbOcean);
  const outOver = new Uint8ClampedArray(160 * 256 * 4);
  blue.composeLynxPortrait(outOver, fbOcean, lxOver);
  const compWing = ((70 + 91 + 10) * 160 + 80) * 4;
  assert.equal(outOver[compWing], 0);
  assert.equal(outOver[compWing + 1], 51);
  assert.equal(outOver[compWing + 2], 204, 'unclipped lower jet wingtip renders cleanly below y=101');

  // 4. Tapping the screen (poke) launches missiles and draws cleanly without ReferenceError
  const dummyApi = { flightSeed: 7, view: { bottom: 320 } };
  const dummyG = {
    imageSmoothingEnabled: false,
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, translate() {}, scale() {},
    rotate() {}, transform() {}, fillRect() {}, drawImage() {}, putImageData() {}, moveTo() {}, lineTo() {}, stroke() {},
  };
  blue.scene.init(dummyApi);
  blue.scene.poke(dummyApi, 140, 140);
  assert.ok(blue.scene.s.missiles.length >= 2, 'poke launches twin homing missiles');
  blue.scene.step(dummyApi, 1 / 30);
  assert.doesNotThrow(() => blue.scene.draw(dummyApi, dummyG), 'drawing after poke must never throw');
});
