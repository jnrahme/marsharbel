"""Invert only the catalog resume-prompt hooks in the shared reader, preserving the locale-shelf candidate."""
CANDIDATE_SHA256 = '749154495835e3b66f9f43fa98559fd6d4a8cb1f15982d0e07992f662f01c6f2'
PREVIOUS_SHA256 = '181be5f7dc5123176288b7f77abbc4e8db71cb0d201f405ded0e79e0a1cdeee9'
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
