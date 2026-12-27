# Art preview

The catalogue is private pending approval. The build registers its unlinked,
noindex pages in the preview registry. Anyone with the address can still view
a preview. Keep unpublished masters and confidential material outside the repo.

## Editing

Use array order for catalogues, styles, pictures on a wall and filter options.
Keep IDs stable. A picture ID is unique within a catalogue, even when moving
between styles. Only live pictures inside live styles and catalogues get markup.
Empty styles and catalogues disappear. The word “live” here means visible in
the preview. It does not put an item on sale.

1. Add the catalogue ID to `index.json` and create the matching JSON file
   alongside it. For an existing catalogue, edit only its file. Each style has
   a wall, light, accent and frame. Frames can be black, oak, gold or none.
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

Keep the generated pages and preview registry with the change. Each catalogue
has a permanent address under `/art/<id>`. With a single visible catalogue,
`/art` also displays it. With several, it shows a linked overview.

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
modal, variant choices, tote and checkout. Browser history owns the subject
query and room, picture and bag fragments.
