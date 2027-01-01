# Marsharbel engineering rules

Read this file before touching the repo. It is the standing rulebook for every agent and contributor. **Update it whenever a new hard rule or lesson lands** - an unrecorded lesson will be re-learned the expensive way.

**Every agent must read [`docs/LESSONS.md`](docs/LESSONS.md) before working, and must append new mistakes and corrections to it.** That file is the shared rules and mistakes log. Its source of truth is the vault (`jnrahme/joey-projects-vault`, `Projects/Marsharbel/LESSONS.md`). This engineering rulebook does not replace it.

## The golden rule: rendered review before done (Joey, 2026-09-27)

Nothing merges, deploys, or is reported done without a real rendered review: open the affected pages in a browser and visually inspect them on desktop AND phone. CI green is a precondition, never the gate. HTTP 200 and test-only verification proved insufficient - a hub once shipped unstyled while returning 200.

- Verify the actual viewport (`innerWidth`) before trusting a screenshot; browser tooling can pin a stale viewport.
- No browser available = the work waits. It does not ship.

## Git flow

- Never push directly to `stage` or `main`. Branch off the latest `stage`, open a PR, run the full QA gate, merge only when everything is green.
- `stage` IS production. Merging to `stage` publishes marsharbel.com.
- Verify live after every merge (byte-verify + rendered check). If anything broke, roll back and report - never hot-patch live files outside the merge flow.
- Keep the working tree clean: never `git add -A` unscoped in a worktree that carries a `node_modules` symlink (`git add -A -- ':!node_modules'`).

## Deployment (Hostinger)

- Production is served by Hostinger. Deploy web-only files via the established TUS upload flow; never wholesale overwrite or delete.
- Exclude `docs/`, `scripts/`, `tests/`, `templates/`, `.github/`, package files, README and `*.md`. INCLUDE changed `locales/*.json` - they are fetched at runtime.
- Throttle manual uploads. After deploy: CDN purge, byte-verify immediately, again after ~90s, and twice more at ~15-minute intervals - edge caches lie in both directions.
- After every merge, wait for the git-integration sync to conclude before TUS-deploying, or the deploy races it.
- Never upload Arabic woff2 fonts to git-tracked paths; the git-integration sync shadows them in some regions. Arabic webfonts live at TUS-only `-v3` filenames. `international.css` pages use system Arabic fonts by design - `document.fonts` empty there is expected, not a bug.

### What the server and the delivery network say (measured 2026-12-27)

- `.html` and `.json` pass through to the server: `no-cache` there costs a `304`. `.css` and `.js` are taken for static files: with `no-cache` the network sends them whole every time, and with a lifetime it keeps them longer than the header allows (`max-age=300` was still served after twelve minutes). So never give css or js a lifetime while their addresses do not change with their content. `service-worker.js` asks for their version with `HEAD` and reuses its copy only if the version is the same.
- A page that gets a successor keeps its file in git and leads on with one 301 in `.htaccess`. Add it to `RETIRED_PAGES` in `scripts/qa/check_seo.py`: then no link and no sitemap entry may lead to it.
- Notes and settings of the project (`*.md`, `*.cjs`, `package*.json`, `.git*`) answer 403. A page must not need one of them.

### Looking at the live site is not a visit

Every script that opens `https://marsharbel.com` in a browser sets the marker before the page runs, for example `context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'live check' }; })`. Google Analytics then gets the visit as internal traffic, and no growth event is sent. `analytics-init.js` treats every browser with `navigator.webdriver` the same way, as a net for scripts that forget the marker. A browser that a person steers by hand is not caught: use the marker there too, or a window that blocks `googletagmanager.com`.

## Required verification (merge gate)

Run the full gate before merging, in this order, and inspect the results:

1. `python3 scripts/build-international.py --check` - generated international files fresh (build first with `npm run i18n:build` when catalogs/templates changed).
   When a generated Arabic page changes, run the build again with that page on disk before checking. Its entry in `same-page-manifest.js` uses the previous file during the first pass. Build the search index last.
