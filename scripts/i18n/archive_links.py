"""English-only links in two permanent archive summaries."""
LINKS = {
    '2026-12-12': ('Saint Spyridon', '/st-spyridon'),
    '2026-12-13': ('Saint Lucy', '/st-lucy'),
}


def linked_summary(day, escaped_story):
    if day not in LINKS:
        return escaped_story
    name, href = LINKS[day]
    if escaped_story.count(name) != 1:
        raise ValueError(f'Expected one {name} in {day} summary')
    return escaped_story.replace(name, f'<a href="{href}">{name}</a>')


def restore(path, raw):
    if path != 'saint-of-the-day.html':
        return raw
    for name, href in LINKS.values():
        link = f'<a href="{href}">{name}</a>'.encode()
        if raw.count(link) != 1:
            raise ValueError(f'Expected one exact archive link to {href}')
        raw = raw.replace(link, name.encode())
    return raw
