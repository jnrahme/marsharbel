"""Invert only four dormant Lucy hooks in the shared reader, preserving the pin."""
CANDIDATE_SHA256 = '79537aa8f8e38ecf9a38aa980f45d84530dec8a2068bcdf212ded339d6b05f90'
PAIRS = ((b"    return raw === 'veronica' ? 'veronica' : raw === 'augustine' ? 'augustine' : raw === 'marina' ? 'marina' : raw === 'maroun' ? 'maroun' : raw === 'sergius' ? 'sergius' : raw === 'magdalene' ? 'magdalene' : raw === 'jude' ? 'jude' : raw === 'francis' ? 'francis' : raw === 'joseph' ? 'joseph' : raw === 'anthony' ? 'anthony' : raw === 'therese' ? 'therese' : raw === 'massabki' ? 'massabki' : raw === 'peter' ? 'peter' : raw === 'pio' ? 'pio' : raw === 'jpii' ? 'jpii' : raw === 'teresa' ? 'teresa' : raw === 'rafqa' ? 'rafqa' : raw === 'hardini' ? 'hardini' : raw === 'charbel-v2' ? 'charbel-v2' : 'charbel';\n", b"    return raw === 'lucy' && Array.isArray(window.LUCY_STORY_EN) && window.LUCY_STORY_EN.length > 0 ? 'lucy' : raw === 'veronica' ? 'veronica' : raw === 'augustine' ? 'augustine' : raw === 'marina' ? 'marina' : raw === 'maroun' ? 'maroun' : raw === 'sergius' ? 'sergius' : raw === 'magdalene' ? 'magdalene' : raw === 'jude' ? 'jude' : raw === 'francis' ? 'francis' : raw === 'joseph' ? 'joseph' : raw === 'anthony' ? 'anthony' : raw === 'therese' ? 'therese' : raw === 'massabki' ? 'massabki' : raw === 'peter' ? 'peter' : raw === 'pio' ? 'pio' : raw === 'jpii' ? 'jpii' : raw === 'teresa' ? 'teresa' : raw === 'rafqa' ? 'rafqa' : raw === 'hardini' ? 'hardini' : raw === 'charbel-v2' ? 'charbel-v2' : 'charbel';\n"), (b'', b'    lucy: { en: window.LUCY_STORY_EN || [] },\n'), (b'', b"  lucy: { en: [{id:'kokoro-lucy',label:'Story Voice',type:'clips',base:'./media/storybook-lucy/en'}] },\n"), (b'', b"    if (storyId === 'lucy') {\n      el.art.removeAttribute('aria-hidden');\n      el.art.querySelector('.scene-photo')?.setAttribute('alt', page.alt || '');\n    }\n"))

def lucy_reader_preimage(raw, pin):
    import hashlib
    if hashlib.sha256(raw).hexdigest() == pin:
        return raw
    if hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        raise ValueError("Lucy reader differs from exact reviewed candidate bytes")
    original = raw
    for old, new in PAIRS:
        if not new or original.count(new) != 1:
            raise ValueError("Lucy reader hook location/count differs")
        original = original.replace(new, old, 1)
    if hashlib.sha256(original).hexdigest() != pin:
        raise ValueError("Lucy reader changed outside four exact hooks")
    return original
