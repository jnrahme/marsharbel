#!/usr/bin/env python3
"""Guards G1 and G3 for the Vigil visual layer and the menu (docs/specs/vigil-visual-revamp.md).

check     Fail if anything except the agreed files differs from the baseline commit, if nav.js carries any
          change besides the loader block and the marked menu parts, or if a color outside the site palette is used.
rollback  Print or write nav.js without the loader. Refuses when the reference is damaged or nav.js has other edits.
Standard library only, and it never edits a baseline to get a pass.
"""
import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

# The last live version. VIGIL_BASELINE names another commit that was agreed before this design goes live, such as the one with the new page order.
BASELINE = os.environ.get('VIGIL_BASELINE') or 'e2b399b9fdd0aa479997e866ef707e99d048e203'
# The menu adds five words to each language. Every message that was there must still be there, unchanged.
MENU_WORDS = {'navigation.menu', 'navigation.closeMenu', 'navigation.novena', 'navigation.beginNovena', 'navigation.languageShort'}
CATALOGS = {f'locales/{code}/common.json' for code in ('en', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans')}
# Tests that press the header like a visitor. They changed only where the menu is now opened first.
MENU_TESTS = {f'tests/{name}.spec.js' for name in ('navigation-consistency', 'header-text-scale', 'travel-english-disclosure', 'travel-hub', 'hindi-travel-hub', 'travel-routing', 'element-collision', 'international', 'search-keyboard', 'prayer-equivalence')} | {
    f'scripts/tests/{name}' for name in ('nav_legacy_combined.cjs', 'navigation_gallery.mjs', 'rosary_smoke.mjs')}
# The test of the header marks learned the sealed Chinese page of #1375, which had made it red.
CHANGED = {'styles.css', 'home.css', 'docs/LESSONS.md', 'scripts/qa/check_i18n_policy.py', 'scripts/qa/test_nav_marking_exclusions.py'} | CATALOGS | MENU_TESTS
# The last version without the design. home.css is one long line, and the design's rules follow the older ones.
BEFORE_DESIGN = '3bef2d3f4fd5cf0d32fd12fa56460ac405965eee'
LOOK = ('\n/* heaven:start */\n', '/* heaven:end */\n')
# Not in the live version yet: these may be new or changed. The page asks for vigil-cave.js and vigil-candles.js; the second is made from its source.
NEW = {'vigil-cave.js', 'vigil-candles.js', 'scripts/vigil-candles.src.js', 'scripts/build-vigil-candles.mjs'}
ADDED = NEW | {
    'vigil.css', 'vigil.js', 'vigil3d.js', 'scripts/build-vigil-tiers.mjs', 'scripts/qa/vigil-tiers.json',
    'scripts/qa/check_design_parity.py', 'scripts/qa/test_design_parity.py',
    'scripts/qa/vigil_render_parity.cjs', 'scripts/qa/vigil_contrast.cjs', 'tests/vigil.spec.js', 'docs/specs/vigil-visual-revamp.md',
}
# One small and one tall copy of a photograph that the site already shows, for every place, with the most bytes each may have.
MENU_PHOTOS = {f'media/menu/{place}{form}.webp': most for place in ('prayer', 'miracles', 'encyclopedia', 'saints', 'travel', 'news', 'music', 'store') for form, most in (('-round', 8_000), ('', 80_000))}
# The two places of prayer with a picture in the menu, and the light of a cave beside the way back to the mountain (docs/home-doors.md).
MENU_PHOTOS.update({'media/menu/library.webp': 30_000, 'media/menu/angels.webp': 30_000, 'media/menu/library-round.webp': 8_000})
MENU_FILES = {'menu-words.js', 'scripts/i18n/menu_words.py', 'tests/floating-menu.spec.js'} | set(MENU_PHOTOS)
# The menu keeps to its own marked parts in nav.js, styles.css and vigil.css.
MENU = re.compile(r'[ \t]*/\* menu:start \*/\n.*?/\* menu:end \*/\n?', re.S)
# The prayer rooms and the living sky (29 December 2026: the pages of prayer and of light may live, too) and their plain form on paper.
ROOM = re.compile(r'[ \t]*/\* room:start \*/\n.*?/\* room:end \*/\n?', re.S)
# Only these declarations may override motion on content pages. Keep the
# selector and declarations together so a lost preference or an extra rule fails.
CALM = re.compile(r'/\* calm:start \*/\s*(?:/\*[^*]*\*/\s*)?'
                  r'html\[data-sc-still\], html\[data-sc-still\] body, html\[data-sc-still\] body \*, '
                  r'html\[data-sc-still\] body \*::before, html\[data-sc-still\] body \*::after \{\s*'
                  r'scroll-behavior: auto !important;\s*animation-duration: \.01ms !important;\s*animation-iteration-count: 1 !important;\s*animation-timeline: auto !important;\s*transition: none !important;\s*\}\s*'
                  r'html\[data-sc-still\] body \.reveal-pending \{ opacity: 1 !important; transform: none !important; \}\s*'
                  r'/\* calm:end \*/')
PAPER = re.compile(r'[ \t]*/\* paper:start \*/\n.*?/\* paper:end \*/\n?', re.S)
VALLEY = re.compile(r'[ \t]*/\* valley:start \*/\n.*?/\* valley:end \*/\n?', re.S)
# The doors to the mountain and to the angel stand behind the design block, with the order of the homepage.
WAYS = re.compile(r'/\* ways:start \*/\n.*?/\* ways:end \*/\n?', re.S)
# The approved loader, byte for byte. Only the documented switch may read true or false.
BLOCK = '''
/* Vigil: decorative light. Set VIGIL_ON to false to switch it off everywhere.
   Contract and rollback: docs/specs/vigil-visual-revamp.md */
(function () {
  var VIGIL_ON = true;
  if (!VIGIL_ON || window.scVigilRequested || document.querySelector('.is-story-page')) return;
  window.scVigilRequested = true;
  try {
    var script = document.createElement('script');
    script.src = '/vigil.js?v=3';
    script.async = true;
    document.head.appendChild(script);
    var look = document.createElement('link'); /* Asked for together, so the look arrives early. */
    look.rel = 'preload'; look.as = 'style'; look.href = '/vigil.css?v=2';
    document.head.appendChild(look);
  } catch (e) { /* The page is complete without it. */ }
})();
'''
PALETTE = {
    # styles.css:120-134, then the ivory, sand and gold already used on the homepage, then shade.
    '1d1a17', '171411', '28231f', '342e29', 'f3ede3', 'c7bdb0', 'a98a66', '8f7254', 'ddd0bd', 'bda98f', '2c251e',
    'fff7e3', 'd4b58e', 'd3b26e', '000000',
    # Existing homepage shades, monthly-prayer.css:129 and styles.css:3457, and the same brown between them.
    '120e0b', '14100c', '17120d', '1c150e', '322c26', '201c18',
    # Light surfaces and their inks, already used by travel.css, storybook-joy.css and eucharistic.css.
    '231d16', '705427', '473325', '57463a', 'f4e9d8', 'ffffff',
    # New: one brown between 57463a and 8f7254, for the lower edge of the painted sky.
    '5b4937',
    # New: the letter form's error red (ed8b85 in styles.css), darker so that it can be seen on ivory.
    'a33a33',
    # New: the ink 231d16 at 56 percent on the ivory fff7e3, written solid, for the quiet words of the open menu (3.4:1 or more).
    '837c71',
}


def git(root, *args):
    done = subprocess.run(['git', '-C', str(root), *args], capture_output=True)
    if done.returncode:
        raise SystemExit(f"FAIL cannot read the baseline: {done.stderr.decode().strip()}")
    return done.stdout


def changes(root):
    out = git(root, '-c', 'core.quotepath=off', 'diff', '--no-renames', '--name-status', BASELINE, '--').decode()
    found = [tuple(line.split('\t', 1)) for line in out.splitlines()]
    extra = git(root, 'ls-files', '--others', '--exclude-standard').decode().splitlines()
    return found + [('A', path) for path in extra]


def plain_nav(root):
    """nav.js of the live version without the loader: what a rollback writes."""
    return MENU.sub('', git(root, 'show', f'{BASELINE}:nav.js').decode().replace(BLOCK.replace('vigil.js?v=3', 'vigil.js?v=1').replace('vigil.css?v=2', 'vigil.css?v=1'), '').replace(BLOCK, '')) # The menu is live since #1378 and does not count on either side.


def loader_state(root, reference):
    """'on', 'off' or None. None means nav.js is anything but the baseline, the marked menu parts and the exact approved loader."""
    current = MENU.sub('', (root / 'nav.js').read_bytes().decode())
    if current == reference + BLOCK:
        return 'on'
    if current == reference + BLOCK.replace('VIGIL_ON = true', 'VIGIL_ON = false'):
        return 'off'
    return None


def colors(text):
    found = set()
    for value in re.findall(r'#([0-9a-fA-F]{3,8})\b', text):
        value = value.lower()
        found.add(''.join(c * 2 for c in value[:3]) if len(value) in (3, 4) else value[:6])
    for r, g, b in re.findall(r'rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)', text, re.I):
        found.add(f'{int(r):02x}{int(g):02x}{int(b):02x}')
    return found


# Fail closed: anything not listed here is refused, whatever its spelling.
CSS_FUNCTIONS = set('''rgba rgb var calc min max clamp minmax repeat linear-gradient radial-gradient repeating-conic-gradient cubic-bezier sepia
    perspective translate3d rotatex rotatey scale scalex brightness drop-shadow is not has lang nth-child nth-last-child nth-of-type media supports and or attr type'''.split())
COLOR_NAMES = set('''aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue
    chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki
    darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise
    darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod
    gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue
    lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
    lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple
    mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite
    navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink
    plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
    slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow
    yellowgreen canvas canvastext linktext visitedtext activetext buttonface buttontext buttonborder field fieldtext highlight highlighttext
    selecteditem selecteditemtext mark marktext graytext accentcolor accentcolortext'''.split())


# Directions, positions and mixing weights in the shaders of the sky, the rosary, the cave and the candles. Not colors.
NOT_COLORS = {'.86,1.12,.34', '0.,1.6,0.', '0.,.34,0.', '.34,.69,.635', '.6,1.8,1.32', '.24,.6,2.4'}


def css_problems(text):
    bare = re.sub(r'/\*.*?\*/|"[^"]*"|\'[^\']*\'', ' ', text, flags=re.S).lower()
    # Only the shared header and sky feature queries. Inspect every declaration
    # inside them, including in older engines' fallback rules.
    bare = re.sub(r'@supports (?:selector\(&\) and \(animation-composition: add\)|not selector\((?:&|:nth-child\(1 of a\))\))\s*(?=\{)',
                  '@supports ', bare)
    found = ['uses a backslash, which can disguise a name'] if '\\' in bare else []
    for name in set(re.findall(r'([a-z][a-z0-9-]*)\(', bare)) - CSS_FUNCTIONS:
        found.append(f'uses {name}(), which this guard does not know')
    for value in re.findall(r'rgba?\(([^)]*)\)', bare):
        if not re.fullmatch(r'\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+\s*)?', value):
            found.append(f'writes a color as rgb({value.strip()}), which this guard cannot read')
    for prop, value in re.findall(r'[{;}]\s*([\w-]+)\s*:([^;{}]*)(?=[;}])', bare): # Behind a nested block, too.
        words = set(re.findall(r'(?<![-\w#])[a-z]+(?![-\w(])', value))
        if prop not in ('transition', 'animation', 'grid-area', 'will-change') and words & COLOR_NAMES:
            found.append(f'uses the named color {sorted(words & COLOR_NAMES)[0]}')
    return found


def rules(text, *, parents=False):
    """Every (selector, property, value) in a stylesheet, in lower case, without vendor prefixes and "!important", at any depth.
    In a keyframe the mark stays: browsers ignore a declaration there that carries it."""
    bare = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    stack, start, found = [], 0, []
    for at, sign in enumerate(bare):
        if sign == '{':
            stack.append(bare[start:at].strip())
            start = at + 1
        elif sign in ';}':
            name, colon, value = bare[start:at].partition(':')
            if colon and stack:
                value = value.strip().lower()
                if not re.fullmatch(r'from|to|[\d.]+%', stack[-1].lower()):
                    value = re.sub(r'\s*!important$', '', value)
                record = (stack[-1].lower(), re.sub(r'^-(webkit|moz|ms|o)-', '', name.strip().lower()), value)
                found.append((tuple(stack[:-1]), *record) if parents else record)
            start = at + 1
            if sign == '}' and stack:
                stack.pop()
    return found


# Decorative boxes made by vigil.js or by the stylesheet itself. They never hold words.
DECORATION = re.compile(r'::(before|after)$|\.vg-[\w-]+$|\[data-sc-vigil\]$|^(from|to|[\d.]+%)$')
HIDDEN_ON_PURPOSE = {'.vg-cord', '[data-sc-vigil]'}


def word_problems(text, home_may_move):
    """Nothing may hide, fade, shrink or turn words, and only the homepages may move."""
    found = []
    if re.search(r'@view-transition', text, re.I):
        found.append('animates the change from page to page')
    for selector, prop, value in rules(text):
        parts = [p.strip() for p in re.split(r',(?![^()]*\))', selector)]
        plain = [p for p in parts if not DECORATION.search(p)]
        where = f'{prop}: {value} on {selector[:60]}'
        if prop == 'display' and value.startswith('none') and not all(any(p.endswith(k) for k in HIDDEN_ON_PURPOSE) for p in parts):
            found.append(f'hides something: {where}')
        if plain and (prop == 'visibility' or (prop == 'opacity' and value != '1') or (prop == 'font-size' and re.match(r'0(?![.\d])', value)) or prop == 'mix-blend-mode'):
            found.append(f'hides or fades words: {where}')
        if prop in ('direction', 'unicode-bidi', 'font', 'writing-mode'):
            found.append(f'changes how words run: {where}')
        if re.match(r'(animation|transition)(-|$)', prop) and not value.startswith('none') and not (home_may_move and all('[data-vigil="full"]' in p for p in parts)):
            found.append(f'moves outside the homepages: {where}')
    return found


def look_problems(look):
    # The same limits as vigil.css, plus: no animation at all, because this block reaches content pages.
    found = [f'color #{v} is not in the site palette' for v in sorted(colors(look) - PALETTE)] + css_problems(look) + word_problems(look, False)
    bare = re.sub(r'/\*.*?\*/', '', look, flags=re.S)
    if re.search(r'letter-spacing|word-spacing|background-clip\s*:\s*text|text-transform|text-overflow|line-clamp|(?<![-\w])order\s*:|(?:row|column)-reverse|display\s*:\s*none|visibility\s*:|url\(|@import', bare):
        found.append('hides, cuts or reorders words, changes their form or loads something')
    if re.search(r"font-family(?!\s*:\s*'Cormorant Garamond', serif)", bare):
        found.append('uses a font other than the existing prayer serif')
    if re.search(r'(?<![-\w])content\s*:(?!\s*"")', bare):
        found.append('adds words through content')
    if re.search(r'(?<![-\w])(animation|transition)(-\w+)?\s*:', bare):
        found.append('animates content pages')
    return found


# The colors of the painted cave, of the glass that stands in it and of the clouds. They belong to the room alone.
ROOM_PALETTE = PALETTE | {
    # The dark of the rock and of the glass on wide screens.
    '0a0806', '0d0a08', '110d0a', '1e1711', '2e2116',
    # Bronze: the first button, and the shadow under the light glass.
    '3c2a16', '5c411d', '7d5c2f',
    # Gold of the lamp: the button on the glass, the small line, the edges of the glass.
    'cba75f', 'e6c98d', 'ecd29a', 'ffce84', 'ffd696', 'ffe2aa', 'ffecc8', 'fff0d2',
    # Ivory: the light glass, the words on the dark one, the clouds and the chapel wall.
    'ece0cd', 'f3e7d6', 'f6eade', 'f7eee1', 'f7efe2', 'faf3e7', 'fef2dc', 'fef5e7', 'fffaee', 'fffaf0',
}
ROOM_FUNCTIONS = {'blur', 'saturate', 'translatey', 'where', 'selector', 'local', 'url', 'image-set'}
# The still pictures of the two scenes. The first word is what @supports asks with; it loads nothing.
ROOM_PICTURE = re.compile(r'"a"|/media/(?:prayer|sky)/[a-z-]+\.(?:webp|avif)')
# The layers that prayer-room.js and living-sky.js add behind the words. They hold no words, so they may come up softly.
SCENE = re.compile(r'(?:^|[ >])\.(?:prayer-room|living-sky)(?:\.is-lit)?$')
PAINTED = re.compile(r'::(before|after)$|\[data-sc-vigil\]$|^(from|to|[\d.]+%)$') # Without .vg-: some of those marks stand on headings and cards.
ROOM_FONTS = r"'cormorant garamond'(?:, 'room title', 'room title android')?, serif|manrope, 'room label', 'room label android', \"segoe ui\", sans-serif"
ARABIC_FONTS = {'> h1': "'noto naskh arabic', 'room naskh', 'room naskh apple', serif", '> .kicker': "'noto sans arabic', manrope, 'room arabic', 'room arabic apple', sans-serif"}
ROOM_FACE = {'font-family': r"'room (?:(?:title|label)(?: android)?|(?:naskh|arabic)(?: apple)?)'", 'font-weight': '100 900', 'src': r"local\('[^']+'\)(, local\('[^']+'\))*", 'size-adjust': r'\d+(\.\d+)?%'}


def room_look_problems(part):
    """The room block of styles.css. The picture behind the words may shine and come up softly. The words stay what, where and as they are."""
    found = [f'color #{v} is not one of the room' for v in sorted(colors(part) - ROOM_PALETTE)]
    found += [why for why in css_problems(part) if not any(f'uses {name}()' in why for name in ROOM_FUNCTIONS)]
    bare = re.sub(r'/\*.*?\*/', '', part, flags=re.S)
    if re.search(r'word-spacing|background-clip\s*:\s*text|text-transform|text-overflow|line-clamp|(?<![-\w])order\s*:|(?:row|column)-reverse|mix-blend|@import|@view-transition', bare):
        found.append('cuts or reorders words, changes their form or loads something')
    found += [f'loads something else than its own still pictures: {one}' for one in re.findall(r'url\(([^)]*)\)', bare, flags=re.I) if not ROOM_PICTURE.fullmatch(one)]
    if re.search(r'image-set\((?:[^()]|\([^()]*\))*["\']', re.sub(r'type\([^)]*\)|url\([^)]*\)', '', bare, flags=re.I), re.I):
        found.append('names a picture without url(), where nobody checks it')
    have = rules(part)
    for selector, prop, value in have:
        where = f'{prop}: {value} on {selector[-60:]}'
        if selector == '@font-face': # The faces that hold the place of a title come from the visitor's own computer.
            if not re.fullmatch(ROOM_FACE.get(prop, '(?!)'), value):
                found.append(f'a stand-in face loads something or is not named: {where}')
            continue
        parts = [p.strip() for p in re.split(r',(?![^()]*\))', selector)]
        scene, painted = all(SCENE.search(p) for p in parts), all(SCENE.search(p) or PAINTED.search(p) for p in parts)
        if prop == 'display' and value.startswith('none') or not painted and (prop == 'visibility' or prop == 'opacity' and value != '1' or prop in ('clip', 'clip-path') and value != 'none'):
            found.append(f'hides or fades words: {where}')
        # The light on a button may grow, and one row of buttons waits a hair lower. Nothing else is blurred, masked, moved or switched off.
        if not painted and (prop == 'content-visibility' or prop.startswith('mask') or prop == 'filter' and not re.fullmatch(r'brightness\(1\.\d+\)', value)
                            or prop in ('transform', 'translate', 'scale', 'rotate', 'text-indent') and value != 'translatey(min(14px, .875rem))'):
            found.append(f'blurs, masks, moves or switches off words: {where}')
        if re.fullmatch(r'(font-size|(max-)?(height|width|block-size|inline-size)): 0(?![.\d])\D*', f'{prop}: {value}') and not painted:
            found.append(f'makes words vanish: {where}')
        if prop in ('direction', 'unicode-bidi', 'writing-mode') or prop == 'font' and not (painted and re.fullmatch(r"700 1px 'room (title|label)'", value)):
            found.append(f'changes how words run: {where}')
        # The small line stands closer on phones than anywhere else on the site, and Arabic letters stay joined; no other letters are moved.
        if prop == 'letter-spacing' and value != 'normal' and not (value == '.045em' and all(p.endswith('.kicker') for p in parts)):
            found.append(f'moves letters apart: {where}')
        arabic = [value == fonts for end, fonts in ARABIC_FONTS.items() if ':lang(ar)' in selector and selector.endswith(end)]
        if prop == 'font-family' and not (any(arabic) or painted and value in ("'room naskh'", "'room arabic'") or not arabic and re.fullmatch(ROOM_FONTS, value)):
            found.append(f'uses a font other than the two of the site: {where}')
        # One unseen letter asks early for the stand-in face. It is never shown.
        if prop == 'content' and value != '""' and not (value == '"a"' and painted and have.count((selector, prop, value)) <= have.count((selector, 'visibility', 'hidden'))):
            found.append(f'adds words through content: {where}')
        if prop.startswith(('animation', 'transition')) and value != 'none' and not (scene and (prop, value) == ('transition', 'opacity .9s')):
            found.append(f'moves something else than the picture behind the words: {where}')
    return found


# First light, warm stone, gold and ivory. No other part of the design inherits this palette.
VALLEY_PALETTE = set('''
    000000 090709 0a0806 0c0907 0d0a08 130d08 130e09 140d08 17120d 17161c 18120d 231d16 302316
    312318 493116 543820 876d46 8f7254 d3b26e e3a653 e6c98d f4ede1 f9dd9a fc8534 fcbb65 ffab47
    ffae41 ffcf76 ffe2aa fff0d2 fff1ce fff3d2 fff4be fff6c2 fff7e3 fff8e6 fff9d8
'''.split())
VALLEY_FUNCTIONS = set('''anchor brightness calc clamp dir has is lang linear-gradient max min not radial-gradient
    rgba saturate scalex style translate url var where'''.split())
VALLEY_PICTURES = {
    ('.pv-picture', 'background'): '/media/prayer/valley-first-wide.avif',
    ('.pv-stage', '--first'): '/media/prayer/valley-first-tall.avif',
    ('[dir="rtl"] .pv-still-saint', 'filter'): '#pv-evening',
}
# The two plates dissolve. The light belongs to the empty <i>, never to the link or its name.
VALLEY_LAYERS = {
    ('.pv-canvas', 'opacity', '0'),
    ('.pv-stage.is-live .pv-canvas', 'transition', 'opacity .45s ease-out'),
    ('.pv-stage.can-fade .pv-plate', 'transition', 'opacity .38s'),
    ('.pv-stage:not([data-frame]) :is(.pv-plate,.pv-still-rim)', 'opacity', '0'),
    ('.pv-stage[data-well=peace] :is(.pv-picture,.pv-still-rim)', 'filter', 'brightness(.62) saturate(.67)'),
    ('[dir="rtl"] .pv-still-saint', 'filter', 'url(#pv-evening)'),
    ('[dir="rtl"] .pv-still-saint', 'transform', 'translate(52.5%, -55.5%)'),
    ('[dir="rtl"] :is(.pv-picture, .pv-still-rim img)', 'transform', 'scalex(-1)'),
    ('.pv-cave i', 'opacity', '.88'),
    ('.pv-cave:is(:focus,:hover,:active,.lit) span', 'opacity', '1 !important'),
    ('.pv-cave i', 'translate', '-50% -50%'),
    ('.pv-cave:dir(rtl) i', 'translate', '50% -50%'),
    ('.is-live .pv-cave i', 'transform', 'var(--drift)'),
    ('.pv-pool', 'translate', '-50% -96%'),
    ('.pv-pool:dir(rtl)', 'translate', '50% -96%'),
    ('.pv-pool', 'mix-blend-mode', 'screen'),
}
VALLEY_TYPE = {
    ('.pv-head .kicker', 'letter-spacing', '.1em'), ('.pv-head .kicker', 'text-transform', 'uppercase'),
    (':lang(ar):is(.pv-cave,.pv-invitation)', 'font-family', 'system-ui'),
    ('.pv-verse', 'font', '600 1rem/1.4 "cormorant garamond", serif'),
    ('.pv-verse cite', 'font', '.8125rem/1.4 system-ui'),
    ('.pv-bless-btn', 'font', '600 .875rem/1.4 system-ui'),
}


def valley_hidden(selector, parents):
    """Only the alternate forms, their own layout, and the print copy."""
    if selector == '.pv-stage > :not(.pv-head), .pv-caption':
        return parents == ('@media print',)
    if selector == '.pv-stage:not([data-well]) .pv-verse, [data-well] .pv-invitation':
        return parents == ('@media screen',)
    return selector == 'main:has(> .prayer-valley) > .hero::before, main:has(> .prayer-valley) > .hero::after'


def valley_look_problems(part):
    # The only generated text is the accessible link's own catalog name on its decorative doorway.
    part = part.replace('.pv-wide-only:is(:focus,:hover,:active,.lit) i::after {\n    content: attr(data-name);',
                        '.pv-wide-only:is(:focus,:hover,:active,.lit) i::after {')
    found = [f'color #{v} is not one of the mountain' for v in sorted(colors(part) - VALLEY_PALETTE)]
    found += [why for why in css_problems(part) if not any(f'uses {name}()' in why for name in VALLEY_FUNCTIONS)]
    bare = re.sub(r'/\*.*?\*/', '', part, flags=re.S).lower()
    for name in sorted(set(re.findall(r'([a-z][a-z0-9-]*)\(', bare)) - VALLEY_FUNCTIONS):
        found.append(f'uses {name}() outside the mountain palette')
    if re.search(r'@(?!media\b|container\b)|background-clip\s*:\s*text|(?:row|column)-reverse', bare):
        found.append('imports, animates, clips or reorders words')
    for parents, selector, prop, value in rules(part, parents=True):
        where = f'{prop}: {value} on {selector[-60:]}'
        rule = selector, prop, value
        outer = next((p for p in parents if not p.startswith('@')), selector)
        if not all(re.search(r'\.(pv-[\w-]+|prayer-valley)\b', part)
                   for part in re.split(r',(?![^()]*\))', outer)):
            found.append(f'reaches outside the library: {outer}')
        urls = re.findall(r'url\(([^)]*)\)', value)
        if urls and urls != [VALLEY_PICTURES.get((selector, prop))]:
            found.append(f'loads a picture outside its own layer: {where}')
        if prop == 'display' and value.startswith('none') and not valley_hidden(selector, parents):
            found.append(f'hides words: {where}')
        if prop in ('visibility', 'content-visibility', 'clip', 'clip-path', 'direction', 'unicode-bidi', 'writing-mode',
                    'word-spacing', 'text-overflow', 'line-clamp', 'text-indent', 'text-fill-color', 'offset-path'):
            found.append(f'changes the words or how they run: {where}')
        if prop in ('font', 'font-family', 'text-transform', 'letter-spacing') and rule not in VALLEY_TYPE:
            found.append(f'changes the letters: {where}')
        if prop == 'content' and value != '""' or prop == 'color' and not re.fullmatch(r'#[0-9a-f]{6}|inherit', value):
            found.append(f'adds or erases words: {where}')
        if re.fullmatch(r'(font-size|(max-)?(height|width|block-size|inline-size)): 0(?![.\d])\D*', f'{prop}: {value}'):
            found.append(f'makes words vanish: {where}')
        if prop == 'order' and not ('@media (max-height: 439px), (max-height: 559px) and (orientation: landscape)' in parents and
                                    (selector, value) in {('.pv-art', '1'), ('.pv-blessing', '2')}):
            found.append(f'reorders words: {where}')
        if prop.startswith('mask') and not (prop == 'mask-image' and selector in ('.pv-art', '.pv-head::before', '.pv-cave:not(.pv-flow-only) span::before')):
            found.append(f'masks more than the background: {where}')
        moving = prop.startswith(('animation', 'transition', 'transform')) or prop in (
            'filter', 'backdrop-filter', 'mix-blend-mode', 'translate', 'scale', 'rotate') or prop == 'opacity' and value != '1'
        if moving and rule not in VALLEY_LAYERS:
            found.append(f'moves or fades more than the picture: {where}')
    return found


def valley_fade_problems(script):
    """At the blessing only one overlaid name may recede. The door and the focus ring remain."""
    code = ' '.join(script.split())
    names = re.findall(r"(\w+): stage.querySelector\('(\[data-[^']+)'", code)
    if names != [('wide', '[data-wide=W05] span'), ('tall', '[data-tall=T11] span')]:
        return ['the blessing reaches another name or the whole link']
    checks = (
        "const label = age > 3.5 && age < 8.2 && names[stage.dataset.frame];",
        "const next = label && getComputedStyle(label.parentElement).position === 'absolute' && label;",
        "if (bright && bright !== next) bright.style.removeProperty('opacity'); bright = next;",
        "if (bright) bright.style.opacity = Math.max(0, 1 - Math.min((age - 3.5) / .3, (8.2 - age) / .6)).toFixed(3);",
    )
    if ' '.join(checks) not in code or code.count('.style.opacity') != 1 or 'letters(time);' not in code:
        return ['a name fades outside the passage of the blessing, in the row of links or for too long']
    # The verse and the replay button may appear once, with no movement.
    arrivals = re.findall(r'\bshow\(([^)]*)\)', code)
    if (arrivals != ['element, duration', 'band, 1150', 'again, 850'] or code.count('.animate') != 1
            or 'element.animate?.([{ opacity: 0 }, { opacity: 1 }], duration)' not in code):
        return ['the blessing moves words or fades something besides the verse and replay button']
    return []


# On paper the scenes are gone and the words are black on white. Nothing else may be said about paper there.
ON_PAPER = re.compile(r'background: none|color: #000|(text|box)-shadow: none|display: block|overflow: visible|min-height: 0|margin-block: [.\d]+rem [.\d]+rem|padding: 0')


def paper_look_problems(part):
    found = [] if re.fullmatch(r'\s*@media print\s*\{(?:[^{}]|\{[^{}]*\})*\}\s*', re.sub(r'/\*.*?\*/', '', part, flags=re.S)) else ['reaches more than paper']
    for selector, prop, value in rules(part):
        gone = prop == 'display' and value == 'none' and all(PAINTED.search(p.strip()) for p in re.split(r',(?![^()]*\))', selector))
        if not gone and not ON_PAPER.fullmatch(f'{prop}: {value}'):
            found.append(f'does more than make a sheet plain: {prop}: {value} on {selector[-60:]}')
    return found


# What the menu may do besides the rules for everybody: glass, and the safe edges of a telephone.
MENU_FUNCTIONS = {'blur', 'saturate', 'env', 'inset', 'rotate', 'fit-content'}
# nav.js gives the header the name sc-bar. The marks on <html> alone may not restyle a page.
IN_HEADER = re.compile(r'\.topbar|#sc-bar\b|\.sc-menu-(line|flame|fire|open)$')
MENU_FONTS = r"'Cormorant Garamond', (?:'Noto Naskh Arabic', )?serif|'Manrope', 'Segoe UI', sans-serif|inherit"
# What the header hides, and where a visitor finds it instead. A new hidden part needs a line here and a proof in
# tests/floating-menu.spec.js. (last part of the selector, reason)
HIDDEN_IN_LINE = (
    (r'\.topbar > \.nav > \*', 'until nav.js is ready; it returns by itself after four seconds'),
    (r'\.brand-mark|\.lang-switcher-slot|label|\.lang-switcher select|\.nav-chev|\.sc-menu-go|\.sc-menu-line:nth-child\(2\)|::(before|after)', 'a mark without words, or the select under its globe'),
    (r'\.sc-menu-btn > \.sc-menu-name|\.scs-trigger > span', 'the name of a button with a sign, kept for those who listen'),
    (r'\.sc-menu-begin( > \.sc-menu-(name|long))?', 'its second form, or not while the page shows its own novena button'),
    (r'\.sc-menu-afloat\.sc-menu-seal .* \.lang-switcher', 'at the top of the page and in the open menu'),
    (r'\.sc-menu-tote\[hidden\]', 'an empty cart in another language: the store speaks English'),
    (r'\.sc-menu-held:empty', 'the number of pieces, when there is none'),
    (r'\.sc-menu-short', 'two letters beside the globe; the whole name of the language stands at the end of the menu'),
    (r'\.sc-menu-sheet|\.nav-sub', 'opened by its button, see MUST_OPEN'),
    (r'\.sc-menu-(tiles|face|view)', 'the form for the other size of window'),
    (r'\.sc-menu-doors(\.sc-menu-full)?', 'the first two lines of the list of prayers lead to the same places'),
    (r'\.enc-language|\.launch-english-qualifier', 'said again beside it, and kept for those who listen'),
)
# The button that stops the scenes goes the moment the device asks for less motion: there is nothing left to stop.
# Only this one rule, word for word. Hiding the button for anybody else, or anything else with it, is still found.
STOP_BUTTON_AWAY = '@media (prefers-reduced-motion: reduce) { #sc-bar#sc-bar#sc-bar .sc-motion.sc-motion { display: none; } }'
# Nobody can press a menu on paper. There the header shows the name of the site alone.
NAME_ON_PAPER = '.topbar > .nav > :not(.brand, :has(.brand))'
# The rules that open what is closed. Without one of them the links would be lost.
MUST_OPEN = (
    (r'^\.sc-menu-open #sc-bar\S* \.sc-menu-sheet$', 'visibility', 'visible'),
    (r'^#sc-bar\S* \[aria-expanded="true"\] \+ \.nav-sub$', 'display', 'block'),
    (r'^to$', 'visibility', 'visible'),
)
# Other things of the page may only be moved out of the way of the bars, never hidden or restyled.
MAKE_ROOM = re.compile(r'^(top|bottom|z-index|--bar|--sc-top|(margin|padding)-block-(start|end)|scroll-(padding|margin)(-\w+)*|overflow|overscroll-behavior)$')
# A thing may stay in front of the sky, and a tall one may be limited to the height of the screen, where it scrolls.
ROOM_BY_VALUE = re.compile(r'position: relative|max-block-size: calc\(100dvh .*')
# The search and the note about installing take the light of a bright page. What they do and how large they are is their own.
OPENED_FROM_MENU = re.compile(r'\.scs-(?!trigger)|#sc-install-hint')
LIGHT = re.compile(r'^(color|background|border-color|box-shadow|text-decoration-color|scrollbar-color|outline|outline-offset)$')


def parts_of(selector):
    return [p.strip() for p in re.split(r',(?![^()]*\))', re.sub(r'\((?:[^()]|\([^()]*\))*\)', '', selector)) if p.strip()]


def menu_look_problems(part):
    """The menu block of styles.css. It may close and open the header, but it may not touch the words of the page."""
    found = [f'color #{v} is not in the site palette' for v in sorted(colors(part) - PALETTE)]
    # Visitors who choose their own colors get exactly those, named by the system. Everywhere else a color name is refused.
    chosen = lambda block: re.sub(r'\b(canvas|canvastext|highlight|highlighttext|buttontext|linktext)\b', 'inherit', block.group(0), flags=re.I)
    found += [why for why in css_problems(re.sub(r'@media [^{]*\(forced-colors: active\) \{(?:[^{}]|\{[^{}]*\})*\}', chosen, part)) if not any(f'uses {name}()' in why for name in MENU_FUNCTIONS)]
    bare = re.sub(r'/\*.*?\*/', '', part, flags=re.S)
    if re.search(r'letter-spacing(?!\s*:\s*normal)|word-spacing|background-clip\s*:\s*text|text-transform|text-overflow|line-clamp|(?<![-\w])order\s*:(?!\s*0\s*;)|(?:row|column)-reverse|url\(|@import|mix-blend', bare):
        found.append('cuts or reorders words, changes their form or loads something')
    if any(not re.fullmatch(MENU_FONTS, value.strip()) for value in re.findall(r'font-family\s*:([^;}]*)', bare)):
        found.append('uses a font other than the two of the site')
    if re.search(r'(?<![-\w])content\s*:(?!\s*(?:""|none))', bare):
        found.append('adds words through content')
    for selector, prop, value in rules(part):
        if re.fullmatch(r'from|to|[\d.]+%', selector):
            if not re.fullmatch(r'visibility: visible|position: static', f'{prop}: {value}'):
                found.append(f'a keyframe does more than bring the plain links back: {prop}: {value}')
            continue
        if prop.startswith('transition') and value != 'none' or prop.startswith('animation') and not re.fullmatch(r'none|sc-menu-late(-\w+)? 0s 4s forwards', value):
            found.append(f'moves in styles.css, where it reaches every page: {prop}: {value}')
        for p in parts_of(selector):
            if not IN_HEADER.search(p) and not MAKE_ROOM.match(prop) and not ROOM_BY_VALUE.fullmatch(f'{prop}: {value}'):
                found.append(f'changes the page outside the header: {prop} on {p[:60]}')
    return found + hidden_problems(part)


def hidden_problems(part):
    """Whatever the closed line hides must be named above with the place where it is found, and paper hides only what the menu added."""
    found, paper = [], ''.join(re.findall(r'@media print \{(?:[^{}]|\{[^{}]*\})*\}', part))
    part = part.replace(STOP_BUTTON_AWAY, '', 1)
    for selector, prop, value in rules(part.replace(paper, '') if paper else part):
        if not re.fullmatch(r'display: none.*|visibility: (hidden|collapse).*|opacity: 0(\.\d+)?|clip-path: (?!none).*|(font-size|max-height): 0\D*', f'{prop}: {value}') or selector in ('from', 'to'):
            continue
        for one in re.split(r',(?![^()]*\))', selector):
            one = re.sub(r':is\(\.links, .*\)$', '*', one.strip()) if '> .nav > :is(.links' in one else one.strip()
            tails = re.fullmatch(r'(.*?):is\(([^()]*)\)', one)
            for whole in [tails[1] + t.strip() for t in tails[2].split(',')] if tails else [one]:
                if not any(re.search(rf'(^|[ >*]|(?<=\w))({name})$', whole) for name, _ in HIDDEN_IN_LINE):
                    found.append(f'hides something that no list names: {prop}: {value} on {whole[-70:]}')
    for selector, prop, value in rules(paper):
        if prop == 'display' and value == 'none' and selector != NAME_ON_PAPER and not all(re.fullmatch(r'\.sc-menu-\w+', s.strip()) for s in re.sub(r'^\.topbar :is\((.*)\)$', r'\1', selector).split(',')):
            found.append(f'hides more than the menu on paper: {selector[:60]}')
    return found


def opening_problems(part):
    """The one thing that may never go missing: the rules that open what is closed."""
    have = rules(part)
    return [f'nothing opens it again: {why[1:-1]}' for why, prop, value in MUST_OPEN if not any(re.search(why, one.strip()) and (prop, value) == (p, v) for s, p, v in have for one in re.split(r',(?![^()]*\))', s))]


def opened_look_problems(css):
    return [f'changes more than the colors of what the menu opens: {prop} on {selector[:60]}' for selector, prop, _ in rules(css) if OPENED_FROM_MENU.search(selector) and not LIGHT.match(prop)]


def menu_motion_problems(part):
    """The menu block of vigil.css: quiet movement of the menu alone, and only for visitors who accept movement."""
    found = []
    bare = re.sub(r'/\*.*?\*/', '', part, flags=re.S)
    outer = re.sub(r'\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}', '{}', bare)
    if set(re.findall(r'(@[^{]*?)\s*\{\}', outer)) - {'@media screen and (prefers-reduced-motion: no-preference)'} - set(re.findall(r'@keyframes sc-menu-\w+', outer)) or re.search(r'(^|\})\s*[^@\s{}]', outer):
        found.append('moves for visitors who asked for less movement')
    for selector, prop, value in rules(part):
        if re.fullmatch(r'from|to|[\d.]+%', selector):
            if prop not in ('transform', 'opacity'):
                found.append(f'animates {prop}')
            continue
        parts = parts_of(selector)
        flame = all(re.fullmatch(r'\.sc-vigil\[data-vigil="full"\].* \.sc-menu-(fire|glow)', p) for p in parts)
        if any(not p.startswith('.sc-menu') for p in parts) and not flame:
            found.append(f'moves something outside the menu: {selector[:60]}')
        steps = re.split(r',(?![^()]*\))', value)
        if prop == 'transition' and not all(re.fullmatch(r'none|(transform|opacity|color|visibility) .*', step.strip()) for step in steps) or prop not in ('transition', 'animation', 'animation-duration', 'transform'):
            found.append(f'changes more than place, light and opacity: {prop}: {value}')
        # Opening, closing and gliding take 250 ms at most. The bar's glass between day and night, and the photograph, may
        # take 400 ms. The small flame breathes for less than a minute, on the pages with the full light, and rests.
        photograph = all(re.search(r'\.sc-menu-(tall|way)$', p) for p in parts)
        for step in steps:
            soft = photograph and prop.startswith('animation') or '.sc-menu-afloat' in selector and re.match(r'(color|opacity) ', step.strip())
            time = max([float(t) for t in re.findall(r'(?<![\w.])(\d*\.?\d+)s\b', step)], default=0)
            turns = re.search(r's \S+ (\d+)$', step.strip())
            if 'infinite' in step or not (flame and turns and time * int(turns[1]) < 60) and time > (.4 if soft else .25):
                found.append(f'moves too long: {prop}: {value}')
    return found


def ways_problems(css):
    """The doors to the places of prayer: the colors of the site, no movement (that is ways-scene.js, which the stop button holds), one small picture."""
    parts = WAYS.findall(css)
    if len(parts) != 1 or css.count('ways:start') != 1 or css.index('ways:start') < css.index('heaven:end'):
        return ['the part of the doors is missing, not alone or not behind the design block']
    bare = re.sub(r'/\*.*?\*/', '', parts[0], flags=re.S)
    found = [f'color #{value} is not in the site palette' for value in sorted(colors(bare) - PALETTE)]
    if re.search(r'(?<![-\w])(?:animation|transition|offset|filter)[-\w]*\s*:|@keyframes|@import|@font-face|mix-blend|line-clamp|text-overflow|text-transform', bare):
        found.append('moves, cuts words or loads something')
    if set(re.findall(r'url\(([^)]*)\)', bare)) != {'"/media/menu/library-round.webp"'}:
        found.append('needs exactly one picture, the light of a cave')
    return found


def script_problems(text):
    code = re.sub(r'/\*.*?\*/', ' ', text, flags=re.S)
    moves = ['starts an animation from a script'] if re.search(r'\.animate\s*\(|startViewTransition', code) else []
    # Every word of every short string, so that '1px solid red' is caught as well as 'red'.
    strings = [q for _, q in re.findall(r'([\'"`])((?:(?!\1)[^\n])*)\1', code) if len(q) < 400]
    words = {w for q in strings for w in re.findall(r'(?<![-\w#.])[a-zA-Z]+(?![-\w(])', q)}
    found = moves + [f'uses the named color {n}' for n in sorted(words) if n.lower() in COLOR_NAMES - {'canvas'}]
    found += ['a string has an escape that can disguise a color'] if any(re.search(r'\\[xu0-7]', q) for q in strings) else []
    for value in re.findall(r'rgba?\(([^)\'"`]*)\)', code, re.I):
        if not re.fullmatch(r'\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+\s*)?', value):
            found.append(f'writes a color as rgb({value.strip()}), which this guard cannot read')
    found += [f'uses the color form {n}(' for n in set(re.findall(r'\b(hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(', text, re.I))]
    # Shader colors: every three-number constant over 255 must be in the palette, and no color may be written another way.
    for numbers in re.findall(r'vec3\(([^()]*)\)\s*/\s*255', text):
        try:
            value = ''.join(f'{int(float(n)):02x}' for n in numbers.split(','))
        except ValueError:
            value = '?'
        if value not in PALETTE:
            found.append(f'shader color ({numbers}) is not in the site palette')
    # Any other vector made only of numbers must be one of the known directions, however it is declared.
    for kind, numbers, scale in re.findall(r'\b(vec[34])\(([-\d.,\s]+)\)(\s*/\s*255)?', code):
        if not scale and re.sub(r'\s', '', numbers) not in NOT_COLORS:
            found.append(f'shader value {kind}({numbers}) is neither a palette color nor a known direction')
    if re.search(r'\bclearColor\((?!\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\))', code):
        found.append('clears the canvas with a color')
    for name, value in re.findall(r'const\s+vec3\s+(\w+)\s*=\s*([^;]*);', text):
        if not re.fullmatch(r'vec3\([^()]*\)\s*/\s*255\.?', value.strip()):
            found.append(f'shader constant {name} is not written as a palette color')
    return found


def check(root):
    problems = []
    for status, path in changes(root):
        # The live version holds the design since #1363, so its own files may change. A new file must be named above. Nothing may be removed.
        if path in NEW or status == 'M' and (path in ADDED | CHANGED or path == 'nav.js' and loader_state(root, plain_nav(root))): # The switch may be off.
            continue
        if status in 'AM' and path in MENU_FILES:
            continue
        if status in 'AM' and path in MENU_FILES:
            continue
        problems.append(f'{path}: unexpected change ({status})')
    for path in sorted(ADDED | MENU_FILES):
        if not (root / path).is_file():
            problems.append(f'{path}: missing')
    for path, most in sorted(MENU_PHOTOS.items()):
        data = (root / path).read_bytes() if (root / path).is_file() else b''
        if data[8:12] != b'WEBP' or len(data) > most or b'ANIM' in data[:64]:
            problems.append(f'{path}: is not a small still photograph')
    for path in sorted(CATALOGS):
        old, new = json.loads(git(root, 'show', f'{BASELINE}:{path}')), json.loads((root / path).read_text())
        added = {k: v for k, v in new.items() if k in old or k not in MENU_WORDS} # The words of the menu are live since #1378. Before that they were new.
        if added != old or not all(str(new.get(k, '')).strip() for k in MENU_WORDS):
            problems.append(f'{path}: a message was changed or removed, or a word of the menu is missing')
    if not (root / 'docs/LESSONS.md').read_text().startswith(git(root, 'show', f'{BASELINE}:docs/LESSONS.md').decode().rstrip('\n')):
        problems.append('docs/LESSONS.md: an earlier lesson was changed; only additions are allowed')
    # styles.css is the baseline with one design block added at its end. home.css is generated from it; the repo's own
    # freshness gate proves that, and here every rule the baseline had must still be there.
    before, after = git(root, 'show', f'{BASELINE}:styles.css').decode(), (root / 'styles.css').read_text()
    kept, mark, look = after.partition(LOOK[0])
    if kept != before.partition(LOOK[0])[0] or not mark or look.count(LOOK[1]) != 1 or look.partition(LOOK[1])[2] != before.partition(LOOK[1])[2] or look.count('heaven:') != 1: # What stands behind the block belongs to the page order.
        problems.append('styles.css: something outside the design block changed')
    new = (root / 'home.css').read_text()
    if os.environ.get('VIGIL_BASELINE'): # Another page order needs other rules, so its own older part counts: everything before the first design rule.
        old = git(root, 'show', f'{BASELINE}:home.css').decode().partition('@media screen{')[0]
    else:
        old = git(root, 'show', f'{BEFORE_DESIGN}:home.css').decode().rstrip('\n')[:-1].rstrip()
    if len(old) < 40_000 or not new.startswith(old):
        problems.append('home.css: an older rule is missing or changed')
    return problems + lasting(root)


def lasting(root):
    """What stays true after the release, whoever edits the site next. It does not look at any commit."""
    problems = []
    nav = (root / 'nav.js').read_text()
    if BLOCK not in nav and BLOCK.replace('VIGIL_ON = true', 'VIGIL_ON = false') not in nav:
        problems.append('nav.js: the approved loader is missing or changed')
    look = (root / 'styles.css').read_text().partition(LOOK[0])[2].partition(LOOK[1])[0]
    if not look:
        problems.append('styles.css: the design block is missing')
    menu = MENU.findall(look)
    if len(menu) != 1 or look.count('menu:start') != 1:
        problems.append('styles.css: the menu block is missing or not alone')
    room, paper = ROOM.findall(look), PAPER.findall(look)
    if len(room) != 1 or look.count('room:start') != 1 or len(paper) != 1 or look.count('paper:start') != 1:
        problems.append('styles.css: the room block or the paper block is missing or not alone')
    if len(CALM.findall(look)) != 1 or look.count('calm:start') != 1:
        problems.append('styles.css: the stop rules are missing, changed or repeated')
    path = root / 'prayer-valley.css'
    if '<noscript><style media="screen">.pv-stage:not([data-well]) .pv-verse { display: block !important; }</style></noscript>' not in (root / 'prayer-library.html').read_text():
        problems.append('prayer-library.html: the verse must remain readable without scripts')
    valley = path.read_text() if path.is_file() else ''
    if ('valley:start' in look or 'valley:end' in look or not VALLEY.fullmatch(valley)
            or valley.count('valley:start') != 1 or valley.count('valley:end') != 1 or not rules(valley)):
        problems.append('prayer-valley.css: the valley block is missing, empty, repeated or unconfined')
    if (root / 'prayer-library.html').read_text().count('<link rel="stylesheet" href="/prayer-valley.css?') != 1:
        problems.append('prayer-library.html: the mountain needs its own stylesheet once')
    rest = CALM.sub('', PAPER.sub('', ROOM.sub('', MENU.sub('', look))))
    problems += [f'styles.css design block: {why}' for why in look_problems(rest)]
    problems += [f'prayer-valley.css: {why}' for why in valley_look_problems(valley)]
    for picture in VALLEY_PICTURES.values():
        if picture.startswith('/'):
            path = root / picture[1:]
            header = path.read_bytes()[:64] if path.is_file() else b''
            if header[4:12] != b'ftypavif' or b'avis' in header:
                problems.append(f'prayer-valley.css: {picture} is not a still AVIF')
    well = root / 'prayer-well.js'
    problems += [f'prayer-well.js: {why}' for why in valley_fade_problems(well.read_text() if well.is_file() else '')]
    problems += [f'styles.css ways: {why}' for why in ways_problems((root / 'styles.css').read_text())]
    problems += [f'styles.css room block: {why}' for part in room for why in room_look_problems(part)]
    problems += [f'styles.css paper block: {why}' for part in paper for why in paper_look_problems(part)]
    # The rooms name fonts for their titles. The Arabic pages keep their own letters, and the lists for them must be there.
    for end, fonts in ARABIC_FONTS.items():
        if room and not any(':lang(ar)' in s and s.endswith(end) and (p, v) == ('font-family', fonts) for s, p, v in rules(room[0])):
            problems.append(f'styles.css room block: the Arabic letters of the site are missing on {end}')
    for picture in sorted(set(re.findall(r'url\((/media/[^)]*)\)', ''.join(room)))):
        data = (root / picture[1:]).read_bytes() if (root / picture[1:]).is_file() else b''
        if data[8:12] != b'WEBP' and data[4:12] != b'ftypavif' or b'ANIM' in data: # A color profile may stand before the mark of a moving picture.
            problems.append(f'styles.css room block: {picture} is not a still picture')
    problems += [f'styles.css menu block: {why}' for part in menu for why in menu_look_problems(part)]
    problems += [f'styles.css menu block: {why}' for part in menu for why in opening_problems(part)]
    problems += [f'nav.js menu: {why}' for part in MENU.findall(nav) for why in script_problems(part)]
    for path in ('vigil.css', 'vigil.js', 'vigil3d.js', 'vigil-cave.js', 'vigil-candles.js', 'scripts/vigil-candles.src.js'):
        text = (root / path).read_text() if (root / path).is_file() else ''
        for value in sorted(colors(text) - PALETTE):
            problems.append(f'{path}: color #{value} is not in the site palette')
        problems += [f'{path}: {why}' for why in (css_problems(text) if path.endswith('.css') else script_problems(text))]
        if re.search(r'https?://|@import|@font-face|url\(', text):
            problems.append(f'{path}: loads an outside or extra resource')
    if re.search(r'letter-spacing|word-spacing|background-clip\s*:\s*text|text-transform|text-overflow|line-clamp\s*:(?!\s*none)|direction\s*:\s*(?:rtl|ltr)|(?<![-\w])order\s*:|(?:row|column)-reverse|display\s*:\s*none(?![^}]*\}\s*@media|[^}]*\}\s*$)', re.sub(r'\.vg-cord \{ display: none; \}|\[data-sc-vigil\] \{ display: none; \}', '', (root / 'vigil.css').read_text() if (root / 'vigil.css').is_file() else '')):
        problems.append('vigil.css: hides, cuts or reorders words, or changes their form')
    css = (root / 'vigil.css').read_text() if (root / 'vigil.css').is_file() else ''
    problems += [f'vigil.css menu block: {why}' for part in MENU.findall(css) for why in menu_motion_problems(part)]
    css = MENU.sub('', css)
    problems += [f'vigil.css: {why}' for why in opened_look_problems(css)]
    if re.search(r"font-family(?!\s*:\s*'Cormorant Garamond', serif)", css):
        problems.append('vigil.css: uses a font other than the existing prayer serif')
    # Repeating specks can read as Arabic, Hindi or Thai marks.
    if re.search(r'radial-gradient\([^;{}]*?\b0 \.?\d+(?:\.\d+)?px, transparent [0-3](?:\.\d+)?px\)', css):
        problems.append('vigil.css: paints small dots that could be read as marks on letters')
    # The site allows no animated images on content pages, so whatever moves must name the homepage tier.
    problems += [f'vigil.css: {why}' for why in word_problems(css, True)]
    if re.search(r'(?<![-\w])content\s*:(?!\s*(?:""|none|counter\())', css):
        problems.append('vigil.css: adds words through content')
    return problems


def rollback(root, write):
    reference = plain_nav(root)
    if loader_state(root, reference) is None:
        raise SystemExit('FAIL refusing: nav.js is not the baseline with the menu and the exact approved loader. Nothing was written.')
    if write: # The menu does not need the loader and stays.
        text = (root / 'nav.js').read_bytes().decode()
        for loader in (BLOCK, BLOCK.replace('VIGIL_ON = true', 'VIGIL_ON = false')):
            text = text.replace(loader, '')
        (root / 'nav.js').write_bytes(text.encode())
    print('PASS nav.js ' + ('restored to' if write else 'can be restored to') + ' the exact bytes without the loader')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('command', nargs='?', default='check', choices=['check', 'rollback'])
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument('--write', action='store_true', help='with rollback: write the file')
    options = parser.parse_args()
    if options.command == 'rollback':
        return rollback(options.root, options.write)
    problems = check(options.root)
    if problems:
        print('\n'.join(problems[:40]))
        raise SystemExit(f'FAIL {len(problems)} problem(s) against baseline {BASELINE[:8]}')
    print(f'PASS only the agreed files differ from baseline {BASELINE[:8]}; every page and every earlier translation is untouched')


if __name__ == '__main__':
    sys.exit(main())
