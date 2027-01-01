#!/usr/bin/env python3
"""Render the daily news blocks from keyed English copy; --check fails on drift."""
import argparse
import html
import json
from pathlib import Path
import re
import sys
ROOT = Path(__file__).resolve().parents[1]

SLOT_ANCHORS = {
    'premiere': 'href="./charbel-film-premiere"',
    'popeGemelli': 'href="./news#pope-leo-assisi-cancel-2026-10-23"',
    'popeRosary': 'href="./news#mary-mediterranean-harissa-2026-10-28"',
    'emmitsburg': 'href="./news#emmitsburg-shrine-anniversary-2026-09"',
    'borik': 'href="./news#doctor-borik-interview-2026-09"',
    'trail': 'href="./saint-charbel-trail"',
}
REQUIRED_LICENSE_FIELDS = ('author', 'spdx', 'permittedUse', 'adaptations')
EXPECTED_SCHEMA_VERSION = 1
LICENSE_STATUSES = ('licensed', 'pd-assumed-territory-uncertain', 'courtesy-permission-record-gap')


def load_image_records(root, template_text, seed_rows=None):
    """Fail-closed image-record contract: every home news image renders from a
    dated, credited record with explicit rights status; a story-ID change
    without a matching record change fails the build. Only slots with status
    'licensed' claim verified licences; other statuses carry explicit reasons
    and are not implied to be cleared."""
    import datetime
    records = json.loads((root / 'locales/en/news-image-records.json').read_text())
    if records.get('schemaVersion') != EXPECTED_SCHEMA_VERSION:
        raise ValueError(f'image records: schemaVersion must be {EXPECTED_SCHEMA_VERSION}')
    slots = records['slots']
    if set(slots) != set(SLOT_ANCHORS):
        raise ValueError(
            f'image records: slot set must be exactly {sorted(SLOT_ANCHORS)}, '
            f'got {sorted(slots)}')
    for slot, anchor in SLOT_ANCHORS.items():
        rec = slots[slot]
        story = anchor.split('#')[-1].rstrip('"').split('/')[-1].rstrip('"')
        if rec.get('storyId') != story:
            raise ValueError(
                f'image records: slot {slot} story drift - template anchor is '
                f'{story!r} but record says {rec.get("storyId")!r}; update the '
                f'record or add an explicit revalidation note')
        if not isinstance(rec.get('subject'), str) or not rec['subject'].strip():
            raise ValueError(f'image records: slot {slot} subject required')
        if type(rec.get('contextNotEvent')) is not bool:
            raise ValueError(f'image records: slot {slot} contextNotEvent must be a boolean')
        rev = rec.get('revalidation', {})
        if not rev.get('note'):
            raise ValueError(f'image records: slot {slot} missing revalidation note')
        try:
            datetime.date.fromisoformat(str(rev.get('checkedAt', '')))
        except ValueError:
            raise ValueError(f'image records: slot {slot} revalidation.checkedAt must be an ISO date')
        lic = rec['license']
        status = lic.get('status')
        if status not in LICENSE_STATUSES:
            raise ValueError(f'image records: slot {slot} license.status must be one of {LICENSE_STATUSES}')
        if status == 'licensed':
            for url_field in ('licenseUrl', 'sourceUrl'):
                if not str(lic.get(url_field, '')).startswith('https://'):
                    raise ValueError(f'image records: licensed slot {slot} requires evidence URL license.{url_field}')
        elif not str(lic.get('reason', '')).strip():
            raise ValueError(f'image records: unlicensed slot {slot} requires an explicit license.reason')
        img = rec['image']
        src = img['src']
        if not re.fullmatch(r'\./media/[A-Za-z0-9._/-]+', src):
            raise ValueError(f'image records: slot {slot} src has invalid characters: {src!r}')
        media_root = (root / 'media').resolve()
        asset = (root / src).resolve()
        if media_root not in asset.parents:
            raise ValueError(f'image records: slot {slot} src escapes media/: {src!r}')
        if not asset.is_file():
            raise ValueError(f'image records: slot {slot} asset missing: {src}')
        for dim in ('width', 'height'):
            v = img[dim]
            if type(v) is not int or v <= 0:
                raise ValueError(f'image records: slot {slot} {dim} must be a positive integer')
        for field in REQUIRED_LICENSE_FIELDS:
            if not rec['license'].get(field):
                raise ValueError(f'image records: slot {slot} license.{field} required')
        if slot == 'premiere':
            if anchor not in template_text:
                raise ValueError(f'image records: template lost the {slot} anchor {anchor}')
        else:
            if seed_rows is None:
                seed = json.loads((root / "content/news/en.json").read_text())
                seed_rows = [i for i in seed['items'] if i.get('kind') == 'row']
            rows = seed_rows
            hit = next((i for i in rows if (i.get('href') or '').split('#')[-1].split('/')[-1] == story), None)
            if hit is None:
                raise ValueError(f'image records: content/news/en.json lost the {slot} story {story!r} - seed drift fails closed')
            img_hit = hit.get('image')
            if not img_hit:
                raise ValueError(f'image records: {slot} story {story!r} lost its home photo')
            if '.' + img_hit.get('src', '') != src:
                raise ValueError(f'image records: {slot} src drift - record {src!r} vs content {img_hit.get("src")!r}')
            for dim in ('width', 'height'):
                if img_hit.get(dim) != img[dim]:
                    raise ValueError(f'image records: {slot} {dim} drift - record {img[dim]!r} vs content {img_hit.get(dim)!r}')
    return {f'img.{slot}.src': rec['image']['src'] for slot, rec in slots.items()} | \
           {f'img.{slot}.width': str(rec['image']['width']) for slot, rec in slots.items()} | \
           {f'img.{slot}.height': str(rec['image']['height']) for slot, rec in slots.items()}


