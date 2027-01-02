// Scenes share one media-query-like signal. The angel can read the saved
// choice before it knows whether a graphics card is available.
window.scMotion = (function () {
  var motion, button, ready, stopped = false, late = false, sawStop = false, plain = false;
  var root = document.documentElement, key = 'scStill', system, colors, news, supportsMenu, words;
  // The language of the page is the one of its own address, as in nav.js. Whoever translates the page can write another one into it before any script runs.
  var folder = /^[^:]+:\/\/[^\/]+\/([a-z]{2}|zh-Hans)(?=[\/?#]|$)/.exec((document.querySelector('link[rel="canonical"]') || window.location).href), own = folder ? folder[1] : 'en';
  function required() {
    // Scenes that gave way to the colors of the system come back with the next page. Until then there is nothing to start.
    plain = plain || colors.matches;
    return !supportsMenu || late || plain || document.body.classList.contains('sc-plain') ||
      system.matches || !!(navigator.connection && navigator.connection.saveData);
  }
  function label() {
    if (!button) return;
    // A browser that translates the page itself names a language the site may not have. Then the last words stay.
    // If the button had none yet, because its scene starts later, it takes those of the page's own language.
    var all = window.SC_MENU_WORDS || {};
    words = all[root.lang] || words || all[own];
    var name = words && words[stopped ? 'motion.play' : 'motion.stop'];
    button.hidden = required() || !name;
    if (name) {
      button.title = name;
      button.setAttribute('aria-label', name);
    }
  }
  function update() {
    var still = motion.matches;
    var changed = root.hasAttribute('data-sc-still') !== still || (sawStop && !still);
    sawStop = still;
    if (still) root.setAttribute('data-sc-still', '');
    else root.removeAttribute('data-sc-still');
    label();
    if (changed) motion.dispatchEvent(new Event('change'));
  }
  function read() {
    try { stopped = localStorage.getItem(key) === '1'; } catch (_) { /* Storage is optional. */ }
    update();
  }
  function join() {
    var toggle = document.querySelector('#sc-bar .sc-menu-btn');
    if (!toggle) return;
    ready.disconnect();
    var start = document.createElement('div'), focused = document.activeElement === toggle;
    start.className = 'sc-menu-start';
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'sc-motion';
    button.addEventListener('click', function () {
      if (required()) return;
      stopped = !stopped;
      try {
        if (stopped) localStorage.setItem(key, '1');
        else localStorage.removeItem(key);
      } catch (_) { /* Keep the choice in memory. */ }
      update();
    });
    late = false;
    update();
    toggle.before(start);
    start.append(toggle, button);
    if (focused) toggle.focus({ preventScroll: true });
    new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ['lang'] });
  }
  function listen(media) {
    if (media && media.addEventListener) media.addEventListener('change', update);
    else if (media && media.addListener) media.addListener(update);
  }
  function init() {
    motion = document.createTextNode('');
    system = matchMedia('(prefers-reduced-motion:reduce)');
    colors = matchMedia('(forced-colors:active)');
    supportsMenu = matchMedia('(scripting:enabled)').matches;
    Object.defineProperty(motion, 'matches', { get: function () {
      // A frame can see a stop before the media event arrives. Even if that
      // event never comes, the scene will need the next signal to resume.
      var still = required() || stopped;
      if (still) sawStop = true;
      return still;
    } });
    read();
    // Chromium says nothing to a list that somebody has read between the change and its news, and the scenes read `system` in every
    // frame. So the news comes to lists that nobody reads.
    news = ['(prefers-reduced-motion:reduce)', '(forced-colors:active)'].map(function (q) { return matchMedia(q); });
    news.forEach(listen);
    listen(navigator.connection);
    addEventListener('storage', function (e) { if (e.key === key || e.key === null) read(); });
    addEventListener('pageshow', function (e) { if (e.persisted) read(); });
    new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    // When the plain links return without the menu, let the scene rest too.
    setTimeout(function () {
      if (!document.querySelector('#sc-bar .sc-menu-btn')) { late = true; update(); }
    }, 4000);
  }
  return function (readOnly) {
    if (!motion) init();
    if (!readOnly && supportsMenu && !ready) {
      ready = new MutationObserver(join);
      var bar = document.querySelector('.topbar');
      if (bar) ready.observe(bar, { childList: true, subtree: true });
      join();
    }
    return motion;
  };
})();