2. `python3 scripts/qa/check_seo.py` - indexability, metadata, links, reciprocal hreflang.
3. `python3 scripts/qa/check_i18n_policy.py` - hardcoded-wording policy (rebuild `locales/legacy-text-baseline.json` via its snapshot function when legacy wording legitimately changed).
4. `node scripts/sync-navigation.mjs --check` - navigation parity (edit nav ONLY in `partials/primary-navigation.html` + `templates/mirrors/*.html`, then sync in write mode).
5. From `scripts/qa`: `python3 -m unittest test_seo test_prayer_mirror test_i18n`.
6. `bash scripts/qa/dead_code_check.sh` - new pages need real inbound links.
7. `bash scripts/qa/run_full_qa.sh` and `npx playwright test` for behavioral/browser scope when the change warrants it.
8. Run `python3 scripts/sitemap_lastmod.py` after `i18n:build` when pages changed.
9. New pages must also be registered in `scripts/apply_seo_tags.py`.

Re-run the FULL gate after any edit, in gate order. Do not claim perfect SEO, guaranteed rankings, or worldwide field performance from structural tests alone.

The push hook executes each Python test file directly. Keep the guarded `unittest.main()` call last in every test module, including when splitting a suite across releases. Check both direct execution and test discovery.

When running the full QA suite and the pre-push hook on the same commit, run them in separate clean worktrees or one after the other. The citation check deliberately changes a tracked history file for one test before restoring it. A concurrent reader can fail on those temporary bytes.

Never run the tests with `GIT_DIR` or `GIT_WORK_TREE` set, or in a copy whose git folder uses the shared store. Some tests make a repository and name its author; in such a copy they write both into the `.git/config` of every checkout. `scripts/qa/run_test_files.sh` takes these variables away.

For a sealed English page, check the original fingerprint through the same restoration steps as the production reader. Test the exact permitted change independently and reject altered or duplicate tags. Keep the reviewed fingerprint intact.

## Embedded-player focus and header menus

Remote player interstitials may focus a cross-origin iframe during load. When header interaction reclaims focus, verify `document.hasFocus()` and real Escape delivery, not only `activeElement`: focusing during the frame blur event can change the latter without moving keyboard events back. Keep player focus usable after leaving the header, and cover both initial and late frame focus in the navigation regression suite.

## Secrets

No passwords, tokens, keys, or credentials in the repo - ever. The repo is public. Do not commit personal analytics exports or local artifacts either.

## Content rules (Joey, standing)

- Real photos from referenced sources, with rights recorded. Never generated or animated images on content pages. (Storybook art is the one exception: painterly illustration.)
- Pictures on every page, no exceptions.
- Whole news/story cards clickable to their article.
- "Letters", never "testimonials".
- Journalist-quality pages: images, videos, links, references.
- Original content only - nothing copied from competitors, no thin or AI-looking pages.
- Translations mirror the English page exactly; only the text changes.
- **Every prayer and every Bible verse comes from a Catholic or Maronite source, and the page names it** (Joey, 2026-12-31: "this is 100% crucial"). A prayer: a Maronite source first, then another Catholic one, then our best judgment, and a prayer of our own says so. A verse stands only as a Catholic Bible of that language prints it, never in our own translation. The Bible of each language, and the prints that only look Catholic, stand in [`docs/catholic-sources.md`](docs/catholic-sources.md). Compare the words with the page of the book, not with its label.

## Living scenes (Joey, 2026-12-29)

Joey wants every prayer page and nearly every other page beautifully animated, and the pictures real enough to be photographs. This replaces the older line that prayer pages stand still and that no generated picture stands on a page: scenes *behind* the words may be generated, documentary pictures *in* the pages may not.

- The contract is `docs/specs/vigil-visual-revamp.md`, Parts 6 and 7: which page opens with what is decided by the stylesheet (`--room`, `--sky`), the script only adds light.
- A scene must read the saved motion preference before its first frame. Check a page where navigation loads before translation with the translation script delayed.
- Saint Charbel was a real man: he is always painted, never shown in a picture that could pass for a photograph. Unknown monks are seen from behind. The page says that the mountain of caves is a scene of a personal dream. Generated scenes are listed in `docs/seo/photo-rights-registry.md`.
- The opening is complete before the first paint, without scripts, without a graphics card, with Save-Data and with less motion. When the scene comes, no word moves. A prayer page has its still picture from the start, and the server names it early (`.htaccess`). The skies start with their colors only: a photograph as large as the window becomes the largest paint of every page and is waited for by everybody, also by Google's test, which has no graphics card.
- Where the stylesheet and a script place the same picture (the lamp in the first window of a laptop), both reckon the same way. Change both, and compare the still and the living picture side by side.
- After the code is right, let somebody who has not built it look at pictures of every size (Gemini through Antigravity). Four reviews of the code had not said that the glass cut across the one who prays and that the lamp stood below the first window.
- Words stand on their own dark or light ground that belongs to them, above the moving picture. Measure every letter with `tests/helpers/letters.js`, in letters of 100 and 200 percent, while the scene moves.
- One `stop()` ends a scene and gives everything back: lost card, forced colors, Save-Data. Frames only while the scene is in view, the tab is shown and the menu is closed.
- Look at every scene in Chromium on a real card, in Firefox and in WebKit. All three have drawn something else than the others.

