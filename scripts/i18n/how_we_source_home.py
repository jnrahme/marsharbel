"""Finite English home sourcing note; translated homepage preimages stay unchanged."""
PATH = 'index.html'
OLD = (b'        <p>marsharbel.com is an independent, reader-built website about Saint Charbel. '
       b'It is not the official site of the Monastery of Saint Maron in Annaya or of any Church body.</p>\n')
INSERT = (b'        <p>Facts and quoted texts on this page are named in the sources list. '
          b'Where accounts differ, we say so instead of choosing silently. Official acts of the Church '
          b'are distinguished from devotional tradition. Prayer asks, and God remains free.</p>\n'
          b'        <p>Updated December 10, 2026</p>\n')
NEW = OLD + INSERT


def derive(original):
    if original.count(OLD) != 1 or INSERT in original:
        raise ValueError('Home sourcing note: old occurrence drift')
    return original.replace(OLD, NEW, 1)


def took(raw):
    if INSERT not in raw:
        return False
    if raw.count(NEW) != 1 or raw.count(INSERT) != 1 or raw.count(OLD) != 1:
        raise ValueError('Home sourcing note: new occurrence drift')
    return True


def strip(path, raw):
    if path == PATH and took(raw):
        return raw.replace(NEW, OLD, 1)
    return raw
