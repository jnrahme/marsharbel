# Sources of the angel prayers in eleven languages

The page [Praying with the Angels](../src/pages/angel-prayers.html) and its ten translations live in `locales/<language>/angel-prayers-master-copy.json`, bound by `locales/en/angel-prayers-master-bindings.json`. Every verse was compared with its source on 2026-12-29, twice. The numbers are those of the edition; the page adds the modern number where it differs.

## The six Psalm passages

| Language | Edition | Read at |
| --- | --- | --- |
| English | Douay-Rheims | drbo.org |
| French | Jean-Baptiste Glaire, revised by Fulcran Vigouroux | [fr.wikisource.org](https://fr.wikisource.org/wiki/La_sainte_Bible_selon_la_Vulgate_(J.-B._Glaire)/Psaumes) |
| Spanish | Félix Torres Amat, volume VII, Paris 1836. Spelling updated (á, tí, pié, componeis, al rededor), words unchanged | [archive.org](https://archive.org/details/lasagradabiblian08torr), pages 29 (Psalm 8), 78 (33), 204 (90), 224 (102), 295 (137), 313 (148) |
| Portuguese | António Pereira de Figueiredo, London 1866. Spelling updated (ceos, estrellas, Elles, he, d'elle), words unchanged | [archive.org](https://archive.org/details/bibliasagradacon00figu), pages 557 (8), 570 (33), 602 (90), 607 (102), 626 (137), 631 (148) |
| Italian | Antonio Martini, Passigli 1835, as printed. Martini counts some verses one lower | [archive.org](https://archive.org/details/bub_gb_yJ6_d5wInFoC), pages 94 (8), 130 (33), 212 (90), 224 (102), 268 (137), 278 (148) of the Psalms |
| German | Allioli-Arndt 1914, in the present spelling of the edition at K-Bibel; numbers of notes left out | [k-bibel.de](https://k-bibel.de/ARN/Psalm90), the same with 8, 33, 102, 137, 148 |
| Polish | Jakub Wujek, edition of 1923, as printed | [pl.wikisource.org](https://pl.wikisource.org/wiki/Biblia_Wujka_(1923)/Księga_Psalmów_90), the same with 8, 33, 102, 137, 148 |
| Arabic | Bible of the Jesuits, Beirut 1897, with its vowel signs | [archive.org](https://archive.org/details/AlKitabAlMoqadas), pages 224 (8), 228 (33), 240 (90), 241 (102), 248 (137), 250 (148) |
| Hindi, Thai, Simplified Chinese | No Catholic Bible that is free to use was found. These are this site's own translations of the Douay-Rheims text, as for Revelation 12:11 on the homepages, and each source line says so | the English page |

An ellipsis marks a passage that ends or begins inside a sentence of its edition. Polish and French lines hold small words and signs with no-break spaces; the words are not touched.

## Prayer to the Guardian Angel

- English, French, Spanish, Portuguese, Italian, German: [Compendium of the Catechism](https://www.vatican.va/archive/ccc/index.htm) (vatican.va), the same words at Vatican News. Letter for letter: the Italian has no comma after "custode", the Portuguese ends with "Ámen".
- Polish: the wording the Polish bishops settled on in 2020, [Akta KEP 32](https://episkopat.pl/files/24.bkt/04/04/242488_HSZP_32_Akta_KEP_2020.pdf), page 105, no. 18, the same as in the Polish Compendium of the Catechism.
- Arabic: the wording that two Catholic sites publish, [sawtabba.com](https://www.sawtabba.com/pages/prieres/prieressupplementaires/prierepourlangegardien.html) and [fcdj.org](https://www.fcdj.org/ar/prier/post/salat-lel-malak-al-hares). It follows the Latin "Angele Dei".
- Hindi: [Vatican News in Hindi](https://www.vaticannews.va/hi/prayers/angel-of-god.html). Its words exactly, also "ईश्वर का भला दूत" and "उंजियाला", in the lines of the source.
- Simplified Chinese: [Vatican News in Chinese](https://www.vaticannews.va/zh/prayers/angel-of-god.html).
- Thai: no published wording of the Church was found, only forums. This is the site's own translation of the English text, and the source line says so.

## Prayer to Saint Michael

- French, Spanish, Portuguese, Italian, German: Vatican News (letter for letter, also "satana" in the Italian; [French](https://www.vaticannews.va/fr/priere/saint-michel-archange.html), [Spanish](https://www.vaticannews.va/es/oraciones/san-miguel-arcangel.html), [Portuguese](https://www.vaticannews.va/pt/oracoes/sao-miguel-arcanjo.html), [Italian](https://www.vaticannews.va/it/preghiere/san-michele-arcangelo.html), [German](https://www.vaticannews.va/de/gebete/heiliger-erzengel-michael.html)).
- Polish: the traditional wording, [pl.wikipedia.org](https://pl.wikipedia.org/wiki/Modlitwa_do_św._Michała_Archanioła).
- Arabic: the wording this site publishes at `/ar/prayer-library`, with the vowel signs of one word put right (لِيَزجُرْهُ).
- Simplified Chinese: the wording published by the [Catholic Diocese of Hong Kong](https://dpcmf.catholic.org.hk/2025/05/22/shengmieerzonglingtianshidaoci/), in simplified characters (牠 becomes 它, 亞孟 becomes 亚孟), with the commas of the source. One misprint is put right, 遣責 for 譴責 (谴责), and the source line on the page says so.
- English: the traditional wording that this site publishes in its prayer library. The [worship aid of Saint Elizabeth Ann Seton Parish](https://stelizabethseton.org/wp-content/uploads/2024/06/SES-Worship-AID-B12OT.pdf), page 12, prints the same words with other punctuation. No single official English edition was found.
- Hindi, Thai: no published wording of the Church was found. These are the site's own translations of the English text, and the source lines say so.

The prayer was added in 1886 to the prayers after Low Mass that Leo XIII had ordered in 1884.

## Arabic and German wait

New Arabic and German wording needs the approval of a native reader before publication (`AGENTS.md`, "Editorial review"). No such review of this page has taken place yet, so both pages are not built, not linked and not listed. Their catalogs are complete and stand in `locales/ar` and `locales/de`; `.htaccess` keeps them off the site. The Hindi, Thai and Chinese translations have not been read by a native speaker either.

When the words are approved:

1. Record who read them and when, here and in the pull request.
2. Name the routes `/ar/angel-prayers` and `/de/mit-den-engeln-beten` in `locales/registry.json` (`angel-prayers-master`), in `scripts/i18n/angel_registry_continuation.py`, in `config/locale-mirror-policy.json` (as for the French page), and in `src/pages/angel-prayers.html` (`hreflang` and `og:locale:alternate`). Take `ar` and `de` out of the expected gaps in `scripts/qa/test_static_language_fallback.py`.
3. Delete `scripts/i18n/angel_library_section.py` and its five uses, bind the English library anew (`python3 scripts/i18n/make_bindings.py prayer-library.html prayer-library-master prayer-library`) and give `locales/ar/prayer-library-master-copy.json` these words:

```json
{
  "prayer-library.main-p-st-michael-saint-michael-the-archangel-defend-us": "يا ميخائيل رئيس الملائكة، دافِعْ عنا في المعركة؛ وكُن لنا حماية من شرور الشيطان ومكائده. لِيَزجُرْهُ الله، نلتمس ذلك بتواضع؛ وأنتَ يا رئيس الجند السماوي، بقوة الله، اطرحْ في الجحيم الشيطان وسائر الأرواح الشريرة التي تجوب العالم لتهلكة النفوس. آمين.",
  "prayer-library.main-prayer-finder-grid-prayer-page-21": "صفحة صلاة",
  "prayer-library.main-prayer-finder-grid-praying-with-the-angels": "الصلاة مع الملائكة",
  "prayer-library.main-prayer-finder-grid-six-passages-of-the-psalms": "ستّة مقاطع من المزامير، وصلاة الملاك الحارس، وصلاة القديس ميخائيل، أمام صورة حيّة.",
  "prayer-library.main-p-st-michael-img-alt-brown-sandals-and-a-green": "قدم واحدة في صندل بنّي سميك على أرض القمر الرماديّة، وفوقها طرف ثوب من الحرير الأخضر",
  "prayer-library.main-p-st-michael-pray-it-with-the-psalms": "صلِّها مع مزامير الملائكة"
}
```

4. Delete the rule for the two catalogs in `.htaccess`, take `prayer-library.html` out of `values` in `locales/en/angel-prayers-copy.json`, run `python3 scripts/i18n/make_bindings.py angel-prayers.html angel-prayers-master angel-prayers`, `npm run i18n:build`, `python3 scripts/build-same-page-control.py`, the sitemaps and the search index.
