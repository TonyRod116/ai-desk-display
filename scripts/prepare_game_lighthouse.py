"""Prepare the tablet's real-time STORM LIGHTHOUSE 16-bit Hi-Bit pixel-art scene (`game-lighthouse.js`), offline.

Studio Pass 1 — Full Depth Occluders + True Architectural Proportions:
  - Packs 4 true hue-shifted Day/Dawn/Dusk/Night plates (`267x427`).
  - Extracts pixel-exact foreground lighthouse tower & headland silhouette occluder (`occ_tower_night/day`) +
    foreground coastal sea-stack rock occluder (`occ_rocks_night/day`) so stars, moon, lightning, sweeping golden
    Fresnel beam, and the chugging fishing trawler pass organically BEHIND the stone tower & jagged rocks!
  - Packs TRUE-SCALE 16-bit maritime sprites matched to the 20px boathouse door, 14px pier posts & 30px dories:
      * True-scale Yellow-Slicker Lighthouse Keeper (`10x17`, 4-frame stride + warm swinging brass lantern!).
      * Detailed Fishing Trawler (`24x15`, 2 frames + Morse masthead signal lamp!).
      * Graceful Coastal Seagulls (`9x5`, 3 wingbeat frames), Breaching Whale Fluke (`20x8`), Leaping Dolphins (`12x5`),
        Maritime Storm Clouds & Transparent Crescent Moon.
"""
import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import hibit_pixel_kit as kit  # noqa: E402

NAME = 'lighthouse'
VIEW = kit.VIEW
PLATE_PATH = ROOT / 'token_tv' / 'assets' / 'scenes' / 'lighthouse_plate.png'

PAL = {
    'k': (16, 22, 36, 255),      # soft maritime navy-charcoal outline
    'w': (206, 218, 228, 255),   # sea-mist weathered cream (no stark white sticker!)
    's': (152, 174, 196, 255),
    'd': (78, 98, 124, 255),
    'n': (30, 48, 74, 255),      # whale / dark hull / boots
    'r': (184, 54, 52, 255),     # weathered maritime hull red
    'R': (124, 30, 36, 255),
    'g': (74, 226, 146, 255),    # starboard nav green
    'y': (226, 182, 72, 255),    # weathered maritime ochre-gold oilskin
    'a': (166, 114, 42, 255),    # shaded ochre oilskin
    'b': (62, 112, 166, 255),    # dolphin / coastal slate-blue rim
    'c': (140, 204, 232, 255),   # dolphin belly / foam spray
    'm': (98, 66, 46, 255),      # weathered timber hull
}


def build_occluders(base_rgb, phases):
    """Extract lighthouse tower + cliff sky silhouette and foreground left sea-stack rocks."""
    def is_sea_sky(x, y, r, g, b):
        # Keep the glowing lantern room dome & red/white stone tower opaque so stars/clouds/lightning stay behind!
        if x >= 186 and x <= 228 and y >= 4 and y <= 140:
            return False
        luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        if y < 140 and luma > 0.14 and abs(r - g) < 38 and not (r > b + 42 and g < r - 28):
            return True
        return False

    tower_mask = kit.make_sky_silhouette_occluder(base_rgb, y_limit=168, sky_predicate=is_sea_sky)

    # Foreground left sea stack rocks (x=0..46, y=200..264) so trawler & dolphins sail behind rocks!
    rock_mask = Image.new('L', VIEW, 0)
    dr = ImageDraw.Draw(rock_mask)
    dr.polygon([(0, 214), (24, 206), (38, 218), (44, 256), (0, 264)], fill=255)

    return {
        'occ_tower_night': kit.extract_occluder_crop(phases['night'], tower_mask),
        'occ_tower_day':   kit.extract_occluder_crop(phases['day'], tower_mask),
        'occ_rocks_night': kit.extract_occluder_crop(phases['night'], rock_mask),
        'occ_rocks_day':   kit.extract_occluder_crop(phases['day'], rock_mask),
    }


