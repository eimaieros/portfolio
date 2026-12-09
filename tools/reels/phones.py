"""Composite phone-screen frames into a 16:10 stage of three phones.

python3 phones.py FRAMES_DIR OUT_DIR LEFT.png RIGHT.png
The centre phone plays the frames; the side phones hold still screens.
"""
import os
import sys
import random
from PIL import Image, ImageDraw, ImageFilter

W, H = 2560, 1600
SS = 2  # supersampling for the drawn parts
RADIUS = 0.096  # screen corner radius as a share of screen width
BEZEL = 0.034

frames_dir, out_dir, left_path, right_path = sys.argv[1:5]
os.makedirs(out_dir, exist_ok=True)


def background():
    # Radial glow of deep forest green, with a little grain against banding.
    small = Image.new('RGB', (W // 8, H // 8))
    px = small.load()
    cx, cy = small.width * 0.5, small.height * 0.42
    for y in range(small.height):
        for x in range(small.width):
            d = (((x - cx) / small.width) ** 2 + ((y - cy) / small.height * 0.9) ** 2) ** 0.5
            t = min(1.0, d / 0.62)
            t = t * t * (3 - 2 * t)
            a = (28, 42, 35)
            b = (6, 9, 8)
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    bg = small.resize((W, H), Image.BICUBIC)
    return add_grain(bg)


def add_grain(img):
    # +-3 levels of luminance noise: enough to break up banding in the dark.
    from PIL import ImageChops
    noise = Image.effect_noise(img.size, 24).convert('L').point(lambda v: max(0, min(6, (v - 128) // 8 + 3)))
    grain = Image.merge('RGB', [noise] * 3)
    return ImageChops.subtract(ImageChops.add(img, grain), Image.new('RGB', img.size, (3, 3, 3)))


def rounded(size, radius, fill=255):
    m = Image.new('L', (size[0] * SS, size[1] * SS), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] * SS - 1, size[1] * SS - 1), radius * SS, fill=fill)
    return m.resize(size, Image.LANCZOS)


def phone_layers(sw, sh):
    """Body (RGBA, with the screen hole) and screen mask for a screen sw x sh."""
    b = round(sw * BEZEL)
    r = round(sw * RADIUS)
    bw, bh = sw + 2 * b, sh + 2 * b
    body = Image.new('RGBA', (bw * SS, bh * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(body)
    # Titanium frame: a lighter rim, then the dark band, then the black bezel.
    d.rounded_rectangle((0, 0, bw * SS - 1, bh * SS - 1), (r + b) * SS, fill=(74, 79, 76, 255))
    e = 3 * SS
    d.rounded_rectangle((e, e, bw * SS - 1 - e, bh * SS - 1 - e), (r + b) * SS - e, fill=(24, 27, 25, 255))
    k = round(b * 0.42) * SS
    d.rounded_rectangle((k, k, bw * SS - 1 - k, bh * SS - 1 - k), (r + b) * SS - k, fill=(3, 3, 3, 255))
    hole = Image.new('L', body.size, 0)
    ImageDraw.Draw(hole).rounded_rectangle((b * SS, b * SS, (b + sw) * SS - 1, (b + sh) * SS - 1), r * SS, fill=255)
    alpha = body.getchannel('A')
    from PIL import ImageChops
    body.putalpha(ImageChops.subtract(alpha, hole))
    body = body.resize((bw, bh), Image.LANCZOS)
    screen_mask = rounded((sw, sh), r)
    return body, screen_mask, b


def shadow(canvas, box, radius, spread=70, alpha=150, dy=46):
    x0, y0, x1, y1 = box
    layer = Image.new('L', (W, H), 0)
    ImageDraw.Draw(layer).rounded_rectangle((x0 + 20, y0 + dy, x1 - 20, y1 + dy), radius, fill=alpha)
    layer = layer.filter(ImageFilter.GaussianBlur(spread))
    canvas.paste((0, 0, 0), (0, 0), layer)


def place(canvas, screen_img, cx, top, sw):
    sh = round(sw * screen_img.height / screen_img.width)
    body, mask, b = phone_layers(sw, sh)
    x = round(cx - sw / 2) - b
    y = top - b
    shadow(canvas, (x, y, x + body.width, y + body.height), round(sw * (RADIUS + BEZEL)))
    canvas.paste(body, (x, y), body)
    canvas.paste(screen_img.resize((sw, sh), Image.LANCZOS), (x + b, y + b), mask)
    return (x + b, y + b, sw, sh, mask)


random.seed(3)
bg = background()
base = bg.copy()
left = Image.open(left_path).convert('RGB')
right = Image.open(right_path).convert('RGB')
SIDE_W, SIDE_TOP, SIDE_DX = 540, 430, 700
CENTER_W, CENTER_TOP = 600, 132
place(base, left, W / 2 - SIDE_DX, SIDE_TOP, SIDE_W)
place(base, right, W / 2 + SIDE_DX, SIDE_TOP, SIDE_W)

files = sorted(f for f in os.listdir(frames_dir) if f.endswith('.jpg') or f.endswith('.png'))
first = Image.open(os.path.join(frames_dir, files[0])).convert('RGB')
# Draw the centre phone once with its first frame to get the geometry.
geo = place(base, first, W / 2, CENTER_TOP, CENTER_W)
sx, sy, sw, sh, mask = geo
for i, f in enumerate(files):
    frame = Image.open(os.path.join(frames_dir, f)).convert('RGB').resize((sw, sh), Image.LANCZOS)
    out = base.copy()
    out.paste(frame, (sx, sy), mask)
    out.save(os.path.join(out_dir, f'{i:05d}.jpg'), quality=93)
print('composited', len(files))
