# Refine, Mon Nov 30 2026: cream L1 + red echo + soft-hand lines on 06, 08, 12 and 14

Joey approved option A (Nov 30, answering the daily design practice question): on 06 JESUS SAVES, 08 PRAY FOR US, 12 BY HIS WOUNDS and 14 IT IS FINISHED, the big bottom word goes CREAM #F2EAD8 with a RED #AB2328 offset shadow echo behind it, and fine knockout lines cut into large solid ink areas for a softer DTG hand. On 14, IT IS goes SILVER #9A9A96 and red appears only in FINISHED's echo. On 08, red appears only in the echo (no two-word red).

These files live only on the box, under `refine-2026-11-30/`. Nothing was uploaded, published, ordered or sent. `drop002-2026-11-26/` (approved v3) and `practice-2026-11-30/` were read only; no file in either was written or changed. Going live still needs Joey's yes.

## Grammar (same on all four backs)
- Top support word(s) stay cream, except 14 IT IS (silver) and 12 BY HIS (pale gold, already the v3 role).
- L1 (SAVES / FOR US / HEALED / FINISHED) is solid cream with a solid red offset echo (0.10 × cap, down-right), drawn behind the word. The word's silhouette knocks the echo out, so the soft-hand lines show garment, not red.
- Soft-hand knockout: garment-colored horizontal lines in the lower ~42% of the L1 word, 26 px pitch, 9→14 px knockouts toward the baseline, cream bars ≥12 px, 13 px solid outline. Lines are 9–14 px (2.2–3.4 pt) at 300 DPI and survive a ~2 px DTG choke.
- Wording unchanged. Anton/Oswald upright only. No dark panel, no all-over print. Back files are 3600×4800 at 300 DPI with binary alpha, inks ≤4.

## Light-mass hierarchy (black tee, same squint metric as Nov 27 / practice Nov 30)

| Back | L1 | L1 : top word | L1 : verse | L1 cap | Total ink (cream) sq in | Inks |
|---|---|---|---|---|---|---|
| 06 JESUS SAVES | SAVES cream + red echo + soft lines | **3.75×** (practice R3c was 3.20×; v3 was 0.44×) | — | 3.60 in | 53.9 (44.9) | 3: GOLD, CREAM, RED |
| 08 PRAY FOR US | FOR US cream + red echo + soft lines | **3.77×** (v3 was 0.48×) | — | 3.33 in | 38.4 (29.5) | 3: PALE-SILVER, CREAM, RED |
| 12 BY HIS WOUNDS | HEALED cream + red echo + soft lines | **5.61×** (v3 was 0.71×) | WE ARE pre is 13× below L1 | 3.33 in | 54.3 (44.1) | 4: GOLD, CREAM, PALE-GOLD, RED |
| 14 IT IS FINISHED | FINISHED cream + red echo + soft lines | **30.08×** (IT IS silver) | **13.43×** | 3.16 in | 43.4 (29.6) | 4: PALE-SILVER, CREAM, SILVER, RED |

Thumbnail and blur squint (row 3 of the overview sheet): the big cream word wins on every back.

## What changed from the practice prototypes / v3
- **06 L1 was strengthened.** SAVES cap went from 1000 to 1080 px (3.33 → 3.60 in) so the soft lines no longer leave the ratio sitting on the 3× line. Width is still 9.2 in inside the 11.6 in budget. The arch is 7.80 in (practice R3c 8.04, v3 8.38); hero scale 0.701 vs 0.723. That is 0.93× of the v3 hero height, above the 0.8× floor.
- **12 is new** (it was not in the practice set). Same grammar applied to the v3 12 layout: BY HIS pale gold, WOUNDS cream, WE ARE pale gold, HEALED cream + red echo + soft lines.
- **08 and 14 backs** match the approved practice R3c / R4 files (same caps, same arch, same ratios).
- **Fronts were rebuilt** to match the backs. Each is a small-to-medium two-sided chest lockup (cream L1 with a red echo at most, coordinated but not identical):
  - 06: JESUS / SAVES (cream + red echo)
  - 08: PRAY / FOR US (cream + red echo)
  - 12: BY HIS WOUNDS / HEALED (cream + red echo)
  - 14 A: IT IS (silver) / FINISHED (cream + red echo) / JOHN 19:30
  - 14 B: same lockup without the verse under the name; verse at the hip, as in v3 B