## Fact-checking

Re-derive factual claims from primary sources before shipping (Holy See, whc.unesco.org, etc.). Do not ship claims from memory or from competitor sites.

## Storybook standards

- Scripts sourced from primary sources. No miracle promises; reported experiences framed as reported; composite scenes flagged as composite.
- Consistent painterly illustration with correct age and clothing progression for the period.
- Narration: Kokoro `am_michael` at 0.94 speed with sentence-end rests.
- Every storybook ends with a "Points of reflection" outro: 3-5 concrete points tying the saint's choices to God's teaching plus an invitation for the listener's own life. Required for every new book; being retrofitted to the three live ones (Joey, 2026-09-27).
- Checkpoint production work to an origin branch at every milestone. Work must never exist only in scratch - a full book's WIP was lost to a workspace wipe on 2026-09-27.

## Storybook visual and navigation standard (Joey, 2026-09-27)

The `/stories` shelf and every storybook reader should be easy for a child to navigate and feel warm and happy to look at. Keep large illustrated shelf cards, clear whole-card click targets, a direct return route to the shelf, visible next/previous controls and generous readable story text. Use the shared `storybook-joy.css` on each new book, with `is-story-page` on its body. Keep one shared player; do not add a parallel control. After changes, inspect desktop and phone pixels and exercise card, page-turn and return interactions. Keep each painting whole inside its frame and let the original shelf link navigate immediately, including during a cover turn.

Since 2026-12-30 the shelf is a wooden case with real books. `content/covers.json` holds the binding of each book (colour of the cloth, of the gold, material); the shelf and the reader show the same cover, three to four, and the build stops when a book has none. The books come right after the title; words for grown-ups stand below the first shelf or later. A book opens with the scroll, in both directions, and under a finger that rests; a finger that scrolls opens nothing. Nothing on the shelf runs by a clock except the birds, once, and what stands on the wooden tops: a cedar with an oil lamp, a fishing boat, an inkwell, a rose in a glass (`shelf-pieces.js`, models in `media/shelf/pieces/`, which piece stands where in `content/covers.json`). Each of them does its one small thing once when it first comes to the middle of the window, and again under every finger; afterwards only a lit flame goes on, while it is in view. They have no words, no links and no place in the order of the keyboard. Without a graphics card, and wherever nothing may move, their still pictures stand there; those are taken from the same script (never drawn by hand), so the change from one to the other is not seen. A changed model gets new names for all of its files: browsers and the delivery network keep them for days, and an old picture of its colours on a new model looks broken.

## Localization and mirrors

All user-facing wording lives under `locales/<language>/` with stable message IDs (see the mandatory localization rule below). For mirrored pages (locale versions of English pages):

- Mirror via locale catalogs and templates; translations mirror the English page exactly.
- Reciprocal hreflang across all language versions, locale routing (`locale-routes.js`), registry (`locales/registry.json`) and sitemap registration.
- Mirror templates need the `Generated by npm run i18n:build` marker or nav sync fights the builder parity test.

## Mandatory rule: reuse existing controls and preserve user flows

Before adding or changing a UI control, inspect the current page in the browser and search the shared HTML, JavaScript and styles for an existing implementation. Identify which component owns the behavior, then extend that component. Do not introduce a second control for the same purpose unless Joey explicitly requests it.

