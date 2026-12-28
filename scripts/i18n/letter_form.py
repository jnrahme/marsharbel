"""Apply draft privacy settings while preserving the original keyed form contract."""


def storage_attribute(root=None):
    """Only the exact warning from the homepage catalog belongs on the editor script."""
    from html import escape
    from pathlib import Path
    from i18n.catalog import read_json
    root = Path(root) if root is not None else Path(__file__).resolve().parents[2]
    warning = read_json(root / 'locales/en/home-copy.json')['home.runtime.letter.storageError']
    return ' data-storage-error="' + escape(warning, quote=False).replace('"', '&quot;') + '"'


def restore_english(root, raw):
    """The keyed form still checks every original byte, including the consent text."""
    binary = isinstance(raw, bytes)
    text = raw.decode() if binary else raw
    if '/letter-draft.js' not in text:
        return raw
    for current, original in (
        ('src="testimony-client.js?v=20261228-1"', 'src="testimony-client.js?v=20260923-1"'),
        ('src="submit-testimony.js?v=20261228-1"', 'src="submit-testimony.js?v=20260923-3"'),
        ('<form id="testimony-form" class="testimony-form" autocomplete="off" inert>',
         '<form id="testimony-form" class="testimony-form">'),
        ('autocomplete="off" aria-describedby="name-help name-error"',
         'autocomplete="nickname" aria-describedby="name-help name-error"'),
        ('<select name="language" disabled>', '<select name="language">'),
        ('<textarea name="story" readonly', '<textarea name="story"'),
        ('        <script src="/letter-draft.js"' + storage_attribute(root) + '></script>\n', ''),
    ):
        if text.count(current) != 1:
            raise ValueError('Letter form: missing or changed history protection')
        text = text.replace(current, original, 1)
    return text.encode() if binary else text
