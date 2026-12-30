"""Finite stories-hub registry addition. Return old pinned bytes, no reseals."""
FAMILY = {
    'master': 'stories.html',
    'english': '/stories',
    'routes': {
        'ar': '/ar/stories',
        'fr': '/fr/stories',
        'es': '/es/stories',
        'pt': '/pt/stories',
        'it': '/it/stories',
        'de': '/de/stories',
        'pl': '/pl/stories',
        'ru': '/ru/stories',
        'hi': '/hi/stories',
        'th': '/th/stories',
        'zh-Hans': '/zh-Hans/stories',
    },
    'renderLocales': [
        'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans',
    ],
}


def remove_stories_family(mirrors):
    if mirrors.get('stories-master') != FAMILY:
        raise ValueError('Stories registry family differs from exact locale-shelf addition')
    del mirrors['stories-master']


# The list of languages for readers without scripts (same_page_injection.py). The twelve shelves and the angel prayers are
# published twins without a review record, as publishedTwins() in same-page-resolver.js knows them.
PUBLISHED_TWINS = ('stories-master', 'angel-prayers-master')
LANGUAGE_LIST_BEFORE = b"    if (family and not family[0].startswith('ar2-') and len(verified)>=2\n"
LANGUAGE_LIST_AFTER = (
    b'    from i18n.stories_registry_continuation import on_story_shelf\n'
    b"    if ((on_story_shelf(registry,canonical_path) or family and not family[0].startswith('ar2-') and len(verified)>=2)\n"
)


def on_story_shelf(registry, path):
    """A page of one of these families. The sealed builder asks under the name of the first of them."""
    families = [registry.get('pageMirrors', {}).get(name) for name in PUBLISHED_TWINS]
    return any(family and path in (family['english'], *family['routes'].values()) for family in families)


def remove_shelf_languages(raw):
    """The builder of the language control without the one question about story shelves. Any other change stays and fails the seal."""
    if raw.count(LANGUAGE_LIST_AFTER) != 1 or LANGUAGE_LIST_BEFORE in raw:
        raise ValueError('Story shelf question location/count differs')
    return raw.replace(LANGUAGE_LIST_AFTER, LANGUAGE_LIST_BEFORE, 1)
