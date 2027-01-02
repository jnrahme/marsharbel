# Practice, Fri Dec 4 2026: listing gallery graphics, size guide + detail card (Marsharbel 14)

Everything here exists only on the box. Nothing was uploaded to Shopify or Printful, published, bought or sent. The only connector or API calls were public, read-only Printful catalog GETs. `refine-2026-11-30/` and `printful-sync-2026-12-01/` were read but not changed.

**Best image:** `preview/PRACTICE1204_BEST_listing-set_14_mockup+detail+size-guide_phone-row.png`. It shows the approved 14 front and back mockup, card B, card A, and a row at real phone size (390 px) with a blur squint.

## Study: sources (full notes in `work/sources_notes.md`)
- Baymard, *10 Sizing Best Practices for Apparel Sites* (video; transcript in `work/transcript_jHoabEKiKBE.txt`): https://www.youtube.com/watch?v=jHoabEKiKBE. Also the article: https://baymard.com/blog/apparel-size-information
- Baymard on in-scale and human-model images, and on 3+ thumbnails: https://baymard.com/blog/in-scale-product-images, https://baymard.com/blog/human-model, https://baymard.com/blog/secondary-hover-information
- Table typography: UX Pickle https://uxpickle.com/ux-best-practice-for-data-table-cell-content-alignment/, Tabulator https://www.tabulator.info/blog/data-table-ui-design/, Dworkz https://dworkz.com/article/data-visualization-chart-smart-tables/
- Real numbers from Printful's public catalog API: https://api.printful.com/products/71/sizes (BC 3001) and /products/917/sizes (MC1087)

## What was made (`export/`, all 2048×2048 PNG for the Shopify gallery)
- **A** `PRACTICE1204_A_size-guide_BC3001-unisex-staple-tee_2048x2048.png`
  - A size guide for XS–5XL. Columns: A length and B width (garment laid flat), then body chest range. Inches are cream and primary; cm are silver and secondary.
  - Includes a how-to-measure line flat sketch, proportioned to size M.
  - The numbers are read straight from `work/pf_sizes71.json` by code, never typed by hand. cm = in × 2.54, rounded to whole cm.
  - Footer: "Supplier measurements via Printful · may vary up to 2 in (5 cm)", which is Printful's own tolerance note.
- **A-alt** `PRACTICE1204_A-alt_size-guide_MC1087-mens-box-tee_2048x2048.png`
  - The same card built from MC1087 real numbers (S–4XL). It exists because the Dec 1 Printful sync screenshot shows the "It Is Finished" tee synced on the **Cotton Heritage MC1087 Box Tee**, not BC 3001. Their widths differ by 4 in at M (24 vs 20).
