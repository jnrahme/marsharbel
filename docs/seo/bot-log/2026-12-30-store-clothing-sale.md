# Clothing in the Saint Charbel store

The [store](https://marsharbel.com/store) keeps its English canonical URL. The page description, social cards and generated store entry in llms.txt distinguish clothing for sale from the previews of art prints and prayer candles. The two sections and product sheets use fragments on this page. They do not add sitemap URLs.

[Adults](https://marsharbel.com/store#clothing) has six designs each for denim jackets, crewnecks, high-neck tees, printed joggers and trucker caps. [Kids](https://marsharbel.com/store#kids) has seven designs each for baby one-pieces and toddler tees. The public US Storefront catalog on December 30 contained 192 available variants across those 44 products. The original Vespers rail kept its eleven garments. The grid’s Adults filter includes those eleven and the thirty new adult garments.

The existing WebPage structured data gains an ItemList from the same catalog read that fills the grid. Only purchasable products enter the list. Each price range and offer count uses available variants with validated SKUs. A failed read removes the list. No prices, ratings or stock counts are written into the static page.

The product sheet shows the assigned photo first and uses the blank and color codes in the SKU for fabric and fit. Six retired embroidered joggers stay excluded. The new printed joggers have different handles.

## On sale in groups

The clothes go on sale in several small releases. The first group is the crewneck, the denim jacket and the trucker cap in all six designs: 18 pieces. The second is the high-neck tee and the printed joggers: 12 pieces. The third is the baby one-piece and the toddler tee: 14 pieces. Until its release a piece was shown with "Coming soon", without a price, a button, a place in the grid or in the structured data. The handles of such pieces stand in `data-previews` on the grid in `src/pages/store.html`. A later release takes its handles out of that list, shortens `LATER` in `tests/store-sale.spec.js` and adapts the page description.

This change is local. After deployment, verify the rendered store and submit its canonical URL to IndexNow.
