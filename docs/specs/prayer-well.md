# The well in the prayer library

The mountain illustrates the owner's dream. A visitor first sees water, low light, the rim and an invitation. The figure at the well appears after the visitor chooses Amen at the end of a prayer. The illustration makes no claim about the effect of praying.

## Release while translation review is pending

Only the English library and its prayers currently use the mountain and the well. The Arabic library keeps the earlier page and opens in the prayer room. German has no mountain. The page loader checks the published language and route. The ending itself also excludes localized paths, including a visit from a tab with an earlier loader.

## The first view

Only the English library asks for the mountain through its response headers. The tall and wide AVIFs show the same empty mountainside and crop as the fine WebP. The still picture is independent of WebGL. The camera and the weather come to rest by the fifth second. Flames and walkers keep their own clocks.

## Visiting a cave

Each of the twelve links on the English mountain has an Arabic counterpart. The language selector and the destination URLs stay the same. Every visible stone arch remains part of its own named link.

`prayer-walk.js` uses thirteen measured pairs of stone edges at each entrance. The monk stops and bows at the threshold, then takes four steps behind the nearer jamb. A fragment of either the habit or its shadow outside the opening is hidden by the same stone. The path at the edge of the tall photograph continues off screen.

A normal visit from the moving scene expands the selected opening over the window in 220 ms. The clipping path starts at the projected doorway, including the crop, depth and reading direction. The navigation timer is independent of animation frames. Losing the renderer hands off the visit immediately. Reduced motion and unenhanced pages use the link directly.

- `app.js` loads `prayer-amen.js` on those English prayer routes. Its controls use `prayer-amen.css` and `locales/en/prayer-well.json`.
- The existing prayer keeps its final Amen for anyone reading or listening. A native button follows the last paragraph of each complete prayer card. There are three on each of the healing and sick pages, two on each of the other seven pages of intentions, nine on the novena, one on the chaplet and one on the litany. These 31 endings all use the same words and appearance.
- A press warms the lamp and the button, subject to motion preferences. It adds a link to the English library at `#blessing` inside a status region. Focus stays on the button. Tab reaches the link. Finishing Read Aloud leaves the reader focused and does not count as pressing Amen.

## What the browser remembers

`sessionStorage.scPrayerWell` holds the current local calendar date, the path of the last completed prayer with an optional novena day fragment, and a `seen` flag once the moment begins or a still is shown. No duration, intentions or prayer count are recorded. A same-origin `BroadcastChannel` with the same name lets an already-open library tab receive that completion. The signal is sent on the device. No completion data is submitted to a server.

The library checks the date and the known cave paths on load, on returning to a tab, on restoration from the back-forward cache and at local midnight. A bare fragment grants nothing. A fresh independent tab has its own storage. A new tab opened from the blessing link may ask the referring prayer page for its saved completion while that page remains open. With blocked session storage the return link still works, but a new document cannot recover the completion. Without BroadcastChannel the current tab's return still works.

The link after Amen brings the stones into view once on a fresh arrival. A return through history keeps the reader’s position. If the ring is visible and the scene loads nothing further for eight seconds, the finished still and verse appear. Later files can restore movement and offer replay without automatically repeating the blessing. The same eight seconds hold when a turn of the device during the blessing has to wait for its files. The arrival never stops with half a header: it leaves whole when there is room for the figure.

What a broken line may lose once comes again. The words of the Amen button and the resting portrait are asked for up to three more times, each time after a failure or after eight seconds without an answer, and the first good answer wins, whichever request it belongs to. The portrait enters the page only when it is complete, so nobody meets a broken picture at the well.

The public privacy page lists language, moderator and cache data. It does not explicitly describe this temporary prayer record or the tab message. The privacy text is unchanged. Review that gap and the new Arabic lines before publication.

## Drawing the blessing

`prayer-well.js` owns the local state, the intersection of the pool with the viewport, the verse, the replay button and the shaders for the empty water and fireflies. `prayer-scene.js` owns the renderer and the ordinary walkers. If supplied, `window.scMotion()` returns the shared motion preference object. Each Stop disposes the renderer. Play can build another renderer without losing the state of the visit.

