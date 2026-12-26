# True-scale front/back mockups on a SAND tee + black-vs-sand overview with thumbnail and blur squint rows.
# Mock art is the print file with a no-underbase simulation (ink x garment / 255). Concept only, nothing uploaded.
import sys, os, json, glob, numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, '/workspace/marsharbel-designer/practice-2026-11-30/src')
import save3, mock as MK
from fronts import SLUG, BLANK
SAND = (0xD9, 0xCB, 0xAE)
MK.LIGHT = SAND
PO, PV, SIM = f'{HERE}/print', f'{HERE}/preview', f'{HERE}/work/sim'
REF = '/workspace/marsharbel-designer/refine-2026-11-30/print'
os.makedirs(PV, exist_ok=True); os.makedirs(SIM, exist_ok=True)
NAMES = {6: 'JESUS SAVES', 8: 'PRAY FOR US', 12: 'BY HIS WOUNDS', 14: 'IT IS FINISHED'}
def g(pat):
    r = glob.glob(pat); assert len(r) == 1, (pat, r); return r[0]
def sim(path):
    out = f'{SIM}/{os.path.basename(path)}'
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
        a = np.array(Image.open(path).convert('RGBA')).astype(float)
        a[..., :3] = a[..., :3] * np.array(SAND) / 255.0
        Image.fromarray(a.astype(np.uint8), 'RGBA').save(out)
    return out
def back(n, v='A'): return g(f'{PO}/{n:02d}_*PRACTICE-1201-{v}_*_back_*.png')
def front(n, lay='A'):
    k = 'XS-M' if BLANK[n] == 'BC3001' else 'all-sizes'
    return g(f'{PO}/{n:02d}_*PRACTICE-1201_*_front-two-sided-{lay}_{k}*.png')
def grp(n): return {'BC3001': 'XSM', 'BC3501': 'ALL', 'M2580': 'ALL'}[BLANK[n]]
def fb_sheet(n, v='A', lay='A', ppi=30):
    files = {'front': {(False, lay, grp(n)): sim(front(n, lay))}, 'back': {False: sim(back(n, v))}}
    S = save3.mock(n, files, lay, False, ppi=ppi)
    d = ImageDraw.Draw(S); d.rectangle([0, 0, S.width, int(1.0 * ppi)], fill=MK.BG)
    blank = {'BC3001': 'BC 3001 tee', 'BC3501': 'BC 3501 long-sleeve'}[BLANK[n]]
    d.text((ppi, int(0.15 * ppi)), f'PRACTICE Dec 1 · #{n:02d} {NAMES[n]} · variant {v} · {blank} on SAND (#D9CBAE, screen approx.), size M, '
           f'TRUE SCALE ({ppi} px/in) · ink shown multiplied by the garment (no-underbase sim) · concept only, nothing uploaded',
           font=MK.F(int(0.42 * ppi)), fill=(40, 40, 40))
    name = f'PRACTICE1201_{n:02d}{v}' + ('' if lay == 'A' else f'-front{lay}') + f'_{SLUG[n]}_front-back_sand-tee_M.png'
    S.save(f'{PV}/{name}', optimize=True); print(name, S.size, flush=True)
    return f'{PV}/{name}'
def tile(path, w, h, bg, blur=False, mult=False):
    a = Image.open(sim(path) if mult else path).convert('RGBA')
    t = Image.new('RGB', a.size, bg); t.paste(a, mask=a.split()[3]); t = t.resize((w, h), Image.LANCZOS)
    return t.filter(ImageFilter.GaussianBlur(5)) if blur else t
