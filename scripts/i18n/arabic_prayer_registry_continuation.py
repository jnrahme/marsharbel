"""Invert only the nine named Arabic prayer backfill registry additions.

This restores historical proof input bytes. It does not approve translated copy,
register a route, change a historical digest, or waive publication gates.
"""
SLUGS = (
    'saint-charbel-prayer-for-healing',
    'saint-charbel-prayer-for-anxiety',
    'saint-charbel-prayer-for-depression',
    'saint-charbel-prayer-for-addiction',
    'saint-charbel-prayer-for-family',
    'saint-charbel-prayer-for-students',
    'saint-charbel-prayer-for-a-miracle',
    'saint-charbel-prayer-for-pregnancy',
    'saint-charbel-prayer-for-the-sick',
)


def expected_family(slug):
    if slug not in SLUGS:
        raise ValueError('Arabic prayer continuation: unknown route')
    return {
        'master': slug + '.html',
        'english': '/' + slug,
        'routes': {'ar': '/ar/' + slug},
        'renderLocales': ['ar'],
        'discoveryRoutes': {
            'en': '/' + slug,
            'ar': '/ar/' + slug,
            'x-default': '/' + slug,
        },
    }


def remove_arabic_prayer_families(mirrors):
    """Remove an exact subset, permitting one independently gated PR per route."""
    for slug in SLUGS:
        family = slug + '-master'
        if family not in mirrors:
            continue
        if mirrors[family] != expected_family(slug):
            raise ValueError('Arabic prayer continuation: family differs: ' + family)
        del mirrors[family]
