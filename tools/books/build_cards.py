"""Builds a book's character cards: public/books/<book>/<name>.webp (sticker with a white paper border) and
public/books/<book>/cards.json (outline polygon for the extruded card, size, facing).

  python3 tools/books/build_cards.py <book>        (from the repo root)

The list of cards is tools/books/<book>/cards.spec.json:
  "<card name>": { "src": file in tools/books/<book>/src (a cut-out with a clear background), or "atlas:<sprite>"
                          for a piece of the engine's art atlas,
                   "height": card height in world units (the hero is about 0.8),
                   "facing": which way the art looks: "right" | "left" | "front" (front never flips),
                   "bordered": true when the art already has its white sticker border }
Also writes cover.webp (the first card) for the shelf and the loading page."""
import json, os, sys, shutil
import numpy as np
import cv2
from PIL import Image

BOOK = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
SRC = f'tools/books/{BOOK}/src'
OUT = f'public/books/{BOOK}'
os.makedirs(OUT, exist_ok=True)
CARDS = {k: (v['src'], v['height'], v['facing'], v.get('bordered', False)) for k, v in json.load(open(f'tools/books/{BOOK}/cards.spec.json')).items()}
ATLAS = None
def atlas_sprite(name):
    global ATLAS
    if ATLAS is None:
        ATLAS = (np.array(Image.open('public/textures/art/atlas.webp').convert('RGBA')), json.load(open('public/textures/art/atlas.json'))['sprites'])
    img, sp = ATLAS
    x, y, w, h = sp[name]['rect']
    return img[y:y + h, x:x + w].copy()
MAXH = 512   # texture height cap (px)
BORDER = 0.035  # white paper border, fraction of the sprite height

def load(path):
    if 'atlas:' in path:
        a = atlas_sprite(path.split('atlas:')[1])
    else:
        a = np.array(Image.open(path).convert('RGBA'))
    ys, xs = np.nonzero(a[..., 3] > 8)
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return a

def add_border(a, px):
    h, w = a.shape[:2]
    pad = px + 4
    big = np.zeros((h + 2 * pad, w + 2 * pad, 4), np.uint8)
    big[pad:pad + h, pad:pad + w] = a
    alpha = (big[..., 3] > 100).astype(np.uint8) * 255
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * px + 1, 2 * px + 1))
    grown = cv2.dilate(alpha, k)
    grown = cv2.GaussianBlur(grown, (0, 0), px * 0.25)
    grown = ((grown > 110) * 255).astype(np.uint8)
    grown = cv2.GaussianBlur(grown, (3, 3), 0)  # soft 1 px edge
    white = np.zeros_like(big)
    white[..., :3] = (252, 250, 246)
    white[..., 3] = grown
    # art over the white sticker
    fa = big[..., 3:4].astype(np.float32) / 255
    out = white.astype(np.float32)
    out[..., :3] = big[..., :3] * fa + out[..., :3] * (1 - fa)
    out[..., 3] = np.maximum(grown, big[..., 3])
    return out.astype(np.uint8)

meta = {}
for name, (src, height, facing, bordered) in CARDS.items():
    a = load(os.path.join(SRC, src))
    scale = min(1.0, MAXH / a.shape[0])
    if scale < 1:
        a = np.array(Image.fromarray(a).resize((max(1, round(a.shape[1] * scale)), MAXH), Image.LANCZOS))
    if not bordered:
        # the film cut-outs are a touch paler than the book stickers: lift them to match
        rgb = Image.fromarray(a[..., :3])
        from PIL import ImageEnhance
        rgb = ImageEnhance.Contrast(ImageEnhance.Color(rgb).enhance(1.12)).enhance(1.05)
        a = np.dstack([np.array(rgb), a[..., 3]])
        a = add_border(a, max(4, round(a.shape[0] * BORDER)))
    else:
        ys, xs = np.nonzero(a[..., 3] > 8); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = a.shape[:2]
    # outline of the card (largest contour), simplified, normalised to 0..1 with y up
    m = (a[..., 3] > 96).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)
    c = cv2.approxPolyDP(c, max(1.0, h * 0.006), True)[:, 0, :]
    if cv2.contourArea(c.astype(np.float32), oriented=True) > 0:  # make it counter-clockwise in y-up space
        c = c[::-1]
    outline = [[round(float(x) / w, 4), round(1 - float(y) / h, 4)] for x, y in c]
    Image.fromarray(a, 'RGBA').save(os.path.join(OUT, name + '.webp'), quality=90, method=4)
    meta[name] = {'file': name + '.webp', 'height': height, 'aspect': round(w / h, 4), 'facing': facing, 'px': [w, h], 'outline': outline}
    print(name, w, h, len(outline))

json.dump(meta, open(os.path.join(OUT, 'cards.json'), 'w'), separators=(',', ':'))
shutil.copyfile(os.path.join(OUT, next(iter(CARDS)) + '.webp'), os.path.join(OUT, 'cover.webp'))
print(f'{len(CARDS)} cards -> {OUT}')
