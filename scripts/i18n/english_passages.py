"""An English sentence on a translated page says that it is English.

A catalog holds plain text, so a news card that waits for its translation stands there between U+2066 and U+2069. The page
says it in its elements: a screen reader changes its voice, the sentence runs from left to right up to its full stop, and
where a phone shows only the first two lines, they end at the right place.
"""
import re

FAMILY = 'news-master'
START, END = '\u2066', '\u2069'
# The Arabic pass has put the Latin words inside the sentence between marks of their own. One element needs none of them.
WORDS = f'{START}((?:[^<{START}\u2068{END}]|\u2068[^<{START}\u2068{END}]*{END})+){END}'
ALONE = re.compile(f'(<(\\w+)[^>]*)>{WORDS}(?=</\\2>)')  # The sentence is all that stands in its element.
FIRST = re.compile(f'(?<=>){WORDS}')
MARK = ' lang="en" dir="ltr"'


def plain(words):
    return re.sub(f'[\u2068{END}]', '', words)


def mark(family, text):
    """The finished page with its English sentences marked. Any other page passes unchanged."""
    if family != FAMILY:
        return text
    text = ALONE.sub(lambda m: f'{m[1]}{MARK}>{plain(m[3])}', text)
    text = FIRST.sub(lambda m: f'<span{MARK}>{plain(m[1])}</span>', text)
    if START in text:
        raise ValueError('English passage: not a sentence at the beginning of an element')
    return text
