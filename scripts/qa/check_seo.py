#!/usr/bin/env python3
"""Check indexable public pages against sitemap, metadata, heading order, viewport, and extensionless redirects before release."""
import argparse
import ast
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
import os
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
SITE = "https://marsharbel.com"
sys.path.insert(0, str(ROOT / "scripts"))
from i18n.catalog import public_html_files
from sitemap_lastmod import validate as validate_lastmod


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.meta = {}
        self.canonicals = []
        self.alternates = {}
        self.title = ""
        self.in_title = False
        self.in_schema = False
        self.schema = ""
        self.schemas = []
        self.has_head = False
        self.h1_count = 0
        self.headings = []
        self.viewports = []
        self.missing_alt = []
        self.references = []
        self.anchors = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in {"h1", "h2", "h3", "h4", "h5", "h6"}:
            level = int(tag[1])
            self.headings.append(level)
            if level == 1:
                self.h1_count += 1
        if tag == "meta" and (attrs.get("name") or "").lower() == "viewport":
            self.viewports.append(attrs.get("content") or "")
        if tag == "img" and "alt" not in attrs:
            self.missing_alt.append(attrs.get("src", "unknown image"))
        if tag == "a" and attrs.get("href"):
            self.anchors.append(attrs["href"])
        if tag in ("a", "link", "img", "script", "source"):
            reference = attrs.get("href" if tag in ("a", "link") else "src")
            if reference:
                self.references.append(reference)
        if tag == "head":
            self.has_head = True
        if tag == "meta":
            self.meta[attrs.get("name", attrs.get("property", ""))] = attrs.get("content", "")
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonicals.append(attrs.get("href", ""))
        if tag == "link" and attrs.get("rel") == "alternate" and attrs.get("hreflang"):
            self.alternates[attrs["hreflang"]] = attrs.get("href", "")
        if tag == "title":
            self.in_title = True
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self.in_schema = True
            self.schema = ""

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_schema:
            self.schema += data

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script" and self.in_schema:
            self.schemas.append(self.schema)
            self.in_schema = False


# 22nd/minibook run inline scripts after their includes; testimonies.html
# loads the Supabase auth client and is left to the testimony lane.
SYNC_SCRIPT_PAGES = {"22nd-of-the-month.html", "rosary-minibook.html", "testimonies.html"}

# Large media served via direct TUS upload to the webroot, never git-tracked
# (see .gitignore). Referenced from pages but absent from the repo by design.
TUS_ONLY_ASSETS = {"media/storybook-pio/pio-film-endcard.mp4"}

# Dec 10 2026 (Joey): the 17-check SEO gate. Five additions live here:
# og:image presence, slug sanity, orphan (inbound-link) detection,
# mixed-content resource loads, and the image-weight ratchet.
IMAGE_WEIGHT_UNSHIPPED_DIRS = {"test-results", "tmp", "output", "playwright-report"}
IMAGE_WEIGHT_BASELINE = Path(__file__).resolve().parent / "image-weight-baseline.json"

# Dec 11 2026: heading order, viewport, and extensionless-redirect gates.
# Pre-existing gaps are seeded in seo-structure-baseline.json. A new skip,
# a missing or invalid viewport, or a new .html / extensionless mismatch
# fails. An entry whose page is now clean must be removed so the allowance
# only shrinks (same ratchet as the image-weight baseline and ORPHAN_ALLOWANCE).
SEO_STRUCTURE_BASELINE = Path(__file__).resolve().parent / "seo-structure-baseline.json"
_STRUCTURE_KEYS = ("headingSkips", "viewportDefects", "htmlRedirects", "canonicalServes")

# Pages with no inbound internal link when the orphan check was introduced.
# Each is structural: locale homes and locale hubs reached through the
# language switcher (JS), locale All Saints pages, or pages linked only from
# keyed masters the static scan cannot follow. A NEW indexable page with no
# inbound link fails; removing a page's orphan status is always welcome.
ORPHAN_ALLOWANCE = frozenset({
    "https://marsharbel.com/accessibility",
    "https://marsharbel.com/terms-of-service",
    "https://marsharbel.com/st-lucy",
    "https://marsharbel.com/st-spyridon",
    "https://marsharbel.com/miracles/",
    "https://marsharbel.com/miracles/eucharistic/",
    "https://marsharbel.com/ar/", "https://marsharbel.com/ar/miracles/", "https://marsharbel.com/ar/miracles/eucharistic/",
    "https://marsharbel.com/de/", "https://marsharbel.com/de/allerheiligen", "https://marsharbel.com/de/miracles/", "https://marsharbel.com/de/miracles/eucharistic/",
    "https://marsharbel.com/es/", "https://marsharbel.com/es/miracles/eucharistic/", "https://marsharbel.com/es/todos-los-santos",
    "https://marsharbel.com/fr/", "https://marsharbel.com/fr/miracles/eucharistic/", "https://marsharbel.com/fr/toussaint",
    "https://marsharbel.com/hi/",
    "https://marsharbel.com/it/", "https://marsharbel.com/it/miracles/eucharistic/", "https://marsharbel.com/it/tutti-i-santi",
    "https://marsharbel.com/pl/", "https://marsharbel.com/pl/miracles/eucharistic/", "https://marsharbel.com/pl/wszystkich-swietych",
    "https://marsharbel.com/pt/", "https://marsharbel.com/pt/miracles/eucharistic/", "https://marsharbel.com/pt/todos-os-santos",
    "https://marsharbel.com/ru/",
    "https://marsharbel.com/th/",
    "https://marsharbel.com/zh-Hans/",
})

