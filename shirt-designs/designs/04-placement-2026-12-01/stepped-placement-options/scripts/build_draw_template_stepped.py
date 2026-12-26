#!/usr/bin/env python3
"""Stepped print-drop templates inside the official Printful box.

The printable box is fixed on the garment. Only the print inside it can move
down, in 0.5 in steps, until its bottom edge meets the bottom of the box.
Also marks the maximum if a back were shortened to 14 in tall.

Image-only. Does not touch Printful or Shopify. Everything stays draft.
"""
from __future__ import annotations

import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_draw_template as bdt

OUT = bdt.OUT
SCALE = bdt.SCALE
BG, INK, INK_2, INK_3, RULE = bdt.BG, bdt.INK, bdt.INK_2, bdt.INK_3, bdt.RULE
AREA, AREA_FILL = bdt.AREA, bdt.AREA_FILL
GRID, GRID_STRONG = bdt.GRID, bdt.GRID_STRONG
GHOST, COLLAR, RIB_C = bdt.GHOST, bdt.COLLAR, bdt.RIB_C

CURRENT_FILL = (210, 160, 80, 38)
CURRENT_LINE = (150, 95, 30, 230)
STEP_LINE = (90, 115, 120, 150)
MAX_FILL = (0, 140, 170, 28)
MAX_LINE = (0, 105, 125, 240)
SHORT_LINE = (110, 60, 120, 230)
SHORT_FILL = (110, 60, 120, 24)

FRONT_H = 3.10 * 10.0 / 12.0  # 2.5833 in; labeled 2.59 to match Joey's brief
SHORT_H = 14.0  # example shortened back


def collar_word(v):
    return "hood" if v.garment_key() == "hoodie" or "hood" in v.collar_label else "collar"


# Monkey-patch a helper onto View without editing the original module.
def garment_key(self):
    return "hoodie" if self.key.startswith("hoodie") else "tee"


bdt.View.garment_key = garment_key


def below_collar(v, y_roi):
    return (y_roi - v.collar_y) / v.ppi


def step_drops(max_drop: float) -> list[float]:
    """0, 0.5, 1.0, ... up to but not past max, then exact max if it is meaningfully later."""
    drops = []
    d = 0.0
    while d < max_drop - 0.045:
        drops.append(round(d, 2) if d else 0.0)
        d = round(d + 0.5, 2)
    if not drops or abs(drops[-1] - max_drop) > 0.04:
        drops.append(max_drop)
    return drops


def geometry(v):
    """Return area, current print, drops, and optional shortened-back max."""
    area_x, area_y = v.area_x, v.area_y
    area_w, area_h = v.area_w_in, v.area_h_in
    cur_x, cur_y = v.ghost_x, v.ghost_y
    cur_w, cur_h = v.ghost_w_in, v.ghost_h_in
    # current top below area top, in inches
    cur_off = (cur_y - area_y) / v.ppi
    max_off = area_h - cur_h  # top offset when print bottom hits area bottom
    max_drop = max(0.0, max_off - cur_off)
    drops = step_drops(max_drop)

    short = None
    if v.kind_back():
        short_w = area_w  # hoodie 11.5, tee 12 — do not invent a 12 in hoodie width
        short_h = SHORT_H
        # Bottom-aligned in the official box
        short_off = area_h - short_h  # 1.5 hoodie, 2.0 tee
        short_drop_from_current_top = short_off - cur_off
        short = dict(
            w=short_w,
            h=short_h,
            off=short_off,
            drop_from_current_top=short_drop_from_current_top,
            x=area_x + (area_w - short_w) * v.ppi / 2.0,
            y=area_y + short_off * v.ppi,
        )
    return dict(
        area=(area_x, area_y, area_w, area_h),
        current=(cur_x, cur_y, cur_w, cur_h, cur_off, max_drop),
        drops=drops,
        short=short,
        area_top_below=below_collar(v, area_y),
        cur_top_below=below_collar(v, cur_y),
        max_top_below=below_collar(v, area_y + max_off * v.ppi),
        collar=v.collar_label.split()[0] if "hood" in v.collar_label else "collar",
    )


# kind helper
def kind_back(self):
    return "back" in self.key


bdt.View.kind_back = kind_back


