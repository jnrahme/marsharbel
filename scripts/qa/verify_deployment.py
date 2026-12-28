#!/usr/bin/env python3
"""Verify public frontend files against this checkout, not just HTTP success."""

import errno
import http.client
import re
import os
import argparse
import json
import socket
import ssl
import struct
import zlib
import queue
import threading
from email.utils import parsedate_to_datetime
from functools import partial
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import HTTPHandler, HTTPRedirectHandler, HTTPSHandler, Request, build_opener


def palette_png_pixels(data):
    """Decode our 8-bit palette icons, allowing lossless CDN recompression."""
    if not data.startswith(b'\x89PNG\r\n\x1a\n'):
        return None
    try:
        chunks = {}
        offset = 8
        while offset < len(data):
            length = struct.unpack('>I', data[offset:offset + 4])[0]
            kind = data[offset + 4:offset + 8]
            payload = data[offset + 8:offset + 8 + length]
            crc = struct.unpack('>I', data[offset + 8 + length:offset + 12 + length])[0]
            if zlib.crc32(kind + payload) != crc:
                return None
            chunks.setdefault(kind, bytearray()).extend(payload)
            offset += length + 12
        width, height, depth, color, compression, filtering, interlace = struct.unpack('>IIBBBBB', chunks[b'IHDR'])
        if (depth, color, compression, filtering, interlace) != (8, 3, 0, 0, 0):
            return None
        raw = zlib.decompress(chunks[b'IDAT'])
        if len(raw) != height * (width + 1) or b'IEND' not in chunks:
            return None
        palette = chunks[b'PLTE']
        alpha = chunks.get(b'tRNS', b'')
        pixels = bytearray()
        previous = bytearray(width)
        for y in range(height):
            start = y * (width + 1)
            filter_type = raw[start]
            if filter_type > 4:
                return None
            row = bytearray(raw[start + 1:start + width + 1])
            for x in range(width):
                left = row[x - 1] if x else 0
                above = previous[x]
                corner = previous[x - 1] if x else 0
                predictor = left + above - corner
                paeth = min((left, above, corner), key=lambda value: abs(predictor - value))
                row[x] = (row[x] + (0, left, above, (left + above) // 2, paeth)[filter_type]) % 256
                index = row[x]
                rgb = palette[index * 3:index * 3 + 3]
                if len(rgb) != 3:
                    return None
                pixels.extend(rgb)
                pixels.append(alpha[index] if index < len(alpha) else 255)
            previous = row
        # Preserve color-management semantics as well as dimensions and pixels.
        color_metadata = tuple(bytes(chunks.get(key, b'')) for key in (b'gAMA', b'cHRM', b'sRGB', b'iCCP'))
        return width, height, bytes(pixels), color_metadata
    except (KeyError, ValueError, struct.error, zlib.error):
        return None


def contents_match(path, expected, actual):
    if expected == actual:
        return True
    if path.suffix.lower() == '.png':
        decoded = palette_png_pixels(expected)
        return decoded is not None and decoded == palette_png_pixels(actual)
    return False


def redirected_pages(root):
    """Checkout pages that .htaccess deliberately 301s elsewhere (no longer served as themselves)."""
    htaccess = root / ".htaccess"
    if not htaccess.is_file():
        return set()
    names = set()
    for line in htaccess.read_text().splitlines():
        match = re.match(r"\s*RewriteRule\s+\^([a-z0-9-]+)\(\?:\\\.html\)\?/\?\$\s+\S+\s+\[[^\]]*R=301", line)
        if match:
            names.add(root / f"{match.group(1)}.html")
    return names


def frontend_files(root):
    files = {path for pattern in ("*.html", "*.js", "*.css", "*.webmanifest")
             for path in root.glob(pattern)}
    files.update((root / "mysteries").glob("*.html"))
    for pattern in ("light/*.html", "light/*.webp", "media/store/candles/*.webp", "locales/*/prayer-finder.json"):
        files.update(root.glob(pattern))
    for language in json.loads((root / "locales/registry.json").read_text())["locales"]:
        files.update((root / language).glob("*.html"))
    files.update(root / name for name in ("robots.txt", "sitemap.xml", "sitemap-images.xml", "sitemap-video.xml", "indexnow-key.txt"))
    files.update((root / "media/promo/optimized").glob("*.webp"))
    files.update((root / "media/fonts").glob("*.woff2"))
    files.update((root / "media/optimized").glob("*.webp"))
    files.update((root / "media/optimized").glob("*.avif"))
    files.update((root / "media/promo/optimized").glob("*.avif"))
    files.update((root / "pwa").glob("*-v2.png"))
    files.update((root / "assets/vendor").glob("*.js"))  # third-party scripts the pages load from the site
    files -= redirected_pages(root)
    return sorted(path for path in files if path.is_file())


class NoRedirect(HTTPRedirectHandler):
    """Surface redirects so a moved or misrouted page cannot pass silently."""

    def redirect_request(self, *args):
        return None


# Initial connect, then one retry after each wait. HTTP status, redirects, and
# content mismatches never enter this schedule.
TRANSPORT_RETRY_WAITS = (2, 5, 10)
# Between passes that failed only because of transport/timeouts. Capped at 120s.
PASS_TRANSPORT_BACKOFFS = (30, 60, 120)
# A mass timeout (dead route or a stalled sweep) starts a fresh full sweep after
# each of these waits, then fails. Every file still has to match: a retry never
# carries a pass over from an abandoned sweep.
MASS_TIMEOUT_BACKOFFS = (30, 60, 120)
# A protection response suspends the entire job, including queued work.
# Probe for recovery gradually, even when the caller asks for 90 attempts.
PROTECTION_BACKOFFS = (60, 120, 240, 480, 600, 600)
REQUEST_SPACING = 0.25
WORKERS = 3

# Connectivity failures that must fast-fail with timeouts. HTTPError text
# ("HTTP Error 404") and TLS failures ("[SSL:") deliberately do not match.
_TRANSPORT_MARKERS = (
    "network is unreachable",
    "errno 101",
    "connection refused",
    "connection reset",
    "temporary failure in name resolution",
    "name or service not known",
    "nodename nor servname",
    "remote end closed connection",
    "connection aborted",
    "<urlopen error [errno",
)

_REQUEST_HEADERS = {
    "Cache-Control": "no-cache",
    "User-Agent": "Marsharbel-Deployment-Check/1.0",
}


class _Addressing:
    """Sticky AF_INET choice for this process once IPv6 has proven unreachable."""

    prefer_ipv4 = False


ADDRESSING = _Addressing()


def _exception_is_network_unreachable(error):
    """True for ENETUNREACH / Errno 101, including when urllib wraps the OSError."""
    current = error
    seen = set()
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        if isinstance(current, OSError) and getattr(current, "errno", None) in (errno.ENETUNREACH, 101):
            return True
        nxt = getattr(current, "reason", None)
        current = nxt if nxt is not current else None
    text = str(error).lower()
    return "network is unreachable" in text or "errno 101" in text


def ipv4_create_connection(address, timeout=socket._GLOBAL_DEFAULT_TIMEOUT, source_address=None):
    """TCP connect using AF_INET only. TLS is applied later by HTTPSConnection."""
    host, port = address
    records = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
    if not records:
        raise OSError(errno.EAI_NONAME, "no IPv4 address")
    last = None
    for family, socktype, proto, _canon, sockaddr in records:
        sock = socket.socket(family, socktype, proto)
        try:
            if timeout is not socket._GLOBAL_DEFAULT_TIMEOUT:
                sock.settimeout(timeout)
            if source_address:
                sock.bind(source_address)
            sock.connect(sockaddr)
            return sock
        except OSError as exc:
            last = exc
            sock.close()
    raise last if last is not None else OSError(errno.EAI_NONAME, "no IPv4 address")


class _IPv4HTTPConnection(http.client.HTTPConnection):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._create_connection = ipv4_create_connection


class _IPv4HTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Keep the verified context urllib already installed. Never replace it
        # with an unverified one: SNI and certificate checks happen in connect().
        self._create_connection = ipv4_create_connection
        if self._context.verify_mode != ssl.CERT_REQUIRED or not self._context.check_hostname:
            raise RuntimeError("IPv4 fallback requires certificate and hostname verification")


class _IPv4HTTPHandler(HTTPHandler):
    def http_open(self, req):
        return self.do_open(_IPv4HTTPConnection, req)


class _IPv4HTTPSHandler(HTTPSHandler):
    def https_open(self, req):
        return self.do_open(_IPv4HTTPSConnection, req, context=self._context)


OPENER = build_opener(NoRedirect)
IPV4_OPENER = build_opener(NoRedirect, _IPv4HTTPHandler, _IPv4HTTPSHandler)


def _opener_for(ipv4):
    return IPV4_OPENER if ipv4 else OPENER


def _urlopen(url, socket_timeout):
    """Open url, falling back to AF_INET only after Errno 101 / network unreachable.

    The fallback keeps urllib's default SSL context, so certificate verification
    and SNI (server_hostname=host) stay on. Other failures propagate unchanged.
    """
    request = Request(url, headers=_REQUEST_HEADERS)
    try:
        return _opener_for(ADDRESSING.prefer_ipv4).open(request, timeout=socket_timeout)
    except HTTPError:
        raise
    except (URLError, TimeoutError, OSError) as error:
        if ADDRESSING.prefer_ipv4 or not _exception_is_network_unreachable(error):
            raise
    try:
        response = _opener_for(True).open(request, timeout=socket_timeout)
    except HTTPError:
        ADDRESSING.prefer_ipv4 = True
        raise
    ADDRESSING.prefer_ipv4 = True
    return response


def retry_after_seconds(value):
    """Host advice is a lower bound. Never shorten it to fit the job."""
    if not value:
        return 0
    try:
        if value.strip().isascii() and value.strip().isdigit():
            return int(value)
        return max(0, parsedate_to_datetime(value).timestamp() - time.time())
    except (ValueError, TypeError, OverflowError, OSError):
        return 0


class HostBusy(Exception):
    def __init__(self, reason, retry_after=0):
        super().__init__(reason)
        self.retry_after = retry_after


class RequestLimit(Exception):
    pass


def reject_challenge(body):
    if re.search(rb"verify (?:that )?you are (?:a )?human|<title[^>]*>\s*(?:just a moment|security verification)",
                 body[:16384], re.I):
        raise HostBusy("browser challenge in place of expected bytes")


class LiveRequests:
    """One start rate and total request allowance for all workers and retries."""

    def __init__(self, base_url, limit):
        self.remaining = limit
        self.lock = threading.Lock()
        self.next_start = 0
        self.spacing = 0 if urlsplit(base_url).hostname in ("localhost", "127.0.0.1", "::1") else REQUEST_SPACING

    def open(self, url, timeout, *, stop=None):
        with self.lock:
            if self.remaining <= 0:
                raise RequestLimit("live request allowance exhausted")
            delay = self.next_start - time.monotonic()
            if stop is not None:
                if stop.wait(max(0, delay)):
                    raise RequestLimit("sweep cancelled")
            elif delay > 0:
                time.sleep(delay)
            self.next_start = time.monotonic() + self.spacing
            self.remaining -= 1
        try:
            response = _urlopen(url, timeout)
        except HTTPError as error:
            if error.code in (403, 429) or 500 <= error.code < 600:
                error.close()
                raise HostBusy(f"HTTP {error.code}", retry_after_seconds(error.headers.get("Retry-After"))) from None
            raise
        # A browser challenge can be a successful HTML response to an asset URL.
        if (response.headers.get_content_type() == "text/html"
                and Path(urlsplit(url).path).suffix.lower() in
                (".js", ".css", ".json", ".webmanifest", ".woff2", ".webp", ".avif", ".png", ".xml", ".txt")):
            response.close()
            raise HostBusy("HTML returned for a static asset")
        return response


def _read_body(response, request_budget):
    """Read a response with a wall-clock bound. None means the body was aborted."""
    deadline = time.monotonic() + request_budget
    read_chunk = getattr(response, "read1", response.read)
    chunks = []
    while True:
        if time.monotonic() >= deadline:
            return None
        chunk = read_chunk(65536)
        if not chunk:
            break
        chunks.append(chunk)
    return b"".join(chunks)


def _sleep_within(delay, deadline):
    """Sleep up to delay, but never past deadline. False when the budget is spent."""
    remaining = deadline - time.monotonic()
    if remaining <= 0:
        return False
    time.sleep(min(delay, remaining))
    return time.monotonic() < deadline


def public_path(relative):
    """URL path visitors load for a checkout file (Apache serves pages without .html)."""
    if relative == "index.html" or relative.endswith("/index.html"):
        return relative[: -len("index.html")]
    if relative.endswith(".html"):
        return relative[: -len(".html")]
    return relative


def verify_public_store(root, path, base_url, nonce, request_budget, socket_timeout, open_url):
    """Verify the public Headless /store page.

    /store must serve the checked-out store.html with HTTP 200 and be indexable
    in both its markup and its response headers. /store.html and /store/ 301 to
    the clean URL. SHOP_LINK_ENABLED, the older external shop link, stays off.
    """
    from test_hidden_store import page_errors

    if os.environ.get("SHOP_LINK_ENABLED") == "1":
        return "store.html: SHOP_LINK_ENABLED must remain off"
    source = (root / "store.html").read_text()
    if not (root / "store").is_dir() or page_errors(source):
        return "store.html: public store source contract failed"
    base = base_url.rstrip("/")
    redirect_routes = (("store.html", 301, "store"), ("store/", 301, "store"))
    for route, expected_status, target in redirect_routes:
        url = f"{base}/{route}?deployment-check={nonce}"
        try:
            with open_url(url, socket_timeout) as response:
                return f"store.html: redirect route {route} unexpectedly served HTTP {response.status}"
        except HTTPError as error:
            if error.code != expected_status:
                return f"store.html: redirect route {route} expected {expected_status}, got {error.code}"
            expected_url = f"{base}/{target}?deployment-check={nonce}"
            if urljoin(url, error.headers.get("Location", "")) != expected_url:
                return f"store.html: redirect route {route} has unexpected redirect target"
        except (URLError, TimeoutError, OSError) as error:
            return f"store.html: redirect route {route}: {error}"
    # Check indexability and bytes on the same response.
    return _verify_public_once(root, path, base_url, nonce, request_budget, socket_timeout, open_url)


def _verify_public_once(root, path, base_url, nonce, request_budget, socket_timeout, open_url):
    """One attempt. HTTP status, redirects, and mismatches return immediately."""
    relative = path.relative_to(root).as_posix()
    url = f"{base_url.rstrip('/')}/{quote(public_path(relative))}?deployment-check={nonce}"
    try:
        with open_url(url, socket_timeout) as response:
            if response.status != 200:
                return f"{relative}: expected HTTP 200, got {response.status}"
            if relative == "store.html" and any(re.search(r"\b(?:noindex|none)\b", value, re.I)
                                                for value in response.headers.get_all("X-Robots-Tag") or []):
                return "store.html: public route store sends a noindex X-Robots-Tag header"
            # read1 returns after a single socket read, so the wall-clock deadline is
            # re-checked between socket operations even on a slow-drip body.
            actual = _read_body(response, request_budget)
            if actual is None:
                return (f"{relative}: timed out - response not complete after "
                        f"{request_budget:.0f}s total (aborted slow read)")
        if not contents_match(path, path.read_bytes(), actual):
            reject_challenge(actual)
            return f"{relative}: deployed contents differ from checkout"
    except HTTPError as error:
        if 300 <= error.code < 400:
            return f"{relative}: {public_path(relative) or '/'} redirects ({error.code}) to {error.headers.get('Location')}"
        return f"{relative}: {error}"
    except (URLError, TimeoutError, OSError) as error:
        return f"{relative}: {error}"
    return None


def _retry_transport(operation, stop_event=None):
    """Retry connectivity failures only. Status, redirect, and mismatch return at once."""
    result = None
    for attempt in range(len(TRANSPORT_RETRY_WAITS) + 1):
        result = operation()
        if not is_transport_failure(result):
            return result
        if stop_event is not None and stop_event.is_set():
            return result
        if attempt >= len(TRANSPORT_RETRY_WAITS):
            return result
        time.sleep(TRANSPORT_RETRY_WAITS[attempt])
        if stop_event is not None and stop_event.is_set():
            return result
    return result


def verify_file(root, path, base_url, nonce, request_budget=45, socket_timeout=15, *, stop_event=None, open_url=_urlopen):
    """Verify one file with a TOTAL wall-time bound, not just socket-operation timeouts.

    urlopen's timeout governs each blocking socket call; a slow-drip response can
    otherwise extend one request indefinitely. Reading in chunks and checking a
    wall-clock deadline between chunks bounds one request to about
    request_budget + one socket timeout, whatever the server does.

    Connectivity failures are retried on TRANSPORT_RETRY_WAITS. An HTTP status,
    an unexpected redirect, or a content mismatch is returned on the first try.
    """
    relative = path.relative_to(root).as_posix()

    def once():
        if relative == "store.html":
            return verify_public_store(root, path, base_url, nonce, request_budget, socket_timeout, open_url)
        return _verify_public_once(root, path, base_url, nonce, request_budget, socket_timeout, open_url)

    return _retry_transport(once, stop_event)


def probe(check, deadline):
    """Require matching public bytes before starting a sweep, even for HTTP 200.

    A slow header can outlive the socket timeout. Keep the probe in a daemon
    thread so the deadline still bounds the process lifetime.
    """
    for attempt in range(len(TRANSPORT_RETRY_WAITS) + 1):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return "budget", None
        result = queue.Queue()

        def run():
            try:
                result.put(check())
            except Exception as exc:
                result.put(exc)

        thread = threading.Thread(target=run, daemon=True)
        thread.start()
        thread.join(remaining)
        if thread.is_alive() or time.monotonic() >= deadline:
            return "budget", None
        error = result.get_nowait()
        if isinstance(error, Exception):
            raise error
        if not error:
            return "ready", None
        if not is_transport_failure(error):
            return ("down" if categorize(error) == "timeout" else "unready"), error
        if attempt >= len(TRANSPORT_RETRY_WAITS):
            return "down", error
        if not _sleep_within(TRANSPORT_RETRY_WAITS[attempt], deadline):
            return "budget", error


def is_transport_failure(error):
    """True for runner connectivity failures, never for status, redirect, or mismatch.

    Read timeouts stay out of this predicate so the short retry does not stack
    on the existing slow-read abort. categorize() still counts both as timeout.
    """
    if not error:
        return False
    text = error.lower()
    if "timed out" in text or "timeout" in text:
        return False
    if "redirects (" in text or "contents differ" in text:
        return False
    if "http error" in text and "<urlopen error" not in text:
        return False
    return any(marker in text for marker in _TRANSPORT_MARKERS)


def categorize(error):
    """Bucket a failure line for the self-diagnosis summary."""
    text = error.lower()
    if "timed out" in text or "timeout" in text:
        return "timeout"
    if "redirects" in text:
        return "redirect"
    if "contents differ" in text:
        return "mismatch"
    if is_transport_failure(error):
        return "timeout"
    return "http-error"


def pass_delay(errors, transport_passes, interval):
    """Wait before the next pass. Transport-only failures back off; others do not.

    Returns (seconds, used_transport_schedule). A single HTTP status, redirect,
    or content mismatch keeps `interval` so those checks are not slowed down.
    """
    if errors and all(categorize(item) == "timeout" for item in errors):
        index = min(transport_passes, len(PASS_TRANSPORT_BACKOFFS) - 1)
        return PASS_TRANSPORT_BACKOFFS[index], True
    return interval, False


def sweep(files, check, attempt, started, deadline):
    """Keep each attempt's queue and cancellation event private to its workers."""
    errors = []
    failed_path = None
    stopped = None
    done = 0
    consecutive_timeouts = 0
    # Daemon workers: abandoning an attempt never blocks interpreter exit, so the
    # budget is a real process-exit bound even when a worker is stuck in connect,
    # DNS, or a slow-drip HEADER phase that no in-thread wall check can interrupt.
    # (ThreadPoolExecutor's non-daemon threads are joined at exit - that is what
    # let a stuck worker outlive the job after shutdown(wait=False).)
    tasks = queue.Queue()
    results = queue.Queue()
    stop = threading.Event()

    def worker():
        while True:
            path = tasks.get()
            # Stop-event checked BEFORE each task: an abandoned attempt never
            # drains queued requests, and sentinels retire workers cleanly after
            # normal completion (no idle daemons left behind).
            if path is None or stop.is_set():
                return
            try:
                result = check(path, stop)
            except (HostBusy, RequestLimit) as error:
                if not stop.is_set():
                    stop.set()
                    results.put((path, error))
                return
            except Exception as error:  # a worker bug must not hang the attempt
                result = f"{path.name}: {error}"
            results.put((path, result))

    for _ in range(WORKERS):
        threading.Thread(target=worker, daemon=True).start()
    for path in files:
        tasks.put(path)
    pending = len(files)
    while pending:
        poll = min(2.0, max(0.05, deadline - time.monotonic()))
        try:
            path, error = results.get(timeout=poll)
        except queue.Empty:
            error = None
            if time.monotonic() < deadline:
                continue
        else:
            pending -= 1
            done += 1
            if isinstance(error, (HostBusy, RequestLimit)):
                errors.append(f"{path.name}: {error}")
                failed_path = path
                stopped = error
                break
            if error:
                failed_path = failed_path or path
                errors.append(error)
                consecutive_timeouts = consecutive_timeouts + 1 if categorize(error) == "timeout" else 0
            else:
                consecutive_timeouts = 0
            if done % 50 == 0 or done == len(files):
                print(f"Attempt {attempt}: {done}/{len(files)} checked, {len(errors)} failing, "
                      f"{time.monotonic() - started:.0f}s elapsed", flush=True)
        timeouts = sum(1 for item in errors if categorize(item) == "timeout")
        if timeouts > len(files) // 2 or consecutive_timeouts >= 12:
            print(f"MASS TIMEOUT mid-attempt: {timeouts} timeout failures of {done} checked "
                  f"({consecutive_timeouts} consecutive); the site is mid-deploy or stalling. "
                  f"Failing fast with {pending} checks abandoned.", flush=True)
            stop.set()
            stopped = "mass-timeout"
            break
        if time.monotonic() >= deadline:
            print(f"Internal budget exhausted mid-attempt: abandoning the remaining "
                  f"{pending} checks of attempt {attempt}.", flush=True)
            stop.set()
            stopped = "budget-exhausted"
            break
    stop.set()
    for _ in range(WORKERS):
        tasks.put(None)
    return errors, stopped, failed_path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="https://marsharbel.com")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument("--attempts", type=int, default=10)
    parser.add_argument("--interval", type=float, default=20)
    parser.add_argument("--socket-timeout", type=float, default=15,
                        help="per-socket-operation timeout in seconds (default 15); the worst "
                             "request tail is request-budget + one socket timeout")
    parser.add_argument("--request-budget", type=float, default=45,
                        help="total wall-time bound per file request in seconds (default 45); "
                             "with the 15s socket timeout the worst request tail is about 60s, "
                             "keeping the whole job under budget + 60s")
    parser.add_argument("--budget", type=float, default=660,
                        help="internal time budget in seconds (default 660, deliberately below "
                             "the workflow's 15-minute job timeout so the script names its own "
                             "failure signature instead of dying silently on cancellation)")
    args = parser.parse_args()
    if args.attempts < 1 or args.interval < 0 or args.budget <= 0 or args.request_budget <= 0 or args.socket_timeout <= 0:
        parser.error("attempts must be positive and interval/budget/request-budget/socket-timeout must be nonnegative/positive")
    root = args.root.resolve()
    if not (root / "index.html").is_file():
        parser.error("root must contain the website, including index.html")
    try:
        files = frontend_files(root)
    except (OSError, ValueError, KeyError) as error:
        parser.error(f"root must contain a valid locales/registry.json: {error}")
    ADDRESSING.prefer_ipv4 = False
    started = time.monotonic()
    deadline = started + args.budget
    last_errors = []
    attempts_run = 0
    stopped = None
    transport_passes = 0
    mass_timeouts = 0
    protections = 0
    homepage = root / "index.html"
    failed_path = None
    # Two complete passes (including store redirects) plus a small allowance
    # for probes and transport retries, even if --attempts is very large.
    requests = LiveRequests(args.base_url, 2 * (len(files) + 3) + 32)

    def retry_mass_timeout(attempt):
        """Back off after a mass timeout. False once retries, attempts or budget run out."""
        nonlocal mass_timeouts
        if mass_timeouts >= len(MASS_TIMEOUT_BACKOFFS) or attempt >= args.attempts:
            return False
        delay = MASS_TIMEOUT_BACKOFFS[mass_timeouts]
        if deadline - time.monotonic() <= delay:
            return False
        mass_timeouts += 1
        print(f"Mass-timeout retry {mass_timeouts}/{len(MASS_TIMEOUT_BACKOFFS)}: waiting "
              f"{delay:.0f}s, then sweeping every file again.", flush=True)
        time.sleep(delay)
        return True

    for attempt in range(1, args.attempts + 1):
        if attempt > 1 and time.monotonic() >= deadline:
            stopped = "budget-exhausted"
            break
        attempts_run = attempt
        nonce = time.time_ns()
        print(f"Attempt {attempt}/{args.attempts}: checking {len(files)} files "
              f"({time.monotonic() - started:.0f}s of {args.budget:.0f}s budget used)", flush=True)
        def check(path, stop, version=nonce):
            return verify_file(root, path, args.base_url, version, args.request_budget,
                               args.socket_timeout, stop_event=stop,
                               open_url=partial(requests.open, stop=stop))

        # A blocked homepage, stale release, or one persistently broken asset
        # must not cause another crawl. Only a fresh full pass can earn success.
        probes = [homepage]
        if failed_path and failed_path != homepage:
            probes.append(failed_path)
        for path in probes:
            once = verify_public_store if path == root / "store.html" else _verify_public_once
            try:
                outcome, detail = probe(partial(once, root, path, args.base_url, nonce,
                                                args.request_budget, args.socket_timeout, requests.open),
                                        deadline)
            except (HostBusy, RequestLimit) as error:
                stopped = error
                errors = [f"{path.name}: {error}"]
                break
            if outcome != "ready":
                print(f"Not launching {len(files)} requests: {path.name} has not verified.", flush=True)
                errors = [detail] if detail else []
                stopped = {"budget": "budget-exhausted", "down": "mass-timeout"}.get(outcome)
                break
        else:
            errors, stopped, failed_path = sweep(files, check, attempt, started, deadline)
        last_errors = errors
        if not errors and stopped is None:
            if root / "store.html" in files:
                print(f"Verified {len(files)} live frontend files match the checkout; "
                      "store.html also satisfies the public 301/301/200 route contract "
                      "and is indexable.", flush=True)
            else:
                print(f"Verified {len(files)} live frontend files match the checkout.", flush=True)
            return 0
        print(f"Attempt {attempt}/{args.attempts}: {len(errors)} files not verified", flush=True)
        for error in errors:
            print(f"  {error}", flush=True)
        if isinstance(stopped, RequestLimit):
            stopped = "request-limit"
            break
        if isinstance(stopped, HostBusy):
            if protections < len(PROTECTION_BACKOFFS) and attempt < args.attempts:
                delay = max(PROTECTION_BACKOFFS[protections], stopped.retry_after)
                if delay < deadline - time.monotonic():
                    protections += 1
                    print(f"Host protection: paused for {delay:.0f}s before a recovery probe.", flush=True)
                    time.sleep(delay)
                    stopped = None
                    continue
            stopped = "host-protection"
            break
        if stopped == "mass-timeout" and retry_mass_timeout(attempt):
            stopped = None
            continue
        if stopped is not None:
            break
        if attempt < args.attempts:
            delay, transport_wait = pass_delay(errors, transport_passes, args.interval)
            if transport_wait:
                transport_passes += 1
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                stopped = "budget-exhausted"
                break
            waited = min(delay, remaining)
            print(f"Waiting {waited:.0f}s before attempt {attempt + 1}"
                  f"{' (transport backoff)' if transport_wait else ''}.", flush=True)
            time.sleep(waited)
    if stopped is None:
        stopped = "persistent-mismatch"
    categories = {}
    for error in last_errors:
        kind = categorize(error)
        categories[kind] = categories.get(kind, 0) + 1
    print(f"SELF-DIAGNOSIS: {stopped} - {attempts_run} attempt(s) in "
          f"{time.monotonic() - started:.0f}s against {len(files)} files; "
          f"last attempt failures by category: "
          f"{json.dumps(categories, sort_keys=True) if categories else '{}'}.", flush=True)
    print("Deployment verification failed. Check Hostinger Git build output and cache.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
