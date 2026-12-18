"""Finite English taratil section on /music; translated music pages stay on the pre-section bytes.

Approved packet: Projects/Marsharbel/content/2026-12-05-taratil-section.md at 3c02620
(D-TARATIL-20261205). English only; Arabic waits for native review. The section, its two
FAQ entries and the matching FAQPage JSON-LD entries are one unit: strip removes all or
fails closed.
"""
PATH = 'music.html'

SECTION = (
    b'      <section class="taratil-section" id="taratil" aria-labelledby="taratil-h">\n'
    b'        <h3 id="taratil-h" class="song-more-heading">Taratil: hymns to Saint Charbel</h3>\n'
    b'        <p>People looking for taratil (\xd8\xaa\xd8\xb1\xd8\xa7\xd8\xaa\xd9\x8a\xd9\x84) are looking for hymns to Saint Charbel. That is the Arabic word usually used for these hymns, and it is the word the Lebanese Maronite Order uses as the title of its official hymn catalog.</p>\n'
    b'        <p>This page does not publish the words of the hymns, and it does not offer files to download. To listen, use the official recordings below.</p>\n'
    b'        <h4>The Lebanese Maronite Order</h4>\n'
    b'        <p>The Order that keeps the monastery at Annaya publishes official recordings in its catalog, <a href="https://olm.org.lb/en/hymns" target="_blank" rel="noopener"><span lang="ar">\xd8\xa7\xd9\x84\xd8\xaa\xd8\xb1\xd8\xa7\xd8\xaa\xd9\x8a\xd9\x84</span></a>:</p>\n'
    b'        <ul class="song-links">\n'
    b'          <li><a href="https://olm.org.lb/en/hymns/4/%D9%85%D8%AA%D8%B9%D9%8A%D8%AF-%D8%A7%D9%84%D9%82%D8%AF%D9%8A%D8%B3-%D8%B4%D8%B1%D8%A8%D9%84" target="_blank" rel="noopener">Saint Charbel\'s Feast Day (<span lang="ar">\xd9\x85\xd8\xaa\xd8\xb9\xd9\x8a\xd8\xaf \xd8\xa7\xd9\x84\xd9\x82\xd8\xaf\xd9\x91\xd9\x8a\xd8\xb3 \xd8\xb4\xd8\xb1\xd8\xa8\xd9\x84</span>)</a>. Official catalog year 2001. 22 hymns, with official audio on the catalog. The same album is also on the Order\'s <a href="https://open.spotify.com/album/2k0pqQgI9GLZ0IfPj72Vln" target="_blank" rel="noopener">official Spotify release</a> (Lebanese Maronite Order, 2001, 22 songs).</li>\n'
    b'          <li><a href="https://olm.org.lb/ar/hymns/37/%D9%8A%D8%A7-%D8%B4%D8%B1%D8%A8%D9%84-%D8%B5%D9%84%D9%8A-%D8%B9%D9%86%D8%A7" target="_blank" rel="noopener">O Charbel, pray for us (<span lang="ar">\xd9\x8a\xd8\xa7 \xd8\xb4\xd8\xb1\xd8\xa8\xd9\x84 \xd8\xb5\xd9\x84\xd9\x91\xd9\x8a \xd8\xb9\xd9\x86\xd9\x91\xd8\xa7</span>)</a>. Official catalog year 2008. 17 hymns, with official audio, including the well-known Annaya hymn titled <span lang="ar">\xd9\x85\xd9\x86 \xd8\xaf\xd9\x8a\xd8\xb1 \xd8\xb9\xd9\x86\xd9\x91\xd8\xa7\xd9\x8a\xd8\xa7 \xd8\xa7\xd9\x84\xd9\x85\xd8\xb4\xd9\x87\xd9\x88\xd8\xb1</span>, in Arabic, French, and English.</li>\n'
    b'          <li><a href="https://olm.org.lb/en/hymns/49/%D9%85%D8%AA%D8%B9%D9%8A%D8%AF-%D8%A7%D9%84%D9%82%D8%AF%D9%8A%D8%B3-%D8%B4%D8%B1%D8%A8%D9%84-2" target="_blank" rel="noopener">The Feast of Saint Charbel (<span lang="ar">\xd9\x85\xd8\xaa\xd8\xb9\xd9\x8a\xd8\xaf \xd8\xa7\xd9\x84\xd9\x82\xd8\xaf\xd9\x8a\xd8\xb3 \xd8\xb4\xd8\xb1\xd8\xa8\xd9\x84</span>)</a>. Official catalog year 1998. 19 hymns, with official audio. This is a separate official album from the 2001 set; the Arabic titles are very close, so the year and the catalog link matter.</li>\n'
    b'        </ul>\n'
    b'        <p>The Order\'s official YouTube channel, listed on its own site, is <a href="https://www.youtube.com/LebaneseMaroniteOrder" target="_blank" rel="noopener">Lebanese Maronite Order</a>.</p>\n'
    b'        <h4>Annaya</h4>\n'
    b'        <p>The official website of the Monastery of Saint Maron, Annaya, the Sanctuary of Saint Charbel, is <a href="https://saintcharbel.com/" target="_blank" rel="noopener">saintcharbel.com</a>. We did not find a listening page on its homepage. Official hymns connected with Annaya, including <span lang="ar">\xd9\x85\xd9\x86 \xd8\xaf\xd9\x8a\xd8\xb1 \xd8\xb9\xd9\x86\xd9\x91\xd8\xa7\xd9\x8a\xd8\xa7 \xd8\xa7\xd9\x84\xd9\x85\xd8\xb4\xd9\x87\xd9\x88\xd8\xb1</span>, are on the Order\'s 2008 album above.</p>\n'
    b'        <h4>T\xc3\xa9l\xc3\xa9 Lumi\xc3\xa8re and Noursat</h4>\n'
    b'        <p>The official Noursat Network site is <a href="https://www.noursat.tv/" target="_blank" rel="noopener">noursat.tv</a> (the T\xc3\xa9l\xc3\xa9 Lumi\xc3\xa8re address now leads there). The site has its own <a href="https://www.noursat.tv/faith?cat=worship" target="_blank" rel="noopener"><span lang="ar">\xd8\xaa\xd8\xb1\xd8\xa7\xd8\xaa\xd9\x8a\xd9\x84</span></a> section, and it links an official <a href="https://www.youtube.com/channel/UCT3l7eP2alTz4TTGH6yqFTQ" target="_blank" rel="noopener">Noursat Network YouTube channel</a>. We have not confirmed a specific official audio page for a Saint Charbel hymn on that site, so this section points to the official channel and the official taratil section, not to a single recording.</p>\n'
    b'      </section>\n'
)
ANCHOR = b'      <section class="music-faq" aria-labelledby="music-faq-h">\n'

