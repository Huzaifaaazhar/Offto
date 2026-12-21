"""Draws the app icon: an ink map pin standing on contour lines, on warm paper. No letters, so a rename never touches it.
Everything is drawn at 4x and scaled down so the edges are smooth. Run: python3 scripts/make-icon.py"""
import math
from PIL import Image, ImageDraw

PAPER = (243, 238, 227, 255)
INK = (27, 25, 22, 255)
FAINT = (109, 102, 91, 255)
K = 4


def bez(p0, p1, p2, p3, n=40):
    out = []
    for i in range(n + 1):
        t = i / n
        a = (1 - t) ** 3; b = 3 * (1 - t) ** 2 * t; c = 3 * (1 - t) * t ** 2; d = t ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out


def pin_poly(cx, tip_y, h):
    """The pin from the app's own PIN_PATH (28 x 38), scaled so its height is h and its tip sits at (cx, tip_y)."""
    s = h / 36.0
    ox, oy = cx - 14 * s, tip_y - 36.5 * s
    P = lambda x, y: (ox + x * s, oy + y * s)
    pts = []
    pts += bez(P(14, 1), P(6.8, 1), P(1.5, 6.4), P(1.5, 13.2))
    pts += bez(P(1.5, 13.2), P(1.5, 22.5), P(14, 36.5), P(14, 36.5))
    pts += bez(P(14, 36.5), P(14, 36.5), P(26.5, 22.5), P(26.5, 13.2))
    pts += bez(P(26.5, 13.2), P(26.5, 6.4), P(21.2, 1), P(14, 1))
    hole = (P(14, 13.5), 5 * s)
    return pts, hole


def draw(size, with_bg, pin_h, ink=INK, rings=True, hole_color=None, mono=False):
    S = size * K
    im = Image.new('RGBA', (S, S), PAPER if with_bg else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx = S / 2
    tip_y = S * 0.66
    h = pin_h * K
    if rings:
        for rx, ry, w, col in ((0.30, 0.105, 0.012, FAINT), (0.20, 0.07, 0.012, FAINT), (0.10, 0.035, 0.012, FAINT)):
            box = [cx - rx * S, tip_y - ry * S, cx + rx * S, tip_y + ry * S]
            d.ellipse(box, outline=col, width=max(2, int(w * S)))
    pts, (hc, hr) = pin_poly(cx, tip_y, h)
    d.polygon(pts, fill=ink)
    if mono:
        # A themed icon is one flat shape, so the hole is cut out instead of painted.
        cut = Image.new('L', (S, S), 0)
        ImageDraw.Draw(cut).ellipse([hc[0] - hr, hc[1] - hr, hc[0] + hr, hc[1] + hr], fill=255)
        px = im.load(); cp = cut.load()
        for y in range(S):
            for x in range(S):
                if cp[x, y]: px[x, y] = (0, 0, 0, 0)
    else:
        d.ellipse([hc[0] - hr, hc[1] - hr, hc[0] + hr, hc[1] + hr], fill=hole_color or PAPER)
    return im.resize((size, size), Image.LANCZOS)


# The full icon (store listing and iOS): paper, rings, a big pin.
draw(1024, True, 560).convert('RGB').save('assets/icon.png')
# Android adaptive icon: the foreground keeps everything inside the middle 61% so no launcher mask can clip it.
draw(512, False, 250).save('assets/android-icon-foreground.png')
Image.new('RGBA', (512, 512), PAPER).save('assets/android-icon-background.png')
# Themed (monochrome) icon: one flat shape, no rings.
draw(432, False, 215, ink=(0, 0, 0, 255), rings=False, mono=True).save('assets/android-icon-monochrome.png')
# Splash and favicon.
draw(1024, False, 520).save('assets/splash-icon.png')
draw(48, True, 28, rings=False).save('assets/favicon.png')
print('icons written')
