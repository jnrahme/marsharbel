"""Exact MB16 Chinese premiere home-shell continuation, no shell-pin refresh.

The page also has one name of the saint now, as the whole Chinese site: the pairs [before, after] under "words" in
the record. Each pair is exact in both directions. Every other byte still has to be the pinned one.
"""
import json
from pathlib import Path
import subprocess
from i18n import mb16_home_continuation as home
MODULE='scripts/i18n/mb16_film_home.py'
RECORD='locales/mb16-film-home.json'
PATH='zh-Hans/charbel-film-premiere.html'
EDITS=(
    ('"item": "https://marsharbel.com/"','"item": "https://marsharbel.com/zh-Hans/"'),
    ('<a class="brand" href="/">圣夏尔贝勒</a>','<a class="brand" href="/zh-Hans/">圣夏尔贝勒</a>'),
    ('<a class="back" href="/">首页 （英语）</a>','<a class="back" href="/zh-Hans/">首页</a>'),
)

def words(root):
    record=Path(root)/RECORD
    return tuple((before,after) for before,after in json.loads(record.read_bytes()).get('words',())) if record.is_file() else ()

def exchange(page,pairs):
    for before,after in pairs:
        if before.encode() not in page or after.encode() in page:
            raise ValueError('MB16 film: exact word occurrence drift')
        page=page.replace(before.encode(),after.encode())
    return page

def derive(original,words=()):
    for before,after in EDITS:
        if original.count(before.encode())!=1:
            raise ValueError('MB16 film: exact shell occurrence drift')
        original=original.replace(before.encode(),after.encode())
    return exchange(original,words)

def verify_delta(original,candidate,words=()):
    if candidate!=original and candidate!=derive(original) and candidate!=derive(original,words):
        raise ValueError('MB16 film: bytes outside exact shell-home delta')
    return original

def reconstruct(current,words=()):
    """Invert only the exact words and the three exact premiere shell edits. Not a native proof."""
    trial = exchange(current,[(after,before) for before,after in words]) if any(after.encode() in current for _,after in words) else current
    for before, after in reversed(EDITS):
        after_b, before_b = after.encode(), before.encode()
        if trial.count(after_b) == 1 and before_b not in trial:
            trial = trial.replace(after_b, before_b, 1)
        elif trial.count(before_b) != 1:
            raise ValueError('MB16 film: bytes outside exact shell-home delta')
    return verify_delta(trial, current, words)

def build_preimage(root, path, current):
    try:
        return preimage(root, path, current)
    except ValueError as error:
        if 'native proof unavailable' not in str(error):
            raise
        if path != PATH:
            return current
        return reconstruct(current, words(root))

def preimage(root,path,current):
    if path!=PATH:return current
    root=Path(root)
    if not (root/RECORD).exists() and not (root/RECORD).is_symlink():return current
    from i18n.seo_continuations import require_regular_inputs
    inputs=[MODULE,RECORD,home.MODULE,home.RECORD,'locales/registry.json',
            'scripts/build-international.py','scripts/i18n/same_page_injection.py',PATH]
    require_regular_inputs(root,inputs)
    record=json.loads((root/RECORD).read_bytes())
    if set(record)!={'base','path','originalSha256','words'} or record['base']!=home.BASE or record['path']!=PATH:
        raise ValueError('MB16 film: record scope drift')
    try:
        head=home.git(root,'rev-parse','HEAD').decode().strip()
        subprocess.run(['git','-C',str(root),'merge-base','--is-ancestor',home.BASE,head],
                       check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
        for rel in inputs:
            if (root/rel).read_bytes()!=home.git(root,'show',head+':'+rel):
                raise ValueError('MB16 film: raw native HEAD fidelity differs '+rel)
        from i18n.guide_nav import without_film_nav  # The shared header comes off byte for byte before anything is compared.
        from i18n.film_availability_dec14 import strip as earlier_date  # The caller hands over the page with the earlier check date back.
        native=earlier_date(PATH,(root/PATH).read_bytes()).decode()
        if current!=without_film_nav(native).encode():raise ValueError('MB16 film: caller differs from native candidate')
        home.preimage(root,'index.html',(root/'index.html').read_bytes())
        original=home.git(root,'show',home.BASE+':'+PATH)
        if home.sha(original)!=record['originalSha256']:raise ValueError('MB16 film: original fixed-base hash differs')
        return verify_delta(original,current,words(root))
    except (OSError,subprocess.CalledProcessError) as error:
        raise ValueError('MB16 film: native proof unavailable, export rejected') from error