# Pages that .htaccess gives up for a successor. Their files stay in git because
# tests and proofs read them, but no visitor sees them any more. So they are no
# pages for search engines: every address of the page leads to the successor in
# one permanent step, the successor answers itself, the sitemap leaves the page
# out, and no other page links to it.
RETIRED_PAGES = {
    "shop.html": "/store",
    "shop-mockup.html": "/store",
    "souvenirs.html": "/store",
    "voice-lab.html": "/rosary-visual-guide",
    "rosary-source-text.html": "/rosary-prayer-coach",
}

SLUG_SEGMENT = re.compile(r"^[a-z0-9-]+$")
LOCALE_SEGMENT = re.compile(r"^[a-z]{2,3}(-[A-Z][a-z]+)?$")
MIXED_CONTENT = re.compile(
    r'<(?:img|script|iframe|source|video|audio|embed|track)\b[^>]*\bsrc\s*=\s*"http://[^"]+'
    r'|<link\b[^>]*\bhref\s*=\s*"http://[^"]+')


def _slug_errors(relative_path, locales):
    relative_path = Path(relative_path)
    parts = relative_path.parts
    for index, segment in enumerate(parts):
        stem = segment[:-5] if segment.endswith(".html") else segment
        if SLUG_SEGMENT.match(stem):
            continue
        if index == 0 and LOCALE_SEGMENT.match(stem):
            continue  # registered locale directory such as zh-Hans
        return f"{relative_path}: slug segment must be lowercase letters, digits and hyphens: {segment}"
    return None


def _canonical_of(href, base_relative):
    parsed = urlsplit(href)
    if parsed.scheme or parsed.netloc:
        if not href.startswith(SITE):
            return None
        path = parsed.path
    else:
        path = unquote(parsed.path)
        if not path:
            return None
    url = SITE + path if path.startswith("/") else SITE + "/" + (base_relative.parent / path).as_posix()
    url = url.split("#")[0]
    if url.endswith("/index.html"):
        url = url[:-10]
    if url.endswith(".html"):
        url = url[:-5]
    if url != SITE + "/" and url.endswith("/"):
        url = url[:-1]
    return url or SITE + "/"


def _image_weight_errors(root):
    baseline = json.loads(IMAGE_WEIGHT_BASELINE.read_text())
    cap = baseline["capBytes"]
    registered = baseline["files"]
    errors = []
    seen = {}
    for extension in ("*.jpg", "*.jpeg", "*.png", "*.webp", "*.gif", "*.avif"):
        for file in root.rglob(extension):
            if "node_modules" in file.parts or ".git" in file.parts:
                continue
            # Generated test and build output is never shipped (CI Playwright screenshots live here).
            if file.relative_to(root).parts[0] in IMAGE_WEIGHT_UNSHIPPED_DIRS:
                continue
            size = file.stat().st_size
            if size > cap:
                relative = file.relative_to(root).as_posix()
                seen[relative] = size
                if relative not in registered:
                    errors.append(f"{relative}: image is {size} bytes, over the {cap} byte budget (compress it or the change cannot land)")
    for name, size in sorted(registered.items()):
        target = root / name
        if not target.exists():
            errors.append(f"image-weight baseline: {name} no longer exists; remove its entry")
        elif target.stat().st_size <= cap:
            errors.append(f"image-weight baseline: {name} is now under the {cap} byte budget; remove its entry so the budget ratchets down")
    return errors


def _heading_skips(levels):
    """Skipped heading levels in document order. h1 then h3 is h1->h3; a drop back to h2 is fine."""
    skips = []
    previous = 0
    for level in levels:
        if level > previous + 1:
            origin = f"h{previous}" if previous else "start"
            skips.append(f"{origin}->h{level}")
        previous = level
    return skips


def _viewport_problem(contents):
    """None when the page has one viewport meta that sets device width, scale 1, and does not lock zoom."""
    if not contents:
        return "missing"
    if len(contents) != 1:
        return "multiple"
    compact = re.sub(r"\s+", "", contents[0]).lower()
    if not compact:
        return "empty"
    widths = re.findall(r"(?:^|,)width=([^,]+)", compact)
    scales = re.findall(r"(?:^|,)initial-scale=([^,]+)", compact)
    if widths != ["device-width"] or len(scales) != 1 or not re.fullmatch(r"1(?:\.0+)?", scales[0]):
        return compact
    if re.search(r"(?:^|,)user-scalable=(?:no|0)(?:,|$)", compact):
        return compact
    for value in re.findall(r"(?:^|,)maximum-scale=([^,]+)", compact):
        try:
            if float(value) < 5:
                return compact
        except ValueError:
            return compact
    return None


def _viewport_message(rel, problem, registered):
    if problem == "missing":
        detail = "missing viewport meta"
    elif problem == "multiple":
        detail = "multiple viewport metas"
    else:
        detail = f"invalid viewport meta ({problem})"
    if registered is None:
        return f"{rel}: {detail}"
    return f"{rel}: {detail} (baseline allows {registered})"


def _load_structure_baseline():
    try:
        data = json.loads(SEO_STRUCTURE_BASELINE.read_text())
    except (OSError, ValueError) as error:
        return None, [f"seo structure baseline: {error}"]
    if not isinstance(data, dict):
        return None, ["seo structure baseline: expected an object"]
    errors = []
    for key in _STRUCTURE_KEYS:
        if not isinstance(data.get(key), dict):
            errors.append(f"seo structure baseline: {key} must be an object")
    if errors:
        return None, errors
    return data, []


