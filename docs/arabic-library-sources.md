# Arabic prayers and verses: what was taken off, and the Catholic text for each

For the native reader who approves the Arabic, and for whoever puts the words in afterwards.

**The owner's rule.** A prayer comes from a Maronite source first, then from another Catholic one. A verse of the
Bible stands only as a Catholic Bible prints it. No Arabic is written or translated here by us.

**What happened.** Twelve entries, the verse of the opening and the sentence that named the Douay-Rheims Bible were
taken off `/ar/prayer-library`. Four of the verses followed the Protestant Van Dyck Bible word for word, others were
translated from English, both under the name Douay-Rheims. One hymn was translated from a Protestant series. Prayers of
our own were called traditional. The old words are still in `locales/ar/prayer-library-master-copy.json`.
Three other pages lost their opening verse for the same reason: see "Verses on other Arabic pages" at the end.

**How one entry comes back.**

1. The reader confirms the text below, with its vowel signs, against the source named.
2. Its words and its source line go into `locales/ar/prayer-library-master-copy.json`.
3. Its name leaves `CARDS` in `scripts/i18n/arabic_library_sources.py` (the opening verse: `VERSE`).
4. The page is built again. The reader's decision and the wording read are recorded in `docs/seo/bot-log/`.

## The sources

| Short name | What it is | Where |
| --- | --- | --- |
| Lectionary | The readings of the Maronite Mass, on the site of the Maronite Patriarchate | <https://bkerki.org/> |
| Jesuit Bible | The Holy Bible in Arabic, Jesuit press, Beirut 1897, with the approval of the Church (3 November 1897). Printed page = picture number less 3 | <https://archive.org/details/AlKitabAlMoqadas> |
| Catechism | The Catechism of the Catholic Church in Arabic, at the Holy See | <https://www.vatican.va/archive/catechism_ar/index_ar.htm> |
| Compendium | The common prayers at the end of the Compendium of the Catechism, in Arabic, as printed by a Carmelite friar on the site of Kobayat | <https://www.kobayat.org/data/documents/spirituality/fra_ocd/catechisme/catechisme4.htm> |
| Sawt Abba | Prayers on the site of «صوت أبّا», a Catholic community that prays in the Maronite rite. It says that a Catholic priest has blessed the site; it shows no approval of the text itself | <https://www.sawtabba.com/pages/prieres/> |
| Pope Francis | General Audience of 21 March 2018, Arabic text of the Holy See | <https://www.vatican.va/content/francesco/ar/audiences/2018/documents/papa-francesco_20180321_udienza-generale.html> |

The verses of the Jesuit Bible were read from the pictures of its pages, without most vowel signs. The page of the
Compendium has slips of the keyboard; they are named below. Please compare that text with the printed Compendium.
Prayers from Sawt Abba are good Maronite use, but not a printed book: where the reader has the printed one, the book wins.

## Taken off: the text to put in

### The verse of the opening (James 5:16, second half)

> ما أعظم قوّة صلاة البارّ الفعّالة

Jesuit Bible, page 500 (picture 503).

### `p-st-ephrem`, Lenten Prayer of Saint Ephrem

No Catholic Arabic print of this prayer was found on the internet. It belongs to Lent in the Byzantine rite, so a prayer
book of the Melkite Greek Catholic Church should have it. Until one is named, the entry stays off. Another prayer, which
Sawt Abba gives as «صلاة من كلمات القدّيس أفرام السريانيّ» at the end of its novena, could stand here under its own title:

> أيّها الربُّ يسوع، دَرِّبْني على التأمّل والتطلُّع بحيثُ أنّ نظري لا يكفُّ عن اكتشافِكَ على الدوام. أبعِدْ عن حياتي كلَّ ما هو تظاهر وتصنُّع أخدعُ به الآخرين، واجعلْني أعيشُ من أجلكَ فقط. آمين.

Sawt Abba, <https://www.sawtabba.com/pages/prieres/neuvaines/saintephrem.html>.

### `p-ephrem-hymn`, From the Hymns of Saint Ephrem

The English page quotes Hymn 49 as Pope Benedict XVI read it on 28 November 2007. The Holy See has no Arabic text of
that audience. A Maronite or Catholic print of the hymn in Arabic is needed. Until then the entry stays off.

### `p-morning-offering`, Maronite Prayer of Offering

The English page has the prayer of the elevation from the Maronite Mass. The Arabic stands in the printed Book of the
Mass of the Maronite Church. It was not found on the internet. The reader copies it from the book and names the page.
Until then this offering of the day can stand here, «تقدمة النهار للقلب الإلهيّ»:

> يا قلب يسوع إلهي، إنّي أقدّم لك بواسطة قلب مريم الطاهر، صلواتي وأعمالي وأوجاعي، في هذا النهار، وفاءً عن خطاياي، ولجميع نيّات قلبك الأقدس. آمين.

Sawt Abba, <https://www.sawtabba.com/pages/prieres/prieressupplementaires/consecrationaucoeursacredejesus.html>.

### `p-healing`, For Healing

The English page has the opening of the Maronite prayer over a sick person. The Arabic stands in the printed rite of
anointing. It was not found on the internet. Until then this verse can stand alone (James 5:14-15):

> هل فيكم مريض فليدعُ كهنة الكنيسة وليصلّوا عليه ويمسحوه بالزيت باسم الرب. فإنّ صلاة الإيمان تخلّص المريض

Jesuit Bible, page 500 (picture 503). The verse goes on there.

### `p-anxiety`, In Anxiety (Philippians 4:6-7)

> لا تهتمّوا البتّة بل في كل شيء فلتكن طلباتكم معلومة لدى الله بالصلاة والتضرّع مع الشكر. وليحفظ سلام الله الذي يفوق كل فهم قلوبكم وبصائركم في يسوع المسيح

Jesuit Bible, page 487 (picture 490).

### `p-grief`, In Grief (Psalm 33:19 and the prayer for the dead)

> الرب قريب من منكسري القلوب ويخلّص منسحقي الأرواح

Jesuit Bible, page 228 (picture 231).

> الراحة الأبدية أعطهم يا رب / ونورك الأزلي فليضئ لهم / فلتسترح نفوس الموتى المؤمنين / برحمة الله والسلام. آمين

Sawt Abba, <https://www.sawtabba.com/pages/prieres/litanies/toussaints.html>.

The Maronite rite of incense for the dead has the same verses for one person («الراحة الدائمة أعطه(ها) يا رب»). It is
signed by the Patriarchal Commission for the Liturgy:
<https://www.sawtabba.com/pages/prieres/prieresspecifiques/prierepourlesdefunts1.html>. The Compendium has «الراحة
الدائمة أعطهم، يا رب. والنور الأبدي فليُضئ لهم […] ليستريحوا بالسلامة. آمين».

### `p-gratitude`, In Gratitude (Psalm 117:1)

> اعترفوا للرب لأنه صالح لأن إلى الأبد رحمته

Jesuit Bible, page 244 (picture 247). The English entry closes with the Grace after Meals. In Arabic:

> نشكرُك، يا من أشبعنا من خيراته، ونسألك أن تُشركنا في وليمتك السماويّة. آمين.

Sawt Abba, <https://www.sawtabba.com/pages/prieres/prieressupplementaires/priereapreslerepas.html>.

### `p-advent`, Advent (Apocalypse 22:20 and Isaias 45:8)

> آمين تعال أيها الرب يسوع

Jesuit Bible, page 512 (picture 515).

> أُقطري أيتها السماوات من فوق ولتمطر الغيوم الصدّيق. لتنفتح الأرض ولتثمر الخلاص ولتنبت البرّ

Jesuit Bible, page 301 (picture 304).

### `p-lent`, The Great Lent (Psalm 50:3)

> ارحمني يا الله بحسب رحمتك وبحسب كثرة رأفتك امحُ معاصيّ

Jesuit Bible, page 232 (picture 235). The entry also points to the prayer of Saint Ephrem, which is off.

### `p-christmas`, Christmas (Luke 2:14)

The Maronite Church reads at Christmas:

> أَلمَجْدُ للهِ في العُلَى، وعَلى الأَرْضِ السَّلام، والرَّجَاءُ الصَّالِحُ لِبَني البَشَر

Lectionary, the Birth of the Lord Jesus (Luke 2:1-20). This is the first choice. The Jesuit Bible, page 428 (picture
431), has «المجد لله في العلى وعلى الأرض السلام للناس الذين بهم المسرّة».

### `p-psalm-22`, Psalm 22

> الرب راعيّ فلا يعوزني شيء. في مراعٍ خصيبة يُقيلني ومياه الراحة يوردني. يردّ نفسي ويهديني إلى سبل البر من أجل اسمه. إني ولو سلكتُ في وادي ظلال الموت لا أخاف سوءًا لأنك معي. عصاك وعكازك هما يعزّيانني. تهيّئ أمامي مائدة تجاه مضايقيّ وقد مسحتَ رأسي بالدهن وكأسي مُرويّة. الجودة والرحمة تتبعانني جميع أيام حياتي وسكناي في بيت الرب طول الأيام

