# marsharbel.com

A static Catholic devotional website dedicated to Saint Charbel Makhlouf: his
history, miracles, prayers and novenas, Rosary guidance, testimonies, and
visitor information for Annaya.

**Live site:** https://marsharbel.com

The published site is plain HTML, CSS and JavaScript with no frontend framework.
Python and Node scripts generate localized pages, feeds and CSS, which are
committed before deployment. Some repository files are build inputs or docs,
not public web files.

## Features

- **Multilingual** - eight locales (English, Arabic, German, Spanish, French,
  Italian, Polish, Portuguese) with localized routes, hreflang and a shared
  language selector. Arabic is the first priority of the international
  program; more world languages follow in ranked order.
- **Prayer library** - Saint Charbel prayers, the novena, and the monthly
  22nd-of-the-month prayer tradition.
- **Interactive Rosary** - a visual step-by-step guide, all four mystery sets,
  and a prayer coach.
- **Saint storybooks** - illustrated read-aloud storybooks in a shared
  page-turn player with gentle voice narration on every page and a closing
  Points-of-reflection page: Saint Charbel (27 pages), Padre Pio, John Paul
  II, and Mother Teresa. Browsable at /stories.
- **Testimonies** - community and voice testimonies with a moderated
  submission and review flow.
- **PWA** - installable, with a service worker and offline shell.
- **AI-answer-engine ready (AEO)** - `/llms.txt` site briefing, explicit
  AI-crawler Allows in `robots.txt`, FAQPage schema on pages with visible
  FAQs, and Organization/WebSite/Person entity schema emitted by the SEO
  generator.

## Tech stack

- Vanilla HTML / CSS / JavaScript; no bundler, no framework
- Hostinger (Apache) for production; extensionless URLs via `.htaccess`
- Netlify for pull-request previews
- Supabase for testimony storage and moderation
- Node 20 + Playwright for browser QA; Python for the international build
  tooling

## Architecture

- **`stage` is production.** Production deploys run through the Hostinger
  file API (TUS uploads) driven by the integrator agent: after each merge the
  changed web files are uploaded, the CDN cache is purged, and every deployed
  file is byte-verified against the repository - immediately, after 90
  seconds, and again on a 15-minute cadence. The legacy Hostinger
  git-integration still runs on pushes but is not the deploy path. `main` is
  updated only by auto-promotion from `stage`.
- **All changes land through pull requests into `stage`.** Feature branches
  are cut from `stage`; direct pushes are blocked by branch protection.
- **QA gates** (required status checks on every PR):
  - `qa` - full suite: site smoke tests, i18n policy, SEO checks, navigation
    sync, testimony security and UI checks
  - `browser-quality` - Playwright end-to-end behavior tests
  - `dead-code` - unused file and reference detection
- Branch protection on `stage` and `main`: pull requests required, checks must
  pass, force pushes and deletions disabled, secret scanning and push
  protection enabled.

- **Golden rule: rendered review before done.** Nothing is reported done
  on CI green alone - every shipped change is opened in a real browser and
  visually inspected on desktop AND phone viewports before it counts.

Run the full suite locally:

```bash
npm ci
npm run qa
```

## CI

How a pull request becomes a live deploy, which checks are required, and how
to rerun a failed Hostinger deploy: [docs/ci/README.md](docs/ci/README.md).

- [CONTRIBUTING.md](CONTRIBUTING.md) — hooks, `npm run regen`, one shard, pull request shape
- [SECURITY.md](SECURITY.md) — private vulnerability reports, and where credentials must not go
- [.github/CODEOWNERS](.github/CODEOWNERS) — requests review from @jnrahme; it does not change branch protection

Durations in the pipeline doc are measurements from 1–15 December 2026. A CI
health page (`docs/ci/metrics.md`) is coming soon. This README does not link
to it until that file is in the tree.

## 24/7 agent operations

An agent fleet works on this repository continuously under the operating
contract in [`docs/SEO-BOT-24-7-OPERATING-PLAN.md`](docs/SEO-BOT-24-7-OPERATING-PLAN.md).
Work is evidence-backed, lands through the PR flow above, and is logged in
[`docs/seo/bot-log/`](docs/seo/bot-log/).

| Lane | Focus | Output |
| --- | --- | --- |
| Integrator | QA gates, merges, post-deploy live verification, regression watch | Merge and verification reports |
| Technical SEO | Crawl health, indexing, redirects, structured data (FAQPage and TouristAttraction emitted by the SEO generator), sitemaps | Merged PRs, bot-log entries |
| Content pipeline | Evidence-backed content improvements | PRs for review |
| International | Arabic-first localization, expanding to ranked world languages | Localized pages, hreflang and sitemap updates; shared prayers mirror live in 8 locales (ar, en, fr, es, pt, it, de, pl); Arabic, French, and Spanish monastery mirrors (Arabic with self-hosted Noto Naskh/Sans webfonts); saved-locale routing to published twins |
| Storybook | Saint storybooks: narrative art, Kokoro narration, shared player, page-by-page and audio QA before merge | New books in the shared player, library cards |
| Authority / backlinks | Partnership and backlink preparation | Drafts only - nothing is sent to third parties without explicit approval |

