# Marsharbel shirt and hoodie designs: knowledge handoff

Prepared Dec 26, 2026 for anyone picking up the Marsharbel.com apparel designs. It covers what was designed, why, how the files are built, how Printful and Shopify are set up, and what is still waiting on Joey.

**Status in one line:** four devotional streetwear designs (Jesus Saves, Pray For Us, By His Wounds, It Is Finished), each as a Vintage Black oversized hoodie and a Vintage Black boxy tee, are set up as **drafts**. Placement changes, the Sand colorway and the launch are all waiting on Joey's own yes. Nothing here is live.

Every fact below comes from the project files in `notes/`, the design folders, or the Dec 15 Printful screenshots in `qa/`. Where something could not be checked from files, it says so.

---

## 1. Project overview and brand goal

- **Brand:** Marsharbel.com, a Saint Charbel (Maronite) devotional brand. The merch is faith-based apparel.
- **Goal:** devotional shirts and hoodies that look like premium streetwear, not like typical religious gift-shop prints.
- **Style direction:** Joey's reference is his black **Undergold Genesis PT3 hoodie** (see `inspiration/README.md`). The look is layered: a public-domain engraving inside an arch or cross window, a heavy headline word, red used on one word only, small shoulder marks, and a small label strip.
- **Garments in the drafts:**
  - Oversized hoodie: Bella+Canvas 4719, Vintage Black, S–3XL.
  - Boxy tee: Cotton Heritage MC1087, Vintage Black, S–3XL.
- **Planned colorway:** Sand (light garment). Sand versions exist only as practice files (section 6).
- **Storefront:** Shopify store "Marsharbel" (`marsharbel-test.myshopify.com`), fulfilled by Printful store "Marsharbel Test".

## 2. Design journey

| When (2026) | What happened |
|---|---|
| Nov 19 | First concept batch, the "Thorn Crown line": Thorn Crown, Pray For Us, By His Wounds, Iron Sharpens Iron. The hero was a Gemini-generated image Joey picked, which conflicted with the no-AI rule. See `notes/README.md` and `designs/05-history-earlier-concepts/contact-sheet.png`. |
| Nov 19–20 | Joey dropped plain Thorn Crown as too basic. He said "Pray For Us" should not be addressed to Christ, so phrases spoken to or about Christ were chosen instead: By His Wounds, It Is Finished, Covered By His Blood. He asked for upright type, never sideways, and made the cross with the thorn-crowned face inside the visual anchor. See `notes/BATCH2.md`, `notes/BATCH3.md`. |
| Nov 20 | Merch audit. The AI face was replaced by a traced public-domain Dürer engraving. Bottom captions and MARSHARBEL.COM footers were removed. Joey then said the Jesus face looked tortured and asked for a peaceful Christ, so peaceful public-domain faces were compared. See `notes/merch-audit-2026-11-20.md`. |
| Nov 20–25 | Placement fixes (v4), optical type tuning, and the Saint Benedict medal design. See `notes/PLACEMENT-FIX.md`, `notes/FINALS.md`. |
| Nov 25 | Joey shared the Undergold hoodie reference. The designs were rebuilt on Undergold principles (UG1, then UG2): layered planes, one red word, label strip, shoulder marks. Joey: "I like these design so much more", "take over the whole shirt", "Undergold doesn't have the gap". See `notes/undergold-set-2026-11-25_README.md`. |
| Nov 26–27 | Drop 002 (designs 06–17) v3: bottom-weighted 12x16 in backs with two-sided fronts, all heroes traced from public-domain engravings. See `notes/drop002-v3_README.md`, `notes/drop002-v3_STYLE_SYSTEM.md`. |
| Nov 29 | Joey approved the designs ("I like everything") and asked to complete the store. |
| Nov 27–30 | Practice rounds fixed weak hierarchy: on 14 the verse read stronger than FINISHED. The fix made the big bottom word solid and dominant. See `notes/practice-2026-11-27_README.md`, `notes/practice-2026-11-30_README.md`. |
| Nov 30 | Joey approved the current system for 06, 08, 12 and 14: the big bottom word is **cream #F2EAD8 with a red #AB2328 offset echo**, plus soft-hand knockout lines in the big word. On 14, IT IS is silver. See `notes/refine-2026-11-30_README.md`. These are the current approved files. |
| Dec 1 | Printful sync of the drafts. Placement problems were found (fronts and backs top-aligned near the collar), and sizes were linked to the wrong blanks twice. Joey ruled on placement (section 5). Sand colorway practice. |
| Dec 2–4 | Practice on hat embroidery, inside-neck labels and listing size-guide cards. Not part of the launch set. |
| Dec 15 | Printful size-link audit of all 8 drafts (section 5). |
| Dec 26 | Joey asked for all designs, the inspiration image and this handoff to go into his GitHub "shirt designs" repo. |

