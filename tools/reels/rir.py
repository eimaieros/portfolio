"""Rock in Rio Lisboa reel: the archived 2026 homepage, scrolled inside a
browser window, with the fixed header laid over every frame as it is on the
real page.

The source is a set of screenshots of the Wayback Machine copy (rir/), taken
in Chrome at 1842 x 905 CSS px, one per window height, with the header, the
floating buttons and every carousel's autoplay switched off after the first,
and background-attachment forced to scroll so the slices join up.

python3 tools/reels/rir.py .reels/f-rir
node tools/reels/encode.mjs .reels/f-rir .reels/rock-in-rio-lisboa 23
"""
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rir')

W, H = 1920, 1200
FPS = 30
SS = 2
SRC_W = 1555
HEADER_ROWS = 94

def stitch():
    # Slices land at multiples of 770 px (905 CSS px). The 3620 slice stops
    # in the empty band above the artists, where the 4250 one takes over with
    # the whole carousel in a single capture.
    parts = [('hero-live.jpg', 0, 0, 770), ('s0905.jpg', 770, 0, 770), ('s1810.jpg', 1540, 0, 770),
             ('s2715.jpg', 2310, 0, 770), ('s3620.jpg', 3080, 0, 590), ('s4250.jpg', 3616, 54, 770)]
    out = Image.new('RGB', (SRC_W, 3616 + 770))
    for f, y, r0, r1 in parts:
        out.paste(Image.open(os.path.join(SRC, f)).convert('RGB').crop((0, r0, SRC_W, r1)), (0, y + r0))
    return out


page = stitch()
shuttle = Image.open(os.path.join(SRC, 'hero-shuttle.jpg')).convert('RGB').crop((0, 0, SRC_W, 770))
page_shuttle = page.copy()
page_shuttle.paste(shuttle, (0, 0))
header = Image.open(os.path.join(SRC, 'hero-live.jpg')).convert('RGB').crop((0, 0, SRC_W, HEADER_ROWS))

WX0, WX1, WY = 96, 1824, 72
BAR = 50
CW = WX1 - WX0
CY = WY + BAR
CH = H - CY
SCALE = CW / SRC_W
VIEW = CH / SCALE
RADIUS = 14


