import json
import tempfile
import textwrap
import unittest
from pathlib import Path

import check_internal_links as links
import check_seo

ROOT = Path(__file__).resolve().parents[2]


def write_repo(files):
    root = Path(tempfile.mkdtemp())
    (root / "locales").mkdir()
    (root / "locales/registry.json").write_text(
        json.dumps({"locales": {"en": {}, "ar": {}}, "authoredMirrors": {
            "travel": {"routes": {"en": "/travel"}},
            "qadisha": {"routes": {"en": "/qadisha-valley"}},
            "qannoubine": {"routes": {"en": "/qannoubine-monastery"}},
            "qozhaya": {"routes": {"en": "/qozhaya-monastery"}},
        }}),
        encoding="utf-8",
    )
    (root / "locales/travel-routes.json").write_text(
        json.dumps({"hub": "/travel", "destinations": ["/qadisha-valley"]}),
        encoding="utf-8",
    )
    for name, body in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(textwrap.dedent(body), encoding="utf-8")
    return root


class InternalLinkTests(unittest.TestCase):
    def test_tus_assets_match_the_seo_gate(self):
        self.assertEqual(links.TUS_ONLY_ASSETS, check_seo.TUS_ONLY_ASSETS)

    def test_story_fragments_are_outside_the_travel_gate(self):
        routes, _locales = links.load_travel(ROOT)
        self.assertIn("/qadisha-valley", routes)
        self.assertIn("/fr/vallee-qadisha", routes)
        self.assertNotIn("/saints", routes)
        self.assertNotIn("/ar/saints", routes)

    def test_real_story_fragments_match_the_baseline(self):
        error_map = {
            "saints.html": [
                {"url": f"file://{ROOT.resolve().as_posix()}/peter-story#about-the-saint", "status": {"text": "Cannot find fragment"}},
                {"url": f"file://{ROOT.resolve().as_posix()}/magdalene-story#about-the-saint", "status": {"text": "Cannot find fragment"}},
            ],
            "ar/saints.html": [
                {"url": f"file://{ROOT.resolve().as_posix()}/peter-story#about-the-saint", "status": {"text": "Cannot find fragment"}},
                {"url": f"file://{ROOT.resolve().as_posix()}/magdalene-story#about-the-saint", "status": {"text": "Cannot find fragment"}},
            ],
        }
        kept, dropped = links.classify_report(error_map, ROOT)
        self.assertEqual(dropped, {})
        baseline = links.load_baseline(links.BASELINE)
        self.assertEqual(kept, baseline["findings"])

    def test_travel_fragment_is_already_enforced(self):
        reason, _payload = links.classify_error(
            "qadisha-valley.html",
            {"url": "file:///tmp/qadisha-valley#visit", "status": {"text": "Cannot find fragment"}},
            root=ROOT,
            travel_routes={"/qadisha-valley"},
            locale_codes={"en", "ar"},
        )
        self.assertEqual(reason, "drop")

    def test_install_app_fragment_on_a_travel_page_is_kept(self):
        reason, payload = links.classify_error(
            "travel.html",
            {"url": f"file://{ROOT.resolve().as_posix()}/travel#install-app", "status": {"text": "Cannot find fragment"}},
            root=ROOT,
            travel_routes={"/travel"},
            locale_codes={"en"},
        )
        self.assertEqual(reason, "keep")
        self.assertEqual(payload["fragment"], "install-app")

    def test_anchor_and_relative_asset_are_dropped_srcset_is_kept(self):
        root = write_repo({
            "index.html": """
                <a href="/missing-page">gone</a>
                <img src="/missing.jpg" alt="">
                <img srcset="/only-srcset.webp 1x" alt="">
                <main><img src="https://marsharbel.com/absolute.jpg" alt=""></main>
            """,
        })
        routes, locales = links.load_travel(root)

        def classify(url):
            return links.classify_error(
                "index.html",
                {"url": f"file://{root.resolve().as_posix()}{url}", "status": {"text": "File not found"}},
                root=root,
                travel_routes=routes,
                locale_codes=locales,
            )

        self.assertEqual(classify("/missing-page")[0], "drop")
        self.assertEqual(classify("/missing.jpg")[0], "drop")
        self.assertEqual(classify("/only-srcset.webp")[0], "keep")
        self.assertEqual(classify("/absolute.jpg")[0], "keep")

    def test_api_anchor_is_not_enforced_by_travel(self):
        root = write_repo({"index.html": '<a href="/api/missing">api</a>\n'})
        routes, locales = links.load_travel(root)
        reason, payload = links.classify_error(
            "index.html",
            {"url": f"file://{root.resolve().as_posix()}/api/missing", "status": {"text": "File not found"}},
            root=root,
            travel_routes=routes,
            locale_codes=locales,
        )
        self.assertEqual(reason, "keep")
        self.assertEqual(payload["kind"], "resource")

    def test_css_url_is_kept(self):
        root = write_repo({"index.html": "<style>body{background:url(/missing-bg.png)}</style>\n"})
        routes, locales = links.load_travel(root)
        reason, payload = links.classify_error(
            "index.html",
            {"url": f"file://{root.resolve().as_posix()}/missing-bg.png", "status": {"text": "File not found"}},
            root=root,
            travel_routes=routes,
            locale_codes=locales,
        )
        self.assertEqual(reason, "keep")
        self.assertEqual(payload["kind"], "resource")

    def test_travel_main_image_is_dropped(self):
        root = write_repo({"qadisha-valley.html": '<main><img src="https://marsharbel.com/gone.jpg" alt=""></main>\n'})
        routes, locales = links.load_travel(root)
        reason, _payload = links.classify_error(
            "qadisha-valley.html",
            {"url": f"file://{root.resolve().as_posix()}/gone.jpg", "status": {"text": "File not found"}},
            root=root,
            travel_routes=routes,
            locale_codes=locales,
        )
        self.assertEqual(reason, "drop")

    def test_ratchet_refuses_growth_and_allows_shrink(self):
        baseline = [{"file": "a.html", "path": "/old", "fragment": "x", "kind": "fragment"}]
        extra = baseline + [{"file": "b.html", "path": "/new", "fragment": "y", "kind": "fragment"}]
        new, stale = links.compare(extra, baseline)
        self.assertEqual(len(new), 1)
        self.assertEqual(stale, [])
        new, stale = links.compare([], baseline)
        self.assertEqual(new, [])
        self.assertEqual(len(stale), 1)

    def test_update_refuses_a_new_finding(self):
        root = write_repo({"index.html": "<style>body{background:url(/new.png)}</style>\n"})
        baseline = root / "baseline.json"
        baseline.write_text(links.serialize_baseline([], links.COMMENT), encoding="utf-8")
        lychee = root / "lychee.json"
        lychee.write_text(json.dumps({
            "total": 1,
            "errors": 1,
            "error_map": {
                "index.html": [{"url": f"file://{root.resolve().as_posix()}/new.png", "status": {"text": "File not found"}}],
            },
        }), encoding="utf-8")
        code = links.main(["--lychee", str(lychee), "--root", str(root), "--baseline", str(baseline), "--update-baseline"])
        self.assertEqual(code, 1)
        self.assertEqual(json.loads(baseline.read_text())["findings"], [])


if __name__ == "__main__":
    unittest.main()
