#!/usr/bin/env python3
from __future__ import annotations

import glob
from html import unescape
import json
import posixpath
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://marsharbel.com"
DEFAULT_IMAGE = f"{SITE}/saint-charbel.jpg"
ART_COPY = json.loads((ROOT / "locales/en/art-copy.json").read_text(encoding="utf-8"))["copy"]
SPONSOR_COPY = json.loads((ROOT / "locales/en/sponsors-copy.json").read_text(encoding="utf-8"))["copy"]
# Text-led editorial pages whose social image is the established site image;
# an incidental archive photo is not the feature's social image.
TEXT_LED_PAGES = ("news.html", "saint-charbel-movie.html", "charbel-film-premiere.html", "saint-of-the-day.html")
# The featured picture of these pages is a live scene, not a hero <img>; src/pages names its still.
SCENE_PAGES = ("angel-prayers.html",)
# The site publishes under its own name; no personal or organizational credentials are claimed.
PUBLISHER = {"@type": "Organization", "name": "marsharbel.com", "url": f"{SITE}/"}
CHARBEL_ALIASES = ["Mar Charbel", "Saint Charbel Makhlouf", "Sharbel", "St Charbel", "Saint Sharbel", "Charbel Makhlouf"]

NOINDEX = {
    "account.html",
    "souvenirs.html",
    "shop.html",
    "submit-testimony.html",
    "testimony-review.html",
    "voice-lab.html",
    "shop-mockup.html",
    "rosary-source-text.html",
    "lucy-story.html",
    "george-story.html",
    "catherine-story.html",
    "nicholas-story.html",
    "estephan-nehme-story.html",
    "michael-story.html",
}

DESCRIPTIONS = {
    "angel-prayers.html": json.loads((ROOT / "locales/en/angel-prayers-copy.json").read_text(encoding="utf-8"))["copy"]["description"],
    "sponsors.html": SPONSOR_COPY["aiswarm.thanks"],
    "art/lebanese-saints.html": ART_COPY["originals.description"],
    "art.html": ART_COPY["description"],
    "store.html": json.loads((ROOT / "locales/en/store-copy.json").read_text(encoding="utf-8"))["copy"]["description"],
    'powerful-secret-prayers.html': "A small library of loved devotional prayers - a modern Marian prayer, traditional Lebanese mountain prayers, and Brazil's Rosary of Battle - each with its text, its source, and an honest label. No guarantees, no secret formulas.",
    'mary-who-goes-ahead-prayer.html': 'A modern devotional prayer asking Mary to walk ahead of you into what you cannot solve - every closed door, every fear - ending with the traditional Hail Mary. Full text, source credit, and an honest label.',
    'lebanese-mountain-prayers.html': 'Traditional Lebanese popular prayers from the mountain villages of Akoura, Tannourine, and Bsharri - confirmed lines in the original Arabic with labeled translations.',
    'terco-da-batalha.html': 'The Terço da Batalha, a modern popular Brazilian devotion prayed on a standard rosary - not the official Dominican Rosary. Portuguese text with labeled translations, step-by-step guide, source credit, and an honest label.',
    "sergius-bacchus-story.html": "Saints Sergius and Bacchus storybook for ages 6-12: nine illustrated pages about two Roman officers, a friendship, a hard choice, and the city that took a saint's name, with a family reflection.",
    "augustine-story.html": "Saint Augustine storybook for ages 6-12: ten illustrated pages about a boy from North Africa who searched for years, found God, and became the bishop of Hippo, with a family reflection.",
    "marina-story.html": "Saint Marina storybook for ages 6-12: ten illustrated pages from the Lebanese tradition of a girl who followed her father to a monastery, was blamed unfairly, and kept her faith, with a family reflection.",
    "maroun-story.html": "Saint Maroun storybook for ages 6-12: nine illustrated pages about a hermit on a Syrian hilltop, the people who climbed up to meet him, and the Maronite family that took his name, with a family reflection.",
    "travel.html": json.loads((ROOT / "locales/en/travel.json").read_text())["intro"],
    "saint-charbel-encyclopedia.html": "A guided index to everything about Saint Charbel: the story of his life, the Church's verdict, the healings and devotions, and the places in Lebanon, each with its own sourced page.",
    "magdalene-story.html": "Mary Magdalene storybook for ages 6-12: nine illustrated narrative pages from Galilee to the Easter garden, with flowing narration and a family reflection.",
    "jude-story.html": "Saint Jude storybook for ages 6-12: nine illustrated pages about a question at the Last Supper, with flowing narration and a family reflection.",
    "massabki-story.html": "Read the Massabki brothers’ story for ages 6-12 with a trusted adult: narrated pages about service, faith, remembrance, and choosing safety and peace.",
    "history.html": "The full story of Saint Charbel: Bekaa Kafra, 16 years in community, 23 as a hermit at Annaya, the tomb, and sainthood. Dated and sourced.",
    "story.html": "Read a child-friendly Saint Charbel storybook for ages 5-12 with simple language, faith lessons, and an engaging guided experience.",
    "miracles.html": "Explore Saint Charbel miracle records with clear distinction between formally recognized Church miracles and reported testimonies from Annaya.",
    "testimonies.html": json.loads((ROOT / "locales/en/testimonies.json").read_text())["description"],
    "gallery.html": "Browse a real image gallery of Saint Charbel devotion, sacred moments, and visual resources for prayer and reflection.",
    "become-like-charbel.html": "Follow practical Saint Charbel-inspired disciplines including prayer rhythms, silence habits, fasting, humility, and daily spiritual practices.",
    "rosary-visual-guide.html": "Pray the Rosary step by step with a visual Saint Charbel-inspired guide designed for focus, contemplation, and daily devotion.",
    "rosary-intro.html": "Start the Rosary with a clear beginner introduction: structure, prayers, mysteries, and practical guidance for daily Catholic devotion.",
    "rosary-prayer-coach.html": "Use the Rosary Prayer Coach for guided pacing, prayer text support, and an immersive Saint Charbel-centered Rosary routine.",
    "rosary-minibook.html": "Open the Rosary minibook for a compact, easy-to-follow prayer companion covering mysteries, prayers, and daily devotion tips.",
    "rosary-source-text.html": "This page moved to the Rosary Prayer Coach. Use the updated guide for the latest Rosary prayer text and structure.",
    "saint-charbel-prayers.html": "Pray with a curated collection of Saint Charbel prayers, including intercession prayers, daily devotion formulas, and Catholic prayer texts.",
    "voice-testimony.html": "Saint Charbel's recorded voice: listen to the recording, read the Arabic transcript and the English transcript, and follow the full capture with its times.",
    "submit-testimony.html": "Submit your Saint Charbel testimony for moderation and publication to encourage others through authentic stories of faith and intercession.",
    "mystery-meditation.html": "Meditate on Rosary mysteries with guided Saint Charbel prayer prompts, reflective pacing, and audio-assisted contemplation.",
    "shop.html": "Explore Saint Charbel shop offerings and devotional product concepts inspired by prayer, faith, and Catholic spiritual life.",
    "shop-mockup.html": "Preview Saint Charbel shop mockup layouts and design concepts for devotional product presentation.",
    "voice-lab.html": "Test and review Saint Charbel voice and narration tools used for guided prayer and testimony experiences.",
    "index.html": "Discover Saint Charbel’s life, explore miracle reports and testimonies, and find prayers, a nine-day novena, and guided Rosary resources.",
}

