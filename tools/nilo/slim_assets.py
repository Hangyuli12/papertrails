"""Shrinks the download for phones (run from the repo root, once; idempotent):
  - paper detail maps and the animal sheet: PNG -> WebP, normals re-encoded
  - a 2048 px copy of the 4096 px art atlas for the low / med quality (phones)
  - tiles.glb.gz next to tiles.glb (the loader inflates it with DecompressionStream)
  - game_icons.png quantized to 256 colours
Updates textures/manifest.json and art/animals.json to point at the new files."""
import json, os, gzip, shutil
from PIL import Image
T = 'public/textures/'
man = json.load(open(T + 'manifest.json'))
def to_webp(rel, q=90):
    src = T + rel
    dst = os.path.splitext(src)[0] + '.webp'
    if os.path.exists(src):
        Image.open(src).save(dst, 'WEBP', quality=q, method=6)
        os.remove(src)
    return os.path.splitext(rel)[0] + '.webp'
for key, e in man.items():
    if not isinstance(e, dict) or 'file' not in e: continue
    f = e['file']
    if f.endswith('.png') and f not in ('paper/blue_noise.png', 'paper/paper_rough.png'):
        e['file'] = to_webp(f)
    elif f.endswith('_normal.jpg') and os.path.getsize(T + f) > 400000:
        Image.open(T + f).save(T + f, 'JPEG', quality=84, optimize=True)
    if f == 'art/atlas.webp' and 'fileSmall' not in e:
        im = Image.open(T + f).resize((2048, 2048), Image.LANCZOS)
        im.save(T + 'art/atlas_2k.webp', 'WEBP', quality=88, method=6)
        e['fileSmall'] = 'art/atlas_2k.webp'
    if 'bytes' in e: e['bytes'] = os.path.getsize(T + e['file'])
json.dump(man, open(T + 'manifest.json', 'w'), indent=1)
aj = json.load(open(T + 'art/animals.json'))
if os.path.exists(T + 'art/animals.png'):
    Image.open(T + 'art/animals.png').save(T + 'art/animals.webp', 'WEBP', quality=88, method=6)
    os.remove(T + 'art/animals.png')
    aj['image'] = 'animals.webp'
    json.dump(aj, open(T + 'art/animals.json', 'w'))
gi = T + 'art/game_icons.png'
im = Image.open(gi)
if im.mode != 'P':
    im.quantize(256, method=Image.FASTOCTREE, dither=Image.NONE).save(gi, optimize=False)
with open('public/models/tiles.glb', 'rb') as a, gzip.GzipFile('public/models/tiles.glb.gz', 'wb', compresslevel=9, mtime=0) as b:
    shutil.copyfileobj(a, b)
print('ok')
