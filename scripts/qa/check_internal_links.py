#!/usr/bin/env python3
"""Advisory ratchet for internal links Lychee finds and the required gates do not.

check_seo.py already fails the build when a relative href or src on an
indexable page (a, link, img, script, source) does not exist on disk, and it
ignores fragments and any URL with a host. It also flags .html and index
links as redirecting URLs, and it flags indexable pages with no inbound link.

check_travel_routes.py already fails when any scanned HTML page has an anchor
whose host is marsharbel.com and whose path does not resolve, except /api/.
It checks fragment targets only on travel-route pages, and it skips
#install-app. It checks img, stylesheet, and script URLs only on those same
travel pages.

This script keeps the rest: fragment targets on other pages, #install-app on
travel pages, /api/ anchors, and resources those two parsers do not read
(srcset, poster, CSS url(), and absolute same-site assets outside the travel
resource scan). The baseline holds today's kept findings. A new one is a
regression. A finding that no longer reproduces has to be removed. The list
only shrinks.
"""

from __future__ import annotations

import argparse
import json
import posixpath
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
BASELINE = Path(__file__).resolve().parent / "internal-link-baseline.json"
SITE_HOSTS = {"marsharbel.com", "www.marsharbel.com"}
# Same set as TUS_ONLY_ASSETS in check_seo.py. Those files are served by a
# direct upload and are absent from git on purpose.
TUS_ONLY_ASSETS = {"media/storybook-pio/pio-film-endcard.mp4"}
# Same directory skip as check_travel_routes.check. Anchors outside this scan
# are not enforced there.
TRAVEL_SKIP_PARTS = {
    "node_modules",
    ".git",
    "src",
    "templates",
    "partials",
    "tmp",
    "test-results",
    "playwright-report",
}
TRAVEL_MIRROR_NAMES = ("travel", "qadisha", "qannoubine", "qozhaya")
KINDS = ("fragment", "resource")
COMMENT = (
    "Seeded from an offline Lychee 0.24.2 scan of site HTML on 2026-12-15. "
    "Each entry is a fragment or resource that check_seo.py and "
    "check_travel_routes.py do not already fail. A new entry is a regression. "
    "An entry that no longer reproduces must be removed. The list only shrinks."
)


class RefParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs = []
        self._main = 0
        self._style = False

    def handle_starttag(self, tag, attrs):
        self._start(tag, attrs)

    def handle_startendtag(self, tag, attrs):
        self._start(tag, attrs)

    def _start(self, tag, attrs):
        attrs = dict(attrs)
        in_main = self._main > 0
        if tag == "main":
            self._main += 1
            in_main = True
        if tag == "style":
            self._style = True
        if tag == "a" and attrs.get("href"):
            self.refs.append(("anchor", attrs["href"], "", in_main))
        if tag == "link" and attrs.get("href"):
            self.refs.append(("link", attrs["href"], attrs.get("rel", ""), in_main))
        if tag == "img" and attrs.get("src"):
            self.refs.append(("img", attrs["src"], "", in_main))
        if tag == "script" and attrs.get("src"):
            self.refs.append(("script", attrs["src"], "", in_main))
        if tag == "source" and attrs.get("src"):
            self.refs.append(("source", attrs["src"], "", in_main))
        if tag in ("img", "source") and attrs.get("srcset"):
            for piece in attrs["srcset"].split(","):
                url = piece.strip().split()[0] if piece.strip() else ""
                if url:
                    self.refs.append(("srcset", url, "", in_main))
        if tag in ("video", "audio") and attrs.get("poster"):
            self.refs.append(("poster", attrs["poster"], "", in_main))
        if attrs.get("style"):
            for url in css_urls(attrs["style"]):
                self.refs.append(("css", url, "", in_main))

    def handle_endtag(self, tag):
        if tag == "main" and self._main:
            self._main -= 1
        if tag == "style":
            self._style = False

    def handle_data(self, data):
        if self._style:
            for url in css_urls(data):
                self.refs.append(("css", url, "", self._main > 0))


def css_urls(text):
    found = []
    lowered = text
    start = 0
    while True:
        index = lowered.lower().find("url(", start)
        if index == -1:
            break
        body = text[index + 4 :]
        end = body.find(")")
        if end == -1:
            break
        token = body[:end].strip().strip("\"'")
        if token and not token.lower().startswith("data:"):
            found.append(token)
        start = index + 4 + end
    return found


