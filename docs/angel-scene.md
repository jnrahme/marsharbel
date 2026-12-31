# The scene of /angel-prayers

`angel-start.js`, `angel-scene.js` and `angel-scene.css` draw one scene behind the prayers of [Praying with the Angels](../src/pages/angel-prayers.html). The English wording lives in `locales/en/angel-prayers-copy.json`, the other languages in `locales/<language>/angel-prayers-master-copy.json` ([sources](angel-prayers-sources.md)).

## What it shows

A personal memory of the creator of this site, in the owner's own words: drawn away from the Earth, carried in a beam to the Moon, and there **one** foot, "too big for me to see the other", 500 to 800 metres long, with the beginning of a green silk robe. "I couldn't look above that."

- One foot. No second one, no hand, no face, no wings, nothing above the beginning of the robe. None of it may be added: it was not seen.
- A thick sandal of brown leather with two equally narrow straps: one around the base of the big toe, one over the instep.
- The robe hangs in natural long folds and ends just above the ground. It moves, but nothing rolls across it like a wave.
- White skin that shines, and a little light sparkling out of everything.
- The picture and both straps were approved by the owner on 29 December 2026.
- The way lies under the visitor's finger (the owner, 30 December): "if I scroll down, I get to that foot, and if I scroll up, I get back to the earth." **No part of it ever plays by itself.**

## The pictures in `media/prayer/`

| File | What it is |
| --- | --- |
| `angel-earth-720`, `angel-earth-1200` (avif, webp) | Photograph of the Earth: NASA EPIC camera on DSCOVR, 20 June 2016. The first picture of the page. Windows up to 820 px get the small one (14 KB), so that it comes together with the first words; the scene begins with the same file and takes the large one when everything else is there. |
| `angel-moon` (avif, webp) | Photograph of the Moon: NASA/GSFC/Arizona State University, LROC WAC mosaic of the near side, PIA14011. |
| `angel-tall-*`, `angel-wide-*` | The foot, for upright and for wide windows, made with an image model from the owner's description. `below`: everything but the robe. `robe`: the robe with its edges. `kinds`: skin, leather and ground as red, green and blue. `glow`: the light that leaves the foot, worked out from the picture itself (beams, soft light, light on the ground). |
| `angel-whole-tall`, `angel-whole-wide` | One calm moment of the scene, for visitors for whom nothing moves. |
| `angel-card`, `angel-social` | Pictures for links. |

Rights and changes: [photo rights registry](seo/photo-rights-registry.md).

`PLATES` in `angel-scene.js` holds what was measured in the two pictures of the foot, as parts of their width and height: their size in points; the last row of the cloth and its lowest point; the horizon; where the sole touches the ground; the highest point of the hem; both edges of the foot; the heart of its light; and `sides`, the left and right edge of the cloth at 24 heights. Whoever changes a picture measures again.

## The way under the finger

