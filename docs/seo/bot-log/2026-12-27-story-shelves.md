# 2026-12-27: story shelves in eleven languages, books and guides with the menu of the site (#1398)

## What changed
- New pages: `/ar/stories`, `/de/stories`, `/es/stories`, `/fr/stories`, `/hi/stories`, `/it/stories`, `/pl/stories`, `/pt/stories`, `/ru/stories`, `/th/stories`, `/zh-Hans/stories`. 151 translated children's books had no way in before; the menu of every page in these languages now leads to them.
- Each shelf has its own title and a description that names its books, a canonical address, thirteen alternates (twelve languages and x-default) that name each other, and an entry in the page and the image sitemap.
- The books lead back to the shelf of their own language. The shelves link the English shelf once, marked as English.
- The 13 standalone guides, the shelves and all children's books have the menu of the site, so every page below them is one step away.

## Checked
- `scripts/qa/check_seo.py`, `scripts/build-international.py --check`, `scripts/build-media-sitemaps.py --check`, `scripts/qa/test_stories_discoverability.py`, `tests/stories-locale-shelf.spec.js`.

## Pending inputs
- Search Console: impressions of the eleven shelves after two weeks.
