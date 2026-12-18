#!/usr/bin/env python3
"""Install and sha-verify pack binaries (donor video + artwork) for packs/<lang>/<mystery>/.

Two documented input routes, no internal tooling:

  python3 bootstrap_packs.py en joyful --from-dir /path/to/downloads
      PROVEN route. The operator downloads the pinned files however they like (browser,
      any download tool) into a directory holding donor.mp4 (or donor parts) and g1..g5.jpg;
      this script verifies every sha256 against packs/registry.json and installs them.

  python3 bootstrap_packs.py en joyful
      Plain-HTTPS download of the anyone-reader Drive IDs pinned in registry.json
      (https://drive.google.com/uc?export=download&id=<id>). NOT execution-proven from a
      clean environment: Drive can answer a confirm interstitial instead of bytes for large
      files. The sha pins catch that (the install fails verification); fall back to
      --from-dir. Never relax a pin to make a download pass.
"""
import hashlib, json, os, shutil, sys, urllib.request

def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()

def main():
    lang, mystery = sys.argv[1], sys.argv[2]
    from_dir = None
    if '--from-dir' in sys.argv:
        from_dir = sys.argv[sys.argv.index('--from-dir') + 1]
    here = os.path.dirname(os.path.abspath(__file__))
    reg = json.load(open(os.path.join(here, 'packs', 'registry.json')))['packs'][f'{lang}/{mystery}']
    dest = os.path.join(here, 'packs', lang, mystery)
    os.makedirs(os.path.join(dest, 'art'), exist_ok=True)
    tmp = os.path.join(dest, '.bootstrap-tmp'); os.makedirs(tmp, exist_ok=True)

    def obtain(file_id, name):
        if from_dir:
            src = os.path.join(from_dir, name)
            if not os.path.exists(src):
                raise SystemExit(f'missing {src} in --from-dir')
            return src
        out = os.path.join(tmp, name)
        url = f'https://drive.google.com/uc?export=download&id={file_id}'
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=300) as r, open(out, 'wb') as f:
            shutil.copyfileobj(r, f)
        return out

    if '--weekly' in sys.argv:
        # weekly-v1 art: Commons PD files pinned in pack.json (MB-20261215-12).
        # Same contract: --from-dir is the proven route; plain HTTPS is pinned but
        # not execution-proven. The sha pins decide, never the transport.
        with open(os.path.join(dest, 'weekly-v1.json'), encoding='utf-8') as profile_file:
            wk = json.load(profile_file)
        shas = wk.get('art_shas') or {}
        ledger_path = os.path.join(dest, 'art-ledger-weekly.json')
        with open(ledger_path, encoding='utf-8') as ledger_file:
            rows = json.load(ledger_file)['weekly_artworks']
        files = {f"w{row['slot'].rsplit('_', 1)[-1]}": row for row in rows if row.get('download_url')}
        wkeys = [k for k in shas if k.startswith('w')]
        if not wkeys:
            raise SystemExit(f'{lang}/{mystery}: no weekly commons art pins in pack.json')
        os.makedirs(os.path.join(dest, 'art-weekly'), exist_ok=True)
        for k in wkeys:
            if k not in files:
                raise SystemExit(f'{k}: no commons file name pinned')
            out = os.path.join(dest, 'art-weekly', k + '.jpg')
            if files[k].get('sha256') != shas[k]:
                raise SystemExit(f'{k}: weekly ledger and pack pins disagree')
            import tempfile
            from urllib.parse import urlsplit
            with tempfile.NamedTemporaryFile(dir=os.path.dirname(out), delete=False) as tmp_art:
                candidate = tmp_art.name
                try:
                    if from_dir:
                        src = os.path.join(from_dir, k + '.jpg')
                        with open(src, 'rb') as data:
                            shutil.copyfileobj(data, tmp_art)
                    else:
                        url = files[k]['download_url']
                        address = urlsplit(url)
                        if address.scheme != 'https' or address.netloc not in {'upload.wikimedia.org', 'thumb.wikimedia.org'}:
                            raise SystemExit(f'{k}: invalid Wikimedia asset locator')
                        req = urllib.request.Request(url, headers={'User-Agent': 'MarsharbelRosaryFactory/1.0'})
                        with urllib.request.urlopen(req, timeout=45) as data:
                            shutil.copyfileobj(data, tmp_art)
                    tmp_art.flush()
                    got = sha256(candidate)
                    if got != shas[k]:
                        raise SystemExit(f'{k} sha mismatch {got} != pinned {shas[k]} - refusing to install')
                    os.replace(candidate, out)
                finally:
                    if os.path.exists(candidate):
                        os.unlink(candidate)
            print(f'weekly art {k} OK {got[:12]}')
        print('weekly art installed:', len(wkeys))
        return

    d = reg['donor']
    if d.get('concat'):
        parts = [obtain(fid, f'donor-part{i}.mp4') for i, fid in enumerate(d['drive_ids'])]
        with open(os.path.join(dest, 'donor.mp4'), 'wb') as out:
            for p in parts:
                with open(p, 'rb') as f: shutil.copyfileobj(f, out)
    else:
        shutil.copy(obtain(d['drive_id'], 'donor.mp4'), os.path.join(dest, 'donor.mp4'))
    got = sha256(os.path.join(dest, 'donor.mp4'))
    if got != d['sha256']:
        os.remove(os.path.join(dest, 'donor.mp4'))
        raise SystemExit(f'donor sha mismatch: got {got}, want {d["sha256"]}. '
                         'If you used the plain-HTTPS route, Drive likely served an interstitial; use --from-dir.')
    print('donor OK', got[:16], d.get('name', ''))
    for n, a in reg['art'].items():
        p = os.path.join(dest, 'art', f'{n}.jpg')
        shutil.copy(obtain(a['drive_id'], f'{n}.jpg'), p)
        got = sha256(p)
        if got != a['sha256']:
            os.remove(p)
            raise SystemExit(f'art {n} sha mismatch: got {got}, want {a["sha256"]}')
        print('art OK', n, got[:12])
    shutil.rmtree(tmp, ignore_errors=True)
    print(f'pack {lang}/{mystery} installed and verified')

if __name__ == '__main__':
    main()
