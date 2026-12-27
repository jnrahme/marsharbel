"""Invert only the locale-shelf return in the shared reader, preserving the Michael candidate."""
CANDIDATE_SHA256 = 'fc37f4adfa8ec947516321b9a9583500381373f0bf02090f2cb0c6813258b4b1'
PREVIOUS_SHA256 = '36bdf3970563f5edf98c659af0b36877543961b4c2e84425af7f0f3e23ddf738'
OLD = (
    b"          // The shelf is English-only; the locale hint lets its Veronica card route back to\n"
    b"          // this edition. Legacy books keep the plain /stories return.\n"
    b"          shelfLink.href = storyId === 'veronica' && contentLang !== 'en' ? `/stories?lang=${encodeURIComponent(contentLang.toLowerCase())}` : '/stories';\n"
    b"          shelfLink.textContent = messages.allStories\n"
    b"            + (storyId === 'veronica' && contentLang !== 'en'\n"
    b"              ? ' ' + (UI.shelfEnglishQualifier || '')\n"
    b"              : '');\n"
)
NEW = (
    b"          const shelfLang = (contentLang || 'en').toLowerCase();\n"
    b"          const shelfRoutes = (window.SC_LOCALE_ROUTES && window.SC_LOCALE_ROUTES.topics && window.SC_LOCALE_ROUTES.topics['/stories']) || {};\n"
    b"          const localeShelf = shelfLang !== 'en' && shelfRoutes[shelfLang];\n"
    b"          // Locale shelves are registered twins; keep the Veronica ?lang= hint only on English /stories.\n"
    b"          shelfLink.href = localeShelf || (storyId === 'veronica' && shelfLang !== 'en' ? `/stories?lang=${encodeURIComponent(shelfLang)}` : '/stories');\n"
    b"          shelfLink.textContent = messages.allStories\n"
    b"            + (storyId === 'veronica' && shelfLang !== 'en' && !localeShelf\n"
    b"              ? ' ' + (UI.shelfEnglishQualifier || '')\n"
    b"              : '');\n"
)


def stories_shelf_reader_preimage(raw):
    import hashlib
    digest = hashlib.sha256(raw).hexdigest()
    if digest == PREVIOUS_SHA256:
        return raw
    if CANDIDATE_SHA256 is None or digest != CANDIDATE_SHA256:
        raise ValueError('Stories shelf reader differs from exact reviewed candidate bytes')
    if raw.count(NEW) != 1 or OLD in raw:
        raise ValueError('Stories shelf reader hook location/count differs')
    original = raw.replace(NEW, OLD, 1)
    if hashlib.sha256(original).hexdigest() != PREVIOUS_SHA256:
        raise ValueError('Stories shelf reader changed outside the exact return hook')
    return original
