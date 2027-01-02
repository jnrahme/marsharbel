#!/usr/bin/env python3
"""Blank draw-on Printful printable-area templates.

Image-only. Does not touch Printful or Shopify. Everything stays draft.

Official area sizes come from Printful File guidelines, public catalog
GraphQL query getGuidelinesAndTemplates for products 892 and 917
(www.printful.com/graphql, HTTP 200, 2026-12-01).
"""
from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = "/workspace/marsharbel-designer"
SYNC = os.path.join(ROOT, "printful-sync-2026-12-01")
OUT = os.path.join(SYNC, "placement-options")
WORK = os.path.join(OUT, "_work")

INTER = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"
SERIF_SB = "/usr/share/fonts/truetype/sand-box/custom/Source Serif Pro/SourceSerifPro-Semibold.ttf"
SERIF_RG = "/usr/share/fonts/truetype/sand-box/custom/Source Serif Pro/SourceSerifPro-Regular.ttf"

BG = (243, 240, 234)
INK = (28, 26, 23)
INK_2 = (90, 85, 79)
INK_3 = (140, 134, 126)
RULE = (196, 189, 179)
# Bright outline — not red, so Joey's phone markup stays distinct
AREA = (0, 140, 170)
AREA_FILL = (252, 249, 242, 210)
GRID = (0, 110, 135, 90)
GRID_STRONG = (0, 110, 135, 140)
GHOST = (160, 100, 40, 200)
COLLAR = (28, 26, 23, 200)
RIB_C = (120, 90, 60, 180)
CARD = (250, 247, 241)

SCALE = 3  # work at 3× the mockup crop for comfortable phone drawing


def font_inter(size, weight=400, opsz=None):
    f = ImageFont.truetype(INTER, size)
    if opsz is None:
        opsz = max(14, min(32, size))
    try:
        f.set_variation_by_axes([opsz, weight])
    except Exception:
        pass
    return f


def font_serif(size, semibold=True):
    return ImageFont.truetype(SERIF_SB if semibold else SERIF_RG, size)


def text_size(draw, text, font):
    b = draw.textbbox((0, 0), text, font=font)
    return b[2] - b[0], b[3] - b[1]


def wrap_text(text, font, max_w, draw):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        tw, _ = text_size(draw, trial, font)
        if tw <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def dashed_line(draw, p0, p1, fill, width=1, dash=8, gap=6):
    x0, y0 = p0
    x1, y1 = p1
    dx, dy = x1 - x0, y1 - y0
    length = (dx * dx + dy * dy) ** 0.5
    if length < 1:
        return
    ux, uy = dx / length, dy / length
    t = 0.0
    on = True
    while t < length:
        seg = dash if on else gap
        t2 = min(t + seg, length)
        if on:
            draw.line(
                [(x0 + ux * t, y0 + uy * t), (x0 + ux * t2, y0 + uy * t2)],
                fill=fill,
                width=width,
            )
        t = t2
        on = not on


def dashed_rect(draw, box, fill, width=2, dash=8, gap=6):
    x, y, w, h = box
    dashed_line(draw, (x, y), (x + w, y), fill, width, dash, gap)
    dashed_line(draw, (x + w, y), (x + w, y + h), fill, width, dash, gap)
    dashed_line(draw, (x + w, y + h), (x, y + h), fill, width, dash, gap)
    dashed_line(draw, (x, y + h), (x, y), fill, width, dash, gap)


def lift_garment(im: Image.Image) -> Image.Image:
    """Fade Vintage Black toward warm paper so red phone markup reads clearly."""
    arr = np.array(im.convert("RGB")).astype(np.float32)
    paper = np.array(BG, dtype=np.float32)
    lum = arr.mean(axis=2)
    # 1 on dark fabric, 0 on the white studio backdrop
    mask = np.clip((210 - lum) / 90.0, 0, 1)[..., None]
    lifted = arr * 0.46 + paper * 0.54
    out = arr * (1 - mask) + lifted * mask
    # backdrop → paper
    white = lum > 230
    out[white] = paper
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