def render_stepped(v: bdt.View) -> Image.Image:
    g = geometry(v)
    raw = Image.open(v.blank).convert("RGB")
    dx0, dy0, dx1, dy1 = v.display
    dx1, dy1 = min(dx1, raw.width), min(dy1, raw.height)
    crop = bdt.lift_garment(raw).crop((dx0, dy0, dx1, dy1))
    s = SCALE
    garment = crop.resize((crop.width * s, crop.height * s), Image.Resampling.LANCZOS)

    pad_l, pad_r = 132, 420
    pad_t, pad_b = 168, 250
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
    cy, hy = Y(v.collar_y), Y(v.hem_y)
    ry = Y(v.rib_y) if v.rib_y is not None else None

    ov = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    # Official box + grid (fixed)
    d.rectangle([ax, ay, ax + aw, ay + ah], fill=AREA_FILL)
    n_w = int(np.floor(v.area_w_in + 1e-6))
    n_h = int(np.floor(v.area_h_in + 1e-6))
    for i in range(0, n_w + 1):
        x = ax + int(round(i * ppi))
        d.line([(x, ay), (x, ay + ah)], fill=GRID_STRONG if i % 5 == 0 else GRID, width=1)
    if abs(v.area_w_in - n_w) > 0.05:
        d.line([(ax + aw, ay), (ax + aw, ay + ah)], fill=GRID_STRONG, width=1)
    for j in range(0, n_h + 1):
        y = ay + int(round(j * ppi))
        d.line([(ax, y), (ax + aw, y)], fill=GRID_STRONG if j % 5 == 0 else GRID, width=1)
    if abs(v.area_h_in - n_h) > 0.05:
        d.line([(ax, ay + ah), (ax + aw, ay + ah)], fill=GRID_STRONG, width=1)
    d.rectangle([ax, ay, ax + aw, ay + ah], outline=AREA + (255,), width=4)

    def print_box(drop_in):
        x = X(v.ghost_x)
        y = Y(v.ghost_y + drop_in * v.ppi)
        w = int(round(v.ghost_w_in * ppi))
        h = int(round(v.ghost_h_in * ppi))
        return x, y, w, h

    cur_x, cur_y, cur_w, cur_h, cur_off, max_drop = g["current"]
    drops = g["drops"]
    fills_ok = max_drop > 0.2  # don't flood the whole back box with a fill

    # Current
    px, py, pw, ph = print_box(0.0)
    if fills_ok:
        d.rectangle([px, py, px + pw, py + ph], fill=CURRENT_FILL)
    d.rectangle([px, py, px + pw, py + ph], outline=CURRENT_LINE, width=3)

    # Intermediate outlines, drawn ON TOP of the current fill so the ladder reads
    mid = [d_in for d_in in drops if d_in not in (0.0,) and abs(d_in - max_drop) > 0.04]
    for d_in in mid:
        ix, iy, iw, ih = print_box(d_in)
        bdt.dashed_rect(d, (ix, iy, iw, ih), STEP_LINE, width=2, dash=6, gap=5)
        # solid top edge — this is the line Joey follows down the box
        d.line([(ix, iy), (ix + iw, iy)], fill=STEP_LINE, width=3)

    # Max of the current-size print (if it actually moves)
    if max_drop > 0.04:
        mx, my, mw, mh = print_box(max_drop)
        if fills_ok:
            d.rectangle([mx, my, mx + mw, my + mh], fill=MAX_FILL)
        bdt.dashed_rect(d, (mx, my, mw, mh), MAX_LINE, width=3, dash=9, gap=6)
        d.line([(mx, my), (mx + mw, my)], fill=MAX_LINE, width=3)

    # Current top edge last, so it stays the strongest gold line
    d.line([(px, py), (px + pw, py)], fill=CURRENT_LINE, width=4)

    # Shortened back, bottom-aligned in the official box (light fill, strong top)
    short = g["short"]
    if short is not None:
        sx, sy = X(short["x"]), Y(short["y"])
        sw, sh = int(round(short["w"] * ppi)), int(round(short["h"] * ppi))
        # Outline only — a fill here would wash out the 1-inch grid on the backs.
        bdt.dashed_rect(d, (sx, sy, sw, sh), SHORT_LINE, width=3, dash=8, gap=6)
        d.line([(sx, sy), (sx + sw, sy)], fill=SHORT_LINE, width=4)

    # Collar / hem
    bdt.dashed_line(d, (ax - 24, cy), (ax + aw + 24, cy), COLLAR, width=2, dash=7, gap=5)
    bdt.dashed_line(d, (ax - 24, hy), (ax + aw + 24, hy), COLLAR, width=2, dash=7, gap=5)
    if ry is not None:
        bdt.dashed_line(d, (ax - 24, ry), (ax + aw + 24, ry), RIB_C, width=2, dash=6, gap=5)
    if v.pocket_y is not None:
        pyy = Y(v.pocket_y)
        bdt.dashed_line(d, (ax - 8, pyy), (ax + aw + 8, pyy), (90, 85, 79, 160), width=2, dash=6, gap=5)

    sheet = Image.alpha_composite(sheet.convert("RGBA"), ov).convert("RGB")
    d = ImageDraw.Draw(sheet)

    f_num = bdt.font_inter(18, 600, 16)
    f_num_sm = bdt.font_inter(15, 500, 14)
    f_lab = bdt.font_inter(17, 600, 16)
    f_lab2 = bdt.font_inter(15, 400, 14)
    f_title = bdt.font_serif(34, True)
    f_sub = bdt.font_inter(16, 400, 16)
    f_body = bdt.font_inter(15, 400, 15)
    f_h = bdt.font_inter(16, 650, 15)
    f_chip = bdt.font_inter(15, 650, 14)
    f_step = bdt.font_inter(15, 500, 14)
    f_step_b = bdt.font_inter(15, 650, 14)

    def chip(xy, text, bg, fg=(252, 249, 242), font=f_chip):
        tw, th = bdt.text_size(d, text, font)
        x, y = xy
        pad_x, pad_y = 8, 4
        d.rounded_rectangle([x, y, x + tw + pad_x * 2, y + th + pad_y * 2], radius=5, fill=bg)
        bbox = d.textbbox((0, 0), text, font=font)
        d.text((x + pad_x - bbox[0], y + pad_y - bbox[1]), text, font=font, fill=fg)
        return tw + pad_x * 2, th + pad_y * 2

    # Inch numbers: left always; top inside if tight to the collar
    tight_top = (ay - cy) < 34
    top_y = ay + 6 if tight_top else ay - 28
    top_fill = AREA if not tight_top else (0, 100, 125)
    for i in range(0, n_w + 1):
        x = ax + int(round(i * ppi))
        label = str(i)
        tw, th = bdt.text_size(d, label, f_num)
        d.text((x - tw / 2, top_y), label, font=f_num, fill=top_fill)
    if abs(v.area_w_in - n_w) > 0.05:
        label = f"{v.area_w_in:g}"
        tw, th = bdt.text_size(d, label, f_num_sm)
        d.text((ax + aw - tw / 2, top_y), label, font=f_num_sm, fill=top_fill)
    for j in range(0, n_h + 1):
        y = ay + int(round(j * ppi))
        label = str(j)
        tw, th = bdt.text_size(d, label, f_num)
        d.text((ax - 8 - tw, y - th / 2), label, font=f_num, fill=AREA)
    if abs(v.area_h_in - n_h) > 0.05:
        label = f"{v.area_h_in:g}"
        tw, th = bdt.text_size(d, label, f_num_sm)
        d.text((ax - 8 - tw, ay + ah - th / 2), label, font=f_num_sm, fill=AREA)
    in_tw, _ = bdt.text_size(d, "in", f_num_sm)
    d.text((ax - 8 - in_tw, top_y), "in", font=f_num_sm, fill=top_fill)

    seam = g["collar"]  # "hood" or "collar"
    below_word = "hood" if "hood" in v.collar_label else "collar"


    # Step label rail, to the right of the box, each label at the TOP of that step
    rail_x = ax + aw + 16
    # Avoid colliding with the right-margin collar-to-hem ruler (at W-78)
    rail_max_w = (W - 90) - rail_x

    def step_label(drop, kind):
        top_b = g["cur_top_below"] + drop
        if kind == "current":
            return f"Current   ·   0 drop   ·   {top_b:.2f} in below {below_word}", CURRENT_LINE[:3]
        if kind == "max":
            return f"MAX  +{drop:.2f} in   ·   {top_b:.2f} in below {below_word}   ·   bottom of box", MAX_LINE[:3]
        return f"+{drop:.1f} in drop   ·   {top_b:.2f} in below {below_word}", (70, 85, 95)

    # Collect label y positions; nudge if they would overlap
    entries = []
    for drop in drops:
        if drop == 0:
            kind = "current"
        elif abs(drop - max_drop) <= 0.04:
            kind = "max"
        else:
            kind = "step"
        _, py, _, _ = print_box(drop)
        text, color = step_label(drop, kind)
        entries.append([py, text, color, kind])

    # If current ≈ max (backs), merge into one current/max line and skip a second
    if max_drop <= 0.04:
        entries = [entries[0]]
        entries[0][1] = (
            f"Current = MAX   ·   0 drop   ·   {g['cur_top_below']:.2f} in below {below_word}   ·   fills the box"
        )
        entries[0][2] = CURRENT_LINE[:3]
        entries[0][3] = "current"

    # Nudge overlapping labels (18 px min gap)
    entries.sort(key=lambda e: e[0])
    min_gap = 26
    for i in range(1, len(entries)):
        if entries[i][0] < entries[i - 1][0] + min_gap:
            entries[i][0] = entries[i - 1][0] + min_gap

    for py, text, color, kind in entries:
        font = f_step_b if kind in ("current", "max") else f_step
        # leader from box edge to rail
        ly = py + 2
        d.line([(ax + aw, ly), (rail_x - 4, ly)], fill=color + ((180,) if isinstance(color, tuple) and len(color) == 3 else ()), width=1)
        d.text((rail_x, ly - 8), text, font=font, fill=color)

    # Shortened-back label, at the top of that 14 in box
    if short is not None:
        sy = Y(short["y"])
        top_b = below_collar(v, short["y"])
        label = (
            f"Shortened {short['w']:g} × {short['h']:g} in at bottom of box   ·   "
            f"top {top_b:.2f} in below {below_word}   ·   {short['drop_from_current_top']:.2f} in below current top"
        )
        # Place below the last step label if needed
        ly = sy + 2
        if entries:
            ly = max(ly, entries[-1][0] + 28)
        d.line([(ax + aw, sy + 2), (rail_x - 4, ly)], fill=SHORT_LINE[:3], width=1)
        # wrap if long
        lines = bdt.wrap_text(label, f_step_b, rail_max_w, d)
        yy = ly - 8
        for i, line in enumerate(lines):
            d.text((rail_x, yy), line, font=f_step_b, fill=SHORT_LINE[:3])
            yy += 18

    # Collar / hem words — keep them off the rail by putting them on the ruler side
    ruler_x = W - 78
    tw, _ = bdt.text_size(d, v.collar_label, f_lab2)
    d.text((ruler_x + 14 - tw, cy - 36), v.collar_label, font=f_lab2, fill=INK_2)
    tw2, _ = bdt.text_size(d, "to hem, in", f_lab2)
    d.text((ruler_x + 14 - tw2, hy + 12), "to hem, in", font=f_lab2, fill=INK_2)
    if ry is not None:
        d.text((ax + 8, ry - 18), "hem rib", font=f_lab2, fill=INK_2)
    if v.pocket_y is not None:
        d.text((ax + 8, Y(v.pocket_y) + 4), "pocket", font=f_lab2, fill=INK_2)

    # Collar-to-hem ruler
    d.line([(ruler_x, cy), (ruler_x, hy)], fill=INK, width=2)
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
    d.line([(ruler_x, hy), (ruler_x + 14, hy)], fill=INK, width=2)
    d.text((ruler_x + 18, hy - 8), f"{collar_to_hem:.1f}", font=f_num_sm, fill=INK)
    bdt.dashed_line(d, (ax + aw + 8, cy), (ruler_x, cy), (28, 26, 23, 120), width=1, dash=4, gap=4)
    bdt.dashed_line(d, (ax + aw + 8, hy), (ruler_x, hy), (28, 26, 23, 120), width=1, dash=4, gap=4)

    # Title
    d.text((pad_l, 22), f"{v.title}  —  drop steps inside the box", font=f_title, fill=INK)
    d.text((pad_l, 64), v.subtitle, font=f_sub, fill=INK_2)
    intro = (
        f"The cyan box is Printful’s printable area and does not move. Only the print can drop, "
        f"in 0.5 in steps, until its bottom edge hits the bottom of the box."
    )
    iy = 88
    for line in bdt.wrap_text(intro, f_lab2, W - pad_l - 40, d):
        d.text((pad_l, iy), line, font=f_lab2, fill=INK_2)
        iy += 18

    # Official area chip under the intro, left
    chip((pad_l, pad_t - 32), f"Fixed box  {v.area_w_in:g} × {v.area_h_in:g} in  (official)", AREA)

    # Remove the earlier mistaken chip if we drew one at ay-36 — we still have that
    # first chip() call. Let me not have called it on the garment. I'll leave it
    # if it's in a safe place (ay-36 above the box). When tight, it overlaps the collar.
    # I already called chip((ax, ay-36 if not tight_top else ax*0+pad_l), ...) which
    # for tight_top places at (ax, pad_l) — WRONG (y=pad_l is mid-garment? pad_l=132, y=132 is in the title area? pad_t=168).
    # This is messy. I'll cover the bad chip by not using that first call — I need to
    # delete it from the source. I'll fix after writing: I will edit the file to remove
    # the first chip() call.

    # Footer
    fy = pad_t + garment.height + 16
    cur_top = g["cur_top_below"]
    max_top = g["max_top_below"]
    if max_drop <= 0.04:
        max_line = (
            f"Current-size max drop: 0 in — the {v.ghost_w_in:g} × {v.ghost_h_in:.2f} in print already fills the "
            f"{v.area_w_in:g} × {v.area_h_in:g} in box. Its top stays {cur_top:.2f} in below the {below_word}."
        )
    else:
        max_line = (
            f"Current-size max drop: {max_drop:.2f} in from the current spot. "
            f"The print’s top would then sit {max_top:.2f} in below the {below_word} "
            f"(it is {cur_top:.2f} in below the {below_word} today)."
        )
    notes = [max_line]
    if short is not None:
        notes.append(
            f"If the back were shortened to {short['w']:g} × {short['h']:g} in and pushed to the bottom of the box, "
            f"its top would sit {below_collar(v, short['y']):.2f} in below the {below_word} — "
            f"{short['drop_from_current_top']:.2f} in below the current print’s top. "
            f"(Hoodie width stays 11.5 in; 12 in is out of bounds on 892.)"
            if v.key.startswith("hoodie")
            else
            f"If the back were shortened to {short['w']:g} × {short['h']:g} in and pushed to the bottom of the box, "
            f"its top would sit {below_collar(v, short['y']):.2f} in below the {below_word} — "
            f"{short['drop_from_current_top']:.2f} in below the current print’s top."
        )
    notes.append(v.area_source)
    notes.append(
        "Area top is inferred from the Dec 1 top-aligned mockups. Horizontal position is centered on the current print. "
        "Gold = current print. Teal dashed = maximum for this file size. "
        + ("Plum dashed = shortened 14 in back at the bottom of the box. " if short else "")
        + "Grid = 1 inch. Image only; nothing is live."
    )
    y = fy
    for i, note in enumerate(notes):
        font = f_h if i == 0 else f_body
        fill = INK if i == 0 else INK_2
        for line in bdt.wrap_text(note, font, W - pad_l - 40, d):
            d.text((pad_l, y), line, font=font, fill=fill)
            y += 20
        y += 4

    return sheet, g


