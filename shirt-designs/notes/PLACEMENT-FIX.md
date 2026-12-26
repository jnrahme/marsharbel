# Placement fix v4 (Nov 20, 2026, ~12:05 PM ET)
Brief: Joey told the CEO that placement and front sizing are the biggest problems with the 6 designs. Every back is now exactly 12 in wide with its art starting at the top edge of the file. There are two front options at real sizes, and every mockup is at true scale on a size M tee. All existing files are untouched; every new file carries the `v4-placement-fix` tag. Nothing has been uploaded, published or bought.

## Review sheets (true scale, size M tee, 20 in chest; the mockup's pixels per inch = chest px / 20)
- `placement-fix-v4_sheet-A_left-chest_black-tee_M.png`: front A plus the back, all 6 designs
- `placement-fix-v4_sheet-B_centre-chest_black-tee_M.png`: front B (one per verse) plus the back, all 6 designs
- `placement-fix-v4_sheet-sand-tee_M.png`: front A in ink plus the SAND-FIX-A two-colour back, all 6 designs
- `placement-fix-v4_before-after_M.png`: ISI and By His Wounds, old files vs v4, both placed by the same rules
- Zoomable 48 ppi pairs: `concepts/placement-fix/<design>/v4_front-A_back_black-tee_M.png`, `v4_front-B_back_black-tee_M.png`, `v4_front-A_back_sand-tee_M.png`

Placement drawn: back art top 4.0 in below the back collar seam, centred. Front A centre 4.0 in toward the wearer's left of the centre line, top 3.0 in below the front collar seam. Front B centred, top 3.0 in below the seam.

## Before: measurements checked
| Item | Claimed | Measured | Verdict |
|---|---|---|---|
| front-mark-v2 (all 8) | about 3.45 x 2.9 in | 1035 x 869 px = **3.45 x 2.90 in** at 300 DPI | Confirmed (named "3.5in" but 3.45 in) |
| Front-mark reference line ("PROV 27:17" etc.) | too small for DTG | 91 px cap = **0.30 in** | Not confirmed: it clears the 0.2 in floor. The real problems are the small overall mark (MARSHARBEL cap 0.50 in) and a 7 px (0.023 in) hairline rule |
| ISI v3 / Covered v2 backs | about 11.96 x 14.3 in | 3588 x 4289 / 3586 x 4289 px = **11.96 / 11.95 x 14.30 in** | Confirmed |
| It Is Finished opt1 / opt2 backs | about 9.9 x 16 in | 2882 x 4800 / 2636 x 4800 = **9.61 / 8.79 x 16.00 in** | Confirmed, and even narrower than claimed |
| By His Wounds v3a / Stripes v3b | about 9.9 x 16 in | 2968 x 4800 / 2933 x 4800 = **9.89 / 9.78 x 16.00 in** | Confirmed |
| Old mockups | n/a | `lib.mockup` used a 22 in "L-ish" tee; `front_mockup` put the chest mark about 4.9 in off centre, 4.5 in below the shoulder line | Not true scale for M. This is part of why the placement looked wrong |

Root cause of the narrow backs: `lib.text_alpha(width_px=…)` undershoots its target width by about 12%, so headlines set to "3300 px" came out 2.6–3.0k px wide.

## After: what changed
| Design | Back before (in) | Back v4 (in) | Cross-window height before → after | How it was fitted |
|---|---|---|---|---|
| Iron Sharpens Iron v3 | 11.96 x 14.30 | **12.00 x 14.35** | 4306 px (same) | Type column now runs flush to 3600 px. Layout unchanged |
| Covered by His Blood v2 | 11.95 x 14.30 | **12.00 x 14.35** | 4306 px (same) | Same as ISI |
| It Is Finished opt1 | 9.61 x 16.00 | **12.00 x 16.00** | 3519 → 3399 px (−3%) | Headline fitted to exactly 12 in (cap 489 → 608 px); cross refitted to the height left |
| It Is Finished opt2 / He Is Risen | 8.79 x 16.00 | **12.00 x 16.00** | 3403 → 3074 px (−10%) | Both headlines grew (cap 445 → 608 px), so the cross lost the most here |
| By His Wounds v3a | 9.89 x 16.00 | **12.00 x 16.00** | 3797 → 3625 px (−5%) | Top line fitted to 12 in (cap 442 → 536 px); bottom line still 82% |
| By His Stripes v3b | 9.78 x 16.00 | **12.00 x 16.00** | 3776 → 3592 px (−5%) | Same as v3a |

