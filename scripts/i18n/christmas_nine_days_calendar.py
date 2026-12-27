"""Exact calendar link continuation for the English Christmas Week master."""

PATH = 'saint-charbel-christmas-week.html'
MARKER = b'data-nine-days-calendar'
BLOCK = (
    b'<div data-nine-days-calendar>\n'
    b'<p><a class="btn subtle" href="/saint-charbel-nine-days-2026.ics" download>'
    b'Add our nine days to your calendar</a></p>\n'
    b"<p>One file with nine morning reminders for Christmas week 2027, December 16 to 24, each linking to that day's page. "
    b'No account and no email. These are our suggested dates, not a traditional novena.</p>\n'
    b'</div>\n'
)
BEFORE = b'>Pray Day 9</a></article>\n        </div>\n'
AFTER = b'        <p>Day 7, Tuesday, December 22, is also a 22nd'


def strip(path, raw):
    if path != PATH or MARKER not in raw:
        return raw
    expected = BEFORE + BLOCK + AFTER
    if raw.count(MARKER) != 1 or raw.count(expected) != 1:
        raise ValueError('Christmas calendar: noncanonical block, occurrence or placement')
    return raw.replace(expected, BEFORE + AFTER, 1)
