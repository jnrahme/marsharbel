# A. The valley

**What is there.** `valley.blend` (146 MB), collection `VALLEY`: `GROUND` (what the eye sees from 700 m to the ridge), `HIDDEN` and `AROUND` (ground nobody sees, only for shade), `VILLAGES` (1449 houses, 8 churches: Bsharri, Hasroun, Hadchit, Bqaa Kafra, Bazoun, a hamlet at Bqorqacha, a few houses at the Cedars), `WOODS` (about 118 000 points that carry 18 small plants as instances; the grove of the Cedars of God is the dark stripe in the snow), and in `VILLAGE_LIGHTS` the object `VILLAGE_LAMPS` (windows, street lamps). 4.5 million triangles in memory. Houses: Bsharri 430, Hasroun 250, Hadchit 230, Bqaa Kafra 170, Bazoun 110, Bqorqacha 95. Blaouza lies outside both pictures and is not built. `../light.py`: `set_hour(name)`.

**How it is made.** Measured heights (SRTM), freed from the grain of the radar; running water on three grids (2, 4, 8 m) cuts the gullies; every steep slope becomes layered limestone with buttresses, clefts and ledges; field steps with dry walls; five roads that find their own way. Then one point for each 0.85 picture points, exactly where the look first meets the ground: slabs, cracks, stained recesses, caves, turf, stones, wind-blown snow, all colours in the attribute `col`. The air is worked out in the shader from the true distance (group `AIR`: clear air, dust, mist of the gorge); the shade of the ridge in the morning air is baked in `airshade`.

**Build.** `Blender -b --factory-startup --python valley.py` : all new, 70 seconds, 3.3 GB; with `-- old` it keeps the worn grids (`cache*.npz`), 38 seconds. Looks: `hours.sh name=x hill chapel hours=dawn,day cams=wide,tall scale=1 spp=128` writes to `look/`. `calm.sh 2 25 <command>` waits until the shared computer has room (two others, 25 percent free).

**For the one who joins**
- Append `VALLEY`, call `light.set_hour(h)` before every picture. It makes or changes `SUN_MOON`, the world `SKY`, `WEST_SHADE` (evening), `CLOUD_SHADE` (day) and the compositor group `LENS`, and turns compositing on again (`bake.data` turns it off). Tested with the final file: appended with hillside, chapel and cedars into a scene that already used `light.py`.
- The ground is made for this one eye at the origin; another place of the camera shows holes.
- The light of the air goes out by itself when another world than `SKY` is used, so the pass with the lanterns alone is black in the valley (measured 0.0), but only if the strength of that world's Background node is 0 as in `bake.data`: `world.color` alone leaves a grey of 0.05. View exposure is always 0: light with lamps, not with exposure.
- Change an hour in `light.HOURS`: `sun`, `amb` and `glow` (air), `back` (how bright only the camera sees the sky), `lamp` and `share` (village windows), `dapple` (cloud shadows). If the height of the morning sun changes, build again (`airshade`).
- Set by hand, not measured: the shade line of the evening (an unseen wall 20 km in the west, `WEST`) and the cloud shadows of the day (`DAPPLE` = pattern).
- Behind bell and cross only one in five lights of Hasroun burns, so that they stand free.

**Pictures** (full size, 160 samples, whole scene with hillside, chapel and cedars, lanterns on, chapel windows dark): `proof/wide-dawn.jpg`, `wide-day.jpg`, `wide-evening.jpg`, `wide-night.jpg`, `tall-dawn.jpg`, `tall-day.jpg`, `tall-evening.jpg`, `tall-night.jpg`. As the bake needs it, all lanterns dark, seen only at half size: `proof/lanterns-dark-dawn.jpg`, `-evening.jpg`, `-night.jpg`; at night bell and cross are then hardly to be seen and the right part of the hillside is nearly black.

**What still gives it away** (1 at full size, the others when enlarged)
1. Near wall on the left: the slabs have edges that are too round, a little like worn clay. At 0.20 / 0.79 of the wide picture thin beds stand like a ladder.
2. Crests in the snow that hide ground behind them have a fine dotted line.
3. The plants are made here, not scanned: three pines, three oaks; the same crowns come back.
4. The high clouds are computed streaks, the stars are not the true ones.
5. Houses without yards, cars or masts; Bqorqacha stands only roughly at its place, the others at the places of the brief (Bazoun: Wikipedia).

**Sources.** Heights: SRTM, NASA/USGS, public domain. Stone and turf: Poly Haven `marble_cliff_04`, `marble_cliff_05`, `rocky_terrain_03`, `aerial_rocks_02`, `aerial_grass_rock`, CC0. Plants, houses, roads, sky: made here. Photographs of the valley on Wikimedia Commons were only looked at.
