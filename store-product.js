/* One piece on its own page. The page is complete without this script; from the shop come only price, sizes and stock,
   and with them the product data for search engines. The one cart of the site stays in /store. See AGENTS.md. */
(() => {
  const STOREFRONT_ENDPOINT = 'https://aca2dx-ts.myshopify.com/api/2026-10/graphql.json';
  const STOREFRONT_PUBLIC_TOKEN = 'eeee526a4052a1baf451124feaf56b51';
  const main = document.querySelector('.product'), $ = find => main.querySelector(find), words = {}, parts = document.getElementById('product-parts'), types = parts.dataset;
  parts.content.querySelectorAll('[data-word]').forEach(p => { words[p.dataset.word] = p.textContent; });
  const { handle, shows } = main.dataset, address = document.querySelector('link[rel="canonical"]').href;
  const QUERY = 'query StoreProduct($handle: String!) { product(handle: $handle) { title availableForSale variants(first: 100) { nodes { id sku availableForSale price { amount currencyCode } selectedOptions { name value } } } } }';

  async function ask() {
    for (let round = 0; ; round++) {
      try {
        const reply = await fetch(STOREFRONT_ENDPOINT, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': STOREFRONT_PUBLIC_TOKEN },
          body: JSON.stringify({ query: QUERY, variables: { handle } }), signal: AbortSignal.timeout?.(15000)
        });
        const body = await reply.json();
        if (!reply.ok || !body.data || body.errors) throw new Error(reply.status);
        return body.data.product;
      } catch (error) {
        if (round || error.name === 'TimeoutError') throw error;
        await new Promise(done => { setTimeout(done, 600); });
      }
    }
  }
  const make = (tag, name, text) => Object.assign(document.createElement(tag), { className: name, textContent: text });
  function money({ price, currency }) {
    try { return new Intl.NumberFormat('en', { style: 'currency', currency, minimumFractionDigits: Number.isInteger(price) ? 0 : undefined }).format(price); }
    catch { return `${price.toFixed(2)} ${currency}`; }
  }
  /* The store sorts and measures sizes in the same way. */
  const numbers = size => (size.match(/\d+(\.\d+)?/g) || []).map(Number);
  const natural = (a, b) => { const x = numbers(a.size), y = numbers(b.size), i = x.findIndex((n, at) => n !== y[at]); return i < 0 ? 0 : x[i] - (y[i] ?? 1e9); };
  const sign = size => size.toLowerCase().replace(/[″"”]/g, '').replace(/×/g, 'x').trim().replace(/\s+/g, '-');
  function measure(size) {
    const fixed = Object.keys(words).find(key => key.startsWith('measure.') && key.endsWith(`.${sign(size)}`));
    if (fixed) return words[fixed];
    const inches = /^([\d.]+)x([\d.]+)$/.exec(sign(size)), cm = n => String(Math.round(n * 25.4) / 10);
    return inches && words['measure.any'] ? words['measure.any'].replace('{inches}', `${inches[1]} × ${inches[2]}`).replace('{cm}', `${cm(inches[1])} × ${cm(inches[2])}`) : '';
  }
  /* Search engines get exactly what the visitor reads: the same names, sizes, prices and stock. */
  function describe(variants) {
    const name = $('h1').textContent, description = document.querySelector('meta[name="description"]').content;
    const image = [...main.querySelectorAll('.product-shot')].map(img => new URL(img.getAttribute('src'), address).href);
    const product = v => ({
      '@type': types.product, name: [name, v.size].filter(Boolean).join(', '), description, image,
      ...(v.sku && !/\s/.test(v.sku) && { sku: v.sku }), ...(v.sized && { size: v.size }),
      offers: {
        '@type': types.offer, url: variants.length > 1 ? `${address}?variant=${v.id}` : address, price: v.price.toFixed(2), priceCurrency: v.currency,
        availability: 'https://schema.org/' + (v.open ? 'InStock' : 'OutOfStock'), itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': types.seller, name: 'marsharbel.com', url: 'https://marsharbel.com/' }
      }
    });
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({ '@context': 'https://schema.org', ...(variants.length > 1 ? {
      '@type': 'ProductGroup', name, description, url: address, image, productGroupID: handle,
      ...(variants.every(v => v.sized) && { variesBy: ['https://schema.org/size'] }), hasVariant: variants.map(product)
    } : product(variants[0])) });
    document.head.append(script);
  }
  function show(product) {
    const price = $('.product-price'), buy = $('.product-buy'), list = $('.product-sizes');
    const soon = /coming soon/i.test(product?.title), variants = (product?.variants.nodes || []).map(v => {
      const picks = v.selectedOptions.filter(o => o.value !== types.only);
      return { id: v.id.split('/').pop(), sku: v.sku, open: product.availableForSale && v.availableForSale, price: Number(v.price.amount), currency: v.price.currencyCode, size: picks.map(o => o.value).join(', '), sized: picks.length === 1 && /^size$/i.test(picks[0].name) };
    }).sort(natural);
    $('.product-elsewhere').hidden = true;
    if (soon || !variants.some(v => v.open)) { price.textContent = words[soon ? 'list.soon' : 'list.out']; buy.hidden = true; }
    if (soon || !variants.length || variants.some(v => !(v.price > 0))) return;
    /* A search result may ask for one size: /store/<handle>?variant=<number at Shopify>. */
    const wish = new URLSearchParams(location.search).get('variant');
    const now = variants.find(v => v.id === wish) || variants.find(v => v.open && v.size === shows) || variants.find(v => v.open) || variants[0];
    if (!buy.hidden) price.replaceChildren(now.open ? money(now) : words['list.out'], ...(now.size ? [' ', make('small', '', now.size)] : []));
    if (variants.length > 1) {
      list.replaceChildren(...variants.map(v => {
        const row = make('li', '', '');
        if (v === now) row.setAttribute('aria-current', 'true');
        row.append(make('b', '', v.size), ' ', make('span', '', measure(v.size)), ' ', make('strong', '', v.open ? money(v) : words['list.out']));
        return row;
      }));
      list.hidden = false;
    }
    describe(variants);
  }
  ask().then(show).catch(() => { $('.product-price').textContent = words['trouble.shop']; });
})();