@dataclass
class View:
    key: str
    title: str
    subtitle: str
    blank: str
    ppi: float
    display: tuple  # crop of the blank (ROI coords)
    collar_y: int
    hem_y: int
    rib_y: int | None
    collar_label: str
    # Official printable area, in inches, and its top-left in ROI coords
    area_w_in: float
    area_h_in: float
    area_x: float
    area_y: float
    area_label: str
    area_source: str  # "official" 
    # Current print ghost, inches + top-left in ROI coords
    ghost_w_in: float
    ghost_h_in: float
    ghost_x: float
    ghost_y: float
    ghost_label: str
    extra_notes: list[str]
    pocket_y: int | None = None


# --- Locked mockup coordinates (ROI / blank space), Dec 1 true-scale guides.
# Hoodie screenshots are size S; tee screenshots are size L.
# Official sizes: Printful File guidelines, GraphQL getGuidelinesAndTemplates.

# Hoodie front current strip (top-aligned in the original mockup)
HF_PPI = 19.60
HF_PRINT = (145, 126, 196, 51)  # 10.00 x ~2.60 in as placed
# Tee front current strip
TF_PPI = 20.90
TF_PRINT = (339, 139, 209, 54)

# Front strip size: 12 x 3.10 in file placed 10 in wide → 2.583 in tall
FRONT_W, FRONT_H = 10.0, 3.10 * 10.0 / 12.0  # 2.583

# Hoodie back top-aligned 11.5 x 15.333, official area 11.5 x 15.5
HB_PPI = 19.50
HB_PRINT = (128, 104, 224, 299)

# Tee back 12 x 16 fills the official standard area
TB_PPI = 20.80
TB_PRINT = (317, 82, 250, 333)


def _center_x(box):
    x, y, w, h = box
    return x + w / 2.0


VIEWS = [
    View(
        key="hoodie-front",
        title="Hoodie front",
        subtitle="Bella+Canvas 4719  ·  Printful 892  ·  Vintage Black  ·  size S",
        blank=os.path.join(WORK, "hoodie_front_blank.png"),
        ppi=HF_PPI,
        display=(0, 0, 500, 655),
        collar_y=110,
        hem_y=619,
        rib_y=562,
        collar_label="hood opening",
        area_w_in=10.0,
        area_h_in=10.0,
        area_x=HF_PRINT[0],
        area_y=HF_PRINT[1],  # inferred: same top as the top-aligned front
        area_label="Printable area  10 × 10 in",
        area_source="Official File guidelines: 10 × 10 in for S–M. L–3XL is 11 × 11 in (not this size S mockup).",
        ghost_w_in=FRONT_W,
        ghost_h_in=FRONT_H,
        ghost_x=HF_PRINT[0],
        ghost_y=HF_PRINT[1] + (10.0 - FRONT_H) / 2.0 * HF_PPI,  # middle snap
        ghost_label="Current print  10 × 2.58 in, centered",
        extra_notes=[
            "Area top is inferred from the Dec 1 top-aligned mockup (0.82 in below the hood opening, measured).",
            "The pouch pocket starts about 0.4 in below the 10 × 10 in box (measured on this mockup).",
        ],
        pocket_y=330,
    ),
    View(
        key="hoodie-back",
        title="Hoodie back",
        subtitle="Bella+Canvas 4719  ·  Printful 892  ·  Vintage Black  ·  size S",
        blank=os.path.join(WORK, "hoodie_back_blank.png"),
        ppi=HB_PPI,
        display=(0, 0, 500, 655),
        collar_y=96,
        hem_y=621,
        rib_y=564,
        collar_label="hood seam",
        area_w_in=11.5,
        area_h_in=15.5,
        area_x=HB_PRINT[0],
        area_y=HB_PRINT[1],
        area_label="Printable area  11.5 × 15.5 in",
        area_source="Official File guidelines: 11.5 × 15.5 in, all sizes. A separate Large back of 15 × 18 in exists on L–3XL only; not shown on this size S mockup.",
        ghost_w_in=11.5,
        ghost_h_in=15.333,
        ghost_x=HB_PRINT[0],
        ghost_y=HB_PRINT[1] + (15.5 - 15.333) / 2.0 * HB_PPI,  # middle snap in official area
        ghost_label="Current print  11.5 × 15.33 in, middle snap",
        extra_notes=[
            "Area top is inferred from the Dec 1 top-aligned mockup (0.41 in below the hood seam, measured).",
            "The hem rib starts 2.9 in above the hem (measured). Official height 15.5 in is 0.17 in taller than the current 15.33 in file, so the middle snap only moves about 0.08 in.",
        ],
    ),
    View(
        key="tee-front",
        title="Tee front",
        subtitle="Cotton Heritage MC1087  ·  Printful 917  ·  Vintage Black  ·  size L",
        blank=os.path.join(WORK, "tee_front_blank.png"),
        ppi=TF_PPI,
        display=(70, 16, 800, 670),
        collar_y=100,
        hem_y=654,
        rib_y=None,
        collar_label="collar seam",
        area_w_in=12.0,
        area_h_in=16.0,
        area_x=_center_x(TF_PRINT) - 12.0 * TF_PPI / 2.0,
        area_y=TF_PRINT[1],
        area_label="Printable area  12 × 16 in",
        area_source="Official File guidelines: 12 × 16 in standard front, all sizes. A separate Large front of 15 × 18 in is also offered; this template shows the standard placement used on the current drafts.",
        ghost_w_in=FRONT_W,
        ghost_h_in=FRONT_H,
        ghost_x=TF_PRINT[0],
        ghost_y=TF_PRINT[1] + (16.0 - FRONT_H) / 2.0 * TF_PPI,
        ghost_label="Current print  10 × 2.58 in, centered",
        extra_notes=[
            "Area top is inferred from the Dec 1 top-aligned mockup (1.87 in below the collar, measured).",
        ],
    ),
    View(
        key="tee-back",
        title="Tee back",
        subtitle="Cotton Heritage MC1087  ·  Printful 917  ·  Vintage Black  ·  size L",
        blank=os.path.join(WORK, "tee_back_blank.png"),
        ppi=TB_PPI,
        display=(70, 16, 800, 670),
        collar_y=58,
        hem_y=654,
        rib_y=None,
        collar_label="collar seam",
        area_w_in=12.0,
        area_h_in=16.0,
        area_x=TB_PRINT[0],
        area_y=TB_PRINT[1],
        area_label="Printable area  12 × 16 in",
        area_source="Official File guidelines: 12 × 16 in standard back, all sizes. A separate Large back of 15 × 18 in is also offered; this template shows the standard placement used on the current drafts.",
        ghost_w_in=12.0,
        ghost_h_in=16.0,
        ghost_x=TB_PRINT[0],
        ghost_y=TB_PRINT[1],
        ghost_label="Current print  12 × 16 in, fills the area (middle snap = top)",
        extra_notes=[
            "Area top is inferred from the Dec 1 top-aligned mockup (1.15 in below the collar, measured).",
        ],
    ),
]


