# Judge: do the cedars and the chapel pass for photographs?

30 December 2026. All ten pictures opened at real size, then compared at the same pixel size with 35 photographs from Wikimedia Commons (looked at only, nothing kept). Blender was not started, so the numbers for the scripts are starting values that I have not rendered.

**Verdict: 6 of 10.** Dawn and evening pass at first glance. Day and night do not: the cedars are black, the wall is too clean, the lit door glows the same at noon as at midnight. The most believable state of all is the chapel with **dark** door and windows.

**Good news:** I lightened only the tones of the crowns in a copy. The grown cedars then stood up beside the real one from Barouk. Their shape is right. Do not rebuild them, light them.

| measured | render | photographs |
| --- | --- | --- |
| crown by day, mean brightness (0 to 255) | 22 to 33 | 63 to 85 |
| pixels of the crown below 16 | 39 to 58 % | 4 to 17 % |
| sunlit grass : crown (linear light) | 8 to 12 : 1 | 2.7 to 4.7 : 1 |
| sun : shade on the same material | 19 to 20 : 1 | 2.4 to 4.5 : 1 (one of five: 23 : 1) |
| wall: spread between stones / joints and grain | .05 to .09 / .03 to .05 | Tannourine, two buildings: .15 to .18 / .12 to .20 (Edde, burnt out by the sun: .10 / .06) |

## What gives it away, worst first

1. **Black cedars** (all hours, day worst). Front-lit crowns are darker than a real cedar against the light; the trunks are nearly black, real ones in the sun are pale grey-brown.
   `cedar.py needle()`: the attribute `deep` paints covered needles 4 to 5 times darker, on top of the real shade Cycles already computes. Take it out: `dp,-1.15,1.72` -> `dp,-.30,1.72` and `dp,.6` -> `dp,.10`. Translucent share `.24` -> `.38`.
   `bark()`: plates `(.078,.067,.057)..(.150,.132,.114)` -> `(.18,.16,.14)..(.34,.305,.265)`, crack `(.016,.013,.011)` -> `(.050,.042,.035)`, the other dark tones and the thin limbs times 2.2.
   Done when: wide day picture, x 1090 to 1290, y 430 to 520, has a mean of 55 to 70 and at most 15 % below 16 (now 22 and 51 to 58 %; the window fits both planting plans).

2. **The wall is new, not old.** One beige, joints that vanish. At Tannourine 7 % of the wall is black-brown and 23 % grey, and every joint is a dark line.
   `chapel.py`: `warm` -> ten tones with steps instead of a soft ramp (`color_ramp.interpolation='CONSTANT'`, only for CHAPEL_STONE): one `(.075,.066,.056)`, two about `(.19,.175,.145)`, three about `(.35,.31,.25)`, three about `(.46,.40,.31)`, one `(.56,.50,.40)`. Value `g,.62,.92` -> `g,.95,.72`. Joints `.004,.011` -> `.010,.026`; mortar 3.5 cm deep (`skin`: `s=.008+` -> `s=.035+`, and the body in `build` `g=.032` -> `.075`, or it covers the joint) and half as bright; `out .013` -> `.026`, `r .013` -> `.028`, `bulge .011` -> `.026`.
   Done when: wide day picture, left of the door, x 1331 to 1364, y 484 to 543, has its darkest 5 % at about .55 of the mean (now .86, Tannourine .52).

3. **Door and windows are painted light.** Same values in full sun, dusk and night (door 178,117,57; panes 216,172,135). The jamb (255,234,215) is brighter than the room its light comes from. Altar cloth and cross read as a closed door leaf with a cross. The two equal arched windows belong to a cottage.
   `CHAPEL_LIGHT_DOOR` from `-LY+.72` back to `-LY+2.0` (about 350 W); `CHAPEL_LIGHT_ROOM` lower (z 1.2) and 300 W, so that the opening is the brightest place, bright below and dark above. `SIGHT .33` -> `2.3`: altar and cross leave the line of sight. `GLOW 2.4` -> `.9`. Two unequal, higher slits: `x 1.6, R .15, z0 2.30, spring 2.95` and `x 3.75, R .19, z0 1.95, spring 2.45`; bars, frames, panes and lamps must take their width from `R`. On the page multiply the light field: day .12, dawn .5, evening .85, night 1.

