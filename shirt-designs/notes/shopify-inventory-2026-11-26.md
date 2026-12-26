# Shopify inventory — Marsharbel

**Inventoried:** Thursday, November 26, 2026, about 7:50 PM America/Toronto (EST).  
**Scope:** read-only. Nothing was created, edited, published, archived, or deleted.  
**Source:** Shopify Admin GraphQL on the connected store, plus a visual check of mockups for the designs in `FINALS.md`.

## 1. Connected store

| Field | Value |
| --- | --- |
| Name | Marsharbel |
| myshopify domain | `marsharbel-test.myshopify.com` |
| Primary domain | `https://marsharbel-test.myshopify.com` (SSL on). This is **not** marsharbel.com. |
| Plan | Basic, **Partner development store** (`partnerDevelopment: true`). Not Shopify Plus. |
| Currency | USD |
| Timezone | America/New_York (EST) |
| Country | United States |
| Store contact | jnrahme.ai@gmail.com |

**Important caveat.** The connector is on a Partner development / test shop. The primary domain is the `myshopify` test host, not a custom live domain. Treat this inventory as the test catalog that is currently connected. It may not be the production store customers buy from. Confirm with Joey before any update is aimed at “the Shopify store.”

**Products:** 73 exact (27 ACTIVE, 45 DRAFT, 1 ARCHIVED, 0 unlisted).

**Fulfillment services installed:**

- **Printful** (third-party, handle `printful`). Inventory management is on. Callback is `https://api.printful.com/hook`. Location: “Printful” (active, fulfills online orders).
- **Manual** — “Shop location”.
- **Snow City Warehouse** (third-party, callback `https://mock.shop/`). This looks like leftover mock/dev-store plumbing. No inventoried product was stocked there.
- A fourth inventory location, “My Custom Location”, is a regular (non–fulfillment-service) location. Only three incomplete drafts use it, together with Shop location.

**Printful link test used:** variant SKUs, inventory levels, vendor, tags, and metafields. No product in this store had any metafields (including no `printful.*` metafields). The reliable signals were the Printful location, the `printful` fulfillment-service handle, and Printful-style SKUs `{syncProductId}_{catalogVariantId}` (for example `8336988_9527`).

- **45 products are Printful-synced.** Sampled variants are stocked only at the Printful location, with Printful SKUs. These will stay fulfillable by Printful only if the design is updated in Printful, not by recreating the product in Shopify.
- **28 products are not Printful-synced.** They sit at Shop location (and sometimes My Custom Location), often with `MSB-PF-…` SKUs and `printful-{catalogId}` tags. Those tags record a Printful catalog number, but Shopify is fulfilling from the shop, not Printful.

Vendor split: 45 products use vendor “Marsharbel Test”; 28 use “Marsharbel.” All 27 ACTIVE products, plus the one ARCHIVED product, use “Marsharbel Test.”

## 2. Collections

All six collections are **smart (automated)** collections. There are no manual collections. Product membership is by title rules, so renaming a product will move it.

| Title | Handle | Type | Products | Sort | Rules |
| --- | --- | --- | --- | --- | --- |
| All products except Gift Bag | `all-products-except-gift-bag` | Smart | 72 | Most relevant | Title is not “Iron Sharpens Iron Gift Bag” (AND). This is the store-wide catch-all. |
| Home & Gifts | `home-gifts` | Smart | 23 | Best selling | Title contains Mug, Tote, Tumbler, Poster, or Sticker (OR). |
| Hoodies & Crewnecks | `hoodies-crewnecks` | Smart | 12 | Best selling | Title contains Hoodie, Crewneck, or Sweatshirt (OR). |
| Iron Sharpens Iron | `iron-sharpens-iron` | Smart | 15 | Best selling | Title contains “Iron Sharpens Iron” AND is not the Gift Bag. |
| Jesus & Mary | `jesus-mary` | Smart | 14 | Best selling | Title contains Jesus or Ave Maria (OR). |
| Saint Charbel | `saint-charbel` | Smart | 28 | Best selling | Title contains Charbel. |

The Gift Bag is the only product in no collection (excluded from the catch-all on purpose). There is no collection for Covered, Thorn Crown, By His Wounds, It Is Finished, or Saint Benedict. The Nov 21–22 merch tees only appear in the catch-all.

## 3. Full product list

Prices are USD. “Collections” omits the catch-all when the product is also in a themed collection. Sample SKU is the first variant. Image count is Shopify media, not Printful print files.

