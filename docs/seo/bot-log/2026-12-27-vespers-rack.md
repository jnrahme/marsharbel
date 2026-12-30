# Vespers clothes rack

The Vespers section of the [store](https://marsharbel.com/store) now draws its 11 garments on a cedar rack in WebGL2, from the same Shopify photographs as before. New wording: the label "Choose a garment", a sentence for photographs that cannot be shown (kept out of the page text and the search index), and a help line that mentions dragging and the garment in front. The page title, description, canonical address, structured data and product links did not change. The English search index was rebuilt for the new help line.

Public files: `store-rack.js` and four outlines in `media/store/vespers/cut/` are new; `store.html`, `store.css`, `store-rail.css`, `store-rail.js` and `search-index/en.json` changed.

Without WebGL2, or when the drawing is lost, the photographs hang on the rail as plain pictures. Checkout for apparel stays disabled.

[PR 1401](https://github.com/jnrahme/marsharbel/pull/1401) merged as d4ac0489 on 27 December 2026. All 14 public addresses of the release matched the merged commit at 03:08, 03:10, 03:24 and 03:39 ET. Chrome at 1280 and 390 CSS pixels and WebKit as an iPhone 15 reached all 11 garments on the live store, turned one, opened its page with purchase disabled and logged no script error; films at both sizes had no frame over 34 ms. No physical phone was tested. IndexNow answered HTTP 200 for https://marsharbel.com/store. No indexing outcome is claimed.

On stage, one QA shard ended in its Checkout step without running a test, so the deploy job was refused; the files had already arrived through the normal synchronisation. The shard was started again and passed, and the deploy job then succeeded; the live files still matched afterwards.

Follow-up on the same day: under the name of a garment that comes in more than one colour (today the six tees), dots show its colours before it is opened, with the count for screen readers. The store now asks for up to 40 photographs a product instead of 20, because a hoodie in 12 colours needs 24. On phones the space for the name is fixed, so the slider no longer moves while browsing, and the arrows fit on a 390 by 664 screen. On paper the section prints three photographs with their names. The label above the rack now says "Apparel": on 27 December Joey put five tee designs on sale in Shopify, so "Apparel preview" was out of date. This change itself alters no product, price or availability.
