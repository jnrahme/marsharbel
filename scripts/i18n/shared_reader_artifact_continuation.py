"""Exact inverse of the shared back-face selector correction, no digest changes."""
OLD = b'body.is-story-page .st-back{transform:rotateY(180deg)}'
NEW = b'body.is-story-page .st-face.st-back{transform:rotateY(180deg)}'


def artifact_preimage(rel, raw, pin):
    import hashlib
    if hashlib.sha256(raw).hexdigest() == pin:
        return raw
    if rel != 'storybook-stage.css' or raw.count(NEW) != 1 or OLD in raw:
        raise ValueError('Shared reader artifact changed outside exact back-face selector')
    original = raw.replace(NEW, OLD, 1)
    if hashlib.sha256(original).hexdigest() != pin:
        raise ValueError('Shared reader artifact has unrelated changes')
    return original
