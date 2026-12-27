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
