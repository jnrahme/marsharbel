# Practice, Tue Dec 1 2026: light-garment (SAND / Natural) colorway of the approved Nov 30 backs 06, 08, 12 and 14

These files exist only on the box. Nothing was uploaded to Shopify or Printful, published, ordered or sent. The approved Nov 30 black files are untouched (`refine-2026-11-30/` was only read). **One accidental write outside this folder is explained under "Incident" below.**

Best single image: `preview/PRACTICE1201_set-overview_light-garment_front-back.png`. The top row has sand front+back mocks. The bottom rows show the approved black version next to sand, as thumbnails and blur squints, with the measured ratios.

## Study (Step 1): sources
Video transcripts:
- Startup Screen Printing, *Designing art for dark and light shirts*: https://www.youtube.com/watch?v=eDpCzfcbVHY. "It's not always as simple as inverting colors". Keep the feature element front and centre, and get the swap from print order and outlines.
- *Your Logo on Dark Shirts vs Light Shirts* (YouTube explainer; channel name not captured): https://www.youtube.com/watch?v=DzKGmnKrjHo. Covers the "photo negative trap": you "have to completely rethink where the light is supposed to be coming from". On a dark shirt the shirt is the shadow. Also a squint test, and a 1.5 pt minimum gap for white ink.
- DTGMerch, *Episode 4: Color changes*: https://www.youtube.com/watch?v=5WYM8rcOT00. DTG colors shift. Order a color-patch test tee and take RGB values from the print, not the screen.

Articles:
- Printful, *When is a white underbase used?*: https://help.printful.com/hc/en-us/articles/50264409546641-When-is-a-white-underbase-used. White is applied when a design is "colorful and printed on a dark or colored fabric", and "the need for a white underbase is determined automatically". **So sand might still get white. That is not verified.**
- Silent T Design, *Screen print color separations*: https://silenttdesign.com/blog/screen-print-color-separations-explained/. Process inks are translucent and work best on white or very light garments, where an underbase "usually isn't needed".
- Battle Born, *Underbase explained*: https://battlebornclothing.com/blogs/custom-apparel-guides-screen-printing-embroidery-dtf-tips/underbase-printing-explained-dark-shirts. Light garments, cream included, "do not need an underbase".
- Promogator: https://www.promogator.com/answers/dtf-dtg-white-underbase-explained. For pale colors "practice varies by printer and design, so check the proof".
- W3C, *Understanding SC 1.4.3*: https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html. 4.5:1 normal, 3:1 large. Contrast is light–dark, and hue has minimal effect.

The skill was updated in `SKILL.md` §4, "Recoloring dark-garment prints for light garments (Dec 1, 2026)", plus §5 sources, the changelog and `practice-log.md`. Backups are in `work/SKILL.md.bak-2026-12-01` and `work/practice-log.md.bak-2026-12-01`.

## The light grammar (same layout, type, sizes and soft-hand lines as the approved black files)
| Role | Black (approved) | Sand (this practice) | Contrast on sand #D9CBAE (on Natural #EFE6D2) |
|---|---|---|---|
| L1 word (SAVES / FOR US / HEALED / FINISHED) | CREAM + red echo | **INK #111111** + red echo (06 B: **RED** word + INK echo) | INK 11.8:1 (15.2) |
| Red accent, one word only | RED #AB2328 echo, 2.5:1 on black | RED echo, **4.4:1** (5.6). No underbase: prints about #911B1B | 4.4:1 (5.6) |
| Top word (JESUS / PRAY / WOUNDS) | CREAM | INK | 11.8:1 |
| Support, gold family (12 BY HIS, WE ARE; front labels) | PALE-GOLD | **BROWN #6B4E2A** (new) | 4.8:1 (6.2) |
| Support, silver family (14 IT IS + verse; 08/14 front labels) | SILVER | **WARM-GREY #5E5850** (new) | 4.4:1 (5.7) |
| Engraving hero | cream "paper", lines knocked out | ink lines; the garment is the paper | 11.8:1 |
| 08 Praying Hands | cream highlights on black | ink panel with the hands knocked out; **background in 26 px line tone**, hands solid | — |
| Halftone rays | GOLD / PALE-SILVER | DEEP-GOLD #8A6A3A / GREY #6E6E6A (texture only) | 3.1–3.2:1 (4.0–4.1) |