Jesuit Bible, page 226 (picture 229).

### `p-beatitudes`, The Beatitudes (Matthew 5:3-5)

> طوبى للمساكين بالروح فإن لهم ملكوت السماوات. طوبى للودعاء فإنهم يرثون الأرض. طوبى للحزان فإنهم يعزّون

Jesuit Bible, page 407 (picture 410). The Catechism, no. 1716, has the same with «طوبى للحزانى، فإنهم يُعزّون».

## Still on the page: compared with a Catholic print

The words of these entries were not changed. The first three are proven word for word. Of the others the prayer itself is
Catholic, but the Arabic on our page is a translation of our own. The reader decides between it and the text named here.

| Entry | Result | The Catholic text |
| --- | --- | --- |
| `p-hail-mary` | **Same words** as the Compendium and Sawt Abba | nothing to do; name the source |
| `p-our-father` | **Same words** as Sawt Abba, which adds «لأن لك الملك والقوة والمجد إلى أبد الآبدين» before the Amen | nothing to do; name the source, <https://www.sawtabba.com/pages/prieres/prieresprincipales/notrepere.html> |
| `p-glory-be` | **Same words** as Sawt Abba | nothing to do; name the source, <https://www.sawtabba.com/pages/prieres/prieresprincipales/gloire.html> |
| `p-before-communion` | Differs at the end | Pope Francis: «يا ربّ، لستُ مستحقًّا أن تدخل تحت سقفي، لكن قلْ كلمة واحدة فتبرأ نفسي» |
| `p-anima-christi` | Another translation | Compendium: «يا روحَ المسيح قدّسيني. يا جسدَ المسيح خلّصني. يا دمَ المسيح أسكِرني. يا ماءَ جنب المسيح إغسلني. يا آلام المسيح قوّيني. يا يسوعُ الصالح إستجيب لي. وفي جراحاتك أخفِني. ولا تدعني أنفصلُ عنك. ومن العدوِّ الخبيث احمني. وفي ساعة موتي ادعُني. ومُرني بأن آتي إليك، لكي أمدحك مع قدّيسيك إلى أبد الآبدين. آمين» |
| `p-memorare` | Another translation | Compendium: «أُذكُري، يا مريمُ العذراء الحنون، أنه لم يُسمع قط أنّ أحداً التجأ إلى حمايتِك وطلب معونتَك وعاد مخذولاً …». Two slips there: «ترزلي» for «ترذلي» and «اقتليها» for «اقبليها» |
| `p-holy-spirit` | Another translation | Catechism no. 2671: «هلم أيها الروح القدس، واملأ قلوب المؤمنين بك، وأشعل فيهم نار محبتك». Compendium: «أرسل روحك فيُخلقوا. وتجدّد وجهَ الأرض. لنصلِّ: اللهم يا مَن أرشدتَ قلوب المؤمنين بضياء الروح القدس، أعطنا بهذا الروح عينه أن نتلذّذ بالأمور الصالحة وأن نتمتع دائماً بتعزيته. بربنا يسوع المسيح. آمين» |
| `p-contrition` | Another prayer | Sawt Abba: «يا ربّي وإلهي، أنا نادم من كل قلبي، على جميع خطاياي، لأني بالخطيئة خسرت نفسي والخيرات الأبدية، واستحققت العذابات الجهنمية. وبالأكثَر أنا نادم، لأنّي أغظتك وأهنتك، أنت يا ربّي وإلهي المستحق كل كرامة ومحبة. ولِهذا السَبَب أبغض الخطيئة فوق كل شرّ. وأُريد بنعمتك أن أموت، قبل أن أُغيظك فيما بعد. وأقصد أن أهرب من كل سبب خطيئة. وأن أفي، بقَدر استطاعتي، عن الخطايا التي فعلتها. آمين.» <https://www.sawtabba.com/pages/prieres/prieresprincipales/actedecontrition.html>. The act in the Compendium is a third one, said before Communion |
| `p-st-michael` | Another translation | Sawt Abba: «يا مار ميخائيل، رئيس الملائكة، دافع عنّا في المعارك، كن عوننا ضد شرّ الشيطان ومكامنه، وليفرض الله عليه سلطانه. نضرع إليك بذلك. وأنت يا قائد القوّات السماويّة، إدفع إلى جهنّم، بقوّة الله، الشيطان وسائر الأرواح الشريرة التي تجوب العالم لإهلاك النفوس. آمين.» <https://www.sawtabba.com/pages/prieres/prieressupplementaires/prieredeprotectionsaintmichel.html> |
| `p-trisagion` | Not found on the internet in Arabic | the printed Book of the Mass. The English page now takes its Syriac line from the Maronite marriage book of the Eparchy of Saint Maron, page 13; the Arabic line should follow the same words |
| `p-feast-charbel`, `p-after-communion`, `p-before-confession` | They hold no prayer of their own. They point to other entries | nothing to do |

