"""Exercise deployment verification against a real local HTTP server."""

from concurrent.futures import ThreadPoolExecutor
from functools import partial
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
import struct
import zlib

from verify_deployment import contents_match


def icon_png(indices=(1, 0), filter_type=0, metadata=False):
    def chunk(kind, payload):
        return struct.pack('>I', len(payload)) + kind + payload + struct.pack('>I', zlib.crc32(kind + payload))
    row = bytes(indices) if filter_type == 0 else bytes((indices[0], (indices[1] - indices[0]) % 256))
    return (b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', struct.pack('>IIBBBBB', 2, 1, 8, 3, 0, 0, 0))
            + chunk(b'PLTE', b'\x00\x00\x00\xff\xff\xff')
            + (chunk(b'tEXt', b'Comment\x00CDN metadata') if metadata else b'')
            + chunk(b'IDAT', zlib.compress(bytes((filter_type,)) + row, 1 if metadata else 9))
            + chunk(b'IEND', b''))


class QuietHandler(SimpleHTTPRequestHandler):
    """Serve like the production .htaccess: clean URLs map to .html files."""

    redirects = {}

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in self.redirects:
            self.send_response(301)
            self.send_header("Location", self.redirects[path])
            self.end_headers()
            return
        if path.endswith(".html"):
            self.send_response(301)
            self.send_header("Location", path[:-len(".html")])
            self.end_headers()
            return
        super().do_GET()

    def translate_path(self, path):
        local = super().translate_path(path)
        if not Path(local).exists() and Path(local + ".html").is_file():
            return local + ".html"
        return local


class DeploymentVerificationTest(unittest.TestCase):
    frontend_files = 4

    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "checkout"
        self.live = Path(self.temp.name) / "live"
        for folder in (self.root, self.live):
            folder.mkdir()
            (folder / "index.html").write_text("<h1>Current</h1>")
            (folder / "app.js").write_text("// current app")
            (folder / "locales").mkdir()
            (folder / "locales/registry.json").write_text('{"locales":{"pt":{}}}')
            (folder / "pt").mkdir()
            (folder / "pt/oracoes.html").write_text("<h1>Orações</h1>")
            (folder / "mysteries").mkdir()
            (folder / "mysteries/joyful-1.html").write_text("<h1>Joyful</h1>")
        self.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(QuietHandler, directory=str(self.live)))
        self.thread = Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.stop_server)

        QuietHandler.redirects = {}

    def stop_server(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()

    def run_check(self):
        return subprocess.run(
            [sys.executable, str(Path(__file__).with_name("verify_deployment.py")),
             "--root", str(self.root), "--base-url",
             f"http://127.0.0.1:{self.server.server_port}", "--attempts", "1"],
            capture_output=True, text=True, timeout=10)

    def test_matching_frontend(self):
        result = self.run_check()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn(f"Verified {self.frontend_files} live frontend files", result.stdout)

    def test_candle_and_finder_assets_must_match_their_public_routes(self):
        for name in ("light/charbel.html", "light/charbel.webp",
                     "media/store/candles/charbel-preview.webp", "locales/pt/prayer-finder.json"):
            for folder, body in ((self.root, "new"), (self.live, "old")):
                path = folder / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(body)
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        for name in ("light/charbel.html", "light/charbel.webp", "media/store/candles/charbel-preview.webp",
                     "locales/pt/prayer-finder.json"):
            self.assertIn(name + ": deployed contents differ", result.stdout)

    def test_stale_asset_is_failure_even_with_http_200(self):
        (self.live / "app.js").write_text("// stale app")
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("app.js: deployed contents differ", result.stdout)

    def test_stale_vendored_script_is_failure(self):
        for folder, body in ((self.root, "// pinned"), (self.live, "// other")):
            (folder / "assets/vendor").mkdir(parents=True)
            (folder / "assets/vendor/lib.js").write_text(body)
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("assets/vendor/lib.js: deployed contents differ", result.stdout)

    def test_missing_mystery_page_is_failure(self):
        (self.live / "mysteries/joyful-1.html").unlink()
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("joyful-1.html: HTTP Error 404", result.stdout)

    def test_missing_localized_page_is_failure(self):
        (self.live / "pt/oracoes.html").unlink()
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("pt/oracoes.html: HTTP Error 404", result.stdout)

    def test_missing_registry_is_actionable_failure(self):
        (self.root / "locales/registry.json").unlink()
        result = self.run_check()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("valid locales/registry.json", result.stderr)

    def test_empty_checkout_cannot_pass(self):
        (self.root / "index.html").unlink()
        result = self.run_check()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("root must contain the website", result.stderr)

    def test_lossless_png_reencoding_matches(self):
        self.assertTrue(contents_match(Path('icon.png'), icon_png(), icon_png(filter_type=1, metadata=True)))

    def test_changed_or_corrupt_png_cannot_match(self):
        self.assertFalse(contents_match(Path('icon.png'), icon_png(), icon_png(indices=(1, 1))))
        self.assertFalse(contents_match(Path('icon.png'), icon_png(), b'not a PNG'))

    def test_redirected_page_is_failure_naming_the_target(self):
        QuietHandler.redirects = {"/mysteries/joyful-1": "/old-preview/joyful-1"}
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("mysteries/joyful-1.html: mysteries/joyful-1 redirects (301) to /old-preview/joyful-1", result.stdout)

    def test_pages_are_checked_at_their_clean_urls(self):
        from verify_deployment import public_path
        self.assertEqual(public_path("index.html"), "")
        self.assertEqual(public_path("pt/index.html"), "pt/")
        self.assertEqual(public_path("testimonies.html"), "testimonies")
        self.assertEqual(public_path("app.js"), "app.js")

    def test_pages_that_htaccess_301s_are_not_expected_to_serve_themselves(self):
        import tempfile
        from verify_deployment import redirected_pages
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / ".htaccess").write_text(
                "RewriteRule ^saint-charbel-prayers(?:\\.html)?/?$ /en/prayers [R=301,L]\n"
                "RewriteRule ^mysteries/rosary-visual-guide(?:\\.html)?/?$ /rosary-visual-guide [R=301,L]\n"
                "RewriteRule ^plain(?:\\.html)?/?$ /plain.html [L]\n")
            self.assertEqual(redirected_pages(root), {root / "saint-charbel-prayers.html"})




