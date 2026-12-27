"""Invert only the catalog resume-prompt hooks and the guard of the automatic turn in the shared reader, preserving the locale-shelf candidate."""
CANDIDATE_SHA256 = '8c417e413cf28bf33cbc276ba6e14c7276afe4ed38d58a43eb3ee6f2984c0ad9'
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
    (
        b'    if (el.autoContinue?.checked && index < pages.length - 1) {\n'
        b'      setTimeout(() => {\n'
        b'        index++;\n',
        b'    if (el.autoContinue?.checked && index < pages.length - 1) {\n'
        b'      const finishedIndex = index;\n'
        b'      setTimeout(() => {\n'
        b'        if (index !== finishedIndex || reading) return; // The visitor has turned or started already, as in storybook-rosary.js.\n'
        b'        index++;\n',
    ),
)


def resume_prompt_reader_preimage(raw):
    import hashlib
    from i18n.reader_repairs_artifact_continuation import reader_repairs_preimage
    raw = reader_repairs_preimage('storybook.js', raw)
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