| Title | Handle | Status | Type | Vendor | Variants | Price (USD) | Images | Collections (excl. catch-all if others) | Printful | Sample SKU | Tags | Product ID |
| --- | --- | --- | --- | --- | ---: | --- | ---: | --- | --- | --- | --- | --- |
| Ave Maria Hoodie | `ave-maria-hoodie` | ACTIVE | T-SHIRT | Marsharbel Test | 8 | $60–$62 | 2 | Jesus & Mary, Hoodies & Crewnecks | Printful-synced | `1579499_5530` | — | 15474241208685 |
| Ave Maria Long Sleeve | `ave-maria-long-sleeve` | ACTIVE | T-SHIRT | Marsharbel Test | 6 | $48–$51 | 2 | Jesus & Mary | Printful-synced | `5739131_10093` | — | 15474147295597 |
| Ave Maria Mug | `ave-maria-mug` | ACTIVE | MUG | Marsharbel Test | 2 | $22 | 6 | Jesus & Mary, Home & Gifts | Printful-synced | `5981495_9323` | — | 15474279055725 |
| Ave Maria Tee | `ave-maria-tee` | ACTIVE | T-SHIRT | Marsharbel Test | 9 | $36–$42 | 2 | Jesus & Mary | Printful-synced | `7340049_9527` | — | 15474105418093 |
| Ave Maria Tote Bag | `ave-maria-tote-bag` | ACTIVE | T-SHIRT | Marsharbel Test | 1 | $33 | 1 | Jesus & Mary, Home & Gifts | Printful-synced | `8981006_10457` | — | 15474338070893 |
| Ave Maria Zip Hoodie | `ave-maria-zip-hoodie` | ACTIVE | T-SHIRT | Marsharbel Test | 8 | $60–$65 | 2 | Jesus & Mary, Hoodies & Crewnecks | Printful-synced | `2194652_17295` | — | 15474259788141 |
| Iron Sharpens Iron Gift Bag | `iron-sharpens-iron-gift-bag` | ACTIVE | POSTCARD | Marsharbel Test | 4 | $19 | 4 | — | Printful-synced | `2600208_46015` | — | 15474068619629 |
| Iron Sharpens Iron Hoodie | `iron-sharpens-iron-hoodie` | ACTIVE | T-SHIRT | Marsharbel Test | 24 | $60–$62 | 6 | Iron Sharpens Iron, Hoodies & Crewnecks | Printful-synced | `2974187_5530` | — | 15474819072365 |
| Iron Sharpens Iron Long Sleeve | `iron-sharpens-iron-long-sleeve` | ACTIVE | T-SHIRT | Marsharbel Test | 18 | $42–$44 | 6 | Iron Sharpens Iron | Printful-synced | `6333118_10093` | — | 15474711855469 |
| Iron Sharpens Iron Mug - Black | `iron-sharpens-iron-mug-black` | ACTIVE | MUG | Marsharbel Test | 2 | $22 | 6 | Iron Sharpens Iron, Home & Gifts | Printful-synced | `2334775_9323` | — | 15474873565549 |
| Iron Sharpens Iron Mug - White | `iron-sharpens-iron-mug-white` | ACTIVE | MUG | Marsharbel Test | 2 | $22 | 2 | Iron Sharpens Iron, Home & Gifts | Printful-synced | `9710394_1320` | — | 15474882707821 |
| Iron Sharpens Iron Poster | `iron-sharpens-iron-poster` | ACTIVE | POSTER | Marsharbel Test | 2 | $29 | 2 | Iron Sharpens Iron, Home & Gifts | Printful-synced | `2418425_1349` | — | 15474026185069 |
| Iron Sharpens Iron Prov 27:17 Tee | `iron-sharpens-iron-tee-1` | ACTIVE | T-SHIRT | Marsharbel Test | 17 | $36–$42 | 4 | Iron Sharpens Iron | Printful-synced | `1735884_14681` | — | 15474702156141 |
| Iron Sharpens Iron Sticker | `iron-sharpens-iron-sticker` | ACTIVE | STICKER | Marsharbel Test | 3 | $12 | 3 | Iron Sharpens Iron, Home & Gifts | Printful-synced | `7428506_10163` | — | 15474059542893 |
| Jesus Saves Hoodie | `jesus-saves-hoodie` | ACTIVE | T-SHIRT | Marsharbel Test | 8 | $60–$62 | 2 | Jesus & Mary, Hoodies & Crewnecks | Printful-synced | `1929933_5530` | — | 15474250940781 |
| Jesus Saves Long Sleeve | `jesus-saves-long-sleeve` | ACTIVE | T-SHIRT | Marsharbel Test | 6 | $48–$51 | 2 | Jesus & Mary | Printful-synced | `7192277_10093` | — | 15474177769837 |
| Jesus Saves Mug | `jesus-saves-mug` | ACTIVE | MUG | Marsharbel Test | 2 | $22 | 6 | Jesus & Mary, Home & Gifts | Printful-synced | `7460992_9323` | — | 15474330370413 |
| Jesus Saves Tee | `jesus-saves-tee` | ACTIVE | T-SHIRT | Marsharbel Test | 9 | $36–$42 | 2 | Jesus & Mary | Printful-synced | `5633474_9527` | — | 15474120098157 |
| Jesus Saves Tote Bag | `jesus-saves-tote-bag` | ACTIVE | T-SHIRT | Marsharbel Test | 1 | $33 | 1 | Jesus & Mary, Home & Gifts | Printful-synced | `2599162_10457` | — | 15474340266349 |
| Jesus Saves Zip Hoodie | `jesus-saves-zip-hoodie` | ACTIVE | T-SHIRT | Marsharbel Test | 8 | $60–$65 | 2 | Jesus & Mary, Hoodies & Crewnecks | Printful-synced | `4331828_17295` | — | 15474268373357 |
| Pray For Us Hoodie | `pray-for-us-hoodie` | ACTIVE | T-SHIRT | Marsharbel Test | 8 | $60–$62 | 2 | Hoodies & Crewnecks | Printful-synced | `7028035_5530` | — | 15473878073709 |
| Pray For Us Long Sleeve | `pray-for-us-long-sleeve` | ACTIVE | T-SHIRT | Marsharbel Test | 6 | $42–$43 | 2 | All products except Gift Bag | Printful-synced | `6650224_12932` | — | 15473888297325 |
| Pray For Us Tee | `pray-for-us-tee` | ACTIVE | T-SHIRT | Marsharbel Test | 9 | $36–$42 | 2 | All products except Gift Bag | Printful-synced | `5224782_9575` | — | 15473541808493 |
| Pray For Us Tumbler | `pray-for-us-tumbler` | ACTIVE | DRINKWARE | Marsharbel Test | 1 | $44 | 4 | Home & Gifts | Printful-synced | `1767235_19107` | — | 15473987518829 |
| Saint Charbel Back Tee | `saint-charbel-back-tee` | ACTIVE | T-SHIRT | Marsharbel Test | 9 | $36–$42 | 2 | Saint Charbel | Printful-synced | `7970742_9575` | — | 15473547018605 |
| Saint Charbel Classic Light Tee | `peace-in-prayer-saint-charbel-classic-light-tee` | ACTIVE | T-SHIRT | Marsharbel Test | 16 | $32–$42 | 4 | Saint Charbel | Printful-synced | `7928996_14973` | — | 15473366237549 |
| Saint Charbel Classic Tee | `unisex-classic-tee` | ACTIVE | — | Marsharbel Test | 8 | $32 | 3 | Saint Charbel | Printful-synced | `5829953_11546` | — | 15471389147501 |
| Ave Maria Crewneck | `ave-maria-crewneck` | DRAFT | T-SHIRT | Marsharbel Test | 8 | $48–$57 | 2 | Jesus & Mary, Hoodies & Crewnecks | Printful-synced | `6253492_5434` | — | 15474212929901 |
| By His Wounds Tee | `by-his-wounds-tee` | DRAFT | T-SHIRT | Marsharbel | 51 | $36–$42 | 12 | All products except Gift Bag | Printful-synced | `5391562_9527` | — | 15491512959341 |
| Covered By His Blood Tee | `covered-by-his-blood-tee` | DRAFT | T-SHIRT | Marsharbel | 51 | $36–$42 | 12 | All products except Gift Bag | Printful-synced | `8336988_9527` | — | 15490677670253 |
| He Is Risen Tee | `he-is-risen-tee-1` | DRAFT | T-SHIRT | Marsharbel | 51 | $36–$42 | 12 | All products except Gift Bag | Printful-synced | `2836453_9527` | — | 15493917049197 |
| Iron Sharpens Iron Crewneck | `iron-sharpens-iron-crewneck` | DRAFT | T-SHIRT | Marsharbel Test | 24 | $48–$49 | 6 | Iron Sharpens Iron, Hoodies & Crewnecks | Printful-synced | `6989016_5434` | — | 15474803868013 |
| Iron Sharpens Iron Dad Hat - Black | `iron-sharpens-iron-dad-hat-black` | DRAFT | EMBROIDERY | Marsharbel Test | 1 | $28 | 6 | Iron Sharpens Iron | Printful-synced | `7168081_7854` | — | 15475551273325 |
| Iron Sharpens Iron Dad Hat - Navy | `iron-sharpens-iron-dad-hat-navy` | DRAFT | EMBROIDERY | Marsharbel Test | 1 | $28 | 6 | Iron Sharpens Iron | Printful-synced | `7452457_7857` | — | 15475579650413 |
| Iron Sharpens Iron Dad Hat - Stone | `iron-sharpens-iron-dad-hat-stone` | DRAFT | EMBROIDERY | Marsharbel Test | 1 | $28 | 6 | Iron Sharpens Iron | Printful-synced | `5975964_7859` | — | 15475582861677 |
| Iron Sharpens Iron Dad Hat - White | `iron-sharpens-iron-dad-hat-white` | DRAFT | EMBROIDERY | Marsharbel Test | 1 | $28 | 6 | Iron Sharpens Iron | Printful-synced | `6217593_7853` | — | 15475585384813 |
| Iron Sharpens Iron NIV Tee | `iron-sharpens-iron-niv-tee` | DRAFT | T-SHIRT | Marsharbel | 51 | $36–$42 | 12 | Iron Sharpens Iron | Printful-synced | `1047412_9527` | — | 15489630306669 |
| Iron Sharpens Iron Tote | `iron-sharpens-iron-tote` | DRAFT | Tote Bag | Marsharbel Test | 1 | $33 | 1 | Iron Sharpens Iron, Home & Gifts | Printful-synced | `8634683_10457` | — | 15475320291693 |
| It Is Finished Tee | `it-is-finished-tee` | DRAFT | T-SHIRT | Marsharbel | 25 | $36–$42 | 12 | All products except Gift Bag | Printful-synced | `3677278_9529` | — | 15490780070253 |
| Jesus Saves Crewneck | `jesus-saves-crewneck` | DRAFT | T-SHIRT | Marsharbel Test | 8 | $48–$57 | 2 | Jesus & Mary, Hoodies & Crewnecks | Printful-synced | `9922696_5434` | — | 15474223579501 |
| Marsharbel Ceramic Ornament | `cedar-keepsake-marsharbel-ceramic-ornament` | DRAFT | Ornament | Marsharbel | 4 | $16 | 0 | All products except Gift Bag | Not linked | `MSB-PF-881-22782` | dev-review, marsharbel, printful-881, saint-charbel | 15469704937837 |
| Marsharbel Kiss-Cut Sticker | `little-lebanon-cedar-marsharbel-kiss-cut-sticker` | DRAFT | Sticker | Marsharbel | 3 | $9 | 0 | Home & Gifts | Not linked | `MSB-PF-358-10163` | dev-review, marsharbel, printful-358, saint-charbel | 15469704905069 |
| Marsharbel Pillow | `cedar-branches-at-rest-marsharbel-pillow` | DRAFT | Pillow | Marsharbel | 1 | $35 | 0 | All products except Gift Bag | Not linked | `MSB-PF-83-4532` | dev-review, marsharbel, printful-83, saint-charbel | 15469705101677 |
| Marsharbel Throw Blanket | `cedars-in-stillness-marsharbel-throw-blanket` | DRAFT | Blanket | Marsharbel | 2 | $69 | 0 | All products except Gift Bag | Not linked | `MSB-PF-395-22609` | dev-review, marsharbel, printful-395, saint-charbel | 15469705003373 |
| Marsharbel Tough iPhone Case | `cedar-companion-marsharbel-tough-iphone-case` | DRAFT | Phone Case | Marsharbel | 58 | $29 | 0 | All products except Gift Bag | Not linked | `MSB-PF-601-15383` | dev-review, marsharbel, printful-601, saint-charbel | 15469704970605 |
| Saint Charbel Canvas | `cedar-contemplation-saint-charbel-canvas` | DRAFT | Canvas | Marsharbel | 2 | $59 | 0 | Saint Charbel | Not linked | `MSB-PF-3-19293` | dev-review, marsharbel, printful-3, saint-charbel | 15469704806765 |
| Saint Charbel Cedar Tote | `rooted-in-prayer-saint-charbel-cedar-tote` | DRAFT | Tote Bag | Marsharbel | 2 | $32 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-367-10457` | dev-review, marsharbel, printful-367, saint-charbel | 15469704249709 |
| Saint Charbel Classic Mug | `white-glossy-mug` | DRAFT | — | Marsharbel Test | 1 | $22 | 3 | Saint Charbel, Home & Gifts | Printful-synced | `4753086_1320` | — | 15471391310189 |
| Saint Charbel Classic T-Shirt | `saint-charbel-classic-t-shirt` | DRAFT | — | Marsharbel Test | 1 | $29.99 | 0 | Saint Charbel | Not linked | `—` | — | 15466361389421 |
| Saint Charbel Classic Tote | `eco-tote-bag` | DRAFT | — | Marsharbel Test | 2 | $33 | 2 | Saint Charbel, Home & Gifts | Printful-synced | `3206574_10457` | — | 15471400649069 |
| Saint Charbel Eco Tee | `quiet-devotion-saint-charbel-eco-tee` | DRAFT | T-Shirt | Marsharbel | 20 | $34 | 0 | Saint Charbel | Not linked | `MSB-PF-760-19406` | dev-review, marsharbel, printful-760, saint-charbel | 15469704479085 |
| Saint Charbel Enamel Mug | `annaya-vignette-saint-charbel-enamel-mug` | DRAFT | Mug | Marsharbel | 1 | $25 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-407-11189` | dev-review, marsharbel, printful-407, saint-charbel | 15469704610157 |
| Saint Charbel Framed Poster | `annaya-in-stillness-saint-charbel-framed-poster` | DRAFT | Framed Poster | Marsharbel | 6 | $69 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-2-1350` | dev-review, marsharbel, printful-2, saint-charbel | 15469704773997 |
| Saint Charbel Glossy Mug | `two-moments-of-prayer-saint-charbel-glossy-mug` | DRAFT | Mug | Marsharbel | 2 | $22 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-19-1320` | dev-review, marsharbel, printful-19, saint-charbel | 15469704216941 |
| Saint Charbel Hardcover Notebook | `cedar-prayer-journal-saint-charbel-hardcover-notebook` | DRAFT | Notebook | Marsharbel | 9 | $29 | 0 | Saint Charbel | Not linked | `MSB-PF-682-16952` | dev-review, marsharbel, printful-682, saint-charbel | 15469704839533 |
| Saint Charbel Heavyweight Tee | `cedar-and-intercession-saint-charbel-heavyweight-tee` | DRAFT | T-Shirt | Marsharbel | 42 | $36 | 0 | Saint Charbel | Not linked | `MSB-PF-586-52296` | dev-review, marsharbel, printful-586, saint-charbel | 15469704446317 |
| Saint Charbel Long Sleeve Tee | `quiet-hours-saint-charbel-long-sleeve-tee` | DRAFT | Long Sleeve T-Shirt | Marsharbel | 42 | $39 | 0 | Saint Charbel | Not linked | `MSB-PF-356-10092` | dev-review, marsharbel, printful-356, saint-charbel | 15469704348013 |
| Saint Charbel Luster Poster | `annaya-in-gentle-light-saint-charbel-luster-poster` | DRAFT | Poster | Marsharbel | 4 | $29 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-171-19523` | dev-review, marsharbel, printful-171, saint-charbel | 15469705134445 |
| Saint Charbel Matte Poster | `annaya-quiet-arches-saint-charbel-matte-poster` | DRAFT | Poster | Marsharbel | 4 | $29 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-1-1349` | dev-review, marsharbel, printful-1, saint-charbel | 15469704741229 |
| Saint Charbel Organic Tote Bag | `saint-charbel-organic-tote-bag` | DRAFT | — | Marsharbel Test | 1 | $24.99 | 0 | Saint Charbel, Home & Gifts | Not linked | `—` | — | 15466363421037 |
| Saint Charbel Premium Hoodie | `cedar-of-prayer-saint-charbel-premium-hoodie` | DRAFT | Hoodie | Marsharbel | 46 | $59 | 0 | Saint Charbel, Hoodies & Crewnecks | Not linked | `MSB-PF-380-10783` | dev-review, marsharbel, printful-380, saint-charbel | 15469704282477 |
| Saint Charbel Pullover Hoodie | `cedar-circle-saint-charbel-pullover-hoodie` | DRAFT | Hoodie | Marsharbel | 55 | $59 | 0 | Saint Charbel, Hoodies & Crewnecks | Not linked | `MSB-PF-294-9237` | dev-review, marsharbel, printful-294, saint-charbel | 15469704315245 |
| Saint Charbel Quiet Intercession Tee | `quiet-intercession-saint-charbel-classic-tee` | DRAFT | T-Shirt | Marsharbel | 56 | $32 | 0 | Saint Charbel | Not linked | `MSB-PF-71-6952` | dev-review, marsharbel, printful-71, saint-charbel | 15469704184173 |
| Saint Charbel Relaxed Tee | `prayer-within-an-arch-saint-charbel-relaxed-tee` | DRAFT | T-Shirt | Marsharbel | 46 | $34 | 0 | Saint Charbel | Not linked | `MSB-PF-360-10180` | dev-review, marsharbel, printful-360, saint-charbel | 15469704511853 |
| Saint Charbel Spiral Notebook | `quiet-prayer-notes-saint-charbel-spiral-notebook` | DRAFT | Notebook | Marsharbel | 1 | $25 | 0 | Saint Charbel | Not linked | `MSB-PF-474-12141` | dev-review, marsharbel, printful-474, saint-charbel | 15469704872301 |
| Saint Charbel Straw Tumbler | `cedar-for-the-day-saint-charbel-straw-tumbler` | DRAFT | Tumbler | Marsharbel | 5 | $39 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-742-19107` | dev-review, marsharbel, printful-742, saint-charbel | 15469704577389 |
| Saint Charbel Sweatshirt | `stillness-in-prayer-saint-charbel-sweatshirt` | DRAFT | Sweatshirt | Marsharbel | 42 | $52 | 0 | Saint Charbel, Hoodies & Crewnecks | Not linked | `MSB-PF-411-11258` | dev-review, marsharbel, printful-411, saint-charbel | 15469704380781 |
| Saint Charbel Travel Mug | `a-cedar-for-the-journey-saint-charbel-travel-mug` | DRAFT | Travel Mug | Marsharbel | 2 | $42 | 0 | Saint Charbel, Home & Gifts | Not linked | `MSB-PF-663-16440` | dev-review, marsharbel, printful-663, saint-charbel | 15469704642925 |
| Saint Charbel Unscented Candle | `a-quiet-cedar-saint-charbel-unscented-candle` | DRAFT | Candle | Marsharbel | 1 | $29 | 0 | Saint Charbel | Not linked | `MSB-PF-645-16270` | dev-review, marsharbel, printful-645, saint-charbel | 15469704708461 |
| Saint Charbel Winter Chapel Mug | `saint-charbel-winter-chapel-mug` | DRAFT | — | Marsharbel Test | 1 | $17.99 | 0 | Saint Charbel, Home & Gifts | Not linked | `—` | — | 15466362601837 |
| Thorn Crown Tee | `thorn-crown-tee` | DRAFT | T-SHIRT | Marsharbel Test | 25 | $36–$42 | 18 | All products except Gift Bag | Printful-synced | `7292963_9529` | — | 15485779444077 |
| With His Stripes Tee | `with-his-stripes-tee-1` | DRAFT | T-SHIRT | Marsharbel | 51 | $36–$42 | 12 | All products except Gift Bag | Printful-synced | `1423353_9527` | — | 15492291101037 |
| Iron Sharpens Iron Tee | `iron-sharpens-iron-tee` | ARCHIVED | T-SHIRT | Marsharbel Test | 9 | $36–$42 | 4 | Iron Sharpens Iron | Printful-synced | `7870604_9526` | — | 15473907990893 |

## 4. Match to designs in `FINALS.md`

UG2 (Nov 25, 2026 PM) is the current final for **Iron Sharpens Iron (NIV)**, **Covered by His Blood**, and **Saint Benedict** only. Other merch designs remain v5. No store product shows UG2 art (no 12×16 in fill, no red hero word, no DROP 001 label, no silver/gold planes). Mockups for the three UG2 designs that exist in Shopify still use the older cream v5 (or live typography) layouts, and they were last updated on Nov 21–22, before UG2.

### Direct UG2 replacements (old art is in the store now)

| Store product | Status | Printful-synced? | What’s in Shopify now | FINALS target |
| --- | --- | --- | --- | --- |
| Covered By His Blood Tee (`covered-by-his-blood-tee`) | DRAFT | Yes (SKU prefix `8336988`) | Pre-UG2 v5 cream layout: face in a cream block on the left, stacked “COVERED / BY HIS / BLOOD,” verse “Redeemed with the precious blood of Christ / 1 Peter 1:18–19.” Front is the small 4 in-class MARSHARBEL + cross + 1 Peter 1:18–19 mark. Large gap below the print. 6 colors × 9 sizes (51 variants). Mockup files are named `covered2-*.jpg`. | UG2 aged-gold pick (COVERED gold, BLOOD red) on the full 12×16 in back, plus the 4.5 in front mark and optional sleeves. |
| Iron Sharpens Iron NIV Tee (`iron-sharpens-iron-niv-tee`) | DRAFT | Yes (SKU prefix `1047412`) | Pre-UG2 v5 cream layout: face in a cream block, stacked “IRON / SHARPENS / IRON,” NIV line “As iron sharpens iron, so one person sharpens another / Proverbs 27:17 NIV.” Front is MARSHARBEL + Proverbs 27:17. 51 variants. Mockups named `isi2-*.jpg`. | UG2 silver-plate pick, SHARPENS in red, 12×16 in back, 4.5 in front, optional sleeves. |
| Saint Benedict | **Missing** | — | No product, handle, or title in this store mentions Benedict. | UG2 option A (gold medal, SATANA red, full prayer). Needs a **new** Printful product, then a Shopify draft sync. |

### Related Iron Sharpens Iron products still on old live typography

These use the live-D style back from `FINALS.md` (halftone/solid cross + “IRON SHARPENS IRON,” no Jesus face, no NIV verse block). They are not the NIV draft and not UG2. If the ISI redesign is adopted, these should be updated in Printful too, or retired, so the collection does not mix typography-only live art with the new face/UG2 back.

| Store product | Status | Note |
| --- | --- | --- |
| Iron Sharpens Iron Prov 27:17 Tee (`iron-sharpens-iron-tee-1`) | ACTIVE | Visually confirmed: typography-only back on White and Natural. This is the live ISI tee. |
| Iron Sharpens Iron Tee (`iron-sharpens-iron-tee`) | ARCHIVED | Typography-only white tee; earlier live listing. |
| Iron Sharpens Iron Hoodie | ACTIVE | Visually confirmed: typography-only cream cross + wordmark on black. Not the UG2 hoodie concept. |
| Iron Sharpens Iron Long Sleeve | ACTIVE | Same Nov 15 live sync family; treat as typography-only unless a later check shows otherwise. |
| Iron Sharpens Iron Crewneck | DRAFT | Same family. |
| ISI Dad Hats (Black, Navy, Stone, White), Mug Black/White, Poster, Sticker, Tote, Gift Bag | mix of ACTIVE and DRAFT | Brand extensions of the live ISI mark, not the UG2 tee. Hats are embroidery. Gift Bag is the only product outside the catch-all collection. |

**ISI ALT** (“as one friend sharpens another”) has **no store product**. The NIV draft uses the official NIV “so one person sharpens another,” not the ALT line. ALT files in `print/` are still unused in Shopify.

### v5 merch drafts already in Shopify (not replaced by UG2)

These are Printful-synced DRAFT tees whose mockups match the current v5 finals (cream/ink, 12×12-class layout, no red hero word). Joey asked on the Nov 26 call to “fix the other ones” as well; they are not UG2 yet.

| Store product | Status | Variants / colors | Art in the store |
| --- | --- | --- | --- |
| By His Wounds Tee | DRAFT | 51; Black, Navy, Forest, Ash, Natural, White | “BY HIS WOUNDS” / face / “WE ARE HEALED.” |
| With His Stripes Tee (`with-his-stripes-tee-1`) | DRAFT | 51; same 6 colors | “WITH HIS STRIPES” / face / “WE ARE HEALED.” |
| It Is Finished Tee | DRAFT | 25 (not the full 51); colors include Ash, Natural, White, Navy, Forest, Black | Opt 1: face above “IT IS FINISHED” / “He bowed his head and gave up his spirit / John 19:30.” |
| He Is Risen Tee (`he-is-risen-tee-1`) | DRAFT | 51; same 6 colors | Opt 2: “IT IS FINISHED” / John 19:30 / face / “HE IS RISEN.” |
| Thorn Crown Tee | DRAFT | 25; **Ash, Natural, White only** | Face engraving only, no headline. Current face (swap still on hold). Vendor is “Marsharbel Test”; created Nov 19, a day or two before the other merch tees. |

### Live designs that are not UG2 targets

| Store product(s) | Status | Art | Notes |
| --- | --- | --- | --- |
| Jesus Saves Tee, Hoodie, Zip Hoodie, Long Sleeve (ACTIVE); Crewneck (DRAFT); Mug, Tote | mostly ACTIVE | Live J2: “JESUS SAVES” over the live face. Tee mockup file `j2tee-orig.jpg`. | This is the FINALS live-J2 back. Face swap is still on hold. Do not rebuild with faces A/B/C until Joey says so. |
| Pray For Us Tee, Hoodie, Long Sleeve, Tumbler | ACTIVE | Large “PRAY FOR US” typography (tee back image named `pfu-tee-back-v5.jpg`). | Live catalog, not in the UG2 set. |
| Ave Maria Tee, Hoodie, Zip Hoodie, Long Sleeve, Mug, Tote (ACTIVE); Crewneck (DRAFT) | mostly ACTIVE | Live Mary/Ave Maria line. | Not in `FINALS.md` merch drop. |
| Saint Charbel Back Tee and other live Charbel tees / drinkware | ACTIVE | Back tee: “SAINT CHARBEL” over a halftone portrait of the saint. | Not Saint Benedict, and not the unnamed 1861 monk used on the UG2 hoodie concept. |
| 25 “dev-review” home/Charbel drafts (ornament, sticker, pillow, blanket, phone case, canvas, posters, notebooks, candles, extra tees/hoodies, etc.) | DRAFT | Most have **0 images**. | **Not Printful-synced.** Tags include `dev-review`, `marsharbel`, `printful-{id}`, and usually `saint-charbel`. SKUs like `MSB-PF-742-19107`. Inventory is at Shop location. Creating or editing these in Shopify will not make Printful fulfill them. |
| Saint Charbel Classic T-Shirt, Organic Tote Bag, Winter Chapel Mug | DRAFT | 0 images, blank SKUs | Incomplete Shopify-native drafts at Shop location + My Custom Location. Not Printful-synced. Winter Chapel Mug is $17.99; Classic T-Shirt is $29.99; Organic Tote is $24.99 — unlike the even dollar prices on synced products. |

### Not in the store at all

- Saint Benedict (UG2 or earlier)
- ISI ALT (“as one friend…”)
- The UG2 Marsharbel hoodie concept (the live ISI hoodie is typography-only)
- The Covered all-over-print (AOP) concept
- UG2 sleeve marks as listed products (sleeves would be placements on existing tees, not separate SKUs)

## 5. How to update products so Printful still fulfills them

**Rule:** Shopify is the storefront. Printful is the source of truth for the print file, blank, placement, and fulfillment. Products created only in Shopify are not linked to Printful, even if the title, vendor, tags, or SKU look Printful-related. The 25 `dev-review` drafts in this store are the proof: they carry `printful-{catalogId}` tags and `MSB-PF-…` SKUs, but inventory is at Shop location and Printful will not fulfill them.

**For the 45 already-synced products (including the UG2-replacement drafts and the live ISI/Jesus Saves/Charbel/Ave Maria listings):**

1. Open the product in **Printful** (Stores → this Shopify store → the synced product), not in the Shopify product editor.
2. Replace the print files (UG2 12×16 in backs, new fronts, optional sleeves), set placement (UG2 backs: top 3.0 in below the collar), and regenerate mockups.
3. Save / sync. Printful pushes new mockups (and any variant/price changes you make there) to the existing Shopify product, and keeps the same Shopify product ID, handle, and Printful SKUs.
4. Leave Shopify status as **DRAFT** until Joey says a product can go live. Several of these drafts are already drafts; the ACTIVE typography tees/hoodies would stay ACTIVE after a Printful art swap unless someone also unpublishes them — ask Joey before touching live listings.
5. Do **not** recreate the product with `productCreate` / `productSet`, and do **not** only swap images in Shopify. A Shopify-only image change updates the gallery, not the file Printful prints. A recreated Shopify product is a new, unlinked listing; the old Printful sync still points at the old product.

There is **no Printful connector** in this bot. The Printful step has to be done in Printful’s dashboard (browser) or Printful’s API, after Joey approves the upload.

**For designs with no synced product (Saint Benedict, a new UG2 hoodie, AOP Covered):** create the product in Printful first, assign the print files, and sync it to this Shopify store as a **draft**. Then the Shopify listing is born already linked.

**For the 28 unlinked drafts:** either discard/archive them later (needs Joey’s yes) or recreate the ones he wants as real Printful products from Printful, then sync. Do not try to “attach” Printful fulfillment after the fact by editing SKUs or tags in Shopify.

## 6. Shopify tools that could create DRAFT products (and image upload limits)

These are documented for a later, approved pass. **They were not used.** None of them can attach Printful fulfillment. They are only appropriate for Shopify-only drafts (descriptions, lookbooks, placeholders), not for merch Printful must print.

There is **no dedicated `create-product` MCP tool** in the connected Shopify connector, despite some tool text referring to one.

| Tool | What it can do | Safe for a visual draft? | Printful-safe? |
| --- | --- | --- | --- |
| `graphql_mutation` → `productCreate` | Create a product with title, `descriptionHtml`, vendor, type, tags, `status: DRAFT`, and optional media. Default is unpublished; still set `status: DRAFT` explicitly. Only creates the initial variant; more variants need `productVariantsBulkCreate`. Docs: [productCreate](https://shopify.dev/docs/api/admin-graphql/latest/mutations/productCreate). | Yes, if status stays DRAFT and nothing is published. | No. New product is not Printful-synced. |
| `graphql_mutation` → `productSet` | Create or overwrite a product plus options and variants in one call; can set `DRAFT`. Docs: [productSet](https://shopify.dev/docs/api/admin-graphql/latest/mutations/productSet). | Same caveat. | No. |
| `create-digital-product` | Draft **digital** products (downloads or a link). | Wrong tool for tees. | No. |
| `bulk-update-product-status` | Flip many products to ACTIVE, DRAFT, or ARCHIVED. | Do not use without Joey’s yes. Would change the live catalog. | N/A (status only). |
| `add-to-collection` / `create-collection` | Organizing only. Existing merch collections are smart, so membership is by title rules, not manual adds. | Unused. | N/A. |

**Images cannot be uploaded from a local box path in one step.**

- `upload_file` opens a **picker on Joey’s device**. His browser sends the file to Shopify Files. The file never comes from `/workspace`. After he finishes, `get_uploaded_files` (or the widget update) returns the Shopify URL / file GID. To attach that file to a product without copying it, use `fileUpdate` with `referencesToAdd`. Passing a URL into `productCreate` media / `productCreateMedia` / `productSet` makes a copy.
- Admin GraphQL `stagedUploadsCreate` + `fileCreate` can upload from a **publicly reachable URL**, not from a local filesystem path. Local PNGs in `/workspace/marsharbel-designer/print/` would have to be hosted or handed to Joey in the picker first.
- So: Shopify can show draft products with images and variants, but the images have to be staged as Shopify Files (merchant picker or staged upload from a URL). That still does not put the design into Printful.

## 7. Practical next step (not done)

Nothing was uploaded or published. If Joey confirms this test store is the one to update, and says yes to Printful edits:

1. In Printful, update the already-synced drafts **Covered By His Blood Tee** and **Iron Sharpens Iron NIV Tee** to the UG2 print files (keep them DRAFT in Shopify).
2. In Printful, create and sync a **Saint Benedict** draft (UG2 option A).
3. Decide what to do with the ACTIVE typography ISI tee/hoodie/long sleeve so the live collection does not disagree with the new NIV/UG2 draft.
4. Leave the v5 drafts (By His Wounds, With His Stripes, It Is Finished, He Is Risen, Thorn Crown) as they are until those designs get a UG2 pass, or until Joey wants them published as v5.
5. Do not publish, and do not order samples, without Joey’s yes. Do not treat the 28 unlinked `dev-review` / blank-SKU drafts as Printful merch.

Confirm separately whether production sales happen on a different shop than `marsharbel-test.myshopify.com`.