class PublicStoreVerification(DeploymentVerificationTest):
    """A local server models the public Headless /store route, including query."""

    frontend_files = 5

    def setUp(self):
        super().setUp()
        source = (
            '<meta name="robots" content="index,follow,max-image-preview:large">'
            '<link rel="canonical" href="https://marsharbel.com/store">'
            '<script src="./store.js" defer></script>'
        )
        (self.root / "store.html").write_text(source)
        (self.live / "store.html").write_text(source)
        (self.root / "store").mkdir()
        self.routes = {
            "/store.html": (301, "/store"),
            "/store/": (301, "/store"),
            "/store": (200, None),
        }
        routes = self.routes
        self.preserve_nonce = {route: True for route in routes}
        preserve_nonce = self.preserve_nonce
        live = self.live
        self.store_headers = store_headers = {}

        class StoreHandler(QuietHandler):
            def do_GET(handler):
                path, _, query = handler.path.partition("?")
                if path not in routes:
                    return super().do_GET()
                status, target = routes[path]
                handler.send_response(status)
                if target is not None:
                    handler.send_header("Location", target + ("?" + query if query and preserve_nonce[path] else ""))
                    handler.end_headers()
                    return
                body = (live / "store.html").read_bytes()
                handler.send_header("Content-Type", "text/html; charset=utf-8")
                handler.send_header("Content-Length", str(len(body)))
                for name, value in store_headers.items():
                    handler.send_header(name, value)
                handler.end_headers()
                handler.wfile.write(body)

        self.server.RequestHandlerClass = partial(StoreHandler, directory=str(self.live))

    def test_public_store_contract_and_honest_receipt(self):
        result = self.run_check()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("Verified 5 live frontend files match the checkout; store.html also", result.stdout)
        self.assertIn("is indexable", result.stdout)

    def test_unexpected_store_status_fails(self):
        for route in ("/store.html", "/store/"):
            original = self.routes[route]
            for status in (200, 302, 404, 500):
                with self.subTest(route=route, status=status):
                    self.routes[route] = (status, None)
                    result = self.run_check()
                    self.assertEqual(result.returncode, 1, result.stdout)
            self.routes[route] = original
        original_store = self.routes["/store"]
        for status in (301, 302, 403, 404, 500):
            with self.subTest(route="/store", status=status):
                self.routes["/store"] = (status, None)
                result = self.run_check()
                self.assertEqual(result.returncode, 1, result.stdout)
        self.routes["/store"] = original_store

    def test_wrong_or_external_redirect_fails(self):
        for route in ("/store.html", "/store/"):
            original = self.routes[route]
            for target in ("/shop", "https://example.invalid/store", "/store/?unreviewed=1"):
                with self.subTest(route=route, target=target):
                    self.routes[route] = (301, target)
                    result = self.run_check()
                    self.assertEqual(result.returncode, 1, result.stdout)
                    self.assertIn("unexpected redirect target", result.stdout)
            self.routes[route] = original

    def test_lost_or_changed_nonce_fails_on_either_redirect(self):
        for route in ("/store.html", "/store/"):
            original = self.routes[route]
            for suffix in ("", "?deployment-check=changed"):
                with self.subTest(route=route, suffix=suffix):
                    self.preserve_nonce[route] = False
                    self.routes[route] = (301, original[1] + suffix)
                    result = self.run_check()
                    self.assertEqual(result.returncode, 1, result.stdout)
                    self.assertIn("unexpected redirect target", result.stdout)
            self.routes[route] = original
            self.preserve_nonce[route] = True

    def test_noindex_or_flag_regression_fails(self):
        public = "index,follow,max-image-preview:large"
        source = self.root / "store.html"
        live = self.live / "store.html"
        original = source.read_text()
        for hidden in ("noindex, nofollow", "noindex,follow"):
            with self.subTest(source=hidden):
                # Both copies hidden: the bytes agree, so only the source contract can fail.
                source.write_text(original.replace(public, hidden))
                live.write_text(original.replace(public, hidden))
                result = self.run_check()
                self.assertEqual(result.returncode, 1, result.stdout)
                self.assertIn("public store source contract failed", result.stdout)
        source.write_text(original)
        with self.subTest(live="stale hidden copy"):
            result = self.run_check()
            self.assertEqual(result.returncode, 1, result.stdout)
            self.assertIn("deployed contents differ", result.stdout)
        live.write_text(original)
        for value in ("noindex, nofollow", "none"):
            with self.subTest(header=value):
                self.store_headers["X-Robots-Tag"] = value
                result = self.run_check()
                self.assertEqual(result.returncode, 1, result.stdout)
                self.assertIn("X-Robots-Tag", result.stdout)
        self.store_headers.clear()
        self.assertEqual(self.run_check().returncode, 0)
        with unittest.mock.patch.dict("os.environ", {"SHOP_LINK_ENABLED": "1"}):
            self.assertEqual(self.run_check().returncode, 1)



