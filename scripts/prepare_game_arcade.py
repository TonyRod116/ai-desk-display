"""Prepare the tablet's real-time PIXEL ARCADE 16-bit Hi-Bit pixel-art scene (`game-arcade.js`), offline.

Pass 4 — Physically Accurate Seated Back-View Gamers (ZERO legs covering the front of the red stools!):
  - Packs 4 true hue-shifted Day/Dawn/Dusk/Night plates (`267x427`).
  - Extracts pixel-exact foreground occluders:
      * `occ_window_night/day`: exact dark back-window mullions & hanging banners so the passing glowing Tokyo
        bullet train & falling window rain glide cleanly BEHIND the real dark frames!
      * `occ_cabs_night/day`: exact top silhouettes of the 3 foreground Sega Astro-City candy cabinets (`y=148..228`)
        so our TRUE-SCALE `16x44` Strolling Arcade Visitor walks naturally BEHIND the cabinets past the 58px vending machine!
  - Packs TRUE-SCALE 16-bit 1994 Akihabara gamer sprites viewed accurately from behind sitting ON TOP of the red
    round vinyl stools (`y=245..249`), facing forward into the cabinets:
      * Seated 90s Gamers (`26x45` — hips & seated jeans rest cleanly ON TOP of the red vinyl cushions at y=244..249
        with ZERO legs hanging in front of the red stools! Thighs angle forward toward the cabinets, shoulders hunch
        naturally onto the y=215 joysticks & buttons, head top sits right at y=204 leaving 96% of the CRT screens clear!).
      * Strolling Background Visitor (`16x44`, 4 fluid stride frames — ~76% of the 58px Japanese drink vending machine!).
      * Mechanical UFO Catcher Claw (open & gripping plushie), Glowing Tokyo Commuter Train.
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import hibit_pixel_kit as kit  # noqa: E402

NAME = 'arcade'
VIEW = kit.VIEW
PLATE_PATH = ROOT / 'token_tv' / 'assets' / 'scenes' / 'arcade_plate.png'

PAL = {
    'k': (26, 20, 44, 255),      # soft retro arcade-plum ink outline (melts cleanly into Akihabara neon!)
    'w': (228, 232, 246, 255),   # arcade-lit cool cream-white sleeves
    's': (158, 170, 198, 255),   # shaded white sleeve / headphones band
    'd': (74, 82, 112, 255),
    'h': (228, 182, 150, 255),   # warm skin
    'H': (176, 128, 102, 255),   # shaded skin
    'r': (212, 62, 78, 255),     # varsity red jacket / backwards cap
    'R': (136, 30, 52, 255),     # shaded crimson
    'o': (254, 178, 106, 255),   # coral CRT rim-light on Claude gamer!
    'c': (64, 192, 226, 255),    # atmospheric arcade-lit teal jacket / headphone cups
    'C': (36, 114, 158, 255),
    'e': (76, 228, 162, 255),    # mint emerald CRT rim-light on Gemini gamer!
    'E': (32, 128, 96, 255),
    'g': (48, 68, 114, 255),     # dark cobalt hoodie body
    'G': (28, 42, 76, 255),      # shaded cobalt
    'y': (248, 208, 76, 255),    # gold emblem / train lights
    'p': (228, 102, 198, 255),   # pink plushie
    'n': (44, 56, 98, 255),      # denim jeans seated on red cushion
    'N': (26, 34, 66, 255),      # shaded seated jeans + cushion contact fold
    'm': (82, 52, 44, 255),      # warm brown hair
    'b': (42, 34, 58, 255),      # spiky dark hair
}


def add_outline(im, outline_rgba):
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


def build_occluders(phases):
    """Extract window mullions occluder (behind bullet train) and 3 candy cabinets occluder (in front of visitor!)."""
    m_win = Image.new('L', VIEW, 0)
    dw = ImageDraw.Draw(m_win)
    for mx0, mx1 in ((42, 50), (88, 94), (130, 136), (172, 178), (214, 222)):
        dw.rectangle([mx0, 66, mx1, 122], fill=255)
    dw.rectangle([42, 64, 222, 70], fill=255)
    dw.rectangle([42, 118, 222, 124], fill=255)

    m_cab = Image.new('L', VIEW, 0)
    dc = ImageDraw.Draw(m_cab)
    dc.rounded_rectangle([52, 148, 106, 228], radius=6, fill=255)
    dc.rounded_rectangle([107, 148, 160, 228], radius=6, fill=255)
    dc.rounded_rectangle([161, 148, 214, 228], radius=6, fill=255)

    return {
        'occ_window_night': kit.extract_occluder_crop(phases['night'], m_win),
        'occ_window_day':   kit.extract_occluder_crop(phases['day'], m_win),
        'occ_cabs_night':   kit.extract_occluder_crop(phases['night'], m_cab),
        'occ_cabs_day':     kit.extract_occluder_crop(phases['day'], m_cab),
    }


def make_seated_gamer(style='claude', pose='mash_r'):
    """Build a physically accurate 26x45 back-view 90s seated arcade teen.

    Anchored so bottom row (`y=44` -> scene `y=249`) rests cleanly ON TOP of the red vinyl stool cushion
    (`y=245..249`), leaving 100% of the red stool's front ribbed rim, chrome post & base completely clear!
    Thighs angle forward toward the arcade cabinet — ZERO legs dangling over the front of the stool!
    """
    w, h = 26, 45
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    is_claude = (style == 'claude')
    body_hi = PAL['r'] if is_claude else PAL['g']
    body_lo = PAL['R'] if is_claude else PAL['G']
    slv_hi  = PAL['w'] if is_claude else PAL['g']
    slv_lo  = PAL['s'] if is_claude else PAL['G']
    rim     = PAL['o'] if is_claude else PAL['e']
    trim    = PAL['w'] if is_claude else PAL['e']

    # 1. Animated arms reaching FORWARD onto the arcade joystick deck (or raised in victory!)
    if pose == 'win':
        # Both arms pumped high in victory celebration!
        d.line([(6, 17), (3, 10), (3, 5)], fill=slv_hi, width=4)
        d.line([(19, 17), (22, 10), (22, 5)], fill=slv_hi, width=4)
        d.ellipse([1, 2, 5, 6], fill=PAL['h'])
        d.ellipse([20, 2, 24, 6], fill=PAL['h'])
    elif pose == 'mash_l':
        # Left elbow leaning slightly up/forward working joystick, right hand mashing buttons!
        d.polygon([(5, 16), (9, 16), (6, 25), (2, 22)], fill=slv_lo)
        d.polygon([(5, 16), (8, 16), (5, 22), (2, 20)], fill=slv_hi)
        d.ellipse([2, 13, 6, 17], fill=PAL['h'])
        d.polygon([(17, 17), (21, 17), (24, 24), (20, 26)], fill=slv_lo)
        d.polygon([(18, 17), (21, 17), (23, 22), (20, 23)], fill=slv_hi)
        d.ellipse([20, 15, 24, 19], fill=PAL['h'])
    else:
        # Opposite button-mashing beat!
        d.polygon([(5, 17), (9, 17), (5, 26), (2, 24)], fill=slv_lo)
        d.polygon([(5, 17), (8, 17), (5, 23), (2, 22)], fill=slv_hi)
        d.ellipse([2, 15, 6, 19], fill=PAL['h'])
        d.polygon([(17, 16), (21, 16), (24, 22), (20, 25)], fill=slv_lo)
        d.polygon([(18, 16), (21, 16), (23, 20), (20, 22)], fill=slv_hi)
        d.ellipse([20, 13, 24, 17], fill=PAL['h'])

    # 2. Seated denim hips resting SQUARELY ON TOP of the red vinyl cushion (`y=36..43`, curved cleanly!)
    #    Subtle foreshortened thigh curves at far left/right angling forward toward cabinet, ZERO downward shins!
    d.rounded_rectangle([4, 36, 21, 43], radius=3, fill=PAL['N'])
    d.rounded_rectangle([5, 36, 20, 41], radius=2, fill=PAL['n'])
    # Subtle rear pocket seams & center hip contour so the seated back silhouette reads instantly!
    d.line([(12, 37), (12, 42)], fill=PAL['N'], width=1)
    d.line([(13, 37), (13, 42)], fill=PAL['N'], width=1)
    d.rectangle([7, 38, 10, 40], fill=PAL['N'])
    d.rectangle([15, 38, 18, 40], fill=PAL['N'])
    # Clean curved base hem (leaves red cushion sides & entire front chrome rim 100% uncovered!)

    # 3. Broad 90s Teen Jacket / Hoodie Back (hunched forward playing, `y=15..37`)
    d.polygon([
        (6, 15), (19, 15),
        (21, 21), (19, 36),
        (6, 36), (4, 21),
    ], fill=body_lo)
    d.polygon([
        (7, 15), (18, 15),
        (19, 21), (17, 34),
        (8, 34), (6, 21),
    ], fill=body_hi)
    # Bright CRT glow rim-light across upper shoulders & collar!
    d.line([(7, 15), (18, 15)], fill=rim, width=2)
    # Jacket details: varsity V-emblem & ribbed waistband OR hoodie draped hood & mint stripe
    if is_claude:
        # Varsity cream/gold back patch & ribbed cuff waist
        d.rectangle([10, 21, 15, 25], fill=PAL['w'])
        d.rectangle([11, 22, 14, 24], fill=PAL['y'])
        d.rectangle([6, 34, 19, 36], fill=trim)
        d.rectangle([7, 35, 18, 35], fill=PAL['R'])
    else:
        # Draped 90s hoodie hood resting across upper back + mint hem trim
        d.polygon([(8, 15), (17, 15), (16, 22), (9, 22)], fill=PAL['G'])
        d.line([(9, 16), (16, 16)], fill=PAL['e'], width=1)
        d.rectangle([11, 24, 14, 27], fill=PAL['e'])
        d.rectangle([6, 34, 19, 36], fill=trim)

    # 4. Neck & Head viewed from behind (`y=2..15`, crisp cap OR 90s stereo headphones!)
    d.rectangle([10, 12, 15, 16], fill=PAL['H'])
    d.rectangle([11, 12, 14, 15], fill=PAL['h'])
    if is_claude:
        # Backwards red varsity baseball cap + brown hair peek + CRT coral crown rim
        d.ellipse([7, 2, 18, 13], fill=PAL['R'])
        d.ellipse([8, 2, 17, 11], fill=PAL['r'])
        d.arc([8, 2, 17, 9], 195, 345, fill=rim, width=1)
        # Backwards cap snapback strap & dark brown hair below
        d.rectangle([8, 9, 17, 12], fill=PAL['m'])
        d.rectangle([10, 8, 15, 9], fill=PAL['w'])
        d.rectangle([9, 10, 16, 11], fill=PAL['R'])  # backwards brim edge
    else:
        # Spiky dark 90s Akihabara hair + cyan/silver stereo over-ear headphones!
        d.ellipse([7, 2, 18, 13], fill=PAL['b'])
        d.arc([8, 2, 17, 9], 195, 345, fill=rim, width=1)
        # Stereo headphone arch + cyan glowing earcups on sides
        d.arc([6, 2, 19, 13], 185, 355, fill=PAL['s'], width=1)
        d.rectangle([6, 6, 8, 11], fill=PAL['c'])
        d.rectangle([17, 6, 19, 11], fill=PAL['c'])
        d.point((7, 7), fill=PAL['e'])
        d.point((18, 7), fill=PAL['e'])

    return add_outline(im, PAL['k'])


def make_visitor_sprite(stride=0):
    """True-scale 16x44 background arcade visitor (~76% of the 58px Japanese drink vending machine!)."""
    w, h = 16, 44
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bob = -1 if stride in (1, 3) else 0

    # Legs (clipped naturally behind foreground candy cabinets by occ_cabs!)
    if stride == 0:
        legs = [((6, 28), (4, 41)), ((9, 28), (11, 41))]
    elif stride == 2:
        legs = [((6, 28), (11, 41)), ((9, 28), (4, 41))]
    else:
        legs = [((6, 28), (6, 41)), ((9, 28), (9, 41))]
    for (x0, y0), (x1, y1) in legs:
        d.line([(x0, y0 + bob), (x1, y1)], fill=PAL['n'], width=3)
        d.rectangle([x1 - 1, y1, x1 + 2, y1 + 1], fill=PAL['s'])

    # Teal/cyan 90s bomber jacket
    d.rounded_rectangle([3, 13 + bob, 12, 29 + bob], radius=2, fill=PAL['C'])
    d.rounded_rectangle([4, 13 + bob, 10, 27 + bob], radius=2, fill=PAL['c'])
    d.rectangle([4, 27 + bob, 11, 28 + bob], fill=PAL['s'])

    # Head & hair
    d.ellipse([4, 2 + bob, 11, 11 + bob], fill=PAL['m'])
    d.ellipse([5, 5 + bob, 11, 11 + bob], fill=PAL['h'])
    d.point((9, 7 + bob), fill=PAL['k'])

    return add_outline(im, PAL['k'])


def build_sprites():
    sprites = {}

    # 1. TRUE-PERSPECTIVE Seated 90s Gamers (26x45 — resting ON TOP of red stools, ZERO legs over stools!)
    sprites['gamer_b_0'] = make_seated_gamer('claude', 'mash_r')
    sprites['gamer_b_1'] = make_seated_gamer('claude', 'mash_l')
    sprites['gamer_b_win'] = make_seated_gamer('claude', 'win')

    sprites['gamer_a_0'] = make_seated_gamer('gemini', 'mash_r')
    sprites['gamer_a_1'] = make_seated_gamer('gemini', 'mash_l')
    sprites['gamer_a_win'] = make_seated_gamer('gemini', 'win')

    # 2. TRUE-SCALE Background Arcade Visitor (16x44 — ~76% of the 58px drink vending machine!)
    for f in range(4):
        sprites[f'visitor_{f}'] = make_visitor_sprite(f)

    # 3. Mechanical UFO Catcher Claw & Glowing Tokyo Commuter Train
    sprites['claw_open'] = kit.make_pixel_sprite([
        '..kk..',
        '.kssk.',
        'ks..sk',
        'k....k',
    ], PAL)
    sprites['claw_grab'] = kit.make_pixel_sprite([
        '..kk..',
        '.kssk.',
        'ksppsk',
        '.kppk.',
    ], PAL)
    sprites['train'] = kit.make_pixel_sprite([
        '.kkkkkkkkkkkkkkkkkkkkkkkk.',
        'kssyykssyykssyykssyykssyyk',
        'kcccccccccccccccccccccccck',
        '.kkkkkkkkkkkkkkkkkkkkkkkk.',
    ], PAL)

    return sprites


def build_atlas():
    if not PLATE_PATH.exists():
        raise FileNotFoundError(f'Missing Hi-Bit master plate: {PLATE_PATH}')
    base_rgb = Image.open(PLATE_PATH).convert('RGB')
    phases = kit.bake_four_phases(
        base_rgb, profile='interior_arcade', sky_y_max=0,
        emissive_mode='warm_and_neon', n_colors=96,
    )
    occluders = build_occluders(phases)
    sprites = build_sprites()
    atlas, frames = kit.pack_atlas_and_sprites(phases, sprites, occluders=occluders, sprite_band_h=180)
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
