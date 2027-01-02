# True-scale front/back mockups on black, plus a set overview with thumbnail and blur tests.
# Concept / review only: nothing is uploaded.
import sys, os, json, glob
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
import save3, mock as MK
from fronts import SLUG, BLANK

PO = f'{HERE}/print'
PV = f'{HERE}/preview'
os.makedirs(PV, exist_ok=True)

DESIGNS = {
    6: 'JESUS SAVES',
    8: 'PRAY FOR US',
    12: 'BY HIS WOUNDS',
    14: 'IT IS FINISHED',
}

def g(pat):
    r = glob.glob(pat)
    assert len(r) == 1, (pat, r)
    return r[0]

def back(n):
    return g(f'{PO}/{n:02d}_*REFINE-1130_*_back_black-garment*.png')

def front(n, lay='A'):
    b = BLANK[n]
    if b == 'BC3001':
        return g(f'{PO}/{n:02d}_*REFINE-1130_*_front-two-sided-{lay}_XS-M*black-garment*.png')
    return g(f'{PO}/{n:02d}_*REFINE-1130_*_front-two-sided-{lay}_all-sizes*black-garment*.png')

def grp(n):
    return {'BC3001': 'XSM', 'BC3501': 'ALL', 'M2580': 'ALL'}[BLANK[n]]

def fb_sheet(n, ppi=30, lay='A'):
    files = {'front': {(True, lay, grp(n)): front(n, lay)}, 'back': {True: back(n)}}
    S = save3.mock(n, files, lay, True, ppi=ppi)
    d = ImageDraw.Draw(S)
    d.rectangle([0, 0, S.width, int(1.0 * ppi)], fill=MK.BG)
    blank = '3001' if BLANK[n] == 'BC3001' else '3501'
    d.text((ppi, int(0.15 * ppi)),
           f'REFINE Nov 30 · #{n:02d} {DESIGNS[n]} · BC {blank} black, size M, TRUE SCALE ({ppi} px/in) · '
           f'front updated to match (cream L1, red echo) · back 12x16 in · concept only, nothing uploaded',
           font=MK.F(int(0.42 * ppi)), fill=(40, 40, 40))
    name = f'REFINE1130_{n:02d}_{SLUG[n]}_front-back_black-tee_M.png'
    path = f'{PV}/{name}'
    S.save(path, optimize=True)
    print(name, S.size, flush=True)
    return path, S

def tile(path, w, h, blur=False, bg=(26, 26, 28)):
    a = Image.open(path).convert('RGBA')
    t = Image.new('RGB', a.size, bg)
    t.paste(a, mask=a.split()[3])
    t = t.resize((w, h), Image.LANCZOS)
    return t.filter(ImageFilter.GaussianBlur(5)) if blur else t

def overview(metrics):
    """2x2 of the true-scale front/back sheets, plus a 1.2 in thumbnail + blur squint row."""
    sheets = []
    for n in (6, 8, 12, 14):
        p = g(f'{PV}/REFINE1130_{n:02d}_*_front-back_black-tee_M.png')
        im = Image.open(p).convert('RGB').crop((0, 36, Image.open(p).width, Image.open(p).height))
        sheets.append((n, im))
    target_h = 720
    scaled = []
    for n, im in sheets:
        s = target_h / im.height
        scaled.append((n, im.resize((int(im.width * s), target_h), Image.LANCZOS)))
    pad, gap = 40, 28
    row1_w = scaled[0][1].width + gap + scaled[1][1].width
    row2_w = scaled[2][1].width + gap + scaled[3][1].width
    grid_w = max(row1_w, row2_w)
    tw, th = 360, 480
    hier_h = 70 + th + 88
    head = 130
    W = pad * 2 + grid_w
    H = head + target_h + gap + target_h + 36 + hier_h + pad
    sheet = Image.new('RGB', (W, H), MK.BG)
    d = ImageDraw.Draw(sheet)
    d.text((pad, 22),
           'REFINE  Nov 30 2026  ·  06 / 08 / 12 / 14   ·   cream L1, red offset echo, soft-hand lines on the backs',
           font=MK.F(32), fill=(20, 20, 20))
    d.text((pad, 62),
           'Fronts updated to match (small-to-medium chest, cream with a red echo at most; no soft lines — the chest cap is too small for that recipe).  '
           'Row 3: 1.2 in back thumbnail and blur squint.  06/12/14 on a BC 3001 tee, 08 on a BC 3501 long-sleeve, size M.  '
           'Concept only — nothing uploaded, published or bought.  v3 files untouched.',
           font=MK.F(18), fill=(50, 50, 50))

    def place_row(items, y):
        total = sum(im.width for _, im in items) + gap * (len(items) - 1)
        x = pad + (grid_w - total) // 2
        for n, im in items:
            sheet.paste(im, (x, y))
            d.text((x, y - 26), f'#{n:02d}  {DESIGNS[n]}', font=MK.F(22), fill=(20, 20, 20))
            x += im.width + gap

    place_row(scaled[0:2], head)
    place_row(scaled[2:4], head + target_h + gap)
    y = head + target_h + gap + target_h + 36
    col_w = grid_w // 4
    for i, n in enumerate((6, 8, 12, 14)):
        x = pad + i * col_w
        bp = back(n)
        sheet.paste(tile(bp, tw, th), (x, y + 8))
        sheet.paste(tile(bp, tw, th, True), (x + tw + 16, y + 8))
        m = metrics[str(n)]
        ratio = f'L1 : top word  {m["L1_to_lead"]}×'
        if 'L1_to_verse' in m:
            ratio += f'    L1 : verse  {m["L1_to_verse"]}×'
        ink = (f'total ink {m["whole_back"]["ink_sq_in"]} sq in   '
               f'(cream {m["whole_back"]["cream_sq_in"]})   ·   L1 cap {m["heavy_cap_in"]} in')
        d.text((x, y + 8 + th + 10), ratio, font=MK.F(20), fill=(20, 20, 20))
        d.text((x, y + 8 + th + 36), ink, font=MK.F(16), fill=(50, 50, 50))
        d.text((x, y - 22), f'#{n:02d}  thumbnail / blur', font=MK.F(16), fill=(40, 40, 40))
    name = 'REFINE1130_set-overview_06-08-12-14_front-back_black_thumbnail-blur.png'
    path = f'{PV}/{name}'
    sheet.save(path, optimize=True)
    print(name, sheet.size, flush=True)
    return path

if __name__ == '__main__':
    metrics = json.load(open(f'{HERE}/work/metrics.json'))
    for n in (6, 8, 12, 14):
        fb_sheet(n)
    print('overview', overview(metrics))
