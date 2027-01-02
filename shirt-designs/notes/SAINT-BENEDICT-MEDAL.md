# Saint Benedict medal shirt, v1 (Nov 20, 2026, ~12:19 PM ET)
Joey, via the CEO: "make a shirt with the saint benedictos pendent also and its prayer."
Built on the v4 placement system. Draft only: nothing has been uploaded, published or bought.

## Review images
- `saint-benedict-medal-v1_overview_M.png`: front A + back and front B + back, on a black tee and a sand tee, true scale on a size M (20 in chest), with a ruler and callouts.
- `saint-benedict-medal-v1_contact-sheet.png`: all six print files shown flat on their garment colour.
- `concepts/saint-benedict-medal-v1/front-{A,B}_back_{black,sand}-tee_M.png`: the four tee mockups at 48 ppi, for zooming.

## Print files (`print/`, 300 DPI, transparent, one ink each)
| File | Size |
|---|---|
| saint-benedict-medal_v1_front-A-left-chest_{CREAM,INK}_1200x1200_4.00x4.00in_300dpi.png | 4.00 x 4.00 in (the medal itself) |
| saint-benedict-medal_v1_front-B-center-chest_{CREAM,INK}_2700x2053_9.00x6.84in_300dpi.png | 9.00 x 6.84 in (4.5 in medal + MARSHARBEL + VADE RETRO SATANA) |
| saint-benedict-medal_v1_back_{CREAM,INK}_3600x4800_12.00x16.00in_300dpi.png | 12.00 x 16.00 in (11.06 in medal + the prayer) |

Placement:
- **Front A:** the medal's centre sits 4 in toward the wearer's left of the centre line, with its top 3 in below the collar seam.
- **Front B:** centred, top 3 in below the collar seam.
- **Back:** centred, art starting at the top edge of the file, top 4 in below the collar seam.

Sand garments use the INK files. The art is solid line and lettering with no photographic panel, so the two-colour SAND-FIX-A treatment isn't needed.

## Letters: what was checked
| Element | On the shirt | osb.org (Benedictine Confederation) | Catholic Encyclopedia (1912) |
|---|---|---|---|
| Quadrants | C S P B (top-left, top-right, bottom-left, bottom-right): *Crux Sancti Patris Benedicti* | yes | yes |
| Vertical beam | C S S M L, top to bottom: *Crux Sacra Sit Mihi Lux* | yes | yes ("written downward on the perpendicular bar") |
| Horizontal beam | N D S M D, left to right: *Non Draco Sit Mihi Dux*. The centre S is shared by both beams (*sit*), so the cross carries 9 letters | yes (osb.org reads *Nunquam draco*) | yes, reads *Non Draco* ("Let not the dragon be my guide") |
| Top | PAX | yes ("Above the cross is the word pax") | "usually ... Pax (peace) or the monogram I H S" |
| Rim | V R S N S M V ◆ S M Q L I V B, clockwise: the first verse down the right side from PAX, a diamond separator at the bottom, the second verse up the left side | yes, "V R S N S M V – S M Q L I V B" | yes |

Sources:
- osb.org: https://osb.org/the-medal-of-saint-benedict/
- Catholic Encyclopedia, "Medal of Saint Benedict": https://www.newadvent.org/cathen/13338a.htm

Cross-checked against:
- e-benedictine.com/medal: Non draco; reads clockwise from the upper right.
- Wikipedia, "Saint Benedict Medal".
- Saint Benedict Center (saintbenedict.com).

**Saint Meinrad:** I couldn't find a Saint Meinrad page on the medal. The old URL returns 404 and the site search came back empty, so nothing from Saint Meinrad was checked.

**PAX vs IHS:** I used PAX, the standard on the 1880 Montecassino Jubilee medal and the wording osb.org gives. The Catholic Encyclopedia gives IHS (Jesus) as the alternative seen on some medals. Swapping to IHS is a one-word change (`TOP` in `src/benedict_medal.py`).

**Rim convention:** on a real medal the rim letters are rotated to follow the circle. Joey's standing rule is that type is always upright, so each rim letter is set upright, like the numerals on a clock face. If Joey prefers the authentic coin look, the rim letters can be rotated instead.

## Prayer as set on the back
- **Latin (Anton, cap 0.49 in):**
  - CRUX SACRA SIT MIHI LUX ◆ NON DRACO SIT MIHI DUX
  - VADE RETRO SATANA ◆ NUNQUAM SUADE MIHI VANA
  - SUNT MALA QUAE LIBAS ◆ IPSE VENENA BIBAS
- **English (Oswald Light, cap 0.28 in):**
  - MAY THE HOLY CROSS BE MY LIGHT; LET NOT THE DRAGON BE MY GUIDE.
  - BEGONE, SATAN! NEVER TEMPT ME WITH YOUR VANITIES!
  - WHAT YOU OFFER ME IS EVIL; DRINK THE POISON YOURSELF!
- **Reference line (Anton, cap 0.22 in):** THE PRAYER OF THE MEDAL OF SAINT BENEDICT

How the English compares with the sources:
- **Rim verse:** matches osb.org's translation word for word ("Begone Satan! Never tempt me with your vanities! What you offer me is evil. Drink the poison yourself!"), except that osb.org has a full stop where the shirt has a semicolon.
- **Cross line:** follows the Catholic Encyclopedia and e-benedictine reading "Non draco ... Let not the dragon be my guide". osb.org gives the equivalent "Nunquam draco ... May the dragon never be my guide". The initials N D S M D are the same either way.

