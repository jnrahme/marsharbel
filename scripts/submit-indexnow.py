#!/usr/bin/env python3
"""Preview or submit published sitemap URLs; never submit local/unverified drafts."""
import argparse
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://marsharbel.com'

def payload_for(urls, key):
    if not re.fullmatch(r'[a-zA-Z0-9-]{8,128}', key):
        raise ValueError('Invalid public IndexNow ownership key')
    if not urls or len(urls) > 10000:
        raise ValueError('Submit between 1 and 10000 URLs')
    for url in urls:
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or parsed.netloc != 'marsharbel.com' or parsed.query or parsed.fragment:
            raise ValueError('Only canonical HTTPS marsharbel.com URLs may be submitted')
    return {'host':'marsharbel.com','key':key,'keyLocation':SITE+'/indexnow-key.txt','urlList':list(dict.fromkeys(urls))}

def url_error(url, open_url=None, check_body=None):
    try:
        with (open_url or urlopen)(url,timeout=20) as response:
            if response.status == 200 and response.url == url:
                if check_body:
                    check_body(response.read(16384))
                return None
    except OSError as error:
        return f'URL is not live at its canonical address: {url} ({error})'
    return 'URL is not live at its canonical address: '+url

def preflight(urls, paths, verify, *, check_url=None):
    """A protection response must stop work before another request is sent."""
    for check, items in ((check_url or url_error, urls), (verify, paths)):
        errors = [error for error in map(check, items) if error]
        if errors:
            extra = f' ({len(errors)-1} more failing)' if len(errors) > 1 else ''
            raise SystemExit(errors[0]+extra)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--submit', action='store_true', help='Notify IndexNow after deployment approval and live verification')
    parser.add_argument('--url', action='append', help='Published canonical URL; default: sitemap URLs')
    args = parser.parse_args()
    sitemap_urls = [node.text for node in ET.parse(ROOT/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
    urls = args.url or sitemap_urls
    if set(urls) - set(sitemap_urls):
        raise SystemExit('Only indexable sitemap URLs can be submitted.')
    key = (ROOT/'indexnow-key.txt').read_text().strip()
    payload = payload_for(urls, key)
    if not args.submit:
        print(json.dumps(payload, indent=2))
        print('Preview only. No network submission made.', file=sys.stderr)
        return
    # Prevent accidental notification before the approved batch is deployed.
    # verify_deployment imports sibling helpers (the /store check) by bare name.
    sys.path.insert(0, str(ROOT/'scripts/qa'))
    from qa.verify_deployment import HostBusy, LiveRequests, RequestLimit, frontend_files, reject_challenge, verify_file
    paths = frontend_files(ROOT)
    requests = LiveRequests(SITE, len(payload['urlList']) + len(paths) + 32)
    try:
        with requests.open(SITE+'/indexnow-key.txt', timeout=20) as response:
            if response.read().decode().strip() != key:
                raise SystemExit('Live ownership key differs; deploy and verify the approved batch first.')
        preflight(payload['urlList'], paths,
                  lambda path: verify_file(ROOT, path, SITE, 'indexnow-preflight', open_url=requests.open),
                  check_url=lambda url: url_error(url, requests.open, reject_challenge))
    except (HostBusy, RequestLimit) as error:
        raise SystemExit(f'IndexNow preflight stopped before submission: {error}') from None
    request = Request('https://api.indexnow.org/indexnow',data=json.dumps(payload).encode(),headers={'Content-Type':'application/json'})
    with urlopen(request,timeout=30) as response:
        print(f'IndexNow HTTP {response.status}; submission does not guarantee indexing.')

if __name__ == '__main__': main()