- Marsharbel already has a top language selector: `#sc-language-select`, created by `translate.js` and placed in the navigation. It is the single language control on existing app pages. Do not add footer language lists, in-content language menus or another translation widget to those pages.
- Connect localization and catalog improvements through the existing control. SEO work does not authorize new visible menus or a redesign. Keep canonical URLs, hreflang, sitemap and translated content separate from decisions about visible controls.
- Standalone translated guides may have one header language control because they do not load the app selector. Never render both controls on the same page. If the app header is reused there later, remove the standalone control.
- Preserve the user's current task, navigation and available functionality. Do not substitute a different experience merely because it uses the same language or topic; explain material flow changes and obtain the user's direction before expanding the scope.
- Add a regression check when correcting a duplicate control. Verify one selector, language switching and mobile layout on affected pages; inspect the actual UI, not just generated HTML.
- Update or remove superseded tests, generated output and styles so a rebuild cannot restore the rejected UI. Do not claim a Markdown rule alone guarantees that a mistake cannot recur.

This rule records Joey's correction on 22 September 2026: the app already had translation at the top, and the additional menus were unwanted.

## Mandatory localization rule

All new or changed user-facing wording MUST live under `locales/<language>/`, addressed by a stable, descriptive message ID. This includes headings, paragraphs, buttons, errors, loading/empty states, navigation, accessible labels, image descriptions, and search/social metadata. Do not embed translations in HTML templates, JavaScript conditionals, CSS generated content, or positional arrays. Do not assemble sentences from translated fragments.

- `locales/registry.json` is the source of truth for supported languages, native names, directions, topic order, source URLs and routes.
- `locales/<code>/common.json` holds shared messages such as `navigation.chooseLanguage`.
- `locales/<code>/pages.json` holds topic messages and sections keyed by semantic IDs such as `prayers.sections.daily.body`.
- Maintain all keys and named placeholders across English, Arabic, French, Spanish, Portuguese, Italian, German and Polish. Published pages must never silently fall back to English or machine translation to conceal missing catalog text.
- Add a language by editing the registry and adding complete catalogs. Do not add language-specific branches to renderers. Keep URL slugs stable once published.
- Catalog values are plain text. Escape them at the rendering boundary. Layout and links belong in templates/renderers. Never inject catalog text with `innerHTML`.
- Edit generated pages only through their catalogs and templates, then run `npm run i18n:build`. Managed navigation blocks, routes, canonical URLs, hreflang and sitemap entries are generated together.
- Use the page's declared language/direction. Keep native language labels and accessible links that preserve the current topic. Never force a country or language redirect based on IP.
- Existing legacy interactive pages are an explicit migration backlog. `locales/legacy-text-baseline.json` freezes their pre-existing wording; it is not permission to add more hardcoded strings. When changing a legacy feature's wording, migrate its affected messages to catalogs and render them through a keyed integration. Do not expand or regenerate the baseline merely to silence a failure. The JS detector is heuristic; review all UI strings, including single-word and dynamic messages, manually as well.
- Do not replace actual translated content with English copied into every locale. Validate language meaning as well as structural parity. Keep the independent status of this site clear and distinguish original devotions from traditional or official texts.

## Coding practices

Keep content, rendering, route configuration and tests separate. Prefer small functions with explicit inputs and no import-time writes. Use standard libraries and pinned dependencies where possible. Validate at boundaries, fail with actionable errors, preserve existing behavior and URLs, and test failure cases rather than only the happy path. Do not add frameworks, dependencies or abstractions without a concrete need.

For a nested page in `src/pages`, resolve shared fragment links at the page's depth before substituting page content. Keep page-local URLs and the navigation renderer's prefixes intact. Check the fragment inventory and exact served paths with `python3 scripts/qa/test_head_fragments.py`.

## SEO ops on ship

- Submit changed URLs to IndexNow (`scripts/submit-indexnow.py`).
- Refresh sitemap lastmod (`scripts/sitemap_lastmod.py`).
- Log the change in `docs/seo/bot-log/`.

## Editorial review

Research authoritative sources and use best judgment. Under the release decision in PR #1400, a native reader of each language must approve new Arabic and German wording before publication. Joey reaffirmed this for Letters on 28 December 2026, including instructions, verification, errors and confirmation messages. Record the wording reviewed and the reader’s decision. Automated checks do not count as native review. Privacy fixes using existing published wording may ship separately. Other languages have no general external review requirement. Do not claim a review took place without evidence.

## SmartAssist

When available, call `rag_search` before project-specific code, test, Git or architecture decisions. Use `apply_feedback_protocol` to persist user corrections and reusable rules. If SmartAssist is unconfigured, preserve the rule here and continue; do not install or configure it without a task reason.

