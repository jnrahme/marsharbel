# The valley: would it pass for a photograph?

**6 of 10.** Dawn and evening pass at first glance, best on the phone. Day and night do not.

| picture | first glance | second look |
| --- | --- | --- |
| tall evening, tall dawn | photograph | the rock wall gives it away |
| wide evening, wide dawn | photograph | wall, blots in the snow, shade edge on the snow edge |
| tall night, wide night | film night | a darkened day; lamps that light nothing |
| tall day, wide day | computer | clay wall, bare gorge, grey snow, steel sky |

**Main witness.** Commons "2006 Kadisha Valley.JPG" shows our very view. Its skyline fits the true heights within 3.7 points; it was taken about 0.8 km from our eye, at 0.85 of our scale. I laid it over our picture and compared the same ground spot by spot.

"Points" are picture points of 1920 x 860 (wide) and 1000 x 1180 (tall). Numbers in brackets like 0-600, 560-860 mean x, y.

## Eight tells, worst first

**1. The rock is worn clay.** Wide 0-600, 560-860 and 560-980, 470-640; tall 0-420, 590-860; all hours.
- Wrong size. In the real wall 55 % of the contrast sits in ribs and cracks narrower than 9 m, in ours 32 % (near wall) and 20 % (middle wall). The slabs are 27 m wide in the code and grow with distance: 39 m at 3.7 km, 98 m on the ridge. That turns a 300 m wall into a model.
- Painted shade. The pattern of light and dark is the same in full sun, in evening shade and under the moon (correlation .92 to .95).
- Soft. Detail of 1 point against blotches: .77 to .82, real walls 1.1 to 1.9.
- Change, `ground.py` `dress()`: true sizes at every distance, `L=sc**.8` to `L=1`. `facets` 27\*L,1.55 to 8,3.5; 11\*L,1.35 to 4,2.5; 4.6\*L,1.0 to 1.8,1.5 (upright ribs). Depths in `r3`: 4.6 to 3.5, second to about 1.6, third to .7. `masonry` 7\*L,12\*L to 2.4,4. Fade out what is smaller than two points, `smooth(1.2,2.5,size/pm)`, instead of enlarging it. Take the paint out, Cycles already darkens clefts: `cav` to `1+.45*ra`, clip .75 to 1.12; no `rc` in `stain` and `warm`; `jo_` .50 to .25; `bl_` .20 to .10. Multiply `push` by `smooth(.12,.35,oq)`: this also removes the ladder at 383,690.
- Done when detail against blotches is above 1.1 and day and evening correlate below about .75.

**2. Bare where the real gorge is green, and plants like pepper.** Measured at wide 700-985, 455-615; also the near wall and the pale ramps 0-220, 306-400 and 130-520, 450-620; tall 0-420, 560-860.
- On the same ground pale rock and houses take 19 % in the photograph; in ours about 80 % is bare pale rock. It looks like a desert canyon.
- Our plants are blue-black dots of one size: 48,56,59 (hue 195 to 217). Real ones nearby: 75,71,44 to 46,52,46; through 3 km of haze 59,69,67.
- Change. `ground.py`: `rock` smooth(.84,1.26) to (1.15,1.65), `crop` smooth(.30,.70) to (.60,1.05) at half strength. `scatter.py` `wood()`: `1-.80*smooth(.95,1.5,s)` to `1-.75*smooth(1.5,2.3,s)`; gorge `1+.35*smooth(0,-160,z)` to `1+.9*smooth(60,-80,z)`; `plan()`: `1-.5*steep` to `1-.15*steep`, size `.62+.62*r**1.3` to `.45+1.15*r**2`. `plants.py`: all leaf colours x 1.7 and more olive, oak to (.16,.18,.065), pine to (.145,.19,.07); `dark` .42 to .65; ground under the wood to (.10,.10,.048).
- Done when at most 35 % of that field is bare pale rock and the plants have a brightness of 75 to 95 at hue 60 to 100. This hides half of tell 1.

