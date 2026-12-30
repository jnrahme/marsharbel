# Judge's note on the hillside (30 December 2026)

All ten pictures in `proof/` were looked at in full size, at phone size (390 wide) and in enlarged pieces, then compared with photographs on Wikimedia Commons. Blender was not started. The form of the hill was rebuilt in numpy from `shape.py` to check numbers.

**Verdict: 6 of 10.** On a phone, dawn and evening pass at first glance. By day the hill is found out within two or three seconds; at night a little later. The valley behind is more believable than the hill in front.

| picture | 0 to 10 | what one sees first |
|---|---|---|
| dawn, wide and tall | 7 | the way is one flat blue-grey ribbon |
| evening, wide and tall | 7 | the chain of lamps, burnt patches at the bends |
| night, tall / wide | 6 / 5 | the hill is black where the valley is lit |
| day, wide and tall | 5 | ribbon, brushed orange grass, hardly any stone |

## What gives it away, worst first

**1. The way is a drawn ribbon.** All pictures, whole length. 71 percent of it has the same width (half width 0.92 m), three of the four bends have the same radius (3.9 m), the legs are nearly equal (38, 35, 28, 32 m). An even kerb runs along it, the carrying wall is low nearly everywhere (median 0.46 m, at most 1.2), and tread, kerb and wall have almost one tone. Real mule paths have sharp unequal corners, walls that grow as a wedge under the outside of a bend, and rock standing into the tread.
- `shape.WAY`, `_turn`: radii 1.6, 3.2, 2.2, 1.4 instead of 3.9, 3.9, 3.9, 3.2; make one leg clearly shorter; two kinks of 10 to 15 degrees in each leg. Keep the number of bends.
- `w.half`: multiply by 1 + 0.28 x noise (waves of 5 to 14 m), so 0.65 to 1.2 m on the legs, 1.8 m on average; at three places a ledge stands 30 to 50 cm into the way.
- Kerb: leave out half of it on the valley side, in runs of 2 to 7 m (now 17 percent, stone by stone); above the way leave out 85 percent (now 42).
- Paving: stretches of 3 to 9 m where 70 percent of the slabs are gone and gravel and earth show; ragged edge; grass tongues 40 cm into the tread on half of the length.
- Carrying wall: none on a third of the length, 1.5 to 2.2 m high under the outside of the bends at LANTERN_06, _13 and _19, dying out over 8 to 12 m. `block_mat`: `bright` .262 to about .19 and greyer, so that walls are 20 to 25 percent darker than the tread.
- `stones.pack`: vertical joints run through the whole terrace wall, because every stone starts exactly on the joint below. Raise the tolerance .03 to .06, start 5 to 12 cm beyond the joint, give each course a common height, let the top line vary by 10 cm.

**2. The surface looks brushed, not photographed.** All grass at real size. A blade is 9.5 mm wide, which is 0.14 to 0.23 of a pixel, so the denoiser paints soft horizontal strokes. Fine detail (1 px) against blotches (8 px): render 0.63 to 0.67; nine samples from digital photographs 1.1 to 2.4; two old film scans 0.65 and 0.92.
- `tuft`: a third of the blades, three times as wide (0.028 m). Nobody sees the width at 100 m, but the tuft gets a light and a dark side.
- Final pictures: 400 samples, threshold .01, rendered 1.5 times larger and reduced with Lanczos, `filter_width` 1.1. Careful: `bake.run` has 128 samples as its default.
- Mix about 30 percent of the picture without denoising back in where depth is below 330 m, then one fine grain (1 to 1.5 percent) over the whole picture.

**3. A limestone mountain with hardly any limestone.** Whole slope, above all between the bends. Ledge fronts cover 5.5 percent of the visible slope and nothing at all within 4 m of the way. Grey stone fills 1 to 11 percent of my samples, but 17 to 48 percent in eight of nine samples from photographs. What rock there is often shows the bare height field: smooth plaster ramps (wide 1408-1450, 630-664 and 1640-1800, 780-830) with vertical scratches at dusk, and sand-smooth patches (wide 1452-1472, 664-696; tall 790-915, 725-830).
- `shape.build`: `free` from sstep(3.2, 7.5) to sstep(.5, 2.0); `on` from sstep(.05, .75) to about sstep(-.5, .2), so that beds run on for 20 to 60 m; `a` .76 to .90 (steeper fronts); bed height 1.2 to 2.4 m instead of 3.0 everywhere.
- `rocks`: distance on the ledge fronts .40 to .85 m (now .62 to 1.35), so no bare front shows; boulder limit 420 to 1500; 40 percent of the loose stones with a median of 20 cm (now about 7 cm); base density .030 to .12.
- No fine height noise where rock is above .3; stretch the rock pattern along the beds, not down the face. Bare earth: red-brown with 10 to 25 stones of 3 to 12 cm per square metre.

**4. August hay in March.** Whole slope, strongest by day. Snow on the ridge, almond blossom and anemones say March; knee-high orange straw says August. Near slope: hue 41, saturation .50 to .57. Real spring slopes: hue 46 to 65, saturation .25 to .44 (one with much bare earth: 40 and .26). The green valley slope behind has hue 69, so near and far look like two different pictures.
- `grass_mat`: dry .76/.60/.315 to about .54/.50/.40, last year's grass lying flat; fresh less yellow, about .19/.26/.10 in the middle. `h.green`: .36 to .62.
- Tuft heights x .45 (8 to 22 cm); stalks of 50 cm only at wall feet and under bushes, 3 percent.
- Goal, measured in the finished day picture: hue 55 to 65, saturation .25 to .35.

