"""One exact static latest-episode card on EN home, outside reviewed main content."""
import json
import re
from pathlib import Path

PATH = 'index.html'
CATALOG = 'locales/en/charbel-files-latest-episode-copy.json'
MODULE = 'scripts/i18n/charbel_files_latest_home.py'
HOOK = 'scripts/i18n/christmas_home_continuation.py'
MARKER = b'data-charbel-files-latest-episode'
ANCHOR = b'  <main id="main-content" class="site-shell" tabindex="-1">'
ROOT = Path(__file__).resolve().parents[2]


def episode(root):
    catalog = Path(root) / CATALOG
    if catalog.is_symlink() or not catalog.is_file():
        raise ValueError('Latest Episode: missing or nonregular English record')
    def unique(pairs):
        result = dict(pairs)
        if len(result) != len(pairs):
            raise ValueError('Latest Episode: duplicate record key')
        return result

    data = json.loads(catalog.read_text(encoding='utf-8'), object_pairs_hook=unique)
    if not isinstance(data, dict) or set(data) != {'copy'} or not isinstance(data['copy'], dict) or set(data['copy']) != {'title', 'videoId'}:
        raise ValueError('Latest Episode: expected exactly one title and video ID')
    title, video = data['copy']['title'], data['copy']['videoId']
    if not isinstance(title, str) or title != title.strip() or not 1 <= len(title) <= 100 or any(ord(c) < 32 for c in title):
        raise ValueError('Latest Episode: invalid title')
    if not isinstance(video, str) or not re.fullmatch(r'[A-Za-z0-9_-]{11}', video):
        raise ValueError('Latest Episode: invalid video ID')
    return title, video


def card(root):
    title, video = episode(root)
    title = title.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')
    return f'''  <aside class="sc-latest-episode" data-charbel-files-latest-episode aria-labelledby="latest-episode-title">
    <a class="sc-latest-episode-card" href="https://youtu.be/{video}">
      <div class="sc-latest-episode-media"><img src="https://i.ytimg.com/vi/{video}/maxresdefault.jpg" width="1280" height="720" alt="" decoding="async" fetchpriority="high" referrerpolicy="no-referrer"></div>
      <span class="sc-latest-episode-rail"><span class="sc-latest-episode-play" aria-hidden="true"></span><span id="latest-episode-title">{title}</span></span>
    </a>
  </aside>

'''.encode()


def preimage(path, raw, root=ROOT):
    if MARKER not in raw:
        return raw
    if path != PATH:
        raise ValueError('Latest Episode: English homepage only')
    block = card(root)
    if raw.count(MARKER) != 1 or raw.count(ANCHOR) != 1 or raw.count(block + ANCHOR) != 1:
        raise ValueError('Latest Episode: noncanonical card, occurrence or placement')
    return raw.replace(block + ANCHOR, ANCHOR, 1)


def verify_native(root, head, committed, disk):
    root = Path(root)
    catalog = root / CATALOG
    if MARKER not in committed and MARKER not in disk and not (catalog.exists() or catalog.is_symlink()):
        return
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs
    import subprocess
    try:
        require_regular_inputs(root, [MODULE, CATALOG, HOOK, PATH])
        for name in (MODULE, CATALOG, HOOK):
            if (root / name).read_bytes() != git(root, 'show', head + ':' + name):
                raise ValueError('Latest Episode: proof input differs from native HEAD: ' + name)
    except (OSError, subprocess.CalledProcessError) as error:
        raise ValueError('Latest Episode: native proof unavailable') from error
    except ValueError as error:
        raise ValueError('Latest Episode: invalid native proof input: ' + str(error)) from error
    for raw in (committed, disk):
        if preimage(PATH, raw, root) == raw:
            raise ValueError('Latest Episode: committed or built homepage card missing')