def stage():
    small = Image.new('RGB', (W // 8, H // 8))
    px = small.load()
    for y in range(small.height):
        for x in range(small.width):
            dx = (x / small.width - 0.5)
            dy = (y / small.height - 0.18) * 1.1
            d = math.sqrt(dx * dx + dy * dy)
            t = min(1.0, d / 0.75)
            t = t * t * (3 - 2 * t)
            a, b = (58, 10, 14), (7, 7, 8)
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    bg = small.resize((W, H), Image.BICUBIC)
    noise = Image.effect_noise((W, H), 24).convert('L').point(lambda v: max(0, min(6, (v - 128) // 8 + 3)))
    bg = ImageChops.subtract(ImageChops.add(bg, Image.merge('RGB', [noise] * 3)), Image.new('RGB', (W, H), (3, 3, 3)))
    # Shadow under the window.
    sh = Image.new('L', (W, H), 0)
    ImageDraw.Draw(sh).rounded_rectangle((WX0 + 30, WY + 50, WX1 - 30, H + 200), 30, fill=170)
    bg.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(60)))
    # Window chrome, drawn at 2x for clean edges.
    win = Image.new('RGBA', ((WX1 - WX0) * SS, (H - WY + 40) * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(win)
    ww, wh = win.size
    d.rounded_rectangle((0, 0, ww - 1, wh - 1), RADIUS * SS, fill=(48, 48, 52, 255))
    d.rounded_rectangle((SS, SS, ww - 1 - SS, wh - 1 - SS), RADIUS * SS - SS, fill=(26, 26, 29, 255))
    d.line((0, BAR * SS - SS, ww, BAR * SS - SS), fill=(10, 10, 11, 255), width=SS)
    for i, c in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)]):
        cx, cy, r = (26 + i * 22) * SS, (BAR // 2) * SS, 6 * SS
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c + (255,))
    pw, ph = 460 * SS, 30 * SS
    px0 = ww // 2 - pw // 2
    py0 = (BAR * SS - ph) // 2
    d.rounded_rectangle((px0, py0, px0 + pw, py0 + ph), ph // 2, fill=(40, 40, 44, 255))
    font = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Medium.otf', 15 * SS)
    text = 'rockinriolisboa.pt'
    tw = d.textlength(text, font=font)
    lock_w = 14 * SS
    tx = ww // 2 - (tw + lock_w) / 2 + lock_w
    d.text((tx, py0 + ph / 2), text, font=font, fill=(205, 205, 210, 255), anchor='lm')
    lx, ly = tx - lock_w + 1 * SS, py0 + ph / 2
    d.rounded_rectangle((lx, ly - 2 * SS, lx + 8 * SS, ly + 5 * SS), 1.5 * SS, fill=(150, 150, 156, 255))
    d.arc((lx + 1 * SS, ly - 7 * SS, lx + 7 * SS, ly + 1 * SS), 180, 360, fill=(150, 150, 156, 255), width=int(1.5 * SS))
    win = win.resize((WX1 - WX0, H - WY + 40), Image.LANCZOS)
    bg.paste(win, (WX0, WY), win)
    return bg


BASE = stage()
HEADER = header.resize((CW, round(HEADER_ROWS * SCALE)), Image.LANCZOS)


def view(src, offset):
    """The page as the window shows it with its top at `offset` source px."""
    return src.transform((CW, CH), Image.AFFINE, (1 / SCALE, 0, 0, 0, 1 / SCALE, offset), resample=Image.BICUBIC)


def smooth(t):
    return t * t * t * (t * (t * 6 - 15) + 10)


# (start, end, from, to) pans in seconds and source px; holds in between.
TOP, TICKETS, NEWS = 0, 2560, 3240
PANS = [(2.4, 6.4, TOP, TICKETS), (8.0, 9.6, TICKETS, NEWS), (11.2, 12.8, NEWS, TOP)]
TOTAL = 13.6


def offset_at(t):
    pos = TOP
    for a, b, f, to in PANS:
        if t >= b:
            pos = to
        elif t >= a:
            return f + (to - f) * smooth((t - a) / (b - a))
    return pos


def hero_mix(t):
    """0 shows the shuttle slide, 1 the livestream slide."""
    if t < 0.8:
        return 0.0
    if t < 1.4:
        return smooth((t - 0.8) / 0.6)
    return 1.0


frames = round(TOTAL * FPS)
SHUTTER = 0.5 / FPS
for i in range(frames):
    t = i / FPS
    # Motion blur: average sub-frames across a half-frame shutter, about one
    # every 1.5 source px of travel, so fast pans smear instead of strobing.
    travel = abs(offset_at(t + SHUTTER) - offset_at(t))
    n = max(1, min(28, math.ceil(travel / 1.5)))
    if hero_mix(t) not in (0.0, 1.0):
        n = max(n, 1)
    acc = None
    for k in range(n):
        tk = t + (k / (n - 1)) * SHUTTER if n > 1 else t
        off = offset_at(tk)
        mix = hero_mix(tk)
        if mix >= 1:
            img = view(page, off)
        elif mix <= 0:
            img = view(page_shuttle, off)
        else:
            img = Image.blend(view(page_shuttle, off), view(page, off), mix)
        a = np.asarray(img, dtype=np.float32)
        acc = a if acc is None else acc + a
    img = Image.fromarray(np.clip(acc / n + 0.5, 0, 255).astype(np.uint8))
    frame = BASE.copy()
    frame.paste(img, (WX0, CY))
    frame.paste(HEADER, (WX0, CY))
    frame.save(os.path.join(OUT, f'{i:05d}.jpg'), quality=93)
print('frames', frames, 'view', round(VIEW), 'max offset', page.height - round(VIEW))