## QA parser reproducibility (2026-11-10)

Install Python QA dependencies with `pip install -r scripts/qa/requirements.txt`,
not unbounded `pip install beautifulsoup4`. SoupSieve 4.0 changed document-wide
selectors to stop at inert `<template>` boundaries. Current generators and
immutable historical citation validators require the reviewed 2.10 behavior.
Keep their source and evidence unchanged. Dependency upgrades need explicit
compatibility tests, including the historical chain and current saint bindings.

## Checking catalog coverage across releases

Use the actual PR base when checking added pages. Match each English binding against the same pinned source as the renderer. Verify generated controls, picture text and metadata against their own templates and catalogs before removing them from that comparison. Test changes in both the served page and its source so a clean rebuild cannot conceal unkeyed text.

Check Russian pages against their declared language, canonical URL and registered renderer. The sponsor renderer owns `/ru/sponsors` through `sponsorRoutes`. Run the complete sponsor catalog and homepage check even if only the Russian page is added.

For the one promotion from `main` at `93de999b`, Joey approved only the 16 verified URLs that were already published before the October 7 rule. Check their history and reviewed files against `3334e907`. Changed text, changed sources, deleted and reused URLs and new pages must pass the full catalog rule. Retain the encyclopedia's Arabic checks. This approval grants no translation or publication rights.

Read added URLs from NUL-delimited Git output with rename detection off. Quoted or accented filenames must receive the same catalog checks.

## Public /store (hidden 2026-11-11, public 2026-12-24)

`/store` is an indexable English page: `index,follow`, one canonical
(`https://marsharbel.com/store`), one `sitemap.xml` entry and one `Store` link
at the end of `partials/primary-navigation.html`. `/store/` and `/store.html`
301 to `/store`. It serves the Shopify Headless catalog from `store.html` +
`/store.js` with the public Storefront token named `STOREFRONT_PUBLIC_TOKEN`.
Fail closed on Admin or private secrets (`shpat_`, `shpca_`, `shpss_`, `sk_`,
`/admin/api/`). Checkout uses `cart.checkoutUrl` via navigation, never a
cross-origin form. Run `npm run test:hidden-store` (the name predates the
launch). Keep `SHOP_LINK_ENABLED` off: it governs the separate legacy shop link.

The store is English-only. Translated pages do not link to it, and only
`locales/en/store-copy.json` exists. `scripts/i18n/store_nav.py` removes exactly
the shared-nav Store line before reviewed master pins are compared, so those
pins and catalogs stay unchanged. Do not re-pin reviewed pages for this link.

