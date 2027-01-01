// What both files about the ways share: ways.spec.js (where the doors stand and where they lead) and ways-live.spec.js (their living pictures). The tests of the angel take their patience from here, too.
const arabicLetters = require('./arabic-letters');

// The build server has no graphics card: it draws the same pictures many times slower. What is asked of a page stays the same there, only the patience is longer.
// SOFT_CARD=1 does it on a Mac.
const soft = process.platform !== 'darwin' || !!process.env.SOFT_CARD;
const card = { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] };

module.exports = {
  soft, card,
  wait: ms => soft ? ms * 5 : ms,
  home: lang => lang ? `/${lang}/` : '/',
  doors: '.home-ways > .way-door',
  async local(context, baseURL) {
    await context.route(u => /^https?:/.test(u.protocol) && u.origin !== new URL(baseURL).origin, route => route.abort());
    await arabicLetters(context);
    await context.addInitScript(() => { window.__MARSHARBEL_QA__ = { runner: 'look' }; });
  },
  shown: img => img.evaluate(i => i.complete && i.naturalWidth > 0 && /\/media\/(ways|menu)\//.test(i.currentSrc)),
  // A page asks for the letters of a word when it lays the word out. So first lay out, then wait; and once more for what came out of that.
  letters: (page, percent) => page.evaluate(async percent => {
    if (percent) document.documentElement.style.setProperty('font-size', `${percent}%`, 'important');
    for (let i = 0; i < 2; i++) { document.body.getBoundingClientRect(); await document.fonts.ready; await new Promise(go => requestAnimationFrame(go)); }
  }, percent),
};
