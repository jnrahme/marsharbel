#!/usr/bin/env python3
"""Jesus Saves print-placement comparison guides.

True-scale composites from Printful mockup screenshots. The only variable
across option panels is the vertical offset of the print.
"""
from __future__ import annotations

import math
import os
from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = "/workspace/marsharbel-designer"
SYNC = os.path.join(ROOT, "printful-sync-2026-12-01")
OUT = os.path.join(SYNC, "placement-options")
WORK = os.path.join(OUT, "_work")

FRONT_PATH = os.path.join(
    ROOT,
    "refine-2026-11-30/print/front-strip/06_jesus-saves_front-strip_12x3.1_300dpi.png",
)
BACK_PATH = os.path.join(
    ROOT,
    "refine-2026-11-30/print/06_jesus-saves_REFINE-1130_BC3001_back_black-garment_GOLD+CREAM+RED_3600x4800_12.00x16.00in_300dpi.png",
)

INTER = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"
SERIF_SB = "/usr/share/fonts/truetype/sand-box/custom/Source Serif Pro/SourceSerifPro-Semibold.ttf"
SERIF_RG = "/usr/share/fonts/truetype/sand-box/custom/Source Serif Pro/SourceSerifPro-Regular.ttf"

# Palette
BG = (243, 240, 234)          # warm paper
INK = (28, 26, 23)
INK_2 = (90, 85, 79)
INK_3 = (140, 134, 126)
RULE = (196, 189, 179)
LINE = (232, 220, 186)        # cream guide on garment
LINE_DIM = (200, 188, 150)
WARN = (155, 58, 47)
CHIP_BG = (28, 26, 23, 210)
CHIP_FG = (243, 238, 226)
PILL_OK = (40, 70, 52, 220)

# Spacing scale
S = 8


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


def dashed_line(draw, x0, y, x1, width=1, fill=LINE, dash=6, gap=4):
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


@dataclass
class View:
    name: str
    file: str
    roi: tuple  # x0,y0,x1,y1 in the screenshot
    ppi: float
    print_box: tuple  # x,y,w,h in crop coords
    width_in: float
    height_in: float
    kind: str  # front | back
    garment: str  # hoodie | tee
    collar_y: int  # hood seam or collar seam in crop
    hem_y: int  # body hem (bottom of waistband / shirt hem)
    rib_y: int | None  # top of hem ribbing (hoodie)
    # tight crop of the full garment for the main sheet (in crop coords)
    panel_box: tuple
    # close-up crop (collar/hood to hem, torso)
    close_box: tuple | None = None


# Measurements from template-matching + visual seam picking (2026-12-01).
# Hoodie screenshot is size S; tee screenshot is size L.
VIEWS = {
    "hoodie_front": View(
        name="hoodie_front",
        file="06_jesus-saves_mockup_front.webp",
        roi=(1010, 405, 1740, 1135),
        ppi=19.60,
        print_box=(145, 126, 196, 51),
        width_in=10.0,
        height_in=3.10 * 10.0 / 12.0,  # 2.583
        kind="front",
        garment="hoodie",
        collar_y=110,
        hem_y=619,
        rib_y=562,
        panel_box=(0, 0, 500, 655),
    ),
    "hoodie_back": View(
        name="hoodie_back",
        file="06_jesus-saves_mockup_back.webp",
        roi=(1010, 405, 1740, 1135),
        ppi=19.50,
        print_box=(128, 104, 224, 299),
        width_in=11.5,
        height_in=15.333,
        kind="back",
        garment="hoodie",
        collar_y=96,  # visible hood bottom at center
        hem_y=621,
        rib_y=564,
        panel_box=(0, 0, 500, 655),
        close_box=(50, 0, 440, 640),
    ),
    "tee_front": View(
        name="tee_front",
        file="06_jesus-saves_TEE_mockup_front.webp",
        roi=(890, 275, 1690, 950),
        ppi=20.90,
        print_box=(339, 139, 209, 54),
        width_in=10.0,
        height_in=3.10 * 10.0 / 12.0,
        kind="front",
        garment="tee",
        collar_y=100,
        hem_y=654,
        rib_y=None,
        panel_box=(70, 16, 810, 670),
    ),
    "tee_back": View(
        name="tee_back",
        file="06_jesus-saves_TEE_mockup_back.webp",
        roi=(890, 275, 1690, 950),
        ppi=20.80,
        print_box=(317, 82, 250, 333),
        width_in=12.0,
        height_in=16.0,
        kind="back",
        garment="tee",
        collar_y=58,
        hem_y=654,
        rib_y=None,
        panel_box=(70, 16, 810, 670),
        close_box=(200, 20, 690, 668),
    ),
}


