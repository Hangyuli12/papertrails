"""Turns a book's recorded lines into the game's voice files and checks them against the story.

  python3 tools/books/build_voice.py <book>        (from the repo root; needs ffmpeg)

Takes:  tools/books/<book>/voice-in/<ID>.(wav|m4a|mp3|flac)   one file per line, named by the line's id
Writes: public/books/<book>/voice/<ID>.mp3                    mono, 64 kbit/s, loudness -16 LUFS
The ids and their text are in src/books/<book>/lines.js; the script lists lines with no take and takes with no line."""
import os, re, subprocess, sys

BOOK = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
IN = f'tools/books/{BOOK}/voice-in'
OUT = f'public/books/{BOOK}/voice'
os.makedirs(OUT, exist_ok=True)
ids = re.findall(r"^\s*(\w+):\s*'", open(f'src/books/{BOOK}/lines.js', encoding='utf8').read(), re.M)
made = 0
for f in sorted(os.listdir(IN)) if os.path.isdir(IN) else []:
    name, ext = os.path.splitext(f)
    if ext.lower() not in ('.wav', '.m4a', '.mp3', '.flac'):
        continue
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(IN, f), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
                    '-ac', '1', '-ar', '44100', '-b:a', '64k', os.path.join(OUT, name + '.mp3')], check=True)
    made += 1
have = {os.path.splitext(f)[0] for f in os.listdir(OUT) if f.endswith('.mp3')}
print(f'{made} takes encoded, {len(have)} voice files in {OUT}')
missing = [i for i in ids if i not in have]
extra = sorted(have - set(ids))
if missing: print('lines with no take (shown as text only):', ' '.join(missing))
if extra: print('takes with no line in lines.js:', ' '.join(extra))
