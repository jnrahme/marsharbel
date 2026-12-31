# 2026-12-31: prayers and verses from Catholic sources

The owner's rule of this day: every prayer and every Bible passage comes from a Catholic or Maronite source. A new check (`scripts/qa/test_catholic_sources.py`) reads every page of all twelve languages and fails when one names a Protestant Bible or prayer book, or prints one of the old lines.

- `/st-john-chrysostom-prayer`, `/massabki-brothers-prayer` and `/st-augustine-of-hippo-prayer`: the prayers now follow the Ukrainian Catholic liturgy, the Compendium of the Catechism, the Catechism and Benedict XVI. Before, they had the wording of Anglican books. Two of these prayers have new titles. Their entries in `api/v1/prayers.en.json` keep their ids, and so does the prayer of offering in the prayer library.
- `/all-saints-and-all-souls` and `/st-augustine-of-hippo`: one verse each from the Douay-Rheims Bible.
- `/ru/saint-charbel-hermitage`: one verse from the Catholic edition of Brussels, 1973.
- `/pl/modlitwa-z-aniolami`, `/pt/rezar-com-os-anjos`, `/hi/angel-prayers`, `/th/angel-prayers`, `/zh-Hans/angel-prayers`: six psalm passages from a Catholic Bible in each language.
- `/ar/prayer-library`: twelve entries wait for a native reader and are not shown. `docs/arabic-library-sources.md` names a Catholic text for each.
- `/ar/gallery`, `/ar/saints`, `/ar/miracles/`: the opening verse is not shown until its wording follows a Catholic Bible.
- Sources and reasons: `docs/catholic-sources.md`.