Since 2026-12-26 the store is three rooms and one grid. `store.html` is complete
without scripts and without WebGL2: `store3d.js` only brings the rooms and the
pieces to life, from the files in `media/store/` (`rooms.json`, `products.json`,
`things.json`). A product that Shopify adds later appears by itself, with Shopify's
own photograph, until it has its own pictures there. Everything the shop shows is
true: exact print, true size, no invented reviews, no countdowns, no devotional
object as decoration that people could think is for sale. Prices, sizes and stock
come live from Shopify; never write them into the page. Never print Shopify's policy
or product HTML: it holds a private address. Link to it instead.
- Check the product’s own `onlineStoreUrl` before showing a Shopify link from the live catalog. A product can sell on our site while its Shopify Online Store page is unpublished. Match the shop and handle, append only the selected, available variant’s ID, and clear the link when a choice becomes unavailable. Keep the approved fit and material details on our site.
- At checkout, wait for any catalog request already in progress, then start a new one. Confirm the product is on sale and the selected variant is available. Match its ID, SKU, options, currency and price in the catalog, the saved tote and a new Shopify cart read. Stop on disagreement or a failed read. Keep the tote available for correction and retry.
- The tote belongs to the visitor (`store-tote.js`, which knows neither the page nor the shop). Every single piece lies in his browser by itself (`storePiece:…`), exactly as he saw it when he chose or confirmed it, and only two things change those facts: choosing a piece and the button "I've checked my tote". Whatever the shop says otherwise is shown and locks the checkout. Never keep one number or one list for the whole tote: two windows would write over each other. Never read a cart back from the shop, never keep one, never change one: every press asks for a new cart of just these lines (`cartCreate`) and compares it line by line. Each checkout is noted by itself with its pieces (`storeOrder:…`); when it is paid, just those pieces go and never come back, and the last question before leaving is whether one of them was paid meanwhile. `storeTote` is only a copy, written from what is stored and never read as the tote. Only a plain `null` from the shop means that a cart is gone, and only the cart's own number that it is still there; any other answer changes nothing and sells nothing. A checkout is opened only at the new cart's own address (`<shop>/cart/c/<number of the cart>`, checked with the real shop on 2026-12-29). Closing the tote agrees to nothing either. What the shop once said otherwise about a piece (sold out, another price, other options) asks until he has looked, in every window and also when it is as before again. So do the pieces of a checkout that is more than a week old without an answer, and an Undo whose checkout was forgotten meanwhile: nobody knows any more whether they were paid.
- Until March 2027 a visitor may still have the store open as it was before 2026-12-29 (one list, one cart). `store-tote.js` speaks its language: `storeTote`, `cartId`, `storeToteWaits`, `storeCheckout`. What he adds there comes in and asks, what he pays there is taken out here, and what he pays here is not sold there. What asks here stands in `storeTote` with a `!` before its number: the old window shows it, the menu of every page counts it, and the shop refuses it (checked with the real shop on 2026-12-29) until he has looked here and the shop has said the same once more (`held`): his look in one window may have been at an old price. `tests/fixtures/store-before-2026-12-29.js` is that script as it was served; the tests open it beside the new one. When it goes, `meet`, those three keys, the fixture and its tests go together. `tests/store-tote.spec.js` holds the safeguards and `tests/helpers/tote-world.js` plays stories by chance; after a change let some thousand of them run, and take a safeguard out once before you trust its test.
- Edit the tote logic in `scripts/store-tote.src.js`, then run `npm run build:store-tote`. Keep the browser file within the existing 5.25 KiB gzip limit and give both store scripts the same new version on all three pages. Run `npm run test:hidden-store` and the store browser tests. Exercise checkout in an older tab with a newer choice still in the other tab. Deliver storage changes together, separately and after a page opens between writes. Check the remaining quantity and whether checkout still asks for review. When browser storage fills during checkout, open the published and new scripts in both orders. Verify that shared changes stop, both tabs keep the warning and the visitor can confirm the pieces once space returns. When retrying a local change, check that another tab has not removed or changed the piece before the storage event arrives.
- After changing how the cart script is built, run `node --test scripts/tests/legal_pages.test.mjs`. Verify the download matches its source and the privacy check can account for every storage name in both files. Check exact names in storage helper calls before minification.
- Check the cart size with the zlib version used by CI as well as the local one. Identical JavaScript can compress to different sizes even on the same Node release.
- After a checkout handoff, clear site data in the same document and start another order. A local clear sends no storage event to the tab that cleared it. Verify that new choices stay ready across repeated reads. Separately test partial removal of an unpaid order’s keys while the order record remains.
- Keep the Dec 29 and Dec 30 cart fixtures while older tabs can still share a tote. Test payment and a later removal in both tab orders, including the three-second boundary. Identify the checkout by its saved pieces. Elapsed time cannot establish that a removal belongs to it.
- Test a new choice of the same size while an earlier checkout awaits confirmation. The old tab’s quantity buttons keep the original row stamp. Preserve new increments, require review and make sure Undo alone cannot resell a paid piece.
- When an older tab can restore a paid quantity over a new choice, keep the increase unavailable to that tab until the shopper reviews the cart and the store confirms the price. Exercise Undo with the same size at both its original position and an earlier position in the list.
- Repeat the older-tab Undo test after payment settles and after a quantity decrease. Review must cover a restored hidden piece as well as a new one. A numeric stamp records the original row position, even if another tab moves the size earlier in the list.
- One cart: the tote at the end of the site's line on every page (`nav.js`, between `menu:start` and `menu:end`). It reads `storeTote` from this browser and leads to `/store#bag`. `store.js` tells it every change with the event `store-tote`. In the store that line stays in the window, and the names of the rooms leave on the way down. Never add a second cart that takes turns with the first.
- Keep the clothing studies in `#clothing` and `#kids` separate from the live apparel rail and the cart. Use the exact garment, design and side for each view. Match front, model and back to the same Printful product. A jogger’s printed color can differ from its unprinted base. Match the two leg panels and stitch color before using its photos. The baby and toddler collection uses the five family designs and two printed medals. Keep It Is Finished adult-only.
- Color and size belong to one variant. If that combination is missing, unavailable or has no matching picture, keep the visitor’s choice visible. Never substitute a neighboring color, size or photo. Each sellable variant must have a unique, nonblank SKU. Preserve it when restoring the tote and compare it with the latest cart and the catalog before checkout. Read the cart again, clear zero-quantity lines, and require review when the items, availability, currency or total change. Check the color in the hosted checkout as well as on the site. Never place a test order.