**3. A day without light.** Both day pictures.
- The brightest snow is 206 of 255; .02 % of the picture is above 215. In seven real photographs it is 3 to 21 %.
- The sky is steel, 98,135,165. Real spring sky over this valley: 106,146,200; over the Cedars 135,183,230.
- The sun stands behind the camera: 1 % of the near wall is in shade.
- Change, `light.py`, day (shared by all packages): sun (4.85,4.10,3.15) to (6.8,5.7,4.4); sky strength .031 to .070, as the cedar judge asks (his minus 5 % for the sun is not needed: snow has 49 steps left up to white); `amb` and `glow` x 1.4; look `AgX - High Contrast`; `back` .95 to a colour only the camera sees, (.40,.50,.72). One large soft cloud shadow (edge 60 to 100 m, depth .5) on the lower two thirds of the near wall (x -700 to -100, y 1400 to 2300); the rim stays in the sun.
- Done when sunlit snow is 220 to 230, the sky at the upper edge about 105,150,202, less than 3 % below 16. **The cheapest change with the largest effect.**

**4. Crags in the snow that do not exist.** Wide 0-680, 95-260; 600-1080, 195-310; 1320-1510, 190-237; 1516-1735, 247-294; tall 0-1000, 330-450; all hours, at dawn as beige blots.
- 274 rock patches, half of them above 23 x 46 m, a tenth above 63 m high, with soft bluish edges like cotton. The real face is smooth; one long thin bench crosses it (wide 33-367, 144-165). In winter a few broken lines remain ("Cedars ski resort.jpg").
- The lower snow edge looks sprayed: over 72 m of height the snow is half transparent.
- By day a far crest without snow is a brown smear on the sky (wide 690-830, 187-197).
- Change. `valley.py` `ZONES`, third grid: amount 1.2 to .35. `ground.py`: compute the snow before the displacement and use `push*(1-sn)`. `snow_cover`: `lim` .86 to 1.05; `k` to `smooth(-6,6,e+45*fbm2(x/14,y/14,2,89))`; `clip(c)*20` to 38, `clip(C)*3.6` to 7, so snow runs 200 to 300 m further down the gullies. Keep one or two benches 8 to 15 m high. Snow on the last crest.
- Done when there are fewer than 80 patches and nine of ten are under 5 points high.

**5. Night is the day turned down.** Villages at wide 370-545, 368-435; 790-945, 430-460; 1650-1748, 318-374; meadows 0-780, 380-520; tall the same.
- Meadows stay green, rock stays brown. Between the lamps of Bqaa Kafra the ground has .24 of its day brightness, the empty slope beside it .19: the lamps light nothing. In "Bsharri under the night.png" walls, roofs and church fronts glow.
- Change. `village.py`, material `VILLAGE lamps`: Light Path node, strength x 8 for rays that do not come from the camera (the lantern pass hides the collection, so it stays clean). One warm spot of about 10 kW, 15 m in front of each church, in `VILLAGE_LIGHTS`. `light.py`, group `AIR`: at night mix the incoming colour 65 % toward its own grey.
- Done when the ground between the lamps is at 45 to 60 (now 25 to 30) and walls beside a lamp at 90 to 140.

**6. Lawns instead of terraces.** Wide 0-780, 330-500; tall 0-330, 440-590; strongest by day.
- Round Bsharri every gentle slope is a staircase of dry walls ("Bsharri 2009.jpg"). Ours are 3.3 m high at 2.6 km, 3 points, and blur away.
- Change, `terraces()`: `step` to `2.4+.0011*y`; groups of 5 to 12 steps, 80 to 250 m long, with gaps; field smooth(-.22,.12) to (-.55,-.20), slope smooth(.60,.40) to (.75,.55). Wall faces (.27,.255,.225) to (.42,.39,.34) at weight .9, a dark line (.07,.06,.045) at the foot. In `wood()`: `d*(1-.9*tm)`, trees in rows on the steps.
- Done when one can follow the lines at real size in three places.

