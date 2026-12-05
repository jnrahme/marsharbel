#!/usr/bin/env python3
"""Fast static smoke: home, Saint of the Day and prayer pages (about 2 seconds).

Fails when a homepage in any publication locale has no Saint of the Day entry
for today (America/New_York), when the Saint pages are missing, or when the
core prayer pages lose their main landmark. Reads files only, no network.
"""
import re
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
HOMES = ["index.html"] + [f"{c}/index.html" for c in
         ("ar", "de", "es", "fr", "hi", "it", "pl", "pt", "ru", "th", "zh-Hans")]
SAINT_PAGES = ["saint-of-the-day.html", "ar/saint-of-the-day.html"]
PRAYER_PAGES = ["prayer-library.html", "ar/prayers.html",
                "ar/prayer-library.html", "daily-prayer.html"]

def main() -> int:
    today = datetime.now(ZoneInfo("America/New_York")).date().isoformat()
    errors = []
    for rel in HOMES:
        p = ROOT / rel
        if not p.is_file():
            errors.append(f"missing home {rel}")
            continue
        html = p.read_text(encoding="utf-8")
        if 'id="saint-of-the-day"' not in html:
            errors.append(f"{rel}: no saint-of-the-day section")
            continue
        dates = set(re.findall(r'data-saint-date="(\d{4}-\d{2}-\d{2})"', html))
        if today not in dates:
            errors.append(f"{rel}: no Saint entry for {today} (has {sorted(dates)[-1] if dates else 'none'})")
    for rel in SAINT_PAGES + PRAYER_PAGES:
        p = ROOT / rel
        if not p.is_file():
            errors.append(f"missing page {rel}")
        elif "<main" not in p.read_text(encoding="utf-8"):
            errors.append(f"{rel}: no <main> landmark")
    for e in errors:
        print("SMOKE FAIL:", e)
    if not errors:
        print(f"smoke ok: {len(HOMES)} homes have a Saint entry for {today}; saint and prayer pages present")
    return 1 if errors else 0

if __name__ == "__main__":
    sys.exit(main())
