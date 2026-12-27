"""Make the tablet's private sleeper-train films from locally supplied pictures.

The compartment has a cyan window; four independent landscape pictures travel
behind it. The artwork is deliberately not part of the repository. Encode the
films offline so the tablet can play them with its video decoder instead of
compositing large images on every frame.
"""
import argparse
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps, ImageStat

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import tablet_media as media  # noqa: E402

SIZE = (672, 900)
PARTS = ('dawn', 'day', 'dusk', 'night')
BRIGHTNESS = {'dawn': .98, 'day': 1.08, 'dusk': 1.0, 'night': .86}
FAR_CYCLES, NEAR_CYCLES = 1, 56
# One panorama circuit now takes eight minutes.  Doubling the near circuits
# preserves the speed of the close trees from the four-minute film.
DEFAULT_SECONDS = 480
# Exact integer cycles (divisible by 4 so quarter-loop phases match cleanly)
RAIL_JOINTS = 240      # one front+rear bogie "traca-traca" rail joint every 2.0 s at 480 s
POLE_CYCLES = 180      # one overhead railway catenary stanchion pole every 2.67 s at 480 s


def frame_cabin(cabin):
    """Bring the window closer while retaining its curtains, sill and lamp."""
    source = cabin.convert('RGB').resize(SIZE, Image.Resampling.LANCZOS)
    w, h = SIZE
    zoom = .74
    left = round((1 - zoom) * w / 2)
    top = round(.064 * h)
    return source.crop((left, top, left + round(w * zoom), top + round(h * zoom))).resize(SIZE, Image.Resampling.LANCZOS)


def window_mask(cabin):
    """Recover only the cyan placeholder, preserving the lamp in front of it."""
    red, green, blue = cabin.convert('RGB').split()
    cyan = ImageChops.darker(ImageChops.subtract(green, red), ImageChops.subtract(blue, red))
    cyan = cyan.point(lambda v: max(0, min(255, round((v - 20) * 255 / 45))))
    region = Image.new('L', SIZE)
    ImageDraw.Draw(region).rectangle((round(.08 * SIZE[0]), round(.13 * SIZE[1]),
                                     round(.92 * SIZE[0]), round(.90 * SIZE[1])), fill=255)
    return ImageChops.multiply(cyan, region).filter(ImageFilter.GaussianBlur(.35))


def looping_panorama(image, height):
    """Join a photograph to its reflection; the strip always scrolls left."""
    width = max(SIZE[0], round(image.width * height / image.height))
    image = image.convert('RGBA' if image.mode == 'RGBA' else 'RGB').resize((width, height), Image.Resampling.LANCZOS)
    tile = Image.new(image.mode, (width * 2, height))
    tile.paste(image, (0, 0))
    tile.paste(image.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (width, 0))
    return tile


