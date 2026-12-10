#!/usr/bin/env python3
"""Check indexable public pages against sitemap and metadata before release."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re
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
        self.missing_alt = []
        self.references = []
        self.anchors = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "h1":
            self.h1_count += 1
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


def check(root):
    errors = []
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
        # Search Console verification files are tokens, not public HTML pages.
        if not page.has_head:
            if not path.name.startswith("google"):
                errors.append(f"{path.name}: missing HTML head")
            continue
        if "noindex" in page.meta.get("robots", "").lower():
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
    for url, page in pages.items():
        for href in page.anchors:
            target = _canonical_of(href, page_paths[url])
            if target in inbound and target != url:
                inbound[target].add(url)
    for url in sorted(inbound):
        if not inbound[url] and url not in ORPHAN_ALLOWANCE and url != SITE + "/":
            errors.append(f"{url}: orphan page, no inbound internal link (link it from another page)")
    for url in sorted(ORPHAN_ALLOWANCE):
        if url in inbound and inbound[url]:
            errors.append(f"{url}: no longer an orphan; remove it from ORPHAN_ALLOWANCE so the allowance cannot quietly grow")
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
    errors, count = check(ROOT)
    for error in errors:
        print(error, file=sys.stderr)
    if errors:
        sys.exit(1)
    print(f"SEO checks passed: {count} indexable pages match the sitemap and metadata rules.")
