// Disabled by default. This helper only changes source-composed English pages.
export function shopLinkConfig(env) {
  if (env.SHOP_LINK_ENABLED !== '1') return null;
  if (!env.SHOP_LINK_URL) throw new Error('SHOP_LINK_URL is required when SHOP_LINK_ENABLED=1');
  let url;
  try { url = new URL(env.SHOP_LINK_URL); } catch { throw new Error('SHOP_LINK_URL must be an absolute HTTPS URL'); }
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('SHOP_LINK_URL must be HTTPS without credentials');
  return { url: url.href };
}
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function composeShopLink(html, config, fragment, copy) {
  if (!config) return html;
  if (!copy || typeof copy['shop.link.label'] !== 'string' || !copy['shop.link.label'].trim()) throw new Error('Missing shop.link.label copy');
  if ((html.match(/<\/footer>/g) || []).length !== 1) throw new Error('Shop link requires exactly one composed footer');
  if (html.includes('data-shop-link')) throw new Error('Shop link already present');
  const link = fragment.replace('{{url}}', escape(config.url)).replace('{{label}}', escape(copy['shop.link.label']));
  if (/\{\{/.test(link)) throw new Error('Unfilled shop-link fragment slot');
  return html.replace('</footer>', link + '\n</footer>');
}

// The existing /shop page gets its own CTA. An off build removes the source-only
// marker and preserves all served bytes; no destination reaches the browser.
export function composeShopPageLink(html, config, fragment, copy) {
  const marker = '<!-- shopify-launch-cta -->';
  if (html.split(marker).length !== 2) throw new Error('Shop page requires exactly one Shopify CTA marker');
  if (!config) return html.replace(/^[ \t]*<!-- shopify-launch-cta -->\n/m, '');
  const label = copy?.['shop.page.cta'];
  if (typeof label !== 'string' || !label.trim()) throw new Error('Missing shop.page.cta copy');
  const url = new URL(config.url);
  const isShopify = /^[a-z0-9][a-z0-9-]*[.]myshopify[.]com$/.test(url.hostname);
  if (url.protocol !== 'https:' || (!isShopify && url.hostname !== 'shop.marsharbel.com') ||
      url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash ||
      url.hostname === 'marsharbel-test.myshopify.com') throw new Error('Shop page needs an approved production Shopify homepage');
  return html.replace(marker, () => fragment.replace('{{url}}', () => escape(url.href)).replace('{{label}}', () => escape(label)));
}
