"""Deliberate breaks for the Vigil guard, each on a throwaway copy of the changed files.

The comparison with the live version belongs to the release of this design alone, so it runs only with VIGIL_RELEASE=1.
Otherwise the next ordinary edit of nav.js or styles.css would be refused. The lasting rules are always checked.
"""
import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import check_design_parity as guard

ROOT = Path(__file__).resolve().parents[2]


def baseline_present():
    return subprocess.run(['git', '-C', str(ROOT), 'cat-file', '-e', guard.BASELINE + '^{tree}'], capture_output=True).returncode == 0


class LastingRulesTest(unittest.TestCase):
    def test_the_design_keeps_its_rules(self):
        self.assertEqual(guard.lasting(ROOT), [])

    def test_shared_feature_queries_keep_their_contents_under_review(self):
        for question in ('selector(&) and (animation-composition: add)', 'not selector(&)', 'not selector(:nth-child(1 of a))'):
            with self.subTest(question=question):
                start = '@supports ' + question + ' { '
                self.assertEqual(guard.css_problems(start + 'p { margin: 0; } }'), [])
                self.assertTrue(guard.css_problems(start + 'p { color: red; } }'))
        self.assertTrue(guard.css_problems('@supports selector(&) { p { margin: 0; } }'))
        self.assertTrue(guard.css_problems('p { color: selector(&); }'))

    def test_only_the_two_plain_header_feature_checks_are_known(self):
        for query in ('&', ':nth-child(1 of a)'):
            header = '@supports not selector(' + query + ')'
            self.assertEqual(guard.css_problems(header + ' { main { margin: 0; } }'), [])
            self.assertTrue(guard.css_problems(header + ' { main { color: red; } }'))
            self.assertTrue(guard.css_problems(header + ' { main { color: unknown(1); } }'))
        self.assertTrue(guard.css_problems('@supports not selector(x) { main { margin: 0; } }'))
        self.assertTrue(guard.css_problems('main { --x: selector(&); }'))

    def test_hidden_faded_and_moving_words_are_found(self):
        for rule in ('main p { display: none; }', 'main p { DISPLAY: NONE; }', '@media print { main p { display: none } }', 'main p { visibility: hidden; }', 'main p { opacity: 0; }',
                     'main p { opacity: .3; }', 'main p { font-size: 0; }', 'main { direction: ltr; }', 'main { unicode-bidi: bidi-override; }', 'main p { font: 1rem Arial; }',
                     'main p { -webkit-animation: a 1s infinite; }', 'main p { ANIMATION: a 1s; }', 'main p { transition: color 1s; }', 'main p { mix-blend-mode: difference; }',
                     '[data-vigil="full"] main h2, main p { transition: color 1s; }', '@view-transition { navigation: auto; }'):
            self.assertTrue(guard.word_problems(rule, True), rule)
        for rule in ('.sc-vigil .vg-cord { display: none; }', '.sc-vigil main::before { opacity: .4; }', '.sc-vigil[data-vigil="full"] main h2 { transition: color 1s; }', 'main p { font-size: 0.9rem; opacity: 1; }'):
            self.assertEqual(guard.word_problems(rule, True), [], rule)
        self.assertTrue(guard.word_problems('.sc-vigil[data-vigil="full"] main h2 { transition: color 1s; }', False))
        self.assertTrue(guard.css_problems('main { --c1: red; }'))
        self.assertTrue(guard.script_problems('el.animate([], 100)'))

    def test_the_stop_button_goes_only_when_the_device_asks_for_less_motion(self):
        rule = '#sc-bar#sc-bar#sc-bar .sc-motion.sc-motion { display: none; }'
        self.assertEqual(guard.STOP_BUTTON_AWAY, '@media (prefers-reduced-motion: reduce) { ' + rule + ' }')
        self.assertEqual(guard.menu_look_problems(guard.STOP_BUTTON_AWAY), [])
        for other in (rule, '@media (prefers-reduced-motion: no-preference) { ' + rule + ' }', '@media (max-width: 400px) { ' + rule + ' }',
                      guard.STOP_BUTTON_AWAY.replace('motion.sc-motion', 'menu-place'), guard.STOP_BUTTON_AWAY.replace(' {', ', #sc-bar .sc-menu-btn {', 1).replace('reduce), ', 'reduce) ').replace('.sc-motion.sc-motion', '.sc-motion.sc-motion, #sc-bar .sc-menu-btn'),
                      guard.STOP_BUTTON_AWAY + ' ' + guard.STOP_BUTTON_AWAY):
            self.assertTrue(guard.menu_look_problems(other), other)

    def test_the_menu_may_close_its_header_and_nothing_else(self):
        for rule in ('main p { display: none; }', 'main p { color: #231d16; }', '.footer a { visibility: hidden; }', '.topbar a, main a { display: none; }', '.topbar a { content: "Menu"; }',
                     '.topbar a { text-transform: uppercase; }', '.topbar a { letter-spacing: 1px; }', '.topbar a { order: 2; }', '.topbar a { color: #7c3aed; }', '.topbar a { color: red; }',
                     '.topbar a { font-family: Arial; }', '.topbar a { background: url(/a.png); }', '.topbar a { transition: color 1s; }', '.topbar a { animation: spin 1s infinite; }',
                     '@keyframes sc-menu-late { to { opacity: 0; } }', 'main a { position: absolute; }', 'main a { position: fixed; }',
                     '.topbar .links { display: none; }', '#sc-bar .sc-menu-place { visibility: hidden; }', '#sc-bar .nav-sub a { opacity: 0; }', '#sc-bar a { color: Canvas; }', '@media (forced-colors: active) { #sc-bar a { color: red; } }', '#sc-bar :is(.sc-menu-tiles, .brand) { display: none; }', '#sc-bar #sc-language-switcher { clip-path: inset(50%); }',
                     '.sc-menu-day main p { color: #231d16; }', '@media print { .topbar .links { display: none; } }', '.floating-audio { max-block-size: 0; }', '.floating-audio { height: 0; }'):
            self.assertTrue(guard.menu_look_problems(rule), rule)
        for rule in ('#sc-bar .nav-sub { display: none; }', '@media (forced-colors: active) { #sc-bar::before { background: Canvas; } }', '#sc-bar .sc-menu-sheet { visibility: hidden; opacity: 0; }', '.sc-menu-wide #sc-bar :is(.nav-chev, .sc-menu-go) { visibility: hidden; }', '#sc-bar a { backdrop-filter: blur(20px) saturate(1.25); order: 0; letter-spacing: normal; }', '.footer { padding-block-end: calc(6rem + env(safe-area-inset-bottom)); }',
                     'body > .topbar > .nav > :is(.links, .scs-trigger) { visibility: hidden; animation: sc-menu-late 0s 4s forwards; }', '.topbar a { transition: none; }', '@media print { .topbar :is(.sc-menu-btn, .sc-menu-tiles) { display: none; } }',
                     'body > nav.cta-row { position: relative; z-index: 1; }', '.floating-audio { max-block-size: calc(100dvh - 92px); overflow: hidden auto; overscroll-behavior: contain; }'):
            self.assertEqual(guard.menu_look_problems(rule), [], rule)

    def test_the_room_may_shine_and_its_words_stay(self):
        for rule in ('main p { color: #12ab34; }', 'main p { color: red; }', '> h1 { color: hsl(20 50% 50%); }', '> h1 { opacity: .4; }', '> h1, > .prayer-room { opacity: 0; }', '> h1 { visibility: hidden; }', '> p { display: none; }', '> p { display: none !important; }',
                     '> p { font-size: 0; }', '> p { max-height: 0; }', '> p { clip-path: inset(50%); }', '> h1 { direction: rtl; }', '> h1 { font: 700 1px \'Room Title\'; }', '> h1 { font-family: Arial; }', '> p { text-transform: none; }', '> p { letter-spacing: .045em; }', '> .kicker { letter-spacing: .2em; }',
                     '> h1::after { content: "a"; }', '> h1::after { content: "b"; visibility: hidden; }', '> h1::after { content: "a"; visibility: hidden; } main { > h1::after { content: "a"; } }',
                     '> p { filter: blur(8px); }', '> p { transform: translateY(-300vh); }', '> p { translate: -300vw; }', '> p { text-indent: -999px; }', '> p { content-visibility: hidden; }', '> p { mask: linear-gradient(transparent, #000); }', '> h1 { &:hover { color: #fff7e3; } color: red; }',
                     'main h2.vg-lit { opacity: 0; }', ':root:lang(ar) & > h1 { font-family: \'Cormorant Garamond\', serif; }', '> h1 { word-spacing: 1em; }', '> h1 { text-overflow: ellipsis; }', '> h1 { -webkit-line-clamp: 2; }', '> h1 { background-clip: text; }', '> h1 { order: 2; }', '> h1 { mix-blend-mode: difference; }', '> h1 { writing-mode: vertical-rl; }',
                     '&::after { background: image-set("https://x.example/a.webp" type("image/webp")); }', '&::after { background: URL(https://x.example/a.webp); }', "@font-face { font-family: 'Room Naskh'; src: local('Arial'), url(/a.woff2); }", '> h1 { transition: opacity .9s; }', '> .prayer-room { transition: opacity 4s; }', '> .prayer-room { animation: a 1s infinite; }', '> .prayer-room, > h1 { transition: opacity .9s; }',
                     '&::after { background: url(https://x.example/a.webp); }', '&::after { background: url(/media/news/a.webp); }', '&::after { background: url(/media/sky/a.gif); }', "@font-face { font-family: 'Room Title'; src: url(/fonts/a.woff2); }", "@font-face { font-family: 'Other'; src: local('Arial'); }", '@import "a.css";'):
            self.assertTrue(guard.room_look_problems(rule), rule)
        for rule in ('> .prayer-room { opacity: 0; transition: opacity .9s; }', '> .living-sky.is-lit { opacity: 1; }', '> h1::after { content: "a"; position: absolute; visibility: hidden; font: 700 1px \'Room Title\'; }', '> .kicker { letter-spacing: .045em; color: #e6c98d; }',
                     '&::after { --first: url(/media/prayer/first-tall.webp); }', "@font-face { font-family: 'Room Label Android'; font-weight: 100 900; src: local('Roboto-Bold'), local('Roboto'); }", '&::before { backdrop-filter: blur(16px) saturate(1.25); }',
                     '&:hover { filter: brightness(1.12); }', '> .cta-row { transform: translateY(min(14px, .875rem)); }', ":root:lang(ar) & > h1 { font-family: 'Noto Naskh Arabic', 'Room Naskh', 'Room Naskh Apple', serif; }", ":root:lang(ar) & > h1::after { font-family: 'Room Naskh'; }"):
            self.assertEqual(guard.room_look_problems(rule), [], rule)

    def test_the_mountain_moves_only_the_picture_and_uses_its_own_palette(self):
        for rule in (
            'main p { color: #fff8e6; }', '.pv-cave, .prayer-room { color: #fff8e6; }',
            '.pv-cave { color: #12ab34; }', '.pv-head { color: red; }', '.pv-head { color: hsl(41 90% 76%); }',
            '.pv-verse { opacity: .5; }', '.pv-cave span { opacity: 0; }', '.pv-head { visibility: hidden; }',
            '.pv-caption { display: none; }', '.pv-stage > :not(.pv-head), .pv-caption { display: none !important; }',
            '.pv-wide-only { display: none; }', '.pv-flow-only { display: none; }', '.pv-verse { display: none; }',
            '.pv-head h1 { max-height: 0; }', '.pv-head h1 { line-clamp: 1; }', '.pv-verse { font-size: 0; }',
            '.pv-head { color: transparent; }', '.pv-head { color: #fff7e300; }', '.pv-cave { font-family: Arial; }', '.pv-head { text-transform: uppercase; }',
            '.pv-verse { text-indent: -999px; }', '.pv-verse { letter-spacing: .1em; }', '.pv-head { direction: rtl; }',
            '.pv-blessing { order: 2; }', '.pv-cave::before { content: "Peace"; }', '@import "a.css";',
            '.pv-picture { background: url(https://example.org/a.avif); }', '.pv-stage { --first: url(/media/prayer/first-tall.avif); }',
            '.pv-cave { background: url(/media/prayer/valley-first-wide.avif); }', '.pv-head { filter: url(#pv-evening); }',
            '.pv-cave { --ink: attr(data-ink); }', '.pv-cave { mask-image: none; }', '.pv-head { transform: translate(0,1px); }', '.pv-head { translate: 0 1px; }',
            '.pv-cave { transform: var(--drift); }', '.pv-stage.is-live .pv-canvas, .pv-cave { transition: opacity .45s ease-out; }',
            '.pv-stage.can-fade .pv-plate { transition: opacity 1s; }', '.pv-cave { transition: opacity .38s; }',
            '.pv-cave { mix-blend-mode: screen; }', '.pv-plate { -webkit-animation: pan 1s; }', '@keyframes pan { to { opacity: 1; } }',
        ):
            with self.subTest(rule=rule):
                self.assertTrue(guard.valley_look_problems(rule))
        for rule in (
            '.pv-picture { background: url(/media/prayer/valley-first-wide.avif); }',
            '@media (max-height: 439px), (max-height: 559px) and (orientation: landscape) { .pv-art { order: 1; } }',
            '.pv-stage.can-fade .pv-plate { transition: opacity .38s; }', '.pv-head { color: #fff8e6; }',
            '.is-live .pv-cave i { transform: var(--drift); }',
        ):
            with self.subTest(rule=rule):
                self.assertEqual(guard.valley_look_problems(rule), [])
                self.assertTrue(guard.paper_look_problems(rule))
        for rule in ('.pv-head { color: #fff8e6; }', '.pv-stage.can-fade .pv-plate { transition: opacity .38s; }'):
            self.assertTrue(guard.look_problems(rule))
            self.assertTrue(guard.room_look_problems(rule))
            self.assertTrue(guard.menu_look_problems(rule))

    def test_only_the_name_crossed_by_the_blessing_recedes_and_returns(self):
        script = (ROOT / 'prayer-well.js').read_text()
        self.assertEqual(guard.valley_fade_problems(script), [])
        for before, after in (
            ('show(again, 850)', 'show(label, 850)'), ('{ opacity: 0 }', '{ transform: 0 }'),
            ('W05', 'W03'), ('T11', 'T09'), ('W05] span', 'W05]'), ('age > 3.5', 'age > 2'), ('age < 8.2', 'age < 12'),
            ("=== 'absolute'", "=== 'relative'"), (' / .3,', ' / 2,'), (' / .6)', ' / 8)'),
            ("bright.style.removeProperty('opacity')", 'null'), ('letters(time);', 'letters(6);'),
        ):
            with self.subTest(before=before):
                self.assertIn(before, script)
                self.assertTrue(guard.valley_fade_problems(script.replace(before, after)))

    def test_the_whole_guard_asks_these_rules(self):
        """Each break stands in a copy of the real stylesheet; everything else is the real folder."""
        css, sky = (ROOT / 'styles.css').read_text(), 'media/sky/heaven-wide.webp'
        breaks = {
            'a disabled header fallback': ('animation-duration: .01ms !important;', 'animation: none !important;'),
            'a lost stop mark': ('/* calm:start */', ''),
            'motion while stopped': ('/* calm:end */', 'html[data-sc-still] body { animation: spin 1s; }\n/* calm:end */'),
            'a global stop': ('html[data-sc-still] body *::after {', 'body *::after {'),
            'a word hidden in the room': ('/* room:end */', 'main > .hero > h1 { visibility: hidden; }\n/* room:end */'), 'a color behind a nested block': ("@media (width >= 22.1em) { --fit: 8.51; }", "@media (width >= 22.1em) { --fit: 8.51; } color: black;"),
            'a word hidden on paper': ('/* paper:end */', '@media print { main p { display: none; } }\n/* paper:end */'), 'a lost mark': ('/* room:end */\n', ''), 'a lost paper mark': ('/* paper:start */\n', ''),
            'a missing picture': ('--first: url(/media/prayer/first-tall.webp);', '--first: url(/media/prayer/first-gone.webp);'), 'Latin fonts for Arabic titles': ("font-family: 'Noto Naskh Arabic', 'Room Naskh', 'Room Naskh Apple', serif; ", ''), 'a second room': ('/* heaven:end */', '/* room:start */\nmain p { opacity: 0; }\n/* room:end */\n/* heaven:end */'),
            'a lost mark of the doors': ('/* ways:start */\n', ''), 'a door that moves by itself': ('/* ways:end */', '.way-door { transition: transform 1s; }\n/* ways:end */'),
            'a foreign color on a door': ('/* ways:end */', '.way-door { color: #00ff00; }\n/* ways:end */'), 'a picture from the stylesheet': ('/* ways:end */', '.way-view { background: url("/media/ways/caves.webp"); }\n/* ways:end */'),
        }
        with tempfile.TemporaryDirectory() as folder:
            copy = Path(folder)
            for one in ROOT.iterdir():
                if one.name not in ('styles.css', 'media', 'prayer-valley.css'):
                    os.symlink(one, copy / one.name)
            for name in {'prayer', 'sky', 'menu'}:
                shutil.copytree(ROOT / 'media' / name, copy / 'media' / name)
            (copy / 'styles.css').write_text(css)
            valley = (ROOT / 'prayer-valley.css').read_text()
            for wrong in ('', valley + valley, valley + 'main { color: red; }',
                          valley.replace('/* valley:end */', '.pv-cave { display: none; }\n/* valley:end */')):
                (copy / 'prayer-valley.css').write_text(wrong)
                self.assertTrue(guard.lasting(copy), 'the mountain stylesheet must stay complete and confined')
            (copy / 'prayer-valley.css').write_text(valley)
            self.assertEqual(guard.lasting(copy), [])
            for name, (old, new) in breaks.items():
                self.assertEqual(css.count(old), 1, name)
                (copy / 'styles.css').write_text(css.replace(old, new))
                self.assertTrue(guard.lasting(copy), name)
            (copy / 'styles.css').write_text(css)
            still = (copy / sky).read_bytes()
            (copy / sky).write_bytes(still[:12] + b'VP8X' + bytes(600) + b'ANIM' + still[12:])
            self.assertTrue(guard.lasting(copy), 'a moving picture, its mark behind a color profile')

    def test_a_keyframe_that_browsers_ignore_opens_nothing(self):
        menu = guard.MENU.findall((ROOT / 'styles.css').read_text())[0]
        self.assertTrue(guard.opening_problems(re.sub(r'(@keyframes sc-menu-late \{ to \{[^}]*visibility: visible)', r'\1 !important', menu)))

    def test_the_colors_and_pictures_of_the_room_stay_in_the_room(self):
        for rule in ('main p { color: #e6c98d; }', 'main { background: url(/media/prayer/first-tall.webp); }', 'main > .prayer-room { transition: opacity .9s; }'):
            self.assertTrue(guard.look_problems(rule), rule)
        look = (ROOT / 'styles.css').read_text()
        for name in ('room', 'paper', 'valley'):
            for mark in ('start', 'end'):
                block = f'/* {name}:{mark} */\n'
                self.assertEqual(look.count(block), int(name != 'valley'), block)
                self.assertEqual((ROOT / 'prayer-valley.css').read_text().count(block), int(name == 'valley'), block)

    def test_paper_is_only_made_plain(self):
        for rule in ('main p { color: #000; }', '@media screen { main p { color: #000; } }', '@media print { main p { display: none; } }', '@media print { main p { display: none !important; } }', '@media print { main p { color: #fff7e3; } }', '@media print { main p { font-size: 1px; } }', '@media print { main p { color: #000; } } main p { color: #000; }'):
            self.assertTrue(guard.paper_look_problems(rule), rule)
        self.assertEqual(guard.paper_look_problems('@media print { main > .hero::after, main > .hero > [data-sc-vigil] { display: none !important; } main p { color: #000 !important; background: none !important; } }'), [])
        self.assertTrue(guard.menu_look_problems('@media print { .topbar .links { display: none !important; } }'))
        self.assertEqual(guard.menu_look_problems('@media print { ' + guard.NAME_ON_PAPER + ' { display: none !important; } }'), [])

    def test_what_the_closed_line_hides_must_open_again(self):
        menu = guard.MENU.findall((ROOT / 'styles.css').read_text())[0]
        self.assertEqual(guard.opening_problems(menu), [])
        for lost in ('.sc-menu-sheet { visibility: visible;', '+ .nav-sub { display: block;', 'position: static; visibility: visible;'):
            self.assertIn(lost, menu)
            self.assertEqual(len(guard.opening_problems(menu.replace(lost, lost.replace('visible', 'inherit').replace('block', 'none')))), 1, lost)

    def test_the_photographs_are_small_and_complete(self):
        self.assertEqual({p.relative_to(ROOT).as_posix() for p in (ROOT / 'media/menu').iterdir()}, set(guard.MENU_PHOTOS))

    def test_what_the_menu_opens_changes_only_its_light(self):
        for rule in ('.scs-root .scs-row { display: none; }', '.sc-menu-day .scs-root .scs-chip { padding: 0; }', '.scs-panel { width: 10px; }', '#sc-install-hint { bottom: 0; }', '.scs-title { opacity: 0; }'):
            self.assertTrue(guard.opened_look_problems(rule), rule)
        for rule in ('.sc-menu-day .scs-root .scs-row { background: #fff7e3; color: #231d16; }', '#sc-install-hint { background: #fff7e3 !important; }', '.topbar .scs-trigger::after { inset: 0; }'):
            self.assertEqual(guard.opened_look_problems(rule), [], rule)

    def test_the_menu_moves_shortly_and_alone(self):
        calm = '@media screen and (prefers-reduced-motion: no-preference) { %s }'
        for rule in ('.sc-menu .topbar { transition: transform .2s ease; }', calm % 'main p { transition: transform .2s ease; }', calm % '.sc-menu .topbar { transition: transform .4s ease; }',
                     calm % '.sc-menu .topbar { transition: width .2s ease; }', calm % '.sc-menu-open .sc-menu-sheet { transition: opacity .4s ease; }', calm % '.sc-menu-afloat .brand { transition: transform .4s ease; }',
                     calm % '.sc-menu .sc-menu-fire { animation: sc-menu-breathe 4.8s ease-in-out 9; }', calm % '.sc-vigil[data-vigil="full"] .sc-menu-fire { animation: sc-menu-breathe 4.8s ease-in-out infinite; }', calm % '.sc-vigil[data-vigil="full"] .sc-menu-fire { animation: sc-menu-breathe 4.8s ease-in-out 20; }', calm % '.sc-menu .topbar { animation: a .2s infinite; }', '@keyframes sc-menu-in { from { height: 0; } }',
                     calm % '.sc-menu .topbar, main { animation: a .2s; }'):
            self.assertTrue(guard.menu_motion_problems(rule), rule)
        for rule in ('.sc-menu .topbar { transition: transform .25s cubic-bezier(.2, .8, .2, 1), color .1s ease; }', '.sc-menu-afloat .brand { transition: transform .25s ease, color .4s ease; }', '.sc-menu-open .sc-menu-tall { animation: sc-menu-in .4s ease; }',
                     '.sc-vigil[data-vigil="full"]:not(.sc-menu-away) .sc-menu-fire { animation: sc-menu-breathe 4.8s ease-in-out 9; }'):
            self.assertEqual(guard.menu_motion_problems(calm % rule + ' @keyframes sc-menu-in { from { opacity: 0; } }'), [], rule)

    def test_the_menu_keeps_to_its_marked_parts(self):
        nav = (ROOT / 'nav.js').read_text()
        self.assertIn(len(guard.MENU.findall(nav)), (1, 2, 3, 4)) # The menu itself, and at most one question in each older rule.
        self.assertNotIn('sc-menu', guard.MENU.sub('', nav))

    def test_the_words_of_the_menu_come_from_the_catalogs(self):
        done = subprocess.run(['python3', str(ROOT / 'scripts/i18n/menu_words.py')], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr)