def _heading_entry_errors(rel, levels, registered_map, seen):
    seen.add(rel)
    actual = _heading_skips(levels)
    registered = registered_map.get(rel)
    if actual:
        if registered != actual:
            if registered is None:
                return [f"{rel}: heading level skips {', '.join(actual)}"]
            return [f"{rel}: heading skips changed from {_skip_text(registered)} to {_skip_text(actual)}"]
        return []
    if registered is not None:
        return [f"{rel}: heading hierarchy is clean; remove it from the heading baseline"]
    return []


def _skip_text(value):
    if isinstance(value, list):
        return ", ".join(str(item) for item in value)
    return str(value)


def _viewport_entry_errors(rel, contents, registered_map, seen):
    seen.add(rel)
    problem = _viewport_problem(contents)
    registered = registered_map.get(rel)
    if problem:
        if registered != problem:
            return [_viewport_message(rel, problem, registered)]
        return []
    if registered is not None:
        return [f"{rel}: viewport is valid; remove it from the viewport baseline"]
    return []


def _stale_structure_errors(baseline, viewport_seen, heading_seen):
    errors = []
    for name in sorted(baseline["viewportDefects"]):
        if name not in viewport_seen:
            errors.append(f"viewport baseline: {name} is not an HTML page; remove its entry")
    for name in sorted(baseline["headingSkips"]):
        if name not in heading_seen:
            errors.append(f"heading baseline: {name} is not an indexable page; remove its entry")
    return errors


_REWRITE_COND = re.compile(r"^\s*RewriteCond\s+(\S+)\s+(\S+)(?:\s+\[([^\]]+)\])?\s*$")
_REWRITE_RULE = re.compile(r"^\s*RewriteRule\s+(\S+)\s+(\S+)\s+\[([^\]]+)\]\s*$")
_REWRITE_VARS = {"HTTP_HOST", "THE_REQUEST", "REQUEST_URI", "REQUEST_FILENAME", "DOCUMENT_ROOT"}


def _flag_set(text):
    if not text:
        return frozenset()
    return frozenset(part.strip() for part in text.split(",") if part.strip())


def _parse_rewrites(text):
    rules = []
    errors = []
    pending = []
    for raw_line in text.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if stripped.startswith("RewriteCond"):
            match = _REWRITE_COND.match(stripped)
            if not match:
                errors.append(f".htaccess: unrecognized RewriteCond: {stripped}")
                pending = []
                continue
            pending.append((match.group(1), match.group(2), match.group(3) or ""))
            continue
        if stripped.startswith("RewriteRule"):
            match = _REWRITE_RULE.match(stripped)
            if not match:
                errors.append(f".htaccess: unrecognized RewriteRule: {stripped}")
                pending = []
                continue
            compiled, error = _compile_rewrite(match.group(1), match.group(2), match.group(3), pending)
            pending = []
            if error:
                errors.append(error)
                continue
            rules.append(compiled)
            continue
        if pending:
            errors.append(".htaccess: RewriteCond not attached to a RewriteRule")
            pending = []
    if pending:
        errors.append(".htaccess: RewriteCond not attached to a RewriteRule")
    return rules, errors


def _compile_rewrite(pattern, target, flags, conds):
    for token in re.findall(r"%\{([A-Z0-9_]+)\}", " ".join(test for test, _, _ in conds) + " " + target):
        if token not in _REWRITE_VARS:
            return None, f".htaccess: unsupported rewrite variable %{{{token}}}"
    try:
        cre = re.compile(pattern)
    except re.error as error:
        return None, f".htaccess: RewriteRule pattern does not compile: {pattern}: {error}"
    compiled_conds = []
    for test, cond_pattern, flag_text in conds:
        flag_set = _flag_set(flag_text)
        negate = cond_pattern.startswith("!")
        body = cond_pattern[1:] if negate else cond_pattern
        if body.startswith("-") and body not in {"-f", "-d"}:
            return None, f".htaccess: unrecognized RewriteCond: {cond_pattern}"
        kind = "file" if body in {"-f", "-d"} else "regex"
        compiled = None
        if kind == "regex":
            try:
                compiled = re.compile(body, re.IGNORECASE if "NC" in flag_set else 0)
            except re.error as error:
                return None, f".htaccess: RewriteCond pattern does not compile: {cond_pattern}: {error}"
        compiled_conds.append({
            "test": test,
            "pattern": cond_pattern,
            "negate": negate,
            "kind": kind,
            "body": body,
            "flags": flag_set,
            "cre": compiled,
        })
    flag_set = _flag_set(flags)
    external = any(flag == "R" or (flag.startswith("R=") and flag != "R=404") for flag in flag_set)
    return {
        "pattern": pattern,
        "target": target,
        "flags": flag_set,
        "external": external,
        "conds": compiled_conds,
        "cre": cre,
    }, None


def _rule_index(rules, pattern, target, flags, conds):
    want_flags = frozenset(flags)
    want_conds = tuple((test, cond_pattern, frozenset(cond_flags)) for test, cond_pattern, cond_flags in conds)
    for index, rule in enumerate(rules):
        got = tuple((cond["test"], cond["pattern"], cond["flags"]) for cond in rule["conds"])
        if (rule["pattern"], rule["target"], rule["flags"], got) == (pattern, target, want_flags, want_conds):
            return index
    return None


def _nth(groups, index):
    if 1 <= index <= len(groups) and groups[index - 1] is not None:
        return groups[index - 1]
    return ""