This section is kept current with the fleet: when a lane changes or work
ships, the README is updated in the same PR or a small follow-up docs PR.

## Current state (2026-09-29)

**Live now:** 205 indexable URLs in the public sitemap across eight locales;
six saint storybooks in the shared player under the warm cream
child-friendly design standard (storybook-joy.css); Arabic, French, and Spanish
monastery mirrors; shared prayers mirrored in all 8 locales; FAQPage/Person/Organization
structured data sitewide on managed pages; `/llms.txt` and AI-crawler-friendly
`robots.txt`.

**Recent work:**

- 2026-09-29 - The international plumbing merge added crawlable locale links,
  canonicals, hreflang, `og:locale`, Google Search Console verification files,
  and a GA4 tag (#340). Those files were byte-checked and visually reviewed
  live; GA4 Realtime receipt has not been verified. The prayer-mirror QA and
  sitemap lastmod correction (#342) merged into `stage`, but its sitemap
  remains undeployed while Hostinger access is blocked.
- 2026-09-28 - Eucharistic Miracles locale mirrors, Hardini storybook,
  Padre Pio film player, Arabic pilgrimage source limits, and Miracles nav
  entry (#330, #332, #334, #338, #336).

- 2026-09-28 - Spanish monastery mirrors: keyed Spanish mirrors for the
  Qannoubine and Qozhaya monasteries (`/es/monasterio-qannoubine`,
  `/es/monasterio-qozhaya`), `es/valle-qadisha` Travel nav repointed to
  them, full hreflang wiring, 156 indexable pages at that release (#318)
- 2026-09-27 - Prayer library canonical consolidation: the legacy English
  prayer master `/saint-charbel-prayers` duplicated the `/en/prayers` guide
  body byte-for-byte and competed with it as canonical - it now 301s to
  `/en/prayers` (.htaccess, same pattern as the miracles.html/news.html
  consolidations), left the sitemap, and carries noindex as a build-only
  source for the prayer mirror generator; nav, body CTAs, locale switcher
  targets and monastery/qadisha dropdowns repointed (locale pages point at
  their own authored prayer mirrors); `/saint-charbel-novena` full
  traditional text added to `/llms.txt` (#316)
- 2026-09-27 - News outcomes: Monte Sole beatification confirmed in Bologna
  (the three martyr priests are now Blessed) and the Byblos-Annaya prayer
  walk completed (including Anthony Jarjour's five-day walk from Tyre) -
  both news cards flipped to past tense with outcome sources; feed.xml
  regenerated (#312)
- 2026-09-27 - Saint Rafqa storybook: 10 narrated pages (7:44 Kokoro audio),
  four-point Points-of-reflection outro, fifth stories shelf card, sitemap
  entry, Holy See source evidence (#307)
- 2026-09-27 - Child-friendly stories design standard: warm cream storybook
  treatment (storybook-joy.css) is the permanent design language for the
  stories section - landing cards with pill CTAs, cream reader surfaces,
  unified header/controls across all five storybooks (#303)
- 2026-09-27 - Mother Teresa storybook: 10 narrated pages (7:20 audio),
  Points-of-reflection outro, stories library card, sitemap entry (#300)
- 2026-09-27 - AEO technical pass: llms.txt, AI-crawler robots rules,
  FAQPage + entity schema expansion (#298)
- 2026-09-27 - AGENTS.md rulebook at repo root (#296)
- 2026-09-27 - French monastery mirrors, Arabic webfonts (Noto Naskh/Sans),
  storybook reading-UX pass
- 2026-09-26 - Shared prayers mirror live in 8 locales; saved-locale routing

**In flight:** Hostinger deploy access needs repair: the `stage` sitemap
from #342 has not reached the public site. News and Arabic feast-day updates
are prepared locally, not merged. Testimony backend work remains gated on
access; the John Paul II film and the design-revamp merge are held for
separate review/approval.

## Repository layout

- Root - the served site (pages, shared JS/CSS, media)
- `ar/ de/ en/ es/ fr/ it/ pl/ pt/` - localized page trees
- `locales/` - translation catalogs and the legacy text baseline
- `scripts/` - QA, i18n build, navigation sync and test runners
- `docs/` - operating plan, runbooks and audits; `docs/seo/` for SEO logs
- `supabase/` - testimony database schema

## Working in this repository

1. Branch from `stage`.
2. Open a pull request into `stage`.
3. All required checks must pass. A merge updates `stage`; it is not a
   verified production deployment. Wait for Hostinger upload, cache purge
   and live byte/rendered checks before calling the change shipped.

Engineering rules for contributors and coding agents live in
[`AGENTS.md`](AGENTS.md). Deployment details are in
[`docs/DEPLOYMENT-RUNBOOK.md`](docs/DEPLOYMENT-RUNBOOK.md).