Sand and Natural values are screen approximations, not measured swatches. They stand in for CC 1717 Sand and BC 3001 Natural. CREAM, PALE-GOLD, PALE-SILVER and SILVER are banned on sand (1.3–2.0:1), and `verify_light.py` checks that.

## Measured hierarchy (contrast mass = Σ|L(ink) − L(garment)|, the dark-on-light version of the light-mass squint metric)
Sand values use the no-underbase simulation (ink × garment). Flat-ink values agree within ±0.4×, except 14 (19.4× flat vs 18.1×). Natural ratios match sand within 0.1× because ratios come from area.

| Back | L1 : top word, black → **sand** | other text | L1 : hero band, black → sand | Total ink sq in, black → sand | Inks (sand) |
|---|---|---|---|---|---|
| 06 A JESUS SAVES (INK L1 + red echo) | 3.75 → **4.32×** | — | 1.02 → 1.05 | 53.9 → 55.3 | DEEP-GOLD, INK, RED (3) |
| 06 B (RED L1 + INK echo) | — → **4.03×** (flat 3.89) | — | → 0.98 | → 55.3 | DEEP-GOLD, INK, RED (3) |
| 08 A PRAY FOR US (line-tone panel) | 3.77 → **4.48×** | — | 2.10 → **0.65** | 38.4 → 63.3 | GREY, INK, RED (3) |
| 08 S (solid ink panel, reference) | → 4.51× | — | → 0.51 | → 72.8 | GREY, INK, RED (3) |
| 12 BY HIS WOUNDS | 5.61 → **6.38×** | L1 : WE ARE 13.1 → 11.5× | 1.02 → 2.31 | 54.3 → 44.0 | DEEP-GOLD, INK, BROWN, RED (4) |
| 14 IT IS FINISHED | 30.08 → **18.13×** | L1 : verse 13.43 → 6.54× | 3.12 → 2.51 | 43.4 → 46.1 | GREY, INK, WARM-GREY, RED (4) |

L1 caps are unchanged: 3.60 / 3.33 / 3.33 / 3.16 in. In the blur squint, the L1 word wins on every sand back. 08's hero band is the heaviest non-text mass (see the flags).

## Files
- `print/`: 15 files, all verified (`work/verify.log`). They have binary alpha, 300 dpi, 0 sub-4 px pixels and ≤4 inks, with no cream or pale inks.
  - Backs, 3600×4800 (12×16 in): 06 A, 06 B, 08 A, 08 S, 12 A, 14 A.
  - Fronts: 06, 12 and 14 A/B as BC 3001 L–5XL 15×18 and XS–M counter-scaled; 08 as BC 3501 all-sizes.
- `preview/`: true-scale (30 px/in) front+back sand mocks for 06A, 06B, 08A, 08S, 12A, 14A and 14A with front B, plus the overview. Mock art is multiplied by the garment color to simulate no underbase.
- `src/`:
  - `build_light.py`: builder. It wraps `refine-2026-11-30/src/r3set.py` and `fronts_r.py` read-only and adds `panel_tone`.
  - `measure_light.py`: contrast mass, flat and multiplied, on sand and natural, plus a black re-measure that reproduces 3.75 / 3.77 / 5.61 / 30.08.
  - `verify_light.py`: file checks.
  - `sheets_light.py`: mocks and overview.
- `work/`: `spec.json`, `metrics.json`, `measure.log`, `verify.json/log`, role masks (`*.npz`), `sim/` (multiplied art for the mocks) and the skill backups.

