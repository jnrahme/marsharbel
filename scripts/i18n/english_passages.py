"""An English sentence on a translated page says that it is English.

A catalog holds plain text, so a news card that waits for its translation stands there between U+2066 and U+2069. The page
carries it as an element: a screen reader changes its voice, and the sentence runs from left to right up to its full stop.
"""
import re

FAMILY = 'news-master'
START, END = '\u2066', '\u2069'
# The Arabic pass has put the Latin words inside the sentence between marks of their own. One element needs none of them.
PASSAGE = re.compile(f'(?<=>){START}((?:[^<{START}\u2068{END}]|\u2068[^<{START}\u2068{END}]*{END})+){END}')


def mark(family, text):
    """The finished page with its English sentences marked. Any other page passes unchanged."""
    if family != FAMILY:
        return text
    text = PASSAGE.sub(lambda m: '<span lang="en" dir="ltr">' + re.sub(f'[\u2068{END}]', '', m[1]) + '</span>', text)
    if START in text:
        raise ValueError('English passage: not a sentence at the beginning of an element')
    return text