def _expand_test(test, ctx, groups):
    def var(match):
        name = match.group(1)
        if name == "HTTP_HOST":
            return "marsharbel.com"
        if name == "THE_REQUEST":
            return ctx["the_request"]
        if name == "REQUEST_URI":
            return ctx["uri"]
        if name == "REQUEST_FILENAME":
            return ctx["filename"]
        if name == "DOCUMENT_ROOT":
            return ctx["root"]
        raise KeyError(name)
    text = re.sub(r"%\{([A-Z0-9_]+)\}", var, test)
    return re.sub(r"\$(\d)", lambda match: _nth(groups, int(match.group(1))), text)


def _expand_sub(text, groups, cond_groups, uri):
    text = text.replace("%{REQUEST_URI}", uri)
    text = re.sub(r"\$(\d)", lambda match: _nth(groups, int(match.group(1))), text)
    return re.sub(r"%(\d)", lambda match: _nth(cond_groups, int(match.group(1))), text)


def _cond_passes(cond, ctx, groups):
    test = _expand_test(cond["test"], ctx, groups)
    if cond["kind"] == "file":
        target = Path(test)
        matched = target.is_file() if cond["body"] == "-f" else target.is_dir()
        captures = ()
    else:
        found = cond["cre"].search(test)
        matched = found is not None
        captures = found.groups() if found else ()
    passed = (not matched) if cond["negate"] else matched
    if passed and not cond["negate"]:
        return True, captures
    return passed, ()


def _apply_rewrites(root, rules, path, *, permanent_redirects=False):
    ctx = {
        "path": path,
        "uri": "/" if path == "" else "/" + path,
        "filename": str(root if path == "" else root / path),
        "the_request": "GET " + ("/" if path == "" else "/" + path) + " HTTP/1.1",
        "root": str(root),
    }
    for rule in rules:
        found = rule["cre"].match(ctx["path"])
        if not found:
            continue
        groups = found.groups()
        cond_groups = ()
        blocked = False
        for cond in rule["conds"]:
            passed, captures = _cond_passes(cond, ctx, groups)
            if not passed:
                blocked = True
                break
            if captures:
                cond_groups = captures
        if blocked:
            continue
        target = _expand_sub(rule["target"], groups, cond_groups, ctx["uri"])
        if target == "-":
            if "R=404" in rule["flags"]:
                return "status:404"
            if "F" in rule["flags"]:
                return "status:403"
            if "G" in rule["flags"]:
                return "status:410"
            return f"passthrough:{path}"
        if rule["external"]:
            if permanent_redirects and "R=301" not in rule["flags"]:
                return f"nonpermanent redirect:{target}"
            return f"redirect:{target}"
        served = target[1:] if target.startswith("/") else target
        return f"serve:{served}"
    return _directory_fallback(root, path)


def _directory_fallback(root, path):
    candidate = root if path == "" else root / path
    if path == "" or path.endswith("/") or candidate.is_dir():
        index = candidate / "index.html"
        if index.is_file():
            return f"serve:{index.relative_to(root).as_posix()}"
        label = path.rstrip("/") or "/"
        return f"directory:{label}"
    if candidate.is_file():
        return f"serve:{path}"
    return f"miss:{path or '/'}"


# Exact subtree roots, never matches by basename. Non-route classifications are
# deployment intent, not a promise that arbitrary files below them are private.
_DIRECTORY_DENIALS = {
    '403': frozenset({'.github', 'light', 'content', 'docs', 'partials', 'personal-docs', 'scripts',
                     'services', 'src', 'supabase', 'templates', 'tests',
                     '.githooks', '.playwright-cli', 'config', 'drafts', 'generated',
                     'manual-narration', 'rosary-factory', 'tasks', 'tests-ui'}),
    '410': frozenset({'book-pages', 'source-pages', 'story-production'}),
}
# transcripts/ stays served: the voice-testimony pages fetch from it.
_DIRECTORY_SOURCE = frozenset({'transcripts'})
_DIRECTORY_ASSETS = frozenset({
    'api', 'assets', 'books/joyful', 'locales', 'media', 'mockup-products',
    'pwa', 'search-index',
})

# Parents that return 403 today. Shrink-only: fix a route, then delete its entry.
# Never add one; a new indexless parent must get an index or a redirect instead.
# The list may only be a subset of the one on the base branch, so a removed entry
# cannot come back. The reviewed six below bootstrap a base that predates the gate.
_DIRECTORY_REVIEWED_GAPS = frozenset({
    'mysteries', 'es/miracles', 'fr/miracles', 'it/miracles', 'pl/miracles', 'pt/miracles',
})
_DIRECTORY_KNOWN_GAPS = frozenset()


def _directory_gap_base_ref(env):
    """The trusted commit this candidate is measured against."""
    if env.get('GITHUB_BASE_REF'):
        return f"origin/{env['GITHUB_BASE_REF']}"
    if env.get('GITHUB_EVENT_NAME') == 'merge_group':
        return env.get('SITEMAP_BASELINE') or ''
    if env.get('GITHUB_EVENT_NAME') == 'push':
        return 'HEAD^'
    return 'origin/stage'


