# Marsharbel print placement rules (learned Dec 1, 2026)

## What went wrong
- Fronts were top-aligned in Printful's front area, so the chest text sat high near the neckline.
- Backs were top-aligned and nearly filled the panel (hoodie 11.5 x 15.33 in, tee 12 x 16 in), so they looked cramped right under the collar or hood.
- During syncing, sizes were linked to the wrong blanks twice (Jesus Saves hoodie XL went to 3XL, Pray For Us hoodie 2XL went to S). Both were caught and fixed.
- Changes were started across all products before Joey had seen position options.

## Rules
1. **Front.** Never place it high near the neckline. Center it vertically on the chest panel with Printful's middle snap (Position > vertical center), which adjusts per size. Keep the chest width at 10 in.
2. **Back.** Use Printful's middle snap, not top alignment by the collar. The roughly 11.5 x 15.3 in back nearly fills the panel, so top alignment looks cramped.
3. **Preview first.** Always make side-by-side mockups at several positions (the current one plus lowered steps, for example 0.25 / 0.5 / 1 in) before applying a change across products. Get Joey's yes before moving anything.
4. **Check every size.** In Printful, check that every size row links to the matching size and colour (S to S, and so on). Tip: select L before Continue, then Connect other variants, reload and expand every row.
5. **Approval.** Nothing goes live or gets paid for (samples, orders, Active status) without Joey's explicit approval in his own words.
6. **Re-measure per product.** Re-measure against the real garment panel and print area for each product type (Bella+Canvas 4719 hoodie, Cotton Heritage MC1087 boxy tee) instead of reusing offsets from another product.

## Printful editor facts
- The editor has no number field for a vertical offset. Position offers only snap buttons (top, middle, bottom, left, center, right), and Transform offers only width, height and rotate.
- An exact offset needs transparent padding built into the file, with the file kept top-aligned.
- On the 4719 hoodie, the front area is 10x10 in for S-M and 11x11 in for L-3XL. A 12 in wide back triggers an out-of-bounds warning, so 11.5 in is the maximum.
- On the MC1087 tee, a 12x16 in back fits.