# ---------------------------------------------------------------------------
# Bounded-execution controls for the retry/budget machinery (run 38685876119):
# stalled/slow-body workers, mid-attempt budget, queued cancellation, majority
# timeouts, and the unchanged healthy full-file success receipt.

import contextlib
import io
import json
import socket
import ssl
import threading
import time
import unittest.mock
from urllib.error import URLError

import verify_deployment as vd

HITS = {"count": 0}


def make_root(tmp, pages=1):
    root = Path(tmp)
    (root / "index.html").write_text("<html>home</html>")
    for i in range(pages):
        (root / f"page{i}.html").write_text(f"<html>page{i}</html>")
    (root / "robots.txt").write_text("User-agent: *")
    (root / "locales").mkdir()
    (root / "locales/registry.json").write_text(json.dumps({"locales": {}}))
    return root


def bounded_handler(root, mode, delay=2.0):
    def file_bytes(url_path):
        path = url_path.split("?")[0]
        if path in ("", "/"):
            path = "/index.html"
        elif path.endswith(".txt"):
            pass
        else:
            path = path + ".html"
        target = root / path.lstrip("/")
        return target.read_bytes() if target.is_file() else None

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            HITS["count"] += 1
            if mode == "stalled":
                time.sleep(30)
                return
            if mode == "slow-headers":
                # Status line, then one unfinished header byte stream every 50ms:
                # headers never complete, yet every socket read beats the timeout.
                try:
                    self.wfile.write(b"HTTP/1.1 200 OK\r\n")
                    self.wfile.flush()
                    for _ in range(100000):
                        self.wfile.write(b"X-Drip: x")
                        self.wfile.flush()
                        time.sleep(0.05)
                except (BrokenPipeError, ConnectionResetError):
                    pass
                return
            if mode == "slow":
                time.sleep(delay)
            if mode == "missing":
                self.send_response(404)
                self.end_headers()
                return
            if mode == "redirect":
                self.send_response(301)
                self.send_header("Location", "/elsewhere")
                self.end_headers()
                return
            body = file_bytes(self.path)
            if mode == "drip":
                self.send_response(200)
                self.send_header("Content-Length", "1000000")
                self.end_headers()
                try:
                    for _ in range(1000000):
                        self.wfile.write(b"x")
                        self.wfile.flush()
                        time.sleep(0.05)
                except (BrokenPipeError, ConnectionResetError):
                    pass
                return
            if body is None:
                self.send_response(404)
                self.end_headers()
                return
            if mode == "wrong":
                body = body + b"tampered"
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    return Handler


class BoundedServer:
    def __init__(self, root, mode, delay=2.0):
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), bounded_handler(root, mode, delay))
        self.httpd.daemon_threads = True
        Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.port = self.httpd.server_address[1]

    def stop(self):
        self.httpd.shutdown()
        self.httpd.server_close()


def run_main(root, port, *extra):
    argv = ["verify_deployment.py", "--base-url", f"http://127.0.0.1:{port}",
            "--root", str(root), *extra]
    out = io.StringIO()
    start = time.monotonic()
    with unittest.mock.patch.object(sys, "argv", argv), contextlib.redirect_stdout(out):
        rc = vd.main()
    return rc, out.getvalue(), time.monotonic() - start


class BoundedHealthyPath(unittest.TestCase):
    def test_full_success_receipt_unchanged(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "healthy")
            try:
                rc, out, elapsed = run_main(root, server.port, "--attempts", "1", "--interval", "0")
            finally:
                server.stop()
        self.assertEqual(rc, 0, out)
        self.assertIn("Verified 3 live frontend files match the checkout.", out)
        self.assertIn("Attempt 1/1: checking 3 files", out)


