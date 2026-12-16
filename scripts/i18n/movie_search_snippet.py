"""Restore the exact pre-snippet English head before checking the movie master pin."""

EDITS = (
    (b'Mar Charbel Movie 2026: Where to Watch in Lebanon &amp; UAE',
     b'Saint Charbel Movie (2026): Where to Watch &amp; Showtimes'),
    (b'Mar Charbel (2026) is in cinemas in Lebanon and the UAE, in Arabic with English subtitles. Streaming and a US release are not confirmed. Check showtimes.',
     b'Check cinema listings and showtimes for the 2026 Saint Charbel movie in Lebanon and the UAE. Streaming and a US release are not confirmed.'),
)


def restore_head(raw):
    head, close, rest = raw.partition(b'</head>')
    if not close or not any(new in head for _, new in EDITS):
        return raw
    for old, new in EDITS:
        # Title/meta, Open Graph, Twitter and the generated WebPage JSON-LD.
        # Other markup and prose remain subject to the original binding hash.
        if head.count(new) != 4 or old in head:
            raise ValueError('Movie search snippet: changed or incomplete head projection')
        head = head.replace(new, old)
    return head + close + rest
