"""Invert only four dormant George hooks in the shared reader, preserving the Lucy candidate."""
CANDIDATE_SHA256 = '99598e7965f318515750da07b5d963124cfc8b5736d881e192ac5347da877fba'
PAIRS = ((b"    return raw === 'lucy' && Array.isArray(window.LUCY_STORY_EN) && window.LUCY_STORY_EN.length > 0 ? 'lucy' : raw === 'veronica' ? 'veronica' : raw === 'augustine' ? 'augustine' : raw === 'marina' ? 'marina' : raw === 'maroun' ? 'maroun' : raw === 'sergius' ? 'sergius' : raw === 'magdalene' ? 'magdalene' : raw === 'jude' ? 'jude' : raw === 'francis' ? 'francis' : raw === 'joseph' ? 'joseph' : raw === 'anthony' ? 'anthony' : raw === 'therese' ? 'therese' : raw === 'massabki' ? 'massabki' : raw === 'peter' ? 'peter' : raw === 'pio' ? 'pio' : raw === 'jpii' ? 'jpii' : raw === 'teresa' ? 'teresa' : raw === 'rafqa' ? 'rafqa' : raw === 'hardini' ? 'hardini' : raw === 'charbel-v2' ? 'charbel-v2' : 'charbel';\n", b"    return raw === 'lucy' && Array.isArray(window.LUCY_STORY_EN) && window.LUCY_STORY_EN.length > 0 ? 'lucy' : raw === 'george' && Array.isArray(window.GEORGE_STORY_EN) && window.GEORGE_STORY_EN.length > 0 ? 'george' : raw === 'veronica' ? 'veronica' : raw === 'augustine' ? 'augustine' : raw === 'marina' ? 'marina' : raw === 'maroun' ? 'maroun' : raw === 'sergius' ? 'sergius' : raw === 'magdalene' ? 'magdalene' : raw === 'jude' ? 'jude' : raw === 'francis' ? 'francis' : raw === 'joseph' ? 'joseph' : raw === 'anthony' ? 'anthony' : raw === 'therese' ? 'therese' : raw === 'massabki' ? 'massabki' : raw === 'peter' ? 'peter' : raw === 'pio' ? 'pio' : raw === 'jpii' ? 'jpii' : raw === 'teresa' ? 'teresa' : raw === 'rafqa' ? 'rafqa' : raw === 'hardini' ? 'hardini' : raw === 'charbel-v2' ? 'charbel-v2' : 'charbel';\n"), (b'', b'    george: { en: window.GEORGE_STORY_EN || [] },\n'), (b'', b"  george: { en: [{id:'kokoro-george',label:'Story Voice',type:'clips',base:'./media/storybook-george/en'}] },\n"), (b'', b"    if (storyId === 'george') {\n      el.art.removeAttribute('aria-hidden');\n      el.art.querySelector('.scene-photo')?.setAttribute('alt', page.alt || '');\n    }\n"))

def george_reader_preimage(raw):
    import hashlib
    from i18n.lucy_reader_artifact_continuation import CANDIDATE_SHA256 as LUCY_CANDIDATE
    if hashlib.sha256(raw).hexdigest() == LUCY_CANDIDATE:
        return raw
    if hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        raise ValueError("George reader differs from exact reviewed candidate bytes")
    original = raw
    for old, new in PAIRS:
        if not new or original.count(new) != 1:
            raise ValueError("George reader hook location/count differs")
        original = original.replace(new, old, 1)
    if hashlib.sha256(original).hexdigest() != LUCY_CANDIDATE:
        raise ValueError("George reader changed outside four exact hooks")
    return original
