#!/usr/bin/env python3
"""Weekly Rosary thumbnail renderer (packaging kit, MB-20261215-11).

Renders a 1280x720 draft thumbnail from a pack's weekly_v1 metadata and one
provenance-cleared artwork. Draft asset for the review desk - nothing here
uploads or publishes anything.

  python3 make_thumbs.py --lang en --mystery joyful --date 2027-01-03 \
      --art packs/en/joyful/art-weekly/w1.jpg --out thumb-joyful-2027-01-03.png

Layout (spec section 6): kicker "THE ROSARY - WEEKLY", set name, one 5-word
promise line, date chip (the only purely-date element), arched art, quiet brand
line. One palette per set; readable at 168px wide is the design intent.
"""
import argparse, datetime, hashlib, json, os
import weekly_edition as weekly
from PIL import Image, ImageDraw, ImageFont, ImageOps

MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

def f(n, serif=False):
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVu' + ('Serif' if serif else 'Sans') + '.ttf', n)

def hex2rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

ap = argparse.ArgumentParser()
ap.add_argument('--lang', default='en')
ap.add_argument('--mystery', required=True, choices=['joyful', 'sorrowful', 'glorious', 'luminous'])
ap.add_argument('--date', required=True)
ap.add_argument('--art', required=True, help='artwork file with cleared provenance (ledger row)')
ap.add_argument('--out', required=True)
ap.add_argument('--packs-dir', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'packs'))
a = ap.parse_args()

pack = json.load(open(os.path.join(a.packs_dir, a.lang, a.mystery, 'pack.json')))
packdir = os.path.join(a.packs_dir, a.lang, a.mystery)
if a.lang != 'en' or weekly.weekly_mystery(datetime.date.fromisoformat(a.date)) != a.mystery:
    raise SystemExit('thumbnail must match the weekly English edition rotation')
config = weekly.load_config(os.path.dirname(os.path.abspath(__file__)), packdir, pack, None)
wk = config['wk']
with open(a.art, 'rb') as art_file:
    art_hash = hashlib.sha256(art_file.read()).hexdigest()
if art_hash not in {row['sha256'] for _, _, row in weekly.art_slots(config, require_rights=True)}:
    raise SystemExit('thumbnail image is not in the verified edition artwork ledger')
label = wk['thumb']['label']
c_dark, c_light = hex2rgb(wk['thumb']['colors'][0]), hex2rgb(wk['thumb']['colors'][1])
promise = wk['thumb']['promise']
if len(promise.split()) > 5:
    raise SystemExit(f'promise line must be at most 5 words: {promise!r}')
d = datetime.date.fromisoformat(a.date)

W, H = 1280, 720
im = Image.new('RGB', (W, H))
dr = ImageDraw.Draw(im)
for y in range(H):  # vertical gradient dark -> slightly lighter dark
    t = y / H
    im.paste(tuple(min(255, round(c + 14 * t)) for c in c_dark), (0, y, W, y + 1))

# arched art panel, right side
art = Image.open(a.art).convert('RGB')
aw, ah = 430, 560
art = ImageOps.fit(art, (aw, ah), Image.LANCZOS)
mask = Image.new('L', (aw, ah), 0)
md = ImageDraw.Draw(mask)
md.rectangle((0, aw // 2, aw, ah), fill=255)
md.ellipse((0, 0, aw, aw), fill=255)  # arched top
im.paste(art, (W - aw - 64, 80), mask)
dr.arc((W - aw - 64, 80, W - 64, 80 + aw), 180, 360, fill=c_light, width=3)
dr.line((W - aw - 64, 80 + aw // 2, W - aw - 64, 80 + ah), fill=c_light, width=3)
dr.line((W - 64, 80 + aw // 2, W - 64, 80 + ah), fill=c_light, width=3)
dr.line((W - aw - 64, 80 + ah, W - 64, 80 + ah), fill=c_light, width=3)

x = 64
dr.text((x, 88), 'THE ROSARY · WEEKLY', font=f(26), fill=c_light)
y = 150
lines = label.split()
for ln in lines:
    if dr.textlength(ln, font=f(88, True)) > 640:
        raise SystemExit(f'set-name line too wide at thumbnail scale: {ln!r}')
    dr.text((x, y), ln, font=f(88, True), fill='#f3eee6'); y += 104
y += 18
if dr.textlength(promise,font=f(42)) > 670:
    raise SystemExit('weekly thumbnail promise exceeds the safe width')
dr.text((x, y), promise, font=f(42), fill=c_light); y += 74
chip = f'SUNDAY · {MONTHS[d.month-1].upper()} {d.day}'
pad = 14
tw = dr.textlength(chip, font=f(33))
dr.rounded_rectangle((x, y, x + tw + 2 * pad, y + 55), radius=27, outline=c_light, width=2)
dr.text((x + pad, y + 8), chip, font=f(33), fill='#f3eee6')
dr.text((x, H - 64), 'marsharbel.com', font=f(24), fill='#c0b8ac')
im.save(a.out)
print('wrote', a.out)
