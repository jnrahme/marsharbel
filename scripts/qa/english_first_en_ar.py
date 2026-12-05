"""English-first EN+AR holds: pages that ship English first, with Arabic as the
first twin, until native review. No wamid exists for these approvals; the approval
is recorded as a direct instruction from Joey (see locales/english-first-en-ar.json)."""
import json
import re
from urllib.parse import urlsplit

from bs4 import BeautifulSoup

CONFIG = "locales/english-first-en-ar.json"
APPROVAL_NOTE = "Joey's direct instruction, D3-BEDTIME-20261205"
APPROVED_AT = "2026-12-05"
PAGES = {"saint-charbel-bedtime-prayer.html": None}


def load(root):
    path = root / CONFIG
    if not path.exists():
        return {}
    data = json.loads(path.read_text())
    if not (data.get("schema") == 1
            and data.get("approvalMessageId") is None
            and data.get("note") == APPROVAL_NOTE
            and data.get("approvedAt") == APPROVED_AT
            and data.get("until") == "native-review"
            and data.get("pages") == PAGES):
        raise ValueError("English-first EN+AR exception must match the approved page exactly")
    return data["pages"]


def isolation_errors(root, page, registry):
    errors = []
    stem = page[:-5]
    master_exists = (root / page).is_file()
    soup = BeautifulSoup((root / page).read_text() if master_exists else "", "html.parser")
    if master_exists and (not soup.html or soup.html.get("lang") != "en"):
        errors.append(page + ": English-first master must be English")
    for link in soup.select("link[hreflang]"):
        if link.get("hreflang") not in ("en", "ar", "x-default"):
            errors.append(page + ": non-EN/AR hreflang is held until native review")
    for family in registry.get("pageMirrors", {}).values():
        if family.get("master") == page:
            routes = family.get("routes") or {}
            renders = family.get("renderLocales") or []
            if set(routes) - {"ar"} or set(renders) - {"ar"}:
                errors.append(page + ": non-EN/AR route/render registration is held")
    # Discover direct language directories, including unregistered language codes.
    for directory in root.iterdir():
        if not directory.is_dir() or directory.name in ("en", "ar") or not re.fullmatch(r"[a-z]{2,3}(?:-[A-Za-z]{2,4})?", directory.name):
            continue
        if any((directory / rel).is_file() for rel in (page, stem + "/index.html")):
            errors.append(page + ": non-EN/AR stub/page is forbidden: " + directory.name)
    for sitemap in root.glob("sitemap.xml"):
        for value in re.findall(r"(?:<loc>|<xhtml:link[^>]*href=\x22)([^\x22<\x27]+)", sitemap.read_text()):
            path = urlsplit(value).path.strip("/")
            if (path.endswith("/" + stem) or path.endswith("/" + page) or path.endswith("/" + stem + "/index.html")) and path.split("/")[0] != "ar":
                errors.append(page + ": non-EN/AR sitemap entry is forbidden")
    return errors
