# Weekly Rosary (English, opt-in)

The daily rendering code remains the default; the daily **upload schedule is paused**. No built-in step in this profile uploads, edits or schedules anything on YouTube. A stage merge is not publication or approval of a specific recording or video. `reviewed_prayers.py`, equivalence data and the pack registry are unchanged.

- Use `python3 new_day.py YYYY-MM-DD --edition weekly-v1` for the draft edition plan. The four-set rotation starts Sunday, December 27, 2026. The report leaves feast claims and playlist IDs pending verification. It lists proposed titles, tags, title-card references and thumbnail direction.
- `--edition weekly-v1` selects the profile explicitly; an `edition_profile` opt-in on the normal day pack is also understood. Do not set it in existing default packs. Weekly configuration and additional art ledger rows are in separate sidecars so that the existing daily inputs retain their original bytes.
- For the verified weekly replacements, use `python3 bootstrap_packs.py en joyful --weekly --from-dir /path/to/downloads` with the ledger-pinned `w1.jpg` through `w5.jpg`. For Luminous, the separate replacement is `w2.jpg` (Cana). Without `--from-dir`, bootstrap tries each exact HTTPS Wikimedia asset URL in the ledger; it never accepts a different hash. This step does not install the donor or standing art. Glorious, Sorrowful and the four standing Luminous art files still need exact rights evidence. The renderer will stop on an incomplete ledger.
- Render a draft thumbnail with `python3 make_thumbs.py --mystery joyful --date 2027-01-03 --art packs/en/joyful/art-weekly/w1.jpg --out /tmp/joyful-thumb.png`. The input artwork must match the weekly ledger.
- `build_day.py --edition weekly-v1 --weekly-audio-review /private/path/review.json` uses the usual required intro, date and pack arguments and a separate output directory. It requires a reviewed donor/map pair and the private receipt below. It does not substitute old audio, old prose, or generated Scripture. It writes a weekly master, description, manifest, time map and title/bead frame grabs. `--saint-check off` is for isolated test use only.

## Description credit

Every tracked Rosary description template uses `Produced by Marsharbel.com.`
alongside the artwork credits. The four English mystery packs each have a standard
and weekly template; the factory has no other locale description templates today.
Do not add template translations without review. The new credit is not
a change to any platform disclosure requirement or altered-content setting. The
flag-off renderer reconstructs the original metadata bytes only for paused daily
reproduction and equivalence testing. It is not an upload route and does not update
any existing video. The retired line is not emitted by the weekly renderer.

## Private audio receipt

- Bind `donor_sha256`, `map_sha256`, `sample_rate` (44100), `review_ref`, `prayers_complete: true`, and `remaining_spoken_text_reviewed: true` to an independent review of the exact recordings and edits. The renderer cannot attest whether a human independently reviewed them.
- `opening` must carry `wav_sha256`, `text_sha256`, `source_kind` (`scripture` or `traditional_prayer`), `source_ref`, `display_ref`, `review_ref`, and `site_written: false` for the exact intro it will show and play. Do not reuse the generated daily saint intro.
- `cuts` uses exact zero-based decoded sample indices, with exclusive `end_sample`. Document every legacy `meditation` and any `authored_close`, `authored_intention`, `authored_family_announcement`, and `authored_title_announcement` by exact map `source_key`. Weekly removes the legacy announcement audio too; it uses a two-second silent title hold, not a site-written script. A `silence` cut additionally gives `reviewed_silence_start_sample` and `reviewed_silence_end_sample`. The source must establish the reviewed span contains no speech, exceeds 2.5 seconds, is not reused, and leaves at least 1.2 seconds of rest. No other cut type is admitted. Preserve the full prayers, at original speed, in the retained slices.
- `bead_scripture_clips` must cover all 50 distinct `(decade, bead)` placements. Each entry requires integer `decade`, `bead`, verbatim Douay-Rheims `text`, `text_sha256`, `ref`, `source_url`, `review_ref`, relative `wav`, and `wav_sha256`. Approved audio bytes are a separate input, mono signed 16-bit PCM at 44.1 kHz. Five title verses come from `scripture.json` and are a separate visual placement. Legacy prose readings are removed, not replaced by their screen text. A partial decade check cannot unlock a production film.
- Keep donor files, review packages, voiced Scripture and full renders out of this code branch. Before any later distribution, verify rights, actual decoded sample ranges, the full film and sound, distinctness and current Section 7 release requirements. Do not treat a policy claim, next date, or a Private upload as already approved.

Offline regression: `python3 tests/weekly_tests.py`.