def _directory_gap_ratchet(root, current, base_ref):
    """Fail closed unless current only keeps entries the base already had."""
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=root, stderr=subprocess.DEVNULL).decode()

    try:
        commit = git('rev-parse', '--verify', '--end-of-options', f'{base_ref}^{{commit}}').strip()
        listed = git('ls-tree', '--name-only', commit, '--', 'scripts/qa/check_seo.py').strip()
        source = git('show', f'{commit}:scripts/qa/check_seo.py') if listed else ''
        values = [node.value for node in ast.parse(source).body if isinstance(node, ast.Assign)
                  and any(getattr(target, 'id', None) == '_DIRECTORY_KNOWN_GAPS' for target in node.targets)]
        if values:
            call = values[-1]
            allowed = frozenset(ast.literal_eval(call.args[0])) if call.args else frozenset()
        elif '_check_tracked_directories' in source:
            return ['public directories: base has the gate but no readable _DIRECTORY_KNOWN_GAPS']
        else:
            allowed = _DIRECTORY_REVIEWED_GAPS
    except (OSError, ValueError, SyntaxError, AttributeError, subprocess.CalledProcessError):
        return [f'public directories: cannot read the known-gap list at base {base_ref!r}']
    return [f'/{directory}: not in the base known-gap list; the list only shrinks'
            for directory in sorted(current - allowed)]


def _directory_parent_result(root, rules, path, tracked):
    visited = set()
    for _ in range(8):
        if path in visited:
            return 'redirect loop'
        visited.add(path)
        kind, _, target = _apply_rewrites(root, rules, path, permanent_redirects=True).partition(':')
        if kind == 'serve':
            if target not in tracked or not (root / target).is_file():
                return 'untracked or missing target'
            if not (root / target).resolve().is_relative_to(root.resolve()):
                return 'target escapes checkout'
            if len(visited) > 1:
                return '301'
            return 'index' if target == path.rstrip('/') + '/index.html' else 'rewrite-200'
        if kind != 'redirect':
            return f'{kind}:{target}'
        url = urlsplit(target)
        if (url.scheme not in ('', 'https', 'http') or url.username or url.password
                or (url.netloc and url.netloc.lower() not in ('marsharbel.com', 'www.marsharbel.com'))
                or not url.path.startswith('/')):
            return 'redirect is not a verifiable site path'
        path = unquote(url.path).lstrip('/')
        if any(part in ('.', '..') for part in path.split('/')):
            return 'redirect is not a verifiable site path'
    return 'redirect chain exceeds eight hops'


def _directory_routes(root, tracked, advertised=(), known_gaps=frozenset()):
    """Classify every ancestor of a deployable Git path; fail closed on new roots."""
    config = (root / '.htaccess').read_text(encoding='utf-8')
    rules, errors = _parse_rewrites(config)
    if errors:
        return {}, errors
    if not re.search(r'^DirectoryIndex\s+index\.html\s*$', config, re.M):
        return {}, ['public directories: root DirectoryIndex must be index.html']
    tracked = set(tracked)
    dirs = {parent.as_posix() for name in tracked for parent in PurePosixPath(name).parents
            if parent != PurePosixPath('.')}
    html_dirs = {parent.as_posix() for name in tracked if name.lower().endswith(('.html', '.htm'))
                 for parent in PurePosixPath(name).parents}
    outcomes = {}
    for directory in sorted(dirs):
        ancestors = (directory, *(p.as_posix() for p in PurePosixPath(directory).parents))
        denial = next((code for code, roots in _DIRECTORY_DENIALS.items()
                       if any(item in roots for item in ancestors)), None)
        if denial:
            actual = {_apply_rewrites(root, rules, path) for path in (directory, directory + '/')}
            if actual == {f'status:{denial}'} and directory not in advertised:
                outcomes[directory] = f'intentional-{denial}'
                continue
            errors.append(f'/{directory}: intentional {denial} no longer applies or path is advertised')
        if any(item in _DIRECTORY_SOURCE for item in ancestors) and directory not in advertised:
            outcomes[directory] = 'source/tooling'
            continue
        if (directory not in html_dirs and directory not in advertised
                and directory + '.html' not in tracked
                and any(item in _DIRECTORY_ASSETS for item in ancestors)):
            outcomes[directory] = 'static-assets/data'
            continue
        # Public nested configurations currently use only these safe directives.
        # Do not certify a root-rule approximation if a later config can override it.
        local_config = root / directory / '.htaccess'
        if f'{directory}/.htaccess' in tracked:
            directives = {line.split('#', 1)[0].strip().lower()
                          for line in local_config.read_text(encoding='utf-8').splitlines()}
            if directives - {'', 'options -indexes', 'directoryindex index.html'}:
                errors.append(f'/{directory}: unsupported nested .htaccess route directives')
        pair = tuple(_directory_parent_result(root, rules, path, tracked)
                     for path in (directory, directory + '/'))
        outcomes[directory] = ' / '.join(pair)
        if directory in known_gaps and pair == (f'directory:{directory}',) * 2:
            outcomes[directory] = 'known-gap'
            continue
        if not all(result in {'301', 'index', 'rewrite-200'} for result in pair):
            errors.append(f'/{directory}: public parent needs index.html or a working explicit .htaccess route '
                          f'(bare: {pair[0]}, slash: {pair[1]})')
    for directory in sorted(known_gaps):
        if outcomes.get(directory) != 'known-gap':
            errors.append(f'/{directory}: no longer an indexless gap; remove it from _DIRECTORY_KNOWN_GAPS')
    return outcomes, errors


