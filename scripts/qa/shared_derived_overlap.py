"""Diff regen_shared_derived.sh outputs against two shard-check inputs.

apply_shared_derived.sh replays whatever regen_shared_derived.sh wrote. A
shard step that reads one of those paths sees the post-apply tree. The same
command on i18n-test or qa-freshness sees the incoming checkout. Those two
runs are the same check only when the input sets are disjoint.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REGEN = ROOT / 'scripts/ci/regen_shared_derived.sh'

PRODUCERS = (
    'scripts/sitemap_lastmod.py',
    'scripts/build-search-index.mjs',
    'scripts/i18n/refresh_saint_home_bindings.py',
    'scripts/i18n/refresh_saint_archive_bindings.py',
    'scripts/build-same-page-control.py',
)

_SKIP_HTML = {'node_modules', '.git', 'src', 'templates', 'docs', 'test-results', 'playwright-report'}


def _text(rel):
    return (ROOT / rel).read_text()


def regen_producers():
    return tuple(re.findall(r'^(?:python3|node) (scripts/\S+)', REGEN.read_text(), re.M))


def sitemap_writes():
    src = _text('scripts/sitemap_lastmod.py')
    if 'path = root / "sitemap.xml"' not in src or 'path.write_text' not in src:
        raise ValueError('sitemap_lastmod.py no longer writes sitemap.xml')
    return {'sitemap.xml'}


def search_index_writes():
    src = _text('scripts/build-search-index.mjs')
    match = re.search(r'const LOCALES = \[([^\]]+)\]', src)
    if match is None or 'search-index/${loc}.json' not in src or 'writeFile(file, out)' not in src:
        raise ValueError('search index no longer writes search-index/<locale>.json')
    locales = re.findall(r"'([^']+)'", match.group(1))
    if 'en' in locales or not locales:
        raise ValueError('search index locale list changed')
    # Pages outside a locale prefix are indexed as en.
    return {f'search-index/{loc}.json' for loc in ('en', *locales)}


def home_binding_writes():
    src = _text('scripts/i18n/refresh_saint_home_bindings.py')
    for bit in (
        "root/'locales/en/home-copy.json'",
        "root/f'locales/{lang}/home-copy.json'",
        "root/'locales/en/home-bindings.json'",
        "root/'locales/en/saint-of-day-copy.json'",
        "['homepageMirrors']['renderLocales']",
    ):
        if bit not in src:
            raise ValueError('saint home binding outputs changed: missing ' + bit)
    registry = json.loads((ROOT / 'locales/registry.json').read_text())
    paths = {
        'locales/en/home-copy.json',
        'locales/en/home-bindings.json',
        'locales/en/saint-of-day-copy.json',
    }
    paths.update(
        f'locales/{lang}/home-copy.json'
        for lang in registry['homepageMirrors']['renderLocales']
    )
    return paths


def archive_writes():
    src = _text('scripts/i18n/refresh_saint_archive_bindings.py')
    for bit in (
        "FAMILY='saint-of-the-day-master'",
        "f'locales/en/{FAMILY}-bindings.json'",
        "locales/{lang}/{FAMILY}-copy.json",
    ):
        if bit not in src:
            raise ValueError('saint archive outputs changed: missing ' + bit)
    paths = {'locales/en/saint-of-the-day-master-bindings.json'}
    for path in (ROOT / 'locales').glob('*/saint-of-the-day-master-copy.json'):
        paths.add(path.relative_to(ROOT).as_posix())
    if len(paths) < 2:
        raise ValueError('saint archive copy catalogs are missing')
    return paths


def same_page_script_writes():
    injection = _text('scripts/i18n/same_page_injection.py')
    control = _text('scripts/build-same-page-control.py')
    for bit in ("root/'same-page-manifest.js'", "root/'same-page-copy.js'"):
        if bit not in injection:
            raise ValueError('same-page control no longer emits ' + bit)
    if 'control_outputs' not in control or 'path.write_text' not in control:
        raise ValueError('build-same-page-control.py no longer writes control outputs')
    return {'same-page-manifest.js', 'same-page-copy.js'}


def derived_file_writes():
    """Paths regen_shared_derived.sh can change, excluding canonical HTML.

    HTML is open-ended (every canonical page). same_page_html_output() is the
    same filter build-same-page-control.py uses, applied per candidate.
    """
    if regen_producers() != PRODUCERS:
        raise ValueError('regen_shared_derived.sh producers changed: ' + repr(regen_producers()))
    paths = set()
    paths |= sitemap_writes()
    paths |= search_index_writes()
    paths |= home_binding_writes()
    paths |= archive_writes()
    paths |= same_page_script_writes()
    return paths


def same_page_html_output(rel):
    """True when build-same-page-control.py will rewrite this HTML path."""
    from bs4 import BeautifulSoup
    file = ROOT / rel
    if not file.is_file() or file.suffix != '.html':
        return False
    if any(part in _SKIP_HTML for part in Path(rel).parts):
        return False
    text = file.read_text()
    soup = BeautifulSoup(text, 'html.parser')
    canonical = soup.select_one('link[rel=canonical]')
    robots = soup.select_one('meta[name=robots]')
    if not canonical or not soup.main:
        return False
    if robots and 'noindex' in (robots.get('content') or ''):
        return False
    if not (canonical.get('href') or '').startswith('https://marsharbel.com/'):
        return False
    copy = json.loads((ROOT / 'locales/same-page-copy.json').read_text())
    lang = soup.html.get('lang', 'en') if soup.html is not None else 'en'
    if lang not in copy:
        return False
    return 'https://marsharbel.com/' in text


def i18n_check_reads():
    """Inputs npm run i18n:check opens that are named by the producer scripts.

    build-international.py also re-reads generated HTML. Those pages are
    covered by same_page_html_output when a caller passes them; the paths
    returned here are the non-HTML inputs the two commands name directly,
    plus the home-copy catalogs shared_header_chrome opens for feast, litany,
    and chaplet.
    """
    script = json.loads((ROOT / 'package.json').read_text())['scripts']['i18n:check']
    expected = 'python3 scripts/build-international.py --check && python3 scripts/qa/check_i18n_policy.py'
    if script != expected:
        raise ValueError('npm run i18n:check changed: ' + script)
    international = _text('scripts/build-international.py')
    if "sitemap = root / 'sitemap.xml'" not in international or 'sitemap.read_text()' not in international:
        raise ValueError('build-international.py no longer reads sitemap.xml')
    for call in ('render_feast(', 'render_litany(', 'render_chaplet('):
        if call not in international:
            raise ValueError('build-international.py no longer calls ' + call)
    feast = _text('scripts/i18n/feast_mirror.py')
    if 'shared_header_chrome(root,lang)' not in feast or "registry['domMirrors']['feast']['routes']" not in feast:
        raise ValueError('feast mirror no longer reads shared header chrome per route')
    if "shared_header_chrome(root,'ar')" not in _text('scripts/i18n/litany_mirror.py'):
        raise ValueError('litany mirror no longer reads Arabic shared header chrome')
    if "shared_header_chrome(root,'ar')" not in _text('scripts/i18n/chaplet_mirror.py'):
        raise ValueError('chaplet mirror no longer reads Arabic shared header chrome')
    chrome = _text('scripts/i18n/shared_chrome.py')
    if "root / 'locales/en/home-copy.json'" not in chrome or "root / f'locales/{lang}/home-copy.json'" not in chrome:
        raise ValueError('shared header chrome no longer reads home-copy catalogs')
    policy = _text('scripts/qa/check_i18n_policy.py')
    if "(root/'same-page-copy.js').read_text()" not in policy:
        raise ValueError('i18n policy no longer reads same-page-copy.js')
    if not re.search(
        r"path\.name=='same-page-manifest\.js':\n\s+from i18n\.manifest_policy import manifest_text_counter\n\s+counter=manifest_text_counter\(root,path\.read_text\(\),values\)",
        policy,
    ):
        raise ValueError('i18n policy no longer reads same-page-manifest.js')
    registry = json.loads((ROOT / 'locales/registry.json').read_text())
    reads = {
        'sitemap.xml',
        'locales/en/home-copy.json',
        'locales/ar/home-copy.json',
        'same-page-copy.js',
        'same-page-manifest.js',
    }
    reads.update(f'locales/{lang}/home-copy.json' for lang in registry['domMirrors']['feast']['routes'])
    return reads


def eucharistic_check_reads():
    """Inputs build-eucharistic-miracles.py --check opens from its own outputs.

    The header source and the rendered pages are read back by --check.
    control_outputs adds the two same-page scripts to that output map, so
    --check reads those too. The nav partial is read and is not a same-page
    output; callers see it in this set and not in the overlap.
    """
    src = _text('scripts/build-eucharistic-miracles.py')
    for bit in (
        "ROOT/'miracles/index.html'",
        "ROOT/'partials/primary-navigation.html'",
        'control_outputs(',
        'path.read_text()!=rendered',
        "'--check' in sys.argv",
    ):
        if bit not in src:
            raise ValueError('eucharistic check inputs changed: missing ' + bit)
    injection = _text('scripts/i18n/same_page_injection.py')
    if "out[root/'same-page-manifest.js']" not in injection or "out[root/'same-page-copy.js']" not in injection:
        raise ValueError('control_outputs no longer returns the same-page scripts')
    catalog = json.loads((ROOT / 'locales/en/eucharistic-miracles.json').read_text())
    reads = {
        'miracles/index.html',
        'partials/primary-navigation.html',
        'same-page-manifest.js',
        'same-page-copy.js',
        'miracles/eucharistic/index.html',
    }
    reads.update(f'miracles/eucharistic/{key}.html' for key in catalog['stories'])
    return reads


def overlap(reads):
    writes = derived_file_writes()
    return {
        rel for rel in reads
        if rel in writes or same_page_html_output(rel)
    }
