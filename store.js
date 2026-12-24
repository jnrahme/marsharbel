(() => {
  const STOREFRONT_ENDPOINT = 'https://aca2dx-ts.myshopify.com/api/2025-01/graphql.json';
  const STOREFRONT_PUBLIC_TOKEN = 'eeee526a4052a1baf451124feaf56b51';
  const CART_KEY = 'cartId';
  const POLICY_FALLBACK = {
    refund: 'https://aca2dx-ts.myshopify.com/policies/refund-policy',
    shipping: 'https://aca2dx-ts.myshopify.com/policies/shipping-policy',
    privacy: 'https://aca2dx-ts.myshopify.com/policies/privacy-policy',
    terms: 'https://aca2dx-ts.myshopify.com/policies/terms-of-service'
  };
  const COLLECTION_HANDLES = [
    'all',
    'home-gifts',
    'saint-charbel',
    'iron-sharpens-iron',
    'jesus-mary',
    'hoodies-crewnecks'
  ];

  const els = {
    filters: document.getElementById('store-filters'),
    status: document.getElementById('store-status'),
    error: document.getElementById('store-error'),
    retry: document.getElementById('store-retry'),
    comingSoon: document.getElementById('store-coming-soon'),
    skeleton: document.getElementById('store-skeleton'),
    grid: document.getElementById('store-grid'),
    cartOpen: document.getElementById('store-cart-open'),
    cartClose: document.getElementById('store-cart-close'),
    drawer: document.getElementById('store-cart-drawer'),
    lines: document.getElementById('store-cart-lines'),
    empty: document.getElementById('store-cart-empty'),
    total: document.getElementById('store-cart-total'),
    checkout: document.getElementById('store-checkout'),
    policyRefund: document.getElementById('store-policy-refund'),
    policyShipping: document.getElementById('store-policy-shipping'),
    policyPrivacy: document.getElementById('store-policy-privacy'),
    policyTerms: document.getElementById('store-policy-terms')
  };

  if (!els.grid || !els.filters) return;

  let copy = {};
  let products = [];
  let collections = {};
  let activeCollection = 'all';
  let cart = null;
  let lastFocus = null;

  const t = (key) => copy[key] || '';

  const money = (amount, currency) => {
    const value = Number(amount);
    try {
      return new Intl.NumberFormat(document.documentElement.lang || 'en', {
        style: 'currency',
        currency: currency || 'USD'
      }).format(value);
    } catch (err) {
      return '$' + value.toFixed(2);
    }
  };

  const shopifyImage = (url) => {
    if (!url) return '';
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' && parsed.hostname === 'cdn.shopify.com' ? parsed.href : '';
    } catch (err) {
      return '';
    }
  };

  const comingSoonProduct = (product) => {
    const title = String(product.title || '');
    return product.availableForSale === false || /coming soon/i.test(title);
  };

  async function storefront(query, variables) {
    const response = await fetch(STOREFRONT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Storefront-Access-Token': STOREFRONT_PUBLIC_TOKEN
      },
      body: JSON.stringify({ query, variables: variables || {} })
    });
    if (!response.ok) throw new Error('storefront');
    const payload = await response.json();
    if (payload.errors && payload.errors.length) throw new Error('storefront');
    return payload.data;
  }

  const CATALOG_QUERY = `query StoreCatalog {
    shop {
      refundPolicy { url }
      shippingPolicy { url }
      privacyPolicy { url }
      termsOfService { url }
    }
    collections(first: 20) {
      nodes {
        handle
        products(first: 50) { nodes { id } }
      }
    }
    products(first: 50) {
      nodes {
        id
        handle
        title
        availableForSale
        featuredImage { url altText }
        priceRange { minVariantPrice { amount currencyCode } }
        variants(first: 25) {
          nodes {
            id
            title
            availableForSale
            price { amount currencyCode }
            image { url altText }
          }
        }
        collections(first: 10) { nodes { handle } }
      }
    }
  }`;

  const CART_FIELDS = `id checkoutUrl totalQuantity
    cost { subtotalAmount { amount currencyCode } totalAmount { amount currencyCode } }
    lines(first: 50) {
      nodes {
        id
        quantity
        merchandise {
          ... on ProductVariant {
            id
            title
            image { url altText }
            price { amount currencyCode }
            product { title featuredImage { url altText } }
          }
        }
      }
    }`;

  function setStatus(text) {
    if (els.status) els.status.textContent = text || '';
  }

  function showLoading() {
    els.error.hidden = true;
    els.comingSoon.hidden = true;
    els.grid.hidden = true;
    els.skeleton.hidden = false;
    setStatus(t('loading'));
  }

  function showError() {
    els.skeleton.hidden = true;
    els.grid.hidden = true;
    els.comingSoon.hidden = true;
    els.error.hidden = false;
    setStatus('');
  }

  function httpsUrl(value) {
    if (!value) return '';
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' ? parsed.href : '';
    } catch (err) {
      return '';
    }
  }

  function applyPolicies(shop) {
    const map = [
      [els.policyRefund, shop && shop.refundPolicy && shop.refundPolicy.url, POLICY_FALLBACK.refund],
      [els.policyShipping, shop && shop.shippingPolicy && shop.shippingPolicy.url, POLICY_FALLBACK.shipping],
      [els.policyPrivacy, shop && shop.privacyPolicy && shop.privacyPolicy.url, POLICY_FALLBACK.privacy],
      [els.policyTerms, shop && shop.termsOfService && shop.termsOfService.url, POLICY_FALLBACK.terms]
    ];
    map.forEach(([node, live, fallback]) => {
      if (node) node.href = httpsUrl(live) || fallback;
    });
  }

  function productsFor(handle) {
    if (handle === 'all') return products;
    const ids = collections[handle] || [];
    return products.filter((product) => ids.indexOf(product.id) !== -1);
  }

  function selectedVariant(card) {
    const select = card.querySelector('select');
    const product = products.find((item) => item.id === card.dataset.productId);
    if (!product) return null;
    const variants = product.variants.nodes || [];
    if (!select) return variants[0] || null;
    return variants.find((variant) => variant.id === select.value) || variants[0] || null;
  }

  function renderCard(product) {
    const card = document.createElement('article');
    card.className = 'store-card';
    card.dataset.productId = product.id;
    const soon = comingSoonProduct(product);
    const variants = (product.variants && product.variants.nodes) || [];
    const first = variants[0] || null;
    const imageUrl = shopifyImage(
      (first && first.image && first.image.url) ||
      (product.featuredImage && product.featuredImage.url)
    );
    const media = document.createElement('div');
    media.className = 'store-card-media';
    if (imageUrl) {
      const img = document.createElement('img');
      img.src = imageUrl;
      img.alt = (product.featuredImage && product.featuredImage.altText) || product.title;
      img.loading = 'lazy';
      img.decoding = 'async';
      media.append(img);
    }
    if (soon) {
      const badge = document.createElement('span');
      badge.className = 'store-badge';
      badge.textContent = t('comingSoon');
      media.append(badge);
    }
    const body = document.createElement('div');
    body.className = 'store-card-body';
    const title = document.createElement('h3');
    title.textContent = product.title;
    const price = document.createElement('p');
    price.className = 'store-price';
    const priceSource = first && first.price ? first.price : product.priceRange.minVariantPrice;
    price.textContent = money(priceSource.amount, priceSource.currencyCode);
    body.append(title, price);
    if (variants.length > 1) {
      const label = document.createElement('label');
      label.textContent = t('variant');
      const select = document.createElement('select');
      select.setAttribute('aria-label', t('variant'));
      variants.forEach((variant) => {
        const option = document.createElement('option');
        option.value = variant.id;
        option.textContent = variant.title;
        option.disabled = variant.availableForSale === false;
        select.append(option);
      });
      select.addEventListener('change', () => {
        const variant = selectedVariant(card);
        if (variant && variant.price) {
          price.textContent = money(variant.price.amount, variant.price.currencyCode);
        }
        const nextImage = shopifyImage(variant && variant.image && variant.image.url);
        const img = media.querySelector('img');
        if (img && nextImage) img.src = nextImage;
      });
      label.append(select);
      body.append(label);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn primary';
    if (soon) {
      button.disabled = true;
      button.textContent = t('comingSoon');
    } else {
      button.textContent = t('addToCart');
      button.addEventListener('click', () => addProduct(card, button));
    }
    body.append(button);
    card.append(media, body);
    return card;
  }

  function renderCatalog() {
    const list = productsFor(activeCollection);
    els.skeleton.hidden = true;
    els.error.hidden = true;
    if (!list.length) {
      els.grid.hidden = true;
      els.grid.replaceChildren();
      els.comingSoon.hidden = false;
      setStatus('');
      return;
    }
    els.comingSoon.hidden = true;
    els.grid.replaceChildren(...list.map(renderCard));
    els.grid.hidden = false;
    setStatus('');
  }

  function setFilter(handle) {
    activeCollection = COLLECTION_HANDLES.indexOf(handle) === -1 ? 'all' : handle;
    els.filters.querySelectorAll('.store-filter').forEach((button) => {
      const on = button.dataset.collection === activeCollection;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderCatalog();
  }

  function persistCart(next) {
    cart = next;
    if (next && next.id) localStorage.setItem(CART_KEY, next.id);
    else localStorage.removeItem(CART_KEY);
    renderCart();
  }

  function renderCart() {
    const lines = cart && cart.lines && cart.lines.nodes ? cart.lines.nodes : [];
    els.lines.replaceChildren();
    if (!lines.length) {
      els.empty.hidden = false;
      els.checkout.hidden = true;
      els.checkout.removeAttribute('href');
      els.total.textContent = money(0, 'USD');
      if (els.cartOpen) els.cartOpen.textContent = t('openCart');
      return;
    }
    els.empty.hidden = true;
    lines.forEach((line) => {
      const merch = line.merchandise || {};
      const product = merch.product || {};
      const row = document.createElement('div');
      row.className = 'store-cart-line';
      const imageUrl = shopifyImage(
        (merch.image && merch.image.url) ||
        (product.featuredImage && product.featuredImage.url)
      );
      if (imageUrl) {
        const img = document.createElement('img');
        img.src = imageUrl;
        img.alt = (merch.image && merch.image.altText) || product.title || '';
        row.append(img);
      }
      const info = document.createElement('div');
      info.className = 'store-cart-line-copy';
      const title = document.createElement('h3');
      title.textContent = product.title || '';
      const variant = document.createElement('p');
      variant.textContent = merch.title && merch.title !== product.title ? merch.title : '';
      const price = document.createElement('p');
      if (merch.price) price.textContent = money(merch.price.amount, merch.price.currencyCode);
      info.append(title, variant, price);
      const qty = document.createElement('div');
      qty.className = 'store-qty';
      const minus = document.createElement('button');
      minus.type = 'button';
      minus.setAttribute('aria-label', t('decrease'));
      minus.textContent = '\u2212';
      minus.addEventListener('click', () => updateLine(line.id, line.quantity - 1));
      const count = document.createElement('span');
      count.textContent = String(line.quantity);
      const plus = document.createElement('button');
      plus.type = 'button';
      plus.setAttribute('aria-label', t('increase'));
      plus.textContent = '+';
      plus.addEventListener('click', () => updateLine(line.id, line.quantity + 1));
      qty.append(minus, count, plus);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn subtle';
      remove.textContent = t('remove');
      remove.addEventListener('click', () => removeLine(line.id));
      row.append(info, qty, remove);
      els.lines.append(row);
    });
    const subtotal = cart.cost && (cart.cost.subtotalAmount || cart.cost.totalAmount);
    els.total.textContent = subtotal ? money(subtotal.amount, subtotal.currencyCode) : money(0, 'USD');
    if (cart.checkoutUrl) {
      els.checkout.hidden = false;
      els.checkout.href = cart.checkoutUrl;
    }
    if (els.cartOpen) {
      els.cartOpen.textContent = t('openCart') + ' (' + String(cart.totalQuantity || lines.length) + ')';
    }
  }

  function openCart() {
    lastFocus = document.activeElement;
    els.drawer.hidden = false;
    document.body.classList.add('store-cart-open');
    els.cartClose.focus();
  }

  function closeCart() {
    els.drawer.hidden = true;
    document.body.classList.remove('store-cart-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  async function loadCart() {
    const id = localStorage.getItem(CART_KEY);
    if (!id) {
      persistCart(null);
      return;
    }
    try {
      const data = await storefront(
        `query StoreCart($id: ID!) { cart(id: $id) { ${CART_FIELDS} } }`,
        { id }
      );
      persistCart(data.cart);
    } catch (err) {
      persistCart(null);
    }
  }

  async function createCart(variant) {
    const created = await storefront(
      `mutation StoreCartCreate($input: CartInput) {
        cartCreate(input: $input) { cart { ${CART_FIELDS} } userErrors { message } }
      }`,
      { input: { lines: [{ merchandiseId: variant.id, quantity: 1 }] } }
    );
    persistCart(created.cartCreate.cart);
  }

  async function addProduct(card, button) {
    const variant = selectedVariant(card);
    if (!variant || variant.availableForSale === false) return;
    button.disabled = true;
    button.textContent = t('adding');
    try {
      if (!cart || !cart.id) {
        await createCart(variant);
      } else {
        const added = await storefront(
          `mutation StoreCartAdd($cartId: ID!, $lines: [CartLineInput!]!) {
            cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } userErrors { message } }
          }`,
          { cartId: cart.id, lines: [{ merchandiseId: variant.id, quantity: 1 }] }
        );
        if (added.cartLinesAdd.userErrors?.length || !added.cartLinesAdd.cart) {
          await createCart(variant);
        } else {
          persistCart(added.cartLinesAdd.cart);
        }
      }
      openCart();
      setStatus(t('cartUpdated'));
    } catch (err) {
      setStatus(t('error'));
    } finally {
      button.disabled = false;
      button.textContent = t('addToCart');
    }
  }

  async function updateLine(lineId, quantity) {
    if (!cart || !cart.id) return;
    if (quantity < 1) return removeLine(lineId);
    try {
      const data = await storefront(
        `mutation StoreCartUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
          cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } userErrors { message } }
        }`,
        { cartId: cart.id, lines: [{ id: lineId, quantity }] }
      );
      persistCart(data.cartLinesUpdate.cart);
    } catch (err) {
      setStatus(t('error'));
    }
  }

  async function removeLine(lineId) {
    if (!cart || !cart.id) return;
    try {
      const data = await storefront(
        `mutation StoreCartRemove($cartId: ID!, $lineIds: [ID!]!) {
          cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ${CART_FIELDS} } userErrors { message } }
        }`,
        { cartId: cart.id, lineIds: [lineId] }
      );
      persistCart(data.cartLinesRemove.cart);
    } catch (err) {
      setStatus(t('error'));
    }
  }

  async function loadCatalog() {
    showLoading();
    try {
      const copyResponse = await fetch('/locales/en/store-copy.json', { credentials: 'omit' });
      if (!copyResponse.ok) throw new Error('copy');
      copy = (await copyResponse.json()).copy || {};
      const data = await storefront(CATALOG_QUERY);
      products = (data.products && data.products.nodes) || [];
      collections = {};
      ((data.collections && data.collections.nodes) || []).forEach((collection) => {
        collections[collection.handle] = ((collection.products && collection.products.nodes) || []).map((node) => node.id);
      });
      applyPolicies(data.shop);
      renderCatalog();
      renderCart();
    } catch (err) {
      showError();
    }
  }

  els.filters.addEventListener('click', (event) => {
    const button = event.target.closest('.store-filter');
    if (button) setFilter(button.dataset.collection);
  });
  els.retry.addEventListener('click', () => loadCatalog());
  els.cartOpen.addEventListener('click', openCart);
  els.cartClose.addEventListener('click', closeCart);
  els.drawer.addEventListener('click', (event) => {
    if (event.target.hasAttribute('data-cart-close')) closeCart();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.drawer.hidden) closeCart();
  });
  els.checkout.addEventListener('click', (event) => {
    if (!cart || !cart.checkoutUrl) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    window.location.href = cart.checkoutUrl;
  });

  loadCatalog().then(() => loadCart());
})();
