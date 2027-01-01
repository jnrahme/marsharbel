"""What has no Catholic or Maronite source in Arabic stays off the Arabic prayer library.

The owner's rule: a prayer or a verse on this site comes from a Catholic or Maronite source, and a verse stands as a
Catholic Bible prints it. These cards broke it. Their verses follow the Protestant Van Dyck Bible, or were translated
from English, under the name Douay-Rheims. The hymn was translated from a Protestant series. The rest are prayers of
our own that were called traditional, and one prayer whose Arabic wording names no source.

New Arabic words wait for a native reader (AGENTS.md, Editorial review). So this module only takes away: the cards, the
links to them and the words that point to them, a section that has no card left, the verse of the opening, and the words
that say the verses are from Douay-Rheims. The words stay in the catalog. docs/arabic-library-sources.md names the text
to put in for each card. When a reader has approved one, change it in locales/ar/prayer-library-master-copy.json and take
its name off this list.
"""
import re

FAMILY, LANG = 'prayer-library-master', 'ar'
CARDS = ('p-st-ephrem', 'p-ephrem-hymn', 'p-morning-offering',  # The Maronite and Syriac tradition
         'p-healing', 'p-anxiety', 'p-grief', 'p-gratitude',  # Prayers by need
         'p-advent', 'p-lent', 'p-christmas',  # By season
         'p-psalm-22', 'p-beatitudes')  # Scripture for prayer
CLAIM = ' أو كتاب مقدس مقتبس من ترجمة دواي-ريم العامة الملكية (مراجعة تشالونر)،'
# The card of the Hail Mary sent the reader to the entries of Scripture "below".
POINTER = '؛ ويُذكر منحها الرسمي الغفران تحت مداخل المزامير والكتاب المقدس أدناه'
VERSE = re.compile(r'<figure class="scripture-quote">(?:(?!</figure>)[\s\S])*</figure>\s*')
SECTION = re.compile(r'<section class="section">(?:(?!</section>)[\s\S])*</section>\s*')


def once(pattern, text, what):
    text, found = re.subn(pattern, '', text)
    if found != 1:
        raise ValueError(f'Arabic library: {what} is there {found} times')
    return text


def take_out(family, lang, text):
    """The finished page without these parts. Any other page passes unchanged."""
    if (family, lang) != (FAMILY, LANG):
        return text
    text = once(VERSE, text, 'the verse of the opening')
    text = once(re.escape(CLAIM), text, 'the sentence about Douay-Rheims')
    text = once(re.escape(POINTER), text, 'the pointer to the entries of Scripture')
    linked = set(re.findall(r'href="#([^"]+)"', text))
    for card in CARDS:
        text = once(rf'<article class="card prayer-card" id="{card}">(?:(?!</article>)[\s\S])*</article>\s*', text, card)
        if card in linked:
            text = once(rf'<a class="btn subtle" href="#{card}">[^<]*</a>\s*', text, f'the link to {card}')
    # A section of prayers without a prayer. Other sections have no such grid.
    text = SECTION.sub(lambda m: '' if re.search(r'<div class="[^"]*\bgrid\b[^"]*">\s*</div>', m[0]) else m[0], text)
    left = [name for name in CARDS if name in text]
    if left:
        raise ValueError(f'Arabic library: something still names {left}')
    return text
