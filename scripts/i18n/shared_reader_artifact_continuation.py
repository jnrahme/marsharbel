"""Exact inverse of the shared back-face selector correction, no digest changes."""
OLD = b'body.is-story-page .st-back{transform:rotateY(180deg)}'
NEW = b'body.is-story-page .st-face.st-back{transform:rotateY(180deg)}'


# The one block added at the end of the sheet for twice the text size on a phone. Only these exact bytes, once, at the end.
LARGE_TEXT = b'\n/* Twice the text size on a phone: the book title area and the sections under the book wrap instead of running off the screen. */\nbody.is-story-page .story-hero{grid-template-columns:minmax(0,1fr);overflow-wrap:break-word}\nbody.is-story-page .story-hero>*{min-width:0;max-width:100%;white-space:normal}\nbody.is-story-page main.storybook-page>.section{grid-template-columns:minmax(0,1fr);overflow-wrap:break-word}\nbody.is-story-page main.storybook-page>.section :is(*){min-width:0}\n'


def artifact_preimage(rel, raw, pin):
    import hashlib
    if hashlib.sha256(raw).hexdigest() == pin:
        return raw
    if rel == 'storybook-stage.css' and raw.count(LARGE_TEXT) == 1 and raw.endswith(LARGE_TEXT):
        raw = raw[:-len(LARGE_TEXT)]
        if hashlib.sha256(raw).hexdigest() == pin:
            return raw
    if rel != 'storybook-stage.css' or raw.count(NEW) != 1 or OLD in raw:
        raise ValueError('Shared reader artifact changed outside exact back-face selector')
    original = raw.replace(NEW, OLD, 1)
    if hashlib.sha256(original).hexdigest() != pin:
        raise ValueError('Shared reader artifact has unrelated changes')
    return original