CANONICAL_OVERRIDE = {
    "rosary-source-text.html": f"{SITE}/rosary-prayer-coach",
}

TITLE_OVERRIDE = {
    "travel.html": json.loads((ROOT / "locales/en/travel.json").read_text())["title"],
    "saint-charbel-encyclopedia.html": 'Saint Charbel Encyclopedia: Life, Miracles, Places and Devotion',
    "index.html": "Saint Charbel | History, Miracles, Testimonies & Rosary",
    "history.html": "Saint Charbel Makhlouf: Full Life, Timeline and Canonization (1828-1977)",
    "story.html": "Saint Charbel Story for Kids | Catholic Storybook",
    "miracles.html": "Saint Charbel Miracles | Verified Reports & Testimonies",
    "testimonies.html": json.loads((ROOT / "locales/en/testimonies.json").read_text())["title"],
    "gallery.html": "Saint Charbel Gallery | Devotional Images",
    "become-like-charbel.html": "How to Live Like Saint Charbel | Daily Spiritual Rule",
    "rosary-visual-guide.html": "How to Pray the Rosary | Visual Guide with Saint Charbel",
    "rosary-intro.html": "Rosary for Beginners | Saint Charbel Intro Guide",
    "rosary-prayer-coach.html": "Rosary Prayer Coach | Guided Catholic Prayer",
    "rosary-minibook.html": "Rosary Mini Book | Quick Prayer Companion",
    "saint-charbel-prayers.html": "Saint Charbel Prayers | Catholic Prayer Collection",
    "voice-testimony.html": "Saint Charbel's Recorded Voice | Sacred Testimony",
    "submit-testimony.html": "Submit Testimony | Saint Charbel Intercession Stories",
    "mystery-meditation.html": "Rosary Mystery Meditation | Guided Saint Charbel Prayer",
}


# Breadcrumb trails mirror the primary navigation (partials/primary-navigation.html):
# Home > section > page. Each entry is (label, file) for the section and page.
SECTIONS = {
    "art": (ART_COPY["crumb"], "art.html"),
    "story": ("Story", "story.html"),
    "legacy": ("Legacy", "saint-charbel-encyclopedia.html"),
    "miracles": ("Miracles", "miracles/index.html"),
    "prayer": ("Prayer", "prayer-library.html"),
    "rosary": ("Rosary Guide", "rosary-visual-guide.html"),
}

