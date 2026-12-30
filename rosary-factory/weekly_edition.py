"""Weekly Rosary edition support (MB-20261215-11/12, Joey, Dec 15 2026).

Everything here is active ONLY when a build resolves to the weekly-v1 edition
(pack.json key "edition_profile": "weekly-v1", or --edition weekly-v1). The daily
pipeline never imports this module unless the flag is on, and a pack without the
key uses the daily rendering path.

Weekly-v1 rules (approved scope):
- one video per week, Sundays; rotation anchored 2026-12-27: glorious, joyful,
  luminous, sorrowful, repeating.
- every prayer is prayed in full; nothing is cut or sped up. Only long silences
  are trimmed (to a fixed rest) and the site-written bead meditations are removed
  (their audio spans are excised, their cards are never rendered).
- one cited Douay-Rheims scripture line per decade, shown on the decade title
  card and featured at the bead-meditation positions. No site-written text is
  spoken or shown.
- Joyful art is the verified non-Italian Commons set; the Luminous Cana slot is
  the Commons Louvre-sourced file. Weekly credit lines come from the ledger's
  weekly_artworks rows.
"""
import datetime, hashlib, json, os, re, wave
from pathlib import Path

PROFILE = 'weekly-v1'
WEEKLY_ROT = ['glorious', 'joyful', 'luminous', 'sorrowful']
WEEKLY_ANCHOR = datetime.date(2026, 12, 27)  # first Sunday of the cycle (Glorious)
AUDIO_RATE = 44100
TITLE_HOLD_FRAMES = 2*AUDIO_RATE
TITLE_SILENCE = object()
SILENCE_MIN_S = 2.5
SILENCE_KEEP_S = 1.2

