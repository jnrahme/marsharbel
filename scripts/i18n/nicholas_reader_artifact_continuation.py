"""Invert only four dormant Nicholas hooks in the shared reader, preserving the Catherine candidate."""
CANDIDATE_SHA256 = 'ac506a808939e36df35fc4632582c3134acec4c8abf4751e9a01fe105f52e4fe'
PAIRS = ((b"raw === 'catherine' && Array.isArray(window.CATHERINE_STORY_EN) && window.CATHERINE_STORY_EN.length > 0 ? 'catherine' :", b"raw === 'catherine' && Array.isArray(window.CATHERINE_STORY_EN) && window.CATHERINE_STORY_EN.length > 0 ? 'catherine' : raw === 'nicholas' && Array.isArray(window.NICHOLAS_STORY_EN) && window.NICHOLAS_STORY_EN.length > 0 ? 'nicholas' :"), (b'', b'    nicholas: { en: window.NICHOLAS_STORY_EN || [] },\n'), (b'', b"  nicholas: { en: [{id:'kokoro-nicholas',label:'Story Voice',type:'clips',base:'./media/storybook-nicholas/en'}] },\n"), (b'', b"    if (storyId === 'nicholas') {\n      el.art.removeAttribute('aria-hidden');\n      el.art.querySelector('.scene-photo')?.setAttribute('alt', page.alt || '');\n    }\n"))

def nicholas_reader_preimage(raw):
    import hashlib
    from i18n.catherine_reader_artifact_continuation import CANDIDATE_SHA256 as CATHERINE_CANDIDATE
    if hashlib.sha256(raw).hexdigest() == CATHERINE_CANDIDATE:
        return raw
    if hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        raise ValueError("Nicholas reader differs from exact reviewed candidate bytes")
    original = raw
    for old, new in PAIRS:
        if not new or original.count(new) != 1:
            raise ValueError("Nicholas reader hook location/count differs")
        original = original.replace(new, old, 1)
    if hashlib.sha256(original).hexdigest() != CATHERINE_CANDIDATE:
        raise ValueError("Nicholas reader changed outside four exact hooks")
    return original