BREADCRUMBS = {
    "art.html": (None, ART_COPY["crumb"]),
    "art/lebanese-saints.html": ("art", ART_COPY["originals.crumb"]),
    "story.html": (None, "Story for Children"),
    "history.html": ("legacy", "Full History"),
    "saint-charbel-encyclopedia.html": (None, "Saint Charbel Encyclopedia"),
    "miracles/index.html": (None, "Miracles"),
    "miracles/eucharistic/index.html": ("miracles", "Eucharistic Miracles"),
    "miracles/eucharistic/lanciano.html": ("miracles", "Eucharistic Miracle of Lanciano"),
    "miracles/eucharistic/bolsena-orvieto.html": ("miracles", "Eucharistic Miracle of Bolsena and Orvieto"),
    "miracles/eucharistic/siena.html": ("miracles", "Eucharistic Miracle of Siena"),
    "miracles/eucharistic/santarem.html": ("miracles", "Eucharistic Miracle of Santarem"),
    "miracles/eucharistic/sokolka.html": ("miracles", "Eucharistic Miracle of Sokolka"),
    "miracles/eucharistic/legnica.html": ("miracles", "Eucharistic Event of Legnica"),
    "miracles/eucharistic/ludbreg.html": ("miracles", "Eucharistic Tradition of Ludbreg"),
    "miracles/eucharistic/amsterdam.html": ("miracles", "Eucharistic Tradition of Amsterdam"),
    "miracles/eucharistic/ivorra.html": ("miracles", "Eucharistic Tradition of Ivorra"),
    "miracles/eucharistic/faverney.html": ("miracles", "Eucharistic Event of Faverney"),

    "news.html": (None, "News"),
    "testimonies.html": ("miracles", "Letters"),
    "voice-testimony.html": ("miracles", "Voice Testimony"),
    "prayer-library.html": (None, "Prayer Library"),
    'powerful-secret-prayers.html': ("prayer", 'Powerful Secret Prayers'),
    'mary-who-goes-ahead-prayer.html': ("prayer", 'Mary Who Goes Ahead'),
    'lebanese-mountain-prayers.html': ("prayer", 'Prayers from the Lebanese Mountains'),
    'terco-da-batalha.html': ("prayer", 'Terço da Batalha (Rosary of Battle)'),
    "angel-prayers.html": ("prayer", "Praying with the Angels"),
    "saint-charbel-prayers.html": ("prayer", "Saint Charbel Prayers"),
    "saint-charbel-novena.html": ("prayer", "Saint Charbel Novena"),
    "saint-charbel-chaplet.html": ("prayer", "Saint Charbel Chaplet"),
    "litany-of-saint-charbel.html": ("prayer", "Litany of Saint Charbel"),
    "saint-charbel-feast-day.html": ("prayer", "Feast Day"),
    "rosary-visual-guide.html": ("prayer", "Rosary Guide"),
    "rosary-minibook.html": ("prayer", "Rosary Minibook"),
    "mystery-meditation.html": ("prayer", "Mystery Meditation"),
    "become-like-charbel.html": ("prayer", "Become Like Him"),
    "rosary-intro.html": ("rosary", "Rosary for Beginners"),
    "rosary-prayer-coach.html": ("rosary", "Rosary Prayer Coach"),
    "gallery.html": ("legacy", "Gallery"),
    "visit-annaya.html": (None, "Visiting Annaya"),
    "22nd-of-the-month.html": (None, "The 22nd of the Month"),
    # Keep the short trail names; the longer search H1s do not belong in breadcrumbs.
    "stories.html": (None, "Saint Storybooks"),
    "daily-prayer.html": (None, "Begin Every Morning in Prayer"),
    "privacy-policy.html": (None, "Privacy Policy"),
    "terms-of-service.html": (None, "Terms of Service"),
    "accessibility.html": (None, "Accessibility Statement"),
    "sponsors.html": (None, SPONSOR_COPY["heading"]),
    "store.html": (None, "Store"),
}


def mystery_name(title: str) -> str:
    """Mystery name from a page title, e.g. "Third Glorious Mystery - The Descent of the Holy Spirit".
    Titles put the mystery first and the brand last so search results
    truncate the brand, not the mystery."""
    return title.removeprefix("Saint Charbel | ").removesuffix(" | Saint Charbel").strip()


def heading_label(path: Path, title: str) -> str:
    """Use the visible H1 as a new page's breadcrumb label, not a guessed slug."""
    html = path.read_text(encoding="utf-8")
    heading = re.search(r"<h1\b[^>]*>(.*?)</h1>", html, re.I | re.S)
    if heading:
        text = " ".join(unescape(re.sub(r"<[^>]+>", "", heading[1])).split())
        if text:
            return text[:110]
    return title.split(" | ")[0][:110]