@unittest.skipUnless(os.environ.get('VIGIL_RELEASE') == '1', 'NOT RUN: compares with the live version, for the release of this design only (VIGIL_RELEASE=1)')
@unittest.skipUnless(baseline_present(), 'NOT RUN: this shallow checkout does not hold the baseline commit')
class DesignParityTest(unittest.TestCase):
    """The copy shares the repository's objects read-only and has its own index and files."""

    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.copy = Path(cls.temp.name) / 'site'
        subprocess.run(['git', 'clone', '-q', '--shared', '--no-checkout', str(ROOT), str(cls.copy)], check=True)
        run = lambda *a: subprocess.run(['git', '-C', str(cls.copy), *a], check=True, capture_output=True)
        run('sparse-checkout', 'set', '--no-cone', '/*.html', '/nav.js', '/styles.css', '/home.css', '/ar/', '/locales/*/common.json', '/scripts/', '/tests/', '/sitemap.xml')
        run('checkout', '-q', guard.BASELINE)
        pictures = set(re.findall(r'url\(/(media/(?:prayer|sky)/[^)]*)\)', (ROOT / 'styles.css').read_text()))
        for name in guard.ADDED | guard.CHANGED | guard.MENU_FILES | {'nav.js'} | pictures:
            (cls.copy / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, cls.copy / name)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def broken(self, name, change):
        path = self.copy / name
        original = path.read_bytes() if path.exists() else None
        try:
            change(path)
            return guard.check(self.copy)
        finally:
            path.unlink(missing_ok=True) if original is None else path.write_bytes(original)

    def swap(self, old, new):
        def change(path):
            text = path.read_text()
            self.assertIn(old, text)
            path.write_text(text.replace(old, new, 1))
        return change

    def test_clean_copy_passes(self):
        self.assertEqual(guard.check(self.copy), [])

    def test_one_arabic_word_changed(self):
        self.assertIn('ar/index.html', ' '.join(self.broken('ar/index.html', self.swap('مار شربل', 'مار'))))

    def test_one_catalog_changed(self):
        self.assertTrue(self.broken('locales/ar/common.json', self.swap('الرئيسية', 'رئيسية')))
        self.assertTrue(self.broken('locales/ar/common.json', self.swap('"navigation.menu"', '"navigation.other"')))

    def test_hreflang_removed(self):
        self.assertTrue(self.broken('index.html', self.swap('<link rel="alternate" hreflang="ar" href="https://marsharbel.com/ar/" />', '')))

    def test_page_deleted(self):
        self.assertTrue(self.broken('history.html', lambda p: p.unlink()))

    def test_unexpected_file(self):
        self.assertTrue(self.broken('surprise.html', lambda p: p.write_text('x')))

    def test_private_site_notes_are_refused(self):
        def add(path):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text('notes')
        self.assertIn('docs/knowledge/site/README.md: unexpected', ' '.join(self.broken('docs/knowledge/site/README.md', add)))

    def test_an_earlier_lesson_cannot_be_changed(self):
        self.assertIn('earlier lesson', ' '.join(self.broken('docs/LESSONS.md', lambda p: p.write_text('x' + p.read_text()))))

    def test_foreign_color_outside_resource_and_type_change(self):
        for extra in ('.sc-vigil a{color:#7c3aed}', '.sc-vigil a{background:url(https://x.example/a.png)}', '.sc-vigil h1{letter-spacing:2px}', '.sc-vigil main p{display:none}'):
            self.assertTrue(self.broken('vigil.css', lambda p, e=extra: p.write_text(p.read_text() + e)), extra)

    def test_words_cannot_be_added_cut_or_reordered_by_css(self):
        for extra in ('p::before { content: "New"; }', 'p { text-transform: uppercase; }', 'p { text-overflow: ellipsis; }', 'main { order: 2; }',
                      'main { flex-direction: row-reverse; }', 'p { -webkit-line-clamp: 2; }', 'p { font-family: Arial; }'):
            self.assertTrue(self.broken('vigil.css', lambda p, e=extra: p.write_text(p.read_text() + '\n.sc-vigil ' + e)), extra)

    def test_named_color_in_a_script_is_refused(self):
        self.assertTrue(self.broken('vigil.js', lambda p: p.write_text(p.read_text() + "\n// x.fillStyle = 'purple';")))

    def test_specks_behind_words_are_refused(self):
        extra = '\n.sc-vigil body { background: radial-gradient(circle, #fff7e3 0 .6px, transparent 1.2px) 0 0 / 200px 200px; }'
        self.assertTrue(self.broken('vigil.css', lambda p: p.write_text(p.read_text() + extra)))

    def test_the_stylesheets_are_protected(self):
        self.assertTrue(self.broken('styles.css', self.swap('--theme-page: #1d1a17;', '--theme-page: #1d1a18;')))
        self.assertTrue(self.broken('styles.css', lambda p: p.write_text(p.read_text() + '\np{display:none}')))
        for rule in ('main p { display: none; }', 'main p::after { content: "x"; }', 'main { animation: a 1s; }', 'main { color: #12ab34; }', 'main p { text-transform: uppercase; }'):
            self.assertTrue(self.broken('styles.css', self.swap('/* heaven:end */', rule + '\n/* heaven:end */')), rule)
        self.assertTrue(self.broken('home.css', lambda p: p.write_text(p.read_text().replace('.topbar{', '.topbarx{', 1))))

    def test_animation_on_content_pages_is_refused(self):
        extra = '\n.sc-vigil main .hero::before { animation: vg-rise 2s; }'
        self.assertTrue(self.broken('vigil.css', lambda p: p.write_text(p.read_text() + extra)))

    def test_navigation_edited_outside_the_block(self):
        self.assertTrue(self.broken('nav.js', self.swap("classList.remove('open')", "classList.add('open')")))

    def test_rollback_restores_exact_bytes(self):
        path = self.copy / 'nav.js'
        current = path.read_bytes()
        try:
            guard.rollback(self.copy, True)
            self.assertEqual(guard.MENU.sub('', path.read_text()), guard.plain_nav(ROOT))
            self.assertEqual(guard.MENU.findall(path.read_text()), guard.MENU.findall(current.decode()), 'the menu does not need the loader and stays')
        finally:
            path.write_bytes(current)

    def test_rollback_refuses_a_later_edit(self):
        path = self.copy / 'nav.js'
        current = path.read_bytes()
        edited = current + b'\n// a later edit by someone else\n'
        try:
            path.write_bytes(edited)
            with self.assertRaises(SystemExit):
                guard.rollback(self.copy, True)
            self.assertEqual(path.read_bytes(), edited)
        finally:
            path.write_bytes(current)

    def test_rollback_refuses_every_change_to_the_loader_area(self):
        path = self.copy / 'nav.js'
        current = path.read_bytes()
        others = {
            'a separate later block': current + b"\n(function () {\n  window.other = 1;\n})();\n",
            'an edit inside the loader': current.replace(b'script.async = true;', b'script.async = false;'),
            'a repeated loader': current + guard.BLOCK.encode(),
            'text before the loader': current.replace(b'\n/* Vigil: decorative', b'\n// note\n/* Vigil: decorative'),
        }
        try:
            for name, edited in others.items():
                self.assertNotEqual(edited, current, name)
                path.write_bytes(edited)
                self.assertTrue(guard.check(self.copy), name)
                with self.assertRaises(SystemExit, msg=name):
                    guard.rollback(self.copy, True)
                self.assertEqual(path.read_bytes(), edited, name)
            path.write_bytes(current.replace(b'VIGIL_ON = true', b'VIGIL_ON = false'))
            self.assertEqual(guard.check(self.copy), [])
        finally:
            path.write_bytes(current)

    def test_other_color_forms_are_refused(self):
        for extra in ('hsl(270 80% 50%)', 'HSL(270 80% 50%)', 'RGB(12 34 200)', 'rgb(50% 0% 90%)', 'color-mix(in srgb, #d3b26e, #1d1a17)', 'light-dark(#fff, #000)',
                      'purple', 'rebeccapurple', 'tomato', 'DodgerBlue', 'Canvas', 'rgb(from #d3b26e r g b)', 'device-cmyk(0 1 1 0)'):
            self.assertTrue(self.broken('vigil.css', lambda p, e=extra: p.write_text(p.read_text() + f'\n.sc-vigil a {{ color: {e}; }}')), extra)

    def test_shader_palette_changes_are_refused(self):
        self.assertTrue(self.broken('vigil3d.js', self.swap('vec3(211,178,110)/255.', 'vec3(40,200,90)/255.')))
        self.assertTrue(self.broken('vigil3d.js', self.swap('const vec3 gold = vec3(211,178,110)/255.;', 'const vec3 gold = vec3(.1,.8,.3);')))

    def test_disguised_colors_are_refused(self):
        for name, extra in (
                ('vigil.css', '\nh1{color:RGB(255,0,0)}'), ('vigil.css', '\nh1{color:r\\65 d}'), ('vigil.css', '\nh1{color:#F00}'),
                ('vigil.js', "\nel.style.color='RGB(0,255,0)';"), ('vigil.js', "\nel.style.border='1px solid red';"),
                ('vigil.js', "\nel.style.color='\\x72ed';"), ('vigil.js', "\nel.style.color='rgb(100% 0% 0%)';"),
                ('vigil3d.js', '\nvec3 shade = vec3(1.,0.,0.);'), ('vigil3d.js', '\nvec4 shade = vec4(0.,1.,0.,1.);'),
                ('vigil3d.js', '\nshade = vec3(1.);'), ('vigil3d.js', '\ngl.clearColor(1, 0, 0, 1);')):
            self.assertTrue(self.broken(name, lambda p, e=extra: p.write_text(p.read_text() + e)), extra)
        self.assertTrue(self.broken('styles.css', self.swap('/* heaven:end */', 'h1{color:RGB(255,0,0)}\n/* heaven:end */')))

    def test_missing_or_damaged_reference_fails_closed(self):
        real = guard.BASELINE
        try:
            guard.BASELINE = '0' * 40
            with self.assertRaises(SystemExit):
                guard.check(self.copy)
            with self.assertRaises(SystemExit):
                guard.rollback(self.copy, True)
        finally:
            guard.BASELINE = real


if __name__ == '__main__':
    unittest.main()