def _check_tracked_directories(root, *, inventory=False):
    try:
        files = subprocess.check_output(['git', 'ls-files', '-z'], cwd=root).decode().split('\0')
        urls = ET.parse(root / 'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')
        advertised = set()
        for node in urls:
            url = urlsplit(node.text or '')
            if url.hostname in ('marsharbel.com', 'www.marsharbel.com'):
                advertised.add(unquote(url.path).strip('/'))
        outcomes, errors = _directory_routes(root, filter(None, files), advertised,
                                             _DIRECTORY_KNOWN_GAPS)
        errors += _directory_gap_ratchet(root, _DIRECTORY_KNOWN_GAPS,
                                         _directory_gap_base_ref(os.environ))
    except (OSError, ValueError, ET.ParseError, subprocess.CalledProcessError) as error:
        return [f'public directories: could not read tracked files, sitemap or Apache rules: {error}']
    if inventory:
        for directory, outcome in outcomes.items():
            print(f'{outcome}\t/{directory}')
    summary = ', '.join(f'{status}: {count}' for status, count in sorted(Counter(outcomes.values()).items()))
    print(f'Public-directory gate classified {len(outcomes)} tracked parent directories ({summary}).', flush=True)
    return errors


def _clean_url(rel):
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("index.html")]
    if rel.endswith(".html"):
        return "/" + rel[: -len(".html")]
    return "/" + rel


def _html_ideals(rel, headless):
    if rel in headless and re.fullmatch(r"google[^/]*\.html", rel):
        html_ideal = f"passthrough:{rel}"
    else:
        html_ideal = f"redirect:{_clean_url(rel)}"
    return html_ideal, f"serve:{rel}"


def _retired_page_errors(root, rules, rel, successor):
    errors = []
    clean = _clean_url(rel)[1:]
    for path in (rel, clean, clean + "/"):
        actual = _apply_rewrites(root, rules, path, permanent_redirects=True)
        if actual != f"redirect:{successor}":
            errors.append(f"{rel}: /{path} is {actual}, expected one 301 to {successor} (RETIRED_PAGES)")
    actual = _apply_rewrites(root, rules, successor[1:])
    if not actual.startswith("serve:") or actual.removeprefix("serve:") in RETIRED_PAGES:
        errors.append(f"{rel}: its successor {successor} does not answer itself, it is {actual}")
    return errors


def _redirect_compare(errors, rel, kind, actual, ideal, registered, seen):
    seen.add(rel)
    if kind == "html":
        noun = ".html request"
        ratchet = f"{rel}: .html request now matches its extensionless canonical; remove it from the redirect baseline"
    else:
        noun = "extensionless URL"
        ratchet = f"{rel}: extensionless URL now serves this file; remove it from the redirect baseline"
    if actual == ideal:
        if registered is not None:
            errors.append(ratchet)
        return
    if registered == actual:
        return
    if registered is None:
        errors.append(f"{rel}: {noun} is {actual}, expected {ideal}")
    else:
        errors.append(f"{rel}: {noun} is {actual}, expected {ideal} (baseline allows {registered})")


def _locale_alt(root):
    try:
        registry = json.loads((root / "locales/registry.json").read_text())
        codes = [code for code in registry["locales"] if code != "en"]
    except (OSError, ValueError, KeyError) as error:
        return None, [f".htaccess: cannot read locale registry for redirect rules: {error}"]
    errors = []
    for code in codes:
        if not re.fullmatch(r"[A-Za-z0-9-]+", code):
            errors.append(f".htaccess: locale code cannot be pinned in a redirect: {code}")
    if errors:
        return None, errors
    return "|".join(codes), []


def _required_redirects(alt):
    no_cond = ()
    return (
        ("misplaced rosary aliases", r"^(?:mysteries|miracles(?:/eucharistic)?)/rosary-visual-guide(?:\.html)?/?$", "/rosary-visual-guide", ("R=301", "L"), no_cond),
        ("legacy rosary alias", r"^rosary(?:\.html)?/?$", "/rosary-visual-guide", ("R=301", "L"), no_cond),
        ("legacy 22nd alias", r"^the-22nd-of-the-month(?:\.html)?/?$", "/22nd-of-the-month", ("R=301", "L"), no_cond),
        ("bare prayers alias", r"^prayers(?:\.html)?/?$", "/saint-charbel-prayers", ("R=301", "L"), no_cond),
        ("english prefix home", r"^en/?$", "/", ("R=301", "L"), no_cond),
        ("locale html suffix", rf"^({alt})\.html$", "/$1/", ("R=301", "L"), no_cond),
        ("locale bare hub", rf"^({alt})$", "/$1/", ("R=301", "L"), no_cond),
        ("english prefix alias", r"^en/([a-z0-9-]+)(?:\.html)?/?$", "/$1", ("R=301", "L"), (
            ("%{DOCUMENT_ROOT}/en/$1.html", "!-f", ()),
            ("%{DOCUMENT_ROOT}/$1.html", "-f", ()),
        )),
    )