Fronts:
- **Front A, left chest:** 4.00 x 2.46 in. Latin cross plus MARSHARBEL only (cap 0.56 in), no reference. One file serves all 6 designs.
- **Front B, centre chest:** 9.00 x 4.81 in. Cross, MARSHARBEL (cap 1.26 in), a 0.04 in rule, and the reference spelled out the way the backs set it (cap **0.40 in**, the smallest text on the file).
  - The four files are PROV27-17, 1PET1-19, JN19-30 and ISA53-5.
  - By His Stripes needs **no separate KJV front**: the v3b back has no reference line, and the front reference "ISAIAH 53:5" is identical in every translation.

Other print-hygiene changes, applied to all v4 backs:
- The 20% bottom fade on the cross window is now a dithered on/off pattern, not a semi-transparent gradient.
- The SAND-FIX-A two-colour files now use exactly the dark file's footprint: the ink panel is the window shape and the cream is inset about 0.04 in. The old version dilated outward, which would have clipped at the top edge.

## Programmatic checks (`python3 src/verify_v4.py`)
Each file is checked for:
- pixel size and DPI metadata;
- RGBA with real transparency;
- the ink bounding box (top row 0 and full width on every back, which gives an **identical top offset on all six**);
- the inks used;
- the share of partial-alpha pixels;
- the smallest cap height on the front B files.
| File | px (W x H) | inches | DPI | RGBA / transparent | ink bbox top,left,right | inks | partial-alpha px | result |
|---|---|---|---|---|---|---|---|---|
| by-his-wounds-v3a_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM | 20.8% | PASS |
| by-his-wounds-v3a_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | INK | 20.7% | PASS |
| by-his-wounds-v3a_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM + INK | 1.0% | PASS |
| by-his-wounds-v3b_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM | 20.3% | PASS |
| by-his-wounds-v3b_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | INK | 20.2% | PASS |
| by-his-wounds-v3b_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM + INK | 0.7% | PASS |
| covered-by-his-blood-v2_back_v4-placement-fix_dark-garment_CREAM_3600x4306_12.00x14.35in_300dpi.png | 3600 x 4306 | 12.00 x 14.35 | 300 | RGBA / yes | 0, 0, 3599 | CREAM | 24.2% | PASS |
| covered-by-his-blood-v2_back_v4-placement-fix_light-garment_INK_3600x4304_12.00x14.35in_300dpi.png | 3600 x 4304 | 12.00 x 14.35 | 300 | RGBA / yes | 0, 0, 3599 | INK | 25.3% | PASS |
| covered-by-his-blood-v2_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4306_12.00x14.35in_300dpi.png | 3600 x 4306 | 12.00 x 14.35 | 300 | RGBA / yes | 0, 0, 3599 | CREAM + INK | 0.9% | PASS |
| front-A-left-chest_v4-placement-fix_CREAM_1200x739_4.00x2.46in_300dpi.png | 1200 x 739 | 4.00 x 2.46 | 300 | RGBA / yes | 0, 0, 1199 | CREAM | 8.8% | PASS; MARSHARBEL cap 167 px |
| front-A-left-chest_v4-placement-fix_INK_1200x739_4.00x2.46in_300dpi.png | 1200 x 739 | 4.00 x 2.46 | 300 | RGBA / yes | 0, 0, 1199 | INK | 8.8% | PASS; MARSHARBEL cap 167 px |
| front-B-center-chest_1PET1-19_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | CREAM | 4.8% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| front-B-center-chest_1PET1-19_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | INK | 4.8% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| front-B-center-chest_ISA53-5_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | CREAM | 4.8% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| front-B-center-chest_ISA53-5_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | INK | 4.8% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| front-B-center-chest_JN19-30_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | CREAM | 4.8% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| front-B-center-chest_JN19-30_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | INK | 4.8% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| front-B-center-chest_PROV27-17_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | CREAM | 4.9% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| front-B-center-chest_PROV27-17_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700 x 1443 | 9.00 x 4.81 | 300 | RGBA / yes | 0, 0, 2699 | INK | 4.9% | PASS; text caps [379, 120] px, min 120 px = 0.40 in |
| iron-sharpens-iron-v3_back_v4-placement-fix_dark-garment_CREAM_3600x4306_12.00x14.35in_300dpi.png | 3600 x 4306 | 12.00 x 14.35 | 300 | RGBA / yes | 0, 0, 3599 | CREAM | 21.6% | PASS |
| iron-sharpens-iron-v3_back_v4-placement-fix_light-garment_INK_3600x4304_12.00x14.35in_300dpi.png | 3600 x 4304 | 12.00 x 14.35 | 300 | RGBA / yes | 0, 0, 3599 | INK | 22.5% | PASS |
| iron-sharpens-iron-v3_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4306_12.00x14.35in_300dpi.png | 3600 x 4306 | 12.00 x 14.35 | 300 | RGBA / yes | 0, 0, 3599 | CREAM + INK | 0.8% | PASS |
| it-is-finished-v2-opt1_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM | 22.9% | PASS |
| it-is-finished-v2-opt1_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | INK | 22.8% | PASS |
| it-is-finished-v2-opt1_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM + INK | 1.2% | PASS |
| it-is-finished-v2-opt2_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM | 17.2% | PASS |
| it-is-finished-v2-opt2_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | INK | 17.2% | PASS |
| it-is-finished-v2-opt2_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM + INK | 1.2% | PASS |

