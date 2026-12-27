"""Exact inverse of the shared back-face and resume contrast corrections, no digest changes."""
OLD = b'body.is-story-page .st-back{transform:rotateY(180deg)}'
NEW = b'body.is-story-page .st-face.st-back{transform:rotateY(180deg)}'


DISMISS = b'body.is-story-page .story-resume-banner .story-resume-dismiss{color:inherit}\n'

STAGE_OLD = b"""  function ghost(el) {
    var c = el.cloneNode(true);
    c.removeAttribute('id'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('inert', '');
"""
STAGE_NEW = b"""  // Keep snapshots in an inert document so cloning cannot start image requests.
  var snapshotDoc = document.createElement('template').content.ownerDocument;
  var originals = new WeakMap();
  // With srcset the natural size is given in CSS pixels, a third of what a sharp phone shows.
  function paintLeaf(stage, shown) {
    Array.prototype.forEach.call(stage.querySelectorAll('img.scene-photo'), function (img) {
      var source = originals.get(img);
      if (!source || !source.complete || !source.naturalWidth) return;
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(source.naturalWidth, Math.round(shown * (window.devicePixelRatio || 1)));
      canvas.height = Math.round(canvas.width * source.naturalHeight / source.naturalWidth);
      canvas.className = img.className;
      var context = canvas.getContext('2d');
      if (!context) return;
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      img.replaceWith(canvas);
    });
  }
  function ghost(el) {
    var c = snapshotDoc.importNode(el, true);
    var source = el.querySelectorAll('img.scene-photo');
    Array.prototype.forEach.call(c.querySelectorAll('img.scene-photo'), function (img, i) {
      originals.set(img, source[i]);
    });
    c.removeAttribute('id'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('inert', '');
"""
LEAF_EDITS = (
    (STAGE_OLD, STAGE_NEW),
    # The next book: the card of a translated shelf has the address /de/<book>, and in Arabic its arrow points to the left.
    (b"a.getAttribute('href').replace(/^\\.\\//, '').replace(/\\.html$/, '').split(/[?#]/)[0],",
     b"a.getAttribute('href').split(/[?#]/)[0].split('/').pop().replace(/\\.html$/, ''),"),
    (b"      nextCard.querySelector('.st-next-go').innerHTML = '&rarr;';\n",
     b"      nextCard.querySelector('.st-next-go').textContent = getComputedStyle(panel).direction === 'rtl' ? '\xe2\x86\x90' : '\xe2\x86\x92';\n"),
    (b"function div(cls, kids) { var d = document.createElement('div');",
     b"function div(cls, kids) { var d = snapshotDoc.createElement('div');"),
    (b"    panel.appendChild(stage);", b"    paintLeaf(stage, (now.art.querySelector('.scene-photo') || now.art).clientWidth);\n    panel.appendChild(stage);"),
)


def artifact_preimage(rel, raw, pin):
    import hashlib
    if hashlib.sha256(raw).hexdigest() == pin:
        return raw
    if rel == 'storybook-stage.js':
        original = raw
        for old, new in LEAF_EDITS:
            if original.count(new) != 1:
                raise ValueError('Missing or duplicate page-turn edit')
            original = original.replace(new, old, 1)
        if hashlib.sha256(original).hexdigest() != pin:
            raise ValueError('Shared reader artifact has unrelated changes')
        return original
    if rel != 'storybook-stage.css' or raw.count(NEW) != 1 or OLD in raw:
        raise ValueError('Shared reader artifact changed outside exact back-face selector')
    original = raw.replace(NEW, OLD, 1)
    if DISMISS in original:
        marker = b'/* below the fold: keep content readable on the dark stage */'
        original = original.replace(DISMISS + marker, marker, 1)
    if hashlib.sha256(original).hexdigest() != pin:
        raise ValueError('Shared reader artifact has unrelated changes')
    return original