def breadcrumb_for(path: Path, title: str) -> dict | None:
    """BreadcrumbList for a managed indexable English page.

    The explicit map follows primary navigation; new editorial pages get a
    safe Home > Page trail instead of requiring hand-authored JSON-LD.
    """
    rel = path.relative_to(ROOT).as_posix()
    travel_config=ROOT/'locales/travel-routes.json'
    if travel_config.exists():
        travel=json.loads(travel_config.read_text())
        route='/'+rel.removesuffix('.html')
        if route in travel['destinations']:
            return {'@type':'BreadcrumbList','itemListElement':[
                {'@type':'ListItem','position':1,'name':'Home','item':SITE+'/'},
                {'@type':'ListItem','position':2,'name':'Travel','item':SITE+travel['hub']},
                {'@type':'ListItem','position':3,'name':heading_label(path,title),'item':path_to_url(path)}]}
    if rel.startswith("store/"):
        return {'@type':'BreadcrumbList','itemListElement':[
            {'@type':'ListItem','position':1,'name':'Home','item':SITE+'/'},
            {'@type':'ListItem','position':2,'name':'Store','item':SITE+'/store'},
            {'@type':'ListItem','position':3,'name':heading_label(path,title),'item':path_to_url(path)}]}
    if rel.startswith("mysteries/"):
        section, label = "rosary", mystery_name(title).split(" - ")[0]
    elif rel in BREADCRUMBS:
        section, label = BREADCRUMBS[rel]
    elif rel == "index.html":
        return None
    elif rel.startswith("saint-charbel-prayer-for-"):
        section = "prayer"
        label = heading_label(path, title)
    elif rel.endswith(".html") and "/" not in rel:
        section = None
        label = heading_label(path, title)
    else:
        return None
    trail = [("Home", f"{SITE}/")]
    if section:
        name, file = SECTIONS[section]
        trail.append((name, path_to_url(ROOT / file)))
    trail.append((label, path_to_url(path)))
    return {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": index, "name": name, "item": url}
            for index, (name, url) in enumerate(trail, start=1)
        ],
    }


def escape(value: str, quote: bool = True, escape_amp: bool = False) -> str:
    """Minimal HTML escaping that keeps authored text stable across runs.

    A bare "&" followed by a space and a straight apostrophe inside a
    double-quoted attribute are valid HTML, so only ambiguous ampersands,
    angle brackets and double quotes are encoded.

    With escape_amp, every ampersand is encoded instead. That matches
    pages whose head build-pages already escaped from a copy value
    (the served head already carries an encoded ampersand), so the
    generator stays idempotent there without changing hardcoded
    titles that keep a bare ampersand.
    """
    if escape_amp:
        value = value.replace("&", "&amp;")
    else:
        value = re.sub(r"&(?=[A-Za-z#])", "&amp;", value)
    value = value.replace("<", "&lt;").replace(">", "&gt;")
    return value.replace('"', "&quot;") if quote else value


def path_to_url(path: Path) -> str:
    if path.name in CANONICAL_OVERRIDE:
        return CANONICAL_OVERRIDE[path.name]
    rel = path.relative_to(ROOT).as_posix()
    if rel == "index.html":
        return f"{SITE}/"
    if rel == "miracles/index.html":
        return f"{SITE}/miracles/"
    if rel == "miracles/eucharistic/index.html":
        return f"{SITE}/miracles/eucharistic/"
    if rel.endswith(".html"):
        rel = rel[:-5]
    return f"{SITE}/{rel}"


def page_title(html: str, fallback: str) -> str:
    m = re.search(r"<title>(.*?)</title>", html, re.I | re.S)
    if m:
        return " ".join(m.group(1).split())
    return fallback


def description_for(path: Path, title: str) -> str:
    rel = path.relative_to(ROOT).as_posix()
    name = path.name
    if rel == 'miracles/index.html':
        return DESCRIPTIONS['miracles.html']
    if rel.startswith("mysteries/"):
        pretty = mystery_name(title)
        return trim_description(
            f"Pray the {pretty} with guided Saint Charbel Rosary meditation, Scripture reflection, and step-by-step devotion."
        )
    if name in DESCRIPTIONS:
        return DESCRIPTIONS[name]
    base = title.replace("Saint Charbel |", "").strip()
    return trim_description(
        f"Discover {base} on marsharbel.com with trusted Saint Charbel resources for prayer, history, testimonies, and Catholic devotion."
    )


def trim_description(text: str, max_len: int = 160) -> str:
    cleaned = " ".join(text.split())
    if len(cleaned) <= max_len:
        return cleaned
    clipped = cleaned[: max_len - 1].rsplit(" ", 1)[0]
    return clipped + "…"


HERO_IMAGE = re.compile(r'<figure class="hero-figure">\s*<img\b[^>]*\bsrc="([^"]+)"', re.I)


def hero_image(path: Path, html: str) -> str | None:
    """Absolute URL of an article page's featured (hero) image, if it has one."""
    match = HERO_IMAGE.search(html)
    if not match or match[1].startswith(("http:", "https:", "data:")):
        return None
    page_dir = path.parent.relative_to(ROOT).as_posix()
    target = posixpath.normpath(posixpath.join(page_dir, match[1]))  # no symlink resolution
    return f"{SITE}/{target}"


def composed_social_image(path: Path) -> str | None:
    """og:image declared by src/pages via {{> head-social}}, the page builder's image.

    build-pages.mjs writes that argument into the served head. The SEO pass
    used to replace it with the hero <img> whenever the figure class matched,
    so the two freshness checks could not both be clean: rebuilding pages
    moved the URL one way and update_file moved it back (Christmas Week
    1200x630 vs the 1600x900 hero, December 2026). The authored argument is
    the shared value.
    """
    try:
        rel = path.relative_to(ROOT)
    except ValueError:
        return None
    source = ROOT / 'src/pages' / rel
    if not source.is_file():
        return None
    text = source.read_text(encoding='utf-8')

    def replace_copy(match: re.Match) -> str:
        name, key = match.group(1), match.group(2)
        copy = json.loads((ROOT / f'locales/en/{name}-copy.json').read_text(encoding='utf-8'))
        value = str(copy.get('copy', copy)[key])  # The home catalog has no 'copy' level.
        return value.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')

    text = re.sub(r'\{\{copy ([a-z0-9-]+) ([a-zA-Z0-9.-]+)\}\}', replace_copy, text)
    found = re.search(r'\{\{> head-social((?: "(?:[^"\\]|\\.)*")*)\}\}', text)
    if not found:
        return None
    args = re.findall(r'"((?:[^"\\]|\\.)*)"', found.group(1))
    if len(args) < 5 or not args[4]:
        return None
    return unescape(args[4])


