"""Thai headings never break inside a word of locales/th/keep-together.json.

Thai has no spaces between its words. A browser looks them up in a dictionary of its own, and that dictionary cuts
นักบุญ (saint) and many names in two, so a narrow heading ends its line in the middle of a word. The last step of the
build puts the words of the list into <thai-word>, and styles.css gives this element "white-space: nowrap".

The text stays letter by letter as it is. Invisible characters would travel along when somebody copies a name, and
a <wbr> puts a space into the name that a screen reader gets. plain() takes the elements off again, for the seals. The
builder of the search index does the same.

"words" are up to four and a half letters wide and have room everywhere, also with letters of 200 % on a small phone.
"wide" ones stay whole in windows from 480 pixels on, and in the small words under the three years. To add a word, look
where a browser really cuts it, write it into the list, build, and look at the heading at 320 pixels with 200 %.
"""
from functools import lru_cache
import json
from pathlib import Path
import re

LIST = 'locales/th/keep-together.json'
TAG = re.compile(r'</?thai-word(?:-wide)?>')
PART = re.compile(r'(?P<same><(script|style)\b[\s\S]*?</\2>|<h1 class="reveal">[^<]*</h1>)'  # The title of an opening: nothing is cut there.
                  r'|<(h[1-4])\b[^>]*>[\s\S]*?</\3>'
                  r'|(?<=</strong>)<span>[^<]*</span>')  # The words under the three years.
TEXT = re.compile(r'(?<=>)[^<]+(?=<)')


@lru_cache
def words(root):
    """(one pattern for all words of the list, the longest first; those that need a wide window)"""
    path = Path(root) / LIST
    listed = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'words': [], 'wide': []}
    every = sorted(listed['words'] + listed['wide'], key=len, reverse=True)
    return re.compile('|'.join(map(re.escape, every)) or r'(?!)'), set(listed['wide'])


def plain(text):
    return TAG.sub('', text)


def mark(root, page):
    """A finished Thai page. A second run changes nothing."""
    pattern, wide = words(root)

    def keep(word):
        tag = 'thai-word-wide' if word[0] in wide else 'thai-word'
        return f'<{tag}>{word[0]}</{tag}>'
    heading = lambda part: part[0] if part['same'] else TEXT.sub(lambda text: pattern.sub(keep, text[0]), part[0])
    return PART.sub(heading, plain(page))
