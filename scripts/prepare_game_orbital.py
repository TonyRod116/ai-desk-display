"""Prepare the tablet's real-time ORBITAL DECK 16-bit Hi-Bit pixel-art scene (`game-orbital.js`), offline.

Pass 4 — True Human Architectural Scale (matched to the 94px airlock door & 52px console desk!):
  - Packs 4 true hue-shifted Day/Dawn/Dusk/Night plates (`267x427`).
  - Extracts pixel-exact foreground cupola steel window-frame occluders (`occ_cupola_night`, `occ_cupola_day`)
    so outside stars, meteors, aurora, drifting Earth clouds, cargo pod, satellite & EVA welder pass cleanly
    BEHIND the riveted steel mullions!
  - Packs TRUE-SCALE 16-bit cabin sprites matched mathematically to the 94px airlock door & 104px hydroponics bay:
      * Articulated Zero-G Cabin Astronaut (`38x56`, 5 frames: weightless float-A/B/C, zero-G coffee sip, friendly wave!)
        — equivalent to ~74px standing (~79% of the 94px airlock door!), with reflective golden visor, NASA orange
        harness straps, glowing chest display, cyan console underside bounce-light & crisp cabin-indigo outline!
      * Basketball-Sized Maintenance Drone (`15x13`, 3 frames with cyan sensor visor & thruster glow).
      * True-Scale Zero-G Orange Tabby Space Cat (`18x13`, 2 frames in bubble helmet) + floating golden wrench (`8x7`).
      * Outside micro-scale EVA Welder (`8x8`, 2 frames), Cargo Shuttle (`16x7`), Orbiting Satellite (`14x4`).
"""
import argparse
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import hibit_pixel_kit as kit  # noqa: E402

NAME = 'orbital'
VIEW = kit.VIEW
PLATE_PATH = ROOT / 'token_tv' / 'assets' / 'scenes' / 'orbital_plate.png'

# Cabin-lit 16-bit space-station palette (atmospheric cool steel-white + cyan console bounce + warm tungsten rim)
PAL = {
    'k': (16, 22, 36, 255),      # soft cabin-indigo ink outline
    'w': (216, 230, 244, 255),   # cabin-lit cool suit highlight (no harsh pure #fff)
    's': (152, 176, 200, 255),   # steel mid-suit
    'b': (88, 122, 158, 255),    # cyan-blue cabin shadow bounce
    'd': (50, 68, 96, 255),      # deep suit joint shadow
    'c': (78, 228, 246, 255),    # bright cyan console bounce / visor
    'C': (40, 138, 184, 255),    # mid cyan
    'g': (246, 200, 92, 255),    # warm gold reflective visor highlight
    'G': (255, 236, 170, 255),   # bright visor specular glint
    'a': (204, 124, 48, 255),    # warm tungsten amber rim / visor depth
    'A': (122, 66, 30, 255),     # deep amber visor shadow
    'o': (222, 110, 48, 255),    # weathered NASA orange straps / boot accents
    'O': (146, 62, 32, 255),     # dark orange shade
    'r': (224, 70, 78, 255),     # indicator red / collar seal
    'e': (74, 228, 150, 255),    # emerald status LED
    '1': (218, 138, 68, 255),    # warm cabin-lit orange tabby fur
    '2': (156, 84, 38, 255),     # tabby stripe
    '3': (232, 210, 182, 255),   # soft cream cat belly
    'v': (136, 214, 242, 130),   # delicate translucent glass helmet
    'V': (214, 244, 255, 200),   # glass helmet glint
}


def add_outline(im, outline_rgba):
    """Crisp 4-connected 1px pixel-art ink outline around opaque sprite pixels (leaves translucent glass untouched)."""
    w, h = im.size
    src = im.load()
    out = im.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] >= 200:
                continue
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] >= 200:
                    dst[x, y] = outline_rgba
                    break
    return out


