"""Invert only four dormant Catherine hooks in the shared reader, preserving the George candidate."""
CANDIDATE_SHA256 = '22df78a10d65b1dc2642b1c8d45ededb11efc7931ce97279a728233d60dda5a6'
PAIRS = ((b"raw === 'george' && Array.isArray(window.GEORGE_STORY_EN) && window.GEORGE_STORY_EN.length > 0 ? 'george' :", b"raw === 'george' && Array.isArray(window.GEORGE_STORY_EN) && window.GEORGE_STORY_EN.length > 0 ? 'george' : raw === 'catherine' && Array.isArray(window.CATHERINE_STORY_EN) && window.CATHERINE_STORY_EN.length > 0 ? 'catherine' :"), (b'', b'    catherine: { en: window.CATHERINE_STORY_EN || [] },\n'), (b'', b"  catherine: { en: [{id:'kokoro-catherine',label:'Story Voice',type:'clips',base:'./media/storybook-catherine/en'}] },\n"), (b'', b"    if (storyId === 'catherine') {\n      el.art.removeAttribute('aria-hidden');\n      el.art.querySelector('.scene-photo')?.setAttribute('alt', page.alt || '');\n    }\n"))

def catherine_reader_preimage(raw):
    import hashlib
    from i18n.george_reader_artifact_continuation import CANDIDATE_SHA256 as GEORGE_CANDIDATE
    if hashlib.sha256(raw).hexdigest() == GEORGE_CANDIDATE:
        return raw
    if hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        raise ValueError("Catherine reader differs from exact reviewed candidate bytes")
    original = raw
    for old, new in PAIRS:
        if not new or original.count(new) != 1:
            raise ValueError("Catherine reader hook location/count differs")
        original = original.replace(new, old, 1)
    if hashlib.sha256(original).hexdigest() != GEORGE_CANDIDATE:
        raise ValueError("Catherine reader changed outside four exact hooks")
    return original
