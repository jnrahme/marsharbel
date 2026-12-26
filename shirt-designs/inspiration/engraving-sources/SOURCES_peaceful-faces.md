# Peaceful Christ face options: sources and licences (Nov 20, 2026)

These are comparison files only, not finals. Joey's call (12:49 PM ET) keeps the current face in the v5 finals until he picks one.
All scans were downloaded from Wikimedia Commons, which mirrors the museums' own open-access images. No AI generation, no AI or ML upscaling, and no code-drawn faces were used.

| Option | Local file | Work | Artist, date | Museum no. | Licence | Commons file (original) | Museum page |
|---|---|---|---|---|---|---|---|
| **A (recommended)** | `A_Wierix_Salvator-Mundi_RP-P-OB-66.885_Rijksmuseum_CC0.jpg` (2989x4581) | *Christus als Salvator Mundi* (Christ blessing, holding the orb, in a diamond glory; inscription "Fili redemptor mundi Deus, miserere nobis"). Engraving | Hieronymus Wierix, Antwerp, 1563 to before 1619 (Hollstein Dutch 568-2(2)) | Rijksmuseum RP-P-OB-66.885 | CC0 1.0 | https://upload.wikimedia.org/wikipedia/commons/8/80/Christus_als_Salvator_Mundi%2C_RP-P-OB-66.885.jpg | https://www.rijksmuseum.nl/en/collection/RP-P-OB-66.885 · http://hdl.handle.net/10934/RM0001.COLLECT.331766 |
| **B** | `D_Granthomme-after-Wierix-de-Vos_Salvator-Mundi_RP-P-1966-89_Rijksmuseum_CC0.jpg` (4082x5324) | *Christus als Salvator Mundi* (blessing, orb, sunburst glory). Engraving | Jacques Granthomme (attr.), after Hieronymus Wierix, design by Maerten de Vos, 1588 to c.1622 | Rijksmuseum RP-P-1966-89 | CC0 1.0 | https://commons.wikimedia.org/wiki/File:Christus_als_Salvator_Mundi,_RP-P-1966-89.jpg | https://www.rijksmuseum.nl/en/collection/RP-P-1966-89 · http://hdl.handle.net/10934/RM0001.COLLECT.118188 |
| **C** | `E_Wierix_Salvator-Mundi_RP-P-OB-66.884_Rijksmuseum_CC0.jpg` (3531x4659) | *Christus als Salvator Mundi* ("Speciosus forma prae filiis hominum", Ps 45:2). Engraving | Hieronymus Wierix, 1563 to before 1619 (Hollstein Dutch 564-2(3)) | Rijksmuseum RP-P-OB-66.884 | CC0 1.0 | https://commons.wikimedia.org/wiki/File:Christus_als_Salvator_Mundi,_RP-P-OB-66.884.jpg | https://www.rijksmuseum.nl/en/collection/RP-P-OB-66.884 · http://hdl.handle.net/10934/RM0001.COLLECT.331765 |
| rejected | `C_Mellan_Sudarium-Holy-Face_1649_NGA-9076_CC0.jpg` | *The Sudarium of Saint Veronica* | Claude Mellan, 1649 | National Gallery of Art, Washington (NGA object 9076) | CC0 1.0 | https://upload.wikimedia.org/wikipedia/commons/b/bc/Claude_Mellan%2C_The_Sudarium_of_Saint_Veronica%2C_1649%2C_NGA_9076.jpg | Rejected: it has a crown of thorns and blood drops, and its single spiral line fills in to a dark negative face on dark DTG. Test files are in `print/_face-options/peaceful/_rejected_mellan-holy-face/`. |
| not used | `B_Goltzius_Salvator-Mundi_1589_RP-P-OB-10.052_Rijksmuseum_CC0.jpg` | *Christus als Salvator Mundi* (profile) | Hendrick Goltzius, 1589 | Rijksmuseum RP-P-OB-10.052 | CC0 1.0 | (downloaded for review) | Not used: the profile view doesn't fit the frontal cross window. |

Licence and metadata were checked through the Commons API (`LicenseShortName` = CC0, LicenseUrl = http://creativecommons.org/publicdomain/zero/1.0/). The raw metadata is in `commons_meta.json`.

## Processing (src/heroes.py, `Engraving`)
1. The working crop sits inside the plate border and leaves out the inscription and margins.
2. The scan is converted to grayscale and the paper is normalised: each pixel is divided by a blurred dilation of the paper level.
3. A global Otsu threshold is found at the scan's native resolution. This gives one-ink line art.
4. Specks under 40 px at native size (foxing) are removed.
5. At print size, the normalised scan is resampled and cut with the same native threshold:
   - INTER_AREA when shrinking, and Lanczos when enlarging.
   - Enlargement is capped at 1.35x. The actual scale (print px per scan px) is in `build/face_options_manifest.json`.
   - In the ISI cross: A 1.04, B 0.95, C 0.89.
   - On the Jesus Saves back: A 1.34, B 1.23, C 1.15.
6. On dark garments, the paper becomes cream and the engraved lines are knocked out (the garment shows through), with a +1 px choke. On light garments, the lines print in ink.
7. All alpha is binary, so 0% of pixels are semi-transparent.
