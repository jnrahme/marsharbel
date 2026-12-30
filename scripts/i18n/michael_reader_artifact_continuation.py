"""Invert only four dormant Michael hooks in the shared reader, preserving the Estephan Nehme candidate."""
CANDIDATE_SHA256 = '36bdf3970563f5edf98c659af0b36877543961b4c2e84425af7f0f3e23ddf738'
PAIRS = ((b"raw === 'estephan-nehme' && Array.isArray(window.ESTEPHAN_NEHME_STORY_EN) && window.ESTEPHAN_NEHME_STORY_EN.length > 0 ? 'estephan-nehme' :", b"raw === 'estephan-nehme' && Array.isArray(window.ESTEPHAN_NEHME_STORY_EN) && window.ESTEPHAN_NEHME_STORY_EN.length > 0 ? 'estephan-nehme' : raw === 'michael' && Array.isArray(window.MICHAEL_STORY_EN) && window.MICHAEL_STORY_EN.length > 0 ? 'michael' :"), (b'', b'    michael: { en: window.MICHAEL_STORY_EN || [] },\n'), (b'', b"  michael: { en: [{id:'kokoro-michael',label:'Story Voice',type:'clips',base:'./media/storybook-michael/en'}] },\n"), (b'', b"    if (storyId === 'michael') {\n      el.art.removeAttribute('aria-hidden');\n      el.art.querySelector('.scene-photo')?.setAttribute('alt', page.alt || '');\n    }\n"))

def michael_reader_preimage(raw):
    import hashlib
    from i18n.estephan_nehme_reader_artifact_continuation import CANDIDATE_SHA256 as NEHME_CANDIDATE
    if hashlib.sha256(raw).hexdigest() == NEHME_CANDIDATE:
        return raw
    if hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        raise ValueError("Michael reader differs from exact reviewed candidate bytes")
    original = raw
    for old, new in PAIRS:
        if not new or original.count(new) != 1:
            raise ValueError("Michael reader hook location/count differs")
        original = original.replace(new, old, 1)
    if hashlib.sha256(original).hexdigest() != NEHME_CANDIDATE:
        raise ValueError("Michael reader changed outside four exact hooks")
    return original
