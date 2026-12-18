"""Cloud Valley repaint of the art atlas: autumn foliage -> spring greens, far hills / mountains -> the book's purple ridge.
Run once from the repo root:  python3 tools/books/recolor_atlas.py <original atlas.webp>  (writes public/textures/art/atlas.webp).
Only pixels inside the listed sprites' rectangles change; trunks, berries, roofs and ink keep their colours."""
import json, sys
import numpy as np
from PIL import Image

src = sys.argv[1]
meta = json.load(open('public/textures/art/atlas.json'))['sprites']
im = Image.open(src).convert('RGBA')
a = np.array(im)
hsv = np.array(im.convert('RGB').convert('HSV')).astype(np.float32)  # H,S,V in 0..255

GREEN = {'tree', 'bush', 'hill', 'pine', 'reeds', 'fern', 'flower_bed'}
PURPLE = {'mountain'}

def shift(region_hsv, lo, hi, target, smin, vmin, sat_gain=1.0, val_gain=1.0, spread=0.55):
    h, s, v = region_hsv[..., 0], region_hsv[..., 1], region_hsv[..., 2]
    m = (h >= lo) & (h <= hi) & (s >= smin) & (v >= vmin)
    # keep the relative hue variation (lighter / darker leaves), compressed around the target hue
    centre = (lo + hi) / 2
    h2 = target + (h - centre) * spread
    region_hsv[..., 0] = np.where(m, np.mod(h2, 256), h)
    region_hsv[..., 1] = np.where(m, np.clip(s * sat_gain, 0, 255), s)
    region_hsv[..., 2] = np.where(m, np.clip(v * val_gain, 0, 255), v)
    return m

n = 0
for name, sp in meta.items():
    kind = sp.get('kind')
    if kind not in GREEN and kind not in PURPLE:
        continue
    x, y, w, h = sp['rect']
    reg = hsv[y:y + h, x:x + w].copy()
    if kind in GREEN:
        # orange / ochre / olive foliage (hue 8..60 deg on a 0..255 scale = 6..43) -> fresh leaf green (~100 deg = 71)
        shift(reg, 6, 45, 70, smin=70, vmin=95, sat_gain=0.92, val_gain=1.0)
    else:
        # terracotta mountains -> lilac / periwinkle ridge (~250 deg = 177)
        shift(reg, 0, 40, 182, smin=40, vmin=80, sat_gain=0.85, val_gain=1.02, spread=0.4)
    hsv[y:y + h, x:x + w] = reg
    n += 1

rgb = np.array(Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB'))
out = np.dstack([rgb, a[..., 3]])
Image.fromarray(out, 'RGBA').save('public/textures/art/atlas.webp', quality=92, method=4)
print('recoloured', n, 'sprites')
