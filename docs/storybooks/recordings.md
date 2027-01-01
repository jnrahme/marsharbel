# The recordings of the children's books

- A page names its recording in its story data (`audio`), and its voice in `VOICE_PACKS` of the reader. `storybook-audio-manifest.json` lists them all, and those that a page of a story names also with size, length and fingerprint (`node scripts/build-storybook-audio-manifest.mjs`).
- The readers ask for a recording with a number behind its name (`?v=`). The same script writes it (`RECORDINGS` in `storybook.js`), and it changes with the recordings: the delivery network and the browsers keep recordings for some time, and nobody should hear old and new pages in one book.
- All voices are equally loud: each page about -17 LUFS, never above -0.7 dB, the quiet sentences at most 7 LU below the loud ones. `python3 scripts/level-story-audio.py` measures them, `--write` levels those that are not. It needs ffmpeg and numpy, keeps words, length and file names. A page that does not come out right stays as it was and is named at the end.
- After a new or changed recording: level it, then `node scripts/build-storybook-audio-manifest.mjs`, `node scripts/books/build-api.mjs`, `npm run books:check` and `tests/storybook-audio.spec.js`.
- A recording speaks exactly the words of its page. When the words change, the recording changes with them.
