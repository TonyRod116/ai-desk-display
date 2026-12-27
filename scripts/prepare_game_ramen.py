"""Prepare the tablet's real-time MIDNIGHT RAMEN 16-bit Hi-Bit pixel-art scene (`game-ramen.js`), offline.

Pass 4 — True Human Architectural Scale (matched 1:1 to the 63px bicycle, 92px drink vending machine & 34px bar stools!):
  - Packs 4 true hue-shifted Day/Dawn/Dusk/Night plates (`267x427`).
  - Extracts pixel-exact foreground occluders:
      * `occ_counter_night/day`: exact ramen counter top, copper soup cauldron, bamboo steamers & upper noren curtain
        so our TRUE-SCALE `28x42` Ramen Master stands genuinely BEHIND the wooden counter & bubbling cauldron!
      * `occ_lanterns_night/day`: exact foreground hanging paper chochin lanterns so tall TRUE-SCALE `42x92`
        umbrella pedestrians walk naturally BEHIND the overhead lantern string!
  - Packs TRUE-SCALE 16-bit human sprites with warm golden lantern bounce-light on shop-facing edges & cool indigo rain shadows:
      * Ramen Master (`28x42`, 3 frames: broth stir / high golden noodle toss / warm bowl slide!).
      * Seated Counter Customer (`28x74`, 2 frames: leaning warmly over ramen bowl / slurping! Seated solidly ON the
        wooden bar stool with legs angled naturally left toward the counter footrest so stool legs stay cleanly visible!).
      * Tall Rain Umbrella Pedestrians (`42x92`, 4 colors x 4 fluid stride frames = 16 sprites — ~86-94px right beside
        the 63px parked bicycle & 92px vending machine!).
      * Delivery Scooter (`44x40`, 2 frames matched to the 63px bicycle!).
      * Petite Calico Alley Cat (`14x11`, 3 frames — ~1/7 human height!) + Power-Line Crow (`8x6`, 2 frames).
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

NAME = 'ramen'
VIEW = kit.VIEW
PLATE_PATH = ROOT / 'token_tv' / 'assets' / 'scenes' / 'ramen_plate.png'

# Warm amber-lit Shinjuku alley palette (soft warm-indigo ink, golden lantern bounce-light, zero stark sticker white)
PAL = {
    'k': (32, 22, 34, 255),      # soft atmospheric warm-indigo ink outline
    'w': (236, 210, 168, 255),   # warm lantern-lit cream cloth / headband
    's': (158, 174, 196, 255),   # misty rain highlight / vinyl edge
    'h': (234, 184, 138, 255),   # warm golden-lit skin
    'd': (174, 118, 84, 255),    # shaded skin
    'n': (30, 40, 66, 255),      # deep indigo happi / denim / coat shadow
    'b': (60, 88, 132, 255),     # cobalt cloth highlight
    'B': (42, 62, 98, 255),      # mid denim / coat
    'a': (246, 178, 88, 255),    # warm golden stall/lantern bounce-light!
    'r': (202, 56, 54, 255),     # weathered vermilion umbrella / delivery box
    'R': (128, 28, 36, 255),     # shaded crimson
    'y': (238, 188, 70, 255),    # warm yellow umbrella / golden noodles
    'Y': (176, 120, 34, 255),    # shaded ochre
    'c': (76, 190, 212, 255),    # cyan umbrella / scooter body
    'C': (38, 122, 152, 255),    # shaded cyan
    'o': (220, 124, 48, 255),    # warm tabby orange
    'g': (54, 138, 104, 255),    # rain-darkened pine coat
    'G': (32, 86, 68, 255),      # shaded pine
    'p': (138, 72, 106, 255),    # muted warm burgundy-plum jacket
    'P': (86, 42, 68, 255),      # shaded plum
    'm': (68, 42, 34, 255),      # warm dark hair / leather boots
    'M': (44, 28, 24, 255),      # deep hair / boot shade
    'u': (188, 216, 234, 175),   # translucent Japanese vinyl umbrella
    'U': (142, 174, 198, 155),   # shaded vinyl umbrella
    't': (255, 240, 184, 255),   # headlight / hot specular
}


def add_outline(im, outline_rgba):
    """Add crisp 1px pixel-art outline around opaque regions (keeps translucent vinyl umbrellas clean)."""
    w, h = im.size
    src = im.load()
    out = im.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] >= 180:
                continue
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] >= 180:
                    dst[x, y] = outline_rgba
                    break
    return out


def build_occluders(phases):
    """Extract pixel-exact counter+cauldron+steamers+noren occluder and hanging-lantern occluder."""
    m_cnt = Image.new('L', VIEW, 0)
    dc = ImageDraw.Draw(m_cnt)
    # Upper burgundy/cream noren curtain top/hem so chef stands cleanly INSIDE the shop beneath the curtain!
    dc.rectangle([44, 158, 124, 192], fill=255)
    # Copper cauldron silhouette (tight to actual pot rim x=40..62, y=215..232 so chef's right shoulder stays visible!)
    dc.rectangle([40, 215, 62, 232], fill=255)
    # Bamboo steamer stack (tight to actual round steamer x=81..91 y=214..232 and tall stack x=92..108 y=206..232!)
    dc.rectangle([81, 214, 91, 232], fill=255)
    dc.rectangle([92, 206, 108, 232], fill=255)
    # Wooden counter top & front lip (x=20..126, y=222..252)
    dc.polygon([(20, 226), (126, 220), (126, 252), (20, 252)], fill=255)

    # Hanging overhead chochin lanterns across the alley (pedestrians walk cleanly behind!)
    m_lan = Image.new('L', VIEW, 0)
    dl = ImageDraw.Draw(m_lan)
    for lx, ly, rx, ry in (
        (138, 135, 10, 14), (160, 142, 10, 14), (183, 141, 10, 14),
        (206, 135, 10, 14), (229, 127, 10, 14), (141, 191, 12, 16),
    ):
        dl.ellipse([lx - rx, ly - ry, lx + rx, ly + ry], fill=255)

    return {
        'occ_counter_night':  kit.extract_occluder_crop(phases['night'], m_cnt),
        'occ_counter_day':    kit.extract_occluder_crop(phases['day'], m_cnt),
        'occ_lanterns_night': kit.extract_occluder_crop(phases['night'], m_lan),
        'occ_lanterns_day':   kit.extract_occluder_crop(phases['day'], m_lan),
    }


def make_chef_sprite(pose=0):
    """Studio 16-bit 28x42 Ramen Master standing naturally behind counter (tapered shoulders, crossed happi collar, calm ladle motion)."""
    # Hand-crafted pixel-by-pixel sprites (24x34 centered inside 28x42) so shoulders taper naturally
    # and hands animate smoothly without any boxy chest or strobing artifacts!
    # Palette legend: k=outline, m/M=hair/brows, w/t=hachimaki/undershirt, h/d=skin, a=warm rim,
    #                 n/B/b=indigo happi coat, o/Y=wooden ladle/bamboo basket, y=warm steam/broth gleam.
    base_head = [
        '........kkkkkk..........',
        '......kkmMMMMmkk........',
        '.....kmMMmmmmMMmk.......',
        '.....kttttwwwwwwk.......',
        '.....kwwwwwwwwwwkw......',
        '.....khhhhhhhhddk.......',
        '.....kahkhhhkhddk.......',
        '.....kahhhhhhhddk.......',
        '.....kahhddddhddk.......',
        '......khhhhhhddk........',
        '.......kkddddkk.........',
        '........kddddk..........',
    ]
    nod_head = [
        '........................',
        '........kkkkkk..........',
        '......kkmMMMMmkk........',
        '.....kmMMmmmmMMmk.......',
        '.....kttttwwwwwwk.......',
        '.....kwwwwwwwwwwk.......',
        '.....khhhhhhhhddkw......',
        '.....kahkhhhkhddk.......',
        '.....kahhhhhhhddk.......',
        '.....kahhddddhddk.......',
        '......khhhhhhddk........',
        '.......kkddddkk.........',
    ]

    if pose == 0:
        # Calm stance: holding wooden broth ladle gently over the copper cauldron on his right (viewer left)
        rows = base_head + [
            '......kkbBwwBbnkk.......',
            '....kkabBBwwBBbnnkk.....',
            '...kabbBBBbwBBBnnnnk....',
            '...kbbBBBBbbBBBnnnnk....',
            '..kbbBBBBBnbBBBBnnnnk...',
            '..kbbBBBBBnbBBBBnnnnk...',
            '..kbBBBBBBnbBBBBnnnnk...',
            '..koBBBBBBnbBBBBnnnnk...',
            '.koYhhBBBBnbBBBBnnnhk...',
            '.kYhhhBBBBnbBBBBnnnhk...',
            '.kYkhkBBBBnbBBBBnnndkk..',
            '..kk.kBBBBnbBBBBnnnkk...',
            '.....kBBBBnbBBBBnnnk....',
            '.....kBBBBnbBBBBnnnk....',
            '.....kBBBBnbBBBBnnnk....',
            '.....kwwwwwwwwwwwwwk....',
            '.....knnnnnnnnnnnnnk....',
            '......kkkkkkkkkkkkk.....',
        ]
    elif pose == 1:
        # Gentle stir & warm nod: smooth 1px ladle stir + head bob, left arm steady (zero flicker!)
        rows = nod_head + [
            '......kkbBwwBbnkk.......',
            '....kkabBBwwBBbnnkk.....',
            '...kabbBBBbwBBBnnnnk....',
            '...kbbBBBBbbBBBnnnnk....',
            '..kbbBBBBBnbBBBBnnnnk...',
            '..kbbBBBBBnbBBBBnnnnk...',
            '..koBBBBBBnbBBBBnnnnk...',
            '.koYBBBBBBnbBBBBnnnnk...',
            '.kYhhhBBBBnbBBBBnnnhk...',
            '.kYhhhBBBBnbBBBBnnnhk...',
            '..kkhkBBBBnbBBBBnnndkk..',
            '.....kBBBBnbBBBBnnnkk...',
            '.....kBBBBnbBBBBnnnk....',
            '.....kBBBBnbBBBBnnnk....',
            '.....kBBBBnbBBBBnnnk....',
            '.....kwwwwwwwwwwwwwk....',
            '.....knnnnnnnnnnnnnk....',
            '......kkkkkkkkkkkkk.....',
        ]
    else:
        # Warm broth-ladle stir flourish (held steadily during wok burst — wooden ladle clearly raised over cauldron!)
        rows = base_head + [
            '..kk..kkbBwwBbnkk.......',
            '.koYkkabBBwwBBbnnkk.....',
            '.kYhhbbBBBbwBBBnnnnk....',
            '..khhbBBBBbbBBBnnnnk....',
            '..kbbBBBBBnbBBBBnnnnk...',
            '...kBBBBBBnbBBBBnnnnk...',
            '...kBBBBBBnbBBBBnnnnk...',
            '...kBBBBBBnbBBBBnnnnk...',
            '...kBBBBBBnbBBBBnnnhk...',
            '....kBBBBBnbBBBBnnnhk...',
            '....kBBBBBnbBBBBnnndkk..',
            '.....kBBBBnbBBBBnnnkk...',
            '.....kBBBBnbBBBBnnnk....',
            '.....kBBBBnbBBBBnnnk....',
            '.....kBBBBnbBBBBnnnk....',
            '.....kwwwwwwwwwwwwwk....',
            '.....knnnnnnnnnnnnnk....',
            '......kkkkkkkkkkkkk.....',
        ]

    sprite = kit.make_pixel_sprite(rows, PAL)
    im = Image.new('RGBA', (28, 42), (0, 0, 0, 0))
    im.alpha_composite(sprite, ((28 - sprite.width) // 2, 42 - sprite.height))
    return im


def make_customer_sprite(slurp=False):
    """True-scale 28x74 Seated Counter Customer (back-3/4 facing left toward ramen bowl on Stool 3!).

    Seated solidly ON the wooden bar stool with knees angled LEFT toward the counter footrest so the
    wooden stool cushion & right legs remain clearly visible — zero awkward legs in front of stool!
    """
    im = Image.new('RGBA', (28, 74), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    lean = 2 if slurp else 0

    # 1. Bent legs angled LEFT toward the wooden counter footrest (NOT covering the stool's right/front!)
    # Far (counter-side) leg tucked forward toward counter base
    d.polygon([(7, 46), (13, 46), (9, 66), (4, 66)], fill=PAL['n'])
    d.rounded_rectangle([2, 65, 9, 71], radius=2, fill=PAL['M'])
    # Near thigh resting on stool seat (y=42..50), angling left to knee then down to stool rung
    d.polygon([(11, 41), (22, 42), (16, 52), (8, 50)], fill=PAL['B'])
    d.polygon([(8, 49), (15, 50), (14, 67), (8, 67)], fill=PAL['B'])
    d.line([(8, 50), (8, 66)], fill=PAL['b'], width=2)  # warm counter bounce on shin
    d.rounded_rectangle([6, 66, 15, 72], radius=2, fill=PAL['m'])
    d.line([(7, 67), (12, 67)], fill=PAL['a'], width=1)

    # 2. Seated hips / coat hem resting neatly across wooden stool top (y=41..47)
    d.rounded_rectangle([10, 38, 23, 47], radius=3, fill=PAL['n'])
    d.rectangle([10, 39, 17, 45], fill=PAL['B'])

    # 3. Warm-lit plum/burgundy autumn jacket torso hunched comfortably toward the ramen bowl!
    d.rounded_rectangle([8 - lean, 16 + lean, 24, 41], radius=4, fill=PAL['P'])
    d.rounded_rectangle([8 - lean, 16 + lean, 20, 39], radius=4, fill=PAL['p'])
    # Golden ramen-shop counter bounce light along left back/shoulder edge!
    d.line([(8 - lean, 18 + lean), (8 - lean, 37)], fill=PAL['a'], width=2)
    # Collar & left arm reaching forward with chopsticks to bowl
    d.rounded_rectangle([4 - lean, 20 + lean, 10 - lean, 31 + lean], radius=2, fill=PAL['p'])
    d.ellipse([3 - lean, 28 + lean, 7 - lean, 32 + lean], fill=PAL['h'])
    if slurp:
        # Chopsticks lifted with steaming golden noodles!
        d.line([(2, 26), (7, 22)], fill=PAL['w'], width=1)
        d.line([(3, 25), (3, 29)], fill=PAL['y'], width=2)

    # 4. Rounded 12x13 3/4-back head with dark hair & warm lantern-lit ear/cheek profile!
    hy = 4 + lean
    hx = 10 - lean
    d.ellipse([hx, hy, hx + 12, hy + 13], fill=PAL['M'])
    d.ellipse([hx, hy, hx + 11, hy + 11], fill=PAL['m'])
    # Warm skin cheek/ear peeking on the counter-facing left side
    d.ellipse([hx, hy + 5, hx + 4, hy + 11], fill=PAL['h'])
    d.point((hx + 1, hy + 6), fill=PAL['a'])
    # Subtle warm highlight along crown of hair
    d.arc([hx + 1, hy + 1, hx + 9, hy + 7], 190, 310, fill=PAL['a'], width=1)

    return add_outline(im, PAL['k'])


def make_walker_sprite(u_hi, u_lo, c_hi, c_lo, phase, back_view=False, glance=False):
    """True-scale 42x92 16-bit Rain Umbrella Pedestrian with silky 8-frame sinusoidal gait!

    Supports BOTH:
      - `back_view=False`: Front / 3-4 view walking TOWARD camera (scarf, coat lapels, warm-lit face, swinging arm).
      - `back_view=True`:  True BACK view walking AWAY down the alley (coat storm-flap, rear belt, heels kicking back).
      - `glance=True`:     Brief pause tilting umbrella slightly to look warmly into the glowing ramen shop!
    """
    w, h = 42, 92
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    theta = (phase / 8.0) * math.tau
    stride = 0.0 if glance else math.sin(theta)
    lift_l = 0.0 if glance else max(0.0, math.cos(theta))
    lift_r = 0.0 if glance else max(0.0, -math.cos(theta))
    # Natural double-frequency vertical gait bounce (lowest at contact, highest at passing!)
    bob = 0 if glance else int(round(-1.4 * abs(math.cos(theta))))
    sway_x = 0 if glance else int(round(1.1 * math.sin(theta)))
    umb_tilt = -2 if glance else int(round(1.2 * math.sin(theta + 0.6)))

    # 1. Two-segment articulated legs (hip -> knee -> boot) with natural knee flex & heel lift!
    if back_view:
        # Walking AWAY down the alley: legs swing vertically with lifted heels showing dark soles!
        l_hip = (18 + sway_x, 65 + bob)
        r_hip = (23 + sway_x, 65 + bob)
        l_knee = (17 + sway_x, int(round(76 + bob - lift_l * 2.5)))
        r_knee = (24 + sway_x, int(round(76 + bob - lift_r * 2.5)))
        l_foot = (17 + sway_x - int(round(stride * 1.4)), int(round(88 - lift_l * 4.5)))
        r_foot = (24 + sway_x + int(round(stride * 1.4)), int(round(88 - lift_r * 4.5)))
        order = ((l_hip, l_knee, l_foot, lift_l, True), (r_hip, r_knee, r_foot, lift_r, False))
    else:
        # Walking TOWARD camera (3/4 stride): clear forward/back step separation + knee drive!
        l_hip = (18 + sway_x, 65 + bob)
        r_hip = (23 + sway_x, 65 + bob)
        l_knee = (int(round(18 + sway_x - stride * 3.0)), int(round(76 + bob - lift_l * 2.0)))
        r_knee = (int(round(23 + sway_x + stride * 3.0)), int(round(76 + bob - lift_r * 2.0)))
        l_foot = (int(round(17 + sway_x - stride * 5.2)), int(round(88 - lift_l * 3.2)))
        r_foot = (int(round(24 + sway_x + stride * 5.2)), int(round(88 - lift_r * 3.2)))
        # Draw trailing leg first, advancing front leg on top!
        if stride >= 0:
            order = ((r_hip, r_knee, r_foot, lift_r, False), (l_hip, l_knee, l_foot, lift_l, True))
        else:
            order = ((l_hip, l_knee, l_foot, lift_l, False), (r_hip, r_knee, r_foot, lift_r, True))

    for (hx, hy), (kx, ky), (fx, fy), lift, is_front in order:
        col = PAL['B'] if is_front else PAL['n']
        d.line([(hx, hy), (kx, ky)], fill=col, width=5)
        d.line([(kx, ky), (fx, fy - 2)], fill=col, width=4)
        if is_front:
            d.line([(hx - 2, hy + 1), (kx - 2, ky), (fx - 2, fy - 3)], fill=PAL['b'], width=1)
        # Rain boot (shows slight lighter sole catch when walking away with lifted heel!)
        d.rounded_rectangle([fx - 3, fy - 3, fx + 4, fy + 1], radius=1, fill=PAL['m'] if is_front else PAL['M'])
        if back_view and lift > 0.45:
            d.rectangle([fx - 2, fy - 1, fx + 3, fy + 1], fill=PAL['s'])

    # 2. Tailored Rain Trench Coat / Overcoat (`y=32..69`) with subtle hem sway
    cy = 32 + bob
    hem_shift = 0 if glance else int(round(1.4 * stride))
    d.polygon([
        (14 + sway_x, cy + 2), (27 + sway_x, cy + 2),
        (30 + sway_x - hem_shift, cy + 36), (11 + sway_x - hem_shift, cy + 36),
    ], fill=PAL[c_lo])
    d.polygon([
        (14 + sway_x, cy + 2), (23 + sway_x, cy + 2),
        (24 + sway_x - hem_shift, cy + 36), (12 + sway_x - hem_shift, cy + 36),
    ], fill=PAL[c_hi])
    # Warm golden shop-lantern bounce rim along left edge of coat!
    d.line([(13 + sway_x, cy + 4), (11 + sway_x - hem_shift, cy + 35)], fill=PAL['a'], width=2)
    # Belt & coat detail (front lapels + cozy scarf vs back storm-flap + rear belt buckle!)
    d.rectangle([13 + sway_x, cy + 16, 28 + sway_x, cy + 19], fill=PAL['n'])
    if back_view:
        # Back trench storm-flap yoke + center coat pleat
        d.polygon([(14 + sway_x, cy + 3), (27 + sway_x, cy + 3), (25 + sway_x, cy + 13), (16 + sway_x, cy + 13)], fill=PAL[c_hi])
        d.line([(20 + sway_x, cy + 20), (20 + sway_x - hem_shift, cy + 35)], fill=PAL['n'], width=1)
        d.rectangle([19 + sway_x, cy + 16, 22 + sway_x, cy + 18], fill=PAL['s'])
    else:
        # Front lapels + warm cream/amber neck scarf!
        d.polygon([(17 + sway_x, cy + 2), (24 + sway_x, cy + 2), (21 + sway_x, cy + 15)], fill=PAL['w'])
        d.rectangle([16 + sway_x, cy + 1, 25 + sway_x, cy + 5], fill=PAL['a'] if glance else PAL['w'])
        d.rectangle([16 + sway_x, cy + 17, 19 + sway_x, cy + 18], fill=PAL['a'])

    # Articulated swinging free arm (opposite phase to stride!) + umbrella-holding arm!
    arm_sw = 0 if glance else int(round(3.4 * stride))
    d.line([(26 + sway_x, cy + 5), (29 + sway_x + (arm_sw // 2), cy + 16 + arm_sw)], fill=PAL[c_lo], width=4)
    d.ellipse([27 + sway_x + (arm_sw // 2), cy + 15 + arm_sw, 31 + sway_x + (arm_sw // 2), cy + 19 + arm_sw], fill=PAL['d'])
    d.rounded_rectangle([12 + sway_x, cy + 4, 17 + sway_x, cy + 16], radius=2, fill=PAL[c_hi])
    if not back_view:
        d.ellipse([19 + sway_x, cy - 2, 23 + sway_x, cy + 2], fill=PAL['h'])

    # 3. Adult head & neck tucked neatly beneath umbrella canopy (`y=20..32`)
    hy = 20 + bob
    d.rectangle([19 + sway_x, hy + 10, 23 + sway_x, hy + 13], fill=PAL['d'])
    d.ellipse([16 + sway_x, hy, 26 + sway_x, hy + 11], fill=PAL['M'])
    d.ellipse([16 + sway_x, hy, 25 + sway_x, hy + 10], fill=PAL['m'])
    if not back_view:
        # Warm lantern-lit face peeking toward alley / glancing left toward ramen shop!
        fx0 = 15 + sway_x if glance else 16 + sway_x
        d.ellipse([fx0, hy + 4, fx0 + 6, hy + 10], fill=PAL['h'])
        d.point((fx0 + 1, hy + 6), fill=PAL['k'])
        if glance:
            d.line([(fx0, hy + 5), (fx0, hy + 9)], fill=PAL['a'], width=1)
    else:
        # Clean back of hair + subtle collar rim catch
        d.arc([16 + sway_x, hy + 1, 24 + sway_x, hy + 8], 190, 270, fill=PAL['a'], width=1)

    # 4. Umbrella metal handle shaft (tilts gently with wind/glance!)
    ux_top = 21 + sway_x + umb_tilt
    d.line([(ux_top, 16 + bob), (21 + sway_x, cy + 2)], fill=PAL['s'], width=1)

    # 5. Curved Ribbed Japanese Rain Umbrella Canopy (40px wide, subtle tilt & warm left lantern catch!)
    uy = 2 + bob - (1 if glance else 0)
    ux_c = 21 + sway_x + umb_tilt
    u_x0 = max(1, ux_c - 19)
    u_x1 = min(w - 2, ux_c + 19)
    d.rectangle([ux_c - 1, uy - 1, ux_c, uy + 1], fill=PAL['s'])
    d.pieslice([u_x0, uy + 1, u_x1, uy + 28], 180, 360, fill=PAL[u_lo])
    d.pieslice([u_x0 + 1, uy + 1, min(w - 2, ux_c + 13), uy + 26], 180, 305, fill=PAL[u_hi])
    d.arc([u_x0 + 1, uy + 2, min(w - 2, ux_c + 15), uy + 26], 185, 255, fill=PAL['a'], width=2)
    for rx_off in (-13, -6, 0, 6, 13):
        d.line([(ux_c, uy + 2), (max(1, min(w - 2, ux_c + rx_off)), uy + 14)], fill=PAL['k'], width=1)
    d.arc([u_x0, uy + 1, u_x1, uy + 28], 180, 360, fill=PAL['k'], width=1)
    d.line([(u_x0, uy + 14), (u_x1, uy + 14)], fill=PAL['k'], width=1)

    return add_outline(im, PAL['k'])


def make_scooter_sprite(phase=0):
    """True-scale 44x40 Ramen Delivery Scooter with helmeted rider & red okamocha delivery box."""
    im = Image.new('RGBA', (44, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Wheels
    for wx in (11, 33):
        d.ellipse([wx - 5, 28, wx + 5, 38], fill=PAL['M'])
        d.ellipse([wx - 3, 30, wx + 3, 36], fill=PAL['s'])
        if phase == 0:
            d.line([(wx - 2, 33), (wx + 2, 33)], fill=PAL['k'], width=1)
        else:
            d.line([(wx, 31), (wx, 35)], fill=PAL['k'], width=1)
    # Cyan vintage Honda Cub / scooter body & leg shield
    d.polygon([(9, 24), (27, 24), (35, 16), (38, 28), (10, 31)], fill=PAL['C'])
    d.polygon([(11, 24), (26, 24), (33, 17), (35, 24), (12, 27)], fill=PAL['c'])
    # Glowing headlight beam lens on right front
    d.ellipse([34, 15, 39, 20], fill=PAL['t'] if phase == 0 else PAL['y'])
    # Red metal ramen delivery box on rear rack
    d.rounded_rectangle([3, 14, 15, 25], radius=2, fill=PAL['R'])
    d.rectangle([4, 15, 13, 22], fill=PAL['r'])
    d.rectangle([6, 17, 11, 19], fill=PAL['w'])
    # Full-scale helmeted delivery rider leaning slightly forward gripping handlebars!
    d.rounded_rectangle([15, 12, 26, 26], radius=3, fill=PAL['G'])
    d.rounded_rectangle([16, 12, 24, 24], radius=3, fill=PAL['g'])
    d.line([(23, 15), (32, 16)], fill=PAL['g'], width=3)  # arms to handlebar
    d.rounded_rectangle([18, 22, 28, 30], radius=2, fill=PAL['n'])  # knees
    # White delivery helmet + visor
    d.ellipse([18, 2, 28, 12], fill=PAL['s'])
    d.ellipse([19, 2, 27, 10], fill=PAL['w'])
    d.rectangle([23, 6, 28, 9], fill=PAL['h'])
    return add_outline(im, PAL['k'])


def build_sprites():
    sprites = {}

    # 1. TRUE-SCALE Ramen Master (28x42)
    sprites['chef_0'] = make_chef_sprite(0)
    sprites['chef_1'] = make_chef_sprite(1)
    sprites['chef_2'] = make_chef_sprite(2)

    # 2. TRUE-SCALE Seated Counter Customer (28x74)
    sprites['cust_0'] = make_customer_sprite(False)
    sprites['cust_1'] = make_customer_sprite(True)

    # 3. TRUE-SCALE Rain Umbrella Pedestrians (42x92, 4 colors x 8-frame FRONT + 8-frame BACK + Ramen-Glance pose!)
    for wname, u_hi, u_lo, c_hi, c_lo in (
        ('walk_red', 'r', 'R', 'b', 'n'),
        ('walk_yel', 'y', 'Y', 'g', 'G'),
        ('walk_cyn', 'c', 'C', 'p', 'P'),
        ('walk_clr', 'u', 'U', 'b', 'n'),
    ):
        for f in range(8):
            sprites[f'{wname}_f_{f}'] = make_walker_sprite(u_hi, u_lo, c_hi, c_lo, f, back_view=False)
            sprites[f'{wname}_b_{f}'] = make_walker_sprite(u_hi, u_lo, c_hi, c_lo, f, back_view=True)
        sprites[f'{wname}_glance'] = make_walker_sprite(u_hi, u_lo, c_hi, c_lo, 0, back_view=False, glance=True)

    # 4. Petite Calico Alley Cat (14x11 — ~1/7 human height!)
    sprites['cat_0'] = kit.make_pixel_sprite([
        '..kk..kk......',
        '.kwwkkwwk.....',
        '.kwooowwk.....',
        '.kwkwwkwk....k',
        '..kwwwwk.....k',
        '.kwwwokwk...k.',
        '.kwwookwwk.k..',
        '.kwwwwwwwkk...',
        '.kwwwwwwwwk...',
        '..kkk..kkk....',
        '..............',
    ], PAL)
    sprites['cat_1'] = kit.make_pixel_sprite([
        '..kk..kk....k.',
        '.kwwkkwwk...k.',
        '.kwooowwk...k.',
        '.kwkwwkwk..k..',
        '..kwwwwk...k..',
        '.kwwwokwk.k...',
        '.kwwookwwkk...',
        '.kwwwwwwwwk...',
        '.kwwwwwwwwk...',
        '..kkk..kkk....',
        '..............',
    ], PAL)
    sprites['cat_jump'] = kit.make_pixel_sprite([
        '.kk..kk.......',
        'kwwkkwwk......',
        'kwooowwk......',
        'kwkwwkwk......',
        '.kwwwokwk.....',
        '..kwwookwkk...',
        '.kwwwwk..kdk..',
        '.kwwk.....kdk.',
        '.kkk.......kk.',
        '..............',
        '..............',
    ], PAL)

    # 5. True-Scale Delivery Scooter (44x40)
    sprites['scooter_0'] = make_scooter_sprite(0)
    sprites['scooter_1'] = make_scooter_sprite(1)

    # 6. Perched Power-Line Crow (2 frames)
    sprites['crow_0'] = kit.make_pixel_sprite([
        '...kkk..',
        '..kknky.',
        '.kknnnk.',
        'kknnnnk.',
        '.kkkkk..',
        '...k.k..',
    ], PAL)
    sprites['crow_1'] = kit.make_pixel_sprite([
        '.kk.kkk.',
        'knkkknky',
        '.kknnnk.',
        '..knnnk.',
        '..kkkk..',
        '...k.k..',
    ], PAL)

    return sprites


def build_atlas():
    if not PLATE_PATH.exists():
        raise FileNotFoundError(f'Missing Hi-Bit master plate: {PLATE_PATH}')
    base_rgb = Image.open(PLATE_PATH).convert('RGB')
    phases = kit.bake_four_phases(
        base_rgb, profile='ramen', sky_y_max=0,
        emissive_mode='warm_and_neon', n_colors=96,
    )
    occluders = build_occluders(phases)
    sprites = build_sprites()
    atlas, frames = kit.pack_atlas_and_sprites(phases, sprites, occluders=occluders, sprite_band_h=420)
    return atlas, frames, phases['night']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--manifest', action='store_true')
    args = parser.parse_args()

    atlas, frames, night_plate = build_atlas()
    thumb = night_plate.convert('RGB').crop((0, 48, VIEW[0], 226))
    res = kit.write_hibit_scene(args.out, NAME, atlas, frames, thumb, with_manifest=args.manifest)
    print(json.dumps(res))


if __name__ == '__main__':
    main()
