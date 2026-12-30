# B. hillside

**What is there.** `hill.blend`, collection `HILL`: the shoulder from 84 m to about 210 m before the eye, 100 000 plants and stones as instances. Ledges of limestone, three old field walls, the walled terrace of the chapel (flat, 21 x 13 m, height -3), dry and green grass, thyme and burnet cushions, oak scrub, four almond trees in flower on the old terraces, crags above the gorge.
**The way:** tall picture 159 m long with a climb of 28 m, wide picture 97 m and 16 m; 1.8 m wide, 2.6 m in the bends; mostly 11 to 27 percent, 36 low steps in the bends, a stair of eight steps before the door. It enters the tall picture at 0.28 from the left (five bends), the wide one at 0.38 (three bends), and ends at 0.71.

**Build.** `python3 fetch.py` (free models, 226 MB, only once), then `Blender -b --factory-startup --python hill.py`: 11 s, the same result every time. `shape.py` form of ground and way, `stones.py` paving and dry walls, `kit.py` tools. What one may want to change stands at the top of `hill.py` (`CEDARS`, `CEDAR_PLAN`, `TREES`, `MAQUIS`, `CRAGS`, `LIGHT`) and in `shape.py` (`CREST`, `WAY`, `TERR`).

**For the person who joins the parts**
- Append only `HILL`; the collections `HILL_*_SRC` are the originals of the instances.
- `PATH`: poly curve, last point 26.55, 173.95, -2.94 (door of `chapel.py`). `LANTERN_00` to `_29` in the order of the way, `LANTERN_LIGHT_nn` (205 W), `LANTERN_GLOW_nn` (panes, material `GLOW_lantern`); `bake.glow` switches both.
- Cedars: `use.cedars(plan=hill.CEDAR_PLAN)`, not the plan inside `use.py`: the group stands closer to the house, so that the gorge stays open, and the single tree on the slope moved to 49.5, 147. `CEDAR_SPOT_nn` give the ground.
- At least 300 samples, threshold 0.01, `transparent_max_bounces` 24. With fewer the denoiser smears the grass.
- Set `CYCLES_CONCURRENT_STATES_MAX=2097152` before rendering: the renderer then takes 0.7 GB for itself instead of 5.4.
- Evening: valley ground near x 190 to 206, y 693 to 724 lies in full sun and looked over the edge of the hill (wide 0.87 to 0.89, 0.59). Bushes hide it now; the cause is in the valley or `light.py`.

**Checks.** `checks.py`: nothing hangs in the air, no lantern is hidden. `proof.py -- bare=1 check=1` asks `bake.way`: 29 lanterns in the tall, 17 in the wide picture. `proofs.sh` renders the pictures again.

**Pictures** (`proof/`, full size, with the real valley, cedars and chapel): `hill-wide-evening`, `hill-tall-evening`, `hill-wide-day`, `hill-tall-day`, `hill-tall-dawn`, `lanterns-only-tall-night` (.jpg).

**What still gives it away, worst first**
1. Kerb and small wall are more even than on a way that nobody mends.
2. Evening and dawn without lanterns: the slope is very dark, it lies in its own shade. Night: a dark place left of the single cedar at the right edge.
3. Grass has nearly the same grain everywhere; larger bare or stony places are few.
4. The shrubs are scans from South Africa that stand in for kermes oak and burnet; one sees it at double size.
5. By day the sun stands behind the eye, so the slope has little shadow of its own.

**Sources.** Poly Haven, CC0, listed in `../assets/SOURCES.md`. Grass, flowers, lanterns, paving and walls are made in the scripts. Photographs on Wikimedia Commons were only looked at.
