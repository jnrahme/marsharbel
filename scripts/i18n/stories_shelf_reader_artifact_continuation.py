"""Invert only the locale-shelf return in the shared reader, preserving the Michael candidate."""
CANDIDATE_SHA256 = 'e9bf4b07407e06ef5443f81056e00db35541d84c177488f4a3c6fb624265de4b'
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
    b'          // The route table is keyed by the published language code (zh-Hans, not zh-hans) and comes with a\n'
    b'          // later script. Until then the menu of a translated page already names the same address.\n'
    b"          const table = window.SC_LOCALE_ROUTES && window.SC_LOCALE_ROUTES.topics && window.SC_LOCALE_ROUTES.topics['/stories'];\n"
    b'          const own = `/${contentLang}/stories`;\n'
    b'          const localeShelf = contentLang !== \'en\' && ((table && table[contentLang]) || (document.querySelector(`header a[href="${own}"]`) && own));\n'
    b'          // Locale shelves are registered twins; keep the Veronica ?lang= hint only on English /stories.\n'
    b"          shelfLink.href = localeShelf || (storyId === 'veronica' && contentLang !== 'en' ? `/stories?lang=${encodeURIComponent(contentLang.toLowerCase())}` : '/stories');\n"
    b'          shelfLink.textContent = messages.allStories\n'
    b"            + (storyId === 'veronica' && contentLang !== 'en' && !localeShelf\n"
    b"              ? ' ' + (UI.shelfEnglishQualifier || '')\n"
    b"              : '');\n"
    b'          // An English book stands on the English shelf only. lang keeps a language chosen earlier from turning this link round.\n'
    b"          if (contentLang === 'en') shelfLink.lang = 'en';\n"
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