- Soft-hand lines were tried on the fronts and **dropped**. The chest L1 is capped at 0.75 in (the v3 front scale); the 9–14 px knockout recipe, designed for a 3 in back word, chopped the letters. Fronts are cream + red echo only.

## Files
Best place to start: `preview/REFINE1130_set-overview_06-08-12-14_front-back_black_thumbnail-blur.png`

True-scale front/back mockups, black, size M (30 px/in):
- `preview/REFINE1130_06_jesus-saves_front-back_black-tee_M.png` — BC 3001 tee
- `preview/REFINE1130_08_pray-for-us_front-back_black-tee_M.png` — BC 3501 long-sleeve (08's assigned blank)
- `preview/REFINE1130_12_by-his-wounds_front-back_black-tee_M.png` — BC 3001 tee
- `preview/REFINE1130_14_it-is-finished_front-back_black-tee_M.png` — BC 3001 tee, option A front

Print files (black garment only) are in `print/`: 12×16 in backs at 300 DPI, plus matching fronts (BC 3001: L–5XL 15×18 and XS–M counter-scaled; BC 3501: all-sizes 12×16). 14 also has option B fronts.

`src/` has the builders (`r3set.py`, `fronts_r.py`, `build.py`, `measure.py`, `verify.py`, `sheets.py`). `work/` has specs, metrics, role masks and the verify log.

## Pre-delivery critique
- PASS: hierarchy. L1 beats the top word by 3.75× / 3.77× / 5.61× / 30.08×. Blur squint reads SAVES, FOR US, HEALED, FINISHED first.
- PASS: red on one element. Echo only, one word (FOR US and IT IS are treated as a single line). 08's v3 two-word red is fixed; 14's red IT IS is fixed.
- PASS: wording, type (Anton/Oswald upright), ink count ≤4, no bottom captions or URLs, no dark panel, no AOP.
- PASS: DTG file rules. Binary alpha, 300 DPI, no sub-4 px components (min4), knockout lines 9–14 px, 13 px outline, echo fragments under the grit threshold removed. All 13 print files verified.
- PASS: fronts are small-to-medium, coordinated but not identical, cream with a red accent at most. Cap floor 0.22 in is met (JOHN 19:30 and the 06/08/12/14 labels).
- FLAG: 06 arch is 0.24 in shorter than the practice prototype and 0.58 in shorter than v3, because SAVES was grown to clear the 3× rule. Hero is still 0.93× of v3 height.
- FLAG: 12's arch is 6.11 in (v3 ~6.44), shorter than 06/08, because the v3 layout already has a two-line lead plus WE ARE above HEALED, and the echo raise takes another 0.33 in. The Man of Sorrows still reads clearly.
- FLAG: 12 front drops "WE ARE" (it stays on the back) so HEALED can be the large chest word without putting the echo across a three-word line.
- FLAG: soft-hand lines are back-only. Fronts are solid cream + red echo.
- FLAG: the solid red echo is a new device for the set (approved Nov 30). The visible red is the offset plane, about 0.07 × cap after the 33 px keyline on the back; fronts use a 0.02 in choke so the smaller chest echo still shows.
- FLAG: hand feel. Total ink is unchanged or slightly lower than v3 (06: 53.9 same, 08: 38.4 vs 38.3, 12: 54.3 vs 55.4, 14: 43.4 vs 44.1), but cream area rises where L1 used to be red (06: 29.5 → 44.9, 12: 26.8 → 44.1). Red also gets white underbase, so the white footprint should be similar, but how much white the RIP lays under cream versus red is **not verified**. Needs a physical sample.
- FLAG: light-garment backs and fronts, and sleeves, were not rebuilt. Sleeves (MMXXVI / 02–14 / 12) do not need the color change.
- FLAG: 08 is mocked on its assigned BC 3501 long-sleeve, not a short-sleeve tee.
- NOT DONE: no fresh-eyes review in a later session, and no printed sample.

## Decision still needed
These are ready for Joey to review. Nothing goes live, gets uploaded, or is paid for without his yes.
