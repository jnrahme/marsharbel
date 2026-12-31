"""Exact calendar link continuation for the English Christmas Week master."""

PATH = 'saint-charbel-christmas-week.html'
MARKER = b'data-nine-days-calendar'
BLOCK = (
    b'<div data-nine-days-calendar>\n'
    b'<p><a class="btn subtle" href="/saint-charbel-nine-days-2026.ics" download>'
    b'Add our nine days to your calendar</a></p>\n'
    b"<p>One file with nine morning reminders, December 16 to 24, each linking to that day's page. "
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


# Jan 22, 2027 readiness (spec 3.6): the served pages offer the monthly calendar.
# Pins keep the nine-days words, so this exact inverse runs before they are read.
NEW_BLOCK = (
    b'<div data-nine-days-calendar>\n'
    b'<p><a class="btn subtle" href="/saint-charbel-22nd-2027.ics" download>Add the 2027 monthly 22nds to your calendar</a></p>\n'
    b'<p>Twelve morning reminders, on the 22nd of each month in 2027, at 7:00 AM your local time. No account and no email.</p>\n'
    b'</div>\n'
)
OLD_NOTE = b'        <p>The reminders in the calendar file are for December 2027.</p>\n'
NEW_NOTE = b'        <p>The reminders in the calendar file are for the 22nd of each month in 2027, starting January 22, 2027.</p>\n'
FREE_BOOKS_INSERT = b'<p data-free-books-link><a style="text-decoration: underline" href="/charbel-story-v2">Read the Saint Charbel storybook with your children</a></p>\n'
NOTE_BEFORE = b'        <p>Day 7, Tuesday, December 22, is also a 22nd, the day each month when pilgrims go to Annaya.</p>\n'
NOTE_AFTER = b'        <h3>Why these nine days</h3>\n'
NEW_CONTENT = (
    b'/saint-charbel-22nd-2027.ics',
    b'Add the 2027 monthly 22nds to your calendar',
    b'Twelve morning reminders, on the 22nd of each month in 2027, at 7:00 AM your local time. No account and no email.',
    b'The reminders in the calendar file are for the 22nd of each month in 2027, starting January 22, 2027.',
)
OLD_CONTENT = (BLOCK, OLD_NOTE, b'/saint-charbel-nine-days-2026.ics', b'Add our nine days to your calendar',
               b'One file with nine morning reminders')


def restore(path, raw):
    """Exactly the reviewed new page goes back to the old bytes; no other change is accepted."""
    if path != PATH:
        return raw
    binary = isinstance(raw, bytes)
    data = raw if binary else raw.encode()
    if not any(value in data for value in NEW_CONTENT):
        return raw
    in_place = (data.count(BEFORE + NEW_BLOCK + FREE_BOOKS_INSERT) + data.count(BEFORE + NEW_BLOCK + AFTER))
    if (data.count(NEW_BLOCK) != 1 or data.count(NEW_NOTE) != 1 or in_place != 1
            or data.count(NOTE_BEFORE + NEW_NOTE + NOTE_AFTER) != 1 or data.count(MARKER) != 1
            or any(value in data for value in OLD_CONTENT)):
        raise ValueError('Christmas calendar: the monthly block or note is not exactly the reviewed one')
    data = data.replace(NEW_BLOCK, BLOCK, 1).replace(NEW_NOTE, OLD_NOTE, 1)
    return data if binary else data.decode()