The page has no image of the seated figure in its initial markup or preload list. The renderer imports `prayer-blessing.js` after a completed prayer. This optional file attaches its drawing functions to `scPrayerWell.painting` and contains routes measured on each photograph. The current prayer chooses the first light and its path to the stones. The subsequent lamps run from the lowest terrace to the summit. The shadows and outgoing light use the same depth map and camera as the mountain. The painted torso and the two arm poses keep the supplied face.

| Elapsed time | Visible change |
| --- | --- |
| Arrival | The sky darkens. One lamp marks the visitor's cave. Light follows the steps down. |
| 1.57–3.19 s | Light travels once around the rim. Each stone keeps some light. |
| About 3–6 s | Walkers pause. Lamps answer in order. Shafts of light, dust and a few blossoms rise. |
| 5.33–7.06 s | The front stones cover the umber outline. A soft gold edge gives way to the painted habit and face between 6.16 and 7.06 s. |
| 7–9.75 s | The hand rises. Light travels across stone, paths and foliage. |
| 8.15 s | The verse appears and a polite live region reads it. |
| 10 s onward | The replay button appears. The verse remains until the visitor leaves or the local day changes. |

The same foreground rim covers both the beam and the painted figure. Rock and leaves share the widening cone of light. Where the beam crosses a name its ink recedes from 3.5 to 3.8 s and returns from 7.6 to 8.2 s. Its link and accessible name remain in place.

On arrival the verse and replay control reserve their final space before the first glow. A completion from another open tab waits while someone reads lower on the page. Returning to the top lets the words take their space. The page never scrolls to compensate for an arriving verse.

A new completion starts a new moment. A repeat visit on the same day opens on the peaceful end. Replay keeps the verse and keyboard focus. Scrolling away during the moment completes it. A stopped renderer, reduced motion, forced colors, data saving or missing WebGL gives the appropriate still and no replay animation. With scripting disabled the well stays empty and the verse is plain text below the caves. Printing omits the artwork.

Notes that the script only hints at: the plate and its depth map use photograph coordinates, and the pool is an ellipse fitted inside the bottom course of stones, behind the front rim, with one projection for the rock and the leaf cutouts. A suspended tab or an unfinished rotation can keep the last painted frame for as long as it likes, so only a fresh draw may reveal the canvas again. While the page places itself on arrival and the title stands over the picture, `overflow-anchor` is off for three seconds (where the title stands above the picture the browser rightly makes up for it): the web font shortens the title from three lines to two, and browsers would move the page by up to twenty pixels to make up for it.

## Arabic source check

Numbers 6, verses 24–26, appears in the upper left column of printed page 61, [leaf 65 of the Beirut 1897 scan](https://archive.org/download/AlKitabAlMoqadas/AlKitabAlMoqadas.pdf#page=65). Some marks in verses 25 and 26 are indistinct even at the native scan resolution. The draft therefore keeps its earlier wording and attribution. It must not be credited to the Beirut edition until the exact text can be verified.

## Verification

The mountain styles live between `valley:start` and `valley:end` in `prayer-valley.css`. The guard in `scripts/qa/check_design_parity.py` checks the two still AVIFs, filters, layout exceptions and the brief retreat of the overlaid name above the well. Run `python3 -B scripts/qa/test_design_parity.py` after any stylesheet change.

Run `tests/prayer-well.spec.js` and `tests/prayer-mountain.spec.js` with the phone and laptop projects. The laptop project also runs the separate browser engines at phone and desktop sizes. The real-card tests step only the scene clock. The browser still compiles the shaders, decodes the images and composites the actual frames. Supply `MOUNTAIN_REVIEW` to retain the frames outside the checkout. Other tests use an instrumented context to check the exact lamp, path, release of resources, interrupted navigation and replay when a real GPU is absent.

After a change to the generated library, rebuild the page, the international files and the search index. The Arabic equivalence fingerprint uses the file on disk. Run the international check after the translated page has been written, and regenerate if the fingerprint changed.