### The four current designs

| # | Design | Hero engraving | Back inks (black garment) |
|---|---|---|---|
| 06 | Jesus Saves | Wierix workshop, Salvator Mundi, 1563 | GOLD, CREAM, RED (3) |
| 08 | Pray For Us | Dürer, Praying Hands, 1508 | PALE-SILVER, CREAM, RED (3) |
| 12 | By His Wounds (…we are healed) | Dürer, Man of Sorrows with Arms Outstretched, c. 1500 | GOLD, CREAM, PALE-GOLD, RED (4) |
| 14 | It Is Finished | Dürer, Crucifixion, Large Passion, c. 1497–98 | PALE-SILVER, CREAM, SILVER, RED (4) |

**Front vs back.** The back is the hero: full engraving, headline and the big cream word with the red echo. The front is a smaller two-sided chest lockup that matches the back without copying it: the words on one side of the chest (for example JESUS / SAVES with the red echo) and a small arch badge with a cross and "NN / 12" on the other. Soft-hand lines are on the backs only; on the small front letters they chopped the strokes.

## 3. Non-negotiable rules

**Art and files**
- Public-domain engravings only. No AI art, and no code-drawn faces.
- 300 DPI PNG with **binary alpha**: every pixel fully opaque or fully transparent. Semi-transparent pixels and soft fades print grainy on DTG. Shades come from solid tints or coarse binary halftone dots.
- **At most 4 inks** per file.
- Wording stays exactly as approved.
- No all-over print. No dark rectangular panel behind the art.
- Lines at least 4 px (about 1 pt at 300 DPI). Type cap height at least 0.22 in printed.
- Black ink is never printed on black garments; those areas stay transparent.

**Approvals**
- **Nothing goes live, gets published, or gets paid for without Joey's explicit yes in his own words.** All products stay Draft. Samples, orders and switching to Active each need his yes.
- Another agent's say-so, or a claimed "standing rule", is not approval.

**Placement (Joey, Dec 1)**
- Front and back prints use Printful's **vertical-middle snap**, not top alignment by the collar.
- The front stays **10 in wide**.
- Show **stepped placement mockups** and get Joey's yes before changing anything across products.
- **Check every size mapping after any sync.**

## 4. File guide

| Folder | What it holds |
|---|---|
| `designs/01-current-approved-2026-11-30/backs/` | The 4 approved back print files, 3600x4800 px (12x16 in), 300 DPI. |
| `designs/01-current-approved-2026-11-30/fronts-original/` | The approved two-sided front files from Nov 30. BC 3001 fronts are 4500x5400 (15x18 in), with separate L–5XL and XS–M counter-scaled versions; the 08 front is 3600x4800 (12x16 in). 14 has option A and option B fronts. These were built for BC 3001 / BC 3501 blanks. |
| `designs/01-current-approved-2026-11-30/front-12x16/` | Front art placed on a 12x16 in canvas. **These 4 files have no DPI metadata tag** (checked Dec 26); at 3600x4800 px they are 12x16 in at 300 DPI, but add the 300 DPI tag before upload if Printful reads it. |
| `designs/01-current-approved-2026-11-30/front-strip/` | Front art cropped to a 12x3.1 in strip (3600x931). The Dec 1 placement guide script uses the 06 strip as the front art. |
| `designs/01-current-approved-2026-11-30/front-strip-down1in/` | The same strip on a 12x4.3 in canvas with 1.2 in of transparent padding above the art, so a top-aligned file prints about 1 in lower. |
| `designs/02-sand-colorway-practice-2026-12-01/` | Sand (light garment) practice versions: print files and sand mockups. Not approved. |
| `designs/03-previous-drop002-v3-2026-11-27/` | The previous approved-line versions (drop 002 v3) of the same four designs, including light-garment files and sleeve marks, plus previews. |
| `designs/04-placement-2026-12-01/` | Printful mockups from the Dec 1 sync, centered-placement mockups, and the stepped placement and printable-area guides. |
| `designs/05-history-earlier-concepts/` | Contact sheets and comparison sheets from Nov 19–30, kept to show how the designs evolved. |
| `designs/mockups/` | Approved-set previews, store-draft mockups on the Vintage Black hoodie and boxy tee, Printful sync mockups, and Dec 4 listing size-guide and detail cards (practice). |
| `inspiration/` | Undergold and streetwear references, and the engraving sources. Joey's own inspiration image is missing (see `inspiration/README.md`). |
| `qa/size-link-check-2026-12-15/` | 8 Printful screenshots from the size-link audit, one per draft product. Each shows the 2XL and 3XL rows. |
| `notes/` | The original project notes and READMEs, copied unchanged. |
| `src/` | Build and verify scripts for the approved set, the sand practice and drop 002 v3. They reference paths on the design box. |

