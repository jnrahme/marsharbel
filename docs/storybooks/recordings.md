# The recordings of the children's books

- A page names its recording in its story data (`audio`), and its voice in `VOICE_PACKS` of the reader. `storybook-audio-manifest.json` lists them all with size, length and fingerprint (`node scripts/build-storybook-audio-manifest.mjs`).
- All voices are equally loud: each page about -17 LUFS, never above -1 dB, the quiet sentences at most 7 LU below the loud ones. `python3 scripts/level-story-audio.py` measures them, `--write` levels those that are not. It needs ffmpeg and numpy, keeps words, length and file names, and refuses a file that is not the same recording.
- After a new or changed recording: level it, then `node scripts/build-storybook-audio-manifest.mjs`, `node scripts/books/build-api.mjs`, `npm run books:check` and `tests/storybook-audio.spec.js`.
- A recording speaks exactly the words of its page. When the words change, the recording changes with them.