// A saved stop also holds where no scene asks for it, because its script is missing or the page has none: the cards of such a page
// still come in with a movement of the style sheet.
(function () {
  function hold() {
    try { if (localStorage.getItem('scStill') === '1') window.scMotion('read'); } catch (_) { /* Storage is optional. */ }
  }
  if (document.body) hold();
  else document.addEventListener('DOMContentLoaded', hold);
  window.addEventListener('storage', hold);
  window.addEventListener('pageshow', hold);
})();

// The children's shelf and its translated pages all load this deferred script.
// Keep the scene out of the first image's fetch and paint.
(function () {
  if (!document.querySelector('body.is-story-shelf')) return;
  function ready() {
    if (getComputedStyle(document.body).getPropertyValue('--sc-scene').trim() !== 'shelf' || !window.IntersectionObserver || !window.ResizeObserver) return;
    var main = document.querySelector('main');
    var photo = main && main.querySelector('img'), observer, limit, started;
    function start() {
      if (started) return;
      started = true;
      if (observer) observer.disconnect();
      clearTimeout(limit);
      var script = document.createElement('script');
      script.src = '/shelf.js';
      document.head.appendChild(script);
    }
    function afterPaint() { requestAnimationFrame(function () { requestAnimationFrame(start); }); }
    if (!photo) return afterPaint();
    if (photo.getBoundingClientRect().top >= innerHeight) {
      // The first shelf cover can be lazy and far below the opening.
      // Wait for it if already loading, without initiating a new fetch.
      limit = setTimeout(afterPaint, 650);
      if (photo.decode && photo.currentSrc) photo.decode().then(afterPaint, afterPaint);
      return;
    }
    // A small picture may never win LCP. Also allow engines without that entry.
    limit = setTimeout(afterPaint, 800);
    if (window.PerformanceObserver && (PerformanceObserver.supportedEntryTypes || []).indexOf('largest-contentful-paint') !== -1) {
      observer = new PerformanceObserver(function (entries) {
        if (entries.getEntries().some(function (e) { return e.element === photo; })) afterPaint();
      });
      observer.observe({ type: 'largest-contentful-paint', buffered: true });
    }
  }
  if (document.readyState === 'complete') ready();
  else addEventListener('load', ready, { once: true });
})();

