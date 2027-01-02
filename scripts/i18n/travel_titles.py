"""Approved English titles and descriptions of the Harissa and Visit Annaya pages.

Every pin and record of these pages stays on the earlier words: strip() puts them back, exactly, before a
pin or a proof reads the page. Only the head changes, and no translated page is touched.
annaya_mass_dated.strip calls strip(), so each proof that reads these pages takes this off as well.
"""
EDITS = {
    'our-lady-of-lebanon-harissa.html': (
        ('Harissa: Our Lady of Lebanon Shrine, History and How to Visit',
         'Harissa, Our Lady of Lebanon: Statue, Cable Car and How to Visit'),
        ('Harissa, the shrine of Our Lady of Lebanon above Jounieh: its 1908 statue, the basilica, the cable car, and how to visit.',
         'Visit Our Lady of Lebanon at Harissa, 26 km north of Beirut: the white statue, the cable car from Jounieh, and the feast on the first Sunday of May.'),
    ),
    'visit-annaya.html': (
        ("Visiting Annaya | A Pilgrim's Guide to Saint Charbel's Tomb",
         "Visiting Saint Charbel's Tomb in Annaya: the Drive from Beirut"),
        ("How to visit the Monastery of Saint Maron in Annaya: the drive from Beirut, Saint Charbel's tomb and hermitage, Mass, and practical pilgrim tips.",
         "How to visit Saint Charbel's tomb at Annaya: about 52 km from Beirut, usually around 90 minutes by road. What to see, in what order, and how long to allow."),
    ),
}


def strip(path, data):
    if path not in EDITS:
        return data
    text = data.decode() if isinstance(data, bytes) else data
    head, close, rest = text.partition('</head>')
    present = [new in head for _, new in EDITS[path]]
    if not any(present):
        return data
    if not close or not all(present) or any(old in head for old, _ in EDITS[path]):
        raise ValueError('Travel titles: changed or incomplete head projection ' + path)
    for old, new in EDITS[path]:
        head = head.replace(new, old)
    text = head + close + rest
    return text.encode() if isinstance(data, bytes) else text