def draw_capsule(draw, p0, p1, r0, r1, col):
    """Draw a crisp pixel-art tapered limb capsule between p0 and p1."""
    x0, y0 = p0
    x1, y1 = p1
    steps = max(4, int(max(abs(x1 - x0), abs(y1 - y0)) * 2))
    for i in range(steps + 1):
        t = i / steps
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t
        r = r0 + (r1 - r0) * t
        ri = max(1, int(round(r)))
        draw.ellipse([round(x) - ri, round(y) - ri, round(x) + ri, round(y) + ri], fill=col)


def draw_shaded_limb(draw, p0, p1, r0, r1, hi, mid, sh):
    """3-tone shaded pixel-art spacesuit limb (top-left cabin light, steel mid, cyan-indigo underside shade)."""
    draw_capsule(draw, p0, p1, r0, r1, sh)
    draw_capsule(draw, (p0[0] - 0.5, p0[1] - 0.5), (p1[0] - 0.5, p1[1] - 0.5), max(1, r0 - 0.6), max(1, r1 - 0.6), mid)
    draw_capsule(draw, (p0[0] - 1.0, p0[1] - 1.0), (p1[0] - 1.0, p1[1] - 1.0), max(0.8, r0 - 1.4), max(0.8, r1 - 1.4), hi)


