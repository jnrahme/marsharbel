"""Restore the pre-snippet English daily-prayer page before checking the master pin."""

PATH = 'daily-prayer.html'
# (old, new, occurrences): title and description in the head and its JSON-LD, then the H1.
EDITS = (
    (b'Daily Prayer by Email | Saint Charbel', b'Daily Prayer with Saint Charbel | Free Every Morning'),
    (b'One short email every morning at 6 AM: a prayer and the day\'s rosary to pray or meditate with. Free, with one-tap unsubscribe.',
     b'Daily Prayer with Saint Charbel: one short email every morning at 6 AM, with a prayer and the day\'s rosary. Free, one-tap unsubscribe.'),
)
H1 = (b'>Begin Every Morning in Prayer</h1>', b'>Daily Prayer: Begin Every Morning in Prayer</h1>')


def restore(path, raw):
    if path != PATH or H1[1] not in raw:
        return raw
    head, close, rest = raw.partition(b'</head>')
    if not close or rest.count(H1[1]) != 1:
        raise ValueError('Daily prayer snippet: changed or incomplete projection')
    for old, new in EDITS:
        if new not in head or old in head:
            raise ValueError('Daily prayer snippet: changed or incomplete head projection')
        head = head.replace(new, old)
    return head + close + rest.replace(H1[1], H1[0])