## Pre-delivery critique (SKILL §3)
- PASS: hierarchy. L1 is at least 3× the top word on every sand back (4.03–18.1×). The blur squint reads SAVES / FOR US / HEALED / FINISHED first.
- PASS: red is on one word only. It is the echo on 06 A, 08, 12 and 14, and the L1 fill on 06 B, whose echo is INK.
- PASS: wording, Anton/Oswald upright, sizes and layout are identical to the approved black files. There are no bottom captions or URLs, no panel or AOP added, and ≤4 inks.
- PASS: DTG file rules. All 15 files are 300 dpi with binary alpha and 0 thin pixels. Knockout lines are 9–14 px, and the panel lines are 14 px with 12 px bars.
- PASS: contrast. Every type ink is ≥4.4:1 on sand. Rays at 3.1–3.2:1 are texture, not type.
- PASS: no ink sits near the garment color, and the cream and pale inks are removed.
- FLAG: **08 hero band outweighs FOR US** (L1 : hero band 0.65× with line tone, 0.51× solid; on black it was 2.10×). This is the ink-filled-panel technique from the Nov 20 research. Text hierarchy still passes, and the hands read as the image. It is also the heaviest print in the set at 63.3 sq in (34.1 sq in of it in the hero band).
- FLAG: **WARM-GREY small labels are 4.39:1 on sand flat**, just under 4.5 (5.8:1 in the no-underbase sim). This affects the 0.22 in labels on the 08/14 fronts and JOHN 19:30. They pass the 3:1 large-text rule only if you count them as large, which they aren't. Darkening to about #57514A would clear 4.5. Not done.
- FLAG: 14's IT IS : FINISHED gap shrank (30× → 18×) because warm grey sits relatively further from sand than silver does from black. It is still far above 3×.
- FLAG: **underbase on sand is not verified.** Printful decides automatically ("colored fabric"). If it adds white, the hand is close to the black version (total ink 44–63 sq in). If it doesn't, the hand is softer and colors print about 1 step darker. Mocks show the multiply case.
- FLAG: the garment hexes are screen approximations, and BC 3501 (08's long-sleeve) availability in a sand or natural color was not checked.
- FLAG: soft-hand knockout lines were kept for grammar consistency. On a light shirt they are a style choice (they show sand), not a hand fix.
- NOT DONE: no fresh-eyes pass in a later session, and no printed proof. Sleeves (MMXXVI / 02–14) were not recolored; they are single INK on light per v3.

## Incident (accidental write outside this folder)
At 10:09 AM ET my first verify script did `import verify`. That resolved to `practice-2026-11-30/src/verify.py`, which runs on import and **rewrote `drop002-2026-11-26/work/verify.json`**. It now holds a fresh run of that same old v1/v2 checker over the unchanged drop002 v3 print files: 112 files, 49 "failed", because v1's ink list doesn't know the v3 tints. The previous contents could not be restored because there is no git or backup. No print, preview or source file was touched. A stray `__pycache__/verify.cpython-313.pyc` that I created in `practice-2026-11-30/src/` was deleted. The script now loads refine's verifier by path.

## Decision for Joey
How should the light (sand/natural) versions of 06 / 08 / 12 / 14 carry the brand?
- **A. Direct recolor (recommended).** Black-ink L1 with the red echo, ink engraving, brown or warm-grey support. It is the same system as black, so the set matches across colors. Red stays a one-word accent. Measured L1 is 4.3–18×.
- **B. Red L1 on light only** (06 B shows it). On sand, red is 4.4:1 and carries the word alone (4.0×), with an ink echo. It is louder and more "streetwear", but it breaks the black and sand match, because on black the red is only the echo.
- **C. Skip light colors for 08** (heavy ink panel, 63 sq in) and offer sand or natural only for 06, 12 and 14 in option A. Alternatively, accept 08 with the line-tone panel.

Recommendation: **A for 06, 12 and 14, plus the line-tone 08 A**. Before any listing, order one proof on the actual sand blank to see the underbase, hand and red shade.
