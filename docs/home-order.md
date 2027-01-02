# The homepage and its order

The twelve homepages have one order. It was approved by Joey on December 25, 2026.

1. Heaven: title, one sentence, two buttons. Directly under it, since December 30, the doors to the mountain of prayer and to the angel (`#places-of-prayer`, [home-doors.md](home-doors.md)). 2. Meet him (`#start-here`). 3. Why people pray to him (`#why-people-pray`).
4. The candle (`#monthly-prayer`). 5. The snow (`.home-travel`). 6. Today (`#today`): the saint, then "Made For Your Home" with the Rosary. 7. Watch and listen (`#watch-and-listen`): the story for children, then the latest film.
8. Letters (`#letters`). 9. The library (`#library`): five folded windows with its links, gallery, medal, news, `#key-facts`, `#life-in-brief`, `#questions`, `#sources`, languages, follow. 10. The footer with the real date of the last change.

## Where it is written

- English: `src/pages/index.html`, built by `scripts/build-pages.mjs`.
- The order itself: `scripts/i18n/home_plans/order.txt`. The old order: `before.txt`. English parts that left: `left.txt`.
- `scripts/i18n/home_order.py` moves a page between the two orders. The pins and all older proofs read the old order (`restore`), the other eleven pages are written in the new one (`arrange`).
- To move a part, change `order.txt` and `src/pages/index.html` in the same commit. Commit before you build: the proofs compare the plans with the last commit.
- Whole sentences with links are one message each: `See {place}Bekaa Kafra{/place}.`
- Every link opens the page of the reader's own language where one is published: `twin_routes` in `scripts/i18n/page_mirror.py` reads `locales/registry.json`. The button under the Letter says so where its form is English.
- A link that opens an English page carries a sign, set by `scripts/i18n/english_links.py`: "EN" behind the words in rows, lines of news and sentences, the written note "(Englisch)" on buttons, cards and links on a line of their own. Nobody writes a note into the words of a row. The sign leaves by itself when the page is published in the language. Words: `locales/<language>/english-sign.json`. `EnglishPages` in `scripts/qa/test_home_order.py` compares every link with the table. All other translated pages get the same signs at the end of the build (`sign()`); most of them are sealed, so `unsign()` takes the signs off again before a seal is compared.
- The two labels under the saint card stand in `locales/<language>/saint-review-labels.json`.
- `scripts/i18n/last_change.py` sets the date at the foot. Nobody writes it by hand.
- Saint of the Day finds its place by `data-saint-place`. News keeps one lead and three lines; older rows fold under "Earlier news" with their dates, newest first (`scripts/build_news_desk.py`). `data-order` on the fold keeps the order of the news desk; `restore` and the news seed read it.
- The windows of the library: pictures in `media/library/`, looks between `library:start` and `library:end` in `styles.css`, one open at a time by `home-folds.js`. They count their columns in letters: five in a row, three and two, two and two and one, one by one. A pressed window stays where it is; then the page moves so far that its links can be read, and with very large letters the name leads, not the picture. A wide window gets the wide picture, also when only the letters made it wide. Their lights move only where the visitor can stop them. `tests/home-windows.spec.js` measures every form.
- `scripts/qa/compare_home_order.py <commit>` compares the twelve pages with an older commit and asks a reason for every difference.

## Translating what is still English

1. `python3 scripts/i18n/home_words.py list fr > words.json` shows every message that is still English.
2. Write a file `{"message id": "translation"}`. Keep the names in braces; they are the links. Move them where the sentence needs them.
3. `python3 scripts/i18n/home_words.py put fr fr.json` checks the braces and writes `locales/fr/home-copy.json`.
4. Commit. Then `python3 scripts/build-international.py`, commit again, and once more with `--check`.
5. `node scripts/build-search-index.mjs`, then the checks of `AGENTS.md`. Look at the page on a phone and a computer.