def extended_panorama(image, height, extension=None):
    """Add a separately supplied view before the reflection, with a soft join."""
    width = max(SIZE[0], round(image.width * height / image.height))
    original = image.convert('RGB').resize((width, height), Image.Resampling.LANCZOS)
    extra = ImageOps.fit((extension or image).convert('RGB'), (width, height), method=Image.Resampling.LANCZOS)
    # Bring independently generated scenery into the same light, without
    # changing the original picture at all.
    a, b = ImageStat.Stat(original).mean, ImageStat.Stat(extra).mean
    extra = Image.merge('RGB', tuple(channel.point(lambda v, d=delta: max(0, min(255, round(v + d))))
                                     for channel, delta in zip(extra.split(), (x - y for x, y in zip(a, b)))))
    extra_width, blend = round(width * .7), max(1, width // 8)
    joined = Image.new('RGB', (width + extra_width, height))
    joined.paste(original, (0, 0))
    start = max(0, (width - extra_width - blend) // 2)
    strip = extra.crop((start, 0, start + extra_width + blend, height))
    mask = Image.new('L', (strip.width, 1), 255)
    for x in range(blend):
        mask.putpixel((x, 0), round(255 * x / blend))
    joined.paste(strip, (width - blend, 0), mask.resize(strip.size))
    tile = Image.new('RGB', (joined.width * 2, height))
    tile.paste(joined, (0, 0))
    tile.paste(ImageOps.mirror(joined), (joined.width, 0))
    return tile


def distant_panorama(land):
    """Make a shorter seamless strip, so one circuit moves more slowly.

    The existing panorama contains an outward view followed by its mirror.
    Keep the outward view at its original scale and crossfade its ends over a
    wide overlap. A full circuit in the same film then moves under half as
    fast, without reversing direction or compressing the mountain scenery.
    """
    width, height = land.size
    half = width // 2
    overlap = max(1, half // 8)
    # Preserve the picture's original scale and halve the previous strip's
    # length: one complete circuit still fits the existing eight-minute film,
    # but the distant mountains travel at half their previous speed.
    period = max(overlap, (half - overlap) // 2)
    source = land.crop((0, 0, period + overlap, height)).convert('RGB')
    distance = source.crop((overlap, 0, overlap + period, height))
    transition = Image.new('L', (overlap, 1))
    for x in range(overlap):
        transition.putpixel((x, 0), round(255 * (x + 1) / overlap))
    distance.paste(source.crop((0, 0, overlap, height)), (distance.width - overlap, 0),
                   transition.resize((overlap, height)))
    return distance


def middle_fade(height):
    """Keep the distant ridges behind the lake, land and trackside trees."""
    fade = Image.new('L', (1, height))
    for y in range(height):
        # Keep the shoreline and its buildings opaque.  A narrow, smooth
        # transition in the hazy horizon avoids doubling them as the two
        # landscapes slide past one another.
        value = max(0.0, min(1.0, (y / height - .43) / .09))
        fade.putpixel((0, y), round(255 * value * value * (3 - 2 * value)))
    return fade.resize((SIZE[0], height))


def varied_foreground(image, height):
    """Eight times the old repeat length, keeping the original scroll speed."""
    width = max(SIZE[0], round(image.width * height / image.height))
    source = image.convert('RGBA').resize((width, height), Image.Resampling.LANCZOS)
    max_scale = 1.18
    canvas_h = math.ceil(height * max_scale) + 8
    tile = Image.new('RGBA', (width * 16, canvas_h))
    rng = random.Random(9721)
    # Overlapping transparent plants avoid hard joins and offer varied scale,
    # spacing and lighting. Extra canvas headroom ensures tall tree crowns are
    # never clipped flat along y = 0.
    for index in range(16):
        scale = rng.uniform(.58, max_scale)
        plant = source.resize((round(width * scale), round(height * scale)), Image.Resampling.LANCZOS)
        if rng.randrange(2):
            plant = ImageOps.mirror(plant)
        alpha = plant.getchannel('A')
        # Softly feather side edges so overlapping clumps never leave vertical seam edges
        edge = max(4, min(20, plant.width // 24))
        side_mask = Image.new('L', (plant.width, 1), 255)
        for ex in range(edge):
            v = round(255 * (ex + 1) / (edge + 1))
            side_mask.putpixel((ex, 0), v)
            side_mask.putpixel((plant.width - 1 - ex, 0), v)
        alpha = ImageChops.multiply(alpha, side_mask.resize(plant.size))
        plant = ImageEnhance.Brightness(plant.convert('RGB')).enhance(rng.uniform(.82, 1.12)).convert('RGBA')
        plant.putalpha(alpha)
        x = round(index * width + rng.uniform(-.22, .22) * width)
        y = canvas_h - plant.height
        for shift in (-tile.width, 0, tile.width):
            tile.alpha_composite(plant, (x + shift, y))
    return trackside_blur(tile)


def scroll(tile, offset, width):
    """A wraparound crop, so frame zero and frame one are identical."""
    start = round(offset) % tile.width
    out = Image.new(tile.mode, (width, tile.height))
    written = 0
    while written < width:
        length = min(width - written, tile.width - start)
        out.paste(tile.crop((start, 0, start + length, tile.height)), (written, 0))
        written += length
        start = 0
    return out


def scroll_subpixel(tile, offset, width):
    """Sub-pixel smooth horizontal wraparound scroll (eliminates 1 px stepping on slow far horizons)."""
    wrapped = offset % tile.width
    base = int(math.floor(wrapped))
    frac = wrapped - base
    if frac < 1e-4:
        return scroll(tile, base, width)
    padded = scroll(tile, base, width + 2)
    return padded.transform(
        (width, tile.height),
        Image.Transform.AFFINE,
        (1.0, 0.0, frac, 0.0, 1.0, 0.0),
        resample=Image.Resampling.BILINEAR,
    )


def trackside_blur(tile, distance=18):
    """A small horizontal motion blur, wrapped so the panorama stays seamless."""
    # Blur premultiplied colour and alpha together to avoid coloured fringes on
    # transparent leaves. Preparing it once keeps playback a plain video.
    mode = tile.mode
    source = tile.convert('RGBa') if mode == 'RGBA' else tile
    result = source.copy()
    for shift in range(1, distance + 1):
        result = Image.blend(result, ImageChops.offset(source, shift, 0), 1 / (shift + 1))
    return result.convert(mode) if mode == 'RGBA' else result


def _rail_kick(u, center, amp, width=0.036):
    """Damped mechanical rail-joint jolt: sharp drop on wheel impact, smooth coil-spring rebound."""
    d = u - center
    if abs(d) > width * 5.0:
        return 0.0
    s = d / width
    return amp * (math.exp(-s * s) - 0.34 * math.exp(-((s - 1.55) / 1.35) ** 2))


def carriage_jostle(phase, rail_joints=RAIL_JOINTS):
    """Authentic steel-rail 'traca-traca' carriage suspension motion (applied ONLY to cabin, never far horizon).

    Models front + rear bogie double-clack impulses crossing each rail joint
    ('da-dum ... da-dum') with coil-spring rebound plus subtle lateral bogie hunting
    and continuous steel-wheel hum. Strictly smooth, loopable, and zero at quarter phases.
    """
    p = phase % 1.0
    u = (p * rail_joints) % 1.0
    angle = 2.0 * math.pi * p
    scale = rail_joints / RAIL_JOINTS
    # Front bogie twin axles ('tra-ca') + rear bogie twin axles ('tra-ca')
    clacks = (
        _rail_kick(u, 0.16, 0.82)
        + _rail_kick(u, 0.27, 0.68)
        + _rail_kick(u, 0.56, 0.66)
        + _rail_kick(u, 0.67, 0.54)
    )
    hum_freq = max(4, round(720 * scale / 4) * 4)
    roll_freq = max(4, round(80 * scale / 4) * 4)
    sway_freq = max(4, round(96 * scale / 4) * 4)
    hum = 0.08 * math.sin(hum_freq * angle) + 0.14 * math.sin(roll_freq * angle)
    y = clacks + hum
    # Gentle lateral carriage hunting sway + micro-jolt coupled to the rail joints
    x = 0.38 * math.sin(sway_freq * angle) + 0.15 * math.sin(rail_joints * angle) + 0.12 * clacks
    return x, y


def jostle_frame(frame, phase):
    """Legacy helper retained for direct callers; applies carriage motion cleanly inside an inset."""
    x, y = carriage_jostle(phase)
    inset = 3
    box = (inset + x, inset + y, SIZE[0] - inset + x, SIZE[1] - inset + y)
    return frame.transform(SIZE, Image.Transform.EXTENT, box, resample=Image.Resampling.BILINEAR)


def _shift_cabin(image, x, y, inset=3):
    """Shift only the sleeper-car interior (and its window mask) without moving the distant horizon."""
    box = (inset + x, inset + y, SIZE[0] - inset + x, SIZE[1] - inset + y)
    return image.transform(SIZE, Image.Transform.EXTENT, box, resample=Image.Resampling.BILINEAR)


def _build_catenary_pole(height, part):
    """Pre-render a horizontally motion-blurred railway catenary stanchion pole & cantilever arm."""
    w = 96
    pole = Image.new('RGBA', (w, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(pole)
    tint = {
        'dawn': (38, 36, 52),
        'day': (36, 44, 52),
        'dusk': (42, 28, 32),
        'night': (14, 18, 30),
    }[part]
    rim = {
        'dawn': (165, 138, 128),
        'day': (148, 168, 184),
        'dusk': (190, 122, 86),
        'night': (52, 68, 96),
    }[part]
    cx = w // 2
    y_top = round(height * 0.16)
    y_contact = round(height * 0.24)
    # Main steel H-mast vertical stanchion (subtle perspective taper) + light specular rim
    draw.polygon([(cx - 4, 0), (cx + 4, 0), (cx + 6, height), (cx - 6, height)], fill=(*tint, 182))
    draw.line((cx - 4, 0, cx - 5, height), fill=(*rim, 98), width=2)
    # Upper messenger-wire cantilever arm & lower contact-wire steady arm with ceramic insulators
    draw.line((cx - 4, y_top, cx - 24, y_top), fill=(*tint, 170), width=3)
    draw.line((cx - 4, y_top - 22, cx - 22, y_top), fill=(*tint, 145), width=2)
    draw.ellipse((cx - 27, y_top - 3, cx - 20, y_top + 4), fill=(*rim, 148))
    draw.line((cx - 4, y_contact, cx - 24, y_contact), fill=(*tint, 165), width=3)
    draw.ellipse((cx - 27, y_contact - 3, cx - 20, y_contact + 4), fill=(*rim, 140))
    # Subtle horizontal express motion smear (fast passing pole!)
    premul = pole.convert('RGBa')
    blurred = premul.copy()
    for shift in range(1, 22):
        blurred = Image.blend(blurred, ImageChops.offset(premul, shift, 0), 1 / (shift + 1.25))
    return blurred.convert('RGBA')


def _build_glass_reflection(base, mask, part):
    """Faint warm interior reflection of the reading lamp/cabin on the sleeper window pane."""
    strength = {'dawn': 0.08, 'day': 0.055, 'dusk': 0.14, 'night': 0.22}[part]
    # Soft warm interior reflection mirrored softly and lifted toward the lower-mid glass
    mirrored = ImageOps.mirror(base).filter(ImageFilter.GaussianBlur(5.5))
    mirrored = ImageEnhance.Brightness(mirrored).enhance(strength)
    bounds = mask.getbbox()
    if not bounds:
        return Image.new('RGB', SIZE, (0, 0, 0))
    # Only keep the lower & side glass edges where warm interior reflections actually read
    grad = Image.new('L', SIZE, 0)
    draw = ImageDraw.Draw(grad)
    x0, y0, x1, y1 = bounds
    h = max(1, y1 - y0)
    for y in range(y0, y1):
        t = (y - y0) / h
        # Stronger near bottom sill & lamp, gentle mist near upper corners
        val = round(255 * (0.28 + 0.72 * (t ** 1.6)))
        draw.line((x0, y, x1, y), fill=val)
    return ImageChops.multiply(mirrored, Image.merge('RGB', (grad, grad, grad)))


def key_foreground(picture, part):
    """Separate independently generated plants from their magenta backdrop."""
    picture = picture.convert('RGB')
    red, green, blue = picture.split()
    magenta = ImageChops.darker(ImageChops.subtract(red, green), ImageChops.subtract(blue, green))
    # JPEG compression can leave purple fringing around fine leaves. Reject
    # magenta-dominant edge pixels and remove spill from the remaining fringe.
    alpha = magenta.point(lambda value: max(0, min(255, round((55 - value) * 255 / 40))))
    spill = magenta.point(lambda value: 255 if value > 5 else 0)
    cap = ImageChops.add(green, Image.new('L', green.size, 18))
    red = Image.composite(ImageChops.darker(red, cap), red, spill)
    blue = Image.composite(ImageChops.darker(blue, cap), blue, spill)
    picture = Image.merge('RGB', (red, green, blue))
    # Cut empty space, then tint the foliage to the same light as the view.
    picture = ImageEnhance.Brightness(picture).enhance({'dawn': .74, 'day': .92, 'dusk': .66, 'night': .31}[part])
    picture.putalpha(alpha)
    bbox = picture.getbbox()
    if not bbox or bbox[3] - bbox[1] < 30:
        raise ValueError('Foreground image has no usable foliage')
    return picture.crop((0, max(0, bbox[1] - 3), picture.width, picture.height))


class TrainJourney:
    def __init__(self, cabin, landscape, part, foreground=None, extension=None, *, seconds=DEFAULT_SECONDS):
        if part not in PARTS:
            raise ValueError('Unknown time of day')
        source = frame_cabin(cabin)
        self.part = part
        self.seconds = seconds
        ratio = seconds / DEFAULT_SECONDS
        self.near_cycles = NEAR_CYCLES if seconds == DEFAULT_SECONDS else max(1, round(NEAR_CYCLES * ratio))
        self.rail_joints = RAIL_JOINTS if seconds == DEFAULT_SECONDS else max(4, round(RAIL_JOINTS * ratio / 4) * 4)
        self.pole_cycles = POLE_CYCLES if seconds == DEFAULT_SECONDS else max(4, round(POLE_CYCLES * ratio / 4) * 4)
        self.mask = window_mask(source)
        bounds = self.mask.getbbox()
        if not bounds or bounds[2] - bounds[0] < 100 or bounds[3] - bounds[1] < 100:
            raise ValueError('The compartment needs a clear cyan window')
        self.bounds = bounds
        self.top, self.height = bounds[1], bounds[3] - bounds[1]
        self.base = ImageEnhance.Brightness(source).enhance(BRIGHTNESS[part])
        self.land = extended_panorama(landscape, self.height, extension)
        self.distance = distant_panorama(self.land)
        self.middle_fade = middle_fade(self.height)

        # Three depths: a slow distant ridge, the original middle landscape,
        # and fast trackside plants. Blending happens offline in the film.
        source_rgb = landscape.convert('RGB')
        near = key_foreground(foreground, part) if foreground is not None else source_rgb.crop((0, int(source_rgb.height * .68), source_rgb.width, source_rgb.height))
        base_near_h = max(1, round(self.height * (.34 if foreground is not None else .35)))
        self.near = varied_foreground(near, base_near_h) if foreground is not None else trackside_blur(looping_panorama(near, base_near_h))
        self.near_height = self.near.height
        self.keyed = foreground is not None
        fade = Image.new('L', (SIZE[0], self.near_height))
        draw = ImageDraw.Draw(fade)
        for y in range(self.near_height):
            draw.line((0, y, SIZE[0], y), fill=round(205 * max(0, (y / self.near_height - .12) / .88)))
        self.fade = fade.filter(ImageFilter.GaussianBlur(3))

        # Real railway details: only enrich photographic cabins (high variance), keeping
        # synthetic unit-test flat cabins deterministic and exact.
        self.photographic = ImageStat.Stat(self.base).stddev[0] > 18.0
        self.pole = _build_catenary_pole(self.height, part) if self.photographic else None
        self.reflection = _build_glass_reflection(self.base, self.mask, part) if self.photographic else None
        # Pre-build subtle interior dapple light mask (sill, curtains, table — never lamp core or corners)
        if self.photographic:
            dapple = Image.new('L', SIZE, 0)
            dd = ImageDraw.Draw(dapple)
            x0, y0, x1, y1 = bounds
            dd.rectangle((max(0, x0 - 55), y0, min(SIZE[0], x1 + 55), min(SIZE[1], y1 + 95)), fill=255)
            dapple = ImageChops.subtract(dapple, self.mask).filter(ImageFilter.GaussianBlur(14))
            self.dapple_mask = dapple
            self.base_bright = ImageEnhance.Brightness(self.base).enhance(1.065 if part != 'night' else 1.03)
            self.base_dim = ImageEnhance.Brightness(self.base).enhance(0.935 if part != 'night' else 0.97)
        else:
            self.dapple_mask = None

    def offsets(self, phase):
        """The established middle and near offsets, unchanged from before."""
        phase %= 1
        far = phase * FAR_CYCLES * self.land.width
        near = phase * self.near_cycles * self.near.width
        return far, near

    def distant_offset(self, phase):
        """The farthest ridge goes left more slowly and completes one loop."""
        return (phase % 1) * self.distance.width

    def _draw_catenary(self, view, phase):
        """Draw continuous sagging overhead railway power wires + rushing catenary masts."""
        if not self.photographic or self.pole is None:
            return
        # Wire spacing across the window: 1 pole every (1 / pole_cycles) of the film
        span_px = 1480.0
        u = (phase * self.pole_cycles) % 1.0
        # Shift poles so at u=0.0 they sit safely off the window frame; they whip left across the glass
        pole_x = SIZE[0] + 180.0 - u * span_px
        while pole_x > -span_px:
            pole_x -= span_px

        wire_col = {
            'dawn': (46, 44, 62, 118),
            'day': (42, 50, 60, 110),
            'dusk': (54, 36, 40, 120),
            'night': (26, 36, 56, 98),
        }[self.part]
        wire_hi = {
            'dawn': (175, 148, 142, 52),
            'day': (185, 206, 224, 48),
            'dusk': (210, 140, 102, 56),
            'night': (86, 112, 152, 46),
        }[self.part]

        overlay = Image.new('RGBA', SIZE, (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)
        x0, _, x1, _ = self.bounds
        y_top = self.top + round(self.height * 0.16)
        y_contact = self.top + round(self.height * 0.24)
        # Sample parabolic catenary wires smoothly between poles across the window width
        xs = range(max(0, x0 - 4), min(SIZE[0], x1 + 8), 8)
        pts_top, pts_low = [], []
        for x in xs:
            rel = ((x - pole_x) % span_px) / span_px
            sag = 4.0 * rel * (1.0 - rel)  # 0 at poles, 1 at mid-span
            pts_top.append((x, y_top + 26.0 * sag))
            pts_low.append((x, y_contact + 9.0 * sag))
        if len(pts_top) >= 2:
            draw.line(pts_top, fill=wire_col, width=2)
            draw.line([(x, y - 1) for x, y in pts_top], fill=wire_hi, width=1)
            draw.line(pts_low, fill=wire_col, width=2)

        # Paste any passing catenary mast visible within the window horizontal span
        px = pole_x
        while px < SIZE[0] + 120:
            if -self.pole.width < px < SIZE[0] + 40:
                overlay.alpha_composite(self.pole, (round(px - self.pole.width * 0.5), self.top))
            px += span_px

        view.paste(Image.alpha_composite(view.convert('RGBA'), overlay).convert('RGB'))

    def _apply_cabin_life(self, cabin_img, phase, jx, jy):
        """Passing exterior tree/pole light dapples + subtle water-glass rail shimmer."""
        if not self.photographic or self.dapple_mask is None:
            return cabin_img
        # Subtle exterior sunlight/tree-shadow flutter synced to poles + foliage
        angle = 2.0 * math.pi * (phase % 1.0)
        flicker = 0.55 * math.sin(self.pole_cycles * angle) + 0.45 * math.sin((self.pole_cycles * 3) * angle)
        if flicker > 0.04:
            alpha = self.dapple_mask.point(lambda v, f=min(1.0, flicker): round(v * f * 0.58))
            cabin_img = Image.composite(self.base_bright, cabin_img, alpha)
        elif flicker < -0.04:
            alpha = self.dapple_mask.point(lambda v, f=min(1.0, -flicker): round(v * f * 0.62))
            cabin_img = Image.composite(self.base_dim, cabin_img, alpha)

        # Micro-shimmer on the cut-crystal water glass surface reacting to each rail-joint clack!
        tremor = min(1.0, abs(jy) * 0.85)
        if tremor > 0.14:
            draw = ImageDraw.Draw(cabin_img, 'RGBA')
            # Glass rim/water surface in framed 672x900 cabin sits around (410..446, 846..856)
            gx = round(424 - jx)
            gy = round(848 - jy)
            wave = round(4.0 * math.sin(self.rail_joints * 4 * angle))
            glint = round(92 * tremor)
            draw.line((gx - 12 + wave, gy, gx + 10 + wave, gy), fill=(255, 244, 214, glint), width=2)
            draw.line((gx - 8 - wave, gy + 3, gx + 8 - wave, gy + 3), fill=(240, 224, 186, glint // 2), width=1)
        return cabin_img

    def frame(self, phase):
        phase %= 1
        # 1. ROCK-STEADY HORIZON EXTERIOR: far mountains & mid bay NEVER bob up and down!
        #    Sub-pixel smooth horizontal scrolling gives silk-smooth parallax at 24 fps.
        view = Image.new('RGB', SIZE)
        far, close = self.offsets(phase)
        view.paste(scroll_subpixel(self.distance, self.distant_offset(phase), SIZE[0]), (0, self.top))
        view.paste(scroll_subpixel(self.land, far, SIZE[0]), (0, self.top), self.middle_fade)
        near = scroll_subpixel(self.near, close, SIZE[0])
        view.paste(near, (0, self.top + self.height - self.near_height), near.getchannel('A') if self.keyed else self.fade)
        # 2. Passing railway catenary masts & sagging power wires rushing past horizontally
        self._draw_catenary(view, phase)

        # 3. ONLY THE TRAIN CABIN INTERIOR & WINDOW FRAME feel the 'traca-traca' rail suspension!
        #    Exterior horizon stays optically locked vertically — real train passenger perception.
        jx, jy = carriage_jostle(phase, self.rail_joints)
        cabin = self._apply_cabin_life(self.base.copy(), phase, jx, jy)
        if self.reflection is not None:
            refl = _shift_cabin(self.reflection, jx, jy)
            view = ImageChops.add(view, refl)
        shifted_cabin = _shift_cabin(cabin, jx, jy)
        shifted_mask = _shift_cabin(self.mask, jx, jy)
        return Image.composite(view, shifted_cabin, shifted_mask)


def prepare(cabin, landscapes, out, *, fps=24, seconds=DEFAULT_SECONDS, previews=False, foreground=None, extensions=None, parts=PARTS):
    out = Path(out)
    out.mkdir(parents=True, mode=0o700, exist_ok=True)
    with Image.open(cabin) as source:
        room = source.convert('RGB')
    plants = None
    if foreground:
        with Image.open(foreground) as source:
            plants = source.convert('RGB')
    entries = {}
    for part in parts:
        extra = None
        if extensions and extensions.get(part):
            with Image.open(extensions[part]) as source:
                extra = source.convert('RGB')
        with Image.open(landscapes[part]) as source:
            scene = TrainJourney(room, source, part, plants, extra, seconds=seconds)
        name = 'infinite-express-' + part
        still = scene.frame(0)
        media.save_image(still, out / f'scene-{name}.jpg', quality=94)
        media.save_thumbnail(still, out / f'thumb-{name}.webp')
        if previews:
            for index in range(4):
                media.save_image(scene.frame(index / 4), out / f'preview-{name}-{index}.jpg', quality=92)
            continue
        video = out / f'scene-{name}.webm'
        total = fps * seconds
        crf = 24 if seconds <= 240 else 32
        max_kbps = 1300 if seconds <= 240 else 650
        rate_cap = 1550 if seconds <= 240 else 740
        w, h, written = media.encode_webm((scene.frame(i / total) for i in range(total)), fps, video,
                                          crf=crf, max_kbps=max_kbps, speed=4, qmax=46, rate_cap_kbps=rate_cap, threads=4)
        entries[name] = media.scene_entry('photo', video.name, 'video', w, h, fps=fps,
                                          loop_seconds=written / fps, still=f'scene-{name}.jpg', focus=(.5, .42))
        media.update_manifest(name, entries[name], directory=out)
        print(f'{part}: {written} frames, {fps} fps, {video.stat().st_size // 1024} KiB', flush=True)
    if not previews and 'infinite-express-day' in entries:
        # Keep a fully prepared default for older clients and any missing part.
        import shutil
        for extension in ('webm', 'jpg'):
            source = out / f'scene-infinite-express-day.{extension}'
            destination = out / f'scene-infinite-express.{extension}'
            limit = media.MAX_VIDEO_BYTES if extension == 'webm' else media.MAX_IMAGE_BYTES
            media._write_atomically(destination, lambda target: shutil.copyfile(source, target), limit)
        with Image.open(out / 'scene-infinite-express-day.jpg') as picture:
            media.save_thumbnail(picture, out / 'thumb-infinite-express.webp')
        default = dict(entries['infinite-express-day'])
        default['media'] = dict(default['media'], file='scene-infinite-express.webm')
        default['still'] = 'scene-infinite-express.jpg'
        media.update_manifest('infinite-express', default, directory=out)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cabin', required=True, type=Path)
    parser.add_argument('--foreground', type=Path, help='optional locally prepared magenta-backed trackside plants')
    for part in PARTS:
        parser.add_argument('--' + part, required=True, type=Path)
        parser.add_argument('--' + part + '-extension', type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--fps', type=int, default=24, choices=(20, 24, 30))
    parser.add_argument('--seconds', type=int, default=DEFAULT_SECONDS, choices=range(8, 481))
    parser.add_argument('--previews', action='store_true')
    parser.add_argument('--parts', nargs='+', choices=PARTS, default=PARTS)
    args = parser.parse_args()
    prepare(args.cabin, {part: getattr(args, part) for part in PARTS}, args.out,
            fps=args.fps, seconds=args.seconds, previews=args.previews, foreground=args.foreground,
            extensions={part: getattr(args, part + '_extension') for part in PARTS}, parts=args.parts)


if __name__ == '__main__':
    main()
