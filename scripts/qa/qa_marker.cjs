// Every browser that one of our sweeps opens says it is ours, so that a run against the live
// site is not counted as a visitor. analytics-init.js and the store read this marker.
'use strict';

const MARKER = 'window.__MARSHARBEL_QA__ = true;';

function markQa(browser) {
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async options => {
    const context = await newContext(options);
    await context.addInitScript(MARKER);
    return context;
  };
  // A page opened straight from the browser gets its own context, closed with the page.
  browser.newPage = async options => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.once('close', () => context.close().catch(() => {}));
    return page;
  };
  return browser;
}

module.exports = { markQa, MARKER };
