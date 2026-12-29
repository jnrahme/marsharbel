# Apparel in the Saint Charbel store

The [store](https://marsharbel.com/store) keeps a single English canonical URL. Its page description, social cards, WebPage structured data and entry in [llms.txt](https://marsharbel.com/llms.txt) distinguish the available tees, hoodies and gifts from the coming collections. Clothing previews have no price or offer markup. The section links resolve on the same page and do not need their own sitemap entries.

## What can visitors choose?

[Adults](https://marsharbel.com/store#vespers) opens the live tees and hoodies. [Kids](https://marsharbel.com/store#kids) opens the baby and toddler previews. Size, color, price and availability come from Shopify. The store compares the cart with the selected item and its unique Shopify SKU before leaving for checkout. Shipping is calculated at checkout.

[Vespers in layers](https://marsharbel.com/store#clothing) previews six designs on a jacket, crewneck, oversized high-neck tee, joggers and cap. The children’s collection includes five family designs and two gentler illustrations with verses from [Matthew 28:20](https://bible.usccb.org/bible/matthew/28) and [John 15:9](https://bible.usccb.org/bible/john/15). The medal motifs are printed on fabric. The previews identify illustrations and mockups. Each pair of joggers has a front, on-model and back view from Printful. Visitors can also turn the high-neck tees, baby one-pieces and toddler tees to see both prints.

## Where can I find fit and fabric details?

Open a Boxy Tee or oversized hoodie in the [store](https://marsharbel.com/store#vespers). The product view lists the fabric and fit below the size and quantity controls. The details follow Printful’s [Cotton Heritage MC1087 tee](https://www.printful.com/custom/mens/all/mens-box-tee-cotton-heritage-mc1087) and [Bella + Canvas 4719 hoodie](https://www.printful.com/custom/collections/streetwear/unisex-oversized-heavyweight-hoodie-bella-canvas-4719). The fiber proportions vary by hoodie color.

The store checks [Shopify’s product URL](https://shopify.dev/docs/api/storefront/latest/objects/Product#field-Product.fields.onlineStoreUrl) before offering a link to a separate Online Store page. The quantity, color and size stay visible beside the tote button. Before redirecting a buyer, the store checks the current catalog and the buyer’s tote again. Visitors can review the selection there even when the size controls are below the fold.

## Release checks

The public store tests cover all 76 views, their image descriptions, the canonical URL, social metadata and sitemap. Browser cases exercise direct links, image failures, reduced motion, missing size and color combinations, duplicate or missing SKUs, saved carts from the previous store version and changes to the cart during checkout. Use the existing store URL for IndexNow after deployment.
