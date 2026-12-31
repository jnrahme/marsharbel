# The ways to the mountain of prayer and to the angel

The owner could not find his own pages. Since December 30, 2026 the library of prayer (`/prayer-library`, the mountain with its caves) and Praying with the Angels (`/angel-prayers`) have one name, one picture and one address everywhere.

| Where | What | Written in |
| --- | --- | --- |
| Homepage, all twelve languages, directly under the opening (`#places-of-prayer`) | two large doors, the whole picture is the link | `src/pages/index.html`, `scripts/i18n/home_plans/order.txt`, `home_order.py`, `home_mirror.py` |
| Foot of the homepage | both names | the same files |
| Menu, list "Prayer" | the first line is the library, the second the angels, then the search for a prayer | English: `partials/primary-navigation.html`; all others: `scripts/i18n/ways.py` |
| Menu on a phone and on a computer | both with their picture: two taps from any page | `nav.js` (`SCENES`), `styles.css` (`.sc-menu-door`), `media/menu/` |
| Library, under the mountain and before the finder; the libraries of the other languages, `/saint-charbel-prayers` and `/en/prayers`, under their entrance | the door to the angel | `src/pages/prayer-library.html`; all others: `ENTRANCES` in `ways.py` |
| `/daily-prayer`, under its entrance | both doors | `src/pages/daily-prayer.html` |
| The twelve prayers of the caves, in every language that has them | one way back, above the first words | `src/pages`; all others: `ways.py` |

## Names, addresses, languages

- `ways.words()` is the one place for names and addresses. The library is called as in the menu of the homepage, the other place as on its own page. There are no new translations.
- Eight languages have the page of the angels. In Arabic, German and Russian the way leads to the English page, keeps its English name (`lang="en"` on the words, never on the link: that would be a choice of language) and carries the usual note. When a language gets its page (`renderLocales` of `angel-prayers-master` in `locales/registry.json`), name, address and note change by themselves with the next build.
- In German, Spanish, French, Italian, Polish, Portuguese and Russian the page of prayers is the library. The word "Prayer" and the first line of the menu lead there and no longer say "in English". The English mountain is still one line further down: "Find a prayer by intention". Hindi, Thai and Chinese have no library of their own yet.
- Most translated pages are sealed by hashes. `ways.finish()` is the last step of every page, `ways.strip()` takes exactly this off again before a seal is compared: `store_nav.strip` for the English masters, `page_repairs.restore` and `mirror_structure.check_pair` for the translations. A line that differs in one byte stays on the page and fails the seal.

## The moving pictures of the homepage

- `home-ways.js` (less than 1 KB) watches the doors. The scene, `ways-scene.js`, is loaded after the page has loaded, when a door is at most one window away, and never with less motion, Save-Data, forced colors or a slow line. Before that, and without WebGL2, the doors show a finished picture (`media/ways/`), so nothing is missing and nothing changes its place.
- The finger leads: as the door comes up, evening falls, one cave after another gets its lamp, the well fills with light, and three monks go to their caves. The robe of the angel swings with the scroll and wakes in the light of the Moon. The well stays empty: a visitor meets Saint Charbel only after a prayer.
- `window.scMotion` holds everything. In a hidden tab, off the screen and after 45 seconds without a visitor the pictures rest. A lost graphics card leaves the finished picture.
- The canvas never takes a tap (`pointer-events: none`).
- How the pictures were made: `tools/ways` of the working folder, from `prayer-scene.js` and from the approved pictures of the angel page. Rights: `docs/seo/photo-rights-registry.md`.

## The door of the libraries

It lies, and his foot stands beside the name (`media/ways/angel-wide.*`). On a phone it is low, 130 to 190 px: the mountain keeps its rule that the first prayer of the finder ends within two windows (`tests/prayer-mountain.spec.js`, and with the windows that real phones leave `tests/ways.spec.js`). For that the finder is compact on every phone, up to 480 px (`prayer-valley.css`). In windows lower than 650 px the door is one line with his foot at its end, and lower than 700 px while the verse of the mountain is open (`[data-well]`), which takes some of the room. Both forms count with the small height of the window (`svh`), so nothing changes when the bars of a browser come and go. Under the mountain, in windows lower than 540 px, there is no room for it: there the list of the finder and the menu lead to the angels.

## A third door

The section wraps, so a third `<a class="way-door">` finds its place by itself: below on a phone, beside the others on a wide window. It needs a line in `order.txt`, `src/pages/index.html` and `partials/primary-navigation.html`, a name in `SCENES` of `nav.js` with its picture in `media/menu/`, and its words in `ways.words()`. Without an entry in `KINDS` of `ways-scene.js` it stays a still picture.

## Checks

`scripts/qa/test_ways.py` (names, addresses, menus of all pages, the exact inverse), `tests/ways.spec.js` (taps, loading, stop button, layout, contrast), `check_design_parity.py` (`ways_problems`), and the older tests of the homepage order and of the menu.
