"""Exact inverse of the change that gave the recordings of the books a number behind their names (storybook.js).

The number in RECORDINGS is written by scripts/build-storybook-audio-manifest.mjs and is another one after every new recording.
So any eight signs may stand there; npm run books:check compares them with the recordings themselves. Everything else is fixed.
"""
import hashlib
import re

PREVIOUS_SHA256 = '1ce5f25c8aa4dce73a3088d8d61b785b95b5502a702ff776bffe5461f1e18ca2'
CANDIDATE_SHA256 = '5936c1f287c6e14c2be2b4f546116e4c16668963537f26a9e5a37fbde059cc9d'  # With eight zeros in RECORDINGS.
NUMBER = re.compile(rb"(  const RECORDINGS = ')[0-9a-f]{8}(';)")
EDITS = (
    (b"""  const clipAvailability = new Map();
""",
     b"""  const clipAvailability = new Map();
  const RECORDINGS = '00000000';  // Written by scripts/build-storybook-audio-manifest.mjs: new recordings under the same names get new addresses.
  const clipAddress = (pack, file) => absUrl(`${pack.base}/${file}?v=${RECORDINGS}`);
"""),
    (b"""      const probeUrl = absUrl(`${pack.base}/page-01.mp3`);
      return checkClipAvailability(probeUrl);
""",
     b"""      return checkClipAvailability(clipAddress(pack, 'page-01.mp3'));
"""),
    (b"""    return absUrl(`${activeVoicePack.base}/${page.audio}`);
""",
     b"""    return clipAddress(activeVoicePack, page.audio);
"""),
)


def recording_address_preimage(rel, raw):
    """storybook.js as it was before. Any other file comes back unchanged and is judged by the seal asked next."""
    if rel != 'storybook.js':
        return raw
    original, numbers = NUMBER.subn(rb"\g<1>00000000\g<2>", raw)
    if numbers != 1 or hashlib.sha256(original).hexdigest() != CANDIDATE_SHA256:
        return raw
    for before, now in EDITS:
        if original.count(now) != 1:
            raise ValueError('Addresses of the recordings: an edit is missing or stands twice')
        original = original.replace(now, before)
    if hashlib.sha256(original).hexdigest() != PREVIOUS_SHA256:
        raise ValueError('Addresses of the recordings: the edits do not lead back to the sealed reader')
    return original