def og_image_for(path: Path, html: str = "") -> str:
    authored = composed_social_image(path)
    if authored:
        return authored
    if path.relative_to(ROOT).as_posix().startswith("store/"):
        return f"{SITE}/media/store/shots/{path.stem}.webp"
    if path.relative_to(ROOT).as_posix() in TEXT_LED_PAGES:
        return DEFAULT_IMAGE
    # pio-story.html renders its cover via storybook.js (no static hero <img>),
    # so pin the storybook cover instead of falling back to the default.
    if path.name == "augustine-story.html":
        return f"{SITE}/media/storybook-augustine/images/page-01.webp"
    if path.name == "marina-story.html":
        return f"{SITE}/media/storybook-marina/images/page-01.webp"
    if path.name == "maroun-story.html":
        return f"{SITE}/media/storybook-maroun/images/page-01.webp"
    if path.name == "sergius-bacchus-story.html":
        return f"{SITE}/media/storybook-sergius-bacchus/images/page-01.webp"
    if path.name == "magdalene-story.html":
        return f"{SITE}/media/storybook-magdalene/images/page-01.webp"
    if path.name == "jude-story.html":
        return f"{SITE}/media/storybook-jude/images/page-01.webp"
    if path.name == "mother-teresa-story.html":
        return f"{SITE}/media/storybook-teresa/images/page-01.webp"
    if path.name == "rafqa-story.html":
        return f"{SITE}/media/storybook-rafqa/images/page-01.webp"
    if path.name == "charbel-story-v2.html":
        return f"{SITE}/media/storybook-charbel-v2/images/page-01.webp"
    if path.name == "hardini-story.html":
        return f"{SITE}/media/storybook-hardini/images/page-01.webp"
    if path.name == "pio-story.html":
        return f"{SITE}/media/storybook-pio/images/page-01.webp"
    if path.name == "jpii-story.html":
        return f"{SITE}/media/storybook-jpii/images/page-01.webp"
    if path.name == "veronica-giuliani-story.html":
        return f"{SITE}/media/storybook-veronica/images/page-01.webp"
    if path.name == "gallery.html":
        return f"{SITE}/gallery/charbel-window-og-1200x630.jpg"
    if path.name == "stories.html":
        return f"{SITE}/media/storybook/images/event-01.webp"
    if path.name == "glorious-ascension.html":
        return f"{SITE}/media/mysteries/g2.webp"
    if path.name == "glorious-assumption.html":
        return f"{SITE}/media/mysteries/g4.webp"
    if path.name == "glorious-coronation.html":
        return f"{SITE}/media/mysteries/g5.webp"
    if path.name == "glorious-pentecost.html":
        return f"{SITE}/media/mysteries/g3.webp"
    if path.name == "glorious-resurrection.html":
        return f"{SITE}/media/mysteries/g1.webp"
    if path.name == "joyful-annunciation.html":
        return f"{SITE}/media/mysteries/j1.webp"
    if path.name == "joyful-finding-temple.html":
        return f"{SITE}/media/mysteries/j5.webp"
    if path.name == "joyful-nativity.html":
        return f"{SITE}/media/mysteries/j3.webp"
    if path.name == "joyful-presentation.html":
        return f"{SITE}/media/mysteries/j4.webp"
    if path.name == "joyful-visitation.html":
        return f"{SITE}/media/mysteries/j2.webp"
    if path.name == "luminous-baptism.html":
        return f"{SITE}/media/mysteries/l1.webp"
    if path.name == "luminous-cana.html":
        return f"{SITE}/media/mysteries/l2.webp"
    if path.name == "luminous-eucharist.html":
        return f"{SITE}/media/mysteries/l5.webp"
    if path.name == "luminous-proclamation.html":
        return f"{SITE}/media/mysteries/l3.webp"
    if path.name == "luminous-transfiguration.html":
        return f"{SITE}/media/mysteries/l4.webp"
    if path.name == "sorrowful-agony-garden.html":
        return f"{SITE}/media/mysteries/s1.webp"
    if path.name == "sorrowful-carrying-cross.html":
        return f"{SITE}/media/mysteries/s4.webp"
    if path.name == "sorrowful-crowning-thorns.html":
        return f"{SITE}/media/mysteries/s3.webp"
    if path.name == "sorrowful-crucifixion.html":
        return f"{SITE}/media/mysteries/s5.webp"
    if path.name == "sorrowful-scourging.html":
        return f"{SITE}/media/mysteries/s2.webp"
    if path.name == "saint-charbel.html":  # Commons hero crop, 1200x630 (Dec 5 packet 8ed0f51, PR #1159)
        return f"{SITE}/media/saint-charbel/annaya-church-monastery-og.jpg"
    return hero_image(path, html) or DEFAULT_IMAGE


