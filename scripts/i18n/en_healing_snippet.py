"""Exact English Healing metadata/FAQ continuation for the pinned Arabic master."""
from collections import Counter

PATH = 'saint-charbel-prayer-for-healing.html'
EDITS = (
    (b'  <title>Prayer to St Charbel for Healing, Illness & Cancer</title>\n',
     b'  <title>St Charbel Prayer for Healing: For You or a Loved One.</title>\n'),
    (b'  <meta property="og:title" content="Prayer to St Charbel for Healing, Illness & Cancer" />\n',
     b'  <meta property="og:title" content="St Charbel Prayer for Healing: For You or a Loved One." />\n'),
    (b'  <meta name="twitter:title" content="Prayer to St Charbel for Healing, Illness & Cancer" />\n',
     b'  <meta name="twitter:title" content="St Charbel Prayer for Healing: For You or a Loved One." />\n'),
    (b'  "name": "Prayer to St Charbel for Healing, Illness & Cancer",\n',
     b'  "name": "St Charbel Prayer for Healing: For You or a Loved One.",\n'),
    (b'      "name": "What is the best Saint Charbel prayer for healing?",\n',
     b'      "name": "How do I pray to St Charbel for healing?",\n'),
    (b'        "text": "The most loved traditional one is the Annaya novena\'s opening prayer (\'Oh, Miraculous Saint Charbel... come to my rescue\'). The prayers on this page are original compositions, labeled as such."\n',
     b'        "text": "Name the person you are praying for, whether that is you or someone you love. Ask St Charbel to pray with you, and ask God for healing, comfort and strength. You can use a prayer on this page or pray in your own words. Prayer does not guarantee a cure or replace medical care."\n'),
    (b'        <h3>What is the best Saint Charbel prayer for healing?</h3>\n',
     b'        <h3>How do I pray to St Charbel for healing?</h3>\n'),
    (b'        <p>The most loved traditional one is the Annaya novena\'s opening prayer ("Oh, Miraculous Saint Charbel... come to my rescue") - see the <a href="./saint-charbel-prayer-for-a-miracle">prayer for a miracle</a> page. The prayers above are this site\'s original compositions, labeled as such.</p>\n',
     b'        <p>Name the person you are praying for, whether that is you or someone you love. Ask St Charbel to pray with you, and ask God for healing, comfort and strength. You can use a prayer on this page or pray in your own words. Prayer does not guarantee a cure or replace medical care.</p>\n'),
)
EXPECTED = Counter(after for _, after in EDITS)
REVERSE = {after: before for before, after in EDITS}


def strip(path, raw):
    if path != PATH:
        return raw
    lines = raw.splitlines(keepends=True)
    hits = Counter(line for line in lines if line in REVERSE)
    if not hits:
        return raw
    if hits != EXPECTED:
        raise ValueError('Healing snippet: missing, changed or duplicate reviewed line')
    return b''.join(REVERSE.get(line, line) for line in lines)
