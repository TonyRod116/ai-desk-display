"""Shared Japanese 16-bit Hi-Bit Arcade Diorama pixel-art pipeline for AI Desk Display scenes.

Provides:
  - `snap_master_plate(...)`: crops raw high-res pixel art to native 267x427 with upward framing shift so hero
    landmarks stay cleanly above Maxi's clock/quota dock while extending the dark foreground floor seamlessly
    for full-bleed portrait Picture Mode, then sharpens and quantizes cleanly to a crisp 16-bit palette.
  - `bake_four_phases(...)`: creates true hue-shifted Day / Dawn / Dusk / Night pixel-art plates from a single
    master plate using per-pixel emissive-light detection (glowing windows, lanterns, neon, monitors) and
    optional upper-sky re-grading so daytime lifts naturally without muddy flat tint overlays.
  - `pack_sprites(...)`: renders crisp dark-outlined ASCII pixel-art sprite matrices into the atlas sprite band
    and returns normalized sprite metadata frames compatible with `stage-game.js` (`api.sprite`).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance

VIEW = (267, 427)
W, H = VIEW
GUTTER = 1

# Ordered 4x4 Bayer matrix in [-0.5, 0.5]
BAYER4 = (
    (-0.46875,  0.03125, -0.34375,  0.15625),
    ( 0.28125, -0.21875,  0.40625, -0.09375),
    (-0.28125,  0.21875, -0.40625,  0.09375),
    ( 0.46875, -0.03125,  0.34375, -0.15625),
)


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def _extend_dark_bottom(img, pad_h):
    """Seamlessly extend the bottom dark foreground floor by `pad_h` pixels with mirrored wave-dither fade."""
    if pad_h <= 0:
        return img
    w, h = img.size
    out = Image.new('RGB', (w, h + pad_h))
    out.paste(img, (0, 0))
    src = img.load()
    dst = out.load()
    # Mirror-sample from the bottom 44px strip with a gentle darkening gradient so floor stays rich & clean
    sample_band = min(44, h - 1)
    for dy in range(pad_h):
        t = (dy + 1) / float(pad_h)
        sy = h - 1 - (dy % sample_band)
        darken = 1.0 - 0.32 * t
        for x in range(w):
            # Subtle horizontal shift on mirrored rows avoids obvious vertical reflection columns
            sx = (x + ((dy // 4) * 3)) % w
            r, g, b = src[sx, sy]
            d = BAYER4[(h + dy) & 3][x & 3] * 4.0
            dst[x, h + dy] = (
                int(clamp(r * darken + d, 4, 255)),
                int(clamp(g * darken + d, 6, 255)),
                int(clamp(b * darken + d, 10, 255)),
            )
    return out


def snap_master_plate(src_path, target=VIEW, shift_up=0, n_colors=96, sharpen=1.36, color_boost=1.06):
    """Snap a high-res master pixel-art image onto native 267x427 crisp 16-bit Hi-Bit pixel art."""
    im = Image.open(src_path).convert('RGB')
    w, h = im.size
    tw, th = target
    want_w = round(h * tw / th)
    if want_w <= w:
        left = (w - want_w) // 2
        cropped = im.crop((left, 0, left + want_w, h))
    else:
        want_h = round(w * th / tw)
        cropped = im.crop((0, 0, w, want_h))

    small = cropped.resize(target, Image.Resampling.BOX)
    if shift_up > 0:
        # Trim `shift_up` native rows from top and extend bottom dark foreground smoothly
        trimmed = small.crop((0, shift_up, tw, th))
        small = _extend_dark_bottom(trimmed, shift_up)

    sharp = ImageEnhance.Sharpness(small).enhance(sharpen)
    vivid = ImageEnhance.Color(sharp).enhance(color_boost)
    # Quantize to crisp discrete Hi-Bit palette (zero blurry JPEG smear)
    pal = vivid.quantize(colors=n_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    return pal


def save_indexed_plate(pal_img, dst_path):
    """Save a compact lossless indexed PNG plate (typically 40-90 KB) cleanly into repo assets."""
    dst = Path(dst_path)
    dst.parent.mkdir(parents=True, exist_ok=True)
    pal_img.save(dst, format='PNG', optimize=True)


def _emissive_score(r, g, b, mode='warm_and_neon'):
    """Detect pixels belonging to warm lamps, glowing windows, lanterns, neon tubes, or bright CRT displays."""
    mx = max(r, g, b)
    mn = min(r, g, b)
    sat = (mx - mn) / float(mx + 1)
    luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    # Warm golden/orange/amber emissives (lanterns, cozy lit windows, lamps, fire)
    warm = 0.0
    if r > 128 and r > b + 26 and g > b + 10 and luma > 0.34:
        warm = clamp((r - 122) / 82.0, 0.0, 1.0) * clamp((r - b - 22) / 68.0, 0.0, 1.0)
    if mode == 'warm_only':
        return warm
    # Bright neon cyan / magenta / emerald emissives (arcade neons, monitors, hydroponics, vending machines)
    neon = 0.0
    if mx > 160 and sat > 0.32 and luma > 0.42:
        neon = clamp((mx - 150) / 88.0, 0.0, 1.0) * clamp((sat - 0.28) / 0.42, 0.0, 1.0)
    return max(warm, neon)


def _sky_score(x, y, r, g, b, sky_y_max, profile):
    """Smoothly estimate open sky pixels without ANY rectangular seam cutoffs."""
    if sky_y_max <= 0 or y >= sky_y_max:
        return 0.0
    luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    if profile == 'alpine':
        # Deep indigo/blue twilight sky above Matterhorn (cool blue, low saturation variance, not bright snow/pink)
        if b > r + 14 and b > g + 4 and r < 145 and luma < 0.56:
            return clamp(1.0 - max(0, y - sky_y_max * 0.72) / float(sky_y_max * 0.28), 0.0, 1.0)
    elif profile == 'lighthouse':
        # Smooth radial protection around glowing lighthouse lantern room (207, 42) so glow halo stays warm!
        dx = x - 207.0
        dy = y - 42.0
        dist_lamp = (dx * dx + dy * dy) ** 0.5
        lamp_guard = clamp((dist_lamp - 18.0) / 26.0, 0.0, 1.0)
        if lamp_guard <= 0.01:
            return 0.0
        # Exclude brick red lighthouse stripes (r >> b + 34) and dark navy outline/slate roof (luma < 0.14)
        if luma < 0.14 or (r > b + 40 and g < r - 30):
            return 0.0
        # Smooth upper twilight maritime sky (continuous ramp with ZERO hard luma cutoff step!)
        if b >= r - 12 and abs(r - g) < 32:
            luma_w = clamp((0.64 - luma) / 0.18, 0.0, 1.0)
            y_w = clamp(1.0 - max(0, y - sky_y_max * 0.65) / float(sky_y_max * 0.35), 0.0, 1.0)
            if luma_w > 0.01:
                return lamp_guard * luma_w * y_w
        # Soft amber-peach maritime sunset horizon glow (only on left open sea horizon y=86..165)
        if y > 84 and y < sky_y_max and r > 106 and r < 224 and abs(r - g) < 46 and b > 60 and b < 170:
            cliff_fade = clamp((136.0 - x) / 38.0, 0.0, 1.0)
            y_w = clamp(1.0 - max(0, y - sky_y_max * 0.78) / float(sky_y_max * 0.22), 0.0, 1.0)
            return lamp_guard * cliff_fade * y_w
    elif profile == 'ramen':
        if b >= r + 4 and luma < 0.48:
            return clamp(1.0 - (y / float(sky_y_max)) * 0.45, 0.0, 1.0)
    return 0.0


def grade_phase(base_rgb, phase, profile='outdoor', sky_y_max=0, emissive_mode='warm_and_neon', n_colors=96):
    """Create a crisp hue-shifted Hi-Bit pixel-art variant for 'day', 'dawn', 'dusk', or 'night'."""
    w, h = base_rgb.size
    src = base_rgb.load()
    out = Image.new('RGB', (w, h))
    dst = out.load()

    # Per-profile ambient transform parameters: (mul_rgb, add_rgb, emit_gain, sky_target_top, sky_target_bot)
    # Note: master plates are naturally twilight/night rich; 'night' deepens shadows & boosts lights,
    # 'dusk' warms golden-magenta rim, 'dawn' adds cool rose-peach sunrise glow, 'day' lifts cleanly to daylight!
    if profile == 'interior_space':
        specs = {
            'night': ((0.80, 0.84, 0.96), (-4, -3, 2),   1.18, None, None),
            'dusk':  ((1.04, 0.92, 0.94), (10,  2,  0),  1.10, None, None),
            'dawn':  ((1.06, 0.98, 1.02), (10,  8,  6),  1.04, None, None),
            'day':   ((1.14, 1.14, 1.12), (14, 16, 16),  0.96, None, None),
        }
    elif profile == 'interior_arcade':
        specs = {
            'night': ((0.86, 0.86, 0.96), (-4, -4,  2),  1.18, None, None),
            'dusk':  ((1.02, 0.94, 1.00), ( 6,  0,  4),  1.10, None, None),
            'dawn':  ((1.04, 0.98, 1.06), ( 8,  6, 10),  1.02, None, None),
            'day':   ((1.14, 1.14, 1.18), (16, 16, 22),  0.94, None, None),
        }
    elif profile == 'ramen':
        specs = {
            'night': ((0.78, 0.82, 0.94), (-6, -4,  2),  1.22, (12, 20, 38),   (24, 42, 66)),
            'dusk':  ((1.02, 0.94, 0.98), ( 6,  0,  2),  1.12, (48, 42, 74),   (112, 68, 86)),
            'dawn':  ((1.08, 1.02, 1.06), (12,  8, 10),  1.00, (74, 88, 126),  (164, 128, 124)),
            'day':   ((1.24, 1.24, 1.22), (24, 26, 28),  0.86, (94, 146, 198), (176, 206, 224)),
        }
    elif profile == 'alpine':
        specs = {
            'night': ((0.64, 0.72, 0.92), (-8, -4,  8),  1.28, (10, 18, 44),   (24, 42, 82)),
            'dusk':  ((1.04, 0.92, 1.00), (10,  0,  6),  1.12, (36, 40, 88),   (148, 84, 112)),
            'dawn':  ((1.08, 0.98, 1.02), (14,  6,  6),  1.04, (54, 72, 128),  (212, 142, 134)),
            'day':   ((1.24, 1.28, 1.32), (26, 32, 40),  0.76, (56, 126, 206), (168, 214, 246)),
        }
    else:  # lighthouse / coastal
        specs = {
            'night': ((0.62, 0.70, 0.88), (-8, -4,  6),  1.28, (10, 18, 36),   (22, 38, 62)),
            'dusk':  ((1.02, 0.94, 0.96), ( 6,  0,  0),  1.10, (34, 48, 76),   (156, 106, 86)),
            'dawn':  ((1.06, 1.00, 1.02), (12,  8,  6),  1.02, (52, 78, 118),  (196, 142, 116)),
            'day':   ((1.24, 1.28, 1.30), (24, 30, 36),  0.78, (64, 134, 204), (168, 212, 236)),
        }

    mul, add, emit_gain, sky_top, sky_bot = specs[phase]
    mr, mg, mb = mul
    ar, ag, ab = add

    for y in range(h):
        # Preserve crisp dark floor below y=275 at all times so Maxi clock & quota cards remain high contrast!
        floor_guard = clamp((y - 265) / 85.0, 0.0, 1.0)
        # During daytime keep lower-third slightly grounded so white clock text stays ultra legible
        day_floor_atten = 1.0 - (0.24 * floor_guard if phase == 'day' else 0.12 * floor_guard if phase == 'dawn' else 0.0)
        sky_t = clamp(y / float(max(1, sky_y_max)), 0.0, 1.0) if sky_y_max > 0 else 0.0

        for x in range(w):
            r, g, b = src[x, y]
            em = _emissive_score(r, g, b, emissive_mode)
            sk = _sky_score(x, y, r, g, b, sky_y_max, profile) if sky_top else 0.0

            # Ambient-graded pixel
            nr = r * mr + ar
            ng = g * mg + ag
            nb = b * mb + ab

            # Blend sky region cleanly toward target phase sky while keeping original dither texture!
            if sk > 0.02 and sky_top and sky_bot:
                tr = sky_top[0] + (sky_bot[0] - sky_top[0]) * sky_t
                tg = sky_top[1] + (sky_bot[1] - sky_top[1]) * sky_t
                tb = sky_top[2] + (sky_bot[2] - sky_top[2]) * sky_t
                # Preserve pixel-level dither micro-variation around local luma
                luma = 0.299 * r + 0.587 * g + 0.114 * b
                micro = ((r - luma) * 0.22, (g - luma) * 0.22, (b - luma) * 0.22)
                mix = sk * (0.76 if phase == 'day' else 0.58)
                nr = nr * (1.0 - mix) + (tr + micro[0]) * mix
                ng = ng * (1.0 - mix) + (tg + micro[1]) * mix
                nb = nb * (1.0 - mix) + (tb + micro[2]) * mix

            # Preserve/boost emissive lights (lamps, lit windows, neon, monitors)
            if em > 0.02:
                er = r * emit_gain + (14 if emit_gain > 1.05 else 0)
                eg = g * emit_gain + (10 if emit_gain > 1.05 else 0)
                eb = b * emit_gain + (4 if emit_gain > 1.05 else 0)
                if phase == 'day' and profile in ('alpine', 'lighthouse'):
                    # Soften warm night windows subtly during bright midday sunlight
                    er = r * 0.90 + 18
                    eg = g * 0.92 + 22
                    eb = b * 1.05 + 32
                nr = nr * (1.0 - em) + er * em
                ng = ng * (1.0 - em) + eg * em
                nb = nb * (1.0 - em) + eb * em

            # Apply gentle lower-third floor grounding on bright phases (keep shadows clean behind Maxi clock)
            if day_floor_atten < 0.999 and em < 0.4:
                nr *= day_floor_atten
                ng *= day_floor_atten
                nb *= day_floor_atten

            dst[x, y] = (
                int(clamp(round(nr), 3, 255)),
                int(clamp(round(ng), 4, 255)),
                int(clamp(round(nb), 6, 255)),
            )

    # Re-quantize cleanly to discrete Hi-Bit palette (keeps razor-sharp pixel-art look in every phase!)
    return out.quantize(colors=n_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')


def bake_four_phases(base_rgb, profile='outdoor', sky_y_max=0, emissive_mode='warm_and_neon', n_colors=96):
    """Return dict {'day': RGBA, 'dawn': RGBA, 'dusk': RGBA, 'night': RGBA}."""
    return {
        phase: grade_phase(base_rgb, phase, profile=profile, sky_y_max=sky_y_max,
                           emissive_mode=emissive_mode, n_colors=n_colors)
        for phase in ('day', 'dawn', 'dusk', 'night')
    }


def make_pixel_sprite(rows, palette, scale=1):
    """Render a crisp pixel-art sprite from an ASCII art row list and char->RGBA palette dict."""
    sh = len(rows)
    sw = max((len(r) for r in rows), default=0)
    im = Image.new('RGBA', (sw * scale, sh * scale), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            col = palette.get(ch)
            if not col:
                continue
            if len(col) == 3:
                col = (col[0], col[1], col[2], 255)
            for dy in range(scale):
                for dx in range(scale):
                    px[x * scale + dx, y * scale + dy] = col
    return im


def extract_occluder_crop(phase_rgba, mask_l):
    """Extract a tight RGBA occluder cutout from `phase_rgba` using an `L`-mode alpha mask.

    Returns `(crop_rgba, offset_xy)` where `offset_xy` is `[x0, y0]` in native 267x427 coordinates.
    """
    bbox = mask_l.getbbox()
    if not bbox:
        return Image.new('RGBA', (1, 1), (0, 0, 0, 0)), [0, 0]
    x0, y0, x1, y1 = bbox
    crop = phase_rgba.crop(bbox).convert('RGBA')
    crop.putalpha(mask_l.crop(bbox))
    return crop, [x0, y0]


def make_sky_silhouette_occluder(base_rgb, y_limit, sky_predicate):
    """Build an L-mode mask where non-sky foreground pixels above `y_limit` are 255 (opaque occluder).

    Uses top-down flood-fill from row 0 so enclosed interior pixels (like snowy cliffs or bright windows)
    are NEVER mistakenly punched transparent!
    """
    w, h = base_rgb.size
    lim = min(h, y_limit)
    px = base_rgb.load()
    visited = bytearray(w * lim)
    stack = []
    for x in range(w):
        if sky_predicate(x, 0, *px[x, 0]):
            visited[x] = 1
            stack.append((x, 0))
    while stack:
        cx, cy = stack.pop()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < lim:
                idx = ny * w + nx
                if not visited[idx] and sky_predicate(nx, ny, *px[nx, ny]):
                    visited[idx] = 1
                    stack.append((nx, ny))
    mask = Image.new('L', (w, h), 0)
    mpx = mask.load()
    for y in range(lim):
        row_off = y * w
        for x in range(w):
            if not visited[row_off + x]:
                mpx[x, y] = 255
    return mask


def pack_atlas_and_sprites(phases_dict, sprites_dict, occluders=None, sprite_band_h=240):
    """Pack 4 phase plates (2x2 grid) + optional named RGBA occluder layers + sprites into one clean atlas.

    `occluders`: optional dict mapping name -> (rgba_img, [offset_x, offset_y]).
    Frames entries for occluders store `[ax, ay, aw, ah, ox, oy]` so JS draws them at exact `[ox, oy]`!
    """
    atlas_w = W * 2 + GUTTER
    band_y = H * 2 + GUTTER * 2
    atlas = Image.new('RGBA', (atlas_w, band_y + sprite_band_h), (0, 0, 0, 0))
    frames = {}

    positions = {
        'day':   (0, 0),
        'dawn':  (W + GUTTER, 0),
        'dusk':  (0, H + GUTTER),
        'night': (W + GUTTER, H + GUTTER),
    }
    for name, (px, py) in positions.items():
        img = phases_dict[name].convert('RGBA')
        atlas.paste(img, (px, py))
        frames[name] = [px, py, W, H]

    def _grow(min_h):
        nonlocal atlas
        if min_h > atlas.size[1]:
            grown = Image.new('RGBA', (atlas_w, min_h + 16), (0, 0, 0, 0))
            grown.paste(atlas, (0, 0))
            atlas = grown

    # Pack occluders + sprites cleanly in shelf rows with 2px gutter
    cx, cy, row_h = 2, band_y + 2, 0
    items = []
    if occluders:
        for oname, (oimg, oxy) in occluders.items():
            items.append((oname, oimg, oxy))
    for sname, simg in sprites_dict.items():
        items.append((sname, simg, None))

    for name, img, oxy in items:
        sw, sh = img.size
        if cx + sw + 2 > atlas_w:
            cx = 2
            cy += row_h + 2
            row_h = 0
        _grow(cy + sh + 2)
        atlas.paste(img.convert('RGBA'), (cx, cy))
        if oxy is not None:
            frames[name] = [cx, cy, sw, sh, int(oxy[0]), int(oxy[1])]
        else:
            frames[name] = [cx, cy, sw, sh]
        cx += sw + 2
        row_h = max(row_h, sh)

    # Trim excess blank space at the bottom of the atlas
    final_h = max(band_y + 4, cy + row_h + 4)
    if final_h < atlas.size[1]:
        atlas = atlas.crop((0, 0, atlas_w, final_h))

    return atlas, frames


def write_hibit_scene(out, name, atlas, frames, thumb_rgb, with_manifest=False):
    """Atomically write scene-<name>.png, scene-<name>.json, thumb-<name>.webp, and optionally update scenes.json."""
    import json
    from scripts import tablet_media as media
    out = Path(out)
    data = {'version': 3, 'style': 'hibit-16bit-arcade', 'view': list(VIEW), 'frames': frames}
    png = out / f'scene-{name}.png'
    json_path = out / f'scene-{name}.json'
    thumb_path = out / f'thumb-{name}.webp'
    media._write_atomically(png, lambda target: atlas.save(target, format='PNG', optimize=True), media.MAX_IMAGE_BYTES)
    media._write_atomically(
        json_path,
        lambda target: target.write_text(json.dumps(data, separators=(',', ':'), sort_keys=True), encoding='utf-8'),
        512 * 1024,
    )
    thumb_240 = thumb_rgb.convert('RGB').resize((240, 160), Image.Resampling.NEAREST)
    media.save_thumbnail(thumb_240, thumb_path)
    if with_manifest:
        media.update_manifest(
            name,
            media.scene_entry('game', png.name, 'image', atlas.size[0], atlas.size[1], data=json_path.name),
            out,
        )
    return {
        'atlas': str(png),
        'size': list(atlas.size),
        'view': list(VIEW),
        'sprites': len(frames) - 4,
        'bytes': png.stat().st_size,
        'manifest': bool(with_manifest),
    }