def first_published(path: Path, html: str) -> str | None:
    """Date the page first appeared (stable once set).

    A datePublished already in the page always wins: squash merges re-add the file
    on the merge day, so the git add date drifts later than the real first date and
    would rewrite published pages. Git history only seeds pages that have no value yet
    (needs full history; shallow checkouts return None)."""
    existing = re.search(r'"datePublished":\s*"([0-9-]+)"', html)
    if existing:
        return existing[1]
    try:
        shallow = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--is-shallow-repository"],
                                 capture_output=True, text=True, check=True).stdout.strip()
        if shallow == "false":
            dates = subprocess.run(["git", "-C", str(ROOT), "log", "--diff-filter=A", "--follow", "--format=%as", "--",
                                    path.relative_to(ROOT).as_posix()], capture_output=True, text=True, check=True).stdout.split()
            if dates:
                return dates[-1]
    except (OSError, subprocess.CalledProcessError, ValueError):
        pass
    return None


def article_schema(path: Path, html: str) -> dict | None:
    """Article entity for pages with a featured hero image (news/feature pages)."""
    # Only substitute the authored social image when a hero image would have
    # been written. Pages with no hero-figure stay untouched; forcing the
    # social image there invents an Article block (testimonies.html).
    hero = hero_image(path, html)
    authored = composed_social_image(path)
    if path.relative_to(ROOT).as_posix() in TEXT_LED_PAGES:
        image = authored or DEFAULT_IMAGE
    elif hero or path.relative_to(ROOT).as_posix() in SCENE_PAGES:
        image = authored or hero
    else:
        image = None
    heading = re.search(r"<h1\b[^>]*>(.*?)</h1>", html, re.I | re.S)
    if not image or not heading:
        return None
    headline = " ".join(unescape(re.sub(r"<[^>]+>", "", heading[1])).split())
    article = {"@type": "Article", "headline": headline[:110], "image": [image],
               "author": PUBLISHER, "publisher": PUBLISHER}
    published = first_published(path, html)
    if published:
        article["datePublished"] = published
    return article


def clean_text(fragment: str) -> str:
    """Visible text of an HTML fragment, entities resolved, whitespace collapsed."""
    return " ".join(unescape(re.sub(r"<[^>]+>", "", fragment)).split())


def faq_pairs(html: str) -> list[tuple[str, str]]:
    """Question/answer pairs from a page's Frequently Asked Questions section."""
    section = re.search(
        r'<section class="section">\s*<h2[^>]*>\s*(?:Frequently Asked Questions|Common Questions)[^<]*</h2>([\s\S]*?)</section>',
        html, re.I)
    if not section:
        return []
    pairs = []
    for match in re.finditer(r"<h3>([\s\S]*?)</h3>\s*<p>([\s\S]*?)</p>", section[1], re.I):
        question, answer = clean_text(match[1]), clean_text(match[2])
        if question and answer:
            pairs.append((question, answer))
    # Second authored format: bold-led paragraphs ("<strong>Question?</strong> answer").
    if not pairs:
        for match in re.finditer(r"<p><strong>([^<]*\?)</strong>\s*([\s\S]*?)</p>", section[1], re.I):
            question, answer = clean_text(match[1]), clean_text(match[2])
            if question and answer:
                pairs.append((question, answer))
    return pairs


def faq_schema(html: str) -> dict | None:
    """FAQPage entity for pages with an FAQ section and no FAQPage block yet.

    An existing FAQPage block (authored or previously generated) always wins:
    the generator never duplicates or rewrites it."""
    if re.search(r'"@type"\s*:\s*"FAQPage"', html):
        return None
    pairs = faq_pairs(html)
    if not pairs:
        return None
    return {"@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": question,
         "acceptedAnswer": {"@type": "Answer", "text": answer}}
        for question, answer in pairs]}


def places_stems() -> set[str]:
    """Pages in the nav's Places dropdown - the places cluster, owned by the partial."""
    partial = (ROOT / "partials" / "primary-navigation.html").read_text(encoding="utf-8")
    group = re.search(r'href="\./visit-annaya"[^>]*>Travel<[\s\S]*?<div class="nav-sub">([\s\S]*?)</div>', partial)
    if not group:
        return set()
    return set(re.findall(r'href="\./([^"]+)"', group[1]))


def tourist_schema(path: Path, html: str, url: str, title: str, description: str, image: str) -> dict | None:
    """TouristAttraction entity for pages in the Places dropdown (the places cluster).

    Skips pages that already carry a TouristAttraction block."""
    if path.parent != ROOT or path.stem not in places_stems():
        return None
    if re.search(r'"@type"\s*:\s*"TouristAttraction"', html):
        return None
    attraction = {"@type": "TouristAttraction", "name": title, "description": description,
                  "url": url, "containedInPlace": {"@type": "Country", "name": "Lebanon"}}
    if image:
        attraction["image"] = image
    return attraction


