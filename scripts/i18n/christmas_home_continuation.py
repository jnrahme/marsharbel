"""One English seasonal card before Latest news. MB16 checks all other bytes."""
from pathlib import Path

PATH = 'index.html'
MODULE = 'scripts/i18n/christmas_home_continuation.py'
CATALOG = 'locales/en/christmas-home-copy.json'
MARKER = b'data-christmas-week-home'
AFTER = b'<!-- i18n-news-home:start -->'
INSERT = (
    b'    <section class="section" data-christmas-week-home aria-labelledby="christmas-week-card-heading">\n'
    b'      <a class="card story" href="/saint-charbel-christmas-week" style="display:block" aria-labelledby="christmas-week-card-heading">\n'
    b'        <h2 id="christmas-week-card-heading">Saint Charbel\'s Christmas Week</h2>\n'
    b"        <p>December 16 to 24: Remember Saint Charbel's final days and follow a day-by-day guide to prayer.</p>\n"
    b'      </a>\n    </section>\n\n'
)


def strip(path, raw):
    from i18n.charbel_files_latest_home import preimage as latest_episode_preimage
    raw = latest_episode_preimage(path, raw)
    if path != PATH or MARKER not in raw:
        return raw
    if raw.count(MARKER) != 1 or raw.count(AFTER) != 1 or raw.count(INSERT + AFTER) != 1:
        raise ValueError('Christmas Home: noncanonical card, occurrence or placement')
    return raw.replace(INSERT + AFTER, AFTER, 1)


def verify_native(root, head, committed, disk):
    from i18n.charbel_files_latest_home import verify_native as verify_latest_episode
    verify_latest_episode(root, head, committed, disk)
    if MARKER not in committed and MARKER not in disk:
        return
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs
    root = Path(root)
    require_regular_inputs(root, [MODULE, CATALOG])
    for rel in (MODULE, CATALOG):
        if (root / rel).read_bytes() != git(root, 'show', head + ':' + rel):
            raise ValueError('Christmas Home: proof input differs from native HEAD ' + rel)
    if (MARKER in committed) != (MARKER in disk):
        raise ValueError('Christmas Home: uncommitted card addition or removal')
    # Both copies must contain the identical card. MB16 independently validates
    # the remaining bytes of each, including its pre-existing Saint generator path.
    strip(PATH, committed)
    strip(PATH, disk)
