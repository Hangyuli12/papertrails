"""Builds the Cloud Valley character cards: public/nilo/<name>.webp (sticker with a white paper border) + public/nilo/cards.json
(outline polygon for the extruded card, size, facing). Sources in tools/nilo/src are cut-outs of the Talepine book art
(public/stickers/cloud and the Nilo film cut-outs). Run from the repo root:  python3 tools/nilo/build_cards.py"""
import json, os
import numpy as np
import cv2
from PIL import Image

SRC = 'tools/nilo/src'
OUT = 'public/nilo'
os.makedirs(OUT, exist_ok=True)

# name: (source file, card height in world units, facing of the art, already has a sticker border?)
CARDS = {
    'nilo_idle':   ('st_pip.png', 0.8, 'right', False),
    'nilo_run':    ('g_run.png', 0.8, 'right', False),
    'nilo_blow':   ('nilo_blow.png', 0.76, 'right', False),
    'nilo_sigh':   ('g_sigh.png', 0.78, 'right', False),
    'nilo_puff':   ('nilo_puff.png', 0.8, 'left', False),
    'nilo_oops':   ('nilo_oops.png', 0.8, 'front', False),
    'nilo_hold':   ('nilo_hold.png', 0.76, 'front', False),
    'nilo_happy':  ('nilo_happy.png', 0.82, 'right', False),
    'nilo_shy':    ('nilo_shy.png', 0.78, 'front', False),
    'nilo_sit':    ('g_sit.png', 0.72, 'right', False),
    'nilo_fly':    ('g_fly.png', 0.7, 'right', False),
    'nilo_cloud':  ('nilo_on_cloud.png', 0.9, 'right', False),
    'cloud_smile': ('st_cloud.png', 0.52, 'front', True),
    'cloud_sad':   ('cloud_sad.png', 0.5, 'front', False),
    'cloud_ask':   ('cloud_ask.png', 0.5, 'front', False),
    'cloud_happy': ('cloud_happy.png', 0.52, 'front', False),
    'cloud_scared':('cloud_scared.png', 0.5, 'front', False),
    'cloud_gasp':  ('cloud_gasp.png', 0.52, 'front', False),
    'cloud_tumble':('cloud_tumble.png', 0.5, 'front', False),
    'family':      ('st_family.png', 1.05, 'front', True),
    'baker_wave':  ('baker_wave.png', 0.6, 'front', False),
    'baker_laugh': ('baker_laugh.png', 0.6, 'front', False),
    'windmill':    ('tower.png', 1.7, 'front', False),
    'windmill_wave': ('tower_wave.png', 1.7, 'front', False),
    'windmill_laugh': ('tower_laugh.png', 1.7, 'front', False),
    'sails':       ('sails.png', 1.3, 'front', False),
    'hat':         ('hat.png', 0.2, 'front', False),
    'dandelion':   ('st_dandelion.png', 0.56, 'front', True),
    'ladybug':     ('st_ladybug.png', 0.13, 'right', True),
    # the purple ridge and the valley's green rim, cut from the (recoloured) art atlas
    'ridge_a':     ('atlas:mountains_rocks_0', 2.4, 'front', True),
    'ridge_b':     ('atlas:mountains_rocks_1', 2.1, 'front', True),
    'tree_a':      ('atlas:trees_a_1', 1.5, 'front', True),
    'tree_b':      ('atlas:trees_a_4', 1.35, 'front', True),
    'hill_a':      ('atlas:hills_0', 1.0, 'front', True),
    'hill_b':      ('atlas:hills_2', 0.9, 'front', True),
    'bush_a':      ('atlas:bushes_1', 0.4, 'front', True),
}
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