def build_sprites():
    sprites = {}

    # 1. Detailed Wooden Fishing Trawler (24x14 — with rigging, wheelhouse glow & Morse masthead lamp!)
    sprites['trawler_0'] = kit.make_pixel_sprite([
        '............k...........',
        '...........kdk..........',
        '..........kdkdk.........',
        '........kkwwwwk.........',
        '.......kwyyyywwk....k...',
        '......kwwyyyywwwk...k...',
        '..kkkkwwwwwwwwwwwkkkk...',
        '.krrrrrrrrrrrrrrrrrrrk..',
        'kmmmmmmmmmmmmmmmmmmmgg..',
        '.knnnnnnnnnnnnnnnnnnnk..',
        '..ksssssssssssssssskk...',
    ], PAL)
    sprites['trawler_1'] = kit.make_pixel_sprite([
        '...........wyw..........',
        '...........kdk..........',
        '..........kdkdk.........',
        '........kkwwwwk.........',
        '.......kwyyyywwk....k...',
        '......kwwayyawwwk...k...',
        '..kkkkwwwwwwwwwwwkkkk...',
        '.krrrrrrrrrrrrrrrrrrrk..',
        'kmmmmmmmmmmmmmmmmmmmrg..',
        '.knnnnnnnnnnnnnnnnnnnk..',
        '..kwwsssswwwwsssswwkk...',
    ], PAL)

    # 2. TRUE-SCALE Yellow-Slicker Lighthouse Keeper (10x17 — matches 20px boathouse door & 14px rope posts!)
    def make_keeper(stride):
        legs = ['..knk.knk.', '..knk.knk.', '..kdk.kdk.', '..kk...kk.'] if stride in (0, 2) else ['...knnnk..', '...knknk..', '...kdkdk..', '...kk.kk..']
        lan = ['kyyyaak.w.', 'kyyaaykywy', '.kyyyyk.y.'] if stride % 2 == 0 else ['kyyyaak.y.', 'kyyaaykwyw', '.kyyyyk.w.']
        return kit.make_pixel_sprite([
            '..kkkk....',
            '.kyyyyk...',
            'kyyaaaak..',
            '..khhk....'.replace('h', 's'),
            '.kkyykk...',
            lan[0],
            lan[1],
            lan[2],
            '.kyyaak...',
            '.kyyyyk...',
            '.kaaayk...',
            '.knnnnk...',
            *legs,
        ], PAL)

    for f in range(4):
        sprites[f'keeper_{f}'] = make_keeper(f)

    # 3. Graceful Coastal Seagulls (3 wingbeat frames)
    sprites['gull_0'] = kit.make_pixel_sprite([
        'kk.....kk',
        '.kwk.kwk.',
        '..kwwwk..',
        '...ksky..',
    ], PAL)
    sprites['gull_1'] = kit.make_pixel_sprite([
        '.........',
        'kkwkkwkk.',
        '..ksssky.',
        '....kk...',
    ], PAL)
    sprites['gull_2'] = kit.make_pixel_sprite([
        '.........',
        '...kkk...',
        '.kkwwwky.',
        'kwk...kwk',
    ], PAL)

    # 4. Breaching Humpback Whale Fluke + Leaping Silver Dolphin
    sprites['whale_0'] = kit.make_pixel_sprite([
        '..kkk..........kkk..',
        '.knnnkk......kknnnk.',
        'knndnnnkk..kknndnnnk',
        '.kssnnnnnkkknnnnssk.',
        '...kkknnnnnnnnkkk...',
        '......knnnnnnk......',
        '.....kcnnnnnnck.....',
        '...wwkcwnnnnwcww....',
    ], PAL)
    sprites['dolphin_0'] = kit.make_pixel_sprite([
        '....kkkkk...',
        '..kkbbbbbkk.',
        '.kbbbccbbbbk',
        'kbbk...kccbk',
        'kk.......kk.',
    ], PAL)

    # 5. Maritime Storm Clouds + True Transparent Crescent Moon
    for key, cw, ch, puffs in (
        ('cloud_a', 46, 14, ((6, 6, 18, 13), (14, 2, 29, 13), (25, 4, 39, 13), (33, 7, 44, 13))),
        ('cloud_b', 32, 11, ((4, 4, 14, 10), (11, 1, 22, 10), (19, 4, 29, 10))),
    ):
        cl = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
        d = ImageDraw.Draw(cl, 'RGBA')
        for x0, y0, x1, y1 in puffs:
            d.ellipse((x0, y0 + 2, x1, min(ch - 1, y1)), fill=(122, 146, 178, 175))
        for x0, y0, x1, y1 in puffs:
            d.ellipse((x0, y0, x1, max(y0 + 3, y1 - 3)), fill=(214, 228, 244, 195))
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
        base_rgb, profile='lighthouse', sky_y_max=170,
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
    thumb = night_plate.convert('RGB').crop((0, 36, VIEW[0], 214))
    res = kit.write_hibit_scene(args.out, NAME, atlas, frames, thumb, with_manifest=args.manifest)
    print(json.dumps(res))


if __name__ == '__main__':
    main()