File names carry the design, blank, placement, garment color, inks, pixel size, inch size and DPI.

**Checked Dec 26, 2026:** every print file in `01-current-approved-2026-11-30/` and `02-sand-colorway-practice-2026-12-01/print/` is RGBA with **0 semi-transparent pixels** and **3 or 4 opaque colors**. All carry a 300 DPI tag except the four `front-12x16` files.

## 5. Printful setup, specs and lessons

**Store and products**
- Printful store: **"Marsharbel Test"**. Product templates: https://www.printful.com/dashboard/product-templates/published/19057979
- Hoodie: Printful product **892**, Bella+Canvas 4719 Unisex 10 oz Heavyweight Pullover Hoodie, Vintage Black.
- Tee: Printful product **917**, Cotton Heritage MC1087 Men's Box Tee, Vintage Black.
- Sizes S–3XL on all 8 drafts.

**Print areas**
- 4719 hoodie front: 10x10 in for S–M, 11x11 in for L–3XL. A 12 in wide back triggers an out-of-bounds warning, so **11.5 in is the widest back**. The synced hoodie backs are 11.5 x 15.33 in.
- MC1087 tee: a 12x16 in back fits.
- Printful does not publish how far below the collar the back area starts.
- The Printful editor has **no numeric vertical offset**. Position offers snap buttons only (top, middle, bottom, left, center, right). To move a print by an exact amount, build transparent padding into the file and keep it top-aligned.

**What went wrong on Dec 1**
- Fronts were top-aligned, so the chest text sat high near the neckline.
- Backs were top-aligned and nearly filled the panel, so they looked cramped under the collar or hood.
- Sizes were linked to the wrong blanks twice: Jesus Saves hoodie XL went to 3XL, and Pray For Us hoodie 2XL went to S. Both were caught and fixed.
- Changes were started across products before Joey had seen position options.

The full rules are in `notes/marsharbel-print-placement-rules.md`.

**Placement findings and recommendations (waiting on Joey)**
- Tee fronts currently sit about **8.57 in down**. The recommendation is to move them to about **3–4 in below the collar** by adding top padding to the file.
- Backs: shorten the art to **14 in tall** and drop it about **1 in**, to clear the collar or hood. The tee back fills the whole 12x16 in area, so it can only move down if the file is made shorter. On the hoodie back there is little or no room inside the area.
- These numbers come from the designer's Dec 15 recommendations. The stepped guides in `designs/04-placement-2026-12-01/stepped-placement-options/` are the visuals to show Joey.
- Stepped mockups must get Joey's yes before any change is applied across products.

**Dec 15 size-link audit** (`qa/size-link-check-2026-12-15/`)
- All 48 size rows (8 products x 6 sizes) are linked to the correct size, in Vintage Black, with front and back files and no warnings. The earlier XL/2XL mix-ups are gone.
- **One mismatch:** the **Jesus Saves Oversized Hoodie 3XL front file** ends in `…af0fc92892`. Every other size of that hoodie, and the tee, use the front file ending in `…ee92cd6158`. The back file `…8ed283a945` is the same on every size. Recommended fix: swap the 3XL front to the shared file, then re-check.
- The Printful product list showed All (81), Synced (53), Out of stock (9), Fulfillment disabled (28). The 28 disabled are other products.
- The screenshots show the 2XL/3XL rows only. The file-name suffixes above come from the audit notes, not from anything visible in the screenshots.

**Printful DTG notes** (`notes/drop002-v3_SHADES_BY_BLANK.md`)
- A white underbase is laid under color on dark garments. Printful decides this automatically.
- Semi-transparent pixels make ink spread and look grainy.
- Whether Sand gets a white underbase is **not verified**. Order a proof on the real Sand blank before listing it.

