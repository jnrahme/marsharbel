# Art catalogue

The store links to the public English catalogue at `/art`. Every picture is
“Coming soon”. The sheet uses local data only, even with a Shopify handle.
Keep unpublished masters and confidential material outside the repo.

## Editing

Use array order for catalogues, styles, pictures on a wall and filter options.
Keep IDs stable. A picture ID is unique within a catalogue, even when moving
between styles. Only live pictures inside live styles and catalogues get markup.
Empty styles and catalogues disappear. The word “live” here means visible in
the preview. It does not put an item on sale.

1. Add the catalogue ID to `index.json` and create the matching JSON file
   alongside it. For an existing catalogue, edit only its file. Each style has
   a wall, light, accent and frame. Use `black`, `oak` (Red Oak) or `white` for the frame.
2. Add each picture once to its style's pictures array. Copy the shape of an
   existing entry. List all applicable subject IDs. Optional fields are
   `description` (message ID), `accent` (six-digit hex) and `size` (positive
   wall scale, default 1). Use a globally unique image slug. Keep `handle`
   empty until an approved Shopify product exists.
3. Add the new titles, descriptions and alt text under `copy` in
   `locales/en/art-copy.json`. Add any new subject in `index.json`.
4. With Pillow 13 installed, run the commands below from the repository root.
   Supply a 4:5 PNG of at least 1600 × 2000 or a 5:4 PNG of at least 1600 × 1280.
   The converter writes six files under `media/art`. Check them visually.

```sh
python3 scripts/art-images.py /path/to/master.png image-slug
node scripts/art-catalogue.mjs
node scripts/build-pages.mjs --pages=art.html
```

Commit the generated page with the change. One catalogue lives at `/art`.
Before adding a second public catalogue, register each new public URL for
localization and SEO and update the preview redirect in `.htaccess`.

## Gallery integration

Implement the optional view in `art-gallery.js`. It loads after window load
on catalogue pages with motion allowed. Keep `[data-gallery]` hidden until
WebGL is ready. Preserve the accessible grid and hide or tear down the gallery
if motion preferences change or the context is lost.

Read `window.artGallery.state()` on startup and subscribe to the window event
`art:change` for updated snapshots in `event.detail`. The state includes the
catalogue ID, subject, room and picture IDs, bag visibility and filtered rooms.
Each room lists its pictures in hanging order with image URLs, pixel dimensions,
wall scale and availability. Call `window.artGallery.goToRoom(id)` and
`window.artGallery.openPicture(id)` using those IDs. The store manages the
modal and variant choices. Browser history owns the subject query and room
and picture fragments. Art never opens the tote or starts checkout.


## Printful previews

`printful.json` is shared across catalogues. Its rows map picture sizes in inches
to Printful variant IDs. The build checks them against the independently reviewed
product list in `scripts/art-catalogue.mjs`. Recheck products 1, 2 and 3 and their
print files before changing that list. Rotate dimensions for landscapes. The
paper size excludes the frame. Printful gives a depth, not an outside size.

Use the same centered paper file for the poster and all three framed variants.
The 11 × 14 crop removes about 1.8% of a 4:5 picture. Canvas files include
mirrored wrap and bleed, measuring 11 × 13, 14 × 17 and 22 × 26 inches respectively.
Use the full file in the mockup generator, including the wrap. Check native
resolution at the final size against the product guidelines. Aim for 300 DPI.
The current 16 × 20 files range from 225 to 227 DPI. Never enlarge them to claim 300 DPI.

Save Printful’s front view as `media/art/printful/<image>/<variant>.webp`.
Add a size-specific room view as `<variant>-room.webp` only where Printful scales the art with the variant. Keep the entire mockup, including its background. Never commit temporary URLs,
print masters, or customer data. Rebuild the page after importing previews.
Each sheet identifies the actual preview size. If the selected size has no
preview, it uses the same format and frame at 16 × 20, or the artwork alone
when neither exists. The diagram compares picture dimensions at one common
scale. It excludes frame widths and is independent of monitor size.
Check all three sizes, all finishes and landscape orientation before approval.