class BoundedExecution(unittest.TestCase):
    def test_scrum_negative_control_nonreturning_worker(self):
        # Scrum's control shape at 92c196a: worker that never yields inside the
        # window with --budget 0.1 returned only after the worker finished
        # (1.3046s = 13x). The budget must now be enforced mid-flight.
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            original = vd.verify_file
            vd.verify_file = lambda *a, **k: (time.sleep(1.3), None)[1]
            try:
                rc, out, elapsed = run_main(root, "9", "--attempts", "1", "--interval", "0",
                                            "--budget", "0.1")
            finally:
                vd.verify_file = original
        self.assertEqual(rc, 1)
        self.assertIn("budget-exhausted", out)
        self.assertLess(elapsed, 1.0, f"budget not enforced: {elapsed:.3f}s")

    def test_slow_body_aborted_inside_request_budget(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "drip")
            try:
                rc, out, elapsed = run_main(root, server.port, "--attempts", "1", "--interval", "0",
                                            "--request-budget", "0.5", "--budget", "30")
            finally:
                server.stop()
        self.assertEqual(rc, 1)
        self.assertIn("aborted slow read", out)
        self.assertLess(elapsed, 8.0, f"slow-drip not bounded: {elapsed:.3f}s")

    def test_mid_attempt_budget_with_slow_workers(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "slow", delay=2.0)
            try:
                rc, out, elapsed = run_main(root, server.port, "--attempts", "3", "--interval", "0",
                                            "--budget", "0.3", "--request-budget", "10")
            finally:
                server.stop()
        self.assertEqual(rc, 1)
        self.assertIn("budget-exhausted", out)
        self.assertLess(elapsed, 1.5, f"mid-attempt budget overshoot: {elapsed:.3f}s")

    def test_queued_work_cancelled_not_drained(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp, pages=20)
            server = BoundedServer(root, "slow", delay=1.0)
            HITS["count"] = 0
            try:
                rc, out, elapsed = run_main(root, server.port, "--attempts", "1", "--interval", "0",
                                            "--budget", "0.3", "--request-budget", "10")
            finally:
                server.stop()
        self.assertEqual(rc, 1)
        self.assertIn("budget-exhausted", out)
        # One extra hit is the pre-sweep "/" probe; the workers must not keep going.
        self.assertLessEqual(HITS["count"], 7, f"queued work was drained: {HITS['count']} hits")
        self.assertLess(elapsed, 1.5, f"cancellation not prompt: {elapsed:.3f}s")
        # scrum's control: abandoned workers must not drain the queue afterwards.
        time.sleep(1.5)
        self.assertLessEqual(HITS["count"], 7,
                             f"queue drained after abandon: {HITS['count']} hits")

    def test_majority_timeouts_fail_fast(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp, pages=20)
            server = BoundedServer(root, "stalled")
            try:
                with unittest.mock.patch.object(vd, "MASS_TIMEOUT_BACKOFFS", ()):
                    rc, out, elapsed = run_main(root, server.port, "--attempts", "5", "--interval", "0",
                                                "--socket-timeout", "0.4", "--request-budget", "5",
                                                "--budget", "120")
            finally:
                server.stop()
        self.assertEqual(rc, 1)
        self.assertIn("mass-timeout", out)
        self.assertLess(elapsed, 6.0, f"mass-timeout detected too late: {elapsed:.3f}s")


class BetweenAttemptsBudget(unittest.TestCase):
    def test_budget_expiring_between_attempts_skips_retry(self):
        # Attempt 1 fails fast with content mismatches; the retry sleep must be
        # clamped to the remaining budget and the loop must stop there.
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "wrong")
            try:
                rc, out, elapsed = run_main(root, server.port, "--attempts", "5",
                                            "--interval", "30", "--budget", "0.5",
                                            "--request-budget", "5")
            finally:
                server.stop()
        self.assertEqual(rc, 1)
        self.assertIn("budget-exhausted", out)
        self.assertNotIn("Attempt 2/", out)
        self.assertLess(elapsed, 3.0, f"retry sleep not clamped: {elapsed:.3f}s")


class CliProcessExit(unittest.TestCase):
    """Whole-process controls: the budget must bound CLI EXIT, not just main()'s
    return, with workers stuck in the header phase or the body phase."""

    def run_cli(self, root, port, *extra, timeout=15):
        cmd = [sys.executable, str(Path(__file__).resolve().parent / "verify_deployment.py"),
               "--base-url", f"http://127.0.0.1:{port}", "--root", str(root), *extra]
        start = time.monotonic()
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return proc.returncode, proc.stdout, time.monotonic() - start

    def test_cli_process_exit_under_slow_headers(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "slow-headers")
            try:
                rc, out, elapsed = self.run_cli(root, server.port, "--attempts", "1",
                                                "--interval", "0", "--budget", "0.5",
                                                "--request-budget", "0.2",
                                                "--socket-timeout", "5")
            finally:
                server.stop()
        self.assertEqual(rc, 1, out)
        self.assertIn("budget-exhausted", out)
        self.assertLess(elapsed, 4.0, f"CLI process outlived the budget: {elapsed:.3f}s")

    def test_cli_process_exit_under_slow_body(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "drip")
            try:
                rc, out, elapsed = self.run_cli(root, server.port, "--attempts", "1",
                                                "--interval", "0", "--budget", "5",
                                                "--request-budget", "0.2",
                                                "--socket-timeout", "5")
            finally:
                server.stop()
        self.assertEqual(rc, 1, out)
        self.assertTrue("mass-timeout" in out or "budget-exhausted" in out, out)
        self.assertLess(elapsed, 4.0, f"CLI process outlived the bound: {elapsed:.3f}s")


