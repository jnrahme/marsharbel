/* Grouped navigation: touch/mobile tap-to-open, Escape/outside-click close, aria sync.
   Desktop hover and keyboard use pure CSS (:hover / :focus-within). */
(function () {
  var groups = Array.prototype.slice.call(document.querySelectorAll('.nav-group'));
  if (!groups.length) return;

  function closeAll(except) {
    groups.forEach(function (g) {
      if (g === except) return;
      g.classList.remove('open');
      var p = g.querySelector('.nav-parent');
      if (p) {
        p.setAttribute('aria-expanded', 'false');
        // release focus so :focus-within cannot hold a closed menu open
        var ae = document.activeElement;
        if (ae && g.contains(ae)) ae.blur();
      }
    });
  }

  function coarse() {
    return window.matchMedia('(hover: none)').matches || window.innerWidth <= 820;
  }

  var lastPointerMove = 0;
  var tabNavigation = false;

  function pointerOwnsHeader() {
    return !tabNavigation && !document.hidden && Date.now() - lastPointerMove < 2000;
  }

  function returnFrameFocus(g) {
    var active = document.activeElement;
    if (active && active.tagName === 'IFRAME') {
      g.querySelector('.nav-parent').focus({ preventScroll: true });
    }
  }

  // A late-loading embed can take focus while a header menu is already
  // hovered. Recover only while the pointer is in the header, never while
  // the visitor is interacting with the player itself.
  window.addEventListener('blur', function () {
    var hovered = groups.find(function (g) { return g.matches(':hover'); });
    if (!hovered || !pointerOwnsHeader()) return;
    // Wait for the browser to finish entering the frame's focus context.
    // Focusing during blur can update activeElement without moving keys.
    window.setTimeout(function () {
      if (!hovered.matches(':hover') || !pointerOwnsHeader()) return;
      var parent = hovered.querySelector('.nav-parent');
      var active = document.activeElement;
      if (active && active.tagName === 'IFRAME') {
        parent.blur();
        parent.focus({ preventScroll: true });
      }
    }, 0);
  });

  groups.forEach(function (g) {
    var parent = g.querySelector('.nav-parent');
    if (!parent) return;

    // Keep an opened dropdown inside the viewport (large text can wrap the nav so a menu lands near either edge).
    var fitMenu = function () {
      var sub = g.querySelector('.nav-sub');
      if (!sub || window.innerWidth <= 820) return;
      sub.style.left = '';
      sub.style.right = '';
      sub.style.maxHeight = '';
      var r = sub.getBoundingClientRect();
      var pad = 8;
      // Tall menus (large text) scroll inside themselves instead of running off the bottom of the viewport.
      var room = window.innerHeight - r.top - pad;
      if (room > 120 && r.height > room) sub.style.maxHeight = room + 'px';
      if (r.width > window.innerWidth - pad * 2) return;
      var shift = 0;
      if (r.right > window.innerWidth - pad) shift = window.innerWidth - pad - r.right;
      if (r.left + shift < pad) shift = pad - r.left;
      if (shift) sub.style.left = shift + 'px';
    };
    g.addEventListener('mouseenter', fitMenu);
    g.addEventListener('focusin', fitMenu);
    g.addEventListener('click', function () { setTimeout(fitMenu, 0); });
    g.addEventListener('mouseenter', function () {
      lastPointerMove = Date.now();
      tabNavigation = false;
      if (!coarse()) {
        document.documentElement.classList.remove('nav-suppress');
        // An embedded player can hold keyboard focus after loading. Hovering
        // the header must return Escape/Tab to this document, not the frame.
        returnFrameFocus(g);
        parent.setAttribute('aria-expanded', 'true');
      }
    });
    g.addEventListener('mouseleave', function () {
      if (!g.contains(document.activeElement) && !g.classList.contains('open')) {
        parent.setAttribute('aria-expanded', 'false');
      }
    });
    g.addEventListener('focusin', function () {
      if (!document.documentElement.classList.contains('nav-suppress')) {
        parent.setAttribute('aria-expanded', 'true');
      }
    });

    parent.addEventListener('click', function (e) {
      if (!coarse()) return; // desktop: link navigates normally
      if (!g.classList.contains('open')) {
        e.preventDefault();
        closeAll(g);
        document.documentElement.classList.remove('nav-suppress');
        g.classList.add('open');
        parent.setAttribute('aria-expanded', 'true');
      } else {
        e.preventDefault(); // second tap closes the dropdown; never navigate on toggle
        closeAll();
        // touch leaves a sticky :hover on the parent; suppress it from holding the menu open
        document.documentElement.classList.add('nav-suppress');
      }
    });

    g.addEventListener('focusout', function () {
      window.setTimeout(function () {
        if (!g.contains(document.activeElement)) {
          g.classList.remove('open');
          parent.setAttribute('aria-expanded', String(!coarse() && g.matches(':hover') && !document.documentElement.classList.contains('nav-suppress')));
        }
      }, 0);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') {
      tabNavigation = true;
      document.documentElement.classList.remove('nav-suppress');
    }
    if (e.key === 'Escape') {
      var focusedGroup = document.activeElement.closest('.nav-group');
      document.documentElement.classList.add('nav-suppress');
      closeAll();
      if (focusedGroup) focusedGroup.querySelector('.nav-parent').focus();
    }
  });
  // Conventional behavior: an open dropdown closes when the page scrolls
  // (the pinned bar stays). Scrolls inside the mobile panel do not reach this.
  var scrollHideTimer = null;
  window.addEventListener('scroll', function () {
    closeAll();
    // suppress hover/focus re-open until the pointer actually moves again
    document.documentElement.classList.add('nav-suppress');
    // Release nav focus so focus-within does not hold a dropdown open
    var ae = document.activeElement;
    if (ae && ae.closest && ae.closest('.nav-group')) ae.blur();
    // Force-hide hover/focus dropdowns while the page is scrolling
    document.documentElement.classList.add('nav-scrolling');
    if (scrollHideTimer) window.clearTimeout(scrollHideTimer);
    scrollHideTimer = window.setTimeout(function () {
      document.documentElement.classList.remove('nav-scrolling');
    }, 180);
  }, { passive: true });
  document.addEventListener('mousemove', function () {
    lastPointerMove = Date.now();
    tabNavigation = false;
    document.documentElement.classList.remove('nav-suppress');
    if (!coarse()) groups.forEach(function (g) {
      var parent = g.querySelector('.nav-parent');
      if (parent) parent.setAttribute('aria-expanded', String(g.matches(':hover') || g.contains(document.activeElement) || g.classList.contains('open')));
    });
  }, { passive: true });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav-group')) closeAll();
  });
})();

/* The phone story page scrolls inside the book. A scrollable region needs a keyboard stop. */
(function () {
  var panel = document.querySelector('.storybook-panel');
  if (!panel) return;
  function mark() {
    if (panel.scrollHeight > panel.clientHeight + 1) panel.tabIndex = 0;
    else panel.removeAttribute('tabindex');
  }
  mark();
  window.addEventListener('resize', mark);
})();

/* Vigil: decorative light. Set VIGIL_ON to false to switch it off everywhere.
   Contract and rollback: docs/specs/vigil-visual-revamp.md */
(function () {
  var VIGIL_ON = true;
  if (!VIGIL_ON || window.scVigilRequested || document.querySelector('.is-story-page')) return;
  window.scVigilRequested = true;
  try {
    var script = document.createElement('script');
    script.src = '/vigil.js?v=1';
    script.async = true;
    document.head.appendChild(script);
    var look = document.createElement('link'); /* Asked for together, so the look arrives early. */
    look.rel = 'preload'; look.as = 'style'; look.href = '/vigil.css?v=1';
    document.head.appendChild(look);
  } catch (e) { /* The page is complete without it. */ }
})();