(function () {
  if (window.__scTranslateInitialized) return;
  window.__scTranslateInitialized = true;

  var runtimeLabelNode = document.getElementById('sc-runtime-labels');
  var runtimeLabels = runtimeLabelNode ? JSON.parse(runtimeLabelNode.textContent) : null;
  function runtimeText(key, fallback) { return runtimeLabels && runtimeLabels[key] || fallback; }

  function isPrivacyPolicyPath(pathname) {
    return /\/privacy-policy(?:\.html)?$/.test(pathname || '');
  }

  function isTermsOfServicePath(pathname) {
    return /\/terms-of-service(?:\.html)?$/.test(pathname || '');
  }

  function isPrivacyPolicyHref(href) {
    if (!href) return false;
    try {
      return isPrivacyPolicyPath(new URL(href, window.location.href).pathname);
    } catch (_) {
      return false;
    }
  }

  function isTermsOfServiceHref(href) {
    if (!href) return false;
    try {
      return isTermsOfServicePath(new URL(href, window.location.href).pathname);
    } catch (_) {
      return false;
    }
  }

  function findOrCreateFooter() {
    // Reuse an existing footer landmark: the site fragment emits footer.footer,
    // the international topic template emits <footer class="shell"> after main.
    // Creating a second footer fails landmark-no-duplicate-contentinfo (#656).
    var footer = document.querySelector('footer.footer');
    if (!footer) {
      var mainEl = document.querySelector('main');
      var sib = mainEl && mainEl.nextElementSibling;
      if (sib && sib.tagName === 'FOOTER') {
        footer = sib;
      }
    }
    if (!footer) {
      var last = document.body.lastElementChild;
      if (last && last.tagName === 'FOOTER') {
        footer = last;
      }
    }
    if (!footer) {
      footer = document.createElement('footer');
      footer.className = 'footer';
      document.body.appendChild(footer);
    }
    return footer;
  }

  function addSponsorCredit(shell) {
    var routes = window.SC_LOCALE_ROUTES;
    var destinations = routes && routes.topics && routes.topics['/sponsors'];
    var lang = document.documentElement.lang;
    if (!destinations || !destinations[lang] || !routes.sponsorLabels || !routes.sponsorLabels[lang] ||
        shell.parentElement.querySelector('.sponsor-line') || document.querySelector('.is-story-page, [data-novena-day-pages]') ||
        /novena|neuvaine|nowenna|novene|vigil|candle|checkout|prayer-request|secret-prayers/.test(location.pathname)) return;
    var credit = document.createElement('p');
    var link = document.createElement('a');
    credit.className = 'sponsor-line';
    link.href = destinations[lang];
    link.textContent = routes.sponsorLabels[lang];
    credit.appendChild(link);
    shell.before(credit);
  }

  function ensureLegalFooterLinks() {
    var footer = findOrCreateFooter();

    var footerShell = footer.querySelector('.site-shell');
    if (!footerShell) {
      footerShell = document.createElement('div');
      footerShell.className = 'site-shell';
      while (footer.firstChild) {
        footerShell.appendChild(footer.firstChild);
      }
      footer.appendChild(footerShell);
    }

    if (!footerShell.textContent.trim()) {
      footerShell.textContent = 'Author: Please pray for the person who made this website.';
    }

    if (footer.classList.contains('footer')) addSponsorCredit(footerShell);

    var hasPrivacyLink = Array.prototype.some.call(
      footerShell.querySelectorAll('a[href]'),
      function (anchor) {
        return isPrivacyPolicyHref(anchor.getAttribute('href'));
      }
    );

    var hasTermsLink = Array.prototype.some.call(
      footerShell.querySelectorAll('a[href]'),
      function (anchor) {
        return isTermsOfServiceHref(anchor.getAttribute('href'));
      }
    );

    var hasAccessibilityLink = Array.prototype.some.call(
      footerShell.querySelectorAll('a[href]'),
      function (anchor) {
        return /\/accessibility(?:\.html)?$/.test(anchor.getAttribute('href') || '');
      }
    );

    var linksToAdd = [];

    if (!hasPrivacyLink) {
      linksToAdd.push({
        href: '/privacy-policy',
        text: runtimeText('footer.privacy', 'Privacy Policy'),
        isCurrent: isPrivacyPolicyPath(window.location.pathname || ''),
      });
    }

    if (!hasTermsLink) {
      linksToAdd.push({
        href: '/terms-of-service',
        text: runtimeText('footer.terms', 'Terms of Service'),
        isCurrent: isTermsOfServicePath(window.location.pathname || ''),
      });
    }

    if (!hasAccessibilityLink) {
      linksToAdd.push({
        href: '/accessibility',
        text: runtimeText('footer.accessibility', 'Accessibility'),
        isCurrent: /\/accessibility(?:\.html)?$/.test(window.location.pathname || ''),
      });
    }

    if (!linksToAdd.length) return;

    if (footerShell.childNodes.length) {
      footerShell.appendChild(document.createTextNode(' '));
    }

    linksToAdd.forEach(function (link, index) {
      if (index > 0) {
        footerShell.appendChild(document.createTextNode(' · '));
      }

      var legalLink = document.createElement('a');
      legalLink.href = link.href;
      legalLink.textContent = link.text;
      if (link.isCurrent) {
        legalLink.setAttribute('aria-current', 'page');
      }

      footerShell.appendChild(legalLink);
    });

    footerShell.appendChild(document.createTextNode('.'));
  }

  function ensureHeadTag(tagName, attrs) {
    var selector = tagName;
    if (attrs.name) selector += '[name="' + attrs.name + '"]';
    if (attrs.rel) selector += '[rel="' + attrs.rel + '"]';
    if (attrs.property) selector += '[property="' + attrs.property + '"]';
    var existing = document.head.querySelector(selector);
    if (!existing) {
      existing = document.createElement(tagName);
      document.head.appendChild(existing);
    }
    Object.keys(attrs).forEach(function (key) {
      existing.setAttribute(key, attrs[key]);
    });
    return existing;
  }

  function ensurePwaHeadAssets() {
    ensureHeadTag('link', { rel: 'manifest', href: '/manifest.webmanifest' });
    ensureHeadTag('meta', { name: 'theme-color', content: '#0a1622' });
    ensureHeadTag('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
    ensureHeadTag('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' });
    ensureHeadTag('meta', { name: 'apple-mobile-web-app-title', content: 'Saint Charbel' });
    ensureHeadTag('link', { rel: 'apple-touch-icon', href: '/pwa/apple-touch-icon.png' });
    ensureHeadTag('link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' });
    ensureHeadTag('link', { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' });
  }

  function cleanCanonicalPath(pathname) {
    if (!pathname) return '/';
    if (pathname === '/index.html' || pathname === '/index') return '/';
    if (pathname.endsWith('.html')) return pathname.slice(0, -5);
    return pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  }

  function inferDescription() {
    var existing = document.head.querySelector('meta[name="description"]');
    if (existing && existing.getAttribute('content')) {
      return existing.getAttribute('content');
    }
    var firstParagraph = document.querySelector('main p, article p, section p');
    var raw = firstParagraph ? (firstParagraph.textContent || '') : '';
    var normalized = raw.replace(/\s+/g, ' ').trim();
    if (!normalized) {
      normalized = 'Explore Saint Charbel: history, story, miracles, testimonies, and guided Rosary prayer resources.';
    }
    if (normalized.length > 160) {
      normalized = normalized.slice(0, 157).trimEnd() + '...';
    }
    return normalized;
  }

  function ensureSeoHeadAssets() {
    var url = new URL(window.location.href);
    url.hash = '';
    url.search = '';
    url.pathname = cleanCanonicalPath(url.pathname);
    // Published HTML owns canonicalization, including aliases and the preferred
    // production hostname. Do not replace it with a preview or www origin.
    var canonicalTag = document.head.querySelector('link[rel="canonical"]');
    var canonical = canonicalTag && canonicalTag.getAttribute('href') || url.toString();
    var title = document.title || 'Saint Charbel';
    var description = inferDescription();
    var existingImage = document.head.querySelector('meta[property="og:image"]');
    var imageUrl = existingImage && existingImage.getAttribute('content') || new URL('/saint-charbel.jpg', window.location.origin).toString();

    ensureHeadTag('meta', { name: 'description', content: description });
    if (!document.head.querySelector('meta[name="robots"]')) {
      ensureHeadTag('meta', { name: 'robots', content: 'index,follow,max-image-preview:large' });
    }
    ensureHeadTag('link', { rel: 'canonical', href: canonical });
    ensureHeadTag('meta', { property: 'og:type', content: 'website' });
    ensureHeadTag('meta', { property: 'og:site_name', content: 'Saint Charbel' });
    ensureHeadTag('meta', { property: 'og:title', content: title });
    ensureHeadTag('meta', { property: 'og:description', content: description });
    ensureHeadTag('meta', { property: 'og:url', content: canonical });
    ensureHeadTag('meta', { property: 'og:image', content: imageUrl });
    ensureHeadTag('meta', { name: 'twitter:card', content: 'summary_large_image' });
    ensureHeadTag('meta', { name: 'twitter:title', content: title });
    ensureHeadTag('meta', { name: 'twitter:description', content: description });
    ensureHeadTag('meta', { name: 'twitter:image', content: imageUrl });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' }).catch(function () {
        // no-op
      });
    }, { once: true });
  }

  function setupInstallAppPrompt() {
    var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone) return;

    var ua = (window.navigator.userAgent || '').toLowerCase();
    var isIOS = /iphone|ipad|ipod/.test(ua);
    var deferredPrompt = null;
    var hint = document.createElement('div');
    hint.id = 'sc-install-hint';
    hint.className = 'notranslate';
    hint.style.position = 'fixed';
    hint.style.left = '50%';
    hint.style.right = 'auto';
    hint.style.bottom = 'calc(14px + env(safe-area-inset-bottom))';
    hint.style.transform = 'translateX(-50%)';
    hint.style.zIndex = '9999';
    hint.style.display = 'none';
    hint.style.maxWidth = 'min(92vw, 380px)';
    hint.style.padding = '10px 12px';
    hint.style.borderRadius = '10px';
    hint.style.border = '1px solid rgba(211,178,110,.28)';
    hint.style.background = 'rgba(10,18,28,.96)';
    hint.style.color = '#ece8df';
    hint.style.fontSize = '12px';
    hint.style.lineHeight = '1.45';
    hint.style.fontFamily = 'Manrope, system-ui, sans-serif';
    document.body.appendChild(hint);

    var hintTimer = null;
    function showHint(message) {
      if (!message) return;
      hint.textContent = message;
      hint.style.display = 'block';
      hint.setAttribute('role', 'status');
      hint.setAttribute('aria-live', 'polite');
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(function () {
        hint.style.display = 'none';
      }, 6000);
    }

    var handleInstallClick = function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.finally(function () {
          deferredPrompt = null;
        });
        return;
      }

      if (isIOS) {
        showHint(runtimeText('install.ios', "On iPhone: tap Share, then 'Add to Home Screen'."));
      } else {
        showHint(runtimeText('install.browser', "If no popup appears, open browser menu and choose 'Install app' or 'Add to Home screen'."));
      }
    };
    window.__scInstallApp = handleInstallClick;
    window.__scInstallLabel = runtimeText('install.label', 'Install App');

    var footerHost = document.querySelector('.footer .site-shell') || document.querySelector('.footer') || document.querySelector('main');
    if (footerHost) {
      var installLinkWrap = document.createElement('p');
      installLinkWrap.className = 'notranslate';
      installLinkWrap.style.marginTop = '0.7rem';
      installLinkWrap.style.fontSize = '0.9rem';
      installLinkWrap.style.color = '#d9d4c8';

      var installLink = document.createElement('a');
      installLink.href = '#install-app';
      installLink.textContent = runtimeText('install.link', 'Click here to install this app');
      installLink.style.color = '#ddbf80';
      installLink.style.textDecoration = 'underline';
      installLink.addEventListener('click', function (event) {
        event.preventDefault();
        handleInstallClick();
      });

      installLinkWrap.appendChild(installLink);
      footerHost.appendChild(installLinkWrap);
    }

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      deferredPrompt = event;
    });

    window.addEventListener('appinstalled', function () {
      hint.style.display = 'none';
      var headerBtn = document.getElementById('sc-install-app-btn');
      if (headerBtn) {
        headerBtn.style.display = 'none';
      }
    });

  }


  // Site search (header trigger and overlay): search-core.js, search.js and search.css load once per page.
  // Most pages load this seam; English short-guide templates load the same search assets directly.
  function loadSiteSearch() {
    if (window.__scSearchBoot || document.querySelector('script[src*="search.js"]')) return;
    window.__scSearchBoot = true;
    var v = '?v=20261015-1', asked = false;
    function ask() {
      if (asked) return;
      asked = true;
      var css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = '/search.css' + v; css.setAttribute('data-scs-css', '');
      document.head.appendChild(css);
      ['/search-core.js', '/search.js'].forEach(function (src) {
        var s = document.createElement('script');
        s.src = src + v; s.async = false; // async=false keeps execution order: core, then ui
        document.head.appendChild(s);
      });
    }
    // Safari shows nothing of a page while a style sheet is on the way, and uses no other one that has just come. The search waits until the page has its own styles
    // (nav.js, scStyled), and on the homepages also the scenes theirs (vigil.js), but not for ever.
    function wait() {
      var scenes = document.querySelector('link[href^="/vigil.js"]');
      if (scenes) window.setTimeout(ask, 2000);
      if (window.scStyled) window.scStyled(ask, scenes && '--vg-look'); else ask();
    }
    if (document.readyState === 'complete') return ask();
    document.addEventListener('DOMContentLoaded', wait);
    window.addEventListener('load', ask);
  }

  // Language routing belongs to the authored same-page resolver.
  // Keep install/legal/SEO capabilities; never rewrite content or ordinary links.
  ensureSeoHeadAssets();
  ensurePwaHeadAssets();
  registerServiceWorker();
  ensureLegalFooterLinks();
  setupInstallAppPrompt();
  loadSiteSearch();
})();