SAINT_STEMS = {
    "st-estephan-nehme",
    "st-spyridon",
    "st-lucy",
    "st-anthony-of-padua",
    "st-augustine-of-hippo",
    "st-francis-of-assisi",
    "st-john-chrysostom",
    "st-john-paul-ii",
    "st-maroun",
    "st-nimatullah",
    "st-padre-pio",
    "st-rafqa",
    "st-sarkis-bakhos",
    "st-teresa-of-calcutta",
    "history",
}


def person_schema(path: Path, html: str, url: str, title: str, description: str) -> dict | None:
    """Person entity for the saint profile pages and the Charbel biography.

    Name comes from the page's visible H1 so schema always matches on-page
    text. Skips pages that already carry a Person block."""
    if path.parent != ROOT or path.stem not in SAINT_STEMS:
        return None
    if re.search(r'"@type"\s*:\s*"Person"', html):
        return None
    heading = re.search(r"<h1\b[^>]*>(.*?)</h1>", html, re.I | re.S)
    name = clean_text(heading[1]) if heading else title
    if not name:
        return None
    person = {"@type": "Person", "name": name, "description": description, "url": url}
    if path.stem == "history":
        # Day of birth is not documented in an authenticated record: year only.
        person["name"] = "Saint Charbel Makhlouf"
        person["alternateName"] = CHARBEL_ALIASES
        person["birthDate"] = "1828"
        person["deathDate"] = "1898-12-24"
        person["sameAs"] = ["https://en.wikipedia.org/wiki/Charbel_Makhlouf", "https://www.causesanti.va/it/celebrazioni/canonizzazioni/1977/10/09.html"]
    return person


def robots_for(path: Path) -> str:
    # QR-only candle pages own their metadata and never enter discovery.
    if path.parent.name == "light":
        return "noindex,nofollow"
    return "noindex,follow,max-image-preview:large" if path.name in NOINDEX else "index,follow,max-image-preview:large"


def strip_old_seo(html: str) -> str:
    patterns = [
        r"\n\s*<meta\s+name=\"description\"[^>]*>",
        r"\n\s*<meta\s+name=\"robots\"[^>]*>",
        r"\n\s*<link\s+rel=\"canonical\"[^>]*>",
        r"\n\s*<meta\s+property=\"og:type\"[^>]*>",
        r"\n\s*<meta\s+property=\"og:site_name\"[^>]*>",
        r"\n\s*<meta\s+property=\"og:title\"[^>]*>",
        r"\n\s*<meta\s+property=\"og:description\"[^>]*>",
        r"\n\s*<meta\s+property=\"og:url\"[^>]*>",
        r"\n\s*<meta\s+property=\"og:image\"[^>]*>",
        r"\n\s*<meta\s+name=\"twitter:card\"[^>]*>",
        r"\n\s*<meta\s+name=\"twitter:title\"[^>]*>",
        r"\n\s*<meta\s+name=\"twitter:description\"[^>]*>",
        r"\n\s*<meta\s+name=\"twitter:image\"[^>]*>",
    ]
    for p in patterns:
        html = re.sub(p, "", html, flags=re.I)

    # Remove only standalone generated WebPage blocks. Preserve authored graphs,
    # WebSite, BreadcrumbList, and other structured data.
    def remove_webpage(match):
        try:
            data = json.loads(match.group(1))
        except ValueError:
            return match.group(0)
        return "" if isinstance(data, dict) and data.get("@type") == "WebPage" else match.group(0)

    html = re.sub(r'\n\s*<script type="application/ld\+json">([\s\S]*?)</script>', remove_webpage, html, flags=re.I)
    return html


def parse_jsonld(block: str) -> dict | None:
    try:
        return json.loads(block)
    except ValueError:
        return None


def authored_webpage_fields(html: str) -> dict:
    """Keys an author added to the standalone WebPage block (e.g. dateModified)."""
    for block in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html, flags=re.I):
        try:
            data = json.loads(block)
        except ValueError:
            continue
        if isinstance(data, dict) and data.get("@type") == "WebPage":
            generated = {"@context", "@type", "name", "description", "url", "isPartOf", "breadcrumb", "mainEntity"}
            return {key: value for key, value in data.items() if key not in generated}
    return {}