def norm_route(route):
    route = unquote(route or "")
    if not route.startswith("/"):
        route = "/" + route
    if len(route) > 1 and route.endswith("/"):
        route = route[:-1]
    if route.endswith("/index.html"):
        route = route[: -len("/index.html")] or "/"
    elif route.endswith(".html"):
        route = route[: -len(".html")] or "/"
    if len(route) > 1 and route.endswith("/"):
        route = route[:-1]
    return route or "/"


def route_for_file(rel):
    rel = rel.replace("\\", "/").lstrip("./")
    if rel.endswith("/index.html"):
        parent = rel[: -len("/index.html")]
        return norm_route("/" + parent if parent else "/")
    if rel.endswith(".html"):
        stem = rel[: -len(".html")]
        return norm_route("/" if stem == "index" else "/" + stem)
    return norm_route("/" + rel)


def load_travel(root):
    root = Path(root)
    routes_doc = json.loads((root / "locales/travel-routes.json").read_text(encoding="utf-8"))
    registry = json.loads((root / "locales/registry.json").read_text(encoding="utf-8"))
    routes = {routes_doc["hub"], *routes_doc["destinations"]}
    mirrors = registry["authoredMirrors"]
    for name in TRAVEL_MIRROR_NAMES:
        routes.update(mirrors[name]["routes"].values())
    return {norm_route(route) for route in routes}, set(registry["locales"])


def is_public_html(rel, locale_codes):
    rel = rel.replace("\\", "/")
    if "/" not in rel and rel.endswith(".html"):
        return True
    if rel.startswith("mysteries/") and rel.count("/") == 1 and rel.endswith(".html"):
        return True
    if rel.startswith("miracles/") and rel.count("/") == 1 and rel.endswith(".html"):
        return True
    if rel.startswith("miracles/eucharistic/") and rel.count("/") == 2 and rel.endswith(".html"):
        return True
    top = rel.split("/", 1)[0]
    return top in locale_codes and rel.endswith(".html")


def travel_scans(rel):
    return not any(part in TRAVEL_SKIP_PARTS for part in rel.split("/"))


def is_relative_local(href):
    parsed = urlsplit(href.strip())
    return not parsed.scheme and not parsed.netloc and bool(unquote(parsed.path))


def ref_site_path(href, source_rel):
    parsed = urlsplit(href.strip())
    if parsed.scheme in {"mailto", "tel", "javascript", "data", "sms"}:
        return None
    host = parsed.netloc.lower().split("@")[-1].split(":")[0]
    if host and host not in SITE_HOSTS:
        return None
    if host:
        return unquote(parsed.path or "/")
    path = unquote(parsed.path)
    if not path:
        return None
    if path.startswith("/"):
        return path
    base = posixpath.dirname(source_rel.replace("\\", "/"))
    joined = posixpath.normpath(posixpath.join(base, path))
    if joined in {"", "."}:
        return "/"
    return "/" + joined


def target_of(url, root):
    parsed = urlsplit(url)
    host = parsed.netloc.lower().split("@")[-1].split(":")[0]
    if parsed.scheme == "file":
        path = unquote(parsed.path)
        root_s = Path(root).resolve().as_posix()
        if path.startswith(root_s + "/"):
            site = "/" + path[len(root_s) + 1 :]
        elif path == root_s:
            site = "/"
        else:
            site = path if path.startswith("/") else "/" + path
        return site, parsed.fragment
    if host in SITE_HOSTS or (not parsed.scheme and not parsed.netloc):
        return unquote(parsed.path or "/"), parsed.fragment
    return None, ""


def normalize_source(src, root):
    src = src.replace("\\", "/")
    root_s = Path(root).resolve().as_posix()
    if src.startswith(root_s + "/"):
        src = src[len(root_s) + 1 :]
    if src.startswith("./"):
        src = src[2:]
    return src


def same_target(left, right):
    return norm_route(left) == norm_route(right)


def resolves(root, site_path):
    rel = unquote(site_path).lstrip("/")
    root = Path(root)
    if rel == "":
        return (root / "index.html").is_file()
    direct = root / rel
    if direct.is_file() or direct.is_dir():
        return True
    if (root / f"{rel}.html").is_file():
        return True
    return (root / rel / "index.html").is_file()


def read_refs(root, source_rel):
    path = Path(root) / source_rel
    if not path.is_file():
        return []
    parser = RefParser()
    parser.feed(path.read_text(encoding="utf-8", errors="replace"))
    return parser.refs