**7. Nobody lives on the rim.** Empty at wide 620-850, 440-515 and tall 100-300, 540-600; built at wide 370-540, 368-435.
- Hadchit, the village on the brink, stands 0.9 km too far back. The brief says -1098, 4535. OpenStreetMap (425 houses), Wikipedia and the photograph put it at about -500, 3860, some 100 houses of it close to the edge. Without it the wall has no scale.
- Change, `village.py` `PLACES`: `hadchit` middle (-500,3860), 200 houses, half lengths 600 and 300, floors (2,6), plus a dense heart of 100 houses at (-200,3800) up to 15 m from the edge, one church tower; 50 houses at (-600,2600). `hasroun` to (900,3415): most of it then leaves the place behind bell and cross; about 14 houses stay there, so keep `quiet()`. Every fifth house raw grey concrete, trees between the houses (distance 10.5 to 6 m).
- Done when houses and evening windows stand on the edge at wide 760-830, 495-512 and tall 220-280, 583-598.

**8. The evening shade ends where the snow ends.** Wide 880-1500, 318-340; tall 250-690, 440-452.
- In the middle the last sun stops 0 to 10 points from the snow edge. It looks like two layers, snow tinted pink and earth tinted blue. The light is dull too: lit snow 206,162,155.
- Change, `light.py`: `WEST` 1477 to 1700 (29 points of blue snow in the middle, 86 of 121 points of lit ridge remain); evening sun x 2.2, (18.9,5.4,1.6).
- Done when blue snow lies under the light along the whole width and lit snow is about 230,187,174.

## Order of work
3, 8 and 5 need no new build of the ground. Then one build for 1, 2, 4, 6 and 7.

## What must stay
- The large shape: skyline, gorge and valley head are true.
- Dawn as a whole: sun on the ridge, layers of haze, mist in the gorge. "Kadicha valley (bsharri).jpg", sun on the rim, glows the same way.
- Evening as an idea: rose ridge, blue valley, first windows.
- The air by true distance; far rock is paler and bluer in the right measure.
- The soft wind forms of the snow and the blue in its hollows.
- Bsharri as a chain of houses along its road, and the number and warm colour of the lights.
- The grove of the Cedars as a dark stripe at the snow edge, right to about 10 points.
- The net with one point per .85 picture points.

## Admitted, but not visible at real size: leave it
Dotted crest lines, repeated crowns, stars that are not the true ones. The streaky clouds lie mostly under the cloud bank of the page. The WebP file at quality 74 keeps the rock detail. Grain would not survive it; put it into the shader.

## Checked and dropped
- "The wall leans back": no, half of what one sees is steeper than 70 degrees.
- Another hour for the day: at one o'clock still 1 % of the wall is in shade. Noon doubles the relief but takes the sun off the front of the chapel.

## For whoever leads
- BRIEF.md has Hadchit (0.9 km) and Hasroun (0.6 km) in the wrong place. Bqaa Kafra is 0.5 km off as well, but at its true middle it would stand behind the tall cedar; I would leave it.
- The few numbers above are enough. Copying the single houses of OpenStreetMap would need its credit line.
- `light.py` is shared. The builders of `hill2/` and `cedar2/` are measuring their second round under the old light. Set tells 3, 5 and 8 before they finish, or tell them, or their target values will no longer fit. For the night the sky values of the cedar judge (.014, back .38) go together with tell 5.

## What is tested and what is not
Tones for day, evening and night: tried on copies, by undoing and repeating the view transform with Blender's own colour file. All three looked clearly better. Changes of shape, plants and houses: read from the code and the saved grids, not rendered. Blender was not started, no other file was changed, no photograph was kept.

Looked at on Wikimedia Commons, besides those named: "Wadi Qadisha and Mount Mneitre 2.jpg", "View of Kadisha Valley, Lebanon.jpg", "Kadisha Valley from Hadchit cliffs, Lebanon.jpg", "Qadisha Valley, Aerial View From Qannoubine Monastery.jpg", "Bsharre montagnes.jpg", "Bsharri under the snow 2008.png", "The Ceders road view.jpg", "Laqlouq Mountain 2016.jpg".
