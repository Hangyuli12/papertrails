"""Cloud Valley background music: two seamless loops (day, night) in the style of the film score
(music box, pizzicato, harp, soft pads; C major). Pure numpy. Writes public/books/cloud/music/{day,night}.mp3 via ffmpeg.
Run from the repo root: python3 tools/books/cloud/make_music.py"""
import numpy as np, subprocess, wave, os
from scipy.signal import butter, lfilter

SR = 44100
rng = np.random.default_rng(5)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(d * SR)) / SR
def box(m, d=1.6, v=1.0):
    t = tt(d); f = hz(m)
    return (np.sin(2*np.pi*f*t) * np.exp(-t*3.2) + 0.35*np.sin(2*np.pi*2*f*t) * np.exp(-t*5) + 0.12*np.sin(2*np.pi*4.01*f*t) * np.exp(-t*9)) * v * np.minimum(1, t * 400)
def pad(ms, d, v=0.12):
    t = tt(d); s = np.zeros_like(t)
    for m in ms:
        f = hz(m); s += np.sin(2*np.pi*f*t + 0.4*np.sin(2*np.pi*0.3*t)) + 0.3*np.sin(2*np.pi*2*f*t)
    return s * np.minimum(1, t / 0.8) * np.minimum(1, (d - t) / 1.0) * v / len(ms)
def pizz(m, v=1.0):
    t = tt(0.5); f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.5*np.sin(2*np.pi*2*f*t) + 0.25*np.sin(2*np.pi*3*f*t)) * np.exp(-t*11) * v
def harp(m, v=1.0):
    t = tt(2.2); f = hz(m)
    return (np.sin(2*np.pi*f*t) + 0.4*np.sin(2*np.pi*2*f*t) * np.exp(-t*3) + 0.2*np.sin(2*np.pi*3*f*t) * np.exp(-t*6)) * np.exp(-t*1.8) * v * np.minimum(1, t * 300)

CH = dict(C=[48,55,60,64,67], F=[41,53,57,60,65], G=[43,50,55,59,62], Am=[45,52,57,60,64], Dm=[38,50,53,57,62], Em=[40,52,55,59,64])
def tones(ch, lo=67, hi=88):
    pcs = {m % 12 for m in CH[ch]}
    return [m for m in range(lo, hi) if m % 12 in pcs]
THEME = [(76,0),(79,.5),(84,1),(83,1.75),(81,2),(79,2.5),(76,3),(79,3.5),(77,4),(81,4.5),(84,5),(86,5.75),(84,6),(79,6.5),(76,7),(72,7.5)]

def render(length, build, tail=4.0):
    n = int((length + tail) * SR)
    bus = np.zeros((n, 2))
    def add(sig, t, pan=0.0, gain=1.0):
        i = int(t * SR); k = min(len(sig), n - i)
        if k <= 0: return
        bus[i:i+k, 0] += sig[:k] * gain * (1 - pan) ** 0.5; bus[i:i+k, 1] += sig[:k] * gain * (1 + pan) ** 0.5
    build(add)
    L = int(length * SR)
    loop = bus[:L].copy()
    loop[:n - L] += bus[L:]  # fold the ringing tail onto the start: the loop joins without a click
    # a touch of room (two short echoes) and a gentle high cut
    for d, g in ((0.11, 0.22), (0.23, 0.12)):
        k = int(d * SR); loop += np.roll(loop, k, axis=0) * g
    b, a = butter(2, 7000, fs=SR)
    loop = lfilter(b, a, loop, axis=0)
    return loop / (np.abs(loop).max() + 1e-9) * 0.7

def day(add):
    # 8 bars of music box over pads, the theme, 8 bars of pizzicato, the theme again (64 s at 2 s a bar)
    r = np.random.default_rng(1)
    prog = ['C','F','C','G','Am','F','G','C']
    t = 0.0
    for rep, style in enumerate(['box', 'theme', 'pizz', 'theme']):
        for k, ch in enumerate(prog):
            add(pad(CH[ch][:4], 2.6, 0.10), t)
            if style == 'box':
                ts = tones(ch); last = None
                for j in range(4):
                    if r.random() < 0.75:
                        m = ts[int(r.integers(0, len(ts)))] if last is None else min(ts, key=lambda x: abs(x - last - r.integers(-5, 6)))
                        last = m; add(box(m, 1.4, 0.30), t + j * 0.5, pan=r.uniform(-.3, .3))
                add(pizz(CH[ch][0], 0.45), t)
            elif style == 'pizz':
                for j in range(4):
                    m = CH[ch][0] if j % 2 == 0 else CH[ch][2 + (j // 2) % 2]
                    add(pizz(m + (12 if j % 2 else 0), 0.38), t + j * 0.5, pan=-0.15 if j % 2 else 0.1)
                if r.random() < 0.6: add(box(tones(ch)[int(r.integers(2, 6))], 1.0, 0.2), t + 0.75, pan=0.3)
            else:
                for j, m in enumerate(CH[ch][:4]): add(harp(m + 12, 0.13), t + j * 0.5, pan=-0.3)
            t += 2.0
        if style == 'theme':
            t0 = t - 16.0
            for rp in range(2):
                for m, b in THEME: add(box(m, 2.0, 0.40), t0 + (b + 8 * rp) * 1.0, pan=0.1)

def night(add):
    # slow and sparse: harp arpeggios and a few music-box notes (48 s)
    r = np.random.default_rng(17)
    prog = ['C','Am','F','G','C','Em','F','G']
    t = 0.0
    for k, ch in enumerate(prog):
        add(pad(CH[ch][:4], 6.6, 0.11), t)
        ts = tones(ch, 55, 86)
        for j in range(8): add(harp(ts[(j * 2) % len(ts)], 0.13), t + j * 0.75, pan=-0.4 + 0.1 * j)
        add(box(tones(ch)[int(r.integers(0, 5))], 2.4, 0.22), t + 0.4, pan=0.2)
        if k % 2: add(box(tones(ch)[int(r.integers(2, 6))], 2.4, 0.16), t + 3.4, pan=-0.2)
        t += 6.0

def write(name, x):
    os.makedirs('public/books/cloud/music', exist_ok=True)
    wav = f'/tmp/nilo_{name}.wav'
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-b:a', '96k', f'public/books/cloud/music/{name}.mp3'], check=True)

write('day', render(64.0, day))
write('night', render(48.0, night))
print('ok')