def _redirect_hygiene_errors(root, baseline, headless):
    htaccess = root / ".htaccess"
    if not htaccess.is_file():
        return [".htaccess: missing; extensionless URLs and .html redirects are undefined"]
    rules, errors = _parse_rewrites(htaccess.read_text())
    alt, alt_errors = _locale_alt(root)
    errors.extend(alt_errors)
    google = _rule_index(rules, r"^google[^/]*\.html$", "-", ("L",), ())
    html_rule = _rule_index(
        rules, "^", "/%1", ("R=301", "L"),
        (("%{THE_REQUEST}", r"\s/+(.+?)\.html(?:[\s?]|$)", ("NC",)),),
    )
    internal = _rule_index(
        rules, r"^(.+?)/?$", "$1.html", ("L",), (
            ("%{REQUEST_FILENAME}", "!-d", ()),
            ("%{REQUEST_FILENAME}.html", "-f", ()),
        ),
    )
    slash = _rule_index(
        rules, r"^(.+)/$", "/$1", ("R=301", "L"), (
            ("%{REQUEST_URI}", "!^/$", ()),
            ("%{REQUEST_URI}", ".+/$", ()),
            ("%{REQUEST_FILENAME}", "!-d", ()),
        ),
    )
    if google is None:
        errors.append(".htaccess: missing the google verification HTML pass-through")
    if html_rule is None:
        errors.append(".htaccess: missing the direct .html to extensionless 301")
    elif google is not None and google > html_rule:
        errors.append(".htaccess: google verification HTML must pass through before the .html redirect")
    if internal is None:
        errors.append(".htaccess: missing the internal rewrite from extensionless URLs to .html files")
    if slash is None:
        errors.append(".htaccess: missing the trailing-slash redirect that keeps extensionless URLs canonical")
    if None not in (html_rule, internal, slash) and not (slash < internal):
        errors.append(".htaccess: trailing-slash redirect must run before the extensionless rewrite")
    if html_rule is not None and internal is not None and not (html_rule < internal):
        errors.append(".htaccess: the .html redirect must run before the extensionless rewrite")
    for rule in rules:
        if rule["external"] and ".html" in rule["target"].lower():
            errors.append(f".htaccess: external redirect points at a .html URL: {rule['target']}")
    if alt is not None:
        for label, pattern, target, flags, conds in _required_redirects(alt):
            if _rule_index(rules, pattern, target, flags, conds) is None:
                errors.append(f".htaccess: required redirect missing ({label})")
    if html_rule is None or internal is None:
        return errors
    html_seen = set()
    serve_seen = set()
    retired_seen = set()
    for path in public_html_files(root):
        rel = path.relative_to(root).as_posix()
        if rel in RETIRED_PAGES:
            retired_seen.add(rel)
            errors.extend(_retired_page_errors(root, rules, rel, RETIRED_PAGES[rel]))
            continue
        html_ideal, serve_ideal = _html_ideals(rel, headless)
        clean = _clean_url(rel)
        clean_path = "" if clean == "/" else clean[1:]
        _redirect_compare(
            errors, rel, "html", _apply_rewrites(root, rules, rel), html_ideal,
            baseline["htmlRedirects"].get(rel), html_seen)
        _redirect_compare(
            errors, rel, "serve", _apply_rewrites(root, rules, clean_path), serve_ideal,
            baseline["canonicalServes"].get(rel), serve_seen)
    for name in sorted(set(RETIRED_PAGES) - retired_seen):
        errors.append(f"{name}: listed in RETIRED_PAGES but not a public HTML page; remove its entry")
    for name in sorted(baseline["htmlRedirects"]):
        if name not in html_seen:
            errors.append(f"redirect baseline: {name} is not a public HTML page; remove its htmlRedirects entry")
    for name in sorted(baseline["canonicalServes"]):
        if name not in serve_seen:
            errors.append(f"redirect baseline: {name} is not a public HTML page; remove its canonicalServes entry")
    return errors


