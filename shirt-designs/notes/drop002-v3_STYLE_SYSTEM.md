# DROP 002 · style system v3 (bottom-weighted back + two-sided front)

Status: mockups for Joey's approval. Nothing is uploaded, published or ordered. v2 lives in `_superseded/v2/`, v1 in `_superseded/v1/`.

## Placement facts this system is built on
- **Printful BC3001 tee.**
  - Back (DTG): 12×16 in at every size.
  - Front: 11.5×13.8 in for XS–M, 15×18 in from size L up.
  - Sleeves: 4×3.5 in.
  - Source: https://www.printful.com/custom/mens/t-shirts/unisex-staple-t-shirt-bella-canvas-3001 (File guidelines tab).
- **BC3501 long-sleeve.**
  - Front and back: 12×16 in, the maximum. Printful scales the art by garment size.
  - Source: https://www.printful.com/custom/mens/long-sleeve-shirts/unisex-long-sleeve-tee-bella-canvas-3501.
  - The API also lists `back_large_dtf` ("Large back print"), but its size isn't public, so it isn't used here.
- **No way to move the back area lower.** None of the product pages, the API placements (https://api.printful.com/products/71, /356, /380) or the templates offer a vertical-offset or custom placement. The 12×16 area is fixed, and art can only be positioned inside it.
- **How far the area sits below the collar isn't published.** Mockups assume 3.0 in (marked ASSUMED). On a size-M 3001 (29 in long), the area runs about 3–19 in from the collar, so about 10 in of bare shirt above the hem can't be avoided. The Undergold Aurea back runs to about 87% of body length, and Printful can't reach that.
- **Design answer.** Put the visual weight at the very bottom of the 12×16 area. The heavy word plus the label strip end on the bottom edge of the area, and the art starts about 1.0 in below the top of the area.

## Back (3600×4800 px, 12×16 in, 300 dpi)
Built by `src/v3.py: back3(n,dark)`. From top to bottom:
1. **Frame.** Shoulder marks (MMXXVI · NN / 12) and the label strip on the bottom edge (credit left; MARSHARBEL / ANNAYA, LEBANON / DROP 002 · NN / 12 right). These are unchanged from v2.
2. **Lead line(s).** Smaller words, set first in reading order (IT IS, JESUS, SAINT…).
3. **The arch.** The same arch on every number: a cream ring (45 px offset, 22 px stroke) holding the public-domain engraving. #14's window is a Latin cross with the crossbar centred a third of the way down (side arms ≈ upper arm). #16 has no words, so its arch runs down to the label strip.
4. **Halftone rays behind the arch.** 16 tapered rays, with none pointing straight up so they stay clear of the lead words. Binary dots at 15 lpi (20 px pitch, dots ≥6 px), centred on the arch's head circle, fading outward. Rays are cleared around the lead lines, and dot fragments smaller than a 6 px dot are removed.
5. **Optional "pre" line just above the heavy word** (WE ARE, HE IS, SHARPENS). The foot of the arch tucks behind it.
6. **One solid HEAVY word** (FINISHED, SAVES, CHARBEL, HEALED, RISEN, CRUX…), set full-width (cap up to 1000 px ≈ 3.3 in). It sits in front of the arch foot (0.20× its cap) and carries the bottom of the composition.
7. **Tail lines** (the verse remainder) sit directly on the label strip.

The wording is identical to v2/the catalog. Only the hierarchy changed: the v2 line-tone big word became a solid word, because the teammate's practice review found the line-tone FINISHED read weaker than the verse.

## Front (one transparent file, two-sided chest)
Built by `src/front3.py`.
- **Files.**
  - BC3001 L–5XL: 4500×5400 (15×18 in).
  - BC3001 XS–M: also 4500×5400, but every element is built ×1.304 so that after Printful downscales the file to 11.5×13.8 in, the marks print at the same physical size. Measured at 391.3 px per printed inch.
  - BC3501 and M2580: 3600×4800 (12×16 in).
- **Vertical position.** Marks start 2.0 in below the top of the area, which assumes the area begins about 1 in below the collar, so marks land about 3 in below the collar (Printful's left-chest guidance).
- **Horizontal position.** Mark centres sit ±4.1 in from the centre line (L), ±3.7 in (XS–M) or ±3.4 in (12×16).
- **Option A (recommended, used on 06–17).**
  - Wearer's left chest: the house arch badge (cream ring with a solid SILVER/PALE-GOLD Latin cross) with "NN / 12" in the secondary tint beneath it.
  - Wearer's right chest: a stacked type lockup of the item's front words (from `fronts.FRONT`). Small first words sit over one big word; any extra line is set at 0.24 in cap. #16 has no front words, so it gets the DROP 002 label block instead.
- **Option B (built for #14 only, swappable).**
  - Wearer's left chest: the IT IS / FINISHED lockup with MARSHARBEL beneath.
  - Wearer's right chest: the DROP 002 label block.
  - Bottom of the area, wearer's right hip: a small arch mark with JOHN 19:30. Hoodies skip the hip element because of the pouch.

## Type, strokes, inks
- Type is Anton/Oswald with a cap height of at least 0.22 in when printed (back minimum 68 px = 0.227 in; the smallest front glyph is measured by verify3).
- Strokes are at least 4 px. Alpha is binary and files are tagged 300 dpi.
- At most 5 inks per design/garment file; the actual maximum is 4. Families and per-blank rules are in `SHADES_BY_BLANK.md`.

## Pipeline
`src/run3.py N…` (quick back previews to `work/q3_*`) → `src/save3.py N…` (print files + per-item mockups) → `src/verify3.py` (writes `work/verify3.json`) → `src/sheets3.py` (grouped sheets + contact sheet) · `src/swatches.py` (shade sheet).
