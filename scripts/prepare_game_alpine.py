"""Prepare the tablet's real-time ALPINE PEAK 16-bit Hi-Bit pixel-art scene (`game-alpine.js`), offline.

Studio Pass 1 — Full Depth Occluders + True Architectural Proportions:
  - Packs 4 true hue-shifted Day/Dawn/Dusk/Night plates (`267x427`).
  - Extracts pixel-exact Matterhorn + Alpine mountain silhouette occluders (`occ_peaks_night/day`) via top-down
    flood-fill so stars, crescent moon, silky aurora, drifting clouds & golden eagle glide BEHIND the jagged peak!
  - Extracts `occ_station_night/day` (front wall of red Swiss gondola terminal) so gondolas glide INSIDE the doorway!
  - Packs TRUE-SCALE 16-bit alpine sprites matched to the 16px chalet doors & 16px gondola portal:
      * Slender bundled-up Lantern Hiker (`9x15`, 4-frame walk stride with warm amber coat rim-light).
      * True-scale St. Bernard Rescue Dog (`10x6`, 3-frame bounding trot — ~40% hiker height!).
      * Graceful Carving Skiers & Snowboarder (`8x12`, 4 poses including jump grab & snow-poof tumble!).
      * Swiss Red Aerial Gondola (`14x15`, day icy glass + night glowing warm cabin with passenger silhouettes!).
      * Tracked Snow Groomer (`16x9`, 2 frames), Golden Eagle (`14x6`, 2 frames), Cumulus Clouds & Transparent Moon.
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import hibit_pixel_kit as kit  # noqa: E402

NAME = 'alpine'
VIEW = kit.VIEW
PLATE_PATH = ROOT / 'token_tv' / 'assets' / 'scenes' / 'alpine_plate.png'

PAL = {
    'k': (14, 18, 32, 255),
    'w': (246, 250, 255, 255),
    's': (184, 206, 228, 255),
    'r': (224, 52, 58, 255),     # Swiss red gondola / ski parka
    'R': (146, 26, 36, 255),
    'g': (255, 214, 96, 255),    # warm lit cabin window / lantern bounce
    'a': (244, 146, 48, 255),    # amber beacon / warm jacket rim
    'c': (148, 224, 252, 255),   # icy blue glass / goggles
    'b': (44, 118, 198, 255),    # cobalt ski suit / parka
    'B': (28, 74, 134, 255),
    'e': (58, 186, 128, 255),    # emerald snowboard suit
    'm': (146, 90, 52, 255),     # St. Bernard brown / timber
    'M': (92, 54, 32, 255),
    'd': (58, 70, 92, 255),      # dark steel / skis
    'y': (255, 232, 134, 255),   # bright gold / moon
}


def build_occluders(base_rgb, phases):
    """Extract exact Matterhorn peak sky-silhouette occluder + gondola station front portal occluder."""
    def is_alpine_sky(x, y, r, g, b):
        luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        # Strict twilight indigo sky match so solid dark Matterhorn summit rock NEVER leaks aurora!
        return b > r + 18 and b > g + 6 and r < 126 and luma < 0.48

    peak_mask = kit.make_sky_silhouette_occluder(base_rgb, y_limit=142, sky_predicate=is_alpine_sky)

    # Gondola station front-right facade (x=218..260, y=104..136) so cable car enters the doorway!
    st_mask = Image.new('L', VIEW, 0)
    ds = ImageDraw.Draw(st_mask)
    ds.rectangle([218, 104, 260, 136], fill=255)

    return {
        'occ_peaks_night':   kit.extract_occluder_crop(phases['night'], peak_mask),
        'occ_peaks_day':     kit.extract_occluder_crop(phases['day'], peak_mask),
        'occ_station_night': kit.extract_occluder_crop(phases['night'], st_mask),
        'occ_station_day':   kit.extract_occluder_crop(phases['day'], st_mask),
    }


def build_sprites():
    sprites = {}

    # 1. Iconic Swiss Red Aerial Gondola Cabins (14x15 — matches 16px station doorway with tiny passenger silhouettes!)
    def make_gondola(win_hi, win_lo):
        return kit.make_pixel_sprite([
            '......kk......',
            '......kd......',
            '.....kddk.....',
            '......kk......',
            '..kkkkkkkkkk..',
            '.krrrrrrrrrrk.',
            '.kr' + win_hi * 2 + 'dr' + win_lo * 2 + 'r' + win_hi * 2 + 'k.',
            '.kr' + win_hi + 'd' + win_hi + 'r' + win_hi + 'd' + 'r' + win_hi * 2 + 'k.',
            '.kr' + win_lo * 2 + 'dr' + win_hi * 2 + 'r' + win_lo * 2 + 'k.',
            '.kwwwwwwwwwwk.',
            '.krRrrrrrrRrk.',
            '.kRRRRRRRRRRk.',
            '..kkkkkkkkkk..',
        ], PAL)

    sprites['gondola_day'] = make_gondola('c', 's')
    sprites['gondola_night'] = make_gondola('y', 'g')

    # 2. TRUE-SCALE Slender Carving Skiers & Snowboarder (8x12 — graceful proportions matching pine trees & chalets!)
    sprites['skier_r'] = kit.make_pixel_sprite([
        '...kkk..',
        '..kwwwk.',
        '..kwgwk.',
        '..krrrk.',
        '.krRrrrk',
        '..krrrk.',
        '..kdddk.',
        '..kdkdk.',
        '.kdk.kdk',
        'kddddddk',
        '.kkkkkkk',
    ], PAL)
    sprites['skier_l'] = kit.make_pixel_sprite([
        '..kkk...',
        '.kwwwk..',
        '.kgwwk..',
        '.kbbbk..',
        'kbbbBbk.',
        '.kbbbk..',
        '.kdddk..',
        '.kdkdk..',
        'kdk.kdk.',
        'kddddddk',
        'kkkkkkk.',
    ], PAL)
    sprites['skier_jump'] = kit.make_pixel_sprite([
        'k.kkk.k.',
        '.kwwwk..',
        '..kgwk..',
        '.kaaaak.',
        'kddaddkk',
        'kdk..kdk',
        'kk....kk',
    ], PAL)
    sprites['skier_tumble'] = kit.make_pixel_sprite([
        '..k..k..',
        '.kwkkwk.',
        'krrwwrrk',
        '.kddddk.',
        'kww..wwk',
    ], PAL)
    sprites['boarder_0'] = kit.make_pixel_sprite([
        '...kkk..',
        '..kwwwk.',
        '..kceck.',
        '.keeeeek',
        '..keeek.',
        '..kdddk.',
        '..kdkdk.',
        '.kdk.kdk',
        'krrddrrk',
        '.kkkkkkk',
    ], PAL)

    # 3. TRUE-SCALE Slender Lantern Hiker (9x15 — accurately matches 16px foreground chalet door!)
    def make_hiker(stride):
        legs = ['..kdkdk..', '..kdkdk..', '.kdk.kdk.', '.kk...kk.'] if stride in (0, 2) else ['...kdk...', '...kdk...', '..kdkdk..', '..kk.kk..']
        lan = ['..kbbak.y', '.kbbBakgy', '..kbbak.y'] if stride % 2 == 0 else ['..kbbak.g', '.kbbBakyg', '..kbbak.g']
        return kit.make_pixel_sprite([
            '..kkkk...',
            '.krrrrk..',
            '.kwwwwk..',
            '..kwwk...',
            '.kkbbkk..',
            lan[0],
            lan[1],
            lan[2],
            '..kbbbk..',
            '..kdddk..',
            *legs,
        ], PAL)

    for f in range(4):
        sprites[f'hiker_{f}'] = make_hiker(f)

    # 4. TRUE-SCALE St. Bernard Rescue Dog (10x6 — realistically ~40% of the 15px hiker's height!)
    sprites['dog_0'] = kit.make_pixel_sprite([
        '......kkk.',
        'k....kmwmk',
        '.k.kkmgmmk',
        '..kmwwwwmk',
        '..kwk..kwk',
        '..kk....kk',
    ], PAL)
    sprites['dog_1'] = kit.make_pixel_sprite([
        '......kkk.',
        '.k...kmwmk',
        '..kkmggmmk',
        '..kmwwwwmk',
        '...kwkkwk.',
        '...kk..kk.',
    ], PAL)
    sprites['dog_2'] = kit.make_pixel_sprite([
        '.....kkk..',
        'k...kmwmk.',
        '.k.kmmgmmk',
        '..kmwwwwk.',
        '.kwk...kwk',
        '.kk.....kk',
    ], PAL)

    # 5. Tracked Alpine Snow Groomer (16x9)
    sprites['groomer_0'] = kit.make_pixel_sprite([
        '.....aa.......',
        '...kkkkkk.....',
        '..krccccrk....',
        '.krrrrrrrrk...',
        'krrRRRRrrrrky.',
        '.kdddddddddk..',
        '.kdwdwdwdwdk..',
        '..kkkkkkkkk...',
    ], PAL)
    sprites['groomer_1'] = kit.make_pixel_sprite([
        '.....yy.......',
        '...kkkkkk.....',
        '..krccccrk....',
        '.krrrrrrrrk...',
        'krrRRRRrrrrkw.',
        '.kdddddddddk..',
        '.kwdwdwdwdwk..',
        '..kkkkkkkkk...',
    ], PAL)

    # 6. Soaring Golden Eagle (2 crisp flap frames)
    sprites['eagle_0'] = kit.make_pixel_sprite([
        'kk..........kk',
        '.kMMk....kMMk.',
        '..kMMkkkkMMk..',
        '...kmmMMmmk...',
        '.....kMky.....',
        '......kk......',
    ], PAL)
    sprites['eagle_1'] = kit.make_pixel_sprite([
        '..............',
        '....kkkkkk....',
        '..kkmmMMmmkk..',
        '.kMMkMkykMMk..',
        'kk........kk..',
    ], PAL)

    # 7. Crisp 16-bit Pixel Cumulus Clouds + Transparent Crescent Moon
    for key, cw, ch, puffs in (
        ('cloud_a', 42, 14, ((6, 6, 16, 13), (12, 2, 26, 13), (22, 4, 35, 13), (30, 7, 40, 13))),
        ('cloud_b', 30, 11, ((4, 4, 13, 10), (10, 1, 21, 10), (18, 4, 27, 10))),
    ):
        cl = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        d = ImageDraw.Draw(cl, 'RGBA')
        for x0, y0, x1, y1 in puffs:
            d.ellipse((x0, y0 + 2, x1, min(ch - 1, y1)), fill=(166, 196, 232, 200))
        for x0, y0, x1, y1 in puffs:
            d.ellipse((x0, y0, x1, max(y0 + 3, y1 - 3)), fill=(246, 251, 255, 225))
        sprites[key] = cl

    sprites['moon'] = kit.make_pixel_sprite([
        '...yyy..',
        '..yyww..',
        '.yyw....',
        'yyw.....',
        'yyw.....',
        'yyw.....',
        '.yyw....',
        '..yyww..',
        '...yyy..',
    ], PAL)

    return sprites


def build_atlas():
    if not PLATE_PATH.exists():
        raise FileNotFoundError(f'Missing Hi-Bit master plate: {PLATE_PATH}')
    base_rgb = Image.open(PLATE_PATH).convert('RGB')
    phases = kit.bake_four_phases(
        base_rgb, profile='alpine', sky_y_max=145,
        emissive_mode='warm_only', n_colors=96,
    )
    occluders = build_occluders(base_rgb, phases)
    sprites = build_sprites()
    atlas, frames = kit.pack_atlas_and_sprites(phases, sprites, occluders=occluders, sprite_band_h=120)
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
