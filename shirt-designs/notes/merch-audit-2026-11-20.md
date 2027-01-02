# Marsharbel merch audit, Nov 20, 2026 (ET)

Scope: every Marsharbel merch product and print file found on the box and in the vault. That covers the six new Thorn designs (Batch 3 and Designer's v4 placement fix, written at 12:00–12:04 PM ET today), Thorn Crown, the live store line (A Pray For Us, B Saint Charbel, D Iron Sharpens Iron, J1 Ave Maria, J2 Jesus Saves), the Classic v1 line, the 7 products with no art, and the Flow C and showroom explorations.
Nothing was changed in Shopify or Printful. Nothing was published, bought, or sent.

**Method.** `audit/measure.py` (PIL + numpy) reads every print PNG. For each one it records canvas pixels, DPI metadata, the visible-ink bounding box in inches at 300 DPI, padding, % transparent, % semi-transparent pixels, edge halo, and opaque white or black. `audit/bands.py` measures text and line band heights (the smallest band stands in for cap height). Results are in `audit/measurements.csv` (163 files) and `audit/bands.json`. Mockups came from `marsharbel-orchestrator/report/mockups` (104 Printful mockups) and Designer's v4 sheets. The draft store preview redirects to `/password`. I did not log in, so the live store wasn't inspected beyond the Nov 19 showroom screenshots.

**Standard used.**
- **Back (NOVHEM):** 12 in wide, centered, top about 4 in below the collar, inside the 12x16 area, nothing else on the back, no bottom captions.
- **Front:** either left chest (3.5–4 in wide, about 3 in down, about 4 in left of center) or center chest (8–10 in).
- **Text:** at least 0.2 in when printed.
- **File quality:** 300 DPI, true alpha, no halos, no semi-transparent fades (our own engraving skill rule).
- **Ink:** matched to garment color.
- **Content:** verses checked word for word, no AI-looking art.
- **Line:** consistent across products.
- **Mockups:** true-scale.

Visual: `merch-audit-sheet.png` puts 26 files on a true-scale size-M tee with dimension lines, failures in red.

---

## 0. Cross-line findings (these hit many products)

| # | Finding | Evidence | Fix | Owner |
|---|---|---|---|---|
| X1 | **The 12x16 back area can't hold a 16 in tall design dropped 4 in.** Joey's rule is top about 4 in below the collar *and* inside the 12x16 area. Printful's back area starts near the collar, so a 4 in drop leaves only about 12–13 in of height. | v4 backs: It Is Finished opt1/opt2 and By His Wounds/Stripes are 12.00x16.00 in (bottom about 20 in below the collar). ISI and Covered are 12.00x14.35 (bottom about 18.4 in). Instinct hit the same wall with Thorn Crown on Nov 18 ("doesn't fit 12x16"). Joey's own fix then was "12 in wide and about 12 in tall, top 4 in below the collar". | Recompose all six backs to 12 in wide by ≤12 in tall (crop the hero at the chest, as Joey ordered for Thorn Crown). Confirm the exact area top on each blank's Printful *File guidelines* tab first. If Joey prefers the tall layout, he has to accept a smaller drop (about 1.5–2 in). Ask him. | Designer (art), Joey (rule call) |
| X2 | **Live back prints aren't on NOVHEM placement.** | A, B, D, J1 and J2 backs are 11.20 in wide on tees/LS/crew and 10.67 in on hoodies, sitting about 1.4 in below the collar (canvas top pad 0.4 in or 1.5 in). Mockups confirm the art hugs the collar. Instinct's "option B" re-placement: 0 of 19 saved (Nov 18, 8:26 AM). Blocker: the Printful API token, which is Joey's step. | After the token: re-place every back at 12 in wide, top 4 in, centered, using the 12x16 *back* placement, not "large 15x18", which shrinks M and below. Same width on tee and hoodie. | Instinct (Printful), Joey (token) |
| X3 | **Every live back has a bottom caption bar plus a MARSHARBEL.COM footer.** Both break "no bottom captions", and the footer is under 0.2 in. | Bands: caption line 0.217–0.27 in, footer 0.167 in, on A, B, D, J1 and J2 (tee, hoodie and tote files). | Designer exports caption-free backs for A, B, D, J1 and J2. Instinct swaps the files. | Designer, Instinct |
| X4 | **Semi-transparent pixels in every new back file.** That breaks our skill rule: DTG prints partial alpha unpredictably, which reads as grey haze or soft edges. | % semi-alpha: v4 backs 4.3–7.3%, Batch 3 backs 7.4–10.5%, Designer Thorn Crown 17–22%, original Thorn Crown 7.75%. The sand-fix files are 0.24–0.38% (already dithered), so it can be done. | Re-export every CREAM and INK back with the same stochastic dither or hard threshold used for SAND-FIX-A (target ≤1%). | Designer |
| X5 | **Hero Christ face is AI-generated (Gemini `tall-2.jpeg`) and upscaled about 2.3x.** Joey rejects AI-looking art. | At 100%: soft, mushy cross-hatching from the upscale. Hair strands melt into a solid black mass with random speckle. Thorn spikes start and end mid-air, and crown loops don't connect. All 6 new designs and both Thorn Crown files use it. The README admits it can't be called hand-drawn. | Replace it with a traced public-domain engraving (engraving-to-print-file skill: Dürer *Man of Sorrows* or similar, the route Instinct already used for today's 9:22 AM mockup) or a commissioned hand-inked redraw. The layouts carry over. Don't put the AI face on any product. | Designer (art), Joey (approve) |
| X6 | **Front marks are too small or off position on live products.** | Live A/B/J chest logo: 3.60 in wide, but only 2.4 in from center (12x16 file) or 3.0 in (15x18 file) instead of about 4. D front 2.40 in, D tee front 3.00 in, and D zip left chest 3.33 in, all under 3.5. The old new-line chest mark is 3.45 in. | Standardize on Designer's **Front A v4** (4.00x2.46 in, 3 in down, 4 in off center) or **Front B v4** (9.00x4.81 in center chest) across every tee, hoodie, LS and crew. | Designer (done for the new line), Instinct (apply to live line) |
| X7 | **Ink and garment mismatches.** | Saint Charbel Classic Tee: cream ink on **Ash and White**, so the art disappears (mockups). Saint Charbel Classic Tote: dark ink on the **Black** tote, also invisible. | Remove the Ash/White variants (or map the dark-ink file to them) and remove Black (or map the cream file) on the tote. | Instinct |
| X8 | **Superseded files sit next to finals in `print/`**, with duplicate heights (4782/4784, 4780/4789, etc.). That makes a wrong upload easy. | 120+ PNGs in one folder: v1, v2, v3 and v4 mixed together. | Move everything except the v4 finals to `print/_superseded/` and add a `FINALS.md` manifest listing exactly which files go to Printful. | Designer |
| X9 | **Printful doesn't scale per size.** A 12 in back looks huge on XS and small on 5XL, and "large_front 15x18" auto-shrinks M and below. | Printful help, quoted in Designer's research-2026-11-20.md. | Use the fixed 12x16 back placement. Check XS and 5XL mockups and decide whether to set a per-size file. | Instinct |

---

## 1. New Thorn line: the 6 designs (Draft concepts, not in Printful yet)

Files are in `/workspace/marsharbel-designer/print/`. Each design has CREAM (dark garments), INK (light garments) and SAND-FIX-A (two-color, for sand) versions.
- **Ink match:** cream on black and ink on white are correct. Ink on sand is too weak on its own, so SAND-FIX-A (ink panel) solves it. **Pass.**
- **Transparency:** real alpha, 0% opaque white in the INK files, no edge halo (single-color edges), DPI tag 300. **Pass.**

### 1.1 Iron Sharpens Iron v3
| Check | v3 back (Batch 3) | v4 back (placement fix) | Result |
|---|---|---|---|
| Canvas / DPI | 3588x4289 / 300 | 3600x4306 / 300 | pass |
| Ink box | 11.96x14.30 in | 12.00x14.35 in | width pass |
| Top below collar (intended) | 4.0 in | 4.0 in | pass |
| Fits 12x16 with 4 in drop | bottom ≈18.3 in | bottom ≈18.4 in | **FAIL (X1)** |
| Semi-alpha | 8.4% | 7.1% | **FAIL (X4)** |
| Smallest text | n/a (merged) | 0.35 in (verse ref) | pass |
| Verse | "AS ONE FRIEND SHARPENS ANOTHER / PROVERBS 27:17" | same | **WARN.** That's The Message paraphrase ("one friend sharpens another"), not NABRE, NIV, ESV or KJV. BATCH notes call it the "full verse", which is wrong. Use NIV/NASB "AS ONE PERSON SHARPENS ANOTHER" or NABRE "ONE PERSON SHARPENS ANOTHER". The live D design uses the same paraphrase. |
| Hero | AI face | AI face | **FAIL (X5)** |
| Name clash | A live **"Iron Sharpens Iron Tee"** (D design) is Active, and an older one is Archived | | **FAIL.** Give the new product a distinct title, e.g. "Iron Sharpens Iron · Thorn Cross Tee". |
Fix: Designer recomposes to 12 wide by ≤12 tall, dithers the alpha, swaps the hero and corrects the verse wording. Instinct uses a distinct title.

### 1.2 Covered by His Blood v2
- **Back:** v2 is 11.95x14.30. v4 is 12.00x14.35, which fits the width but fails the drop (X1).
- **Semi-alpha:** 7.0–8.4%. **FAIL.**
- **Verse:** "REDEEMED WITH THE PRECIOUS BLOOD OF CHRIST / 1 PETER 1:19". **FAIL (reference).** "Redeemed" is in v.18 (KJV "ye were not redeemed with corruptible things… v.19 But with the precious blood of Christ"). Cite **1 PETER 1:18-19**. The same short reference appears on `front-B-center-chest_1PET1-19_*` and `brand-system_sleeve-tee_1PET1-19_*`, so fix those too.
- **Hero:** AI. **FAIL (X5).**

### 1.3 It Is Finished, option 1
- **Back:** Batch 3 is 9.61x16.00 (**FAIL width**). v4 is 12.00x16.00 (width pass, **height FAIL X1**, bottom about 20 in).
- **Semi-alpha:** 5.0% (v4). **FAIL.**
- **Verse:** "HE BOWED HIS HEAD / AND GAVE UP HIS SPIRIT · JOHN 19:30" matches the ESV/RSV verbatim. **Pass.**
- **Layout:** the verse lines and reference sit at the *bottom* of the art (0.35–0.55 in). **WARN.** Joey has to rule whether a verse lockup under the headline counts as a "bottom caption".

### 1.4 It Is Finished, option 2 (He Is Risen)
- **Back:** Batch 3 is 8.79x16.00 (**FAIL width**). v4 is 12.00x16.00 (**height FAIL X1**).
- **Semi-alpha:** 4.3%. **FAIL.**
- **Verse:** "HE IS RISEN / MATTHEW 28:6" (KJV/DRA wording, pass). But **MATTHEW 28:6 is a 0.35 in line at the very bottom**, which is a bottom caption. **FAIL** under the NOVHEM rule. Two references on one back (John 19:30 at the top, Matt 28:6 at the bottom) is busy.

### 1.5 By His Wounds v3a
- **Back:** v3a is 9.89x16.00 (**FAIL width**). v4 is 12.00x16.00 (**height FAIL X1**).
- **Semi-alpha:** 5.5%. **FAIL.**
- **Verse:** "BY HIS WOUNDS / WE ARE HEALED", chest ISA 53:5. Acceptable adaptation (ESV says "with his wounds we are healed", 1 Pet 2:24 ESV says "by his wounds you have been healed"). **Pass with note.**
- **Hero:** AI. **FAIL.**

### 1.6 By His Stripes v3b
- **Back:** v3b is 9.78x16.00 (**FAIL width**). v4 is 12.00x16.00 (**height FAIL X1**).
- **Semi-alpha:** 5.3%. **FAIL.**
- **Verse:** Designer labels this the "KJV wording", but KJV Isa 53:5 reads "**with** his stripes we are healed". "By… stripes" is KJV 1 Pet 2:24 ("by whose stripes ye were healed") or NABRE Isa 53:5 ("by his stripes we were healed", past tense). **WARN:** fix the label, or change the headline to "WITH HIS STRIPES".

### 1.7 Fronts and secondary placements (shared by all 6)
| File | Ink box | Smallest text | Result |
|---|---|---|---|
| `*_left-chest_*_3.5in` (old, all 6) | 3.45x2.90 in | 0.30 in | **FAIL.** Under 3.5 in and reads as a small sticker (Joey's complaint). Superseded. |
| `front-A-left-chest_v4…_4.00x2.46in` | 4.00x2.46 in, 3 in down, 4 in off center | 0.56 in | **Pass** |
| `front-B-center-chest_*_v4…_9.00x4.81in` | 9.00x4.81 in | 0.40 in | **Pass** (fix the 1PET1-19 reference) |
| `brand-system_sleeve-tee_*` | 2.37–3.16 x 2.02–2.12 in | 0.42–0.51 in | Pass (Printful max about 4x3.5) |
| `brand-system_sleeve-hoodie-long_MARSHARBEL-stack` | 0.83x11.91 in, upright stack | 0.81 in | **Unverified.** Needs a long-sleeve strip of 12 in or more on the Gildan 18500 / M2580 File guidelines. |
| `brand-system_inside-label_logo-only` | 2.37x1.27 in | 0.34 in | Pass. Gildan 18500 inside label is DTF only, and Comfort Colors 1717 has none. |
| `brand-system_inside-label_with-PLACEHOLDER-care` | 2.37x2.60 in | 0.14 in | **Never upload.** It's a placeholder, and the text is about 10 pt. |
Joey still has to decide on the sleeve and label.

---

## 2. Thorn Crown (Instinct Draft light tee, price approved $36–$42)
| File | Ink box / position | Semi-alpha | Result |
|---|---|---|---|
| `marsharbel-orchestrator/thorn-crown/thorn-crown-back-BLACKINK-3600x4800-300dpi.png` (the file sent to Instinct Nov 17/19) | **9.75x14.90 in**, 0.35 in right of center (pad L1.47/R0.78), art runs to the bottom canvas edge (dissolve fade) | 7.75% | **FAIL:** width (not 12), off center, fade is semi-alpha, AI hero |
| `…WHITEINK…` | same | 7.75% | **FAIL:** photo negative, never use |
| `marsharbel-designer/print/thorn-crown_back_*` | 10.47x16.00 in | 17–22% | **FAIL:** width, height (X1), heavy semi-alpha, AI hero |
| `thorn-crown_left-chest_*` | 3.40x2.39 in | 1.1% | **FAIL:** under 3.5 in |
Status conflict:
- BATCH2 says "Thorn Crown alone is dropped", but Joey approved its price at 12:02 AM today.
- Instinct's 9:22 AM mockup uses a **Dürer Man of Sorrows** (public domain) instead of the Gemini face. That file isn't on the box, so it couldn't be audited.
- Joey's Nov 18 order was to crop at the chest to 12 wide by about 12 tall, top 4 in.

Fix: Instinct sends the Dürer print file and mockup for audit. Designer builds a 12x12 in, dithered, centered version from it. Keep it Draft.

---

## 3. Live store line (Active behind the password, or Draft): A / B / D / J1 / J2
Print files: `marsharbel-orchestrator/streetwear-collection/print-files/`, `…/jesus-mary-collection/print-files/` and `/workspace/printful-upload/`. Mockups: `report/mockups/report-mockups/`.

| Product(s) | Back file → ink box (top pad in canvas) | Caption / footer | Front | Other | Result |
|---|---|---|---|---|---|
| **Pray For Us** Tee / LS / Hoodie (A) | tee/LS 11.20x11.47 (0.4); hoodie 10.67x10.93 (1.5) | "SAINT CHARBEL · ANNAYA, LEBANON" 0.27 in + MARSHARBEL.COM 0.167 in | AB chest logo 3.60 in, 2.4 in off center | LS left sleeve PRAY FOR US, **rotated type** (1.10x8.98) | **FAIL:** X2, X3, X6, sideways sleeve type |
| **Saint Charbel Back Tee** (B) | 11.20x14.30 (0.4) | "PRAY FOR US · ANNAYA · LEBANON" + footer | same logo | Face is a code halftone of a photo (Joey liked B; risk of a "filter" look) | **FAIL:** X2, X3, X6. **Inconsistency:** A writes "ANNAYA, LEBANON", B writes "ANNAYA · LEBANON". |
| **Ave Maria** Tee / LS / Crew / Hoodie / Zip / Mug / Tote (J1) | tee 11.20x14.30 (0.4); hoodie 10.67x13.62 (1.5); tote 8.61x11.00 | "MATER DEI · ORA PRO NOBIS" (correct Latin) + footer 0.167 in; tote footer 0.127 in | JM logo 3.60 in, 2.4 in off center | Sassoferrato halftone (public domain, pass) | **FAIL:** X2, X3, X6. Tote footer under 0.2 in. |
| **Jesus Saves** Tee / LS / Crew / Hoodie / Zip / Mug / Tote (J2) | same sizes as J1 | "ECCE HOMO · JOHN 19:5" (correct) + footer | same | Reni Ecce Homo halftone (public domain, pass). **The LS has a PRAY FOR US sleeve on a Christ design.** BATCH2 retired that pairing ("we ask saints to pray for us, not Christ"). | **FAIL:** X2, X3, X6, and the sleeve wording on the Jesus Saves LS |
| **Iron Sharpens Iron** Tee (white) / Hoodie / LS / Crew / Zip / Mugs / Tote / Poster / Sticker / Gift Bag (D) | tee 11.20x11.57 (0.4); hoodie 10.67x11.02 (1.5); tote 10.64x11.00 | "ONE FRIEND SHARPENS ANOTHER · PROVERBS 27:17" (Message paraphrase) + footer | **D tee front 3.00 in, D LS/crew/hoodie front 2.40 in, D zip left chest 3.33 in**: all under 3.5 | D LS sleeve 1.00x9.55 rotated | **FAIL:** X2, X3, X6, verse paraphrase, name clash with the new ISI |
| **Pray For Us Tumbler** | made in Printful, no local file | — | — | — | Not auditable. Instinct to send the file. |
| Hats (`ALL_dad-hat_embroidery…`) | 3.64x1.16 in | text 0.287 in | — | Embroidery minimum about 0.25 in | Pass (no hat product in pricing.csv) |
| `*_tee-back-15x18-alt_4500x5400` (A, B, J1, J2) | 13.00x16.61 in | — | — | Wider and taller than 12x16, and Printful shrinks it on M and below | **FAIL. Never use.** |
| Mugs (A/B/D/J1/J2) | 7.15–7.71 x 3.0–3.57 in on a 9 in wrap, 0.17–0.33 in off center | footer bands 0.04–0.08 in | — | — | **WARN.** Tiny footer text, and art is off center relative to the handle. Check the handle-left and handle-right mockups. |
| Totes: J1/J2/B 8.61 in wide, A/D 10.6–10.7 in | — | footers 0.127–0.16 in | — | — | **FAIL:** inconsistent widths, footer text under 0.2 in |

## 4. Classic v1 line
| Product | File | Measured | Result |
|---|---|---|---|
| **Saint Charbel Classic Tee** (Ash, Black, White) | `designs/print/01-prayer-classic--dark-blank.png` (cream) | 4.09x6.50 in centered on an 8x10 canvas. Thin Cormorant/Cinzel strokes, smallest band 0.42 in. | **FAIL:** cream ink on **Ash and White**, invisible in the Printful mockups (X7). Size is neither left chest nor 8–10 in center. Thin serif strokes are at risk on DTG. |
| **Peace in Prayer – Classic Light Tee** | no file and no mockup on the box | — | **Not auditable.** Instinct to send the print file and mockups. Flat $32 margin was flagged on Nov 15. |
| **Saint Charbel Classic Mug** (white 11 oz) | `06-mug-wrap-11oz--light-blank` | 7.32x1.65 in, text 0.21 in | **WARN.** The front view shows only a tiny cross and a rule. The art sits on the sides, so the main product photo reads as an empty mug. |
| **Saint Charbel Classic Tote** (Black, Oyster) | `07-tote-centerpiece` | 5.12x7.32 in, footer 0.02 in rule | **FAIL:** dark ink on the **Black** tote, invisible (X7). Oyster is OK. |

## 5. The 7 products with no art (now Draft)
Prayer Within an Arch tee, Quiet Devotion eco tee, Cedar and Intercession heavyweight tee, Quiet Hours long sleeve, Cedar Circle hoodie, Cedar of Prayer hoodie, Quiet Intercession tee.
- **FAIL:** no print file, no mockups, and their names point at v1/v2 art Joey rejected on Nov 14.
- Instinct's open question (12:06 AM): rebuild in NOVHEM, drop them, or reuse re-approved v2.
- **Recommendation:** archive them (reversible) and rebuild that slot from the new Thorn line once its art is fixed. Joey decides.

## 6. Mockups, explorations, storefront
- **Printful mockups (104):** real blanks, no placeholder content. But the live backs show the old high placement and the caption bars. The rail and hanger views are front-first, so the undersized chest marks are what shoppers see first. **FAIL** until X2, X3 and X6 are fixed.
- **Designer v4 sheets** (`placement-fix-v4_*.png`): true scale on M with a ruler. **Pass as mockups**, but they show the X1 problem (16 in tall art running to about 20 in below the collar).
- **Flow C** (`uploads/marsharbel/flow-c/`): labeled "12in wide", but the art is drawn about 7–8 in wide on the tee, so it's **not true scale**. It still has the vines Joey removed and has bottom captions. Exploration only (Joey, Nov 19). Don't apply it to any product.
- **Showroom it4:** real products, no Shopify sample content. The Saint Charbel photo is the classic portrait. Front-first hangers show the small marks.

---

## 7. Fix list by owner

**Designer (art):**
1. Recompose all six backs to 12.00 in wide by ≤12 in tall (crop the hero at the chest) so the top can sit 4 in below the collar inside 12x16. Do it after confirming the area top on Printful's File guidelines. Offer Joey a tall-layout alternative with a smaller drop.
2. Replace the Gemini hero with a traced public-domain engraving or a hand-inked redraw. Re-export at native resolution (no upscale).
3. Dither or threshold every CREAM and INK export to ≤1% semi-alpha.
4. Fix the text:
   - 1 PETER 1:19 becomes 1 PETER 1:18-19 (back, front B, sleeve).
   - ISI verse: NIV/NABRE "one person sharpens another", or note it as The Message.
   - The "By His Stripes" label, or change the headline to "WITH HIS STRIPES".
   - Joey rules on the bottom verse lines of It Is Finished opt1/opt2.
5. Build caption-free, footer-free backs for A, B, D, J1 and J2 at 12 in wide. Give hoodies the same width as tees.
6. Move superseded files to `print/_superseded/` and write `FINALS.md`.
7. Build the Thorn Crown 12x12 from Instinct's Dürer file.

**Instinct (Printful placement and product setup), Draft only, password on, no spend:**
1. Remove the Classic Tee Ash/White variants (or map the dark-ink file) and remove the Classic Tote Black variant (or map the cream file) now.
2. When Joey adds the Printful token: re-place all 19 live back prints on NOVHEM (12 in wide, centered, top 4 in, using the 12x16 back placement, not 15x18) and swap in Designer's caption-free files.
3. Replace every live chest mark with Front A v4 (4.00 in, 3 in down, 4 in off center) or Front B v4.
4. Swap the PRAY FOR US sleeve on the Jesus Saves LS for the MARSHARBEL upright stack, or remove it.
5. Rename the new ISI product so it doesn't clash with the live D "Iron Sharpens Iron Tee".
6. Send the files and mockups for the Pray For Us Tumbler, Peace in Prayer Light Tee and the Dürer Thorn Crown so they can be audited.
7. Send XS, M and 5XL back mockups for each design (Printful doesn't scale per size).
8. Leave the 7 art-less products in Draft until Joey decides.

**Joey (decisions):** the X1 rule (12x12 crop or a smaller drop), whether verse lines under the headline count as captions, replacing the AI hero, the Printful token, the 7 art-less products, Thorn Crown in or out, the first-drop picks, sand, sleeve and label.

---

## Appendix: measurement table (key files)
Full table: `audit/measurements.csv`. "Smallest text band" is the shortest ink row band ≥0.06 in, a cap-height proxy.
| File | Canvas px | DPI | Visible ink box (in @300) | Pad T/L/R/B (in) | % transparent | % semi-alpha | Edge halo % | Opaque white % | Smallest text band (in) |
|---|---|---|---|---|---|---|---|---|---|
| brand-system_inside-label_logo-only_CREAM_2.37x1.27in_300dpi.png | 710x382 | 300 | 2.37x1.27 | 0.0/0.0/0.0/0.0 | 81.4 | 2.03 | 0.0 | 0.0 | 0.34 |
| brand-system_inside-label_logo-only_INK_2.37x1.27in_300dpi.png | 710x382 | 300 | 2.37x1.27 | 0.0/0.0/0.0/0.0 | 81.4 | 2.03 | 0.0 | 0.0 | 0.34 |
| brand-system_sleeve-hoodie-long_MARSHARBEL-stack_CREAM_0.83x11.91in_300dpi.png | 250x3574 | 300 | 0.83x11.91 | 0.0/0.0/0.0/0.0 | 68.6 | 1.59 | 0.0 | 0.0 | 0.81 |
| brand-system_sleeve-hoodie-long_MARSHARBEL-stack_INK_0.83x11.91in_300dpi.png | 250x3574 | 300 | 0.83x11.91 | 0.0/0.0/0.0/0.0 | 68.6 | 1.59 | 0.0 | 0.0 | 0.81 |
| brand-system_sleeve-tee_1PET1-19_CREAM_2.77x2.12in_300dpi.png | 830x636 | 300 | 2.77x2.12 | 0.0/0.0/0.0/0.0 | 85.8 | 1.15 | 0.0 | 0.0 | 0.513 |
| brand-system_sleeve-tee_1PET1-19_INK_2.77x2.12in_300dpi.png | 830x636 | 300 | 2.77x2.12 | 0.0/0.0/0.0/0.0 | 85.8 | 1.15 | 0.0 | 0.0 | 0.513 |
| brand-system_sleeve-tee_ISA53-5_CREAM_2.37x2.12in_300dpi.png | 711x635 | 300 | 2.37x2.12 | 0.0/0.0/0.0/0.0 | 83.1 | 1.55 | 0.0 | 0.0 | 0.51 |
| brand-system_sleeve-tee_ISA53-5_INK_2.37x2.12in_300dpi.png | 711x635 | 300 | 2.37x2.12 | 0.0/0.0/0.0/0.0 | 83.1 | 1.55 | 0.0 | 0.0 | 0.51 |
| brand-system_sleeve-tee_JN19-30_CREAM_2.45x2.12in_300dpi.png | 735x635 | 300 | 2.45x2.12 | 0.0/0.0/0.0/0.0 | 83.2 | 1.52 | 0.0 | 0.0 | 0.51 |
| brand-system_sleeve-tee_JN19-30_INK_2.45x2.12in_300dpi.png | 735x635 | 300 | 2.45x2.12 | 0.0/0.0/0.0/0.0 | 83.2 | 1.52 | 0.0 | 0.0 | 0.51 |
| brand-system_sleeve-tee_MARSHARBEL_CREAM_2.98x2.02in_300dpi.png | 894x607 | 300 | 2.98x2.02 | 0.0/0.0/0.0/0.0 | 83.7 | 1.48 | 0.0 | 0.0 | 0.417 |
| brand-system_sleeve-tee_MARSHARBEL_INK_2.98x2.02in_300dpi.png | 894x607 | 300 | 2.98x2.02 | 0.0/0.0/0.0/0.0 | 83.7 | 1.48 | 0.0 | 0.0 | 0.417 |
| brand-system_sleeve-tee_PROV27-17_CREAM_3.16x2.12in_300dpi.png | 947x636 | 300 | 3.16x2.12 | 0.0/0.0/0.0/0.0 | 85.1 | 1.2 | 0.0 | 0.0 | 0.513 |
| brand-system_sleeve-tee_PROV27-17_INK_3.16x2.12in_300dpi.png | 947x636 | 300 | 3.16x2.12 | 0.0/0.0/0.0/0.0 | 85.1 | 1.2 | 0.0 | 0.0 | 0.513 |
| by-his-wounds-v3a_back_dark-garment_CREAM_2968x4800_300dpi.png | 2968x4800 | 300 | 9.89x16.00 | 0.0/0.0/0.0/0.0 | 70.8 | 8.15 | 0.0 | 0.0 | 1.203 |
| by-his-wounds-v3a_back_light-garment_INK_2968x4800_300dpi.png | 2968x4800 | 300 | 9.89x16.00 | 0.0/0.0/0.0/0.0 | 68.9 | 10.14 | 0.0 | 0.0 | 1.203 |
| by-his-wounds-v3a_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 73.5 | 5.51 | 0.0 | 0.0 | 1.46 |
| by-his-wounds-v3a_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 73.4 | 5.51 | 0.0 | 0.0 | 1.46 |
| by-his-wounds-v3a_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 65.0 | 0.34 | 0.0 | 0.0 | 1.46 |
| by-his-wounds-v3a_left-chest_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.0 | 1.3 | 0.0 | 0.0 | 0.303 |
| by-his-wounds-v3a_left-chest_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.0 | 1.3 | 0.0 | 0.0 | 0.303 |
| by-his-wounds-v3b_back_dark-garment_CREAM_2933x4800_300dpi.png | 2933x4800 | 300 | 9.78x16.00 | 0.0/0.0/0.0/0.0 | 70.7 | 8.18 | 0.0 | 0.0 | 1.233 |
| by-his-wounds-v3b_back_light-garment_INK_2933x4800_300dpi.png | 2933x4800 | 300 | 9.78x16.00 | 0.0/0.0/0.0/0.0 | 68.8 | 10.1 | 0.0 | 0.0 | 1.233 |
| by-his-wounds-v3b_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 73.7 | 5.33 | 0.0 | 0.0 | 1.513 |
| by-his-wounds-v3b_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 73.6 | 5.33 | 0.0 | 0.0 | 1.513 |
| by-his-wounds-v3b_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 65.4 | 0.24 | 0.0 | 0.0 | 1.513 |
| by-his-wounds-v3b_left-chest_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.0 | 1.3 | 0.0 | 0.0 | 0.303 |
| by-his-wounds-v3b_left-chest_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.0 | 1.3 | 0.0 | 0.0 | 0.303 |
| covered-by-his-blood-v2_back_dark-garment_CREAM_3586x4289_300dpi.png | 3586x4289 | 300 | 11.95x14.30 | 0.0/0.0/0.0/0.0 | 71.0 | 8.39 | 0.0 | 0.0 | 12.913 |
| covered-by-his-blood-v2_back_light-garment_INK_3586x4289_300dpi.png | 3586x4289 | 300 | 11.95x14.30 | 0.0/0.0/0.0/0.0 | 69.8 | 9.41 | 0.0 | 0.0 | 12.913 |
| covered-by-his-blood-v2_back_v4-placement-fix_dark-garment_CREAM_3600x4306_12.00x14.35in_300dpi.png | 3600x4306 | 300 | 12.00x14.35 | 0.0/0.0/0.0/0.0 | 71.0 | 7.03 | 0.0 | 0.0 | 14.347 |
| covered-by-his-blood-v2_back_v4-placement-fix_light-garment_INK_3600x4304_12.00x14.35in_300dpi.png | 3600x4304 | 300 | 12.00x14.35 | 0.0/0.0/0.0/0.0 | 71.0 | 7.32 | 0.0 | 0.0 | 14.303 |
| covered-by-his-blood-v2_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4306_12.00x14.35in_300dpi.png | 3600x4306 | 300 | 12.00x14.35 | 0.0/0.0/0.0/0.0 | 60.3 | 0.35 | 0.0 | 0.0 | 14.353 |
| covered-by-his-blood-v2_left-chest_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.1 | 1.26 | 0.0 | 0.0 | 0.303 |
| covered-by-his-blood-v2_left-chest_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.1 | 1.26 | 0.0 | 0.0 | 0.303 |
| front-A-left-chest_v4-placement-fix_CREAM_1200x739_4.00x2.46in_300dpi.png | 1200x739 | 300 | 4.00x2.46 | 0.0/0.0/0.0/0.0 | 81.2 | 1.65 | 0.0 | 0.0 | 0.557 |
| front-A-left-chest_v4-placement-fix_INK_1200x739_4.00x2.46in_300dpi.png | 1200x739 | 300 | 4.00x2.46 | 0.0/0.0/0.0/0.0 | 81.2 | 1.65 | 0.0 | 0.0 | 0.557 |
| front-B-center-chest_1PET1-19_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.7 | 0.87 | 0.0 | 0.0 | 0.4 |
| front-B-center-chest_1PET1-19_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.7 | 0.87 | 0.0 | 0.0 | 0.4 |
| front-B-center-chest_ISA53-5_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.6 | 0.89 | 0.0 | 0.0 | 0.4 |
| front-B-center-chest_ISA53-5_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.6 | 0.89 | 0.0 | 0.0 | 0.4 |
| front-B-center-chest_JN19-30_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.6 | 0.89 | 0.0 | 0.0 | 0.4 |
| front-B-center-chest_JN19-30_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.6 | 0.89 | 0.0 | 0.0 | 0.4 |
| front-B-center-chest_PROV27-17_v4-placement-fix_CREAM_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.2 | 0.91 | 0.0 | 0.0 | 0.4 |
| front-B-center-chest_PROV27-17_v4-placement-fix_INK_2700x1443_9.00x4.81in_300dpi.png | 2700x1443 | 300 | 9.00x4.81 | 0.0/0.0/0.0/0.0 | 81.2 | 0.91 | 0.0 | 0.0 | 0.4 |
| front-mark-v2_1PET1-19_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.1 | 1.26 | 0.0 | 0.0 | 0.303 |
| front-mark-v2_1PET1-19_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.1 | 1.26 | 0.0 | 0.0 | 0.303 |
| front-mark-v2_ISA53-5_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.0 | 1.3 | 0.0 | 0.0 | 0.303 |
| front-mark-v2_ISA53-5_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 83.0 | 1.3 | 0.0 | 0.0 | 0.303 |
| front-mark-v2_JN19-30_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.9 | 1.3 | 0.0 | 0.0 | 0.303 |
| front-mark-v2_JN19-30_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.9 | 1.3 | 0.0 | 0.0 | 0.303 |
| front-mark-v2_PROV27-17_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.5 | 1.32 | 0.0 | 0.0 | 0.303 |
| front-mark-v2_PROV27-17_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.5 | 1.32 | 0.0 | 0.0 | 0.303 |
| iron-sharpens-iron-v3_back_dark-garment_CREAM_3588x4289_300dpi.png | 3588x4289 | 300 | 11.96x14.30 | 0.0/0.0/0.0/0.0 | 67.5 | 8.39 | 0.0 | 0.0 | 12.913 |
| iron-sharpens-iron-v3_back_light-garment_INK_3588x4289_300dpi.png | 3588x4289 | 300 | 11.96x14.30 | 0.0/0.0/0.0/0.0 | 66.3 | 9.41 | 0.0 | 0.0 | 12.913 |
| iron-sharpens-iron-v3_back_v4-placement-fix_dark-garment_CREAM_3600x4306_12.00x14.35in_300dpi.png | 3600x4306 | 300 | 12.00x14.35 | 0.0/0.0/0.0/0.0 | 67.4 | 7.05 | 0.0 | 0.0 | 14.347 |
| iron-sharpens-iron-v3_back_v4-placement-fix_light-garment_INK_3600x4304_12.00x14.35in_300dpi.png | 3600x4304 | 300 | 12.00x14.35 | 0.0/0.0/0.0/0.0 | 67.4 | 7.33 | 0.0 | 0.0 | 14.303 |
| iron-sharpens-iron-v3_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4306_12.00x14.35in_300dpi.png | 3600x4306 | 300 | 12.00x14.35 | 0.0/0.0/0.0/0.0 | 56.7 | 0.36 | 0.0 | 0.0 | 14.353 |
| iron-sharpens-iron-v3_left-chest_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.5 | 1.32 | 0.0 | 0.0 | 0.303 |
| iron-sharpens-iron-v3_left-chest_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.5 | 1.32 | 0.0 | 0.0 | 0.303 |
| it-is-finished-v2-opt1_back_dark-garment_CREAM_2882x4800_300dpi.png | 2882x4800 | 300 | 9.61x16.00 | 0.0/0.0/0.0/0.0 | 75.0 | 7.44 | 0.0 | 0.0 | 0.347 |
| it-is-finished-v2-opt1_back_light-garment_INK_2882x4800_300dpi.png | 2882x4800 | 300 | 9.61x16.00 | 0.0/0.0/0.0/0.0 | 73.3 | 10.18 | 0.0 | 0.0 | 0.347 |
| it-is-finished-v2-opt1_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 78.2 | 4.99 | 0.0 | 0.0 | 0.35 |
| it-is-finished-v2-opt1_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 78.1 | 4.99 | 0.0 | 0.0 | 0.35 |
| it-is-finished-v2-opt1_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 70.8 | 0.34 | 0.0 | 0.0 | 0.35 |
| it-is-finished-v2-opt1_left-chest_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.9 | 1.3 | 0.0 | 0.0 | 0.303 |
| it-is-finished-v2-opt1_left-chest_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.9 | 1.3 | 0.0 | 0.0 | 0.303 |
| it-is-finished-v2-opt2_back_dark-garment_CREAM_2636x4800_300dpi.png | 2636x4800 | 300 | 8.79x16.00 | 0.0/0.0/0.0/0.0 | 71.3 | 7.71 | 0.0 | 0.0 | 0.347 |
| it-is-finished-v2-opt2_back_light-garment_INK_2636x4800_300dpi.png | 2636x4800 | 300 | 8.79x16.00 | 0.0/0.0/0.0/0.0 | 69.6 | 9.52 | 0.0 | 0.0 | 0.347 |
| it-is-finished-v2-opt2_back_v4-placement-fix_dark-garment_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 74.9 | 4.32 | 0.0 | 0.0 | 0.35 |
| it-is-finished-v2-opt2_back_v4-placement-fix_light-garment_INK_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 74.8 | 4.32 | 0.0 | 0.0 | 0.35 |
| it-is-finished-v2-opt2_back_v4-placement-fix_sand_SAND-FIX-A_two-colour_3600x4800_12.00x16.00in_300dpi.png | 3600x4800 | 300 | 12.00x16.00 | 0.0/0.0/0.0/0.0 | 69.0 | 0.38 | 0.0 | 0.0 | 0.35 |
| it-is-finished-v2-opt2_left-chest_CREAM_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.9 | 1.3 | 0.0 | 0.0 | 0.303 |
| it-is-finished-v2-opt2_left-chest_INK_3.5in_300dpi.png | 1035x869 | 300 | 3.45x2.90 | 0.0/0.0/0.0/0.0 | 82.9 | 1.3 | 0.0 | 0.0 | 0.303 |
| thorn-crown_back_dark-garment_CREAM_3140x4800_300dpi.png | 3140x4800 | 300 | 10.47x16.00 | 0.0/0.0/0.0/0.0 | 70.0 | 17.0 | 0.0 | 0.0 | 16.0 |
| thorn-crown_back_light-garment_INK_3140x4800_300dpi.png | 3140x4800 | 300 | 10.47x16.00 | 0.0/0.0/0.0/0.0 | 46.8 | 22.15 | 0.0 | 0.0 | 15.997 |
| thorn-crown_left-chest_CREAM_3.5in_300dpi.png | 1019x718 | 300 | 3.40x2.39 | 0.0/0.0/0.0/0.0 | 80.5 | 1.05 | 0.0 | 0.0 | 0.317 |
| thorn-crown_left-chest_INK_3.5in_300dpi.png | 1019x718 | 300 | 3.40x2.39 | 0.0/0.0/0.0/0.0 | 80.5 | 1.05 | 0.0 | 0.0 | 0.317 |
| thorn-crown-back-BLACKINK-3600x4800-300dpi.png | 3600x4800 | 300 | 9.75x14.90 | 1.1/1.47/0.78/0.0 | 61.9 | 7.75 | 0.0 | 0.0 | 14.897 |
| thorn-crown-back-WHITEINK-3600x4800-300dpi.png | 3600x4800 | 300 | 9.75x14.90 | 1.1/1.47/0.78/0.0 | 61.9 | 7.75 | 0.0 | 100.0 | 14.897 |
| ALL_dad-hat_embroidery-front_white-thread_4x1.75in_1200x525.png | 1200x525 | 300 | 3.64x1.16 | 0.07/0.19/0.17/0.52 | 90.4 | 0.0 | 0.0 | 100.0 | 0.287 |
| ALL_longsleeve_left-sleeve_PRAY-FOR-US_3.5x15in_1050x4500.png | 1050x4500 | 300 | 1.10x8.98 | 3.1/1.2/1.2/2.93 | 96.3 | 0.15 | 0.0 | 0.0 | 0.427 |
| J1_ave-maria_back_hoodie-ziphoodie_12x16in_3600x4800.png | 3600x4800 | 300 | 10.67x13.62 | 1.5/0.67/0.67/0.88 | 77.1 | 4.73 | 0.0 | 0.0 | 0.16 |
| J1_ave-maria_back_tee-longsleeve-crewneck_12x16in_3600x4800.png | 3600x4800 | 300 | 11.20x14.30 | 0.4/0.4/0.4/1.3 | 74.9 | 5.07 | 0.0 | 0.0 | 0.167 |
| J1_ave-maria_mug-black-11oz_wrap_2700x1050.png | 2700x1050 | 300 | 7.17x3.00 | 0.25/1.08/0.75/0.25 | 90.8 | 3.92 | 0.0 | 0.0 | 0.507 |
| J1_ave-maria_mug-black-15oz_wrap_2700x1200.png | 2700x1200 | 300 | 7.37x3.50 | 0.25/0.88/0.75/0.25 | 89.6 | 4.24 | 0.0 | 0.0 | 0.59 |
| J1_ave-maria_tote-black_12x12in_3600x3600.png | 3600x3600 | 300 | 8.61x11.00 | 0.5/1.69/1.7/0.5 | 79.8 | 4.64 | 0.0 | 0.0 | 0.127 |
| J2_jesus-saves_back_hoodie-ziphoodie_12x16in_3600x4800.png | 3600x4800 | 300 | 10.67x13.62 | 1.5/0.67/0.67/0.88 | 83.1 | 5.01 | 0.0 | 0.0 | 0.16 |
| J2_jesus-saves_back_tee-longsleeve-crewneck_12x16in_3600x4800.png | 3600x4800 | 300 | 11.20x14.30 | 0.4/0.4/0.4/1.3 | 81.5 | 5.36 | 0.0 | 0.0 | 0.167 |
| J2_jesus-saves_mug-black-11oz_wrap_2700x1050.png | 2700x1050 | 300 | 7.17x3.00 | 0.25/1.08/0.75/0.25 | 91.8 | 4.48 | 0.0 | 0.0 | 0.43 |
| J2_jesus-saves_mug-black-15oz_wrap_2700x1200.png | 2700x1200 | 300 | 7.37x3.50 | 0.25/0.88/0.75/0.25 | 90.8 | 4.97 | 0.0 | 0.0 | 0.503 |
| J2_jesus-saves_tote-black_12x12in_3600x3600.png | 3600x3600 | 300 | 8.61x11.00 | 0.5/1.69/1.7/0.5 | 84.9 | 5.01 | 0.0 | 0.0 | 0.127 |
| JM_front_chest-logo_12x16in_3600x4800.png | 3600x4800 | 300 | 3.60x1.21 | 1.4/6.6/1.8/13.39 | 99.7 | 0.08 | 0.0 | 0.0 | 0.26 |
| JM_left-chest_logo_4x4in_1200x1200.png | 1200x1200 | 300 | 3.80x1.28 | 1.36/0.1/0.1/1.36 | 95.6 | 0.97 | 0.0 | 0.0 | 0.273 |
| JM_tee_front_chest-logo_15x18in_4500x5400.png | 4500x5400 | 300 | 4.50x1.51 | 1.73/8.25/2.25/14.75 | 99.6 | 0.06 | 0.0 | 0.0 |  |
| AB_front_chest-logo_12x16in_3600x4800.png | 3600x4800 | 300 | 3.60x1.21 | 1.4/6.6/1.8/13.39 | 99.7 | 0.08 | 0.0 | 0.0 | 0.26 |
| AB_left-chest_logo_4x4in_1200x1200.png | 1200x1200 | 300 | 3.80x1.28 | 1.36/0.1/0.1/1.36 | 95.6 | 0.97 | 0.0 | 0.0 | 0.273 |
| AB_tee_front_chest-logo_15x18in_4500x5400.png | 4500x5400 | 300 | 4.50x1.51 | 1.73/8.25/2.25/14.75 | 99.6 | 0.06 | 0.0 | 0.0 |  |
| ALL_dad-hat_embroidery-front_black-thread_4x1.75in_1200x525.png | 1200x525 | 300 | 3.64x1.16 | 0.07/0.19/0.17/0.52 | 90.4 | 0.0 | 0.0 | 0.0 | 0.287 |
| ALL_dad-hat_embroidery-front_white-thread_4x1.75in_1200x525.png | 1200x525 | 300 | 3.64x1.16 | 0.07/0.19/0.17/0.52 | 90.4 | 0.0 | 0.0 | 100.0 | 0.287 |
| ALL_longsleeve_left-sleeve_PRAY-FOR-US_3.5x15in_1050x4500.png | 1050x4500 | 300 | 1.10x8.98 | 3.1/1.2/1.2/2.93 | 96.3 | 0.15 | 0.0 | 0.0 | 0.427 |
| A_back_hoodie-ziphoodie_12x16in_3600x4800.png | 3600x4800 | 300 | 10.67x10.93 | 1.5/0.67/0.67/3.57 | 68.3 | 1.11 | 0.0 | 0.0 | 0.16 |
| A_back_tee-longsleeve-crewneck_12x16in_3600x4800.png | 3600x4800 | 300 | 11.20x11.47 | 0.4/0.4/0.4/4.13 | 65.1 | 1.16 | 0.0 | 0.0 | 0.167 |
| A_mug-black-11oz_wrap_2700x1050.png | 2700x1050 | 300 | 7.46x3.00 | 0.25/0.79/0.75/0.25 | 83.4 | 2.21 | 0.0 | 0.0 | 0.07 |
| A_mug-black-15oz_wrap_2700x1200.png | 2700x1200 | 300 | 7.71x3.50 | 0.25/0.54/0.75/0.25 | 80.8 | 2.21 | 0.0 | 0.0 | 0.083 |
| A_tote-black_12x12in_3600x3600.png | 3600x3600 | 300 | 10.73x11.00 | 0.5/0.63/0.63/0.5 | 57.1 | 1.47 | 0.0 | 0.0 | 0.16 |
| B_back_hoodie-ziphoodie_12x16in_3600x4800.png | 3600x4800 | 300 | 10.67x13.62 | 1.5/0.67/0.67/0.88 | 76.0 | 6.11 | 0.0 | 0.0 | 0.16 |
| B_back_tee-longsleeve-crewneck_12x16in_3600x4800.png | 3600x4800 | 300 | 11.20x14.30 | 0.4/0.4/0.4/1.3 | 73.6 | 6.54 | 0.0 | 0.0 | 0.167 |
| B_mug-black-11oz_wrap_2700x1050.png | 2700x1050 | 300 | 7.17x3.00 | 0.25/1.08/0.75/0.25 | 90.2 | 5.01 | 0.0 | 0.0 | 0.373 |
| B_mug-black-15oz_wrap_2700x1200.png | 2700x1200 | 300 | 7.37x3.50 | 0.25/0.88/0.75/0.25 | 88.9 | 5.56 | 0.0 | 0.0 | 0.433 |
| B_tote-black_12x12in_3600x3600.png | 3600x3600 | 300 | 8.61x11.00 | 0.5/1.69/1.7/0.5 | 78.7 | 6.04 | 0.0 | 0.0 | 0.127 |
| D_back_hoodie-ziphoodie_12x16in_3600x4800_cream-ink.png | 3600x4800 | 300 | 10.67x11.02 | 1.5/0.67/0.67/3.48 | 70.2 | 1.44 | 0.0 | 0.0 | 0.16 |
| D_back_hoodie-ziphoodie_12x16in_3600x4800_dark-ink.png | 3600x4800 | 300 | 10.67x11.02 | 1.5/0.67/0.67/3.48 | 70.2 | 1.44 | 0.0 | 0.0 | 0.16 |
| D_back_tee-longsleeve-crewneck_12x16in_3600x4800_cream-ink.png | 3600x4800 | 300 | 11.20x11.57 | 0.4/0.4/0.4/4.03 | 67.2 | 1.56 | 0.0 | 0.0 | 0.167 |
| D_back_tee-longsleeve-crewneck_12x16in_3600x4800_dark-ink.png | 3600x4800 | 300 | 11.20x11.57 | 0.4/0.4/0.4/4.03 | 67.2 | 1.56 | 0.0 | 0.0 | 0.167 |
| D_front_longsleeve-crewneck-hoodie_12x16in_3600x4800_cream-ink.png | 3600x4800 | 300 | 2.40x1.35 | 1.4/7.2/2.4/13.25 | 99.8 | 0.05 | 0.0 | 0.0 | 0.2 |
| D_front_longsleeve-crewneck-hoodie_12x16in_3600x4800_dark-ink.png | 3600x4800 | 300 | 2.40x1.35 | 1.4/7.2/2.4/13.25 | 99.8 | 0.05 | 0.0 | 0.0 | 0.2 |
| D_left-chest_ziphoodie_4x4in_1200x1200_cream-ink.png | 1200x1200 | 300 | 3.33x1.88 | 1.06/0.33/0.33/1.06 | 95.0 | 0.87 | 0.0 | 0.0 | 0.277 |
| D_left-chest_ziphoodie_4x4in_1200x1200_dark-ink.png | 1200x1200 | 300 | 3.33x1.88 | 1.06/0.33/0.33/1.06 | 95.0 | 0.87 | 0.0 | 0.0 | 0.277 |
| D_left-sleeve_longsleeve_3.5x15in_1050x4500_cream-ink.png | 1050x4500 | 300 | 1.00x9.55 | 2.8/1.25/1.25/2.66 | 96.4 | 0.12 | 0.0 | 0.0 | 0.143 |
| D_left-sleeve_longsleeve_3.5x15in_1050x4500_dark-ink.png | 1050x4500 | 300 | 1.00x9.55 | 2.8/1.25/1.25/2.66 | 96.4 | 0.12 | 0.0 | 0.0 | 0.143 |
| D_mug-11oz_wrap_2700x1050_cream-ink.png | 2700x1050 | 300 | 7.15x3.07 | 0.22/0.77/1.08/0.22 | 83.9 | 2.67 | 0.0 | 0.0 | 2.54 |
| D_mug-11oz_wrap_2700x1050_dark-ink.png | 2700x1050 | 300 | 7.15x3.07 | 0.22/0.77/1.08/0.22 | 83.9 | 2.67 | 0.0 | 0.0 | 2.54 |
| D_mug-15oz_wrap_2700x1200_cream-ink.png | 2700x1200 | 300 | 7.39x3.57 | 0.22/0.52/1.08/0.22 | 81.5 | 2.71 | 0.0 | 0.0 | 2.953 |
| D_mug-15oz_wrap_2700x1200_dark-ink.png | 2700x1200 | 300 | 7.39x3.57 | 0.22/0.52/1.08/0.22 | 81.5 | 2.71 | 0.0 | 0.0 | 2.953 |
| D_tee-front_15x18in_4500x5400_cream-ink.png | 4500x5400 | 300 | 3.00x1.69 | 1.73/9.0/3.0/14.58 | 99.8 | 0.04 | 0.0 | 0.0 |  |
| D_tee-front_15x18in_4500x5400_dark-ink.png | 4500x5400 | 300 | 3.00x1.69 | 1.73/9.0/3.0/14.58 | 99.8 | 0.04 | 0.0 | 0.0 |  |
| D_tote_12x12in_3600x3600_cream-ink.png | 3600x3600 | 300 | 10.64x11.00 | 0.5/0.68/0.68/0.5 | 60.4 | 2.04 | 0.0 | 0.0 | 0.157 |
| D_tote_12x12in_3600x3600_dark-ink.png | 3600x3600 | 300 | 10.64x11.00 | 0.5/0.68/0.68/0.5 | 60.4 | 2.04 | 0.0 | 0.0 | 0.157 |
| A_pray-for-us_back_4500x5400.png | 4500x5400 | 300 | 13.00x13.32 | 0.83/1.0/1.0/3.85 | 66.9 | 0.3 | 0.0 | 0.0 |  |
| B_saint-charbel_back_4500x5400.png | 4500x5400 | 300 | 13.00x16.61 | 0.5/1.0/1.0/0.89 | 75.6 | 4.53 | 0.0 | 0.0 |  |
| front-chest-logo_4500x5400.png | 4500x5400 | 300 | 4.87x1.64 | 1.73/8.07/2.05/14.63 | 99.6 | 0.02 | 0.0 | 0.0 |  |
| 01-prayer-classic--dark-blank.png | 2400x3000 | 300 | 4.09x6.50 | 1.54/1.95/1.96/1.96 | 98.4 | 0.32 | 0.0 | 0.0 | 0.417 |
| 01-prayer-classic--light-blank.png | 2400x3000 | 300 | 4.09x6.50 | 1.54/1.95/1.96/1.96 | 98.4 | 0.32 | 0.0 | 0.0 | 0.417 |
| 06-mug-wrap-11oz--dark-blank.png | 2700x1050 | 300 | 7.32x1.65 | 0.98/0.87/0.82/0.87 | 97.9 | 0.86 | 0.0 | 0.0 | 0.213 |
| 06-mug-wrap-11oz--light-blank.png | 2700x1050 | 300 | 7.32x1.65 | 0.98/0.87/0.82/0.87 | 97.9 | 0.86 | 0.0 | 0.0 | 0.213 |
| 07-tote-centerpiece--dark-blank.png | 2400x3000 | 300 | 5.12x7.32 | 0.97/1.44/1.44/1.71 | 97.9 | 0.42 | 0.0 | 0.0 | 0.607 |
| 07-tote-centerpiece--light-blank.png | 2400x3000 | 300 | 5.12x7.32 | 0.97/1.44/1.44/1.71 | 97.9 | 0.42 | 0.0 | 0.0 | 0.607 |
