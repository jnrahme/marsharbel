#!/usr/bin/env python3
"""Jesus Saves — lower-back / tag-zone placement comparison.

Image-only. Does not touch Printful or Shopify. Everything stays draft.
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
BACK_PATH = os.path.join(
    ROOT,
    "refine-2026-11-30/print/06_jesus-saves_REFINE-1130_BC3001_back_black-garment_GOLD+CREAM+RED_3600x4800_12.00x16.00in_300dpi.png",
)

INTER = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"
SERIF_SB = "/usr/share/fonts/truetype/sand-box/custom/Source Serif Pro/SourceSerifPro-Semibold.ttf"
SERIF_RG = "/usr/share/fonts/truetype/sand-box/custom/Source Serif Pro/SourceSerifPro-Regular.ttf"

BG = (243, 240, 234)
INK = (28, 26, 23)
INK_2 = (90, 85, 79)
INK_3 = (140, 134, 126)
RULE = (196, 189, 179)
LINE = (232, 220, 186)
ZONE = (212, 196, 150, 70)  # 2–4 in band, low-opacity cream
WARN = (155, 58, 47)
FITS_C = (40, 90, 60)
CHIP_BG = (28, 26, 23, 210)
CHIP_FG = (243, 238, 226)
CARD = (250, 247, 241)
CARD_RULE = (180, 170, 155)

# True-scale measurements from the Dec 1 Printful mockup guide
# (template-matched PPI; seams picked on the same crops).
HOODIE = dict(
    blank=os.path.join(WORK, "hoodie_back_blank.png"),
    ppi=19.50,
    # original TOP-aligned full print box in the blank's crop
    print_box=(128, 104, 224, 299),  # 11.5 x 15.333 in
    width_in=11.5,
    height_in=15.333,
    collar_y=96,   # visible hood seam
    rib_y=564,     # top of hem rib
    hem_y=621,     # bottom of waistband
    close_box=(50, 0, 440, 640),
    # Joey: middle snap dropped about 0.17 in from top-aligned
    middle_drop_in=0.17,
    label="Hoodie back",
    meta="Bella+Canvas 4719  ·  Printful 892  ·  Vintage Black  ·  size S",
)
TEE = dict(
    blank=os.path.join(WORK, "tee_back_blank.png"),
    ppi=20.80,
    print_box=(317, 82, 250, 333),  # 12 x 16 in
    width_in=12.0,
    height_in=16.0,
    collar_y=58,
    rib_y=None,
    hem_y=654,
    close_box=(200, 20, 690, 668),
    middle_drop_in=0.0,  # unchanged from top; fills the 16 in area
    label="Tee back",
    meta="Cotton Heritage MC1087  ·  Printful 917  ·  Vintage Black  ·  size L",
)

# Small lower-back logo: 3.5 in wide, aspect of the 12×16 file kept.
LOGO_W_IN = 3.5
LOGO_H_IN = 3.5 * 16.0 / 12.0  # 4.667 in
TAG_HEIGHTS = (4.0, 3.5, 3.0, 2.5, 2.0)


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


def dashed_hline(draw, x0, y, x1, width=1, fill=LINE, dash=5, gap=4):
    x = x0
    while x < x1:
        x2 = min(x + dash, x1)
        draw.line([(x, y), (x2, y)], fill=fill, width=width)
        x += dash + gap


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


def composite_print(blank: Image.Image, print_rgba: Image.Image, x: int, y: int, w: int, h: int) -> Image.Image:
    canvas = blank.convert("RGBA")
    tmpl = print_rgba.resize((max(1, w), max(1, h)), Image.Resampling.LANCZOS)
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    px, py = x, y
    src = tmpl
    if px < 0 or py < 0 or px + w > canvas.width or py + h > canvas.height:
        cx0, cy0 = max(0, px), max(0, py)
        cx1, cy1 = min(canvas.width, px + w), min(canvas.height, py + h)
        if cx1 <= cx0 or cy1 <= cy0:
            return canvas.convert("RGB")
        src = tmpl.crop((cx0 - px, cy0 - py, cx0 - px + (cx1 - cx0), cy0 - py + (cy1 - cy0)))
        px, py = cx0, cy0
    layer.paste(src, (px, py), src)
    return Image.alpha_composite(canvas, layer).convert("RGB")


def full_print_at_drop(blank, art, g, drop_in: float) -> Image.Image:
    x, y, w, h = g["print_box"]
    dy = int(round(drop_in * g["ppi"]))
    return composite_print(blank, art, x, y + dy, w, h)


def logo_at_hem_clearance(blank, art, g, above_hem_in: float) -> Image.Image:
    ppi = g["ppi"]
    lw = int(round(LOGO_W_IN * ppi))
    lh = int(round(LOGO_H_IN * ppi))
    fx, fy, fw, fh = g["print_box"]
    cx = fx + fw // 2
    x = int(cx - lw / 2)
    bottom = g["hem_y"] - int(round(above_hem_in * ppi))
    y = bottom - lh
    return composite_print(blank, art, x, y, lw, lh)


def draw_chip(base: Image.Image, xy, text, font, bg=CHIP_BG, fg=CHIP_FG, pad_x=6, pad_y=3):
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    tw, th = text_size(d, text, font)
    x, y = xy
    d.rounded_rectangle([x, y, x + tw + pad_x * 2, y + th + pad_y * 2], radius=4, fill=bg)
    bbox = d.textbbox((0, 0), text, font=font)
    d.text((x + pad_x - bbox[0], y + pad_y - bbox[1]), text, font=font, fill=fg)
    return Image.alpha_composite(base.convert("RGBA"), overlay)


def annotate_panel(img: Image.Image, g: dict, kind: str, above_hem: float | None) -> Image.Image:
    """Crop to the body close-up and draw the 2–4 in tag zone plus a hem guide."""
    x0, y0, x1, y1 = g["close_box"]
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(img.width, x1), min(img.height, y1)
    panel = img.crop((x0, y0, x1, y1)).convert("RGBA")
    ov = Image.new("RGBA", panel.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    ppi = g["ppi"]
    hem = g["hem_y"] - y0
    y4 = hem - int(round(4.0 * ppi))
    y2 = hem - int(round(2.0 * ppi))
    # tag-zone band (2–4 in above hem)
    d.rectangle([8, y4, panel.width - 9, y2], fill=ZONE)
    # dashed edges of the zone
    dashed_hline(d, 8, y4, panel.width - 9, width=1, fill=LINE, dash=5, gap=4)
    dashed_hline(d, 8, y2, panel.width - 9, width=1, fill=LINE, dash=5, gap=4)
    # hem
    d.line([(8, hem), (panel.width - 9, hem)], fill=(220, 200, 160), width=1)
    panel = Image.alpha_composite(panel, ov)
    # small end labels only on a quiet corner — kept off the art
    f = font_inter(12, 600, 14)
    panel = draw_chip(panel, (8, max(8, y4 - 22)), "4 in", f)
    panel = draw_chip(panel, (8, min(panel.height - 22, y2 + 4)), "2 in", f)
    return panel.convert("RGB")


def fit_panel(im: Image.Image, max_w: int) -> Image.Image:
    s = max_w / im.width
    return im.resize((max_w, int(round(im.height * s))), Image.Resampling.LANCZOS)


def status_for(g: dict, kind: str, above_hem: float | None):
    """Return (status, note). Status is fits / may clip / out of the print area."""
    if kind == "current":
        if g is HOODIE:
            return "fits", "middle snap, in the back area"
        return "fits", "top-aligned, fills the 12 × 16 in back area"
    if kind == "lowest":
        if g is HOODIE:
            return "fits", "bottom of the back area (inferred)"
        return "fits", "already at the bottom of the 16 in area"
    # tag zone
    # Official catalog has no lower-back placement. The standard back area
    # ends ~10.5–11.2 in above the hem on these mockups (inferred).
    note = "no lower-back placement on this product"
    if g is HOODIE and g["rib_y"] is not None and above_hem is not None:
        rib_clear = (g["hem_y"] - g["rib_y"]) / g["ppi"]  # 2.92 in
        if above_hem < rib_clear:
            return "out of the print area", "also overlaps the hem rib"
    return "out of the print area", note


def lowest_drop_in(g: dict) -> float:
    """Inferred drop from top-aligned to the bottom of the back area."""
    if g is HOODIE:
        # Center drop 0.17 in implies ~0.34 in of spare height.
        return g["middle_drop_in"] * 2.0
    return 0.0  # tee already fills 16 in


def above_hem_of_full(g: dict, drop_in: float) -> float:
    """Inches from the full-print bottom to the body hem, after a drop from top-aligned."""
    x, y, w, h = g["print_box"]
    bottom = y + h + drop_in * g["ppi"]
    return (g["hem_y"] - bottom) / g["ppi"]



def status_chip(base, xy, label, kind, font, max_w):
    """Draw a small rounded status chip; kind is fits or warn."""
    if kind == "fits":
        bg, fg = (40, 90, 60, 230), (236, 242, 236)
    else:
        bg, fg = (155, 58, 47, 230), (250, 242, 236)
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    tw, th = text_size(d, label, font)
    pad_x, pad_y = 7, 3
    x, y = xy
    d.rounded_rectangle([x, y, x + min(max_w, tw + pad_x * 2), y + th + pad_y * 2], radius=4, fill=bg)
    bbox = d.textbbox((0, 0), label, font=font)
    d.text((x + pad_x - bbox[0], y + pad_y - bbox[1]), label, font=font, fill=fg)
    return Image.alpha_composite(base.convert("RGBA"), overlay).convert("RGB"), th + pad_y * 2


def build():
    os.makedirs(OUT, exist_ok=True)
    art = Image.open(BACK_PATH).convert("RGBA")
    hoodie_blank = Image.open(HOODIE["blank"]).convert("RGB")
    tee_blank = Image.open(TEE["blank"]).convert("RGB")

    def row_images(g, blank):
        items = []
        cur = full_print_at_drop(blank, art, g, g["middle_drop_in"])
        items.append(("current", "Current", "full size, middle snap" if g is HOODIE else "full size, top-aligned",
                      g["middle_drop_in"], None, cur))
        low_drop = lowest_drop_in(g)
        low = full_print_at_drop(blank, art, g, low_drop)
        items.append(("lowest", "Lowest in the back area", "full size, as low as the area allows",
                      low_drop, None, low))
        for h in TAG_HEIGHTS:
            im = logo_at_hem_clearance(blank, art, g, h)
            items.append(("tag", f"{h:.1f} in above hem", f"{LOGO_W_IN:.1f} × {LOGO_H_IN:.2f} in logo",
                          None, h, im))
        return items

    rows = [
        (HOODIE, hoodie_blank, row_images(HOODIE, hoodie_blank)),
        (TEE, tee_blank, row_images(TEE, tee_blank)),
    ]

    W = 3280
    margin = 48
    gutter = 16
    n = 7
    col_w = (W - 2 * margin - gutter * (n - 1)) // n

    scaled = {}
    caps = {}
    for g, blank, items in rows:
        key = id(g)
        for i, (kind, title, sub, drop, above, im) in enumerate(items):
            ann = annotate_panel(im, g, kind, above)
            fitted = fit_panel(ann, col_w)
            scaled[(key, i)] = fitted
            st, note = status_for(g, kind, above)
            if kind in ("current", "lowest"):
                hem_gap = above_hem_of_full(g, drop if drop is not None else 0.0)
                meas = f"ends {hem_gap:.1f} in above hem"
                size = f"{g['width_in']:g} × {g['height_in']:.2f} in"
            else:
                meas = f"bottom {above:.1f} in above hem"
                size = f"{LOGO_W_IN:.1f} × {LOGO_H_IN:.2f} in logo"
            caps[(key, i)] = dict(kind=kind, title=title, sub=sub, status=st, note=note, meas=meas, size=size)

    f_title = font_serif(42, True)
    f_sub = font_inter(17, 400, 18)
    f_opt = font_inter(15, 650, 16)
    f_opt2 = font_inter(13, 450, 14)
    f_row = font_inter(16, 650, 16)
    f_row_meta = font_inter(14, 400, 14)
    f_cap = font_inter(14, 600, 14)
    f_cap2 = font_inter(13, 400, 14)
    f_stat = font_inter(12, 650, 14)
    f_rules_h = font_inter(13, 650, 14)
    f_rules = font_inter(15, 400, 15)
    f_rules_note = font_inter(15, 600, 15)
    f_foot_h = font_inter(14, 650, 14)
    f_foot = font_inter(15, 400, 15)

    scratch = Image.new("RGB", (W, 200), BG)
    sd = ImageDraw.Draw(scratch)
    title = "Jesus Saves  —  lower-back / tag-zone options"
    sub = (
        f"Current middle-snap backs, then the full print pushed as low as the standard back area allows, "
        f"then a {LOGO_W_IN:.1f} × {LOGO_H_IN:.2f} in logo (aspect kept from the 12 × 16 in file) with its bottom "
        f"at 4.0, 3.5, 3.0, 2.5 and 2.0 in above the hem. The cream band is that 2–4 in tag zone. "
        f"Vintage Black. Image only; everything stays draft."
    )
    rules = [
        "Backs sit on the middle snap, per the Dec 1 ruling.",
        "Fronts are 10 in wide and centered on the chest.",
        "Make stepped mockups before any move.",
        "Nothing goes live or gets paid for without Joey’s yes.",
    ]
    pending = "Tag-zone options would be a change to the back rule, pending Joey’s pick."

    _, title_h = text_size(sd, title, f_title)
    inner_w = W - 2 * margin
    sub_lines = wrap_text(sub, f_sub, inner_w, sd)

    rules_h = 16 + 18 + 8 + 22 + 22 + 14 + 22 + 16
    header_h = 8 + title_h + 12 + len(sub_lines) * 24 + 18 + rules_h
    opt_h = 58
    row_label_h = 36
    cap_h = 108

    footers = [
        ("Catalog check",
         "GET /v2/catalog-products/892 and 917, and their mockup-styles, returned 401 — the v2 catalog needs OAuth. "
         "Placement names come from the public v1 catalog, GET https://api.printful.com/products/892 and /products/917 (HTTP 200). "
         "Neither product offers a lower-back, bottom-hem, or brand-tag-on-the-lower-back placement. "
         "Available DTG back-related placements are back and back_large, plus neck labels only "
         "(label_outside on both; label_inside on the tee; label_inside_dtf on the hoodie). Those labels are collar tags, not a lower-back logo."),
        ("How far the standard back area reaches  —  inferred from these mockups, not a v2 print-area figure",
         "On the size-S hoodie, a top-aligned 11.5 × 15.33 in back ends 11.18 in above the hem (8.26 in above the hem rib). "
         "Tonight’s middle snap dropped it about 0.17 in, which implies roughly 0.34 in of spare height (inferred area height ≈ 15.67 in). "
         "If the area is a full 16 in tall, a bottom snap could drop about 0.67 in — the print would still end about 10.5 in above the hem. "
         "On the size-L tee, the 12 × 16 in back already fills the usual 16 in area and is unchanged from top, so the area ends 11.49 in above the hem. "
         "A logo whose bottom sits 2–4 in above the hem would fall about 6–9 in below every available back area on both garments."),
        ("What it would take",
         "The hoodie 2.0 and 2.5 in steps would also overlap the waistband rib (the rib starts 2.9 in above the hem, measured on this mockup). "
         "Printful’s editor can only snap to the top, middle or bottom of an existing area; an exact tag-zone offset is not a placement we can select on 892 or 917. "
         "Doing this for real would take a lower-back placement these products don’t have, or a different product that does. Nothing here is live or paid for."),
    ]
    footer_h = 16
    for h, para in footers:
        footer_h += 22
        footer_h += 8 + 22 * max(2, len(wrap_text(para, f_foot, inner_w, sd)))

    H = (
        margin
        + header_h
        + opt_h
        + row_label_h + scaled[(id(HOODIE), 0)].height + cap_h + 28
        + row_label_h + scaled[(id(TEE), 0)].height + cap_h + 16
        + footer_h
        + margin
    )
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)

    y = margin
    d.text((margin, y), title, font=f_title, fill=INK)
    y += title_h + 12
    for line in sub_lines:
        d.text((margin, y), line, font=f_sub, fill=INK_2)
        y += 24
    y += 14

    bar_x0, bar_y0 = margin, y
    bar_x1 = W - margin
    bar_y1 = y + rules_h
    d.rounded_rectangle([bar_x0, bar_y0, bar_x1, bar_y1], radius=8, outline=CARD_RULE, width=1, fill=CARD)
    d.text((bar_x0 + 20, bar_y0 + 12), "PLACEMENT RULES", font=f_rules_h, fill=INK_3)
    ry = bar_y0 + 34
    for i, line in enumerate(rules):
        cx = bar_x0 + 20 + (i % 2) * ((inner_w - 24) // 2)
        cy = ry + (i // 2) * 24
        d.text((cx, cy), f"{i+1}.  {line}", font=f_rules, fill=INK)
    ry = ry + 2 * 24 + 10
    d.text((bar_x0 + 20, ry), pending, font=f_rules_note, fill=WARN)
    y = bar_y1 + 22

    _, _, items0 = rows[0]
    for i, (kind, title, sub, drop, above, _) in enumerate(items0):
        x = margin + i * (col_w + gutter)
        d.text((x, y), title, font=f_opt, fill=INK)
        d.text((x, y + 20), sub, font=f_opt2, fill=INK_3)
        d.line([(x, y + 44), (x + col_w, y + 44)], fill=RULE, width=1)
    y += opt_h

    def draw_row(y, g, items, sheet, d):
        key = id(g)
        d.text((margin, y), g["label"].upper(), font=f_row, fill=INK)
        lw, _ = text_size(d, g["label"].upper(), f_row)
        d.text((margin + lw + 16, y + 1), g["meta"], font=f_row_meta, fill=INK_3)
        y += row_label_h
        ph = scaled[(key, 0)].height
        for i in range(n):
            x = margin + i * (col_w + gutter)
            im = scaled[(key, i)]
            px = x + (col_w - im.width) // 2
            sheet.paste(im, (px, y))
            c = caps[(key, i)]
            cy = y + ph + 8
            d.text((px, cy), c["meas"], font=f_cap, fill=INK)
            d.text((px, cy + 18), c["size"], font=f_cap2, fill=INK_2)
            sheet, ch = status_chip(sheet, (px, cy + 38), c["status"].upper(), "fits" if c["status"] == "fits" else "warn", f_stat, col_w)
            d = ImageDraw.Draw(sheet)
            ny = cy + 38 + ch + 6
            for ln in wrap_text(c["note"], f_cap2, col_w, d)[:2]:
                color = INK_3 if c["status"] == "fits" else WARN
                d.text((px, ny), ln, font=f_cap2, fill=color)
                ny += 16
        return y + ph + cap_h + 28, sheet, d

    y, sheet, d = draw_row(y, HOODIE, rows[0][2], sheet, d)
    y, sheet, d = draw_row(y, TEE, rows[1][2], sheet, d)

    d.line([(margin, y), (W - margin, y)], fill=RULE, width=1)
    y += 16
    for head, para in footers:
        d.text((margin, y), head.upper(), font=f_foot_h, fill=INK)
        y += 22
        for line in wrap_text(para, f_foot, inner_w, d):
            d.text((margin, y), line, font=f_foot, fill=INK_2)
            y += 22
        y += 10

    png = os.path.join(OUT, "06_jesus-saves_tag-zone-options.png")
    jpg = os.path.join(OUT, "06_jesus-saves_tag-zone-options.jpg")
    sheet.save(png)
    chat = sheet.resize((1600, int(round(1600 * sheet.height / sheet.width))), Image.Resampling.LANCZOS)
    chat.convert("RGB").save(jpg, quality=88, optimize=True, progressive=True)
    print(f"sheet {sheet.size} -> {png}")
    print(f"jpg {chat.size}  {os.path.getsize(jpg)} bytes -> {jpg}")

    print("\n======= TABLE =======")
    for g, blank, items in rows:
        print(f"\n{g['label']}")
        for i, (kind, title, sub, drop, above, _) in enumerate(items):
            c = caps[(id(g), i)]
            print(f"  {c['title']:28s}  {c['size']:22s}  {c['meas']:28s}  {c['status']:22s}  {c['note']}")


if __name__ == "__main__":
    build()
