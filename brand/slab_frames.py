#!/usr/bin/env python3
"""Site slab parts, so any work can be shown in its slab without composing 518 images.

  python3 brand/slab_frames.py

Writes to web/img/:
  frame-mortal.webp, frame-hero.webp, frame-olympian.webp
      the slab with its art window cut out (the mat shadow and the corner seal
      are kept as a translucent overlay). CSS puts the work's image behind it.
  slab-back.webp
      the same case holding the sealed card back, for the reverse of a flip.
Prints the art window as percentages of the frame, for styles.css."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[0] = ROOT
import slab_compose as S
from brand import brand as B

PAPER, KEY = (244, 242, 236), (255, 0, 255)
OUT = os.path.join(ROOT, 'web', 'img')

def build(tier, grade, art=None):
    base = Image.open(S.BASE).convert('RGBA')
    x0, y0, x1, y1 = S.ART_BOX
    base.paste(art if art else Image.new('RGB', (x1 - x0, y1 - y0), PAPER), (x0, y0))
    sh = Image.new('L', base.size, 0)
    ImageDraw.Draw(sh).rectangle(S.ART_BOX, outline=80, width=10)
    sh = sh.filter(ImageFilter.GaussianBlur(8))
    base = Image.composite(Image.alpha_composite(base, Image.new('RGBA', base.size, (0, 0, 0, 90))), base, sh)
    d = ImageDraw.Draw(base)
    gx0, gy0, gx1, gy1 = S.GRADE_BOX; gcx = (gx0 + gx1) // 2
    d.text((gcx, gy0 + 62), grade, font=S.grade_font(grade, 124), fill=B.ACID, anchor='mm')
    B.tracked(d, (gcx, gy1 - 34), tier.upper(), B.font('sansb', 21), B.BONE, 21 * 0.34, anchor='m')
    if not art: base.alpha_composite(B.seal(230, (70, 70, 66), alpha=215), (x1 - 150, y1 - 90))
    hs = S.holo_seal(170).rotate(-8, expand=True, resample=Image.BICUBIC)
    base.alpha_composite(hs, (1445, 168))
    return base

def finish(img):
    img = img.crop(img.getchannel('A').getbbox()); img.thumbnail((2000, 1000), Image.LANCZOS); return img

def frame(tier, grade):
    full = build(tier, grade)
    marker = full.copy(); ImageDraw.Draw(marker).rectangle(S.ART_BOX, fill=KEY + (255,))
    cut, cutm = S.cut_background(full), S.cut_background(marker)
    a, m = np.asarray(cut).astype(float), np.asarray(cutm).astype(float)
    hole = (np.abs(m[..., :3] - np.array(KEY)).sum(axis=2) < 90) & (m[..., 3] > 200)
    # Inside the window keep only what darkens the paper: the mat's inner shadow and the seal.
    lum = a[..., :3].mean(axis=2) / (sum(PAPER) / 3)
    over = np.clip(1 - lum, 0, 1) * 255
    out = a.copy()
    out[hole, 0], out[hole, 1], out[hole, 2] = 46, 46, 43
    out[hole, 3] = over[hole]
    ys, xs = np.where(hole); box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    img = Image.fromarray(out.astype('uint8'), 'RGBA'); bb = img.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    # the alpha bbox must be the slab's outline, not the hole
    solid = Image.fromarray(np.where(hole, 255, out[..., 3]).astype('uint8'), 'L').getbbox()
    win = [(box[0] - solid[0]) / (solid[2] - solid[0]), (box[1] - solid[1]) / (solid[3] - solid[1]), (box[2] - solid[0]) / (solid[2] - solid[0]), (box[3] - solid[1]) / (solid[3] - solid[1])]
    img = img.crop(solid); img.thumbnail((2000, 1000), Image.LANCZOS)
    img.save(os.path.join(OUT, f'frame-{tier.lower()}.webp'), quality=90, method=5)
    return img.size, win

def back():
    x0, y0, x1, y1 = S.ART_BOX; w, h = x1 - x0, y1 - y0
    card = Image.open(os.path.join(OUT, 'card-back.jpg')).convert('RGB')
    art = Image.new('RGB', (w, h), card.getpixel((card.width // 2, 6)))
    k = min(w / card.width, h / card.height); c = card.resize((round(card.width * k), round(card.height * k)), Image.LANCZOS)
    art.paste(c, ((w - c.width) // 2, (h - c.height) // 2))
    img = finish(S.cut_background(build('Sealed', 'Λ', art)))
    img.save(os.path.join(OUT, 'slab-back.webp'), quality=90, method=5); return img.size

if __name__ == '__main__':
    for tier, grade in [('Mortal', 'VII'), ('Hero', 'X'), ('Olympian', 'Ω')]:
        size, win = frame(tier, grade)
        print(tier, size, 'window left %.2f%% top %.2f%% right %.2f%% bottom %.2f%%' % (win[0] * 100, win[1] * 100, (1 - win[2]) * 100, (1 - win[3]) * 100))
    print('back', back())