def load_crop(view: View) -> Image.Image:
    im = Image.open(os.path.join(SYNC, view.file)).convert("RGB")
    return im.crop(view.roi)


def ink_mask_local(arr, box, pad=8):
    """Bright/warm ink near the current print, to catch leftovers."""
    h, w = arr.shape[:2]
    x, y, pw, ph = box
    x0, y0 = max(0, x - pad), max(0, y - pad)
    x1, y1 = min(w, x + pw + pad), min(h, y + ph + pad)
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)
    lum = (r + g + b) // 3
    cream = (lum >= 120) & (r > b - 5)
    gold = (lum >= 70) & (r > b + 12) & (g > b)
    red = (r >= 85) & (r > g + 20) & (r > b + 15)
    m = (cream | gold | red)
    full = np.zeros((h, w), np.uint8)
    full[y0:y1, x0:x1] = m[y0:y1, x0:x1].astype(np.uint8) * 255
    return full


def is_white_bg(arr):
    return (arr[:, :, 0] > 230) & (arr[:, :, 1] > 230) & (arr[:, :, 2] > 230)


def sample_fabric_color(arr, mask, view: View):
    """Median color of clean garment pixels below / beside the hole."""
    h, w = mask.shape
    x, y, pw, ph = view.print_box
    white = is_white_bg(arr)
    # ring just outside the mask, on garment only
    ring = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (35, 35)))
    ring = (ring > 0) & (mask == 0) & (~white)
    pix = arr[ring]
    if len(pix):
        lum = pix.astype(np.float32).mean(axis=1)
        # drop the lightest 15% (edge AA, leftover ink)
        pix = pix[lum <= np.percentile(lum, 85)]
    if len(pix) < 80:
        by0 = min(h - 8, y + ph + 12)
        by1 = min(h - 2, (view.rib_y or view.hem_y) - 8)
        mid = x + pw // 2
        half = max(16, pw // 3)
        patch = arr[by0:by1, max(0, mid - half) : min(w, mid + half)]
        sel = ~is_white_bg(patch)
        pix = patch[sel] if sel.any() else arr[~white].reshape(-1, 3)
    return np.median(pix.reshape(-1, 3), axis=0).astype(np.float32)


def row_edge_colors(arr, mask, white, median):
    """Fabric color immediately left and right of the hole, per row."""
    h, w = mask.shape
    left = np.tile(median, (h, 1))
    right = np.tile(median, (h, 1))
    have_l = np.zeros(h, dtype=bool)
    have_r = np.zeros(h, dtype=bool)
    for row in range(h):
        cols = np.where(mask[row] > 0)[0]
        if len(cols) == 0:
            continue
        x0, x1 = int(cols[0]), int(cols[-1])
        for x in range(x0 - 1, max(-1, x0 - 48), -1):
            if mask[row, x] == 0 and not white[row, x]:
                left[row] = arr[row, x].astype(np.float32)
                have_l[row] = True
                break
        for x in range(x1 + 1, min(w, x1 + 49)):
            if mask[row, x] == 0 and not white[row, x]:
                right[row] = arr[row, x].astype(np.float32)
                have_r[row] = True
                break
    for row in range(h):
        if have_l[row] and have_r[row]:
            continue
        for d in range(1, 80):
            for rr in (row - d, row + d):
                if 0 <= rr < h:
                    if not have_l[row] and have_l[rr]:
                        left[row] = left[rr]
                        have_l[row] = True
                    if not have_r[row] and have_r[rr]:
                        right[row] = right[rr]
                        have_r[row] = True
            if have_l[row] and have_r[row]:
                break
    return left, right


def make_blank(crop: Image.Image, view: View, print_rgba: Image.Image) -> Image.Image:
    """Remove the existing print and fill with even garment fabric (no ghosts)."""
    arr = np.array(crop)
    h, w = arr.shape[:2]
    x, y, pw, ph = view.print_box
    white = is_white_bg(arr)

    # Solid rectangle over the placed canvas. Do NOT exclude bright pixels
    # (those are the cream print). Only punch out the real white backdrop.
    pad = 10 if view.kind == "back" else 6
    mask = np.zeros((h, w), np.uint8)
    x0, y0 = max(0, x - pad), max(0, y - pad)
    x1, y1 = min(w, x + pw + pad), min(h, y + ph + pad)
    mask[y0:y1, x0:x1] = 255
    leftover = ink_mask_local(arr, view.print_box, pad=18)
    leftover = cv2.dilate(leftover, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    mask = cv2.bitwise_or(mask, leftover)
    mask[white] = 0
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    mask[white] = 0

    if int(mask.sum()) == 0:
        return crop.copy()

    median = sample_fabric_color(arr, mask, view)
    left_c, right_c = row_edge_colors(arr, mask, white, median)

    fill = np.full(arr.shape, median, dtype=np.float32)
    ys, xs = np.where(mask > 0)
    mx0, mx1 = int(xs.min()), int(xs.max())
    for row in np.unique(ys):
        cols = xs[ys == row]
        c0, c1 = int(cols.min()), int(cols.max())
        span = max(1, c1 - c0)
        t = np.linspace(0, 1, c1 - c0 + 1, dtype=np.float32)[:, None]
        fill[row, c0 : c1 + 1] = left_c[row] * (1 - t) + right_c[row] * t

    # Subtle texture from clean fabric below the print (luminance only).
    by0 = min(h - 8, y + ph + 12)
    by1 = min(h - 2, (view.rib_y or view.hem_y) - 8)
    mid = x + pw // 2
    half = max(16, pw // 3)
    if by1 - by0 >= 12:
        patch = arr[by0:by1, max(0, mid - half) : min(w, mid + half)].astype(np.float32)
        pwht = is_white_bg(arr[by0:by1, max(0, mid - half) : min(w, mid + half)])
        if (~pwht).mean() > 0.5:
            my0, my1 = int(ys.min()), int(ys.max())
            tex = cv2.resize(patch, (mx1 - mx0 + 1, my1 - my0 + 1), interpolation=cv2.INTER_LINEAR)
            tex_lum = tex.mean(axis=2, keepdims=True)
            tex_lum = tex_lum - float(np.mean(tex_lum))
            fill[my0 : my1 + 1, mx0 : mx1 + 1] += tex_lum * 0.28

    fill = np.nan_to_num(fill, nan=float(median.mean()))
    fill = np.clip(fill, 0, 255)

    # Tight interior is 100% fill. Feather only in the pad ring, which is fabric.
    tight = np.zeros((h, w), np.uint8)
    tight[max(0, y - 2) : min(h, y + ph + 2), max(0, x - 2) : min(w, x + pw + 2)] = 255
    tight[white] = 0
    dist_out = cv2.distanceTransform(cv2.bitwise_not(tight), cv2.DIST_L2, 5)
    alpha = np.clip(1.0 - dist_out / 8.0, 0, 1)
    alpha = np.where(mask > 0, alpha, 0.0).astype(np.float32)[..., None]

    out = arr.astype(np.float32) * (1 - alpha) + fill * alpha
    out = np.nan_to_num(out, nan=0)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def composite_print(blank: Image.Image, print_rgba: Image.Image, x: int, y: int, w: int, h: int) -> Image.Image:
    canvas = blank.convert("RGBA")
    tmpl = print_rgba.resize((w, h), Image.Resampling.LANCZOS)
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    # Allow the print to extend past the image (will be clipped by paste)
    px, py = x, y
    src = tmpl
    if px < 0 or py < 0 or px + w > canvas.width or py + h > canvas.height:
        # clip
        cx0, cy0 = max(0, px), max(0, py)
        cx1, cy1 = min(canvas.width, px + w), min(canvas.height, py + h)
        sx0, sy0 = cx0 - px, cy0 - py
        src = tmpl.crop((sx0, sy0, sx0 + (cx1 - cx0), sy0 + (cy1 - cy0)))
        px, py = cx0, cy0
        if src.width <= 0 or src.height <= 0:
            return canvas.convert("RGB")
    layer.paste(src, (px, py), src)
    out = Image.alpha_composite(canvas, layer)
    return out.convert("RGB")


def render_option(blank: Image.Image, view: View, print_rgba: Image.Image, offset_in: float) -> Image.Image:
    x, y, w, h = view.print_box
    dy = int(round(offset_in * view.ppi))
    return composite_print(blank, print_rgba, x, y + dy, w, h)


def draw_chip(base: Image.Image, xy, text, font, bg=CHIP_BG, fg=CHIP_FG, pad_x=6, pad_y=3):
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    tw, th = text_size(d, text, font)
    x, y = xy
    r = 4
    d.rounded_rectangle([x, y, x + tw + pad_x * 2, y + th + pad_y * 2], radius=r, fill=bg)
    # textbbox y may not be 0; place so the visual text sits in the chip
    bbox = d.textbbox((0, 0), text, font=font)
    d.text((x + pad_x - bbox[0], y + pad_y - bbox[1]), text, font=font, fill=fg)
    return Image.alpha_composite(base.convert("RGBA"), overlay)


def annotate_main_panel(img: Image.Image, view: View, offset_in: float, box: tuple) -> Image.Image:
    """Crop to panel_box, draw current-top dashed guide and a small offset label."""
    x0, y0, x1, y1 = box
    # pad if the box exceeds the image (hoodie crop is 730 wide, box 500)
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(img.width, x1), min(img.height, y1)
    panel = img.crop((x0, y0, x1, y1)).convert("RGBA")
    d = ImageDraw.Draw(panel)
    # current top edge, in panel coords
    px, py, pw, ph = view.print_box
    gy = py - y0  # current top
    gx0 = px - x0
    gx1 = px + pw - x0
    # extend the guide a little past the print
    dashed_line(d, max(8, gx0 - 16), gy, min(panel.width - 8, gx1 + 16), width=1, fill=LINE, dash=5, gap=4)
    # tiny ticks at the ends
    for tx in (max(8, gx0 - 16), min(panel.width - 8, gx1 + 16)):
        d.line([(tx, gy - 3), (tx, gy + 3)], fill=LINE, width=1)

    label = "current top" if offset_in == 0 else f"+{offset_in:.1f} in"
    f = font_inter(12, 600, opsz=14)
    # Place the chip to the right of the print if there's room, else to the left
    tw, th = text_size(d, label, f)
    chip_w = tw + 12
    right_space = panel.width - (gx1 + 8) - 8
    if right_space >= chip_w:
        cx = gx1 + 8
    else:
        cx = max(8, gx0 - 8 - chip_w)
    cy = max(8, gy - (th + 8))
    panel = draw_chip(panel, (cx, cy), label, f)
    return panel.convert("RGB")


def dim_line(draw, x, y0, y1, text, font, color=LINE, inward=True):
    """Vertical dimension: ticks + dashed stem + label."""
    if y1 < y0:
        y0, y1 = y1, y0
    if y1 - y0 < 6:
        return
    draw.line([(x - 4, y0), (x + 4, y0)], fill=color, width=1)
    draw.line([(x - 4, y1), (x + 4, y1)], fill=color, width=1)
    dashed_line(draw, x, y0, x, width=1, fill=color, dash=3, gap=3)
    # the helper draws horizontal; draw vertical manually
    y = y0
    dash, gap = 3, 3
    while y < y1:
        y2 = min(y + dash, y1)
        draw.line([(x, y), (x, y2)], fill=color, width=1)
        y += dash + gap
    tw, th = text_size(draw, text, font)
    # mid label, to the side
    lx = x + 7 if inward else x - 7 - tw
    ly = (y0 + y1) // 2 - th // 2
    # dark halo for legibility
    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1)):
        draw.text((lx + dx, ly + dy), text, font=font, fill=(15, 14, 12))
    draw.text((lx, ly), text, font=font, fill=color)


def close_captions(view: View, offset_in: float):
    """Text that sits under a close-up panel: the two measured gaps."""
    py, ph = view.print_box[1], view.print_box[3]
    dy = offset_in  # inches
    below = ((py + dy * view.ppi) - view.collar_y) / view.ppi
    if view.rib_y is not None:
        to_end = (view.rib_y - (py + ph + dy * view.ppi)) / view.ppi
        end_name = "hem rib"
        ref_name = "hood seam"
    else:
        to_end = (view.hem_y - (py + ph + dy * view.ppi)) / view.ppi
        end_name = "hem"
        ref_name = "collar"
    line1 = f"{below:.2f} in below {ref_name}"
    line2 = f"{to_end:.2f} in to {end_name}"
    return line1, line2


def annotate_close_panel(img: Image.Image, view: View, offset_in: float, box: tuple, overflow: bool) -> Image.Image:
    # overflow is handled as a caption under the panel, not a chip on the art
    x0, y0, x1, y1 = box
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(img.width, x1), min(img.height, y1)
    panel = img.crop((x0, y0, x1, y1)).convert("RGBA")
    d = ImageDraw.Draw(panel)
    px, py, pw, ph = view.print_box
    top = py - y0  # current top (guide)
    # light dashed guide across the body, slightly past the print
    gx0 = max(12, (px - x0) - 12)
    gx1 = min(panel.width - 12, (px + pw - x0) + 12)
    dashed_line(d, gx0, top, gx1, width=1, fill=LINE, dash=5, gap=4)
    for tx in (gx0, gx1):
        d.line([(tx, top - 3), (tx, top + 3)], fill=LINE, width=1)
    return panel.convert("RGB")


def fit_panel(im: Image.Image, max_w: int, max_h: int | None = None) -> Image.Image:
    w, h = im.size
    scale = max_w / w
    if max_h is not None:
        scale = min(scale, max_h / h)
    nw, nh = int(round(w * scale)), int(round(h * scale))
    return im.resize((nw, nh), Image.Resampling.LANCZOS)


def paste_cx(sheet, im, x, y):
    sheet.paste(im, (x, y))
    return y + im.height


def build_blanks(prints):
    os.makedirs(WORK, exist_ok=True)
    blanks = {}
    for key, view in VIEWS.items():
        crop = load_crop(view)
        pr = prints["front"] if view.kind == "front" else prints["back"]
        blank = make_blank(crop, view, pr)
        blank.save(os.path.join(WORK, f"{key}_blank.png"))
        # also save a check composite at offset 0
        chk = render_option(blank, view, pr, 0.0)
        chk.save(os.path.join(WORK, f"{key}_current_rebuild.png"))
        crop.save(os.path.join(WORK, f"{key}_original.png"))
        blanks[key] = blank
        print(f"blank {key}: {blank.size}")
    return blanks


# Printful area room (inferred, not visible in the mockup screenshots).
# Hoodie back was fitted at 11.5 x 15.33 in (12x16 uniformly scaled to a
# slightly-under-12 in width). If the area is 16 in tall there is ~0.67 in
# of room to lower; if it is only 15.33 in, there is none.
# Tee back is placed at a full 12 x 16 in, the usual standard area, top-aligned.
HOODIE_BACK_ROOM = 0.67  # conservative assumption (16 in area); flagged as uncertain
TEE_BACK_ROOM = 0.00


def would_clip(view: View, offset_in: float) -> bool:
    if view.kind != "back":
        return False
    if view.garment == "hoodie":
        return offset_in > HOODIE_BACK_ROOM + 0.01
    return offset_in > TEE_BACK_ROOM + 0.01


def build_main(blanks, prints):
    """4 columns (A–D) × 4 rows (hoodie front/back, tee front/back)."""
    options = [
        ("A", "Current", 0.0, "top-aligned now"),
        ("B", "Lowered 0.5 in", 0.5, "+½ inch down"),
        ("C", "Lowered 1.0 in", 1.0, "+1 inch down"),
        ("D", "Lowered 1.5 in", 1.5, "+1½ inches down"),
    ]
    rows = [
        ("hoodie_front", "Hoodie front", "Bella+Canvas 4719  ·  Vintage Black  ·  size S"),
        ("hoodie_back", "Hoodie back", "11.5 × 15.33 in  ·  top-aligned in Printful"),
        ("tee_front", "Tee front", "Cotton Heritage MC1087  ·  Vintage Black  ·  size L"),
        ("tee_back", "Tee back", "12 × 16 in  ·  top-aligned in Printful"),
    ]

    W = 2680
    margin = 48
    gutter = 16
    n = 4
    col_w = (W - 2 * margin - gutter * (n - 1)) // n  # 636

    # Build all annotated panels first, then scale each ROW to the same height
    # (front and back of a garment may have the same panel_box already).
    panels = {}  # (rowkey, opt_i) -> PIL
    for key, _, _ in rows:
        view = VIEWS[key]
        pr = prints["front"] if view.kind == "front" else prints["back"]
        for i, (_, _, off, _) in enumerate(options):
            raw = render_option(blanks[key], view, pr, off)
            ann = annotate_main_panel(raw, view, off, view.panel_box)
            panels[(key, i)] = ann

    # scale: each row uses the same scale (all 4 options share the same crop)
    scaled = {}
    row_h = {}
    for key, _, _ in rows:
        sample = panels[(key, 0)]
        fitted = fit_panel(sample, col_w)
        row_h[key] = fitted.height
        for i in range(n):
            scaled[(key, i)] = fit_panel(panels[(key, i)], col_w)

    # typography
    f_title = font_serif(44, True)
    f_sub = font_inter(16, 400, 18)
    f_opt_letter = font_inter(22, 650, 18)
    f_opt_name = font_inter(15, 600, 16)
    f_opt_desc = font_inter(13, 400, 14)
    f_row = font_inter(15, 650, 16)
    f_row_meta = font_inter(12, 400, 14)
    f_foot = font_inter(12, 400, 14)
    f_gap = font_inter(11, 500, 14)

    # measure title block
    scratch = Image.new("RGB", (W, 200), BG)
    sd = ImageDraw.Draw(scratch)
    title = "Jesus Saves  —  print placement options"
    sub = "Example for all eight Marsharbel drafts   ·   Vintage Black   ·   fronts 10 in wide   ·   hoodie back 11.5 × 15.33 in   ·   tee back 12 × 16 in"
    _, title_h = text_size(sd, title, f_title)
    sub_lines = wrap_text(sub, f_sub, W - 2 * margin, sd)

    header_h = 28 + title_h + 10 + len(sub_lines) * 22 + 28
    opt_header_h = 72
    row_label_h = 36
    footer_h = 200
    gap_between_sections = 40

    H = (
        margin
        + header_h
        + opt_header_h
        + row_label_h + row_h["hoodie_front"] + 28
        + row_label_h + row_h["hoodie_back"] + gap_between_sections
        + row_label_h + row_h["tee_front"] + 28
        + row_label_h + row_h["tee_back"] + 28
        + 24
        + footer_h
        + margin
    )
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)

    y = margin
    d.text((margin, y), title, font=f_title, fill=INK)
    y += title_h + 10
    for line in sub_lines:
        d.text((margin, y), line, font=f_sub, fill=INK_2)
        y += 22
    y += 28

    # option headers
    for i, (letter, name, off, desc) in enumerate(options):
        x = margin + i * (col_w + gutter)
        d.text((x, y), letter, font=f_opt_letter, fill=INK)
        # name to the right of the letter
        lw, lh = text_size(d, letter, f_opt_letter)
        d.text((x + lw + 10, y + 4), name, font=f_opt_name, fill=INK)
        d.text((x + lw + 10, y + 4 + 20), desc, font=f_opt_desc, fill=INK_2)
        # thin rule under the header, full column
        d.line([(x, y + 54), (x + col_w, y + 54)], fill=RULE, width=1)
    y += opt_header_h

    # current gap captions for column A
    def gap_caption(view: View):
        if view.garment == "hoodie" and view.kind == "back":
            g = (view.print_box[1] - view.collar_y) / view.ppi
            return f"now {g:.1f} in below the hood"
        if view.garment == "hoodie" and view.kind == "front":
            g = (view.print_box[1] - view.collar_y) / view.ppi
            return f"now {g:.1f} in below the neck"
        g = (view.print_box[1] - view.collar_y) / view.ppi
        return f"now {g:.1f} in below the collar"

    def draw_row(y, key, label, meta):
        view = VIEWS[key]
        d.text((margin, y), label.upper(), font=f_row, fill=INK, letter_spacing=1)
        # letter-spacing may not exist; fallback already drawn
        lw, _ = text_size(d, label.upper(), f_row)
        d.text((margin + lw + 14, y + 2), meta, font=f_row_meta, fill=INK_3)
        y += row_label_h
        for i in range(n):
            x = margin + i * (col_w + gutter)
            im = scaled[(key, i)]
            # center in column if slightly narrower
            px = x + (col_w - im.width) // 2
            sheet.paste(im, (px, y))
            # warning under back panels that may clip
            if would_clip(view, options[i][2]):
                wy = y + im.height + 4
                d.text((px, wy), "may clip in Printful’s print area", font=f_gap, fill=WARN)
            elif i == 0:
                d.text((px, y + im.height + 4), gap_caption(view), font=f_gap, fill=INK_3)
        return y + row_h[key] + 28

    # Pillow  text may not accept letter_spacing on all versions — already drawn without relying on it

    y = draw_row(y, "hoodie_front", "Hoodie  ·  Front", "Bella+Canvas 4719  ·  Vintage Black  ·  size S  ·  chest print 10 × 2.59 in")
    y = draw_row(y, "hoodie_back", "Hoodie  ·  Back", "11.5 × 15.33 in  ·  dashed line marks the current top edge")
    y += gap_between_sections - 28
    y = draw_row(y, "tee_front", "Tee  ·  Front", "Cotton Heritage MC1087  ·  Vintage Black  ·  size L  ·  chest print 10 × 2.59 in")
    y = draw_row(y, "tee_back", "Tee  ·  Back", "12 × 16 in  ·  dashed line marks the current top edge")

    y += 10
    d.line([(margin, y), (W - margin, y)], fill=RULE, width=1)
    y += 14
    footers = [
        "The art is at true scale on Printful’s own mockups. The only change from panel to panel is the vertical position. The cream dashed line is the current, top-aligned top edge.",
        "Back art fills its whole 12 × 16 in file. The hoodie back was already scaled to 11.5 × 15.33 in because Printful’s area is a little under 12 in wide. If that area is 16 in tall, the hoodie has about 0.67 in of room to drop; if it is only 15.33 in, there is none. The tee back is already 12 × 16 in and top-aligned, so any drop likely clips unless the file is made a little shorter. Fronts have room: the chest strip is only 2.59 in tall.",
        "Print areas are not drawn in these mockup screenshots, so the clip notes are inferred from the placed sizes. Typical starting heights: chest print 3–4 in below the collar seam; back print 2–4 in below the collar or hood. Nothing here is live; everything stays draft.",
    ]
    for para in footers:
        for line in wrap_text(para, f_foot, W - 2 * margin, d):
            d.text((margin, y), line, font=f_foot, fill=INK_2)
            y += 20
        y += 8

    png = os.path.join(OUT, "06_jesus-saves_placement-options.png")
    jpg = os.path.join(OUT, "06_jesus-saves_placement-options.jpg")
    sheet.save(png)
    # chat-size jpg: 1600 wide
    chat = sheet.resize((1600, int(1600 * sheet.height / sheet.width)), Image.Resampling.LANCZOS)
    chat.convert("RGB").save(jpg, quality=88, optimize=True, progressive=True)
    print(f"main sheet {sheet.size} -> {png}")
    print(f"main jpg {chat.size} -> {jpg}")
    return sheet


