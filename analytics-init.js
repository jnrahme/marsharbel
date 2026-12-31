(function () {
  if (location.hostname !== 'marsharbel.com' && location.hostname !== 'www.marsharbel.com') return;
  // Page views include the current address and referrer. A subscription or
  // sign-in link must never reach the tag, even when its value is malformed.
  function privateLink(address) {
    if (!address) return false;
    const url = new URL(address);
    // The feedback source can itself be an encoded private address.
    if (url.searchParams.has('page')) {
      try { if (/\/feedback(?:\.html)?\/?$/i.test(decodeURIComponent(url.pathname))) return true; }
      catch { return true; }
    }
    const hash = new URLSearchParams(url.hash.slice(1));
    return ['token', 'token_hash', 'access_token', 'refresh_token'].some(key => url.searchParams.has(key) || hash.has(key));
  }
  if (privateLink(location.href) || privateLink(document.referrer)) return;
  // The project's own robots are no visitors: they carry the marker, or at least the sign of every browser that a program steers.
  var isRobot = function () { return !!window.__MARSHARBEL_QA__ || (typeof navigator === 'object' && navigator.webdriver === true); };
  var tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=G-CJX1M0VFKP';
  document.head.appendChild(tag);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  if (isRobot()) window.gtag('set', { traffic_type: 'internal' });
  window.gtag('config', 'G-CJX1M0VFKP');
  // Finite event vocabulary. Never copy page URLs, form fields or arbitrary
  // parameters into analytics. QA runs produce no growth events.
  // The only calendar files the tag may hear of.
  var calendarPaths = ['/saint-charbel-22nd-2027.ics', '/saint-charbel-nine-days-2026.ics'];
  // The only shop addresses the tag may hear of. Add a piece here when it gets a link to the shop.
  var shopPaths = [
    'ave-maria-mug', 'ave-maria-tote-bag', 'iron-sharpens-iron-gift-bag',
    'iron-sharpens-iron-mug-black', 'iron-sharpens-iron-mug-white', 'iron-sharpens-iron-poster',
    'iron-sharpens-iron-sticker', 'jesus-saves-mug', 'jesus-saves-tote-bag',
    'pray-for-us-tumbler', 'saint-charbel-classic-t-shirt-coming-soon', 'saint-charbel-organic-tote-bag',
    'saint-charbel-prayer-mug', 'saint-charbel-winter-chapel-mug'
  ].map(function (handle) { return '/products/' + handle; }).concat('/collections/all', '/policies/refund-policy',
    '/policies/shipping-policy', '/policies/privacy-policy', '/policies/terms-of-service', '/checkout');
  window.MarGrowth = {
    event: function (name, method, fields) {
      if (isRobot() || typeof window.gtag !== 'function') return false;
      if (!['daily_prayer_signup', 'share', 'testimony_submit', 'outbound_youtube', 'outbound_shopify', 'calendar_download'].includes(name)) return false;
      var params = {};
      if (name === 'share') {
        if (!['native', 'copy', 'facebook', 'x', 'whatsapp', 'telegram', 'viber', 'email', 'pinterest', 'line', 'vk'].includes(method)) return false;
        params.method = method;
      }
      if (name === 'calendar_download') {
        var file = calendarPaths.indexOf(fields && fields.link_path);
        if (file < 0 || fields.file_name !== calendarPaths[file].slice(1)) return false;
        params.file_name = calendarPaths[file].slice(1);
        params.link_path = calendarPaths[file];
      }
      if (name === 'outbound_shopify') {
        var at = shopPaths.indexOf(fields && fields.link_path);
        if (at < 0) return false;
        params.link_domain = 'aca2dx-ts.myshopify.com';
        params.link_path = shopPaths[at];
        if (fields.transport_type === 'beacon') params.transport_type = 'beacon';
      }
      try { window.gtag('event', name, params); return true; } catch (_) { return false; }
    }
  };
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || (event.button !== undefined && event.button !== 0)) return;
    var link = event.target && event.target.closest && event.target.closest('a[href]');
    if (!link) return;
    var url;
    try { url = new URL(link.href, location.href); } catch (_) { return; }
    if ((url.protocol === 'https:' || url.protocol === 'http:') &&
        /^(?:www\.|m\.)?(?:youtube\.com|youtu\.be)$/.test(url.hostname)) {
      window.MarGrowth.event('outbound_youtube');
    }
    if (url.origin === location.origin && calendarPaths.indexOf(url.pathname) >= 0) {
      window.MarGrowth.event('calendar_download', undefined, { file_name: url.pathname.slice(1), link_path: url.pathname });
    }
    if (url.protocol === 'https:' && url.hostname === 'aca2dx-ts.myshopify.com') {
      window.MarGrowth.event('outbound_shopify', undefined, { link_path: url.pathname });
    }
  });
})();