def build():
    os.makedirs(OUT, exist_ok=True)
    singles = {}
    report = []
    for v in bdt.VIEWS:
        im, g = render_stepped(v)
        path = os.path.join(OUT, f"printable-area_{v.key}_STEPPED.png")
        im.save(path)
        singles[v.key] = (im, path, g)
        print(f"view {v.key} {im.size} -> {path}")
        cur_x, cur_y, cur_w, cur_h, cur_off, max_drop = g["current"]
        report.append((v, g, max_drop))

    # Combined 2x2 at a shared inches-to-pixels scale, then 1600-wide JPG
    TARGET_PPI = 36.0
    thumbs = []
    for v in bdt.VIEWS:
        im, _, _ = singles[v.key]
        scale = TARGET_PPI / (v.ppi * SCALE)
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
    header_h, footer_h = 230, 320
    W = margin * 2 + card_w * 2 + gutter
    H = margin + header_h + max_h * 2 + gutter + footer_h + margin
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)
    f_title = bdt.font_serif(52, True)
    f_sub = bdt.font_inter(24, 400, 20)
    f_foot_h = bdt.font_inter(20, 650, 16)
    f_foot = bdt.font_inter(21, 400, 16)

    y = margin
    d.text((margin, y), "Printable-area drop steps", font=f_title, fill=INK)
    y += 62
    sub = (
        "The cyan box is fixed — that is Printful’s official printable area. "
        "Only the print inside it can move down, in 0.5 in steps, until its bottom edge hits the bottom of the box. "
        "Gold is the current print. Teal dashed is the maximum for this file size. "
        "Plum dashed (backs) is a shortened 14 in file pushed to the bottom of the box. "
        "Image only; everything stays draft."
    )
    for line in bdt.wrap_text(sub, f_sub, W - 2 * margin, d):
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

    # Compact max-drop table in the footer
    lines = []
    for v, g, max_drop in report:
        below = "hood" if "hood" in v.collar_label else "collar"
        cur = g["cur_top_below"]
        mx = g["max_top_below"]
        bit = f"{v.title}: current-size max drop {max_drop:.2f} in (top would sit {mx:.2f} in below the {below}; now {cur:.2f} in)."
        if g["short"] is not None:
            sh = g["short"]
            bit += (
                f" Shortened {sh['w']:g}×{sh['h']:g} in at the bottom of the box: "
                f"top {below_collar(v, sh['y']):.2f} in below the {below}, "
                f"{sh['drop_from_current_top']:.2f} in below the current top."
            )
        lines.append(bit)

    footers = [
        ("Max drop, from the current spot", "  ".join(lines)),
        ("What is official vs inferred",
         "Box sizes are official File guidelines (GraphQL getGuidelinesAndTemplates, products 892 and 917). "
         "The top of each box is inferred from the Dec 1 top-aligned mockups. "
         "Current fronts are the 10 × 2.59 in strip on the middle snap; hoodie back is 11.5 × 15.33 in on the middle snap; "
         "tee back is 12 × 16 in and already fills its box."),
        ("How to use this",
         "The box cannot be moved. Pick a drop (or a shortened back) and mark it. Nothing goes live or gets paid for until Joey says yes."),
    ]
    for head, para in footers:
        d.text((margin, fy), head.upper(), font=f_foot_h, fill=INK)
        fy += 28
        for line in bdt.wrap_text(para, f_foot, W - 2 * margin, d):
            d.text((margin, fy), line, font=f_foot, fill=INK_2)
            fy += 28
        fy += 12

    png = os.path.join(OUT, "printable-area_STEPPED.png")
    jpg = os.path.join(OUT, "printable-area_STEPPED.jpg")
    sheet.save(png)
    chat = sheet.resize((1600, int(round(1600 * sheet.height / sheet.width))), Image.Resampling.LANCZOS)
    chat.convert("RGB").save(jpg, quality=88, optimize=True, progressive=True)
    print(f"sheet {sheet.size} -> {png}")
    print(f"jpg {chat.size} {os.path.getsize(jpg)} bytes -> {jpg}")

    print("\n======= MAX DROP REPORT =======")
    for v, g, max_drop in report:
        below = "hood" if "hood" in v.collar_label else "collar"
        print(f"{v.title}")
        print(f"  current top: {g['cur_top_below']:.2f} in below {below}")
        print(f"  current-size max drop: {max_drop:.2f} in  →  top {g['max_top_below']:.2f} in below {below}")
        if g["short"]:
            sh = g["short"]
            print(
                f"  shortened {sh['w']:g}×{sh['h']:g} max: top {below_collar(v, sh['y']):.2f} in below {below}, "
                f"{sh['drop_from_current_top']:.2f} in below current top"
            )


if __name__ == "__main__":
    build()