def classify_error(source_rel, error, *, root, travel_routes, locale_codes):
    url = error.get("url") or ""
    status = ((error.get("status") or {}).get("text") or "")
    site, fragment = target_of(url, root)
    if site is None:
        return "drop", "external"
    source_rel = normalize_source(source_rel, root)
    repo_rel = site.lstrip("/")
    if repo_rel in TUS_ONLY_ASSETS:
        return "drop", "tus"
    is_fragment = "fragment" in status.lower()
    if is_fragment:
        source_route = route_for_file(source_rel)
        if source_route in travel_routes and fragment != "install-app":
            return "drop", "travel-fragment"
        return "keep", {
            "file": source_rel,
            "path": norm_route(site),
            "fragment": fragment,
            "kind": "fragment",
        }
    if resolves(root, site):
        return "drop", "resolves"
    refs = read_refs(root, source_rel)
    matches = []
    for kind, href, rel, in_main in refs:
        ref_path = ref_site_path(href, source_rel)
        if ref_path and same_target(ref_path, site):
            matches.append((kind, href, rel, in_main))
    public = is_public_html(source_rel, locale_codes)
    scanned = travel_scans(source_rel)
    route = route_for_file(source_rel)
    on_travel = route in travel_routes
    api = norm_route(site).startswith("/api/")
    if scanned and any(kind == "anchor" for kind, *_ in matches) and not api:
        return "drop", "anchor"
    if public and any(kind in {"link", "img", "script", "source"} and is_relative_local(href) for kind, href, *_ in matches):
        return "drop", "seo-relative"
    if on_travel and any(_travel_resource(kind, rel, in_main) for kind, _, rel, in_main in matches):
        return "drop", "travel-resource"
    return "keep", {
        "file": source_rel,
        "path": norm_route(site),
        "fragment": "",
        "kind": "resource",
    }


def _travel_resource(kind, rel, in_main):
    if kind == "img" and in_main:
        return True
    if kind == "script":
        return True
    if kind == "link" and "stylesheet" in rel.split():
        return True
    return False


def finding_key(finding):
    return (finding["file"], finding["path"], finding["fragment"], finding["kind"])


def classify_report(error_map, root):
    travel_routes, locale_codes = load_travel(root)
    kept = []
    dropped = {}
    for source, items in error_map.items():
        for error in items:
            reason, payload = classify_error(
                source,
                error,
                root=root,
                travel_routes=travel_routes,
                locale_codes=locale_codes,
            )
            if reason == "keep":
                kept.append(payload)
            else:
                dropped[payload] = dropped.get(payload, 0) + 1
    kept.sort(key=finding_key)
    return kept, dropped


def load_baseline(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("findings"), list):
        raise ValueError("internal link baseline must be an object with a findings list")
    findings = []
    for item in data["findings"]:
        if not isinstance(item, dict):
            raise ValueError("internal link baseline findings must be objects")
        finding = {
            "file": item["file"],
            "path": item["path"],
            "fragment": item.get("fragment") or "",
            "kind": item["kind"],
        }
        if finding["kind"] not in KINDS:
            raise ValueError(f"unknown finding kind: {finding['kind']}")
        findings.append(finding)
    findings.sort(key=finding_key)
    comment = data.get("comment") if isinstance(data.get("comment"), str) else COMMENT
    return {"comment": comment, "findings": findings}


def serialize_baseline(findings, comment):
    body = {"comment": comment, "findings": sorted(findings, key=finding_key)}
    return json.dumps(body, indent=2) + "\n"


def compare(actual, baseline):
    actual_keys = {finding_key(item) for item in actual}
    baseline_keys = {finding_key(item) for item in baseline}
    new = [item for item in actual if finding_key(item) not in baseline_keys]
    stale = [item for item in baseline if finding_key(item) not in actual_keys]
    return new, stale


def format_finding(finding):
    fragment = f"#{finding['fragment']}" if finding["fragment"] else ""
    return f"{finding['file']}: {finding['path']}{fragment} ({finding['kind']})"


