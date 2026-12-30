"""Static production-header contract. Live checks remain required after deploy."""
import hashlib
import base64
import pathlib
import re
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]


class SecurityHeaderTests(unittest.TestCase):
    def setUp(self):
        self.config = (ROOT / '.htaccess').read_text()

    def header(self, name):
        values = re.findall(r'Header always set ' + re.escape(name) + r' "([^"]+)"', self.config)
        self.assertTrue(values, name)
        return values[0]

    def test_baseline(self):
        self.assertEqual(self.header('X-Content-Type-Options'), 'nosniff')
        self.assertEqual(self.header('X-Frame-Options'), 'DENY')
        self.assertEqual(self.header('Referrer-Policy'), 'strict-origin-when-cross-origin')
        for feature in ('camera', 'microphone', 'geolocation', 'payment', 'usb'):
            self.assertIn(feature + '=()', self.header('Permissions-Policy'))

    def test_csp_safe_rollout(self):
        enforcing = self.header('Content-Security-Policy')
        directives = [item.strip() for item in enforcing.split(';')]
        for directive in ("frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", 'upgrade-insecure-requests',
                          "form-action 'self'", "script-src-attr 'none'", "manifest-src 'self'", "worker-src 'self' blob:"):
            self.assertIn(directive, directives)
        self.assertNotIn('script-src', [item.split()[0] for item in directives if item])
        report = self.header('Content-Security-Policy-Report-Only')
        for host in ('alxccoizzksyitxvqhpv.supabase.co', 'www.googletagmanager.com', 'cdn.jsdelivr.net', 'js.hcaptcha.com', 'challenges.cloudflare.com', 'www.youtube-nocookie.com', 'translate.googleapis.com'):
            self.assertIn(host, report)
        self.assertNotIn("'unsafe-inline'", report.split('script-src ')[1].split(';')[0])
        self.assertNotIn('YOUR_PROJECT', report)

    def test_hsts_one_year_without_subdomain_commitment(self):
        self.assertEqual(self.header('Strict-Transport-Security'), 'max-age=31536000')
        self.assertIn('"expr=%{HTTPS} == \'on\'"', self.config)

    def test_private_pages(self):
        self.assertIn('(?:account|submit-testimony|testimony-review|feedback|feedback-review|daily-prayer|daily-prayer-admin|daily-prayer-result)', self.config)
        self.assertIn('Header always set Cache-Control "no-store, max-age=0"', self.config)
        self.assertIn('Header always set X-Robots-Tag "noindex, nofollow, noarchive"', self.config)

    def denied(self, name):
        """Does a FilesMatch block with "Require all denied" cover this file?"""
        blocks = re.findall(r'<FilesMatch "([^"]+)">\s*Require all denied\s*</FilesMatch>', self.config)
        self.assertTrue(blocks)
        return any(re.search(pattern, name) for pattern in blocks)

    def test_project_files_are_not_public(self):
        # The host serves the repository as it is: notes, settings and lock files answered 200 until 2026-12-27.
        tracked = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT, text=True).split('\0')
        project = [name for name in tracked if name and (name.endswith(('.md', '.cjs', '.toml', '.sql'))
                   or name in ('package.json', 'package-lock.json', '.gitignore', '.gitattributes'))]
        self.assertGreater(len(project), 20)
        self.assertEqual([name for name in project if not self.denied(name.rsplit('/', 1)[-1])], [])

    def test_files_that_pages_need_stay_public(self):
        for name in ('index.html', 'styles.css', 'nav.js', 'common.json', 'en.json', 'storybook-audio-manifest.json', 'manifest.webmanifest',
                     'robots.txt', 'llms.txt', 'indexnow-key.txt', 'sitemap.xml', 'feed.xml', 'saint-charbel-nine-days-2026.ics',
                     'csp-report.php', 'turnstile-verify.php', 'page-01.mp3', 'page-01.webp', 'cave.bin'):
            self.assertFalse(self.denied(name), name)

    def test_configuration_keys_and_backup_copies_are_denied(self):
        for name in ('.htaccess', '.htpasswd', '.env.local', '.user.ini', '.npmrc', '.gitconfig',
                     'private.PEM', 'certificate.key', 'archive.p12', 'archive.pfx', 'site.sqlite3',
                     'site.db', 'error.log', 'index.php.bak', 'site.php~', 'config.php.swp', 'config.php.old'):
            self.assertTrue(self.denied(name), name)

    def test_public_php_handlers_bound_input_and_do_not_cache(self):
        for page, limit in (('turnstile-verify.php', 8192), ('csp-report.php', 10240)):
            source = (ROOT / page).read_text()
            self.assertIn("header('Cache-Control: no-store", source)
            cap = re.search(r'(\$\w+) = ' + str(limit) + ';', source)
            self.assertIsNotNone(cap, page)
            self.assertIn("file_get_contents('php://input', false, null, 0, " + cap[1] + " + 1)", source)
            self.assertIn("strlen($raw) > " + cap[1], source)
            self.assertIn("http_response_code(413)", source)
        verify = (ROOT / 'turnstile-verify.php').read_text()
        self.assertIn('strlen($token) > 2048', verify)
        self.assertIn("in_array($result['hostname'] ?? '', ['marsharbel.com', 'www.marsharbel.com'], true)", verify)
        self.assertNotIn('curl_error(', verify)
        report = (ROOT / 'csp-report.php').read_text()
        self.assertIn('LOCK_EX | LOCK_NB', report)
        self.assertIn("$stat['size'] + strlen($lines) <= $max_file", report)
        for field in ('document-uri', 'blocked-uri', 'source-file'):
            self.assertIn("report_location($r['" + field + "']", report)

    def test_code_and_data_are_asked_for_again_on_every_visit(self):
        block = re.search(r'<FilesMatch "([^"]+)">\s*Header set Cache-Control "no-cache, must-revalidate"\s*</FilesMatch>', self.config)
        self.assertIsNotNone(block)
        for name in ('index.html', 'styles.css', 'nav.js', 'en.json', 'manifest.webmanifest'):
            self.assertTrue(re.search(block[1], name), name)
        for name in ('page-01.webp', 'page-01.mp3', 'manrope.woff2'):
            self.assertFalse(re.search(block[1], name), name)
        # The delivery network kept a file with max-age=300 for more than eight minutes. A page of a new release would get an old style.
        for value in re.findall(r'Cache-Control "([^"]+)"', self.config):
            self.assertNotRegex(value, r'(?:s-maxage|max-age)=[1-9]|stale-while-revalidate')

    def test_calendar_files_open_in_the_calendar(self):
        self.assertIn('\nAddType text/calendar .ics\n', self.config)

    def files_block(self, name):
        match = re.search(r'<Files "' + re.escape(name) + r'">(.*?)</Files>', self.config, re.S)
        self.assertIsNotNone(match, name)
        return match.group(1)

    def test_moderation_page_headers_pinned(self):
        # Union-merge lesson (2026-10-08): these directives are security-relevant and must
        # never be silently loosened by a merge; pin them exactly.
        for page in ('testimony-review.html', 'feedback-review.html', 'daily-prayer-admin.html'):
            block = self.files_block(page)
            self.assertIn('Header always set X-Robots-Tag "noindex, nofollow, noarchive"', block, page)
            self.assertIn('Header always set Referrer-Policy "no-referrer"', block, page)
        result = self.files_block('daily-prayer-result.html')
        self.assertIn('Header always set X-Robots-Tag "noindex, follow"', result)
        self.assertIn('Header always set Referrer-Policy "no-referrer"', result)

    def test_prayer_public_page_has_no_admin_entry_link(self):
        from bs4 import BeautifulSoup
        for name in ('daily-prayer.html', 'src/pages/daily-prayer.html'):
            soup = BeautifulSoup((ROOT / name).read_text(), 'html.parser')
            self.assertFalse(any('daily-prayer-admin' in a.get('href', '')
                                 for a in soup.select('a[href]')), name)

    def test_prayer_admin_reads_require_server_moderator_guard(self):
        files = ('202610080001_daily_prayer_subscription.sql',
                 '202610080002_prayer_admin.sql')
        sql = '\n'.join((ROOT / 'supabase/migrations' / name).read_text() for name in files)
        reads = ('prayer_subscriber_stats', 'prayer_subscriber_list',
                 'prayer_admin_controls', 'prayer_admin_issues',
                 'prayer_admin_send_log', 'prayer_admin_audit_list')
        for name in reads:
            block = re.search(r'create or replace function public\.' + name +
                              r'\([^$]*\$\$(.*?)\$\$;', sql, re.S)
            self.assertIsNotNone(block, name)
            self.assertIn('perform public.testimony_require_moderator();', block[1], name)
            self.assertLess(block[1].index('testimony_require_moderator'),
                            block[1].find('select'), name)
        guard = (ROOT / 'supabase/migrations/202609220001_protected_testimonies.sql').read_text()
        self.assertIn("auth.jwt()->'app_metadata'->>'role','')='moderator'", guard)
        self.assertIn("auth.jwt()->>'aal','')='aal2'", guard)

    def test_supabase_script_integrity(self):
        digest = 'sha384-AkNSQdptcXlJ0/NBZc4qGk86cDVXcCevwoWgEKIpHOEfbvlXGLlIkimQtONt8KNf'
        local = '/assets/vendor/supabase-js-2.57.4.umd.js'
        served = hashlib.sha384((ROOT / local.lstrip('/')).read_bytes()).digest()
        self.assertEqual('sha384-' + base64.b64encode(served).decode(), digest)
        # Served from the site on every page that signs in or submits.
        for filename in ('account.html', 'testimony-review.html', 'submit-testimony.html', 'testimonies.html',
                         'feedback.html', 'feedback-review.html', 'daily-prayer.html', 'daily-prayer-admin.html'):
            text = (ROOT / filename).read_text()
            self.assertIn(f'src="{local}" integrity="{digest}" crossorigin="anonymous"', text, filename)
            self.assertNotIn('cdn.jsdelivr.net/npm/@supabase', text, filename)

    def test_no_inline_objects_or_external_base_in_pages(self):
        # These must stay absent while the lightweight policy is enforced.
        for path in ROOT.rglob('*.html'):
            if any(part in ('node_modules', '.git', 'test-results') for part in path.parts):
                continue
            text = path.read_text(errors='replace')
            self.assertIsNone(re.search(r'<(?:object|embed)\b', text, re.I), str(path))
            self.assertIsNone(re.search(r'<base\b[^>]*href=["\']https?://', text, re.I), str(path))

    def test_form_destinations_and_event_handlers_fit_enforced_policy(self):
        from html.parser import HTMLParser
        from urllib.parse import urljoin, urlsplit

        class PublicMarkup(HTMLParser):
            def handle_starttag(parser, tag, attrs):
                for key, value in attrs:
                    self.assertFalse(re.fullmatch(r'on[a-z]+', key), (path, key))
                    if key == 'formaction' or (tag == 'form' and key == 'action'):
                        destination = urlsplit(urljoin('https://marsharbel.com/', (value or '').replace('\\', '/')))
                        self.assertEqual((destination.scheme, destination.netloc), ('https', 'marsharbel.com'), path)

        for name in subprocess.check_output(['git', 'ls-files', '-z', '*.html'], cwd=ROOT, text=True).split('\0'):
            if not name or name.split('/')[0] in {'scripts', 'tests', 'docs', 'tests-ui'}:
                continue
            path = ROOT / name
            text = path.read_text(errors='replace')
            if re.search(r'\s(?:on[a-z]+|(?:form)?action)\s*=', text, re.I):
                parser = PublicMarkup()
                parser.feed(text)
                parser.close()


if __name__ == '__main__':
    unittest.main()
