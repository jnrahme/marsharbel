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
- Scripture must be a standard translation, checked word for word: cite **1 Peter 1:18-19** (not 1:19 alone); Iron Sharpens Iron uses a standard rendering (for example NIV/NASB/NABRE "one person sharpens another"), not The Message's "one friend sharpens another"; **WITH HIS STRIPES** for the KJV Isaiah 53:5 design (20 Nov 2026 audit and Joey's "fix all of them").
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
