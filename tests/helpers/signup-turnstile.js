// The pages with an inline daily-prayer signup load Cloudflare Turnstile. Its headless challenge keeps a
// CPU core busy and never settles, so specs that visit those pages give them an empty script instead.
// Only requests made by those pages are stood in; /daily-prayer and every other page are left alone,
// and a spec's own page or context route still wins.
const base = require('@playwright/test');

const SIGNUP_PAGE = /\/(22nd-of-the-month|saint-charbel-christmas-week|saint-charbel-novena-day-[1-9]|saint-charbel-oil|saint-charbel-prayer-for-healing|saint-of-the-day)(\.html)?([?#]|$)/;

async function standIn(context) {
  await context.route('https://challenges.cloudflare.com/**', route => (
    SIGNUP_PAGE.test(route.request().frame().url())
      ? route.fulfill({ contentType: 'application/javascript', body: '' })
      : route.fallback()));
}

const test = base.test.extend({
  context: async ({ context }, use) => {
    await standIn(context);
    await use(context);
  },
  // Contexts that a spec opens itself (browser.newPage goes through newContext too).
  signupTurnstile: [async ({ browser }, use) => {
    const newContext = browser.newContext;
    browser.newContext = async function (...args) {
      const context = await newContext.apply(this, args);
      await standIn(context);
      return context;
    };
    await use();
    browser.newContext = newContext;
  }, { auto: true }],
});

module.exports = { ...base, test, SIGNUP_PAGE };
