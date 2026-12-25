#!/usr/bin/env python3
"""Guards G1 and G3 for the Vigil visual layer (docs/specs/vigil-visual-revamp.md).

check     Fail if anything except the agreed files differs from the baseline commit, if nav.js carries any
          change besides the one loader block, or if a color outside the site palette is used.
rollback  Print or write baseline nav.js. Refuses when the reference is damaged or nav.js has other edits.
Standard library only, and it never edits a baseline to get a pass.
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

BASELINE = '3bef2d3f4fd5cf0d32fd12fa56460ac405965eee'
# test_derived_fresh.py: its fixture lacked the credential scanner that the pre-push hook now runs, so every push was refused.
# restore_dependency_symlink.sh: its checks did nothing in the shell that macOS ships, so its test refused every push from a Mac.
# travel-hub.spec.js, travel-english-disclosure.spec.js: the menu panel is light now, so they expect dark ink; both measure the real contrast.
# testimony_ui.mjs: the outline of a missing field is a darker red; the test measures that it can be seen.
CHANGED = {'nav.js', 'styles.css', 'home.css', 'docs/LESSONS.md', 'scripts/qa/test_derived_fresh.py', 'scripts/ci/restore_dependency_symlink.sh', 'tests/travel-hub.spec.js',
           'tests/travel-english-disclosure.spec.js',
           'scripts/tests/testimony_ui.mjs'}
LOOK = ('\n/* heaven:start */\n', '/* heaven:end */\n')
ADDED = {
    'vigil.css', 'vigil.js', 'vigil3d.js', 'scripts/build-vigil-tiers.mjs', 'scripts/qa/vigil-tiers.json',
    'scripts/qa/check_design_parity.py', 'scripts/qa/test_design_parity.py',
    'scripts/qa/vigil_render_parity.cjs', 'scripts/qa/vigil_contrast.cjs', 'tests/vigil.spec.js', 'docs/specs/vigil-visual-revamp.md',
}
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
    script.src = '/vigil.js?v=1';
    script.async = true;
    document.head.appendChild(script);
    var look = document.createElement('link'); /* Asked for together, so the look arrives early. */
    look.rel = 'preload'; look.as = 'style'; look.href = '/vigil.css?v=1';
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


def loader_state(root, reference):
    """'on', 'off' or None. None means nav.js is anything but the baseline plus the exact approved loader."""
    current = (root / 'nav.js').read_bytes()
    if current == (reference + BLOCK).encode():
        return 'on'
    if current == (reference + BLOCK.replace('VIGIL_ON = true', 'VIGIL_ON = false')).encode():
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
    perspective translate3d rotatex rotatey scale scalex brightness drop-shadow is not has lang nth-child nth-of-type media supports and or attr type'''.split())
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


# Directions, positions and mixing weights in the shaders of vigil3d.js. Not colors.
NOT_COLORS = {'.86,1.12,.34', '0.,1.6,0.', '0.,.34,0.', '.34,.69,.635'}


def css_problems(text):
    bare = re.sub(r'/\*.*?\*/|"[^"]*"|\'[^\']*\'', ' ', text, flags=re.S).lower()
    found = ['uses a backslash, which can disguise a name'] if '\\' in bare else []
    for name in set(re.findall(r'([a-z][a-z0-9-]*)\(', bare)) - CSS_FUNCTIONS:
        found.append(f'uses {name}(), which this guard does not know')
    for value in re.findall(r'rgba?\(([^)]*)\)', bare):
        if not re.fullmatch(r'\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+\s*)?', value):
            found.append(f'writes a color as rgb({value.strip()}), which this guard cannot read')
    for prop, value in re.findall(r'[{;]\s*([\w-]+)\s*:([^;{}]*)', bare):
        words = set(re.findall(r'(?<![-\w#])[a-z]+(?![-\w(])', value))
        if prop not in ('transition', 'animation', 'grid-area', 'will-change') and words & COLOR_NAMES:
            found.append(f'uses the named color {sorted(words & COLOR_NAMES)[0]}')
    return found


def rules(text):
    """Every (selector, property, value) in a stylesheet, in lower case and without vendor prefixes, at any depth."""
    bare = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    stack, start, found = [], 0, []
    for at, sign in enumerate(bare):
        if sign == '{':
            stack.append(bare[start:at].strip())
            start = at + 1
        elif sign in ';}':
            name, colon, value = bare[start:at].partition(':')
            if colon and stack:
                found.append((stack[-1].lower(), re.sub(r'^-(webkit|moz|ms|o)-', '', name.strip().lower()), value.strip().lower()))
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
        if status == 'A' and path in ADDED:
            continue
        if status == 'M' and path in CHANGED:
            continue
        problems.append(f'{path}: unexpected change ({status})')
    for path in sorted(ADDED):
        if not (root / path).is_file():
            problems.append(f'{path}: missing')
    if loader_state(root, git(root, 'show', f'{BASELINE}:nav.js').decode()) is None:
        problems.append('nav.js: is not the baseline plus the exact approved loader')
    if not (root / 'docs/LESSONS.md').read_text().startswith(git(root, 'show', f'{BASELINE}:docs/LESSONS.md').decode().rstrip('\n')):
        problems.append('docs/LESSONS.md: an earlier lesson was changed; only additions are allowed')
    # styles.css is the baseline with one design block added at its end. home.css is generated from it; the repo's own
    # freshness gate proves that, and here every rule the baseline had must still be there.
    before, after = git(root, 'show', f'{BASELINE}:styles.css').decode(), (root / 'styles.css').read_text()
    kept, mark, look = after.partition(LOOK[0])
    if kept.rstrip('\n') != before.rstrip('\n') or not mark or not look.endswith(LOOK[1]) or look.count('heaven:') != 1:
        problems.append('styles.css: is not the baseline plus one design block at the end')
    old, new = git(root, 'show', f'{BASELINE}:home.css').decode(), (root / 'home.css').read_text()
    if not new.startswith(old.rstrip('\n')[:-1].rstrip()):
        problems.append('home.css: a rule from the baseline is missing or changed')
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
    problems += [f'styles.css design block: {why}' for why in look_problems(look)]
    for path in ('vigil.css', 'vigil.js', 'vigil3d.js'):
        text = (root / path).read_text() if (root / path).is_file() else ''
        for value in sorted(colors(text) - PALETTE):
            problems.append(f'{path}: color #{value} is not in the site palette')
        problems += [f'{path}: {why}' for why in (css_problems(text) if path.endswith('.css') else script_problems(text))]
        if re.search(r'https?://|@import|@font-face|url\(', text):
            problems.append(f'{path}: loads an outside or extra resource')
    if re.search(r'letter-spacing|word-spacing|background-clip\s*:\s*text|text-transform|text-overflow|line-clamp\s*:(?!\s*none)|direction\s*:\s*(?:rtl|ltr)|(?<![-\w])order\s*:|(?:row|column)-reverse|display\s*:\s*none(?![^}]*\}\s*@media|[^}]*\}\s*$)', re.sub(r'\.vg-cord \{ display: none; \}|\[data-sc-vigil\] \{ display: none; \}', '', (root / 'vigil.css').read_text() if (root / 'vigil.css').is_file() else '')):
        problems.append('vigil.css: hides, cuts or reorders words, or changes their form')
    css = (root / 'vigil.css').read_text() if (root / 'vigil.css').is_file() else ''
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
    reference = git(root, 'show', f'{BASELINE}:nav.js').decode()
    if loader_state(root, reference) is None:
        raise SystemExit('FAIL refusing: nav.js is not the baseline plus the exact approved loader. Nothing was written.')
    if write:
        (root / 'nav.js').write_bytes(reference.encode())
    print('PASS nav.js ' + ('restored to' if write else 'can be restored to') + ' the exact baseline bytes')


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
    print(f'PASS only the agreed files differ from baseline {BASELINE[:8]}; every page and translation file is untouched')


if __name__ == '__main__':
    sys.exit(main())