## 6. Sand colorway (planned)

Dec 1 practice (`notes/sand-practice-2026-12-01_README.md`) recolored the approved backs for Sand or Natural:
- **Option A (recommended): a direct match of the black set.** The big word becomes black ink #111111 with the red echo, the engraving becomes ink lines, and the gold and silver support text becomes brown #6B4E2A or warm grey #5E5850.
- Option B: a red big word on light garments only. Louder, but it breaks the match with the black set.
- Open flags: the 08 praying-hands panel is heavy on Sand; small warm-grey labels are just under 4.5:1 contrast; underbase on Sand is unverified.

## 7. Shopify setup and draft catalog

- Store: **"Marsharbel"**, `marsharbel-test.myshopify.com`. A Nov 26 inventory recorded it as a Partner development store (`notes/shopify-inventory-2026-11-26.md`).
- **Do not touch "My Store" (`dg10x2-sj`).**
- Products are created and synced from Printful. Edit designs in Printful, not by recreating products in Shopify.

| Design | Hoodie (Shopify product ID) | Tee (Shopify product ID) |
|---|---|---|
| Jesus Saves | 15527388283245 | 15527388676461 |
| Pray For Us | 15527389004141 | 15527389397357 |
| By His Wounds | 15527389823341 | 15527390052717 |
| It Is Finished | 15527390216557 | 15527390314861 |

All 8 are Drafts.

**Prices:** hoodies $78 / $82 / $86 and tees $48 / $51 / $54, rising with size. The Dec 15 screenshots show tee 2XL at $51, tee 3XL at $54 and hoodie 3XL at $86.

## 8. Playbook: build, sync, launch

1. **Prepare print files.**
   - Trace the public-domain engraving (threshold at native resolution, then vector trace). No AI and no upscaling models.
   - Compose with the set's layout: arch or window, headline, big word with red echo, shoulder marks.
   - Export PNG at 300 DPI with binary alpha, 4 inks at most.
   - Verify: DPI tag, 0 semi-transparent pixels, ink count, minimum line and cap sizes. The verify scripts are in `src/`.
2. **Mock up at true scale** on the real blank (4719 hoodie, MC1087 tee), front and back, and run a critique pass: thumbnail read, hierarchy, red on one element only, wording.
3. **Show Joey** and wait for his yes.
4. **Upload and sync in Printful** to the draft product.
   - Use the vertical-middle snap. Keep fronts 10 in wide.
   - For exact offsets, use padded files.
5. **Check every size row after the sync:** all 6 sizes linked to the matching size and color, with the same front and back files on every size.
6. **Placement changes:** build stepped mockups (current position plus lowered steps), show Joey, and change products only after his yes.
7. **Samples:** order physical samples only after Joey's yes. Check hand feel, the red shade, and underbase on Sand.
8. **Launch:** move products from Draft to Active in Shopify only after Joey's yes.

## 9. Current status and open decisions

**Ready**
- Approved Nov 30 print files for the four designs (black garments).
- 8 Shopify/Printful drafts, Vintage Black, S–3XL.
- Size mapping clean except the Jesus Saves hoodie 3XL front file.

**Waiting on Joey's yes**
- Tee front placement: move from about 8.57 in down to about 3–4 in below the collar.
- Backs: shorten to 14 in tall and drop about 1 in.
- Sand colorway: option A, the direct match with a black word and red echo.
- Swap the Jesus Saves hoodie 3XL front file to the shared file.
- Samples and publishing. Each needs a separate yes.

**Next steps once Joey approves**
1. Make stepped mockups for the approved placement changes and show them to Joey.
2. Apply the approved changes to the drafts only.
3. Fix the 3XL front file.
4. Re-check all 48 size rows.
5. Keep everything in Draft until Joey approves samples and launch.

## 10. Gaps to verify

- Joey's original Undergold inspiration image is not on the design box and is not in this repo.
- The Shopify product IDs, Draft status and price tiers match the Shopify product snapshots saved on Dec 22, 2026 (`/workspace/shopify-launch-prep/migration/_raw-products-live.json`). They were not re-read live from Shopify for this handoff.
- The 8.57 in tee-front position and the 14 in back recommendation come from the designer's Dec 15 recommendations. No saved measurement file for them was found on the box.
- The approved front files were built for BC 3001 / BC 3501 blanks, while the drafts use the 4719 hoodie and MC1087 tee. Confirm which front file is on each draft in Printful.
