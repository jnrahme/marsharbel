"""Finite delta: the one reviewed /daily-prayer link added below <main> on two pinned pages.

Pins stay on the original bytes. strip() removes only the exact reviewed line,
so every old pin verifies through its unchanged preimage.
"""
LINE = '<nav class="site-shell cta-row" aria-label="Daily prayer"><a class="btn subtle" href="daily-prayer">Daily prayer</a></nav>\n'
PATHS = {'saint-charbel-novena.html': '</main>\n', 'saint-of-the-day.html': '  </footer>\n'}

def strip(path, data):
    if path not in PATHS:
        return data
    text = data.decode() if isinstance(data, bytes) else data
    marker = PATHS[path] + ('' if path == 'saint-of-the-day.html' else '') + LINE
    if path == 'saint-of-the-day.html':
        marker = PATHS[path] + '  ' + LINE
    if text.count(marker) != 1:
        return data
    text = text.replace(marker, PATHS[path])
    return text.encode() if isinstance(data, bytes) else text