def overview(M):
    F = MK.F; pad, gap = 40, 26
    sheets = [(k, Image.open(g(f'{PV}/PRACTICE1201_{k}_*_front-back_sand-tee_M.png')).convert('RGB')) for k in ('06A', '08A', '12A', '14A')]
    sheets = [(k, im.crop((0, 36, im.width, im.height))) for k, im in sheets]
    th = 600; sheets = [(k, im.resize((int(im.width * th / im.height), th), Image.LANCZOS)) for k, im in sheets]
    gw = sum(im.width for _, im in sheets) + gap * 3
    tw, tht = 330, 440
    cols = [('06', 6, 'A'), ('06', 6, 'B'), ('08', 8, 'A'), ('12', 12, 'A'), ('14', 14, 'A')]
    grp_w = 2 * tw + 10 + 330
    W = max(pad * 2 + gw, pad * 2 + len(cols) * grp_w + (len(cols) - 1) * 34)
    head = 120; sec2 = head + th + gap + 90
    H = sec2 + 30 + 2 * tht + 20 + 150 + pad
    S = Image.new('RGB', (W, H), MK.BG); d = ImageDraw.Draw(S)
    d.text((pad, 20), 'PRACTICE  Dec 1 2026  ·  06 / 08 / 12 / 14 light-garment colorway (SAND) of the approved Nov 30 black system', font=F(32), fill=(20, 20, 20))
    d.text((pad, 62), 'L1 goes INK #111111 with the RED #AB2328 echo kept (red on one word only), support words BROWN #6B4E2A (gold family) / WARM-GREY #5E5850 (silver family), '
           'engraving in INK, rays DEEP-GOLD / GREY halftone. Same type, sizes and layout as the approved black files.', font=F(18), fill=(50, 50, 50))
    d.text((pad, 86), 'Mockups: ink multiplied by sand (no-underbase sim). Sand #D9CBAE is a screen approximation, not a measured swatch. Concept only: nothing uploaded, published or bought.',
           font=F(18), fill=(50, 50, 50))
    x0 = pad + (W - 2 * pad - gw) // 2
    x = x0
    for i, (k, im) in enumerate(sheets):
        y = head + 10
        S.paste(im, (x, y)); x += im.width + gap; d.text((x - im.width - gap + 6, y + 4), f'#{k[:2]} {NAMES[int(k[:2])]} · sand · front + back', font=F(18), fill=(20, 20, 20))
    y = sec2
    d.text((pad, y - 40), 'Black (approved Nov 30)  vs  Sand (this practice): small thumbnails (top) and the same with a 5 px blur squint (bottom).  Number = L1 contrast mass ÷ top word (target ≥ 3×).', font=F(22), fill=(20, 20, 20))
    for i, (lab, n, v) in enumerate(cols):
        x = pad + i * (grp_w + 34)
        bk = g(f'{REF}/{n:02d}_*_back_black-garment*.png'); sd = back(n, v)
        tiles = [tile(bk, tw, tht, (26, 26, 28)), tile(sd, tw, tht, SAND, mult=True),
                 tile(bk, tw, tht, (26, 26, 28), True), tile(sd, tw, tht, SAND, True, True)]
        for j, t in enumerate(tiles):
            S.paste(t, (x + (j % 2) * (tw + 10) + (j // 2) * 0, y + (j // 2) * (tht + 14)))
        # right half: blur pair is placed below; use the remaining width for text
        m = M[f'{n}{v}']['sand_mult']; mb = M[f'{n}_black_ref']
        tx = x + 2 * (tw + 10)
        title = {('06', 'A'): '06 A · INK L1 + red echo', ('06', 'B'): '06 B · RED L1 + ink echo', ('08', 'A'): '08 A · line-tone ink panel',
                 ('12', 'A'): '12 A · INK L1 + red echo', ('14', 'A'): '14 A · IT IS warm grey'}[(lab, v)]
        d.text((tx, y), title, font=F(23), fill=(20, 20, 20))
        lines = [f'L1 : top word', f'  black {mb["L1_to_lead"]}×   sand {m["L1_to_lead"]}×']
        if 'L1_to_verse' in m: lines += ['L1 : verse', f'  black {mb.get("L1_to_verse", "13.43")}×   sand {m["L1_to_verse"]}×']
        if 'L1_to_pre' in m: lines += ['L1 : WE ARE', f'  sand {m["L1_to_pre"]}×']
        lines += ['L1 : hero band', f'  black {mb["L1_to_hero_band"]}×   sand {m["L1_to_hero_band"]}×',
                  f'total ink {m["total_ink_sq_in"]} sq in', f'L1 cap {m["heavy_cap_in"]} in']
        for k_, t in enumerate(lines):
            d.text((tx, y + 40 + 30 * k_), t, font=F(21), fill=(40, 40, 40))
        d.text((x, y + 2 * tht + 20), 'black   |   sand', font=F(15), fill=(80, 80, 80))
    name = 'PRACTICE1201_set-overview_light-garment_front-back.png'
    S.save(f'{PV}/{name}', optimize=True); print(name, S.size, flush=True)
if __name__ == '__main__':
    M = json.load(open(f'{HERE}/work/metrics.json'))
    if 'nosheets' not in sys.argv:
        for n in (6, 8, 12, 14): fb_sheet(n)
        fb_sheet(6, 'B'); fb_sheet(8, 'S'); fb_sheet(14, 'A', 'B')
    overview(M)
