const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const FOUND_DIR = path.join(__dirname, '..', 'output', 'ui-layout', 'found');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function loadPages() {
  const file = process.env.UI_LAYOUT_PAGES
    ? path.resolve(process.env.UI_LAYOUT_PAGES)
    : path.join(__dirname, 'pages.json');
  const data = readJson(file);
  const list = Array.isArray(data) ? data : data.pages;
  if (!Array.isArray(list)) return [];
  return list.map((item) => (typeof item === 'string' ? item : item.path)).filter(Boolean);
}

function loadAllowlist() {
  const data = readJson(path.join(__dirname, 'layout-allowlist.json'));
  if (!Array.isArray(data.violations) || !Array.isArray(data.fullBleedSelectors)) {
    throw new Error('layout-allowlist.json needs violations and fullBleedSelectors arrays');
  }
  const violations = data.violations.map((entry) => ({
    ...entry,
    key: `${entry.page}|${entry.viewport}|${entry.assertion}|${entry.selector}`,
  }));
  return { fullBleedSelectors: data.fullBleedSelectors, violations };
}

function slug(pagePath, viewport) {
  const name = pagePath === '/'
    ? 'root'
    : pagePath.replace(/^\//, '').replace(/\/$/, '').replace(/\//g, '-');
  return `${viewport}--${name || 'root'}`;
}

function line(entry) {
  return `${entry.page}|${entry.viewport}|${entry.assertion}|${entry.selector} ${JSON.stringify(entry.values)}`;
}

// Runs in the browser. Self-contained so Playwright can serialize it.
async function measureLayout({ minGutter, fullBleedSelectors }) {
  await document.fonts.ready;
  document.querySelectorAll('.reveal').forEach((element) => element.classList.add('on'));
  window.scrollTo(0, 0);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  const round = (value) => Math.round(value * 10) / 10;
  // State classes are applied after load and would make allowlist keys flake.
  const STATE_CLASSES = new Set(['on', 'is-visible', 'is-active', 'active', 'field-missing']);
  const vw = document.documentElement.clientWidth;
  const violations = [];
  const info = [];
  const seen = new Set();
  const styleCache = new WeakMap();
  const skipCache = new WeakMap();
  const scrollCache = new WeakMap();

  const commit = (item) => {
    let selector = item.selector;
    let key = `${item.assertion}|${selector}`;
    let n = 2;
    while (seen.has(key)) {
      selector = `${item.selector}~${n}`;
      n += 1;
      key = `${item.assertion}|${selector}`;
    }
    seen.add(key);
    violations.push({ assertion: item.assertion, selector, values: item.values });
  };

  const styleOf = (el) => {
    let value = styleCache.get(el);
    if (!value) {
      value = getComputedStyle(el);
      styleCache.set(el, value);
    }
    return value;
  };

  const isHorizontalScroll = (el) => {
    if (scrollCache.has(el)) return scrollCache.get(el);
    const overflowX = styleOf(el).overflowX;
    const scrolling = overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'overlay';
    const yes = scrolling && el.scrollWidth > el.clientWidth + 1;
    scrollCache.set(el, yes);
    return yes;
  };

  const shouldSkip = (el) => {
    if (skipCache.has(el)) return skipCache.get(el);
    let skip = false;
    if (!el || el.nodeType !== 1) skip = true;
    else if (el.closest('[hidden], .hp-field, .sr-only')) skip = true;
    else {
      const style = styleOf(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
        skip = true;
      } else {
        let fixed = style.position === 'fixed';
        let inScroll = false;
        let parent = el.parentElement;
        while (parent && parent.nodeType === 1 && !(fixed && inScroll)) {
          if (styleOf(parent).position === 'fixed') fixed = true;
          if (isHorizontalScroll(parent)) inScroll = true;
          parent = parent.parentElement;
        }
        if (fixed || inScroll) skip = true;
      }
    }
    skipCache.set(el, skip);
    return skip;
  };

  const cssPath = (el) => {
    if (!el || el.nodeType !== 1) return 'unknown';
    if (el.id && /^[A-Za-z][\w:-]*$/.test(el.id)) return `#${CSS.escape(el.id)}`;
    const parts = [];
    let node = el;
    let depth = 0;
    while (node && node.nodeType === 1 && node !== document.body && depth < 6) {
      if (node.id && /^[A-Za-z][\w:-]*$/.test(node.id)) {
        parts.unshift(`#${CSS.escape(node.id)}`);
        break;
      }
      let part = node.tagName.toLowerCase();
      const classes = [...node.classList].filter((name) => name && !STATE_CLASSES.has(name)).slice(0, 2);
      if (classes.length) part += classes.map((name) => `.${CSS.escape(name)}`).join('');
      const parent = node.parentElement;
      if (parent) {
        const sameTag = [...parent.children].filter((child) => child.tagName === node.tagName);
        if (sameTag.length > 1) part += `:nth-of-type(${sameTag.indexOf(node) + 1})`;
      }
      parts.unshift(part);
      node = node.parentElement;
      depth += 1;
    }
    return parts.join(' > ') || el.tagName.toLowerCase();
  };

  const matchesFullBleed = (el) => {
    for (const selector of fullBleedSelectors || []) {
      try {
        if (el.closest(selector)) return true;
      } catch {
        // A bad allowlist selector must not hide every other gutter finding.
      }
    }
    return false;
  };

  const doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth + 1) {
    commit({
      assertion: 'A1',
      selector: 'html',
      values: { scrollWidth: round(doc.scrollWidth), clientWidth: round(doc.clientWidth) },
    });
  }
  if (document.body && document.body.scrollWidth > document.body.clientWidth + 1) {
    commit({
      assertion: 'A1',
      selector: 'body',
      values: {
        scrollWidth: round(document.body.scrollWidth),
        clientWidth: round(document.body.clientWidth),
      },
    });
  }

  const elements = document.body ? [...document.body.querySelectorAll('*')] : [];

  for (const el of elements) {
    if (shouldSkip(el)) continue;
    const tag = el.tagName;
    if ((tag === 'SVG' || el.closest('svg')) && tag !== 'SVG') continue;
    if (tag === 'OPTION' || tag === 'OPTGROUP' || tag === 'SCRIPT' || tag === 'STYLE') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 && rect.height < 1) continue;
    if (rect.right > vw + 2 || rect.left < -2) {
      commit({
        assertion: 'A2',
        selector: cssPath(el),
        values: { left: round(rect.left), right: round(rect.right), vw: round(vw) },
      });
    }
  }

  const gutterByElement = new Map();
  const skipTextParent = new Set(['OPTION', 'OPTGROUP', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  for (const root of document.querySelectorAll('main, header, footer')) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      const text = node.textContent.replace(/\s+/g, ' ').trim();
      if (text && parent && !skipTextParent.has(parent.tagName) && !parent.closest('svg') && !shouldSkip(parent) && !matchesFullBleed(parent)) {
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          if (rect.width < 1 || rect.height < 1) continue;
          const leftGap = rect.left;
          const rightGap = vw - rect.right;
          // Half a pixel keeps subpixel font rounding from flaking the 12/16 floor.
          if (leftGap < minGutter - 0.5 || rightGap < minGutter - 0.5) {
            const previous = gutterByElement.get(parent);
            const worst = Math.min(leftGap, rightGap);
            if (!previous || worst < previous.worst) {
              gutterByElement.set(parent, {
                left: leftGap,
                right: rightGap,
                worst,
                sample: text.slice(0, 60),
              });
            }
          }
        }
      }
      node = walker.nextNode();
    }
  }
  for (const [el, gap] of gutterByElement) {
    commit({
      assertion: 'A3',
      selector: cssPath(el),
      values: {
        left: round(gap.left),
        right: round(gap.right),
        min: minGutter,
        sample: gap.sample,
      },
    });
  }

  for (const el of elements) {
    if (shouldSkip(el)) continue;
    const style = styleOf(el);
    if (el.matches('.grid-2') && style.gridTemplateColumns.split(' ').length > 1) {
      const rawGap = style.columnGap;
      const gap = rawGap === 'normal' ? 0 : parseFloat(rawGap);
      if (Number.isFinite(gap) && gap < 16) {
        commit({
          assertion: 'A4',
          selector: cssPath(el),
          values: { columnGap: round(gap), min: 16 },
        });
      }
    }
    if (style.overflowX === 'visible') continue;
    if (!el.textContent.trim()) continue;
    if (el.scrollWidth > el.clientWidth + 1) {
      commit({
        assertion: 'A4',
        selector: cssPath(el),
        values: {
          scrollWidth: round(el.scrollWidth),
          clientWidth: round(el.clientWidth),
          overflow: style.overflow,
        },
      });
    }
  }

  for (const el of elements) {
    if (shouldSkip(el)) continue;
    const display = styleOf(el).display;
    if (display !== 'grid' && display !== 'inline-grid' && display !== 'flex' && display !== 'inline-flex') continue;
    const kids = [...el.children].filter((child) => {
      if (shouldSkip(child)) return false;
      // Absolute and fixed boxes are overlays, not the in-flow packing collision.
      const position = styleOf(child).position;
      if (position === 'absolute' || position === 'fixed') return false;
      if (!child.textContent.trim()) return false;
      const rect = child.getBoundingClientRect();
      return rect.width >= 1 && rect.height >= 1;
    });
    for (let i = 0; i < kids.length; i += 1) {
      const aRect = kids[i].getBoundingClientRect();
      for (let j = i + 1; j < kids.length; j += 1) {
        const bRect = kids[j].getBoundingClientRect();
        const overlapX = Math.min(aRect.right, bRect.right) - Math.max(aRect.left, bRect.left);
        const overlapY = Math.min(aRect.bottom, bRect.bottom) - Math.max(aRect.top, bRect.top);
        if (overlapX > 2 && overlapY > 2) {
          const leftSel = cssPath(kids[i]);
          const rightSel = cssPath(kids[j]);
          const pair = leftSel < rightSel ? `${leftSel} x ${rightSel}` : `${rightSel} x ${leftSel}`;
          commit({
            assertion: 'A5',
            selector: pair,
            values: { overlapX: round(overlapX), overlapY: round(overlapY) },
          });
        }
      }
    }
  }

  const controls = document.querySelectorAll(
    'header a, header button, header input, header select, main a, main button, main input, main select',
  );
  for (const el of controls) {
    if (shouldSkip(el)) continue;
    const style = styleOf(el);
    if (style.display === 'inline') continue;
    if (el.tagName === 'A' && el.closest('p') && style.display === 'inline') continue;
    if (el.tagName === 'INPUT' && el.type === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    const values = { width: round(rect.width), height: round(rect.height) };
    if (rect.width < 24 || rect.height < 24) {
      commit({
        assertion: 'A6',
        selector: cssPath(el),
        values: { ...values, min: 24 },
      });
    } else if (rect.width < 44 || rect.height < 44) {
      info.push({
        assertion: 'A6',
        selector: cssPath(el),
        values: { ...values, target: 44 },
      });
    }
  }

  return { violations, info };
}

