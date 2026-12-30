"""Invert only the explicit AR/FR Secret Prayers registry addition.

The MB16 original registry hash and all other owning pins stay unchanged.
This helper does not qualify citation evidence or excuse HEAD/disk differences.
"""
import hashlib
import json
from pathlib import Path

ORIGINAL_SHA256 = '4bf9d6f07b0af792144c2fb910db0f75ea24f9510556b69614c9caf1eccdb88a'
SLUGS = ('powerful-secret-prayers', 'mary-who-goes-ahead-prayer', 'lebanese-mountain-prayers', 'terco-da-batalha')


def expected_family(slug):
    return {'master': slug + '.html', 'english': '/' + slug,
            'routes': {c: '/' + c + '/' + slug for c in ('ar', 'fr')},
            'renderLocales': ['ar', 'fr'],
            'discoveryRoutes': {'en': '/' + slug, 'ar': '/ar/' + slug,
                                'fr': '/fr/' + slug, 'x-default': '/' + slug}}


def registry_preimage(root, raw):
    if hashlib.sha256(raw).hexdigest() == ORIGINAL_SHA256:
        return raw
    from qa.secret_prayers_ar_fr_policy import load
    if load(Path(root)) is None:
        raise ValueError('Secret registry continuation requires its fixed record')
    data = json.loads(raw)
    if raw != (json.dumps(data, ensure_ascii=False, indent=1) + '\n').encode():
        raise ValueError('Secret registry serializer differs')
    if 'sponsorRoutes' in data:
        expected = {code: cfg['home'] + 'sponsors' for code, cfg in data['locales'].items()}
        if data.pop('sponsorRoutes') != expected:
            raise ValueError('Sponsor routes differ from the published homepage family')
    mirrors = data.get('pageMirrors', {})
    if 'movie-master' in mirrors:
        from i18n.movie_family_continuation import remove_movie_family
        remove_movie_family(mirrors)
    for slug in SLUGS:
        family = slug + '-master'
        if mirrors.get(family) != expected_family(slug):
            raise ValueError('Secret registry family differs: ' + family)
        del mirrors[family]
    if 'lucy-story-master' in mirrors:
        from i18n.lucy_registry_continuation import remove_lucy_family
        remove_lucy_family(root,mirrors)
    if 'george-story-master' in mirrors:
        from i18n.george_registry_continuation import remove_george_family
        remove_george_family(root,mirrors)
    if 'catherine-story-master' in mirrors:
        from i18n.catherine_registry_continuation import remove_catherine_family
        remove_catherine_family(root,mirrors)
    if 'nicholas-story-master' in mirrors:
        from i18n.nicholas_registry_continuation import remove_nicholas_family
        remove_nicholas_family(root,mirrors)
    if 'stories-master' in mirrors:
        from i18n.stories_registry_continuation import remove_stories_family
        remove_stories_family(mirrors)
    if 'angel-prayers-master' in mirrors:
        from i18n.angel_registry_continuation import remove_angel_family
        remove_angel_family(mirrors)
    from i18n.english_first_registry_continuation import remove_english_first_families
    remove_english_first_families(root,mirrors)
    from i18n.arabic_prayer_registry_continuation import remove_arabic_prayer_families
    remove_arabic_prayer_families(mirrors)
    original = (json.dumps(data, ensure_ascii=False, indent=1) + '\n').encode()
    if hashlib.sha256(original).hexdigest() != ORIGINAL_SHA256:
        raise ValueError('Secret registry changed outside four explicit additions')
    return original

CONTROL_ORIGINAL_SHA256 = 'f6d16e222042e1e073d7fad852f297a2882d90be6e0cce82d1978c94bba23ace'
CONTROL_ADDITION = b'    from i18n.secret_prayer_pairing import secret_prayer_manifest\n    manifest = secret_prayer_manifest(root,texts,manifest)\n'

def control_preimage(root, raw):
    """Invert only the two-line finite pairing call, keeping original MB16 pin."""
    from i18n.resolver_process import restore as one_node_per_page
    raw = one_node_per_page(raw)
    if hashlib.sha256(raw).hexdigest() == CONTROL_ORIGINAL_SHA256:
        return raw
    from qa.secret_prayers_ar_fr_policy import load
    if load(Path(root)) is None:
        raise ValueError('Secret control continuation requires fixed release record')
    if b'import on_story_shelf' in raw:
        from i18n.stories_registry_continuation import remove_shelf_languages
        raw = remove_shelf_languages(raw)
    if b'from i18n.reviewed_movie import movie_manifest' in raw:
        from i18n.movie_family_continuation import remove_movie_control
        raw = remove_movie_control(raw)
    if b'from i18n.saint_archive_pairing import archive_manifest' in raw:
        from i18n.saint_archive_pairing import control_preimage as archive_control_preimage
        raw = archive_control_preimage(raw)
    anchor = b'    out={}\n    for path,text in texts.items():'
    target = CONTROL_ADDITION + anchor
    if raw.count(target) != 1 or raw.count(CONTROL_ADDITION) != 1:
        raise ValueError('Secret control continuation location/count differs')
    original = raw.replace(target, anchor, 1)
    if hashlib.sha256(original).hexdigest() != CONTROL_ORIGINAL_SHA256:
        raise ValueError('Secret control changed outside explicit pairing call')
    return original