## Verses on other Arabic pages

Read from the pictures of the Jesuit Bible, with the vowel signs that it prints. The page is the printed one.

### Taken off

The words followed the Protestant Van Dyck Bible, under the name Douay-Rheims. A comment stands where the verse was.

| Page | Verse | The Catholic text | Jesuit Bible |
| --- | --- | --- | --- |
| `/ar/gallery` | Psalm 26:4 | وَاحِدَةً سَأَلْتُ ٱلرَّبَّ وَإِيَّاهَا أَلْتَمِسُ أَنْ أُقِيمَ بِبَيْتِ ٱلرَّبِّ جَمِيعَ أَيَّامِ حَيَاتِي لِكَيْ أُعَايِنَ نَعِيمَ ٱلرَّبِّ وَأَتَأَمَّلَ فِي هَيْكَلِهِ | page 227 (picture 230) |
| `/ar/saints` | Hebrews 12:1 | فَنَحْنُ أَيْضًا إِذْ يُحْدِقُ بِنَا مِثْلُ هٰذَا ٱلسَّحَابِ مِنَ ٱلشُّهُودِ فَلْنُلْقِ عَنَّا كُلَّ ثِقَلٍ وَمَا يَشْتَمِلُ عَلَيْنَا مِنَ ٱلْخَطِيئَةِ وَلْنُسَابِقْ بِٱلصَّبْرِ فِي ٱلْجِهَادِ ٱلَّذِي أَمَامَنَا | page 498 (picture 501) |
| `/ar/miracles/` | Psalm 76:15 | أَنْتَ ٱلْإِلٰهُ ٱلصَّانِعُ ٱلْمُعْجِزَاتِ وَقَدْ أَعْلَمْتَ ٱلشُّعُوبَ بِعِزَّتِكَ | page 236 (picture 239) |

How a verse comes back: the approved words go into `locales/ar/gallery-master-copy.json` or
`locales/ar/saints-master-copy.json`, and the entry under `notes` of that page leaves `scripts/i18n/page_repairs.json`.
`/ar/miracles/` is written by hand: the figure goes back in the place of the comment. Take the page off the list in
`scripts/qa/test_catholic_sources.py`.

### Still on the page: a translation of our own

| Page | Verse | The Catholic text | Print |
| --- | --- | --- | --- |
| `/ar/`, `/ar/testimonies` | Apocalypse 12:11, first part | وَقَدْ غَلَبُوهُ بِدَمِ ٱلْحَمَلِ وَبِكَلِمَةِ شَهَادَتِهِمْ | page 509 (picture 512) |
| `/ar/all-saints` | Apocalypse 7:9 | بِجَمْعٍ كَثِيرٍ لَا يَسْتَطِيعُ أَحَدٌ أَنْ يُحْصِيَهُ مِنْ كُلِّ أُمَّةٍ وَقَبِيلَةٍ وَشَعْبٍ وَلِسَانٍ وَاقِفُونَ أَمَامَ ٱلْعَرْشِ | page 508 (picture 511) |
| | 2 Maccabees 12:46 | وَلِهٰذَا قَدَّمَ ٱلْكَفَّارَةَ عَنِ ٱلْمَوْتَى لِيُحَلُّوا مِنَ ٱلْخَطِيئَةِ | page 403 (picture 406) |
| | 1 Corinthians 3:15 | وَلٰكِنْ كَمَا يَخْلُصُ مَنْ يَمُرُّ فِي ٱلنَّارِ | page 473 (picture 476) |
| | Catechism, no. 2683 | إنهم يُعاينون الله، ويسبحونه ولا ينقطعون عن الاهتمام بمَن تركوهم على الأرض | the Arabic Catechism at the Holy See |

`/ar/pilgrimage` names the Catholic translation of Dar el-Machreq for Psalm 121:1. That print was not found on the
internet: the reader compares the words with the book.
