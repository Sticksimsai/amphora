#!/usr/bin/env python3
"""Build series1/induction-list.csv from the Season I register.

  python3 series1/build-induction.py 0.35        # box price in HYPE

Only works that have an image on the site (web/works.json) are listed. Marks
are ratios of the box price, as exact decimals: Mortal 0.7x, Hero 2.1x,
Olympian 7.0x. Order is the registration order, so on a fresh deploy the
on-chain artworkId of a work is its row number here (the vault counts from 1).
induct.ts records the real ids as it goes and writes web/artworks.json."""
import csv, json, os, sys
from decimal import Decimal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOX = Decimal(sys.argv[1] if len(sys.argv) > 1 else '0.35')
CLASS = {'MORTAL': (Decimal('0.7'), 1, 'VII', 300), 'HERO': (Decimal('2.1'), 2, 'X', 25), 'OLYMPIAN': (Decimal('7.0'), 3, 'Ω', 5)}
on_site = {w[0] for w in json.load(open(os.path.join(ROOT, 'web', 'works.json')))}
rows = [r for r in csv.DictReader(open(os.path.join(ROOT, 'amphora-season1-collection.csv'))) if r['id'] in on_site]
out = os.path.join(ROOT, 'series1', 'induction-list.csv')
with open(out, 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['id', 'title', 'class', 'cap', 'markHype', 'tier', 'grade', 'series'])
    for r in rows:
        ratio, tier, grade, cap = CLASS[r['machine_class']]
        assert ',' not in r['title'], r['title']          # induct.ts splits on commas
        assert int(r['suggested_edition_cap']) == cap, r['id']
        w.writerow([r['id'], r['title'], r['machine_class'], cap, format((BOX * ratio).normalize(), 'f'), tier, grade, 'Season I — The Fractured Fresco'])
print(f'{len(rows)} works -> {out}  (box {BOX} HYPE)')