### One page for each piece of the rooms

- `/store/<Shopify handle>` is made by `scripts/lib/store-products.mjs` from `src/pages/store-product.tpl` and the `.line` entries of `src/pages/store.html`. Never edit `store/*.html` by hand. A piece without our own words and two pictures gets no page. Every page also needs its line in `sitemap.xml`.
- The page is complete without scripts. `store-product.js` adds price, sizes, stock and the Product data for search engines, all from one answer of the shop, so they always agree. If the shop does not answer there is no Product data.
- These pages have no cart of their own: the button leads to `/store#<handle>`. Endpoint, version and public token must equal those in `store.js`; `test_hidden_store.py` compares them.
- In the store a plain press opens the piece in place. The link itself leads to the page, so search engines and new tabs find it.
- Do not give these pages the class `store-page`: `nav.js` would then point the tote at a dialog that is not there.

## Personal links and offline storage

Feedback includes only the HTTPS site origin and page path. Discard query strings and fragments from both the referring address and an explicit page link. Omit an invalid or oversized source so it cannot block a valid message.

Keep personal links out of analytics and the service worker cache. Test the page address and referring page with synthetic query and fragment parameters. Include a private address nested inside a feedback source. Inspect complete stored URLs with Cache.keys(). Verify that worker activation removes previously stored private routes, leaves public reading available offline and leaves unrelated caches alone. Honor no-store responses on navigation and background requests.

When fixing scripts that used to send private addresses, check a previously installed worker and a connection failure during script loading. Give updated form scripts distinct URLs and prevent older, unverified copies from running offline.

Keep the daily prayer result page on a no-referrer policy. Test with a simulated personal link and verify that no analytics tag starts, no outgoing request carries the address and no subscription change is made on page load.

## Verification on small screens

Use the shared verification client on all three public forms. Measure the available space before rendering a challenge. Test a 320 px viewport, rotation and a completed verification with both left-to-right and right-to-left layouts. Keep a successful check when the screen narrows.

## Art gallery

Keep the photographs and historic portraits at `/art/lebanese-saints` separate from contemporary works on `/art`. Archive records and new studies are for viewing only, with no product handle, print variants or tote. Website display permission does not establish print rights. Distinguish Saint Charbel’s devotional portrait from the group photograph taken at Annaya in 1950.

Keep each gallery’s head, body and image list on its own canonical route. Generate named fragments before comparing all HTML with the production page builder and the candidate builder with the legacy shop link disabled. Check the home link and the font paths from nested galleries.

In the art walk, scroll follows the selected wall until the visitor faces ahead or exits. Keep the same filtered wall order in the viewer, including after Back, Forward and a cold reload. Test returning through the link between galleries. Raw scroll offsets alone are unreliable because WebGL can start after the browser has already restored the page.

Keep the previous and next arrows free of thumbnail pictures in both the walk and the viewer. Check short scrolls, horizontal trackpad swipes and a change of direction. The title of the adjacent picture belongs in each arrow’s accessible name.

Check the walk and the print viewer at 200% text on a 320 × 480 screen. A wall change must bring the picture back into view. Reserve space for a wrapped size caption so the artwork, arrows and close button stay separate.

Check the pixels on both walls at 320 × 480 with default text too. A correct caption and a visible canvas can still show bare floor. Keep the camera inside the room and frame a selected portrait above its caption with the projection matrix used for both rendering and picking.

When changing gallery gestures, check a real touch sequence in the browser. Wait for the camera to settle on the named work before testing a tap. The caption updates at the start of the turn, and a software renderer may need more frames. Opening the picture on pointer release can send the following click to the dialog backdrop and close it immediately.

## Prayer candles

A candle address is printed on glass. Never retire, rename or reassign it. Keep the address pinned in the candle test before printing. Only approved live records may produce served files. Draft previews go to the system temporary directory. Candle prayers stay unlisted and noindex even after approval.

## Private letter drafts

