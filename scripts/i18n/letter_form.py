"""Apply draft privacy settings while preserving the original keyed form contract."""


def restore_english(root, raw):
    """The keyed form still checks every original byte, including the consent text."""
    binary = isinstance(raw, bytes)
    text = raw.decode() if binary else raw
    if '/letter-draft.js' not in text:
        return raw
    for current, original in (
        ('<form id="testimony-form" class="testimony-form" autocomplete="off">',
         '<form id="testimony-form" class="testimony-form">'),
        ('autocomplete="off" aria-describedby="name-help name-error"',
         'autocomplete="nickname" aria-describedby="name-help name-error"'),
        ('<select name="language" disabled>', '<select name="language">'),
        ('<textarea name="story" readonly', '<textarea name="story"'),
        ('        <script src="/letter-draft.js"></script>\n', ''),
    ):
        if text.count(current) != 1:
            raise ValueError('Letter form: missing or changed history protection')
        text = text.replace(current, original, 1)
    return text.encode() if binary else text
