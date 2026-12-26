# Marsharbel: Thorn Crown line, concept batch 1 (Nov 19, 2026, ET)
Status: concepts for Joey's review. Nothing has been uploaded to Shopify or Printful, published, or bought.

**One palette.** Cream ink #F2EAD8 on black (or washed black). Near-black ink #111111 on sand as the second colorway.
**One style.** All art comes from the Thorn Crown hero (Joey's pick, `gemini/tall-2.jpeg`, cropped at the chest). The only typeface is Anton, the house face used for A, B and D.
**Placement.** Art top 4 in below the collar, centered, at most 12x16 in, with no bottom captions and the rest of the back clean. Chest mark: a cross, MARSHARBEL and a verse reference, 3.5 in wide on the wearer's left chest.

| # | Concept | Pitch | Score (score.py) |
|---|---|---|---|
| 1 | thorn-crown | The hero alone, with no words on the back. Verse on the chest (Isa 53:5). | 91 |
| 2 | pray-for-us | Joey's liked "PRAY FOR US" headline set over the hero. Luke 23:42 on the chest. | 96 |
| 3 | by-his-wounds | Tall vertical spine type next to a tight hero crop, with ISAIAH 53:5 · WE ARE HEALED. | 96 |
| 4 | iron-sharpens-iron | The top-scored D layout. The cross becomes a cream window cut onto the hero. Prov 27:17. | 96 (100 on a garment-dyed blank) |

The scores are close because every concept follows the same proven formula. The only gap the rubric flags is technique (flat line art), and a washed or garment-dyed blank closes it. Thorn Crown's 91 includes a quirk: score.py gives a 0-word headline full message credit and docks its typography to 5/10.

## Files
- `contact-sheet.png`: all 4 concepts. Each row shows the back on a black tee, a black hoodie and a sand tee, plus the front of the black tee.
- `concepts/<name>/`: `back_black-tee.png`, `back_black-hoodie.png`, `back_sand-tee.png`, `front_black-tee.png`, `art_on-black.png`, `art_on-sand.png`
- `print/`: print-ready 300 DPI transparent PNGs, one ink each. Every back file fits 12x16 in: 3600 px wide, or full 4800 px tall for Thorn Crown at 3140 px wide. Each concept has a `*_dark-garment_CREAM` file (black, navy and forest blanks), a `*_light-garment_INK` file (sand, natural and white blanks) and two `*_left-chest` files.
- `research.md`: trend research with source links. `scores/`: rubric inputs and `scores.txt`. `src/`: build scripts. `ref/`: read-only copy of the vault design DB.

## How the dark-garment version is made (not a photo negative)
The hero is black line art on white paper. For black shirts, the paper inside the figure prints cream and the ink lines become the shirt showing through. A figure-envelope mask, made by closing the ink and filling the holes, stops the paper from printing as a rectangle. Strands and thorn tips outside the envelope print as cream lines. The highlights stay light, so the face reads correctly, unlike the old WHITEINK file, which was a negative.

## Flags for Joey
1. **The hero is Gemini-generated.** Joey picked it, so it is used here. It does conflict with the "nothing that looks AI-generated" rule, and we can't call the line "hand-drawn". The fix: commission a human tattoo artist to redraw the hero (and a matching Saint Charbel) under a no-AI statement with full apparel rights. These layouts would carry over unchanged.
2. **The source is 1536 px wide**, so the art is upscaled about 2.3x to 12 in. The linework holds up, but proof it at full size, and Printful may show a DPI warning.
3. **A Saint Charbel concept was tried and dropped.** It was a line-engraving of the classic photo, and at shirt size it read as a scanline photo filter, too close to the rejected "code-drawn" look. B (the halftone face) stays as Joey liked it. Matching it to this line needs a hand-inked portrait (see flag 1).
4. The type is set with PIL at 300 DPI, which is crisp but raster. Before final upload, re-set it as vector if Printful's preview shows soft edges.
