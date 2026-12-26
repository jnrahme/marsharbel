# DROP 002 v3 — progress log (11:12 / 11:13 AM brief)
Nothing is uploaded, published or ordered. All of this is local build and preview only.

## Done
- [x] v2 moved to `_superseded/v2/`.
- [x] Printful placement research, written into STYLE_SYSTEM.md "Placement facts". The 12×16 back area is fixed with no lower or custom placement. The 3001 front is 15×18 for L+ and 11.5×13.8 for XS–M.
- [x] Undergold reference measurements. These come from public undergold.com flat-lays because the shirt Joey sent is not on the box. They are in the final report and STYLE_SYSTEM.md.
- [x] `src/v3.py` builds the bottom-weighted backs, with SPECS3 for 06–17 using the exact v2 wording. `src/palettes3.py` holds the gold, silver and red families.
- [x] `src/front3.py` builds the two-sided fronts in one file: 3001 L 4500×5400, a 3001 XS–M file counter-scaled ×1.304, and 3501/M2580 at 12×16. Option A is used for all items; option B exists for #14 only.
- [x] Fixes: `unified.width_cap` cache bug (now keyed by width); ray phase (no ray straight up); ray stubs near the lead removed; dot fragments under 6 px removed; open arch foot; small front number moved from RED to the secondary tint (red is only 2.8:1 on black).
- [x] SHADES_BY_BLANK.md and the swatch sheet `preview/DROP002v3_SHADES_BY_BLANK_swatches.png`.
- [x] STYLE_SYSTEM.md (v3) and README.md.

## In progress / next
- [x] save3.py 6..17 rebuilt: 112 print files, 26 mockups.
- [x] verify3: 112 files, 0 failed, max 4 inks, min cap 0.222 in front / 0.227 in back (`work/verify3.json`).
- [x] sheets3: 3 grouped sheets plus the contact sheet.
- [x] Final report sent to the parent.

## Resume commands (from `src/`)
`/tmp/pwv/bin/python save3.py <n...>` → `/tmp/pwv/bin/python verify3.py` → `/tmp/pwv/bin/python sheets3.py`
