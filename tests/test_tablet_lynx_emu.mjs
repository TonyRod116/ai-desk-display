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
  assert.equal(LynxEmu.EXT_TOP, 64);
  assert.equal(LynxEmu.EXT_BOT, 114);
  assert.equal(LynxEmu.EXT_HEIGHT, 280);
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

test('Blue Lightning 160x256 vertical portrait compositor blits native Suzy 160x280 extFb seamlessly above and below', () => {
  const mkFb = (r, g, b) => {
    const fb = new Uint8Array(160 * 102 * 4);
    for (let y = 0; y < 102; y++) for (let x = 0; x < 160; x++) {
      const o = (y * 160 + x) * 4;
      if (y >= 11 && y < 57) { fb[o] = 0; fb[o + 1] = 187; fb[o + 2] = 255; fb[o + 3] = 255; }
      else if (y >= 57) { fb[o] = r; fb[o + 1] = g; fb[o + 2] = b; fb[o + 3] = 255; }
    }
    return fb;
  };
  assert.equal(blue.lynxClassifyBiome(mkFb(68, 153, 51)).kind, 'farmland');
  assert.equal(blue.lynxClassifyBiome(mkFb(255, 153, 68)).kind, 'canyon');
  assert.equal(blue.lynxClassifyBiome(mkFb(0, 153, 255)).kind, 'ocean');
  assert.equal(blue.lynxClassifyBiome(mkFb(255, 255, 255)).kind, 'snow');

  // 1. Native Suzy 160x280 extFb blits real ROM overhead clouds (voff < 11), real ground tiles & unclipped wingtip (voff > 101)
  const fbCanyon = mkFb(255, 153, 68);
  const extFb = new Uint8Array(160 * 280 * 4);
  // Real ROM cloud pixel at voff = -30 (extY = 34)
  const cloudEy = (-30 + 64);
  const cloudOff = (cloudEy * 160 + 60) * 4;
  extFb[cloudOff] = 255; extFb[cloudOff + 1] = 255; extFb[cloudOff + 2] = 255; extFb[cloudOff + 3] = 255;
  // Real ROM ground pixel at voff = 150 (extY = 214)
  const gndEy = (150 + 64);
  const gndOff = (gndEy * 160 + 40) * 4;
  extFb[gndOff] = 221; extFb[gndOff + 1] = 102; extFb[gndOff + 2] = 0; extFb[gndOff + 3] = 255;
  // Real unclipped banked F/A-18 wingtip pixel at voff = 112 (extY = 176)
  const wingEy = (112 + 64);
  const wingOff = (wingEy * 160 + 80) * 4;
  extFb[wingOff] = 0; extFb[wingOff + 1] = 51; extFb[wingOff + 2] = 204; extFb[wingOff + 3] = 255;

  const lx = { skyH: 70, showHud: false, extFb };
  blue.lynxResetTapes(lx, fbCanyon);
  const out = new Uint8ClampedArray(160 * 256 * 4);
  blue.composeLynxPortrait(out, fbCanyon, lx);

  // Check transparent sky region gets pure Atari Lynx blue (zero invented white clouds!)
  assert.equal(out[3], 255);
  assert.ok(out[2] > out[0] + 80, 'upper extended sky is pure Atari Lynx blue');
  // Check real ROM cloud at voff = -30 -> portrait y = 70 + (-30 - 11) = 29
  const compCloud = (29 * 160 + 60) * 4;
  assert.equal(out[compCloud], 255);
  assert.equal(out[compCloud + 1], 255);
  assert.equal(out[compCloud + 2], 255, 'real Suzy ROM overhead cloud renders directly from extFb');
  // Check real ROM ground at voff = 150 -> portrait y = 70 + (150 - 11) = 209
  const compGnd = (209 * 160 + 40) * 4;
  assert.equal(out[compGnd], 221);
  assert.equal(out[compGnd + 1], 102);
  assert.equal(out[compGnd + 2], 0, 'real Suzy ROM ground tile renders directly from extFb');
  // Check real unclipped banked wingtip at voff = 112 -> portrait y = 70 + (112 - 11) = 171
  const compWing = (171 * 160 + 80) * 4;
  assert.equal(out[compWing], 0);
  assert.equal(out[compWing + 1], 51);
  assert.equal(out[compWing + 2], 204, 'unclipped lower jet wingtip renders cleanly below y=101');

  // 2. Fallback without extFb still composites overFb and clean bottom edge row without dark ship smear
  const fbOcean = mkFb(0, 153, 255);
  const overFb = new Uint8Array(160 * 44 * 4);
  const overWing = (10 * 160 + 80) * 4;
  overFb[overWing] = 0; overFb[overWing + 1] = 51; overFb[overWing + 2] = 204; overFb[overWing + 3] = 255;
  const lxFall = { skyH: 70, showHud: false, overFb };
  blue.lynxResetTapes(lxFall, fbOcean);
  const outFall = new Uint8ClampedArray(160 * 256 * 4);
  blue.composeLynxPortrait(outFall, fbOcean, lxFall);
  const compFallWing = ((70 + 91 + 10) * 160 + 80) * 4;
  assert.equal(outFall[compFallWing + 2], 204, 'fallback overFb composites unclipped wingtip');
  const oceanBot = (230 * 160 + 80) * 4;
  assert.ok(outFall[oceanBot + 2] > 200 && outFall[oceanBot] <= 72, 'fallback extended ocean stays pure Atari Lynx blue');

  // 3. Tapping the screen (poke) launches missiles and draws cleanly without ReferenceError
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
