# The ways to the mountain of prayer and to the angel

The owner could not find his own pages. Since December 30, 2026 the library of prayer (`/prayer-library`, the mountain with its caves) and Praying with the Angels (`/angel-prayers`) have one name, one picture and one address everywhere.

| Where | What | Written in |
| --- | --- | --- |
| Homepage, all twelve languages, directly under the opening (`#places-of-prayer`) | two large doors, the whole picture is the link | `src/pages/index.html`, `scripts/i18n/home_plans/order.txt`, `home_order.py`, `home_mirror.py` |
| Foot of the homepage | both names | the same files |
| Menu, list "Prayer" | the first line is the library, the second the angels, then the search for a prayer | English: `partials/primary-navigation.html`; all others: `scripts/i18n/ways.py` |
| Menu on a phone and on a computer | both with their picture: on a phone two taps from any page, on a computer under the pages of the chosen place, in low windows too. Only a list that needs the room takes it, measured each time the place or the window changes: Media in most windows, Prayer, which names both first, in low ones | `nav.js` (`SCENES`), `styles.css` (`.sc-menu-door`), `media/menu/` |
| Library, under the mountain and before the finder; `/saint-charbel-prayers`, `/en/prayers` and `/ar/prayers`, under their entrance | the door to the angel | `src/pages/prayer-library.html`; all others: `ENTRANCES` in `ways.py` |
| The libraries of eight other languages, under their entrance | two low doors: the mountain, in English, and the angel | `pair()` in `ways.py` |
| `/daily-prayer`, under its entrance | both doors | `src/pages/daily-prayer.html` |
| The twelve prayers of the caves, in every language that has them | one way back, above the first words | `src/pages`; all others: `ways.py` |

## Names, addresses, languages

- `ways.words()` is the one place for names and addresses. The library is called as in the menu of the homepage, the other place as on its own page. There are no new translations.
- Eight languages have the page of the angels. In Arabic, German and Russian the way leads to the English page, keeps its English name (`lang="en"` on the words, never on the link: that would be a choice of language) and carries the usual note. When a language gets its page (`renderLocales` of `angel-prayers-master` in `locales/registry.json`), name, address and note change by themselves with the next build.
- In German, Spanish, French, Italian, Polish, Portuguese and Russian the page of prayers is the library. The word "Prayer" and the first line of the menu lead there and no longer say "in English". The English mountain is still one line further down: "Find a prayer by intention". Hindi, Thai and Chinese have no library of their own yet.
- A picture on a door is a promise. The door of the homepage shows the mountain, but the libraries of Arabic and these seven languages have none. So the first thing below their entrance is a door to the English one, with the same picture and the note that it is in English, beside the door to the angel.
- Most translated pages are sealed by hashes. `ways.finish()` is the last step of every page, `ways.strip()` takes exactly this off again before a seal is compared: `store_nav.strip` for the English masters, `page_repairs.restore` and `mirror_structure.check_pair` for the translations. A line that differs in one byte stays on the page and fails the seal.

## The moving pictures of the homepage

- `home-ways.js` (less than 1 KB) watches the doors. The scene, `ways-scene.js`, is loaded after the page has loaded, when somebody has begun to move and a door is at most one window away: whoever only looks at the opening pays nothing for it (unless a door already stands in the first window). It is never loaded with less motion, after a stop on another page, with Save-Data, forced colors or a slow line. Before that, and without WebGL2, the doors show a finished picture (`media/ways/`), so nothing is missing and nothing changes its place.
- The finger leads: as the door comes up, evening falls, one cave after another gets its lamp, the well fills with light, and three monks go to their caves. The robe of the angel swings with the scroll and wakes in the light of the Moon. The well stays empty: a visitor meets Saint Charbel only after a prayer.
- `window.scMotion` holds everything. In a hidden tab, off the screen and after 45 seconds without a visitor the pictures rest. A lost graphics card leaves the finished picture.
- On a phone that is too slow the pictures get fewer points. That is decided by the mean time of fourteen pictures, of which none counts more than 60 ms, so one hitch of the page changes nothing. A phone that was only busy gets the fine picture back after some seconds, also when it became quiet slowly and while its owner only looks; where that was too early it is asked more rarely (`judge` in `ways-scene.js`).
- A stopped or resting picture is drawn once more when its door changes its shape: whoever turns the phone never sees it pulled apart (`keep`).
- The canvas never takes a tap (`pointer-events: none`).
- How the pictures were made: `tools/ways` of the working folder, from `prayer-scene.js` and from the approved pictures of the angel page. Rights: `docs/seo/photo-rights-registry.md`.

## Large letters and long names

A name in a door is never torn apart. The letters grow with the settings of the reader (`--letters`) as far as the longest word of the language has room in the door: `--long` says how wide that word is, counted in its own letters (`Gebetsbibliothek` needs 7, all others 5.4). Before a word breaks, the arrow goes below, then the doors stand one below the other. A new language with a longer word needs its own `--long`. The test looks for a word on two lines, in every language, up to letters of 200 percent. Being inside the door is not enough: a torn word is inside, too.

## The door of the libraries

It lies, and his foot stands beside the name (`media/ways/angel-wide.*`). On a phone it is low, 130 to 190 px: the mountain keeps its rule that the first prayer of the finder ends within two windows (`tests/prayer-mountain.spec.js`, and with the windows that real phones leave `tests/ways.spec.js`). For that the finder is compact on every phone, up to 480 px (`prayer-valley.css`). In windows lower than 650 px the door is one line with his foot at its end, and lower than 700 px while the verse of the mountain is open (`[data-well]`), which takes some of the room. Both forms count with the small height of the window (`svh`), so nothing changes when the bars of a browser come and go. Under the mountain, in windows lower than 540 px, there is no room for it: there the list of the finder and the menu lead to the angels.

The pair of the other libraries takes its own height and 20 px of air from the way to their first prayer, nothing else: 175 to 220 px on a phone, 231 in Russian on the narrowest one (in German the doors stand one below the other there). The rule of the two windows belongs to the mountain: in Arabic the first prayer begins at two windows, because the entrance is long there.

From 600 px on, the name of the lying door stands on two lines and the arrow beside the sandal; of the pair the picture stands above the names, so the well and his toes are seen. A link into the finder (`#find-a-prayer`) moves the doors above it out of the window: it shows the heading, not the lower half of a picture.

## Known and left

- On the smallest iPhone (375 x 553) the way back of the longest title, the prayer for depression, stands just below the first window. The opening of a prayer keeps the whole cross below its title; that comes first.
- On a slow line the pictures of the two arches of `/daily-prayer` load together with its main picture and make it about 0.2 s later on the test server. They ask for a low priority; measure again on the real server before changing the files.

## A third door

The section wraps, so a third `<a class="way-door">` finds its place by itself: below on a phone, beside the others on a wide window. It needs a line in `order.txt`, `src/pages/index.html` and `partials/primary-navigation.html`, a name in `SCENES` of `nav.js` with its picture in `media/menu/`, and its words in `ways.words()`. Without an entry in `KINDS` of `ways-scene.js` it stays a still picture.

## Checks

`scripts/qa/test_ways.py` (names, addresses, menus of all pages, the exact inverse), `tests/ways.spec.js` (where the doors stand and lead, layout, contrast), `tests/ways-live.spec.js` (loading, stop button, still pictures; `SOFT_CARD=1` tries on a Mac how the build server draws them without a graphics card), `check_design_parity.py` (`ways_problems`), and the older tests of the homepage order and of the menu.
