"""One exact static Part One strip immediately below the EN homepage hero."""
import json
from pathlib import Path

PATH = 'index.html'
CATALOG = 'locales/en/charbel-files-latest-episode-copy.json'
MODULE = 'scripts/i18n/charbel_files_latest_home.py'
HOOK = 'scripts/i18n/christmas_home_continuation.py'
MARKER = b'data-charbel-files-latest-episode'
HERO = b'    <section class="home-cinematic-hero home-hero-v2 home-hero-video" data-hero-video>'
ANCHOR = b'    </section>\n    <section class="home-intro-band" aria-label="About Saint Charbel">'
VIDEO_ID = 'ntpo0FcDFDk'
FIXED_COPY = {'label': 'Watch on YouTube · Charbel Files', 'watch': 'Watch',
              'credit': 'Photo: Potatoes8895, CC BY-SA 3.0'}
ROOT = Path(__file__).resolve().parents[2]


def episode_copy(root):
    catalog = Path(root) / CATALOG
    if catalog.is_symlink() or not catalog.is_file():
        raise ValueError('Latest Episode: missing or nonregular English record')
    def unique(pairs):
        result = dict(pairs)
        if len(result) != len(pairs):
            raise ValueError('Latest Episode: duplicate record key')
        return result

    data = json.loads(catalog.read_text(encoding='utf-8'), object_pairs_hook=unique)
    if not isinstance(data, dict) or set(data) != {'copy'} or not isinstance(data['copy'], dict) or set(data['copy']) != {'title', 'videoId', *FIXED_COPY}:
        raise ValueError('Latest Episode: expected exactly the reviewed strip keys')
    title, video = data['copy']['title'], data['copy']['videoId']
    if not isinstance(title, str) or title != title.strip() or not 1 <= len(title) <= 100 or any(ord(c) < 32 for c in title):
        raise ValueError('Latest Episode: invalid title')
    if video != VIDEO_ID or any(data['copy'][key] != value for key, value in FIXED_COPY.items()):
        raise ValueError('Latest Episode: invalid Part One video or strip wording')
    return data['copy']


def episode(root):
    copy = episode_copy(root)
    return copy['title'], copy['videoId']


def card(root):
    copy = episode_copy(root)
    title, video = copy['title'], copy['videoId']
    def esc(text):
        return text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')
    return f'''
    <aside class="sc-latest-episode" data-charbel-files-latest-episode aria-labelledby="latest-episode-title">
      <a class="sc-latest-episode-card" href="https://youtu.be/{video}">
        <span class="sc-latest-episode-media"><img src="./media/tour/bekaa-kafra-winter.webp" width="500" height="375" alt="" loading="lazy" decoding="async" /><span class="sc-latest-episode-play" aria-hidden="true"></span></span>
        <span class="sc-latest-episode-copy"><span class="sc-latest-episode-label">{esc(copy["label"])}</span><span id="latest-episode-title">{esc(title)}</span></span>
        <span class="sc-latest-episode-action">{esc(copy["watch"])} <span aria-hidden="true">&rarr;</span></span>
      </a>
      <a class="sc-latest-episode-credit" href="https://commons.wikimedia.org/wiki/File:Bekaa_Kafra_winter.jpg">{esc(copy["credit"])}</a>
    </aside>
'''[1:].encode()


def preimage(path, raw, root=ROOT):
    if MARKER not in raw:
        return raw
    if path != PATH:
        raise ValueError('Latest Episode: English homepage only')
    block = card(root)
    close, intro = ANCHOR.split(b'\n', 1)
    placement = close + b'\n' + block + intro
    if raw.count(MARKER) != 1 or raw.count(HERO) != 1 or raw.count(placement) != 1:
        raise ValueError('Latest Episode: noncanonical strip, occurrence or placement')
    if raw.index(placement) < raw.index(HERO) or raw.find(b'</section>', raw.index(HERO)) != raw.index(placement) + 4:
        raise ValueError('Latest Episode: noncanonical strip outside the hero boundary')
    return raw.replace(placement, ANCHOR, 1)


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
            raise ValueError('Latest Episode: committed or built homepage strip missing')