FAQ_OLD = b"Each track names its source.</p></details>\n      </section>\n"
FAQ_ADD = (
    b'        <details class="music-faq-item"><summary>Can I download these hymns as mp3 files here?</summary><p>No. This site does not host hymn files and does not offer them for download. You can listen on the official catalog and the official channels linked in the taratil section.</p></details>\n'
    b'        <details class="music-faq-item"><summary>Where can I find the words?</summary><p>This page does not publish hymn lyrics. For the Order\'s own recordings, go to the official catalog linked above.</p></details>\n'
)
FAQ_NEW = b"Each track names its source.</p></details>\n" + FAQ_ADD + b"      </section>\n"

LD_OLD = b'Each track names its source."\n      }\n    }\n  ]'
def _q(name, text):
    return (b'    {\n      "@type": "Question",\n      "name": "' + name + b'",\n      "acceptedAnswer": {\n'
            b'        "@type": "Answer",\n        "text": "' + text + b'"\n      }\n    }')
LD_ADD = (b',\n' + _q(b'Can I download these hymns as mp3 files here?',
                      b'No. This site does not host hymn files and does not offer them for download. You can listen on the official catalog and the official channels linked in the taratil section.')
          + b',\n' + _q(b'Where can I find the words?',
                        b"This page does not publish hymn lyrics. For the Order's own recordings, go to the official catalog linked above."))
LD_NEW = b'Each track names its source."\n      }\n    }' + LD_ADD + b'\n  ]'

PAIRS = ((ANCHOR, SECTION + ANCHOR), (FAQ_OLD, FAQ_NEW), (LD_OLD, LD_NEW))


def derive(original):
    for old, new in PAIRS:
        if original.count(old) != 1 or new in original:
            raise ValueError('Taratil section: old occurrence drift')
    for old, new in PAIRS:
        original = original.replace(old, new, 1)
    return original


def took(raw):
    present = [new in raw for _, new in PAIRS]
    if not any(present):
        return False
    if not all(present) or any(raw.count(new) != 1 or raw.count(old) != (1 if old is new else 0) for old, new in PAIRS if old != new and False):
        raise ValueError('Taratil section: partial or duplicated delta')
    return True


def strip(path, raw):
    if path != PATH or not took(raw):
        return raw
    for old, new in reversed(PAIRS):
        if raw.count(new) != 1:
            raise ValueError('Taratil section: new occurrence drift')
        raw = raw.replace(new, old, 1)
    return raw