1. **A tall stretch of the page** (`--way: 550svh`, the lower margin of `.angel-open`), with the picture held behind it (`position: sticky`). The scroll is the browser's own: nothing catches, slows or sends it. `view.way.place` in `angel-start.js` is `scrollY / length of the way`, from 0 (the Earth) to 1 (his foot), and nothing else.
2. **`PATH`** in `angel-start.js` holds the way in numbers: one row for each place. A row holds: the place; the height of the Earth on the screen; ln of its size; the height of our goal on the screen; ln of the Moon's size there; how much steeper we look at its ground than at his foot, in degrees; the width of the light at the Earth and at the goal; its strength; the strength of its foot on the ground. A curve runs through all rows without a halt and without a jump, so a new row may stand anywhere. In wide windows the words come up beside him earlier; there `at()` runs a little ahead, so that he has come nearest before.

   | Place | What one sees |
   | --- | --- |
   | 0 to .09 | The Earth, as in the picture of the page. It turns: the eye floats around it in a figure of eight and never stops. The title floats under it and leaves with the finger. |
   | .09 to .22 | It goes up and falls away. A thread of light begins over Lebanon (`uBeam`; its place in the photograph is worked out from the picture's own coordinates) and opens. |
   | .22 to .36 | One shaft of light, ivory within, green around. Both worlds hang in it. |
   | .36 to .54 | The Moon fills the window. The light touches the place where he stands and goes out over the craters in slow waves. |
   | .54 to .70 | We fall. The eye turns from "straight down" to "along the ground"; the horizon comes. The pillar of light is his robe. |
   | .70 to .84 | Over the plain towards him, until his foot is as wide as the window. |
   | .84 to .95 | He is larger than the window, for more than half a window and without a word. This is the climax: it needs the room. |
   | .95 to 1 | One step back: he stands whole above the title, as on the approved picture. |

3. **The picture follows** `place` in `step()`: 95 % of a movement in 140 ms on the way down, in 70 on the way back. It never lags more than 12 % of the way behind. A jump (the page itself moves more than 12 % of the way between two pictures) is there in the next picture; a hand that throws the page hard is no jump, so nothing hops then. Movement in time (`uT`) and the place on the way have nothing to do with each other.
4. **One title.** `.angel-open` stands before the way without a glass, under the Earth, and fades with the first third of a window. Where letters are so large, or the window so small, that the way to the prayers begins below its edge, it fades later by just as much (`late`), so that everything can be read before it goes. That is asked anew at every step: the header and the letters can still grow after the page has opened. There it is the title, one line and the way to the prayers; Read Aloud and Share are unseen until the landing (they appear for whoever comes with the keyboard, and the button that stops the voice stays while it reads). When the place passes the middle, `is-there` moves the same element to the end of the way (`transform`), where it stands on its glass under his foot. Both times it is out of sight. So there is one `h1`, first in the page.
5. **"Prayers ↓"** (`.angel-skip`) leads to `#prayers` with one tap. The word is the one the homepages already use in every language. It takes no room in the flow, so the page is equally high in both states.
6. **The sign**: a small golden light, the same as at the edge of the homepage, falls along a thread at the lower middle (`angel-sign`), from 0.4 s on.
7. **Before the scene is there** the picture in the page follows the finger with the same numbers (`way.earth()`): it rises and grows small, and from .17 on it waits as a small Earth in the sky, so that no part of the way is ever empty. From .97 on his still picture stands behind the prayers; before that the living foot is still so much larger that two feet would lie on each other when the scene comes. Both pictures share one element; when they change places it gets a new box (`whole()`), so that no layout shift is counted. The same picture takes over again whenever the scene has not yet got what a place needs (`has()` in `angel-scene.js`: the Moon and his foot can come seconds after the Earth): nothing ever stands still under the finger.
8. **The reader's place** is kept in `sessionStorage`: on the way the place, among the prayers the line, or the same words where the page has another height. Turning, resizing, printing, reloading and coming back use it. The way is open in the page itself (`is-way` in its markup; the style sheet opens it only where scripts run and movement is allowed). A small script in the head closes it before the first layout for whoever has stopped the movement, saves data or has no card (its fingerprint stands in the reported policy of `.htaccess`; it waits for `main` and holds nobody up). So a page opened again has its right length at once, and its first picture shows the same words. Chromium puts a page back once more after loading; so the place is held until the letters are there. A link in the page that is pressed meanwhile counts at once: its goal is then the place that is held. Whoever goes on moving without wheel, finger or key (the bar of the window, a helper that scrolls) is let go after a dozen steps.

## How the world is drawn

- `way()` draws everything but him; `place()` draws him. Between .58 and .89 both are needed, and his small lights are left out while he is far off.
- **The ground**: from above it is the photograph of the Moon. Where that gets too coarse, `dust()` lays its own craters over it, twice as fine at every step: patches of the southern highlands (.52 to .62 across, .62 to .79 down in the picture), each from another place, never mirrored or turned, so that no pattern shows and every crater has its light from the same side. A slow blur of the same patch is divided out, that takes the large shadows away. Far from him the ground grows dark, and towards the horizon also softer (`wide`): seen so flat, the bright rims of the craters would be smeared into dashes. The light under him is the brightest thing on it. The angle `uGoal.w` turns the plane from the map into the plain with its horizon. From .79 on the horizon is the one of his picture, and his own ground spreads out from under his foot, as his light does (`own` in `place()`); it covers the window at .89, and only from there on may the window show nothing beyond the edges of his picture. Under the sole lies his shadow: the mask of the foot itself, a little lower and soft, so it follows every curve of the sandal. It gives way to the shadow in his picture as his own ground comes.
- **He** is his approved picture, as large as the Moon under him. From afar his robe goes on above the picture (`row` in `place()`: the rows are stretched more and more towards its upper edge, so the folds turn upright without a bend at one height) and closes with its own left side, mirrored, where both hems are equally low (`uLight.w`; `back` holds the place, measured in the pictures). The seam lies in the dark of a deep fold. Near him nothing is added. Beside and above the picture only its ground goes on; its night ends at its edge (the first `step` in `place()`), otherwise one lighter point in its first column is drawn out into a level line across the sky.
- **The robe above the picture must not become a pole.** One row stretched upwards gives folds as straight as a ruler, all of one width, and from .58 to .72 nothing else of him is to be seen. So four things happen there (`far` in `place()`, 0 where the picture begins and gone again near him): the robe grows wider on its way up, exactly as much as a pillar does whose foot we see from above (1 + height above his foot × tangent of the angle; for that `uGoal.w` holds the sine), around the middle of the shaft of light; every fold wanders a little on its own way, and slowly on, while both edges stay calm; the thin lines run together into soft silk (`X`), but the outline stays sharp; light goes down the cloth, and its sides lie darker than its middle. The wandering is weak enough that no fold turns over itself. It is the silk of the approved picture from .65 on, not only near him.
- `sway()` moves the robe: it swings as one, the folds open and close in their own places, and the hem follows late and widest. Each picture has its own strengths. They are chosen so that the cloth never turns over itself (the determinant of the movement stays above 0 for three minutes); stronger small folds pull the hem into thorns. What the hem uncovers when it swings is painted into `below`.
- Beams, slow waves of light over the ground, motes that leave him on straight lines, and glints with their own place, moment and pace.
- `main()` and `place()` have no early `return`: Firefox draws nothing after one.

| Uniform | Holds |
| --- | --- |
| `uFit` | The part of his picture that the window shows: left, top, width, height |
| `uForm` | Last row of the cloth, its lowest point, horizon, sole |
| `uShape` | Width of his picture for its height; points on the screen for its height; the part of the points that a slow card draws, so that its ground keeps the same craters |
| `uFar`, `uTurn` | Place of the Earth on the screen and half its picture in heights of the screen; how far it has turned |
| `uGoal` | Place of his sole, half the Moon's picture there, sine of the angle under which we see the ground |
| `uWay` | Width of the screen for its height; windows that lie behind us; how much of his own ground is there; 1: only the way, .5: both, 0: only he |
| `uBeam` | Where the light leaves the Earth; its width there and at the goal |
| `uLight` | Its strength; that of its foot on the ground; how much of it has become silk; how far off he is |

## Where he stands

1. `data-eye` on each text (0 to 1) says how far the reader has come among the prayers. `WAY` holds how far the eye goes to the side, up or down, and how near. It never goes above the upper edge of the picture.
2. Browsers that do not know the media feature `scripting` (iOS 15 and 16, Chrome before 120) and pages without scripts keep the plain header, 100 to 170 px high, above the picture, and the still picture. The values below it are the default in `angel-scene.css`: upright the sole stands where title and first line still fit into the first window (`--head`) and the header does not cut the foot (its height is 69 % of the window's width); in wide windows the scene begins under the header, so that the sandal stands whole in the window. Windows lower than 547 px have no room for everything: there the words come first and the header lies on a part of the foot, as on a sideways phone, until one scrolls a little: accepted. Hindi and Thai have higher letters; on the smallest windows their header and title are set tighter.
3. Windows count as wide from 5 : 4 on. On upright ones the foot takes the whole width and stands above the first words (`measure()`, `fit()`); in nearly square ones it is a little smaller, so that the hem stays in sight. On wide ones it stands beside them, at the right, or at the left where people read from right to left. The words get exactly the room that he leaves free (`--room` in the stylesheet: the silk begins at 38.5 % of the wide picture, the small toe at 35 %). `--side` is what is left for the words; where that is too little for the words on the buttons, `--low` sets them below his sole. With large letters the panel reaches down to the toe in every window.
4. Below its lower edge another piece of the ground goes on (the lowest rows once more, turned round) and grows dark. It holds no sandal: nobody sees a second foot. `fit()` never shows more than the picture holds.
5. In wide windows the two buttons of the floating title step down to make room for the link (`--down`), so that a button that has the keyboard never lies on it; in upright ones the words step up (`--up`), so that all of it stands in the first window.

## When it does not live

Save-Data, forced colours, reduced motion, the stop button beside Menu, no script, no graphics card or a software renderer, a lost card, a scene that cannot be loaded: then `angel-whole-*` is the picture (after a stop the last drawn picture, and this one while only the Earth has come) and **the way is closed**: no empty stretch, the title stands under his foot, the prayers follow. `way.open(false)` keeps what stands before the reader; on the way itself he is simply there. Whether a card is there is only known when the scene asks for one, after the first picture. Then `main` gets a new box while the way closes, and nothing counts as shifted. When movement is allowed again, the way opens: whoever stopped on the way and has not moved since goes on where he stopped, everybody else keeps the line before him, with the way above it. The bar with the button stays under the finger both times (`placed()` in `nav.js`).

Accepted: where `angel-start.js` itself does not come, the way stays open and the Earth stands still in it; every prayer can be read, and "Prayers" leads there. When a card is lost among the prayers, no word moves, but Chromium counts a shift, because the page grows shorter above the reader in the same moment. While the page is read aloud, the button that stops the voice begins just below an upright window at the Earth. On a phone held sideways the title moves once by up to 31 px when the button of `share.js` comes, as on every page.

A slow card gets fewer points; when that wins no time (a phone that saves its battery gives 30 pictures a second), the fine picture returns.

The scene is asked for only when the browser says that the first picture is on the screen: on a slow phone its start would otherwise hold back the first words, and the picture by more than a second. Browsers that cannot tell get 0.3 seconds after everything has loaded; where the picture fills the whole window, no browser names it, and the scene comes 1.5 seconds after loading. Once its script is there it begins at once: it does not wait for the letters of the page. The finer Earth is a gift, not a condition: where it does not come, the first one stays. Before its first frame the card finishes all its work (`settled()`): Chromium otherwise waits for it in the middle of that frame.

## Tests

- `tests/angel-prayers.spec.js`: words, weight, the way (place and scroll, nothing plays by itself, the title, the link, reload and return, turning), the still versions without an empty stretch, the place of the foot on every phone, pauses, clean end, paper. It uses a stand-in for the graphics card; `state.place` says where we are, `state.foot` where the foot stands. `scene.hold(eye, seconds, place)` holds the scene anywhere.
- `tests/angel-prayers-languages.spec.js`: every language on phone and laptop.
- `tests/angel-live.spec.js`: the real picture in Chromium, Firefox and WebKit: the colours of each stretch, no jump between neighbouring steps, life wherever the finger rests, light that is soft enough for the night, script time of a slowed phone. It is skipped where no graphics card is present.