def build_meta_block(url: str, title: str, description: str, robots: str, image: str, include_schema: bool = True,
                     breadcrumb: dict | None = None, extra: dict | None = None, article: dict | None = None,
                     standalone: list[dict] | None = None, escape_amp: bool = False) -> str:
    webpage_schema = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": escape(title, escape_amp=escape_amp),
        "description": escape(description, escape_amp=escape_amp),
        "url": url,
        "isPartOf": {"@type": "WebSite", "name": "Saint Charbel",
                     "alternateName": CHARBEL_ALIASES,
                     "url": f"{SITE}/"},
    }
    if "noindex" not in robots:
        webpage_schema["isPartOf"]["publisher"] = PUBLISHER
    webpage_schema.update(extra or {})
    if breadcrumb:
        webpage_schema["breadcrumb"] = breadcrumb
    if article and "noindex" not in robots:
        webpage_schema["mainEntity"] = article
    schema = json.dumps(webpage_schema, ensure_ascii=True, indent=2)
    url, title, description, robots, image = (escape(value, quote=True, escape_amp=escape_amp) for value in (url, title, description, robots, image))
    return (
        f"\n  <meta name=\"description\" content=\"{description}\" />"
        f"\n  <meta name=\"robots\" content=\"{robots}\" />"
        f"\n  <link rel=\"canonical\" href=\"{url}\" />"
        f"\n  <meta property=\"og:type\" content=\"{'article' if article else 'website'}\" />"
        f"\n  <meta property=\"og:site_name\" content=\"Saint Charbel\" />"
        f"\n  <meta property=\"og:title\" content=\"{title}\" />"
        f"\n  <meta property=\"og:description\" content=\"{description}\" />"
        f"\n  <meta property=\"og:url\" content=\"{url}\" />"
        f"\n  <meta property=\"og:image\" content=\"{image}\" />"
        f"\n  <meta name=\"twitter:card\" content=\"summary_large_image\" />"
        f"\n  <meta name=\"twitter:title\" content=\"{title}\" />"
        f"\n  <meta name=\"twitter:description\" content=\"{description}\" />"
        f"\n  <meta name=\"twitter:image\" content=\"{image}\" />"
        + (f"\n  <script type=\"application/ld+json\">\n{schema}\n  </script>" if include_schema else "")
        + "".join(
            f"\n  <script type=\"application/ld+json\">\n{json.dumps({'@context': 'https://schema.org', **block}, ensure_ascii=True, indent=2)}\n  </script>"
            for block in (standalone or []))
    )


def update_file(path: Path) -> bool:
    html = path.read_text(encoding="utf-8")
    # Localized editorial pages own their metadata and schema.
    if "Generated by npm run i18n:build" in html or any(
        f'data-authored-mirror="{name}"' in html
        for name in ('prayers', 'qadisha', 'qannoubine-monastery', 'qozhaya-monastery')
    ):
        return False
    if "<head>" not in html:
        return False
    # Pages without a canonical link (account, prelaunch souvenirs, verification
    # tokens) own their head; the generator never managed them.
    if 'rel="canonical"' not in html:
        return False

    # Authored titles win; overrides only fill pages that have no title yet.
    existing_title = re.search(r"<title>(.*?)</title>", html, re.I | re.S)
    existing_description = re.search(r'<meta name="description" content="([^"]*)"', html)
    AMP = "&amp;"
    escape_amp = bool((existing_title and AMP in existing_title[1]) or (existing_description and AMP in existing_description[1]))
    title = unescape(page_title(html, "Saint Charbel")) if existing_title and existing_title[1].strip() \
        else TITLE_OVERRIDE.get(path.name, "Saint Charbel")
    html = re.sub(r"<title>.*?</title>", lambda _: f"<title>{escape(title, escape_amp=escape_amp)}</title>", html, count=1, flags=re.I | re.S)
    description = unescape(existing_description[1]) if existing_description else description_for(path, title)
    url = path_to_url(path)
    existing_robots = re.search(r'<meta name="robots" content="([^"]*)"', html)
    robots = existing_robots[1] if existing_robots and "noindex" in existing_robots[1] else robots_for(path)
    image = og_image_for(path, html)

    html2 = strip_old_seo(html)
    has_graph_page = bool(re.search(r'"@graph"[\s\S]*?"@type"\s*:\s*"WebPage"', html2))
    # A hand-authored Article (e.g. a miracle report) may already own its
    # breadcrumb; never add a competing trail to the generated WebPage.
    authored_breadcrumb = any(
        isinstance(data, dict) and "breadcrumb" in data
        for block in re.findall(r'<script type="application/ld\+json">([\s\S]*?)</script>', html2, flags=re.I)
        for data in [parse_jsonld(block)]
    )
    breadcrumb = breadcrumb_for(path, title) if "noindex" not in robots and not authored_breadcrumb else None
    standalone = []
    if not has_graph_page and "noindex" not in robots:
        for block in (faq_schema(html2), tourist_schema(path, html, url, title, description, image),
                      person_schema(path, html, url, title, description)):
            if block:
                standalone.append(block)
    meta_block = build_meta_block(url=url, title=title, description=description, robots=robots, image=image,
                                  include_schema=not has_graph_page, breadcrumb=breadcrumb,
                                  extra=authored_webpage_fields(html), article=article_schema(path, html),
                                  standalone=standalone, escape_amp=escape_amp)

    html3, count = re.subn(r"(<title>.*?</title>)", lambda match: match[1] + meta_block, html2, count=1, flags=re.I | re.S)
    if count == 0:
        return False

    if html3 != html:
        path.write_text(html3, encoding="utf-8")
        return True
    return False


def main() -> None:
    files = [Path(p) for p in glob.glob(str(ROOT / "*.html"))]
    files += ROOT.glob("art/*.html")
    files += ROOT.glob("store/*.html")
    files += [Path(p) for p in glob.glob(str(ROOT / "mysteries" / "*.html"))]
    files += [ROOT / "miracles" / "index.html"]

    changed = 0
    for path in sorted(files):
        if update_file(path):
            changed += 1

    print(f"Updated SEO tags in {changed} files")


if __name__ == "__main__":
    main()
