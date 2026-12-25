"""Route-local discovery metadata; never rewrites prayer bodies or review pins."""
import json
import re
from html import escape, unescape
from i18n.seo_continuations import Spans, replace_spans

ROUTES = {'pl/nowenna.html': frozenset({'title'}), 'es/novena.html': frozenset({'title', 'description'}),
          'it/preghiere.html': frozenset({'title'}),
          'fr/neuvaine.html': frozenset({'title', 'description'})}
META = {'og:title': 'title', 'twitter:title': 'title', 'description': 'description',
        'og:description': 'description', 'twitter:description': 'description'}


def compose(rel, text, copy):
    slots = ROUTES[rel]
    if set(copy) != slots or any(not isinstance(v, str) or not v.strip() for v in copy.values()):
        raise ValueError('Unexpected prayer discovery copy: ' + rel)
    head, sep, body = text.partition('</head>')
    if not sep or '</head>' in body:
        raise ValueError('Expected one head: ' + rel)
    titles = list(re.finditer(r'<title>([^<]*)</title>', head))
    if len(titles) != 1:
        raise ValueError('Expected one title: ' + rel)
    edits = [(*titles[0].span(1), escape(copy['title'], quote=False))]
    expected = {k for k, v in META.items() if v in slots}
    seen = set()
    for tag, start, stop, attrs in Spans(head).tags:
        if tag != 'meta':
            continue
        attrs = dict(attrs)
        key = attrs.get('name') or attrs.get('property')
        if key not in expected:
            continue
        values = list(re.finditer(r'''\bcontent\s*=\s*(["'])(.*?)\1''', head[start:stop]))
        if key in seen or len(values) != 1:
            raise ValueError(f'{rel}: missing or duplicate content for {key}')
        a, b = values[0].span(2)
        edits.append((start+a, start+b, escape(copy[META[key]], quote=True)))
        seen.add(key)
    if seen != expected:
        raise ValueError('Incomplete prayer discovery head: ' + rel)
    if rel in ('pl/nowenna.html', 'it/preghiere.html', 'fr/neuvaine.html'):
        # The existing WebPage repeats the HTML title. Bind exactly that scalar,
        # leaving the existing Article, FAQ and every other schema byte alone.
        matches = list(re.finditer(r'"@type": "WebPage", "name": ("(?:[^"\\]|\\.)*")', head))
        if len(matches) != 1 or json.loads(matches[0][1]) != unescape(titles[0][1]):
            raise ValueError('Expected one matching WebPage title: ' + rel)
        edits.append((*matches[0].span(1), json.dumps(copy['title'], ensure_ascii=False)))
    return replace_spans(head, edits) + sep + body


def compose_outputs(root, texts):
    out = dict(texts)
    for rel in ROUTES:
        lang = rel.split('/')[0]
        catalog = root / f'locales/{lang}/prayer-discovery-head.json'
        if catalog.is_file() and root / rel in out:
            out[root / rel] = compose(rel, out[root / rel], json.loads(catalog.read_text()))
    return out