**5. The hill is a cushion.** Left edge from the chapel down (wide 480-1180), the open right third, flat light by day. Relief is faded out within 14 m of the crest, bushes on the left edge may not exceed 0.62 m, and three short field walls (12 to 20 m) stand like props. On Mount Lebanon the terraces run across the whole slope, and a shoulder above the Qadisha breaks off in stacked beds.
- `TERR`: 3 to about 8 walls, 0.9 to 1.5 m high, 3 to 4 m of height apart, on the right running out of the picture, broken by outcrops, a fifth of their length fallen in.
- `base`: `away` sstep(2, 14) to sstep(.3, 4); let ledges reach the crest; three left `CRAGS` 1.6 to 2.4 instead of about 1; 6 to 8 bushes of 1 to 1.4 m on the edge at x -30 to -6. Between x -6 and 6 nothing above 1 m, so the gorge stays open.
- Day: one soft cloud shadow (edge 12 to 20 m, depth .55, made like `CLOUD_SHADE`) over the lower right third. The chapel and the upper two legs stay in the sun.

**6. The hill sinks into black.** Night and evening, right third. At night 44 percent of the wide right slope is black, the cliffs under the same moon 2 percent. Brightness hill to cliff: .59 by day, .26 at night.
- Paler stone and shorter turf (3 and 4) come first. Then a weak lamp `HILL_FILL`, linked to `HILL` only: sun type, azimuth 300, height 35, angle 40 degrees, colour .55/.75/1.0, 12 to 18 percent of `SUN_MOON`, evening and night only. `proof.py only=1` must switch it off too.
- Take out `CEDAR_1_YOUNG` at 49.5, 147 and make the hollow there 0.8 m deep instead of 1.8: together they are the black hole.

**7. The lamps are a runway.** Evening, night; by day and at dawn a row of equal stubs. On the legs the gaps are 77 to 94 px, every lamp has 205 W and the same post. At three bends the lamp burns the bank behind it to a flat yellow patch (tall 190,865 / 740,1035 / 704,773; wide 722,838). At dawn LANTERN_24 has a pure white spark (wide 987,617).
- Move each lamp by up to 15 percent of the gap; energy 110 to 230 W; colour between 1/.50/.17 and 1/.60/.28; a third directly on kerb or rock without a post; the others .15 to .65 m high, some leaning.
- LANTERN_06, _13, _19: no bank within 2.5 m, or 35 percent of the energy. Rougher glass (.25 to .5) against the spark.

**8. Round yellow bushes and pink balls.** Bushes everywhere, almond trees wide 1735,557 / 1650,623 / 1630,840, tall 948,687 / 932,868. Bushes: hue 50 to 54, saturation .66 to .79; in photographs hue 57 to 124, saturation .15 to .42. The almond trees have no trunk and no gaps, and at dusk they glow.
- `tint`: blue .57 to .84, saturation .92 to .50, value x .8. A quarter of the bushes without leaves (deciduous oak and hawthorn are bare in March). Two thirds of them along ledges and wall feet instead of evenly spread.
- Almonds: trunk of 1 to 1.3 m, half of the blossom cards, nearly white (.90/.86/.84) on dark twigs, 7 to 9 in a loose row on the field behind the right wall (z -11.6), no single ones on open slope.

Order of work: 3 and 5 (form), then 4, 1, 8, 7, 6, and 2 for the final pictures.

## What must stay
- The composition in both shapes: shoulder falling to the left, open gorge, chapel at 0.72, the way readable even at 390 px.
- The gold line on the crest at dawn; at evening rose snow, blue valley and warm lamps.
- The steps in the bends and the stair to the door, and how the lamp light picks them out.
- The nest of grey blocks with bushes in its cracks at the lower left (tall 0-140, 980-1130): the best piece of the hill, the pattern for the rest.
- The fallen ends of the field walls with bushes before them; the sizes of way, stones and chapel; the single cedar against the pale cliff on the left.

## The open question of the builder
Point 19 of the wide picture is hidden by `LANTERN_18`: the line of sight passes 9 cm beside the middle of its post, 1.1 m before the point. Harmless.

## Photographs to compare with (Wikimedia Commons, only looked at)
- `Vue sur chaîne du Mont Liban depuis Bcharré.jpg` (28 April 2025), right half: the same slope above the same gorge. The best one.
- `Mount Lebanon escarpment, 2018.jpg` (17 March 2018) and `Trekking in the Lebanon Mountains.jpg`: colour and stone of spring.
- `Kalderimi Aradena.jpg` (Crete): a mule path from the same distance. `Sentier LMT dans la vallée sainte de Qadisha.jpg`: old paving, washed out in the middle.
- `Barranc de Biniaraix.jpg` and `Sunset in Kadisha Valley, Lebanon.jpg`: the edge of such a shoulder.
- `Shuf (2001) 01.jpg`, `Faraya (2001) 01.jpg`: terraces. `Ein Kerem, Visitation mountain during almond flowering season - photo Ron Havilio.JPG`: almond trees from afar.
