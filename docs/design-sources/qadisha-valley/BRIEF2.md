# Second round: from "very good" to "I would swear it is a photograph"

Read first `BRIEF.md` in this folder (the frame, the rules for the 3D work, the four hours) and `../briefs/RULES.md`. The first round is built and was judged by strangers with real photographs beside it: 6 of 10. Their corrections are measured and concrete:
- `judge-cedar.json` (cedars and chapel), `judge-hill.json` (hillside and way), each with `tells` (what, where, fix) and `keep` (must stay as it is).

You work in a copy, never in the first folder (`cedar/` and `hill/` are being used by somebody else right now):
- cedars and chapel: `cedar2/` — hillside and way: `hill2/`.
Correct the paths inside the scripts so that everything reads and writes in your own folder; `assets/`, `frame.py`, `bake.py` and `light.py` are shared and are not changed by you.

Who does what where the tells overlap:
- `cedar2/`: tells 1, 2, 3 (lamps, windows, sight line), 5, 7 and the greens of 8 of `judge-cedar.json`.
- `hill2/`: all eight tells of `judge-hill.json`, and from `judge-cedar.json` the plan of the cedars (tells 6 and 8: `CEDAR_PLAN` in `hill2/hill.py`: places, heights, turns) with the oak bush at the left front corner of the chapel.
- The sky light (tell 4 of `judge-cedar.json`) belongs to the keeper of `light.py`. Leave it, but say in your report whether you still need it after your own change.

How to work
1. Build the state of round one, render the same crop as the judge names, measure it: that is your "before".
2. Take the tells in their order. Use the numbers of the judge as the starting point, look at the result at its real size, and measure again with the "done when" value. If a number makes the picture worse, keep what looks real and write down why.
3. After every two tells one picture of the whole frame (wide and tall) with the valley behind it: does the composition still hold? The `keep` list is as binding as the tells.
4. Compare at the same pixel size with at least three real photographs (Wikimedia Commons; only look, copy nothing). Put before, after and your measurement side by side in one picture for yourself.
5. For the valley behind it copy `valley/valley.blend` once into a temporary place and use that copy; the original may be written at any moment. The same with `hill/hill.blend` or `cedar/*.blend` if you need the neighbour's part.

The computer is shared with other work and tests: one Blender at a time, `CYCLES_CONCURRENT_STATES_MAX=2097152`, below 7 GB of memory, proofs at most 960 px wide with 64 to 128 samples, not more than four proofs in full size altogether. Never the owner's open Blender window. Long commands with `../tools/away.sh <log> <command>`.

Result
- The same file and collection names as before (`cedar.blend` with `CEDARS`, `chapel.blend` with `CHAPEL`, `hill.blend` with `HILL`, `PATH`, `LANTERN_nn`, `LANTERN_LIGHT_nn`, `use.py`, `hill.CEDAR_PLAN`), so that the join only changes the folder.
- `REPORT2.md` in your folder, at most one page: tell by tell what you did, the measurement before and after, what you did not do and why, what the join must know. Pictures in `proof/`: wide and tall, all four hours at 960 px, plus the two crops that show the change best.
