# The well in the prayer library

The mountain illustrates the owner's dream. A visitor first sees water, low light, the rim and an invitation. The figure at the well appears after the visitor chooses Amen at the end of a prayer. The illustration makes no claim about the effect of praying.

## Visiting a cave

Each of the twelve links on the English mountain has an Arabic counterpart. The language selector and the destination URLs stay the same. Every visible stone arch remains part of its own named link.

- `app.js` loads `prayer-amen.js` on those prayer routes. Its controls use `prayer-amen.css` and `locales/{en,ar}/prayer-well.json`.
- The existing prayer keeps its final Amen for anyone reading or listening. A native button follows the last prayer paragraph. Each of the nine days has its own ending on the full novena page. The chaplet and litany each have one.
- A press warms the lamp and the button, subject to motion preferences. It adds a link to the localized library at `#blessing` inside a status region. Focus stays on the button. Tab reaches the link. Finishing Read Aloud leaves the reader focused and does not count as pressing Amen.

## What the browser remembers

`sessionStorage.scPrayerWell` holds the current local calendar date, the path of the last completed prayer with an optional novena day fragment, and a `seen` flag once the moment begins or a still is shown. No duration, intentions or prayer count are recorded. A same-origin `BroadcastChannel` with the same name lets an already-open library tab receive that completion. The signal is sent on the device. No completion data is submitted to a server.

The library checks the date and the known cave paths on load, on returning to a tab, on restoration from the back-forward cache and at local midnight. A bare fragment grants nothing. A fresh independent tab has its own storage. With blocked session storage the return link still works, but a new document cannot recover the completion. Without BroadcastChannel the current tab's return still works.

The public privacy page lists language, moderator and cache data. It does not explicitly describe this temporary prayer record or the tab message. The privacy text is unchanged. Review that gap and the new Arabic lines before publication.

## Drawing the blessing

`prayer-well.js` owns the local state, the intersection of the pool with the viewport, the verse, the replay button and the shaders for the empty water and fireflies. `prayer-scene.js` owns the renderer and the ordinary walkers. If supplied, `window.scMotion()` returns the shared motion preference object. Each Stop disposes the renderer. Play can build another renderer without losing the state of the visit.

The page has no image of the seated figure in its initial markup or preload list. The renderer imports `prayer-blessing.js` after a completed prayer. This optional file attaches its drawing functions to `scPrayerWell.painting` and contains routes measured on each photograph. The current prayer chooses the first light and its path to the stones. The subsequent lamps run from the lowest terrace to the summit. The shadows and outgoing light use the same depth map and camera as the mountain. The painted torso and the two arm poses keep the supplied face.

| Elapsed time | Visible change |
| --- | --- |
| Arrival | The sky darkens. One lamp marks the visitor's cave. Light follows the steps down. |
| 1.57–3.19 s | Light travels once around the rim. Each stone keeps some light. |
| About 3–6 s | Walkers pause. Lamps answer in order. Shafts of light, dust and a few blossoms rise. |
| 5.33–7.32 s | The opaque outline appears. Details of the robe, beard and face return as the gold subsides. |
| 7–9.75 s | The hand rises. Light travels across stone, paths and foliage. |
| 8.15 s | The verse appears and a polite live region reads it. |
| 10 s onward | The replay button appears. The verse remains until the visitor leaves or the local day changes. |

A new completion starts a new moment. A repeat visit on the same day opens on the peaceful end. Replay keeps the verse and keyboard focus. Scrolling away during the moment completes it. A stopped renderer, reduced motion, forced colors, data saving or missing WebGL gives the appropriate still and no replay animation. With scripting disabled the well stays empty and the verse is plain text below the caves. Printing omits the artwork.

## Verification

Run `tests/prayer-well.spec.js` and `tests/prayer-mountain.spec.js` with the phone and laptop projects. The laptop project also runs the separate browser engines at phone and desktop sizes. The real-card tests step only the scene clock. The browser still compiles the shaders, decodes the images and composites the actual frames. Supply `MOUNTAIN_REVIEW` to retain the frames outside the checkout. Other tests use an instrumented context to check the exact lamp, path, release of resources, interrupted navigation and replay when a real GPU is absent.

After a change to the generated library, rebuild the page, the international files and the search index. The Arabic equivalence fingerprint uses the file on disk. Run the international check after the translated page has been written, and regenerate if the fingerprint changed.
