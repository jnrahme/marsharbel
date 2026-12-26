# v2 (UG2), Nov 25 2026 evening — CURRENT
Joey: "I like these design so much more", plus: fix the dark-blob monk, keep his head clear of the hood, fill the full back to near the hem, and be creative with the colours.
- Sheet: `marsharbel-annaya-hoodie_UG2_v2_mockup-sheet_A-vs-B_M2580_M_true-scale.png`
- Print files: `print/marsharbel-annaya-hoodie_UG2_*` (20 files: 5 colourways × back 12x16 in, left-chest lockup, right-chest mark, combined front). v1 files moved to `print/_superseded_v1/` (not deleted).
- Build: `cd ../build && /tmp/pwv/bin/python ../undergold-hoodie-2026-11-25/src/build_hoodie_v2.py`, then `src/verify_v2.py` (→ build/verify_v2.json: 20/20 OK), then `src/mockup_sheet_v2.py`.
- Placement: back 12.00×16.00 in at a 6.75 in drop below the back hood seam. The label strip ends 0.75 in above the hem rib (3.25 in above the hem) on M2580 M, length 27 in (Printful size guide), rib 2.5 in assumed. The halo top sits about 7.0 in and the head centre about 8.5 in below the seam.
- Colourways (≤3 flat inks, binary alpha): A cream #F2EAD8 + red #AB2328 / black; **B bone #EDE3CC + aged gold #B08D57 / black (PICK)**; C cream + gold #C29B5A + sage #7E9C6E / Forest Green; D bone + rose #B85A66 / Maroon; A-light ink #111 + red / Bone. All blanks are in Printful's M2580 colour list (Nov 20 catalog snapshot).
- Verify before drafting: Printful's M2580 back area (12×16 in assumed: the File guidelines need login, and the public API returned 401) and its fixed vertical position in the placement tool; if the area sits higher, the print ends higher than shown. Gold is a flat ink, not metallic. Order one sample (solid field = stiffer hand, back cover 20.8 %).

# Marsharbel ANNAYA hoodie — Undergold-principle concept (UG1, DROP 001), Nov 25 2026
CONCEPT ONLY. Nothing uploaded, published or bought. Joey approved designing it (Nov 25); any Printful/Shopify draft still needs his yes.

**Sheet:** `marsharbel-annaya-hoodie_UG1_mockup-sheet_black-M2580_M_true-scale.png` (black Cotton Heritage M2580, size M: chest 21 in, length 28 in; front + back + 1:1 detail)
**Print files:** `print/` (8 PNGs, 300 dpi, binary alpha). Flat previews: `mockups/`.
**Rebuild:** `cd ../build && /tmp/pwv/bin/python ../undergold-hoodie-2026-11-25/src/build_hoodie.py` then `src/verify.py`, `src/mockup_sheet.py`.

## System (shared with the UG1 shirt set in ../undergold-set-2026-11-25)
- Inks: CREAM #F2EAD8 (dark garments) / INK #111111 (light garments) + RED **#AB2328** (the set's red, ~Pantone 7621 C). Red is used only on ANNAYA.
- Planes back→front: red hatched ANNAYA (outline + 12/24 px line tone) < original medal plate (rim, fine ring, cross pattée, line-tone field that reads silver on black, MC centre) < PD preacher engraving with 0.05 in cream keyline. Each front plane keys 0.11 in (33 px) of garment out of the planes behind (set KEY).
- Label strip = the set's: rules, Psalm 92:12 KJV left, MARSHARBEL / ANNAYA, LEBANON / DROP 001 right. Shoulder marks MMXXVI / A·Ω (Anton Ω).
- Front: wearer's left chest MARSHARBEL / red ANNAYA / DROP 001 · MMXXVI lockup 3.55×1.78 in; wearer's right chest the medal plate at 2.61 in (identical geometry, MC readable at 0.26 in cap). Top 3 in below the neck seam, centres 4 in from the centre line.

## Checks (src/verify.py → build/verify.json): ALL OK
- Back 3600×3600 = 12.00×12.00 in, 4.0 in drop; 300 dpi; 0.00 % semi-transparent px on every file; only the declared ink colours; smallest cap 0.22 in (floor 0.20); no cream component narrower than 4 px; back ink coverage 16.6 % (dark) — soft hand.

## Critique pass (design-engineering-craft checklist)
1. 3-second/thumbnail: L1 = preacher breaking out of the medal (reads instantly), L2 = red ANNAYA, L3 = label strip. ✔
2. Squint: dark figure on light silver plate, then red side blocks. ✔  Grayscale: works (red ≈ mid-grey hatching, never competes with the figure). ✔
3. Fixed in this pass: (a) first trace turned the black habit into a flat blob — potrace speck removal and a blanket +1 px line dilation erased the engraving's white stipple; now -t 0, +1 px opening only where lines cut large cream areas, and the plate became a light field so the dark figure reads as a woodcut on a medal. (b) Plate shrunk 7.7→6.7 in so ANNAYA shows more. (c) Bottom-left floor/staff smear removed from the mask. (d) Front lockup vertically centred to the mark.
4. Known/accepted: ANNAYA on the back reads partly (A N … Y A), same as the reference's partly hidden word; front + label spell it in full. Flat-cut hem of the habit at the figure's base (the source's floor) reads as a plinth.
5. Risks: hood DOWN will cover the top of the back print (head + hand) — verify with Printful's placement tool or a sample; a 5–6 in drop variant is a one-line change (still within 12×16). M2580 is 8.5 oz (~288 g/m²), not 420 g/m² Undergold weight. Dense stipple on DTG: order one sample before launch (needs Joey's yes).
6. Originality: no Undergold mark, Pegasus, G, text, or layout copied — only the principles (layered planes, one red word, small label block, chest echo).
