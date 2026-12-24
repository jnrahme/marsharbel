# /store goes public

- `/store` changed from `noindex, nofollow` to `index,follow` with a canonical,
  Open Graph, Twitter and WebPage/Breadcrumb metadata.
- Added `https://marsharbel.com/store` to `sitemap.xml` and the English search index.
- Added one `Store` link at the end of the shared English navigation. Translated
  pages do not link to the English-only store.
- `/store.html` and `/store/` still 301 to `/store`.
- Pending after deploy: submit changed URLs with `scripts/submit-indexnow.py`.
