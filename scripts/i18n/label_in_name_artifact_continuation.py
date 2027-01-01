"""Exact inverse of the one change that put the visible word of the story settings button into its spoken name."""
import hashlib

PREVIOUS_SHA256 = '4ba87524ca31a295a6e8b0bc4c448a88fb579ae60059b00e78c61205234a051e'
CANDIDATE_SHA256 = '1ce5f25c8aa4dce73a3088d8d61b785b95b5502a702ff776bffe5461f1e18ca2'
BEFORE = b"summary.setAttribute('aria-label', messages.settings);"
NOW = b"summary.setAttribute('aria-label', ` ${messages.settings} `.toLowerCase().includes(` ${messages.settingsShort} `.toLowerCase()) ? messages.settings : `${messages.settingsShort}: ${messages.settings}`);"


def label_in_name_preimage(rel, raw):
    """storybook.js as it was before. Any other file comes back unchanged and is judged by the seal asked next."""
    from i18n.recording_address_artifact_continuation import recording_address_preimage
    raw = recording_address_preimage(rel, raw)  # The later change is taken back first.
    if rel != 'storybook.js' or hashlib.sha256(raw).hexdigest() != CANDIDATE_SHA256:
        return raw
    if raw.count(NOW) != 1:
        raise ValueError('Story settings name: the edit is missing or stands twice')
    original = raw.replace(NOW, BEFORE)
    if hashlib.sha256(original).hexdigest() != PREVIOUS_SHA256:
        raise ValueError('Story settings name: the edit does not lead back to the sealed reader')
    return original