def render_view(v: View, for_sheet: bool = False) -> Image.Image:
    raw = Image.open(v.blank).convert("RGB")
    dx0, dy0, dx1, dy1 = v.display
    dx1, dy1 = min(dx1, raw.width), min(dy1, raw.height)
    crop = lift_garment(raw).crop((dx0, dy0, dx1, dy1))
    s = SCALE
    garment = crop.resize((crop.width * s, crop.height * s), Image.Resampling.LANCZOS)

    # margins around the garment, in output pixels
    pad_l, pad_r = 132, 168
    pad_t, pad_b = 150, 230
    W = garment.width + pad_l + pad_r
    H = garment.height + pad_t + pad_b
    sheet = Image.new("RGB", (W, H), BG)
    sheet.paste(garment, (pad_l, pad_t))

    def X(x_roi):
        return int(round((x_roi - dx0) * s + pad_l))

    def Y(y_roi):
        return int(round((y_roi - dy0) * s + pad_t))

    ppi = v.ppi * s
    ax, ay = X(v.area_x), Y(v.area_y)
    aw, ah = int(round(v.area_w_in * ppi)), int(round(v.area_h_in * ppi))
    gx, gy = X(v.ghost_x), Y(v.ghost_y)
    gw, gh = int(round(v.ghost_w_in * ppi)), int(round(v.ghost_h_in * ppi))
    cy, hy = Y(v.collar_y), Y(v.hem_y)
    ry = Y(v.rib_y) if v.rib_y is not None else None

    ov = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    # Vellum inside the official print area
    d.rectangle([ax, ay, ax + aw, ay + ah], fill=AREA_FILL)

    # 1-inch grid
    # verticals (width)
    n_w = int(np.floor(v.area_w_in + 1e-6))
    for i in range(0, n_w + 1):
        x = ax + int(round(i * ppi))
        col = GRID_STRONG if i % 5 == 0 else GRID
        d.line([(x, ay), (x, ay + ah)], fill=col, width=1 if i % 5 else 1)
    if abs(v.area_w_in - n_w) > 0.05:
        d.line([(ax + aw, ay), (ax + aw, ay + ah)], fill=GRID_STRONG, width=1)
    n_h = int(np.floor(v.area_h_in + 1e-6))
    for j in range(0, n_h + 1):
        y = ay + int(round(j * ppi))
        col = GRID_STRONG if j % 5 == 0 else GRID
        d.line([(ax, y), (ax + aw, y)], fill=col, width=1)
    if abs(v.area_h_in - n_h) > 0.05:
        d.line([(ax, ay + ah), (ax + aw, ay + ah)], fill=GRID_STRONG, width=1)

    # Bright official-area outline (on top of the grid)
    d.rectangle([ax, ay, ax + aw, ay + ah], outline=AREA + (255,), width=4)

    # Ghost of the current print
    dashed_rect(d, (gx, gy, gw, gh), GHOST, width=3, dash=10, gap=7)

    # Collar / hood seam
    dashed_line(d, (ax - 24, cy), (ax + aw + 24, cy), COLLAR, width=2, dash=7, gap=5)

    # Hem
    dashed_line(d, (ax - 24, hy), (ax + aw + 24, hy), COLLAR, width=2, dash=7, gap=5)
    if ry is not None:
        dashed_line(d, (ax - 24, ry), (ax + aw + 24, ry), RIB_C, width=2, dash=6, gap=5)

    if v.pocket_y is not None:
        py = Y(v.pocket_y)
        dashed_line(d, (ax - 8, py), (ax + aw + 8, py), (90, 85, 79, 160), width=2, dash=6, gap=5)

    sheet = Image.alpha_composite(sheet.convert("RGBA"), ov).convert("RGB")
    d = ImageDraw.Draw(sheet)

    f_num = font_inter(18, 600, 16)
    f_num_sm = font_inter(15, 500, 14)
    f_lab = font_inter(18, 600, 16)
    f_lab2 = font_inter(15, 400, 14)
    f_title = font_serif(36, True)
    f_sub = font_inter(16, 400, 16)
    f_body = font_inter(15, 400, 15)
    f_h = font_inter(16, 650, 15)
    f_chip = font_inter(16, 650, 14)

    def chip(xy, text, bg, fg=(252, 249, 242), font=f_chip):
        tw, th = text_size(d, text, font)
        x, y = xy
        pad_x, pad_y = 8, 4
        d.rounded_rectangle([x, y, x + tw + pad_x * 2, y + th + pad_y * 2], radius=5, fill=bg)
        bbox = d.textbbox((0, 0), text, font=font)
        d.text((x + pad_x - bbox[0], y + pad_y - bbox[1]), text, font=font, fill=fg)
        return tw + pad_x * 2, th + pad_y * 2

    # Inch numbers: height always on the left, outside the box.
    # Width numbers go above the box when there is room under the collar;
    # otherwise they sit just inside the top edge so they do not hit the seam.
    tight_top = (ay - cy) < 34
    top_y = ay + 6 if tight_top else ay - 28
    top_fill = AREA if not tight_top else (0, 100, 125)
    for i in range(0, n_w + 1):
        x = ax + int(round(i * ppi))
        label = str(i)
        tw, th = text_size(d, label, f_num)
        d.text((x - tw / 2, top_y), label, font=f_num, fill=top_fill)
    if abs(v.area_w_in - n_w) > 0.05:
        label = f"{v.area_w_in:g}"
        tw, th = text_size(d, label, f_num_sm)
        d.text((ax + aw - tw / 2, top_y), label, font=f_num_sm, fill=top_fill)
    for j in range(0, n_h + 1):
        y = ay + int(round(j * ppi))
        label = str(j)
        tw, th = text_size(d, label, f_num)
        d.text((ax - 8 - tw, y - th / 2), label, font=f_num, fill=AREA)
    if abs(v.area_h_in - n_h) > 0.05:
        label = f"{v.area_h_in:g}"
        tw, th = text_size(d, label, f_num_sm)
        d.text((ax - 8 - tw, ay + ah - th / 2), label, font=f_num_sm, fill=AREA)
    in_tw, _ = text_size(d, "in", f_num_sm)
    d.text((ax - 8 - in_tw, top_y), "in", font=f_num_sm, fill=top_fill)

    # Area and ghost labels sit OUTSIDE the draw box, to the right.
    label_x = ax + aw + 14
    chip((label_x, ay + 2), v.area_label, AREA)
    ghost_fills = (abs(v.ghost_w_in - v.area_w_in) < 0.15 and abs(v.ghost_h_in - v.area_h_in) < 0.25)
    if not ghost_fills:
        chip((label_x, int(gy + gh / 2) - 14), v.ghost_label, (140, 90, 40))
    else:
        # Current print nearly fills the official area — one note, no second overlapping box label inside.
        chip((label_x, ay + 36), v.ghost_label, (140, 90, 40))

    # Collar / hem labels, further right so they clear the chips when possible
    seam_x = label_x
    d.text((seam_x, cy - 22 if abs(cy - ay) < 40 else cy - 10), v.collar_label, font=f_lab, fill=INK)
    d.text((seam_x, hy - 10), "hem", font=f_lab, fill=INK)
    if ry is not None:
        d.text((seam_x, ry - 10), "hem rib", font=f_lab, fill=INK_2)
    if v.pocket_y is not None:
        d.text((seam_x, Y(v.pocket_y) - 10), "pocket", font=f_lab, fill=INK_2)

    # Collar-to-hem ruler in the right margin
    ruler_x = W - 78
    d.line([(ruler_x, cy), (ruler_x, hy)], fill=INK, width=2)
    # ticks every inch from the collar
    collar_to_hem = (v.hem_y - v.collar_y) / v.ppi
    max_in = int(np.floor(collar_to_hem + 1e-6))
    for i in range(0, max_in + 1):
        y = cy + int(round(i * ppi))
        if y > hy + 2:
            break
        long = i % 5 == 0
        d.line([(ruler_x, y), (ruler_x + (14 if long else 8), y)], fill=INK, width=2 if long else 1)
        if long or i == 0:
            d.text((ruler_x + 18, y - 8), str(i), font=f_num_sm, fill=INK)
    # hem tick
    d.line([(ruler_x, hy), (ruler_x + 14, hy)], fill=INK, width=2)
    d.text((ruler_x + 18, hy - 8), f"{collar_to_hem:.1f}", font=f_num_sm, fill=INK)
    # small caption rotated? keep upright
    d.text((ruler_x - 8, cy - 36), "collar", font=f_lab2, fill=INK_2)
    d.text((ruler_x - 8, hy + 12), "to hem, in", font=f_lab2, fill=INK_2)
    # connector from garment to ruler
    dashed_line(d, (ax + aw + 24, cy), (ruler_x, cy), (28, 26, 23, 140), width=1, dash=4, gap=4)
    dashed_line(d, (ax + aw + 24, hy), (ruler_x, hy), (28, 26, 23, 140), width=1, dash=4, gap=4)

    # Title block
    d.text((pad_l, 28), v.title, font=f_title, fill=INK)
    d.text((pad_l, 74), v.subtitle, font=f_sub, fill=INK_2)

    # Footer notes
    fy = pad_t + garment.height + 16
    notes = [
        v.area_source,
        *v.extra_notes,
        "Bright outline = Printful’s printable area. Dashed gold = where the current print sits. Grid = 1 inch. Draw in red inside the box.",
    ]
    y = fy
    for i, note in enumerate(notes):
        font = f_h if i == 0 else f_body
        fill = INK if i == 0 else INK_2
        for line in wrap_text(note, font, W - pad_l - 40, d):
            d.text((pad_l, y), line, font=font, fill=fill)
            y += 20
        y += 4

    return sheet