- **B** `PRACTICE1204_B_detail-card_14-it-is-finished_2048x2048.png`
  - Two detail windows cropped from the 300 dpi 14 back print file, downscaled only (×0.64 and ×0.78, never upscaled): the woodcut cross and the "SH" of FINISHED with the soft-hand lines and red echo.
  - Below them, a 3×2 spec grid. Every fact is sourced in `src/detail_card.py` (FACTS) and `work/detail_card_14.json`: Dürer *Large Passion* c. 1498 (from the art's label block), soft-hand lines and red echo (from the refine README), DTG with 4 inks and a 12×16 in back (from the print file), and BC 3001 unisex, side-seamed, pre-shrunk, 100% ring-spun cotton, 4.2 oz/yd² / 142 g/m² (from Printful product 71).
  - The footer says "Digital render of the print file · ink on fabric will vary".
- Previews: `preview/PRACTICE1204_phone-check_390px_A-B-Aalt.png` shows each card inside a 390 px phone product page. `work/phone390_*_x3-nearest.png` are pixel-zoom checks.
- Source: `src/kit.py` (type, kerning-preserving tracking, simulated tabular figures), `size_chart.py`, `detail_card.py`, `check_and_sheet.py` (measurements and sheets). Measurements are in `work/measurements.json`.

## Measured
- **Phone caps (card at 390 px):**
  - Card A: table numbers and sizes 10.7 px, cm 8.4 px, headers, units and how-to 7.2 px, tags 6.5 px, strip and footer (L3) 6.1 px (an empirical ink measure of the strip gave 7 px).
  - Card B: spec text 7.2 px, chips 6.9 px, strip, footer and tag numerals 6.1 px.
  - The first pass had 4.6–5.7 px items (unit headers 28 px, tags 24–26 px, footer 30 px). Those were raised to a ≥7 px functional and ≥6 px L3 floor.
- **Contrast (WCAG ratio, bg #0C0C0C):**
  - cream 16.3:1, silver 6.9:1; on the zebra band, cream 14.8:1 and silver 6.3:1.
  - Tag letters (black on cream) 16.3:1.
  - Red #AB2328 is 2.8:1, used only as the decorative cross echo on A (on B, red appears only inside the print crop).
  - Zebra vs bg is 1.1:1, a deliberately subtle row band.
- **Tabular alignment:** Neither Anton nor Oswald has a `tnum` feature, so the code sets each digit in a fixed-width cell.
  - Advance edges align exactly.
  - Ink right edges spread 9 px at 2048 (1.7 px at phone). This is the centred "1" in its cell, which is normal for tabular figures.
  - Width decimals: integer ink spread is 1 px, and 16.5 hangs its ".5" past the decimal axis.
  - Chest ranges align on the en dash: dash centres spread 0 px in both in and cm.
- **Margins:** ink bbox 110/98/1936/1941 (A, where the cross sits slightly high in the strip) and 112/111/1936/1935 (B).

## Critique pass (SKILL §3 + new listing items)
- PASS: one L1 per card (SIZE GUIDE / the detail windows). Squint and blur in the best sheet read headline, table, footer on A, and images, title, grid on B.
- PASS: two families (Anton, Oswald 500/600), all type upright, tracked caps for labels only, kerning kept (pairwise GPOS in the tracked renderer).
- PASS: text left-aligned, numbers right-aligned, headers aligned like their data, decimal and dash alignment, one format per column, unit stated once in the sub-header row.
- PASS: inches and cm both shown, with a measuring sketch matching the columns (A/B tags). Product-specific: the card names the blank, and the MC1087 version exists.
- PASS: one palette (cream, silver, red accent once). No grey on colour; silver only on black. Works in grayscale (values only).
- PASS: honesty. Numbers are supplier data with tolerance stated. B is labelled a render, not a photo. No invented facts.
- FIXED during the pass:
  - the how-to block collided with the table (now one line each)
  - phone caps under 6 px
  - the frame rule was cut by the chip plate
  - the H in panel 2 was clipped
  - the spec grid overflowed into the footer
  - inner spacing was larger than outer in B's grid (row pitch 214 to 236)
  - inconsistent decimals in MC1087 length (32.5 became 32.50)
  - tofu glyphs (●) in the phone mock
- FLAG: the read tool cached an old image under the same path. Re-check renders through a fresh filename.
- NOT DONE: no fresh-eyes review in a later session, no on-model or in-scale image (Baymard says apparel needs one, and we have none that is real), no model measurements, and no hoodie (4719) size guide.

## Flags (honest)
- **Which blank is actually live for the 14 tee?** The approved print files and previews are BC 3001, but the printful-sync screenshot shows MC1087 Box Tee / Vintage Black. If MC1087 is what sells, use A-alt, and B's BLANK and FABRIC rows must be rebuilt from Printful product 917 (MC1087 fabric facts were **not** pulled).
- **DROP number:** the brief asked for a DROP 001 strip, but the 14 art itself reads "DROP 002 · 14 / 12". So B uses DROP 002, and A uses the drop-neutral "MARSHARBEL · SIZE GUIDE / MMXXVI". This ties to the open Dec 3 question (brand-wide vs per-drop).
- Body-chest ranges are from Printful's "measure yourself" table. Garment length and width are from its "product measure" table. Both say "provided by suppliers".
- cm values are converted, not supplier cm. Printful's own cm table (if any) wasn't available on the public endpoint.
- The sketch is a generic set-in-sleeve tee. MC1087 is a boxy drop-shoulder cut, so A-alt's sketch is only approximate.