4. **The near things get too little sky, and no air.** The left side of the house and the shadow under the small cedar on the right are nearly black by day and a hole at night. At dawn the valley glows in haze while house and trees stand before it like cut paper.
   `light.py` (shared: the person who keeps it has to agree, everybody's day and night change): day `sky .031` -> `.070` with `back .95` -> `.42`; night `.0058` -> `.014` with `back .92` -> `.38`. The visible sky stays the same, only its light in the shade grows. Sun 5 % down so that the snow does not burn. If that is refused: a weak blue sun lamp, angle 180 degrees, linked only to house, cedars and hillside.
   Dawn: send the materials of cedars, chapel and hillside through `light.air()` too, at about 45 % of its strength.

5. **The young cedars are clipped pot trees.** Pads at the ends, bare ribs round the trunk with the cliff showing through, a blunt tuft on top. Real ones of this age carry needles from the trunk outward, in thin blades, and end in a long thin leader.
   `young()`: `leaf .13` -> `.04`, `prune(9.,.22)` -> `prune(16.,.10)`, limb distance `.135` -> `.10`, all radii times .7, `e1=(-9,16)` -> `(-4,34)`, leader `.8` -> `1.6` m.

6. **The house stands on its terrace like a model on a plate.** Except for one lantern nothing passes in front of it, by day no shadow falls on it, its foot is a ruled line.
   `hill.CEDAR_PLAN`: CEDAR_5_TALL from `40,180, 17 m, turn 315` to `39.4,170.4, 16.5 m, turn 270`. The trunk moves only 24 picture points, but the tree then stands 10 m nearer: its boughs cross the right upper corner by about 30 points and by day their shade can fall on the front from the door to its right end (now practically none). It just fits the tall picture (crown 777 to 1001). Computed, not rendered: look at both shapes. An oak bush of 1.2 to 1.5 m at the left front corner.

7. **The bell arch is lit from nowhere, and only half of it.** The parapet cuts the lamp: a line runs through both piers, above it the left one is 1.7 to 2.7 times brighter, the right one 1.3 to 1.5 (dawn, evening, night). This is measured on the final sheets with 320 W. At dawn the arch dissolves in the haze.
   Lamp from `(bx-1.8, -LY-1.9, pz)` to about `(bx-2.6, -LY-3.4, pz+1.2)`, aimed at the middle of the arch, 160 W, so that the piers are lit down to the foot and stay darker than the door. At dawn and by day off or by the factors of point 3.

8. **Three cedars, one trunk, one green.** In `hill.CEDAR_PLAN` (the plan that counts, not the one in `use.py`) they stand closer still, with one flat top line.
   CEDAR_3_GROWN 13 -> 10.5 m, its first limbs at 3.2 m instead of 1.3, so that its trunk shows above the terrace wall; CEDAR_4_GROWN to `25.5,202`, 9 m. The top line then steps down toward the bell. Colours apart, as in nature: `kin` .05 (olive) for 3_GROWN, .95 for 6_OLD, blue end of the light needles `(.150,.245,.125)` -> `(.15,.24,.19)`.

Do 1 and 4 first: they should also cure three of the admitted faults (black masses at night, the merged group, the lower half of the tall cedar before the dark wood).

## What must stay
- The build of the grown and old cedars: short thick trunk that divides, level limbs, flat tops, gaps. The fine grain of the needles is right too: contrast between neighbours .42 to .45 of the mean, photographs in daylight .33 to .45.
- The deep pointed recess with the low door, the lintel cross and the corner stones: the chapel in the Cedars of God has this very kind of door. The low flat house, the bell arch above the door and their proportion (.38 of the front, Tannourine .36).
- The turn of 12 degrees to the right, the place and the size of the house.
- Dark door and windows by day and dawn; the soft warm fall of light on the wall in the evening; the trees at dawn as dark outlines (25 of 255, a real one 30).
- Admitted, but nobody sees it, leave it: CEDAR_4 planted twice, blind niches, coarse back wall, the spare veteran.

## Photographs that helped most (Commons)
Cèdre du Liban Barouk 2005 (twin of CEDAR_6_OLD); Cedar beside mountain road, Shouf, 2018 (March sun); The Ceders road view and Lebanon cedar forest (same pixel size as ours); Cedars with mountain (two greens side by side); Young Lebanese Cedar Tree (Lebanon) and Réserve naturelle du Chouf neige 03 (young ones); An ancient church of Tannourine and Very Old church in Tannourine (4042437201) (the wall); Church within the Cedar Forest - panoramio (the door); Bcharré - Baalbek, chapel (6837539789) (shade on a wall).
