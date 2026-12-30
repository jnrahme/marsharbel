# The scene of /angel-prayers

`angel-scene.js` and `angel-scene.css` draw one scene behind the prayers of [Praying with the Angels](../src/pages/angel-prayers.html). The English wording lives in `locales/en/angel-prayers-copy.json`, the other languages in `locales/<language>/angel-prayers-master-copy.json` ([sources](angel-prayers-sources.md)).

## What it shows

A personal memory of the creator of this site, in the owner's own words: drawn away from the Earth, carried in a beam to the Moon, and there **one** foot, "too big for me to see the other", 500 to 800 metres long, with the beginning of a green silk robe. "I couldn't look above that."

- One foot. No second one, no hand, no face, no wings, nothing above the beginning of the robe. None of it may be added: it was not seen.
- A thick sandal of brown leather with two equally narrow straps: one around the base of the big toe, one over the instep.
- The robe hangs in natural long folds and ends just above the ground. It moves, but nothing rolls across it like a wave.
- White skin that shines, and a little light sparkling out of everything.
- The picture and both straps were approved by the owner on 29 December 2026.

## The pictures in `media/prayer/`

| File | What it is |
| --- | --- |
| `angel-earth-720`, `angel-earth-1200` (avif, webp) | Photograph of the Earth: NASA EPIC camera on DSCOVR, 20 June 2016. The first picture of the page. Windows up to 820 px get the small one (14 KB), so that it comes together with the first words; the journey itself uses the large one. |
| `angel-moon` (avif, webp) | Photograph of the Moon: NASA/GSFC/Arizona State University, LROC WAC mosaic of the near side, PIA14011. |
| `angel-tall-*`, `angel-wide-*` | The foot, for upright and for wide windows, made with an image model from the owner's description. `below`: everything but the robe. `robe`: the robe with its edges. `kinds`: skin, leather and ground as red, green and blue. `glow`: the light that leaves the foot, worked out from the picture itself (beams, soft light, light on the ground). |
| `angel-whole-tall`, `angel-whole-wide` | One calm moment of the scene, for visitors for whom nothing moves. |
| `angel-card`, `angel-social` | Pictures for links. |

Rights and changes: [photo rights registry](seo/photo-rights-registry.md).

## The way

1. The Earth stands in the page as an ordinary picture. Words can be read from the first moment. `angel-start.js` asks for the scene only when the browser says that this picture is on the screen: on a slow phone the start of the scene would otherwise hold back the first words, and the picture by more than a second. Browsers that cannot tell get 0.3 seconds after everything has loaded; where the picture fills the whole window, no browser names it, and the scene comes 1.5 seconds after loading.
2. When everything is loaded, the journey runs once: the Earth falls away (to second 2.4), the Moon comes (1.8 to 3.4), we fly into the light on it (3.4 to 4.4) and land (4.4 to 7). Its first picture equals the picture in the page; `flight()` in the script and the rules for `.angel-view img` in the stylesheet use the same numbers.
3. Whoever reloads or comes back into the middle of the prayers is already there. `angel-start.js` keeps the same prayer before the reader on a turned phone, after printing and on a page opened again.
4. `data-eye` on each text (0 to 1) says how far the reader has come. `WAY` holds how far the eye goes to the side, up or down, and how near. It never goes above the upper edge of the picture.
5. Browsers that do not know the media feature `scripting` (iOS 15 and 16, Chrome before 120) and pages without scripts keep the plain header, 100 to 170 px high, above the picture. The values below it are the default in `angel-scene.css`: upright the sole stands where title and first line still fit into the first window (`--head`) and the header does not cut the foot (its height is 69 % of the window's width); in wide windows the scene begins under the header, so that the sandal stands whole in the window. Windows lower than 547 px have no room for everything: there the words come first and the header lies on a part of the foot, as on a sideways phone, until one scrolls a little: accepted. Hindi and Thai have higher letters; on the smallest windows their header and title are set tighter.
6. Windows count as wide from 5 : 4 on. On upright ones the foot takes the whole width and stands above the first words (`measure()`, `fit()`); in nearly square ones it is a little smaller, so that the hem stays in sight. On wide ones it stands beside them, at the right, or at the left where people read from right to left. The words get exactly the room that he leaves free (`--room` in the stylesheet: the silk begins at 38.5 % of the wide picture, the small toe at 35 %). `--side` is what is left for the words; where that is too little for the words on the buttons, `--low` sets them below his sole. With large letters the panel reaches down to the toe in every window.
7. Below its lower edge another piece of the ground goes on (the lowest rows once more, turned round) and grows dark. It holds no sandal: nobody sees a second foot. `fit()` never shows more than the picture holds, also not while we land: its right edge would be drawn out into stripes.

## Movement and light

- `sway()` moves the robe: it swings as one, the folds open and close in their own places, and the hem follows late and widest. Each picture has its own strengths. They are chosen so that the cloth never turns over itself (the determinant of the movement stays above 0 for three minutes); stronger small folds pull the hem into thorns. What the hem uncovers when it swings is painted into `below` (the instep goes on into the dark).
- Beams, slow waves of light over the ground, motes that leave him on straight lines, and glints with their own place, moment and pace.
- `main()` and `place()` have no early `return`: Firefox draws nothing after one.

## When it does not live

Save-Data, forced colours, reduced motion, no script, no graphics card or a software renderer, a lost card: then `angel-whole-*` is the picture. `whole()` changes the `media` of the two `<source>` lines, and the scene ends once and for all. A slow card gets fewer points; when that wins no time (a phone that saves its battery gives 30 pictures a second), the fine picture returns.

## Tests

- `tests/angel-prayers.spec.js`: words, weight, the journey, the place of the foot on every phone, pauses, clean end, turning the phone, paper. It uses a stand-in for the graphics card; `state.foot` says where the foot stands.
- `tests/angel-prayers-languages.spec.js`: every language on phone and laptop.
- `tests/angel-live.spec.js`: the real picture in Chromium, Firefox and WebKit. It is skipped where no graphics card is present.