## Programmatic checks (`python3 src/verify_benedict.py`, which extends `verify_v4.check`)
| File | px (W x H) | inches | DPI | RGBA / transparent | ink bbox top,left,right | inks | partial-alpha px | text checks | result |
|---|---|---|---|---|---|---|---|---|---|
| saint-benedict-medal_v1_back_CREAM_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | CREAM | 5.6% | rim letters 182-202 px; Latin cap 146.6 px, English cap 84 px, reference cap 66 px (min 0.22 in) | PASS |
| saint-benedict-medal_v1_back_INK_3600x4800_12.00x16.00in_300dpi.png | 3600 x 4800 | 12.00 x 16.00 | 300 | RGBA / yes | 0, 0, 3599 | INK | 5.6% | rim letters 182-202 px; Latin cap 146.6 px, English cap 84 px, reference cap 66 px (min 0.22 in) | PASS |
| saint-benedict-medal_v1_front-A-left-chest_CREAM_1200x1200_4.00x4.00in_300dpi.png | 1200 x 1200 | 4.00 x 4.00 | 300 | RGBA / yes | 0, 0, 1199 | CREAM | 8.9% | rim letters measured 66-72 px (n=17; 'Q' tail incl.); min 0.22 in | PASS |
| saint-benedict-medal_v1_front-A-left-chest_INK_1200x1200_4.00x4.00in_300dpi.png | 1200 x 1200 | 4.00 x 4.00 | 300 | RGBA / yes | 0, 0, 1199 | INK | 8.9% | rim letters measured 66-72 px (n=17; 'Q' tail incl.); min 0.22 in | PASS |
| saint-benedict-medal_v1_front-B-center-chest_CREAM_2700x2053_9.00x6.84in_300dpi.png | 2700 x 2053 | 9.00 x 6.84 | 300 | RGBA / yes | 0, 0, 2699 | CREAM | 6.2% | rim letters 74-81 px (n=17); MARSHARBEL 379 px; VADE RETRO SATANA 122 px; min 0.25 in | PASS |
| saint-benedict-medal_v1_front-B-center-chest_INK_2700x2053_9.00x6.84in_300dpi.png | 2700 x 2053 | 9.00 x 6.84 | 300 | RGBA / yes | 0, 0, 2699 | INK | 6.2% | rim letters 74-81 px (n=17); MARSHARBEL 379 px; VADE RETRO SATANA 122 px; min 0.25 in | PASS |

- **Cross letters:** measured separately, by counting the letters knocked out of the cross. Front A has 9 letters, all 66 px tall. Front B has 9 letters, 73–74 px.
- **Smallest text on each file:**
  - Front A: 66 px = 0.22 in (rim, cross and PAX letters).
  - Front B: 73 px = 0.24 in (cross letters).
  - Back: 66 px = 0.22 in (reference line). The English is 84 px = 0.28 in and the medal letters 182 px and up.
  - Everything clears the 0.2 in (60 px) floor, so front B didn't need a simplified version.

## Compromises and risks
1. **No St Benedict figure side.** By rule, no figure is drawn with code. A figure version would need tracing from a verified public-domain engraving.
2. **Front A margin is thin.** At 4 in, the medal's smallest letters are 0.22 in, only just over the floor. The cross letters are knocked out of solid ink, and on DTG small counters can fill in. A sample print is worth checking. Making front A larger isn't possible within the 4 in spec.
3. **Front A sits low and fills the chest.** A 4 in circle is at the top of the usual left-chest range. Its bottom lands about 7 in below the collar seam, about 1 in below the armpit line on an M.
4. **Front B leads with MARSHARBEL.** It follows the v4 front B system, with MARSHARBEL 9 in wide (cap 1.26 in), so the wordmark outweighs the 4.5 in medal. If Joey wants the medal to lead, a medal-only front B at about 6–7 in is the alternative.
5. **The hatch texture is generated.** The field hatching is mathematical line work (45°, swelling toward the rim, crosshatched in the outer ring), with lines at least 5 px (about 1.2 pt). It's a geometric accent, not hand engraving, and there are no faces or figures.
6. **Unchanged v4 risks apply:**
   - whether Printful's 12x16 back area starts at least 4 in below the collar on the 3001, which matters for a 16 in-tall back;
   - possible print scaling on XS–M sizes.

## Critique pass (design-engineering-craft)
- **Hierarchy:**
  - Back: L1 is the medal, L2 the Latin, L3 the English and the reference. It passes the 3-second test: the cross and the round medal read first.
  - Front A: one element.
  - Front B: MARSHARBEL then the medal (see risk 4).
- **Type:**
  - Anton and Oswald Light only, all upright, caps tracked.
  - The Latin couplets are split with drawn diamonds, because Anton's middle dot isn't usable.
  - The Latin lines share one cap height, with the widest line setting the 12 in width.
- **Spacing:** the medal and prayer are stacked on a centred axis. The gap from medal to prayer (150 px) is larger than the gaps inside the prayer (40–60 px).
- **Print:**
  - every file at final size, 300 DPI, transparent;
  - one ink per file;
  - no hairlines: the thinnest ring is about 9 px at 4 in and the hatch lines at least 5 px;
  - partial alpha only on anti-aliased edges (5.6–8.9%);
  - checked at true scale on black and sand.

## Scripts
- `src/benedict_medal.py` builds the files. Run it from `build/`. It also writes `concepts/saint-benedict-medal-v1_spec.json`.
- `src/sheet_benedict.py` builds the mockups and sheets.
- `src/verify_benedict.py` runs the checks.
