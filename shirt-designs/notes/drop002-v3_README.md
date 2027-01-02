# DROP 002 · catalog 06–17 redesign

**v3 (2026-11-27): bottom-weighted 12×16 backs plus two-sided fronts. See STYLE_SYSTEM.md and SHADES_BY_BLANK.md.** Earlier versions: `_superseded/v2/` (centred arch) and `_superseded/v1/`.

These are mockups for approval only. Nothing has been uploaded, published or ordered.

- `preview/`
  - #14 Options A and B: `DROP002v3_14_option-{A,B}_front-back_true-scale_M_{black,white}.png`
  - a black and a white mockup for every number (option A)
  - the 3 grouped sheets and the contact sheet
  - the shades swatch sheet
- `print/`: binary-alpha PNGs at 300 dpi, named with blank, placement, garment, inks and size. For each number:
  - back, black and light (3600×4800)
  - Option A front, black and light: for BC3001, an L–5XL 15×18 file plus an XS–M counter-scaled file; for BC3501/M2580, a 12×16 file
  - sleeve marks
  - #14 also has Option B fronts
- `src/`: `v3.py`, `front3.py`, `palettes3.py`, `save3.py`, `verify3.py`, `sheets3.py`, `swatches.py`
- `work/verify3.json`: the verify report
- `SOURCES.md`: the public-domain engravings (unchanged)

Assumptions:
- Printful doesn't publish how far below the collar the 12×16 back area starts. Mockups use 3.0 in for tees and long-sleeves and 6.75 in below the hood seam for hoodies.
- Mockups put the top of the front area 1.0 in below the collar.
- The M2580 front area is taken as 12×16; its guideline page redirected, so this is unconfirmed.