class TransportOutage(unittest.TestCase):
    """Runner connectivity failures must fast-fail. Status, redirect, and mismatch must not."""

    INCIDENT = "<urlopen error [Errno 101] Network is unreachable>"

    def setUp(self):
        vd.ADDRESSING.prefer_ipv4 = False

    def tearDown(self):
        vd.ADDRESSING.prefer_ipv4 = False

    def test_connectivity_markers_are_timeouts_and_strict_failures_stay_put(self):
        samples = (
            "index.html: " + self.INCIDENT,
            "index.html: <urlopen error [Errno 101] Network is unreachable>",
            "app.js: <urlopen error [Errno 111] Connection refused>",
            "app.js: <urlopen error [Errno 104] Connection reset by peer>",
            "app.js: <urlopen error [Errno -3] Temporary failure in name resolution>",
            "app.js: <urlopen error [Errno -2] Name or service not known>",
            "app.js: <urlopen error [Errno 8] nodename nor servname provided, or not known>",
            "app.js: <urlopen error Remote end closed connection without response>",
            "app.js: <urlopen error [Errno 103] Software caused connection abort>",
        )
        for sample in samples:
            with self.subTest(sample=sample):
                self.assertTrue(vd.is_transport_failure(sample), sample)
                self.assertEqual(vd.categorize(sample), "timeout", sample)
        strict = (
            ("page.html: HTTP Error 404: Not Found", "http-error"),
            ("page.html: HTTP Error 500: Internal Server Error", "http-error"),
            ("page.html: <urlopen error [SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed>", "http-error"),
            ("page.html: page redirects (301) to /elsewhere", "redirect"),
            ("page.html: deployed contents differ from checkout", "mismatch"),
            ("page.html: timed out - response not complete after 45s total (aborted slow read)", "timeout"),
        )
        for sample, kind in strict:
            with self.subTest(sample=sample):
                self.assertFalse(vd.is_transport_failure(sample), sample)
                self.assertEqual(vd.categorize(sample), kind)

    def test_pass_backoff_is_transport_only_and_capped(self):
        transport = ["index.html: " + self.INCIDENT]
        self.assertEqual(vd.pass_delay(transport, 0, 4), (30, True))
        self.assertEqual(vd.pass_delay(transport, 1, 4), (60, True))
        self.assertEqual(vd.pass_delay(transport, 2, 4), (120, True))
        self.assertEqual(vd.pass_delay(transport, 9, 4), (120, True))
        mixed = transport + ["page.html: deployed contents differ from checkout"]
        self.assertEqual(vd.pass_delay(mixed, 0, 4), (4, False))
        http = ["page.html: HTTP Error 404: Not Found"]
        self.assertEqual(vd.pass_delay(http, 0, 4), (4, False))
        redirect = ["page.html: page redirects (301) to /elsewhere"]
        self.assertEqual(vd.pass_delay(redirect, 0, 4), (4, False))

    def test_transport_retry_uses_2_5_10_and_strict_failures_do_not_sleep(self):
        slept = []

        def transport():
            return "index.html: " + self.INCIDENT

        calls = {"n": 0}

        def counting():
            calls["n"] += 1
            return transport()

        with unittest.mock.patch.object(vd.time, "sleep", lambda seconds: slept.append(seconds)):
            self.assertIn("Errno 101", vd._retry_transport(counting))
        self.assertEqual(calls["n"], 1 + len(vd.TRANSPORT_RETRY_WAITS))
        self.assertEqual(slept, [2, 5, 10])

        for message in (
            None,
            "page.html: HTTP Error 404: Not Found",
            "page.html: HTTP Error 503: Service Unavailable",
            "page.html: page redirects (301) to /elsewhere",
            "page.html: deployed contents differ from checkout",
            "page.html: timed out - response not complete after 1s total (aborted slow read)",
        ):
            with self.subTest(message=message):
                seen = {"n": 0}

                def once(message=message):
                    seen["n"] += 1
                    return message

                before = len(slept)
                with unittest.mock.patch.object(vd.time, "sleep", lambda seconds: slept.append(seconds)):
                    self.assertEqual(vd._retry_transport(once), message)
                self.assertEqual(seen["n"], 1)
                self.assertEqual(len(slept), before)

    def test_stop_event_skips_further_transport_retries(self):
        stop = threading.Event()
        stop.set()
        calls = {"n": 0}

        def once():
            calls["n"] += 1
            return "index.html: " + self.INCIDENT

        with unittest.mock.patch.object(vd.time, "sleep", lambda seconds: None):
            vd._retry_transport(once, stop_event=stop)
        self.assertEqual(calls["n"], 1)

    def test_errno_101_storm_mass_timeouts_without_another_pass(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp, pages=20)
            server = BoundedServer(root, "healthy")

            def unreachable(root, path, *args, **kwargs):
                return f"{path.relative_to(root).as_posix()}: {self.INCIDENT}"

            try:
                with unittest.mock.patch.object(vd, "verify_file", unreachable), \
                        unittest.mock.patch.object(vd, "MASS_TIMEOUT_BACKOFFS", ()):
                    rc, out, elapsed = run_main(root, server.port, "--attempts", "5",
                                                "--interval", "0", "--budget", "60")
            finally:
                server.stop()
        self.assertEqual(rc, 1, out)
        self.assertIn("mass-timeout", out)
        self.assertNotIn("Attempt 2/", out)
        self.assertIn('"timeout"', out)
        self.assertNotIn('"http-error"', out)
        self.assertLess(elapsed, 5.0, out)

    def test_dead_root_does_not_sweep_and_retries_on_the_short_backoff(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp, pages=20)
            sweeps = {"n": 0}
            real_verify = vd.verify_file

            def counting_verify(*args, **kwargs):
                sweeps["n"] += 1
                return real_verify(*args, **kwargs)

            def unreachable(*args, **kwargs):
                raise URLError(OSError(101, "Network is unreachable"))

            slept = []
            try:
                with unittest.mock.patch.object(vd.OPENER, "open", unreachable), \
                        unittest.mock.patch.object(vd.IPV4_OPENER, "open", unreachable), \
                        unittest.mock.patch.object(vd, "verify_file", counting_verify), \
                        unittest.mock.patch.object(vd.time, "sleep", lambda seconds: slept.append(seconds)):
                    rc, out, elapsed = run_main(root, 9, "--attempts", "4", "--interval", "0",
                                                "--budget", "600", "--socket-timeout", "1")
            finally:
                vd.ADDRESSING.prefer_ipv4 = False
        self.assertEqual(rc, 1, out)
        self.assertIn("mass-timeout", out)
        self.assertIn("Not launching", out)
        self.assertEqual(sweeps["n"], 0, out)
        # Three mass-timeout retries, each re-probing on the short schedule, then stop.
        self.assertEqual(slept, [2, 5, 10, 30, 2, 5, 10, 60, 2, 5, 10, 120, 2, 5, 10])
        self.assertIn('"timeout"', out)
        self.assertNotIn('"http-error"', out)
        self.assertLess(elapsed, 3.0, out)

    def _mass_timeout_run(self, failing_sweeps):
        """Sweeps below failing_sweeps (0-based) time out on every file; later ones are real."""
        with TemporaryDirectory() as tmp:
            root = make_root(tmp, pages=20)
            server = BoundedServer(root, "healthy")
            real_verify = vd.verify_file
            nonces = []

            def flaky(root, path, base_url, nonce, *args, **kwargs):
                if nonce not in nonces:
                    nonces.append(nonce)
                if nonces.index(nonce) < failing_sweeps:
                    return f"{path.relative_to(root).as_posix()}: <urlopen error timed out>"
                return real_verify(root, path, base_url, nonce, *args, **kwargs)

            try:
                with unittest.mock.patch.object(vd, "verify_file", flaky), \
                        unittest.mock.patch.object(vd, "MASS_TIMEOUT_BACKOFFS", (0, 0, 0)):
                    rc, out, _ = run_main(root, server.port, "--attempts", "90",
                                          "--interval", "0", "--budget", "60")
            finally:
                server.stop()
        return rc, out

    def test_transient_mass_timeout_recovers_with_a_full_fresh_sweep(self):
        rc, out = self._mass_timeout_run(1)
        self.assertEqual(rc, 0, out)
        self.assertIn("Mass-timeout retry 1/3", out)
        self.assertIn("live frontend files match the checkout", out)

    def test_persistent_mass_timeout_fails_after_three_retries(self):
        rc, out = self._mass_timeout_run(99)
        self.assertEqual(rc, 1, out)
        self.assertIn("Mass-timeout retry 3/3", out)
        self.assertIn("Attempt 4/90", out)
        self.assertNotIn("Attempt 5/", out)
        self.assertIn("SELF-DIAGNOSIS: mass-timeout", out)

    def test_partial_transport_failure_uses_pass_backoff(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "healthy")
            slept = []

            def one_reset(root, path, *args, **kwargs):
                if path.name == "page0.html":
                    return "page0.html: <urlopen error [Errno 104] Connection reset by peer>"
                return None

            try:
                with unittest.mock.patch.object(vd, "verify_file", one_reset), \
                        unittest.mock.patch.object(vd.time, "sleep", lambda seconds: slept.append(seconds)):
                    rc, out, _elapsed = run_main(root, server.port, "--attempts", "3",
                                                 "--interval", "4", "--budget", "600")
            finally:
                server.stop()
        self.assertEqual(rc, 1, out)
        self.assertNotIn("mass-timeout", out)
        self.assertIn("Attempt 3/", out)
        self.assertIn("transport backoff", out)
        self.assertEqual(slept, [30, 60])
        self.assertIn('"timeout"', out)
        self.assertNotIn('"http-error"', out)

    def test_content_mismatch_keeps_interval_and_does_not_retry(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "wrong")
            slept = []
            try:
                with unittest.mock.patch.object(vd.time, "sleep", lambda seconds: slept.append(seconds)):
                    rc, out, elapsed = run_main(root, server.port, "--attempts", "2",
                                                "--interval", "4", "--budget", "30")
            finally:
                server.stop()
        self.assertEqual(rc, 1, out)
        self.assertIn("contents differ", out)
        self.assertIn('"mismatch"', out)
        self.assertNotIn("mass-timeout", out)
        self.assertNotIn("transport backoff", out)
        self.assertEqual(slept, [4])
        self.assertLess(elapsed, 3.0, out)

    def test_http_and_redirect_fail_immediately_in_their_own_categories(self):
        cases = (
            ("missing", "HTTP Error 404", "http-error"),
            ("redirect", "redirects (301)", "redirect"),
        )
        for mode, needle, category in cases:
            with self.subTest(mode=mode):
                with TemporaryDirectory() as tmp:
                    root = make_root(tmp)
                    server = BoundedServer(root, mode)
                    slept = []
                    ipv4 = {"n": 0}
                    real_ipv4 = vd.IPV4_OPENER.open

                    def count_ipv4(*args, **kwargs):
                        ipv4["n"] += 1
                        return real_ipv4(*args, **kwargs)

                    try:
                        with unittest.mock.patch.object(vd.time, "sleep", lambda seconds: slept.append(seconds)), \
                                unittest.mock.patch.object(vd.IPV4_OPENER, "open", count_ipv4):
                            rc, out, elapsed = run_main(root, server.port, "--attempts", "1",
                                                        "--interval", "0", "--budget", "30")
                    finally:
                        server.stop()
                self.assertEqual(rc, 1, out)
                self.assertIn(needle, out)
                self.assertIn(f'"{category}"', out)
                self.assertNotIn("mass-timeout", out)
                self.assertNotIn('"timeout"', out)
                self.assertEqual(slept, [])
                self.assertEqual(ipv4["n"], 0, out)
                self.assertLess(elapsed, 3.0, out)

    def test_ipv4_fallback_recovers_errno_101_without_disabling_tls(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "healthy")
            calls = {"v6": 0}

            def unreachable(*args, **kwargs):
                calls["v6"] += 1
                raise URLError(OSError(101, "Network is unreachable"))

            try:
                with unittest.mock.patch.object(vd.OPENER, "open", unreachable):
                    rc, out, elapsed = run_main(root, server.port, "--attempts", "1",
                                                "--interval", "0", "--budget", "30")
            finally:
                server.stop()
                vd.ADDRESSING.prefer_ipv4 = False
        self.assertEqual(rc, 0, out)
        self.assertGreater(calls["v6"], 0)
        self.assertIn("Verified 3 live frontend files", out)
        self.assertLess(elapsed, 5.0, out)
        handler = next(item for item in vd.IPV4_OPENER.handlers if isinstance(item, vd._IPv4HTTPSHandler))
        self.assertEqual(handler._context.verify_mode, ssl.CERT_REQUIRED)
        self.assertTrue(handler._context.check_hostname)
        source = Path(vd.__file__).read_text()
        self.assertNotIn("_create_unverified_context", source)
        self.assertNotIn("CERT_NONE", source)
        self.assertNotIn("check_hostname = False", source)
        self.assertNotIn("check_hostname=False", source)

    def test_ipv4_connect_is_af_inet_and_sni_keeps_the_hostname(self):
        with TemporaryDirectory() as tmp:
            root = make_root(tmp)
            server = BoundedServer(root, "healthy")
            families = []
            real_getaddrinfo = socket.getaddrinfo

            def spy_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
                families.append(family)
                return real_getaddrinfo(host, port, family, type, proto, flags)

            try:
                with unittest.mock.patch("verify_deployment.socket.getaddrinfo", spy_getaddrinfo):
                    sock = vd.ipv4_create_connection(("127.0.0.1", server.port), timeout=2)
                    self.assertEqual(sock.family, socket.AF_INET)
                    sock.close()
            finally:
                server.stop()
        self.assertTrue(families)
        self.assertTrue(all(family == socket.AF_INET for family in families))

        captured = {}

        class FakeSock:
            def setsockopt(self, *args, **kwargs):
                pass

            def close(self):
                pass

        def spy_wrap(context, sock, server_hostname=None, *args, **kwargs):
            captured["server_hostname"] = server_hostname
            captured["verify_mode"] = context.verify_mode
            captured["check_hostname"] = context.check_hostname
            raise ssl.SSLError("stop-after-sni-check")

        conn = vd._IPv4HTTPSConnection("marsharbel.com", 443, timeout=1)
        conn._create_connection = lambda *args, **kwargs: FakeSock()
        with unittest.mock.patch.object(ssl.SSLContext, "wrap_socket", spy_wrap):
            with self.assertRaises(ssl.SSLError):
                conn.connect()
        self.assertEqual(captured["server_hostname"], "marsharbel.com")
        self.assertEqual(captured["verify_mode"], ssl.CERT_REQUIRED)
        self.assertTrue(captured["check_hostname"])



