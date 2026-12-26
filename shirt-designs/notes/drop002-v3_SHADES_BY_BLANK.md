# DROP 002 v3 — DTG shades by blank

Status: build and preview only. Nothing has been uploaded to Printful or ordered.
Swatch sheet: `preview/DROP002v3_SHADES_BY_BLANK_swatches.png`. Numbers: `work/shades_table.json`.

## What Printful says (sources)

| Topic | Printful guidance | URL |
|---|---|---|
| White underbase | A white underbase goes under colourful designs on dark garments and under white elements. All-black designs on black also get one, so black ink prints greyish. | https://help.printful.com/hc/en-us/articles/50264409546641-When-is-a-white-underbase-used |
| Black on black | Black ink shows up grey on black garments because of the white underbase. Leave those areas fully transparent. | Bella+Canvas 3001 product page, File guidelines tab: https://www.printful.com/custom/mens/t-shirts/unisex-staple-t-shirt-bella-canvas-3001 |
| Semi-transparency | Semi-transparent pixels make the ink spread, and the white base shows through gaps. Fades and shadows print grainy. Use solid colours or halftones. | https://www.printful.com/transparency-in-dtg-files · https://help.printful.com/hc/en-us/articles/50264096966289 |
| Halftones | Use coarse halftones; the tutorial works at about 20 lpi and warns against high frequencies. | https://www.youtube.com/watch?v=fxVFD00v3BU (Printful) |
| Thin lines / small text | Avoid thin lines and small text. Lines must be at least 1 pt, which is about 4 px at 300 dpi (DTF guideline; we apply it to DTG too). | https://www.printful.com/design-file-guidelines · https://help.printful.com/hc/en-us/articles/50264019148177 |
| Colours that print poorly | Neon and very saturated colours print duller. Avoid light-on-light and dark-on-dark. Light inks can look tinted on Red/Maroon. Never put white ink on a white garment. | https://help.printful.com/hc/en-us/articles/50264019148177 · 3001 product page disclaimers |
| Fabric | Kornit inks. 100% cotton gives the most opaque result. Heathers and blends give a vintage, washed look. | https://www.printful.com/creating-dtg-file |

## House rules (v3 files follow these, and `src/verify3.py` checks them)
- Every pixel is either fully opaque or fully transparent. There is no semi-transparency anywhere.
- Shades come from **solid tints** or a **binary halftone**:
  - round dots at 45°
  - 20 px pitch at 300 dpi, which is 15 lpi (coarser than Printful's ~20)
  - dots at least 6 px across, with a gap of at least 5 px
  - dot fragments smaller than a 6 px dot are removed
- Strokes are at least 4 px (they survive a 4×4 opening). Type has a cap height of at least 0.22 in when printed.
- Black/INK is never used on dark blanks. Those areas stay transparent and the garment shows through.
- Each design/garment file uses **at most 5 inks**. The most any v3 file uses is 4.

## Ink list (sRGB)
| Ink | Hex | Role |
|---|---|---|
| CREAM | #F2EAD8 | paper of the engraving on dark, heavy word, arch ring |
| PALE-GOLD | #D8C08C | gold family secondary type (dark) |
| GOLD | #B08A4F | gold family halftone rays (dark) |
| DEEP-GOLD | #8A6A3A | gold family rays (light) |
| PALE-SILVER | #C9C9C4 | silver family halftone rays (dark) |
| SILVER | #9A9A96 | silver family secondary type, badge cross (dark) |
| GREY | #6E6E6A | secondary type and rays (light) |
| RED | #AB2328 | accent words |
| INK | #111111 | engraving lines and type (light blanks only) |

## Verdict per blank (WCAG contrast against approximate garment colour; Printful policy overrides)
OK means 4.5:1 or better, at any size. LARGE means 2.2–4.5:1: use it only for big type (cap 0.5 in or more) or halftone fields. NO means do not use.

| Blank | OK | LARGE only | NO |
|---|---|---|---|
| Black #0c0c0c | CREAM 16.3, PALE-SILVER 11.8, PALE-GOLD 11.0, SILVER 6.9, GOLD 6.1 | DEEP-GOLD 3.9, GREY 3.8, RED 2.8 | INK (prints grey; leave transparent) |
| Navy #1f2a44 | CREAM 11.9, PALE-SILVER 8.6, PALE-GOLD 8.0, SILVER 5.1 | GOLD 4.5, DEEP-GOLD 2.9, GREY 2.8, RED 2.0 | INK |
| Forest #223a2c | CREAM 10.3, PALE-SILVER 7.4, PALE-GOLD 6.9 | SILVER 4.4, GOLD 3.9, DEEP-GOLD 2.5, GREY 2.4 | INK; RED 1.8 is effectively a no |
| Maroon #5b1f2a | CREAM 10.5, PALE-SILVER 7.6, PALE-GOLD 7.1 | SILVER 4.4, GOLD 3.9 | INK; RED 1.8, so swap the accent to GOLD or CREAM (Printful also warns light inks can look tinted on maroon) |
| White #ffffff | INK 18.9, RED 7.0, GREY 5.1, DEEP-GOLD 5.0 | GOLD 3.2, SILVER 2.8 | CREAM, PALE-GOLD, PALE-SILVER (no white ink on white) |
| Natural #efe6d2 | INK 15.2, RED 5.6 | GREY 4.1, DEEP-GOLD 4.0, GOLD 2.6, SILVER 2.3 | CREAM, PALE-GOLD, PALE-SILVER |
| Athletic Heather #b9b9b9 | INK 9.6 | RED 3.6, GREY 2.6, DEEP-GOLD 2.6 | CREAM, PALE-*, GOLD, SILVER |

## Palette per blank used in v3
- **Black (primary).** Three families:
  - Gold family (06, 09, 12, 15, 16, 17): CREAM + GOLD rays + PALE-GOLD secondary + RED.
  - Silver family (07, 08, 10, 11, 14): CREAM + PALE-SILVER rays + SILVER secondary + RED.
  - 13: CREAM + SILVER + RED.
  - Exceptions: 09 uses a GOLD hero with PALE-GOLD rays, and 10 uses a SILVER hero.
  - RED appears only on big words (cap 1 in or more), plus 17's VENENA at 0.5 in. Small marks such as "NN / 12" use the secondary tint.
- **Navy / Forest.** The black-garment files work as they are. Most RED is big type, so it holds, but on Forest swapping RED to GOLD is safer. Contrast for small SILVER secondary type on Forest is LARGE-only; PALE-SILVER is the safer swap.
- **Maroon.** Use the black-garment files with RED → GOLD (gold family) or RED → CREAM (silver family). Not built; this is a one-line palette swap in `src/palettes3.py`.
- **White / Natural.** The light-garment files: INK + RED + GREY (silver family) or DEEP-GOLD (gold family). No cream or pale tints.
- **Athletic Heather.** Only INK is fully safe. Use the light files but set rays and secondary type to INK, or skip heather.

Garment colours here are approximate screen values, not Printful lab measurements. Order a sample before committing a colourway.
