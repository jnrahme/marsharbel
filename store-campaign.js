// Every way out to the shop says where it came from. It stands apart from store.js, which has a size limit.
// Without this file the shop's own address is used as it is.
(() => {
  // The address keeps each byte it already had.
  const campaign = (address, content) => {
    const [head, ...fragment] = address.split('#');
    if (/[?&]utm_source=/.test(head)) return address;
    const join = !head.includes('?') ? '?' : /[?&]$/.test(head) ? '' : '&';
    return [`${head}${join}utm_source=marsharbel&utm_medium=referral&utm_campaign=store&utm_content=${content}`, ...fragment].join('#');
  };
  window.storeCampaign = campaign;

  // The tag keeps only the word /checkout, never the cart's own address.
  window.storeLeave = address => {
    window.MarGrowth?.event('outbound_shopify', undefined, { link_path: '/checkout', transport_type: 'beacon' });
    return campaign(address, 'checkout');
  };

  // The link in an open piece, on the pages that have one (store-collection.js comes first).
  const detail = window.storeDetailLink;
  if (detail) window.storeDetailLink = (sheet, url) => detail(sheet, url && campaign(url, new URL(url, document.baseURI).pathname.split('/').pop()));
})();