def make_astronaut_sprite(pose='float', phase=0):
    """Build a true-human-scale 38x56 16-bit Hi-Bit Zero-G Cabin Astronaut sprite.

    Supports silky 8-frame harmonic zero-G float (`pose='float', phase=0..7`) PLUS expressive
    choreographed story poses:
      - `sip0` / `sip1`: catching floating zero-G coffee orbs with drink pouch & straw!
      - `tablet0` / `tablet1`: studying glowing cyan handheld holographic telemetry pad!
      - `holo0` / `holo1`: reaching forward to spin & inspect the holographic Earth globe!
      - `push`: coiled handrail push-off launch pose!
      - `wave0` / `wave1`: cheerful animated 2-frame zero-G wave!
    """
    w, h = 38, 56
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    th = (phase / 8.0) * math.tau
    # Independent harmonic phase-lagged limb float (arms lag torso, knees drift out of phase!)
    if pose == 'float':
        l_arm_dy = round(2.6 * math.sin(th))
        r_arm_dy = round(2.6 * math.sin(th + 2.1))
        l_arm_dx = round(1.4 * math.cos(th + 0.5))
        r_arm_dx = round(1.4 * math.cos(th + 2.6))
        l_knee_dy = round(2.2 * math.sin(th + 1.0))
        r_knee_dy = round(2.2 * math.sin(th + 3.4))
        l_foot_dx = round(2.0 * math.cos(th + 1.4))
        r_foot_dx = round(2.0 * math.cos(th + 3.8))
        visor_glint = 15 + int(round(1.6 * (0.5 + 0.5 * math.sin(th))))
    else:
        sub = 1 if pose.endswith('1') else 0
        l_arm_dy = -1 if sub else 1
        r_arm_dy = 1 if sub else -1
        l_arm_dx = 0
        r_arm_dx = 0
        l_knee_dy = -1 if sub else 1
        r_knee_dy = 1 if sub else -1
        l_foot_dx = -1 if sub else 1
        r_foot_dx = 1 if sub else -1
        visor_glint = 15 + sub

    # 1. Life-support backpack peeking slightly behind shoulders
    d.rounded_rectangle([12, 16, 26, 33], radius=3, fill=PAL['d'])
    d.rectangle([13, 17, 25, 20], fill=PAL['s'])
    d.rectangle([24, 18, 26, 24], fill=PAL['o'])

    # 2. Far (right) leg — smoothly flexing zero-G knee & floating boot!
    r_hip = (22, 33)
    if pose == 'push':
        r_knee = (27, 38)
        r_ankle = (25, 45)
    else:
        r_knee = (26 + (r_foot_dx // 2), 41 + r_knee_dy)
        r_ankle = (23 + r_foot_dx, 49 + r_knee_dy)
    draw_shaded_limb(d, r_hip, r_knee, 3.6, 3.2, PAL['s'], PAL['b'], PAL['d'])
    draw_shaded_limb(d, r_knee, r_ankle, 3.2, 2.8, PAL['s'], PAL['b'], PAL['d'])
    d.rectangle([r_knee[0] - 2, r_knee[1] - 1, r_knee[0] + 2, r_knee[1] + 1], fill=PAL['o'])
    d.rounded_rectangle([r_ankle[0] - 3, r_ankle[1] - 1, r_ankle[0] + 5, r_ankle[1] + 4], radius=2, fill=PAL['d'])
    d.rectangle([r_ankle[0] - 2, r_ankle[1] - 1, r_ankle[0] + 4, r_ankle[1] + 1], fill=PAL['s'])
    d.rectangle([r_ankle[0] - 3, r_ankle[1] + 2, r_ankle[0] + 5, r_ankle[1] + 4], fill=PAL['O'])

    # 3. Near (left) leg — independently phase-lagged tucked zero-G knee!
    l_hip = (15, 33)
    if pose == 'push':
        l_knee = (9, 37)
        l_ankle = (13, 44)
    else:
        l_knee = (11 + (l_foot_dx // 2), 40 + l_knee_dy)
        l_ankle = (14 + l_foot_dx, 48 + l_knee_dy)
    draw_shaded_limb(d, l_hip, l_knee, 3.8, 3.4, PAL['w'], PAL['s'], PAL['b'])
    draw_shaded_limb(d, l_knee, l_ankle, 3.3, 2.9, PAL['w'], PAL['s'], PAL['b'])
    d.rectangle([l_knee[0] - 2, l_knee[1] - 1, l_knee[0] + 2, l_knee[1] + 1], fill=PAL['o'])
    d.rounded_rectangle([l_ankle[0] - 4, l_ankle[1] - 1, l_ankle[0] + 4, l_ankle[1] + 4], radius=2, fill=PAL['d'])
    d.rectangle([l_ankle[0] - 3, l_ankle[1] - 1, l_ankle[0] + 3, l_ankle[1] + 1], fill=PAL['w'])
    d.rectangle([l_ankle[0] - 4, l_ankle[1] + 2, l_ankle[0] + 4, l_ankle[1] + 4], fill=PAL['o'])

    # 4. Far (right) arm
    r_sh = (24, 20)
    if pose.startswith('sip'):
        lift = -1 if pose == 'sip1' else 0
        r_elb = (30, 22 + lift)
        r_hnd = (28, 13 + lift)
        draw_shaded_limb(d, r_sh, r_elb, 3.0, 2.6, PAL['s'], PAL['b'], PAL['d'])
        draw_shaded_limb(d, r_elb, r_hnd, 2.5, 2.2, PAL['w'], PAL['s'], PAL['b'])
        d.rectangle([27, 8 + lift, 32, 14 + lift], fill=PAL['s'])
        d.rectangle([28, 9 + lift, 31, 12 + lift], fill=PAL['w'])
        d.line([(27, 10 + lift), (24, 11)], fill=PAL['g'], width=1)
        d.ellipse([r_hnd[0] - 2, r_hnd[1] - 2, r_hnd[0] + 2, r_hnd[1] + 2], fill=PAL['o'])
    elif pose.startswith('holo'):
        reach_y = 18 if pose == 'holo1' else 21
        r_elb = (30, 21)
        r_hnd = (34, reach_y)
        draw_shaded_limb(d, r_sh, r_elb, 3.0, 2.6, PAL['w'], PAL['s'], PAL['b'])
        draw_shaded_limb(d, r_elb, r_hnd, 2.5, 2.2, PAL['w'], PAL['s'], PAL['b'])
        d.ellipse([r_hnd[0] - 2, r_hnd[1] - 2, r_hnd[0] + 2, r_hnd[1] + 2], fill=PAL['o'])
        d.point((r_hnd[0] + 1, r_hnd[1]), fill=PAL['c'])
    elif pose.startswith('tablet'):
        r_elb = (28, 25)
        r_hnd = (24, 24)
        draw_shaded_limb(d, r_sh, r_elb, 3.0, 2.6, PAL['s'], PAL['b'], PAL['d'])
        draw_shaded_limb(d, r_elb, r_hnd, 2.5, 2.2, PAL['w'], PAL['s'], PAL['b'])
    else:
        r_elb = (29 + r_arm_dx, 25 + r_arm_dy)
        r_hnd = (31 + r_arm_dx, 31 + r_arm_dy)
        draw_shaded_limb(d, r_sh, r_elb, 3.0, 2.6, PAL['s'], PAL['b'], PAL['d'])
        draw_shaded_limb(d, r_elb, r_hnd, 2.5, 2.2, PAL['s'], PAL['b'], PAL['d'])
        d.ellipse([r_hnd[0] - 2, r_hnd[1] - 2, r_hnd[0] + 2, r_hnd[1] + 2], fill=PAL['O'])
        d.point((r_hnd[0] - 1, r_hnd[1] - 1), fill=PAL['o'])

    # 5. Main Padded Torso & Chest Control Module (DCM)
    d.rounded_rectangle([12, 17, 25, 35], radius=4, fill=PAL['b'])
    d.rounded_rectangle([12, 17, 24, 32], radius=4, fill=PAL['s'])
    d.rounded_rectangle([13, 17, 22, 28], radius=3, fill=PAL['w'])
    d.rectangle([13, 33, 24, 35], fill=PAL['C'])
    d.rectangle([14, 32, 23, 33], fill=PAL['b'])
    d.rectangle([14, 18, 16, 33], fill=PAL['o'])
    d.rectangle([21, 18, 23, 33], fill=PAL['o'])
    d.rectangle([12, 30, 25, 32], fill=PAL['O'])
    d.rectangle([13, 30, 23, 31], fill=PAL['o'])
    d.rectangle([15, 21, 22, 27], fill=PAL['d'])
    d.rectangle([16, 22, 21, 25], fill=PAL['C'])
    d.rectangle([16, 22, 19, 24], fill=PAL['c'])
    d.point((20, 23), fill=PAL['e'])
    d.point((20, 25), fill=PAL['r'])

    # 6. Near (left) arm
    l_sh = (13, 20)
    if pose.startswith('wave'):
        wx = 3 if pose == 'wave1' else 7
        wy = 7 if pose == 'wave1' else 5
        l_elb = (7, 15)
        l_hnd = (wx, wy)
        draw_shaded_limb(d, l_sh, l_elb, 3.2, 2.7, PAL['w'], PAL['s'], PAL['b'])
        draw_shaded_limb(d, l_elb, l_hnd, 2.6, 2.3, PAL['w'], PAL['s'], PAL['b'])
        d.ellipse([l_hnd[0] - 2, l_hnd[1] - 2, l_hnd[0] + 2, l_hnd[1] + 2], fill=PAL['o'])
        d.point((l_hnd[0] - 1, l_hnd[1] - 1), fill=PAL['g'])
    elif pose.startswith('tablet'):
        l_elb = (9, 25)
        l_hnd = (14, 24)
        draw_shaded_limb(d, l_sh, l_elb, 3.2, 2.7, PAL['w'], PAL['s'], PAL['b'])
        draw_shaded_limb(d, l_elb, l_hnd, 2.6, 2.3, PAL['w'], PAL['s'], PAL['b'])
        # Glowing cyan handheld holographic data pad held in front of chest!
        d.rectangle([14, 19, 24, 26], fill=PAL['d'])
        d.rectangle([15, 20, 23, 25], fill=PAL['C'])
        d.rectangle([16, 21, 21 if pose == 'tablet1' else 20, 22], fill=PAL['c'])
        d.rectangle([16, 23, 22, 24], fill=PAL['e'] if pose == 'tablet1' else PAL['g'])
        d.ellipse([12, 22, 16, 26], fill=PAL['o'])
        d.ellipse([22, 22, 26, 26], fill=PAL['o'])
    elif pose == 'push':
        l_elb = (8, 17)
        l_hnd = (4, 13)
        draw_shaded_limb(d, l_sh, l_elb, 3.2, 2.7, PAL['w'], PAL['s'], PAL['b'])
        draw_shaded_limb(d, l_elb, l_hnd, 2.6, 2.3, PAL['w'], PAL['s'], PAL['b'])
        d.ellipse([l_hnd[0] - 2, l_hnd[1] - 2, l_hnd[0] + 2, l_hnd[1] + 2], fill=PAL['o'])
    else:
        l_elb = (8 + l_arm_dx, 25 + l_arm_dy)
        l_hnd = (6 + l_arm_dx, 31 + l_arm_dy)
        draw_shaded_limb(d, l_sh, l_elb, 3.2, 2.7, PAL['w'], PAL['s'], PAL['b'])
        draw_shaded_limb(d, l_elb, l_hnd, 2.6, 2.3, PAL['w'], PAL['s'], PAL['b'])
        d.ellipse([l_hnd[0] - 2, l_hnd[1] - 2, l_hnd[0] + 2, l_hnd[1] + 2], fill=PAL['o'])
        d.point((l_hnd[0] - 1, l_hnd[1] - 1), fill=PAL['g'])

    # 7. Neck collar ring (red metallic seal)
    d.rounded_rectangle([14, 15, 23, 18], radius=1, fill=PAL['r'])
    d.rectangle([15, 16, 21, 17], fill=PAL['o'])

    # 8. Large Iconic 14x14 Space Helmet + Dynamic Sweeping Reflective Gold Visor!
    d.ellipse([11, 2, 26, 16], fill=PAL['b'])
    d.ellipse([11, 2, 25, 15], fill=PAL['s'])
    d.ellipse([12, 2, 23, 12], fill=PAL['w'])
    d.rounded_rectangle([13, 5, 24, 13], radius=3, fill=PAL['A'])
    d.rounded_rectangle([13, 5, 23, 12], radius=3, fill=PAL['a'])
    d.rounded_rectangle([14, 5, 22, 10], radius=2, fill=PAL['g'])
    d.rectangle([visor_glint, 6, visor_glint + 3, 7], fill=PAL['G'])
    d.point((visor_glint, 8), fill=PAL['G'])
    # Bright cyan holo/tablet reflection on visor when inspecting screens!
    if pose.startswith(('tablet', 'holo')):
        d.line([(15, 11), (22, 11)], fill=PAL['c'], width=2)
    else:
        d.line([(16, 12), (21, 12)], fill=PAL['c'], width=1)
    d.rectangle([10, 8, 12, 12], fill=PAL['d'])
    d.point((11, 9), fill=PAL['c'])

    return add_outline(im, PAL['k'])


def make_drone_sprite(phase=0):
    """Basketball-sized 15x13 robotic maintenance sphere matched to our 14x14 helmet."""
    im = Image.new('RGBA', (15, 13), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([2, 1, 12, 10], fill=PAL['b'])
    d.ellipse([2, 1, 11, 9], fill=PAL['s'])
    d.ellipse([3, 1, 9, 6], fill=PAL['w'])
    # Cyan optics band
    d.rectangle([3, 4, 11, 7], fill=PAL['d'])
    d.rectangle([4, 5, 10, 6], fill=PAL['c'])
    d.rectangle([5, 5, 7, 6], fill=PAL['w'])
    # Status LED + underside hover nozzles
    led = PAL['e'] if phase == 1 else (PAL['o'] if phase == 0 else PAL['r'])
    d.rectangle([6, 8, 8, 9], fill=led)
    if phase != 2:
        d.point((5, 11), fill=PAL['c'])
        d.point((9, 11), fill=PAL['c'])
        if phase == 1:
            d.point((5, 12), fill=PAL['g'])
            d.point((9, 12), fill=PAL['g'])
    return add_outline(im, PAL['k'])


def make_spacecat_sprite(phase=0):
    """True-scale 18x13 zero-G orange tabby space cat inside translucent glass bubble helmet!"""
    im = Image.new('RGBA', (18, 13), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Swishing curled tabby tail on left
    if phase == 0:
        d.line([(2, 5), (4, 8), (6, 8)], fill=PAL['1'], width=2)
        d.point((2, 4), fill=PAL['2'])
    else:
        d.line([(1, 7), (3, 9), (6, 8)], fill=PAL['1'], width=2)
        d.point((1, 6), fill=PAL['2'])
    # Plump floating tabby body + stripes + cream belly
    d.ellipse([5, 5, 13, 10], fill=PAL['1'])
    d.rectangle([7, 5, 8, 7], fill=PAL['2'])
    d.rectangle([10, 5, 11, 7], fill=PAL['2'])
    d.rectangle([7, 9, 11, 10], fill=PAL['3'])
    # Tiny zero-G paddling paws
    off = 1 if phase == 1 else 0
    d.rectangle([6, 10 + off, 7, 11 + off], fill=PAL['3'])
    d.rectangle([11, 11 - off, 12, 12 - off], fill=PAL['3'])
    # Cat head + triangular ears inside translucent glass bubble helmet!
    d.ellipse([9, 1, 16, 8], fill=PAL['v'])
    d.ellipse([10, 2, 15, 7], fill=PAL['1'])
    d.point((11, 2), fill=PAL['2'])
    d.point((14, 2), fill=PAL['2'])
    d.rectangle([11, 5, 14, 6], fill=PAL['3'])
    d.point((12, 4), fill=PAL['k'])
    d.point((14, 4), fill=PAL['k'])
    # Helmet glass specular arc
    d.point((10, 2), fill=PAL['V'])
    d.point((11, 1), fill=PAL['V'])
    return add_outline(im, PAL['k'])


def build_cupola_occluder_mask(base_rgb):
    """Build pixel-accurate mask of the riveted steel cupola window mullions (`y = 0..172`).

    Transparent (`0`) inside the 6 space/Earth glass panes so outside animations render behind the frame;
    opaque (`255`) on every steel strut, rivet band, and bulkhead bar!
    """
    mask = Image.new('L', VIEW, 0)
    d = ImageDraw.Draw(mask)
    d.rectangle([0, 0, VIEW[0] - 1, 172], fill=255)
    d.polygon([(74, 4), (194, 4), (199, 44), (69, 44)], fill=0)
    d.polygon([(0, 0), (54, 0), (62, 46), (14, 62), (0, 52)], fill=0)
    d.polygon([(213, 0), (267, 0), (267, 52), (252, 62), (205, 46)], fill=0)
    d.polygon([(0, 62), (38, 72), (22, 152), (0, 148)], fill=0)
    d.polygon([(229, 72), (267, 62), (267, 148), (245, 152)], fill=0)
    d.polygon([(64, 58), (203, 58), (227, 152), (186, 158), (81, 158), (40, 152)], fill=0)
    return mask


def build_sprites():
    sprites = {}

    # 1. TRUE-SCALE 38x56 16-bit Zero-G Cabin Astronaut (8-frame silky float + 9 expressive interaction poses!)
    for f in range(8):
        sprites[f'astro_{f}'] = make_astronaut_sprite('float', f)
    sprites['astro_sip_0'] = make_astronaut_sprite('sip0')
    sprites['astro_sip_1'] = make_astronaut_sprite('sip1')
    sprites['astro_tablet_0'] = make_astronaut_sprite('tablet0')
    sprites['astro_tablet_1'] = make_astronaut_sprite('tablet1')
    sprites['astro_holo_0'] = make_astronaut_sprite('holo0')
    sprites['astro_holo_1'] = make_astronaut_sprite('holo1')
    sprites['astro_push'] = make_astronaut_sprite('push')
    sprites['astro_wave_0'] = make_astronaut_sprite('wave0')
    sprites['astro_wave_1'] = make_astronaut_sprite('wave1')

    # 2. Basketball-Sized Maintenance Drone (15x13)
    sprites['drone_0'] = make_drone_sprite(0)
    sprites['drone_1'] = make_drone_sprite(1)
    sprites['drone_2'] = make_drone_sprite(2)

    # 3. True-Scale Zero-G Orange Tabby Space Cat (18x13)
    sprites['spacecat_0'] = make_spacecat_sprite(0)
    sprites['spacecat_1'] = make_spacecat_sprite(1)

    # 4. Floating Zero-G Golden Wrench (8x7)
    sprites['wrench'] = kit.make_pixel_sprite([
        'k..k....',
        'kggk....',
        '.kggk...',
        '..kaak..',
        '...kaak.',
        '....kggk',
        '.....kk.',
    ], PAL)

    # 5. Outside Micro-Scale EVA Spacewalk Welder (matches the docked orbiter outside!)
    sprites['eva_0'] = kit.make_pixel_sprite([
        '..kkkk..',
        '.kwggwk.',
        'kkwookk.',
        'kswwwwkc',
        '.kwkkwk.',
        '.kdkkdk.',
    ], PAL)
    sprites['eva_1'] = kit.make_pixel_sprite([
        '..kkkk..',
        '.kwggwk.',
        'kkwookk.',
        'kswwwwkg',
        'kwk..kwk',
        'kdk..kdk',
    ], PAL)

    # 6. Outside Resupply Cargo Shuttle & Orbiting Solar Satellite
    sprites['pod_0'] = kit.make_pixel_sprite([
        '......kkkkk.....',
        '....kkwwwwwkk...',
        '..kkwwccwwwwwk..',
        '.kwwwwccwwwrwwk.',
        'goksssssssssssk.',
        '.kdddddddddddk..',
        '...kkkkkkkkkk...',
    ], PAL)
    sprites['pod_1'] = kit.make_pixel_sprite([
        '......kkkkk.....',
        '....kkwwwwwkk...',
        '..kkwwccwwwwwk..',
        '.kwwwwccwwwewwk.',
        'cwksssssssssssk.',
        '.kdddddddddddk..',
        '...kkkkkkkkkk...',
    ], PAL)
    sprites['sat_0'] = kit.make_pixel_sprite([
        'kCCk..kk..kCCk',
        'kCCkkwgwkkCCCk',
        'kCCk.kddk.kCCk',
        '......kk..r...',
    ], PAL)
    sprites['sat_1'] = kit.make_pixel_sprite([
        'kCCk..kk..kCCk',
        'kCCkkwcwkkCCCk',
        'kCCk.kddk.kCCk',
        '......kk..e...',
    ], PAL)

    return sprites


def build_atlas():
    if not PLATE_PATH.exists():
        raise FileNotFoundError(f'Missing Hi-Bit master plate: {PLATE_PATH}')
    base_rgb = Image.open(PLATE_PATH).convert('RGB')
    phases = kit.bake_four_phases(
        base_rgb, profile='interior_space', sky_y_max=0,
        emissive_mode='warm_and_neon', n_colors=96,
    )
    occ_mask = build_cupola_occluder_mask(base_rgb)
    occluders = {
        'occ_cupola_night': kit.extract_occluder_crop(phases['night'], occ_mask),
        'occ_cupola_day':   kit.extract_occluder_crop(phases['day'], occ_mask),
    }
    sprites = build_sprites()
    atlas, frames = kit.pack_atlas_and_sprites(phases, sprites, occluders=occluders, sprite_band_h=220)
    return atlas, frames, phases['night']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--manifest', action='store_true')
    args = parser.parse_args()

    atlas, frames, night_plate = build_atlas()
    thumb = night_plate.convert('RGB').crop((0, 32, VIEW[0], 210))
    res = kit.write_hibit_scene(args.out, NAME, atlas, frames, thumb, with_manifest=args.manifest)
    print(json.dumps(res))


if __name__ == '__main__':
    main()
