# Practice run, Fri Nov 27 2026: #14 IT IS FINISHED headline hierarchy

These are concept files on the box only. Nothing was uploaded, published, ordered or sent. drop002-2026-11-26/ was only read; no file there was written or changed.

## Problem (measured on v2)
On v2 #14 the L1 word FINISHED is a 599 px cap set in ~45% silver line tone, with IT IS in red at 239 px. The verse is solid cream at 308 px. Squint "light mass" (area x luminance on the black tee, `src/metrics.py`) gives a **headline:verse ratio of 0.16**, so the verse reads first and the hierarchy is inverted. That matches Joey's note that the headline reads small and dim.

## What changed (same system: frame, shoulder marks, label strip, arch ring, Latin-cross Dürer window, inks SILVER+CREAM+RED)
| | v2 | R1 solid | R2 echo | **R3 balanced echo** |
|---|---|---|---|---|
| FINISHED | 599 px, silver line tone | 900 px (3.0 in), solid cream | 900 px solid cream + silver line-tone echo offset ↘ | 780 px (2.6 in) solid cream + echo |
| IT IS (red) | 239 px | 333 px | 333 px | 288 px |
| Verse | 308 px solid cream | 250 px silver | 250 px silver | 220 px silver |
| Arch (W x H) | 6.59 x 8.24 in | 5.53 x 6.91 in | 5.53 x 6.91 in | 6.08 x 7.61 in |
| Arch centre vs design centre | centred | 0.97 in lower | 0.97 in lower | 0.83 in lower |
| Headline:verse light mass | **0.16** | 7.7 | 7.8 | 7.6 |
| Hero (arch band) light mass | 542 | 351 | 356 | 436 |

The arch head now tucks 14% of the FINISHED cap; when it scaled with the arch it cut the bowl of the S. Echo fragments under 900 px are removed so they don't print as grit.

## Files
- `print/`: for each of R1, R2 and R3: back on black (3600x4800, 12x16 in, 300 dpi), back on light, 4.0 in left-chest front on black and light, and sleeve marks. All binary alpha, with ink rows running to row 4799 (no bottom gap).
- `preview/PRACTICE_14_R3-balanced-echo_front-back_black-tee_M.png` (recommended), plus the R1 and R2 equivalents.
- `preview/PRACTICE_14_before-after_v2-vs-R1-R2-R3_same-scale.png`: all four backs at the same true scale, with a thumbnail and blur-squint test for each.
- `src/`: copies of the drop002 build plus `r14.py` (the refined back), `build.py`, `psheets.py` and `metrics.py`. `work/metrics14.json` and `work/spec14.json` hold the numbers.

## Pre-delivery critique checklist (R3 unless noted)
- PASS: 3-second thumbnail. FINISHED reads first, then the cross, then the verse. In v2's thumbnail the verse won.
- PASS: one L1. IT IS (red) acts as the lead-in and the verse steps back in silver. The blur squint shows the same order.
- PASS: wording unchanged from the catalog (JOHN 19:30 credit in the label).
- PASS: type uses Anton and Oswald only, three display sizes, upright, never sideways, optical layout from the shared `word()`.
- PASS: inks are CREAM #F2EAD8 at 14.5:1 on black, SILVER at 6.2:1, and RED #AB2328, 3 total (same as v2 #14).
- FLAG: RED is only 2.5:1 on black. It's fine as a 1 in accent but weak from a distance. This is inherited from v2.
- FLAG: Joey's rule is red on one word, but IT IS is two words. This is inherited from v2. Option: red on FINISHED's echo or on "SPIRIT" instead.
- FLAG: the system rule is that the arch is centred vertically. Here the arch sits 0.83 in (R3) or 0.97 in (R1/R2) lower because the headline zone grew.
- FLAG: consistency. Every other number uses a line-tone ("hatched") L1 word. #14 would be the only solid-cream L1, so apply the rule set-wide or accept #14 as the exception. Likely candidates for the same weakness: 06 JESUS, 08 PRAY, 12 WOUNDS. They weren't rebuilt here.
- PASS: hero is the public-domain Dürer woodcut traced at native resolution (scale 0.96, ≤1.35). The thorn-crowned, bowed (not tortured) face is unchanged, and the cross is still the anchor (0.92x v2 height in R3, 0.84x in R1/R2).
- PASS: print rules. 300 dpi at final size, binary alpha, min 4 px strokes, specks cleaned, no bottom captions or URL footers, label strip unchanged, front is a 4.0 in left-chest mark.
- FLAG: hand feel. Solid FINISHED is 17.6 sq in of cream underbase in R3 (23.4 in R1), against 12.2 sq in for v2's solid verse. Expect a heavier panel there.
- FLAG: mockup. Sleeve marks in the shared flat mock sit on the sleeve edge. This is mock placement inherited from v2, not the print files.
- NOT DONE: no fresh-eyes review in a later session, and no physical sample.

## Verdict
On the specific weakness, R1–R3 are clearly better than v2. The headline went from 0.16x to about 7.6x the verse's light mass and reads first at thumbnail size. The cost is a smaller, lower hero and a break from the set's line-tone-L1 language and centred-arch rule. R3 keeps most of the hero and the Undergold layered feel.

## Decision for Joey
Should #14's headline become solid cream and larger?
- **A (recommended): R3 balanced echo.** Strong headline, cross still large, layered look.
- **B: R1 solid.** Maximum headline punch, cleanest. Smallest cross.
- **C: keep v2's look** but only step the verse back to silver at a smaller size. This is the minimal change and wasn't built yet. Alternatively, roll the light-mass fix across 06/08/12 too.
