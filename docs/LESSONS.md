# Marsharbel lessons, corrections and rules

Universal log for anyone working on [marsharbel.com](https://marsharbel.com): agents, Instinct, designers, marketers, and people. Read this before merch, site, rosary, or growth work. Follow the rules here. Joey's newer direct instruction wins if something here is older.

This file does not replace the site repo's `AGENTS.md`, which remains the engineering rulebook and should be updated when a new hard engineering rule lands. Instinct briefing technique stays in [instinct-playbook/lessons-log.md](instinct-playbook/lessons-log.md). Merch print-file application detail is in [merch-print-files-v5/APPLY.md](merch-print-files-v5/APPLY.md).

**No secrets.** Never add passwords, codes, tokens, keys, recovery phrases, or sign-in links to this file, the vault, chat, or the public repo.

Dates and times are America/New_York (ET) unless a source says otherwise.

Sources used to compile this file (24 Nov 2026): Joey's standing rules in durable memory (`/bot/rules`, `/bot/workstream/marsharbel-task-board`, `/bot/organization/marsharbel`); the Marsharbel.com CEO conversation and WhatsApp Messenger relays of Joey's and Instinct's corrections; this vault (`Projects/Marsharbel.md`, `task-board/board.md`, `growth-log.md`, `instinct-playbook/lessons-log.md`, merch audits and APPLY.md, `Decisions/2026-09-21 Marsharbel site.md`); and the site repo `AGENTS.md`. Nothing here was invented. Where a later instruction supersedes an earlier one, the later one is marked.

Structured copy for the self-heal runs (repeat counts, search, brief snippets): [lessons-db/](lessons-db/README.md). Record each new mistake there too with `lessons.py add`, or bump a repeat with `lessons.py seen`.

## How to append

1. Run `git pull --rebase` in `jnrahme/joey-projects-vault` first.
2. **New or changed rule:** add or edit a bullet in the matching section (Hard, Process, Store and merch, or Content). Note the date and who decided it (usually Joey). If it supersedes an older bullet, say so in that bullet and leave a short pointer rather than deleting history.
3. **New mistake or correction:** append one row to the table in section 5, at the bottom. Columns: Date | What went wrong | Correction | Rule that prevents it repeating. Keep it factual and short. Point at the rule in sections 1–4 when one exists.
4. Do not invent numbers, outcomes, or rules. If something is still an open question for Joey, say so. Do not record secrets.
5. Commit and push to the vault `main` branch. Also copy the updated file to `/workspace/marsharbel-lessons/LESSONS.md` so it can be added to the `jnrahme/marsharbel` repo (for example under `docs/`). If the engineering rule is new, update the site repo `AGENTS.md` in the same change set when you are working in that repo.

---

## 1. Hard rules

What never to do, and what stays Joey's call.

1. **Joey decides:** money, payments, cards, spending, agreements, sharing or using credentials, security settings, making the Shopify store public, product or file deletions he has not already approved, and other irreversible steps. Standing since he named a Marsharbel CEO on 10 Nov 2026, restated 11 Nov and 14 Nov (standing permission to brief Instinct as Joey does not cover these).
2. **Never** enable real payments, remove the store password, publish a store theme, spend money, or enter card information. The merch store (`marsharbel-test`) stays password-protected, Draft/test only, with no real payments until Joey approves release (standing, 10–12 Nov 2026). Leave product status and prices unchanged unless he says otherwise.
3. **Do not** let Instinct, or anyone else, reset the Shopify store password.
4. **Never** put passwords, codes, keys, or tokens in chat, in this vault, or in the public `jnrahme/marsharbel` repo. The repo has been public since 24 Sep 2026. Vault notes may name a credential's purpose, not its value.
5. **Never** complete Google "Verify it's you" / sign-in prompts, and never send "ready" or otherwise approve those prompts for Joey. If YouTube Studio or another Google surface asks him to confirm on his phone, wait for him.
6. **Do not** open WhatsApp Web to talk to Instinct. Instinct briefs go through the WhatsApp Messenger teammate, as Joey, and those sends need his approval on the exact message. An expired approval card is final: do not retry or reword it.
7. **Do not invent numbers.** Name the metric exactly (for example GA4 users vs sessions vs "daily users"), the date range, and the time zone, and say who measured it. Instinct "est." impact figures are judgment, not measured results (growth log, 20 Nov 2026). If you do not have a fresh export, say so.
8. **Verify, then announce** (Joey, after the 12 Oct 2026 Arabic-pages incident). Never say "live", "done", or "public", and never send a link, until the exact thing being shared has been checked and works. Applies to site pages, merch, rosary videos, and status reports.
9. **Do not claim** an external or native-speaker review took place if it did not (site repo `AGENTS.md`, editorial review).
10. **Stop all coding and new code briefs** (your own and Instinct's) once Joey's weekly usage reaches 90%. Check usage before heavy work (Joey, 16 Nov 2026).
11. **Paperclip board auth recovery is declined.** Do not run it. Track work on Instinct's side and in this vault until Joey says otherwise (Joey, 23 Nov 2026).
12. **Rosary cadence** (Joey, Dec 15, 2026, replaces the old never-pause rule): daily uploads are paused; the rosary restarts weekly (Private by Dec 23, Public Sun Dec 27 after the compliance gate and Joey's approval) once the weekly upgrade lands. Reason: 50 near-identical daily videos risked YouTube's repetitive-content rules.
13. **Language integrity** (hard rule, Joey, 12 Oct 2026, after the Arabic switcher incident): every new page ships in every language in the same release; localized pages must stay linked and structurally mirrored; any locale change gets a language-switcher and hreflang check before it is announced.
14. **Do not delete published URLs.** Deploys are throttled and must never wholesale overwrite or delete existing site files (Joey, 21 Sep 2026, after a manual upload took core files offline). Product deletions in the store also stay with Joey until he approves a specific delete.
15. **Do not add frameworks, new subdomains, or a second language control** unless Joey explicitly asks (site repo `AGENTS.md`). Keep the site simple. The existing top language selector is the one control on app pages.

---

## 2. Process rules

1. **North Star** (Joey, 19 Nov 2026, 11:19 PM): 1,000+ real human visitors a day (GA4) and Google page 1 for Saint Charbel searches. Instinct runs a daily growth check; the CEO does a live-site check; at least 10 growth tasks stay in progress; stuck work gets unblocked; work is logged on the [task board](task-board/board.md) and in [growth-log.md](growth-log.md).
2. **PRs go into `stage`.** Never push directly to `stage` or `main`. Cut a branch from the latest `stage`, open a PR, run the full QA gate, merge only when CI is green (standing since 24 Sep 2026; auto-merge on green CI is allowed without a further check with Joey, 11 Nov 2026, 11:45 AM). `stage` is production: a merge to `stage` deploys marsharbel.com. `main` is updated only by stage-to-main promote PRs. Do not treat `main` or the #559 promotion PR as the live source; see process rule 17.
3. **No-breakage rule** (Joey; wording used in briefs and restated in this work): before pushing anything live, run the full test suite and a quick smoke check of the main pages (home, saint pages, and any prayer or devotion pages, in the languages that exist, switcher included) to confirm nothing broke. If any test fails or a page errors, do not push — report what failed instead. Only push when everything passes. Merge only on green CI.
4. **Rendered review before done** (Joey, 27 Sep 2026; site repo `AGENTS.md`). CI green is a precondition, not the gate. Open the affected pages in a browser on desktop and phone. HTTP 200 and tests alone have shipped unstyled pages. If no browser is available, the work waits. Verify live after every merge. If something broke, roll back and report; do not hot-patch live files outside the merge flow.
5. **Auto-merge on green, pause on red** (replaced "one merge at a time" on 25 Nov 2026 with the throughput brief; Joey's 8:40 PM rule: always send to Instinct and decide nonstop). Up to 3 PRs in flight this week, 5 from Dec 2. After each deploy, check the changed URLs live. If stage QA or a Hostinger deploy goes red, pause all merges until it's fixed forward. Never stack merges on red.
6. **Spec-driven site work:** each change has a written spec with success criteria and ships as a PR into `stage` that must pass CI before merge (11 Nov 2026).
7. **Every brief gets a board row** (Joey, 19 Nov 2026) in `Projects/Marsharbel/task-board/board.md`: date sent, owner, task, priority, status (`sent` / `in progress` / `completed` / `dropped`), date completed, notes and links. Grouped by week starting Monday, ET. Update the row as replies come in. The same rule covers Instinct, Designer, Marketing, and CEO research.
8. **Make sure assets actually reach Instinct** (Joey, 20 Nov 2026). Send the files, upload them where they need to go, or share them through Joey's email that Instinct can read. Do not stop at describing them.
9. **Finished work only when showing Joey.** No Shopify "Example product" tiles, stock photos, empty spots, or other placeholders (Joey, 20 Nov 2026). Proof before done: PR links, live URLs, desktop and phone screenshots, per-item status.
10. **Take charge of steps that do not need Joey** (Joey, 11 Nov 2026), including confirmations, admin setup that is already authorized, and chasing Instinct. Message him only for things that require him or that he truly needs to understand (Joey, 20 Nov 2026). Standing permission (14 Nov 2026, 1:55 PM): speak to Instinct as Joey and get the work done; money, credentials, and going public still need him.
11. **When work stalls, get Instinct to unblock itself through proper prompting** (Joey, 25 Nov 2026; replaces the 24 Nov rule to unblock with your own development power). Send Instinct a clear brief: context, the exact blocker, concrete steps, pre-approved routine actions, and acceptance criteria. Do not take over the build work with cloud agents. Keep this log where any agent or person working on the app can read it (the vault and the repo).
12. **Instinct briefs** follow the current rules in [instinct-playbook/lessons-log.md](instinct-playbook/lessons-log.md) (v2, 19 Nov 2026): priority label and one job per item; exact metric definitions; a list of what not to touch; pre-approve routine steps so work does not stall; say which brief supersedes which; measurable specs (inches, colors, URLs), not adjectives; product-type layout rules; ask for the exact blocker in words; one end-of-day report per daily job; every review gate names who clears it and how (no ownerless "Scrum" or native-speaker gates); reuse pipelines and assets instead of rebuilding by hand each day.
13. **PR-specific holds (as of 23–24 Nov 2026):** do not merge #947 until its review caveats are resolved, CI is green on the exact head that was reviewed, and the full suite plus smoke check pass. Do not merge #939; once the Scope B PR exists, close #939 with a pointer to that PR.
14. **Checkpoint work to an origin branch** at every milestone. Work must not exist only in scratch (a full storybook WIP was lost to a workspace wipe on 27 Sep 2026).
15. **Keep the Marsharbel dashboard "Work in progress" section current** whenever a brief is sent or status changes, and on every routine run (Joey, 19 Nov 2026, 11:20 PM).
16. **Growth is judged on GA4 and Search Console outcomes**, not on how many items shipped (Joey, 17 Oct 2026). Shipping target: **40+ merged PRs a day into `stage`** (Joey, 25 Nov 2026, 9:38 AM; supersedes the 16 Nov target of 20). Only real, small, single-purpose PRs count; no churn or split-up changes to pad the count. The target never overrides the no-breakage, green-CI, language-integrity, or Joey-only rules. Operating plan: [throughput-plan.md](throughput-plan.md).
17. **Every merge into `stage` is a live push** (verified 24 Nov 2026). marsharbel.com is served from the `stage` branch by Hostinger sync; stage merges of #948 appeared live within minutes. Do not treat `main` or the #559 stage-to-main promotion PR as what is live. As of 24 Nov 2026, `main` was 423 commits behind and is not the live source. The full test suite and an all-language smoke check must pass before any merge to `stage`. See also process rules 2 and 3.

---

## 3. Store and merch design rules

The test store stays password-on and unpublished. Apply these before any product is shown to Joey or left in the catalog. Every product must pass a measured check (true-scale mockups, readable text, matching CREAM and INK files) before he sees it (Joey, 20 Nov 2026: "pay attention to all the details and get this done right on all the merchandise").

### Placement

- **NOVHEM back** (Joey, 16 Nov 2026, tightened 20 Nov after the merch audit): back art is at most 12×12 in (12 in wide, centered, top about 4 in below the back collar seam), inside Printful's 12×16 back area. Do not use the "large 15×18" placement, which shrinks sizes M and below. No bottom captions, no MARSHARBEL.COM footers, rest of the back clean. This applies to current and future shirts.
- **Drop tees, measured Printful setting** (Joey, 22 Nov 2026, after checking the 4:16 PM sheets): keep the placement that already matched By His Wounds and He Is Risen, **3.3 in from the top of the print area**, 12 in wide. Instinct had offered to move it to a literal 4 in; Joey kept 3.3 in so the drop line matches those tees.
- **Front A:** 4 in wide left-chest mark (cross + MARSHARBEL). Top 3 in below the front collar seam; center 4 in toward the wearer's left of the center line (Joey, 20 Nov 2026, 12:08 PM).
- **Front B:** 9 in wide centered lockup with the verse reference, top 3 in below the front collar seam. Both fronts stay offered; the lockup does not replace the chest mark (Joey, 20 Nov 2026, restated when live products were discussed).
- **Zip hoodie and crew left-chest mark:** 3.6 in wide, fully on the left chest panel, clear of the zipper (passed 22 Nov 2026; 3.6 in matches the hoodie and crew, rather than a literal 4 in on the zip).
- **Zips stay Black only** for now; no new zip colors (Joey, 22 Nov 2026).
- Tee sleeve: centered in Printful's 4×3.5 in sleeve area. Hoodie sleeve: long vertical MARSHARBEL stack in the 3×12 in sleeve area. Inside label (tee): logo only, centered in the 3×3 in area.
- Check mockups at XS, M, and 5XL for each color.

### Ink and color

- **Black / INK art** on White, Ash, Natural, and Sand.
- **Cream ink only** on dark garments (black, navy, charcoal, forest, and other darks).
- Do not apply the optional two-colour Sand (`SAND-FIX-A`) files unless Joey approves them. His rule is black ink on Sand (APPLY.md).
- Print files should be 300 DPI, true alpha, no edge halos, and no semi-transparent fades (partial alpha prints as haze on DTG). Isolated dots below the print-floor should be grown before a file is applied (merch DTG audit, 22 Nov 2026).

### Galleries

- Show **back, then front**, for each color.
- **Group by color** (all of color A's images, then all of color B's), and link each variant to its own color's photos (Joey, 20 Nov 2026).
- Open with the printed side, never a blank side (Joey, 20 Nov 2026).
- **No side views.** Instinct began removing them from every color and every later build on 22 Nov 2026; keep galleries to one back and one front per color unless Joey asks for more. Drop only exact duplicates.

### Art and copy

- **Joey rejects AI-looking merch art** ("AI slop") on tees, mugs, and totes (14–17 Nov 2026 and the 20 Nov audit). New work may use a tattoo / pencil-sketch / crosshatched ink look as a style guide only, not a copy of someone else's drawing.
- **Keep the original Jesus Saves face** exactly as it is. Do not swap faces. Do not use Dürer, "peaceful" face options, or other face-option files (APPLY.md; Joey, 20–22 Nov 2026). An earlier 20 Nov note that he preferred a peaceful public-domain Christ after rejecting a tortured-looking face is superseded for Jesus Saves by this keep-the-original rule.
- **No captions or footers on the art.**
- Scripture must be a standard translation, checked word for word: cite **1 Peter 1:18-19** (not 1:19 alone); Iron Sharpens Iron uses a standard rendering (for example NIV/NASB/NABRE "one person sharpens another"), not The Message's "one friend sharpens another"; **WITH HIS STRIPES** for the KJV Isaiah 53:5 design (20 Nov 2026 audit and Joey's "fix all of them"). Since 31 Dec 2026 a verse on the website stands only as a Catholic Bible prints it (section 4). Whether the shirts and mugs that follow the KJV, NIV or NASB change is an open question for Joey.
- Liked references: black streetwear designs A Pray For Us and B Saint Charbel Back (halftone face). Design C Heart of Annaya was rejected (14–17 Nov 2026).
- Saint Benedict Medal: apply **v2** (12×12 back), not v1. The Iron Sharpens Iron alternate "as one friend" files are reference only; do not apply unless asked (APPLY.md).
- Live backs A, B, J1, and J2 are dark-garment (CREAM) only in the v5 set; there is no light-garment INK file for those four. Live D has both.
- Homepage and catalog: keep the layout, fill every section with real Marsharbel products, art, and Saint Charbel copy. No empty spots or stock photos, still on the draft/password theme (Joey, 20 Nov 2026, ~12:46–12:50 PM).
- Show apparel, mugs, totes, and tumblers in ways that fit the product type (do not hang a mug on a shirt rail).

---

## 4. Content rules

Rosary, prayers, saints, accuracy, and AI.

### Accuracy and sources

- Re-derive factual claims from primary sources before shipping (Holy See, UNESCO, and other cited sources). Do not ship claims from memory or from competitor sites (site repo `AGENTS.md`).
- **Every prayer and every Bible verse comes from a Catholic or Maronite source** (Joey, 31 Dec 2026: "this is 100% crucial"). For a prayer a Maronite source first, then another Catholic one, then our best judgment. A verse only as a Catholic Bible of that language prints it. Which Bible that is: site repo `docs/catholic-sources.md`.
- Original content only: nothing copied from competitors, no thin or AI-looking pages.
- Use "Letters", never "testimonials".
- Journalist-quality pages: images, videos, links, references. Pictures on every page.
- Keep the site's independent status clear, and distinguish original devotions from traditional or official texts.
- Do not invent traffic, ranking, or inventory numbers. Quote the export and its dates.

### AI and images

- **Content pages:** real photos from referenced sources, with rights recorded. Never generated or animated images on content pages. Storybook art is the one exception: painterly illustration (Joey, standing, site repo `AGENTS.md`).
- **No thin or AI-looking pages.** Merch follows the same bar (section 3).
- Licensed images and type-led motion only when a social post is briefed; no AI faces or AI art of the saint (brief to Instinct, 20 Nov 2026).
- Outreach follows Joey's godly-outreach voice (research the recipient, warm, humble, scripture-true, humanized, signed "In Christ, Joey Rahme"). **The gallery/AI line stays out** of those drafts (project page operating conventions, 4 Oct 2026).
- This log does not record a standing requirement to add a public "AI disclosure" label on pages. The standing rule is not to ship generated images or AI-looking merch and pages in the first place. If Joey later requires a disclosure line, add it here and in `AGENTS.md`.

### Languages, prayers, and saints

- Translations mirror the English page exactly; only the text changes. Every new or changed user-facing string lives under `locales/<language>/` with a stable message ID. Published pages must not silently fall back to English or machine translation to hide missing catalog text. Do not replace real translations with English copied into every locale. Validate meaning, not only structure (site repo `AGENTS.md`).
- Language-switcher and hreflang checks before announcing any locale change (section 1).
- Delete no URLs. The `/prayers` 301 and similar redirects ship as their own PRs, with the no-breakage gate.
- Saint of the Day cards need the language checks for every published locale before merge (for example the 24 Nov 2026 Saint Catherine card: all 11 language checks passed, then the full suite before the PR).
- Storybooks: scripts from primary sources; no miracle promises; reported experiences framed as reported; composite scenes flagged as composite. Each book needs English narration and must pass the source and Bible-reference gates before it is treated as finished (Joey correction, 22 Nov 2026). Every storybook ends with a "Points of reflection" outro (3–5 points). Checkpoint to origin as the book is built.

### Daily rosary (YouTube, Marsharbel channel)

- Daily uploads paused Dec 15, 2026 by Joey; weekly edition replaces them (see hard rule 12).
- Keep the weekly profile off by default. The dates above are targets, not approval to upload, publish, edit existing videos or change YouTube settings.
- Upload **Private** first, wait for copyright checks to come back clean, then set **Public**. Do not upload a packet that has failed its check.
- Do not trash a Drive packet until that date's video is confirmed Public.
- Do not re-upload a video that is already Public.
- Do not claim a day's rosary is missing, red, or unpublished without opening the live channel. Status must be verified (see the 23 Nov 2026 entry in section 5).
- Hold or replace packets with known defects, including a smeared closing card (original Nov 24, Nov 27, and Dec 1 English packets; use the corrected 23 Nov 6:47 PM packets) and the "we meditating" line in the concluding prayer (Dec 13, 14, and 15). If a defective version was already scheduled, set it to Private until the fixed version replaces it.
- Other recorded defects that blocked publish: the Nov 22 English master briefly showed the Nov 18 Saint Odo card; the Nov 23 English closing Versicle and Response was doubled; Arabic had a Creed text error and, at one point, a missing saint opening. Each had to pass its repair check before going public.
- Arabic packets may be uploaded to the same Marsharbel channel (Joey, 24 Nov 2026). Leave later Arabic packets in Drive for the morning upload if Instinct's YouTube picker fails; do not require Joey to upload them himself unless he chooses to.

---

## 5. Dated mistakes log

Append new rows at the bottom. Dates are ET.

| Date | What went wrong | Correction | Rule that prevents it repeating |
|---|---|---|---|
| 2026-09-21 | A manual Hostinger upload took core site files offline. Files from earlier commits had never reached the server, and a stale "all fine" report made it worse. | Joey set deploy rules: a deploy is not done until a full-site crawl against the repo passes; run the full QA gate before reporting done; never wholesale overwrite or delete existing files; a reported visual problem gets a top-to-bottom pass; verify a fresh `stage` pull and the live server before asserting the site is fine. `stage` later became the working branch, with PR + green-QA merges. | Hard rule 14; process rules 2–5; verify-then-announce (hard rule 8). See `Decisions/2026-09-21 Marsharbel site.md`. |
| 2026-09-22 | Extra language menus were added when the app already had a language selector at the top. Joey did not want the additional menus. | Keep a single language control (`#sc-language-select`) on existing app pages. Reuse existing UI; do not add a second control for the same purpose. Add a regression check when fixing a duplicate control. | Hard rule 15; site repo `AGENTS.md` "reuse existing controls". |
| 2026-09-27 | A hub shipped unstyled while returning HTTP 200. Test-only verification was treated as enough. | Nothing merges, deploys, or is reported done without a rendered review on desktop and phone. CI green is a precondition, not the gate. | Process rule 4 (golden rule). |
| 2026-09-27 | A full storybook's work-in-progress existed only in scratch and was lost to a workspace wipe. | Checkpoint production work to an origin branch at every milestone. | Process rule 14. |
| 2026-10-10 | Hostinger git-integration and a manual deploy raced, after merges were stacked. | One merge at a time: confirm live, then the next. After every merge, wait for the git-integration sync before a TUS deploy. Pause on red. | Process rule 5. |
| 2026-10-12 | Arabic pages were reachable by direct URL but not from the language switcher. An announcement went out with a wrong link. | Language-integrity hard rule: ship every language together, keep switcher and hreflang working, and never announce until the exact link and switcher path are verified. | Hard rules 8 and 13. |
| 2026-11-10 | An unbounded `pip install beautifulsoup4` pulled SoupSieve 4.0, which changed selectors and broke QA parsers that need the reviewed 2.10 behavior. | Install QA dependencies with `pip install -r scripts/qa/requirements.txt`. Dependency upgrades need explicit compatibility tests. | Site repo `AGENTS.md`, "QA parser reproducibility". |
| 2026-11-14 to 16 | Instinct's back-print tees came back too tall, with bottom captions, not Joey's placement. | Give exact measurements in every brief: top about 4 in below the collar, 12 in wide, centered, no captions. Later tightened to a 12×12 in maximum because Printful's back area starts near the collar. | Store placement (NOVHEM); Instinct brief rule 6 (measurable specs). |
| 2026-11-16 | The 20 PRs-a-day shipping target stayed at about 1–3 PRs a day. | Break work into many small named PRs, track counts daily, and do not wait on ownerless review gates. The target still does not override no-breakage or green CI. | Process rules 12 and 16; Instinct brief rule 1. |
| 2026-11-11 to 19 | Daily news and other handoffs stalled for days without a clear blocker. | Ask for the exact blocker (check, gate, reviewer, approval) before asking for a fix. | Instinct brief rule 9. |
| 2026-11-18 to 19 | The daily English rosary sat unpublished waiting on Joey's yes for a YouTube re-verify. | Pre-approve routine steps. Only money, agreements, credentials, and going public stay with Joey. Do not complete Google sign-in prompts for him. | Instinct brief rule 4; hard rule 5. |
| 2026-11-19 | A hanger-rail showroom went up fast, but the rail was choppy, a mug hung on a hanger, and products were not prominent. | Spell out how each product type is shown (apparel on the rail; mugs, totes, and tumblers in their own sections). | Store rules, product-type display; Instinct brief rule 7. |
| 2026-11-19 | An older hanger-rail brief and a newer redesign were both in flight. | When a brief replaces an older one, say "this replaces X". | Instinct brief rule 5. |
| 2026-11-19 | A 28-day GSC/GA4 export labeled total users as "daily users", and a script was added to Joey's private analytics repo without asking. Instinct flagged both itself. | Define metrics exactly, and say where files may and may not go. Do not invent or relabel numbers. | Hard rule 7; Instinct brief rules 2 and 3. |
| 2026-11-19 | Language reviews were stuck for weeks on a "Scrum" or native sign-off that nobody gives, which contradicts `AGENTS.md`. | Never create a review gate with no owner. Every gate names who clears it and how. Joey's rule is: research sources and use best judgment; external reviewers are not a required gate. | Process rule 12; Instinct brief rule 19. |
| 2026-11-20 | Front art sizing and placement on merch were wrong. Live backs sat about 1.4 in below the collar, chest logos were 2.4–3.0 in from center, several backs still had caption bars and MARSHARBEL.COM footers, and some files were taller than the 12×16 area with a 4 in drop. Joey said "fix all of them." | Recompose backs to at most 12×12 in at the NOVHEM drop; move chest marks to Front A (4 in) or Front B (9 in); strip captions and footers; measure before showing Joey. | Store placement rules; process rule 9. |
| 2026-11-20 | Merch used an AI-generated, upscaled Christ face, and a tortured-looking face was shown. Joey rejects AI-looking art. Ink was also mismatched: cream on Ash and White (art disappears) and dark ink on a Black tote. | Do not put an AI face on any product. Match INK to light garments and cream to dark only. For Jesus Saves, keep the original face; do not swap it for a replacement. | Store art and ink rules. |
| 2026-11-20 | Scripture on merch was wrong or loosely paraphrased: Covered By His Blood cited 1 Peter 1:19 only; Iron Sharpens Iron used The Message wording "as one friend sharpens another" while calling it the full verse. | Cite 1 Peter 1:18-19. Use a standard translation for Iron Sharpens Iron. Check verses word for word before a file is applied. | Store art and copy (scripture). |
| 2026-11-20 | Semi-transparent pixels in new back files (about 4–22%) risked DTG haze. | Re-export CREAM and INK backs with a hard threshold or dither (target at or near 0% partial alpha). Confirm with the print-file verifier before applying. | Store ink and file-quality rules. |
| 2026-11-21 | Light-garment INK backs dropped out the cross fill, leaving a broken outline (It Is Finished and others). | Rebuild the ink cross as a solid shape and audit every INK back against its cream twin before relinking. | Store ink rules; measured check before Joey sees a product. |
| 2026-11-22 | Product galleries included side views, and some opened on a blank side (for example Peace in Prayer Classic Light Tee). | Galleries are back then front, grouped by color, printed side first, no side views. | Store gallery rules. |
| 2026-11-22 | With His Stripes backs were not on the same drop as the other drop tees. Ave Maria zip fronts were blank. The Jesus Saves zip chest mark was clipped by the zipper so only part of MARSHARBEL showed. | Joey kept the 3.3 in-from-top placement that matches By His Wounds and He Is Risen. Zip fronts got a 3.6 in left-chest mark, clear of the zipper. Zips stay Black only. Deletes of damaged drafts wait for Joey. | Store placement, zip, and Joey-only deletion rules. |
| 2026-11-22 | The Nov 22 English rosary master showed the Nov 18 Saint Odo card after the intro. The Arabic master had a Creed text error (and later a missing saint opening). The Nov 21 Facebook rosary promo was missed. | Hold the films until an independent check passes, then publish. Confirm the wrong card is gone and the Creed is fixed before sending public links. Do not announce a publish that has not been verified. | Content, rosary checks; hard rule 8. |
| 2026-11-23 | The Nov 23 English rosary had a doubled closing Versicle and Response. Earlier English packets for Nov 24, Nov 27, and Dec 1 had a smeared closing card. Dec 13 (then 14 and 15) used the line "we meditating" in the concluding prayer. | Repair from existing audio, rerun the speech-to-text check, and post a corrected packet marked as fixed. Skip smeared originals; use the corrected 6:47 PM packets for those three dates. Do not upload Dec 13–15 until the "meditating" line is fixed; if a bad version was scheduled, set it to Private until it is replaced. | Content, rosary defect holds. |
| 2026-11-23 | A four-job status check marked the rosary lane red, but the Nov 23 English video was already Public on the Marsharbel channel. | Verify the live video (or channel) before reporting rosary status. Do not invent or pass through an unchecked red/yellow/green. | Hard rules 7 and 8. |
| 2026-11-22 to 24 | Messages to Instinct that needed Joey's approval expired unanswered (including a 23 Nov 8:16 PM daily check and later held replies). Retrying would have broken the approval rule. | Hold the exact draft. Do not resend or reword it unless Joey approves that send. An expired card is final. | Hard rule 6. |
| 2026-11-24 | Assumed `main` (the #559 promotion PR) was what marsharbel.com serves. | Verified that the live site is served from the `stage` branch via Hostinger sync; stage merges of #948 appeared live within minutes. `main` was 423 commits behind and is not the live source. | Process rule 17: every merge into `stage` is a live push. The full test suite and an all-language smoke check must pass first. |
| 2026-12-01 | `scripts/ci/prepush_regen.sh` in write mode rewrote `locales/en/saint-of-the-day-master-bindings.json` `sourceRevision` to the current HEAD even though the saint-of-the-day page was not part of the change. The same-page manifest then picked up that file's new hash. | Revert the bindings file and rebuild `same-page-manifest.js`. `python3 scripts/build_daily_saint.py --check` does not require `sourceRevision` to equal HEAD. | Do not commit a regen side effect that only restamps `sourceRevision` on an untouched family. |
| 2026-12-01 | `node scripts/build-pages.mjs` write mode compared the served page after stripping the generated locale-nav, then wrote the built file without the `<!-- i18n-locale-nav:start -->` block. | Restore that block before hashing or committing: check the served file back out and reapply the text change, or run `python3 scripts/build-same-page-control.py`. | Never commit a page that `build-pages` wrote until the generated locale-nav is back on the file. |
| 2026-12-02 | The Content API lane stalled for 11 days: the task agent holding it expired around Nov 21 without a handoff, and its last status said "blocked on Joey's two vault taps" even though the access it needed was already in the vault. Nobody noticed until Joey asked on Dec 2. | Main re-ran the access checks, found everything needed was available, and completed the work the same evening. Main now keeps a wake on every long task so an agent expiring surfaces within hours, and this lane runs as a never-expire assignment with an explicit continuation wake. | A "blocked on Joey" label must be re-verified against the vault before a task stalls on it; every long-running task gets a liveness wake so a silent expiry cannot hide a lane. |
| 2026-12-03 | The VPS root SSH key (`paperclip-install-20260930`) was put into GitHub repo secrets (`VPS_SSH_KEY`, `VPS_SSH_KNOWN_HOSTS`) for about 64 minutes (7:30 to 8:34 AM ET), against Joey's rule that credentials stay on the server. Chain: the API served stale news because nothing pushed stage content to the VPS (only hand rsyncs after the lane's own merges). Asked to fix it and spec a permanent trigger, the Content API lane copied the repo's push-workflow deploy pattern, which needs an SSH credential in Actions. It ran `gh secret set` first, as a "reversible" prep step, before the design was reviewed, using its repo-admin token. The key it stored was the existing root admin key, not a scoped deploy key. No written rule existed in memory or the repo, and no CI check blocked a credential-shaped secret, so nothing stopped it. The lane reported it to Main within a minute and Joey vetoed it at 8:31 AM. | Replaced with a pull-cron on the VPS (anonymous fetch of public stage, no credentials in GitHub), deleted both secrets, removed the push workflow. Added `scripts/ci/check_no_deploy_secrets.py` as a required-on-every-PR workflow check, with tests, and a security doc. Rotation script prepared, not run. Actions logs and VPS auth log audited: key never printed, used only by the lane's own admin logins and one workflow run. | `docs/security/credentials-stay-on-server.md`; setting a repo secret for key material is a credential-placement decision that needs Joey's yes first, never a prep step. |
| 2026-12-03 | Long-lived feature PR went conflicted and red after sibling merges. | Before rerunning CI or asking for merge, rebase on current stage and regenerate derived files; split route bundles so each PR can merge the same day. | Process rules 2–3; rebase + regen before merge. |
| 2026-12-03 | A brief item was silently dropped without status. | Every brief item gets its own PR or an explicit blocked/deferred reply the same day; the end-of-day report lists each item as merged, open (PR #), or blocked (reason). | Process rule 12 (briefs); end-of-day report per item. |
| 2026-12-04 | Post-merge regen bot PRs sit with zero CI checks. | Regenerate derived files inside the feature PR before merge (CI or pre-push), so stage never needs a bot regen PR; a bot PR with zero checks is a broken pipeline, not a queue item. | Process rules 2–3; regen inside the feature PR. |
| 2026-12-04 | A batch PR added UI text to keyed-master pages without locale catalogs. | Before a batch PR adds any visible string, check whether each target page is a keyed master with locale catalogs; either ship reviewed translations for every locale in the same PR or pick non-keyed targets. Never open a PR you already know the i18n gate will reject. | Mandatory localization rule (AGENTS.md). |
| 2026-12-04 | A protected-page change hit guards one at a time, costing hours in A/B round trips. | Before asking about a protected page, run every gate locally and send one question listing all guards and hashes the change would touch, with a recommended option; never touch reviewed_prayers.py or prayer-equivalence.json. | Hard rules (Joey-only); run every gate locally first. |
| 2026-12-05 | Saint of the Day subpaths return HTTP 500 instead of 404. | Unknown URLs under any route prefix must return the 404 page, never 500; add a smoke assertion for a junk subpath per route family. | No-breakage rule; smoke check per route family. |
| 2026-12-05 | The workflow half of a CI fix was left as a paste-ready patch for Joey. | Workflow and CI changes go in as normal PRs into stage like any other code. Hand Joey a patch only after a real, named permission error, and say which one. | Process rule 2 (PRs into stage). |
| 2026-12-05 | The one-page-per-PR serial train caps merges near 25 a day. | Plan throughput from the merge cycle: keep at least 3 independent, non-overlapping PRs green and queued at all times, and treat CI wall time per PR as a metric to cut, so the train never idles behind one PR. | Process rule 16 (throughput target). |
| 2026-12-05 | A Saint of the Day roll added a field the content schema rejects (#1076). | Any new key in content/*.json ships with its schema change in the same PR; run the content schema validation locally before opening the PR. Time-boxed content (SotD, rosary) rolls at least 3 days before the live window ends. | Content schema validation before PR. |
| 2026-12-05 | Daily-prayer link PRs went red on the saint pillar heading guard (#1079, #1081). | Before a batch of per-page PRs, run the full local QA for one page first; when a guard blocks, fix the root page structure once instead of closing and moving on. | Full QA gate before a batch (AGENTS.md). |
| 2026-12-15 | The film premiere header language switcher left every non-English choice on the English page. The film pages exist in all 12 languages, but they are not same-page manifest twins, so the resolver treated them as unavailable. PR #1274 did not retarget those links. | On a film premiere URL, send the switcher to that language's film page when `englishSources` records one, and to that language's published home only when it does not. Keep the separate `/saint-charbel-movie` English fallback alone. | Resolver regression in `scripts/tests/same_page_resolver.cjs`. |
| 2026-12-15 | Christmas Week calendar PR #1281 stayed conflicted after stage moved. The same HTML file had gained the #1289 tap-target CSS. Taking the PR copy of that page would have dropped the CSS, and taking its sitemap and search index would have failed dispatch-gate freshness. | Insert only the calendar block into the current stage page, keep the stage CSS, and regenerate sitemap lastmod and the search index with `scripts/sitemap_lastmod.py` and `scripts/build-search-index.mjs`. | Process rules 2–3; 2026-12-03 lesson (rebase and regenerate before merge). |
| 2026-12-28 | The production builder could not resolve the new gallery image list and would reuse the main gallery head for the archive. | Generate named fragments for each gallery and use one template per route. | Compare all served HTML with both builders and the legacy shop link off. |
| 2026-12-28 | A fixed delay left the gallery camera turning during a phone tap on CI. The gallery links also pushed store.css past 12 KiB compressed. | Signal when the camera and projection reach the selected frame. Keep spring steps small when rendering is slow. Trim CSS commentary while preserving the rules. | Exercise a real tap and run the store download budget test before pushing. |

## 2026-11-28: Briefs to Instinct were too granular
- Mistake: CEO briefs gave Instinct numbered step-by-step checklists (e.g. Nov 28 9:35 PM next-moves message).
- Correction (Joey): Instinct is an agentic system; give direction: goal, context, what done looks like, hard limits. Let it plan the steps.
## 2026-11-29: Stale generated files failed the gate twice
- AR movie (Nov 28) and AR healing route (Nov 29) both failed build-international.py --check on stale derived files (same-page-manifest.js, mirrored pages).
- Fix: regenerate derived files as a standard step before every gate run; do not treat it as a per-page issue.
## 2026-11-29: Environment reset wiped unpushed work again
- A 6:37 PM ET reset destroyed the healing-route candidate, SOTD recovery bundle, George commit, and 8 Arabic route patches. Live site was unaffected. Storybook packages were restored from Drive.
- Standing rule: push a PR or upload to Drive the moment a piece exists. Do not leave work only on the local machine.
## 2026-12-24: One shared-nav link touches every reviewed header pin
- Adding `Store` to `partials/primary-navigation.html` changed about 200 English pages, and many reviewed masters, twins and proofs pin those exact bytes.
- Fix: keep every pin and catalog. `scripts/i18n/store_nav.py` removes only that exact line before a pin is compared, so any other header change still fails. Translated pages do not inherit the link.
- Rule: for a shared-nav change, add an exact inverse and a test for it. Do not re-pin reviewed pages, and do not loosen a guard.
- Also: add a newly public page to `tests/accessibility-gate.spec.js`. Doing so for `/store` caught a low-contrast active label.
## 2026-12-25: A site-wide look change needs every page measured, not a sample
- Mistake: the first redesign candidate passed on sampled pages, but cut News headlines on phones, cropped portraits and covered words when text was enlarged. The independent reviewer rejected it.
- Fix: `scripts/qa/vigil_render_parity.cjs` compares words, links, pictures, focus and overflow on every page with the live baseline, and `scripts/qa/vigil_contrast.cjs` reads real pixels behind the words it can reach and names the ones it cannot. Run both at 1280 and 390 px, and the first also with 200% text at 320 and 1024 px, with and without JavaScript.
- Rule: layout belongs in `styles.css`, which is there before the first paint. Layout that a script adds later makes the page jump.
- Rule: a wide layout must depend on the text size, not only on the window width. A pinned (`sticky`) photograph must be released when the page becomes one column.
- Also: after editing `styles.css`, regenerate `home.css` with `scripts/build-home-css.mjs`.
- Rule: code that loads or compiles later must check again, right before it draws, whether it is still wanted. Settings can change in between.
- Rule: run the quick checks and the project's own tests before the long page-by-page runs. They found faults in minutes that had already cost several long runs.
- Rule: `overflow-x: clip` on `html` stops `body { overflow: hidden }` from locking the page behind a dialog. Put it on `body` alone.
- Rule: a new look is for screens. Wrap it in `@media screen` and print a prayer page before release.
- Rule: a test that blocks a script must also block the service worker, or it compares the new page with itself. Assert that the blocked state was reached.
- Rule: run browser tests in every project of `playwright.config.cjs`. CI runs all five sizes, not only laptop and phone.
- Rule: `|| exit 1` after every `[[ ]]` check in a shell script. The bash that macOS ships (3.2) does not stop on a failed `[[ ]]` under `set -e`, so such checks do nothing on a Mac.
- Rule: run the pre-push hook on a Mac with `TMPDIR` set to a real folder. `/var` is a link there, and `seo_continuations.py` refuses proof files reached through a link.
- Rule: set theme colors as variables on the container, not on its direct children. `main > .hero > p` missed the words of the Christmas week page, which sit one level deeper, and they were nearly invisible. Only the run over every page found it.
- Rule: `scripts/qa/run_full_qa.sh` also runs plain browser scripts from `scripts/tests` (news card width, letter form, floating player and more). They are not part of `npx playwright test`. Run them before a release that changes the look, and note that a QA shard stops at its first failure, so later steps may hide more.
## 2026-12-25: Six test files passed without running all their tests
- Five files had test classes but no `unittest.main()` at the end, so a direct run passed with zero tests. In `test_no_node_modules_in_diff.py` the call sat in the middle, so 20 of its 26 tests never ran in QA.
- Those 20 tests then showed that `scripts/ci/classify_sync_failure.sh` could not run on a Mac. It used `mapfile` and `head -n -1`, which bash 3.2 and BSD tools do not have. The script is fixed.
- Rule: the `unittest.main()` block is the last thing in a test file, once. `scripts/qa/test_run_test_files.py` checks this for `scripts/qa` and `scripts/ci`.
## 2026-12-25: A failed QA check did not stop its shard
- `qa_step A && B` in `scripts/qa/run_full_qa.sh` hid a failure of A, because bash ignores `set -e` on the left side of `&&`. B ran in all eight shards. Six tests above the option parser also ran in every shard and on every `--list-steps`.
- Fix: every check is one `qa_step` line of its own. `test_shard_manifest.py` refuses any other form and breaks a step on purpose to see the shard fail.

## 2026-12-25: A floating header touches more than the header
- Mistake: `:hover` and `:focus-within` inside `:is()` or `:not()` worked on every page but the homepages. PurgeCSS drops them when it builds `home.css`. Write such selectors out, and test a menu on `/` as well as on a content page.
- Mistake: a page name such as `store-page` in `nav.js` brought that page's rules into `home.css`, because the purge step reads every word of the script. Let the stylesheet decide and let the script ask it.
- Rule: a grid row of size `auto` may shrink to the `min-height` of its content and cut enlarged text. Use `max-content`.
- Rule: late controls (search, language, Install App) need their room from the first paint, or the whole bar jumps. Measure layout shift with the scripts delayed.
- Rule: the hidden spam field stood 10000 px to the left. On Arabic pages that made the page 10000 px wide, and phones showed the computer layout. Hide such a field in place.
- Rule: Playwright's own click scrolls a page with `scroll-padding` before it presses a pinned bar. Press at the place of the button when the scroll position matters.
- Mistake: a rule that pulls the sky up behind the bar looked right on every sample page. On `/daily-prayer` a link stands between the header and `main`, and the sky covered it. Fix: for every page, scroll to each link, button and field and ask `elementFromPoint` who is really there. Two minutes for all pages, and it needs no baseline.
- Mistake: "every link is reachable" was proved by counting links. On a phone the word of a group only opens its list, and on 11 pages the list lacked the page of the word itself. Rule: a control that toggles is not a link. Prove that each address belongs to something that leads there.
- Mistake: on 79 pages a link sits in a box of its own (`.enc-nav-item`), and long words ran over the next column of the menu. Rule: measure overlapping words, not only positions, sizes and page width.
- Mistake: in an accordion, opening one list closed a longer one above, and the pressed word left the screen. Rule: hold the pressed word in place, then bring its list into view.
- Rule: judge blurred glass only on a real graphics card (`channel: 'chromium'` with `--use-angle=metal --enable-gpu`). The headless shell draws `backdrop-filter` wrongly, so sharp words seem to shine through.
- Rule: the engine of Safari can be used on every Mac without Xcode: `osascript -l JavaScript` can open a `WKWebView`, block all hosts but one with a content rule list, run a script in the page and save a picture. It showed that Safari drops a margin at the top of a column. Blur is missing in those pictures.
- Rule: the guard for wording takes a key name such as `'Tab'` for a word. Compare `keyCode` instead.
- Mistake: a menu page inside a `position: sticky` header locked the page with `overflow: hidden`, yet Tab scrolled the page behind to its top, and an older scroll handler then blurred the focus. Rule: remember the scroll position when a page-wide menu opens, put it back when it closes, and test with Tab after scrolling, not only with Escape at the top.
- Rule: an old marker in the HTML can become visible in a new design. Five Arabic pages carried `aria-current="page"` on a wrong link, and the new menu marked two places. Ask first which link has the address of the page.
- Rule: a guard that finds hidden words needs a list of what may be hidden and where it is found again, plus a check that the rule which opens it is still there. "It is hidden on purpose" is no proof.
- Mistake: while a group of the menu moved, its `transform` made it the frame of the absolutely placed list inside it, and for a tenth of a second all pages stood as columns of single letters. No test and no still picture showed it. Rule: film every movement at a tenth of its speed (`Animation.setPlaybackRate`) and look at each picture. Move the words, never the box around a placed list.
- Rule: small pictures without a caption (menu, icons) must come from sources that need no credit beside them. Look them up in `docs/seo/photo-rights-registry.md` and `docs/seo/bot-log/` before choosing by beauty.
## 2026-12-25: A sheet must be looked at after it was scrolled, not only when it opens
- Mistake: on computers the ivory ground of an opened store piece ended after one screen, and "Goes well with" stood on the dimmed page behind it. Every picture had been taken before scrolling.
- Mistake: an entrance that moves a column (`transform`) made that column hold the buy bar, which belongs to the window. The bar jumped, and what was measured meanwhile was wrong. Beside a bar like that, let the column only fade in.
- Fix: `tests/store.spec.js` opens three pieces and measures ground, bar and last row.
## 2026-12-26: The tote in the bar, and what an outside verifier found
- Mistake: in the open tote the title and the sum were fixed and the list stood between them. With letters of 200% on a small phone nothing was left for the list, and nobody could see what was in the tote. Rule: open every sheet with fixed parts at 200% letters on 360x740. A container query in `rem` knows when the middle has no room; then the whole sheet scrolls.
- Mistake: "See everything" went one step back and stood on the piece that had been open before. Rule: count the steps in `history.state` and test every way into a sheet, also by address.
- Rule: a light or a rest inside a frame loop follows the clock, not the number of pictures. GitHub draws about one picture a second without a graphics card, and a room stayed awake for more than a minute.
- Mistake: two cart signs took turns, one in the bar and one beside the rooms. Three rounds of repairs found new moments with two signs or none: a jump to the top, larger letters, a turned phone, the keyboard in the bar. Rule: when two things may never be seen together, make them one thing. The bar with the one cart now stays in the store, and the names of the rooms leave.
- Rule: test states with a seeded random walk (scroll, turn, letters, keyboard, menu, cart) and one plain sentence that must hold after every step. It found in seconds what lists of steps had missed.
- Rule: GitHub compresses files a little larger than a Mac does. Leave 40 bytes below a size limit.

## 2026-12-25: The homepage got a new order
- The homepage is pinned by proofs that are older than its new order. `scripts/i18n/home_order.py` restores the old order byte for byte before any proof reads the page. See `docs/home-order.md`.
- Rule: move a part of the homepage in `scripts/i18n/home_plans/order.txt` and in `src/pages/index.html` together, and commit before you build. The build compares every proof input with the last commit.
- Rule: a sentence with a link is one catalog message, with the link as a name in braces. Pieces such as ", the" cannot be translated.
- Rule: compare links, ids, pictures, headings and words with `scripts/qa/compare_home_order.py` before you say that nothing is lost.
- Rule: when a card moves, read the heading and the sentence above its old place again. "Two ways in" stood above one card for a day. The heading now stands over both cards.
- Rule: a test that waits for every picture has to open the folds first. Pictures in a closed fold load when it opens.
- Rule: measure every homepage at 200% text, not only English, German and Arabic. Long words on one button pushed a whole form out of its card.
- Rule: build the search index last, commit `same-page-manifest.js` after the second build, and only then run the checks.

## 2026-12-25: The living sky of the homepage
- Rule: when something moves behind the page, list every word that stands on the open background, not only the words of the opening. The notice of the Hindi and Thai homepages, a photo credit and the last title were missed at first, and the footer covered the space that was called free.
- Rule: judge a moving shape as a grid of poses and directions, drawn with the real shaders. Single screenshots hid that the doves looked like gulls from the front.
- 2026-12-25. Mistake: a pale veil over the homepage sky made the words readable, and hid the clouds from the owner ("I dont see the 3d cloud"). Rule: make words readable with darker ink and a deeper sky behind them, never with a layer over the picture. Then look at the picture itself.
- 2026-12-25. Mistake: clouds that moved less than about 10 pixels a second were called animated; the owner saw no movement. Rule: measure movement in pixels per second on the screen. Below about 10 it is read as no movement; near things need 30 on a computer and 15 on a phone.
- Mistake: near and far doves crossed on the screen for 45 to 85% of the time, and the report called it "a moment". They pushed each other apart in depth only. Rule: measure overlap as the visitor sees it, on the screen, over minutes of flight, before calling anything rare.
- Mistake: the clouds were judged in films and in calm pictures, and a woven pattern in motion was reported as gone. Rule: take sharp single pictures while the page scrolls at 500, 1000 and 2000 pixels a second, while it arrives, and with the frame rate held to 30.
- Mistake: the chain of the rosary divided one time step by the last one. The last step before a rest is almost zero, so in 6% of the rests it jumped, once with the cross thrown to the top. Rule: limit every ratio of two time steps, and test with a last step of 0.000001 seconds.
- Mistake: whole numbers in a fragment shader were used without `precision highp int`. The rule allows a phone to count in 16 bits then, and the clouds would be gone. A Mac never shows this. Rule: write both precision lines at the top of every shader.
- Rule: when fewer points make no frame shorter, the browser keeps the pace, not the card (a phone that saves its battery). Go back to the fine picture and stop lowering.
- Rule: a check for free margins includes the footer, the widths just above and below each media query, a phone held sideways, and text at 150 and 200%.
- Rule: a decoration that takes fingers must let them through when the page is enlarged with two fingers. `touch-action: pan-y` blocks every sideways movement there.
- Rule: where something may move into its place, measure that place again when the movement has ended.

## 2026-12-25: Finishing the opening with rosary and doves
- Mistake: the doves followed one circle and were faded out near words and beads. Half of what a visitor saw were ghosts, and on one computer size no dove was in sight a quarter of the time. Rule: choose a way that is free before anything sets out. Fading is only a safety net. Measure how often something is in sight, how large it is and how much of the time it is half faded, on every screen size, before tuning by eye.
- Rule: a search that improves random ideas needs a high price for "nowhere". A way outside the picture touches nothing, so it looked almost perfect and trapped the search.
- Rule: something that a hand or a scroll pushes aside must be judged at the place where it really is, not at its planned place. A test with a chasing hand found this.
- Mistake: the first screen was composed for the full height of a telephone. When a page opens, a phone shows its own bars: an iPhone of 390x844 shows 664. Rule: compose the first screen with `svh`, and test 390x664 and 360x640 like the nominal sizes.
- Mistake: words were made smaller to win room, down to 12 px in Hindi and Thai, against the contract. Rule: win room by moving a second group below the fold, not by shrinking type.
- Rule: a fixed bar cuts whatever language happens to end there. Let the first group end above the bar by construction (an empty grid box that spans its rows; rows of size `max-content`), and check every language for cut lines.
- Rule: a thing that is painted by the stylesheet and later drawn by a script needs one source for its place. The two suns were up to 50 px apart until the script read the place from the stylesheet.

## 2026-12-26: Two teams changed the same opening
- Mistake: two teams took the same decision numbers and requirement numbers (R90 to R92) on two branches. Rule: give each branch its own range of numbers before it starts.
- Mistake: after the merge the sky was missing and nothing said so. Both sides had declared the same variable in one shader; the text merged cleanly, the shader did not compile, and the still picture stood in for it. Rule: after merging shader code, look for the canvas itself on a real graphics card before judging anything else.
- Mistake: when one job could not be done, it was tried again at once and blocked every other one: no dove at all flew on small phones. Rule: every retry needs a waiting time, and the thing that may fail must not stand in front of the queue.
- Rule: plan the rare great thing first and let the small ones find their ways around its future, not only around its present place.
- Rule: something that waits behind the scene must be invisible until its scene opens. "Behind the page" was still in sight through the sky beside it.

## 2026-12-25: Lessons from the cave scene
- `Math.hypot` is several times slower than `Math.sqrt(x*x+y*y+z*z)`. Replacing it halved the time to build the models.
- Free space added above someone who has scrolled past counts as a large layout shift, even when `scrollTo` or the browser keeps their line. Add space only below the window.
- Declare `precision highp sampler2D;` in shaders that read depth or half-float pictures. The default is low precision on phones.
- When candidates are skipped by distance, the safety margin must be larger than everything that is carved later. Otherwise models get holes. A test counts the open edges.
- One tint over a whole picture makes it look like an old photograph. Give each light its own color (gold sun, pale shade, amber flames) and let them meet on neutral stone.
- `gl.getError()` right after the first picture waits for the graphics card to build its programs and blocked the page for up to 190 ms. Set a fence, ask `getSyncParameter` once per frame, and read the error when it is done. Draw the first picture step by step over several frames too: all steps at once stopped the whole page for 117 to 133 ms on a first visit. The card remembers programs, so measure with shaders it has never seen.
- A glow in mist needs a wide core. With a narrow one the light itself shows as a floating ball, which nobody may see in a holy place.
- Rule: `prefers-reduced-motion` styles of this site give every property a very short transition. A script that takes space back must switch the transition off for that moment, or it measures the old layout. The test for a page that is given back found it.
- Rule: an observer that waits for an element from above never fires for a visitor who lands below it. Extend its margin upward as well.
- Rule: look at every single frame of a short effect. The flash of a new flame was a star with four rays; on one tall candle in the dark it looked like a cross of light. It is round now.
- Rule: a file that must stay under a size is cheaper to pack better than to cut. Letters shared between functions and a search for the best letters gave the candles 230 bytes, enough for a new scene.

## 2026-12-25: Lessons from joining heaven, cave and candles
- Correction: room above a reader need not count as a layout shift. Chromium counts it only when the page and its body both have `overflow-x: clip`, and for pages far away that clip their pictures. Lift one clip and make the far pages see-through for those few frames, and wait until the titles in view have finished their transitions.
- On phones do not lift a clip while anything is wider than the window: the browser fits the window to it and `innerWidth` changes. Compare `document.body.scrollWidth` first. Ornaments with negative insets are the usual cause; limit them with `max(-9rem, 50% - 50vw)`.
- A place that is measured once is wrong after the next change. The candles stood in front of the cave and on a heading, because the cave's room had opened later. Keep one list of the pages, compare the positions and not only the heights, and read it again in the same frame.
- A canvas that is prepared unseen must also be unseen. The first test picture of 4 by 4 pixels was stretched over the whole window as a brown sheet. Set `display: none` until it is needed.
- Work that takes half a second belongs on a thread of its own. The same file can be the worker: without a `document` it only answers messages. Keep the small steps for browsers without threads, and test both ways.
- Timers of several WebGL canvases overlap and count waiting several times. To know what a whole picture costs, draw the same picture of all scenes many times, read back one pixel, and divide.
- Two scenes match only when their stone, light and shade use the same colors. Measure pixels of both pictures side by side. Dark yellow looks green; let shadows go toward red brown.
- A pattern like woven cloth on rock has two causes. Shade that is worked out per corner must start at the real place of the corner and not at its cell. And a small texture that repeats shows its repetition: turn it by another angle at every size.
- A hole that widens upward without a limit cuts through things far away. The chimney of the cave opened windows in the cliff, and only the first pictures of the journey showed it. After every change of a shape look at the whole way again, not only at the place you worked on.
- Curves through key places overshoot when the distances between them differ much. Give a place of rest twice, once as the end of the way in and once as the start of the way out.
- Picture and mist of different sizes meet at edges. Read the depth a quarter of a pixel beside the corner, or the two passes choose different pixels and leave ghosts.
- An attribute on `<html>` costs a new style for the whole page. Write it when it changes, never in every frame.

## 2026-12-25: Lessons from the shore
- A scene that tells the others something only when the page scrolls is not heard after a jump: the cave appears a moment later than the one scroll event. Tell the others when it appears.
- Names of properties are shortened in `vigil-candles.js`. A test may read only names that are not in the list of the build script (`on`, `light`, `lean`, `flames` are safe; `seen` and `age` are not).
- A translucent brown over bright clouds looks grey, and pure amber looks olive. Go from sand through a little amber to red brown.

## 2026-12-26: The finished opening joins the journey
- Mistake: after the merge a test read a field that no longer existed, behind `if (field)`, and a later route replaced its stand-in. It passed and checked nothing. Rule: a check must fail when the thing it looks at is missing, and after a merge break the code on purpose once to see the test fail.
- Mistake: two doves that waited for the same gap were compared at times that never meet, so they flew in front of each other. Rule: things that start at one signal must be compared on the clock of that signal.
- Rule: tell a flock where another scene begins in the same way as it is told about words. A closed place in one list was enough; no scene had to know the other.
- Rule: writing the same value to an attribute of `<html>` again still wakes every observer. Compare first.
- Rule: when a sequence of random ideas decides a flight, half a pixel in the measured place gives another flight. Measure with the same method on both sides of a merge before looking for the fault elsewhere.
- Rule: a film of a phone page is only as sharp as the window. Show the page twice as large in a window of twice the size, and tell it two device pixels.
- Mistake: "the cross no longer whips" was written after looking at the beads above it. A chain whips at its last link. Rule: measure the last link itself, frame by frame, and keep the measurement as a test.
- Mistake: great things were tuned at 390x844 and "came" on small phones as a speck or never. Rule: where the plan does not fit, give the small screen its own plan, not a smaller copy.
- Rule: a soft light with a mask still shows a line where the mask is short. Let the light itself fade over a long way; the mask only has to hide what is hard.
- Mistake: the end of the page was judged with the grotto in the middle of the window. At the last position, where every visitor stops, the flames were cut and the candles still dark. Rule: judge the last scroll position itself, reached at the pace of a finger, on the lowest window.
- Mistake: that position was then judged in English only. On the same phone the footer is 324 px high in English and 444 in Russian, so flames were cut in nine languages. Rule: a size that depends on text is measured from the text, and checked in all 12 languages and with enlarged letters.
- Mistake: room for the rosary stayed free where no rosary can come. Without scripts it pushed both main buttons below the fold. Rule: tie the room for an ornament to the same condition as the ornament, and look at the first screen without scripts.
- Mistake: a frame time above 28 ms was taken for a slow device. A phone that saves power gives 30 pictures a second to everyone. Rule: when a smaller picture does not shorten the frames, give the fine one back.
- Rule: space that a script opens above a reader is unknown to the browser after a reload. Remember the page being read, not the number.
- Rule: two panes that fade into each other are both half clear in the middle. Keep one whole and fade the other over it.
- Rule: pages lean and slide while they come in. Measure places with `offsetTop`, not with the rectangle on the screen.

## 2026-12-26: Three finished pieces become one homepage
- Mistake: `body:has(.launch-availability)` still moved the painted sun of the Hindi and Thai pages after the notice had left the opening for the end of the page. Rule: when a part of a page moves, look for every rule that asks only whether it exists.
- Mistake: a new button had no place in the grid of the opening, took the next free row and stood half below the lower edge. Rule: when buttons change, photograph the first screen in the narrowest and the lowest window.
- Mistake: graphics time was compared between two runs. A graphics card that has little to do works more slowly, so less work looked like the same time. Rule: compare two versions in turns, with many pictures in a row without a pause, and read the time in the page only as a check.
- Rule: a scene behind an opaque card needs no picture there. Leave a margin that grows with the speed of the page.
- Rule: a test that measures places between two states of the page needs `offsetTop` on both sides. One of them may lean.
- Mistake: file sizes were measured with the newest Node and the gzip of a Mac. GitHub's Node 20 made the same file 180 bytes larger, over its limit, on every run. Rule: measure limits with the version that GitHub uses, or keep 200 bytes free.
- Mistake: a scene that fades in each time it is shown was pale for half a second when a quick hand came from below. Rule: fade only where someone already looks at the place; what comes in from an edge must be full from its first picture. Film a hard flick in both directions.
- Mistake: opening the monthly prayer threw an error in the console, because a function that expects an event was called without one. Rule: films and tests listen to `pageerror`.
- Rule: test the back button with real presses on links and after a reload. A change of the address by a script is remembered differently by the browser.
- Mistake: a test read "the last picture" although pictures from before its own scroll were still in the list. Rule: empty the list after the action, and wait for several equal values.

## 2026-12-26: Lessons from the second check of the journey
- Mistake: a scene asked for its next frame before it looked at the 45 seconds, and the open menu made it return early: 60 empty frames a second for as long as the menu was open. Rule: ask in one place whether anything may run at all, before any scene is asked, and count the frames under the menu too.
- Mistake: the place of the visitor was remembered as a page with words. In a scene there are none. Rule: describe a place as the part of the way through a page, or through the room between two pages. Test it in a scene, in words and at the very end, after a reload, on the way back and after turning the phone.
- Rule: what a page writes in `pagehide` is not there after the browser itself was closed. Write when scrolling pauses, with one key for each entry of the history. Chromium in its new headless mode with `--restore-last-session` shows it.
- Mistake: the event of a turned phone was taken for the turn itself. A look at the page for another reason came first and overwrote the old place; it showed once in 60 tests, on a very busy computer. Rule: notice a change where the page is read, not where its event arrives.
- Rule: a document is longer than its last page as long as a canvas moved by `transform` stands at an old place. Take the end of the page from the last page, not from `scrollHeight`.
- Rule: whoever reads `matches` of a media query in every frame takes its change event away, and must act on the change himself.
- Rule: Chromium turns a page like a telephone only with `isMobile`. A window that is merely resized keeps its number, and the lost scene does not show.

## 2026-12-26: Two repairs of the same thing become one
- Mistake: two teams repaired the place of the reader after a reload at the same time, each with a memory of its own: one brought back the night of the cave, the other all rooms and the exact height. Rule: before joining, write down what each side remembers, when it writes and who reads it. Then keep one memory, and both sets of tests.
- Mistake: four places were tested after a reload, and all were green. A reload at 94 places, frame by frame, showed another place for some frames at one place in seven. Rule: sweep through the whole page, and count the pictures that stand elsewhere, not only the last one.
- Rule: until everything has loaded, the number of the browser after a reload is not the old one. It is moved by the height of what a script puts in above, or it waits at the top while the page is too short.
- Rule: the last thing the browser does after a reload is to put words where they were seen. If their page was still sliding in at that moment, it is up to 48 px wrong. Hold the place for a few pictures after everything has loaded, but let every longer way go.
- Rule: in the first half second after the first picture nobody has scrolled yet. Later a script cannot know it, so it has to compare places before it moves anybody.
- Rule: a dark ground that waits for a scene belongs at every dark place, not only at the one where the fault was seen.
- Mistake: `page.clock` of Playwright also replaces `performance`. The page no longer knew that it had been reloaded. Rule: when only the day matters, replace `Date` alone.
- Mistake: a new test was green without the code it was written for, because the stand-in engines are ready at once and the browser then corrects itself. Rule: judge the first picture, and break the code on purpose before you trust a test.
## 2026-12-26: Small repairs of the homepage in twelve languages
- Mistake: the homepage had a short table of its own for translated pages. 67 links opened English, although the page existed in the reader's language. Rule: links read the one shared table (`twin_routes`), and a test compares every link of every homepage with it.
- Mistake: a test read a heading inside a `<template>` with `get_text()`. That is always empty there, so the test could never fail. Rule: read `.string`, and compare with the words that should stand there, not with words that should not.
- Mistake: a sentence with a link was built from pieces, so the link had the wrong case in Polish and Russian. Rule: one message for the whole sentence, with the link in braces.
- Mistake: a note added to a button became a narrow column, because a button puts its parts side by side. Rule: words and note go into one `span`; look at it at 320 pixels.
- Mistake: the server on the agreed port served another folder, and the first measurements were of an older version. Rule: before measuring, ask the server for a line that only your copy has.
- Mistake: a helper script in the shared scratch folder had the same name as the script of another helper and replaced it. Rule: every helper works in a folder of its own.

## 2026-12-26: The way to an upload, and large letters on a computer
- Mistake: three uploads in a row were refused after ten to twenty minutes for reasons that a check of one minute shows: old dates in the sitemap, a selector that the wording check took for a sentence, hidden parts of the menu without a name, news excerpts that were not rebuilt. Rule: on the final commit run all quick checks and every Python test file first, side by side, and only then upload. Any change afterwards, however small, starts this again.
- Mistake: the check `disabled-byte-identity` on GitHub was red although everything was green here. It builds the new sources with the page builder of the live version, and both must give the same bytes. Rule: a page builder holds no words and no dates of its own; words live in `locales/`, and the date of a page comes from the served page. Run both builders before the upload.
- Mistake: large letters were checked on phones and tablets only, and the check looked only for columns of letters. On a computer with 200% letters the date lay across the prayer, and the first card was 6,499 px high. Rule: measure at 100%, 150% and 200% from 320 to 1440 px, and look for words over words as well.
- Rule: a column beside words is measured in letters (`rem`, `min()`, a container query or flexible lines that wrap), never in pixels. A container query counts the inner width without the border, so take the limit from the measured card, not from the window.
- Mistake: the new rule stood above an older one for the same part in the same file, and lost between 651 and 1000 px. Rule: after a change of columns read the computed value at every breakpoint and one pixel beside it.
- Rule: a repair for large letters proves that it changes nothing at normal size: compare the place and size of every element at every breakpoint with the old styles.
- Mistake: large letters were measured at 820 px, but the wide layout begins at 821 px. There the buttons of the opening stood outside the window and two cards cut their words. The outside check found it, not ours. Rule: measure on both sides of every switch of the layout, in all languages, and look for words that are cut or outside the window, not only for words over words.
- Rule: switch transitions off while measuring sizes. With less motion every change takes a hundred thousandth of a second, and some words still have their old size for a few pictures.
- Rule: a grid and a wrapping line share out the inner distances differently. Where columns must stay as they are at normal size, keep the grid and let its contents take the whole width (`grid-column: 1 / -1`) when room is short.
- Mistake: the open menu kept 15 px free for a scroll bar that was not there, on GitHub's computers. Pictures behind it became lower, and the visitor stood 7 px deeper afterwards. Rule: note the place before anything changes, and test that the page behind the menu keeps its width.
- Mistake: a test scrolled without a finger, counted on half a second for a fade, or on thirty seconds for fifteen homepages. All were green here and red on GitHub. Rule: wait for the state, not for the clock, and read GitHub's recordings (`trace.zip` holds every measured value) before guessing.
- Mistake: a message said that all required checks had passed, while four parts were red. Rule: read the state of every check on the exact commit before a merge.
- Mistake: a tool for uploads used a command of bash 4. A Mac has bash 3.2, so every upload from a Mac was refused. Rule: scripts of this repository run with bash 3.2.
- Mistake: a scene came to the front over the page, and the list of parts that stay before it left out the opening. Rule: when a layer changes its height, look at every part that can be in the window at that moment, also on an upright tablet, where two scenes are visible at once.

## 2026-12-26: The first look in Safari's engine, one hour before the release
- Mistake: everything was tested in Chrome only, by us, by GitHub and by the outside check. In Safari's engine the new homepage stood still for up to 13 seconds on the way down at computer size, because it works out the colours of a gradient with 120 stops again for every new piece of the page. Rule: before a release walk through the page in Safari's engine and in Firefox. macOS has the engine built in (`WKWebView`, driven by `osascript -l JavaScript`), and nothing has to be installed.
- Rule: every colour stop of a gradient costs Safari about 0.4 ms, each time a new piece of it comes into view. A repeating gradient counts every repetition: 72 fine rays with 5 stops made the first scroll of a phone stutter twice for 0.14 s, and nobody could see them. Count the stops, and compare pictures with and without.
- Rule: a painting that is always covered is not free. Switch it off when what covers it has come, and give it back when that leaves.
- Mistake: a repair asked every waiting dove for its way, also those that had been released a moment before. The error was swallowed, the sky left for the rest of the visit, and every test stayed green. Rule: a scene that swallows errors needs a test that makes them loud, and a wild visitor who jumps, flicks, turns the phone and opens the menu without a plan.
- Mistake: a counter-check ran against another copy and was green for the wrong reason. Rule: a test that must fail without the repair is only proven when it has failed on the same copy.
- Mistake: the new menu was live for six hours before anybody saw that Safari can lose it. Safari runs a deferred script although the styles of the page have not come yet; `getComputedStyle` then answers nothing, and the menu decided that the page has none. On a fast line the styles were always first. Rule: a script that reads styles waits until every `link[rel=stylesheet]` has its `sheet`, also those that a script has asked for, because Safari uses none of them before the last one is there. Test it with styles that come late (`tests/floating-menu.spec.js`), because Chrome never does this by itself.
- Mistake: the first repair waited only for the styles that were in the page at that moment, and it was green with one late file. With all files late the menu was missing on eight of sixteen kinds of pages. Rule: test a repair with every file late, each at a time of its own, on every kind of page.
- Mistake: the second repair waited for every style sheet. A search.css that never answers then kept the menu away for ever, in Chrome too, and the scenes began before Safari used their styles, 230 px of picture above the header. Rule: wait for what you need, not for everything: the menu for the colour of the header, the scenes for a mark that stands in their own file (`--vg-look`). A load event says that a file has come, not that the browser uses it.
- Rule: a style sheet that a script puts in while the page has none yet keeps Safari from showing anything. Search and scenes ask for theirs only when the page has its own (first picture of a prayer page 0.15 s instead of 3 s with search.css 3 s late).

## 2026-12-26 — Homepage and translation checks

- The release comparison counted nine private news inputs as missing. Check that the server denies access to these inputs and compare the public pages separately.
- When regenerating Saint of the Day, commit the generated English block together with its catalogs before refreshing the home bindings. The verifier checks both committed and on-disk versions.
- A localized date and a decorative initial masked untranslated prose. Compare the editorial fields in the archive and homepage independently. Check feast names against the local liturgical calendar and verify that each cited source supports the precise claim.
- A link to an English-only page used to erase a visitor’s language preference. Test a visit through that link and back, including an explicit language change.
- Browser load completion can precede application of deferred styles. Delay individual stylesheets as well as all sheets together, and check the menu and the scene separately.
- A portrait caption inherited a date from a file description. Check the provenance of the picture before describing it as a lifetime photograph. For changing locations such as Padre Pio’s tomb, consult the custodians’ current guidance.
- The Polish portrait and the page spelling pass disagreed on Annaya. Regenerate the page and the exact spelling record together, then verify the original reviewed bytes.
- A missing search stylesheet can still leave a sheet object in Chromium. Check the computed dialog position, test both a held response and a 404, and test keyboard shortcuts before labels load.
- Authored Arabic menus kept Children's Books on `/stories` because the English mark used `aria-label` before `hreflang`. Twin routing skips every `hreflang` anchor, so a repair pass has to recognise that mark in either attribute order.
- Locale story shelves jumped from `h1` to card `h4`. Keep a catalog `h2` and card `h3` titles, and do not edit pinned `storybook-joy.css` to restyle a new heading.
- A cached story catalog hid a wrong resume page in offline testing. Block service workers for that case, confirm the catalog request failed, and check both the localized prompt and the page reached after resuming.

## 2026-12-26: The film premiere kept two language controls
- Mistake: `/charbel-film-premiere` showed the header language selector and a twelve-language list together. The English list has no `locale-nav` class, so `same-page-switcher.js` never hid it. Locale film pages did set `hidden`, but `styles.css` keeps `.film-locale-switcher { display: flex }`, which overrides the hidden attribute.
- Fix: hide `nav.film-locale-switcher` only after `#sc-language-select` is ready, and add `nav.film-locale-switcher[hidden]{display:none}` in `same-page-switcher.css`. Keep the twelve crawlable links for no-JS and failed-script visits. Do not re-pin the film shell for this control change.
- Rule: a language fallback that uses `display:flex` needs an explicit `[hidden]{display:none}` rule, and a regression test must fail on the unrepaired copy.
- The history correction assumed every partially built language had a published history catalog. Apply it only to the reviewed family and check that family against the registry.

## 2026-12-26 — News feeds

- The homepage news check missed stale English and Arabic article feeds. Check both content API extractors before pushing and regenerate the article feeds with `node scripts/content-api/extract-news-feed.mjs` after changing news titles, links or summaries.

## 2026-12-26 — Localized heading checks

- The Polish Annaya browser check compared a published heading with the original spelling in the reviewed master. Apply the recorded whole-name corrections to the expected heading and keep the exact text assertion across viewport sizes.

## 2026-12-26 — Standalone guides and the shared header

- Mistake: the first guide-nav change edited `scripts/build-international.py`. Homepage and citation proofs hash that builder, so `npm run i18n:build` failed before any page was written.
- Fix: leave the pinned builder bytes unchanged and apply the shared header from `tour_nav`, which the builder already calls.
- Mistake: `/en/annaya` kept the Travel return inside the new `.topbar`, and the floating menu covered the Menu button.
- Rule: a control that belonged under the old masthead stays below a shared `.topbar`, not inside it.
- Rule: when a header gains both `nav.links` and the authored language list, tour-nav matching must ignore `hreflang` links such as `/ar/annaya`.
- The dark story stage inherited a dark dismiss icon from the light theme. Check the rendered resume banner with a saved page and match the icon to its foreground.
- Authored Arabic, French, Spanish, Portuguese, Italian and Polish travel hashes still expected Children's Books on `/stories` marked English. Record that reviewed menu edit in `page_repairs.json` `menuLinks`, keep the live local shelf href, and fail the pin when any other byte drifts.
- The SEO fixture linked an existing Playwright output directory into its temporary tree. Its screenshot then leaked into the checkout and blocked repeat runs. Keep writable test output local to each fixture and verify it with existing browser results present.

## 2026-12-26 — Partial-build homepage dates after midnight UTC

- After midnight UTC, `probe_partial_build.py` failed on `ar/index.html` with only the footer `data-last-change` date differing: production kept 26 December from git, the git-less synthetic tree stamped 27 December.
- The synthetic locale adds `zz` to homepage `nativeNames` and `og:locale:alternate`. `last_change.py` correctly treats that as a page change and dates it today (UTC). The probe then strips those `zz` bytes, so the leftover difference is the date alone.
- Retain the stage fix. The synthetic build supplies each verified production date to last_change.day_of, so the comparison still checks the full translated date across UTC midnight.

## 2026-12-26 — Pio first illustration requested twice after the service worker claimed the page

- `cloneNode(true)` in `storybook-stage.js` starts a new image load. On a quiet first visit that clone often finishes before the worker claims the page, so the Pio reader requested `page-01.webp` once. Under slower timing the later snapshot ran after `clients.claim()`, and the same file was transferred again through the worker.
- Create page-turn snapshots in an inert document. Since 2026-12-27 the leaf carries the picture element that has just left the page, not a copy on a canvas (see below). Count requests after a reload with the worker in control.

## 2026-12-26 — Guide language navigation

- The shared guide header includes links marked English. Scope no-JavaScript language tests to the locale navigation so they verify the translation link even when a menu link has the same hreflang.

## 2026-12-26 — Dove count froze a turning rosary
- Mistake: `tests/vigil.spec.js` copied `window.skyState` after fonts and 500 ms, then flew the flock for 90 seconds with that live `rosary.yaw`. The rosary is still swinging then, so a busy suite could capture yaw near 0.4. At `/` 1280 that frozen flight counted six doves (`expected <= 5`, got 6) while isolated reruns and the live GPU page stayed at five or fewer.
- Stage #1397 fixed the planner itself and compares two flights with different angles. Keep the live pose in the overlap test so a regression cannot hide behind a pinned input.
- Use DOMRect.right in the reserved-area overlap check. The missing property r made that comparison always false.

## 2026-12-26 — Anchor reload snapshotted the cave room too early

- Mistake: `tests/vigil.spec.js` went to the end after `#main-content`, waited 700 ms, and compared rooms across reload. D65 opens the cave room above a still reader only after 1.8 s. Isolated runs polled before that opening and passed. A busy wide-desktop suite reloaded slowly, the first poll saw `185vh,1407px` against a snapshot of `,1407px`, and the footer was still at the end.
- Fix: wait until the cave room is open before the end snapshot, and keep the same room and place checks.
- Rule: a reload check that records `--vg-room` must wait until rooms that open above a still reader have opened, or a slow first poll will treat that opening as a lost place.

## 2026-12-26 — Story shelf image coverage

- Adding eleven localized shelves updated the page sitemap while leaving the image sitemap stale. Run scripts/build-media-sitemaps.py after adding illustrated routes and check the added URLs before pushing.
- The Russian publication test has an exact list of HTML paths independent of the registry. Check that list alongside the registry and sitemap when releasing Russian routes.

## 2026-12-26 — Guide and candle browser checks

- Loading the shared styles removed the default underline from the biography's inline link. Preserve an explicit underline on full-guide links and verify with axe at phone and laptop widths.
- Move upgraded guides from the standalone-header list into the shared-header tests. The English novena needs the menu and a single language selector.
- The candle engine can run before page load. In the deferred-room test, scroll while its request is held and verify the footer is visible before checking that it stays unexpanded.

## 2026-12-27 — Story shelves and children's books, looked at again

- Mistake: the way back from a book looked up its language in small letters. `zh-hans` is not `zh-Hans`, so Chinese books opened the English shelf; the tests had tried Arabic only. In all languages the same happened when `/locale-routes.js` came later than the words of the reader. Rule: test a lookup by language in every language, compare the address and not only that a link is there, and hold back each script once.
- Mistake: the turning page painted a picture with `srcset` at its `naturalWidth`. That number is given in CSS pixels, 312 where a sharp phone shows 873, so Padre Pio blurred at every turn. Rule: compare the pixels of a canvas with its shown width times `devicePixelRatio`, on a phone with a scale of 3.
- Mistake: the eleven new shelves had passed 890 renders without overflow or errors, and nobody had put one beside the English shelf. They were 13,300 pixels high on a phone against 6,400, said every title twice, and in Russian, Hindi, Thai and Chinese they were one card without a way to the 39 English books. Rule: look at a new page beside its model, whole length, on a phone. A count of renders is no look.
- Mistake: wide cards showed the middle of upright paintings, on the English shelf too: Christ on the cross, scourged and risen without his head. Rule: draw every picture of a set at several heights on one sheet and choose the crop (`stories-shelf.css`).
- Mistake: the children's books kept the old bar, and it stayed in the window: 23% of a phone in French, 29% in Russian, 48% on a small phone. Rule: measure a fixed bar as a part of the window, in the longest language and on the smallest phone.
- Rule: before anybody translates for a new page, look for words that are published already. The headings of the Rosary guide, the menu and the reader were enough for eleven shelves.
- Mistake: the copy of the outgoing picture on a canvas was tested for its pixels and its requests, not for its time. Chrome decodes the picture once more for it: 170 ms standstill at every turn of five books on a slowed processor, 6 ms on the live site. Rule: measure from the press to the first moving picture with the processor slowed 4 times. An element that has just left the page can move into the leaf; it is loaded and decoded.
- Mistake: on a phone the book is a box that scrolls, and nobody set it back: after a long page the next one opened at its end, without picture, title or turning leaf. The tests turned pages without reading them. Rule: scroll to the end of the page before a test turns it.
- Mistake: four new tests could not fail. One replaced a text by itself, one read pages that were repaired already, one compared a sentence that stood in two places, one looked too early. Rule: put the old fault back and see the new test fail, before the test counts.
- Mistake: `page_repairs.py --record` would have thrown away 151 entries of its own record; nobody had run it since the builder leads to the shelves by itself. Rule: run a command that writes a proof once for real and compare the files.
- Mistake: a rule that knows a page by its canonical address also met the copy of this page among the test data and wrote into it. Rule: after a build, look through `git status` for files that are no pages.
- Mistake: the languages of a guide came back after four seconds when a file was lost, and lay under the name of the site, where no finger reached them (`.topbar` lets fingers through). The test had only asked whether they are visible. Rule: for anything that is shown in an emergency, ask `elementFromPoint` and press it.
- Mistake: without scripts a pinned header with twelve languages covered up to 100% of a small phone. Rule: measure a page without scripts after scrolling, not only at its top.
- Rule: French has a space before `:`, `;`, `!` and `?`. In a heading it must be a no-break space, or a line begins with the sign. Thai, Hindi and Arabic letters need a line height of 1.35 in headings and about 1.75 in small text; at 1.5 the signs of a cut-off line still show.
- Rule: a sentence about the design of a page is worth asking for. The reviewer who was told to be an art director and a parent, and not to read the findings, saw five things that 92 findings had missed.
- Rule: after a change in the design block of `styles.css` run `scripts/qa/test_design_parity.py`: only the colors of its palette may stand there. After a new link to an English page run `scripts/qa/test_home_order.py`.
- An inline block sits on its last line, so the number of a list stood beside the end of a long entry. `vertical-align: top` puts it beside the beginning; take the padding of the link off again with a margin.
- Mistake: a test measured on a Mac whether a line has room to spare, with a margin that Linux had already used up. It was red only on GitHub, an hour later. Rule: Linux draws letters 2 to 3 percent wider, so on a Mac such a test adds that difference to its margin (`process.platform` in `tests/rosary-meditation.spec.js`). The sharper margin found a real jump on tablets from 820 to 900 px at once.
- Mistake: a release was uploaded three times before anybody ran the browser tests of its pages here. The upload hook runs none of them, so GitHub would have refused it an hour later. Rule: before the upload run `tests/accessibility-gate.spec.js`, `tests/floating-menu.spec.js`, `tests/navigation-consistency.spec.js` and every spec file that names a changed page, on phone and laptop. It takes about twelve minutes.
- A picture between the header and the main part of a page belongs to no landmark. Give it a `<section>` with a name (`aria-labelledby` on its caption).

## Letters and browser history (2026-12-28)

- Firefox restored an earlier letter and checked consent while the service script was still loading. WebKit restored the writer's name and a homepage draft despite a textarea setting. Disable autocomplete on the forms in the rendered HTML too.
- A blank editor on a slow connection let four new characters replace a longer saved letter. Restore the draft and listen for choices before loading the submission service. Test writing a fresh letter and adding to an existing one.
- Check a missing receipt, a failed verification, Back after sending and a second trip Back to an older copy of the form. An optional statistic must never make a confirmed submission look like a failure.
- Keep the sent flag for older cached homepages. Those pages rely on it to clear restored text on Back. Test a new receipt with the previous homepage script as well as the current editor.
- The editor accepts input before other scripts finish. A draft could be lost when storage was denied and the later scripts or English catalog request failed. Embed the existing warning in the form, and guard both the language selector and plain footer links as soon as editing is possible.
- On a 320 px phone a 304 px verification widget expanded the page to 352 px. Measure the available space, use compact mode on narrow screens and preserve an already completed check on rotation. Inspect both directions at the actual viewport width.
- When the English homepage catalog fails to load, keep the existing monthly invitation and the local day calculation. A blocked-storage test should catch unrelated page errors as well as draft loss.
- An older homepage or submission form paired with newer JavaScript left the submit button disabled. Test old HTML and new scripts separately. Retry a missing editor once, disable nickname completion on the old form and leave the stored draft untouched when the retry fails.
- A personal subscription link could load the analytics tag and be stored as an offline cache key. The server's no-store header alone did not prevent the worker from writing its own copy. Check both new visits and a worker update using fictional addresses. Wait for the new worker to reach the activated state before checking cleanup.
- A token after the URL hash survived offline storage cleanup. Inspect query and fragment parameters before saving or retaining an address. Cache.match ignores the fragment, so check the actual request URLs returned by Cache.keys() on installation, update, navigation and background requests.
- A slow letter editor let people type a name and confirm consent before the reload reset ran. Keep the form inert until the draft has been restored and the editor is listening for new input.
- Analytics browser checks passed while one simulated browser omitted URLSearchParams and another omitted the page address entirely. Give both a real URL and query parser. A source-order assertion also treated a missing receipt guard as a match because indexOf returned -1. Assert the guard exists before comparing positions.
- The privacy branch took only two cases from the full Letters suite and missed the direct test entry point. Discovery passed but the push hook correctly rejected the silent file. Run each new test module directly and run test_run_test_files.py before starting the release checks.

## Feedback page details (2026-12-28)

- The feedback form copied searches and link parameters into a hidden field and the outgoing message. Keep only a valid site origin and path, and test both the field and a simulated receipt in English and Arabic.
- A service worker supplied the normal client on a return visit in a mocked form test. Block service workers in that isolated test so the browser uses the local fixture throughout. Check worker behavior separately.
- A 320 px phone left just 250 px for verification on feedback and daily prayer. The normal widget was 300 px wide. Use compact mode there. Two animation frames still let WebKit observe the host during initial layout. Watch window rotations during loading and observe the host once the page has loaded.
- The native feedback selector in WebKit enlarged the document to 375 px even though its own box fitted. Let the option text wrap, then check the document width as well as each control.
- A progress note called the Letters candidate the published source for an image. Compare image, description and caption with the published pilgrimage guides before citing them. Distinguish a tested branch from a live release.
- A nested feedback source bypassed the top-level token check. Skip analytics on feedback links that supply a source, including when the link is a referrer.
- Reusing the previous script URL let an installed worker supply older code during a network interruption. Check for distinct form script URLs and simulate a failed connection with legacy analytics and feedback scripts in the cache.
- A test that interrupted only the form script missed older analytics on a new feedback page. Interrupt both requests independently under the previous worker. Send only the origin to the next page.
- An option could wrap inside a native selector but show just its first line in Chromium. Size the field to its content where supported and inspect all choices at 320 px in both directions.
- The subscription result page still requested an older analytics address. A connection failure under the previous worker could revive the cached script on a personal link. Check the first visit as well as later visits and confirm that an outbound request has no referrer.
- A photograph above the subscription actions pushed both choices beyond a short phone screen. Keep the actions with the question, ahead of the credited image, and verify the position of the second choice as well as the first.

## December 28 release checks

- The general editorial guidance did not mention the narrower release decision in PR #1400. Joey confirmed that new Arabic and German form wording also needs native review. Keep the three accepted letter languages independent of the 12 form languages, and separate privacy changes from new text while review is outstanding.
- I ran the full QA suite and a push in the same checkout. C15 in `check_citation_amendment.py` temporarily appends a space to `locales/history-equivalence.json`. The pre-push run of `test_manifest_provenance_policy.py` read that file before C15 restored it and rejected the push. Run the two checks in separate worktrees at the same commit, or finish one before starting the other. Preserve both checks.
- The daily prayer mirror test removed the later picture but missed the versioned form script when reconstructing the approved page. The build reader already restored both. Use its restoration step in the test, independently compare the exact former script tag and check that a missing, duplicate or edited tag fails the original fingerprint.
- I checked history before and after a Letters receipt but missed Back during the request. Forward restored identity and consent, and a late receipt erased a different letter. Check both reply timings in the browser's back/forward cache. Compare the saved text and language before clearing either. A full quota can leave old text readable after an edit failed to save, so test that separately from denied storage.
- I left part of the history handling to scripts that might fail to load and reused a cached submission address. The independent review reproduced a sent letter returning and a newer edit disappearing. Restore in the shared editor, use new client addresses and test a receipt that clears the previous stored draft while the replacement exists only in memory. A previously seen receipt must not label a later letter as sent.
- I started checks after the first language build even though the second pass was already documented. A script URL alone changed the Arabic homepage fingerprint. The first pass read the old page on disk. The second refreshed only that fingerprint. Check both homepage entries against the generated files before a release.
- Checking whether a verification widget ran missed the account client starting before the paused sign-in check. The same initialization read account storage on three public forms. Check client creation and account-storage access separately from the widget and the public submission endpoints.
- I accepted a feedback dropdown based on scroll measurements. The push check flagged the ellipsis and Firefox still clipped the selection without it. Shorten the English labels, measure the text with space for the arrow and inspect every option at 320 pixels. Run the design parity test early.
- The feedback test assumed the full referring path reached a local page. WebKit supplied only the origin for that cross-origin visit. Check the actual referrer, exercise the full address separately through the page parameter and test both native selectors in the layout job.

- Adding disclosure tests to the existing analytics check changed the command that CI runs. The shard inventory still contained the old command and failed its consistency check. Update the matching row and verify that every step still runs exactly once.
- The privacy draft treated the account check as active on every visit. The account page stops before loading Turnstile when sign-in is paused. Verify both states and keep the provider list consistent with the disclosure.
- The approved Terms moved the domain into the introduction. I checked the pages visually and missed a browser test that still looked for the domain in the heading. It failed on all five devices. Check the current headings and the domain in each introduction before measuring their line breaks and distance from the photograph.
- The old store clears every trace away after a purchase. I took "no list, no cart, no checkout" for "nothing to ask" and so offered a paid piece again when the new store had been closed meanwhile. No trace is no proof. Who does not know asks, and only the window that saw it happen may skip the question. The stories by chance had never closed all new windows at once; the most ordinary case was missing.
- A line of words that fits to the pixel on one machine does not fit on another: Linux and fallback fonts set letters wider. Test narrow lines once with a wide font.

## 2026-12-29 — Catalog checks across releases

The new-page check treated published Russian pages as English when the base predated Russian. Match the page language, canonical address and published route while retaining the base’s requirements for English pages.

After #1438 the promotion check rejected the Russian sponsor page because it looked only in the ordinary mirror registry. Check that exact route through `sponsorRoutes`, reject duplicate ownership and run the existing full sponsor check once whether one or both source paths are added.

Checking only the pinned master hid additions inside a marked figure. Checking only the set of store keys missed a hardcoded image description when another copy of its key survived. Check the source slots and their rendered output, then try altering both together.

The first correction still missed labels that the clothing rail reads from data attributes and a duplicate social title. Check every runtime label in both the template and the page. Count every metadata occurrence before comparing values.

The first promotion compared against an October 2 base, so 16 pages already live before the October 7 rule appeared new. The owner approved those exact paths on December 29. Reproduce their scope from Git, compare both committed and working files to the reviewed publication, and test a new page, an edit and a reused URL. A matching filename alone proves nothing about the current words.

Git quoted an accented filename, so its reported name ended with a quote and the new-page check missed the HTML suffix. Use NUL-delimited names and test real additions and renames with Git quoting enabled.

## 2026-12-30 — Returning from a clothing sheet

On a direct link to a clothing section, Chromium focused the original button when the sheet closed, then moved focus to the page and scrolled back to the section heading. Returning to a garment link could also replace a later selection. Check the focused control, scroll position, piece, design and side after fragment navigation finishes. Exercise both Escape and Back, including with reduced motion.

## Living scenes (2026-12-29)

- Firefox drew no stand under the clothes and thin lines around the plants, while Chromium and WebKit were right. Its card leaves a shader early for good: a picture that is asked for after a `discard` or an early `return` has no size, and a program whose shadow pass left early drew nothing. Ask for every picture first, and give a shader one way through.
- `KHR_parallel_shader_compile` helps only when it is asked for before the first program. Asked for afterwards, WebKit held the page for 60 to 180 ms at the first question. Firefox does not have it: put a fence behind the program and ask a little later.
- `smoothstep` with its edges the wrong way round and `pow` of a negative number are undefined. They look right on one card and wrong on the next. Use an own function that may also fall.
- A dark gradient in the picture cannot promise that a title can be read: with letters of 200 percent the title stands where the lamp burns. The dark has to belong to the title.
- A contrast test that leaves out the lightest and darkest two percent of the pixels passed while a small gold line stood at 3.4:1. Find the letters by the difference between two pictures and take the lowest value.
- A fallback layout with `container-type: size` and automatic height was 0 px high. Give an element with that containment its height, or do not use it.
- Styles that a script fetches later must not carry sizes. The candles above the nine days of the novena moved the page by 780 px on a slow line.
- A first picture that fails after the window was turned ended a healthy scene. Count the requests, and decide with the shape that is wanted now.
- The still sky was the largest paint of its pages and came 320 to 420 ms later than the text of the old version; in a browser without a graphics card it came 2.7 s later, because the script showed it only when it gave up. Colors first, the picture on the canvas: a canvas does not count, and nobody waits.
- The stand-in card of the tests took numbers for textures. On every real card the end of a sky threw an error and kept the context. A stand-in has to refuse what the real thing refuses.
- A layer that is added at the end becomes the last child. Rules like `:nth-child(5):last-child` then counted one row too many, and 52 of 114 openings grew by 22 px. Count with `:nth-child(5 of :not([data-sc-vigil]))`.
- Noise over an angle has a seam where the angle jumps from minus to plus. Take the direction as a point on a circle instead.
- A later `padding` took away the room above the days that the candle needed. A rule that is there says nothing; measure where the first line of text stands.
- The rule of 26 December about a phone that saves its battery was written down and then forgotten in four new scenes: each took 30 pictures a second for a slow phone, shrank its picture to a quarter of the points and never gave them back. Every scene that measures its pace now tries fewer points once, compares, and gives the fine picture back when nothing was won. A new scene is tried on made-up phones before anybody looks at it (`the brake: made-up phones` in `tests/living-sky.spec.js`).
- 390 x 844 is the whole glass of an iPhone, not the window of its browser. Safari shows 390 x 664 on arrival. What has to be seen first is checked in that window.
- Nature draws no perfect circle beside a title. The ring around the sun was repaired four times (color, seam, width, the still behind it) and was still the first thing that looked made by a computer. When the same ornament comes back in every review, take it out.
- A person who fades in is a ghost: for two seconds the stone shone through the back of the one who prays, on 86 pages. Let the light arrive, never a person. He belongs in the first picture, drawn by the scene itself.
- A color that is right in the original turned beige in the scene, because the shader mixed gray into the stone and left the daylight at full strength beside the lamp. Hold the scene next to the picture that everybody liked before calling it finished.
- `background-image` with a variable that carries more than a picture (place, size) is invalid as a whole, and the first picture was gone on every wide window. Change one variable for the picture, not the property.
- The header that floats back while scrolling was printed over the first words of a prayer, on the whole site. Print from the middle of a page, not only from its top.
- `width: auto; aspect-ratio: auto` on a photograph takes away the place that its size in the page would have reserved. On a phone the page of Padre Pio moved by 0.30 when the picture came (0.1 is the limit of a good page). Chromium reads the size out of the page with `attr(width type(<number>))`; compare the finished sizes of all pages with the old site after such a rule, portraits are cropped.
- Doubling the root letter size in a test is not what a reader does who chooses large letters in the browser: there the limits of the media queries grow too. Check both before calling a layout broken or sound.

## Titles whose letters come late (2026-12-30)

- Mistake: I tried to stop a jumping title by making the stand-in letters as wide as the real ones, measured some pages at some widths, and declared it closed. Three independent checks each found another page, another window or another size of letters. Widths of two faces differ by up to 2 % from word to word, so with a free edge some title always sits on it.
- Rule: a title and its small line stand only in columns of fixed widths, measured in their own letters (`--fit` and `max-inline-size` in the prayer rooms of `styles.css`). In each of these columns every title has the same number of lines in both faces. The window only decides which column fits and is never itself the edge. Then a finite check covers every window and every size of letters: all titles in all columns (`tests/prayer-room.spec.js`).
- Rule: measure in `em`, never in `ch` (the 0 of the arriving face has another width) and never in per cent of the window.
- A new title that fails there needs another column: `node scripts/title-columns.mjs <port>` prints the safe ranges for all pages. Take the middle of a wide one.
- Name the bold cut of a stand-in face (`local('Times New Roman Bold')`). Chromium takes the plain cut and thickens it, WebKit takes the bold one, and the widths differ by 6 %. Android has neither Times nor Arial: Noto Serif and Roboto stand in there. At 8.51 em three titles (German and Italian prayers, Mary Who Goes Ahead in French) still gain a line in Noto Serif.
- Firefox asks for no second face while the first is on its way. An unseen letter in the stand-in face (`h1::after`) makes it ask early. Known and left: on the very first page after its start Firefox looks through the names of all faces of the computer; about 1.1 seconds later it lays the title out once more, in plain Times, until the real letters are there. Compare a freshly started browser with a warm one before you blame a rule of the page.
- The page grows no wider than 1180 px, however large the letters are. A column in per cent of it becomes the edge again on wide screens with letters of 20 px. There, too, the title gives way (`--wall`).
- After a resize in one page wait for two animation frames before measuring: Chromium counts the rules of the new width only from the next picture on.
- Chromium on GitHub's Linux rounds every letter to whole pixels. The titles passed on the Mac and failed there, although no phone rounds. A test of line breaks starts its browser with `--font-render-hinting=none`.
- The same rounding pushed the button "Try again" below its words in the tote at 320 px; two pixels were left. To find such a place at home, add `* { letter-spacing: .4px !important }` to the page: about what the rounding adds. If the layout breaks, give it more room; do not loosen the test.

## The angel page in eleven languages (2026-12-29)

- Mistake: I started a language build with a changed word list that was not committed, and changed another one while it ran. The proof of the travel pages compares such files with HEAD and stopped after five minutes. Rule: commit catalogs, lists and tests by name first, and change no file of the repository while a language build runs.
- Mistake: one rule for title and verses (`.angel :is(h1, .angel-verse)`) beat the rule for the title (`.angel h1`), because `:is()` weighs as much as its heaviest member. The title was never balanced: "Prier avec les / anges". In English it looked right. Rule: read the lines of a title in every language, not only the value in the stylesheet.
- Rule: a balanced title cuts Chinese words when it needs two lines ("与天使一 / 同祈祷"). Give it a size at which all signs stand in one line. In Hindi, Polish and French a no-break space holds the small word to its neighbour.
- Mistake: my translations said that angels "guard", without saying whom. English allows it. French, Spanish, Portuguese, Italian, German, Polish, Arabic and Hindi want "guard us". Rule: read each language once more without the English beside it.
- Rule: look for the Church's published wording of a prayer in each language before translating it. For 17 of the 20 prayers a published wording was there: Vatican News, the Compendium of the Catechism, a diocese, traditional prayers.
- Rule: where people read from right to left, shift the projection of a scene. A mirrored picture turns the right hand into a left one and lets the light come from the other side. A still picture serves both directions when the figure stands in its middle.
- Mistake: links stood in a paragraph after the Prayer to Saint Michael in the prayer library. `scripts/books/build-api.mjs` takes every paragraph there as words of the prayer, so the app would have prayed the link. Rule: links between prayers belong in `<div class="cta-row">`; compare `api/v1` after every change of the library.
- Mistake: a stylesheet of one page used `--text` and `--title`, names that `styles.css` uses for colors. Rule: names in the stylesheet of one page carry a prefix of their own.
- Rule: `share.js` shows its button on a translated page only when the words of that language are in the head (`share_head` in `scripts/i18n/page_mirror.py`). Without them nothing appears and nothing fails. Test for the button in every language.
- Mistake: scans from archive.org arrived cut short and still opened. Rule: compare the size of a download with the size the server names before a verse is checked against it.
- Rule: WebKit answers the first question about a WebGL program only when all programs are ready. Create them one after the other with pauses, or the page stands still while it loads.
- Mistake: on a phone each Psalm covered the angel's hand. I had judged the climb without its words and the words without the climb; a second reviewer saw it at once. Rule: photograph a scene at every stop with the words on it, on the phone first, in the longest language too.
- Mistake: the foot of the page was taken over from the other prayer pages and looked at on a phone only. On wide screens its five round lights part into lobes. Rule: look at the first and the last window of a page at 1366 and 1920 px.
- Mistake: with less motion the light above the figure ended in a flat box, because the picture was faded at its top and the veil behind the header lay over it as well. Rule: after every change of an opening look at it with reduced motion on a wide screen.
- Rule: a test can know where something stands in a WebGL picture without a graphics card. Write down the matrix that the page sends to a stand-in card and project the point (`places` in `tests/angel-prayers.cjs`).
- Mistake: I opened the veil behind the header for that light and measured the words at 1366 px. In narrower windows the search icon then stood on white light, 1.4 to 1. Rule: measure the tools of the header too, in every width from 821 px on. A narrow gap in the veil is no way out: above the shoulders it looks like a neck.
- Rule: a page that appears in all languages at once meets three lists that no single check names together: `check_new_page_locales.py`, the families of Hindi and Thai in `test_limited_launch.py`, and the published twins in `test_static_language_fallback.py`. Run these three before the full static gate, which finds them after half an hour.
- Mistake: letters were hidden for the contrast check while a color transition was running, so the check read black instead of white. Rule: switch transitions off for the whole page before a test reads computed colors.

## Browsers that know half of what we use (2026-12-30)

- Mistake: the dark opening of the prayer rooms set `--sc-ink` on the header inside `@supports selector(&)`, but not inside `@media (scripting: enabled)`. `nav.js` takes this color as the sign that the browser has the styles of the menu. iOS 16.5 to 16.7 (the last system of iPhone 8 and X) and Chrome 112 to 119 know nested styles and do not know `scripting`: there it built a menu without any style, 2000 px high, over all 88 prayers. Thirteen independent rounds and every test had passed, all in current browsers. A reader of the code found it an hour before the release.
- Rule: a sign that a script asks for is set only where everything it stands for is there. Every `--sc-ink` belongs inside `@media (scripting: enabled)`.
- Rule: a new look is also opened in a browser that lacks one of its parts. `tests/floating-menu.spec.js` ("a browser that cannot tell whether scripting is on…") takes the media feature away; new kinds of pages join its list. The same trick works for `@supports`, `:has()` and WebGL2.
- Nested rules never begin with a letter (`h1 { … }` inside a rule): these browsers drop them.
- Mistake: `@supports selector(&)` was the whole gate for nested styles. Chrome 109 (the last one for Windows 7 and 8.1) to 111 say yes and nest nothing: half of the prayer room arrived, and its title stood in a narrow column. The gate also asks for `(animation-composition: add)`, which came with nesting in Chrome 112. `tests/living-sky.spec.js` checks every gate.
- `:nth-child(n of …)` is unknown before Chrome 111, and one unknown selector drops the whole rule. The plain count stays for these browsers in `@supports not selector(:nth-child(1 of a))`.
- `@supports` or `@media` inside `&::after { … }` is lost before Chrome 130 and Safari 18.2. And `@supports` inside any style rule makes Safari 16.5 forget that rule's own declarations: clouds stood where the cave should be. So `@supports` always stands outside, with the whole selector inside it.
- `round()` with `lh` is accepted by Safari 16.4 and worked out as nothing: the captions of the gallery had no height. `@supports` cannot tell; ask for something younger (`text-wrap: balance`).
- One look behind (`(?<=…)`) in a script and Safari before 16.4 refuses the whole file. `querySelector(':has(…)')` stops a script in Firefox before 121.
- Whoever moves rules from `vigil.css` to `styles.css` for the first paint keeps them in `vigil.css` for browsers that cannot read the new place (`forced-colors` before Safari 16, `:has()` before Firefox 121).
- A value with `var()` in it is accepted when it is read and fails only when it is worked out, so an earlier plain line does not help: `background: color-mix(in srgb, var(--tab) 68%, transparent)` left dark words without a ground on a dark wall (Chrome before 111, Safari before 16.2). The plain value is the rule, `color-mix()` stands in `@supports`.
- What moves from `@media` to `@container` keeps a line in `@supports not (container-type: inline-size)` for iOS 15. Beside every `svh` without `var()` stands the same line in `vh`: on Android 6 the tote was 0 by 0 and nobody could check out.
- Chrome 115 to 120 can lose the whole tab when a named colour (`transition: --ink .4s`) is on its way while a script sets the same name elsewhere. Chrome 120 still does. The strip therefore animates its real `color`, never the name; the rooms keep the named colours where `scripting` is known (`--turn` in `store.css`). The crash reports in `~/Library/Logs/DiagnosticReports` name the function; `--js-flags=--expose-gc` with `gc()` in a loop makes it happen every time.
- Reading the code found all of these; pretended old browsers had shown none. Look at a real one: the Intel builds of Chromium 106, 109 and 115 from the Playwright download run under Rosetta (`executablePath`, with the Playwright version of their time); macOS 27 refuses their Apple builds.

- Reading the code found all of these; pretended old browsers had shown none. Look at a real one: the Intel builds of Chromium 106, 109 and 115 from the Playwright download run under Rosetta (`executablePath`, with the Playwright version of their time); macOS 27 refuses their Apple builds. WebKit 1837 (nests) and 1792 (does not) from the same place run as they are (`pw_run.sh`).

- A scene with less motion is drawn once, so it must be drawn when everything stands. Just after a window has turned, `offsetTop` of an element placed in container units (`cqh`) still tells the old place for a frame or two, and the picture stayed 173 px beside the still one. `prayer-room.js` draws again a tenth of a second later.

## New looks need their own marked part in styles.css (2026-12-30)

- Mistake: the styles of the prayer rooms and of the living sky stood in the design block, and their paper rules in the menu block. Both blocks have strict rules of their own. `scripts/qa/test_design_parity.py` refused it, but GitHub does not run that test, so it came up only in the last check by hand.
- Rule: after every change to `styles.css` run `python3 -m unittest test_design_parity` in `scripts/qa`. It takes a second.
- Rule: a new scene gets its own marked part (`room:start` to `room:end`, `paper:start` to `paper:end`) with its own colors, functions and pictures in `check_design_parity.py`, and a test that breaks each rule on purpose. Do not widen the rules of the block that happens to be nearby.
- `!important` counted as another value and slipped through the rule about hidden links. The guard now reads values without it.

## Prayer library at dusk (2026-12-29)

- An automatically sized stage collapsed when it contained its own size. Give only the artwork an explicit height and size containment. Test both sides of every breakpoint with doubled text and the verse open.
- Scrolling away after choosing a cave used to lose that visit. Keep the destination and timer independent of drawing, finish the visit on teardown and cancel it on page departure. Only a persisted pageshow is a restoration.
- A resize can reach the drawing code before the browser selects the next picture. Decode a specific source for that request, commit the matching scene together and test a late failure after a second rotation.
- The library also has a prayer hero. Classifying by that hero alone can preload both the room and the mountain. Check the image hints against the published pages in both clean and .html form, including a language that keeps the earlier library.

## Focus that nobody asked for (2026-12-30)

- A dialog that closes gives the focus back by itself to whatever had it when it opened. The store then focused the button of an earlier sheet, although the present one had come by its address. Nobody saw it until the page began to follow the focus: in Safari it jumped several screens back. Rule: remember who opened something together with its address, use it only at that address, forget it after closing. Whoever adds a scroll to a focus tries every way in and out, also a direct link after an earlier sheet.
- On the way back in the history Chrome shows the place of the address for some pictures before a script restores the old one. Restore it in the first frame, not when the closing movement is over; with less motion the browser moves the page once more after `popstate`, so the later correction stays, too.
- Weigh files the way the test does: `gzipSync(file)` without a level is 20 to 60 bytes more than level 9.

## What the independent check of the angel page found (2026-12-30)

- The builders add only translations to `sitemap.xml`. The line of a new English page is written by hand, and without it the page is missing from both sitemaps and from the search of the site as well. `python3 scripts/qa/check_seo.py` says so in a second. Run it before a version is frozen, not only before the merge.
- Safari gives the old answer to `matchMedia('(min-aspect-ratio: ...)')` while the `resize` event runs. Work that depends on the new shape belongs into the next `requestAnimationFrame`.
- "The words never stand on him" was checked in the usual windows only. On a small phone on its side the panel covered 44 percent of the foot, on a square window 56. Lay the panel over the mask of the picture and count, in every shape of window, on the living picture and on the still one, with letters that are large from the start and with letters that grow later.
- A width that is "what is left" needs a smallest size. Beside the figure 94 px were left at 600 x 480, one letter to a line. Below what a word on a button needs, the words go under the picture (`--low` in `angel-scene.css`).
- On a slow line all files share the capacity, whatever their priority says. What the first words do not need is asked for after the stylesheet, and the first picture stays below 16 KB.
- A prayer that names its source agrees with it letter by letter, also in a comma, in "satana" and in "Ámen". A correction is named on the page.

## Letters that a reader enlarges later (2026-12-30)

- `white-space: nowrap` out of a container query stayed in Firefox when only the letters grew and the window did not: long Thai words ran out of their panel. An inline block with `max-inline-size: 100%` keeps a word whole where there is room and needs no query.
- A threshold in pixels that was measured with usual letters is wrong for doubled ones. Look at every language and at the windows on both sides of the threshold, before and after loading (`letters doubled after the landing` in `tests/angel-prayers.spec.js`).
- A sticky header is only safe while something folds it. Without scripts and with 200 % letters the plain header was 753 px high on a phone of 568 and no line of any page could be read. It now goes with the page.

## Arabic letters that nobody sees at home (2026-12-30)

- The Arabic letter files of the live site (`-v3`) are not in this repository. On every local server Arabic titles therefore stand in the letters of the computer, on the old page and on the new one alike. The prayer rooms named only Latin fonts for their titles, and 20 Arabic titles would have gone live in Times New Roman. No picture and no test showed it.
- Rule: before you look at an Arabic page or measure it, answer `-v3` with the file `-v2`; they are the same, byte for byte (`tests/helpers/arabic-letters.js`). Then ask the browser which letters it really draws (`CSS.getPlatformFontsForNode`), not which ones the stylesheet names.
- Rule: a new `font-family` for a heading names the letters of every script that can stand there. Arabic also needs its own columns and lines (1.2 and more), and no letter spacing.
- Rule: a column in per cent of the page is an edge that some title always hits. Where a title has only a part of the page (beside the cross, beside the one who prays), its letters give way to that part, so that the column fits whole (`--part`). Test every title in every shape of window with usual letters, with 32 points by the setting of the browser (`Page.setFontSizes`) and with a style that doubles them; the three behave differently.
- Mistake: I took the free part of the page from single pictures (45 %, 47 %) and guarded that number in the test. With large letters on a phone on its side the monk is wider than that, and the check itself had slipped behind a `//` on its line and never ran. Rule: what a title must not touch is measured itself. The test lays the letters of every title over the outline of the one who prays and over the cross. After writing a check, run it once against the state it should refuse.
- `document.fonts.load()` rejects when a face has only `local()` sources and the computer has none of them. GitHub's Linux has neither Times, Arial nor Geeza Pro, so five parts of the browser check failed within seconds, although the pages were right. Catch it, and try such a test at home once with a name in `local()` that nobody has.
- A script can be lost in a low window as well: below 520 points the plain header is `static`, and the dark of the title lay over its links.
- When `nav.js` is lost, the plain links return in the ink of a bright page. A dark opening has to give them light ink, but only where the header has no ground of its own.

## The twelve caves and the well (2026-12-30)

- Each painted opening belongs to the same link as its name. Hiding a link can remove both. Count all twelve names and tab stops, then tap the openings using coordinates from the photograph. Check Firefox with the phone on its side and the picture scrolled into view.
- A frame can be correct on its own and still interrupt a gesture. Step across the entire movement, compare neighbouring frames and track the same point on the moving wrist. Start the silhouette with the hood and paint the sleeve once the underlying robe is opaque.
- A camera can come to rest while the water still moves. Check changes in the basin after the first few seconds and again near a minute. Count draws after scrolling away.
- Measure the first words separately from the largest image. A smaller first image can improve the latter while competition for the stylesheet delays the title.

## The first frame and the saved preference (2026-12-30)

- On the All Saints pages navigation can run before the translation script that provides `scMotion()`. A slow script let the sky start despite a saved stop. Wait for the preference before loading the scene and repeat the test with translation held back.
- With a tight file limit, measure the exact gzip settings used in each test on both Node 20 and the local Node version. The larger result can come from either one.

## The first picture goes before the scene (2026-12-30)

- `load`, `decode()` and two animation frames do not mean that a picture is on the screen. On slow cores the scene of the angel page took the card before Safari's engine had painted the still picture, and the picture came more than a second later. GitHub's slow WebKit found it; a fast Mac never shows it.
- Ask for the scene when `largest-contentful-paint` names the picture. Give it a limit: a picture that fills the whole window is never named, and Safari before 26.2 names nothing.
- To see such an order at home, run the browser on the slow cores (`taskpolicy -b node ...`) and hold the page still for a second inside `getContext`.
- A time limit in a test counts only on a real graphics card. WebKit on Linux hides that it has none, so test the order there, not the time.

## 2026-12-30 — Prayer library doorways

- Chromium can report a zero computed margin on a centered grid item or an absolutely positioned link. Copying that value into an inline declaration during pointer down moved the destination under the finger. Preserve automatic margins and check real clicks and taps in both old and current engines.
- Firefox can keep the previous result of an em query when the reader enlarges the type. Observe the size of a line of text even when motion is off. Keep the rules for portrait doorways independent of CSS nesting, and give the words their own dark background where masks are unsupported.
- A detailed landscape and its rim have to arrive together. If either fails, leave the small landscape and its matching links visible. A finished prayer can still show the painted figure when the renderer or its stylesheet is missing.

## 2026-12-28 — Gallery files and navigation

- Replacing the gallery's second portrait left its removed filename in the English and Arabic source lists. Check all nine filenames against the full-size links. Scope the historical reversal to the displayed code element so it cannot rewrite the working image address.
- The general permission entry left the first three gallery copies ambiguous. The owner confirmed all three on December 28. Tie that confirmation to the actual files, including the separate portrait thumbnail, so a later replacement is visible.
- Back from a search result skipped the photo because a fresh history visit used the reload shortcut. Check the type of navigation first. A shared link can clear focus on either side of the history event. Check that closing the photo restores a visible card after the browser finishes visiting the fragment.
- At 200% text a long caption left a two-pixel photo on a small phone. Keep room for the image and controls, allow the caption to scroll by keyboard and touch, and reset its position when the photo changes.
- A delayed scroll to a shared photo moved the grid between pressing and releasing a different photo. Arabic also lacked fragment IDs because the sharing script returned before assigning them. Resolve gallery links as soon as the cards are ready, even without sharing labels. Hold a real pointer down across the former delay in both languages.

## The book covers that open (2026-12-30)

- The book frame occupies padding on the cover. The previous crop check assumed the painting filled the whole image box. Measure its actual content box and fitted scale, including any space around the painting, when checking that the faces stay visible.

## 2026-12-30 — Prayer library on rotation and at midnight

- A canvas can keep displaying an old prayer after its images and text have gone. Hide the held frame on expiry before asking for a new draw. Stop drawing on a failed current image pair and ignore superseded requests.
- A late Share button shifted the prayer names between press and release without the valley stylesheet. Reserve its row in the fallback from the first paint, including its margins and enlarged text.
- A resize callback changed the layout it was observing in WebKit. Measure the photograph's offset on the next frame. Firefox can still defer inherited font changes with a 0.01 ms transition, so remove transitions on the inheritance path for reduced motion and check the first tap after enlarging the text.
- Deferring an inline size override left the previous overlay visible for two frames. Let the stylesheet choose the layout immediately. A separate warning on upward scroll came from fitting the Novena button and the menu button independently. Measure them together on the next frame and check that both stay still.
- Firefox can defer a long timer past midnight. Recheck the remembered prayer when the renderer stops, before restoring its still picture. Test a wall clock change without delivering the scheduled timer.

## 2026-12-30 — Returning to the well

- A disconnected observer survived in the page cache. After two pixels of scrolling, a new prayer could wait forever. Check whether the water is actually visible and release a waiting completion on the observer’s next visible report.
- A delayed stylesheet can become usable shortly after Safari reports load. Check the computed layout again before giving up. A stalled download needs its own timeout that resets when another file arrives.
- A press spanning the verse transition restored stale inline visibility. Removing the entire set of layout properties also removed the hidden announcement’s position. Restore only the original values of the properties the press changed.
- A discarded picture request must release its claim on the requested orientation. Clearing the request lets the renderer reuse a previously loaded picture and draw again after a second turn.
- A generic renderer name on Linux WebKit cannot establish that a graphics card is available. Run the hardware timing assertions on a machine with a verified card and keep the browser lifecycle and navigation tests independent of hardware.

## 2026-12-30 — A journey under the finger

- The owner asked for "a scrolled animation" and got six seconds that played by themselves. Rule: when somebody says "if I scroll down, I get there", the scroll is the only engine. Test it: wait, and the place must not change; scroll down and up, and it must be the same line.
- A film hides its middle. Under a finger every place is a picture that somebody may look at for a minute. Hold the scene at twenty places, look at each, then compare 250 small steps with their neighbours. That found a robe that appeared at once, and two horizons beside each other.
- Everything that lives has a moment where it hardly moves: a turning that swings back, a wave between two crests. Test movement at more than one second.
- Chromium puts a page back before a deferred script opens a tall stretch, counts from the words it finds, and does it once more after loading. `history.replaceState` in `pagehide` is lost on a reload, in Firefox always. Keep the place in `sessionStorage` and hold it until fonts and page have loaded.
- An element that stands in two places of a scrolled page needs no copy: move it with `transform` while it is out of sight, and test that no step of the scroll shows the move. Offsets go into `top`, not `transform`: buttons have a transition on `transform` and glide.
- A centred row moves when a script adds a button later. Give the first button its half of the row from the start; then the layout shift is 0.
- Rules for the way belong into `@media screen`: on paper it printed five empty sheets.
- In Chromium the first real frame can wait 85 ms for the card: a new framebuffer makes it ask a question, and the card is still busy with pictures. Wait for a fence, draw the first picture unseen, wait again, then begin.
- Write the length of every beat in windows, not in per cent. The climax looked long in the table (.88 to 1) and was a quarter of a window before the title came. Room for the great picture comes from the calm ones; the whole way stays as long as it was.
- A small piece of a photograph, mirrored to fill a plain, shows squares and chains. Take patches from many places of it, never mirrored or turned, so that all shadows fall the same way.
- Where a picture is continued with its own mirror image, measure its outline first and join it where both sides are equally high. By eye it was always a cut.
- One picture takes over from another best from the thing one looks at: his light ground spreads from under his foot. As a mere cross-fade it showed the edge of the picture.
- Tests that wait 260 ms pass on a quiet computer and fail on a busy one. Wait for the state (the scroll rests, the place has arrived), and read both numbers in one moment.
- Before measuring, look which process owns the port. Two of the numbers of this day belonged to somebody else's server.

## 2026-12-29 — One page for each piece of the store

- A first version moved the cart out of `store.js` so product pages could share it, while another branch was replacing that cart. Look at the open branches before splitting a shared file. A link to the piece in the store needed none of it.
- All tests passed while the menu of the new pages was ivory on ivory. A new page class is not in the list of light pages in `styles.css`. Measure the contrast of the header on every new kind of page, and look at the first screen.
- A mock set on one page does not cover a second tab. Put shop mocks on the browser context, so that no test can reach the real shop.
- A new folder of public pages is invisible to the checks until `public_html_files` in `scripts/i18n/catalog.py` names it, and `apply_seo_tags.py` gives its pages the default picture unless it knows them. Run the SEO check and the tagger as soon as the first page exists.
- Every new public page needs all required languages or an English-only release that Joey has approved and that is on record in `locales/english-first-saint-books.json`. That `/store` is English does not cover new pages below it. Ask before building, and never write the approval yourself.

## 2026-12-30 — Ways to pages that nobody found

- Two of the most beautiful pages were finished, correct and linked, and the owner could not find them: one card among twenty-three was the only link to one of them. A page is not ready until a stranger reaches it from the homepage with one tap and from any page through the menu. Walk that way on a phone before calling it done.
- One place needs one name, one picture and one address. The menus of six languages had two names for the library, and in seven languages the menu led to the English one although a library in the language existed.
- `nav.js` knew the place "Prayer" by the English word in its address. With the address of the French library the word went to the end of the menu and lost its picture. Recognise a part of the page by what is in it, not by an address that a language may change.
- What the last build step adds to a page is on the disk when the next build compares the page with the disk. The first build passed and the second one stopped. Take the addition off both sides (`ways.strip`), and always build twice.
- The style sheet of the homepage is cut to what the page uses. A rule for a plain tag (`canvas`) that only a script creates is cut away without a word, and the new layer lay unstyled behind the picture. Give such parts a class and name it in `scripts/build-home-css.mjs`.
- `naturalWidth` of a picture with `srcset` and widths is its width on the page, not that of the file. Read `currentSrc` instead.
- An English name on an Arabic page took the wrong letters and the wrong side. Test every door with a name in another script.

## 2026-12-30 — Cart changes between tabs

- The earlier store clears its cart number, checkout, list and waiting flag in separate writes. A newer tab could read the gap and mark a later choice for review after a different item was paid. Checking the remaining count alone missed the blocked checkout.
- Keep the exact pieces associated with the checkout. Test a new item, a quantity change, an interrupted write and a price warning separately. An absent list on its own cannot confirm payment or dismiss a warning.
- Test the file the browser loads. The simulations also need the readable source to inspect individual pieces. Check that the build reproduces the downloaded file and still meets its size limit.
- After a failed order write, two open versions kept adding and removing the warning on the shared list. The older script reads the warning from each item. Mark each affected piece and test that both versions stop writing, including after the visitor confirms the order details.
- Warning writes can fail when the browser is full. Retrying them as new choices brought back a removed item and overwrote a price confirmed in another tab. Compare each queued piece with its saved state before retrying. Test a restore from browser history before any storage events arrive and keep genuine unsaved additions.
- The three-second checkout workaround also restored an XL shirt the visitor removed half a second after paying for other items. Both phone and desktop then allowed checkout without review. Distinguish the first cleanup from a later removal, match the saved pieces and require review if a still-open Dec 30 tab republishes the same list. Keep a genuinely new choice of the same size.
- A background tab can hear every storage event before it runs its next read. Track the original item keys across that delay. A Dec 30 tab sets the wait flag before it restores the list. A real Undo writes the list first. Test both orders and a new item of the same size.
- A page returning from the browser cache may read the latest cart before older notifications arrive. A read alone cannot tell which pieces the visitor removed. Replay the individual storage changes in order, include local writes and preserve later confirmations. Test replacing the final piece both before and after removal.
- A tab receives no storage events for its own changes. A later edit in another tab discarded our last list snapshot, so an explicitly removed size returned without review. Track local saves and removals alongside incoming changes. Match the quantities in the removed list and test two removals, an edit of a different size, a later addition and Undo.
- Removing two items while the first shop request is pending leaves the waiting flag set. The browser sends no event for the second write of the same flag. Keep the last complete quantity stamp. If a restored list is identical for Undo and automatic copying, leave the item available for explicit review and test again after the reply.
- The old shop assigns a cart number after an edit, sometimes between a storage event and the scheduled read. It can also arrive between removals. A new number alone cannot cancel a pending warning. Start over at the next checkout and test both timings with the delivered browser file.
- Minifying the cart script renamed its variables. The privacy check could no longer identify the seven storage names even though the browser still used them. Check the generated bytes against the source, then compare the storage names with the downloaded assignments and the approved policy. A write through a cart helper can inline a new name, so inspect the original call too. Keep version suffixes on cart keys.
- The older cart's plus button keeps the original quantity stamp. A hidden piece from an earlier checkout absorbed a new increment of the same size. When the shop confirmed the old payment, two new shirts became one without review. Keep a new visible choice separate from the hidden checkout pieces. Test an increment before the reply, reload, and the opposite case where Undo restores only the original row.
- In a still-open older tab, Undo inserts the removed row at its original position. If that row follows a new choice of the same size, the old map retains the paid quantity. The same row can also result from a real increment. Keep ambiguous increases visible for review and block the older checkout until confirmation and a fresh price check. Test different row positions and the old checkout button after reload.
- A completed payment erased the evidence used to hold an ambiguous Undo. A quantity decrease also left a hidden piece that Undo could reuse without creating a new one. Check the old row’s stored position as well as any pending checkout, and apply the same review rule when a hidden piece becomes visible again.
- The sale tests left the document open after the mock checkout returned 204. Clearing storage in the same tab removed the order without notifying that tab. Its remembered checkout made every other read ask for review on a fresh order. Pause only while an unpaid order record exists. Check a new choice of the same size and of a different size, then verify the next checkout contains only those new pieces.
- I left one byte of room in the cart download on the Mac. The same file measured 5,375 bytes with zlib 1.2.12 and 5,387 with the Node distribution’s 1.3.1 build. GitHub rejected it. Removing the generated banner kept every executable byte intact. Check both compressors and report the measured size and zlib version when the limit is exceeded.

## 2026-12-31 — Prayers and verses from Catholic sources

- Three saints' pages had stood on Anglican books for months, each with an honest source line: the Creed of 1662, Cranmer's prayer of Saint John Chrysostom, Pusey's Augustine. The line was true and the source was wrong. Ask whose book it is, not only whether there is one.
- The Arabic library named the Douay-Rheims Bible over verses that follow the Protestant Van Dyck Bible word for word. A label proves nothing. Compare the words with the book.
- A Catholic translator is not a Catholic print. Figueiredo of London 1866 and Wujek of Warsaw 1923 are Bible Society prints without the seven books. Look for Tobit and Maccabees in the list of books, and for the approval at the front.
- In seven languages no page had a Protestant wording, and still 26 verses were wrong: translations of our own of the English verse, printed as Scripture. The same on the angel page in Hindi, Thai and Chinese, with a source line that said so. A verse is copied from a Catholic Bible of that language, or it is not there.
- "Traditional", "public domain" and "widely published" had hidden that nobody knew the source. An entry of a library needs a book or a page that a reader can open.
- `git grep -E '\bword\b'` finds nothing on a Mac, without an error. Use `git grep -P`. Before you believe that a search found nothing, let it find something that you know is there.
- archive.org can answer 200 with a page picture that is cut off in the middle. Look at the picture, and ask for another width.
- The proofs of sealed pages compare with the last commit. Commit a change of `scripts/i18n/page_repairs.json` first, then run them.
- The first test for Protestant prints knew "Wujka 1923" and passed two pages that said "Wujka, wyd. 1923" and "Figueiredo, 1866". Give a pattern the exact line of the page that it must refuse, and see it fail there before you believe it.
- After the blocks with a source line, read the paragraphs. A verse in the middle of a sentence had the words of the NIV on one page and no name of a Bible on another, and three more Arabic pages opened with Van Dyck's words under the name Douay-Rheims.

## 2026-12-31 — Judges on another computer

- A rule was kept by taking the new thing's own height off before measuring ("the door takes less than one window"). That is a weaker rule, not a kept one. The first prayer ends within two windows or it does not: put the old sentence back and change the new thing.
- The rule was tested in round numbers (390 x 664) and the finder was compact only up to 390 px. On the phones of the last years, 393 to 440 px wide with the bars of Safari, the first prayer stood 2.1 windows down before anything new came, and nobody had seen it. Test the windows that real phones leave, one pixel wider than each breakpoint, too.
- A state that opens later takes room as well. Every size of a page with a verse that can open is measured twice, closed and open.
- `clamp(0px, (100svh - 620px) * 99, 1rem)` is a switch that counts with the small height of a window: nothing jumps when the bars of a phone come and go. A media query for the height would.
- The dark behind words must begin and end with the words, not at a percentage of the picture: another language is twice as long. Contrast is measured behind the lines of letters (`Range.getClientRects()`), not behind the box of the element: its empty corner lay on the gold rim.
- A page whose length comes from a deferred script opens at the wrong place after a reload: for a moment another prayer stood there. The class that opens the way belongs into the markup, and the script only takes it away where nothing moves.
- Before a scene lives there is time to scroll. On a slow line a first visitor stood before an empty black window for one second, in Hindi, Thai and Chinese for six, because the scene waited for the letters of the page. Whatever stands in for a scene has to stand in for every place of the way, and the scene starts when the first picture is there, not when everything has loaded. Try it with the script held back at every place.
- One optional picture must never end the scene: a missing finer Earth took the whole journey away. Refuse every file once, alone.
- A mask with a wrong corner is repaired in the picture, not with a rectangle in the shader. Saved without loss after its noise was taken off it was even smaller.
- The shadow under a foot comes from the mask of the foot, moved down and blurred, and it darkens the ground before foot and ground are mixed. A shadow at a fixed height floated and left a bright line. Blurred samples beyond the edge of a picture smear its last column: fade them out there.
- A fade that is tied to a distance must know how large the letters are. With letters of 150 percent the way to the prayers was gone before it had come into the window.
- Stop and Play stand under one finger: the same spot pressed twice must lead back to the same place. Both the page and the button moved away.
- Tests that change the size of a window wait until the page has put the reader back (here 600 ms). A test read a jump of the page as a fault.
- While judges look at a branch, repair in a second worktree on the same commit, and bring the commit over when they have finished. What they prove stays true until they have written it down.
- A class that most visitors need stands in the markup, and the few who chose stillness need a switch before the first layout. A `MutationObserver` in the head that waits for `main` does it without holding anybody up. Reported policies want its fingerprint.
- `naturalWidth` is 0 in Chromium and Safari while another picture is on its way, and the old one is still on the screen. Only `complete` says which picture one sees. Until then its box stays as it is.
- When a picture changes its box, `display: none`, one question to the page, and `display: ''` give it a new box: nothing counts as shifted.
- A light that shows the way lay on the name of the site and on words as soon as letters grew or the window was small. Whatever floats over a page gets a place of its own, or it stays away where there is none.
- A test asked the page a question right after `reload({ waitUntil: 'commit' })`. The browser had to lay out the half page for the answer, and the rest counted as a shift that no visitor has. Wait for the first `paint` entry, then ask. And `page.route` switches the browser's memory off: letters then come later than on a real second visit.
- Firefox starts on this kind of computer only with `HOME` and `CFFIXED_USER_HOME` set to an empty folder of one's own. That holds for the repository's own tests too: seven of them failed for nothing else.
- Letters of 200 percent and the longest language belong to the first look at any new name, not to the last. The new names were torn into single letters ("Gebetsbiblioth / ek" even with normal letters on a small phone), and every test was green: it asked whether the name stays inside its door. A torn word is inside, too. Ask for "no word on two lines", for the small note beside the name as well, in all languages and at seven sizes.
- A general rule of the page (`overflow-wrap: anywhere` on headings of the homepage) was stronger than the rule of the new part. Look at the computed style before you believe your own line.
- A picture on a door is a promise about what is behind it. The mountain on the door led to eight libraries without a mountain. When the place cannot keep the promise, its first lines must show the way on.
- One hitch of a page is no slow phone. The moving picture became coarse for the rest of the visit after a single late frame. Judge by the middle one of many, and give the fine picture back.
- `transition: all` on links also delays custom properties: a measurement right after a change reads the old size. End the running `CSSTransition`s first.
- One English page built alone loses the links to the other languages that a later step writes into it. After `build-pages.mjs` for a single page run `build-same-page-control.py` too, and look at the diff.
- When Stop had been pressed before a reload, Play led to the wrong place: the state after a reload is a state of its own. Try each control also as the first thing after the page has opened.
- One row of a picture, stretched upwards, gives folds as straight as a ruler. The robe had been looked at from near and from very far, but not in between, where for a tenth of the way nothing else of him is to be seen: there stood a striped pole. Look at every distance, at rest and moving, and give a tall thing its perspective: seen from above it grows wider towards us.
- A new test asked for an element that seven of the eight pages do not have, and it had never run to its end. Run a new test once to its end on every page and size that it names, and once against the version before the repair, where it has to fail.
- After `setViewportSize` a phone context reports the old width for a moment. Wait until `innerWidth` is the width that was asked for: two pages looked too wide that were not.
- The link to `node_modules` is tracked, so every fresh worktree carries it, and `git checkout -- .` brings it back. `git update-index --skip-worktree node_modules` keeps one's own link in that worktree and out of every commit.
- A canvas that rests is a picture with a fixed number of points. When the phone is turned while the scene is stopped, or rests behind the menu, its old picture is pulled into the new box. A `ResizeObserver` draws it once more, without starting anything.
- Light in a shader that is cut off at 1 channel by channel changes its colour: gold became lemon yellow in the middle of the water. Divide by the largest channel, and measure the hue of real pixels at the brightest moment, not at any.
- Words on a picture must leave free what the picture is about. The names lay over the well and over the toes, and every contrast was right. Write down the box of the important thing in the picture and test that no line of letters touches it, in every language and at each width where the form changes.
- Padding in `rem` grows with the letters and eats the room of the name in a narrow door: at 200 percent the French name became smaller, not larger. Limit it by the width of the door (`cqi`).
- A link into a part that stands right below something tall lands with half of the tall thing above the heading. `:has(+ :target)` gives the target its distance. Try every address with a `#` on the smallest phone and in a wide window.
- Who comes with the Tab key wants to see the whole frame around what is chosen: `scroll-margin-block` on every large target.
- The complete list of checks belongs into the first hour, not into the last: a selector with a space in a script (`'.angel-skip a'`) was taken for new wording, and nobody had seen it for a day. `node scripts/i18n/extract-js-text.mjs <file>` answers in a second.
- `CLAMP_TO_EDGE` draws the first column of a picture on for ever. One lighter point in it, unseen in the picture, became a level line across the night beside the robe, and only on tablets, where the window shows the edge. Look for lines that begin at the side of the window (`angel-live.spec.js` does), and end a picture's night at its edge.
- The browser keeps the reader's line by holding on to an element above it (scroll anchoring), and it took the box of the picture, which is as tall as the page. Then every line jumped when something above it grew, for instance late letters. A tall box behind the words says `overflow-anchor: none`.
- When a living picture takes over from a still one, it must begin exactly where the still one stands, and move only after the still one has faded. Both were right, and for half a second two feet lay on each other. The test compares all four edges while both are to be seen: with one edge alone it was green on the old version.
- A still picture can also arrive after the living one. Whatever comes late asks first whether it is still needed.
- One single lost request ended the whole journey, on a phone in a train. A picture is asked for a second time before one gives up. Refuse every file once, and every file for good.
- While a test holds a file back, `page.goto` never returns: it waits for `load`. Use `waitUntil: 'domcontentloaded'`.
- A light that falls through a box is cut off flat at its lower edge. It has to go out before.
- Whoever translates a page writes another language on `<html>`, and that can have happened before the first script runs: remembering it in the first line of a script was too late. The language of a page is the one of its own address (the canonical link). Look for every script that reads it: the menu was repaired, and its stop button, which has its words from another file, stayed away in a language that the site does not have. The first name of that value, `own`, already belonged to another `var` three hundred lines further down in the same function, and the whole menu was gone: give a value a name that says what it is, and run the oldest test of the file too.
- After the last polish run the whole test file, not only the new tests. The polish of the angel page had brought two faults that its old tests knew. When a page is emptied for a moment, the browser stands at the top before one's own jump: nothing moved any more, so the menu was not told, and the button had gone from under the finger. Say "this was us" also when nothing had to move.
- With `overflow-anchor: none` on a tall box the browser holds a line of words instead. When the system closed the way by itself (forced colours), the page had already moved, and the script took the same length off once more: the reader stood at the top. Ask the stylesheet first whether it was quicker.
- A test that lays two boxes on each other measures at a place where a visitor sees both. The title stands elsewhere before the landing, and the test found it "on his foot" while the Earth was on the screen.
- 1 January 2027, browser tests: GitHub's machines have no graphics card. A test that hides the name of the card (so that the real scenes are drawn) costs there a second and more for each picture, and every page it opens pays for it. Hide the name only in tests that ask about the living picture, and start the browser there with the software card; everything about layout, links and words belongs in a file with an ordinary browser (`tests/ways.spec.js` and `tests/ways-live.spec.js`). Twelve homepages took 2.4 minutes with the scenes and 7 seconds without. `SOFT_CARD=1` shows it on a Mac; GitHub needs three to six times as long as that.
- Two scrolls with a fixed pause between them may arrive as one on a slow computer. Wait for the `scroll` event of the first one and two pictures more, then scroll back.
- Before measuring words, lay the page out once and then wait for `document.fonts.ready`, twice: asked too early it is already true, and the letters change under the measurement.
- Before a script keeps anything in the browser, run `node --test scripts/tests/legal_pages.test.mjs`: every name has to stand in the privacy notice, and the owner approves that text. What belongs to one visit can go along in the history of the tab. Write it in `pagehide`, forget it in `pageshow`, and never write while somebody scrolls. Chromium settles what a reload knows before `pagehide`, so an older place there would win; WebKit asks the page first. Try a reload and a way back right after a scroll in both.
- The narrowest card of a page can stand in a wide window. At 1024 x 768 with letters of 200 % the words of the angel page stand beside his foot in 281 pixels, less than on any phone, and a long Thai name that was kept whole stood 21 pixels over the edge. Measuring 320 and 390 had not shown it; the page's own test of all windows did. After a change of words, too, the whole test file runs, not a measurement of one's own.
- Before GitHub does it, run the browser tests once without a graphics card on the slow cores (`SOFT_CARD=1 taskpolicy -b npx playwright test ...`). What was impatient there: pictures counted in a third of a second, a measurement 60 ms after a new window size, two seconds for a movement that goes on picture by picture, and colours changed before the page had seen a jump. Set the time limit for the whole file (`test.describe.configure`), because a new window counts against it before any hook runs, and give limits and fixed waits one common factor (`wait()` in `tests/helpers/ways.js`). A local variable called `wait` hides it.
- 1 January 2027, from the independent check of the ways: a rule that takes permitted additions off before a seal is compared must name the page and the place. Ours knew the exact door, but took it off on any English page, so a door on the page of the chaplet would have passed the seal. Every such rule gets a test that puts the same thing on another page, in another place and twice.
- New test classes did not run in the long list, because it reaches their file through another one that imports the classes by name. The importing file now compares its names with the file itself. After writing a test, look for its name in the output of the command that the list runs.
- A test compared a value with itself (`links[0].get('hreflang')` on both sides), written to get past two odd pages. Name the odd pages, and let the test say when they stop being odd.
- A limit of height had hidden the two pictures of the menu in every window lower than 750 pixels, and that is the window of most small laptops. They had had room there all the time. Ask the page whether there is room, not the window how high it is, and ask again when the window changes while the menu is open. Ask in letters where the contents are measured in letters: the photograph beside the lists came from 1100 px on, and with the letters of the browser at 20 to 32 px the lists ran under it, in every language, in windows up to 1920 px.
- A card named its calendar without leading to it, and the page about the saint had the same saint on another day. What gives the day and what tells the life are two sources: link both.
- The list for the apps (`api/v1/saint-of-the-day.en.json`) is read from the archive page, and it took the first link of every card. When the name of the calendar became a link, 161 saints led to a calendar there, and no check noticed. Before a page gets a new link or a new element, search who else reads that page, and compare every generated file with the live one: each difference needs a reason.
- The door of the Arabic library leads to the English library, the page that it is a translation of. Such a link says `?lang=en`, as elsewhere on the site. Only the long list knew that rule: run it before the last round of judges, not after it.
- `storybook.js` and four other files of the books are sealed. A change there needs its exact inverse in `scripts/i18n/*_artifact_continuation.py`, otherwise `scripts/build-international.py` stops at its very end, after twenty minutes. Run `python3 -m unittest discover -s scripts/qa -p 'test_*_artifact_continuation.py'` right after the change: it takes one second.
## The shelf of real books (2026-12-30)

- One change of a `style` attribute anywhere in a page made the browser recalculate 926 elements, because of the `:has()` rules in `styles.css`: 15 to 48 ms for every frame on a slow phone. The script itself took one. A paused animation that is moved with `effect.setKeyframes()`, or elements in a shadow root, cost one to three elements. Rule: what moves in every frame changes no `style` attribute in the page. `tests/story-shelf.spec.js` watches this for the shelf; count the elements with a trace (`UpdateLayoutTree`, `elementCount`) before you make a script shorter.
- Mistake: I believed a measurement of 3 ms and said so. The parts had never been made, because an `<i>` cannot hold a shadow root, and nothing had moved. The picture beside the number showed it. Rule: a measurement of movement also counts how many different positions were drawn, and stops at the first error of the page.
- Playwright's WebKit loses the perspective of CSS 3D in its pictures, even of one plain board. Its geometry is right: compare `getBoundingClientRect()` of the moved element with Chromium before you change anything.
- `aspect-ratio: auto` in a stylesheet takes away the room that `width` and `height` of an `<img>` reserve until the picture has come, and the words below it jump. Give it the real ratio (`auto var(--r)`).
- A row that is swiped on a small window loses its books on paper: `@media print` is as wide as a tablet. Swipe rows belong in `@media screen`.
- An overlay of transparent dark colours prints as a white sheet over what lies under it, because Chromium leaves backgrounds out. The first row of the shelf was missing on paper. Print two real pages (`page.pdf`) and look at them; an emulated print medium does not show it.
- Mistake: the first cover was loaded early because it now stands in the first window. On a slow line it took capacity from the stylesheet, and the first words came 80 ms later. Lazy loading asks for it right after the first layout, which is early enough. Compare old and new in turns on a slow line before you call an early request faster.
- A row that a script reveals (`hidden` until the search works) pushes the page down as soon as it stands in the first window. Give it its room with `@media (scripting: enabled)` and `visibility: hidden`.
- "The text moves further down" also has to stay true there. "Choose a story below" may not stand under the last story. Read every moved sentence again at its new place.

## The shelf after its first judge (2026-12-31)

- Mistake: an agent that reviewed a branch ran our unit tests in a copy whose git folder used the real store. Some tests make a repository of their own and give it a name, and with `GIT_DIR` set they wrote that name and a foreign `core.worktree` into the shared `.git/config` of every checkout. Rule: never run the tests with `GIT_DIR` or `GIT_WORK_TREE` set, and never in a copy that shares the git folder. `scripts/qa/run_test_files.sh` takes these variables away. Before a commit look at `git config user.name` and `git rev-parse --show-toplevel`.
- The search counted three books and showed forty: `[hidden]` loses against every rule with a heavier selector that sets `display`. Compare the number that is written with the number of books that are visible.
- Wood that was painted behind a whole row ended with the window and broke where a book was missing. Now every book brings its own piece, and its number in the row (`:nth-child(5n+2 of :not([hidden]))`) says which part of the board it shows. The test reckons the place of the boards at every seam, also after a search, from right to left and beside a single book.
- `innerWidth` and `innerHeight` get smaller in Safari when two fingers enlarge the page. What is laid out is measured with `documentElement.clientWidth`. And `scrollWidth` grows when something transformed, here the light of an open book, reaches over the end of a row: add up the sizes of the books instead.
- When a browser translates the page it changes `lang` on `<html>`. A scene whose stop button has words in some languages only has to look again at that moment, and nothing may stay hidden that only the movement would bring back.
- `:focus-within` and the blue flash of a touch draw a frame around the whole card after every tap. Use `:focus-visible` and `-webkit-tap-highlight-color`.
- A transition begins only from a style that the browser has read once. Directly after `attachShadow()` the old edge of a cover was never drawn, so the new one jumped in.
- The button in a story that leads to the shelf made a new visit, and the shelf began at the top. The shelf remembers from which book one left and brings it back to the middle.
- Signs that nobody sees (U+200B, U+2060) kept a Thai name together on its cover in two browsers, not in Firefox, and no Thai page may hold them. Now the build sets the lines of that title with real line ends.
- The wording check takes every string in a script of the root for a sentence when a letter, a space and a letter follow each other. Write the functions of a transform without spaces between them and put class names into the markup instead of a list, then nothing has to be registered.
- The flags of `calm.spec.js` draw the whole page with a graphics card in software: 1 to 14 pictures of the shelf a second on a busy Mac, 60 without them. They belong only where a test needs real shaders. A scene that merely asks whether there is a card gets a stand-in. And let tests wait for a state, not for milliseconds: two whole frames without another request are rest, on a fast computer and on a slow one.
- A check that something moved counted places in the window while the test itself scrolled, so it could never fail. Read what the script draws.
- A tool that takes declarations out of a stylesheet and compares the page finds only what is seen at that moment. Run the tests after every one that it calls needless; one of them held the longest words.
- Safari's rounding of light that is half clear can go one step beyond 255, and then red begins again at nothing: 2,400 green specks round the sun of the Thai shelf, whose sky stands on a page with a red of 255. Keep such light and the page under it three steps below full. A test counts the specks in WebKit.
- The light of an open book at the end of a row made the row wider. The row snapped to its new end, the book turned away, its light grew shorter, the row snapped back: sixty pictures a second for as long as the page was open, in Chromium and Safari. Calculating the end of the row differently did not help; the light has to stay inside the row. Swipe every row to its end and count the requested frames there, also on an upright tablet and a phone held sideways.
- Safari's zoom of two fingers moves what `getBoundingClientRect()` measures, and `innerWidth` shrinks with it. Reckon a book from its own row, never from the window. A small window with the system's own WebKit (`WKWebView`, `setMagnification`) shows a real zoom without a phone.
- A row that ends after 27 points turned its books by 30 degrees in one frame. Let the eye follow softly there.
- A port that answers may serve the checkout of another thread. Compare the folder of the process with yours before you believe a test or a picture. Playwright starts a server only when nothing answers on port 4173 (`reuseExistingServer`): a `BASE_URL` that got lost between two scripts tested the pages of another branch without a word.
- Mistake: a book that was just opening stayed open on paper. Chromium reports no change of a medium when a frame has read `matchMedia(…).matches` right after it, and a book that moves asks in every frame. Whoever asks that often compares each answer with the last one and does what the event would have done. The test had passed most of the time, because `page.emulateMedia` records a picture and lets the browser look earlier; now it changes the medium through a CDP session and fails every time without the repair.
- A thin dark line ran down the wood under many books in a real browser, and in no test: Playwright's Chromium draws without a graphics card and puts every edge on a whole point. Where two pieces lie over each other and the edge falls between two points, everything that hides under the upper one shines through, here a dark wall that was repeated under a light board. Let no layer go on where it is not meant to be seen, and look once at ordinary density (one point for a pixel), not only at the sharp pictures of a phone.
- Write a test that looks for a fault against the faulty version first. The first test for that line passed with and without the repair.
- A script that two releases share named a file that no branch had any more. After a merge ask of every file that a shared script names whether it is there.
- A judge who had not built the shelf saw at once what we had explained to ourselves. The rule that hides the cut words of the neighbours ran only where books move, so the phones showed them in Arabic and German, which stand still. Look at the still version after every repair of the living one. What depends on the place of a row belongs to an `IntersectionObserver` of that row, not to the frames of a movement.
- A shadow in the shape of an ellipse ends before the corners, and the book seems to hover. A straight dark line on the board leaves a gap under a book that is turned. The narrow dark line belongs to the cover and turns with it, the soft shadow belongs to the board. And `box-shadow` leaves out the inside of its own box: give that box a colour, or a light line shines under the book.
- Words that a style makes transparent are still a link for a finger: beside the summary of one book the hidden words of the next one opened its story. What nobody sees takes no touch either; of such a book only the cover leads on. Ask `elementFromPoint()` at the blank places too.
- A sheet of A5 is narrower than 700 points. There the rule for small windows in the shared `storybook-joy.css`, which is sealed, made a swipe row on paper, and the later books stood beside the sheet. The print rules of the shelf set the grid again. Look at a small sheet as well as at a large one.
- The site's rule for paper takes colours and shadows from elements, not from `::before` and `::after` and not from pictures. So black titles stood on printed wood when somebody prints backgrounds, and the Mac's own PDF engine drew the soft shadows as grey boxes. `page.pdf()` shows one sheet, `sips -s format png` draws it as a Mac prints it.
- A stop button on a page where nothing can move still changes the saved wish for every other page. Ask for the graphics card first, then for the button.
- The test for letters of 200 percent saw that nothing was cut, and the titles had become smaller than at 100 percent, because their limit came from the width of the window. Compare the sizes too, and look whether a larger letter tears the longest word of any language.
- 1 January 2027, twelve browser parts: the doors look into the first window by a finger's width, and the doves of the sky took that strip for a wall. Nothing looked wrong on a picture; in a wide window there was often only one dove. Whoever lets a new part look into the first window runs `tests/vigil.spec.js`, which measures the sky, and asks what else counts the parts of that window.
- The way back above the first words cost 64 pixels, and the prayer for pregnancy has a promise of 2.1 windows. Something new above a prayer pays for its place with the empty space around it.
- Three tests counted the sections of a page or took the first link of a menu. When a page gets a section or a link, search the tests for `toHaveCount` on its parts and for the address of the link, in all spec files, not only in those with the name of the page.
- A worktree with older tools writes other files. `purgecss` 7 left the rings of the keyboard out of `home.css`, and every picture was right. `scripts/build-home-css.mjs` now refuses when the installed version is not the one in `package.json`.
- A test that follows the visitor's line must take a line that is in sight. One test took what lies exactly in the middle of the window, and where the gap between two cards lay there, the opening at the top of the page. The page above grew by ten pixels, the visitor's own line stood still, and on a tablet the test was red at every second run. Take the nearest line; never fall back on something far away.

## The living pieces on the shelves (2026-12-31)

- Mistake: the glow of the flame and its light on the wood were written as light without opacity, which a premultiplied canvas allows. Chromium and Firefox add it to the page. Safari cuts every colour down to its opacity when one canvas is copied to another: blocks stood round the flame, and the wood stayed dark. Rule: write light as a colour that covers a little (colour never above alpha), then all browsers show the same. The still picture no longer needs a trick either.
- After a lost graphics card an extension has to be asked for again. `KHR_parallel_shader_compile` was asked for once, its constant was gone with the card, and the pieces never came back. The test loses the card and waits until the piece lives again.
- The still picture of a living scene is taken from the script of the page, at the size and the moment it shows (lamp lit, line written). A picture from Blender or by hand jumps when the scene takes its place. The test compares both as a visitor sees them, in fields of 15 points.
- The feather was cut off at the upper edge of its canvas, for a third of a second, on the way out of the well. Pictures of the beginning and the end did not show it. Look at a series of pictures of the whole movement.
- Shadows that are baked for things that move belong to these things. Bake the ground without them, or a dark spot waits where a petal will fall. And two boards at the same height take each other's light: hide one while the other is baked.
- gzip counts comments and forgives repetition. A helper function for two places often made a script larger, shorter comments made it smaller. Measure after every step.
- Models and their pictures belong together, and browsers keep both for days. A changed model gets new names for all of its files.
- The iPhone of the simulator compares no depths (`sampler2DShadow` always answers 0), so every piece lay in the dark there. The script draws one point with a shadow map first and leaves the still pictures where the answer is wrong.
- When the graphics process of the browser dies, a canvas gets its card back and still shows nothing until its size is set anew (`canvas.width = canvas.width`). `Browser.crashGpuProcess` plays it; `WEBGL_lose_context` does not show the fault.
- Mistake: three still pictures were taken while the boat rocked, and the test let them pass, because its limit was ten times what a right picture gives and it looked at the change only out of sight. Rule: a still picture is taken at rest. A limit stands close to the measured value, for the mean and for the worst field. The test plays the change where a visitor would see it. Then break the script on purpose and see the test fail.
- "Nothing is loaded" was checked before the script had come that would have loaded it, so the check could not fail. Wait for something that comes later in every case, then a while longer.
- `fetch()` asks with high priority, pictures of the page with low: on a slow line the models came before the covers of the books that the visitor was waiting for. `priority: 'low'` helps only where every file has a line of its own; where all files share one (HTTP/2), the server decides. So wait until the covers in the window are there (`image.complete`) and only then ask for a model. The test holds one cover back and counts the models that are asked for.
- `image.decode()` does not spare the page the work: for a texture without multiplied opacity Chromium unpacks the picture again, on the main thread. `createImageBitmap()` with `premultiplyAlpha: 'none'` and `colorSpaceConversion: 'none'` does it beside the page. Safari takes these options and loses the colour under clear points all the same, which makes dark edges round needles; it keeps the old way. Compare the bytes that arrive on the card, in every engine.
- A shadow map that also covers an invisible floor of 60 cm has a sixth of its points left for the thing itself. Every model says how far it reaches, and the sun looks at nothing else.
- `::before` is not allowed inside `:is()`. The browser leaves that part out without a word, and the wooden tops were printed. Write `:is(.a, .b)::before`, and ask the browser for the computed style.
- With less motion `styles.css` gives everything a transition of a hundredth of a millisecond. Whatever changes its size keeps the old one until the next frame. A test that measures right after a change of the window ends these transitions first (`getAnimations({ subtree: true })`).
- A piece that turns under a finger lets go as soon as a second finger comes: that is how somebody enlarges the page.
- Mistake: whoever made the models was told that a piece turns by .45 to each side, and left out what nobody sees up to there. Under a finger the page turned it by .62: the stem of the rose ended in the air beside the flower, and the page shone through the desk where its sheet stands off. Rule: the model says in its own file how far it may be turned (`most`), and the page never turns it further. Look at every piece at its widest turn. Such places can also be calculated from the finished file: turn it, fill its outline, and list the closed places with nothing in them.
- A finger that turns something is followed in steps, not from where it began. Counted from the beginning, a piece that stood at its limit gave no answer to a finger that came back until the whole way beyond the limit was undone. And a browser says only after some points that a finger moves: go on from there, or the piece jumps after it.
- Somebody touches a thing and sees nothing: a movement of four points on a phone was there for every test and for no eye. Say in the test how far it has to go, in centimetres of the thing.
- What was asked for before the card was lost may come, or fail, after the new one is there. Whoever waits for a file keeps a token and compares it before touching anything.
- `failIfMajorPerformanceCaveat: true` does not refuse a card that is only software in every browser: a plain Chromium of Playwright gave SwiftShader without a word, and each picture held the page up for seconds. Look at the name of the renderer too, as every other scene of the site does. A test of another file had found it, by running out of time.
- A test that waits for an event puts its ear on first, in a step of its own, and only then sets off what it waits for. On a busy computer the graphics process was gone before the page had begun to listen.
- Mistake: every test had both files, the script and its stylesheet. Without the stylesheet the box of a piece took its height from the canvas in it, and the canvas its height from the box: the page grew without end. Rule: a script that measures a box asks first whether its stylesheet is there. The test takes the stylesheet away.
- Whoever waits (for the covers, for a file) asks after every pause whether anybody still wants it. An `IntersectionObserver` answers later than the page scrolls: a timer that woke first loaded the model of a shelf that was long gone. Before something large is loaded, ask the place itself (`getBoundingClientRect()`), and ask for its width too: what is hidden answers with zeros, and zeros lie in the window.
- A finger that rests on a piece asks for no pictures. The test holds the finger still and counts the frames.
- A link to a shelf leads to its name and its books. In a window 320 points high the piece above them filled it, and the name stood below. Try every anchor in a phone that lies on its side, and once more while a search hides what the distance was made for.
- A test of a file that is missing waits for the refusal itself. With a fixed pause it passed before anybody had asked for the file.
- Two questions of a test are two moments. "Is it alive?" and "Is its still picture there?" were asked one after the other, the piece came back in between, and the test fell once in 26 runs. Ask for both in one step inside the page, and there for every frame: that also finds what a look every quarter of a second would miss.
- What is painted as a surface hides what stands behind it. The stem of the rose ended at the water and began again below its front edge; on a phone it looked cut through. In the glass, the eye sees it through the water: this is now a part of the model. Look at such a place from the distance and at the size of the visitor, and ask somebody who has not made it.