def build_closeup(blanks, prints):
    steps = [0.0, 0.25, 0.50, 0.75, 1.00, 1.25, 1.50]
    labels = ["Current", "+0.25 in", "+0.50 in", "+0.75 in", "+1.00 in", "+1.25 in", "+1.50 in"]
    rows = [
        ("hoodie_back", "Hoodie back", "Bella+Canvas 4719  ·  Vintage Black  ·  size S"),
        ("tee_back", "Tee back", "Cotton Heritage MC1087  ·  Vintage Black  ·  size L"),
    ]

    W = 3120
    margin = 48
    gutter = 12
    n = 7
    col_w = (W - 2 * margin - gutter * (n - 1)) // n  # 420

    panels = {}
    captions = {}
    overflows = {}
    for key, _, _ in rows:
        view = VIEWS[key]
        pr = prints["back"]
        for i, off in enumerate(steps):
            raw = render_option(blanks[key], view, pr, off)
            ann = annotate_close_panel(raw, view, off, view.close_box, would_clip(view, off))
            panels[(key, i)] = fit_panel(ann, col_w)
            captions[(key, i)] = close_captions(view, off)
            overflows[(key, i)] = would_clip(view, off)
        for i in range(n):
            assert panels[(key, i)].size == panels[(key, 0)].size, (key, i, panels[(key, i)].size)

    f_title = font_serif(40, True)
    f_sub = font_inter(16, 400, 18)
    f_opt = font_inter(13, 600, 14)
    f_opt2 = font_inter(11, 400, 14)
    f_row = font_inter(15, 650, 16)
    f_row_meta = font_inter(12, 400, 14)
    f_cap = font_inter(11, 500, 14)
    f_cap2 = font_inter(11, 400, 14)
    f_warn = font_inter(11, 600, 14)
    f_foot = font_inter(12, 400, 14)
    cap_h = 52

    scratch = Image.new("RGB", (W, 200), BG)
    sd = ImageDraw.Draw(scratch)
    title = "Jesus Saves  —  back placement, quarter-inch steps"
    sub = "Gap from the hood or collar seam to the top of the print, and from the bottom of the print to the hem (hem rib on the hoodie). Same true-scale mockups as the main guide. Dashed line = current top edge."
    _, title_h = text_size(sd, title, f_title)

    header_h = 28 + title_h + 10 + 48 + 16
    opt_h = 48
    row_label_h = 36
    footer_h = 180

    H = (
        margin
        + header_h
        + opt_h
        + row_label_h + panels[("hoodie_back", 0)].height + cap_h + 20
        + 16
        + row_label_h + panels[("tee_back", 0)].height + cap_h + 20
        + 16
        + footer_h
        + margin
    )
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)
    y = margin
    d.text((margin, y), title, font=f_title, fill=INK)
    y += title_h + 10
    for line in wrap_text(sub, f_sub, W - 2 * margin, d):
        d.text((margin, y), line, font=f_sub, fill=INK_2)
        y += 22
    y += 16

    for i, lab in enumerate(labels):
        x = margin + i * (col_w + gutter)
        d.text((x, y), lab, font=f_opt, fill=INK)
        d.line([(x, y + 32), (x + col_w, y + 32)], fill=RULE, width=1)
    y += opt_h

    def draw_row(y, key, label, meta):
        d.text((margin, y), label.upper(), font=f_row, fill=INK)
        lw, _ = text_size(d, label.upper(), f_row)
        d.text((margin + lw + 14, y + 2), meta, font=f_row_meta, fill=INK_3)
        y += row_label_h
        h = panels[(key, 0)].height
        for i in range(n):
            x = margin + i * (col_w + gutter)
            im = panels[(key, i)]
            px = x + (col_w - im.width) // 2
            sheet.paste(im, (px, y))
            c1, c2 = captions[(key, i)]
            cy = y + h + 6
            d.text((px, cy), c1, font=f_cap, fill=INK)
            d.text((px, cy + 15), c2, font=f_cap2, fill=INK_2)
            if overflows[(key, i)]:
                d.text((px, cy + 30), "may clip in Printful", font=f_warn, fill=WARN)
        return y + h + cap_h + 20

    y = draw_row(y, "hoodie_back", "Hoodie  ·  Back", "Bella+Canvas 4719  ·  Vintage Black  ·  size S  ·  dashed line = current top edge")
    y += 8
    y = draw_row(y, "tee_back", "Tee  ·  Back", "Cotton Heritage MC1087  ·  Vintage Black  ·  size L  ·  dashed line = current top edge")

    d.line([(margin, y), (W - margin, y)], fill=RULE, width=1)
    y += 14
    footers = [
        "Measurements are in inches, from pixels-per-inch taken off the known print width (hoodie back 11.5 in, tee back 12 in). Both bodies have plenty of fabric below the print. The limit is Printful’s print area, which is not drawn on these mockups.",
        "The hoodie back was fitted at 11.5 × 15.33 in. If the area is 16 in tall, there is about 0.67 in of room to lower (steps of +0.75 in and beyond may clip). The tee back already fills a 12 × 16 in area and is top-aligned, so any downward move likely clips unless the file is shortened. Everything stays draft in Printful and Shopify.",
    ]
    for para in footers:
        for line in wrap_text(para, f_foot, W - 2 * margin, d):
            d.text((margin, y), line, font=f_foot, fill=INK_2)
            y += 20
        y += 8

    png = os.path.join(OUT, "06_back-closeup_quarter-inch-steps.png")
    jpg = os.path.join(OUT, "06_back-closeup_quarter-inch-steps.jpg")
    sheet.save(png)
    chat = sheet.resize((1600, int(1600 * sheet.height / sheet.width)), Image.Resampling.LANCZOS)
    chat.convert("RGB").save(jpg, quality=88, optimize=True, progressive=True)
    print(f"closeup sheet {sheet.size} -> {png}")
    print(f"closeup jpg {chat.size} -> {jpg}")
    return sheet


