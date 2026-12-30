"""Write menu-words.js: the words of the menu, taken from locales/<language>/common.json.

nav.js asks for the file once per page. Run with --write after a change of these messages;
scripts/qa/check_i18n_policy.py refuses a stale file.
"""
import json
import sys
from pathlib import Path

KEYS = ('navigation.menu', 'navigation.closeMenu', 'navigation.novena', 'navigation.beginNovena', 'navigation.languageShort',
        'navigation.toteEmpty', 'navigation.toteCount', 'motion.stop', 'motion.play')


def render(root):
    words = {}
    for code in json.loads((root / 'locales/registry.json').read_text())['locales']:
        common = json.loads((root / f'locales/{code}/common.json').read_text())
        words[code] = {key: common[key] for key in KEYS}
    return 'window.SC_MENU_WORDS = ' + json.dumps(words, ensure_ascii=False, separators=(',', ':')) + ';\n'


if __name__ == '__main__':
    ROOT = Path(__file__).resolve().parents[2]
    TARGET, text = ROOT / 'menu-words.js', render(ROOT)
    if '--write' in sys.argv:
        TARGET.write_text(text)
    elif not TARGET.is_file() or TARGET.read_text() != text:
        raise SystemExit('menu-words.js is stale. Run python3 scripts/i18n/menu_words.py --write')
    print('Menu words match their catalogs.')