def check(root):
    errors = []
    structure, structure_errors = _load_structure_baseline()
    errors.extend(structure_errors)
    if structure is None:
        structure = {key: {} for key in _STRUCTURE_KEYS}
    headless = set()
    viewport_seen = set()
    heading_seen = set()
    urls = [node.text for node in ET.parse(root / "sitemap.xml").iter(
        "{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    if len(urls) != len(set(urls)):
        errors.append("sitemap.xml: duplicate URLs")
    expected = set()
    pages = {}
    page_paths = {}
    titles = {}
    for path in public_html_files(root):
        page = Page(path.read_text(encoding="utf-8"))
        page_rel = path.relative_to(root).as_posix()
        # Search Console verification files are tokens, not public HTML pages.
        if not page.has_head:
            headless.add(page_rel)
            if not path.name.startswith("google"):
                errors.append(f"{path.name}: missing HTML head")
            continue
        errors.extend(_viewport_entry_errors(page_rel, page.viewports, structure["viewportDefects"], viewport_seen))
        hidden = "noindex" in page.meta.get("robots", "").lower()
        if page_rel in RETIRED_PAGES and not hidden:  # The server leads on, but the file must not count as a page either.
            errors.append(f"{page_rel}: has moved to {RETIRED_PAGES[page_rel]} and must keep noindex")
        if page_rel in RETIRED_PAGES or hidden:
            continue
        relative_path = path.relative_to(root)
        if relative_path.name == "index.html":
            directory = relative_path.parent.as_posix()
            canonical = SITE + ("/" if directory == "." else f"/{directory}/")
        else:
            canonical = SITE + "/" + relative_path.with_suffix("").as_posix()
        expected.add(canonical)
        pages[canonical] = page
        page_paths[canonical] = relative_path
        # Local scripts load deferred so they never block first paint. Pages
        # with inline scripts that depend on execution order are exempt.
        mirrored_sync = {route.lstrip("/") + ".html" for family, cfg in json.loads((root / "locales/registry.json").read_text()).get("pageMirrors", {}).items()
                         if cfg["master"] in SYNC_SCRIPT_PAGES for route in cfg["routes"].values()}
        if relative_path.as_posix() not in SYNC_SCRIPT_PAGES | mirrored_sync:
            source = path.read_text(encoding="utf-8").split("<body", 1)[-1]
            for tag in re.findall(r"<script\b[^>]*\bsrc=[\"'](?!https?:)[^>]*>", source):
                if not re.search(r"\b(defer|async)\b|type=[\"']module", tag):
                    errors.append(f"{path.name}: render-blocking script, add defer: {tag}")
        if page.h1_count != 1:
            errors.append(f"{path.name}: expected one main heading, found {page.h1_count}")
        errors.extend(_heading_entry_errors(page_rel, page.headings, structure["headingSkips"], heading_seen))
        for image in page.missing_alt:
            errors.append(f"{path.name}: image missing alt attribute: {image}")
        for reference in page.references:
            parsed = urlsplit(reference)
            if parsed.scheme or parsed.netloc or not parsed.path:
                continue
            relative_path = unquote(parsed.path)
            target = root / relative_path.lstrip("/") if relative_path.startswith("/") else path.parent / relative_path
            repo_relative = relative_path.lstrip("/") if relative_path.startswith("/") else (path.parent / relative_path).relative_to(root).as_posix()
            if repo_relative in TUS_ONLY_ASSETS:
                continue
            if not target.exists() and not target.with_suffix(".html").exists():
                errors.append(f"{path.name}: missing local link or asset {reference}")
        # Internal links use clean URLs (docs/content-conventions.md): a link to
        # *.html or to "index" is a 301 on every crawl.
        for href in page.anchors:
            parsed = urlsplit(href)
            if parsed.scheme or parsed.netloc:
                continue
            if parsed.path.endswith(".html") or parsed.path.rsplit("/", 1)[-1] == "index":
                errors.append(f"{path.name}: internal link to a redirecting URL, use the clean URL: {href}")
        if page.canonicals != [canonical]:
            errors.append(f"{path.name}: expected exactly one canonical {canonical}")
        if not page.title.strip() or page.title in titles:
            errors.append(f"{path.name}: missing or duplicate title")
        titles[page.title] = path.name
        if not page.meta.get("description", "").strip():
            errors.append(f"{path.name}: missing description")
        if page.meta.get("og:url") != canonical:
            errors.append(f"{path.name}: Open Graph URL differs from canonical")
        if not page.meta.get("og:image", "").strip():
            errors.append(f"{path.name}: missing Open Graph image")
        slug_error = _slug_errors(path.relative_to(root), None)
        if slug_error:
            errors.append(slug_error)
        mixed = MIXED_CONTENT.findall(path.read_text(encoding="utf-8"))
        if mixed:
            errors.append(f"{path.name}: loads a resource over plain HTTP (mixed content): {mixed[0]}")
        for schema in page.schemas:
            try:
                json.loads(schema)
            except ValueError:
                errors.append(f"{path.name}: invalid JSON-LD")
    for url, page in pages.items():
        for language, alternate in page.alternates.items():
            if alternate not in pages:
                errors.append(f"{url}: language alternate {language} is not an indexable page: {alternate}")
            elif pages[alternate].alternates != page.alternates:
                errors.append(f"{url}: non-reciprocal language alternates with {alternate}")
    inbound = {url: set() for url in pages}
    retired = {SITE + _clean_url(rel): successor for rel, successor in RETIRED_PAGES.items()}
    for url, page in pages.items():
        for href in page.anchors:
            target = _canonical_of(href, page_paths[url])
            if target in retired:
                errors.append(f"{page_paths[url]}: links to {href}, which has moved to {retired[target]}")
            if target in inbound and target != url:
                inbound[target].add(url)
    for url in sorted(inbound):
        if not inbound[url] and url not in ORPHAN_ALLOWANCE and url != SITE + "/":
            errors.append(f"{url}: orphan page, no inbound internal link (link it from another page)")
    for url in sorted(ORPHAN_ALLOWANCE):
        if url in inbound and inbound[url]:
            errors.append(f"{url}: no longer an orphan; remove it from ORPHAN_ALLOWANCE so the allowance cannot quietly grow")
    errors.extend(_stale_structure_errors(structure, viewport_seen, heading_seen))
    errors.extend(_redirect_hygiene_errors(root, structure, headless))
    errors.extend(_image_weight_errors(root))
    # sitemapHeld lists the brand-new locale routes held behind the review overlay;
    # they join the sitemap in the change that clears it. Routes that were already
    # live and indexed before the overlay stay in the sitemap (removing them would
    # de-index live pages), so every other mirror route of such a family must be listed.
    held = set()
    must_list = set()
    for cfg in json.loads((root / "locales/registry.json").read_text()).get("pageMirrors", {}).values():
        if "sitemapHeld" not in cfg:
            continue
        for lang, route in cfg["routes"].items():
            if lang == "en":
                continue
            (held if lang in cfg["sitemapHeld"] else must_list).add(SITE + route)
    for url in sorted(held & set(urls)):
        errors.append(f"sitemap.xml: held route must not be listed yet: {url}")
    for url in sorted(must_list - set(urls)):
        errors.append(f"sitemap.xml: pre-existing indexed route dropped: {url}")
    for url in sorted(expected - set(urls) - held):
        errors.append(f"sitemap.xml: missing indexable page {url}")
    for url in sorted(set(urls) - expected):
        errors.append(f"sitemap.xml: URL is not an indexable canonical page: {url}")
    errors.extend(validate_lastmod(root))
    if f"Sitemap: {SITE}/sitemap.xml" not in (root / "robots.txt").read_text():
        errors.append("robots.txt: missing sitemap declaration")
    return errors, len(expected)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directories-only', action='store_true', help='audit tracked parent routes only and list their classifications')
    args = parser.parse_args()
    errors = _check_tracked_directories(ROOT, inventory=args.directories_only)
    if not args.directories_only and not errors:
        errors, count = check(ROOT)
    for error in errors:
        print(error, file=sys.stderr)
    if errors:
        sys.exit(1)
    if not args.directories_only:
        print(f"SEO checks passed: {count} indexable pages match the sitemap and metadata rules.")