def format_summary(report):
    lines = ["## Internal links (advisory)", ""]
    lychee = report.get("lychee") or {}
    if lychee:
        lines.append(
            f"Lychee offline scanned {lychee.get('total', 0)} links and reported {lychee.get('errors', 0)} errors."
        )
    dropped = report.get("dropped") or {}
    if dropped:
        detail = ", ".join(f"{name} {count}" for name, count in sorted(dropped.items()))
        lines.append(f"Already enforced by check_seo.py or check_travel_routes.py, so not counted here: {detail}.")
    lines.append(
        "This job keeps fragment targets outside travel pages, #install-app, /api/ anchors, and resources those checks do not read."
    )
    lines.append("")
    new = report.get("new") or []
    stale = report.get("stale") or []
    if not new and not stale:
        lines.append(f"Kept findings match the baseline ({len(report.get('kept') or [])}).")
    if new:
        lines.append("New findings:")
        lines.extend(f"- {format_finding(item)}" for item in new)
    if stale:
        lines.append("Baseline entries that no longer reproduce (remove them; the list only shrinks):")
        lines.extend(f"- {format_finding(item)}" for item in stale)
    if report.get("error"):
        lines.append(report["error"])
    lines.append("")
    lines.append("Internal links are advisory. Findings are warnings and this job exits 0.")
    lines.append("")
    return "\n".join(lines)


def write_github_summary(env):
    report = None
    report_path = env.get("INTERNAL_LINK_REPORT")
    if report_path and Path(report_path).is_file():
        try:
            report = json.loads(Path(report_path).read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            report = {"error": "Could not read the internal-link report."}
    if report is None:
        report = {"error": "Lychee did not produce a report."}
    for finding in (report.get("new") or []) + (report.get("stale") or []):
        print(f"::warning::{format_finding(finding)}")
    summary = format_summary(report)
    print(summary)
    step = env.get("GITHUB_STEP_SUMMARY")
    if step:
        with open(step, "a", encoding="utf-8") as handle:
            handle.write(summary)
    return 0


def build_report(lychee, kept, dropped, new, stale):
    return {
        "ok": not new and not stale,
        "lychee": {
            "total": lychee.get("total", 0),
            "errors": lychee.get("errors", 0),
        },
        "dropped": dropped,
        "kept": kept,
        "new": new,
        "stale": stale,
    }


def main(argv):
    parser = argparse.ArgumentParser(description="Compare offline Lychee results with the internal-link baseline.")
    parser.add_argument("--lychee")
    parser.add_argument("--root", default=str(ROOT))
    parser.add_argument("--baseline", default=str(BASELINE))
    parser.add_argument("--report")
    parser.add_argument("--update-baseline", action="store_true")
    parser.add_argument("--github-summary", action="store_true")
    args = parser.parse_args(argv)
    if args.github_summary:
        return write_github_summary(
            {
                "INTERNAL_LINK_REPORT": __import__("os").environ.get("INTERNAL_LINK_REPORT"),
                "GITHUB_STEP_SUMMARY": __import__("os").environ.get("GITHUB_STEP_SUMMARY"),
            }
        )
    if not args.lychee:
        print("internal links: pass --lychee or --github-summary", file=sys.stderr)
        return 1
    lychee_path = Path(args.lychee)
    if not lychee_path.is_file():
        print(f"internal links: missing Lychee report {lychee_path}", file=sys.stderr)
        return 1
    lychee = json.loads(lychee_path.read_text(encoding="utf-8"))
    error_map = lychee.get("error_map") or {}
    kept, dropped = classify_report(error_map, args.root)
    baseline_path = Path(args.baseline)
    if args.update_baseline and not baseline_path.exists():
        baseline_path.write_text(serialize_baseline(kept, COMMENT), encoding="utf-8")
        print(f"wrote {baseline_path}")
        return 0
    baseline = load_baseline(baseline_path)
    new, stale = compare(kept, baseline["findings"])
    if args.update_baseline:
        if new:
            for finding in new:
                print(f"refusing to add {format_finding(finding)} (the list only shrinks)", file=sys.stderr)
            return 1
        text = serialize_baseline(kept, baseline["comment"])
        if baseline_path.read_text(encoding="utf-8") == text:
            print("baseline already matches")
        else:
            baseline_path.write_text(text, encoding="utf-8")
            print(f"updated {baseline_path}")
        return 0
    report = build_report(lychee, kept, dropped, new, stale)
    if args.report:
        report_path = Path(args.report)
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    for finding in new:
        print(f"new internal link finding: {format_finding(finding)}", file=sys.stderr)
    for finding in stale:
        print(f"remove from the baseline: {format_finding(finding)}", file=sys.stderr)
    if new or stale:
        return 1
    print(f"internal links match the baseline ({len(kept)} kept, {sum(dropped.values())} already enforced)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
