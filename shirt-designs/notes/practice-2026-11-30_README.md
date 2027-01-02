# Practice run, Mon Nov 30 2026: set-wide L1 light mass (06 / 08 / 12) and a red-on-one-word #14

These are optional refinements of designs Joey already approved ("I like everything", Nov 29), not replacements. They exist only on the box. Nothing was uploaded, published, ordered or sent. `drop002-2026-11-26/` and `practice-2026-11-27/` were only read; no file in either was written or changed.

**Baseline note:** the current drop002 files are **v3** (bottom-weighted backs). In v3 the top words 06 JESUS, 08 PRAY and 12 WOUNDS are already **solid cream**, so the Nov 27 worry about "dim line-tone L1" no longer applies. Measuring found a different inversion, described below.

## Measured on the current v3 backs (`src/measure.py`, `src/metrics2.py`, `work/metrics_1130.json`)
Light mass is the sum of (luminance − garment) over each element's pixels on a black tee, the same squint metric as Nov 27.

| Back | Top word (cream) | Bottom heavy word (intended L1) | L1 : top-word light mass | Red rule |
|---|---|---|---|---|
| 06 JESUS SAVES | JESUS, 520 px, 391 | SAVES, RED 1000 px (3.3 in), 174 | **0.44 (weakest)** | OK (1 word) |
| 08 PRAY FOR US | PRAY, 520 px, 351 | FOR US, RED 1000 px, 168 | 0.48 | **FLAG: red on 2 words** |
| 12 BY HIS WOUNDS | BY HIS / WOUNDS, 264 | HEALED, RED 1000 px, 188 | 0.71 | OK |
| 14 IT IS FINISHED (ref.) | IT IS, RED 330 px, 34 | FINISHED, cream 948 px, 1919 | 57 (verse 15x) | **FLAG: red on 2 words** |

RED #AB2328 has a relative luminance of about 0.10, against 0.83 for cream. A 3.3 in red word therefore carries less than half the light of a 1.7 in cream word. In a grayscale blur squint the small top word wins on 06, 08 and 12, while #14 (cream L1) is the only back where the hierarchy holds.

## What was built (same v3 system: frame, shoulder marks, label strip, halftone rays, arch window, engravings, inks)
The only changes are to the type planes, in `src/r3set.py`. Print files are 3600x4800 (12x16 in) at 300 dpi with binary alpha (0 semi-transparent pixels) and ink rows running 0–4799 (no bottom gap). The minimum feature is 4.6 px. Details are in `work/verify_1130.txt`.

| Variant | Change | L1 : lead | Total ink sq in (cream) |
|---|---|---|---|
| 06 v3 (current) | n/a | 0.44 | 53.9 (29.5) |
| 06 **R3a** (strict Nov 27 R3 grammar) | JESUS → red lead-in; SAVES → solid cream + gold line-tone echo (offset 0.10 cap) | 27.8 | 52.5 (41.8) |
| 06 R3b | JESUS cream; SAVES solid cream + **solid red echo** (red = SAVES only) | 3.81 | 55.3 (47.0) |
| 06 **R3c** | R3b + soft-hand knockout lines in the lower 42% of SAVES | 3.20 | 52.1 (43.7) |
| 08 R3c | Same grammar; FOR US cream + red echo + soft lines. **Fixes red-on-two-words** | 3.77 | 38.4 (29.5) |
| 14 v3 (current) | n/a | 57 / verse 15.5 | 44.1 (34.2) |
| 14 **R4** | IT IS → silver; red only on FINISHED's offset echo; soft-hand lines | 30 / verse 13.4 | 43.4 (29.6) |
| 14 R4s | R4 without the soft lines (hand-feel control) | 35 / verse 15.8 | 47.4 (33.6) |

On every echo variant the heavy word was raised by the echo offset (about 100 px), so the echo never touches the label rule or the verse. The first build did collide, and the collision was caught in the crops and fixed. The arch is about 0.33 in shorter as a result.

