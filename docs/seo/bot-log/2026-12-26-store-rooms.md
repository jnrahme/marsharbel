# The store becomes three rooms

- `/store` has a new page: three rooms (Morning, Candlelight, The bench), one grid with
  every piece, a sheet for each piece, one tote as the cart. It stands at the end of the site's line on every page, and that line stays in the store.
- Same address, canonical, robots, hreflang and structured data type as before. New title,
  description and social picture (`store-social.jpg`, 1200x630).
- The Google tag loads once, as before. New shop events: `view_item_list`, `view_item`,
  `add_to_cart`, `view_cart`, `remove_from_cart`, `begin_checkout`. They carry names, prices
  and quantities, nothing about the visitor.
- Refreshed: English search index, `sitemap-images.xml`. `sitemap.xml` already has today's page date.
- Pending after deploy: submit `https://marsharbel.com/store` with `scripts/submit-indexnow.py`.
