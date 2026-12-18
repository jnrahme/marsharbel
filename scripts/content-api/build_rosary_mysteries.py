#!/usr/bin/env python3
"""Build content/rosary/mysteries.json from the 20 mystery books (content/books/<set>-*).

Deterministic: same books in, same bytes out. `--check` fails if the committed
file differs. Order comes from the shelf list in content/shelves.json.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SETS = ["joyful", "luminous", "sorrowful", "glorious"]


def load(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return json.load(f)


def build():
    shelf = next(s for s in load("content/shelves.json")["shelves"] if s["id"] == "mysteries")
    out = {s: [] for s in SETS}
    clips = load("media/rosary/manifest.json")["mysteries"]
    for bid in shelf["books"]:
        slug = bid[len("bk-"):]
        st = slug.split("-")[0]
        if st not in out:
            raise SystemExit(f"unknown mystery set for {bid}")
        book = load(f"content/books/{slug}/book.json")
        titles = {}
        for loc in book["locales"]:
            titles[loc] = load(f"content/books/{slug}/{loc}.json")["title"]
        cover = next(a for a in book["assets"] if a["id"] == book["cover"])
        key = f"{st}_{len(out[st]) + 1}"
        steps = [{"step": k, "path": v["path"], "durationSec": v["duration_sec"]}
                 for k, v in sorted(clips[key].items())]
        out[st].append({
            "id": bid, "set": st, "order": len(out[st]) + 1, "slug": slug,
            "pageUrl": book["pageUrl"], "image": "/" + cover["path"],
            "locales": book["locales"], "titles": titles,
            "audio": {"locale": "en", "totalSec": round(sum(x["durationSec"] for x in steps), 3), "steps": steps},
        })
    for s in SETS:
        if len(out[s]) != 5:
            raise SystemExit(f"{s}: expected 5 mysteries, got {len(out[s])}")
    return {"schema": 1, "sets": out}


if __name__ == "__main__":
    text = json.dumps(build(), ensure_ascii=False, indent=2) + "\n"
    path = os.path.join(ROOT, "content/rosary/mysteries.json")
    if "--check" in sys.argv:
        cur = open(path, encoding="utf-8").read() if os.path.exists(path) else ""
        if cur != text:
            sys.exit("content/rosary/mysteries.json is stale: run scripts/content-api/build_rosary_mysteries.py")
        print("mysteries.json up to date")
    else:
        open(path, "w", encoding="utf-8").write(text)
        print("wrote", path)
