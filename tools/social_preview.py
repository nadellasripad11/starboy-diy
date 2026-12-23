"""Draws images/social_preview.png (1280x640), the picture GitHub and chat apps
show when someone shares the repo link. Same look as the website: the blue
cutting mat, white handwriting, yellow highlighter, and the black chrome star
with his mint eyes.

    python3 tools/social_preview.py

Upload the result in GitHub: Settings -> General -> Social preview.
Uses macOS system fonts (Bradley Hand, Menlo).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 1280, 640
MAT, MAT_DEEP = (42, 111, 219), (31, 92, 194)
WHITE, HL, PEN, MINT = (255, 255, 255), (255, 225, 77), (29, 36, 51), (143, 243, 234)
HAND = "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf"
MONO = "/System/Library/Fonts/Menlo.ttc"


def font(path, size):
    return ImageFont.truetype(path, size)


img = Image.new("RGB", (W, H), MAT)
d = ImageDraw.Draw(img, "RGBA")

# the mat: big squares every 100px, dots every 20px
for x in range(0, W, 100):
    d.line([(x, 0), (x, H)], fill=(255, 255, 255, 40), width=1)
for y in range(0, H, 100):
    d.line([(0, y), (W, y)], fill=(255, 255, 255, 40), width=1)
for x in range(10, W, 20):
    for y in range(10, H, 20):
        d.ellipse([x - 1.2, y - 1.2, x + 1.2, y + 1.2], fill=(255, 255, 255, 95))

# rulers along the top and left edge
R = 22
d.rectangle([0, 0, W, R], fill=MAT_DEEP)
d.rectangle([0, 0, R, H], fill=MAT_DEEP)
d.line([(0, R), (W, R)], fill=(255, 255, 255, 110))
d.line([(R, 0), (R, H)], fill=(255, 255, 255, 110))
small = font(MONO, 10)
for x in range(R, W, 10):
    big = (x - R) % 100 == 0
    d.line([(x, R - (10 if big else 5)), (x, R)], fill=(255, 255, 255, 230 if big else 150))
    if big and x > R:
        d.text((x + 3, 3), str((x - R) // 100), font=small, fill=WHITE)
for y in range(R, H, 10):
    big = (y - R) % 100 == 0
    d.line([(R - (10 if big else 5), y), (R, y)], fill=(255, 255, 255, 230 if big else 150))
    if big and y > R:
        d.text((3, y + 2), str((y - R) // 100), font=small, fill=WHITE)
d.text((4, 6), "cm", font=font(MONO, 8), fill=WHITE)

# ── left: the words ──
x0 = 86
label = font(MONO, 15)
d.rectangle([x0, 92, x0 + 286, 122], outline=WHITE, width=2)
d.text((x0 + 12, 98), "OPEN SOURCE · BUILD GUIDE", font=label, fill=WHITE)

title = font(HAND, 104)
d.text((x0 - 4, 140), "starboy", font=title, fill=WHITE)
# highlighter behind "diy"
tw = d.textlength("diy", font=title)
d.rectangle([x0 + 2, 292, x0 + tw + 18, 326], fill=HL)
d.text((x0 - 4, 240), "diy", font=title, fill=WHITE)

sub = font(HAND, 38)
d.text((x0, 404), "a pocket pet you build by hand.", font=sub, fill=WHITE)
d.text((x0, 450), "shake him, he gets dizzy.", font=sub, fill=(255, 255, 255, 200))

tags = font(MONO, 17)
tx = x0
for t in ["ESP32-C3", "3D PRINTED", "10,000 EYE LOOKS"]:
    w = d.textlength(t, font=tags)
    d.rectangle([tx, 524, tx + w + 24, 558], outline=WHITE, width=2, fill=(12, 31, 71, 70))
    d.text((tx + 12, 531), t, font=tags, fill=WHITE)
    tx += w + 40

# ── right: the star, with a dashed outline drawn around him like a detail callout ──
cx, cy, size = 930, 330, 560
star = Image.open(ROOT / "web" / "shell_cut.png").convert("RGBA").resize((size, size), Image.LANCZOS)

# the screen sits centred at 46% of the cut-out's width; paint his mint eyes into it
scr = size * 0.46
eyes = Image.new("RGBA", (240, 240), (0, 0, 0, 0))
e = ImageDraw.Draw(eyes)
for side in (-1, 1):
    ex = 120 + side * 52
    e.ellipse([ex - 48, 120 - 56, ex + 48, 120 + 56], fill=MINT + (255,))
    px = ex - side * 24   # the tiny 'dot' pupils sit toward the middle
    e.ellipse([px - 6, 114 - 6, px + 6, 114 + 6], fill=(14, 77, 83, 255))
eyes = eyes.resize((int(scr), int(scr)), Image.LANCZOS)
mask = Image.new("L", eyes.size, 0)
ImageDraw.Draw(mask).ellipse([0, 0, eyes.size[0] - 1, eyes.size[1] - 1], fill=255)
glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
ImageDraw.Draw(glow).ellipse([size / 2 - scr / 2 - 14, size / 2 - scr / 2 - 14, size / 2 + scr / 2 + 14, size / 2 + scr / 2 + 14], fill=MINT + (120,))
glow = glow.filter(ImageFilter.GaussianBlur(18))

layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ox, oy = cx - size // 2, cy - size // 2
layer.alpha_composite(glow, (ox, oy))
layer.alpha_composite(star, (ox, oy))
eye_layer = Image.new("RGBA", eyes.size, (0, 0, 0, 0))
eye_layer.paste(eyes, (0, 0), mask)
layer.alpha_composite(eye_layer, (int(cx - scr / 2), int(cy - scr / 2)))
img = Image.alpha_composite(img.convert("RGBA"), layer)

d = ImageDraw.Draw(img, "RGBA")
# a dimension line over the top of him, like the drawing on the site
d.line([(cx - 250, 58), (cx + 250, 58)], fill=WHITE, width=2)
for ex in (cx - 250, cx + 250):
    d.line([(ex, 48), (ex, 92)], fill=WHITE, width=2)
d.polygon([(cx - 250, 58), (cx - 236, 52), (cx - 236, 64)], fill=WHITE)
d.polygon([(cx + 250, 58), (cx + 236, 52), (cx + 236, 64)], fill=WHITE)
dim = font(MONO, 15)
w = d.textlength("64.0 mm", font=dim)
d.rectangle([cx - w / 2 - 8, 48, cx + w / 2 + 8, 68], fill=MAT)
d.text((cx - w / 2, 49), "64.0 mm", font=dim, fill=WHITE)

# title block, bottom right
tb = font(MONO, 12)
bx, by = W - 300, H - 70
d.rectangle([bx, by, W - 36, H - 30], outline=WHITE, width=2, fill=(31, 92, 194, 220))
d.line([(bx + 150, by), (bx + 150, H - 30)], fill=(255, 255, 255, 120))
d.text((bx + 10, by + 6), "DRAWN BY", font=font(MONO, 9), fill=(255, 255, 255, 170))
d.text((bx + 10, by + 20), "sripadbuilds", font=tb, fill=WHITE)
d.text((bx + 160, by + 6), "LICENSE", font=font(MONO, 9), fill=(255, 255, 255, 170))
d.text((bx + 160, by + 20), "MIT", font=tb, fill=WHITE)

out = ROOT / "images" / "social_preview.png"
img.convert("RGB").save(out, optimize=True)
print(out, img.size)
