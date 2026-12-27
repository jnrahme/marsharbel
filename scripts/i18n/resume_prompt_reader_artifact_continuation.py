"""Invert only the catalog resume-prompt hooks in the shared reader, preserving the locale-shelf candidate."""
CANDIDATE_SHA256 = '7821d5120ec865ab02a482e3a2b32753988d49b2bbed9fe24592a797aa8f001e'
PREVIOUS_SHA256 = 'e9bf4b07407e06ef5443f81056e00db35541d84c177488f4a3c6fb624265de4b'
PAIRS = (
    (
        b"  const isRtl = contentLang === 'ar';\n",
        b"  const isRtl = contentLang === 'ar';\n"
        b"  const resumePromptText = (messages, page) => {\n"
        b"    const template = messages && typeof messages.resumePrompt === 'string' ? messages.resumePrompt : '';\n"
        b"    return template.includes('{page}') ? template.split('{page}').join(String(page)) : '';\n"
        b"  };\n",
    ),
    (
        b"  const init = async () => {\n    try {\n",
        b"  const init = async () => {\n    let storyMessages = null;\n    try {\n",
    ),
    (
        b"        const messages = await response.json();\n        UI.read = messages.listen;\n",
        b"        const messages = await response.json();\n        storyMessages = messages;\n        UI.read = messages.listen;\n",
    ),
    (
        b"        bannerText.textContent = `Continue from ${UI.pagePrefix} ${lastPage + 1}?`;\n        banner.hidden = false;\n",
        b"        const prompt = resumePromptText(storyMessages, lastPage + 1);\n"
        b"        bannerText.textContent = prompt || bannerText.textContent.replace(/\\d+/, String(lastPage + 1));\n"
        b"        banner.setAttribute('dir', document.documentElement.getAttribute('dir') || (isRtl ? 'rtl' : 'ltr'));\n"
        b"        banner.hidden = false;\n",
    ),
)


def resume_prompt_reader_preimage(raw):
    import hashlib
    digest = hashlib.sha256(raw).hexdigest()
    if digest == PREVIOUS_SHA256:
        return raw
    if digest != CANDIDATE_SHA256:
        raise ValueError('Resume prompt reader differs from exact reviewed candidate bytes')
    original = raw
    for old, new in PAIRS:
        if original.count(new) != 1:
            raise ValueError('Resume prompt reader hook location/count differs')
        original = original.replace(new, old, 1)
    if hashlib.sha256(original).hexdigest() != PREVIOUS_SHA256:
        raise ValueError('Resume prompt reader changed outside the exact catalog hooks')
    return original