ORDINAL = {1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th'}


def weekly_mystery(date):
    if date.weekday() != 6:
        raise SystemExit(f'weekly-v1 editions build on Sundays only; {date} is a '
                         f'{date.strftime("%A")}. The weekly slot is Sunday 6:00 AM ET.')
    if date < WEEKLY_ANCHOR:
        raise SystemExit(f'weekly-v1 editions start on {WEEKLY_ANCHOR}; {date} is earlier.')
    weeks = (date - WEEKLY_ANCHOR).days // 7
    return WEEKLY_ROT[weeks % 4]


def is_chapter_url(url):
    return isinstance(url,str) and re.fullmatch(r'https://www\.drbo\.org/chapter/[0-9]{5}\.htm',url) is not None


def load_config(factory_root, packdir, pack, date):
    """Validate and return the weekly config for a pack that is in weekly mode."""
    weekly_pack = Path(packdir) / 'weekly-v1.json'
    if not weekly_pack.is_file():
        raise SystemExit(f'edition_profile weekly-v1 requires {weekly_pack}')
    wk = json.loads(weekly_pack.read_text(encoding='utf-8'))
    if wk.get('edition_profile') != PROFILE:
        raise SystemExit(f'weekly-v1.json in {packdir} must name edition_profile {PROFILE!r}')
    scripture_path = os.path.join(factory_root, 'scripture.json')
    if not os.path.exists(scripture_path):
        raise SystemExit(f'weekly-v1 requires {scripture_path} (verified Douay-Rheims lines; '
                         'no site-written text may be shown).')
    with open(scripture_path, encoding='utf-8') as handle:
        scripture = json.load(handle)
    if scripture.get('translation') != 'Douay-Rheims (public domain)' or not scripture.get('date_verified'):
        raise SystemExit('scripture.json must carry the Douay-Rheims public-domain translation '
                         'and a verification date.')
    mystery = pack['mystery']
    verses = scripture.get('sets', {}).get(mystery)
    if not verses or len(verses) != 5 or any(not v.get('ref') or not v.get('text') or not is_chapter_url(v.get('source_url')) for v in verses):
        raise SystemExit(f'scripture.json needs exactly 5 verified verses with ref/text/source_url for {mystery}.')
    with open(os.path.join(packdir, 'art-ledger.json'), encoding='utf-8') as handle:
        ledger = json.load(handle)
    pending_ledger = Path(packdir) / 'art-ledger-weekly.json'
    additional = json.loads(pending_ledger.read_text(encoding='utf-8')) if pending_ledger.is_file() else {}
    weekly_art = additional.get('weekly_artworks') or [
        dict(row, reference='standing') for row in ledger['artworks'] if row['slot'].startswith(mystery+'_')]
    if len(weekly_art) != 5:
        raise SystemExit(f'{packdir}/art-ledger.json needs exactly 5 weekly artwork rows.')
    shas = wk.get('art_shas', pack['art_shas'])
    if len(shas) != 5:
        raise SystemExit(f'{packdir}/pack.json must pin exactly 5 artwork files.')
    return {'wk': wk, 'scripture': scripture, 'verses': verses, 'ledger': ledger,
            'weekly_art': weekly_art, 'art_shas': shas}


def art_slots(cfg, require_rights=False):
    """Resolve exact numbered pins; do not convert a standing credit into a clearance."""
    rows = sorted(cfg['weekly_art'], key=lambda row: row['slot'])
    out = []
    for n, row in enumerate(rows, 1):
        if row['slot'].rsplit('_', 1)[-1] != str(n):
            raise SystemExit('weekly art ledger needs distinct slots one through five')
        keys = [key for key in (f'w{n}', f'g{n}') if key in cfg['art_shas']]
        if len(keys) != 1:
            raise SystemExit(f'one exact weekly art pin required for {row["slot"]}')
        key = keys[0]
        if require_rights and (not row.get('commons_url', '').startswith('https://commons.wikimedia.org/wiki/File:')
                or not row.get('licence', '').startswith('Public domain') or not row.get('date_checked')
                or not row.get('institution') or not row.get('country')
                or type(row.get('italian_held')) is not bool or row.get('sha256') != cfg['art_shas'][key]):
            raise SystemExit(f'weekly art rights are not verified for the exact pinned file in {row["slot"]}')
        out.append((n, key, row))
    return out

def art_path(packdir, key):
    if key.startswith('w'):
        return os.path.join(packdir, 'art-weekly', key + '.jpg')
    for ext in ('.jpg', '.png'):
        p = os.path.join(packdir, 'art', key + ext)
        if os.path.exists(p):
            return p
    return os.path.join(packdir, 'art', key + '.jpg')


def plan_trim(events, pack, receipt, map_sha256):
    """Consume explicit reviewed donor-time decisions, never infer cuts from pixels."""
    import math
    expected = {'donor_sha256': pack['donor_sha256'], 'map_sha256': map_sha256}
    if (any(receipt.get(key) != val for key, val in expected.items())
            or not receipt.get('review_ref') or receipt.get('prayers_complete') is not True
            or receipt.get('remaining_spoken_text_reviewed') is not True):
        raise SystemExit('weekly audio review must bind the donor and map hashes and verify full prayers and all retained speech')
    start, end = pack['donor_audio_interval']
    ordered = sorted((e for e in events if e['kind'] not in ('intro', 'CREDIT')),
                     key=lambda e: e['film_start'])
    offset = pack['map_intro_s'] - start
    proposed = receipt.get('cuts')
    if not isinstance(proposed, list):
        raise SystemExit('weekly audio review needs a cuts list')
    authored = {'MED':'meditation','THANKS':'authored_close','INTENT':'authored_intention',
                'FAM':'authored_family_announcement','ANN':'authored_title_announcement'}
    med_keys = [(authored[e['kind']], e.get('source_key')) for e in ordered if e['kind'] in authored]
    removed = []
    spans = []
    quiet_windows = []
    for cut in proposed:
        if not isinstance(cut, dict):
            raise SystemExit('weekly audio review cuts must be objects')
        a, b = cut.get('start'), cut.get('end')
        if (not all(type(v) in (float, int) and math.isfinite(v) for v in (a, b))
                or not start <= a < b <= end):
            raise SystemExit('reviewed audio cut is outside the pinned donor body')
        kind = cut.get('kind')
        if kind in authored.values():
            key = cut.get('source_key')
            rows = [(i, e) for i, e in enumerate(ordered) if e.get('source_key') == key and authored.get(e['kind']) == kind]
            if len(rows) != 1 or (kind,key) in removed:
                raise SystemExit('weekly authored cut must identify one exact unique map entry')
            i, e = rows[0]
            lo = e['film_start'] - offset
            hi = ordered[i+1]['film_start'] - offset if i+1 < len(ordered) else end
            if a < lo - 0.001 or b > hi + 0.001:
                raise SystemExit('weekly authored cut crosses a neighboring audio card boundary')
            removed.append((kind,key))
        elif cut.get('kind') == 'silence':
            sa, sb = cut.get('reviewed_silence_start'), cut.get('reviewed_silence_end')
            if (not all(type(v) in (float, int) and math.isfinite(v) for v in (sa, sb))
                    or not start <= sa < a < b < sb <= end or sb-sa <= SILENCE_MIN_S
                    or (a-sa)+(sb-b) < SILENCE_KEEP_S-0.001):
                raise SystemExit('weekly silence cut needs a reviewed long-silence span with a retained rest')
            if any(sa < previous_end and sb > previous_start for previous_start,previous_end in quiet_windows):
                raise SystemExit('weekly reviewed silence spans cannot overlap or be reused')
            quiet_windows.append((sa,sb))
        else:
            raise SystemExit('weekly audio may cut only reviewed site-written inserts or long silence')
        spans.append((a,b))
    if sorted(removed, key=str) != sorted(med_keys, key=str):
        raise SystemExit('weekly audio review must explicitly remove every site-written insert')
    merged = sorted(spans)
    if any(a[1] > b[0] for a,b in zip(merged,merged[1:])):
        raise SystemExit('weekly audio review contains overlapping cuts')
    def remap(t):
        cut_before = 0.0
        for a, b in merged:
            if t >= b:
                cut_before += b - a
            elif t > a:
                cut_before += t - a
                break
            else:
                break
        return t - cut_before
    return merged, remap


def pcm_frames(path):
    with wave.open(str(path), 'rb') as data:
        if (data.getframerate(), data.getnchannels(), data.getsampwidth()) != (AUDIO_RATE, 1, 2):
            raise SystemExit('weekly audio must be native 44100 Hz mono 16-bit PCM WAV')
        return data.getnframes()


def plan_audio(events, pack, receipt, map_sha, receipt_path, intro_wav_sha, intro_text_sha):
    """Convert approved sample indices into the splice graph and screen timeline."""
    opening = receipt.get('opening', {})
    if (receipt.get('sample_rate') != AUDIO_RATE
            or opening.get('wav_sha256') != intro_wav_sha
            or opening.get('text_sha256') != intro_text_sha
            or not opening.get('source_ref') or not opening.get('display_ref') or not opening.get('review_ref')
            or opening.get('source_kind') not in ('scripture','traditional_prayer')
            or opening.get('site_written') is not False):
        raise SystemExit('weekly audio needs exact 44100 Hz sample indices and a source-reviewed, non-site-written opening')
    reviewed = receipt.get('cuts')
    if not isinstance(reviewed, list):
        raise SystemExit('weekly audio review needs a cuts list')
    interval = [round(seconds*AUDIO_RATE) for seconds in pack['donor_audio_interval']]
    clip_map = receipt.get('bead_scripture_clips')
    bead_keys = {(decade, bead) for decade in range(1,6) for bead in range(1,11)}
    if not isinstance(clip_map, list) or len(clip_map) != 50:
        raise SystemExit('weekly audio needs independently source-reviewed Scripture for all 50 bead slots')
    parent = Path(receipt_path).resolve().parent
    clips = {}
    for obj in clip_map:
        if not isinstance(obj,dict):
            raise SystemExit('weekly Scripture entries must be objects')
        slot = (obj.get('decade'), obj.get('bead'))
        if (any(type(n) is not int for n in slot) or slot not in bead_keys or slot in clips or not obj.get('ref') or not obj.get('text')
                or not is_chapter_url(obj.get('source_url'))
                or obj.get('text_sha256') != hashlib.sha256(obj['text'].encode()).hexdigest()
                or not obj.get('review_ref')):
            raise SystemExit('weekly Scripture needs one exact independently reviewed Douay-Rheims reading per bead')
        path = (parent / obj['wav']).resolve()
        with path.open('rb') as source:
            if hashlib.sha256(source.read()).hexdigest() != obj.get('wav_sha256'):
                raise SystemExit('weekly Scripture audio bytes do not match the review')
        frames = pcm_frames(path)
        if not AUDIO_RATE <= frames <= 30*AUDIO_RATE:
            raise SystemExit('weekly Scripture reading must be 1 to 30 seconds')
        clips[slot] = (path, frames, {k:obj[k] for k in ('ref','text','source_url')})
    med = {e['source_key']: e['param'] for e in events if e['kind']=='MED'}
    med_beads = [tuple(v[1:]) for v in med.values() if v[0]=='bead']
    if set(med_beads) != bead_keys or len(med_beads) != 50:
        raise SystemExit('weekly donor map needs one legacy meditation for each of the 50 bead slots')
    prayer_beads = [tuple(e['param']) for e in events if e['kind']=='HM' and e['param'][0]]
    if set(prayer_beads) != bead_keys or len(prayer_beads) != 50:
        raise SystemExit('weekly donor map needs all 50 distinct Hail Mary bead prayers')
    normal = []
    for obj in reviewed:
        if not isinstance(obj,dict):
            raise SystemExit('weekly audio cut entries must be objects')
        fields = ['start', 'end']
        if obj.get('kind') == 'silence':
            fields += ['reviewed_silence_start', 'reviewed_silence_end']
        for f in fields:
            if type(obj.get(f+'_sample')) is not int:
                raise SystemExit('weekly audio cut requires exact integer decoded sample positions')
        normal.append(dict(obj, **{f: obj[f+'_sample']/AUDIO_RATE for f in fields}))
    cuts, _ = plan_trim(events, pack, dict(receipt,cuts=normal), map_sha)
    cursor = interval[0]
    pieces, edits, med_slots = [], [], {}
    removed = inserted = 0
    for obj in sorted(reviewed, key=lambda item:item['start_sample']):
        a,b = obj['start_sample'],obj['end_sample']
        if cursor < a:
            pieces.append((None,cursor,a))
        n = 0
        if obj['kind']=='meditation':
            p = med[obj['source_key']]
            if p[0]=='bead':
                path,n,verse = clips[tuple(p[1:])]
                base = a - interval[0] - removed + inserted
                med_slots[obj['source_key']] = (p[1],p[2],base/AUDIO_RATE,(base+n)/AUDIO_RATE,verse)
                pieces.append((path,0,n))
        if obj['kind']=='authored_title_announcement':
            n = TITLE_HOLD_FRAMES
            pieces.append((TITLE_SILENCE,0,n))
        edits.append((a,b,n))
        removed += b-a
        inserted += n
        cursor=b
    if cursor < interval[1]:
        pieces.append((None,cursor,interval[1]))
    def map_time(t):
        frame = round(t*AUDIO_RATE)
        delta=0
        for a,b,n in edits:
            if frame < a:
                break
            if frame < b:
                return (a-interval[0]+delta)/AUDIO_RATE
            delta += n - (b-a)
        return (frame-interval[0]+delta)/AUDIO_RATE
    return cuts, pieces, med_slots, map_time


def splice_pcm(donor_path, pieces, output):
    """Copy decoded samples in order: no tempo, fades, gain or sample-rate changes."""
    if pcm_frames(donor_path) < max((b for path,a,b in pieces if path is None), default=0):
        raise SystemExit('weekly donor PCM ends before the reviewed sample boundaries')
    with wave.open(str(output), 'wb') as out:
        out.setparams((1, 2, AUDIO_RATE, 0, 'NONE', 'not compressed'))
        for path,a,b in pieces:
            if path is TITLE_SILENCE:
                out.writeframesraw(b'\x00\x00'*(b-a))
                continue
            with wave.open(str(path or donor_path), 'rb') as src:
                src.setpos(a)
                while b>a:
                    n=min(b-a,65536)
                    data=src.readframes(n)
                    if len(data)!=2*n:
                        raise SystemExit('weekly PCM segment is truncated')
                    out.writeframesraw(data)
                    a+=n


def edition_record(date, mystery, pack, cfg, feast_lock, crop_seed):
    """The weekly edition plan record (spec section 5.1 fields)."""
    wk = cfg['wk']
    return {
        'edition_profile': PROFILE,
        'date': date.isoformat(),
        'weekday': 'Sunday',
        'mystery_set': mystery,
        'feast_lock': feast_lock,
        'art_set_id': wk.get('art_set_id'),
        'crop_seed': crop_seed,
        'scripture_refs': [v['ref'] for v in cfg['verses']],
        'title': wk['titles_yt'][0],
        'title_alts': wk['titles_yt'][1:3],
        'tags': wk['tags'],
        'thumbnail': {'label': wk['thumb']['label'], 'colors': wk['thumb']['colors'],
                      'promise': wk['thumb']['promise']},
        'playlist_ids': {'weekly': None, 'set': None},
        'playlist_names': {'weekly': 'Weekly Rosary', 'set': f'{mystery.capitalize()} Mysteries: Pray Along'},
        'checks': {
            'one_upload_this_week': 'required at publish (section 7.2)',
            'frame_hash_vs_previous_4': 'required at publish (section 7.2)',
            'silence_trim_only': 'choose reviewed long silences only; retain at least 1.2s per cut',
            'meditations': 'site-written bead meditations removed (spoken and shown)',
            'scripture': 'Douay-Rheims, verified 2026-12-15, citation on screen',
            'disclosure': 'Studio altered-content answer is a live YouTube setting; verify the current requirement at upload time (section 7.1) - no claim is pre-set here',
            'upload': 'none in this scope; Private-by-Dec-23 target is future release context only',
        },
    }


def decade_card(label, title, number, verse, artwork, bead=None):
    """Render the same source-exact title image for a preview and the film."""
    from PIL import Image, ImageDraw, ImageFont
    def font(name, size):
        return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVu'+name+'.ttf', size)
    frame = Image.new('RGB', (1280, 720), '#16151a')
    draw = ImageDraw.Draw(frame)
    gold, ivory, soft = '#efd99d', '#f7f1e8', '#e7dfd0'
    art = artwork.copy()
    art.thumbnail((528, 576), Image.Resampling.LANCZOS)
    frame.paste(art, (48+(528-art.width)//2, 72+(576-art.height)//2))
    draw.line((608, 88, 608, 632), fill='#51483c', width=2)
    x, width = 655, 564
    def lines(text, face):
        rows = []
        for word in text.split():
            if draw.textlength(word, font=face) > width:
                raise ValueError('weekly title card contains an unbreakable line')
            if rows and draw.textlength(rows[-1]+' '+word, font=face) <= width:
                rows[-1] += ' '+word
            else:
                rows.append(word)
        return rows
    kicker = label if number is None else f'{label}  /  DECADE {number} OF 5'
    if bead is not None:
        kicker += f'  /  HAIL MARY {bead} OF 10'
    draw.text((x, 100), kicker, font=font('Sans', 19), fill=gold)
    y = 156
    for row in lines(title, font('Serif', 49)):
        draw.text((x, y), row, font=font('Serif', 49), fill=ivory); y += 61
    draw.line((x, y+9, x+92, y+9), fill=gold, width=2); y += 39
    for row in lines(verse['text'], font('Serif', 34)):
        draw.text((x, y), row, font=font('Serif', 34), fill=soft); y += 46
    if y+53 > 646:
        raise ValueError('weekly scripture title card overflows the safe body bounds')
    citation = verse['ref'] + ('  ·  Douay-Rheims' if verse.get('is_scripture',True) else '')
    if not citation or draw.textlength(citation, font=font('Sans', 23)) > width:
        raise ValueError('weekly source citation exceeds the safe line width')
    draw.text((x, y+16), citation, font=font('Sans', 23), fill=gold)
    return frame
