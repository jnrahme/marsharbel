"""Finite registry addition of Praying with the Angels. Return old pinned bytes, no reseals.

Arabic and German wait for a native reader (AGENTS.md, Editorial review)."""
FAMILY = {
    'master': 'angel-prayers.html',
    'english': '/angel-prayers',
    'routes': {
        'fr': '/fr/prier-avec-les-anges',
        'es': '/es/orar-con-los-angeles',
        'pt': '/pt/rezar-com-os-anjos',
        'it': '/it/pregare-con-gli-angeli',
        'pl': '/pl/modlitwa-z-aniolami',
        'hi': '/hi/angel-prayers',
        'th': '/th/angel-prayers',
        'zh-Hans': '/zh-Hans/angel-prayers',
    },
    'renderLocales': [
        'fr', 'es', 'pt', 'it', 'pl', 'hi', 'th', 'zh-Hans',
    ],
}


def remove_angel_family(mirrors):
    if mirrors.get('angel-prayers-master') != FAMILY:
        raise ValueError('Angel prayers registry family differs from its exact addition')
    del mirrors['angel-prayers-master']