Set `autocomplete="off"` in the generated HTML on both Letters forms, the homepage draft and the display name. No field may opt back in. Restore the tab's draft before accepting text or a language choice. Check Back and reload with scripts delayed in Chromium, Firefox and WebKit. Use an intercepted endpoint and fictional drafts. Verify that sent letters, identity and old consent stay cleared while new edits survive.

Test Back and Forward during submission with both acceptance and rejection. Clear personal fields and consent even while waiting for a reply. A receipt may clear only the draft that was current when the request started. Check denied storage and a full storage quota separately.

The shared Letters editor owns history restoration. Test it with each secondary script unavailable and with an older worker installed. Give changed clients fresh script addresses and check that offline fallbacks cannot load a version that erased unsent work.

Keep the Letters, feedback and daily prayer intake forms and paused account page out of account storage. Exercise the real browser client with synthetic verification widgets. Confirm the account and moderation clients still start where needed.

Inspect each selected feedback category at 320 pixels in Chromium, WebKit and Firefox. A native field can clip text even when its scroll dimensions fit. Keep the labels readable without truncation and run the design parity test before starting a long release check.

When testing feedback sources, distinguish the referrer the browser actually supplied from the full address entered in the test. Exercise a full source link independently. Neither path may carry search terms or fragments into the submission.

## Site notices and QA coverage

The owner approves the text of the privacy notice, terms and accessibility statement before publication. Check the approved copy against the generated pages. Keep the privacy notice consistent with the code that handles drafts, analytics and browser storage.

Check whether a feature is enabled before describing when a third-party check starts. Keep the account sign-in condition consistent in the spam check and the provider list.

When approved wording moves between a heading and its introduction, update the browser checks for both. Verify the words are present before measuring line breaks and separation from the photograph.

When extending a command in `scripts/qa/run_full_qa.sh`, update the corresponding command in `scripts/qa/shard-manifest.tsv` and run `python3 scripts/qa/test_shard_manifest.py`. Keep measured weights and assignments intact for a command-only update.

## Prayer library mountain

Give each complete prayer card and each novena day its own Amen. The litany and chaplet each have one ending. Test a real cached Back after a small scroll, both with and without an Amen, and a second tab finishing a prayer while someone reads lower down. Opening the library alone must keep the ring empty.

Test a stylesheet that takes effect after the load event. Keep the full blessing while assets continue arriving. Verify the still portrait and verse after eight seconds without progress while the ring is in view. Hold a finger down as the verse appears and check that release preserves the announcement's position, the verse and the replay control.

Keep all twelve cave links, their painted doorways and the text of the verse usable without WebGL or script. The painted figure waits for a completed prayer. Count keyboard stops at each layout and tap the projected doorways on both sides of a rotation, including Firefox. Test a cave press interrupted by a lost context, a preference change and an offscreen pause. Check both sides of the picture breakpoint with a late response and with a failed one.

Check the position of every name between pointer down and release, then verify the destination. Double the type after load with reduced motion. Repeat a return from Amen with the mountain stylesheet, detailed photograph and rim each missing in turn. The twelve links must remain reachable and the finished prayer must still reveal the painted figure.

Turn the device with a missing photograph or rim both during the blessing and after it ends. Check the well across local midnight with drawing suspended and with a replacement image still pending. The invitation must never share the screen with yesterday's painted figure. Hold back Share without the mountain stylesheet and verify that a press still opens the intended prayer at both text sizes.

At 320 px with doubled letters, check the first layout and then scroll down and back up. The floating menu must settle without resize errors, including when the Novena button has room only for the flame.

## Gallery files and navigation

On the gallery, check each filename in Image Sources against the full-size link in the same position. A smaller thumbnail may use its own file. Keep source links and permissions separate from filename changes.

Test shared gallery links with a fresh document on Back, a reload and Forward. On close, verify keyboard focus and visibility of the original card. At 200% text on a narrow screen, check the photograph, every control and keyboard access to the end of a long caption in both directions of text.

Record permission for specific gallery copies against the files actually displayed, including any separate thumbnails. Recheck the permission record when a copy changes.

For nested dialogs, test Tab, arrows and Escape with the site search open above the original dialog. Only the active dialog handles keys. Check Back and Forward while both are open.

Keep gallery photo IDs available even when the page has no translated sharing controls. Check a press and release on another photo immediately after following a shared link in each language.
