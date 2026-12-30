"""Invert only four dormant Estephan Nehme hooks in the shared reader, preserving the Nicholas candidate."""
CANDIDATE_SHA256 = '27c07e43d92dcf17bcfd40cc62c36de7807b76e59ee58ca64fbd2238b4e67f14'
PAIRS = ((b"raw === 'nicholas' && Array.isArray(window.NICHOLAS_STORY_EN) && window.NICHOLAS_STORY_EN.length > 0 ? 'nicholas' :", b"raw === 'nicholas' && Array.isArray(window.NICHOLAS_STORY_EN) && window.NICHOLAS_STORY_EN.length > 0 ? 'nicholas' : raw === 'estephan-nehme' && Array.isArray(window.ESTEPHAN_NEHME_STORY_EN) && window.ESTEPHAN_NEHME_STORY_EN.length > 0 ? 'estephan-nehme' :"), (b'', b"    'estephan-nehme': { en: window.ESTEPHAN_NEHME_STORY_EN || [] },\n"), (b'', b"  'estephan-nehme': { en: [{id:'kokoro-estephan-nehme',label:'Story Voice',type:'clips',base:'./media/storybook-estephan-nehme/en'}] },\n"), (b'', b"    if (storyId === 'estephan-nehme') {\n      el.art.removeAttribute('aria-hidden');\n      el.art.querySelector('.scene-photo')?.setAttribute('alt', page.alt || '');\n    }\n"))

def estephan_nehme_reader_preimage(raw):
    import hashlib
    from i18n.nicholas_reader_artifact_continuation import CANDIDATE_SHA256 as NICHOLAS_CANDIDATE
    if hashlib.sha256(raw).hexdigest() == NICHOLAS_CANDIDATE:
        return raw
    if hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        raise ValueError("Estephan Nehme reader differs from exact reviewed candidate bytes")
    original = raw
    for old, new in PAIRS:
        if not new or original.count(new) != 1:
            raise ValueError("Estephan Nehme reader hook location/count differs")
        original = original.replace(new, old, 1)
    if hashlib.sha256(original).hexdigest() != NICHOLAS_CANDIDATE:
        raise ValueError("Estephan Nehme reader changed outside four exact hooks")
    return original