ROW_TEXT = ('<a class="home-news-row home-news-row--text" href="{href}">'
            '<span class="home-news-copy"><span class="home-news-meta">{date}</span>'
            '<span class="home-news-title">{title}</span><span class="home-news-credit">{credit}</span>'
            '</span></a>')
ROW_PHOTO = ('<a class="home-news-row" href="{href}">'
             '<span class="home-news-photo"><img src="{src}" alt="{alt}" width="{w}" height="{h}" loading="lazy" decoding="async" /></span>'
             '<span class="home-news-copy"><span class="home-news-meta">{date}</span>'
             '<span class="home-news-title">{title}</span><span class="home-news-credit">{credit}</span>'
             '</span></a>')


HOME_LINES = 3  # Stories that stay in view under the lead. The older ones fold, under their dates.


def render_home_rows(seed):
    """Home latest-news rows rendered from content/news/en.json - the same file
    the content API serves. One source of truth for site and API."""
    out = []
    for item in seed['items']:
        if item.get('kind') != 'row':
            continue
        esc = lambda v: html.escape(v or '', quote=True)
        if item.get('image'):
            img = item['image']
            out.append(ROW_PHOTO.format(href='.' + item['href'], src='.' + img['src'],
                                        alt=esc(img.get('alt')), w=img['width'], h=img['height'],
                                        date=esc(item.get('date')), title=esc(item.get('title')),
                                        credit=esc(item.get('credit'))))
        else:
            out.append(ROW_TEXT.format(href='.' + item['href'], date=esc(item.get('date')),
                                       title=esc(item.get('title')), credit=esc(item.get('credit'))))
    return out


def outputs(root=ROOT):
    copy = json.loads((root / 'locales/en/news-desk.json').read_text())
    result = {}
    for file, template, marker in [('news.html', 'cards.html', 'news-desk'), ('index.html', 'home.html', 'news-home')]:
        text = (root / file).read_text()
        content = (root / 'templates/news-desk' / template).read_text()
        values = {}
        if marker == 'news-desk':
            from i18n.news_months import group_cards
            content = group_cards(content, json.loads((root / 'locales/en/home-copy.json').read_text()))
        if marker == 'news-home':
            from i18n.film_card_recheck import render
            seed = json.loads((root / 'content/news/en.json').read_text())
            values = load_image_records(root, content, [i for i in seed['items'] if i.get('kind') == 'row'])
            values['premiere.homeDek'] = render(root, json.loads((root / 'locales/en/home-copy.json').read_text()))
            rows = render_home_rows(seed)
            sys.path.insert(0, str(ROOT / 'scripts'))
            from i18n.home_order import older_news
            older = ''.join(rows[HOME_LINES:])
            fold = older_news(older, older, json.loads((root / 'locales/en/home-copy.json').read_text()))
            values.update(newsLines=''.join(rows[:HOME_LINES]), newsOlder=fold['news-older'],
                          newsOlderOrder=fold['news-older-order'], newsOlderTitle=fold['news-older-title'])

        def repl(m, values=values):
            key = m[1]
            if key in values:
                return values[key] if key in ('newsLines', 'newsOlder') else html.escape(values[key], quote=True)
            return html.escape(copy[key], quote=True)

        content = re.sub(r'\$\{([^}]+)\}', repl, content)
        pattern = rf'(<!-- i18n-{marker}:start -->).*?(<!-- i18n-{marker}:end -->)'
        text, n = re.subn(pattern, lambda m: m[1] + '\n' + content + '\n' + m[2], text, flags=re.S)
        if n != 1:
            raise ValueError(f'{file}: expected exactly one {marker} block')
        text = re.sub(r'(<!-- news-copy:([^:]+):start -->).*?(<!-- news-copy:\2:end -->)',
                      lambda m: m[1] + html.escape(copy[m[2]], quote=True) + m[3], text, flags=re.S)
        result[root / file] = text
        # Keep the authored source block in sync too. build-pages.mjs composes
        # these sources on clean checkouts; root-only updates are discarded.
        source_path = root / 'src/pages' / file
        if source_path.is_file():
            source = source_path.read_text()
            source, count = re.subn(pattern, lambda m: m[1] + '\n' + content + '\n' + m[2], source, flags=re.S)
            if count != 1:
                raise ValueError(f'{source_path}: expected exactly one {marker} block')
            source = re.sub(r'(<!-- news-copy:([^:]+):start -->).*?(<!-- news-copy:\2:end -->)',
                            lambda m: m[1] + html.escape(copy[m[2]], quote=True) + m[3], source, flags=re.S)
            result[source_path] = source
    return result

def main():
    p = argparse.ArgumentParser()
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    for path, content in outputs().items():
        if args.check:
            if path.read_text() != content:
                raise SystemExit(f'News desk output stale: {path.name}')
        else:
            path.write_text(content)
    print('News desk catalog output checked.' if args.check else 'News desk catalog output built.')

if __name__ == '__main__':
    main()