Soft-hand recipe (from today's study): garment-coloured horizontal lines at the set's 26 px line-tone pitch, with 9→14 px knockouts toward the baseline, cream bars of at least 12 px and a 13 px solid outline. On FINISHED this cuts cream by 15% (26.1 → 22.2 sq in) and total ink by 3.9 sq in. The red echo adds about 4 sq in back, so R4 prints slightly *less* total ink than v3 while moving red onto a single word.

## Files
- `print/`: the six backs above, black garment only.
- `preview/PRACTICE1130_before-after_v3-vs-refined_same-scale.png`: **best overview.** Current vs refined at the same scale, with a 1.2 in thumbnail, a blur squint and the numbers for each.
- `preview/PRACTICE1130_06_R3c_…`, `_06_R3a_…`, `_08_R3c_…`, `_14_R4_front-back_black-tee_M.png`: front and back together on a black tee, true scale. The front is the current v3 file, unchanged.
- `src/`: a copy of drop002 v3 src plus `r3set.py`, `build.py`, `measure.py`, `metrics2.py` and `psheets.py`. `src/prev27/` holds the Nov 27 scripts for reference. `work/`: specs, metrics, logs, and the SKILL.md backup from before today's edit.

## Pre-delivery critique checklist
- PASS: hierarchy. The bottom heavy word now wins the squint on 06 and 08: 3.2–3.8x the top word (strict R3a: 28x), against 0.44–0.48x before. Thumbnail order is now SAVES / FOR US, then hero, then top word.
- FLAG: 06 R3c sits at 3.2x, just over the ≥3x rule, because the soft lines cost about 16% of its light mass. R3b (no lines) gives 3.8x.
- PASS: red on one word. On 06 R3b/R3c it's SAVES's echo only, on 08 R3c it's FOR US's echo (fixing v3's two-word red), and on 14 R4 it's FINISHED's echo (fixing IT IS). On 06 R3a red is on JESUS only.
- FLAG: the solid red echo (offset "drop" plane) is a new device for the set. The Nov 27 R3 echo was silver line tone. R3a is the strict-grammar option if Joey prefers the original look.
- PASS: wording unchanged, type is Anton/Oswald upright only, inks are unchanged per design (06/08: 3, 14: 4), and there are no bottom captions or URLs.
- PASS: DTG file rules. Binary alpha, 300 dpi, min feature 4.6 px, knockouts at least 9 px (they survive a ~2 px choke), and echo fragments under 900 px removed.
- FLAG: hand feel. Total ink area is unchanged or lower (06: 53.9 → 52.1, 14: 44.1 → 43.4), but cream area on 06 rises 29.5 → 43.7 sq in. Red also gets white underneath, so the white footprint should be similar, but how much white the RIP lays under cream versus red is **not verified**. It needs a physical sample.
- FLAG: fronts were not rebuilt. The 06 front still has red SAVES and the 14 front still has red IT IS. If adopted, the fronts need the matching recolour. Light-garment backs and sleeves were not built.
- FLAG: 12 was not rebuilt (0.71x). The same grammar would apply (HEALED cream + red echo).
- FLAG: the hero arch is about 0.33 in shorter on the echo variants.
- NOT DONE: no fresh-eyes review in a later session, and no printed sample.

## Decision for Joey
Should the bottom heavy word go cream across the set, with red moving to a single echo?
- **A (recommended): R3c / R4 grammar.** Cream L1, red offset echo (one word), soft-hand base lines. Apply it to 06, 08, 12 and 14 together.
- **B: strict R3 (06 R3a).** Red moves to the small top word, and the L1 is cream with a gold or silver line-tone echo. This is the strongest hierarchy, but the name (JESUS) becomes the small red word.
- **C: keep v3 as approved** and only fix 08's two-word red (for example, red on US only).
