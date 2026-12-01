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



# Reviewed frozen bodies: registering the nine Arabic twins is not permission to
# rewrite links on the reviewed Arabic pages (22nd, pilgrimage, novena, prayers
# index); their reviewed pins cover today's English-bound links. The link
# upgrades land with the round-2 reviewed amendment, not with route registration.
# history-master (ar/biography.html) joins the freeze: it is a citation-record
# variant (locales/citation-amendment-2026-11.json, E1-frozen records) and one of
# the nineteen MB16 citation-home files, whose full-file delta proof only accepts
# the old-home bytes or the explicit footer delta, so any nine-route nav/body
# upgrade there must also wait for the round-2 reviewed amendment.
LINK_FROZEN_FAMILIES = frozenset((
    'history-master',
    'twenty-second-master',
    'pilgrimage-master',
    'saint-charbel-novena-master',
    'saint-charbel-prayers-master',
    # news-master: the AR news desk carries a reviewed-revision sitemap pin
    # (test_news_desk); its nine prayer links stay English-bound until round-2.
    'news-master',
))


def frozen_twin_paths(family, lang):
    """English prayer routes excluded from twin localization on reviewed bodies."""
    if lang == 'ar' and family in LINK_FROZEN_FAMILIES:
        return frozenset('/' + slug for slug in SLUGS)
    return frozenset()

# Citation/SEO-continuation pinned Arabic pages outside the page-mirror families:
# ar/feast-day.html and ar/saint-charbel-chaplet.html sit in
# scripts/i18n/seo_continuations.py ALLOWED_PATHS and in the ar2 pairing
# evidence, so their current English-bound prayer links are part of the pinned
# bytes. The build frame rewrites non-mirror pages without a family key, so
# these two are frozen by repo-relative path, again until the round-2 reviewed
# amendment moves their links.
FROZEN_EXACT_ROUTES = frozenset((
    '/ar/feast-day',
    '/ar/saint-charbel-chaplet',
    # Arabic travel pages: the authored-travel fixture
    # (scripts/qa/fixtures/travel-authored-heads-f6e0d947.json) pins their full
    # final bytes, so they keep English-bound prayer links until round-2 too.
    '/ar/qadisha-valley',
    '/ar/qannoubine-monastery',
    '/ar/qozhaya-monastery',
    '/ar/travel',
))


def frozen_exact_twin_paths(route, lang):
    """English prayer routes excluded from twin localization on pinned exact pages."""
    if lang == 'ar' and route in FROZEN_EXACT_ROUTES:
        return frozenset('/' + slug for slug in SLUGS)
    return frozenset()


def frozen_home_twin_paths(lang):
    """English prayer routes excluded from home twin localization (MB16-pinned homes).

    The reviewed Arabic home bytes keep their English-bound prayer links with the
    same round-2 amendment scope as the four frozen bodies.
    """
    if lang == 'ar':
        return frozenset('/' + slug for slug in SLUGS)
    return frozenset()
