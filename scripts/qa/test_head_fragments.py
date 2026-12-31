"""Preserve the exact committed metadata/preload bytes at fragment boundaries."""
import re
import json
from unittest.mock import patch
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def resolve_copy(source):
    """Match build-pages.mjs: resolve and HTML-escape copy before parsing includes."""
    catalogs = {}
    def replace(match):
        name, key = match.groups()
        if name not in catalogs:
            data = json.loads((ROOT / f'locales/en/{name}-copy.json').read_text())
            catalogs[name] = data.get('copy', data)  # The home catalog has no 'copy' level.
        value = catalogs[name][key]  # Missing catalog/key is a failure, never a fallback.
        return str(value).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')
    return re.sub(r'\{\{copy ([a-z0-9-]+) ([a-zA-Z0-9.-]+)\}\}', replace, source)


SECRET_HEAD_PAGES=frozenset({
    'powerful-secret-prayers.html', 'mary-who-goes-ahead-prayer.html',
    'lebanese-mountain-prayers.html', 'terco-da-batalha.html',
})

def assert_secret_head_inventory(rows):
    assert set(rows)==SECRET_HEAD_PAGES, 'Secret head page inventory differs'
    for page,names in rows.items():
        assert sorted(names)==['head-font-preloads','head-social'], (page,names)

class HeadFragmentTest(unittest.TestCase):
    def test_copy_resolution_escapes_like_builder_and_rejects_missing_keys(self):
        with patch.object(Path, 'read_text', return_value=json.dumps({'copy': {'sample': 'A & <B> "C"'}})):
            self.assertEqual(resolve_copy('{{copy sample sample}}'), 'A &amp; &lt;B&gt; &quot;C&quot;')
            with self.assertRaises(KeyError):
                resolve_copy('{{copy sample missing}}')

    def test_secret_inventory_rejects_missing_duplicate_and_fifth_page(self):
        rows={page:['head-social','head-font-preloads'] for page in SECRET_HEAD_PAGES}
        assert_secret_head_inventory(rows)
        missing=dict(rows);missing.pop(next(iter(rows)))
        duplicate={page:list(names) for page,names in rows.items()}
        duplicate[next(iter(rows))].append('head-social')
        fifth=dict(rows);fifth['foreign.html']=['head-social','head-font-preloads']
        for bad in (missing,duplicate,fifth):
            with self.assertRaises(AssertionError):assert_secret_head_inventory(bad)

    def test_changed_fragment_is_still_rejected(self):
        original = Path.read_text
        def changed(path, *args, **kwargs):
            text = original(path, *args, **kwargs)
            if path == ROOT / 'partials/fragments/head-social.html':
                return text.replace('og:description', 'og:description-tampered', 1)
            return text
        with patch.object(Path, 'read_text', changed):
            with self.assertRaisesRegex(AssertionError, 'head-social changed bytes'):
                self.test_head_fragments_match_served_bytes()

    def test_nested_gallery_rejects_a_preload_in_the_art_directory(self):
        original = Path.read_text
        def broken_link(path, *args, **kwargs):
            text = original(path, *args, **kwargs)
            if path == ROOT / 'art/lebanese-saints.html':
                return text.replace('href="../media/fonts/', 'href="./media/fonts/', 1)
            return text
        with patch.object(Path, 'read_text', broken_link):
            with self.assertRaisesRegex(AssertionError, 'head-font-preloads-nested changed bytes'):
                self.test_head_fragments_match_served_bytes()

    def test_head_fragments_match_served_bytes(self):
        counts = {}
        secret_counts = {}
        for source in (ROOT / 'src/pages').rglob('*.html'):
            relative = source.relative_to(ROOT / 'src/pages')
            served = (ROOT / relative).read_text()
            for marker in re.finditer(
                r'\{\{> (head-[a-z-]+)((?: "(?:[^"\\]|\\.)*")*)\}\}',
                resolve_copy(source.read_text()),
            ):
                name, raw = marker.groups()
                args = [m[1] for m in re.finditer(r' "((?:[^"\\]|\\.)*)"', raw)]
                fragment = (ROOT / 'partials/fragments' / (name + '.html')).read_text().removesuffix('\n')
                if name == 'head-font-preloads-nested':
                    self.assertEqual(len(relative.parent.parts), 1)
                    original = (ROOT / 'partials/fragments/head-font-preloads.html').read_text().rstrip()
                    self.assertEqual(fragment, original.replace('href="./media/fonts/', 'href="../media/fonts/'))
                rendered = re.sub(r'\{\{(\d+)\}\}', lambda m: args[int(m[1]) - 1], fragment)
                self.assertIn('  ' + rendered, served, f'{source.name}: {name} changed bytes')
                if relative.as_posix() in SECRET_HEAD_PAGES:
                    secret_counts.setdefault(source.name, []).append(name)
                else:
                    counts[name] = counts.get(name, 0) + 1
        assert_secret_head_inventory(secret_counts)
        # saint-charbel-medal.html (the 11-locale medal guide) intentionally
        # contributes one head-social, one head-og-locales and one
        # head-font-preloads inclusion; these counts track that page.
        # veronica-giuliani-story.html adds one head-social and one
        # head-font-preloads inclusion (its og:locale set is explicit in
        # page.json, so head-og-locales is unchanged).
        # store.html (public store page) adds one head-social and one
        # head-font-preloads inclusion.
        # saint-of-the-day.html (archive page) adds one head-social, one
        # head-og-locales and one head-font-preloads inclusion.
        # george-story.html (hidden English-first reader) adds one head-social
        # inclusion.
        self.assertEqual(counts, {
            'head-og-locales': 109,  # saint-charbel-christmas-week.html + 94 + saint-charbel-medal.html + saint-of-the-day.html + st-lucy.html + st-spyridon.html + 9 novena day pages
            'head-social': 162,  # angel-prayers.html + art/lebanese-saints.html + art.html + store.html + Lucy hidden reader + 116 + saint-charbel-medal.html + veronica-giuliani-story.html + 20 Rosary mystery book pages + saint-of-the-day.html + george-story.html + catherine-story.html + nicholas-story.html + st-lucy.html + st-spyridon.html + estephan-nehme-story.html + 9 novena day pages
            'head-font-preloads-nested': 1,  # art/lebanese-saints.html
            'head-font-preloads': 92,  # without prayer-library.html: its first picture comes before the letters; angel-prayers.html + art.html + saint-charbel-christmas-week.html + 83 + saint-charbel-medal.html + veronica-giuliani-story.html + store.html + saint-of-the-day.html + st-lucy.html + st-spyridon.html
            'head-font-preloads-legacy': 17,
        })


