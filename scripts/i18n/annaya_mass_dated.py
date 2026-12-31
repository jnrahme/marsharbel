"""Finite delta: the reviewed December 5, 2026 Mass-times block and official source line on /visit-annaya (EN only).

Pins stay on the original bytes. strip() puts back only the exact old paragraph and removes only the
exact new source line, so every existing pin, keyed binding and reviewed catalog (including the
zh-Hans and Arabic masters) verifies through its unchanged preimage. No translated text is written;
translated pages stay on the old English-derived string until native review.
"""
PATH = 'visit-annaya.html'
OLD_MASS = '        <p>Mass is celebrated <strong>daily</strong> at the monastery, usually several times a day, mainly in Arabic in the Maronite rite, and the church stays open through the day for private prayer at the tomb. Times shift with the season and change on feast days and the 22nd of the month; they are posted at the church entrance. If you are traveling for a particular Mass, confirm with the monastery directly before you go rather than relying on a schedule found online.</p>\n'
NEW_MASS = '        <p>Mass is celebrated <strong>daily</strong> at the monastery, usually several times a day, mainly in Arabic in the Maronite rite, and the church stays open through the day for private prayer at the tomb.</p>\n        <p>As published by the monastery on December 5, 2026, the official page lists Masses at Saint Maron Church on weekdays and Saturday, a longer schedule at Saint Charbel Church on Sundays and the 22nd of each month (with different afternoon times in winter and summer), a Friday evening Mass, and a daily Mass at the hermitage. The official Arabic page also names feast days among the days with the longer Saint Charbel Church schedule. We do not copy the clock times here, because they change. Read the current times on the <a href="https://saintcharbel.com/" target="_blank" rel="noopener">official schedule</a>, and confirm with the monastery before you travel. The official contact page is <a href="https://saintcharbel.com/contact/" target="_blank" rel="noopener">saintcharbel.com/contact</a>. Times are also posted at the church entrance.</p>\n'
NEW_SOURCE = '          <li><a href="https://saintcharbel.com/" target="_blank" rel="noopener">Monastery of Saint Maron, Annaya, liturgical celebrations: saintcharbel.com (checked December 5, 2026)</a></li>\n'


def strip(path, data):
    from i18n.travel_titles import strip as titles_strip  # approved head titles; pins stay on the earlier words
    from i18n.travel_facts import strip as facts_strip  # corrected facts on the travel pages; pins stay on the reviewed words
    data = facts_strip(path, titles_strip(path, data))
    if path != PATH:
        return data
    text = data.decode() if isinstance(data, bytes) else data
    old_name = '  "@type": "TouristAttraction",\n  "name": "Visiting Annaya | A Pilgrim\'s Guide to Saint Charbel\'s Tomb",'
    new_name = '  "@type": "TouristAttraction",\n  "name": "Monastery of Saint Maron, Annaya",'
    if text.count(new_name) == 1:
        text = text.replace(new_name, old_name)
    if text.count(NEW_MASS) == 1:
        text = text.replace(NEW_MASS, OLD_MASS)
    if text.count(NEW_SOURCE) == 1:
        text = text.replace(NEW_SOURCE, '')
    return text.encode() if isinstance(data, bytes) else text