class TrafficProtection(unittest.TestCase):
    """Replay the 28 December failure locally, without contacting the public site."""

    def run_site(self, respond, *extra, pages=40):
        hits = []

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                route = self.path.split('?', 1)[0]
                hits.append(route)
                status, body, headers = respond(route, len(hits))
                if body is None:
                    name = {'/': 'index.html', '/robots.txt': 'robots.txt', '/app.js': 'app.js'}.get(route)
                    body = (root / (name or (route[1:] + '.html'))).read_bytes()
                self.send_response(status)
                for key, value in headers.items():
                    self.send_header(key, value)
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        with TemporaryDirectory() as tmp:
            root = make_root(tmp, pages)
            (root / 'app.js').write_text('// static asset')
            server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
            thread = Thread(target=partial(server.serve_forever, poll_interval=.02), daemon=True)
            thread.start()
            try:
                with unittest.mock.patch.object(vd.time, 'sleep') as sleep:
                    rc, out, _ = run_main(root, server.server_port, '--attempts', '90',
                                           '--budget', '2700', '--interval', '30', *extra)
            finally:
                server.shutdown()
                server.server_close()
                thread.join()
        return rc, out, hits, [call.args[0] for call in sleep.call_args_list]

    def test_blocked_or_challenged_home_only_gets_bounded_probes(self):
        for status, body in [(403, b'blocked'), (429, b'rate limited'), (503, b'busy'),
                             (200, b'<title>Verify you are human</title>')]:
            with self.subTest(status=status):
                rc, out, hits, waits = self.run_site(lambda *_: (status, body, {}))
                self.assertEqual(rc, 1, out)
                self.assertIn('SELF-DIAGNOSIS: host-protection', out)
                self.assertEqual(hits, ['/'] * 7)
                self.assertEqual(waits, [60, 120, 240, 480, 600, 600])
                self.assertNotIn('Verified ', out)

    def test_unrecognized_html_at_root_cannot_start_a_sweep(self):
        rc, out, hits, _ = self.run_site(lambda *_: (200, b'<h1>Different page</h1>', {}), '--attempts', '3')
        self.assertEqual(rc, 1, out)
        self.assertEqual(hits, ['/'] * 3)
        self.assertIn('contents differ', out)

    def test_mid_sweep_block_cancels_queued_requests_then_fully_rechecks(self):
        recovered = threading.Event()

        def respond(route, n):
            if n > 1 and route == '/' and n >= 7:
                recovered.set()
            if n >= 7 and not recovered.is_set():
                return 403, b'blocked', {}
            return 200, None, {}

        rc, out, hits, waits = self.run_site(respond)
        self.assertEqual(rc, 0, out)
        self.assertIn('Verified 43 live frontend files', out)
        self.assertEqual(waits, [60])
        self.assertLessEqual(len(hits), 7 + vd.WORKERS - 1 + 2 + 43)
        expected = ['/', '/app.js', '/robots.txt'] + [f'/page{i}' for i in range(40)]
        self.assertCountEqual(hits[-43:], expected)

    def test_asset_only_challenge_does_not_trigger_repeated_bulk_requests(self):
        def respond(route, _):
            if route == '/app.js':
                return 200, b'<h1>Browser check</h1>', {'Content-Type': 'text/html; charset=utf-8'}
            return 200, None, {}

        rc, out, hits, _ = self.run_site(respond)
        self.assertEqual(rc, 1, out)
        self.assertIn('HTML returned for a static asset', out)
        self.assertEqual(hits.count('/app.js'), 7)
        self.assertTrue(all(hits.count(f'/page{i}') <= 1 for i in range(40)))

    def test_retry_after_is_honored_or_fails_closed_if_outside_budget(self):
        def throttled(route, n):
            if n == 1:
                return 429, b'busy', {'Retry-After': '180'}
            return 200, None, {}

        rc, out, hits, waits = self.run_site(throttled, pages=2)
        self.assertEqual(rc, 0, out)
        self.assertEqual(waits, [180])
        rc, out, hits, waits = self.run_site(throttled, '--budget', '90')
        self.assertEqual(rc, 1, out)
        self.assertEqual(hits, ['/'])
        self.assertEqual(waits, [])
        with unittest.mock.patch.object(vd.time, 'time', return_value=0):
            self.assertEqual(vd.retry_after_seconds('Thu, 01 Jan 1970 00:02:00 GMT'), 120)
        for value in (None, 'later', '-3', '1.5'):
            self.assertEqual(vd.retry_after_seconds(value), 0)

    def test_live_workers_share_pacing_cancellation_and_total_ceiling(self):
        requests = vd.LiveRequests('https://example.invalid', 4)
        stop = threading.Event()
        starts = []
        def fake_open(*_):
            starts.append(time.monotonic())
            return unittest.mock.Mock()

        with unittest.mock.patch.object(vd, '_urlopen', side_effect=fake_open):
            self.assertEqual(requests.spacing, .25)
            requests.spacing = .04
            with ThreadPoolExecutor(max_workers=4) as pool:
                futures = [pool.submit(requests.open, 'https://example.invalid/', 5, stop=stop) for _ in range(4)]
                for future in futures:
                    future.result()
            self.assertEqual(len(starts), 4)
            self.assertGreaterEqual(starts[-1] - starts[0], .11)
            with self.assertRaises(vd.RequestLimit):
                requests.open('https://example.invalid/', 5)
            stop.set()
            with self.assertRaises(vd.RequestLimit):
                vd.LiveRequests('https://example.invalid', 1).open('https://example.invalid/', 5, stop=stop)
            self.assertEqual(len(starts), 4)


if __name__ == "__main__":
    unittest.main()
