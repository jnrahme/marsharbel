"""The card and the link of Praying with the Angels in the English prayer library. The Arabic library stays on the bytes before them.

New Arabic wording waits for a native reader (AGENTS.md, Editorial review). The card and the link are one unit: strip removes both
or fails closed. When the Arabic words are approved, delete this module and its four uses and bind the new English words instead;
the branch feature/angel-page-ten-languages holds that state.
"""
import re

PATH = 'prayer-library.html'
PARTS = (
    re.compile(rb'        <article class="card update prayer-finder-card" data-keywords="angel angels [^"]*">\n(?:(?!</article>).)*?href="\./angel-prayers"(?:(?!</article>).)*</article>\n', re.S),
    re.compile(rb'          <div class="cta-row"><a href="\./angel-prayers"(?:(?!</div>).)*</div>\n', re.S),
)


def strip(path, raw):
    if path != PATH:
        return raw
    found = [len(part.findall(raw)) for part in PARTS]
    if found == [0, 0] and b'angel-prayers' not in raw:
        return raw
    if found != [1, 1]:
        raise ValueError('Angel prayers in the library: partial or duplicated delta')
    for part in PARTS:
        raw = part.sub(b'', raw)
    if b'angel-prayers' in raw:
        raise ValueError('Angel prayers in the library: another mention remains')
    return raw
