"""The card and the link of Praying with the Angels in the English prayer library. The Arabic library stays on the bytes before them.

New Arabic wording waits for a native reader (AGENTS.md, Editorial review). The card and the link are one unit: strip removes both,
byte for byte as they are pinned here, or fails closed. When the Arabic words are approved: docs/angel-prayers-sources.md,
"Arabic and German wait".
"""
import hashlib
import re

PATH = 'prayer-library.html'
PARTS = (
    re.compile(rb'        <article class="card update prayer-finder-card" data-keywords="angel angels [^"]*">\n(?:(?!</article>).)*?href="\./angel-prayers"(?:(?!</article>).)*</article>\n', re.S),
    re.compile(rb'          <div class="cta-row"><a href="\./angel-prayers"(?:(?!</div>).)*</div>\n', re.S),
)
# The two parts exactly as they stand in the page. Whoever changes a word of them renews these pins; nothing else can hide in them.
PINS = (
    '6bde768002e65864d3d4d80a93fc26c8d08708511ee4708b7b61cafbdf0e6b75',
    '650e93a2230aafd5446f8701eb9b71fe3505782cab35e14160486474d2685724',
)


def strip(path, raw):
    if path != PATH:
        return raw
    from i18n.ways import strip as without_ways  # The line in the menu and the door under the mountain lead to the same page. They come off first.
    raw = without_ways(raw)
    found = [len(part.findall(raw)) for part in PARTS]
    if found == [0, 0] and b'angel-prayers' not in raw:
        return raw
    if found != [1, 1]:
        raise ValueError('Angel prayers in the library: partial or duplicated delta')
    for part, pin in zip(PARTS, PINS):
        if hashlib.sha256(part.findall(raw)[0]).hexdigest() != pin:
            raise ValueError('Angel prayers in the library: the card or the link is not the pinned one')
        raw = part.sub(b'', raw)
    if b'angel-prayers' in raw:
        raise ValueError('Angel prayers in the library: another mention remains')
    return raw
