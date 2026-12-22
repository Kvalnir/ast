#!/usr/bin/env python3
"""The digit reader for screenshots: assets/js/digits.js.

A network of 256 inputs, 40 in the middle and 10 out (the nine digits, and "not a
digit"), trained on the digits of about ninety typefaces, in 8 bits a weight. It is
what assets/js/scan.js reads a board with.

Not part of the usual rebuild. It needs numpy, Pillow and fontTools, and a folder of
fonts, which is not in the repo:

    python3 tools/digits.py FOLDER            # .ttf, .otf or .woff, any number

The files that made the present one are the latin subsets of the @fontsource
packages on npm. Fourteen families were kept back from it to test on first, and it
got 99.8% of their digits; the one that ships was then trained on all of them. It is
seeded, so the same fonts give the same file.
"""
import base64
import glob
import io
import os
import random
import sys
import zlib
from multiprocessing import Pool

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SIDE, MIDDLE, ROUNDS = 16, 40, 24
OTHER = '/×#%?AKXMW+HNRVY&'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'js', 'digits.js')


def shrink(v, thr=.4):
    """Cut close, and averaged down to 16 by 16. scan.js does the same sum."""
    ys, xs = np.where(v > thr)
    if len(ys) < 6:
        return None
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    h, w = y1 - y0, x1 - x0
    s = SIDE / max(h, w)
    W, H = max(1, int(w * s + .5)), max(1, int(h * s + .5))
    im = Image.fromarray((v[y0:y1, x0:x1] * 255).astype('uint8')).resize((W, H), Image.BOX)
    out = np.zeros((SIDE, SIDE), 'uint8')
    oy, ox = (SIDE - H) // 2, (SIDE - W) // 2
    out[oy:oy + H, ox:ox + W] = np.asarray(im)
    return out


def samples(path):
    """Every digit of one font: large and small, straight, turned, slanted, soft."""
    seed = zlib.crc32(os.path.basename(path).encode())
    rnd, npr = random.Random(seed), np.random.default_rng(seed)
    X, Y = [], []
    try:
        f = TTFont(path)
        f.flavor = None
        b = io.BytesIO()
        f.save(b)
        has = f.getBestCmap()
    except Exception:
        return X, Y

    def draw(ch, size):
        font = ImageFont.truetype(io.BytesIO(b.getvalue()), size)
        im = Image.new('L', (size * 2, size * 2), 0)
        ImageDraw.Draw(im).text((size * .4 + rnd.random(), size * .3 + rnd.random()), ch, font=font, fill=255)
        return im

    for ch in '123456789':
        if ord(ch) not in has:
            continue
        for k in range(12):
            size = rnd.choice([14, 17, 20, 24, 28, 34, 42, 55, 70, 90])
            im = draw(ch, size)
            if k % 3 == 1:
                im = im.rotate(rnd.uniform(-5, 5), resample=Image.BICUBIC)
            if k % 3 == 2:
                im = im.transform(im.size, Image.AFFINE, (1, rnd.uniform(-.16, .16), 0, 0, 1, 0), resample=Image.BICUBIC)
            if rnd.random() < .35:
                im = im.filter(ImageFilter.GaussianBlur(rnd.uniform(.2, .035 * size)))
            v = np.asarray(im).astype('float32') / 255
            if v.max() <= 0:
                continue
            v = np.clip(v / v.max(), 0, 1) ** rnd.uniform(.6, 1.5)
            if rnd.random() < .3:
                v = np.clip(v + npr.normal(0, .05, v.shape), 0, 1)
            n = shrink(v)
            if n is not None:
                X.append(n)
                Y.append(int(ch) - 1)
    for ch in OTHER:
        if ord(ch) not in has or rnd.random() < .6:
            continue
        n = shrink(np.asarray(draw(ch, rnd.choice([18, 28, 45]))).astype('float32') / 255)
        if n is not None:
            X.append(n)
            Y.append(9)
    return X, Y


def train(X, Y):
    rng = np.random.default_rng(1)
    X = X.reshape(len(X), -1).astype('float32') / 255
    P = [rng.normal(0, .08, (SIDE * SIDE, MIDDLE)).astype('float32'), np.zeros(MIDDLE, 'float32'),
         rng.normal(0, .1, (MIDDLE, 10)).astype('float32'), np.zeros(10, 'float32')]
    M, V, t, B = [np.zeros_like(p) for p in P], [np.zeros_like(p) for p in P], 0, 256
    for e in range(ROUNDS):
        order = rng.permutation(len(X))
        lr = 2e-3 * .5 * (1 + np.cos(np.pi * e / ROUNDS)) + 2e-5
        for i in range(0, len(X), B):
            j = order[i:i + B]
            x, y = X[j], Y[j]
            s = rng.integers(0, 5)          # a pixel to one side, now and then
            if s:
                x = np.roll(x.reshape(-1, SIDE, SIDE), [(0, 1), (0, -1), (1, 0), (-1, 0)][s - 1], (1, 2)).reshape(-1, SIDE * SIDE)
            h = np.maximum(0, x @ P[0] + P[1])
            z = h @ P[2] + P[3]
            p = np.exp(z - z.max(1, keepdims=True))
            p /= p.sum(1, keepdims=True)
            want = np.full_like(p, .02 / 9)
            want[np.arange(len(y)), y] = .98
            g = (p - want) / len(y)
            gh = g @ P[2].T * (h > 0)
            t += 1
            for k, G in enumerate([x.T @ gh + 1e-5 * P[0], gh.sum(0), h.T @ g + 1e-5 * P[2], g.sum(0)]):
                M[k] = .9 * M[k] + .1 * G
                V[k] = .999 * V[k] + .001 * G * G
                P[k] -= lr * (M[k] / (1 - .9 ** t)) / (np.sqrt(V[k] / (1 - .999 ** t)) + 1e-8)
    return P


def main(folder):
    paths = sorted(p for p in glob.glob(os.path.join(folder, '**', '*'), recursive=True)
                   if p.lower().endswith(('.ttf', '.otf', '.woff')))
    if not paths:
        sys.exit('No fonts in ' + folder)
    with Pool() as pool:
        got = pool.map(samples, paths, chunksize=8)
    X = np.array([x for g in got for x in g[0]])
    Y = np.array([y for g in got for y in g[1]])
    W1, b1, W2, b2 = train(X, Y)
    small = []
    for w in (W1, W2):
        s = float(np.abs(w).max()) / 127
        small.append((np.round(w / s).astype('int8'), s))
    raw = small[0][0].tobytes() + small[1][0].tobytes() + b1.astype('<f4').tobytes() + b2.astype('<f4').tobytes()
    x = X.reshape(len(X), -1).astype('float32') / 255
    z = np.maximum(0, x @ (small[0][0] * small[0][1]) + b1) @ (small[1][0] * small[1][1]) + b2
    print(len(paths), 'fonts,', len(X), 'pictures, right on', f'{(z.argmax(1) == Y).mean():.4%}')
    with open(OUT, 'w') as f:
        f.write('/* digits.js \u2014 which digit a small picture is. Made by tools/digits.py; read by scan.js. */\n'
                '(function (root) {\n  \'use strict\';\n  root.SudokuDigits = {\n'
                f'    n: {SIDE * SIDE}, h: {MIDDLE}, out: 10, s1: {small[0][1]:.8g}, s2: {small[1][1]:.8g},\n'
                f'    data: \'{base64.b64encode(raw).decode()}\'\n  }};\n'
                '})(typeof window !== \'undefined\' ? window : globalThis);\n')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
