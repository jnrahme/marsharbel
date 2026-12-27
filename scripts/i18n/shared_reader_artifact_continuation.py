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
  // The leaf carries the picture that has just left the page: it is loaded and decoded. A copy would be asked for again,
  // and painting one takes a slow phone a sixth of a second. The picture may only move while both places are in the document.
  function carryPictures(stage) {
    var places = [];
    Array.prototype.forEach.call(stage.querySelectorAll('img.scene-photo'), function (img) {
      var source = originals.get(img);
      if (!source || source.isConnected) return;
      var place = snapshotDoc.createComment('');
      img.replaceWith(place);
      places.push([place, source]);
    });
    return function () { places.forEach(function (p) { p[0].replaceWith(p[1]); }); };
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
    (b"  function startFlip(fwd, old) {\n",
     b"  var place = 0;\n  panel.addEventListener('scroll', function () { place = panel.scrollTop; }, { passive: true });\n  function startFlip(fwd, old, read) {\n"),
    (b"    panel.appendChild(stage);",
     b"    var carry = carryPictures(stage);\n    panel.appendChild(stage);\n    carry();\n"
     b"    if (phone && read) { leaf.scrollTop = read; leaf.lastChild.style.transform = 'translateY(' + leaf.scrollTop + 'px)'; }"),
    (b"    var flipped = false;\n",
     b"    // On a phone a long page scrolls inside the book. The next one starts at its top; the leaf shows the lines that were read last.\n"
     b"    var read = place;\n    if (last && p.n !== last) panel.scrollTop = place = 0;\n    var flipped = false;\n"),
    (b"flipped = startFlip(p.n > last, snap);", b"flipped = startFlip(p.n > last, snap, read);"),
)

# The one block added at the end of the sheet for twice the text size on a phone. Only these exact bytes, once, at the end.
LARGE_TEXT = b'\n/* Twice the text size on a phone: the book title area and the sections under the book wrap instead of running off the screen. */\nbody.is-story-page .story-hero{grid-template-columns:minmax(0,1fr);overflow-wrap:break-word}\nbody.is-story-page .story-hero>*{min-width:0;max-width:100%;white-space:normal}\nbody.is-story-page main.storybook-page>.section{grid-template-columns:minmax(0,1fr);overflow-wrap:break-word}\nbody.is-story-page main.storybook-page>.section :is(*){min-width:0}\n'


def artifact_preimage(rel, raw, pin):
    import hashlib
    from i18n.reader_repairs_artifact_continuation import reader_repairs_preimage
    raw = reader_repairs_preimage(rel, raw)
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
    if rel == 'storybook-stage.css' and raw.count(LARGE_TEXT) == 1 and raw.endswith(LARGE_TEXT):
        raw = raw[:-len(LARGE_TEXT)]
        if hashlib.sha256(raw).hexdigest() == pin:
            return raw
    if rel != 'storybook-stage.css' or raw.count(NEW) != 1 or OLD in raw:
        raise ValueError('Shared reader artifact changed outside exact back-face selector')
    original = raw.replace(NEW, OLD, 1)
    if DISMISS in original:
        marker = b'/* below the fold: keep content readable on the dark stage */'
        original = original.replace(DISMISS + marker, marker, 1)
    if hashlib.sha256(original).hexdigest() != pin:
        raise ValueError('Shared reader artifact has unrelated changes')
    return original