def build():
    os.makedirs(OUT, exist_ok=True)
    singles = {}
    for v in VIEWS:
        im = render_view(v)
        path = os.path.join(OUT, f"printable-area_{v.key}.png")
        im.save(path)
        singles[v.key] = (im, path)
        print(f"view {v.key} {im.size} -> {path}")

    # Combined 2x2: same inches-to-pixels on every garment (true scale across the sheet).
    TARGET_PPI = 42.0  # pixels per inch of garment on the combined sheet
    thumbs = []
    for v in VIEWS:
        im, _ = singles[v.key]
        src_ppi = v.ppi * SCALE
        scale = TARGET_PPI / src_ppi
        th = im.resize((int(round(im.width * scale)), int(round(im.height * scale))), Image.Resampling.LANCZOS)
        thumbs.append(th)

    card_w = max(t.width for t in thumbs)
    max_h = max(t.height for t in thumbs)
    padded = []
    for th in thumbs:
        canvas = Image.new("RGB", (card_w, max_h), BG)
        canvas.paste(th, ((card_w - th.width) // 2, 0))
        padded.append(canvas)

    margin, gutter = 48, 28
    header_h, footer_h = 230, 340
    W = margin * 2 + card_w * 2 + gutter
    H = margin + header_h + max_h * 2 + gutter + footer_h + margin
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)

    f_title = font_serif(56, True)
    f_sub = font_inter(24, 400, 20)
    f_foot_h = font_inter(20, 650, 16)
    f_foot = font_inter(21, 400, 16)

    y = margin
    title = "Printable-area draw template"
    d.text((margin, y), title, font=f_title, fill=INK)
    y += 56
    sub = (
        "These are the areas Printful can print on the current Marsharbel drafts. "
        "The bright box is the official printable area. The dashed gold outline is where the print sits today "
        "(front 10 × 2.58 in strip, centered; back on the middle snap). The grid is 1 inch. "
        "Open a panel on your phone and draw in red where you want it. Vintage Black. Image only; everything stays draft."
    )
    for line in wrap_text(sub, f_sub, W - 2 * margin, d):
        d.text((margin, y), line, font=f_sub, fill=INK_2)
        y += 32
    y = margin + header_h

    positions = [
        (margin, y),
        (margin + card_w + gutter, y),
        (margin, y + max_h + gutter),
        (margin + card_w + gutter, y + max_h + gutter),
    ]
    for (x, yy), th in zip(positions, padded):
        sheet.paste(th, (x, yy))

    fy = y + max_h * 2 + gutter + 16
    d.line([(margin, fy), (W - margin, fy)], fill=RULE, width=1)
    fy += 16
    footers = [
        ("Official print areas  —  Printful File guidelines, 1 Dec 2026",
         "From the public catalog (GraphQL getGuidelinesAndTemplates) for products 892 and 917. "
         "Hoodie 892 DTG: front 10 × 10 in (S–M) and 11 × 11 in (L–3XL); back 11.5 × 15.5 in (all sizes). "
         "A separate Large back of 15 × 18 in is offered on the hoodie in L–3XL only and is not drawn on this size S mockup. "
         "Tee 917 DTG: standard front and back 12 × 16 in (all sizes). A separate Large front and back of 15 × 18 in is also offered on the tee; these templates show the standard placement used on the current drafts."),
        ("What is inferred",
         "The official guidelines give the size of each area, not its offset from the collar. "
         "The top edge of each box is inferred from the Dec 1 top-aligned Printful mockups (the same true-scale photos as the earlier guides). "
         "Horizontal position is centered on the current print. "
         "Collar-to-hem inch marks are measured on these mockups."),
        ("How to use this",
         "Open this sheet or one of the larger single-view PNGs on your phone, draw in red inside the bright box, and send it back. "
         "Nothing goes live or gets paid for until you say yes."),
    ]
    for head, para in footers:
        d.text((margin, fy), head.upper(), font=f_foot_h, fill=INK)
        fy += 28
        for line in wrap_text(para, f_foot, W - 2 * margin, d):
            d.text((margin, fy), line, font=f_foot, fill=INK_2)
            fy += 28
        fy += 14

    png = os.path.join(OUT, "printable-area_draw-template.png")
    jpg = os.path.join(OUT, "printable-area_draw-template.jpg")
    sheet.save(png)
    chat = sheet.resize((1600, int(round(1600 * sheet.height / sheet.width))), Image.Resampling.LANCZOS)
    chat.convert("RGB").save(jpg, quality=88, optimize=True, progressive=True)
    print(f"sheet {sheet.size} -> {png}")
    print(f"jpg {chat.size} {os.path.getsize(jpg)} bytes -> {jpg}")


if __name__ == "__main__":
    build()
