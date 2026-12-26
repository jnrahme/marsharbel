# Undergold-principle set, UG1 (Nov 25, 2026, ET). CONCEPT ONLY
Nothing has been uploaded, published, bought or sent. The finals in `../print/` and `../FINALS.md` are untouched.

**Brief (from Joey's call):** redesign ISI, Covered by His Blood and Saint Benedict (full prayer) on Undergold's principles and push them further. That means layered planes, one red word per shirt, a small tracked "legal" label block, one collection label (MARSHARBEL / ANNAYA, LEBANON / DROP 001), shoulder marks, and fronts that echo the back.

## System (shared by all three)
- **Planes, back to front:**
  - The background word is "engraved": a 13 px solid outline with a 10 px / 26 px-pitch horizontal line tone inside. It reads as a back plane and gives a soft hand.
  - The hero (the cross window with the current face, or the medal) sits in front.
  - Each front plane knocks a **0.11 in garment-coloured keyline** out of whatever is behind it, so overlaps read as layers, not blobs.
- **Inks:** CREAM #F2EAD8 (dark garments) or INK #111111 (light garments), plus **one red, #AB2328** (deep cardinal, close to Pantone 7621 C). Each shirt has exactly one red element.
- **Type:** Anton for display, labels and refs; Oswald Medium for the verse and prayer blocks. Everything is upright. The smallest cap is 66 px (0.22 in).
- **Label strip (bottom of the 12 x 12 box):** rule, then the verse or prayer flush left with its ref, and MARSHARBEL / ANNAYA, LEBANON / DROP 001 flush right, then a rule.
- **Shoulder marks (top corners):** MMXXVI on the left; 01 / 03, 02 / 03 or 03 / 03 on the right (the piece number in the drop).
- **Fronts:** one lockup system. The mark is 2.1 in tall, then the red element, then MARSHARBEL (0.28 in cap, tracked). The mark echoes the back: the cross-window silhouette on ISI and Covered, and a letterless mini medal on Benedict.

## Files (`print/`, all 300 DPI binary-alpha PNG)
| Shirt | Back 12 x 12 in (3600 x 3600, top edge = 4 in below collar) | Front, left chest |
|---|---|---|
| Iron Sharpens Iron | `iron-sharpens-iron_UG1_back_{dark-garment_CREAM+RED, light-garment_INK+RED}_3600x3600_12.00x12.00in_300dpi.png` | `iron-sharpens-iron_UG1_front-left-chest_{CREAM+RED, INK+RED}_752x1006_2.51x3.35in_300dpi.png` |
| Covered by His Blood | `covered-by-his-blood_UG1_back_{…}` | `covered-by-his-blood_UG1_front-left-chest_{…}_752x1048_2.51x3.49in_300dpi.png` |
| Saint Benedict A (SATANA red) | `saint-benedict-full-prayer_UG1-SATANA-red_back_{…}` | `saint-benedict_UG1-SATANA-red_front-left-chest_{…}_1028x975_3.43x3.25in_300dpi.png` |
| Saint Benedict ALT (CRUX red) | `saint-benedict-full-prayer_UG1-ALT-CRUX-red_back_{…}` | `saint-benedict_UG1-ALT-CRUX-red_front-left-chest_{…}` |

**Previews (`preview/`):**
- `UG1_SHEET_black-tee_M_ISI-Covered-Benedict_front-back.png`: the main sheet, true scale, size M.
- `UG1_SHEET_heather-tee_M_…`: alternate base, Athletic Heather with INK + red.
- `UG1_SHEET_black-tee_M_Saint-Benedict_A-vs-ALT-CRUX.png`: Saint Benedict A against the CRUX alternate.

**Source and checks:** `src/ug.py` (system), `src/build_backs.py`, `src/build_fronts.py`, `src/sheet.py`, `src/verify.py`. The check results are in `work/verify.json`. To rebuild, run `cd ../build && PYTHONPATH=../undergold-set-2026-11-25/src /tmp/pwv/bin/python ../undergold-set-2026-11-25/src/build_backs.py`, then the same command with `build_fronts.py`.

## Verification (all 16 files)
- Semi-transparent pixels: 0.000 %.
- Colours: exactly {#F2EAD8 or #111111, #AB2328}.
- Resolution: 300 DPI.
- Size: backs are 3600 x 3600 px (12.00 x 12.00 in).
- Margins: ink stays within x 38–3549.
- Smallest isolated cream features are ≥3 px, the same rule as Benedict v2. A few hundred 3 px dots remain in the face engraving and dither fade, same as the v5 finals.

## Critique pass (design-engineering-craft §3)
- **Hierarchy: PASS.** The order is hero, then the engraved word, then the red word, then the label. At thumbnail size the face or medal reads first and the red word second, and the line tone pushes the big word back.
- **ISI: CAVEAT.** The cross covers the R and O of IRON, so it reads "I R . N". It still reads as IRON because SHARPENS IRON sits directly below, the way Undergold's GENESIS is half hidden too. There is a small R fragment in the gap under the left arm. If Joey wants IRON fully legible, the fix is a smaller cross (about 1.6 in narrower).
- **Covered: PASS.** The bottom of the cross breaks over COVERED, and BY HIS **BLOOD** sits directly under it. This is the strongest of the three.
- **Benedict A: PASS.** The medal (5 in) breaks over VADE RETRO, and SATANA is solid red. The full prayer is set as three couplets with grouped leading.
- **Benedict ALT: CAVEAT.** "CRUX in red" is read as the medal's own cross (Crux sacra sit mihi lux) printed red, with SATANA in cream. A red word "CRUX" stamped over the medal was tried and rejected because it collided with three planes. On the light-garment and front versions, a red equal-armed cross in a disc can be read as close to the protected Red Cross emblem. It is mitigated by the flared ends, the letters, the hatch and the rings, but I recommend A.
- **Type: PASS.** Two families. Whole-string kerning with optical spacing on the display words. Small type is tracked +10–30 %. Lines are positioned by flat cap and baseline.
- **Print/DTG: PASS with caveats:**
  - #AB2328 needs a white underbase on dark shirts, and the red shifts slightly between DTG runs.
  - Hatched words have 16 px gaps between 10 px lines, above the ~3 px choke limit.
  - Cream coverage is 17–22 % of the box, lighter than the v5 finals thanks to the line tone.
  - The engraved letters and the face need **one physical sample** before launch.
- **Placement: CAVEAT.** "Near the hem" can't be done inside the 12 x 12 / 4 in drop rule: the box ends about 16 in below the collar, and the hem is about 28 in. The label therefore sits at the bottom of the box. A true hem label would need Printful's full 12 x 16 area or a separate print, which breaks the house rule, so it's Joey's call.
- **Alternate base:** Athletic Heather (INK + red) works and reads vintage, though heather prints slightly faded. Maroon is **not** recommended because the red word disappears on it; cream only would be needed.
- **Fronts:** 2.5–3.4 in wide, a normal left-chest size. They are smaller than the v5 Front A (4 in), so they can scale up about 1.2x if Joey wants more presence.
- **Hero:** the current face, since the face swap is on hold.

---
# UG2: promoted to FINALS (Nov 25, 2026, 8:42–8:46 PM ET, on Joey's approval)
- Final files: `print_ug2/` (24 PNGs), also copied into `../print/`. Verified in `work/verify_ug2.json`: all pass.
- Backs fill the full 12 x 16 in area (3600 x 4800) with the label strip on the bottom edge. Fronts are 4.5 in wide. There are optional sleeve prints. Saint Benedict is option A only.
- Colour picks:
  - ISI: silver plate.
  - Covered: aged gold.
  - Saint Benedict: gold medal.
- Trials are in `preview/UG2_palette-trials_*.png`.
- AOP concept: `preview/UG2_AOP-CONCEPT_covered-by-his-blood_front-back.png`. Its panel files are in `work/` (150 DPI, estimated panel size).
- Scripts: `src/build_ug2.py` (role masks), `build_fronts_ug2.py`, `save_ug2.py` (palettes to PNGs, ≥4 px feature rule), `sheet_ug2.py`, `aop_covered.py`, `verify_ug2.py`. Run them from `../build` with `PYTHONPATH=../undergold-set-2026-11-25/src`.
- UG1 (12 x 12 in) files stay in `print/` here as history.