const pages = loadPages();
const allowlist = loadAllowlist();
const allowKeys = new Set(allowlist.violations.map((entry) => entry.key));

if (pages.length === 0) {
  test('no layout-relevant pages', () => {});
} else {
  for (const pagePath of pages) {
    test(`layout invariants ${pagePath}`, async ({ page }, testInfo) => {
      const viewport = testInfo.project.name;
      const minGutter = viewport === 'v360' ? 12 : 16;
      await page.route((url) => {
        const host = new URL(url).hostname;
        return host !== '127.0.0.1' && host !== 'localhost' && host !== '[::1]';
      }, (route) => route.abort());
      const response = await page.goto(pagePath, { waitUntil: 'load' });
      expect(response, pagePath).toBeTruthy();
      expect(response.status(), pagePath).toBe(200);

      const raw = await page.evaluate(measureLayout, {
        minGutter,
        fullBleedSelectors: allowlist.fullBleedSelectors,
      });
      const violations = raw.violations.map((item) => ({
        key: `${pagePath}|${viewport}|${item.assertion}|${item.selector}`,
        page: pagePath,
        viewport,
        assertion: item.assertion,
        selector: item.selector,
        values: item.values,
      }));
      const foundKeys = new Set(violations.map((item) => item.key));
      const fresh = violations.filter((item) => !allowKeys.has(item.key));
      const stale = allowlist.violations.filter((entry) => (
        entry.page === pagePath && entry.viewport === viewport && !foundKeys.has(entry.key)
      ));
      const marked = violations.map((item) => ({
        ...item,
        status: allowKeys.has(item.key) ? 'allowlisted' : 'new',
      }));

      fs.mkdirSync(FOUND_DIR, { recursive: true });
      fs.writeFileSync(
        path.join(FOUND_DIR, `${slug(pagePath, viewport)}.json`),
        `${JSON.stringify({ page: pagePath, viewport, violations: marked, stale, info: raw.info }, null, 2)}\n`,
      );
      for (const item of raw.info) {
        console.log(`INFO ${pagePath}|${viewport}|${item.assertion}|${item.selector} ${JSON.stringify(item.values)}`);
      }

      if (process.env.UI_LAYOUT_RECORD === '1') return;
      expect({ fresh: fresh.map(line), stale: stale.map(line) }).toEqual({ fresh: [], stale: [] });
    });
  }
}