def print_measurements():
    print("\n======= MEASURED GAPS (inches) =======")
    steps = [0.0, 0.25, 0.50, 0.75, 1.00, 1.25, 1.50]
    for key in ("hoodie_back", "tee_back", "hoodie_front", "tee_front"):
        v = VIEWS[key]
        print(f"\n{key}  ppi={v.ppi:.2f}  print top y={v.print_box[1]}  bottom y={v.print_box[1]+v.print_box[3]}")
        print(f"  reference y={v.collar_y}  hem y={v.hem_y}  rib y={v.rib_y}")
        for off in steps:
            top = v.print_box[1] + off * v.ppi
            bot = v.print_box[1] + v.print_box[3] + off * v.ppi
            below = (top - v.collar_y) / v.ppi
            to_hem = (v.hem_y - bot) / v.ppi
            extra = ""
            if v.rib_y is not None:
                to_rib = (v.rib_y - bot) / v.ppi
                extra = f"  to_rib={to_rib:.2f}"
            clip = "  CLIP?" if would_clip(v, off) else ""
            print(f"  +{off:.2f}  below_ref={below:.2f}  to_hem={to_hem:.2f}{extra}{clip}")


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(WORK, exist_ok=True)
    prints = {
        "front": Image.open(FRONT_PATH).convert("RGBA"),
        "back": Image.open(BACK_PATH).convert("RGBA"),
    }
    blanks = build_blanks(prints)
    build_main(blanks, prints)
    build_closeup(blanks, prints)
    print_measurements()
    print("done")


if __name__ == "__main__":
    main()