import sys
from bs4 import BeautifulSoup

sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.prayer_discovery_copy import ROUTES, compose, compose_outputs


class PrayerDiscoveryCopyTests(unittest.TestCase):
    def cases(self):
        for rel in ROUTES:
            page = ROOT / rel
            catalog = page.parts[-2]
            copy = ROOT / f'locales/{catalog}/prayer-discovery-head.json'
            if copy.exists():
                yield rel, page.read_text(), json.loads(copy.read_text())

    def test_existing_committed_routes_generate_exactly(self):
        for rel, html, copy in self.cases():
            with self.subTest(rel=rel):
                self.assertEqual(compose(rel, html, copy), html)
                head = BeautifulSoup(html, 'html.parser').head
                self.assertEqual(head.title.text, copy['title'])
                for sel in ('property="og:title"', 'name="twitter:title"'):
                    self.assertEqual(head.select_one(f'meta[{sel}]')['content'], copy['title'])

    def test_exact_body_and_duplicate_negative(self):
        for rel, html, copy in self.cases():
            with self.subTest(rel=rel):
                marker = 'Unchanged test body'
                self.assertEqual(compose(rel, html.replace('</head>', '</head>'+marker, 1), copy).split('</head>',1)[1], marker+html.split('</head>',1)[1]);
                with self.assertRaises(ValueError):
                    compose(rel, html.replace('</title>', '</title><title>duplicate</title>', 1), copy)

    def test_unlisted_routes_never_change(self):
        pages = {ROOT / 'es/el-22-de-cada-mes.html': 'held', ROOT / 'it/biografia.html': 'unlisted'}
        self.assertEqual(compose_outputs(ROOT, pages), pages)


if __name__ == '__main__':
    unittest.main()