**Result: 28 files, 0 failures.**

The partial-alpha column covers anti-aliased type edges plus, on the single-ink backs, the hero art's own tonal alpha. That tonal alpha came with the v3 art (26–38% partial before, 17–25% now). The two-colour sand files are about 1%.

## Compromises and open risks
1. **Stack designs lost some cross size.** At exactly 12 in wide and no more than 16 in tall, the headline is the only element that can span the full width, so the headlines grew and the cross shrank 3–10%. It Is Finished opt2 shrank most (−10%) because it carries two full-size headlines. If the cross must stay at the v3 size, the stack backs can't be both 12 in wide and 16 in tall.
2. **ISI and Covered are 14.35 in tall, the other four 16.00 in.** All six share the same 0 px top line and 4 in collar offset. The bottoms differ because the hero art ends there; I did not stretch it.
3. **12 x 16 in print area vs a 4 in drop (unverified).** A 16 in-tall file fills Printful's whole 12x16 back area. If that area on the Bella+Canvas 3001 starts closer than 4 in below the collar, the 16 in backs cannot sit 4 in down without being scaled or shortened. Instinct should confirm this in Printful's placement tool when it builds the Drafts.
4. **Size scaling (unverified).** A third-party guide (vaybel.com, Oct 2026) says Printful prints a 12 in 3001 design at about 9.2 in on XS–M. If that's right, an M would print smaller than these mockups show. Instinct should confirm it against Printful's file guidelines.
5. **Single-pixel dither** in the fades and the dark-version hero (also in v3) can drop out on DTG. It's worth checking on a sample print.
6. **Provenance (unchanged):** the face started as AI art and was upscaled. A hand-inked redraw is still the open recommendation.

## Critique pass (design-engineering-craft)
- **Hierarchy:**
  - Backs: L1 is the cross with the face and L2 is the headline. On the stack designs the 12 in headline now nearly matches the cross in weight, which reads like a streetwear back, but it's worth Joey's eye on opt2.
  - Front A: one L1 (MARSHARBEL), with the cross as L2.
  - Front B: MARSHARBEL is L1, the cross L2 and the reference L3, still legible at 0.40 in.
- **Type:** Anton and Oswald Light only. All caps are tracked and upright, with nothing sideways.
- **Print:**
  - every file at final size, 300 DPI, transparent;
  - one ink per file except the SAND-A two-colour files;
  - no hairlines (the thinnest rule is 8 px, 0.027 in, about 1.9 pt);
  - checked on black and sand mockups at true scale.
- **Consistency:** the same cross-window geometry and the same hero art across all six. Front A is one shared file.

## Scripts
- `src/placement_fix.py` builds the print files. Run it from `build/`.
- `src/mockup_m.py` is the true-scale M tee template.
- `src/sheet_v4.py` builds the sheets and pairs.
- `src/verify_v4.py` runs the checks.
